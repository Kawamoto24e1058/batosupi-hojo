import { defineConfig } from '@playwright/test'

// 画面の自動テスト。ビルド済みの dist を vite preview で配信して確かめる（npm run e2e）
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  fullyParallel: true,
  use: { baseURL: 'http://localhost:4174', trace: 'off', viewport: { width: 390, height: 844 } },
  webServer: { command: 'npx vite preview --port 4174 --strictPort', url: 'http://localhost:4174', reuseExistingServer: true },
})
