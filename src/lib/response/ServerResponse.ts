import { EDocumentType } from '../../config/config'
import { ELoggerBlock } from '../../config/logger.config'
import { TKoaContextExtend } from '../../types/services'
import { httpStatus } from '../../utils/HttpStatus'
import { responseStatus } from '../../utils/ResponseStatus'

export class ServerResponse {
	private _isSet: boolean
	private _data: any
	private _message: string
	private _status: number
	private _code: number
	private _outType: EDocumentType
	constructor() {
		this._isSet = false
		this._status = httpStatus.OK.status
		this._data = null
		this._code = responseStatus.OK.status
		this._message = responseStatus.OK.message()
		this._outType = EDocumentType.UNKNOWN
	}

	public get isSet(): boolean {
		return this._isSet
	}

	public set data(value: any) {
		this._data = value
	}
	public get data(): any {
		return this._data
	}

	public set message(value: string) {
		this._message = value
	}
	public get message(): string {
		return this._message
	}

	public set status(value: number) {
		this._status = value
	}
	public get status(): number {
		return this._status
	}

	public set code(value: number) {
		this._code = value
	}
	public get code(): number {
		return this._code
	}

	public set outType(value: EDocumentType) {
		this._outType = value
	}
	public get outType(): EDocumentType {
		return this._outType
	}

	public resetDefaults(
		status: number = httpStatus.OK.status,
		code: number = responseStatus.OK.status,
		message: string = responseStatus.OK.message()
	): void {
		this._status = status
		this._code = code
		this._message = message
		this._data = null
		this._outType = EDocumentType.UNKNOWN
	}

	public async flush(ctx: TKoaContextExtend): Promise<ServerResponse> {
		switch (this.outType) {
			case EDocumentType.VIEW: {
				const { view, params } = this.data as { view: string; params: Record<string, any> }
				if (typeof ctx.render !== 'function') {
					throw new Error(
						`[${ELoggerBlock.System}/response] view engine is not registered, cannot render "${view}" (ctx.render is undefined)`
					)
				}
				ctx.status = this.status
				await ctx.render(view, params)
				return this
			}
			case EDocumentType.JSON: {
				ctx.status = this.status
				ctx.type = 'application/json'
				ctx.body = JSON.stringify(this.toJSON())
				return this
			}
			/**
			 * HTML / TEXT / BINARY / 未设置: 原样输出, Content-Type 由 Koa 按 body 类型推断
			 */
			default: {
				ctx.status = this.status
				ctx.body = this.data
				return this
			}
		}
	}

	public setJson(data: any = null): ServerResponse {
		this._isSet = true
		this._outType = EDocumentType.JSON
		this._data = data
		return this
	}

	public setHtml(data: any = null): ServerResponse {
		this._isSet = true
		this._outType = EDocumentType.HTML
		this._data = data
		return this
	}

	public setView(view: string, params: Record<string, any> = {}): ServerResponse {
		this._isSet = true
		this._outType = EDocumentType.VIEW
		this._data = { view, params }
		return this
	}

	public setBinary(data: any = null): ServerResponse {
		this._isSet = true
		this._outType = EDocumentType.BINARY
		this._data = data
		return this
	}

	public setText(data: any = null): ServerResponse {
		this._isSet = true
		this._outType = EDocumentType.TEXT
		this._data = data
		return this
	}

	public toJSON(): {
		code: number
		message: string
		data: any
		time: number
	} {
		return {
			code: this.code,
			message: this.message,
			data: this.data,
			time: Date.now(),
		}
	}
}
