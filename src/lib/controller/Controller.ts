import { TKoaContextExtend } from '../../types/services'
import { httpStatus, HttpStatusUtil } from '../../utils/HttpStatus'
import { responseStatus } from '../../utils/ResponseStatus'
import { ServerResponse } from '../response/ServerResponse'
import { BaseController } from './BaseController'

export abstract class Controller extends BaseController {
	private readonly _options: Readonly<Record<string, any>>
	constructor(options: Record<string, any> = {}) {
		super()
		this._options = Object.freeze({ ...options })
	}

	protected applyServiceResult<T = any>(serRes: ServerResponse, serviceResult: { status: number; message?: string; data?: T }): boolean {
		const status: number = serviceResult?.status ?? httpStatus.ServerError.status
		const isOK: boolean = status === httpStatus.OK.status
		serRes.status = status
		serRes.code = isOK ? responseStatus.OK.status : responseStatus.ServiceError.status
		serRes.message = serviceResult?.message || HttpStatusUtil.messageByStatus(status)
		serRes.setJson(isOK ? (serviceResult?.data ?? null) : null)
		return isOK
	}

	public invokeRender(): (ctx: TKoaContextExtend) => Promise<void> {
		if (typeof this.render !== 'function') {
			throw new ReferenceError(`render action non-existent.`)
		}
		return async (ctx: TKoaContextExtend): Promise<void> => {
			const serRes: ServerResponse = new ServerResponse()
			await this.render(ctx, serRes)
			if (serRes.isSet) {
				await serRes.flush(ctx)
			}
		}
	}

	public invokeAPI(actionName: string): (ctx: TKoaContextExtend) => Promise<void> {
		const func: (ctx: TKoaContextExtend, serRes: ServerResponse) => Promise<void> = (this as any)[actionName]
		if (typeof func !== 'function') {
			throw new ReferenceError(`${actionName} action non-existent.`)
		}
		return async (ctx: TKoaContextExtend): Promise<void> => {
			ctx.controller = { ...this._options, actionName }
			const serRes: ServerResponse = new ServerResponse()
			serRes.resetDefaults(httpStatus.OK.status, responseStatus.OK.status, responseStatus.OK.message())
			await func.call(this, ctx, serRes)
			if (serRes.isSet) {
				await serRes.flush(ctx)
			}
		}
	}
}

type TControllerActionName<T> = {
	[K in keyof T]: K extends keyof Controller ? never : K extends string ? (T[K] extends (...args: Array<any>) => any ? K : never) : never
}[keyof T]

export function invokeRender<T extends Controller>(controller: new (...args: Array<any>) => T): (ctx: TKoaContextExtend) => Promise<void> {
	return new controller().invokeRender()
}

export function invokeAPI<T extends Controller>(
	controller: new (...args: Array<any>) => T,
	method: TControllerActionName<T>
): (ctx: TKoaContextExtend) => Promise<void> {
	return new controller().invokeAPI(method)
}
