import koaRouter from 'koa-router'
import koa from 'koa'
import { TKoaContextExtend, TKoaRouteEntry, TKoaRouteItem } from '../../types/services'
import { EHttpMethods } from '../../config/config'
import { flattenRoutes } from '../../utils/router'

/**
 * 注册路由
 * 		输入:
 * 			routeEntries: 路由或路由分组
 * 			prefix: 路由前缀 (不以 '/' 结尾), 空串表示无前缀
 */
export function routeRegister(routeEntries: Array<TKoaRouteEntry>, prefix: string = ''): koaRouter {
	const kRouter: koaRouter = new koaRouter(prefix ? { prefix } : undefined)
	const routes: Array<TKoaRouteItem> = flattenRoutes(routeEntries)
	for (const route of routes) {
		kRouter[route.method as EHttpMethods](route.path, async (baseCtx: koa.Context): Promise<void> => {
			const ctx: TKoaContextExtend = baseCtx as TKoaContextExtend
			ctx.routerMatched = true
			if (route.before && !(await route.before(ctx))) {
				return
			}
			await route.action(ctx)
			if (route.after) {
				await route.after(ctx)
			}
		})
	}
	return kRouter
}
