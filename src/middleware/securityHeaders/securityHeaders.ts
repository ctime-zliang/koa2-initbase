import koa from 'koa'
import { TKoaContextExtend } from '../../types/services'
import { securityHeaderConfig } from '../../config/security.config'
import { XString } from '../../utils/string/XString'

/**
 * 合并 ENV_SECURITY_CSP 与 frame-ancestors 为一个 Content-Security-Policy 头值
 * 		- 浏览器对多个 CSP 头取交集, 合并为一个头更易排查
 * 		- ENV_SECURITY_CSP 中自带的 frame-ancestors 会被剔除, 以 ENV_IFRAME_PARENT_ORIGINS 为唯一来源
 */
function buildCspValue(): string {
	const extraDirectives: Array<string> = String(securityHeaderConfig.csp || '')
		.split(';')
		.map((directive: string): string => {
			return directive.trim()
		})
		.filter((directive: string): boolean => {
			return directive.length > 0 && !/^frame-ancestors\b/i.test(directive)
		})
	return [...extraDirectives].join('; ')
}

/**
 * 构建 Strict-Transport-Security 头值
 */
function buildHstsValue(): string {
	const directives: Array<string> = [`max-age=${securityHeaderConfig.hstsMaxAge}`]
	if (securityHeaderConfig.hstsIncludeSubDomains) {
		directives.push('includeSubDomains')
	}
	if (securityHeaderConfig.hstsPreload) {
		directives.push('preload')
	}
	return directives.join('; ')
}

export function securityHeaders({ basePath }: { basePath: string }): (ctx: TKoaContextExtend, next: koa.Next) => Promise<void> {
	const hstsValue: string = buildHstsValue()
	const cspValue: string = buildCspValue()
	const coopEnabled: boolean = XString.isEqualByString(securityHeaderConfig.coop, 'off')
	const permissionsPolicyEnabled: boolean = XString.isEqualByString(securityHeaderConfig.permissionsPolicy, 'off')
	/**
	 * 对外 origin 为 https 时, 说明 TLS 在前置代理终结, 即使 Node 收到的是明文 HTTP 也视为 HTTPS 站点
	 */
	const isPublicOriginHttps: boolean = securityHeaderConfig.publicOrigin.startsWith('https:')
	return async (ctx: TKoaContextExtend, next: koa.Next): Promise<void> => {
		/**
		 * 禁止浏览器 MIME 嗅探
		 */
		ctx.set('X-Content-Type-Options', 'nosniff')
		/**
		 * 控制 Referer 泄露
		 * 默认 strict-origin-when-cross-origin (ENV_SECURITY_REFERRER_POLICY)
		 */
		ctx.set('Referrer-Policy', securityHeaderConfig.referrerPolicy)
		if (coopEnabled) {
			/**
			 * 隔离浏览上下文
			 * 默认 same-origin (ENV_SECURITY_COOP, off 表示不下发)
			 */
			ctx.set('Cross-Origin-Opener-Policy', securityHeaderConfig.coop)
		}
		if (permissionsPolicyEnabled) {
			/**
			 * 限制页面及其嵌入的 iframe 可使用的浏览器能力 (ENV_SECURITY_PERMISSIONS_POLICY, off 表示不下发)
			 */
			ctx.set('Permissions-Policy', securityHeaderConfig.permissionsPolicy)
		}
		/**
		 * 默认仅含 frame-ancestors (防点击劫持); 配置 ENV_SECURITY_CSP 后才具备 XSS 防护作用
		 */
		ctx.set('Content-Security-Policy', cspValue)
		/**
		 * HSTS 仅对通过 HTTPS 到达的请求有意义, 明文 HTTP 下下发会被浏览器忽略且无益
		 * 		- ctx.secure: 直连 HTTPS, 或 trustProxy 开启且 X-Forwarded-Proto 为 https
		 * 		- ENV_PUBLIC_ORIGIN 为 https: TLS 在前置代理终结
		 **/
		if (securityHeaderConfig.hstsEnable && (ctx.secure || isPublicOriginHttps)) {
			ctx.set('Strict-Transport-Security', hstsValue)
		}
		await next()
	}
}
