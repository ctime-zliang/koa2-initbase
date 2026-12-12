import { Server } from 'http'
import { AddressInfo } from 'net'
import koa from 'koa'
import { ESysEvent, SystemEvent } from '../module/SystemEvent'
import { serverShutdown } from './serverShutdown'
import { serverConfig } from '../config/server.config'

/**
 * 启动 HTTP 服务
 * 		- 设置 keep-alive / 请求头 / 请求超时, 见 serverConfig
 * 		- 监听失败 (如端口占用 EADDRINUSE) 时记录日志并以退出码 1 退出, 交给进程管理器处理
 * 		- 监听成功后注册优雅关闭
 */
export function listenHttpServer(app: koa): Server {
	const server: Server = app.listen(serverConfig.port, serverConfig.host)
	server.keepAliveTimeout = serverConfig.keepAliveTimeout
	server.headersTimeout = serverConfig.headersTimeout
	server.requestTimeout = serverConfig.requestTimeout
	/**
	 * 启动阶段的错误 (如端口占用): 记录日志并退出
	 */
	const onStartupError = (err: Error): void => {
		SystemEvent.sysEventEmitter.emit(ESysEvent.SYSTEM_KOA_SERVER_ERROR, { err })
		process.exit(1)
	}
	server.once('error', onStartupError)
	server.once('listening', (): void => {
		/**
		 * 进入 listening 后改为常驻监听, 只记录日志
		 * 没有 error 监听器时, EventEmitter 会把 error 事件作为未捕获异常抛出
		 */
		server.off('error', onStartupError)
		server.on('error', (err: Error): void => {
			SystemEvent.sysEventEmitter.emit(ESysEvent.SYSTEM_KOA_SERVER_ERROR, { err })
		})
		const addressInfo: AddressInfo | string | null = server.address()
		serverShutdown(server)
		const hostname: string = addressInfo && typeof addressInfo !== 'string' ? addressInfo.address : serverConfig.host
		const port: number = addressInfo && typeof addressInfo !== 'string' ? addressInfo.port : serverConfig.port
		SystemEvent.sysEventEmitter.emit(ESysEvent.SYSTEM_KOA_SERVER_START, { hostname, port })
	})
	return server
}
