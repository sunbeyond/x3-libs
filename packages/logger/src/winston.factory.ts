import { EventEmitter } from 'node:events'
import fs from 'node:fs'
import winston, { type Logger } from 'winston'
import DailyRotateFile from 'winston-daily-rotate-file'
import {
	DEFAULT_DATE_PATTERN,
	DEFAULT_FILE_ROTATION_CONFIG,
	DEFAULT_LOG_LEVEL,
	DEFAULT_SHUTDOWN_TIMEOUT_MS,
	VALID_LOG_LEVELS,
} from './constants.js'
import type {
	LogTableOptions,
	LogTableRows,
	X3FileLogLevel,
	X3LoggerHandle,
	X3LoggerOptions,
	X3LogLevel,
} from './interfaces.js'
import { createConsoleFormat, createFileFormat, logTable } from './utils/format.js'
import { resolveLogsDir } from './utils/path.js'

function resolveLogLevel(explicitLevel: X3LogLevel | undefined): X3LogLevel {
	if (explicitLevel !== undefined) {
		return explicitLevel
	}
	const envLevel = process.env.LOG_LEVEL?.trim()
	if (envLevel !== undefined && VALID_LOG_LEVELS.has(envLevel as X3LogLevel)) {
		return envLevel as X3LogLevel
	}
	return DEFAULT_LOG_LEVEL
}

interface TransportWithStream {
	logStream?: EventEmitter & { closed?: boolean }
	close?: () => void
}

function waitForTransportFlush(transport: winston.transport): Promise<void> {
	const candidate = transport as unknown as TransportWithStream
	const stream = candidate.logStream

	if (stream !== undefined) {
		if (stream.closed === true) {
			return Promise.resolve()
		}

		return new Promise<void>((resolve) => {
			const onDone = (): void => {
				stream.off('close', onDone)
				stream.off('error', onDone)
				resolve()
			}

			stream.once('close', onDone)
			stream.once('error', onDone)
		})
	}

	if (typeof candidate.close === 'function') {
		return new Promise<void>((resolve) => {
			const onDone = (): void => {
				transport.off('finish', onDone)
				transport.off('error', onDone)
				resolve()
			}
			transport.once('finish', onDone)
			transport.once('error', onDone)
		})
	}

	return Promise.resolve()
}

/**
 * Safely flushes and closes a Winston logger and all underlying file streams,
 * guarding against hung transports with a timeout.
 */
export function closeX3Logger(logger: Logger, timeoutMs: number = DEFAULT_SHUTDOWN_TIMEOUT_MS): Promise<void> {
	if (logger.silent || logger.writableEnded || logger.destroyed) {
		return Promise.resolve()
	}

	const transports = logger.transports.slice()

	return new Promise<void>((resolve) => {
		let settled = false
		const finish = (): void => {
			if (settled) {
				return
			}
			settled = true
			clearTimeout(timer)
			logger.off('finish', onWinstonDrained)
			logger.off('error', finish)
			resolve()
		}

		const effectiveTimeout = Math.max(0, timeoutMs)
		const timer = setTimeout(finish, effectiveTimeout)
		timer.unref()

		const onWinstonDrained = (): void => {
			const flushPromises = transports.map((transport) => waitForTransportFlush(transport))
			try {
				logger.close()
			} catch {
				finish()
				return
			}
			void Promise.all(flushPromises).then(finish, finish)
		}

		logger.once('finish', onWinstonDrained)
		logger.once('error', finish)

		try {
			logger.end()
		} catch {
			finish()
		}
	})
}

/**
 * Factory function creating an isolated Winston logger instance with zero top-level side effects.
 * Creates the target log directory only when `enableFile` is enabled.
 */
export function createX3Logger(options: X3LoggerOptions = {}): X3LoggerHandle {
	const level = resolveLogLevel(options.level)
	const enableConsole = options.enableConsole ?? process.env.NODE_ENV !== 'production'
	const enableFile = options.enableFile ?? true
	const enableDebugFile = options.enableDebugFile ?? false
	const zippedArchive = options.zippedArchive ?? false
	const datePattern = options.datePattern ?? DEFAULT_DATE_PATTERN
	const defaultShutdownTimeoutMs = options.shutdownTimeoutMs ?? DEFAULT_SHUTDOWN_TIMEOUT_MS

	const transports: winston.transport[] = []
	let logsDir: string | undefined

	if (enableConsole) {
		transports.push(
			new winston.transports.Console({
				level,
				format: createConsoleFormat(),
			}),
		)
	}

	if (enableFile) {
		const resolved = resolveLogsDir(options)
		logsDir = resolved.logsDir
		fs.mkdirSync(logsDir, { recursive: true })

		const fileLevels: X3FileLogLevel[] = enableDebugFile
			? ['info', 'warn', 'error', 'debug']
			: ['info', 'warn', 'error']

		for (const fileLevel of fileLevels) {
			const override = options.fileOptions?.[fileLevel]
			const defaults = DEFAULT_FILE_ROTATION_CONFIG[fileLevel]
			transports.push(
				new DailyRotateFile({
					dirname: logsDir,
					filename: `%DATE%-${fileLevel}.log`,
					datePattern,
					level: fileLevel,
					maxSize: override?.maxSize ?? defaults.maxSize,
					maxFiles: override?.maxFiles ?? defaults.maxFiles,
					zippedArchive,
					format: createFileFormat(fileLevel),
				}),
			)
		}
	}

	const logger = winston.createLogger({
		level,
		silent: transports.length === 0,
		transports,
		exitOnError: false,
	})

	let closePromise: Promise<void> | undefined

	return {
		logger,
		logsDir,
		table: (rows: LogTableRows, tableOptions?: LogTableOptions): void => {
			logTable(logger, rows, tableOptions)
		},
		close: (timeoutMs?: number): Promise<void> => {
			closePromise ??= closeX3Logger(logger, timeoutMs ?? defaultShutdownTimeoutMs)
			return closePromise
		},
	}
}
