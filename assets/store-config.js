/* 화커뮤니티 스토어 설정
 * 사업자등록 · 통신판매업 신고 · 결제대행사 심사가 끝난 뒤에 open 을 true 로 바꿔요.
 * open 이 false 인 동안에는 작품과 작가 이야기는 보이지만, 주문·결제 버튼은 '준비 중'으로 잠겨요.
 * 자세한 순서는 docs/STORE-READY.md 에 있어요.
 */
window.HWA_STORE = {
  open: false,

  /* 결제: 토스페이먼츠 결제위젯 (카드 · 카카오페이 · 네이버페이 · 토스페이 등, 심사 통과한 수단만 보여요) */
  clientKey: '',   // 토스페이먼츠 '클라이언트 키' (공개돼도 되는 값). 비밀 키는 절대 여기에 넣지 마세요.
  apiBase: '',     // 주문·결제 확인 서버 주소 (Cloud Functions 배포 후, 예: https://asia-northeast3-hwa-community.cloudfunctions.net)

  /* 배송비: 서버(functions/index.js)의 값과 똑같이 맞춰 주세요. 실제 금액은 서버가 다시 계산해요. */
  shippingFee: 3000,
  freeShippingOver: 30000,

  /* 판매자 정보: 전자상거래법상 사이트에 꼭 보여야 해요. 사업자등록증 · 통신판매업 신고증의 값을 그대로 넣어요. */
  seller: {
    name: '',          // 상호
    ceo: '',           // 대표자
    regNo: '',         // 사업자등록번호
    mailOrderNo: '',   // 통신판매업 신고번호
    address: '',       // 사업장 주소
    phone: '',         // 고객센터 전화
    email: 'hwacommunity@gmail.com'
  }
};
