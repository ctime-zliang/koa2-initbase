import { TErrorExtend } from '../types/services'
import { Sanitize } from './string/Sanitize'

export type THttpStatusItem = {
	status: number
	message: (msg?: string) => string
}

const STATUS_CODES = {
	/**
	 * 1xx Informational
	 */
	Continue: 100,
	SwitchingProtocols: 101,
	Processing: 102,
	EarlyHints: 103,
	UploadResumptionSupported: 104,
	/**
	 * 2xx Success
	 */
	OK: 200,
	Created: 201,
	Accepted: 202,
	NonAuthoritativeInformation: 203,
	NoContent: 204,
	ResetContent: 205,
	PartialContent: 206,
	MultiStatus: 207,
	AlreadyReported: 208,
	IMUsed: 226,
	/**
	 * Unofficial (Apache)
	 */
	ThisIsFine: 218,
	/**
	 * 3xx Redirection
	 */
	MultipleChoices: 300,
	MovedPermanently: 301,
	Found: 302,
	SeeOther: 303,
	NotModified: 304,
	UseProxy: 305,
	/**
	 * Unused (reserved)
	 */
	SwitchProxy: 306,
	TemporaryRedirect: 307,
	PermanentRedirect: 308,
	/**
	 * 4xx Client Error
	 */
	BadRequest: 400,
	Unauthorized: 401,
	PaymentRequired: 402,
	Forbidden: 403,
	NotFound: 404,
	MethodNotAllowed: 405,
	NotAcceptable: 406,
	ProxyAuthenticationRequired: 407,
	RequestTimeout: 408,
	Conflict: 409,
	Gone: 410,
	LengthRequired: 411,
	PreconditionFailed: 412,
	PayloadTooLarge: 413,
	URITooLong: 414,
	UnsupportedMediaType: 415,
	RangeNotSatisfiable: 416,
	ExpectationFailed: 417,
	ImATeapot: 418,
	MisdirectedRequest: 421,
	UnprocessableEntity: 422,
	Locked: 423,
	FailedDependency: 424,
	TooEarly: 425,
	UpgradeRequired: 426,
	PreconditionRequired: 428,
	TooManyRequests: 429,
	RequestHeaderFieldsTooLarge: 431,
	UnavailableForLegalReasons: 451,
	/**
	 * Unofficial (Laravel / Twitter / Shopify / IIS / nginx / AWS ELB / Esri)
	 */
	PageExpired: 419,
	EnhanceYourCalm: 420,
	ShopifySecurityRejection: 430,
	LoginTimeout: 440,
	NoResponse: 444,
	RetryWith: 449,
	BlockedByWindowsParentalControls: 450,
	ClientClosedConnection: 460,
	TooManyForwardedIPAddresses: 463,
	IncompatibleProtocolVersions: 464,
	RequestHeaderTooLarge: 494,
	SSLCertificateError: 495,
	SSLCertificateRequired: 496,
	HTTPRequestSentToHTTPSPort: 497,
	InvalidToken: 498,
	ClientClosedRequest: 499,
	/**
	 * 5xx Server Error
	 */
	ServerError: 500,
	NotImplemented: 501,
	BadGateway: 502,
	ServiceUnavailable: 503,
	GatewayTimeout: 504,
	HTTPVersionNotSupported: 505,
	VariantAlsoNegotiates: 506,
	InsufficientStorage: 507,
	LoopDetected: 508,
	NotExtended: 510,
	NetworkAuthenticationRequired: 511,
	/**
	 * Unofficial (Apache / Cloudflare / Pantheon / Shopify / AWS ELB / Proxy)
	 */
	BandwidthLimitExceeded: 509,
	WebServerReturnedAnUnknownError: 520,
	WebServerIsDown: 521,
	ConnectionTimedOut: 522,
	OriginIsUnreachable: 523,
	ATimeoutOccurred: 524,
	SSLHandshakeFailed: 525,
	InvalidSSLCertificate: 526,
	RailgunError: 527,
	SiteIsOverloaded: 529,
	SiteIsFrozen: 530,
	TemporarilyDisabled: 540,
	ELBUnauthorized: 561,
	NetworkReadTimeoutError: 598,
	NetworkConnectTimeoutError: 599,
} as const

type THttpStatusName = keyof typeof STATUS_CODES

function createItem(name: string, status: number): THttpStatusItem {
	return {
		status,
		message: (msg?: string): string => {
			return msg ? `${name}: ${msg}` : name
		},
	}
}

export const httpStatus: Readonly<Record<THttpStatusName, THttpStatusItem>> = Object.freeze(
	Object.fromEntries(
		Object.entries(STATUS_CODES).map(([name, status]): [string, THttpStatusItem] => {
			return [name, createItem(name, status)]
		})
	) as Record<THttpStatusName, THttpStatusItem>
)

export class HttpStatusUtil {
	public static throwError(status: number, error: TErrorExtend): void {
		const err: Error | any = error instanceof Error ? error : new Error((error as Error).toString())
		err.status = status
		throw err
	}

	public static messageByStatus(status: number): string {
		const items: Array<THttpStatusItem> = Object.values(httpStatus) as Array<THttpStatusItem>
		const hit: THttpStatusItem | undefined = items.find((item: THttpStatusItem): boolean => {
			return item?.status === status
		})
		return hit ? hit.message() : httpStatus.ServerError.message()
	}

	public static resolveStatus(error: any): number {
		if (error && typeof error === 'object') {
			const status: unknown = error.status ?? error.statusCode
			if (typeof status === 'number' && status >= httpStatus.BadRequest.status && status <= httpStatus.NetworkConnectTimeoutError.status) {
				return status
			}
		}
		return httpStatus.ServerError.status
	}

	public static resolveDetail(error: any, status: number): string {
		const message: string = String(error?.message ?? error ?? '')
		if (status < httpStatus.ServerError.status) {
			return error?.expose === false ? '' : message
		}
		return message
	}

	public static resolveErrorHtml(status: number, title: string, detail: string): string {
		const safeTitle: string = Sanitize.escapeHtml(title)
		const safeDetail: string = detail ? `<p>${Sanitize.escapeHtml(detail)}</p>` : ''
		return `
			<!DOCTYPE html>
			<html>
				<head>
					<meta charset="utf-8">
					<title>${status} ${safeTitle}</title>
				</head>
				<body>
					<h1>${status} ${safeTitle}</h1>
					<main>${safeDetail}</main>
				</body>
			</html>`
	}
}
