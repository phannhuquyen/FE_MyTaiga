import { test, expect } from '@playwright/test'

test.skip(!process.env.QA_TEST_PASSWORD, 'Supply QA_TEST_PASSWORD')
for (const email of ['user1@gmail.com', 'user2@gmail.com', 'admin@scrumban.local']) {
  test(`guide: ${email} real login, answer, reset, keyboard close`, async ({ page }) => {
    await page.goto('/login')
    await page.locator('#email-input').fill(email)
    await page.locator('#password-input').fill(process.env.QA_TEST_PASSWORD!)
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
    await expect(page).toHaveURL(email.startsWith('admin') ? /\/admin\/users$/ : /\/projects$/)
    const launcher = page.getByRole('button', { name: 'Mở trợ lý MyTaiga', exact: true })
    await launcher.click()
    await expect(page.getByLabel('Câu hỏi hướng dẫn')).toBeFocused()
    await page.getByLabel('Câu hỏi hướng dẫn').fill('Cách tạo Task trên Kanban?')
    await page.getByRole('button', { name: 'Gửi câu hỏi', exact: true }).click()
    await expect(page.getByRole('log')).toContainText('Tạo Task', { timeout: 65000 })
    await expect(page.getByRole('log')).toContainText(/Trợ lý · (Tài liệu có sẵn|Gemini)/)
    await page.getByRole('button', { name: 'Bắt đầu hội thoại mới' }).click()
    await expect(page.getByRole('log')).toBeEmpty()
    await page.getByLabel('Câu hỏi hướng dẫn').press('Escape')
    await expect(launcher).toBeFocused()
    await expect(page.getByRole('region', { name: 'Trợ lý hướng dẫn MyTaiga' })).toHaveCount(0)
  })
}
test('guide mobile: no overflow; retry after service failure; safe rendering', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/login')
  await page.locator('#email-input').fill('user1@gmail.com')
  await page.locator('#password-input').fill(process.env.QA_TEST_PASSWORD!)
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
  await expect(page).toHaveURL(/\/projects$/)
  await page.getByRole('button', { name: 'Mở trợ lý MyTaiga', exact: true }).click()
  let attempt = 0
  await page.route('**/api/guide/chat', route => {
    attempt++
    return attempt === 1 ? route.fulfill({ status: 503, json: { message: 'Unavailable' } }) : route.fulfill({ json: { answer: '<img src=x onerror=alert(1)> Hướng dẫn Kanban', provider: 'local-guide', notice: 'Tài liệu có sẵn', links: [{ title: 'Unsafe', path: '//example.com' }] } })
  })
  await page.getByLabel('Câu hỏi hướng dẫn').fill('Cách dùng Kanban?')
  await page.getByRole('button', { name: 'Gửi câu hỏi', exact: true }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Chưa kết nối được trợ lý' })).toBeVisible()
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click()
  await expect(page.getByRole('log')).toContainText('<img src=x onerror=alert(1)>')
  await expect(page.getByRole('log').locator('img')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Unsafe' })).toHaveCount(0)
  const panel = await page.getByRole('region', { name: 'Trợ lý hướng dẫn MyTaiga' }).boundingBox()
  expect(panel!.x).toBeGreaterThanOrEqual(0)
  expect(panel!.x + panel!.width).toBeLessThanOrEqual(390)
})
