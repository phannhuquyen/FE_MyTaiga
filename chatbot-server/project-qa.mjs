const normalize = value => String(value ?? '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
  .toLocaleLowerCase('vi').replace(/[^a-z0-9]+/g, ' ').trim()

const data = payload => payload?.data ?? payload

async function getJson(fetcher, apiUrl, path, authorization) {
  const response = await fetcher(`${apiUrl}/api/v1${path}`, {
    headers: { Authorization: authorization }, signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) {
    const error = new Error(`MyTaiga API trả HTTP ${response.status}`)
    error.status = response.status
    throw error
  }
  return data(await response.json())
}

async function getAll(fetcher, apiUrl, path, authorization, query = {}) {
  const items = []
  let page = 1
  let total = Infinity
  while (items.length < total && page <= 100) {
    const params = new URLSearchParams({ ...query, page: String(page), pageSize: '100' })
    const result = await getJson(fetcher, apiUrl, `${path}?${params}`, authorization)
    const rows = Array.isArray(result?.items) ? result.items : []
    items.push(...rows)
    total = Number(result?.total ?? rows.length)
    if (!rows.length || rows.length < 100) break
    page++
  }
  if (items.length < total) throw new Error('Danh sách dự án vượt giới hạn truy vấn an toàn.')
  return items
}

function intentFor(question) {
  const q = normalize(question)
  const asksCount = /\b(bao nhieu|dem|so luong|tong so|thong ke|co bao nhieu)\b/.test(q)
  if (/\b(task|cong viec|nhiem vu)\b/.test(q) && (asksCount || /\b(duoc giao|cua toi|toi lam|trang thai|chua lam|hoan thanh|dang lam)\b/.test(q))) return 'tasks'
  if (/\b(bug|bugs|loi)\b/.test(q) && (asksCount || /\b(duoc giao|cua toi|trang thai|chua xu ly|da xu ly|dang xu ly)\b/.test(q))) return 'bugs'
  if (/\b(thanh vien|member|nhan su|team|doi ngu|nguoi)\b/.test(q) && (asksCount || /\b(ai|gom nhung ai|danh sach)\b/.test(q))) return 'members'
  if (/\b(sprint|dot phat trien)\b/.test(q) && (asksCount || /\b(dang chay|hoat dong|ke hoach|dong|trang thai|danh sach)\b/.test(q))) return 'sprints'
  if (/\b(epic|epics|chu de)\b/.test(q) && (asksCount || /\b(trang thai|danh sach|hoan thanh)\b/.test(q))) return 'epics'
  if (/\b(pbi|product backlog|backlog item|yeu cau san pham)\b/.test(q) && (asksCount || /\b(trang thai|danh sach)\b/.test(q))) return 'backlog'
  if (/\b(tong quan|thong tin|ngay bat dau|ngay ket thuc|du an nay|tinh trang du an)\b/.test(q) && (asksCount || /\b(du an|tinh trang|ngay)\b/.test(q))) return 'project'
  return null
}

function projectHint(question, forceName = false) {
  const quoted = String(question).match(/(?:project|dự án)\s*["“]([^"”]+)["”]/i)
  if (quoted) return quoted[1].trim()
  const match = String(question).match(/(?:project|dự án)\s+([^?.!,;]+)/i)
  if (match) {
    const hint = match[1].split(/\s+(?:tôi|mình|em|anh|chị|co|có|bao|thống|thong|dang|đang|hiện|hien|cho|giúp)\b/i)[0].trim()
    if (/^(?:này|nay|có|co|bao nhiêu|bao nhieu|của tôi|cua toi|hiện tại|hien tai|của mình|cua minh)$/i.test(hint)) return ''
    return hint
  }
  return forceName ? String(question).trim() : ''
}

function statusCounts(rows) {
  return rows.reduce((counts, row) => {
    const key = String(row.status ?? 'KHÔNG RÕ')
    counts[key] = (counts[key] ?? 0) + 1
    return counts
  }, {})
}

function statusText(counts) {
  return Object.entries(counts).map(([status, count]) => `${status}: ${count}`).join(', ') || 'chưa có dữ liệu'
}

function questionWithClarification(message, history = []) {
  const previousAssistant = [...history].reverse().find(item => item.role === 'assistant')
  const previousUser = [...history].reverse().find(item => item.role === 'user')
  if (previousAssistant && /tên (?:project|dự án)|dự án nào/i.test(previousAssistant.text) && previousUser && String(message).trim().length <= 120) {
    return { question: previousUser.text, hint: projectHint(message, true) }
  }
  return { question: message, hint: projectHint(message) }
}

function clarify(question, hint) {
  if (hint) return `Mình chưa tìm thấy dự án có tên “${hint}” trong danh sách bạn được quyền truy cập. Bạn kiểm tra lại tên dự án giúp mình nhé.`
  return 'Bạn muốn hỏi về dự án nào? Hãy gửi tên dự án để mình tra cứu đúng dữ liệu.'
}

export async function answerProjectQuestion({ fetcher = fetch, apiUrl, authorization, user, message, history = [] }) {
  const { question, hint } = questionWithClarification(message, history)
  const intent = intentFor(question)
  if (!intent) return null
  if (!hint) return { answer: clarify(question, ''), provider: 'project-data', notice: 'Cần tên dự án để tra cứu dữ liệu chính xác.', links: [] }

  try {
    const projects = await getAll(fetcher, apiUrl, '/projects', authorization)
    const query = normalize(hint)
    const exactMatches = projects.filter(project => normalize(project.projectName) === query)
    let matches = exactMatches.length ? exactMatches : projects.filter(project => {
      const name = normalize(project.projectName)
      return name.includes(query) || query.includes(name)
    })
    if (matches.length > 1 && query.length > 20) {
      const exactQuestionMatches = projects.filter(project => query.includes(normalize(project.projectName)))
      const longest = Math.max(0, ...exactQuestionMatches.map(project => normalize(project.projectName).length))
      matches = exactQuestionMatches.filter(project => normalize(project.projectName).length === longest)
    }
    if (matches.length !== 1) {
      if (!matches.length) return { answer: clarify(question, hint), provider: 'project-data', notice: 'Chỉ tra cứu các dự án bạn có quyền truy cập.', links: [] }
      return { answer: `Mình tìm thấy nhiều dự án phù hợp với “${hint}”: ${matches.map(project => `“${project.projectName}”`).join(', ')}. Bạn chọn chính xác một tên dự án nhé.`, provider: 'project-data', notice: 'Cần xác định duy nhất dự án trước khi tra cứu.', links: [] }
    }
    const project = matches[0]
    let answer
    if (intent === 'project') {
      answer = `Dự án ${project.projectName} đang ở trạng thái ${project.status === 'ACTIVE' ? 'đang hoạt động' : 'đã đóng'}. Ngày bắt đầu: ${project.startDate ? String(project.startDate).slice(0, 10) : 'chưa thiết lập'}. Ngày kết thúc: ${project.endDate ? String(project.endDate).slice(0, 10) : 'chưa thiết lập'}.`
    } else if (intent === 'tasks') {
      const tasks = await getAll(fetcher, apiUrl, `/projects/${project.projectId}/tasks`, authorization, { assigneeId: String(user.userId) })
      const done = tasks.filter(task => normalize(task.status) === 'done').length
      answer = `Trong dự án ${project.projectName}, bạn được giao ${tasks.length} Task. ${tasks.length - done} Task chưa hoàn thành, ${done} Task đã hoàn thành. Theo trạng thái: ${statusText(statusCounts(tasks))}.`
    } else if (intent === 'bugs') {
      const bugs = await getAll(fetcher, apiUrl, `/projects/${project.projectId}/bugs`, authorization, { assigneeId: String(user.userId) })
      const resolved = bugs.filter(bug => ['resolved', 'closed'].includes(normalize(bug.status))).length
      answer = `Trong dự án ${project.projectName}, bạn được giao ${bugs.length} Bug. ${bugs.length - resolved} Bug chưa xử lý xong, ${resolved} Bug đã xử lý xong. Theo trạng thái: ${statusText(statusCounts(bugs))}.`
    } else if (intent === 'members') {
      const members = await getAll(fetcher, apiUrl, `/projects/${project.projectId}/members`, authorization)
      const names = members.map(member => member.fullName).filter(Boolean)
      const preview = names.slice(0, 30)
      answer = `Dự án ${project.projectName} hiện có ${members.length} thành viên${preview.length ? `: ${preview.join(', ')}` : ''}${names.length > preview.length ? ` và ${names.length - preview.length} thành viên khác` : ''}.`
    } else if (intent === 'sprints') {
      const sprints = await getAll(fetcher, apiUrl, '/sprints', authorization, { projectId: String(project.projectId) })
      answer = `Dự án ${project.projectName} có ${sprints.length} Sprint. Theo trạng thái: ${statusText(statusCounts(sprints))}.`
    } else if (intent === 'epics') {
      const epics = await getAll(fetcher, apiUrl, `/projects/${project.projectId}/epics`, authorization)
      answer = `Dự án ${project.projectName} có ${epics.length} Epic. Theo trạng thái: ${statusText(statusCounts(epics))}.`
    } else {
      const items = await getAll(fetcher, apiUrl, '/product-backlog-items', authorization, { projectId: String(project.projectId) })
      answer = `Product Backlog của dự án ${project.projectName} có ${items.length} hạng mục. Theo trạng thái: ${statusText(statusCounts(items))}.`
    }
    return { answer, provider: 'project-data', notice: 'Số liệu lấy trực tiếp từ MyTaiga. Task hoàn thành khi trạng thái là DONE; Bug xử lý xong khi RESOLVED hoặc CLOSED.', links: [{ title: `Mở dự án ${project.projectName}`, path: `/projects/${project.projectId}/dashboard` }] }
  } catch (error) {
    const answer = error.status === 401 || error.status === 403
      ? 'Mình không thể truy cập dữ liệu dự án bằng phiên đăng nhập hiện tại. Bạn đăng nhập lại hoặc kiểm tra quyền thành viên dự án nhé.'
      : 'Dữ liệu dự án hiện chưa khả dụng vì Backend không phản hồi hoặc gặp lỗi. Bạn thử lại sau nhé.'
    return { answer, provider: 'project-data', notice: 'Không thể xác nhận số liệu lúc này.', links: [] }
  }
}
