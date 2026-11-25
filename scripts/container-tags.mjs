import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const SEMVER_TAG = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
const BUILD_NUMBER = /^[1-9]\d*$/

export function containerfileNodeVersion(source) {
  const match = source.match(/^ARG NODE_VERSION=(\d+)\s*$/m)
  if (!match) throw new Error('Containerfile is missing ARG NODE_VERSION')
  return match[1]
}

export function semverFromTag(name) {
  const match = SEMVER_TAG.exec(String(name || '').trim())
  if (!match) return ''
  return `${match[1]}.${match[2]}.${match[3]}`
}

export function parseVersionTagList(text) {
  const tags = []
  for (const line of String(text || '').split('\n')) {
    const match = /^(\S+)\s+(\d+)$/.exec(line.trim())
    if (!match) continue
    const version = semverFromTag(match[1])
    if (!version) continue
    tags.push({ name: match[1], version, distance: Number(match[2]) })
  }
  return tags
}

function compareSemver(left, right) {
  const a = left.split('.').map(Number)
  const b = right.split('.').map(Number)
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return a[i] - b[i]
  }
  return 0
}

export function selectNearestVersionTag(tags, { prefer = '' } = {}) {
  const valid = (tags || []).filter(
    (tag) => tag && semverFromTag(tag.name) && Number.isInteger(tag.distance) && tag.distance >= 0,
  )
  if (valid.length === 0) return null
  const nearest = Math.min(...valid.map((tag) => tag.distance))
  const tied = valid.filter((tag) => tag.distance === nearest)
  const preferred = String(prefer || '').trim()
  const match = tied.find((tag) => tag.name === preferred || tag.version === preferred)
  if (match) return match
  tied.sort((a, b) => compareSemver(b.version, a.version) || a.name.localeCompare(b.name))
  return tied[0]
}

function isDefaultBranch(ref, defaultBranch) {
  if (!String(ref || '').startsWith('refs/heads/')) return false
  const name = String(ref).slice('refs/heads/'.length)
  if (defaultBranch) return name === defaultBranch
  return name === 'master' || name === 'main'
}

function shouldPublish({ ref, manual, defaultBranch }) {
  if (String(ref || '').startsWith('refs/tags/v')) return true
  if (isDefaultBranch(ref, defaultBranch)) return true
  return Boolean(manual)
}

export function resolveImageTags({
  imageName,
  ref = '',
  manual = false,
  defaultBranch = '',
  versionTag = '',
  build = '',
} = {}) {
  if (!imageName || !imageName.includes('/')) throw new Error('Missing image name')
  const image = imageName.toLowerCase()
  if (!shouldPublish({ ref, manual, defaultBranch })) {
    return { version: '', gitTag: '', build: '', publish: false, image, tags: [] }
  }
  const gitTag = semverFromTag(versionTag) ? String(versionTag).trim() : ''
  if (!gitTag) throw new Error('no v* tag; refusing to invent a version')
  const releaseBuild = BUILD_NUMBER.test(String(build ?? '').trim()) ? String(build).trim() : ''
  if (!releaseBuild) throw new Error('Missing GitHub run number')
  const version = `${semverFromTag(gitTag)}-${releaseBuild}`
  return {
    version,
    gitTag,
    build: releaseBuild,
    publish: true,
    image,
    tags: [`${image}:${version}`, `${image}:latest`],
  }
}

export function formatGithubOutput(result) {
  const lines = [
    `version=${result.version}`,
    `publish=${result.publish ? 'true' : 'false'}`,
    `image=${result.image}`,
    `tags=${result.tags.join(',')}`,
  ]
  if (result.gitTag) lines.push(`git_tag=${result.gitTag}`)
  if (result.build) lines.push(`build=${result.build}`)
  return `${lines.join('\n')}\n`
}

function readListedTags() {
  const file = process.env.VERSION_TAGS_FILE
  if (!file) return []
  return parseVersionTagList(fs.readFileSync(file, 'utf8'))
}

function assertNodeVersion(expected) {
  if (!expected) return
  const containerfile = fs.readFileSync(fileURLToPath(new URL('../Containerfile', import.meta.url)), 'utf8')
  const actual = containerfileNodeVersion(containerfile)
  if (actual !== expected) {
    throw new Error(`Containerfile NODE_VERSION=${actual} does not match NODE_VERSION=${expected}`)
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  try {
    assertNodeVersion(process.env.NODE_VERSION)
    const imageName =
      process.env.IMAGE_NAME || (process.env.GITHUB_REPOSITORY ? `ghcr.io/${process.env.GITHUB_REPOSITORY}` : '')
    const selected = selectNearestVersionTag(readListedTags(), { prefer: process.env.GITHUB_REF_NAME || '' })
    const result = resolveImageTags({
      imageName,
      ref: process.env.GITHUB_REF || '',
      manual: process.env.MANUAL_PUBLISH === 'true',
      defaultBranch: process.env.DEFAULT_BRANCH || '',
      versionTag: selected?.name || '',
      build: process.env.GITHUB_RUN_NUMBER || '',
    })
    const output = formatGithubOutput(result)
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, output)
    process.stdout.write(output)
  } catch (error) {
    console.error(error.message || error)
    process.exit(1)
  }
}
