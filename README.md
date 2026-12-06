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
manifest.webmanifest   cấu hình PWA
sw.js                  service worker (offline)
css/
  base.css             biến màu, reset, kiểu chung
  hero.css             vòng giờ, nút điều khiển
  panels.css           các ô việc, thống kê, ghi chú
  drawer.css           ngăn cài đặt, bảng phím tắt
  music.css            thanh Đang phát, màn hình Nhạc
js/
  main.js              khởi động, phím tắt, nhịp chạy
  store.js             trạng thái, lưu trữ, tiện ích
  timer.js             logic hẹn giờ
  ui.js                vẽ giao diện, sự kiện
  audio.js             chuông và âm thanh nền (Web Audio)
  music.js             trình phát YouTube, hàng chờ
  musicui.js           màn hình Nhạc: tìm kiếm, kệ, danh sách
  search.js            tìm bài (YouTube API / Invidious / Piped)
  fx.js                pháo giấy, số cuộn, favicon động
  pip.js               đồng hồ nổi (Document Picture-in-Picture)
icons/
```

Không cần build. Chạy thử trên máy: `python -m http.server` rồi mở `http://localhost:8000`.
Dữ liệu lưu trong trình duyệt (localStorage, IndexedDB).

### Tìm kiếm nhạc

Mặc định trang hỏi các máy chủ Invidious / Piped công cộng, nên đôi lúc có thể chậm hoặc lỗi.
Để ổn định hơn, tạo một **YouTube Data API key** (miễn phí) rồi dán vào mục *YouTube API key* ở cuối màn hình Nhạc.
Key chỉ lưu trong trình duyệt của bạn, không nằm trong repo.
