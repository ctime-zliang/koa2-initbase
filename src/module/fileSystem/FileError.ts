import { IError } from '../../lib/iError/IError'

export class FileError extends IError {
	constructor(status: number, message: string) {
		super('FileError', status, message)
	}
}
