import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/**
 * 外部依存を追加せずに dist/sw.js へ以下を自動注入する Vite ビルドプラグイン:
 * 1. dist/assets/*.js, *.css のプリキャッシュ一覧
 * 2. ビルド内容から算出したコンテンツハッシュ（CACHE_VERSION）
 * これによりデプロイごとに旧キャッシュが確実に破棄され、初回からオフライン動作可能になる。
 */
function choiceLogServiceWorkerPlugin() {
  let outDir = 'dist'

  return {
    name: 'choice-log-sw-manifest',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      const swPath = path.join(outDir, 'sw.js')
      if (!fs.existsSync(swPath)) return

      const assetsDir = path.join(outDir, 'assets')
      const builtAssets = fs.existsSync(assetsDir)
        ? fs
            .readdirSync(assetsDir)
            .filter((file) => /\.(js|css)$/.test(file))
            .sort()
            .map((file) => `/assets/${file}`)
        : []

      const swSource = fs.readFileSync(swPath, 'utf8')
      const hash = crypto.createHash('sha256')
      hash.update(swSource)
      hash.update(JSON.stringify(builtAssets))

      // App Shell の主要ファイル変更時にもキャッシュバージョンが更新されるようにする
      for (const relPath of [
        'index.html',
        'manifest.webmanifest',
        'favicon.svg',
        'bisei-night-sky.webp',
        'icons/icon-192.png',
        'icons/apple-touch-icon.png',
      ]) {
        const fullPath = path.join(outDir, relPath)
        if (fs.existsSync(fullPath)) {
          hash.update(relPath)
          hash.update(fs.readFileSync(fullPath))
        }
      }

      const version = hash.digest('hex').slice(0, 12)
      const updatedSw = swSource
        .replace("'__SW_CACHE_VERSION__'", JSON.stringify(version))
        .replace('/* __SW_BUILT_ASSETS__ */ []', JSON.stringify(builtAssets))

      fs.writeFileSync(swPath, updatedSw, 'utf8')
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), choiceLogServiceWorkerPlugin()],
})
