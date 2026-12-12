import koa from 'koa'
import { TKoaContextExtend } from '../../types/services'

export function parameter(): (ctx: TKoaContextExtend, next: koa.Next) => Promise<void> {
	return async (ctx: TKoaContextExtend, next: koa.Next): Promise<void> => {
		const query: Record<string, unknown> = { ...((ctx.request.query as Record<string, unknown>) || {}) }
		const rawBody: unknown = (ctx.request as any)?.body
		const body: Record<string, unknown> =
			rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody) ? (rawBody as Record<string, unknown>) : {}
		ctx.requestQuery = query
		ctx.requestParams = {
			...query,
			...body,
		}
		ctx.requestBody = body
		await next()
	}
}
