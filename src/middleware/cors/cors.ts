import koa from 'koa'
import koaCors from '@koa/cors'
import { corsConfig } from '../../config/cors.config'

export function createCorsMiddleware(): koa.Middleware {
	return koaCors({
		credentials: (): boolean => {
			return corsConfig.credentials
		},
		origin: (ctx: koa.Context): string => {
			const requestOrigin: string = ctx.get('Origin') || ''
			if (corsConfig.allowOrigins.includes('*')) {
				return '*'
			}
			if (requestOrigin && corsConfig.allowOrigins.includes(requestOrigin)) {
				return requestOrigin
			}
			return ''
		},
		allowMethods: corsConfig.methods,
		allowHeaders: corsConfig.allowHeaders,
		exposeHeaders: corsConfig.exposeHeaders,
		maxAge: corsConfig.maxAge,
	})
}
