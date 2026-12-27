import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { defineConfig } from 'vite'

const require = createRequire(import.meta.url)
const runtimeFiles = ['pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json']

export default defineConfig({
  optimizeDeps: {
    exclude: ['pyodide'],
  },
  plugins: [
    {
      name: 'bundle-pyodide-runtime',
      apply: 'build',
      async generateBundle() {
        for (const filename of runtimeFiles) {
          const source = await readFile(require.resolve(`pyodide/${filename}`))
          this.emitFile({ type: 'asset', fileName: `pyodide/${filename}`, source })
        }
      },
    },
  ],
})
