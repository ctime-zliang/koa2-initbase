import { logConfig } from '../../config/logger.config'
import { ELogLevel } from './config'
import { write } from './operations'

const MAX_LOG_URL_LENGTH: number = 2048
export const logger = {
	debug(msg: string, fields?: Record<string, unknown>): void {
		write(ELogLevel.DEBUG, msg, fields)
	},
	info(msg: string, fields?: Record<string, unknown>): void {
		write(ELogLevel.INFO, msg, fields)
	},
	warn(msg: string, fields?: Record<string, unknown>): void {
		write(ELogLevel.WARN, msg, fields)
	},
	error(msg: string, fields?: Record<string, unknown>): void {
		write(ELogLevel.ERROR, msg, fields)
	},
	/**
	 * 格式化 URL, 对 URL 数据脱敏
	 * 		例: /api/login?user=tom&token=abc&pwd=123  =>  /api/login?user=tom&token=REDACTED&pwd=REDACTED
	 *
	 * 		- 只处理已命中定义的参数
	 * 		- 按 UTF-16 码元截断
	 */
	sanitizeUrl(url: string, redactParams: Set<string> = logConfig.redactParams): string {
		const raw: string = String(url || '')
		const queryIndex: number = raw.indexOf('?')
		let result: string = raw
		if (queryIndex !== -1) {
			try {
				const params: URLSearchParams = new URLSearchParams(raw.slice(queryIndex + 1))
				const keyList: Set<string> = new Set<string>(params.keys())
				let changed: boolean = false
				for (const key of keyList) {
					if (redactParams.has(key.toLowerCase())) {
						params.set(key, 'REDACTED')
						changed = true
					}
				}
				result = changed ? `${raw.slice(0, queryIndex)}?${params.toString()}` : raw
			} catch {
				result = `${raw.slice(0, queryIndex)}?UNPARSEABLE`
			}
		}
		return result.length > MAX_LOG_URL_LENGTH ? `${result.slice(0, MAX_LOG_URL_LENGTH)}...(truncated)` : result
	},
}
