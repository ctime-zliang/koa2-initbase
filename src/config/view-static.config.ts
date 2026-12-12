import path from 'path'
import { toBoolean } from '../utils/parseValue'
import { ENV_RUN_MODE } from './config'
import { EEnvMode } from './env'

const viewRoot: string = path.join(__dirname, '../app/view')
export const viewStaticConfig = Object.freeze({
	/**
	 * EJS 模板根目录
	 * 以当前文件位置为基准
	 */
	templateRoot: viewRoot,
	/**
	 * 布局模板(相对 templateRoot, 不含扩展名)
	 */
	layout: 'template/template',
	/**
	 * 模板扩展名
	 */
	viewExt: 'ejs',
	/**
	 * 静态资源目录(绝对路径)
	 */
	staticRoot: path.join(viewRoot, 'static'),
	/**
	 * 是否开启缓存: 默认跟随生产环境开启, 可用 ENV_VIEW_CACHE 覆盖
	 */
	cache: toBoolean(process.env.ENV_VIEW_CACHE, ENV_RUN_MODE === EEnvMode.Production),
})
