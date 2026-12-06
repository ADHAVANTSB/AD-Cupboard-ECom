import { copyFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const dist = join(process.cwd(), 'dist')

// GitHub Pages serves 404.html for unknown paths. Copying the shell there makes
// direct visits to /project/<id> links work without a server-side router.
await copyFile(join(dist, 'index.html'), join(dist, '404.html'))
await writeFile(join(dist, '.nojekyll'), '')
console.log('Postbuild: 404.html and .nojekyll written')
