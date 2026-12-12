# Pomodoro

Đồng hồ Pomodoro chạy trên trình duyệt: **https://haibv10.github.io/pomodoro**

## Tính năng

- Tập trung / nghỉ ngắn / nghỉ dài, tự chuyển phiên, chỉnh thời gian bằng nút −/+
- Việc cần làm (kéo thả sắp xếp), ghi chú nhanh, lịch sử phiên trong ngày
- Thống kê: pomodoro hôm nay, chuỗi ngày liên tiếp, heatmap 20 tuần
- **Nhạc**: tìm bài theo tên (có gợi ý khi gõ), thanh Đang phát kiểu Spotify (trộn, lặp, hàng chờ, tua, âm lượng, phím media), kệ playlist kiểu Netflix, danh sách phát riêng, nhạc tự đổi theo phiên tập trung / nghỉ
- Âm thanh nền tổng hợp (mưa, sóng biển, lửa trại, tiếng ồn, tích tắc), file nhạc riêng
- Đồng hồ nổi trên mọi cửa sổ (Chrome/Edge), favicon hiện tiến độ, thông báo khi hết giờ
- Cài như ứng dụng và dùng offline (PWA)
- Phím tắt: `Space` `R` `S` `1` `2` `3` `L` `K` `,` `.` `M` `P` `F` `N` `?`

## Cấu trúc

```
index.html
manifest.webmanifest     cấu hình PWA
sw.js                    service worker (offline)
assets/icons/            biểu tượng ứng dụng
styles/
  base.css               biến màu, reset, thành phần dùng chung
  hero.css               vòng giờ, nút điều khiển
  panels.css             việc cần làm, thống kê, ghi chú
  drawer.css             ngăn cài đặt, bảng phím tắt
  player.css             thanh Đang phát, video, hàng chờ
  library.css            màn hình Nhạc
  effects.css            pháo giấy, chữ bay
  accessibility.css      vùng bấm cảm ứng, giảm chuyển động
src/
  main.js                khởi động, nhịp chạy
  core/                  cấu hình, trạng thái và lưu trữ, tiện ích DOM và định dạng
  timer/                 logic hẹn giờ, giữ màn hình sáng, báo khi ở tab khác
  audio/                 chuông, âm thanh nền, file nhạc riêng (Web Audio, IndexedDB)
  music/                 trình phát YouTube, đồng bộ với đồng hồ, tìm kiếm, màn hình Nhạc
  ui/                    vẽ giao diện, việc, ghi chú, thống kê, cài đặt, phím tắt, hoàn tác
scripts/check-files.js   kiểm tra danh sách file, import và tên CACHE
tests/                   test xử lý dữ liệu (node:test)
tests/e2e/               test giao diện (Playwright)
```

Không cần build. Chạy thử trên máy: `python -m http.server` rồi mở `http://localhost:8000`.
Dữ liệu lưu trong trình duyệt (localStorage, IndexedDB).

## Phát triển

```
npm install
npm run format     # định dạng code bằng Prettier
npm run lint       # kiểm tra bằng ESLint
npm run check      # kiểm tra danh sách file trong index.html, sw.js và các import
npm test           # chạy test cho phần xử lý dữ liệu
npx playwright install chromium   # cài trình duyệt cho test giao diện (một lần)
npm run test:e2e   # test giao diện bằng Playwright (máy tính và điện thoại)
```

Khi thêm hoặc đổi tên file (JS, CSS, icon), thêm nó vào danh sách `FILES` trong `sw.js`. File CSS cần thẻ `<link rel="stylesheet">` và file JS cần dòng `<link rel="modulepreload">` trong `index.html`. Sau mỗi lần sửa file của trang, chạy `npm run check -- --fix` để cập nhật `CACHE` trong `sw.js`: tên cache được tính từ nội dung file, nên không cần tăng bằng tay. GitHub Actions chạy tất cả các lệnh kiểm tra và test giao diện mỗi lần push lên `main`, và báo lỗi nếu quên.

### Tìm kiếm nhạc

Mặc định trang hỏi các máy chủ Invidious / Piped công cộng, nên đôi lúc có thể chậm hoặc lỗi.
Để ổn định hơn, tạo một **YouTube Data API key** (miễn phí) rồi dán vào mục _YouTube API key_ ở cuối màn hình Nhạc.
Key chỉ lưu trong trình duyệt của bạn, không nằm trong repo.
