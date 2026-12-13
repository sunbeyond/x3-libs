import { defineConfig } from 'tsup'

export default defineConfig({
	entry: ['src/base.ts', 'src/nestjs.ts'],
	format: ['esm'],
	dts: true,
	sourcemap: true,
	clean: true,
	target: 'node22',
	splitting: false,
	treeshake: true,
	outExtension() {
		return {
			js: '.js',
		}
	},
})
