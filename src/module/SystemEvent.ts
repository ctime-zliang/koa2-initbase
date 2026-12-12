import events, { EventEmitter } from 'events'
import { logger } from './logger/logger'
import { httpStatus } from '../utils/HttpStatus'

export enum ESysEvent {
	SYSTEM_KOA_ERROR = 'system/koa-error',
	SYSTEM_KOA_SSR_RENDER_ERROR = 'system/koa-ssr-render-error',
	SYSTEM_KOA_SERVER_ERROR = 'system/koa-server-error',
	SYSTEM_KOA_SERVER_START = 'system/koa-server-start',
	SYSTEM_KOA_SERVER_STOP = 'system/koa-server-stop',
	PROCESS_UNHANDLED_REJECTION = 'process/unhandled-rejection',
	PROCESS_UNHANDLED_EXCEPTION = 'process/unhandled-exception',
}

/**
 * 系统事件总线
 * 		监听器在模块加载时注册且只注册一次:
 * 			- 不依赖 app 实例创建, 启动早期 (app 创建前) 发出的事件同样会被记录
 * 			- 多次创建 app (开发模式重建) 不会累积重复监听器, 同一事件不会被重复打印
 */
export class SystemEvent {
	public static sysEventEmitter: EventEmitter = new events.EventEmitter()
}

SystemEvent.sysEventEmitter.on(ESysEvent.SYSTEM_KOA_ERROR, (res: Record<string, any>): void => {
	const fields: Record<string, unknown> = {
		event: ESysEvent.SYSTEM_KOA_ERROR,
		status: res.status,
		requestId: res.requestId,
		method: res.method,
		url: res.url,
		err: res.err,
	}
	res.status >= httpStatus.ServerError.status ? logger.error('[server/koa/error]', fields) : logger.warn('[server/koa/error]', fields)
})
SystemEvent.sysEventEmitter.on(ESysEvent.SYSTEM_KOA_SSR_RENDER_ERROR, (res: Record<string, any>): void => {
	const fields: Record<string, unknown> = {
		event: ESysEvent.SYSTEM_KOA_SSR_RENDER_ERROR,
		url: res.url ? logger.sanitizeUrl(res.url) : undefined,
		isTimeout: !!res.isTimeout,
		componentStack: res.componentStack,
		err: res.error,
	}
	res.isTimeout
		? logger.warn('[server/koa-ssr/error] SSR render timeout, fallback to CSR', fields)
		: logger.error('[server/koa-ssr/error] SSR render failed, fallback to CSR', fields)
})
SystemEvent.sysEventEmitter.on(ESysEvent.SYSTEM_KOA_SERVER_ERROR, (res: Record<string, any>): void => {
	logger.error('[server/koa-server/error]', { event: ESysEvent.SYSTEM_KOA_SERVER_ERROR, err: res.err })
})
SystemEvent.sysEventEmitter.on(ESysEvent.SYSTEM_KOA_SERVER_START, (res: Record<string, any>): void => {
	if (res.error) {
		logger.error('[server/koa-server/start] failed to start server', { event: ESysEvent.SYSTEM_KOA_SERVER_START, err: res.error })
		return
	}
	logger.info(`[server/koa-server/start] server started at http://${res.hostname}:${res.port}`, {
		event: ESysEvent.SYSTEM_KOA_SERVER_START,
		host: res.hostname,
		port: res.port,
	})
})
SystemEvent.sysEventEmitter.on(ESysEvent.SYSTEM_KOA_SERVER_STOP, (res: Record<string, any>): void => {
	if (res.error) {
		logger.error('[server/koa-server/stop] error during server close', {
			event: ESysEvent.SYSTEM_KOA_SERVER_STOP,
			signal: res.signal,
			err: res.error,
		})
		return
	}
	if (res.isTimeout) {
		logger.error('[server/koa-server/stop] forced shutdown after timeout', { event: ESysEvent.SYSTEM_KOA_SERVER_STOP, signal: res.signal })
		return
	}
	logger.info('[server/koa-server/stop] server stopped', { event: ESysEvent.SYSTEM_KOA_SERVER_STOP, signal: res.signal })
})
