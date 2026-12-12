import koa from 'koa'
import { securityHeaderConfig } from '../../config/security.config'

export function applyProxySettings(app: koa, trustProxy: boolean = securityHeaderConfig.trustProxy): void {
	/**
	 * 设置为 true
	 * 		- Koa 会从 X-Forwarded-Proto / X-Forwarded-Host / X-Forwarded-For 读取 ctx.protocol / ctx.host / ctx.ip
	 * 		- 部署在 Nginx 等反向代理之后时需要开启, 否则渲染用的 URL 会变成内网地址, HSTS 也无法判断 HTTPS
	 */
	app.proxy = trustProxy
	/**
	 * 只信任 X-Forwarded-For 最右侧的 N 个地址 (N = 可信代理层数)
	 * 客户端可以在 XFF 头最左侧写入任意值, 不限制时 ctx.ip 可被伪造
	 */
	app.maxIpsCount = trustProxy ? securityHeaderConfig.proxyHops : 0
}
