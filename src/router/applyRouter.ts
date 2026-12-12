import koa from 'koa'
import { homePageRoutes } from './web/home'
import { homeAPIRoutes } from './api/home'
import { routeRegister } from '../module/router/routeRegister'
import { TKoaContextExtend, TKoaRouteEntry } from '../types/services'
import { httpStatus, HttpStatusUtil } from '../utils/HttpStatus'
import { responseStatus } from '../utils/ResponseStatus'
import { ServerResponse } from '../lib/response/ServerResponse'
import { createApiBasePath, isApiPath } from '../utils/api'
import { composeRouter } from '../utils/composeRouter'
import { translationAPIRoutes } from './api/translation'

const WEB_ROUTES: Array<TKoaRouteEntry> = [...homePageRoutes]
const API_ROUTES: Array<TKoaRouteEntry> = [homeAPIRoutes, translationAPIRoutes]

/**
 * 挂载路由
 * 		API 路由:
 * 			- 只处理 API 前缀下的请求, 其它请求直接交给后续中间件 (静态资源 / SSR 渲染)
 * 			- API 前缀下的请求在此终结, 不再进入 SSR 渲染, 保证 API 只返回 JSON:
 * 				- 命中路由: 由路由自身输出响应; 未设置响应体时按当前状态码补 JSON 响应体
 * 				- 路径存在但方法不匹配: allowedMethods 设置 405 / 501 与 Allow 头, 此处补充 JSON 响应体
 * 				- 非 CORS 预检的 OPTIONS: 由 allowedMethods 返回 200 + Allow 头
 * 				- 其余: JSON 404
 * 		页面路由 (仅 MVC 模式, withPageRoutes = true):
 * 			- SSR 模式下页面由 React Router 负责, 不注册
 * 			- 未命中时交给后续中间件
 *
 * 		EMPTY_BODY_STATUS: 不允许携带响应体的状态码
 */
const EMPTY_BODY_STATUS: Set<number> = new Set<number>([httpStatus.NoContent.status, httpStatus.ResetContent.status, httpStatus.NotModified.status])
export function applyRouter(app: koa, basePath: string, { withPageRoutes = false }: { withPageRoutes?: boolean } = {}): void {
	const apiBasePath: string = createApiBasePath(basePath)
	const apiMiddleware: koa.Middleware = composeRouter(routeRegister(API_ROUTES, apiBasePath))
	app.use(async (baseCtx: koa.Context, next: koa.Next): Promise<void> => {
		if (!isApiPath(baseCtx.path, apiBasePath)) {
			await next()
			return
		}
		const ctx: TKoaContextExtend = baseCtx as TKoaContextExtend
		await apiMiddleware(ctx, (): Promise<void> => {
			return Promise.resolve()
		})
		if (ctx.body != null) {
			return
		}
		/**
		 * 命中路由但未设置响应体 (action 未输出 / before 返回 false 只设置了状态码):
		 * 		- 204 / 205 / 304 保持空响应
		 * 		- 其余按当前状态码补 JSON 响应体, 保证 API 只返回 JSON
		 */
		if (ctx.routerMatched && EMPTY_BODY_STATUS.has(ctx.status)) {
			return
		}
		const status: number = ctx.routerMatched
			? ctx.status
			: ctx.status === httpStatus.MethodNotAllowed.status || ctx.status === httpStatus.NotImplemented.status
				? ctx.status
				: httpStatus.NotFound.status
		const serRes: ServerResponse = new ServerResponse()
		serRes.resetDefaults(status, responseStatus.ServiceError.status, HttpStatusUtil.messageByStatus(status))
		serRes.setJson(null)
		await serRes.flush(ctx)
	})
	if (withPageRoutes) {
		const pagePrefix: string = basePath.replace(/\/+$/, '')
		app.use(composeRouter(routeRegister(WEB_ROUTES, pagePrefix)))
	}
}
