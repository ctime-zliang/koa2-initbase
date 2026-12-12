import { inspect } from 'node:util'
import { logConfig } from '../../config/logger.config'
import { safeStringify } from '../../utils/utils'
import { requestContext } from '../requestContexts'
import { ELogFormat, ELogLevel, LEVEL_WEIGHT } from './config'
import { appendPrettyLine } from './fileSink'

/**
 * 写入一条日志
 *
 * 		案例:
 * 			调用: write(ELogLevel.INFO, 'user login', { userId: 123 })
 * 			输出:
 * 				json: {"time":"yyyy-mm-ddTHH:mm:ss.000Z","level":"info","msg":"user login","pid":1234,"requestId":"abc","userId":123}
 * 				pretty: yyyy-mm-ddTHH:mm:ss.000Z INFO [abc] user login { userId: 123 }
 */
const THRESHOLD: number = LEVEL_WEIGHT[logConfig.level as ELogLevel] ?? LEVEL_WEIGHT[ELogLevel.INFO]

function formatPrettyExtra(extra?: Record<string, unknown>): string {
	if (!extra || Object.keys(extra).length === 0) {
		return ''
	}
	return ` ${inspect(extra, { depth: 4, breakLength: 120, compact: true, colors: false })}`
}

export function write(level: ELogLevel, msg: string, extra?: Record<string, unknown>): void {
	if (LEVEL_WEIGHT[level] < THRESHOLD) {
		return
	}
	/**
	 * 从异步上下文中获取当前请求 ID, 用于串联同一请求的所有日志
	 * 不在请求处理链路中 (如启动阶段 / 定时任务) 时为 undefined
	 */
	const requestId: string | undefined = requestContext.getRequestContext()?.requestId
	if (logConfig.format === ELogFormat.PRETTY) {
		const prefix: string = `${new Date().toISOString()} ${level.toUpperCase()}${requestId ? ` [${requestId}]` : ''} ${msg}`
		appendPrettyLine(`${prefix}${formatPrettyExtra(extra)}`)
		/**
		 * error / warn 输出到 stderr
		 * 其余输出到 stdout
		 */
		const method: ELogLevel = level === ELogLevel.ERROR ? ELogLevel.ERROR : level === ELogLevel.WARN ? ELogLevel.WARN : ELogLevel.LOG
		extra && Object.keys(extra).length > 0 ? console[method](prefix, extra) : console[method](prefix)
		return
	}
	const record: Record<string, unknown> = {
		time: new Date().toISOString(),
		level,
		msg,
		pid: process.pid,
		...(requestId ? { requestId } : {}),
		...(extra || {}),
	}
	let line: string
	try {
		line = safeStringify(record)
	} catch (e) {
		line = JSON.stringify({ time: record.time, level, msg, logSerializeError: String(e) })
	}
	/**
	 * 每行一个 JSON 对象, 供日志采集系统解析
	 * 避免 console 的额外格式化, 直接使用 stdout
	 */
	process.stdout.write(line + '\n')
}
