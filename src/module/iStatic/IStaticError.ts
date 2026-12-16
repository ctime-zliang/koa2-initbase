import { KoaError } from '../../lib/koaError/KoaError'

export class IStaticError extends KoaError {
	constructor(status: number, message: string) {
		super('StaticError', status, message)
	}
}
