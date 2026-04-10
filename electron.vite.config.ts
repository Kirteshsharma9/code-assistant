import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'

const __dirname = dirname(fileURLToPath(import.meta.url))

/** Rollup may inject a default import from `node:module` that breaks under Electron's ESM loader. */
function stripNodeModuleDefaultInterop(): Plugin {
  return {
    name: 'strip-node-module-default-interop',
    generateBundle(_options, bundle) {
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk' || !chunk.code.includes('__cjs_mod__')) continue
        chunk.code = chunk.code
          .replace(/import __cjs_mod__ from "node:module";\n?/g, '')
          .replace(/const require2 = __cjs_mod__\.createRequire\(import\.meta\.url\);\n?/g, '')
          .replace(/const require2 = __cjs_mod__\.createRequire\([^)]+\);\n?/g, '')
          .replace(
            /const __filename = import\.meta\.filename;\nconst __dirname = import\.meta\.dirname;/,
            'const __filename = fileURLToPath(import.meta.url);\nconst __dirname = dirname(__filename);'
          )
      }
    }
  }
}

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin(), stripNodeModuleDefaultInterop()],
    build: {
      rollupOptions: {
        input: {
          index: resolve(__dirname, 'electron/main.ts')
        }
      }
    }
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        input: {
          index: resolve(__dirname, 'electron/preload.ts')
        }
      }
    }
  },
  renderer: {
    root: resolve(__dirname, 'src'),
    build: {
      rollupOptions: {
        input: resolve(__dirname, 'src/index.html')
      }
    },
    resolve: {
      alias: {
        '@': resolve(__dirname, 'src')
      }
    },
    plugins: [react()]
  }
})
