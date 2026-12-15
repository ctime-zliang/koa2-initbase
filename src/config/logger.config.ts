import path from 'node:path'
import { toBoolean, toStringList } from '../utils/parseValue'
import { ENV_RUN_MODE } from './config'
import { ELogFormat, ELogLevel } from '../module/logger/config'
import { EEnvMode } from './env'

export enum ELoggerBlock {
	System = 'System',
	Server = 'Server',
	Process = 'Process',
	SSRPrefetch = 'SSRPrefetch',
	SSR = 'SSR',
	SEO = 'SEO',
}

const DEFAULT_REDACT_PARAMS: Array<string> = [
	'token',
	'access_token',
	'refresh_token',
	'id_token',
	'code',
	'ticket',
	'password',
	'pwd',
	'secret',
	'sign',
	'signature',
	'sessionid',
	'session_id',
	'authorization',
]

export const logConfig = Object.freeze({
	/**
	 * 最低输出级别
	 */
	level: (process.env.ENV_LOG_LEVEL || ELogLevel.INFO).toLowerCase(),
	/**
	 * json: 每行一个 JSON 对象, 供日志采集系统解析
	 * pretty: 开发环境可读格式
	 */
	format: ((process.env.ENV_LOG_FORMAT || (ENV_RUN_MODE === EEnvMode.Development ? ELogFormat.PRETTY : ELogFormat.JSON)).toLowerCase() ===
	ELogFormat.PRETTY
		? ELogFormat.PRETTY
		: ELogFormat.JSON) as ELogFormat,
	/**
	 * 本地开发模式默认将 PRETTY 日志写入 .server-log; 其他环境默认关闭
	 */
	logLocalFileEnabled: toBoolean(process.env.ENV_LOG_LOCAL_FILE_ENABLED, ENV_RUN_MODE === EEnvMode.Development),
	/**
	 * 本地开发模式日志文件目录
	 */
	logLocalFilePath: path.resolve(process.cwd(), '.server-log'),
	/**
	 * 写入日志前需要脱敏的 URL 查询参数名(不区分大小写), ENV_LOG_REDACT_PARAMS 中的值会追加到默认列表
	 */
	redactParams: new Set<string>(
		[...DEFAULT_REDACT_PARAMS, ...toStringList(process.env.ENV_LOG_REDACT_PARAMS, [])].map((name: string): string => {
			return name.toLowerCase()
		})
	),
})
