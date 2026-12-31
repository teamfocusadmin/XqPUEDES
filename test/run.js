// Isolate the test process from all real credentials, even if .env exists.
import { spawnSync } from 'node:child_process'
const status = spawnSync(process.execPath, ['--test', 'test/platform.test.js'], {
  stdio: 'inherit',
  env: {
    PATH: process.env.PATH,
    TEST_MONGO_LOCAL: process.env.TEST_MONGO_LOCAL || '',
    NODE_ENV: 'test',
  },
})
process.exitCode = status.status ?? 1
