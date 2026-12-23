# MyTaiga Frontend

React 19, TypeScript, Vite 8. Frontend cho MyTaiga; .NET backend nằm tại `D:\personal\be_taiga\BE-MyTaiga` và không sửa trong repo này.

## Chạy local

1. Cài Node.js phù hợp với Vite 8 và chạy `npm install`.
2. Chạy backend .NET tại `http://localhost:5141`.
3. Chạy `npm run dev`; Vite chuyển tiếp `/api` đến backend.
4. Chatbot/refiner Node chạy riêng bằng `npm run dev:chatbot`.

Lệnh khác: `npm run build`, `npm run lint`, `npm test`, `npm run test:e2e`, `npm run test:chatbot`. Chạy kiểm tra phù hợp với phạm vi thay đổi; không tuyên bố đã kiểm tra UI nếu chưa mở trình duyệt.

## Luồng làm việc

1. Xác định màn hình, hành vi và bằng chứng thiết kế trong Figma/docs. Không tự nhận đã đọc Figma nếu MCP không có.
2. Đọc code hiện tại, `package.json`, API FE và controller/DTO/commit mới nhất của BE liên quan.
3. So sánh hợp đồng BE–FE; báo breaking change, API có thể dùng, dữ liệu còn thiếu và phần BE chưa hỗ trợ.
4. Chia việc thành lát cắt màn hình/hành vi, giữ mock cho API chưa có. Với yêu cầu tích hợp API, trình bày kế hoạch và chờ xác nhận trước khi sửa code tích hợp.
5. Triển khai theo kiến trúc hiện có, kiểm tra phù hợp, cập nhật docs gốc và báo cáo file/lệnh/kết quả/vấn đề.

## Tài liệu gốc

- [Quy tắc agent](AGENTS.md)
- [Ngữ cảnh dự án](docs/PROJECT_CONTEXT.md)
- [Tích hợp backend](docs/BACKEND_INTEGRATION_RULES.md)
- [Thiết kế](docs/FIGMA_DESIGN_SYSTEM.md) và [danh mục màn hình](docs/SCREEN_INVENTORY.md)
- [Quy ước](docs/CONVENTIONS.md), [quyết định](docs/DECISIONS.md)
- Hướng dẫn theo tính năng và báo cáo có ngày nằm trong `docs/`; báo cáo lịch sử không thay cho kiểm tra code hiện tại.
