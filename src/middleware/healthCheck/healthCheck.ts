import koa from 'koa'
import { isShuttingDown } from '../../utils/serverShutdown'
import { EHttpMethods } from '../../config/config'
import { httpStatus } from '../../utils/HttpStatus'

/**
 * 健康检查端点
 * 		- 正常: 200 { status: 'ok' }
 * 		- 正在关闭: 503 { status: 'shutting-down' }, 让负载均衡尽快摘除本实例
 *
 * 		输入:
 * 			path: 健康检查路径, 默认 '/healthz'
 */
export function healthCheck(path: string = '/healthz'): koa.Middleware {
	return async (ctx: koa.Context, next: koa.Next): Promise<void> => {
		const method: string = ctx.method.toLowerCase()
		if (ctx.path !== path || (method !== EHttpMethods.GET && method !== EHttpMethods.HEAD)) {
			await next()
			return
		}
		const shuttingDown: boolean = isShuttingDown()
		ctx.status = shuttingDown ? httpStatus.ServiceUnavailable.status : httpStatus.OK.status
		ctx.set('Cache-Control', 'no-store')
		ctx.body = { status: shuttingDown ? 'shutting-down' : 'ok' }
	}
}
