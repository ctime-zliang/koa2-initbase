import fs from 'node:fs'
import path from 'node:path'
import { logConfig } from '../../config/logger.config'
import { pad2 } from '../../utils/utils'

let activeHourKey: string | null = null
let activeFilePath: string | null = null
let writeQueue: Promise<void> = Promise.resolve()

function formatLocalParts(date: Date): { hourKey: string; fileStamp: string } {
	const year: number = date.getFullYear()
	const month: string = pad2(date.getMonth() + 1)
	const day: string = pad2(date.getDate())
	const hour: string = pad2(date.getHours())
	const hourKey: string = `${year}-${month}-${day}-${hour}`
	return {
		hourKey,
		fileStamp: hourKey,
	}
}

/**
 * 按本地小时切换日志文件:
 * 		- 同小时: 复用当前打开的文件 (追加写入)
 * 		- 跨小时 / 首次: 新建 yyyy-mm-dd-hh.log
 */
function resolveFilePath(now: Date): string {
	const { hourKey, fileStamp } = formatLocalParts(now)
	if (activeHourKey === hourKey && activeFilePath) {
		return activeFilePath
	}
	const dir: string = logConfig.logLocalFilePath
	fs.mkdirSync(dir, { recursive: true })
	const filePath: string = path.join(dir, `${fileStamp}.log`)
	activeHourKey = hourKey
	activeFilePath = filePath
	return filePath
}

/**
 * 将一行 PRETTY 日志追加写入当前小时文件
 * 异步串行, 保证行序
 */
export function appendPrettyLine(line: string): void {
	if (!logConfig.logLocalFileEnabled) {
		return
	}
	const filePath: string = resolveFilePath(new Date())
	const payload: string = line.endsWith('\n') ? line : `${line}\n`
	writeQueue = writeQueue
		.then((): Promise<void> => {
			return fs.promises.appendFile(filePath, payload, 'utf8')
		})
		.catch((): void => {
			/**
			 * 置空
			 */
		})
}
