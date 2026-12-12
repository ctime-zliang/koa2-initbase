import koa from 'koa'
import { koaAppMiddleware } from '../middleware/koaAppMiddleware'
import { registerAppErrorListener } from './errorListener/registerAppErrorListener'
import { ejsView } from '../module/pageView/ejsView'
import { applyProxySettings } from './proxySettings/proxySettings'

export function koaAppInit(
	app: koa,
	options: {
		basePath: string
	}
): void {
	registerAppErrorListener(app)
	applyProxySettings(app)
	ejsView(app)
	koaAppMiddleware(app, options)
}
