import { API_TAG } from '../config/config'

/**
 * API 路由前缀
 * 		例: /example/  ->  /example/api
 */
export function createApiBasePath(basePath: string): string {
	return `${basePath}${API_TAG}`
}

export function isApiPath(requestPath: string, apiPrefix: string): boolean {
	return requestPath === apiPrefix || requestPath.startsWith(`${apiPrefix}/`)
}
