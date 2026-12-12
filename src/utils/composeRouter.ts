import koa from 'koa'
import koaRouter from 'koa-router'

/**
 * 把 router.routes 与 router.allowedMethods 串成一个中间件
 * allowedMethods 需在 routes 之后执行: 路由未命中时据匹配结果设置 405 / 501 与 Allow 头
 */
export function composeRouter(router: koaRouter): koa.Middleware {
	const routes: koa.Middleware = router.routes() as unknown as koa.Middleware
	const allowedMethods: koa.Middleware = router.allowedMethods() as unknown as koa.Middleware
	return (ctx: koa.Context, next: koa.Next): Promise<void> => {
		return Promise.resolve(
			routes(ctx, (): Promise<void> => {
				return Promise.resolve(allowedMethods(ctx, next))
			})
		)
	}
}
