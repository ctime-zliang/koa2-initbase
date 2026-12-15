import { toBoolean, toNumber } from '../utils/parseValue'
import { ENV_RUN_MODE } from './config'
import { EEnvMode } from './env'
import { ELoggerBlock } from './logger.config'

/**
 * 解析站点对外 origin (ENV_PUBLIC_ORIGIN)
 * 配置后 SSR 渲染使用该 origin 拼接请求 URL, 不再信任请求中的 Host 头 (可被客户端伪造)
 * 非法值在启动阶段直接报错
 */
function resolvePublicOrigin(raw: string): string {
	if (!raw) {
		return ''
	}
	let url: URL
	try {
		url = new URL(raw)
	} catch {
		throw new Error(`[${ELoggerBlock.System}/security-config] Invalid PUBLIC_ORIGIN: ${raw}`)
	}
	if (url.protocol !== 'http:' && url.protocol !== 'https:') {
		throw new Error(`[${ELoggerBlock.System}/security-config] PUBLIC_ORIGIN must use http/https: ${raw}`)
	}
	return url.origin
}

export const securityHeaderConfig = Object.freeze({
	/**
	 * 是否信任反向代理的 X-Forwarded-* 头
	 * 部署在 Nginx / LB 之后时必须开启, 否则 ctx.protocol / ctx.secure / ctx.ip 取到的是代理到 Node 这一跳的值
	 */
	trustProxy: toBoolean(process.env.ENV_TRUST_PROXY, false),
	/**
	 * Referrer-Policy 取值
	 * 默认 strict-origin-when-cross-origin (浏览器默认值)
	 * 跨域只发送 origin, 不泄露路径与查询参数
	 */
	referrerPolicy: process.env.ENV_SECURITY_REFERRER_POLICY || 'strict-origin-when-cross-origin',
	/**
	 * Cross-Origin-Opener-Policy 取值
	 * 		- 取值 same-origin 会切断 OAuth/支付弹窗的 window.opener, 有此类需求时改为 same-origin-allow-popups
	 * 		- 取值 off 表示不下发
	 */
	coop: process.env.ENV_SECURITY_COOP || 'same-origin-allow-popups',
	/**
	 * Permissions-Policy 取值
	 * 		- 默认关闭本站未使用的敏感能力 (摄像头 / 麦克风 / 定位 / 支付 / USB)
	 * 		- 不限制 autoplay / fullscreen 等能力, 避免影响 YouTube 等嵌入播放器
	 * 		- 取值 off 表示不下发
	 */
	permissionsPolicy: process.env.ENV_SECURITY_PERMISSIONS_POLICY || 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
	/**
	 * 额外的 Content-Security-Policy 指令, 与 frame-ancestors (来自 ENV_IFRAME_PARENT_ORIGINS) 合并下发
	 * 		- 默认空串: 只下发 frame-ancestors
	 * 		- 其中的 frame-ancestors 指令会被忽略, 以 ENV_IFRAME_PARENT_ORIGINS 为准
	 * 		- 注意 default-src / style-src 等指令可能拦截 SSR 注入的内联脚本与 antd 内联样式, 需验证后再开启
	 */
	csp: process.env.ENV_SECURITY_CSP || '',
	/**
	 * 是否下发 Strict-Transport-Security
	 * 仅在请求经 HTTPS 到达时下发: ctx.secure 为 true (需 ENV_TRUST_PROXY), 或 ENV_PUBLIC_ORIGIN 为 https
	 */
	hstsEnable: toBoolean(process.env.ENV_SECURITY_HSTS_ENABLE, ENV_RUN_MODE === EEnvMode.Production),
	/**
	 * HSTS max-age (s), 默认 180 days
	 */
	hstsMaxAge: toNumber(process.env.ENV_SECURITY_HSTS_MAX_AGE, 15552000),
	/**
	 * HSTS 附加指令
	 */
	hstsIncludeSubDomains: toBoolean(process.env.ENV_SECURITY_HSTS_INCLUDE_SUBDOMAINS, true),
	/**
	 * HSTS 附加指令
	 */
	hstsPreload: toBoolean(process.env.ENV_SECURITY_HSTS_PRELOAD, false),
	/**
	 * 可信代理层数 (对应 Koa app.maxIpsCount)
	 * 只取 X-Forwarded-For 最右侧的 N 个地址, 防止客户端在 XFF 头最左侧伪造 IP
	 * 仅 trustProxy 开启时生效
	 * 0 表示不限制
	 */
	proxyHops: Math.max(0, Math.floor(toNumber(process.env.ENV_PROXY_HOPS, 1))),
	/**
	 * 站点对外 origin, 非开发模式下必须配置
	 */
	publicOrigin: resolvePublicOrigin(process.env.ENV_PUBLIC_ORIGIN || ''),
})
