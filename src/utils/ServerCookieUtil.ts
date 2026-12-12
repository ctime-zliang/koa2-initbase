export class ServerCookieUtil {
	/**
	 * 解析 Cookie 请求头
	 * 		同名 Cookie 保留首次出现的值:
	 * 			RFC 6265 规定浏览器按 Path 由长到短排序发送, 第一个是作用域最具体的 Cookie
	 */
	public static parseCookies(cookieStr: string | undefined): Record<string, string> {
		const result: Record<string, string> = {}
		for (const part of String(cookieStr || '').split(';')) {
			const index: number = part.indexOf('=')
			if (index <= 0) {
				continue
			}
			const key: string = part.slice(0, index).trim()
			if (!key || Object.prototype.hasOwnProperty.call(result, key)) {
				continue
			}
			const raw: string = part.slice(index + 1).trim()
			try {
				result[key] = decodeURIComponent(raw)
			} catch {
				result[key] = raw
			}
		}
		return result
	}
}
