export enum ELogLevel {
	DEBUG = 'debug',
	INFO = 'info',
	WARN = 'warn',
	ERROR = 'error',
	LOG = 'log',
}

/**
 * 日志输出格式
 * 		- JSON: 每行一个 JSON 对象, 供日志采集系统解析
 * 		- PRETTY: 开发环境可读格式
 */
export enum ELogFormat {
	JSON = 'json',
	PRETTY = 'pretty',
}

export const LEVEL_WEIGHT: Record<ELogLevel, number> = {
	[ELogLevel.LOG]: 0,
	[ELogLevel.DEBUG]: 10,
	[ELogLevel.INFO]: 20,
	[ELogLevel.WARN]: 30,
	[ELogLevel.ERROR]: 40,
}
