# Tây Du Ký – game co-op 1 đến 5 người

## Ý tưởng
- Mỗi người chơi điều khiển một nhân vật trong năm thầy trò: Đường Tăng, Ngộ Không, Bát Giới, Sa Tăng, Bạch Long Mã.
- Từ 1 đến 5 người. Mỗi người chọn một nhân vật khác nhau. Nếu chưa đủ người, nhân vật còn lại do máy điều khiển.
- Một màn chơi là một **kiếp nạn** trong 81 kiếp nạn của nguyên tác.

## Lối chơi: cùng làm một việc để qua ải
- Không đánh nhau là chính. Mỗi kiếp là một **việc chung** cần làm: đưa xe hàng qua cầu, mang đèn qua hang tối, bắc ván qua sông, mở cổng, gỡ dây bị vướng, đưa Đường Tăng về đến nơi an toàn.
- Yêu quái có mặt nhưng cách chơi là **lẩn tránh, đánh lạc hướng, đưa người qua**, không phải hạ hết địch.
- Không có thanh máu. Sai thì mất thời gian hoặc bị "phát hiện" (chuông báo, phải quay lại điểm lưu gần nhất). Số lần phát hiện giới hạn để có căng thẳng.

### Trả lời câu hỏi: hồi máu và tấn công xa có ích không?
- **Không** nếu giữ nguyên như game đánh nhau. Vì không có máu để hồi, và không có trận đấu để đánh xa.
- Vẫn có ích khi biến thành kỹ năng làm việc:
  - Hồi máu → **dẫn đường / giữ nhịp** (Đường Tăng): hé lộ đường, giữ đồng đội khỏi lạc.
  - Tấn công xa → **với tới** (Ngộ Không): kéo dài gậy để chạm công tắc, dây, đồ ở xa.
  - Cận chiến mạnh → **khiêng, đẩy** (Bát Giới): xe, đá, cửa nặng.
  - Phòng thủ → **giữ thăng bằng** (Sa Tăng): giữ ván, thùng hàng, dây.
  - Đi xa → **chở** (Bạch Long Mã): đưa một người qua sông hoặc hố.

### Vòng lặp một kiếp
1. Mở đầu: cốt truyện theo nguyên tác, đặt mục tiêu.
2. Việc chung: mỗi người làm vai trò riêng, phải nhịp với nhau (ví dụ: một người giữ ván, một người đẩy xe, một người chở).
3. Thử thách: yêu quái bắt cóc, cần cứu; cổng khoá, cần công tắc ở hai đầu; sương mù, cần người dẫn đường.
4. Kết: hoàn thành việc, cốt truyện chuyển sang kiếp kế tiếp.

### Mẫu cơ chế (`mechanic` trong dữ liệu)
- `escort`: hộ tống Đường Tăng qua khu vực có yêu quái đi tuần.
- `puzzle`: công tắc và đường đi cần hai người cùng làm.
- `river`: bắc ván, chở người qua sông.
- `trick`: nhận diện yêu quái đang biến hình, dùng dẫn đường để tìm ra.
- `boss`: đối đầu lớn nhưng vẫn theo việc chung (đưa đồ, khoá cổng), không phải đánh hạ hết.
- `fight`: đẩy lui đám yêu quái nhỏ bằng cách đánh lạc hướng hoặc khiêng vật chắn.

## Dữ liệu
- `data/characters.json`: 5 nhân vật.
- `data/trials.json`: 81 kiếp nạn.
  - `verified`: tên và nội dung đã đối chiếu với nguyên tác. Hiện có 8 kiếp.
  - `todo`: chưa xác minh. Cần bản văn nguyên tác để điền tên, số hồi và nội dung. Hiện có 73 kiếp.
- `tests/trials.test.js`: kiểm tra số lượng, thứ tự, số người, cơ chế và nhân vật.

## Đồ hoạ
- Hướng mong muốn: nhân vật 3D vui vẻ, kiểu chibi.
- Hiện tại game đang là Canvas 2D. Chuyển sang 3D cần dùng three.js. Việc này chưa làm trong bước này.

## Việc còn lại
1. Đối chiếu 73 kiếp `todo` với nguyên tác. Cần bản văn (bản dịch tiếng Việt hoặc file) để làm đúng thứ tự và số hồi.
2. Quyết định đồ hoạ 3D bằng three.js (đề xuất) hay giữ 2D.
3. Dựng màn chơi đầu tiên (Hắc Phong sơn hoặc Lưu Sa hà) để thử vòng lặp co-op 2 đến 5 người.

## Demo đã có: Lưu Sa hà (3D)
- Mở tại `public/tay-du-ky/index.html`, dùng three.js (`public/vendor/three.module.js`).
- Chạy: `npm run dev` rồi mở `http://localhost:3000/tay-du-ky/`.
- Hiện là chế độ một người: bạn chọn một nhân vật (phím 1–5), bốn nhân vật còn lại do máy điều khiển.
- Đã thử bằng trình duyệt thật: bot tự đưa Đường Tăng qua sông trong khoảng 10 giây, không rơi lần nào, không có lỗi console.
- Chưa có: chơi nhiều người qua mạng (Supabase). Đây là bước tiếp theo.
- Kiểm thử nhanh: `BASE=http://localhost:3000 node scripts/tdk-smoke.mjs`.
