import { AsyncLocalStorage } from 'node:async_hooks'

type TRequestContext = {
	requestId: string
}

export class RequestContext {
	private readonly _asyncLocalStorage: AsyncLocalStorage<TRequestContext>
	constructor() {
		this._asyncLocalStorage = new AsyncLocalStorage<TRequestContext>()
	}

	public runWithRequestContext<T>(context: TRequestContext, fn: () => T): T {
		return this._asyncLocalStorage.run(context, fn)
	}

	public getRequestContext(): TRequestContext | undefined {
		return this._asyncLocalStorage.getStore()
	}
}
