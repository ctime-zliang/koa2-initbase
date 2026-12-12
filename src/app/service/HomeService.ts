import { BaseService } from '../../lib/service/BaseService'
import { HomeModel } from '../model/HomeModel'

export class HomeService extends BaseService {
	private readonly homeModel: HomeModel
	constructor() {
		super()
		this.homeModel = new HomeModel()
	}

	async fetchData(): Promise<Record<string, unknown>> {
		const fetchListRes: Record<string, unknown> = await this.homeModel.fetchData()
		return { ...fetchListRes, serviceName: '[h-s]' }
	}
}
