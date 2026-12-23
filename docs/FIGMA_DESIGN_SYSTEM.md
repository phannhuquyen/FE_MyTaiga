# Figma Design System — Current Frontend Tokens

> Typography và bảng màu cũ từng được ghi nhận từ `design/system/typography.png` và `design/system/color-primitives.png` (18.10.2026). Dải primary cam quýt và paper đào được điều chỉnh theo artifact Claude người dùng cung cấp ngày 18.12.2026; các mã hex là bản quy đổi gần đúng từ giao diện hiển thị, chưa đọc được variables gốc của artifact.

## 1. Nguồn thiết kế và trạng thái xác minh
- **File Figma**: [Taiga Figma File](https://www.figma.com/design/346BHJzesYMdj4s0bKgapj/Taiga?node-id=0-1&t=zXR9ufXUUJHfmwNu-1)
- **Design System references**:
  - `design/system/color-primitives.png` (Color ramps 0–900, 10 family màu + whiteboard (mô tả ramp cũ))
  - `design/system/typography.png` (10 text styles, Inter font)
- **Trạng thái**: các giá trị typography/design system cũ đã được ghi nhận trước đây; palette màu hiện hành được đồng bộ với `src/styles/main.css`, chưa xác minh lại với Figma.

---

## 2. Hệ thống màu sắc (Color Tokens)

> Nguồn thực thi duy nhất: `src/styles/main.css` trong khối `@theme`. Bảng và quy tắc tài liệu này phải khớp với CSS. Figma chưa được xác minh trong nhiệm vụ này.

### Ramp primitives hiện hành

- CSS variable: `--color-<family>-<shade>`; shade 0–900. Shade 0 của mọi ramp là trắng.
- Giữ nguyên tên family/shade để các utility Tailwind hiện có tiếp tục hoạt động.

| Family | Vai trò | 0 | 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `whiteboard` | Bề mặt trắng | `#ffffff` | — | — | — | — | — | — | — | — | — | — |
| `primary` | Cam quýt: hành động/link/focus | `#ffffff` | `#fff5ed` | `#ffe7d5` | `#ffd0ad` | `#ffad75` | `#ff873f` | `#f76b1b` | `#c94f0b` | `#a33d0b` | `#83330d` | `#6b2c0e` |
| `secondary` | Espresso: phụ/sidebar | `#ffffff` | `#f7f4f1` | `#ebe5df` | `#d6ccc2` | `#b8a99a` | `#8f7e6f` | `#6b5b4e` | `#54463b` | `#3f342b` | `#2b221c` | `#1a1410` |
| `tertiary` | Mulberry: accent phụ | `#ffffff` | `#faf5f8` | `#f3e7ee` | `#e5ccdb` | `#cfa3be` | `#a8668c` | `#864770` | `#6c3859` | `#562c47` | `#422237` | `#2f1827` |
| `neutral` | Warm stone: chữ/viền | `#ffffff` | `#faf9f7` | `#f4f2ef` | `#e7e4df` | `#d3cec7` | `#a8a198` | `#7b746b` | `#5f5951` | `#47423c` | `#2f2b27` | `#1c1916` |
| `paper` | Đào ấm: surface/nền | `#ffffff` | `#fffdfb` | `#fff8f4` | `#fcefe7` | `#f7e5d8` | `#f0d4c2` | `#e8c2a9` | `#d8aa8b` | `#b98566` | `#7c533b` | `#432c1d` |
| `success` | Emerald: hoàn thành | `#ffffff` | `#f0fbf5` | `#d9f4e4` | `#b3e8ca` | `#82d6a8` | `#4dbe82` | `#25a065` | `#1b8553` | `#166a44` | `#135437` | `#0f412c` |
| `danger` | Crimson: nguy hiểm/xóa | `#ffffff` | `#fef2f3` | `#fde3e5` | `#fbc9ce` | `#f6a0a9` | `#ee6b7a` | `#de3f55` | `#c22a41` | `#a02036` | `#831d31` | `#6e1c2e` |
| `warning` | Amber: cảnh báo | `#ffffff` | `#fffbeb` | `#fef3c7` | `#fde58a` | `#fbd24e` | `#f5bb1b` | `#db9a06` | `#b87a04` | `#925d07` | `#78490c` | `#633c0e` |
| `info` | Blue: thông tin | `#ffffff` | `#f0f7ff` | `#ddebfd` | `#bcd7fa` | `#8dbbf4` | `#5a9bea` | `#2f7ddb` | `#2162b8` | `#1c4f94` | `#1b4177` | `#1a375f` |
| `error` | Red: lỗi form | `#ffffff` | `#fff4f2` | `#ffe1dc` | `#ffc3b9` | `#ff9a8a` | `#f4695a` | `#d92d20` | `#b42318` | `#912018` | `#7a271a` | `#55160c` |

### Palette màu dữ liệu

Epic và phòng ban dùng chung `src/lib/dataColorPalette.ts` để chọn màu nhận diện. Các giá trị hex trong file tương ứng lần lượt với `primary-600`, `info-600`, `tertiary-600`, `success-600`, `warning-700`, `danger-600` và `secondary-600`. Giá trị đầu tiên (`primary-600`) là mặc định. Màu Epic đã lưu từ trước vẫn giữ nguyên; màu phòng ban được lưu ở FE theo project vì API hiện không có trường màu phòng ban.

### Semantic mapping

| Vai trò | Token/quy tắc |
|---|---|
| Nền trang | `paper-100` (`#fff8f4`) |
| Card/panel/modal/input | `whiteboard` |
| Panel phụ/table header | `paper-200` |
| Skeleton | `paper-300` → `paper-400` |
| Viền mặc định / nhấn | `neutral-200` / `neutral-300` |
| Chữ tiêu đề / thân / phụ | `neutral-900` / `neutral-800` / `neutral-600` |
| Placeholder/disabled | `neutral-500` |
| Nút chính | `primary-600`, chữ trắng; hover `primary-700`, active `primary-800` |
| Nút phụ | `whiteboard`, border `neutral-300`, chữ `neutral-800`; hover `paper-200` |
| Nút nguy hiểm | `danger-600`, chữ trắng; hover `danger-700` |
| Link/tab | `primary-700`; hover `primary-800`; tab underline `primary-600` |
| Focus | `primary-500` ring 2px, offset 2px; trên nền tối `primary-300` |
| Selected | `primary-50` nền, `primary-600` viền trái, `neutral-900` chữ |
| WIP warning | `warning-50` nền, `warning-300` viền, `warning-700` chữ |
| Checkbox/radio/switch bật | `primary-600` với dấu tick trắng |
| Input lỗi | `error-500` viền, `error-600` chữ và icon |
| Sidebar | `secondary-900` nền; `paper-100` chữ; `secondary-300` chữ phụ; hover `secondary-800`; active `secondary-700` + vạch `primary-400` |
| Header | Surface sáng `whiteboard`; bóng espresso |
| Trạng thái | Màu theo family + icon hoặc nhãn chữ; không truyền tải trạng thái bằng màu đơn lẻ |
| Màu dữ liệu | Epic/phòng ban dùng lựa chọn trong `src/lib/dataColorPalette.ts`, lấy từ sắc đậm của semantic ramps; giữ màu Epic đã lưu trước đó |

Primary button dùng `primary-600` thay `primary-500` để chữ trắng đạt AA theo đề xuất. Warning dùng `warning-700` trên `warning-50`.

### Khả năng tiếp cận và contrast cần kiểm tra

Chữ nhỏ cần contrast ít nhất 4.5:1; icon/viền UI cần ít nhất 3:1. Không dùng `primary-500` làm màu chữ nhỏ trên nền sáng. Không dùng màu làm tín hiệu duy nhất cho success/danger/warning/info/error, WIP, deadline hoặc selected. Các tỷ lệ do đề xuất cung cấp là xấp xỉ và phải được tính lại sau khi triển khai.

| Cặp được đề xuất | Tỷ lệ xấp xỉ | Mục đích |
|---|---:|---|
| Trắng / `primary-600` | 4.9:1 | Chữ nút chính |
| Trắng / `primary-700` | 6.9:1 | Hover/active |
| Trắng / `primary-500` | 3.5:1 | Không dùng cho chữ nhỏ |
| `primary-700` / `primary-50` | ≥6:1 | Link/tab |
| `neutral-800` / `paper-100` | ≥12:1 | Chữ chính |
| `neutral-600` / trắng hoặc `paper-100` | ~6.5:1 | Chữ phụ |
| `neutral-500` / trắng | ~4.6:1 | Placeholder/hint |
| `warning-700` / `warning-50` | ~5.4:1 | Chữ cảnh báo |
| `error-500` / trắng | ~4.8:1 | Lỗi form |

### Màu biểu đồ

| Thứ tự | Token | Hex |
|---:|---|---|
| 1 | `primary-500` | `#f76b1b` |
| 2 | `info-500` | `#2f7ddb` |
| 3 | `tertiary-500` | `#864770` |
| 4 | `success-500` | `#25a065` |
| 5 | `warning-500` | `#db9a06` |
| 6 | `danger-500` | `#de3f55` |
| 7 | `neutral-500` | `#7b746b` |
| 8 | `secondary-400` | `#8f7e6f` |

Lưới `neutral-200`, nhãn trục `neutral-600`, đường trục `neutral-300`. Burndown: lý tưởng `neutral-500` nét đứt; thực tế `primary-500`; vùng trễ `danger-500`. Component và export dùng chung `chartColors`.

### Dùng token trong code

```tsx
<button className="bg-primary-600 hover:bg-primary-700 active:bg-primary-800 text-whiteboard">Lưu</button>
<a className="text-primary-700 hover:text-primary-800">Liên kết</a>
<span className="bg-warning-50 text-warning-700 border border-warning-300">Cảnh báo</span>
```

```css
.customCard { background: var(--color-whiteboard); border: 1px solid var(--color-neutral-200); color: var(--color-neutral-800); }
```

---

## 3. Hệ thống Typography

- **Font Family**: Inter (`'Inter', system-ui, -apple-system, sans-serif`)
- **Tải font**: Đã cấu hình Google Fonts qua `<link rel="preconnect">` và `<link rel="stylesheet">` trong `index.html`, cùng `@import url(...)` trong `main.css`.

### Bảng 10 kiểu chữ (Typography Styles)

| Style Name | Font Size | Font Weight | Line Height | Tracking (Letter Spacing) | Transform | Tailwind Utility | Mục đích sử dụng |
|---|---|---|---|---|---|---|---|
| `headline-lg` | 24px | Semi Bold (600) | 32px | -1.5% (`-0.015em`) | none | `text-headline-lg` | Tiêu đề trang, tiêu đề lớn nhất của flow |
| `headline-md` | 20px | Semi Bold (600) | 28px | -1.0% (`-0.01em`) | none | `text-headline-md` | Tiêu đề modal, tiêu đề nhóm, cột kanban |
| `headline-sm` | 16px | Semi Bold (600) | 24px | -0.5% (`-0.005em`) | none | `text-headline-sm` | Tiêu đề card, sub-header |
| `body-lg` | 15px | Regular (400) | 22px | 0% (`0em`) | none | `text-body-lg` | Nội dung mô tả quan trọng, lead text |
| `body-default` | 14px | Regular (400) | 20px | 0% (`0em`) | none | `text-body-default` | Nội dung văn bản thông thường, body text |
| `body-medium` | 14px | Medium (500) | 20px | 0% (`0em`) | none | `text-body-medium` | Nhãn form, danh sách, button văn bản |
| `body-sm` | 13px | Regular (400) | 18px | 0% (`0em`) | none | `text-body-sm` | Nội dung phụ, bảng biểu, danh sách phụ |
| `label-default` | 12px | Medium (500) | 16px | 1.0% (`0.01em`) | none | `text-label-default` | Tag, badge, trạng thái, label input |
| `label-meta` | 12px | Regular (400) | 16px | 0% (`0em`) | none | `text-label-meta` | Metadata, ngày tháng, đếm ký tự |
| `label-uppercase` | 11px | Semi Bold (600) | 16px | 4.0% (`0.04em`) | uppercase | `text-label-uppercase` | Header cột, nhãn mục lục nhỏ |

---

## 4. Hướng dẫn sử dụng Token trong Code

### Trong JSX với Tailwind CSS v4
```tsx
// 1. Áp dụng Typography:
<h1 className="text-headline-lg text-neutral-900">Quản lý dự án</h1>
<p className="text-body-default text-neutral-600">Mô tả dự án và tiến độ công việc</p>
<span className="text-label-uppercase text-neutral-400">TRẠNG THÁI</span>

// 2. Áp dụng Màu sắc:
<div className="bg-whiteboard border border-neutral-200 p-4 rounded">
  <button className="bg-primary-600 hover:bg-primary-700 active:bg-primary-800 text-whiteboard px-4 py-2 rounded">
    Lưu thay đổi
  </button>
  <span className="bg-success-50 text-success-700 px-2 py-1 rounded text-label-default">
    Hoàn thành
  </span>
</div>
```

### Trong SCSS / CSS Module
Nếu viết style phức tạp trong `.module.scss`:
```scss
.customCard {
  background-color: var(--color-paper-100);
  border: 1px solid var(--color-neutral-200);
  color: var(--color-neutral-800);
}
```

---

## 5. Phân biệt Màu nguyên thủy (Primitives) & Vai trò nghiệp vụ (Semantic Roles)
- **Primitives**: Các ramp màu cụ thể (`primary-500`, `neutral-200`, `danger-500`...).
- **Semantic Mapping**:
  - Nền trang / Background chính: `bg-paper-100`
  - Bề mặt làm việc / Card / Paper: `bg-whiteboard`; panel phụ `bg-paper-200`
  - Viền phân cách / Borders: `border-neutral-200`
  - Chữ chính: `text-neutral-900`, `text-neutral-800`
  - Chữ thứ cấp / phụ: `text-neutral-600`; placeholder/disabled `text-neutral-500`
  - Nút chính: `bg-primary-600`, text `whiteboard`, hover `bg-primary-700`, active `bg-primary-800`
  - Cảnh báo giới hạn WIP: `text-warning-700`, `bg-warning-50`, border `warning-300`, kèm icon/nhãn
  - Lỗi biểu mẫu: `text-error-500`, border `border-error-500`

---

## 6. Trạng thái xác minh nguồn màu

Bảng màu hiện hành phản ánh `src/styles/main.css` và đề xuất tone mới; Figma chưa được xác minh trong nhiệm vụ này. Không khẳng định các giá trị palette mới là trích xuất từ Figma.
