import { IError } from '../../lib/iError/IError'

export class IStaticError extends IError {
	constructor(status: number, message: string) {
		super('StaticError', status, message)
	}
}
