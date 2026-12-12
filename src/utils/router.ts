import path from 'node:path'
import { ERouteType } from '../config/config'
import { TKoaRouteEntry, TKoaRouteGroup, TKoaRouteItem } from '../types/services'
import { isApiPath } from './api'

export function isRouteGroup(routeEntry: TKoaRouteEntry): routeEntry is TKoaRouteGroup {
	return Array.isArray((routeEntry as TKoaRouteGroup).routes)
}

export function joinPath(prefix: string, path: string): string {
	const normalizedPrefix: string = prefix.replace(/^\/+|\/+$/g, '')
	const normalizedPath: string = path.replace(/^\/+/, '')
	const segments: Array<string> = [normalizedPrefix, normalizedPath].filter((seg: string): boolean => {
		return seg.length > 0
	})
	return '/' + segments.join('/')
}

export function flattenRoutes(routeEntries: Array<TKoaRouteEntry>): Array<TKoaRouteItem> {
	const flat: Array<TKoaRouteItem> = []
	for (const routeEntry of routeEntries) {
		if (isRouteGroup(routeEntry)) {
			for (const route of routeEntry.routes) {
				flat.push({ ...route, path: joinPath(routeEntry.prefix, route.path) })
			}
		} else {
			flat.push(routeEntry)
		}
	}
	return flat
}

export function resolveRouteType(requestPath: string, basePath: string, apiPrefix: string): ERouteType {
	if (isApiPath(requestPath, apiPrefix)) {
		return ERouteType.API
	}
	if (!requestPath.startsWith(basePath)) {
		return ERouteType.OTHER
	}
	return path.extname(requestPath) ? ERouteType.STATIC : ERouteType.PAGE
}
