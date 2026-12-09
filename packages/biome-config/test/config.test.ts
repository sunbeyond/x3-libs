import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'

const packageDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const repoRoot = path.resolve(packageDir, '../..')
const biomeBin = path.join(repoRoot, 'node_modules', '.bin', 'biome')

const tempDirs: string[] = []

function createConsumerDir(extendsTarget: string): string {
	const dir = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'x3-biome-test-'))
	tempDirs.push(dir)

	const scopeDir = path.join(dir, 'node_modules', '@x3-libs')
	fs.mkdirSync(scopeDir, { recursive: true })
	fs.symlinkSync(packageDir, path.join(scopeDir, 'biome-config'), 'dir')

	fs.writeFileSync(path.join(dir, '.gitignore'), 'node_modules\ndist\n')
	fs.writeFileSync(path.join(dir, 'biome.json'), JSON.stringify({ extends: [extendsTarget] }, null, 2))
	return dir
}

function runBiome(cwd: string, args: string[]): { exitCode: number; output: string } {
	const result = spawnSync(biomeBin, args, {
		cwd,
		encoding: 'utf8',
	})
	return {
		exitCode: result.status ?? 1,
		output: `${result.stdout ?? ''}\n${result.stderr ?? ''}`,
	}
}

afterEach(() => {
	while (tempDirs.length > 0) {
		const dir = tempDirs.pop()
		if (dir !== undefined) {
			fs.rmSync(dir, { recursive: true, force: true })
		}
	}
})

describe('@x3-libs/biome-config/base', () => {
	it('formats TS with tab indentation, single quotes, no semicolons, and trailing commas', () => {
		const dir = createConsumerDir('@x3-libs/biome-config')
		const srcDir = path.join(dir, 'src')
		fs.mkdirSync(srcDir, { recursive: true })
		const targetFile = path.join(srcDir, 'sample.ts')

		fs.writeFileSync(targetFile, 'export const config = {\n  name: "x3-sync",\n  retries: 3\n};\n')

		const result = runBiome(dir, ['check', '--write', targetFile])
		expect(result.exitCode).toBe(0)

		const formatted = fs.readFileSync(targetFile, 'utf8')
		expect(formatted).toBe("export const config = {\n\tname: 'x3-sync',\n\tretries: 3,\n}\n")
	})

	it('enforces noExplicitAny, noUnusedImports, and useImportType', () => {
		const dir = createConsumerDir('@x3-libs/biome-config/base')
		const srcDir = path.join(dir, 'src')
		fs.mkdirSync(srcDir, { recursive: true })

		fs.writeFileSync(path.join(srcDir, 'types.ts'), 'export class Dep {\n\tvalue = 1\n}\n')
		const badFile = path.join(srcDir, 'bad.ts')
		fs.writeFileSync(
			badFile,
			"import { Dep } from './types.js'\nimport { unused } from './types.js'\n\nexport function take(d: Dep, x: any): number {\n\treturn d.value + Number(x)\n}\n",
		)

		const result = runBiome(dir, ['lint', badFile])
		expect(result.exitCode).toBe(1)
		expect(result.output).toContain('noExplicitAny')
		expect(result.output).toContain('noUnusedImports')
		expect(result.output).toContain('useImportType')
	})

	it('warns on console in src/ while allowing it in test/', () => {
		const dir = createConsumerDir('@x3-libs/biome-config/base')
		const srcDir = path.join(dir, 'src')
		const testDir = path.join(dir, 'test')
		fs.mkdirSync(srcDir, { recursive: true })
		fs.mkdirSync(testDir, { recursive: true })

		const srcFile = path.join(srcDir, 'app.ts')
		const testFile = path.join(testDir, 'app.test.ts')
		fs.writeFileSync(srcFile, "export function run(): void {\n\tconsole.log('hi')\n}\n")
		fs.writeFileSync(testFile, "console.log('test debug')\n")

		const srcCheck = runBiome(dir, ['lint', srcFile])
		expect(srcCheck.exitCode).toBe(0)
		expect(srcCheck.output).toContain('noConsole')

		const testCheck = runBiome(dir, ['lint', testFile])
		expect(testCheck.exitCode).toBe(0)
		expect(testCheck.output).not.toContain('noConsole')
	})
})

describe('@x3-libs/biome-config/nestjs', () => {
	it('parses parameter decorators, allows runtime DI class imports, and allows static-only NestJS modules', () => {
		const dir = createConsumerDir('@x3-libs/biome-config/nestjs')
		const srcDir = path.join(dir, 'src')
		fs.mkdirSync(srcDir, { recursive: true })

		fs.writeFileSync(
			path.join(srcDir, 'dep.service.ts'),
			"export class DepService {\n\tping(): string {\n\t\treturn 'pong'\n\t}\n}\n",
		)
		const moduleFile = path.join(srcDir, 'app.module.ts')
		fs.writeFileSync(
			moduleFile,
			[
				"import { DepService } from './dep.service.js'",
				'',
				'function Inject(_token: unknown): ParameterDecorator {',
				'\treturn () => {}',
				'}',
				'',
				'export class ConsumerService {',
				'\tconstructor(@Inject(DepService) readonly dep: DepService) {}',
				'}',
				'',
				'export class AppModule {',
				'\tstatic forRoot(): Record<string, unknown> {',
				'\t\treturn {}',
				'\t}',
				'}',
				'',
			].join('\n'),
		)

		const result = runBiome(dir, ['check', moduleFile])
		expect(result.exitCode).toBe(0)
		expect(result.output).not.toContain('useImportType')
		expect(result.output).not.toContain('noStaticOnlyClass')
	})

	it('still rejects explicit any in NestJS files', () => {
		const dir = createConsumerDir('@x3-libs/biome-config/nestjs')
		const srcDir = path.join(dir, 'src')
		fs.mkdirSync(srcDir, { recursive: true })
		const badNestFile = path.join(srcDir, 'bad.service.ts')
		fs.writeFileSync(badNestFile, 'export const bad: any = 123\n')

		const result = runBiome(dir, ['lint', badNestFile])
		expect(result.exitCode).toBe(1)
		expect(result.output).toContain('noExplicitAny')
	})
})
