import stringWidth from 'string-width'
import { describe, expect, it, vi } from 'vitest'
import type { Logger } from 'winston'
import {
	formatLogLine,
	formatTableLines,
	levelOnly,
	logTable,
	padEndByWidth,
	safeSerialize,
} from '../src/utils/format.js'

describe('levelOnly', () => {
	it('filters strictly by Symbol.for("level") even when info.level is ANSI colorized', () => {
		const filter = levelOnly('info')
		const infoEntry = {
			level: '\x1b[32minfo\x1b[39m',
			message: 'hello',
			[Symbol.for('level')]: 'info',
		}
		const warnEntry = {
			level: '\x1b[33mwarn\x1b[39m',
			message: 'careful',
			[Symbol.for('level')]: 'warn',
		}

		expect(filter.transform(infoEntry)).toBe(infoEntry)
		expect(filter.transform(warnEntry)).toBe(false)
	})
})

describe('safeSerialize & formatLogLine', () => {
	it('handles circular references and BigInt without throwing', () => {
		const payload: Record<string, unknown> = { count: 42n, ok: true }
		payload.self = payload
		const result = safeSerialize(payload)
		expect(result).toContain('"count":"42"')
		expect(result).toContain('[Circular]')
	})

	it('formats log line with optional context and stack', () => {
		expect(
			formatLogLine({
				timestamp: '2026-12-09 15:20:00.123',
				level: 'info',
				message: 'ready',
				context: 'Bootstrap',
			}),
		).toBe('2026-12-09 15:20:00.123 [info] [Bootstrap]: ready')

		expect(
			formatLogLine({
				timestamp: '2026-12-09 15:20:00.123',
				level: 'error',
				message: 'boom',
				stack: 'Error: boom\n    at main.ts:1:1',
			}),
		).toBe('2026-12-09 15:20:00.123 [error]: boom\nError: boom\n    at main.ts:1:1')
	})
})

describe('padEndByWidth & formatTableLines', () => {
	it('pads CJK and ASCII strings to identical display widths', () => {
		const cjk = padEndByWidth('服务名称', 12)
		const ascii = padEndByWidth('port', 12)
		expect(stringWidth(cjk)).toBe(12)
		expect(stringWidth(ascii)).toBe(12)
	})

	it('aligns divider widths across CJK titles, keys, and prefixes', () => {
		const lines = formatTableLines(
			[
				['服务名称', 'x3-sync'],
				['Port', 3000],
				['Note', 'line1\nline2'],
			],
			{ title: '服务启动信息', prefix: '  ' },
		)

		expect(lines[0]).toMatch(/^ {2}──── 服务启动信息 ─+$/)
		expect(lines[1]).toBe('  服务名称 : x3-sync')
		expect(lines[2]).toBe('  Port     : 3000')
		expect(lines[3]).toBe('  Note     : line1')
		expect(lines[4]).toBe('             line2')
		expect(stringWidth(lines[0] ?? '')).toBe(stringWidth(lines[lines.length - 1] ?? ''))
	})

	it('accepts Record<string, unknown> rows as well', () => {
		const lines = formatTableLines({ env: 'production', workers: 4 })
		expect(lines.some((line) => line === 'env     : production')).toBe(true)
		expect(lines.some((line) => line === 'workers : 4')).toBe(true)
	})
})

describe('logTable', () => {
	it('short-circuits before formatting when the level is disabled', () => {
		const mockLogger = {
			isLevelEnabled: vi.fn().mockReturnValue(false),
			log: vi.fn(),
		} as unknown as Logger

		const throwingGetterObj = {}
		Object.defineProperty(throwingGetterObj, 'boom', {
			enumerable: true,
			get() {
				throw new Error('Should not be evaluated when level is disabled')
			},
		})

		logTable(mockLogger, throwingGetterObj, { level: 'debug' })
		expect(mockLogger.isLevelEnabled).toHaveBeenCalledWith('debug')
		expect(mockLogger.log).not.toHaveBeenCalled()
	})

	it('logs a single atomic multi-line entry when level is enabled', () => {
		const mockLogger = {
			isLevelEnabled: vi.fn().mockReturnValue(true),
			log: vi.fn(),
		} as unknown as Logger

		logTable(mockLogger, { service: 'x3-sync' }, { level: 'warn', context: 'Boot', title: 'Info' })
		expect(mockLogger.log).toHaveBeenCalledTimes(1)
		const [level, message, meta] = (mockLogger.log as ReturnType<typeof vi.fn>).mock.calls[0] as [
			string,
			string,
			Record<string, unknown>,
		]
		expect(level).toBe('warn')
		expect(message.startsWith('\n──── Info ')).toBe(true)
		expect(meta).toEqual({ context: 'Boot' })
	})
})
