// id: ADR-2026-12-25-qth
// id: ADR-2026-12-28-qgc
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import * as contract from '@rbe/orgme-contract'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as client from './ai-service.mjs'
import { createJobs } from './jobs.mjs'
import { startAiService, startPlanner } from './test-harness.mjs'

const started = []
afterEach(async () => {
  vi.restoreAllMocks()
  for (const each of started.splice(0)) await each.stop()
})

const STATUS = { ready: true, provider: 'ollama', model: 'llama3', host: 'localhost:11434', external: false }
const SOUP = '[{"title":"Suppe","ingredients":[{"name":"Lauch"}]},{"title":"Eintopf","ingredients":[{"name":"Kohl"}]}]'
const reply = (content) => [200, { model: 'llama3', choices: [{ message: { content } }] }]
const DATE = '2026-12-28'

/** A planner with Kim, who eats no meat, at one flat, and an AI service that answers with `answer`. */
async function planner(answer) {
  const service = await startAiService(answer)
  started.push(service)
  const app = await startPlanner(service.env)
  started.push(app)
  const kim = await app.create('persons', { name: 'Kim' })
  const flat = await app.create('flats', { name: 'Nord', type: 'home' })
  const profile = { name: 'Kims Profil', excludedIngredients: ['Fleisch'], assignedTo: [kim.id] }
  await app.create('profiles', profile)
  await app.call('PUT', `/api/planer/presence/${DATE}/${kim.id}`, { flatId: flat.id })
  const suggest = (more) =>
    app.call('POST', '/api/planer/recipe-suggestions', {
      date: DATE,
      flatId: flat.id,
      mealType: 'dinner',
      count: 1,
      ...more,
    })
  return { app, service, kim, flat, suggest }
}

const ended = (app, id) =>
  vi.waitFor(async () => {
    const { body } = await app.call('GET', `/jobs/${id}`)
    expect(body.state).not.toBe('running')
    return body
  })

const errorLog = () => vi.spyOn(console, 'error').mockImplementation(() => {})

describe('the client of the AI service', () => {
  it('has the names of the common contract and a text for each failure code', () => {
    expect(client).toMatchObject({
      AI_CLIENT_DIR_VARIABLE: contract.AI_CLIENT_DIR_VARIABLE,
      AI_URL_VARIABLE: contract.AI_URL_VARIABLE,
      AI_SERVICE_URL: `https://127.0.0.1:${contract.AI_SERVICE.port}`,
      AI_TOKEN_FILE: contract.TOKEN_FILE_NAME,
      AI_CERT_FILE: contract.AI_CLIENT_CERT_FILE,
      AI_STATUS_PATH: contract.AI_STATUS_PATH,
      AI_CHAT_PATH: contract.AI_CHAT_PATH,
      OWNER_ACTION_HEADER: contract.OWNER_ACTION_HEADER,
    })
    expect(Object.keys(client.AI_FAILURE_TEXT)).toEqual(
      expect.arrayContaining([...Object.keys(contract.AI_ERROR_STATUS), 'not-started', 'other']),
    )
  })

  it('tells which AI there is, with the token', async () => {
    let status = STATUS
    const { app, service } = await planner(() => [200, status])
    const state = async () => (await app.call('GET', '/api/planer/ai')).body

    const { provider, model, host, external } = STATUS
    expect(await state()).toEqual({ state: 'ready', provider, model, host, external })
    expect(service.requests[0]).toMatchObject({
      method: 'GET',
      path: '/status',
      headers: { authorization: `Bearer ${service.token}` },
    })
    status = { ready: false, provider: null, model: null, host: null, external: false }
    expect((await state()).state).toBe('not-set-up')
  })

  it('says that the service has not started without a folder, without its files, and without a listener', async () => {
    const alone = await startPlanner()
    started.push(alone)
    expect((await alone.call('GET', '/api/planer/ai')).body.state).toBe('not-started')

    const { app, service } = await planner(() => [200, STATUS])
    await service.stop()
    expect((await app.call('GET', '/api/planer/ai')).body.state).toBe('not-started')
    const gone = client.createAiService({ ...service.env, ORGME_AI_CLIENT_DIR: path.join(service.folder, 'fehlt') })
    expect((await gone.state()).state).toBe('not-started')
    started.splice(started.indexOf(service), 1)
  })

  it('trusts only the certificate in its folder, sends nothing over http, and logs no token', async () => {
    const log = errorLog()
    const { service } = await planner(() => [200, STATUS])
    const plain = client.createAiService({ ...service.env, ORGME_AI_URL: 'http://127.0.0.1:1' })
    expect((await plain.state()).state).toBe('failed')
    const other = await startAiService(() => [200, STATUS])
    started.push(other)
    const { generateSelfSignedCertificate } = await import('../tls-cert.mjs')
    writeFileSync(path.join(service.folder, 'cert.pem'), generateSelfSignedCertificate().cert)
    expect((await client.createAiService(service.env).state()).state).toBe('failed')
    expect(service.requests).toHaveLength(0)
    expect(JSON.stringify(log.mock.calls)).not.toContain(service.token)
  })
})

describe('recipe suggestions', () => {
  it('asks once, as an action of the owner, with the profiles and no person, and stores nothing', async () => {
    const { app, service, kim, suggest } = await planner(() => reply(SOUP))

    const { status, body } = await suggest()
    expect(status).toBe(202)
    const job = await ended(app, body.id)

    expect(job).toMatchObject({ id: body.id, state: 'done', progress: null, error: null })
    expect(job.result.recipes.map((recipe) => recipe.title)).toEqual(['Suppe'])
    expect(service.requests).toHaveLength(1)
    expect(service.requests[0]).toMatchObject({
      method: 'POST',
      path: '/v1/chat/completions',
      headers: { 'x-orgme-owner-action': 'true', authorization: `Bearer ${service.token}` },
    })
    const prompt = service.requests[0].body.messages[0].content
    expect(prompt).toContain('Excluded ingredients: Fleisch')
    expect(prompt).not.toContain('Kim')
    expect(prompt).not.toContain(kim.id)
    expect((await app.call('GET', '/api/planer/recipes')).body).toEqual([])
  })

  it('asks nothing for a body, a day, or a flat that does not fit', async () => {
    const { suggest, service } = await planner(() => reply(SOUP))

    expect((await suggest({ count: 6 })).status).toBe(400)
    expect((await suggest({ date: '2026-02-30' })).status).toBe(400)
    expect((await suggest({ flatId: 'fehlt' })).status).toBe(404)
    expect(await suggest({ date: '2026-12-29' })).toMatchObject({
      status: 400,
      body: { error: 'An diesem Tag ist niemand in dieser Wohnung.' },
    })
    expect(service.requests).toHaveLength(0)
  })

  it('refuses a body without the content type JSON, so that no other page can start a question', async () => {
    const { app, service, flat } = await planner(() => reply(SOUP))
    const body = { date: DATE, flatId: flat.id, mealType: 'dinner', count: 1 }

    const answer = await app.call('POST', '/api/planer/recipe-suggestions', body, { 'content-type': 'text/plain' })

    expect(answer.status).toBe(400)
    expect(service.requests).toHaveLength(0)
  })

  it.each([
    ['a code of the service', [502, { error: 'x', code: 'rejected-key' }], /lehnt den Schlüssel ab/],
    ['no AI', [422, { error: 'x', code: 'not-set-up' }], /keine KI eingerichtet/],
    ['an unknown failure', [500, 'geheim'], /fehlgeschlagen/],
    ['an unusable reply', reply('geheim'), /nicht verwertbar/],
    ['an empty reply', [200, {}], /nicht verwertbar/],
  ])('gives a text of its own for %s', async (_case, answer, text) => {
    const log = errorLog()
    const { app, suggest } = await planner(() => answer)

    const job = await ended(app, (await suggest()).body.id)

    expect(job).toMatchObject({ state: 'failed', result: null })
    expect(job.error).toMatch(text)
    expect(job.error + JSON.stringify(log.mock.calls)).not.toContain('geheim')
  })
})

describe('adapting a recipe', () => {
  it('asks with what the profiles that do not fit exclude, and changes no recipe', async () => {
    const { app, service } = await planner(() => reply('[{"name":"Tofu","quantity":200,"unit":"g"}]'))
    await app.create('profiles', { name: 'Ohne Nuss', excludedIngredients: ['Nüsse'] })
    const recipe = await app.create('recipes', {
      title: 'Pfanne',
      ingredients: [{ name: 'Hackfleisch', quantity: '200', unit: 'g' }],
    })
    const before = app.text('recipes.json')

    const { body } = await app.call('POST', '/api/planer/recipe-adaptations', { recipeId: recipe.id })
    const job = await ended(app, body.id)

    expect(job.result.ingredients).toEqual([{ name: 'Tofu', quantity: '200', unit: 'g', isOptional: false }])
    const prompt = service.requests[0].body.messages[0].content
    expect(prompt).toContain('Excluded ingredients to avoid: Fleisch\n')
    expect(prompt).toContain('- 200 g Hackfleisch')
    expect(app.text('recipes.json')).toBe(before)
  })

  it('asks nothing for an unknown recipe or one that fits each profile', async () => {
    const { app, service } = await planner(() => reply('[]'))
    const rice = await app.create('recipes', {
      title: 'Reis',
      ingredients: [{ name: 'Reis', quantity: '1', unit: 'x' }],
    })
    const adapt = (recipeId) => app.call('POST', '/api/planer/recipe-adaptations', { recipeId })

    expect((await adapt('fehlt')).status).toBe(404)
    expect((await adapt(rice.id)).status).toBe(400)
    expect(service.requests).toHaveLength(0)
  })
})

describe('jobs', () => {
  it('ends the request to the service when the owner stops the question', async () => {
    const { app, service, suggest } = await planner(() => new Promise(() => {}))
    const { id } = (await suggest()).body
    await vi.waitFor(() => expect(service.requests).toHaveLength(1))
    expect((await app.call('GET', `/jobs/${id}`)).body.state).toBe('running')

    expect((await app.call('DELETE', `/jobs/${id}`)).status).toBe(204)

    expect(await service.requests[0].gone).toBe(true)
    expect((await app.call('GET', `/jobs/${id}`)).status).toBe(404)
    expect((await app.call('DELETE', `/jobs/${id}`)).status).toBe(404)
  })

  it('runs at most four at a time and forgets an ended one after ten minutes', async () => {
    let time = 0
    const jobs = createJobs(String, () => time)
    const old = jobs.start(async () => 'fertig')
    await vi.waitFor(() => expect(jobs.state(old).state).toBe('done'))
    for (let index = 0; index < 4; index += 1) jobs.start(() => new Promise(() => {}))
    expect(() => jobs.start(async () => 'zu viel')).toThrow(/mehrere Anfragen/)

    expect(jobs.state(old).result).toBe('fertig')
    time = 11 * 60_000
    expect(() => jobs.start(async () => 'zu viel')).toThrow(/mehrere Anfragen/)
    expect(() => jobs.state(old)).toThrow('Diese Anfrage gibt es nicht mehr.')
  })
})
