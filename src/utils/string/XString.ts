const HTML_ENTITY_MAP: Record<string, string> = {
	'&nbsp;': ' ',
	'&amp;': '&',
	'&lt;': '<',
	'&gt;': '>',
	'&quot;': '"',
	'&#39;': "'",
	'&apos;': "'",
}

export class XString {
	public static isEqualByString(value: string, reference: string): boolean {
		return !!value && value.toLowerCase() !== reference.toLocaleLowerCase()
	}

	public static escapeXml(value: string): string {
		return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
	}

	public static capitalize(str: string): string {
		return str ? str[0].toUpperCase() + str.slice(1) : str
	}

	public static isHtmlString(text: string): boolean {
		return /<[a-z][\s\S]*>/i.test(text)
	}

	/**
	 * html 字符串转普通字符串
	 */
	public static htmlStringToPlainText(html: string | undefined | null): string {
		if (!html) {
			return ''
		}
		return String(html)
			.replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
			.replace(/<br\s*\/?>|<\/(p|div|li|h[1-6]|tr)>/gi, ' ')
			.replace(/<[^>]+>/g, ' ')
			.replace(/&(nbsp|amp|lt|gt|quot|apos|#39);/g, (entity: string): string => {
				return HTML_ENTITY_MAP[entity] ?? entity
			})
			.replace(/&#(\d+);/g, (_: string, code: string): string => {
				const value: number = Number(code)
				return Number.isFinite(value) && value > 0 && value < 0x110000 ? String.fromCodePoint(value) : ''
			})
			.replace(/\s+/g, ' ')
			.trim()
	}

	/**
	 * 按字符截断, 超出时追加省略号
	 */
	public static truncateText(text: string, maxLength: number): string {
		const chars: Array<string> = Array.from(text || '')
		if (chars.length <= maxLength) {
			return chars.join('')
		}
		return `${chars
			.slice(0, Math.max(0, maxLength - 1))
			.join('')
			.trim()}…`
	}

	/**
	 * 生成 meta description: 依次取第一个非空的候选文本 (支持 HTML), 截断到 maxLength
	 */
	public static createDescription(candidates: Array<string | undefined | null>, maxLength: number = 160): string {
		for (const candidate of candidates) {
			const text: string = XString.htmlStringToPlainText(candidate)
			if (text) {
				return XString.truncateText(text, maxLength)
			}
		}
		return ''
	}

	/**
	 * JSON-LD 序列化
	 * 		转义 < > & 与 U+2028/U+2029, 防止内容中的 "</script>" 截断脚本造成 XSS
	 */
	public static serializeJsonLd(data: unknown): string {
		return JSON.stringify(data).replace(/[<>&\u2028\u2029]/g, (ch: string): string => {
			return `\\u${ch.charCodeAt(0).toString(16).padStart(4, '0')}`
		})
	}

	/**
	 * 后端时间 (例: "2024-05-01 12:00:00") 转为 ISO 8601 格式, 无法解析时返回 undefined
	 */
	public static toISODateString(value: string | undefined | null): string | undefined {
		if (!value) {
			return undefined
		}
		const normalized: string = String(value).trim().replace(' ', 'T')
		return Number.isNaN(Date.parse(normalized)) ? undefined : normalized
	}

	/**
	 * 只保留 http(s) 绝对地址, 其它 (空值 / 相对地址 / 非法协议) 返回 undefined
	 */
	public static toAbsoluteHttpUrl(value: string | undefined | null): string | undefined {
		if (!value) {
			return undefined
		}
		try {
			const url: URL = new URL(String(value).trim())
			return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : undefined
		} catch {
			return undefined
		}
	}
}
