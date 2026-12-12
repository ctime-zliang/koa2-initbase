import '../envs/setup'
import { toNumber } from '../utils/parseValue'

/**
 * 代理请求相关限制
 */
export const proxyRequestConfig = Object.freeze({
	/**
	 * 单次请求超时 (ms)
	 */
	timeout: toNumber(process.env.ENV_PROXY_REQUEST_TIMEOUT, 10000),
	/**
	 * 最大重定向次数
	 */
	maxRedirects: toNumber(process.env.ENV_PROXY_REQUEST_MAX_REDIRECTS, 3),
	/**
	 * 响应体最大字节数 (默认 10MB), 防止内存过爆
	 */
	maxContentLength: toNumber(process.env.ENV_PROXY_REQUEST_MAX_CONTENT_LENGTH, 10 * 1024 * 1024),
	/**
	 * keepAlive Agent 的最大 socket 数
	 */
	maxSockets: toNumber(process.env.ENV_PROXY_REQUEST_MAX_SOCKETS, 128),
	/**
	 * keepAlive Agent 的最大空闲 socket 数
	 */
	maxFreeSockets: toNumber(process.env.ENV_PROXY_REQUEST_MAX_FREE_SOCKETS, 32),
})
