// Dữ liệu dùng chung giữa server và client: chương, cốt truyện, giới hạn phòng.

export const MAX_PLAYERS = 6;

export const PLAYER_COLORS = [
  '#ff5d73', '#ffb545', '#5ee06b', '#4cc9f0', '#b388ff', '#ff8fd0',
];

export const PROLOGUE = [
  'Ngày hè đầu tiên ở Vịnh Bọt Biển, mặt trời bỗng tắt ngấm.',
  'Một cơn lốc bong bóng khổng lồ quét qua và cuốn bốn người bạn đi mất.',
  'Viên Ngọc Hè đã rơi vào tay Vua Hải Tặc Bọt Biển. Không có nó, mùa hè sẽ không bao giờ quay lại.',
];

// length: quãng đường đua (đơn vị game). theme: màu sắc của chương.
export const CHAPTERS = [
  {
    id: 1,
    name: 'Hồ Bơi Khởi Đầu',
    length: 900,
    theme: 'pool',
    story: [
      'Phao bơi của các bạn bị hút vào dòng nước xoáy đầu tiên.',
      'Hãy bám theo dòng chảy, né những tảng đá và đừng để bị hất ngược lại.',
      'Đi qua các vũng slime xanh để tăng tốc. Về đích trước đồng đội để dẫn đầu!',
    ],
  },
  {
    id: 2,
    name: 'Thác Gai Rừng Xanh',
    length: 1300,
    theme: 'jungle',
    story: [
      'Dòng nước đưa các bạn vào rừng xanh, nơi Hải Tặc đã cài bẫy khắp nơi.',
      'Những thân gỗ xoay sẽ quét ngang đường đua. Quan sát nhịp đong đưa rồi lách qua.',
      'Hãy cẩn thận: một cú va chạm có thể đẩy bạn lùi lại cả chục mét!',
    ],
  },
  {
    id: 3,
    name: 'Đỉnh Bong Bóng',
    length: 1700,
    theme: 'peak',
    story: [
      'Ở đỉnh thác, Vua Hải Tặc Bọt Biển đang giữ Viên Ngọc Hè trong lồng bong bóng.',
      'Đây là chặng cuối. Chướng ngại dày đặc hơn và dòng nước xoáy mạnh hơn.',
      'Đua thôi! Người về đích đầu tiên sẽ giành lại Viên Ngọc Hè cho cả nhóm.',
    ],
  },
];

export function epilogueFor(place) {
  if (place === 1) {
    return 'Bạn về đích đầu tiên và giành lại Viên Ngọc Hè! Mùa hè bừng sáng trở lại trên Vịnh Bọt Biển.';
  }
  if (place === 2 || place === 3) {
    return 'Cả nhóm cùng nhau kéo mùa hè về. Không ai đứng nhất, nhưng không ai bị bỏ lại.';
  }
  return 'Lốc xoáy đã lùi lại. Những người bạn chưa bao giờ bỏ rơi nhau, và mùa hè sẽ quay lại năm sau.';
}
