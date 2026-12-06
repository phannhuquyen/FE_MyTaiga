# Báo cáo kiểm kê tone màu (snapshot 2026-12-03)

Ngày kiểm kê: 2026-12-03  
Phạm vi: frontend trong `D:\personal\MyTaiga`. Báo cáo được đối chiếu từ CSS/token và Markdown hiện có; không coi Figma là đã xác minh lại trong lần kiểm kê này.

> Lưu ý cập nhật 2026-12-07: các phần kiểm kê bên dưới phản ánh snapshot trước khi palette Burnt Orange & Warm Ivory được áp dụng; không dùng các giá trị teal/coral trong snapshot làm quy tắc hiện hành. Quy tắc runtime hiện tại nằm trong `docs/FIGMA_DESIGN_SYSTEM.md`, còn palette nhận diện Epic/phòng ban dùng `src/lib/dataColorPalette.ts`.

## 1. Tóm tắt hệ màu đang chạy

Nguồn token thực thi là `src/styles/main.css`, khối `@theme`. UI hiện dùng hướng **teal/xanh ngọc làm màu hành động chính**, **neutral nâu xám và paper ấm cho nền/chữ**, **coral/đỏ hồng làm accent**, cùng các ramp trạng thái success/danger/warning/info/error. Body đang dùng nền `paper-100` (`#f8f3ec`) và chữ `neutral-800` (`#34322e`). Bóng surface dùng sắc teal có alpha.

### Token CSS hiện tại

Giá trị dưới đây được chép theo `src/styles/main.css` tại thời điểm kiểm kê. Shade 0 của các ramp là trắng. Shade 50–900:

| Token family | Vai trò hiện tại | 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| primary | Teal tươi; tương tác/nhấn chính | `#ecfdf9` | `#ccfbef` | `#99f6df` | `#5eeacb` | `#2dd4b2` | `#12a98d` | `#0b8874` | `#0d6c5e` | `#10564c` | `#11473f` |
| secondary | Neutral ấm phụ | `#f9f7f6` | `#e7e1de` | `#e4dfdb` | `#cbc5c2` | `#918b88` | `#615e5b` | `#494644` | `#3a3735` | `#2b2927` | `#1d1b19` |
| tertiary | Accent coral/hồng | `#fff1f2` | `#ffe4e6` | `#fecdd3` | `#fda4af` | `#fb7185` | `#f04462` | `#dc294c` | `#ba1f40` | `#9c1e3b` | `#861d38` |
| neutral | Nền, viền, chữ, sidebar | `#f6f6f6` | `#efefed` | `#dddcda` | `#c5c2be` | `#a8a39c` | `#7a746b` | `#615e5b` | `#494644` | `#34322e` | `#22201e` |
| paper | Surface giấy ấm | `#fef8f2` | `#f8f3ec` | `#f5f0ea` | `#f2ede7` | `#ede7e1` | `#e7e2db` | `#ded9d3` | `#b7b1aa` | `#6f6961` | `#32302c` |
| success | Hoàn thành | `#f7fbfa` | `#e9f2f0` | `#b8d8d1` | `#a9cdc5` | `#75aea3` | `#3f8f7f` | `#357c6e` | `#2b685c` | `#235047` | `#183630` |
| danger | Nguy hiểm/xóa | `#fdf8f8` | `#f9eceb` | `#e6b3af` | `#e4b1ae` | `#d5827d` | `#c4524a` | `#a94740` | `#8d3b35` | `#6e2e29` | `#4a1f1c` |
| warning | Cảnh báo/chờ duyệt | `#fdfaf7` | `#f9f3ea` | `#e8cf9f` | `#e5caa0` | `#d5ab66` | `#c58a2b` | `#a97725` | `#8e631f` | `#6e4d18` | `#4b3410` |
| info | Thông tin/đang thực hiện | `#f8fafb` | `#ebf2f7` | `#afc8dd` | `#aec4d7` | `#7da0bf` | `#4a7ba6` | `#406a8f` | `#355978` | `#29455d` | `#1c2f3f` |
| error | Lỗi validation | `#fcf6f6` | `#ffdad6` | `#eec6c6` | `#e09898` | `#cd5a5a` | `#ba1a1a` | `#a01616` | `#93000a` | `#680f0f` | `#470a0a` |

Các biến nền tảng bổ sung: `--color-whiteboard: #ffffff`; mỗi family cũng khai báo shade `0: #ffffff`.

### Vai trò semantic được tài liệu quy định

`docs/FIGMA_DESIGN_SYSTEM.md` hướng dẫn nền trang `whiteboard`/`neutral-50`; card/paper `paper-100`/`whiteboard`; viền `neutral-200`; chữ chính `neutral-800/900`, chữ phụ `neutral-500/600`; nút chính `primary-500` với chữ trắng và hover `primary-600`; WIP warning `warning-600` trên `warning-50`; lỗi form `error-500`.

### Màu ngoài token / dữ liệu màu động phát hiện trong source

- Epic picker và fallback có palette literal như `#0284c7`, `#2563eb`, `#7c3aed`, `#059669`, `#d97706`, `#dc2626`, `#076859`, `#64748b`; xem `src/features/epics/{types.ts,services/epicService.ts,components/CreateEpicModal.tsx,components/EditEpicModal.tsx}`. Đây là màu dữ liệu/tùy chọn cho từng Epic và cần phân biệt với token giao diện.
- Palette phòng ban/member cũng có màu riêng: `#276749`, `#9c4221`, `#475569`, `#262626`, `#0891b2`... trong `src/features/members/services/memberService.ts` và `AddDepartmentModal.tsx`.
- Biểu đồ có literal riêng (ví dụ teal `#0d9488`, xanh/đỏ các series, trục xám) ở `src/features/metrics/components/` và `src/features/sprints/components/SprintBurndownTab.tsx`; màu export báo cáo có cấu hình riêng ở `src/features/metrics/services/exportFlowMetrics.ts`.
- `src/components/ui/Icon/types.ts`, `src/features/backlog/BacklogPage.tsx`, `PBIDetailDrawer.tsx` còn có literal primary cũ `#076859`; cần đánh giá dùng token hay phải giữ vì tương thích dữ liệu.
- `src/styles/main.css` có shadow teal literal `rgb(17 71 63 / alpha)`; `src/components/layout/Header.tsx` có `rgb(17_71_63/0.04)` trong class. Các SVG icon dùng `currentColor` theo `docs/ICON_SYSTEM.md`.

Đây là các ví dụ đã tìm thấy, không phải cam kết rằng mọi màu literal trong mọi runtime/dataset đã được quy về danh sách đầy đủ. Khi đổi palette, rà toàn bộ source tiếp tục bằng tìm kiếm hex/RGB/HSL.

## 2. Quy tắc màu trong các file Markdown liên quan

| File | Quy tắc/nội dung màu hiện có | Ghi chú kiểm kê |
|---|---|---|
| `docs/FIGMA_DESIGN_SYSTEM.md` | Mô tả ramp primitives 0–900; cách đặt tên `--color-<family>-<shade>` và class Tailwind; semantic mapping cho nền, surface, viền, chữ, nút, warning, error; ví dụ CSS/JSX. | Có dấu hiệu cũ so với CSS: bảng ghi primary-500 `#076859` và tertiary kiểu đất nung, trong khi CSS hiện là primary-500 `#12a98d` và tertiary coral `#f04462`. Không nên coi bảng này là bản token runtime hiện hành cho đến khi đồng bộ. |
| `docs/CONVENTIONS.md` | Token đặt trong `src/styles/main.css` `@theme`; dùng utility như `text-primary-500`, `bg-neutral-100`; không arbitrary Tailwind khi đã có token; SCSS chỉ cho style phức tạp. | Quy tắc áp dụng token còn phù hợp, nhưng ví dụ primary cần cập nhật nếu palette mới đổi. |
| `docs/DECISIONS.md` | Dòng 2026-10-18 xác nhận 11 ramps + whiteboard; dòng 2026-11-02 ghi làm mới teal/coral và chỉ thay token màu/presentation, giữ layout/data/backend. | Dòng 2026-10-18 đã cũ về số lượng/nguồn nếu so với hiện tại (CSS có 10 families kể cả primary/secondary/tertiary và trạng thái, cộng whiteboard; “11 ramps” có thể tính whiteboard theo cách khác). Dòng 11-02 mô tả lần thay đổi trước, không phải palette mới. |
| `docs/ICON_SYSTEM.md` | Icon dùng `currentColor`, thường thừa hưởng màu Tailwind; prop `color` có thể ghi đè; ví dụ hex; phần QA liệt kê primary/success/danger/warning/info cũ. | Cập nhật ví dụ và bảng QA khi palette/semantic roles đổi; ưu tiên token thay hex nếu không phải trường hợp cần literal. |
| `docs/SCREEN_INVENTORY.md`, `docs/USER_FLOWS.md` | Mô tả màu theo ngữ nghĩa: header WIP warning/danger; cảnh báo deadline vàng/đỏ/cam; Epic có mã màu; skeleton neutral. | Đây là yêu cầu ý nghĩa/hiển thị theo màn hình, nên giữ semantic; đổi tên token hoặc ramp phải cập nhật tham chiếu cụ thể. |

## 3. Hướng dẫn cho Claude: đề xuất tone màu mới và cập nhật quy tắc

Hãy phân tích báo cáo này cùng với yêu cầu tone màu mới mà tôi đã cung cấp cho bạn trong cuộc hội thoại. Không tự bịa yêu cầu đó nếu bạn không thấy ngữ cảnh; nếu thiếu, nêu rõ phần còn thiếu. Hãy trả lời bằng một đề xuất có thể triển khai trong frontend React hiện tại:

1. Đề xuất palette mới theo đúng tone tôi đã yêu cầu: primary, secondary/accent, neutral, surface/background và các trạng thái success, danger, warning, info, error. Đưa mã màu cụ thể cho các shade cần dùng và giải thích ngắn vai trò từng nhóm.
2. Xây dựng bảng semantic mapping rõ ràng: nền trang, card/panel, border, chữ chính/phụ, button/link/focus/hover/selected, badge, trạng thái và biểu đồ. Đảm bảo chữ/nền có độ tương phản dễ đọc; không dùng màu sắc làm tín hiệu duy nhất cho trạng thái.
3. Đưa ra **nội dung quy tắc màu mới hoàn chỉnh** để thay/cập nhật các phần liên quan trong `docs/FIGMA_DESIGN_SYSTEM.md`, `docs/CONVENTIONS.md`, `docs/ICON_SYSTEM.md`, `docs/DECISIONS.md`, và các tham chiếu cần thiết ở `docs/SCREEN_INVENTORY.md`/`docs/USER_FLOWS.md`. Nêu cụ thể file, mục cần sửa và nội dung/ý chính thay thế. Đồng bộ tài liệu với nhau và nói rõ token CSS trong `src/styles/main.css` là nguồn thực thi.
4. Viết hướng dẫn triển khai dành cho Codex: Codex sẽ dùng đề xuất cuối cùng của bạn để chỉnh các file Markdown liên quan trước, sau đó cập nhật token trong `src/styles/main.css`, rồi thay các hard-coded màu giao diện trong source bằng token/semantic mapping phù hợp. Giữ màu do người dùng chọn cho Epic/department và dữ liệu nghiệp vụ nếu chúng không phải màu giao diện chung; đánh dấu các trường hợp cần quyết định thay vì âm thầm làm mất màu dữ liệu.
5. Không trực tiếp sửa code hoặc tài liệu trong bước phân tích này. Trả lời dưới dạng bản đề xuất cuối cùng mà tôi có thể gửi lại Codex để thực hiện. Giữ nguyên layout, typography, nội dung và hành vi UI; phạm vi triển khai là tone màu và quy tắc áp dụng màu, trừ khi tôi chỉ định khác.

## 4. Ghi chú kiểm soát phạm vi

Snapshot này được giữ lại làm lịch sử phát hiện trước khi đổi tone. Quy tắc màu đang áp dụng đã được cập nhật trong `docs/FIGMA_DESIGN_SYSTEM.md`, `docs/CONVENTIONS.md`, `docs/DECISIONS.md` và `src/lib/dataColorPalette.ts`. Token primitive trong `src/styles/main.css` không thay đổi trong lần chuẩn hóa màu nhận diện này.
