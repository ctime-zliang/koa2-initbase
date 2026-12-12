import koa from 'koa'
import { EHttpMethods } from '../config/config'

export type TKoaRouteItem = {
	method: EHttpMethods
	path: string
	desc?: string
	action: (ctx: TKoaContextExtend) => Promise<void>
	before?: (ctx: TKoaContextExtend) => Promise<boolean>
	after?: (ctx: TKoaContextExtend) => Promise<void>
}
export type TKoaRouteGroup = {
	prefix: string
	desc?: string
	routes: Array<TKoaRouteItem>
}
export type TKoaRouteEntry = TKoaRouteItem | TKoaRouteGroup

export type TControllerMeta = {
	actionName: string
	[key: string]: unknown
}

export type TKoaContextExtend = {
	/**
	 * 合并视图: query 与 body 同名时 body 覆盖 query
	 */
	requestParams?: Record<string, unknown>
	/**
	 * 仅 URL 查询参数 (值可能为 string | Array<string>)
	 */
	requestQuery?: Record<string, unknown>
	/**
	 * 仅请求体参数
	 */
	requestBody?: Record<string, unknown>
	routerMatched?: boolean
	controller?: TControllerMeta
	render?: (viewPath: string, params?: Record<string, unknown>) => Promise<void>
} & koa.Context

export type TErrorExtend = Error & {
	status: number
}
