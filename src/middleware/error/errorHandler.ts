import koa from 'koa'
import { TKoaContextExtend } from '../../types/services'
import { HttpStatusUtil } from '../../utils/HttpStatus'
import { responseStatus } from '../../utils/ResponseStatus'
import { EDocumentType } from '../../config/config'
import { isApiPath } from '../../utils/api'

/**
 * 最外层统一错误处理中间件
 *
 * 		输入:
 * 			apiBasePath: API 路由前缀, 用于判断是否为 API 请求
 */
export function errorHandler({ apiBasePath }: { apiBasePath: string }): (ctx: TKoaContextExtend, next: koa.Next) => Promise<void> {
	return async (ctx: TKoaContextExtend, next: koa.Next): Promise<void> => {
		try {
			await next()
		} catch (e: any) {
			/**
			 * 响应头已发送(如流式响应 pipe 已开始)时, 无法再改写状态码/响应体
			 * 		- 勿重置 ctx.body, 否则会破坏已输出的字节流或抛出二次异常
			 * 		- 此处仅销毁底层 socket 并上报错误, 交由客户端感知连接中断
			 */
			if (ctx.headerSent || !ctx.writable) {
				ctx.res.destroy()
				ctx.app.emit('error', e, ctx)
				return
			}
			const status: number = HttpStatusUtil.resolveStatus(e)
			const title: string = HttpStatusUtil.messageByStatus(status)
			const detail: string = HttpStatusUtil.resolveDetail(e, status)
			ctx.set('Cache-Control', 'no-store')
			/**
			 * http-errors 可附带响应头 (如 405 的 Allow), 原样下发
			 */
			if (e?.headers && typeof e.headers === 'object') {
				ctx.set(e.headers)
			}
			ctx.status = status
			const preferHtml: boolean =
				!isApiPath(ctx.path, apiBasePath) && ctx.accepts(EDocumentType.JSON, EDocumentType.HTML) === EDocumentType.HTML
			if (preferHtml) {
				ctx.type = 'text/html; charset=utf-8'
				ctx.body = HttpStatusUtil.resolveErrorHtml(status, title, detail)
			} else {
				ctx.type = 'application/json'
				ctx.body = JSON.stringify({
					code: responseStatus.ServiceError.status,
					message: detail ? `${title}: ${detail}` : title,
					data: null,
					time: Date.now(),
				})
			}
			ctx.app.emit('error', e, ctx)
		}
	}
}
