# Sổ Thu Chi — Mobile-first Offline PWA

Ứng dụng web quản lý thu chi cá nhân tối ưu cho điện thoại (Mobile-first PWA), giao diện tiếng Việt hiện đại, lưu trữ trực tiếp trên thiết bị (`localStorage`) và hoạt động 100% khi không có mạng nhờ Service Worker.

## Dùng thử & Cài ra màn hình chính
- **Trang ứng dụng (HTTPS):** https://tonyandhaley.github.io/so-thu-chi/
- **iPhone (Safari):** Mở link trên → nhấn **Chia sẻ** → chọn **Thêm vào MH chính**.
- **Android (Chrome):** Mở link trên → nhấn menu **⋮** → chọn **Cài đặt ứng dụng**.

## Tính năng chính
- Ghi nhanh khoản chi / thu một tay với gợi ý bội số VNĐ thông minh.
- Quản lý 3 ví: **Tiền mặt** (`cash`), **Ngân hàng** (`bank`), **Ví điện tử** (`ewallet`).
- Danh mục tùy chọn (cho phép bỏ trống `null`), lọc theo ví/loại, tìm kiếm tiếng Việt không dấu.
- Thống kê trực quan theo danh mục (biểu đồ Donut), biến động chi tiêu theo ngày và lưu chuyển từng ví.
- Sao lưu & khôi phục dữ liệu định dạng **JSON** và xuất bảng tính **CSV (UTF-8 BOM)** mở chuẩn trên Excel.
- Hoạt động 100% ngoại tuyến với Service Worker (`Cache-First / Stale-While-Revalidate`).
