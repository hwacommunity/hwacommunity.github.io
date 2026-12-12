/* 화커뮤니티 스토어 — 주문·결제 확인 서버 (Firebase Cloud Functions, 2세대)
 *
 * 왜 서버가 필요한가요?
 *   사이트는 GitHub Pages(정적 페이지)라 누구나 코드를 고칠 수 있어요. 그래서 금액을 브라우저 말만 믿고 받으면
 *   1,000원짜리 결제로 30,000원어치를 가져갈 수 있어요. 이 서버가 상품 문서로 금액을 다시 계산하고,
 *   결제대행사(토스페이먼츠)에 비밀 키로 승인을 요청해요. 비밀 키는 이 서버에만 있어요.
 *
 * 흐름
 *   1) prepareOrder  : 장바구니(상품 id·수량) + 받는 분 정보 → 금액 계산, orders/{orderId} 를 'pending' 으로 만들어요.
 *   2) 브라우저 결제위젯에서 결제 → order.html?paymentKey=…&orderId=…&amount=… 로 돌아와요.
 *   3) confirmPayment: 주문 금액과 돌아온 금액이 같은지 확인 → 토스페이먼츠 승인 API → 'paid', 재고 줄이기.
 *
 * 배포 전에 (docs/STORE-READY.md)
 *   - Firebase 요금제를 Blaze(종량제)로 바꿔야 Functions 를 쓸 수 있어요.
 *   - 비밀 키 등록:  firebase functions:secrets:set TOSS_SECRET_KEY
 *   - 아래 ALLOWED_ORIGINS, SHIPPING 값을 assets/store-config.js 와 맞춰요.
 */
const { onRequest } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const admin = require('firebase-admin');
const crypto = require('crypto');

admin.initializeApp();
const db = admin.firestore();
const TOSS_SECRET_KEY = defineSecret('TOSS_SECRET_KEY');

const REGION = 'asia-northeast3'; // 서울
const ALLOWED_ORIGINS = ['https://hwacommunity.github.io'];
const SHIPPING = { fee: 3000, freeOver: 30000 };
const MAX_QTY = 20, MAX_LINES = 30;

const opts = { region: REGION, cors: ALLOWED_ORIGINS, maxInstances: 5 };
const bad = (res, code, message) => res.status(code).json({ message });
const str = (v, max) => String(v ?? '').trim().slice(0, max);

/* 1) 주문서 만들기 */
exports.prepareOrder = onRequest(opts, async (req, res) => {
  if (req.method !== 'POST') return bad(res, 405, '잘못된 요청이에요.');
  const { items, buyer } = req.body || {};
  if (!Array.isArray(items) || !items.length || items.length > MAX_LINES) return bad(res, 400, '장바구니가 비어 있어요.');
  const b = {
    name: str(buyer && buyer.name, 30), phone: str(buyer && buyer.phone, 20), email: str(buyer && buyer.email, 80),
    zip: str(buyer && buyer.zip, 10), address: str(buyer && buyer.address, 120), address2: str(buyer && buyer.address2, 80), memo: str(buyer && buyer.memo, 100)
  };
  if (!b.name || !/^[0-9+\-\s]{9,20}$/.test(b.phone) || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.email) || !b.zip || !b.address) return bad(res, 400, '받는 분 정보를 다시 확인해 주세요.');

  // 같은 상품이 여러 줄이면 합쳐요
  const want = new Map();
  for (const it of items) {
    const id = str(it && it.id, 100), q = Math.floor(Number(it && it.qty));
    if (!id || !(q > 0)) return bad(res, 400, '수량을 다시 확인해 주세요.');
    want.set(id, Math.min(MAX_QTY, (want.get(id) || 0) + q));
  }
  const snaps = await db.getAll(...[...want.keys()].map(id => db.collection('products').doc(id)));
  const lines = [];
  for (const s of snaps) {
    const p = s.exists ? s.data() : null;
    if (!p || p.status !== 'on') return bad(res, 409, `지금 살 수 없는 작품이 있어요${p && p.title ? ` (${p.title})` : ''}.`);
    const qty = want.get(s.id), price = Math.round(Number(p.price));
    if (!(price > 0)) return bad(res, 409, `가격이 정해지지 않은 작품이 있어요 (${p.title}).`);
    if (typeof p.stock === 'number' && p.stock < qty) return bad(res, 409, `${p.title} 재고가 ${Math.max(0, p.stock)}개 남았어요.`);
    lines.push({ id: s.id, title: str(p.title, 80), artist: str(p.artist, 100), price, qty, share: Number(p.share) || 0 });
  }
  const subtotal = lines.reduce((a, l) => a + l.price * l.qty, 0);
  const shipping = subtotal >= SHIPPING.freeOver ? 0 : SHIPPING.fee;
  const amount = subtotal + shipping;
  const orderId = 'hwa-' + Date.now().toString(36) + '-' + crypto.randomBytes(6).toString('hex'); // 토스: 6~64자, 영문·숫자·-·_
  const first = lines[0].title, orderName = lines.length > 1 ? `${first} 외 ${lines.length - 1}건` : first;

  await db.collection('orders').doc(orderId).set({
    status: 'pending', orderName, items: lines, subtotal, shipping, amount, buyer: b,
    createdAt: admin.firestore.FieldValue.serverTimestamp()
  });
  res.json({ orderId, orderName, amount });
});

/* 3) 결제 승인 */
exports.confirmPayment = onRequest({ ...opts, secrets: [TOSS_SECRET_KEY] }, async (req, res) => {
  if (req.method !== 'POST') return bad(res, 405, '잘못된 요청이에요.');
  const paymentKey = str(req.body && req.body.paymentKey, 200), orderId = str(req.body && req.body.orderId, 64), amount = Number(req.body && req.body.amount);
  if (!paymentKey || !/^[A-Za-z0-9_-]{6,64}$/.test(orderId) || !(amount > 0)) return bad(res, 400, '결제 정보가 올바르지 않아요.');
  const ref = db.collection('orders').doc(orderId);
  const snap = await ref.get();
  if (!snap.exists) return bad(res, 404, '주문을 찾지 못했어요.');
  const order = snap.data();
  if (order.status === 'paid' && order.payment && order.payment.paymentKey === paymentKey) return res.json({ ok: true, amount: order.amount, receiptUrl: order.payment.receiptUrl || '' }); // 새로 고침
  if (order.status !== 'pending') return bad(res, 409, '이미 처리된 주문이에요.');
  if (order.amount !== amount) { await ref.update({ status: 'failed', failReason: 'amount_mismatch' }); return bad(res, 400, '결제 금액이 주문과 달라요. 결제는 승인하지 않았어요.'); }

  const auth = Buffer.from(TOSS_SECRET_KEY.value() + ':').toString('base64');
  const r = await fetch('https://api.tosspayments.com/v1/payments/confirm', {
    method: 'POST',
    headers: { Authorization: 'Basic ' + auth, 'Content-Type': 'application/json', 'Idempotency-Key': orderId },
    body: JSON.stringify({ paymentKey, orderId, amount })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    await ref.update({ status: 'failed', failReason: str(j.code, 60) });
    return bad(res, 400, j.message ? `결제를 승인하지 못했어요: ${j.message}` : '결제를 승인하지 못했어요.');
  }
  const receiptUrl = j.receipt && j.receipt.url || '';
  await db.runTransaction(async t => {
    const pRefs = order.items.map(i => db.collection('products').doc(i.id));
    const ps = await Promise.all(pRefs.map(p => t.get(p)));
    ps.forEach((p, k) => { const st = p.exists && p.data().stock; if (typeof st === 'number') t.update(pRefs[k], { stock: Math.max(0, st - order.items[k].qty) }); });
    t.update(ref, { status: 'paid', paidAt: admin.firestore.FieldValue.serverTimestamp(), payment: { paymentKey, method: str(j.method, 30), easyPay: str(j.easyPay && j.easyPay.provider, 30), approvedAt: str(j.approvedAt, 40), receiptUrl } });
  });
  res.json({ ok: true, amount, receiptUrl });
});
