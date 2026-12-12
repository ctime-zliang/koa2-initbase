/**
 * 必须第一个导入: 将构建时选定的环境配置写入 process.env
 */
import './envs/setup'
import { installProcessHandlers } from './module/processHandlers'
import { startKoaAppServer } from './module/koaApp/koaApp'

installProcessHandlers({ exitOnUncaughtException: true })
startKoaAppServer()
