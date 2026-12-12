import zlib from 'zlib'
import { promisify } from 'util'
import { text } from 'stream/consumers'

export type TEncodingType = 'br' | 'gzip' | 'deflate'
export type TCompressor = zlib.BrotliCompress | zlib.Gzip | zlib.Deflate

const gzipAsync: (buf: zlib.InputType, options: zlib.ZlibOptions) => Promise<Buffer> = promisify(zlib.gzip)
const deflateAsync: (buf: zlib.InputType, options: zlib.ZlibOptions) => Promise<Buffer> = promisify(zlib.deflate)
const brotliAsync: (buf: zlib.InputType, options: zlib.BrotliOptions) => Promise<Buffer> = promisify(zlib.brotliCompress)

/**
 * Brotli 参数
 * 已知原始大小时传入 SIZE_HINT, 编码器据此选择合适的窗口, 小响应占用更少内存
 */
function brotliOptions(quality: number, sizeHint?: number): zlib.BrotliOptions {
	const params: Record<number, number> = { [zlib.constants.BROTLI_PARAM_QUALITY]: quality }
	if (sizeHint && sizeHint > 0) {
		params[zlib.constants.BROTLI_PARAM_SIZE_HINT] = sizeHint
	}
	return { params }
}

/**
 * 把响应体转为 Buffer
 * 		- Buffer: 原样返回
 * 		- string: UTF-8 编码
 * 		- 普通对象 / 数组: 与 Koa 一致按 JSON 序列化
 * 		- 其它类型: 返回 null, 不压缩
 */
export function toBuffer(body: unknown): Buffer | null {
	if (Buffer.isBuffer(body)) {
		return body
	}
	if (typeof body === 'string') {
		return Buffer.from(body, 'utf-8')
	}
	if (body !== null && typeof body === 'object') {
		return Buffer.from(JSON.stringify(body), 'utf-8')
	}
	return null
}

/**
 * 创建对应算法的压缩 Transform 流
 */
export function createCompressor(encoding: TEncodingType, brotliQuality: number, sizeHint?: number): TCompressor {
	if (encoding === 'br') {
		return zlib.createBrotliCompress(brotliOptions(brotliQuality, sizeHint))
	}
	if (encoding === 'gzip') {
		return zlib.createGzip()
	}
	return zlib.createDeflate()
}

/**
 * 选取对应算法异步压缩一段 Buffer
 */
export async function compressBuffer(encoding: TEncodingType, buffer: Buffer, brotliQuality: number): Promise<Buffer> {
	const brotliOptions = (quality: number, sizeHint?: number): zlib.BrotliOptions => {
		const params: Record<number, number> = { [zlib.constants.BROTLI_PARAM_QUALITY]: quality }
		if (sizeHint && sizeHint > 0) {
			params[zlib.constants.BROTLI_PARAM_SIZE_HINT] = sizeHint
		}
		return { params }
	}
	if (encoding === 'br') {
		return brotliAsync(buffer, brotliOptions(brotliQuality, buffer.length))
	}
	if (encoding === 'gzip') {
		return gzipAsync(buffer, {})
	}
	return deflateAsync(buffer, {})
}

/**
 * 把 Node 可读流完整读取为字符串
 * prerenderToNodeStream 返回的 prelude 是 Node Readable 流, 需要完整读取后拆分 head 标签/填入模板
 *
 * 		使用 Node 内置的 stream/consumers.text:
 * 			- 按 UTF-8 流式解码, 多字节字符(如中文)被拆在两个 chunk 之间时不会乱码
 * 			- 源流出错(例如渲染被 abort)时 Promise 会 reject, 不会挂起
 */
export function streamToString(stream: NodeJS.ReadableStream): Promise<string> {
	return text(stream)
}
