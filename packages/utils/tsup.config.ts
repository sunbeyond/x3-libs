import { defineConfig } from 'tsup'

export default defineConfig({
	entry: ['src/index.ts', 'src/path.ts', 'src/object.ts', 'src/security.ts'],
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
