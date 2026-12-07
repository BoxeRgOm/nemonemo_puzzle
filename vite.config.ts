import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

import aitDevtools from "@apps-in-toss/devtools/unplugin";
import { readFileSync } from 'node:fs'

// 화면에 보여 줄 게임 버전. package.json의 version 하나만 고치면 된다
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

// https://vite.dev/config/
export default defineConfig({
  plugins: [aitDevtools.vite(), react()],
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
})
