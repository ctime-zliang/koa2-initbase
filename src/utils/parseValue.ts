/**
 * 字符串取值转换 (用于 process.env 等字符串来源)
 * undefined 或空白字符串一律返回 fallback
 */

function isBlank(value: string | undefined): value is undefined {
	return value === undefined || value.trim() === ''
}

export function toNumber(value: string | undefined, fallback: number): number {
	if (isBlank(value)) {
		return fallback
	}
	const parsed: number = Number(value)
	return Number.isFinite(parsed) ? parsed : fallback
}

export function toBoolean(value: string | undefined, fallback: boolean): boolean {
	if (isBlank(value)) {
		return fallback
	}
	return ['true', '1', 'yes', 'on'].includes(value.trim().toLowerCase())
}

export function toStringList(value: string | undefined, fallback: Array<string> = []): Array<string> {
	if (isBlank(value)) {
		return fallback
	}
	return value
		.split(',')
		.map((item: string): string => {
			return item.trim()
		})
		.filter((item: string): boolean => {
			return item !== ''
		})
}
