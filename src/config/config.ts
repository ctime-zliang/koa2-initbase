import '../envs/setup'
import { EEnvMode } from './env'

export const BASE_PATH: string = process.env.ENV_BASE_PATH || '/'
export const ENV_RUN_MODE: EEnvMode = process.env.ENV_RUN_MODE as EEnvMode

export enum EHttpMethods {
	GET = 'get',
	POST = 'post',
	PUT = 'put',
	DELETE = 'delete',
	PATCH = 'patch',
	HEAD = 'head',
	OPTIONS = 'options',
}

export enum EDocumentType {
	UNKNOWN = 'unknown',
	JSON = 'json',
	HTML = 'html',
	TEXT = 'text',
	BINARY = 'binary',
	VIEW = 'view',
}

export enum ERouteType {
	API = 'api',
	STATIC = 'static',
	PAGE = 'page',
	OTHER = 'other',
}

export const API_TAG: string = `api`

/**
 * 请求体大小限制
 * 默认 1mb
 * 有上传等大请求体需求时通过环境变量单独调大
 */
export const bodyLimitConfig = Object.freeze({
	jsonLimit: process.env.ENV_BODY_JSON_LIMIT || '1mb',
	formLimit: process.env.ENV_BODY_FORM_LIMIT || '1mb',
	textLimit: process.env.ENV_BODY_TEXT_LIMIT || '1mb',
})
