import { Inject, Injectable, type LoggerService, type OnApplicationShutdown, Optional } from '@nestjs/common'
import type { Logger } from 'winston'
import { X3_LOGGER_OPTIONS } from './constants.js'
import type { LogTableOptions, LogTableRows, X3LoggerHandle, X3LoggerOptions, X3LogLevel } from './interfaces.js'
import { safeSerialize } from './utils/format.js'
import { createX3Logger } from './winston.factory.js'

interface ParsedStandardPayload {
	message: string
	stack?: string
	context?: string
}

const STACK_TRACE_REGEX = /^(.)+\n\s+at .+:\d+:\d+/

function isStackFormat(value: string): boolean {
	return STACK_TRACE_REGEX.test(value) || value.includes('\n    at ') || value.includes('\n\tat ')
}

function formatMessageValue(value: unknown): { text: string; stack?: string } {
	if (value instanceof Error) {
		return {
			text: value.message.length > 0 ? `${value.name}: ${value.message}` : value.name,
			stack: value.stack,
		}
	}
	return { text: safeSerialize(value) }
}

function appendExtraParams(
	baseText: string,
	extraParams: ReadonlyArray<unknown>,
): {
	message: string
	stack?: string
} {
	if (extraParams.length === 0) {
		return { message: baseText }
	}

	const parts: string[] = [baseText]
	let extractedStack: string | undefined

	for (const param of extraParams) {
		if (param instanceof Error) {
			parts.push(param.message.length > 0 ? `${param.name}: ${param.message}` : param.name)
			extractedStack ??= param.stack
		} else {
			parts.push(safeSerialize(param))
		}
	}

	return {
		message: parts.join(' '),
		stack: extractedStack,
	}
}

function parseStandardArgs(message: unknown, optionalParams: ReadonlyArray<unknown>): ParsedStandardPayload {
	const base = formatMessageValue(message)
	if (optionalParams.length === 0) {
		return { message: base.text, stack: base.stack }
	}

	const last = optionalParams[optionalParams.length - 1]
	const hasContext = typeof last === 'string'
	const context = hasContext && last.length > 0 ? last : undefined
	const remaining = hasContext ? optionalParams.slice(0, -1) : optionalParams
	const combined = appendExtraParams(base.text, remaining)

	return {
		message: combined.message,
		stack: base.stack ?? combined.stack,
		context,
	}
}

function parseErrorArgs(message: unknown, optionalParams: ReadonlyArray<unknown>): ParsedStandardPayload {
	const base = formatMessageValue(message)
	if (optionalParams.length === 0) {
		return { message: base.text, stack: base.stack }
	}

	// Matches NestJS ConsoleLogger.error(msg, stackOrContext) and error(msg, stack, context)
	if (optionalParams.length === 1) {
		const first = optionalParams[0]
		if (typeof first === 'string') {
			if (isStackFormat(first)) {
				return { message: base.text, stack: first }
			}
			return {
				message: base.text,
				stack: base.stack,
				context: first.length > 0 ? first : undefined,
			}
		}
		if (first instanceof Error) {
			const combined = appendExtraParams(base.text, [first])
			return {
				message: combined.message,
				stack: base.stack ?? combined.stack,
			}
		}
		const combined = appendExtraParams(base.text, optionalParams)
		return {
			message: combined.message,
			stack: base.stack ?? combined.stack,
		}
	}

	const last = optionalParams[optionalParams.length - 1]
	const hasContext = typeof last === 'string'
	const context = hasContext && last.length > 0 ? last : undefined
	const middle = hasContext ? optionalParams.slice(0, -1) : optionalParams

	if (middle.length === 1 && typeof middle[0] === 'string' && isStackFormat(middle[0])) {
		return {
			message: base.text,
			stack: middle[0],
			context,
		}
	}

	if (middle.length === 1 && typeof middle[0] === 'string' && middle[0].length === 0) {
		return {
			message: base.text,
			stack: base.stack,
			context,
		}
	}

	const combined = appendExtraParams(base.text, middle)
	return {
		message: combined.message,
		stack: base.stack ?? combined.stack,
		context,
	}
}

@Injectable()
export class X3LoggerService implements LoggerService, OnApplicationShutdown {
	readonly handle: X3LoggerHandle

	constructor(@Optional() @Inject(X3_LOGGER_OPTIONS) options?: X3LoggerOptions) {
		this.handle = createX3Logger(options)
	}

	get winston(): Logger {
		return this.handle.logger
	}

	get logsDir(): string | undefined {
		return this.handle.logsDir
	}

	log(message: unknown, ...optionalParams: unknown[]): void {
		this.writeStandard('info', message, optionalParams)
	}

	warn(message: unknown, ...optionalParams: unknown[]): void {
		this.writeStandard('warn', message, optionalParams)
	}

	debug(message: unknown, ...optionalParams: unknown[]): void {
		this.writeStandard('debug', message, optionalParams)
	}

	verbose(message: unknown, ...optionalParams: unknown[]): void {
		this.writeStandard('verbose', message, optionalParams)
	}

	error(message: unknown, ...optionalParams: unknown[]): void {
		if (!this.handle.logger.isLevelEnabled('error')) {
			return
		}
		const payload = parseErrorArgs(message, optionalParams)
		this.emit('error', payload)
	}

	fatal(message: unknown, ...optionalParams: unknown[]): void {
		if (!this.handle.logger.isLevelEnabled('error')) {
			return
		}
		const payload = parseErrorArgs(message, optionalParams)
		this.emit('error', {
			...payload,
			message: `[FATAL] ${payload.message}`,
		})
	}

	table(rows: LogTableRows, options?: LogTableOptions): void {
		this.handle.table(rows, options)
	}

	async onApplicationShutdown(): Promise<void> {
		await this.handle.close()
	}

	private writeStandard(level: X3LogLevel, message: unknown, optionalParams: ReadonlyArray<unknown>): void {
		if (!this.handle.logger.isLevelEnabled(level)) {
			return
		}
		const payload = parseStandardArgs(message, optionalParams)
		this.emit(level, payload)
	}

	private emit(level: X3LogLevel, payload: ParsedStandardPayload): void {
		const meta: Record<string, string> = {}
		if (payload.context !== undefined) {
			meta.context = payload.context
		}
		if (payload.stack !== undefined) {
			meta.stack = payload.stack
		}
		this.handle.logger.log(level, payload.message, meta)
	}
}
