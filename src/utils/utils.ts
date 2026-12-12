/**
 * 读取标签属性值 (属性名不区分大小写, 支持单/双引号)
 */
function getAttribute(tag: string, name: string): string | null {
	const match: RegExpMatchArray | null = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'))
	if (!match) {
		return null
	}
	return (match[1] ?? match[2] ?? '').trim().toLowerCase()
}

/**
 * 标签的语义去重键, 无法确定语义时返回 null
 * 		- <title> / <base>: 全文档唯一
 * 		- <meta>: 按 name / property / http-equiv / itemprop 去重, charset 全文档唯一
 * 			属性顺序不同但描述同一项的 meta (如两个 name="description") 视为同一个
 * 		- <link rel="canonical">: 全文档唯一
 */
export function dedupeKey(tag: string): string | null {
	if (/^<title\b/i.test(tag)) {
		return 'title'
	}
	if (/^<base\b/i.test(tag)) {
		return 'base'
	}
	if (/^<meta\b/i.test(tag)) {
		for (const attr of ['name', 'property', 'http-equiv', 'itemprop']) {
			const value: string | null = getAttribute(tag, attr)
			if (value) {
				return `meta:${attr}:${value}`
			}
		}
		if (getAttribute(tag, 'charset') !== null) {
			return 'meta:charset'
		}
		return null
	}
	if (/^<link\b/i.test(tag)) {
		const rel: string | null = getAttribute(tag, 'rel')
		if (rel === 'canonical') {
			return 'link:canonical'
		}
		/**
		 * <link rel="alternate" hreflang="xx">: 按 hreflang 去重
		 */
		const hreflang: string | null = getAttribute(tag, 'hreflang')
		if (rel === 'alternate' && hreflang) {
			return `link:alternate:${hreflang}`
		}
		/**
		 * favicon: App 与页面可能各自声明, 全文档保留一个
		 */
		if (rel === 'icon' || rel === 'shortcut icon') {
			return 'link:icon'
		}
	}
	return null
}

/**
 * 安全的 JSON 序列化, 在 JSON.stringify 基础上通过 replacer 处理以下情况:
 *   	- BigInt: 转为字符串
 *   	- Error: 用 serializeError 解析
 *   	- 循环引用: 标记为 [TypeError: Circular] 错误类型
 *   		只有对象出现在自己的祖先链上才算循环; 同一对象在不同分支被引用多次 (共享引用) 照常输出
 */
export function safeStringify(data: Record<string, unknown>): string {
	/**
	 * 当前序列化路径上的祖先对象
	 * 		JSON.stringify 深度优先遍历, replacer 中的 this 是当前值的父对象:
	 * 		弹出栈顶直到栈顶为 this, 栈中剩下的就是当前值的祖先链
	 */
	const ancestors: Array<object> = []
	return JSON.stringify(data, function (this: unknown, _key: string, value: unknown): unknown {
		if (typeof value === 'bigint') {
			return value.toString()
		}
		if (value === null || typeof value !== 'object') {
			return value
		}
		while (ancestors.length > 0 && ancestors[ancestors.length - 1] !== this) {
			ancestors.pop()
		}
		if (ancestors.includes(value)) {
			return '[TypeError: Circular]'
		}
		/**
		 * 优先判断 Error, 将 Error 转换成普通对象 (serializeError 自行处理 cause 链)
		 */
		const output: object = value instanceof Error ? serializeError(value) : value
		ancestors.push(output)
		return output
	})
}

/**
 * 将任意错误值转换为可被 JSON 序列化的普通对象
 * Error 对象的 name / message / stack 都是不可枚举属性, 无法通过 JSON.stringify(err) 获取详情字符串, 即需要手动提取
 */
const MAX_CAUSE_DEPTH: number = 10
export function serializeError(err: unknown, seen: WeakSet<Error> = new WeakSet<Error>(), depth: number = 0): Record<string, unknown> {
	if (!(err instanceof Error)) {
		return { message: String(err) }
	}
	seen.add(err)
	/**
	 * 尝试解析第三方库的错误
	 * 尝试获取可能存在的非标准字段 (status / statusCode / code)
	 */
	const anyErr: any = err
	const result: Record<string, unknown> = {
		name: err.name,
		message: err.message,
		stack: err.stack,
	}
	/**
	 * 兼容不同库的状态码字段命名, 优先取 status
	 */
	const status: unknown = anyErr.status ?? anyErr.statusCode
	if (status !== undefined) {
		result.status = status
	}
	if (anyErr.code !== undefined) {
		result.code = anyErr.code
	}
	/**
	 * 递归处理错误链, 保留根因信息
	 * 通过 MAX_CAUSE_DEPTH 限制最大递归次数
	 */
	const cause: unknown = anyErr.cause
	if (cause !== undefined) {
		if (cause instanceof Error && seen.has(cause)) {
			result.cause = '[Circular]'
		} else if (depth >= MAX_CAUSE_DEPTH) {
			result.cause = '[MaxDepth]'
		} else {
			result.cause = serializeError(cause, seen, depth + 1)
		}
	}
	return result
}

export function pad2(value: number): string {
	return value < 10 ? `0${value}` : String(value)
}
