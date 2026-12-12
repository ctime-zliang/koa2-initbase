import koa from 'koa'
import { koaAppInit } from '../../init/koaAppInit'
import { listenHttpServer } from '../../utils/httpServer'
import { BASE_PATH } from '../../config/config'
import { createBasePath } from '../../utils/path'

export function startKoaAppServer(): void {
	const basePath: string = createBasePath(BASE_PATH)
	const app: koa = new koa()
	koaAppInit(app, {
		basePath,
	})
	listenHttpServer(app)
}
