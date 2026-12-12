import koa from 'koa'
import { Stream } from 'stream'
import { TKoaContextExtend } from '../../types/services'
import { compressBuffer, createCompressor, TCompressor, TEncodingType, toBuffer } from '../../utils/stream'
import { httpStatus } from '../../utils/HttpStatus'

const SERVER_ENCODING_PREFERENCE: ReadonlyArray<TEncodingType> = ['br', 'gzip', 'deflate']

type TCompressOptions = {
	/**
	 * 压缩下限阈值(字节)
	 * Buffer / string / 对象按实际字节数判断
	 * 流按 Content-Length 判断, 长度未知的流始终压缩
	 */
	threshold?: number
	/**
	 * Brotli 压缩质量 (0 - 11)
	 * 动态内容默认取较低档以平衡 CPU 与压缩率
	 */
	brotliQuality?: number
	/**
	 * 流式压缩阈值(字节)
	 * 默认 512KB
	 * 响应体为 Buffer/string 且大小 >= 该阈值时改用流式压缩:
	 * 		- zlib 异步接口本身在线程池中执行, 不阻塞事件循环
	 * 		- 采用流式输出的, 降低峰值内存, 优化首批数据输出
	 */
	streamThreshold?: number
}

/**
 * 可压缩的 MIME 类型(只匹配去掉参数后的完整类型, 不做子串匹配)
 * 		- text/event-stream 除外: zlib 会攒满内部缓冲区才输出, SSE 事件会被延迟
 * 		- 已压缩格式(图片 / 视频 / zip / woff2 等)不在列表中
 */
const COMPRESSIBLE_TYPE_REGEX: RegExp =
	/^(?:text\/(?!event-stream$)[\w.+-]+|application\/(?:json|javascript|x-javascript|ecmascript|xml|wasm|[\w.-]+\+(?:json|xml))|image\/svg\+xml|font\/(?:ttf|otf))$/i
const NO_TRANSFORM_REGEX: RegExp = /(?:^|,)\s*no-transform\s*(?:,|$)/i

/**
 * 判断内容类型是否需要压缩
 */
function isCompressibleType(type: string): boolean {
	return !!type && COMPRESSIBLE_TYPE_REGEX.test(type.trim())
}

/**
 * 依据 Accept-Encoding 协商压缩算法
 * 使用 Koa 内置的 acceptsEncodings (negotiator), 遵守 q 值: br;q=0 表示拒绝 br
 * 按 br > gzip > deflate 的服务端偏好在客户端接受的算法中选取, identity 或无可用算法时返回 null
 *
 * Accept-Encoding 协商结果缓存
 * 		- 实际流量中 Accept-Encoding 取值很少(各浏览器固定几种), 缓存后多数请求无需重复解析
 * 		- 限制条目数与键长度, 防止被构造的随机头撑大内存
 */
const ENCODING_CACHE_MAX_SIZE: number = 128
const ENCODING_CACHE_MAX_KEY_LENGTH: number = 256
const encodingCache: Map<string, TEncodingType | null> = new Map()
function selectEncoding(ctx: TKoaContextExtend): TEncodingType | null {
	const header: string = ctx.get('Accept-Encoding')
	/**
	 * 未携带 Accept-Encoding 时 negotiator 视为接受任意编码, 此处按不压缩处理
	 */
	if (!header) {
		return null
	}
	const cached: TEncodingType | null | undefined = encodingCache.get(header)
	if (cached !== undefined) {
		return cached
	}
	/**
	 * 逐个判断客户端是否接受 (q > 0), 按服务端偏好取第一个
	 * 不能一次传入多个候选: q 值相同时 negotiator 按客户端头中的顺序选择, "gzip, br" 会选中 gzip
	 */
	let selected: TEncodingType | null = null
	for (const encoding of SERVER_ENCODING_PREFERENCE) {
		if (ctx.acceptsEncodings(encoding) === encoding) {
			selected = encoding
			break
		}
	}
	if (header.length <= ENCODING_CACHE_MAX_KEY_LENGTH) {
		if (encodingCache.size >= ENCODING_CACHE_MAX_SIZE) {
			encodingCache.clear()
		}
		encodingCache.set(header, selected)
	}
	return selected
}

/**
 * 把源流接入压缩流
 * 		- 不使用 stream.pipeline: pipeline 会把源流的错误再转给压缩流, Koa 在源流和压缩流上都挂了 error 监听, 同一个错误会上报两次
 * 		- 源流出错时:
 * 			- Koa 先通过源流上的 error 监听处理: 响应头未发送则返回 500 并结束响应
 * 			- 响应头已发送时 Koa 不会结束响应 (ctx.onerror 直接 return), 此处主动销毁 socket, 否则客户端会一直等到超时
 * 		- 客户端中断时 Koa 的 onFinish 会同时销毁源流与压缩流, 释放文件句柄
 */
function pipeCompressed(ctx: TKoaContextExtend, source: NodeJS.ReadableStream, compressor: TCompressor): TCompressor {
	source.once('error', (): void => {
		compressor.destroy()
		if (!ctx.res.writableEnded) {
			ctx.res.destroy()
		}
	})
	source.pipe(compressor)
	return compressor
}

/**
 * 压缩后的表示与原始字节不同, 强 ETag 必须改为弱 ETag (RFC 9110 8.8.3)
 * 否则缓存 / CDN 可能把压缩与未压缩两种表示当作同一份字节内容
 */
function weakenETag(ctx: TKoaContextExtend): void {
	const etag: string = ctx.response.get('ETag')
	if (etag && !etag.startsWith('W/')) {
		ctx.set('ETag', `W/${etag}`)
	}
}

export function compress(options: TCompressOptions = {}): (ctx: TKoaContextExtend, next: koa.Next) => Promise<void> {
	const threshold: number = options.threshold ?? 1024
	const brotliQuality: number = options.brotliQuality ?? 4
	const streamThreshold: number = options.streamThreshold ?? 512 * 1024
	return async (ctx: TKoaContextExtend, next: koa.Next): Promise<void> => {
		ctx.vary('Accept-Encoding')
		await next()
		const body: unknown = ctx.body
		if (body == null || ctx.method === 'HEAD') {
			return
		}
		if (
			ctx.status === httpStatus.NoContent.status ||
			ctx.status === httpStatus.ResetContent.status ||
			ctx.status === httpStatus.NotModified.status
		) {
			return
		}
		/**
		 * 206 分段响应: Content-Range 描述的是原始字节区间, 压缩后区间失效
		 */
		if (ctx.status === httpStatus.PartialContent.status || ctx.response.get('Content-Range')) {
			return
		}
		/**
		 * 响应头已发送(例如上游已开始 pipe 流)时, 无法再改写 Content-Encoding / 替换响应体
		 */
		if (ctx.headerSent || !ctx.writable) {
			return
		}
		if (ctx.response.get('Content-Encoding')) {
			return
		}
		if (!isCompressibleType(ctx.type)) {
			return
		}
		/**
		 * Cache-Control: no-transform 要求中间环节不得改写响应体
		 */
		if (NO_TRANSFORM_REGEX.test(ctx.response.get('Cache-Control'))) {
			return
		}
		/**
		 * 可读流: 挂接压缩 Transform, 保持流式, 不缓冲整个响应
		 * 上游已设置 Content-Length (如静态文件) 时同样遵守 threshold, 小文件不压缩
		 */
		if (body instanceof Stream) {
			const length: number | undefined = ctx.response.get('Content-Length') ? ctx.response.length : undefined
			if (length !== undefined && length < threshold) {
				return
			}
			const encoding: TEncodingType | null = selectEncoding(ctx)
			if (!encoding) {
				return
			}
			ctx.set('Content-Encoding', encoding)
			ctx.res.removeHeader('Content-Length')
			weakenETag(ctx)
			ctx.body = pipeCompressed(ctx, body as unknown as NodeJS.ReadableStream, createCompressor(encoding, brotliQuality, length))
			return
		}
		/**
		 * Buffer / string / 普通对象
		 */
		const raw: Buffer | null = toBuffer(body)
		if (!raw) {
			return
		}
		const encoding: TEncodingType | null = raw.length < threshold ? null : selectEncoding(ctx)
		if (!encoding) {
			/**
			 * 对象已序列化过一次, 直接回写, 避免 Koa 输出时再次 JSON.stringify
			 * Content-Type 在赋值对象时已被 Koa 设为 application/json, 回写 Buffer 不修改此 Header 属性
			 */
			if (raw !== body && typeof body !== 'string') {
				ctx.body = raw
			}
			return
		}
		ctx.set('Content-Encoding', encoding)
		weakenETag(ctx)
		/**
		 * 大体积内容: 直接写入压缩流, 分块输出
		 * 压缩后长度未知, 移除 Content-Length, 采用 chunked 传输
		 */
		if (raw.length >= streamThreshold) {
			ctx.res.removeHeader('Content-Length')
			const compressor: TCompressor = createCompressor(encoding, brotliQuality, raw.length)
			compressor.end(raw)
			ctx.body = compressor
			return
		}
		/**
		 * 小体积内容: 整体异步压缩, 由 Koa 根据 Buffer 设置 Content-Length
		 */
		ctx.body = await compressBuffer(encoding, raw, brotliQuality)
	}
}
