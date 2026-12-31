import { defineConfig } from 'vite'
export default defineConfig({
  build: { license: { fileName: 'licencias.txt' } },
  server: {
    fs: {
      deny: [
        '**/.env*',
        '**/.git/**',
        '**/server/**',
        '**/data/**',
        '**/*.sqlite*',
        '**/*.pem',
        '**/*.key',
      ],
    },
  },
})
