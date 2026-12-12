import koa from 'koa'
import bodyParser from 'koa-bodyparser'
import { createCorsMiddleware } from './cors/cors'
import { parameter } from './parameter/parameter'
import { applyRouter } from '../router/applyRouter'
import { securityHeaders } from './securityHeaders/securityHeaders'
import { errorHandler } from './error/errorHandler'
import { healthCheck } from './healthCheck/healthCheck'
import { middlewareDiversion } from './diversion/middlewareDiversion'
import { accessLog } from '../module/logger/middleware/accessLog'
import { bodyLimitConfig } from '../config/config'
import { iStatic } from '../module/iStatic/iStatic'
import { createApiBasePath, isApiPath } from '../utils/api'
import { compress } from '../module/compress/compress'
import { viewStaticConfig } from '../config/view-static.config'

export function koaAppMiddleware(
	app: koa,
	options: {
		basePath: string
	}
): void {
	const apiBasePath: string = createApiBasePath(options.basePath)
	app.use(healthCheck())
	app.use(accessLog(options.basePath))
	app.use(errorHandler({ apiBasePath }))
	app.use(securityHeaders({ basePath: options.basePath }))
	app.use(
		middlewareDiversion((ctx: koa.Context): boolean => {
			return isApiPath(ctx.path, apiBasePath)
		}, createCorsMiddleware())
	)
	app.use(
		compress({
			threshold: 1024,
			brotliQuality: 4,
		})
	)
	app.use(
		iStatic({
			root: viewStaticConfig.staticRoot,
			maxAge: viewStaticConfig.cache ? 1000 * 60 * 60 * 24 : 0,
		})
	)
	app.use(
		bodyParser({
			jsonLimit: bodyLimitConfig.jsonLimit,
			formLimit: bodyLimitConfig.formLimit,
			textLimit: bodyLimitConfig.textLimit,
		})
	)
	app.use(parameter())
	applyRouter(app, options.basePath, { withPageRoutes: true })
}
