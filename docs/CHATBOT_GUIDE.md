# Trợ lý hướng dẫn MyTaiga

Cập nhật 19/11/2026. Repo riêng tư: https://github.com/phannhuquyen/FE_MyTaiga_Chatbot.

## Trạng thái

- FE React tại `http://localhost:5173`, BE .NET hiện có tại `http://localhost:5141`, BE chatbot Node.js tại `http://127.0.0.1:5142`.
- Đã chạy local với SQL Server hiện có. Không sửa mã nguồn/schema/config của BE .NET; không triển khai cloud/database host.
- Widget hoạt động trong workspace và cổng Admin sau khi đăng nhập. Mở/thu gọn, hỏi bằng Enter, xuống dòng bằng Shift+Enter, gợi ý câu hỏi, liên kết điều hướng, xóa hội thoại, loading, retry, Escape và giao diện mobile.
- Đã cấu hình key hiện có của project Free Tier sau khi chủ tài khoản đăng nhập Google AI Studio. Key chỉ nằm trong `chatbot-server/.env.local` bị Git bỏ qua. Đã gọi API Gemini thật và kiểm chứng trên FE bằng tài khoản user1: nhãn **Trợ lý · Gemini**, câu trả lời tạo Task trong 3 bước. Model đang dùng `gemini-3.5-flash-lite`; ảnh kiểm chứng: `artifacts/chatbot/guide-gemini-live.jpg`. Máy clone repo mới cần tự cấu hình key.
- Không cần database mới cho chatbot: hướng dẫn tĩnh theo code; hội thoại chỉ giữ trong bộ nhớ component, mất khi tải lại/đăng xuất hoặc chuyển giữa hai layout workspace/Admin.

## Chạy local

Yêu cầu Node.js 22.20+ (đã kiểm tra trên 22.20.0), .NET 9 SDK/runtime, SQL Server và cấu hình user-secrets của BE đã được thiết lập. Repo FE mới không chứa BE .NET hoặc secrets của BE.

Terminal 1 — backend .NET đã build sẵn:

```powershell
cd D:\personal\be_taiga\BE-MyTaiga\backend\MyTaigaAPI
$env:ASPNETCORE_ENVIRONMENT='Development'
dotnet run --no-build --no-launch-profile --urls http://localhost:5141
```

Nếu máy mới chưa build, thực hiện quy trình cài đặt/build và user-secrets theo tài liệu của repo BE trước. Không dùng giá trị cấu hình giả; không commit connection string/JWT key.

Terminal 2 — backend chatbot:

```powershell
cd D:\personal\MyTaiga
npm ci
Copy-Item chatbot-server/.env.example chatbot-server/.env.local
# Bỏ qua Copy-Item nếu .env.local đã tồn tại để giữ nguyên key của bạn.
npm run dev:chatbot
```

Terminal 3 — FE:

```powershell
cd D:\personal\MyTaiga
npm run dev -- --host 127.0.0.1
```

Mở `http://localhost:5173`, đăng nhập bằng tài khoản hiện có, bấm **Trợ lý MyTaiga** ở góc dưới bên phải. Ví dụ: “Cách tạo Task trên Kanban?”, “Cách tạo và bắt đầu Sprint?”. Khi đang ở dự án, các liên kết hướng dẫn trỏ tới cùng dự án. Khi chưa chọn dự án, liên kết dẫn tới danh sách dự án.

## Bật Gemini miễn phí

1. Đăng nhập tài khoản Google của bạn ở https://aistudio.google.com/api-keys và lấy key của project dùng Free Tier. Nếu Google yêu cầu chấp nhận điều khoản/cấp quyền/tạo credential, chủ tài khoản tự hoàn tất bước đó.
2. Mở `chatbot-server/.env.local`, điền `GEMINI_API_KEY=...`. Không dùng tiền tố `VITE_`, không nhập key vào FE, không commit key.
3. Mặc định `GEMINI_MODEL=gemini-3.5-flash-lite`. Model này có Free Tier theo [bảng giá Google kiểm tra ngày 19/11/2026](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite). Hạn mức và quyền dùng model phụ thuộc project/tài khoản; key của project trả phí có thể phát sinh phí. Dịch vụ không tự bật billing hoặc tự chuyển model.
4. Khởi động lại `npm run dev:chatbot` sau khi thay `.env.local` (watch của Node chỉ theo module, không đảm bảo theo file env).
5. Kiểm tra `http://127.0.0.1:5142/api/guide/health`. `provider=gemini` chỉ xác nhận đã cấu hình key; gửi câu hỏi trên FE và kiểm tra nhãn **Trợ lý · Gemini** mới xác nhận có phản hồi model. Nhãn tài liệu có sẵn nghĩa là đang fallback.

Khi thiếu key, hết quota, lỗi mạng hoặc Google không trả nội dung, chatbot trả hướng dẫn local kèm nguyên nhân. Dùng [GenerateContent API](https://aistudio.google.com/api-reference/generate-content) qua fetch của Node, không cài SDK hoặc framework backend lớn.

Qua kiểm thử thật, Google có lúc phản hồi chậm hoặc không khả dụng tạm thời. Backend chờ tối đa 45 giây, thử lại một lần khi gặp HTTP 500/502/503/504 trong cùng thời hạn này; không thử lại 429. FE chờ 60 giây để bao gồm xác thực .NET và phản hồi fallback. Mỗi lần thử lại vẫn tính vào giới hạn 100 lần gọi/ngày. Không bảo đảm mọi câu hỏi đều nhận phản hồi Gemini khi dịch vụ/quota không khả dụng.

## Kiến trúc và API

| Thành phần | File / vai trò |
|---|---|
| Widget | `src/features/guide/GuideAssistant.tsx`, `guide.css`; lazy load trong hai layout |
| Hợp đồng FE | `src/services/api.ts`: `GuideMessage`, `GuideChatRequest`, `GuideChatResponse`, `guideApi.chat`; re-export qua `src/lib/apiClient.ts` |
| Proxy | `vite.config.ts`: `/api/guide` → Node5142; `/api` và `/hubs` tiếp tục → .NET5141 |
| Node API | `chatbot-server/server.mjs`; chỉ dùng Node built-ins |
| Hỏi đáp dữ liệu dự án | `chatbot-server/project-qa.mjs`; read-only, dùng Bearer hiện tại để gọi API .NET |
| Tài liệu | `chatbot-server/knowledge.mjs`; 13 chủ đề dựa trên router và components thực tế |

`GET /api/guide/health` trả `{status, provider, model}`; không trả key.

`POST /api/guide/chat` yêu cầu `Authorization: Bearer <MyTaiga session>` và JSON:

```json
{
  "message": "Cách tạo Task?",
  "page": "/projects/1/kanban",
  "history": [{ "role": "user", "text": "Xin chào" }]
}
```

Response `{answer, provider: "gemini" | "local-guide" | "project-data", notice, links: [{title, path}]}`.

Node xác thực session qua `.NET /api/v1/users/me`, lấy vai trò từ BE; không tin role gửi từ client. Với câu hỏi hướng dẫn, Node gửi câu hỏi, tối đa 10 tin lịch sử, loại trang và tài liệu hướng dẫn tới Google; không gửi token MyTaiga, hồ sơ, email hoặc dữ liệu dự án. Nội dung người dùng tự nhập trong luồng hướng dẫn vẫn được gửi tới Google khi bật Gemini; UI nhắc tránh nhập thông tin nhạy cảm. Luồng `project-data` chỉ gọi API MyTaiga và không gửi câu hỏi, lịch sử hay dữ liệu dự án tới Gemini. Free Tier có điều kiện sử dụng dữ liệu nêu trong bảng giá Google.

### Hỏi đáp dữ liệu dự án

Các câu hỏi đếm/thống kê được xử lý bởi `chatbot-server/project-qa.mjs`, trước nhánh Gemini. Node dùng chính Bearer của phiên đã xác thực để gọi các API đọc của .NET, và Backend tự kiểm tra quyền thành viên. Chatbot yêu cầu tên dự án; nếu tên khớp nhiều dự án, nó hỏi người dùng chọn lại. Câu trả lời nối tiếp lấy tên dự án từ lịch sử hội thoại. Dữ liệu dự án không được gửi sang Gemini.

Các chủ đề đã hỗ trợ: số Task được giao cho người dùng hiện tại và nhóm theo trạng thái; số Bug được giao và nhóm theo trạng thái; số/tên thành viên; số Sprint, Epic và Product Backlog item theo trạng thái; thông tin trạng thái cùng ngày bắt đầu/kết thúc dự án. Node lấy đủ trang kết quả (tối đa 100 trang, 100 mục/trang), tính toán deterministic và chỉ trả thông báo Backend không khả dụng khi không truy xuất được dữ liệu.

Quy ước: Task có trạng thái `DONE` được tính là hoàn thành; Bug `RESOLVED` hoặc `CLOSED` được tính là xử lý xong. Các trạng thái Task còn lại được đếm là chưa hoàn thành, đồng thời hiển thị theo trạng thái thực tế của Board. Đây là chức năng chỉ đọc; chatbot không tạo, cập nhật hay xóa dữ liệu. Câu hỏi thống kê chưa nhận diện được vẫn chuyển về luồng hướng dẫn Gemini/tài liệu.

Giới hạn: câu hỏi 2000 ký tự, request 20KB, 10 yêu cầu/người/phút, tối đa 4 yêu cầu đã xác thực đồng thời, 100 lần gọi Gemini/ngày UTC/process. Các bộ đếm trong RAM, khởi động lại sẽ reset. Key chỉ ở server; URL Google cố định; response hiển thị dạng text React, không render HTML từ model; link lấy từ danh sách route cho phép. Chatbot chỉ hướng dẫn, không gọi API thay đổi nghiệp vụ hoặc vượt quyền dự án.

## Kiểm thử ngày 19/11/2026

| Lệnh | Kết quả |
|---|---|
| `npm run build` | Đạt |
| `npm run lint` | Exit 0; 14 cảnh báo ở các file cũ, không có cảnh báo ở phần chatbot |
| `npm test -- --reporter=dot` | 248/248 test, 27 files |
| `npm run test:chatbot` | 7/7: auth, origin, validation, local fallback, Gemini giả lập, quota/network/empty, rate limit, thử lại HTTP 503 |
| `npx playwright test -c playwright.live.config.ts tests/live/guide.spec.ts tests/live/authenticated.spec.ts` | 7/7, Admin/user1/user2, read-only routes/logout, chatbot, reset/Escape, mobile, lỗi/retry, chặn HTML/link ngoài |

Sau khi cấu hình key: chạy lại `npm run test:chatbot` (7/7), `npm run build` (đạt), `npm run lint` (exit 0, vẫn 14 cảnh báo cũ). Kiểm thử thủ công trên trình duyệt: tài khoản user1 gửi “Tạo Task trên Kanban như thế nào? Trả lời 3 bước.” và nhận câu trả lời từ Gemini thật. Bộ 7 Playwright và 248 unit/component phía trên được chạy ở lần triển khai đầu với provider local; không mô tả chúng là bộ kiểm thử Gemini thật.

Live test cần biến `QA_TEST_PASSWORD` theo quy ước người dùng đã cung cấp; không lưu mật khẩu trong tài liệu hoặc test. Tài khoản cũ: `admin@scrumban.local`, `user1@gmail.com`, `user2@gmail.com`. Không tạo tài khoản mới vì cả ba tài khoản đều dùng được. Logout của cùng tài khoản ở phiên test khác có thể thu hồi session demo đang mở; đăng nhập lại sau khi chạy test.

## Đưa lên host sau này

`npm run build` tạo `dist`. Host FE phải cấu hình SPA fallback về `index.html`. Vite proxy chỉ hoạt động trong dev; production cần reverse proxy cùng origin: `/api/guide/*` đến Node, `/api/v1/*` và `/hubs/*` đến .NET, có WebSocket cho hubs.

Chạy Node bằng `npm run start:chatbot`, truyền secrets qua môi trường host. Cấu hình `MYTAIGA_API_URL`, `ALLOWED_ORIGINS`, `PORT`, `HOST` tương ứng mạng nội bộ của host; không mở HTTP Node trực tiếp ra Internet. Dùng HTTPS ở reverse proxy. Nếu nhiều process, thay rate limit RAM bằng kho dùng chung và cấu hình hạn mức cloud trước khi mở rộng. Chatbot không cần đưa DB mới lên host.

## Git và tiếp tục phát triển

Nhánh local `codex/fe-guide-chatbot`; remote `origin` vẫn là repo FE cũ. Remote `chatbot-origin` trỏ tới repo mới riêng tư. Push sang `main` của repo mới để chạy chức năng riêng. Không push vào repo cũ.

```powershell
git clone https://github.com/phannhuquyen/FE_MyTaiga_Chatbot.git
cd FE_MyTaiga_Chatbot
npm ci
```

Clone chỉ FE và backend Node; giữ BE .NET ở repo riêng. Các thay đổi nghiệp vụ/endpoint .NET mới không thuộc phạm vi này. Những UI/mock hiện có được giữ nguyên. Chưa đọc Figma qua MCP trong nhiệm vụ này; widget mới tái sử dụng tokens/icon của code hiện tại, không khẳng định đã đối chiếu Figma.

Bản local đã có phản hồi Gemini thật. Nếu cần phát hành cloud, cấu hình secrets trên host, reverse proxy và quota theo phần trên; key local không đi kèm repo.
