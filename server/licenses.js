import { appendFileSync, readFileSync } from 'node:fs'
for (const pkg of ['@fontsource-variable/inter-tight', '@fontsource/ibm-plex-mono']) {
  appendFileSync(
    'dist/licencias.txt',
    '\n\n' + pkg + '\n' + readFileSync('node_modules/' + pkg + '/LICENSE', 'utf8'),
  )
}
