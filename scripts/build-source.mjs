import { execFileSync } from 'node:child_process'
import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const revisionPattern = /^[0-9a-f]{40}$/
const configuredRevision = process.env.REMORSE_SOURCE_COMMIT
if (configuredRevision && !revisionPattern.test(configuredRevision)) {
  throw new Error('REMORSE_SOURCE_COMMIT must be a full Git commit SHA')
}

function checkoutRevision() {
  try {
    const git = args => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    if (git(['status', '--porcelain', '--untracked-files=normal'])) return
    const revision = git(['rev-parse', 'HEAD'])
    if (revisionPattern.test(revision)) return revision
  } catch {
    // A source archive or local preview can still link to the public branch.
  }
}

const revision = configuredRevision || checkoutRevision()
const ref = revision || 'codex/after-hours'
const page = (await readFile('public/source/index.html', 'utf8'))
  .replace('@@SOURCE_TREE@@', 'tree/' + ref)
  .replace('@@SOURCE_LABEL@@', revision?.slice(0, 12) || 'website branch')
  .replace('@@SOURCE_ARCHIVE@@', revision || 'refs/heads/' + ref)
  .replaceAll('@@SOURCE_BLOB@@', 'blob/' + ref)

const { packages } = JSON.parse(await readFile('package-lock.json', 'utf8'))
const notices = []
for (const [directory, pkg] of Object.entries(packages)) {
  if (!directory || pkg.dev) continue
  const name = directory.split('node_modules/').at(-1)
  const files = (await readdir(directory, { withFileTypes: true }))
    .filter(file => file.isFile() && /^(licen[cs]e|copying|notice|copyright|third[-_ ]?party)/i.test(file.name))
    .map(file => file.name).sort()
  const texts = await Promise.all(files.map(async file =>
    file + '\n' + (await readFile(join(directory, file), 'utf8')).trimEnd()))
  notices.push([name + ' ' + pkg.version, pkg.license, pkg.resolved, ...texts].join('\n\n'))
}

await mkdir('dist/source', { recursive: true })
await Promise.all([
  writeFile('dist/source/index.html', page),
  copyFile('LICENSE', 'dist/source/license.txt'),
  writeFile('dist/source/dependencies.txt', 'Remorse Chess runtime dependency notices\n\n' + notices.join('\n\n----------------------------------------\n\n') + '\n'),
])
