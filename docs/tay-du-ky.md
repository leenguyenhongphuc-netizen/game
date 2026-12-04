# Tây Du Ký – game co-op 1 đến 5 người

## Ý tưởng
- Mỗi người chơi điều khiển một nhân vật trong năm thầy trò: Đường Tăng, Ngộ Không, Bát Giới, Sa Tăng, Bạch Long Mã.
- Từ 1 đến 5 người. Mỗi người chọn một nhân vật khác nhau. Nếu chưa đủ người, nhân vật còn lại do máy điều khiển.
- Một màn chơi là một **kiếp nạn** trong 81 kiếp nạn của nguyên tác.

## Vòng chơi
1. Mở đầu: cốt truyện của kiếp nạn (theo nguyên tác).
2. Trận: yêu quái bắt cóc, đòi ăn thịt, bắt Đường Tăng làm chồng, công chúa, cổng thành, sông, lửa... Mỗi kiếp có một cơ chế chính:
   - `boss`: đánh một yêu quái lớn.
   - `puzzle`: tìm đường, giải một việc để đi tiếp.
   - `escort`: hộ tống Đường Tăng qua khu vực nguy hiểm.
   - `trick`: nhận diện yêu quái đang biến hình.
   - `river`: vượt sông.
   - `fight`: đánh đám yêu quái.
3. Kết: phần đầu kiếp nạn đã qua, cốt truyện chuyển sang kiếp kế tiếp.

## Phối hợp
- Mỗi nhân vật có vai trò và kỹ năng riêng (xem `data/characters.json`).
- Kiếp nạn có số người tối thiểu và tối đa (`min_players`, `max_players`). Nhóm nhiều người có thêm nhiệm vụ phối hợp (`co_op`).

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
