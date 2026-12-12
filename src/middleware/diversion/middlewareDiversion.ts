import koa from 'koa'

export function middlewareDiversion(predicate: (ctx: koa.Context) => boolean, middleware: koa.Middleware<any, any>): koa.Middleware {
	return async (ctx: koa.Context, next: koa.Next): Promise<void> => {
		if (!predicate(ctx)) {
			await next()
			return
		}
		await middleware(ctx, next)
	}
}
