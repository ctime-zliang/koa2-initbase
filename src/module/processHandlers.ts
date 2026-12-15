import { logger } from './logger/logger'
import { ESysEvent } from './SystemEvent'
import { triggerShutdown } from '../utils/serverShutdown'
import { ELoggerBlock } from '../config/logger.config'

type TProcessHandlerSlot = {
	onRejection: (reason: unknown) => void
	onException: (err: Error) => void
}

/**
 * 进程级监听器只向 process 注册一次, 实际处理逻辑放在可替换的 slot 中
 * 开发模式下服务端模块每次重建都会被重新 require, 这样不会累积监听器, 并始终使用最新模块的处理逻辑
 */
const GLOBAL_KEY: symbol = Symbol.for('react-app-web.server.processHandlers')
type TGlobalHolder = { slot: TProcessHandlerSlot | null }

/**
 * 安装进程级异常处理
 * 		- unhandledRejection:
 * 			- 记录错误, 进程继续服务
 * 		- uncaughtException:
 * 			- exitOnUncaughtException
 * 				- true (生产直接启动):
 * 					- 记录后关闭并退出, 由进程管理器拉起新进程
 * 					- 异常发生后进程状态不可预期, 不应继续提供服务
 * 				- false (被开发服务 require):
 * 					- 仅记录, 避免一次代码错误杀掉开发服务进程
 */
export function installProcessHandlers({ exitOnUncaughtException }: { exitOnUncaughtException: boolean }): void {
	const holder: Record<symbol, TGlobalHolder | undefined> = globalThis as unknown as Record<symbol, TGlobalHolder | undefined>
	if (!holder[GLOBAL_KEY]) {
		holder[GLOBAL_KEY] = { slot: null }
		process.on('unhandledRejection', (reason: unknown): void => {
			if (holder[GLOBAL_KEY]?.slot) {
				holder[GLOBAL_KEY]?.slot.onRejection(reason)
			}
		})
		process.on('uncaughtException', (err: Error): void => {
			if (holder[GLOBAL_KEY]?.slot) {
				holder[GLOBAL_KEY]?.slot.onException(err)
			}
		})
	}
	holder[GLOBAL_KEY]!.slot = {
		onRejection: (reason: unknown): void => {
			/**
			 * 仅记录, 进程继续服务
			 * 不设置 exitCode, 避免之后正常关闭 (SIGTERM) 时以非 0 退出码结束而被误判为崩溃
			 */
			logger.error(`[${ELoggerBlock.Process}/promise-rejection] unhandled promise rejection`, {
				event: ESysEvent.PROCESS_UNHANDLED_REJECTION,
				err: reason,
			})
		},
		onException: (err: Error): void => {
			logger.error(`[${ELoggerBlock.Process}/exception] uncaught exception`, { event: ESysEvent.PROCESS_UNHANDLED_EXCEPTION, err })
			process.exitCode = 1
			if (exitOnUncaughtException) {
				triggerShutdown('uncaughtException', 1)
			}
		},
	}
}
