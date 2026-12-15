import { toBoolean, toNumber, toStringList } from '../utils/parseValue'
import { EHttpMethods } from './config'
import { ELoggerBlock } from './logger.config'

const corsAllowOrigins: Array<string> = toStringList(process.env.ENV_CORS_ALLOW_ORIGINS, [])
const corsCredentials: boolean = toBoolean(process.env.ENV_CORS_CREDENTIALS, true)

/**
 * 拦截危险的 CORS 组合: 通配来源 '*', 不允许与携带凭证 (credentials) 同时开启
 * 浏览器会拒绝该组合, 若误配将导致跨域凭证请求静默失败, 故在启动阶段直接暴露问题
 */
if (corsAllowOrigins.includes('*') && corsCredentials) {
	throw new Error(
		`[${ELoggerBlock.System}/cors-config] Invalid CORS configuration: wildcard origin "*" cannot be used together with credentials=true. ` +
			'需为 CORS_ALLOW_ORIGINS 配置明确的来源白名单, 或将 CORS_CREDENTIALS 设为 false.'
	)
}

export const corsConfig = Object.freeze({
	/**
	 * 允许的来源白名单
	 * 支持 '*' 表示放行任意来源(此时不允许携带凭证)
	 */
	allowOrigins: Object.freeze(corsAllowOrigins),
	/**
	 * 是否允许携带凭证
	 * 仅在来源命中白名单时才回显具体 Origin
	 */
	credentials: corsCredentials,
	/**
	 * 与路由支持的方法 (EHttpMethods) 保持一致
	 */
	methods: Object.values(EHttpMethods).map((method: string): string => {
		return method.toUpperCase()
	}),
	allowHeaders: ['Content-Type', 'Authorization', 'Accept', 'Origin', 'X-Requested-With'],
	exposeHeaders: ['Content-Length', 'Content-Type', 'X-Request-Id'],
	maxAge: toNumber(process.env.ENV_CORS_MAX_AGE, 86400),
})
