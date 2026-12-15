import { randomUUID } from 'node:crypto'
import koa from 'koa'
import { createApiBasePath } from '../../../utils/api'
import { logger } from '../logger'
import { ERouteType } from '../../../config/config'
import { resolveRouteType } from '../../../utils/router'
import { requestContext } from '../../requestContexts'
import { httpStatus } from '../../../utils/HttpStatus'
import { ELoggerBlock } from '../../../config/logger.config'

export function accessLog(basePath: string): (ctx: koa.Context, next: koa.Next) => Promise<void> {
	const apiBasePath: string = createApiBasePath(basePath)
	return async (ctx: koa.Context, next: koa.Next): Promise<void> => {
		const incoming: string = ctx.app.proxy ? ctx.get('X-Request-Id') : ''
		/**
		 * 仅在信任反向代理 (app.proxy) 时沿用上游 X-Request-Id, 否则自行生成
		 * 后续中间件运行在 AsyncLocalStorage 上下文中, 日志自动带 requestId
		 */
		const requestId: string = /^[\w\-.:]{1,128}$/.test(incoming) ? incoming : randomUUID()
		ctx.state.requestId = requestId
		ctx.set('X-Request-Id', requestId)
		const startedAt: bigint = process.hrtime.bigint()
		const routeType: ERouteType = resolveRouteType(ctx.path, basePath, apiBasePath)
		ctx.res.once('close', (): void => {
			try {
				const seconds: number = Number(process.hrtime.bigint() - startedAt) / 1e9
				/**
				 * writableFinished 为 false 表示响应未写完连接就已断开 (客户端取消/ errorHandler 销毁 socket)
				 */
				const aborted: boolean = !ctx.res.writableFinished
				const contentLength: number | string | Array<string> | undefined = ctx.res.getHeader('Content-Length')
				const renderMode: number | string | Array<string> | undefined = ctx.res.getHeader('X-Render-Mode')
				const params: Record<string, unknown> = {
					type: 'access',
					requestId,
					method: ctx.method,
					url: logger.sanitizeUrl(ctx.originalUrl),
					routeType,
					status: ctx.status,
					durationMs: Math.round(seconds * 1000 * 100) / 100,
					ip: ctx.ip,
					userAgent: ctx.get('User-Agent') || undefined,
					...(contentLength !== undefined ? { bytes: Number(contentLength) } : {}),
					...(renderMode !== undefined ? { renderMode: String(renderMode) } : {}),
					...(aborted ? { aborted: true } : {}),
				}
				const msgPrefix: string = `[${ELoggerBlock.Server}/request] request completed`
				if (ctx.status >= httpStatus.ServerError.status) {
					logger.error(msgPrefix, params)
				} else if (routeType === ERouteType.STATIC) {
					logger.debug(msgPrefix, params)
				} else {
					logger.info(msgPrefix, params)
				}
			} catch (e) {
				/**
				 * 置空
				 */
			}
		})
		await requestContext.runWithRequestContext({ requestId }, next)
	}
}
