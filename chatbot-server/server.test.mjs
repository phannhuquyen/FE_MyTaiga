import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createGuideServer } from './server.mjs'

async function fixture(t, options = {}) {
  const calls = []
  const server = createGuideServer({ key: '', fetcher: async (url, init) => {
    calls.push({ url, init })
    if (url.includes('/users/me')) return Response.json({ data: { userId: 2, systemRole: 'USER' } })
    return Response.json({ candidates: [{ content: { parts: [{ text: 'Mở Kanban → Tạo Task.' }] } }] })
  }, ...options })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise(resolve => server.close(resolve)))
  const url = `http://127.0.0.1:${server.address().port}/api/guide/chat`
  const post = (body = { message: 'Cách tạo Task?', page: '/projects/7/kanban' }, headers = {}) => fetch(url, { method: 'POST', headers: { Authorization: 'Bearer test-session', 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) })
  return { post, calls }
}
test('requires authentication and denies unknown origins before upstream calls', async t => {
  const { post, calls } = await fixture(t)
  assert.equal((await post(undefined, { Authorization: '' })).status, 401)
  assert.equal((await post(undefined, { Origin: 'https://untrusted.example' })).status, 403)
  assert.equal(calls.length, 0)
})
test('validates body and history, including null and oversized input', async t => {
  const { post, calls } = await fixture(t)
  for (const body of [null, {}, { message: 'x'.repeat(2001), page: '/projects' }, { message: 'Hi', page: '/projects', history: [null] }]) assert.equal((await post(body)).status, 400)
  assert.equal((await post({ message: 'x'.repeat(21000), page: '/projects' })).status, 413)
  assert.equal(calls.length, 0)
})
test('local fallback has truthful provider, project links and no admin guide for USER', async t => {
  const { post } = await fixture(t)
  const answer = await (await post()).json()
  assert.equal(answer.provider, 'local-guide')
  assert.match(answer.answer, /Tạo Task/)
  assert.equal(answer.links[0].path, '/projects/7/kanban')
  const other = await (await post({ message: 'admin quản trị', page: 'https://evil.example' })).json()
  assert.ok(other.links.every(link => link.path !== '/admin/users' && link.path.startsWith('/')))
})
test('Gemini request keeps auth token/user data out and returns provider', async t => {
  const { post, calls } = await fixture(t, { key: 'test-gemini-key' })
  const result = await (await post({ message: 'Task?', page: '/projects/7/kanban', history: [{ role: 'user', text: 'Xin chào' }, { role: 'assistant', text: 'Chào bạn' }] })).json()
  assert.equal(result.provider, 'gemini')
  assert.equal(calls.length, 2)
  assert.equal(calls[1].init.headers['x-goog-api-key'], 'test-gemini-key')
  assert.equal(calls[1].init.headers.Authorization, undefined)
  assert.ok(!calls[1].init.body.includes('test-session'))
  const sent = JSON.parse(calls[1].init.body)
  assert.equal(sent.contents[1].role, 'model')
})
test('quota and provider network errors return documented local guidance', async t => {
  for (const failure of ['quota', 'network', 'empty']) {
    const { post } = await fixture(t, { key: 'test-key', fetcher: async url => {
      if (url.includes('/users/me')) return Response.json({ data: { userId: 3 } })
      if (failure === 'network') throw new Error('provider failed')
      return failure === 'quota' ? new Response('', { status: 429 }) : Response.json({})
    } })
    const response = await post()
    assert.equal(response.status, 200)
    assert.equal((await response.json()).provider, 'local-guide')
  }
})
test('revoked session is rejected and per-user rate limit survives token rotation', async t => {
  const rejected = await fixture(t, { fetcher: async () => new Response('', { status: 401 }) })
  assert.equal((await rejected.post()).status, 401)
  const { post } = await fixture(t)
  for (let i = 0; i < 10; i++) assert.equal((await post(undefined, { Authorization: `Bearer session-${i}` })).status, 200)
  assert.equal((await post()).status, 429)
})
test('retries a temporary provider failure once within the shared deadline', async t => {
  let attempts = 0
  const { post } = await fixture(t, { key: 'test-key', fetcher: async url => {
    if (url.includes('/users/me')) return Response.json({ data: { userId: 2 } })
    attempts++
    return attempts === 1 ? new Response('', { status: 503 }) : Response.json({ candidates: [{ content: { parts: [{ text: 'Mở Kanban → Tạo Task.' }] } }] })
  } })
  assert.equal((await (await post()).json()).provider, 'gemini')
  assert.equal(attempts, 2)
})
