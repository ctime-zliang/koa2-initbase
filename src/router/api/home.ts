import { HomeController } from '../../app/controller/HomeController'
import { EHttpMethods } from '../../config/config'
import { invokeAPI } from '../../lib/controller/Controller'
import { TKoaContextExtend, TKoaRouteGroup } from '../../types/services'

export const homeAPIRoutes: TKoaRouteGroup = {
	prefix: 'home',
	desc: 'Home API Group',
	routes: [
		{
			desc: 'Home Get API',
			method: EHttpMethods.GET,
			path: '/getAPITest',
			action: invokeAPI(HomeController, 'getAPITest'),
			before: async (_ctx: TKoaContextExtend): Promise<boolean> => {
				return true
			},
			after: async (_ctx: TKoaContextExtend): Promise<any> => {},
		},
		{
			desc: 'Home Post API',
			method: EHttpMethods.POST,
			path: '/postAPITest',
			action: invokeAPI(HomeController, 'postAPITest'),
			before: async (_ctx: TKoaContextExtend): Promise<boolean> => {
				return true
			},
			after: async (_ctx: TKoaContextExtend): Promise<any> => {},
		},
	],
}
