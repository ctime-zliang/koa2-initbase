import type { IServerEnv } from './types'

export default {
	/**
	 * ============================= 运行环境 =============================
	 **/
	ENV_RUN_MODE: 'development',

	/**
	 * ============================= 路径 =============================
	 **/
	ENV_BASE_PATH: '/',

	/**
	 * ============================= HTTP 服务 =============================
	 **/
	/**
	 * 容器内必须监听所有网卡, 否则端口映射 / 容器网络无法访问
	 */
	ENV_SERVER_HOST: '127.0.0.1',
	/**
	 * 容器内端口, 与 Dockerfile EXPOSE 及端口映射保持一致
	 */
	ENV_SERVER_PORT: '12001',
	/**
	 * 需大于前置 Nginx upstream keepalive_timeout / 云 LB 空闲超时 (常见 60s), 避免间歇 502
	 */
	ENV_SERVER_KEEP_ALIVE_TIMEOUT: '65000',
	/**
	 * 接收完整请求头超时, 防 slowloris
	 */
	ENV_SERVER_HEADERS_TIMEOUT: '20000',
	/**
	 * 接收完整请求(含请求体)超时
	 */
	ENV_SERVER_REQUEST_TIMEOUT: '30000',
	/**
	 * 摘流等待: 收到 SIGTERM 后健康检查先返回 503, 等 LB 摘除实例
	 */
	ENV_SERVER_SHUTDOWN_DRAIN_DELAY: '0',
	/**
	 * 优雅关闭等待
	 *      DRAIN_DELAY + SHUTDOWN_TIMEOUT (9s) 需小于 docker stop 宽限期 (默认 10s), 超出会被 SIGKILL
	 *      调大前需同步调大 compose stop_grace_period / K8s terminationGracePeriodSeconds
	 */
	ENV_SERVER_SHUTDOWN_TIMEOUT: '6000',

	/**
	 * ============================= 反向代理 =============================
	 **/
	/**
	 * 本地直连, 不经过代理
	 */
	ENV_TRUST_PROXY: 'true',
	/**
	 * 可信代理层数: 仅 Nginx 为 1; CDN/SLB + Nginx 为 2
	 */
	ENV_PROXY_HOPS: '1',
	/**
	 * development 模式下可留空, 此时使用请求的 Host
	 */
	ENV_PUBLIC_ORIGIN: '',

	/**
	 * ============================= 日志 =============================
	 **/
	ENV_LOG_LEVEL: 'log',
	ENV_LOG_FORMAT: 'pretty',
	ENV_LOG_LOCAL_FILE_ENABLED: 'true',
	/**
	 * 追加到默认脱敏列表 (token/code/password/... 已内置), 逗号分隔
	 */
	ENV_LOG_REDACT_PARAMS: '',

	/**
	 * ============================= 请求体 (仅 /api) =============================
	 **/
	ENV_BODY_JSON_LIMIT: '1mb',
	ENV_BODY_FORM_LIMIT: '1mb',
	ENV_BODY_TEXT_LIMIT: '1mb',

	/**
	 * ============================= CORS (仅 /api) =============================
	 **/
	/**
	 * 留空表示不放行跨域; 需要时填写明确来源, 逗号分隔, 禁止与 credentials 同时使用 *
	 */
	ENV_CORS_ALLOW_ORIGINS: '',
	ENV_CORS_CREDENTIALS: 'true',
	/**
	 * Chromium 上限 600s, 配置更大也按 7200 生效
	 */
	ENV_CORS_MAX_AGE: '600',

	/**
	 * ============================= 安全响应头 =============================
	 **/
	ENV_SECURITY_REFERRER_POLICY: 'strict-origin-when-cross-origin',
	/**
	 * 登录若使用弹窗 (window.opener), 改为 same-origin-allow-popups
	 */
	ENV_SECURITY_COOP: 'same-origin-allow-popups',
	ENV_SECURITY_PERMISSIONS_POLICY: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
	/**
	 * 只加不影响内联脚本/样式的指令; frame-ancestors 由 ENV_IFRAME_PARENT_ORIGINS 生成
	 */
	ENV_SECURITY_CSP: '',
	ENV_SECURITY_HSTS_ENABLE: 'false',
	/**
	 * HSTS max-age 0
	 */
	ENV_SECURITY_HSTS_MAX_AGE: '0',
	/**
	 * 确认该域名下所有子域都已支持 HTTPS 后再开启
	 */
	ENV_SECURITY_HSTS_INCLUDE_SUBDOMAINS: '',
	ENV_SECURITY_HSTS_PRELOAD: '',

	/**
	 * ============================= 模板 (仅 koa-app) =============================
	 **/
	ENV_VIEW_CACHE: 'false',

	/**
	 * ============================= 代理请求 (utils/proxyRequest) =============================
	 **/
	/**
	 * 单次请求超时 (ms)
	 */
	ENV_PROXY_REQUEST_TIMEOUT: '10000',
	/**
	 * 最大重定向次数
	 */
	ENV_PROXY_REQUEST_MAX_REDIRECTS: '3',
	/**
	 * 响应体最大字节数 (默认 10MB = 10485760), 防止内存过爆
	 */
	ENV_PROXY_REQUEST_MAX_CONTENT_LENGTH: '10485760',
	/**
	 * keepAlive Agent 的最大 socket 数
	 */
	ENV_PROXY_REQUEST_MAX_SOCKETS: '128',
	/**
	 * keepAlive Agent 的最大空闲 socket 数
	 */
	ENV_PROXY_REQUEST_MAX_FREE_SOCKETS: '32',
} satisfies IServerEnv
