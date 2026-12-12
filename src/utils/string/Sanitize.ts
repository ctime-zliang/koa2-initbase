import createDOMPurify, { type DOMPurify } from 'dompurify'

const HTML_ESCAPE_MAP: Record<string, string> = {
	'&': '&amp;',
	'<': '&lt;',
	'>': '&gt;',
	'"': '&quot;',
	"'": '&#39;',
	'/': '&#x2F;',
	'`': '&#x60;',
	'=': '&#x3D;',
}

const SAFE_PROTOCOLS: Array<string> = ['http:', 'https:']
const SAFE_LINK_PROTOCOLS: Array<string> = [...SAFE_PROTOCOLS, 'mailto:', 'tel:']
const TABLE_WRAPPER_STYLE: string = 'width:100%; max-width:100%; overflow-x:auto; padding: 5px 0;'
const IFRAME_SANDBOX: string = 'allow-scripts allow-presentation allow-popups allow-popups-to-escape-sandbox'
const IFRAME_SANDBOX_CROSS_ORIGIN: string = `${IFRAME_SANDBOX} allow-same-origin`

function getIframeSandbox(src: string | null): string {
	if (!src) {
		return IFRAME_SANDBOX
	}
	try {
		return new URL(src, window.location.href).origin === window.location.origin ? IFRAME_SANDBOX : IFRAME_SANDBOX_CROSS_ORIGIN
	} catch {
		return IFRAME_SANDBOX
	}
}

let purifier: DOMPurify | null = null
function getPurifier(): DOMPurify | null {
	if (purifier) {
		return purifier
	}
	const instance: DOMPurify = createDOMPurify(window)
	if (!instance.isSupported) {
		return null
	}
	instance.addHook('afterSanitizeAttributes', (node: Element): void => {
		const tagName: string = node.tagName ? node.tagName.toUpperCase() : ''
		if (tagName === 'A') {
			const href: string | null = node.getAttribute('href')
			if (href !== null && !Sanitize.isSafeLinkHref(href)) {
				node.removeAttribute('href')
			}
			if (node.getAttribute('target') === '_blank') {
				node.setAttribute('rel', 'noopener noreferrer')
			}
			return
		}
		if (tagName === 'IMG') {
			const src: string | null = node.getAttribute('src')
			if (src !== null && !Sanitize.isSafeImageSrc(src)) {
				node.removeAttribute('src')
			}
			const dataHref: string | null = node.getAttribute('data-href')
			if (dataHref !== null && Sanitize.toSafeHttpUrl(dataHref) === null) {
				node.removeAttribute('data-href')
			}
			return
		}
		if (tagName === 'IFRAME' || tagName === 'VIDEO' || tagName === 'SOURCE' || tagName === 'AUDIO') {
			const src: string | null = node.getAttribute('src')
			if (src !== null && Sanitize.toSafeHttpUrl(src) === null) {
				node.removeAttribute('src')
			}
			if (tagName === 'IFRAME') {
				node.removeAttribute('srcdoc')
				node.setAttribute('sandbox', getIframeSandbox(node.getAttribute('src')))
			}
		}
	})
	purifier = instance
	return purifier
}

let serverRichContentSanitizer: ((html: string) => string) | null = null
export class Sanitize {
	public static registerServerRichContentSanitizer(sanitizer: (html: string) => string): void {
		serverRichContentSanitizer = sanitizer
	}

	public static sanitizeRichContentForSSR(html: string): string {
		if (!html || !serverRichContentSanitizer) {
			return ''
		}
		return serverRichContentSanitizer(html)
	}

	public static toSafeHttpUrl(raw: string | null | undefined): string | null {
		if (!raw) {
			return null
		}
		try {
			const url: URL = new URL(String(raw).trim(), window.location.href)
			return SAFE_PROTOCOLS.includes(url.protocol) ? url.href : null
		} catch {
			return null
		}
	}

	public static isSafeLinkHref(raw: string): boolean {
		try {
			const url: URL = new URL(raw.trim(), window.location.href)
			return SAFE_LINK_PROTOCOLS.includes(url.protocol)
		} catch {
			return false
		}
	}

	public static isSafeImageSrc(raw: string): boolean {
		return /^data:image\/(png|jpe?g|gif|webp|bmp);base64,/i.test(raw.trim()) || Sanitize.toSafeHttpUrl(raw) !== null
	}

	public static escapeHtml(input: string): string {
		return input.replace(/[&<>"'`=/]/g, (ch: string): string => {
			return HTML_ESCAPE_MAP[ch] || ch
		})
	}

	public static escapeAttr(value: string): string {
		return value.replace(/[&"<>]/g, (ch: string): string => {
			return ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' } as Record<string, string>)[ch]
		})
	}

	public static sanitizeDeep<T>(value: T): T {
		if (typeof value === 'string') {
			return Sanitize.escapeHtml(value) as unknown as T
		}
		if (Array.isArray(value)) {
			return value.map((item: unknown): unknown => {
				return Sanitize.sanitizeDeep(item)
			}) as unknown as T
		}
		if (value !== null && typeof value === 'object') {
			const result: Record<string, unknown> = {}
			for (const key of Object.keys(value as Record<string, unknown>)) {
				result[key] = Sanitize.sanitizeDeep((value as Record<string, unknown>)[key])
			}
			return result as unknown as T
		}
		return value
	}
}
