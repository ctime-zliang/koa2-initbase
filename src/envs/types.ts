import type { EEnvMode } from '../config/env'

export interface IServerEnv {
	/**
	 * ============================= 运行环境 =============================
	 **/
	ENV_RUN_MODE: `${EEnvMode}`

	/**
	 * ============================= 路径 =============================
	 **/
	ENV_BASE_PATH: string

	/**
	 * ============================= HTTP 服务 =============================
	 **/
	ENV_SERVER_HOST: string
	ENV_SERVER_PORT: string
	ENV_SERVER_KEEP_ALIVE_TIMEOUT: string
	ENV_SERVER_HEADERS_TIMEOUT: string
	ENV_SERVER_REQUEST_TIMEOUT: string
	ENV_SERVER_SHUTDOWN_DRAIN_DELAY: string
	ENV_SERVER_SHUTDOWN_TIMEOUT: string

	/**
	 * ============================= 反向代理 =============================
	 **/
	ENV_TRUST_PROXY: string
	ENV_PROXY_HOPS: string
	ENV_PUBLIC_ORIGIN: string

	/**
	 * ============================= 日志 =============================
	 **/
	ENV_LOG_LEVEL: string
	ENV_LOG_FORMAT: string
	ENV_LOG_LOCAL_FILE_ENABLED: string
	ENV_LOG_REDACT_PARAMS: string

	/**
	 * ============================= 请求体 (仅 /api) =============================
	 **/
	ENV_BODY_JSON_LIMIT: string
	ENV_BODY_FORM_LIMIT: string
	ENV_BODY_TEXT_LIMIT: string

	/**
	 * ============================= CORS (仅 /api) =============================
	 **/
	ENV_CORS_ALLOW_ORIGINS: string
	ENV_CORS_CREDENTIALS: string
	ENV_CORS_MAX_AGE: string

	/**
	 * ============================= 安全响应头 =============================
	 **/
	ENV_SECURITY_REFERRER_POLICY: string
	ENV_SECURITY_COOP: string
	ENV_SECURITY_PERMISSIONS_POLICY: string
	ENV_SECURITY_CSP: string
	ENV_SECURITY_HSTS_ENABLE: string
	ENV_SECURITY_HSTS_MAX_AGE?: string
	ENV_SECURITY_HSTS_INCLUDE_SUBDOMAINS?: string
	ENV_SECURITY_HSTS_PRELOAD?: string

	/**
	 * ============================= 模板 (仅 koa-app) =============================
	 **/
	ENV_VIEW_CACHE: string

	/**
	 * ============================= 代理请求 (utils/proxyRequest) =============================
	 **/
	/**
	 * 单次请求超时 (ms)
	 */
	ENV_PROXY_REQUEST_TIMEOUT: string
	/**
	 * 最大重定向次数
	 */
	ENV_PROXY_REQUEST_MAX_REDIRECTS: string
	/**
	 * 响应体最大字节数 (默认 10MB = 10485760), 防止内存过爆
	 */
	ENV_PROXY_REQUEST_MAX_CONTENT_LENGTH: string
	/**
	 * keepAlive Agent 的最大 socket 数
	 */
	ENV_PROXY_REQUEST_MAX_SOCKETS: string
	/**
	 * keepAlive Agent 的最大空闲 socket 数
	 */
	ENV_PROXY_REQUEST_MAX_FREE_SOCKETS: string
}
