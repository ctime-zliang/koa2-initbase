import serverEnv from './index'
import type { IServerEnv } from './types'
import { EEnvMode } from '../config/env'
import { ELoggerBlock } from '../config/logger.config'

/**
 * 将构建时选定的 src/envs/server.<mode>.ts 写入 process.env
 * 		- 必须在读取任何配置之前导入 (入口文件第一行, config.ts 中也已导入)
 * 		- 进程环境变量优先: docker run -e / compose environment / pm2 env 会覆盖文件中的值
 * 		- ENV_RUN_MODE 固定以构建时 --mode 为准, 不允许被进程环境变量覆盖
 */
const env: IServerEnv = serverEnv

const VALID_MODES: Array<string> = Object.values(EEnvMode)
if (!VALID_MODES.includes(env.ENV_RUN_MODE)) {
	throw new Error(`[${ELoggerBlock.System}/env-setup] invalid ENV_RUN_MODE "${env.ENV_RUN_MODE}" (valid: ${VALID_MODES.join(' / ')})`)
}

for (const [key, value] of Object.entries(env) as Array<[string, string | undefined]>) {
	if (value === undefined) {
		continue
	}
	if (key === 'ENV_RUN_MODE' || process.env[key] === undefined) {
		process.env[key] = value
	}
}
