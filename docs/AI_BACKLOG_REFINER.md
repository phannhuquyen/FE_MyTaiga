# AI Backlog Refiner

Cập nhật 26/11/2026. Đã bổ sung UI trạng thái dịch vụ, lỗi AI rõ ràng, kiểm tra cơ bản theo lựa chọn và kiểm thử tích hợp thật với .NET/DB/Gemini bằng tài khoản cũ.

## Git

- Đã sao chép commit `7868bd78c40ed4de878e033a013576cdb5178d19` sang nhánh `Chatbot_Alone` trên remote `chatbot-origin` (`phannhuquyen/FE_MyTaiga_Chatbot`).
- Đã chuyển workspace về `main`, fast-forward từ `ef3c8f5` đến bản đang có trên `chatbot-origin/main`, đặt upstream tương ứng. Không force-push, không sửa remote `origin` cũ.
- Thay đổi Refiner được phát triển trên `main` local; chưa push lên GitHub.

## Chạy và sử dụng

1. Khởi động Backend .NET như trước tại `http://localhost:5141`.
2. Chạy `npm run dev:chatbot` trong thư mục FE. Node.js tại `127.0.0.1:5142` phục vụ cả trợ lý hướng dẫn và Refiner.
3. Chạy `npm run dev`, mở một dự án → Backlog → **Tạo bản nháp với AI**, **Rà soát backlog** hoặc **AI Backlog Refiner**. Trong chi tiết PBI có nút **Rà soát PBI này với AI**, tự chọn PBI hiện tại.
4. Chọn **Từ yêu cầu mới**, nhập 20–6.000 ký tự; hoặc chọn **Rà soát PBI hiện có**, chọn PBI và bổ sung hướng dẫn nếu cần.
5. Sửa tiêu đề, mô tả, tiêu chí nghiệm thu, giả định, câu hỏi và phạm vi. Mỗi dòng trong ô danh sách là một mục.
6. Khi tạo mới, chọn Epic cho từng bản nháp. Story point do nhóm nhập; để trống lưu `0` (chưa ước lượng), ưu tiên Trung bình, trạng thái `NEW`, chưa gắn Sprint.
7. Chọn bản nháp muốn lưu, đánh dấu đã rà soát rồi tạo/lưu. Thay đổi nội dung hoặc lựa chọn sẽ yêu cầu duyệt lại.

Gemini sử dụng `GEMINI_API_KEY` và `GEMINI_MODEL` hiện có trong `chatbot-server/.env.local`. Không đưa key vào FE. Đổi env cần khởi động lại Node.js. Nếu thiếu key, lỗi provider, hết hạn mức, hoặc JSON không hợp lệ, Node trả HTTP lỗi có mã cụ thể và UI hiển thị **AI hiện không khả dụng**, giữ nguyên đầu vào, chưa tạo bản nháp hay PBI. Không tự chuyển sang một kết quả thành công khác.

**Kiểm tra cơ bản (không dùng AI)** là lựa chọn riêng do người dùng bấm. Node vẫn xác thực tài khoản và quyền dự án trước khi dùng quy tắc cục bộ. Kết quả mang nhãn **Quy tắc cục bộ · Không phải AI**; chỉ giữ nội dung gốc và đưa checklist/câu hỏi cơ bản. Chế độ này cũng không hoạt động nếu Node hoặc Backend dự án bị mất kết nối.

UI hiển thị tiến trình Yêu cầu → Rà soát → Lưu, yêu cầu mẫu, trạng thái kết nối và nút kiểm tra lại. Khi có lỗi, hộp thoại cuộn đến thông báo; nhận kết quả mới thì cuộn về đầu kết quả. Rate limit có thời gian chờ trước khi thử lại.

Nội dung yêu cầu, tên dự án và tiêu đề/mô tả PBI khi rà soát được gửi cho Gemini; giao diện thông báo điều này trước nút phân tích. Token đăng nhập chỉ gửi cho .NET, không gửi Gemini. Không đọc các hội thoại, danh sách thành viên hoặc các PBI khác để đưa vào prompt.

## Hợp đồng và đối chiếu Backend

Đã đọc controller ProductBacklog, Projects, DTO BacklogRequests, BACKEND_PROGRESS và commit log; BE tại commit `8fccccb` khi kiểm tra. Tài liệu PROJECT_CONTEXT/BACKEND_INTEGRATION_RULES còn các mô tả giai đoạn mock cũ; triển khai dựa trên source hiện hành. Đây là đối chiếu cho phạm vi Refiner, không phải audit toàn bộ API mới.

Không phát hiện breaking change trong các contract dùng cho tính năng này so với `src/services/api.ts`. Chưa có API AI trên .NET: bổ sung endpoint phân tích trong dịch vụ Node của FE, không sửa BE.

| API có sẵn | Cách dùng |
| --- | --- |
| `GET /api/v1/users/me` | Node xác thực phiên trước khi phân tích |
| `GET /api/v1/projects/{id}` | Xác minh membership; FE kiểm tra MANAGER và ACTIVE trước ghi |
| `GET /api/v1/projects/{id}/epics`, `GET /api/v1/epics/{id}` | Chọn Epic và kiểm tra thuộc đúng dự án |
| `GET /api/v1/product-backlog-items`, `GET /api/v1/product-backlog-items/{id}` | Chọn PBI, tải bản gốc phía server, kiểm tra lại trước cập nhật |
| `POST /api/v1/product-backlog-items` | Tạo từng PBI đã duyệt với Epic bắt buộc |
| `PUT /api/v1/product-backlog-items/{id}` | Chỉ sửa văn bản đã duyệt; giữ Epic, trạng thái, story point, ưu tiên từ bản đọc mới nhất |

Endpoint Node, Vite proxy đến 5142:

- `GET /api/refiner/health`: `{ service: 'refiner', backendReachable, aiConfigured }`. Kiểm tra .NET có phản hồi trong 3 giây và Gemini có cấu hình; không gọi Gemini để kiểm tra quota và không khẳng định DB/provider chắc chắn hoạt động. Không trả key/model/connection string.
- `POST /api/refiner/analyze`: request `{ projectId, mode: 'generate' | 'review', requirement, pbiId?, engine?: 'gemini' | 'local-rules' }`; mặc định Gemini. Thành công: `{ provider, notice, summary, issues, drafts, source, requestId }`.
- Lỗi: `{ code, message, retryable, requestId, retryAfterSeconds? }`, header `X-Request-ID`, `Retry-After` khi cần. UI không hiển thị HTML lỗi proxy hay lỗi kỹ thuật thô.

DTO và client FE tập trung trong `src/services/api.ts`; feature service không tạo HTTP client riêng.

### Refiner làm gì ngoài việc gọi Gemini

- Gemini hỗ trợ phân rã yêu cầu thành tối đa 5 PBI, đề xuất tiêu chí nghiệm thu, nêu giả định/câu hỏi/ngoài phạm vi; hoặc rà soát và đề xuất sửa một PBI đang có. Kết quả luôn là bản nháp, người dùng duyệt và có thể chỉnh sửa trước khi lưu.
- Có thể chọn **Kiểm tra cơ bản (không dùng AI)** khi Gemini chưa cấu hình/khả dụng. Đây là luật cục bộ, nhận diện một số mô tả chung chung, thiếu tiêu chí nghiệm thu hoặc chưa nêu vai trò; không được gắn nhãn kết quả là AI.
- Trên mỗi bản nháp, FE chạy checklist sẵn sàng cục bộ: tiêu đề cụ thể, mô tả đủ ngữ cảnh, có ít nhất hai tiêu chí nghiệm thu, không còn câu hỏi cần làm rõ, đã cân nhắc giả định/ngoài phạm vi.
- FE so khớp từ khóa tiêu đề với PBI đang có trong Backlog đã tải và cảnh báo tiêu đề có thể gần trùng. Đây chỉ là tín hiệu để nhóm kiểm tra, không tự xóa hay gộp mục.
- Checklist và cảnh báo trùng lặp chạy trong trình duyệt, không cần API/key Gemini và không gửi backlog đang có tới dịch vụ AI. Đây không phải điểm chất lượng tuyệt đối; người dùng vẫn cần đánh giá theo quy tắc của nhóm.

| Mã lỗi | HTTP | Hành vi UI |
| --- | --- | --- |
| `AI_NOT_CONFIGURED` | 503 | AI không khả dụng; có thể chủ động chọn kiểm tra cơ bản |
| `AI_QUOTA_EXCEEDED`, `REFINER_BUSY` | 429 | Hiện hạn mức/bận; tôn trọng thời gian chờ nếu có |
| `AI_UNAVAILABLE`, `AI_TIMEOUT` | 503 | Giữ yêu cầu, thông báo AI không khả dụng, cho thử lại |
| `AI_INVALID_RESPONSE` | 502 | Không hiện bản nháp sai/thiếu; cho thử lại hoặc chia nhỏ yêu cầu |
| `BACKEND_UNAVAILABLE` | 503 | Báo chưa kết nối được dữ liệu dự án; không phân tích bằng dữ liệu giả |
| `AUTH_REQUIRED`, `PROJECT_ACCESS_DENIED` | 401/403/404 | Hiện thông báo đăng nhập/quyền dự án; không gọi Gemini |
| `INVALID_REQUEST` | 400/413/415 | Báo lỗi dữ liệu đầu vào |
| `REFINER_UNAVAILABLE` (FE chuẩn hóa lỗi kết nối/proxy) | Không có hoặc lỗi proxy | AI không khả dụng; giữ nội dung và có nút thử lại |

| Dữ liệu cần | BE hiện có | Cách hiển thị/lưu |
| --- | --- | --- |
| Tiêu đề, mô tả, Epic | Có | Trường thông thường |
| Tiêu chí nghiệm thu | Chưa có trường riêng cho PBI | Ô riêng trong bản nháp; lưu mục có nhãn trong description, tối đa tổng 10.000 ký tự |
| Giả định, câu hỏi, ngoài phạm vi | Chưa có trường riêng | Ô riêng, ghi rõ là đề xuất/cần xác nhận; lưu vào description |
| Kết quả phân tích, provider, issues | Chưa có nơi lưu lịch sử | Chỉ giữ trong phiên hộp thoại; hiển thị nguồn thật |
| Ước lượng tự động | Không dùng | Nhóm tự nhập, để trống lưu 0, không dùng giá trị giả do AI tạo |
| Bulk create nguyên tử / idempotency | Chưa có | Lưu tuần tự; ghi trạng thái từng mục; không retry mục đã thành công |
| ETag/row version khi sửa PBI | Chưa có | Đọc lại và so title/description/Epic/updatedAt trước PUT; không bảo đảm nguyên tử trong khoảng giữa GET và PUT |

Chức năng mới trong commit BE gần nhất là tìm kiếm danh bạ tài khoản; không cần tích hợp cho Refiner. Các module Task, Board, Flow Metrics, Bugs, Chat, Comments, Notifications và các mock/fallback hiện có được giữ nguyên, không triển khai thêm endpoint ngoài phạm vi này.

## Quyền và trạng thái lỗi

- MANAGER của dự án ACTIVE mới được lưu; MEMBER và dự án đóng vẫn có thể phân tích nội dung được phép đọc. API .NET là nơi quyết định quyền ghi cuối cùng.
- Node kiểm tra source PBI qua Epic để ngăn phân tích PBI thuộc một dự án khác. Client không được cung cấp source văn bản thay cho bản gốc trên BE.
- Response AI được kiểm tra runtime và chỉ lấy trường cho phép; không nhận ID, estimate, trạng thái, quyền do model trả. Generate tối đa 5 PBI; review đúng 1 bản sửa. Không render HTML từ AI.
- Giới hạn riêng cho Refiner: 10 phân tích/tài khoản/phút, 4 phân tích đồng thời, 100 lượt gọi Gemini/ngày cho một tiến trình. Giới hạn lưu trong bộ nhớ, reset khi restart; chưa phải quota phân tán.
- Gemini lỗi 500/502/503/504 được thử lại tối đa một lần sau 350ms trong cùng deadline 45 giây và có tính quota. Không retry tự động 429 hoặc POST/PUT lưu PBI.
- Lỗi rõ ràng của một mục trong batch: giữ mục thành công, dừng ở mục lỗi, cho sửa và thử lại các mục chưa lưu.
- Timeout/mất kết nối/HTTP 5xx khi ghi: đánh dấu chưa xác định kết quả và khóa lưu tiếp. Người dùng kiểm tra Backlog trước khi tạo/lưu lại; không giả định thất bại rồi tự gửi lại POST.
- Chưa tự phục hồi bản nháp khi refresh/đóng hộp thoại. Phân tích yêu cầu khác có xác nhận bỏ bản nháp chưa lưu.

## Kiểm thử đã thực hiện

| Lệnh / kiểm tra | Kết quả |
| --- | --- |
| `npm run build` | TypeScript + Vite đạt |
| `npm run lint` | Exit 0; còn cảnh báo đã có trong các file ngoài phạm vi Refiner; không có cảnh báo trong code Refiner |
| `npm test` | 265/265 kiểm thử frontend đạt |
| `npm run test:chatbot` | 18 kiểm thử Node đạt; 1 test Gemini thật mặc định skip nếu chưa opt-in |
| `npx playwright test tests/e2e/backlog-refiner.spec.ts` | 4/4 Chromium đạt: tạo/sửa/duyệt/lưu, review bảo toàn thuộc tính, mobile lỗi/retry/Escape, MEMBER không ghi |
| `npx playwright test -c playwright.live.config.ts tests/live/backlog-refiner.spec.ts` (QA_TEST_PASSWORD tạm thời) | 5/5 đạt với tài khoản user1, user2, Admin; FE → Node → Gemini và .NET/DB thật; kiểm thử lỗi phụ thuộc và dọn dữ liệu riêng |
| `$env:REFINER_LIVE_AI='1'; node --test chatbot-server/refiner.live.test.mjs` | Gemini thật trả JSON đã qua validation, 1 bản nháp; Backend reads giả lập; không ghi DB |
| Kiểm tra ảnh desktop 1280×720 và mobile 390×844 | Không tràn hộp thoại; đã sửa stacking để chatbox không che nút lưu |

Các ca `tests/e2e` dùng API fixture. Các ca `tests/live/backlog-refiner.spec.ts` đã đăng nhập qua UI bằng ba tài khoản được cung cấp trước, với mật khẩu chỉ ở biến môi trường tiến trình. User1 tạo PBI bằng Gemini thật, sửa nội dung bản nháp, chọn Epic, duyệt/lưu qua UI và đọc lại từ DB; sau đó mở chi tiết PBI, rà soát bằng Gemini và cập nhật qua UI, kiểm tra vẫn giữ story point 8, priority 2, status NEW. Chỉ tạo một Epic QA và các PBI thuộc Epic đó; đã xóa các bản ghi QA do test tạo bằng API sau mỗi lượt. Không sửa dữ liệu PBI/Epic có sẵn. Nhật ký hoạt động do hệ thống sinh ra có thể vẫn ghi các thao tác QA.

User2 có quyền MEMBER thực tế: xem/phân tích được, không duyệt lưu. Admin đăng nhập được nhưng không thể mở dự án không thuộc quyền. Ca thiếu key dùng một Node server phụ với `key: ''` và .NET thật; ca mất kết nối .NET dùng Node phụ trỏ đến cổng không phục vụ; ca Node mất kết nối được mô phỏng bằng chặn request của browser. Không dừng dịch vụ .NET đang dùng hoặc sửa env/key thật để giả lập lỗi.

Ảnh fixture: `desktop-approved.png`, `mobile-results.png`. Ảnh live: `live-gemini-saved.png`, `live-review-saved.png`, `live-ai-unavailable-mobile.png`, `live-backend-unavailable.png` trong `artifacts/refiner/`. Các dịch vụ chính được để chạy tại FE5173, .NET5141, Node5142.

Các test mới: `chatbot-server/refiner.test.mjs`, `chatbot-server/refiner.live.test.mjs`, `tests/refiner-service.test.ts`, `tests/refiner-ui.test.tsx`, `tests/e2e/backlog-refiner.spec.ts`, `tests/live/backlog-refiner.spec.ts`.

## Các slice đã làm và bước tiếp theo

1. Tạo bản nháp: Node phân tích JSON, lỗi AI tường minh, kiểm tra cơ bản theo lựa chọn, form chỉnh sửa.
2. Rà soát PBI: nội dung gốc, issues, bản đề xuất, kiểm tra thay đổi trước lưu.
3. Lưu đã duyệt: quyền, Epic, giới hạn mô tả, batch partial success, trạng thái kết quả chưa rõ, kiểm thử và tài liệu.

Bước tiếp theo: tìm PBI có khả năng trùng theo dữ liệu người dùng được phép đọc. Chưa có tìm trùng ngữ nghĩa, tự động lập Sprint, tự gán người hoặc tự ước lượng. Nếu cần lưu lịch sử phân tích, tiêu chí có cấu trúc, idempotency/ETag, cần hợp đồng BE bổ sung trong nhiệm vụ riêng.

## Tệp tạo/sửa

- Tạo `chatbot-server/refiner.mjs`: phân tích, xác thực, health, lỗi có cấu trúc, retry có giới hạn và kiểm tra cơ bản.
- Tạo `src/features/backlog/refiner/BacklogRefiner.tsx`, `refinerService.ts`, `refiner.css`, `RefinerServiceStatus.tsx`, `examples.ts`: hộp thoại, duyệt/lưu, status UI và responsive.
- Sửa `chatbot-server/server.mjs`, `vite.config.ts`, `src/services/api.ts`, `src/features/backlog/BacklogPage.tsx`, `src/features/backlog/components/PBIDetailDrawer.tsx`: route, proxy, contract và điểm mở công cụ.
- Tạo sáu tệp test đã liệt kê ở trên và sáu ảnh trong `artifacts/refiner/`.
- Tạo tài liệu này; sửa `docs/DECISIONS.md` và `README.md`.
- Không thay package dependencies hay file Backend .NET.
