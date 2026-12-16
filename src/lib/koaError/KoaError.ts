export abstract class KoaError extends Error {
	private readonly _name: string
	private _status: number
	constructor(name: string, status: number, message: string) {
		super(message)
		this._status = status
		this._name = name
	}

	public get name(): string {
		return this._name
	}

	public get status(): number {
		return this._status
	}
	public set status(value: number) {
		this._status = value
	}
}
