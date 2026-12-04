# Lốc Xoáy Bọt Biển

Game web đua phao nhiều người chơi, lấy cảm hứng từ video mẫu: bạn cùng bạn bè trượt trên đường nước đầy chướng ngại vật (đá, búa xoay, vũng slime), qua các checkpoint và về đích trước. Chơi online bằng mã phòng 4 ký tự.

## Cốt truyện

Ngày hè đầu tiên ở Vịnh Bọt Biển, một cơn lốc bong bóng cuốn bốn người bạn đi. Viên Ngọc Hè rơi vào tay Vua Hải Tặc Bọt Biển, và không có nó mùa hè sẽ không quay lại. Các bạn phải đua qua ba chương:

1. **Hồ Bơi Khởi Đầu**: làm quen với dòng nước, né đá và tăng tốc qua slime.
2. **Thác Gai Rừng Xanh**: búa gỗ xoay quét ngang đường đua, bẫy dày hơn.
3. **Đỉnh Bong Bóng**: chặng cuối trước Vua Hải Tặc. Người về đích đầu tiên giành lại Viên Ngọc Hè.

Cuối hành trình, mỗi người nhận một hồi kết tuỳ theo thứ hạng.

## Cách chơi

- **Điều khiển:** `←` `→` hoặc `A` `D` để đổi làn. Trên điện thoại dùng hai nút dưới màn hình.
- **Va đá hoặc bị búa quét:** bị đẩy lùi 9 đơn vị và choáng một lúc.
- **Slime xanh:** tăng tốc trong vài giây.
- **Checkpoint:** cột vàng ghi nhận tiến độ.
- **Nhiều người:** tối đa 6 người trong một phòng. Thanh tiến độ ở dưới hiển thị vị trí của mọi người.
- **Chơi đơn:** bấm "Chơi đơn" để đua một mình.

## Chạy game

Yêu cầu Node.js 22 trở lên.

```bash
npm install
npm start          # mặc định http://localhost:3000 (đổi bằng biến PORT)
```

Mở trình duyệt, nhập tên và bấm **Tạo phòng mới**. Gửi mã phòng cho bạn bè, họ bấm **Vào phòng** và nhập mã. Chủ phòng bấm **Bắt đầu hành trình**; mọi người đọc cốt truyện và bấm **Sẵn sàng** thì đếm ngược 3 giây bắt đầu.

## Kiểm thử

```bash
npm test           # unit test cho phòng chơi (server) và vật lý phao
```

Playtest tự động cho hai người chơi (cần Playwright đã cài sẵn):

```bash
PORT=3000 npm start                   # terminal 1
node tests/playtest.e2e.cjs           # terminal 2
```

Script này tạo phòng, cho người thứ hai vào, đi qua cốt truyện, đua và kiểm tra kết quả. Ảnh chụp màn hình được lưu vào thư mục tạm của hệ điều hành (đổi bằng biến `SHOTS`).

## Cấu trúc

```
server/index.js     HTTP tĩnh + WebSocket (/ws)
server/rooms.js     Vòng đời phòng: lobby -> story -> countdown -> race -> results -> ending
shared/chapters.js  Chương, cốt truyện, giới hạn phòng (dùng chung server và client)
public/track.js     Dựng đường đua và chướng ngại vật (có seed, mọi máy thấy giống nhau)
public/physics.js   Vật lý phao: tốc độ, va chạm, boost, checkpoint, về đích
public/race.js      Dựng cảnh 3D bằng Three.js và gửi vị trí lên server
public/main.js      Giao diện các màn hình và kết nối WebSocket
public/index.html   Các màn hình
public/style.css    Giao diện
tests/              Unit test và script playtest
```

Three.js được phục vụ trực tiếp từ `node_modules/three` nên không cần CDN.

## Giới hạn đã biết

- Server chỉ kiểm tra tốc độ tối đa khi nhận vị trí, chưa phải server chống gian lận hoàn chỉnh.
- Va chạm được tính trên máy của từng người chơi. Lệch mạng nhỏ có thể làm kết quả khác nhau một chút.
- Mất kết nối là phải tải lại trang và tạo/vào phòng lại; chưa có tự động kết nối lại.
- Không lưu tiến độ hay bảng xếp hạng giữa các phiên.
