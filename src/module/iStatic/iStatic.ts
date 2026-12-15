import fs from 'fs'
import { basename, join, normalize, parse, resolve, sep } from 'path'
import type koa from 'koa'
import { decode, fileType, isHidden, resolveSafePath, statOrNull } from '../fileSystem/fileUtils'
import { IStaticError } from './IStaticError'
import { httpStatus } from '../../utils/HttpStatus'
import { ELoggerBlock } from '../../config/logger.config'

/**
 * 静态文件发送选项
 */
type TSendFileOptions = {
	/**
	 * 静态资源根目录(绝对路径)
	 * 由调用方显式传入, 模块内部不依赖 __dirname 推断目录, 源码运行与打包运行行为一致
	 */
	root: string
	/**
	 * 浏览器缓存 max-age(ms)
	 * 默认: 0
	 */
	maxAge?: number
	/**
	 * 是否在 Cache-Control 中追加 immutable 指令
	 * 默认: false
	 */
	immutable?: boolean
	/**
	 * 是否允许访问隐藏文件 (以 "." 开头)
	 * 默认: false
	 */
	hidden?: boolean
	/**
	 * 目录默认索引文件, 设置 false 关闭
	 * 默认: 'index.html'
	 */
	index?: string | false
	/**
	 * 命中目录时是否补全为 /directory/index
	 * 默认: true
	 */
	format?: boolean
	/**
	 * 无扩展名请求时尝试补全的扩展名列表
	 * 例: ['html'] 使 /about 命中 /about.html
	 */
	extensions?: Array<string> | false
	/**
	 * 是否优先返回 .br 预压缩文件
	 * 默认: true
	 */
	brotli?: boolean
	/**
	 * 是否优先返回 .gz 预压缩文件
	 * 默认: true
	 */
	gzip?: boolean
	/**
	 * 是否下发弱 ETag 并支持 If-None-Match 协商缓存
	 * 默认: true
	 */
	etag?: boolean
	/**
	 * 是否下发 Last-Modified 并支持 If-Modified-Since 协商缓存
	 * 默认: true
	 */
	lastModified?: boolean
	/**
	 * 按文件自定义 Cache-Control
	 * 提供时优先于 maxAge / immutable, 返回 undefined 时回退到 maxAge / immutable
	 * 入参为最终命中的文件绝对路径 (不含预压缩扩展名)
	 */
	cacheControl?: (filePath: string) => string | undefined
	/**
	 * 自定义响应头钩子
	 */
	setHeaders?: (res: koa.Context['res'], path: string, stats: fs.Stats) => void
	/**
	 * 是否支持 Range 请求 (单区间 bytes=start-end), 用于视频拖动进度 / 断点续传
	 * 		返回预压缩文件 (.br / .gz) 时不支持 Range, 返回完整内容
	 * 默认: true
	 */
	acceptRanges?: boolean
}

type TResolvedSendFileOptions = Required<Omit<TSendFileOptions, 'cacheControl' | 'setHeaders'>> &
	Pick<TSendFileOptions, 'cacheControl' | 'setHeaders'> & {
		extensions: Array<string> | false
	}

/**
 * 归一化选项
 * 		- root 解析为规范化的绝对路径
 * 		- extensions 统一补全前导 "."
 */
function resolveSendFileOptions(options: TSendFileOptions): TResolvedSendFileOptions {
	if (!options || !options.root) {
		throw new Error(`[${ELoggerBlock.System}/static] option "root" is required to serve files`)
	}
	if (options.setHeaders && typeof options.setHeaders !== 'function') {
		throw new TypeError(`[${ELoggerBlock.System}/static] option "setHeaders" must be function`)
	}
	let extensions: Array<string> | false = false
	if (Array.isArray(options.extensions)) {
		extensions = options.extensions.map((ext: unknown): string => {
			if (typeof ext !== 'string') {
				throw new TypeError(`[${ELoggerBlock.System}/static] option "extensions" must be array of strings or false`)
			}
			return ext.startsWith('.') ? ext : `.${ext}`
		})
	}
	return {
		root: normalize(resolve(options.root)),
		maxAge: options.maxAge ?? 0,
		immutable: options.immutable ?? false,
		cacheControl: options.cacheControl,
		hidden: options.hidden ?? false,
		index: options.index === false ? false : options.index || 'index.html',
		format: options.format !== false,
		extensions,
		brotli: options.brotli !== false,
		gzip: options.gzip !== false,
		etag: options.etag !== false,
		lastModified: options.lastModified !== false,
		setHeaders: options.setHeaders,
		acceptRanges: options.acceptRanges !== false,
	}
}

/**
 * root 的真实路径(解析符号链接), 按 root 缓存
 * root 不存在等原因无法解析时退回规范化后的 root
 */
const realRootCache: Map<string, Promise<string>> = new Map<string, Promise<string>>()
function getRealRoot(root: string): Promise<string> {
	let cached: Promise<string> | undefined = realRootCache.get(root)
	if (!cached) {
		cached = fs.promises.realpath(root).catch((): string => {
			return root
		})
		realRootCache.set(root, cached)
	}
	return cached
}

/**
 * 解析符号链接后, 文件是否仍位于 root 之内
 * resolveSafePath 只检查字面路径
 * root 内的符号链接可能指向 root 之外的任意文件
 */
async function isRealPathInsideRoot(root: string, filePath: string): Promise<boolean> {
	const realRoot: string = await getRealRoot(root)
	let realFile: string
	try {
		realFile = await fs.promises.realpath(filePath)
	} catch {
		return false
	}
	return realFile === realRoot || realFile.startsWith(realRoot + sep)
}

/**
 * 解析单区间 Range 头
 */
function parseRange(header: string, size: number): { start: number; end: number } | 'unsatisfiable' | null {
	if (size === 0) {
		return null
	}
	const match: RegExpMatchArray | null = /^bytes=(\d*)-(\d*)$/i.exec(header.trim())
	if (!match || (match[1] === '' && match[2] === '')) {
		return null
	}
	let [start, end]: [number, number] = [undefined!, undefined!]
	if (match[1] === '') {
		/**
		 * 后缀区间 bytes = -N: 最后 N 个字节
		 */
		const suffix: number = Number(match[2])
		if (suffix === 0) {
			return 'unsatisfiable'
		}
		start = Math.max(0, size - suffix)
		end = size - 1
	} else {
		start = Number(match[1])
		end = match[2] === '' ? size - 1 : Math.min(Number(match[2]), size - 1)
	}
	if (start >= size || start > end) {
		return 'unsatisfiable'
	}
	return { start, end }
}

/**
 * If-Range 校验: 缺省或与当前 ETag / Last-Modified 一致时 Range 有效, 否则返回完整内容
 * 对 ETag 做强比较 (RFC 9110 13.1.5): 任一方为弱 ETag 都视为不匹配
 * 当前模块下发的是弱 ETag, 因此携带 ETag 的 If-Range 总是返回完整内容
 */
function isIfRangeFresh(ctx: koa.Context): boolean {
	const ifRange: string = ctx.get('If-Range')
	if (!ifRange) {
		return true
	}
	if (ifRange.includes('"')) {
		const etag: string = String(ctx.response.get('ETag') || '')
		if (ifRange.startsWith('W/') || !etag || etag.startsWith('W/')) {
			return false
		}
		return ifRange === etag
	}
	const lastModified: string = String(ctx.response.get('Last-Modified') || '')
	return !!lastModified && Date.parse(lastModified) <= Date.parse(ifRange)
}

/**
 * 把请求路径映射为 root 下的文件, 返回文件绝对路径与状态
 * 未命中返回 null
 */
async function resolveFile(inputPath: string, opts: TResolvedSendFileOptions): Promise<{ path: string; stats: fs.Stats } | null> {
	const trailingSlash: boolean = inputPath[inputPath.length - 1] === '/'
	/**
	 * 移除输入路径的根前缀 (POSIX 下为 "/", NT 平台下可能为 "C:\")
	 */
	const decoded: string | null = decode(inputPath.slice(parse(inputPath).root.length))
	if (decoded === null) {
		throw new IStaticError(httpStatus.BadRequest.status, `${httpStatus.BadRequest.message()}: failed to decode`)
	}
	let relative: string = decoded
	if (opts.index && trailingSlash) {
		relative += opts.index
	}
	/**
	 * 拼接为安全的绝对路径, 避免形如 "../" 跳出目录
	 */
	let path: string = resolveSafePath(opts.root, relative)
	if (!opts.hidden && isHidden(opts.root, path)) {
		return null
	}
	/**
	 * 无扩展名时按顺序尝试补全, 记录首个命中的文件
	 */
	if (opts.extensions && !/\./.test(basename(path))) {
		for (const ext of opts.extensions) {
			const candidate: fs.Stats | null = await statOrNull(`${path}${ext}`)
			if (candidate?.isFile()) {
				return { path: `${path}${ext}`, stats: candidate }
			}
		}
	}
	let stats: fs.Stats | null = await statOrNull(path)
	if (stats?.isDirectory()) {
		if (!opts.format || !opts.index) {
			return null
		}
		path = join(path, opts.index)
		stats = await statOrNull(path)
	}
	if (!stats || !stats.isFile()) {
		return null
	}
	/**
	 * 经符号链接逃出 root 的文件按未命中处理, 不暴露其是否存在
	 */
	if (!(await isRealPathInsideRoot(opts.root, path))) {
		return null
	}
	return { path, stats }
}

/**
 * 预压缩协商
 * 		- 在最终命中的文件确定后进行, 保证 /about -> about.html -> about.html.br 的顺序正确
 * 		- 客户端接受 br + 开启 brotli + 磁盘存在 .br 文件时优先返回 .br, 其次 .gz
 */
async function negotiatePrecompressed(
	ctx: koa.Context,
	path: string,
	opts: TResolvedSendFileOptions
): Promise<{ path: string; stats: fs.Stats; encoding: 'br' | 'gzip'; ext: string } | null> {
	const candidates: Array<{ enabled: boolean; encoding: 'br' | 'gzip'; ext: string }> = [
		{ enabled: opts.brotli, encoding: 'br', ext: '.br' },
		{ enabled: opts.gzip, encoding: 'gzip', ext: '.gz' },
	]
	for (const candidate of candidates) {
		if (!candidate.enabled || ctx.acceptsEncodings(candidate.encoding, 'identity') !== candidate.encoding) {
			continue
		}
		const stats: fs.Stats | null = await statOrNull(path + candidate.ext)
		if (stats?.isFile() && (await isRealPathInsideRoot(opts.root, path + candidate.ext))) {
			return { path: path + candidate.ext, stats, encoding: candidate.encoding, ext: candidate.ext }
		}
	}
	return null
}

function buildCacheControl(filePath: string, opts: TResolvedSendFileOptions): string {
	const custom: string | undefined = opts.cacheControl?.(filePath)
	if (custom) {
		return custom
	}
	const directives: Array<string> = [`max-age=${Math.max(0, Math.floor(opts.maxAge / 1000))}`]
	if (opts.immutable) {
		directives.push('immutable')
	}
	return directives.join(', ')
}

/**
 * 将请求路径解析为磁盘上的物理文件, 并写入响应
 *
 * 		输入:
 * 			ctx: Koa 上下文
 * 			inputPath: 请求路径(已去掉部署前缀, 以 "/" 开头)
 * 			opts: resolveSendFileOptions 归一化后的选项
 * 		输出:
 * 			- 命中: 返回实际发送文件的绝对路径 (含协商缓存命中返回 304 的情况)
 * 			- 未命中: 返回 undefined, 不修改响应
 * 		异常:
 * 			- 路径非法 (解码失败 / NULL 字节 / 越界): 400 / 403
 * 			- 其它文件系统错误: 原样抛出, 由上层按 500 处理
 *
 * 		响应:
 * 			- Content-Type 按原始文件扩展名推断
 * 			- Content-Length / Last-Modified / 弱 ETag / Cache-Control
 * 			- 提供预压缩文件时下发 Content-Encoding, 并追加 Vary: Accept-Encoding
 * 			- If-None-Match / If-Modified-Since 命中时返回 304
 * 			- HEAD 请求只下发响应头, 不创建读取流 (句柄已在返回前关闭)
 */
async function sendFile(ctx: koa.Context, inputPath: string, opts: TResolvedSendFileOptions): Promise<string | undefined> {
	const resolved: { path: string; stats: fs.Stats } | null = await resolveFile(inputPath, opts)
	if (!resolved) {
		return undefined
	}
	let path: string = resolved.path
	let encoding: 'br' | 'gzip' | '' = ''
	let encodingExt: string = ''
	if (opts.brotli || opts.gzip) {
		ctx.vary('Accept-Encoding')
		const precompressed = await negotiatePrecompressed(ctx, path, opts)
		if (precompressed) {
			path = precompressed.path
			encoding = precompressed.encoding
			encodingExt = precompressed.ext
		}
	}
	/**
	 * 先打开文件拿到句柄, 再写响应头与响应体
	 * 		- 打开失败时错误在中间件链内抛出, 由 errorHandler 统一处理 (保留安全头 / X-Request-Id / CORS 等响应头)
	 * 		- 响应头使用句柄 fstat 得到的大小与修改时间, 消除 stat 与读取之间文件被替换导致 Content-Length 不一致的窗口
	 * 		- 文件在 resolveFile 之后被删除 (ENOENT / ENOTDIR) 时按未命中处理
	 */
	let handle: fs.promises.FileHandle
	try {
		handle = await fs.promises.open(path, 'r')
	} catch (e: any) {
		if (e?.code === 'ENOENT' || e?.code === 'ENOTDIR') {
			return undefined
		}
		throw e
	}
	/**
	 * 句柄交给读取流后由流负责关闭 (autoClose), 其余分支 (304 / 416 / HEAD / 异常) 在 finally 中关闭
	 */
	let handedOff: boolean = false
	try {
		const stats: fs.Stats = await handle.stat()
		if (!stats.isFile()) {
			return undefined
		}
		if (encoding) {
			ctx.set('Content-Encoding', encoding)
		}
		return writeFileResponse(ctx, path, stats, encodingExt, opts, (range: { start: number; end: number } | null): fs.ReadStream => {
			handedOff = true
			return range ? handle.createReadStream({ start: range.start, end: range.end }) : handle.createReadStream()
		})
	} finally {
		if (!handedOff) {
			await handle.close().catch((): void => {})
		}
	}
}

/**
 * 写入响应头, 并在需要响应体时调用 createStream 创建读取流
 */
function writeFileResponse(
	ctx: koa.Context,
	path: string,
	stats: fs.Stats,
	encodingExt: string,
	opts: TResolvedSendFileOptions,
	createStream: (range: { start: number; end: number } | null) => fs.ReadStream
): string {
	opts.setHeaders?.(ctx.res, path, stats)
	ctx.status = httpStatus.OK.status
	if (!ctx.response.get('Content-Type')) {
		ctx.type = fileType(path, encodingExt)
	}
	ctx.set('Content-Length', String(stats.size))
	if (opts.lastModified && !ctx.response.get('Last-Modified')) {
		ctx.set('Last-Modified', stats.mtime.toUTCString())
	}
	if (opts.etag && !ctx.response.get('ETag')) {
		/**
		 * 弱 ETag: 大小 + 修改时间 + 编码, 不读取文件内容计算哈希
		 * 同一文件的 br / gz / 原始版本内容不同, 编码需参与计算
		 */
		ctx.set('ETag', `W/"${stats.size.toString(16)}-${Math.floor(stats.mtimeMs).toString(16)}${encodingExt}"`)
	}
	if (!ctx.response.get('Cache-Control')) {
		ctx.set('Cache-Control', buildCacheControl(encodingExt ? path.slice(0, -encodingExt.length) : path, opts))
	}
	/**
	 * 协商缓存: ctx.fresh 比较 If-None-Match / If-Modified-Since 与当前 ETag / Last-Modified
	 * 命中时返回 304, Koa 会自动去掉响应体与 Content-Length / Content-Type
	 */
	if (ctx.fresh) {
		ctx.status = httpStatus.NotModified.status
		return path
	}
	/**
	 * Range 请求 (仅原始文件; 预压缩文件的字节区间与原始文件不对应)
	 */
	let range: { start: number; end: number } | null = null
	if (opts.acceptRanges && !encodingExt) {
		ctx.set('Accept-Ranges', 'bytes')
		const rangeHeader: string = ctx.get('Range')
		if (rangeHeader && isIfRangeFresh(ctx)) {
			const parsed: { start: number; end: number } | 'unsatisfiable' | null = parseRange(rangeHeader, stats.size)
			if (parsed === 'unsatisfiable') {
				ctx.status = httpStatus.RangeNotSatisfiable.status
				ctx.set('Content-Range', `bytes */${stats.size}`)
				ctx.type = 'text/plain'
				ctx.body = httpStatus.RangeNotSatisfiable.message()
				return path
			}
			if (parsed) {
				range = parsed
				ctx.status = httpStatus.PartialContent.status
				ctx.set('Content-Range', `bytes ${parsed.start}-${parsed.end}/${stats.size}`)
				ctx.set('Content-Length', String(parsed.end - parsed.start + 1))
			}
		}
	}
	if (ctx.method === 'HEAD') {
		return path
	}
	/**
	 * 以文件流的形式写入响应体, 由 koa 自动 pipe, 响应结束或中断时自动销毁流并关闭句柄
	 */
	ctx.body = createStream(range)
	return path
}

/**
 * 从静态资源目录提供文件服务
 *      - 仅处理 GET / HEAD 请求
 *      - 默认命中即写入响应; defer 为 true 时置于 next() 之后处理
 *      - 未命中按 fallthrough 交给后续中间件或直接 404; 路径非法返回 400 / 403; 其他错误照常抛出
 */
export type TStaticOptions = TSendFileOptions & {
	/**
	 * URL 前缀, 仅处理以该前缀开头的请求, 并在映射文件前去掉前缀
	 * 例: basePath = '/example/' 时 /example/js/a.js  ->  <root>/js/a.js
	 * 默认: 不限制
	 */
	basePath?: string
	/**
	 * 命中后置于 next() 之后处理(让其他中间件优先)
	 * 默认: false
	 */
	defer?: boolean
	/**
	 * 未命中文件时是否交给后续中间件
	 * 默认: true
	 * 		- true: 调用 next()
	 * 		- false: 直接返回 404
	 * 		- 函数: 按请求判断, 入参为去掉 basePath 后的路径
	 */
	fallthrough?: boolean | ((relativePath: string, ctx: koa.Context) => boolean)
	/**
	 * 额外的请求过滤, 返回 false 时跳过本中间件
	 * 入参为去掉 basePath 后的路径
	 */
	filter?: (relativePath: string, ctx: koa.Context) => boolean
}
export function iStatic(options: TStaticOptions): koa.Middleware {
	const opts: TResolvedSendFileOptions = resolveSendFileOptions(options)
	const basePath: string = options.basePath || ''
	const shouldFallthrough = (relativePath: string, ctx: koa.Context): boolean => {
		if (typeof options.fallthrough === 'function') {
			return options.fallthrough(relativePath, ctx)
		}
		return options.fallthrough !== false
	}
	/**
	 * 返回去掉前缀后的路径; 方法或前缀不匹配时返回 null 表示跳过
	 */
	const matchPath = (ctx: koa.Context): string | null => {
		if (ctx.method !== 'GET' && ctx.method !== 'HEAD') {
			return null
		}
		if (basePath && !ctx.path.startsWith(basePath)) {
			return null
		}
		const relative: string = '/' + ctx.path.slice(basePath.length).replace(/^\/+/, '')
		if (options.filter && !options.filter(relative, ctx)) {
			return null
		}
		return relative
	}
	const respondNotFound = (ctx: koa.Context): void => {
		ctx.status = httpStatus.NotFound.status
		ctx.body = httpStatus.NotFound.message()
	}
	if (!options.defer) {
		return async function (ctx: koa.Context, next: koa.Next): Promise<void> {
			const relative: string | null = matchPath(ctx)
			if (relative === null) {
				await next()
				return
			}
			const done: string | undefined = await sendFile(ctx, relative, opts)
			if (done) {
				return
			}
			if (shouldFallthrough(relative, ctx)) {
				await next()
				return
			}
			respondNotFound(ctx)
		}
	}
	return async function (ctx: koa.Context, next: koa.Next): Promise<void> {
		await next()
		if (ctx.body != null || ctx.status !== httpStatus.NotFound.status) {
			return
		}
		const relative: string | null = matchPath(ctx)
		if (relative === null) {
			return
		}
		const done: string | undefined = await sendFile(ctx, relative, opts)
		if (!done && !shouldFallthrough(relative, ctx)) {
			respondNotFound(ctx)
		}
	}
}
