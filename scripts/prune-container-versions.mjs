import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const RELEASE = /^\d+\.\d+\.\d+-[1-9]\d*$/

export function containerTags(version) {
  const tags = version?.metadata?.container?.tags
  return Array.isArray(tags) ? tags : []
}

export function publishedRelease(record = {}) {
  if (record.outcome !== 'pushed') {
    throw new Error('publish did not succeed; refusing to delete package versions')
  }
  const version = String(record.version || '').trim()
  if (!RELEASE.test(version)) {
    throw new Error('published version tag was not recorded; refusing to delete package versions')
  }
  return version
}

function createdMs(version) {
  const ms = Date.parse(version?.created_at || '')
  return Number.isFinite(ms) ? ms : 0
}

function compareNewestFirst(a, b) {
  const time = createdMs(b) - createdMs(a)
  if (time !== 0) return time
  return Number(b.id) - Number(a.id)
}

function newest(versions) {
  return [...versions].sort(compareNewestFirst)[0]
}

export function planDeletion(versions, currentTag) {
  const all = Array.isArray(versions) ? versions : []
  const tagged = all.filter((version) => containerTags(version).includes(currentTag))
  if (tagged.length === 0) {
    throw new Error(`published tag ${currentTag} not found; deleted nothing`)
  }
  const current = newest(tagged)
  const others = all.filter((version) => version.id !== current.id)
  if (others.length === 0) {
    return { current, former: null, keep: [current], delete: [] }
  }
  const former = newest(others)
  const keepIds = new Set([current.id, former.id])
  const remove = all.filter((version) => !keepIds.has(version.id)).sort((a, b) => compareNewestFirst(b, a))
  const keep = all.filter((version) => keepIds.has(version.id)).sort(compareNewestFirst)
  return { current, former, keep, delete: remove }
}

export function nextLink(header) {
  if (!header) return ''
  for (const part of String(header).split(',')) {
    const match = part.match(/<([^>]+)>;\s*rel="next"/)
    if (match) return match[1]
  }
  return ''
}

export function packageCoordinates(imageName, repository = '') {
  const parts = String(imageName || '').trim().toLowerCase().split('/')
  const packageName = parts.slice(2).join('/')
  if (parts.length < 3 || parts[0] !== 'ghcr.io' || !parts[1] || !packageName) {
    throw new Error(`Refusing to prune an image that is not a ghcr.io package: ${imageName || 'missing image'}`)
  }
  const owner = parts[1]
  if (repository) {
    const repoOwner = String(repository).split('/')[0].toLowerCase()
    if (!repoOwner || repoOwner !== owner) {
      throw new Error(`Image owner ${owner} does not match repository ${repository}`)
    }
  }
  return { owner, packageName }
}

export function versionsUrl({ api, ownerType, owner, packageName }) {
  if (ownerType !== 'users' && ownerType !== 'orgs') throw new Error(`invalid owner type: ${ownerType}`)
  const base = String(api || 'https://api.github.com').replace(/\/$/, '')
  return `${base}/${ownerType}/${encodeURIComponent(owner)}/packages/container/${encodeURIComponent(packageName)}/versions`
}

export function ownerTypeFromRepository(body) {
  const type = body?.owner?.type
  if (type === 'Organization') return 'orgs'
  if (type === 'User') return 'users'
  throw new Error('repository owner type is missing')
}

const defaultSleep = (attempt) => new Promise((resolve) => setTimeout(resolve, attempt * 2000))

export async function waitForPublishedVersion(listVersions, currentTag, { attempts = 6, sleep = defaultSleep } = {}) {
  let versions = []
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    versions = await listVersions()
    if (versions.some((version) => containerTags(version).includes(currentTag))) return versions
    if (attempt < attempts) await sleep(attempt)
  }
  return versions
}

export async function prunePublishedVersions({
  record,
  listVersions,
  deleteVersion,
  attempts = 6,
  sleep = defaultSleep,
} = {}) {
  const currentTag = publishedRelease(record)
  const versions = await waitForPublishedVersion(listVersions, currentTag, { attempts, sleep })
  const plan = planDeletion(versions, currentTag)
  for (const version of plan.delete) await deleteVersion(version)
  return { currentTag, ...plan, deleted: plan.delete }
}

function parseEnvFile(text) {
  const env = {}
  for (const line of String(text || '').split('\n')) {
    if (!line || line.startsWith('#')) continue
    const index = line.indexOf('=')
    if (index === -1) continue
    env[line.slice(0, index)] = line.slice(index + 1)
  }
  return env
}

function redact(text, token) {
  return token ? String(text).split(token).join('***') : String(text)
}

async function github(url, token, { method = 'GET' } = {}) {
  return fetch(url, {
    method,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'ernaehrung-prune-container-versions',
    },
  })
}

async function listAll(baseUrl, token) {
  const versions = []
  let next = `${baseUrl}?per_page=100&state=active`
  while (next) {
    const response = await github(next, token)
    if (response.status === 404) return []
    if (!response.ok) throw new Error(`listing package versions failed: ${response.status}`)
    const page = await response.json()
    if (!Array.isArray(page)) throw new Error('package version list was not an array')
    versions.push(...page)
    next = nextLink(response.headers.get('link'))
  }
  return versions
}

async function deletePackageVersion(baseUrl, token, version) {
  const response = await github(`${baseUrl}/${version.id}`, token, { method: 'DELETE' })
  if (response.status !== 204) {
    const detail = redact(await response.text(), token).slice(0, 200)
    throw new Error(`deleting package version ${version.id} failed: ${response.status} ${detail}`)
  }
}

async function resolveOwnerType({ api, token, repository, owner }) {
  if (repository) {
    const response = await github(`${api}/repos/${repository}`, token)
    if (!response.ok) throw new Error(`repository lookup failed: ${response.status}`)
    return ownerTypeFromRepository(await response.json())
  }
  const user = await github(`${api}/users/${encodeURIComponent(owner)}`, token)
  if (user.ok) return ownerTypeFromRepository(await user.json())
  const org = await github(`${api}/orgs/${encodeURIComponent(owner)}`, token)
  if (org.ok) return 'orgs'
  throw new Error(`could not tell whether ${owner} is a user or an organization`)
}

function writeSummary({ image, currentTag, keep, deleted }) {
  const file = path.join('build', 'publish', 'prune.txt')
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(
    file,
    [
      `image=${image}`,
      `current=${currentTag}`,
      `kept=${keep.length}`,
      `deleted=${deleted.length}`,
      `kept_ids=${keep.map((version) => version.id).join(',')}`,
      `deleted_ids=${deleted.map((version) => version.id).join(',')}`,
      '',
    ].join('\n'),
  )
}

async function main() {
  const token = process.env.GHCR_TOKEN || process.env.GITHUB_TOKEN || ''
  if (!token) throw new Error('missing GitHub token')
  const imageName = process.env.IMAGE_NAME || ''
  const repository = process.env.GITHUB_REPOSITORY || ''
  const coords = packageCoordinates(imageName, repository)
  const record = parseEnvFile(fs.readFileSync(path.join('build', 'publish', 'container.txt'), 'utf8'))
  const api = (process.env.GITHUB_API_URL || 'https://api.github.com').replace(/\/$/, '')
  const ownerType = await resolveOwnerType({ api, token, repository, owner: coords.owner })
  const baseUrl = versionsUrl({ api, ownerType, owner: coords.owner, packageName: coords.packageName })
  const result = await prunePublishedVersions({
    record,
    listVersions: () => listAll(baseUrl, token),
    deleteVersion: (version) => deletePackageVersion(baseUrl, token, version),
  })
  writeSummary({ image: imageName, currentTag: result.currentTag, keep: result.keep, deleted: result.deleted })
  console.log(`Keeping ${result.keep.length} package version(s) of ${imageName}. Current tag: ${result.currentTag}.`)
  if (result.former) console.log(`Former package version: ${result.former.id}.`)
  for (const version of result.deleted) console.log(`Deleted package version ${version.id}.`)
  if (result.deleted.length === 0) console.log('Deleted nothing.')
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  main().catch((error) => {
    console.error(error.message || error)
    process.exit(1)
  })
}
