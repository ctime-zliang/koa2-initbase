import { HomeController } from '../../app/controller/HomeController'
import { EHttpMethods } from '../../config/config'
import { invokeRender } from '../../lib/controller/Controller'
import { TKoaContextExtend, TKoaRouteItem } from '../../types/services'

/**
 * MVC 模式页面路由 (挂载在部署子路径下, SSR 模式不注册)
 */
export const homePageRoutes: Array<TKoaRouteItem> = [
	{
		desc: 'Home Page',
		method: EHttpMethods.GET,
		path: '/',
		action: invokeRender(HomeController),
		before: async (_ctx: TKoaContextExtend): Promise<boolean> => {
			return true
		},
		after: async (_ctx: TKoaContextExtend): Promise<any> => {},
	},
]
