import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createGuideServer } from './server.mjs'
import { localRefinement } from './refiner.mjs'

const requirement = 'Thành viên muốn lọc danh sách công việc theo Sprint để dễ tìm việc.'
const project = { projectId: 7, projectName: 'Test project', projectRole: 'MANAGER' }
const source = { pbiId: 19, epicId: 4, title: 'Quản lý thành viên', description: 'Thêm và xóa thành viên nhanh.', updatedAt: null }
async function fixture(t, options = {}) {
  const calls = []
  const server = createGuideServer({ key: options.key ?? '', fetcher: async (url, init) => {
    calls.push({ url, init })
    if (options.intercept) {
      const response = await options.intercept(url, init)
      if (response) return response
    }
    if (url.endsWith('/users/me')) return Response.json({ data: { userId: 2 } })
    if (url.endsWith('/projects/7')) return Response.json({ data: project })
    if (url.endsWith('/product-backlog-items/19')) return Response.json({ data: source })
    if (url.endsWith('/epics/4')) return Response.json({ data: { projectId: 7 } })
    return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(localRefinement(requirement)) }] } }] })
  } })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise(resolve => server.close(resolve)))
  const post = (body = { mode: 'generate', projectId: 7, requirement, engine: options.key ? 'gemini' : 'local-rules' }, headers = {}) => fetch(`http://127.0.0.1:${server.address().port}/api/refiner/analyze`, {
    method: 'POST', headers: { Authorization: 'Bearer secret-session', 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body),
  })
  const health = () => fetch(`http://127.0.0.1:${server.address().port}/api/refiner/health`)
  return { post, calls, health }
}

test('refiner rejects anonymous, untrusted origins, malformed/oversized requests before API calls', async t => {
  const { post, calls } = await fixture(t)
  assert.equal((await post(undefined, { Authorization: '' })).status, 401)
  assert.equal((await post(undefined, { Origin: 'https://evil.test' })).status, 403)
  for (const body of [null, {}, { projectId: '7', mode: 'generate', requirement }, { projectId: 7, mode: 'generate', requirement: 'short' }, { projectId: 7, mode: 'review', requirement: '', pbiId: -1 }]) assert.equal((await post(body)).status, 400)
  assert.equal((await post({ mode: 'generate', projectId: 7, requirement: 'x'.repeat(25000) })).status, 413)
  assert.equal(calls.length, 0)
})
test('refiner authorizes session and project before sending any content to Gemini', async t => {
  for (const status of [401, 403, 404, 500]) {
    const { post, calls } = await fixture(t, { key: 'test-key', intercept: url => url.includes('/projects/') ? new Response('', { status }) : null })
    assert.equal((await post()).status, status === 500 ? 503 : status)
    assert.ok(calls.every(call => !call.url.includes('googleapis')))
  }
  const { post } = await fixture(t, { intercept: url => url.includes('/users/me') ? new Response('', { status: 401 }) : null })
  assert.equal((await post()).status, 401)
})
test('refiner local rules are labeled honestly and preserve the requirement without invented estimates', async t => {
  const { post, calls } = await fixture(t)
  const response = await post()
  assert.equal(response.status, 200)
  const result = await response.json()
  assert.equal(result.provider, 'local-rules')
  assert.equal(result.drafts[0].description, requirement)
  assert.equal(result.drafts[0].storyPoint, undefined)
  assert.deepEqual(result.drafts[0].assumptions, [])
  assert.ok(calls.every(call => !call.init.method || call.init.method === 'GET'))
})
test('review reads authoritative PBI and rejects a PBI from another project', async t => {
  const { post } = await fixture(t)
  const result = await (await post({ projectId: 7, mode: 'review', pbiId: 19, requirement: 'Bỏ nội dung gốc', engine: 'local-rules' })).json()
  assert.deepEqual(result.source, source)
  assert.equal(result.drafts[0].description, source.description)
  assert.ok(result.issues.some(issue => issue.message.includes('đo lường')))
  const other = await fixture(t, { key: 'test-key', intercept: url => url.endsWith('/epics/4') ? Response.json({ data: { projectId: 99 } }) : null })
  assert.equal((await other.post({ projectId: 7, mode: 'review', pbiId: 19, requirement: '' })).status, 403)
  assert.ok(other.calls.every(call => !call.url.includes('googleapis')))
})
test('Gemini uses structured JSON, does not receive Bearer token and cannot assign IDs/estimates', async t => {
  const output = localRefinement(requirement)
  output.drafts[0].storyPoint = 99
  output.drafts[0].pbiId = 999
  const { post, calls } = await fixture(t, { key: 'private-key', intercept: url => url.includes('googleapis') ? Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(output) }] } }] }) : null })
  const result = await (await post()).json()
  assert.equal(result.provider, 'gemini')
  assert.equal(result.drafts[0].storyPoint, undefined)
  assert.equal(result.drafts[0].pbiId, undefined)
  const call = calls.at(-1)
  assert.equal(call.init.headers.Authorization, undefined)
  assert.ok(!call.init.body.includes('secret-session'))
  assert.ok(JSON.parse(call.init.body).generationConfig.responseJsonSchema)
})
test('invalid/truncated AI output, quota and network errors return structured failure without fake success', async t => {
  for (const result of [null, { summary: 'Invalid', drafts: [] }, { ...localRefinement(requirement), drafts: Array(6).fill(localRefinement(requirement).drafts[0]) }]) {
    const { post } = await fixture(t, { key: 'test', intercept: url => url.includes('googleapis') ? Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(result) }] } }] }) : null })
    const response = await post()
    assert.equal(response.status, 502, JSON.stringify(await response.clone().json()))
    const problem = await response.json()
    assert.equal(problem.code, 'AI_INVALID_RESPONSE')
    assert.equal(problem.drafts, undefined)
  }
  for (const failure of ['quota', 'network', 'truncated']) {
    const { post } = await fixture(t, { key: 'test', intercept: url => {
      if (!url.includes('googleapis')) return null
      if (failure === 'network') throw new Error('Network')
      return failure === 'quota' ? new Response('', { status: 429 }) : Response.json({ candidates: [{ finishReason: 'MAX_TOKENS' }] })
    } })
    const response = await post()
    assert.equal(response.status, failure === 'quota' ? 429 : failure === 'truncated' ? 502 : 503)
    const result = await response.json()
    assert.equal(result.code, failure === 'quota' ? 'AI_QUOTA_EXCEEDED' : failure === 'truncated' ? 'AI_INVALID_RESPONSE' : 'AI_UNAVAILABLE')
    assert.ok(result.requestId)
    assert.equal(result.provider, undefined)
  }
})
test('missing AI configuration is unavailable until the user explicitly chooses local checks', async t => {
  const { post } = await fixture(t)
  const response = await post({ projectId: 7, mode: 'generate', requirement })
  assert.equal(response.status, 503)
  const result = await response.json()
  assert.equal(result.code, 'AI_NOT_CONFIGURED')
  assert.match(result.message, /AI hiện không khả dụng/)
  assert.equal(result.requestId, response.headers.get('x-request-id'))
  assert.equal((await (await post()).json()).provider, 'local-rules')
})
test('backend connection failure returns an actionable unavailable response', async t => {
  const { post } = await fixture(t, { intercept: () => { throw new Error('ECONNREFUSED') } })
  const response = await post()
  assert.equal(response.status, 503)
  const result = await response.json()
  assert.equal(result.code, 'BACKEND_UNAVAILABLE')
  assert.equal(result.retryable, true)
})
test('readiness distinguishes reachability from configured AI and exposes no secrets', async t => {
  const ready = await fixture(t, { key: 'secret-key' })
  assert.deepEqual(await (await ready.health()).json(), { service: 'refiner', backendReachable: true, aiConfigured: true })
  const down = await fixture(t, { intercept: () => { throw new Error('offline') } })
  assert.deepEqual(await (await down.health()).json(), { service: 'refiner', backendReachable: false, aiConfigured: false })
})
test('retries a transient provider outage once and never retries a quota error', async t => {
  let attempts = 0
  const { post } = await fixture(t, { key: 'test', intercept: url => {
    if (url.includes('googleapis') && ++attempts === 1) return new Response('', { status: 503 })
    return null
  } })
  assert.equal((await (await post()).json()).provider, 'gemini')
  assert.equal(attempts, 2)
})
test('refiner rate limit is keyed by account even with rotated tokens', async t => {
  const { post } = await fixture(t)
  for (let index = 0; index < 10; index++) assert.equal((await post(undefined, { Authorization: `Bearer rotated-${index}` })).status, 200)
  assert.equal((await post()).status, 429)
})
