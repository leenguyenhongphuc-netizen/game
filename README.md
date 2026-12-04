# Lốc Xoáy Bọt Biển

Game co-op 2 người chơi online, vẽ hoàn toàn bằng Canvas 2D (không cần ảnh bên ngoài).
Hai người cùng phối hợp trên một màn chơi, theo đúng cấu trúc hai video mẫu:

1. **Chương 1 – Chuyến phao hà mã:** hai chú hà mã ngồi trên một chiếc phao. Mỗi người xì một bên.
   Xì đều nhịp để đi thẳng, xì cùng lúc để tăng tốc. Tránh đá, bùn nhớt và xoáy nước để về đích.
2. **Chương 2 – Bưng kính:** hai thợ khiêng một tấm kính. Cùng nhảy qua chướng ngại vật,
   giữ tấm kính nghiêng dưới ngưỡng cho phép, không để kính nứt hay rơi xuống hố.
3. **Chương 3 – Thác nước Mặt Trời:** quay lại chuyến phao, dòng chảy mạnh hơn. Cả hai phải giữ nhịp để vượt thác, rồi nhận hồi kết.

## Cách chơi

- Một người bấm **Tạo phòng mới**, gửi mã 4 ký tự cho bạn.
- Người kia nhập mã và bấm **Vào phòng**.
- Người tạo phòng bấm **Bắt đầu hành trình**. Cả hai bấm **Tiếp** để đọc hết cốt truyện.
- Có thể chơi đơn bằng **Chơi đơn** (điều khiển cả hai bên).

### Điều khiển

| Chương | Người 1 (bên trái) | Người 2 (bên phải) | Trên điện thoại |
|---|---|---|---|
| Phao hà mã | `A` hoặc `←` (xì bên trái) | `L` hoặc `→` (xì bên phải) | nút ◀ / ▶ |
| Bưng kính | `A` hoặc `←` (nhảy) | `L` hoặc `→` (nhảy) | nút **XÌ HƠI / NHẢY** ở giữa |
| Phím chung | `Space`, `Enter`, `F`, `W`, `↑` | | |

Trong trận, mỗi người chỉ điều khiển bên của mình. Phím chung chỉ có tác dụng với bên của mình.

## Chạy thử trên máy

Cần Node.js 22 trở lên.

```bash
npm install
npm run dev          # máy chủ tĩnh tại http://localhost:3000
npm test             # chạy unit test vật lý (node --test)
```

Để thử hai người trên cùng một máy, mở hai cửa sổ trình duyệt với `?transport=local`.
Hai trang dùng BroadcastChannel nên chỉ chạy được trong cùng một trình duyệt.

Chơi thử tự động bằng Playwright (cần một bản Chromium và Playwright đã cài):

```bash
BASE=http://localhost:3000 node scripts/playtest.mjs
```

## Kiến trúc

- `public/js/sim/`: vật lý xác định (seeded RNG) cho hà mã và thợ bưng kính. Máy chủ mô phỏng, khách gửi đầu vào.
- `public/js/art/`: vẽ cảnh, nhân vật, cốt truyện và chân dung bằng Canvas.
- `public/js/game.js`: vòng lặp trận đấu, HUD, điều khiển bàn phím và cảm ứng.
- `public/js/net.js`: kết nối phòng. Mặc định dùng **Supabase Realtime** (broadcast và presence).
  Có `?transport=local` để chạy không cần mạng.
- `public/js/main.js`: luồng màn hình (tiêu đề, sảnh, cốt truyện, trận, kết quả, hồi kết).

Kết nối đồng bộ theo mô hình host: máy tạo phòng mô phỏng, máy còn lại nhận snapshot 30 lần/giây và nội suy.

## Supabase

Dự án dùng chung `pum-studio`, URL và publishable key nằm trong `public/js/config.js`.
Publishable key là khoá công khai. Không đưa secret key vào mã nguồn.

## Deploy lên Vercel

`vercel.json` trỏ thư mục `public/` làm site tĩnh, không có bước build.
Chỉ cần import repo vào Vercel hoặc đẩy trực tiếp các file trong `public/`.

## Giới hạn đã biết

- Đồng bộ mạng phụ thuộc Supabase Realtime. Nếu kết nối chậm, hình có thể giật nhẹ, nhưng trận vẫn đồng bộ theo host.
- Nếu một người rời phòng giữa trận, máy còn lại hiện thông báo và về sảnh.
- Chưa có âm thanh nhạc nền. Hiệu ứng âm thanh được tổng hợp bằng WebAudio.
