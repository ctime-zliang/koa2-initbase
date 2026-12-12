import koa from 'koa'
import { TKoaContextExtend } from '../../types/services'
import { ESysEvent, SystemEvent } from '../../module/SystemEvent'
import { logger } from '../../module/logger/logger'
import { httpStatus } from '../../utils/HttpStatus'

export function registerAppErrorListener(app: koa): void {
	app.on('error', (err: any, ctx?: TKoaContextExtend): void => {
		const status: unknown = err?.status ?? err?.statusCode
		SystemEvent.sysEventEmitter.emit(ESysEvent.SYSTEM_KOA_ERROR, {
			err,
			status: typeof status === 'number' ? status : httpStatus.ServerError.status,
			requestId: ctx?.state?.requestId,
			method: ctx?.method,
			url: ctx ? logger.sanitizeUrl(ctx.originalUrl) : undefined,
		})
	})
}
