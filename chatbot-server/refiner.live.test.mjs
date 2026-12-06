import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createGuideServer } from './server.mjs'

// Explicit opt-in: Gemini is real; .NET reads use synthetic data and no DB writes occur.
test('live Gemini produces validated structured backlog drafts', {
  skip: process.env.REFINER_LIVE_AI !== '1' || !process.env.GEMINI_API_KEY,
  timeout: 60000,
}, async t => {
  const server = createGuideServer({ fetcher: async (url, init) => {
    if (url.includes('generativelanguage.googleapis.com/')) return fetch(url, init)
    if (url.endsWith('/users/me')) return Response.json({ data: { userId: 2 } })
    if (url.endsWith('/projects/7')) return Response.json({ data: { projectId: 7, projectName: 'Synthetic Refiner QA', projectRole: 'MANAGER' } })
    throw new Error('Unexpected backend access')
  } })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise(resolve => server.close(resolve)))
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/refiner/analyze`, {
    method: 'POST', headers: { Authorization: 'Bearer synthetic-no-real-user', 'Content-Type': 'application/json' },
    body: JSON.stringify({ projectId: 7, mode: 'generate', requirement: 'Thành viên muốn lọc danh sách công việc theo một Sprint. Khi bỏ bộ lọc thì hiển thị mọi công việc của dự án. Cần làm rõ có lưu lựa chọn sau khi tải lại hay không.' }),
  })
  assert.equal(response.status, 200)
  const result = await response.json()
  assert.equal(result.provider, 'gemini', result.notice)
  assert.ok(result.drafts.length >= 1 && result.drafts.length <= 5)
  assert.ok(result.drafts.every(draft => draft.title && Array.isArray(draft.acceptanceCriteria)))
  console.log(`Live Gemini verified: ${result.drafts.length} structured drafts; no project data written.`)
})
