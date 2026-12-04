// Ba chương: hai chương đầu là hai kiểu chơi trong video mẫu (hà mã đua phao, bưng kính),
// chương cuối là đua phao độ khó cao.

export const CHAPTERS = [
  {
    id: 1,
    title: 'Chuyến phao hà mã',
    mode: 'hippo',
    difficulty: 1,
    length: 900,
    theme: 'river',
    cast: ['Mập', 'Bự'],
    story: [
      { who: 'Người kể', text: 'Hà mã Mập và Bự đang ngủ trưa trên chiếc phao hồng thì bị lốc bong bóng cuốn đi.' },
      { who: 'Mập', text: 'Ê Bự, xì bên của cậu đi! Phao đang quay vòng vòng kìa!' },
      { who: 'Bự', text: 'Xì rồi mà! Nhưng bên tớ xì nhanh quá, cậu xì chậm thì phao lệch đấy.' },
      { who: 'Người kể', text: 'Xì đều hai bên thì phao đi thẳng. Xì cùng lúc còn được "Cùng xì!" tăng tốc. Lên đường!' },
    ],
    brief: 'Mỗi người xì một bên. Xì đều nhịp để đi thẳng, xì cùng lúc để tăng tốc.',
  },
  {
    id: 2,
    title: 'Bưng kính qua hàng rào',
    mode: 'glass',
    difficulty: 1,
    length: 5200,
    theme: 'factory',
    cast: ['Tí', 'Tèo'],
    story: [
      { who: 'Người kể', text: 'Trên bờ, hai thợ kính Tí và Tèo phải bưng tấm kính Mặt Trời về lại tháp hải đăng.' },
      { who: 'Tèo', text: 'Tấm kính này mong manh lắm, cậu đừng có nhảy lệch đấy nhé!' },
      { who: 'Tí', text: 'Tớ nhảy cùng cậu thì kính có sao đâu. Đếm đến ba nhé: một, hai, ba!' },
      { who: 'Người kể', text: 'Hàng rào, thùng gỗ, hố nước: cả hai phải nhảy cùng lúc, như một người. Lệch là kính nứt!' },
    ],
    brief: 'Hai người nhấn Nhảy cùng lúc. Nhảy lệch làm kính nghiêng và nứt.',
  },
  {
    id: 3,
    title: 'Thác nước Mặt Trời',
    mode: 'hippo',
    difficulty: 3,
    length: 1200,
    theme: 'waterfall',
    cast: ['Mập', 'Bự'],
    story: [
      { who: 'Người kể', text: 'Chặng cuối là thác nước Mặt Trời, nơi dòng nước xoáy mạnh nhất cả Vịnh.' },
      { who: 'Bự', text: 'Ê Mập, cậu xì mạnh quá! Phao quay tròn như cái bánh xe rồi kìa!' },
      { who: 'Mập', text: 'Hít thở đi, xì đều thôi. Mình làm được mà, Bự!' },
      { who: 'Người kể', text: 'Hai chú hà mã hít một hơi thật sâu, và cùng xì. Thác nước đang chờ!' },
    ],
    brief: 'Nước xoáy mạnh hơn. Giữ nhịp đều và tránh các bánh xe nước.',
  },
];

export const PROLOGUE = [
  { who: 'Người kể', text: 'Ngày hè đầu tiên ở Vịnh Bọt Biển, mặt trời bỗng tắt ngấm.' },
  { who: 'Người kể', text: 'Một cơn lốc bong bóng đã làm vỡ Kính Mặt Trời trên đỉnh hải đăng. Các mảnh kính bay tứ tung.' },
  { who: 'Người kể', text: 'Không có Mặt Trời thì mùa hè không bao giờ quay lại. Hãy cùng nhau nhặt mảnh kính về nhé!' },
];

export function epilogueFor(totalStars) {
  if (totalStars >= 7) {
    return 'Mặt Trời bừng sáng rực rỡ! Cả Vịnh reo hò, và hà mã cùng thợ kính được tặng kem dừa miễn phí.';
  }
  if (totalStars >= 4) {
    return 'Mặt Trời trở lại, hơi nhoè một chút. Nhưng ai cũng nhớ công sức của nhau.';
  }
  return 'Mặt Trời về muộn, nhưng cả nhóm vẫn cùng đi hết chặng đường. Hẹn gặp lại mùa hè sau nhé!';
}
