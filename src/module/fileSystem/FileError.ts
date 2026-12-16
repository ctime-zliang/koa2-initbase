import { KoaError } from '../../lib/koaError/KoaError'

export class FileError extends KoaError {
	constructor(status: number, message: string) {
		super('FileError', status, message)
	}
}
