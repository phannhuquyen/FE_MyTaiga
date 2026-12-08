import test from 'node:test'
import assert from 'node:assert/strict'
import { answerProjectQuestion } from './project-qa.mjs'

const response = payload => ({ ok: true, json: async () => ({ success: true, data: payload }) })
const user = { userId: 7 }

test('asks for the project name before making any data request', async () => {
  let calls = 0
  const result = await answerProjectQuestion({
    fetcher: async () => { calls++; throw new Error('should not fetch') },
    apiUrl: 'http://mytaiga', authorization: 'Bearer session', user,
    message: 'Tôi có bao nhiêu Task được giao?',
  })
  assert.equal(calls, 0)
  assert.match(result.answer, /dự án nào/)
  assert.equal(result.provider, 'project-data')
})

test('answers a follow-up task count from authorized project data', async () => {
  const calls = []
  const fetcher = async url => {
    calls.push(url)
    if (url.endsWith('/projects?page=1&pageSize=100')) return response({ items: [{ projectId: 3, projectName: 'Website', status: 'ACTIVE' }], total: 1 })
    if (url.includes('/projects/3/tasks?')) return response({
      items: [
        { status: 'NEW', assigneeId: 7 }, { status: 'IN_PROGRESS', assigneeId: 7 }, { status: 'DONE', assigneeId: 7 },
      ], total: 3,
    })
    throw new Error(`unexpected URL ${url}`)
  }
  const result = await answerProjectQuestion({
    fetcher, apiUrl: 'http://mytaiga', authorization: 'Bearer session', user,
    message: 'Website',
    history: [
      { role: 'user', text: 'Trong dự án nào tôi có bao nhiêu Task được giao?' },
      { role: 'assistant', text: 'Bạn muốn hỏi về dự án nào? Hãy gửi tên dự án.' },
    ],
  })
  assert.match(result.answer, /được giao 3 Task/)
  assert.match(result.answer, /2 Task chưa hoàn thành, 1 Task đã hoàn thành/)
  assert.match(result.answer, /NEW: 1, IN_PROGRESS: 1, DONE: 1/)
  assert.equal(result.links[0].path, '/projects/3/dashboard')
  assert.ok(calls.every(url => url.startsWith('http://mytaiga/api/v1/')))
})

test('counts resolved and closed bugs as handled', async () => {
  const fetcher = async url => {
    if (url.endsWith('/projects?page=1&pageSize=100')) return response({ items: [{ projectId: 5, projectName: 'Alpha', status: 'ACTIVE' }], total: 1 })
    if (url.includes('/projects/5/bugs?')) return response({
      items: [{ status: 'NEW' }, { status: 'RESOLVED' }, { status: 'CLOSED' }], total: 3,
    })
    throw new Error(`unexpected URL ${url}`)
  }
  const result = await answerProjectQuestion({
    fetcher, apiUrl: 'http://mytaiga', authorization: 'Bearer session', user,
    message: 'Trong project Alpha, có bao nhiêu Bug được giao cho tôi?',
  })
  assert.match(result.answer, /được giao 3 Bug/)
  assert.match(result.answer, /1 Bug chưa xử lý xong, 2 Bug đã xử lý xong/)
})

test('does not return another project when the caller has no membership access', async () => {
  const fetcher = async url => {
    if (url.endsWith('/projects?page=1&pageSize=100')) return response({ items: [], total: 0 })
    throw new Error(`unexpected URL ${url}`)
  }
  const result = await answerProjectQuestion({
    fetcher, apiUrl: 'http://mytaiga', authorization: 'Bearer session', user,
    message: 'Thống kê Task trong dự án Bí mật',
  })
  assert.match(result.answer, /chưa tìm thấy dự án/)
})

test('returns an unavailable message when the project API fails', async () => {
  const result = await answerProjectQuestion({
    fetcher: async () => ({ ok: false, status: 503 }),
    apiUrl: 'http://mytaiga', authorization: 'Bearer session', user,
    message: 'Thống kê Task trong dự án Website',
  })
  assert.match(result.answer, /Backend không phản hồi/)
})
