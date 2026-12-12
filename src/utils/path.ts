export function createBasePath(base: string): string {
	const trimmed: string = base.trim().replace(/^\/+|\/+$/g, '')
	return trimmed ? `/${trimmed}/` : '/'
}
