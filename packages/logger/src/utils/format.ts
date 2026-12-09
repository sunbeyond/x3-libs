import util from 'node:util'
import stringWidth from 'string-width'
import { format, type Logform, type Logger } from 'winston'
import { DEFAULT_TIMESTAMP_FORMAT } from '../constants.js'
import type { LogTableOptions, LogTableRow, LogTableRows, X3FileLogLevel, X3LogLevel } from '../interfaces.js'

const LEVEL_SYMBOL = Symbol.for('level')
const MIN_TABLE_DIVIDER_WIDTH = 32

/**
 * Safely serializes arbitrary values into a compact single-line string.
 * Handles circular references, `BigInt`, `Error`, and `Symbol` without throwing.
 */
export function safeSerialize(value: unknown): string {
	if (typeof value === 'string') {
		return value
	}
	if (value instanceof Error) {
		return `${value.name}: ${value.message}`
	}
	if (
		value === null ||
		value === undefined ||
		typeof value === 'number' ||
		typeof value === 'boolean' ||
		typeof value === 'bigint' ||
		typeof value === 'symbol'
	) {
		return String(value)
	}

	const seen = new WeakSet<object>()
	try {
		const serialized = JSON.stringify(value, (_key: string, val: unknown): unknown => {
			if (typeof val === 'bigint') {
				return val.toString()
			}
			if (val instanceof Error) {
				return {
					name: val.name,
					message: val.message,
					...(val.stack !== undefined ? { stack: val.stack } : {}),
				}
			}
			if (typeof val === 'symbol') {
				return val.toString()
			}
			if (typeof val === 'object' && val !== null) {
				if (seen.has(val)) {
					return '[Circular]'
				}
				seen.add(val)
			}
			return val
		})
		if (serialized !== undefined) {
			return serialized
		}
	} catch {
		// Fallback to util.inspect below for non-JSON-serializable objects (e.g. throwing getters).
	}

	return util.inspect(value, { depth: 4, breakLength: Infinity, compact: true })
}

/**
 * Filters Winston log entries strictly to a single target level.
 * Reads `Symbol.for('level')` first so colorization on other transports never interferes.
 */
export function levelOnly(targetLevel: X3LogLevel): Logform.Format {
	return format((info: Logform.TransformableInfo): Logform.TransformableInfo | false => {
		const indexed = info as Record<string | symbol, unknown>
		const rawLevel = indexed[LEVEL_SYMBOL] ?? info.level
		return rawLevel === targetLevel ? info : false
	})()
}

/**
 * Formats a single Winston info record into `{timestamp} [{level}] [{context}]: {message}`.
 * Omits `[{context}]` when absent and appends `\n{stack}` when `stack` is present.
 */
export function formatLogLine(info: Logform.TransformableInfo): string {
	const timestamp = typeof info.timestamp === 'string' ? info.timestamp : ''
	const level = typeof info.level === 'string' ? info.level : String(info.level ?? '')
	const rawContext = info.context
	const context = typeof rawContext === 'string' && rawContext.length > 0 ? rawContext : undefined
	const rawMessage = info.message
	const message = typeof rawMessage === 'string' ? rawMessage : safeSerialize(rawMessage)
	const rawStack = info.stack
	const stack = typeof rawStack === 'string' && rawStack.length > 0 ? rawStack : undefined

	const contextPart = context !== undefined ? ` [${context}]` : ''
	const separator = message.startsWith('\n') ? ':' : ': '
	const baseLine = `${timestamp} [${level}]${contextPart}${separator}${message}`

	return stack !== undefined ? `${baseLine}\n${stack}` : baseLine
}

/**
 * Creates the Console format (includes level colorization).
 */
export function createConsoleFormat(): Logform.Format {
	return format.combine(
		format.timestamp({ format: DEFAULT_TIMESTAMP_FORMAT }),
		format.colorize({ level: true }),
		format.printf(formatLogLine),
	)
}

/**
 * Creates a strict single-level file format with zero ANSI escape sequences.
 */
export function createFileFormat(targetLevel: X3FileLogLevel): Logform.Format {
	return format.combine(
		levelOnly(targetLevel),
		format.timestamp({ format: DEFAULT_TIMESTAMP_FORMAT }),
		format.printf(formatLogLine),
	)
}

/**
 * Pads `text` on the right using terminal display width (`string-width`) instead of UTF-16 code units.
 */
export function padEndByWidth(text: string, targetWidth: number, padChar: string = ' '): string {
	const currentWidth = stringWidth(text)
	if (currentWidth >= targetWidth) {
		return text
	}

	const unitWidth = Math.max(1, stringWidth(padChar))
	const repeatCount = Math.floor((targetWidth - currentWidth) / unitWidth)
	return repeatCount > 0 ? `${text}${padChar.repeat(repeatCount)}` : text
}

function normalizeTableRows(rows: LogTableRows): ReadonlyArray<LogTableRow> {
	if (Array.isArray(rows)) {
		return rows.map((row): LogTableRow => [String(row[0]), row[1]])
	}
	return Object.entries(rows)
}

/**
 * Formats key-value rows into divider-aligned table lines (`Style A`),
 * ensuring CJK/full-width characters align accurately via `string-width`.
 */
export function formatTableLines(
	rows: LogTableRows,
	options: Pick<LogTableOptions, 'title' | 'prefix'> = {},
): string[] {
	const entries = normalizeTableRows(rows)
	const prefix = options.prefix ?? ''
	const title = options.title

	let maxKeyWidth = 0
	for (const [key] of entries) {
		const keyWidth = stringWidth(key)
		if (keyWidth > maxKeyWidth) {
			maxKeyWidth = keyWidth
		}
	}

	const bodyLines: string[] = []
	let maxBodyWidth = 0
	const continuationIndent = ' '.repeat(maxKeyWidth + 3)

	for (const [key, value] of entries) {
		const paddedKey = padEndByWidth(key, maxKeyWidth)
		const formattedValue = typeof value === 'string' ? value : safeSerialize(value)
		const valueLines = formattedValue.split(/\r?\n/)
		const firstLine = `${paddedKey} : ${valueLines[0] ?? ''}`
		bodyLines.push(firstLine)
		maxBodyWidth = Math.max(maxBodyWidth, stringWidth(firstLine))

		for (let i = 1; i < valueLines.length; i += 1) {
			const contLine = `${continuationIndent}${valueLines[i] ?? ''}`
			bodyLines.push(contLine)
			maxBodyWidth = Math.max(maxBodyWidth, stringWidth(contLine))
		}
	}

	const titleSectionMinWidth = title !== undefined && title.length > 0 ? 5 + stringWidth(title) + 1 + 4 : 0
	const dividerWidth = Math.max(MIN_TABLE_DIVIDER_WIDTH, maxBodyWidth, titleSectionMinWidth)

	let topDivider: string
	if (title !== undefined && title.length > 0) {
		const trailingWidth = dividerWidth - 5 - stringWidth(title) - 1
		topDivider = `${prefix}──── ${title} ${'─'.repeat(Math.max(4, trailingWidth))}`
	} else {
		topDivider = `${prefix}${'─'.repeat(dividerWidth)}`
	}

	const bottomDivider = `${prefix}${'─'.repeat(dividerWidth)}`
	const prefixedBody = bodyLines.map((line) => `${prefix}${line}`)

	return [topDivider, ...prefixedBody, bottomDivider]
}

/**
 * Emits a divider-aligned key-value table as a single atomic multi-line log entry.
 * Short-circuits before width calculations when `level` is disabled.
 */
export function logTable(logger: Logger, rows: LogTableRows, options: LogTableOptions = {}): void {
	const level = options.level ?? 'info'
	if (!logger.isLevelEnabled(level)) {
		return
	}

	const lines = formatTableLines(rows, {
		title: options.title,
		prefix: options.prefix,
	})
	if (lines.length === 0) {
		return
	}

	const message = `\n${lines.join('\n')}`
	if (options.context !== undefined && options.context.length > 0) {
		logger.log(level, message, { context: options.context })
	} else {
		logger.log(level, message)
	}
}
