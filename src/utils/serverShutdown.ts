/**
 * Node HTTP 服务的关闭
 * 进程要停止时(容器停止 / Ctrl + C / 未捕获异常)，它按下面的顺序收尾，再退出进程:
 * 		- 通知负载均衡把本实例摘掉
 * 		- 停止接收新连接
 * 		- 等正在处理的请求完成
 * 		- 超时请求强制退出
 */

import { IncomingMessage, Server, ServerResponse } from 'http'
import { ESysEvent, SystemEvent } from '../module/SystemEvent'
import { serverConfig } from '../config/server.config'

const processRuntime: {
	/**
	 * - 标记流程状态
	 * - 限制关闭流程只执行一次
	 */
	shuttingDown: boolean
	/**
	 * 当前进程中已注册的关闭流程(进程内只有一个 HTTP 服务)
	 */
	activeShutdown: ((reason: string, exitCode: number) => void) | null
} = {
	shuttingDown: false,
	activeShutdown: null!,
}

/**
 * 是否正在关闭
 * 		健康检查据此返回 503, 让负载均衡尽快摘除本实例
 */
export function isShuttingDown(): boolean {
	return processRuntime.shuttingDown
}

/**
 * 主动触发关闭
 * 尚未注册服务(启动阶段)时直接退出
 */
export function triggerShutdown(event: string, exitCode: number): void {
	if (processRuntime.activeShutdown) {
		processRuntime.activeShutdown(event, exitCode)
		return
	}
	process.exit(exitCode)
}

/**
 * 退出
 * 		收到 SIGTERM (容器 / 进程管理器停止) 或 SIGINT (终端 Ctrl + C), 或调用 triggerShutdown 时:
 * 			- 摘流:
 * 				- 置 shuttingDown, 健康检查返回 503
 * 				- 继续正常服务 serverConfig.shutdownDrainDelay, 让负载均衡完成摘除
 * 				- uncaughtException 触发 (exitCode !== 0) 时进程状态不可信, 跳过摘流等待
 * 			- 关闭期间的响应带 Connection: close, 客户端完成当前请求后不再复用连接
 * 			- server.close 停止接收新连接, 等待正在处理的请求结束后再退出, 避免正在渲染的页面被截断
 * 			- 定时 closeIdleConnections: 关闭已空闲的 keep-alive 连接, 不必等它们自然超时
 * 			- serverConfig.shutdownTimeout 内未能关闭则 closeAllConnections 并以退出码 1 退出, 防止进程挂起导致容器无法停止
 * 			- 计时器均 unref, 本身不阻止进程退出
 * 		shuttingDown 标记保证多次触发时只执行一次关闭流程
 */
/**
 * 关闭期间定时清理空闲 keep-alive 连接的间隔 (ms)
 * 在途请求结束后连接变为空闲, 若不主动关闭需等待 keepAliveTimeout (默认 65s) 才会断开, 远超 shutdownTimeout
 */
const IDLE_SWEEP_INTERVAL: number = 200
export function serverShutdown(server: Server): void {
	/**
	 * 关闭期间给响应加 Connection: close
	 * 关闭期间新到达的请求: 响应后关闭连接
	 * 在 Koa 处理函数之前注册 (prependListener), 保证先于业务处理设置响应头
	 */
	server.prependListener('request', (_req: IncomingMessage, res: ServerResponse): void => {
		if (processRuntime.shuttingDown && !res.headersSent) {
			/**
			 * Node 在 OutgoingMessage._storeHeader 中发现请求被设置了 Connection: close, 会把这次响应标记为连接上的最后一个
			 * 响应结束后, Node 主动结束这个 socket, 不再把它当作 keep-alive 连接复用
			 */
			res.setHeader('Connection', 'close')
		}
	})
	/**
	 * closeIdleConnections:
	 * 		- HTTP Server 内部用一个 ConnectionsList 跟踪每个连接和它的 HTTP parser 状态
	 * 		- Node 用此方法销毁 keep-alive 空闲连接
	 *
	 * timeout.unref:
	 * 		- libuv 事件循环只要还有处于 ref 状态的事件句柄(定时器 / socket / server 等), 就会继续运行
	 * 		- unref 让此定时器不计入存活依赖
	 *
	 * server.close:
	 * 		- 关闭监听 socket (libuv 中的 TCP handle)
	 * 		- 新连接会在内核层被拒绝; 已建立的连接不受影响
	 * 		- 只有所有连接都关闭后, 'close' 事件才会触发, 后再调用传入的回调函数
	 */
	const closeServer = (reason: string, exitCode: number): void => {
		const sweeper: NodeJS.Timeout = setInterval((): void => {
			server.closeIdleConnections()
		}, IDLE_SWEEP_INTERVAL)
		sweeper.unref()
		const timer: NodeJS.Timeout = setTimeout((): void => {
			clearInterval(sweeper)
			SystemEvent.sysEventEmitter.emit(ESysEvent.SYSTEM_KOA_SERVER_STOP, {
				isTimeout: true,
				signal: reason,
			})
			server.closeAllConnections()
			process.exit(1)
		}, serverConfig.shutdownTimeout)
		timer.unref()
		/**
		 * 执行服务关闭
		 */
		server.close((err?: Error): void => {
			clearTimeout(timer)
			clearInterval(sweeper)
			if (err) {
				SystemEvent.sysEventEmitter.emit(ESysEvent.SYSTEM_KOA_SERVER_STOP, {
					error: err,
					signal: reason,
				})
				process.exit(1)
				return
			}
			SystemEvent.sysEventEmitter.emit(ESysEvent.SYSTEM_KOA_SERVER_STOP, {
				signal: reason,
			})
			process.exit(exitCode)
		})
		server.closeIdleConnections()
	}
	const shutdown = (reason: string, exitCode: number): void => {
		/**
		 * 幂等: 重复的信号或重复的异常只会触发一次关闭
		 */
		if (processRuntime.shuttingDown) {
			return
		}
		processRuntime.shuttingDown = true
		/**
		 * 摘流: 等待关闭期间, 正常执行请求; 延迟关闭服务
		 */
		const drainDelay: number = exitCode === 0 ? serverConfig.shutdownDrainDelay : 0
		if (drainDelay <= 0) {
			closeServer(reason, exitCode)
			return
		}
		const drainTimer: NodeJS.Timeout = setTimeout((): void => {
			closeServer(reason, exitCode)
		}, drainDelay)
		/**
		 * 摘流期间监听中的 server handle 会让事件循环保持运行
		 * unref 阻止此定时器额外维持进程存活
		 */
		drainTimer.unref()
	}
	processRuntime.activeShutdown = shutdown
	/**
	 * 将收到的退出信号对应的处理行为修改为 shutdown
	 */
	const SIGNALS: Array<NodeJS.Signals> = ['SIGTERM', 'SIGINT']
	for (const signal of SIGNALS) {
		/**
		 * 注册监听器会覆盖默认行为
		 * once 在第一次触发后会移除监听器; 被覆盖的事件行为将会只生效一次, 后续同样的事件发生时, Node 将恢复默认行为
		 */
		process.once(signal, (): void => {
			shutdown(signal, 0)
		})
	}
}
