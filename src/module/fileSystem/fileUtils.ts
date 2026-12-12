import fs from 'fs'
import { normalize, basename, extname, resolve, sep, isAbsolute } from 'path'
import { FileError } from './FileError'
import { httpStatus } from '../../utils/HttpStatus'

const NOT_FOUND_CODES: Set<string> = new Set<string>([
	/**
	 * 不存在
	 */
	'ENOENT',
	/**
	 * 路径过长
	 */
	'ENAMETOOLONG',
	/**
	 * 把文件当目录访问
	 */
	'ENOTDIR',
])

function isNotFoundError(err: unknown): boolean {
	const code: string | undefined = (err as NodeJS.ErrnoException)?.code
	return !!code && NOT_FOUND_CODES.has(code)
}

// async function exists(path: string): Promise<boolean> {
// 	try {
// 		await fs.promises.access(path)
// 		return true
// 	} catch {
// 		return false
// 	}
// }

/**
 * 读取文件状态
 * 不存在时返回 null, 其它错误(如 EACCES / EMFILE)照常抛出
 */
export async function statOrNull(path: string): Promise<fs.Stats | null> {
	try {
		return await fs.promises.stat(path)
	} catch (err) {
		if (isNotFoundError(err)) {
			return null
		}
		throw err
	}
}

export function decode(path: string): string | null {
	try {
		return decodeURIComponent(path)
	} catch {
		return null
	}
}

/**
 * 判断 root 之下的相对路径中是否有以 "." 开头的段(隐藏文件 / 目录)
 */
export function isHidden(root: string, path: string): boolean {
	const segments: Array<string> = path.slice(root.length).split(sep)
	for (const segment of segments) {
		if (segment[0] === '.') {
			return true
		}
	}
	return false
}

/**
 * 计算响应的文件类型
 * 当返回了预压缩文件 (.br / .gz) 时, 需要基于去掉压缩扩展名后的真实文件名判断类型
 */
export function fileType(file: string, encodingExt: string): string {
	return encodingExt !== '' ? extname(basename(file, encodingExt)) : extname(file)
}

/**
 * 安全地将相对路径解析到 root 下
 */
export function resolveSafePath(root: string, relativePath: string): string {
	/**
	 * 拒绝 NULL 字节
	 */
	if (relativePath.includes('\0')) {
		throw new FileError(httpStatus.BadRequest.status, httpStatus.BadRequest.message())
	}
	/**
	 * 拒绝绝对路径
	 */
	if (isAbsolute(relativePath)) {
		throw new FileError(httpStatus.BadRequest.status, httpStatus.BadRequest.message())
	}
	/**
	 * 阻止路径穿越 (../)
	 */
	const normalized: string = normalize(relativePath)
	if (normalized === '..' || normalized.startsWith('..' + sep)) {
		throw new FileError(httpStatus.Forbidden.status, httpStatus.Forbidden.message())
	}
	/**
	 * 解析后必须仍位于 root 之内
	 */
	const resolved: string = resolve(root, normalized)
	if (resolved !== root && !resolved.startsWith(root + sep)) {
		throw new FileError(httpStatus.Forbidden.status, httpStatus.Forbidden.message())
	}
	return resolved
}
