import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { containerfileNodeVersion, resolveImageTags } from './container-tags.mjs'

export const MISSING_QUALITY = 'report skipped: no coverage or test output'
export const LOST_TEST_OUTPUT = 'test wrote a report, and report could not download it'

const JOBS = [
  ['setup', 'RESULT_SETUP'],
  ['build', 'RESULT_BUILD'],
  ['test', 'RESULT_TEST'],
  ['npm-package', 'RESULT_NPM_PACKAGE'],
  ['docs', 'RESULT_DOCS'],
  ['publish-npm', 'RESULT_PUBLISH_NPM'],
  ['publish-container', 'RESULT_PUBLISH_CONTAINER'],
]

export function parseEnvFile(text) {
  const env = {}
  for (const line of String(text || '').split('\n')) {
    if (!line || line.startsWith('#')) continue
    const index = line.indexOf('=')
    if (index === -1) continue
    env[line.slice(0, index)] = line.slice(index + 1)
  }
  return env
}

export function isPublishRef({ ref = '', refName = '', defaultBranch = '' } = {}) {
  if (String(ref).startsWith('refs/tags/v')) return true
  if (defaultBranch) return ref === `refs/heads/${defaultBranch}`
  return ref === 'refs/heads/master' || ref === 'refs/heads/main' || refName === 'master' || refName === 'main'
}

function refContext(ctx) {
  return {
    ref: ctx.REF || ctx.ref || '',
    refName: ctx.REF_NAME || ctx.refName || '',
    defaultBranch: ctx.DEFAULT_BRANCH || ctx.defaultBranch || '',
  }
}

export function explainContainerPublish(ctx, record = {}) {
  const result = ctx.RESULT_PUBLISH_CONTAINER || ''
  if (!ctx.EVENT_NAME && !result) {
    return {
      state: 'not-run',
      text: 'publish-container did not run. make ci does not publish, and any branch other than the default branch stops before publish.',
    }
  }
  const tags = String(record.tags || '')
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean)
  const tagList = tags.join(', ')
  if (result === 'success' && record.outcome === 'pushed' && tagList) {
    return { state: 'pushed', text: `Pushed ${tagList}.` }
  }
  if (result === 'success') {
    return {
      state: 'success',
      text: tagList ? `publish-container succeeded. Tags: ${tagList}.` : 'publish-container succeeded. The tag list was not recorded.',
    }
  }
  if (result === 'failure') {
    let detail = record.reason || ''
    if (!detail && record.publish === 'true' && record.outcome !== 'pushed') {
      detail = `The push did not finish.${tagList ? ` Resolved tags: ${tagList}.` : ''}`
    }
    if (!detail) detail = 'See logs/publish-container.log and logs/ghcr-login.log.'
    return { state: 'failure', text: `publish-container failed. ${detail}` }
  }
  let reason
  const onRef = isPublishRef(refContext(ctx))
  if (ctx.EVENT_NAME === 'push' && !onRef) {
    reason = `${ctx.REF_NAME || ctx.REF || 'This ref'} is not the default branch and not a v* tag. Any other branch stops before publish.`
  } else if (ctx.EVENT_NAME === 'workflow_dispatch' && ctx.INPUT_JOB !== 'publish-container') {
    reason = `workflow_dispatch selected ${ctx.INPUT_JOB || 'another job'}, not publish-container.`
  } else if (ctx.RESULT_BUILD && ctx.RESULT_BUILD !== 'success') {
    reason = `build result was ${ctx.RESULT_BUILD}.`
  } else if (ctx.EVENT_NAME === 'push' && ctx.RESULT_TEST && ctx.RESULT_TEST !== 'success') {
    reason = `test result was ${ctx.RESULT_TEST}.`
  } else {
    reason = `result was ${result || 'unknown'}.`
  }
  return { state: 'skipped', text: `Skipped. ${reason}` }
}

export function explainNpmPublish(ctx, record = {}) {
  const result = ctx.RESULT_PUBLISH_NPM || ''
  if (!ctx.EVENT_NAME && !result) {
    return {
      state: 'not-run',
      text: 'publish-npm did not run. Automatic npm publish runs only when NPM_PUBLISH is true. make ci does not publish.',
    }
  }
  if (result === 'success') {
    return { state: 'pushed', text: `Published ${record.tarball || 'the tarball from npm-package'} to the npm registry.` }
  }
  if (result === 'failure') {
    return { state: 'failure', text: `publish-npm failed. ${record.reason || 'See logs/publish-npm.log.'}` }
  }
  const reasons = []
  const onRef = isPublishRef(refContext(ctx))
  const manualNpm = ctx.EVENT_NAME === 'workflow_dispatch' && ctx.INPUT_JOB === 'publish-npm'
  if (ctx.EVENT_NAME === 'push' && !onRef) reasons.push(`${ctx.REF_NAME || ctx.REF || 'This ref'} stops before publish.`)
  if (ctx.EVENT_NAME === 'workflow_dispatch' && !manualNpm) {
    reasons.push(`workflow_dispatch selected ${ctx.INPUT_JOB || 'another job'}, not publish-npm.`)
  }
  if (ctx.NPM_PUBLISH !== 'true' && !manualNpm) reasons.push('Automatic npm publish runs only when NPM_PUBLISH is true.')
  if ((onRef && ctx.NPM_PUBLISH === 'true') || manualNpm) {
    if (ctx.RESULT_NPM_PACKAGE && ctx.RESULT_NPM_PACKAGE !== 'success') {
      reasons.push(`npm-package result was ${ctx.RESULT_NPM_PACKAGE}.`)
    }
  }
  if (reasons.length === 0) reasons.push(`result was ${result || 'unknown'}.`)
  return { state: 'skipped', text: `Skipped. ${reasons.join(' ')}` }
}

export function summarizeTests(json) {
  if (!json || typeof json !== 'object') return null
  const failures = []
  for (const suite of json.testResults || []) {
    for (const test of suite.assertionResults || []) {
      if (test.status !== 'failed') continue
      const message = Array.isArray(test.failureMessages) ? test.failureMessages[0] || '' : ''
      failures.push({
        name: test.fullName || test.title || suite.name || 'failed test',
        message: String(message).split('\n')[0].slice(0, 300),
      })
    }
  }
  return {
    total: numberOrNull(json.numTotalTests),
    passed: numberOrNull(json.numPassedTests),
    failed: numberOrNull(json.numFailedTests) ?? failures.length,
    pending: numberOrNull(json.numPendingTests),
    suites: numberOrNull(json.numTotalTestSuites),
    success: typeof json.success === 'boolean' ? json.success : null,
    failures: failures.slice(0, 20),
    hiddenFailures: Math.max(0, failures.length - 20),
  }
}

export function summarizeCoverage(summary) {
  const total = summary?.total
  if (!total) return null
  const pick = (key) => {
    const row = total[key]
    if (!row) return null
    const pct = Number(row.pct)
    if (!Number.isFinite(pct)) return null
    return {
      pct,
      covered: numberOrNull(row.covered),
      total: numberOrNull(row.total),
    }
  }
  const coverage = {
    lines: pick('lines'),
    statements: pick('statements'),
    functions: pick('functions'),
    branches: pick('branches'),
  }
  return Object.values(coverage).some(Boolean) ? coverage : null
}

function numberOrNull(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function walk(dir) {
  if (!fs.existsSync(dir)) return []
  const files = []
  for (const name of fs.readdirSync(dir)) {
    const abs = path.join(dir, name)
    let stat
    try {
      stat = fs.statSync(abs)
    } catch {
      continue
    }
    if (stat.isDirectory()) files.push(...walk(abs))
    else if (stat.isFile()) files.push(abs)
  }
  return files
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

function loadContext(root, override) {
  const file = path.join(root, 'build', 'incoming', 'context.env')
  const fromFile = fs.existsSync(file) ? parseEnvFile(fs.readFileSync(file, 'utf8')) : {}
  return { ...fromFile, ...override }
}

function sourceFiles(root) {
  return [
    path.join(root, 'build', 'logs'),
    path.join(root, 'build', 'status'),
    path.join(root, 'build', 'publish'),
    path.join(root, 'build', 'trace'),
    path.join(root, 'build', 'incoming'),
  ].flatMap((dir) => walk(dir))
}

function rank(file) {
  return file.includes(`${path.sep}incoming${path.sep}`) ? 1 : 0
}

function firstExisting(paths) {
  return paths.find((file) => file && fs.existsSync(file)) || ''
}

function coverageDirectory(root, files) {
  const direct = path.join(root, 'build', 'coverage')
  if (fs.existsSync(path.join(direct, 'coverage-summary.json'))) return direct
  if (fs.existsSync(direct) && fs.readdirSync(direct).length > 0) return direct
  const nested = files.find((file) => path.basename(file) === 'coverage-summary.json')
  return nested ? path.dirname(nested) : ''
}

function readPackage(root) {
  return readJson(path.join(root, 'package.json')) || {}
}

function readContainerNode(root) {
  try {
    return containerfileNodeVersion(fs.readFileSync(path.join(root, 'Containerfile'), 'utf8'))
  } catch {
    return ''
  }
}

function fence(text) {
  return String(text).replaceAll('```', "'''")
}

function tail(text, lines = 40) {
  return String(text)
    .split('\n')
    .slice(-lines)
    .map((line) => line.slice(0, 500))
    .join('\n')
}

function formatMetric(metric) {
  if (!metric) return 'n/a'
  if (metric.covered != null && metric.total != null) return `${metric.pct}% (${metric.covered}/${metric.total})`
  return `${metric.pct}%`
}

function jobRows(ctx) {
  return JOBS.map(([name, key]) => ({
    name,
    result: ctx[key] || (ctx.EVENT_NAME ? 'unknown' : 'not-run'),
  }))
}

function resolveTags(ctx, version, imageName) {
  if (!version || !ctx.REF) return { decision: null, error: '' }
  try {
    return {
      decision: resolveImageTags({
        imageName: imageName || 'ghcr.io/rbe/ernaehrung',
        ref: ctx.REF,
        refName: ctx.REF_NAME || '',
        sha: ctx.SHA || '',
        version,
        manual: ctx.EVENT_NAME === 'workflow_dispatch' && ctx.INPUT_JOB === 'publish-container',
        defaultBranch: ctx.DEFAULT_BRANCH || '',
      }),
      error: '',
    }
  } catch (error) {
    return { decision: null, error: error.message || String(error) }
  }
}

function renderIndex(model) {
  const lines = []
  const sha = model.sha ? model.sha.slice(0, 12) : 'unknown'
  lines.push('# Run report', '')
  lines.push(`\`${model.name}\` ${model.version} · ${model.event || 'local'} · ${model.ref || 'no ref'} · \`${sha}\``, '')
  if (model.runUrl) lines.push(`[Workflow run](${model.runUrl})`, '')
  const failed = model.jobs.filter((job) => job.result === 'failure').map((job) => job.name)
  const skipped = model.jobs.filter((job) => job.result === 'skipped').map((job) => job.name)
  lines.push(`Failed: ${failed.length ? failed.join(', ') : 'none'}.`)
  lines.push(`Skipped: ${skipped.length ? skipped.join(', ') : 'none'}.`, '')
  lines.push('`report` is the last job. It still runs when publish is skipped.', '')

  lines.push('## Jobs', '', '| Job | Result |', '| --- | --- |')
  for (const job of model.jobs) lines.push(`| ${job.name} | ${job.result} |`)
  lines.push('')

  lines.push('## Quality', '')
  if (!model.tests && !model.coverage) {
    lines.push(MISSING_QUALITY)
    lines.push('The rest of this report was still collected.', '')
  }
  if (model.tests) {
    lines.push(
      `Tests: ${model.tests.passed ?? 'n/a'} passed, ${model.tests.failed ?? 'n/a'} failed, ${model.tests.pending ?? 'n/a'} pending, ${model.tests.total ?? 'n/a'} total.`,
    )
    if (model.tests.suites != null) lines.push(`Suites: ${model.tests.suites}.`)
    if (model.tests.failures.length) {
      lines.push('', 'Failed tests:')
      for (const failure of model.tests.failures) {
        lines.push(`- ${failure.name}${failure.message ? `: ${failure.message}` : ''}`)
      }
      if (model.tests.hiddenFailures) lines.push(`- ${model.tests.hiddenFailures} more`)
    }
    lines.push('')
  } else if (model.testParseError) {
    lines.push('test-results.json could not be parsed.', '')
  }
  if (model.coverage) {
    lines.push(
      `Coverage: lines ${formatMetric(model.coverage.lines)}, statements ${formatMetric(model.coverage.statements)}, functions ${formatMetric(model.coverage.functions)}, branches ${formatMetric(model.coverage.branches)}.`,
      '',
    )
  } else if (model.copiedCoverage) {
    lines.push('Coverage files were collected, but coverage-summary.json had no totals.', '')
  } else if (model.tests || model.testParseError) {
    lines.push('Coverage was not collected.', '')
  }
  if (model.lostTestOutput) lines.push(LOST_TEST_OUTPUT, '')

  lines.push('## Build', '')
  lines.push(`- Package version: ${model.version}`)
  lines.push(`- Node in the workflow: ${model.workflowNode || 'not recorded'}`)
  lines.push(`- Node in the Containerfile: ${model.containerNode || 'not recorded'}`)
  if (model.workflowNode && model.containerNode && model.workflowNode !== model.containerNode) {
    lines.push(`- Node mismatch: workflow ${model.workflowNode}, Containerfile ${model.containerNode}.`)
  }
  lines.push(`- Image: ${model.imageName}`)
  if (model.build.node) lines.push(`- Node recorded by build: ${model.build.node}`)
  if (model.build.ci_image) lines.push(`- CI image: ${model.build.ci_image}`)
  if (model.build.revision) lines.push(`- Revision: ${model.build.revision}`)
  if (model.build.image_saved) lines.push(`- Image archive saved: ${model.build.image_saved}`)
  if (model.build.linux_binary) lines.push(`- Linux binary: ${model.build.linux_binary}`)
  if (model.npmPackage.tarball) lines.push(`- npm tarball: ${model.npmPackage.tarball}`)
  if (model.setup.audit) lines.push(`- npm audit: ${model.setup.audit}`)
  if (model.tagCheck) lines.push(`- ${model.tagCheck}`)
  if (model.docsLine) lines.push(`- Docs: ${model.docsLine}`)
  lines.push('')

  lines.push('## Container', '')
  lines.push(model.container.text)
  if (model.imageDecision) {
    const resolved = model.imageDecision.tags?.length ? model.imageDecision.tags.join(', ') : 'none'
    lines.push(`Resolved tags for this ref: ${resolved} (publish=${model.imageDecision.publish ? 'true' : 'false'}).`)
    if (model.container.state !== 'pushed' && model.imageDecision.publish) {
      lines.push('Those tags were not pushed.')
    }
  } else if (model.imageDecisionError) {
    lines.push(`Tag resolution failed: ${model.imageDecisionError}`)
  }
  lines.push('`edge` on the default branch is a container tag, not a GitHub release.', '')

  lines.push('## npm', '')
  lines.push(model.npm.text)
  lines.push(`Repository variable NPM_PUBLISH: ${model.npmPublish ? model.npmPublish : 'unset'}.`, '')

  lines.push('## GitHub release', '')
  lines.push('This pipeline does not create or update a GitHub release. Delivery is the container image. An existing release, including `edge`, is left as it is.', '')

  lines.push('## Logs', '')
  if (model.logNames.length === 0) lines.push('No make or script logs were collected.')
  for (const name of model.logNames) lines.push(`- logs/${name}`)
  if (model.missingLogs.length) lines.push('', `Logs missing after a finished job: ${model.missingLogs.join(', ')}.`)
  lines.push('')

  if (model.excerpts.length) {
    lines.push('## Failed job output', '')
    for (const excerpt of model.excerpts) {
      lines.push(`### ${excerpt.name}`, '', '```', fence(excerpt.text), '```', '')
    }
  }

  lines.push('## Files', '')
  lines.push('- index.md is this summary.')
  lines.push('- summary.json has the same facts.')
  if (model.copiedTests) lines.push('- test-results.json is the Vitest JSON report.')
  if (model.copiedCoverage) lines.push('- coverage/ is the coverage report.')
  lines.push('- logs/ has make and script output.')
  lines.push('- status/ has the recorded build and publish details.')
  lines.push('')
  return `${lines.join('\n')}\n`
}

export function collectReport(root, override = {}) {
  const ctx = loadContext(root, override)
  const reportDir = path.join(root, 'build', 'report')
  fs.mkdirSync(path.join(reportDir, 'logs'), { recursive: true })
  fs.mkdirSync(path.join(reportDir, 'status'), { recursive: true })

  const files = sourceFiles(root).sort((a, b) => rank(a) - rank(b))
  const logs = new Map()
  const status = new Map()
  for (const file of files) {
    const base = path.basename(file)
    if (base.endsWith('.log')) logs.set(base, file)
    if (base.endsWith('.txt')) status.set(base, file)
  }
  for (const [name, file] of logs) fs.copyFileSync(file, path.join(reportDir, 'logs', name))
  for (const [name, file] of status) fs.copyFileSync(file, path.join(reportDir, 'status', name))

  const testFile = firstExisting([
    path.join(root, 'build', 'test-results.json'),
    ...files.filter((file) => path.basename(file) === 'test-results.json'),
  ])
  let tests = null
  let testParseError = false
  let copiedTests = false
  if (testFile) {
    const json = readJson(testFile)
    if (json) {
      tests = summarizeTests(json)
      fs.copyFileSync(testFile, path.join(reportDir, 'test-results.json'))
      copiedTests = true
    } else {
      testParseError = true
    }
  }

  const coverageDir = coverageDirectory(root, files)
  let coverage = null
  let copiedCoverage = false
  if (coverageDir) {
    coverage = summarizeCoverage(readJson(path.join(coverageDir, 'coverage-summary.json')))
    fs.cpSync(coverageDir, path.join(reportDir, 'coverage'), { recursive: true })
    copiedCoverage = true
  }

  const records = {}
  for (const [name, file] of status) records[name] = parseEnvFile(fs.readFileSync(file, 'utf8'))
  const build = records['build.txt'] || {}
  const setup = records['setup.txt'] || {}
  const npmPackage = records['npm-package.txt'] || {}
  const containerRecord = records['container.txt'] || {}
  const npmRecord = records['npm.txt'] || {}
  const pkg = readPackage(root)
  const version = pkg.version || build.version || 'unknown'
  const imageName = ctx.IMAGE_NAME || build.image || 'ghcr.io/rbe/ernaehrung'
  const containerNode = readContainerNode(root)
  const { decision, error } = resolveTags(ctx, pkg.version || build.version || '', imageName)
  let tagCheck = ''
  if (String(ctx.REF || '').startsWith('refs/tags/v') && (pkg.version || build.version)) {
    const tag = String(ctx.REF_NAME || '').replace(/^v/, '')
    const packageVersion = pkg.version || build.version
    tagCheck = tag === packageVersion ? `Tag v${tag} matches package.json.` : `Tag v${tag} does not match package.json version ${packageVersion}.`
  }
  const docsLog = logs.get('docs.log')
  let docsLine = ''
  if (docsLog) {
    const match = fs.readFileSync(docsLog, 'utf8').match(/Rendered \d+ docs page\(s\).*/)
    docsLine = match ? match[0] : ''
  }

  const jobs = jobRows(ctx)
  const missingLogs = jobs
    .filter((job) => (job.result === 'success' || job.result === 'failure') && !logs.has(`${job.name}.log`))
    .map((job) => job.name)
  const excerpts = []
  for (const job of jobs) {
    if (job.result !== 'failure' && job.result !== 'cancelled') continue
    const names = [`${job.name}.log`]
    if (job.name === 'publish-container') names.push('ghcr-login.log')
    for (const name of names) {
      const file = logs.get(name)
      if (!file) continue
      excerpts.push({ name, text: tail(fs.readFileSync(file, 'utf8')) })
    }
  }

  const lostTestOutput = ctx.TEST_REPORTS === 'true' && ctx.EVENT_NAME === 'push' && !tests && !coverage
  const runUrl = ctx.SERVER_URL && ctx.REPOSITORY && ctx.RUN_ID ? `${ctx.SERVER_URL}/${ctx.REPOSITORY}/actions/runs/${ctx.RUN_ID}` : ''
  const model = {
    name: pkg.name || 'ernaehrung',
    version,
    event: ctx.EVENT_NAME || '',
    ref: ctx.REF || '',
    sha: ctx.SHA || '',
    runUrl,
    jobs,
    tests,
    testParseError,
    coverage,
    lostTestOutput,
    container: explainContainerPublish(ctx, containerRecord),
    npm: explainNpmPublish(ctx, npmRecord),
    npmPublish: ctx.NPM_PUBLISH || '',
    imageDecision: decision,
    imageDecisionError: error,
    imageName,
    workflowNode: ctx.NODE_VERSION || '',
    containerNode,
    build,
    setup,
    npmPackage,
    tagCheck,
    docsLine,
    logNames: [...logs.keys()].sort(),
    missingLogs,
    excerpts,
    copiedTests,
    copiedCoverage,
  }

  const summary = {
    name: model.name,
    version: model.version,
    event: model.event,
    ref: model.ref,
    sha: model.sha,
    runUrl: model.runUrl,
    jobs: model.jobs,
    tests: model.tests,
    coverage: model.coverage,
    container: { ...model.container, record: containerRecord, resolved: decision },
    npm: { ...model.npm, record: npmRecord, npmPublish: model.npmPublish },
    githubRelease: 'not published',
    lostTestOutput: model.lostTestOutput,
    build: model.build,
    tagCheck: model.tagCheck,
  }
  fs.writeFileSync(path.join(reportDir, 'index.md'), renderIndex(model))
  fs.writeFileSync(path.join(reportDir, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`)
  return { reportDir, exitCode: lostTestOutput ? 1 : 0, index: path.join(reportDir, 'index.md') }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  try {
    const result = collectReport(process.cwd())
    console.log(`Wrote ${result.index}`)
    process.exit(result.exitCode)
  } catch (error) {
    console.error(error.message || error)
    process.exit(1)
  }
}
