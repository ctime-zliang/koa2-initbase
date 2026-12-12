import { toNumber } from '../utils/parseValue'
import { ENV_RUN_MODE } from './config'
import { EEnvMode } from './env'

const requestTimeout: number = Math.max(0, toNumber(process.env.ENV_SERVER_REQUEST_TIMEOUT, 30000))
const rawHeadersTimeout: number = Math.max(1000, toNumber(process.env.ENV_SERVER_HEADERS_TIMEOUT, 20000))
export const serverConfig = Object.freeze({
	/**
	 * 默认仅监听本机 127.0.0.1
	 * 容器部署或需要外部直接访问时设置 ENV_SERVER_HOST = 0.0.0.0
	 */
	host: process.env.ENV_SERVER_HOST || process.env.SSR_HOST || '127.0.0.1',
	port: toNumber(process.env.ENV_SERVER_PORT, toNumber(process.env.SSR_PORT, 6900)),
	/**
	 * 空闲 keep-alive 连接保持时长 (ms)
	 * 需大于前置负载均衡 /Nginx 的空闲超时(常见 60s), 否则 LB 复用已被 Node 关闭的连接会间歇性 502
	 */
	keepAliveTimeout: toNumber(process.env.ENV_SERVER_KEEP_ALIVE_TIMEOUT, 65000),
	/**
	 * 接收完整请求头的超时 (ms), 用于限制慢速请求头攻击 (slowloris)
	 * 默认 20s
	 * 现代 Node 中该值与 keepAliveTimeout 无关, 无需大于 keepAliveTimeout
	 * requestTimeout > 0 时不超过 requestTimeout
	 */
	headersTimeout: requestTimeout > 0 ? Math.min(rawHeadersTimeout, requestTimeout) : rawHeadersTimeout,
	/**
	 * 接收完整请求(含请求体)的超时 (ms), 0 表示不限制
	 */
	requestTimeout,
	/**
	 * 关闭等待时长 (ms), 超时后强制退出
	 */
	shutdownTimeout: toNumber(process.env.ENV_SERVER_SHUTDOWN_TIMEOUT, 10000),
	/**
	 * 摘流等待 (ms): 收到停止信号后, 健康检查先返回 503 并保持服务该时长, 让负载均衡摘除实例后再停止接收新连接
	 * 开发模式默认 0; 该时长计入 shutdownTimeout 之外
	 */
	shutdownDrainDelay: Math.max(0, toNumber(process.env.ENV_SERVER_SHUTDOWN_DRAIN_DELAY, ENV_RUN_MODE === EEnvMode.Development ? 0 : 5000)),
})
