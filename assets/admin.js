/* 화커뮤니티 관리자 페이지
 * 관리자: Firebase 콘솔의 Firestore에 admins/{내 UID} 문서가 있는 회원이에요.
 * 데이터 읽기·쓰기는 assets/hwa-auth.js 의 HWA.admin 을 써요.
 */
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const fmt = ms => { if (!ms) return ''; const d = new Date(ms); return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };

  /* 콘텐츠 종류별 입력 칸 */
  const AREAS = () => window.HWA_AREAS || ['마음건강', '관계·소통', '일상 회복', '동료 지원'];
  const SCHEMA = {
    notices: { label: '공지사항', page: 'notice.html', sort: 'date', fields: [
      ['badge', '분류', 'select', ['안내', '모임', '이벤트']], ['title', '제목', 'text', 1], ['date', '날짜', 'date', 1], ['body', '내용', 'textarea', 1]] },
    events: { label: '일정', page: 'schedule.html', sort: 'date', fields: [
      ['date', '날짜', 'date', 1], ['time', '시작 시각', 'time'], ['kind', '종류', 'select', ['웨비나', '소모임', '스터디', '기타']], ['title', '일정 이름', 'text', 1],
      ['place', '장소·방식 (예: Zoom, 안산시)', 'text'], ['url', '신청·안내 주소 (예: webinar.html)', 'text']] },
    webinars: { label: '웨비나', page: 'webinar.html', sort: 'date', fields: [
      ['title', '강의 이름', 'text', 1], ['sub', '한 줄 소개', 'text'], ['area', '주제 (웨비나·스터디 필터에 쓰여요)', 'select', () => [['', '정하지 않음'], ...AREAS()]], ['date', '날짜', 'date', 1], ['time', '시작 시각', 'time'],
      ['duration', '진행 시간(분)', 'number'], ['place', '진행 방식', 'text', 0, 'Zoom · 무료'], ['speaker', '발표자 (예: 이한빈 대표)', 'text'], ['closed', '신청 마감', 'check']] },
    courses: { label: '스터디', page: 'webinar.html#study', sort: 'title', fields: [
      ['area', '영역', 'select', AREAS], ['title', '과정 이름', 'text', 1], ['summary', '소개', 'textarea'], ['who', '대상', 'text'], ['when', '일정', 'text'], ['where', '방식·장소', 'text'],
      ['status', '상태', 'select', [['open', '모집 중'], ['soon', '예정'], ['closed', '마감']]], ['url', '신청 주소 (https://…)', 'text'], ['video', '유튜브 주소 (선택)', 'text'], ['thumb', '썸네일 이미지 주소 (선택)', 'text']] },
    magazine: { label: '매거진', page: 'magazine.html', sort: 'date', fields: [
      ['type', '종류', 'select', [['magazine', '화매거진'], ['news', '정신건강 소식']]], ['title', '제목', 'text', 1], ['summary', '소개', 'textarea'], ['date', '날짜', 'date', 1],
      ['source', '호수 또는 출처 (예: Vol.1, 보건복지부)', 'text'], ['url', '원문·PDF 주소', 'text'], ['cover', '표지 이미지 주소 (선택)', 'text']] },
    press: { label: '보도·영상', page: 'press.html', sort: 'date', fields: [
      ['type', '종류', 'select', [['article', '뉴스 기사'], ['video', '뉴스 영상'], ['docu', '다큐멘터리']]], ['title', '제목 (원문 그대로)', 'text', 1], ['source', '언론사·방송사', 'text', 1],
      ['date', '보도 날짜', 'date', 1], ['url', '원문 주소', 'text', 1], ['summary', '함께 보면 좋은 이유 (선택)', 'textarea'], ['image', '대표 이미지 주소 (사용 권한이 있는 것만)', 'text']] },
    /* 스토어: 작가는 활동명만 보여요. 공개 동의를 받은 작가만 사이트에 나와요 */
    artists: { label: '작가', page: 'store.html', sort: 'title', fields: [
      ['title', '활동명 (실명 대신 작가가 고른 이름)', 'text', 1], ['line', '한 줄 소개', 'text'], ['story', '작가 이야기 (작가가 함께 읽고 괜찮다고 한 내용만)', 'textarea'],
      ['image', '대표 그림 주소 (작품 그림을 써요 · 얼굴 사진은 피해요)', 'text'], ['order', '보이는 순서 (작을수록 앞)', 'number'],
      ['spotlight', '스토어 첫 화면 "작가 스포트라이트"에 보이기 (여럿이면 순서가 가장 앞인 한 명)', 'check'],
      ['consent', '작가 본인(필요하면 보호자)에게 공개 동의를 받았어요', 'check'], ['hidden', '사이트에서 숨기기', 'check']] },
    products: { label: '작품 · 상품', page: 'store.html', sort: 'title', fields: [
      ['title', '작품 · 상품 이름', 'text', 1], ['artist', '작가', 'select', () => [['', '정하지 않음'], ...(cache.artists || []).map(a => [a.id, a.title])]],
      ['kind', '종류', 'select', ['엽서', '포스터', '스티커', '굿즈', '세트', '기타']], ['price', '가격 (원)', 'number', 1], ['share', '작가 몫 (판매 수익의 %, 작품 페이지에 보여요)', 'number'],
      ['stock', '재고 (비우면 따지지 않아요)', 'number'], ['story', '작품 이야기', 'textarea'], ['image', '사진 주소', 'text', 1], ['image2', '추가 사진 주소 (선택)', 'text'],
      ['status', '판매 상태', 'select', [['ready', '준비 중 (보이지만 못 사요)'], ['on', '판매 중'], ['soldout', '품절'], ['off', '숨김']]], ['order', '보이는 순서 (작을수록 앞)', 'number'],
      ['isNew', '카드에 NEW 표시', 'check'], ['tags', '묶음 (쉼표로 나눠요 · 예: 선물하기 좋은, 엽서 세트 · 두 개 이상 모이면 첫 화면에 줄로 보여요)', 'text'],
      ['banner', '스토어 첫 화면 신작 배너에 올리기', 'check'], ['bannerCopy', '배너 문구 (한두 문장 · 비우면 작품 이야기 첫 문장)', 'text'],
      ['bannerImage', '배너용 넓은 그림 주소 (선택 · 비우면 사진)', 'text'], ['bannerFrom', '배너 시작일 (선택)', 'date'], ['bannerTo', '배너 마지막 날 (선택)', 'date']] },
    /* 상담실: 공개 동의를 받은 상담사만 사이트에 나와요 */
    counselors: { label: '상담사', page: 'counselors.html', sort: 'title', fields: [
      ['title', '이름 또는 활동명', 'text', 1], ['line', '한 줄 소개', 'text'], ['topics', '다루는 주제 (쉼표로 나눠요 · 예: 불안, 대인관계)', 'text'],
      ['story', '자세한 소개 (상담사가 함께 읽고 괜찮다고 한 내용만)', 'textarea'], ['image', '사진 주소 (선택 · 없으면 이름 첫 글자로 보여요)', 'text'],
      ['featured', '상담실 페이지에 대표로 보이기 (세 명까지 보여요)', 'check'], ['order', '보이는 순서 (작을수록 앞)', 'number'],
      ['consent', '상담사 본인에게 공개 동의를 받았어요', 'check'], ['hidden', '사이트에서 숨기기', 'check']] },
  };
  /* 왼쪽 메뉴: [그룹 이름, [[탭 키, 이름], …]] */
  const MENU = [
    ['운영', [['notices'], ['events'], ['webinars'], ['courses'], ['magazine'], ['press'], ['apply', '신청자']]],
    ['스토어', [['artists'], ['products'], ['orders', '주문']]],
    ['상담실', [['counselors']]],
    ['멤버', [['members', '회원 목록']]],
    ['가입기준 및 등급 설정', [['grades', '가입 기준 · 등급']]],
    ['게시판/글', [['board', '게시판 분류'], ['posts', '글 · 댓글 관리']]],
    ['통계', [['overview', '운영 현황'], ['insights', '방문 · 활동 통계'], ['stats', '숫자로 보는 화커뮤니티']]],
    ['문의/신고', [['alerts', '안전 알림'], ['inquiry', '문의함'], ['reports', '신고함']]],
  ];
  const TABS = MENU.flatMap(g => g[1]);
  const GRADE_KEYS = ['sprout', 'member', 'staff'];
  const GRADE_DEF = { sprout: '새싹', member: '멤버', staff: '운영진' };
  const GRADE_DESC = { sprout: '글 읽기 · 댓글', member: '글쓰기까지', staff: '글·댓글 가리기까지' };

  let H, tab = 'overview', cache = {}, gradeNames = { ...GRADE_DEF };
  const app = () => document.getElementById('ad-app');
  const toast = msg => { const t = document.getElementById('ad-toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), 2200); };
  const fail = e => { console.error(e); toast(e && e.code === 'permission-denied' ? '권한이 없어요. 보안 규칙이 게시됐는지 확인해 주세요.' : '저장하지 못했어요. 잠시 후 다시 해 주세요.'); };

  /* ── 문 앞: 로그인·권한 확인 ── */
  async function gate() {
    const box = app();
    if (!H.user) {
      box.innerHTML = `<div class="ad-gate"><h1 class="section-title">관리자 페이지</h1><p>관리자 계정으로 로그인해 주세요.</p><button class="ad-btn" type="button" id="ad-login">로그인</button></div>`;
      document.getElementById('ad-login').onclick = () => window.hwaOpenAuth && window.hwaOpenAuth('login');
      return;
    }
    box.innerHTML = '<p class="ad-loading">권한을 확인하고 있어요…</p>';
    if (!(await H.isAdmin())) {
      box.innerHTML = `<div class="ad-gate"><h1 class="section-title">관리자 권한이 없어요</h1>
        <p><b>${esc(H.user.nickname)}</b> 계정에는 아직 관리자 권한이 없어요. 대표 관리자가 아래 순서로 권한을 줄 수 있어요.</p>
        <ol class="ad-steps"><li>Firebase 콘솔 → Firestore Database → 데이터</li><li><b>admins</b> 컬렉션에 문서를 하나 만들고, 문서 ID에 아래 UID를 넣어요 (필드는 아무거나, 예: name)</li><li>이 페이지를 새로 고쳐요</li></ol>
        <div class="ad-uid"><code id="ad-uid">${esc(H.user.uid)}</code><button class="ad-btn ghost" type="button" id="ad-uid-copy">UID 복사</button></div></div>`;
      document.getElementById('ad-uid-copy').onclick = () => navigator.clipboard && navigator.clipboard.writeText(H.user.uid).then(() => toast('복사했어요'));
      return;
    }
    shell();
  }

  /* ── 뼈대: 왼쪽 메뉴 + 오른쪽 내용 ── */
  function shell() {
    const COUNTED = ['apply', 'inquiry', 'reports', 'alerts'];
    const item = ([k, l]) => `<li><a href="#${k}" data-tab="${k}">${esc(l || SCHEMA[k].label)}${COUNTED.includes(k) ? ` <span class="ad-count" id="ad-n-${k}"></span>` : ''}</a></li>`;
    app().innerHTML = `<div class="tb-wrap ad-wrap">
      <aside class="tb-side" aria-label="관리 메뉴">
        ${MENU.map(([g, items]) => `<p class="tb-side-h">${esc(g)}</p><ul>${items.map(item).join('')}</ul>`).join('')}
      </aside>
      <div class="tb-body"><div id="ad-panel"></div></div></div>
      ${H.mode !== 'firebase' ? '<p class="ad-demo">체험 모드예요. Firebase에 연결되지 않아 이 브라우저에만 저장돼요.</p>' : ''}`;
    app().querySelectorAll('[data-tab]').forEach(a => a.onclick = e => { e.preventDefault(); go(a.dataset.tab); });
    const h = location.hash.slice(1); go(TABS.some(t => t[0] === h) ? h : tab);
    H.admin.inquiries().then(badge).catch(() => {});
    H.admin.reports().then(rbadge).catch(() => {});
    H.admin.alerts().then(abadge).catch(() => {});
    H.loadGrades().then(g => { gradeNames = g; }).catch(() => {});
  }
  /* 메뉴 옆 숫자: 처리하지 않은 건수 */
  const setN = (k, n) => { const el = document.getElementById('ad-n-' + k); if (el) el.textContent = n || ''; };
  function badge(list) {
    const open = list.filter(x => x.status !== 'done');
    setN('apply', open.filter(x => x.type !== '문의').length);
    setN('inquiry', open.filter(x => x.type === '문의').length);
  }
  function rbadge(list) { setN('reports', list.filter(x => x.status !== 'done').length); }
  function abadge(list) { setN('alerts', list.filter(x => x.status !== 'done').length); }
  const VIEWS = { apply: () => inbox('apply'), inquiry: () => inbox('inquiry'), members: () => members(), grades: () => grades(), board: () => board(), posts: () => posts(), overview: () => overview(), insights: () => insights(), stats: () => stats(), reports: () => reports(), orders: () => orders(), alerts: () => alerts() };
  function go(k) {
    tab = k; history.replaceState(null, '', '#' + k);
    app().querySelectorAll('[data-tab]').forEach(a => a.classList.toggle('on', a.dataset.tab === k));
    panel().onclick = null;
    if (SCHEMA[k]) content(k); else VIEWS[k]();
  }
  const head = (title, link, linkText) => `<div class="ad-head"><h1 class="section-title">${esc(title)}</h1>${link ? `<a class="ad-link" href="${link}" target="_blank" rel="noopener">${linkText || '사이트에서 보기'} ↗</a>` : ''}</div>`;
  const loadingHTML = '<p class="ad-loading">불러오는 중…</p>';
  const indexHelp = e => {
    const m = String(e && e.message || '').match(/https:\/\/console\.firebase\.google\.com\S+/);
    return m ? `<p class="ad-err">이 목록을 보려면 Firestore 색인이 한 번 필요해요. <a href="${esc(m[0])}" target="_blank" rel="noopener">여기를 눌러 색인 만들기 ↗</a> (몇 분 뒤 다시 열어 주세요)</p>` : `<p class="ad-err">불러오지 못했어요. ${esc(H.message ? H.message(e)[1] : '')}</p>`;
  };
  const panel = () => document.getElementById('ad-panel');

  /* ── 콘텐츠 목록 ── */
  async function content(k) {
    const S = SCHEMA[k];
    panel().innerHTML = `<div class="ad-head"><h1 class="section-title">${esc(S.label)}</h1><a class="ad-link" href="${S.page}" target="_blank" rel="noopener">사이트에서 보기 ↗</a></div><p class="ad-loading">불러오는 중…</p>`;
    let items;
    try { items = await H.admin.list(k); } catch (e) { fail(e); return; }
    cache[k] = items;
    if (k === 'products') { try { cache.artists = await H.admin.list('artists'); } catch (e) { cache.artists = cache.artists || []; } }
    const by = S.sort;
    items.sort((a, b) => by === 'date' ? String(b.date || '').localeCompare(String(a.date || '')) : String(a[by] || '').localeCompare(String(b[by] || '')));
    const sub = x => [x.date, x.badge || x.kind || x.type || x.area || '', x.speaker || x.source || x.place || ''].filter(Boolean).map(esc).join(' · ');
    panel().querySelector('.ad-loading').outerHTML = `<div class="ad-bar"><span>${items.length}개</span>${items.length ? '<button class="ad-btn ghost danger" type="button" id="ad-del-all">모두 지우기</button>' : ''}<button class="ad-btn" type="button" id="ad-new-item">새로 만들기</button></div>
      ${items.length ? `<ul class="ad-list">${items.map(x => `<li><div><b>${esc(x.title)}</b><small>${sub(x)}</small></div>
        <span class="ad-acts"><button type="button" class="ad-btn ghost sm" data-edit="${esc(x.id)}">고치기</button><button type="button" class="ad-btn ghost sm danger" data-del="${esc(x.id)}">지우기</button></span></li>`).join('')}</ul>`
        : '<p class="ad-empty">아직 없어요. 새로 만들어 보세요.</p>'}`;
    document.getElementById('ad-new-item').onclick = () => form(k, null);
    const da = document.getElementById('ad-del-all');
    if (da) da.onclick = async () => {
      if (!confirm(`${S.label} ${items.length}개를 모두 지울까요? 사이트에서도 바로 사라지고 되돌릴 수 없어요.`)) return;
      da.disabled = true;
      try { await H.admin.removeAll(k); toast('모두 지웠어요'); content(k); } catch (e) { fail(e); da.disabled = false; }
    };
    panel().querySelectorAll('[data-edit]').forEach(b => b.onclick = () => form(k, items.find(x => x.id === b.dataset.edit)));
    panel().querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      const x = items.find(x => x.id === b.dataset.del);
      if (!confirm(`'${x.title}'을(를) 지울까요? 사이트에서도 바로 사라져요.`)) return;
      try { await H.admin.remove(k, x.id); toast('지웠어요'); content(k); } catch (e) { fail(e); }
    });
  }

  /* ── 시작 시각: 오전/오후 · 시 · 분(5분 단위) 휠. 값은 숨긴 칸에 "14:00" 꼴로 들어가요 ── */
  function timeWheel(box) {
    const inp = document.getElementById(box.dataset.time), out = document.getElementById(inp.id + '-out'), clr = box.parentNode.querySelector('.ad-time-clear');
    const pad = n => String(n).padStart(2, '0');
    const m = /^(\d{1,2}):(\d{2})$/.exec(inp.value.trim()), h0 = m ? +m[1] % 24 : 14, mi0 = m ? Math.round(+m[2] / 5) * 5 % 60 : 0;
    const say = (h, mi) => `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시${mi ? ' ' + mi + '분' : ''}`;
    const toV = v => { const h = (+v.h % 12) + (v.ap === 'pm' ? 12 : 0); return pad(h) + ':' + v.m; };
    const show = () => {
      const on = /^\d\d:\d\d$/.test(inp.value);
      box.classList.toggle('is-off', !inp.value);
      out.textContent = !inp.value ? '정하지 않음 · 휠을 돌리면 정해져요' : on ? say(+inp.value.slice(0, 2), +inp.value.slice(3)) : `지금 값: ${inp.value} · 휠을 돌리면 바뀌어요`;
      clr.hidden = !inp.value;
    };
    const wh = window.hwaWheel(box, {
      label: '시작 시각', angle: 22,
      columns: [
        { id: 'ap', label: '오전 또는 오후', options: [{ value: 'am', label: '오전' }, { value: 'pm', label: '오후' }], w: '3.6rem' },
        { id: 'h', label: '시', loop: true, w: '3.2rem', options: Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) })) },
        { id: 'm', label: '분', loop: true, w: '3.2rem', options: Array.from({ length: 12 }, (_, i) => ({ value: pad(i * 5), label: pad(i * 5) })) }],
      value: { ap: h0 < 12 ? 'am' : 'pm', h: String(h0 % 12 || 12), m: pad(mi0) },
      onChange: v => { inp.value = toV(v); show(); }
    });
    box.setAttribute('aria-labelledby', inp.id + '-lab');
    // 비워 둔 상태에서 휠을 건드리면 지금 보이는 시각으로 정해요(같은 값을 고르면 onChange가 안 와서)
    const touch = () => { if (!/^\d\d:\d\d$/.test(inp.value)) { inp.value = toV(wh.get()); show(); } };
    box.addEventListener('pointerdown', touch); box.addEventListener('wheel', touch, { passive: true });
    box.addEventListener('keydown', e => { if (/^(Arrow|Page|Home|End)/.test(e.key)) touch(); });
    clr.onclick = () => { inp.value = ''; show(); };
    show();
  }

  /* ── 스토어 주문: 결제 서버가 만든 주문을 보고, 보낸 뒤 송장 번호를 적어요 (환불은 결제대행사 관리자 화면에서) ── */
  async function orders() {
    panel().innerHTML = head('주문', 'store.html', '스토어 보기') + loadingHTML;
    let list;
    try { list = await H.admin.list('orders'); } catch (e) { panel().querySelector('.ad-loading').outerHTML = indexHelp(e); return; }
    const ST = { pending: '결제 전', paid: '결제 완료', shipped: '보냄', done: '끝남', failed: '결제 실패', canceled: '취소' };
    const ms = v => v && v.toMillis ? v.toMillis() : (v && v.seconds ? v.seconds * 1000 : v);
    list = list.filter(o => o.status !== 'pending' && o.status !== 'failed').sort((a, b) => (ms(b.createdAt) || 0) - (ms(a.createdAt) || 0));
    const won = n => (Number(n) || 0).toLocaleString('ko-KR') + '원';
    panel().querySelector('.ad-loading').outerHTML = list.length ? `<ul class="ad-list">${list.map(o => `<li><div>
        <b>${esc(o.orderName || o.id)} · ${won(o.amount)}</b>
        <small>${esc(fmt(ms(o.createdAt)))} · ${esc(ST[o.status] || o.status)} · ${esc(o.buyer && o.buyer.name || '')}${o.tracking ? ' · 송장 ' + esc(o.tracking) : ''}</small>
        <small>${(o.items || []).map(i => `${esc(i.title)} ×${esc(i.qty)}`).join(', ')}</small>
        ${o.status === 'paid' ? `<small>${esc([o.buyer && o.buyer.zip, o.buyer && o.buyer.address, o.buyer && o.buyer.address2].filter(Boolean).join(' '))} · ${esc(o.buyer && o.buyer.phone || '')}${o.buyer && o.buyer.memo ? ' · ' + esc(o.buyer.memo) : ''}</small>` : ''}
      </div><span class="ad-acts">${o.status === 'paid' ? `<button type="button" class="ad-btn ghost sm" data-ship="${esc(o.id)}">보냄 표시</button>` : ''}${o.status === 'shipped' ? `<button type="button" class="ad-btn ghost sm" data-done="${esc(o.id)}">끝남 표시</button>` : ''}</span></li>`).join('')}</ul>
      <p class="ad-note">환불 · 취소는 결제대행사 관리자 화면에서 한 뒤, 이곳 상태가 바뀌었는지 확인해 주세요.</p>`
      : '<p class="ad-empty">아직 들어온 주문이 없어요.</p>';
    panel().querySelectorAll('[data-ship]').forEach(b => b.onclick = async () => {
      const t = prompt('송장 번호를 적어 주세요 (택배사 이름도 함께, 예: CJ 1234567890)');
      if (t === null) return;
      try { await H.admin.update('orders', b.dataset.ship, { status: 'shipped', tracking: t.trim().slice(0, 60) }); toast('보냄으로 바꿨어요'); orders(); } catch (e) { fail(e); }
    });
    panel().querySelectorAll('[data-done]').forEach(b => b.onclick = async () => {
      try { await H.admin.update('orders', b.dataset.done, { status: 'done' }); toast('끝남으로 바꿨어요'); orders(); } catch (e) { fail(e); }
    });
  }

  /* ── 쓰기·고치기 창 ── */
  function form(k, item) {
    const S = SCHEMA[k], dlg = document.getElementById('ad-dlg');
    const opts = o => (typeof o === 'function' ? o() : o).map(v => Array.isArray(v) ? v : [v, v]);
    const field = f => {
      const [name, label, type] = f, sel = type === 'select', req = sel ? 0 : f[3], def = f[4];
      const v = item ? item[name] : (sel ? undefined : def), id = 'ad-f-' + name, r = req ? ' required' : '';
      if (type === 'textarea') return `<label class="ad-f" for="${id}"><span>${esc(label)}</span><textarea id="${id}" name="${name}" rows="${name === 'body' ? 10 : 4}"${r}>${esc(v)}</textarea></label>`;
      if (sel) return `<label class="ad-f" for="${id}"><span>${esc(label)}</span><select id="${id}" name="${name}">${opts(f[3]).map(([val, t]) => `<option value="${esc(val)}"${String(v) === String(val) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
      if (type === 'time') return `<div class="ad-f"><span id="${id}-lab">${esc(label)}</span><input type="hidden" id="${id}" name="${name}" value="${esc(v)}"><div class="wp wp-ad" data-time="${id}"></div><div class="ad-time-row"><output id="${id}-out" aria-live="polite"></output><button type="button" class="ad-time-clear">시각 비우기</button></div></div>`;
      if (type === 'check') return `<label class="ad-f ad-check"><input type="checkbox" name="${name}"${v ? ' checked' : ''}><span>${esc(label)}</span></label>`;
      return `<label class="ad-f" for="${id}"><span>${esc(label)}</span><input id="${id}" name="${name}" type="${type === 'number' ? 'number' : type === 'date' ? 'date' : 'text'}" value="${esc(v)}"${r}></label>`;
    };
    dlg.innerHTML = `<form method="dialog" class="ad-form"><h2>${esc(S.label)} ${item ? '고치기' : '새로 만들기'}</h2>${S.fields.map(field).join('')}
      <div class="ad-form-btns"><button type="button" class="ad-btn ghost" value="cancel" id="ad-cancel">취소</button><button class="ad-btn" type="submit">저장</button></div></form>`;
    dlg.querySelector('#ad-cancel').onclick = () => dlg.close();
    dlg.querySelectorAll('[data-time]').forEach(timeWheel);
    dlg.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      const f = e.target, data = {};
      S.fields.forEach(([name, , type]) => {
        const el = f.elements[name];
        if (type === 'check') data[name] = el.checked;
        else if (type === 'number') { if (el.value !== '') data[name] = Number(el.value); }
        else { const v = el.value.trim(); if (v) data[name] = v; }
      });
      const btn = f.querySelector('[type=submit]'); btn.disabled = true;
      try { await H.admin.save(k, item && item.id, data); dlg.close(); toast('저장했어요. 사이트에 바로 반영돼요'); content(k); }
      catch (err) { fail(err); btn.disabled = false; }
    };
    dlg.showModal();
  }

  /* ── 숫자로 보는 화커뮤니티 (소개 페이지 아래) ── */
  const lines = t => String(t || '').split('\n').map(l => l.trim()).filter(Boolean);
  const cells = l => l.split('|').map(x => x.trim());
  async function stats() {
    panel().innerHTML = '<div class="ad-head"><h1 class="section-title">숫자로 보는 화커뮤니티</h1><a class="ad-link" href="about.html#mb-stats" target="_blank" rel="noopener">사이트에서 보기 ↗</a></div><p class="ad-loading">불러오는 중…</p>';
    let d;
    try { d = (await H.loadStats()) || {}; } catch (e) { fail(e); return; }
    const tilesTxt = (d.tiles || []).map(t => [t.label, t.value, t.unit || '', t.note || ''].join(' | ').replace(/( \| )+$/, '')).join('\n');
    const chartsTxt = (d.charts || []).map(c => [`# ${c.title}${c.unit ? ' | ' + c.unit : ''}`, ...(c.items || []).map(i => `${i.label} | ${i.value}`)].join('\n')).join('\n\n');
    panel().querySelector('.ad-loading').outerHTML = `<p class="ad-note">실제로 집계한 숫자만 넣어 주세요. 비워 두면 소개 페이지에 이 영역이 나오지 않아요.</p>
      <form class="ad-form ad-stats" id="ad-stats">
        <label class="ad-f"><span>기준 날짜 (예: 2026.11.30)</span><input name="asOf" value="${esc(d.asOf)}"></label>
        <label class="ad-f"><span>집계 방법 한 줄</span><input name="source" value="${esc(d.source)}"></label>
        <label class="ad-f"><span>숫자 카드 — 한 줄에 하나씩: 이름 | 숫자 | 단위 | 짧은 설명(선택)</span><textarea name="tiles" rows="6">${esc(tilesTxt)}</textarea></label>
        <label class="ad-f"><span>비율 막대 — '# 그래프 제목 | 단위'로 시작하고, 아래에 한 줄씩: 항목 | 숫자 (퍼센트는 자동 계산)</span><textarea name="charts" rows="10">${esc(chartsTxt)}</textarea></label>
        <p class="ad-err" id="ad-stats-err" hidden></p>
        <div class="ad-form-btns"><button class="ad-btn" type="submit">저장</button></div>
      </form>`;
    document.getElementById('ad-stats').onsubmit = async e => {
      e.preventDefault();
      const f = e.target, err = document.getElementById('ad-stats-err'), bad = [];
      const num = v => (v === undefined || v === '') ? NaN : Number(String(v).replace(/,/g, ''));
      const tiles = lines(f.tiles.value).map(l => { const [label, v, unit, note] = cells(l), value = num(v);
        if (!label || !isFinite(value)) { bad.push(l); return null; } return { label, value, unit: unit || '', note: note || '' }; }).filter(Boolean);
      const charts = [];
      lines(f.charts.value).forEach(l => {
        if (l.startsWith('#')) { const [title, unit] = cells(l.slice(1)); charts.push({ title, unit: unit || '', items: [] }); return; }
        const [label, v] = cells(l), value = num(v);
        if (!charts.length || !label || !isFinite(value)) { bad.push(l); return; }
        charts[charts.length - 1].items.push({ label, value });
      });
      if (bad.length) { err.hidden = false; err.textContent = '형식을 확인해 주세요: ' + bad.join(' / '); return; }
      err.hidden = true;
      const btn = f.querySelector('[type=submit]'); btn.disabled = true;
      try { await H.admin.saveStats({ asOf: f.asOf.value.trim(), source: f.source.value.trim(), tiles, charts: charts.filter(c => c.title && c.items.length) }); toast('저장했어요. 사이트에 바로 반영돼요'); }
      catch (x) { fail(x); } finally { btn.disabled = false; }
    };
  }

  /* ── 접수함 ── */
  async function inbox(kind) {
    const apply = kind === 'apply', title = apply ? '신청자' : '문의함';
    panel().innerHTML = head(title) + loadingHTML;
    let all;
    try { all = await H.admin.inquiries(); } catch (e) { fail(e); return; }
    badge(all);
    let list = all.filter(x => apply ? x.type !== '문의' : x.type === '문의');
    let f = 'all', st = 'new';
    const draw = () => {
      const show = list.filter(x => (f === 'all' || x.type === f) && (st === 'all' || (st === 'new' ? x.status !== 'done' : x.status === 'done')));
      const chip = (v, t, cur, key) => `<button type="button" class="ad-chip${cur === v ? ' on' : ''}" data-${key}="${v}">${t}</button>`;
      panel().innerHTML = `${head(title)}
        <p class="ad-note">${apply ? '소모임 참가 신청과 웨비나 신청으로 들어온 내용이에요.' : '문의 페이지로 들어온 내용이에요.'} 개인정보처리방침에 따라 처리가 끝나면 1년 안에 지워 주세요.</p>
        <div class="ad-chips">${apply ? `${chip('all', '전체', f, 'f')}${chip('소모임', '소모임', f, 'f')}${chip('웨비나', '웨비나', f, 'f')}<span class="ad-sep"></span>` : ''}${chip('new', '새 접수', st, 's')}${chip('done', '처리 완료', st, 's')}${chip('all', '모두', st, 's')}</div>
        ${show.length ? `<ul class="ad-inq">${show.map(x => `<li class="${x.status === 'done' ? 'done' : ''}">
          <div class="ad-inq-top"><span class="ad-tag">${esc(x.type)}</span>${x.target ? `<b>${esc(x.target)}</b>` : ''}<small>${fmt(x.createdAt)}</small></div>
          <dl><dt>이름</dt><dd>${esc(x.name)}</dd>${x.contact ? `<dt>연락처</dt><dd>${esc(x.contact)}</dd>` : ''}${x.email ? `<dt>이메일</dt><dd>${esc(x.email)}</dd>` : ''}</dl>
          ${x.message ? `<p>${esc(x.message).replace(/\n/g, '<br>')}</p>` : ''}
          <div class="ad-acts"><button type="button" class="ad-btn ghost sm" data-done="${esc(x.id)}">${x.status === 'done' ? '새 접수로 되돌리기' : '처리 완료'}</button><button type="button" class="ad-btn ghost sm danger" data-del="${esc(x.id)}">지우기</button></div></li>`).join('')}</ul>`
          : '<p class="ad-empty">해당하는 접수가 없어요.</p>'}`;
      panel().querySelectorAll('[data-f]').forEach(b => b.onclick = () => { f = b.dataset.f; draw(); });
      panel().querySelectorAll('[data-s]').forEach(b => b.onclick = () => { st = b.dataset.s; draw(); });
      panel().querySelectorAll('[data-done]').forEach(b => b.onclick = async () => {
        const x = list.find(x => x.id === b.dataset.done), next = x.status === 'done' ? 'new' : 'done';
        try { await H.admin.setInquiryStatus(x.id, next); x.status = next; draw(); badge(all); } catch (e) { fail(e); }
      });
      panel().querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
        if (!confirm('이 접수를 지울까요? 되돌릴 수 없어요.')) return;
        try { await H.admin.deleteInquiry(b.dataset.del); list = list.filter(x => x.id !== b.dataset.del); all = all.filter(x => x.id !== b.dataset.del); draw(); badge(all); toast('지웠어요'); } catch (e) { fail(e); }
      });
    };
    draw();
  }

  /* ── 커뮤니티 글 관리 ── */
  async function posts() {
    panel().innerHTML = head('글 · 댓글 관리', 'community.html', '커뮤니티 보기') + loadingHTML;
    let list;
    try { list = await H.listPosts(); } catch (e) { fail(e); return; }
    list.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
    panel().querySelector('.ad-loading').outerHTML = `<p class="ad-note">최근 글 100개예요. <b>공지로 고정</b>한 글은 커뮤니티 맨 위에 나와요. <b>가리기</b>는 회원에게 '가려진 글'로만 보이게 해요. 지운 글과 댓글은 되돌릴 수 없어요.</p>
      ${list.length ? `<ul class="ad-posts">${list.map(p => `<li data-id="${esc(p.id)}" class="${p.hidden ? 'is-hidden' : ''}"><div class="ad-inq-top">${p.pinned ? '<span class="ad-tag pin">공지</span>' : ''}${p.hidden ? '<span class="ad-tag mute">가림</span>' : ''}<span class="ad-tag">${esc(p.category)}</span><b>${esc(p.title || '(제목 없음)')}</b><small>${esc(p.nickname)} · ${fmt(p.createdAt)}</small></div>
        <p>${esc(p.body).slice(0, 400).replace(/\n/g, '<br>')}</p>
        <div class="ad-acts"><button type="button" class="ad-btn ghost sm" data-cm="${esc(p.id)}">댓글 ${p.commentCount || 0}개 보기</button><button type="button" class="ad-btn ghost sm" data-pin="${esc(p.id)}">${p.pinned ? '고정 풀기' : '공지로 고정'}</button><button type="button" class="ad-btn ghost sm" data-hide="${esc(p.id)}">${p.hidden ? '다시 보이기' : '가리기'}</button><button type="button" class="ad-btn ghost sm danger" data-delp="${esc(p.id)}">글 지우기</button></div><ul class="ad-cms"></ul></li>`).join('')}</ul>` : '<p class="ad-empty">아직 글이 없어요.</p>'}`;
    panel().querySelectorAll('[data-pin]').forEach(b => b.onclick = async () => {
      const p = list.find(x => x.id === b.dataset.pin);
      try { await H.admin.setPinned(p.id, !p.pinned); toast(p.pinned ? '고정을 풀었어요' : '공지로 고정했어요'); posts(); } catch (e) { fail(e); }
    });
    panel().querySelectorAll('[data-hide]').forEach(b => b.onclick = async () => {
      const p = list.find(x => x.id === b.dataset.hide);
      try { await H.setHidden(p.id, '', !p.hidden); toast(p.hidden ? '다시 보이게 했어요' : '가렸어요'); posts(); } catch (e) { fail(e); }
    });
    panel().querySelectorAll('[data-delp]').forEach(b => b.onclick = async () => {
      if (!confirm('이 글과 달린 댓글을 모두 지울까요?')) return;
      try { await H.admin.deletePost(b.dataset.delp); b.closest('li').remove(); toast('지웠어요'); } catch (e) { fail(e); }
    });
    panel().querySelectorAll('[data-cm]').forEach(b => b.onclick = async () => {
      const id = b.dataset.cm, ul = b.closest('li').querySelector('.ad-cms');
      let cs; try { cs = await H.listComments(id); } catch (e) { fail(e); return; }
      ul.innerHTML = cs.length ? cs.map(c => `<li class="${c.hidden ? 'is-hidden' : ''}"><span><b>${esc(c.nickname)}</b> ${esc(c.body)}</span><span class="ad-acts"><button type="button" class="ad-btn ghost sm" data-hidec="${esc(c.id)}" data-h="${c.hidden ? 1 : ''}">${c.hidden ? '다시 보이기' : '가리기'}</button><button type="button" class="ad-btn ghost sm danger" data-delc="${esc(c.id)}">지우기</button></span></li>`).join('') : '<li class="ad-empty">댓글이 없어요.</li>';
      ul.querySelectorAll('[data-hidec]').forEach(x => x.onclick = async () => {
        try { await H.setHidden(id, x.dataset.hidec, !x.dataset.h); b.onclick(); } catch (e) { fail(e); }
      });
      ul.querySelectorAll('[data-delc]').forEach(x => x.onclick = async () => {
        if (!confirm('이 댓글을 지울까요?')) return;
        try { await H.admin.deleteComment(id, x.dataset.delc); x.closest('li').remove(); toast('지웠어요'); } catch (e) { fail(e); }
      });
    });
  }

  /* 회원 닉네임 사전 (uid → 닉네임) */
  let nickCache = null;
  async function nicks() {
    if (!nickCache) { const ps = await H.admin.profiles(); nickCache = {}; ps.forEach(p => { nickCache[p.uid] = p.nickname; }); }
    return nickCache;
  }
  const gname = g => esc(gradeNames[g] || GRADE_DEF[g] || g);
  const gradeSel = (cur, attr) => `<select class="ad-sel" ${attr}>${GRADE_KEYS.map(g => `<option value="${g}"${g === cur ? ' selected' : ''}>${gname(g)}</option>`).join('')}</select>`;

  /* ── 멤버: 회원 목록 ── */
  async function members() {
    panel().innerHTML = head('회원 목록') + loadingHTML;
    let ps, ms;
    try { [ps, ms] = await Promise.all([H.admin.profiles(), H.admin.members()]); } catch (e) { fail(e); return; }
    nickCache = {}; ps.forEach(p => { nickCache[p.uid] = p.nickname; });
    const rows = ps.map(p => ({ ...p, grade: (ms[p.uid] && ms[p.uid].grade) || 'sprout', suspended: !!(ms[p.uid] && ms[p.uid].suspended) }))
      .sort((a, b) => String(a.nickname || '').localeCompare(String(b.nickname || ''), 'ko'));
    let q = '', gf = 'all';
    panel().querySelector('.ad-loading').outerHTML = `<p class="ad-note">가입하면 바로 '${gname('sprout')}' 등급이에요. 등급과 활동 정지는 바꾸는 즉시 적용돼요.</p>
      <div class="ad-bar ad-search"><input type="search" id="ad-q" placeholder="닉네임 검색" aria-label="닉네임 검색"><span class="ad-chips" id="ad-gf"></span><span id="ad-mcount"></span></div>
      <ul class="ad-members" id="ad-mlist"></ul>`;
    const draw = () => {
      const show = rows.filter(r => (!q || String(r.nickname || '').toLowerCase().includes(q)) && (gf === 'all' || (gf === 'suspended' ? r.suspended : r.grade === gf)));
      document.getElementById('ad-gf').innerHTML = [['all', '전체'], ...GRADE_KEYS.map(g => [g, gradeNames[g] || GRADE_DEF[g]]), ['suspended', '활동 정지']]
        .map(([v, t]) => `<button type="button" class="ad-chip${gf === v ? ' on' : ''}" data-gf="${v}">${esc(t)}</button>`).join('');
      document.getElementById('ad-mcount').textContent = `${show.length}명`;
      document.getElementById('ad-mlist').innerHTML = show.length ? show.map(r => `<li data-uid="${esc(r.uid)}" class="${r.suspended ? 'is-susp' : ''}">
        <div class="ad-m-who"><b>${esc(r.nickname || '(닉네임 없음)')}</b>${r.suspended ? '<span class="ad-tag warn">활동 정지</span>' : ''}<small>${r.createdAt ? '가입 ' + fmt(r.createdAt).slice(0, 10) : ''}</small></div>
        <span class="ad-acts">${gradeSel(r.grade, 'data-grade')}
          <button type="button" class="ad-btn ghost sm${r.suspended ? '' : ' danger'}" data-susp>${r.suspended ? '정지 해제' : '활동 정지'}</button>
          <button type="button" class="ad-btn ghost sm" data-more>메모 · 활동</button></span></li>`).join('') : '<li class="ad-empty">해당하는 회원이 없어요.</li>';
      document.querySelectorAll('[data-gf]').forEach(b => b.onclick = () => { gf = b.dataset.gf; draw(); });
    };
    const rowOf = el => rows.find(r => r.uid === el.closest('[data-uid]').dataset.uid);
    const save = async (r, next) => {
      try { await H.admin.setMember(r.uid, { grade: next.grade, suspended: next.suspended }); Object.assign(r, next); toast('바꿨어요'); } catch (e) { fail(e); }
      draw();
    };
    const list = document.getElementById('ad-mlist');
    list.addEventListener('change', e => { const s = e.target.closest('[data-grade]'); if (s) { const r = rowOf(s); save(r, { grade: s.value, suspended: r.suspended }); } });
    list.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const r = rowOf(b);
      if (b.hasAttribute('data-susp')) {
        if (!r.suspended && !confirm(`'${r.nickname}' 님의 활동을 정지할까요? 글·댓글·신고를 할 수 없게 돼요.`)) return;
        save(r, { grade: r.grade, suspended: !r.suspended });
      }
      if (b.hasAttribute('data-more')) memberDetail(r);
    });
    document.getElementById('ad-q').oninput = e => { q = e.target.value.trim().toLowerCase(); draw(); };
    draw();
  }

  /* 본인 확인 정보: 누르면 그때 불러와요 (안전·연락이 필요할 때만 열어 주세요) */
  const tel = d => { const x = String(d || '').replace(/\D/g, '').replace(/^82/, '0'); return x; };
  const phoneTxt = d => window.hwaPhoneFmt ? window.hwaPhoneFmt(d) : esc(d);
  async function showContact(box, uid) {
    box.innerHTML = loadingHTML;
    try {
      const p = await H.admin.privateOf(uid);
      if (!p) { box.innerHTML = '<p class="ad-empty">아직 본인 확인을 하지 않은 회원이에요.</p>'; return; }
      const em = p.emergency;
      box.innerHTML = `<dl class="ad-cdl">
        <div><dt>실명</dt><dd>${esc(p.realName)}</dd></div>
        <div><dt>휴대폰</dt><dd><a href="tel:${esc(tel(p.phone))}">${esc(phoneTxt(p.phone))}</a> <small>${p.phoneVerified ? '문자 인증' : '인증 안 함'}</small></dd></div>
        <div><dt>비상연락처</dt><dd>${em ? `${esc(em.name || '')}${em.relation ? ` (${esc(em.relation)})` : ''} <a href="tel:${esc(tel(em.phone))}">${esc(phoneTxt(em.phone))}</a>` : '<span class="ad-mute">없음</span>'}</dd></div>
        <div><dt>사는 지역</dt><dd>${p.region ? esc(p.region) : '<span class="ad-mute">없음</span>'}</dd></div>
        <div><dt>안전 알림</dt><dd>${p.crisisConsent === true ? '동의' : '<span class="ad-mute">동의 안 함</span>'}</dd></div>
        <div><dt>동의</dt><dd>${fmt(p.consentAt)} · ${esc(p.consentVer || '')}</dd></div></dl>`;
    } catch (e) { fail(e); box.innerHTML = '<p class="ad-empty">불러오지 못했어요.</p>'; }
  }

  /* ── 안전 알림: 위기 신호가 있는 글·댓글 ── */
  async function alerts() {
    panel().innerHTML = head('안전 알림', 'help.html', '도움 받을 곳') + loadingHTML;
    let list, N;
    try { [list, N] = await Promise.all([H.admin.alerts(), nicks()]); } catch (e) { fail(e); return; }
    abadge(list);
    let st = 'new';
    const KIND = { post: '글', comment: '댓글', opinion: '영상 댓글' };
    const draw = () => {
      const show = list.filter(x => st === 'all' || (st === 'new' ? x.status !== 'done' : x.status === 'done'));
      const chip = (v, t) => `<button type="button" class="ad-chip${st === v ? ' on' : ''}" data-s="${v}">${t}</button>`;
      panel().innerHTML = `${head('안전 알림', 'help.html', '도움 받을 곳')}
        <p class="ad-note">안전 알림(민감정보)에 따로 동의한 회원이 자살·자해 같은 위기 표현이 들어간 글·댓글을 올리면 여기에 모여요. 동의하지 않은 회원은 기록이 남지 않고, 상담 전화 안내만 화면에 보여요. 처리 완료한 기록은 1년이 지나면 이 화면을 열 때 지워져요. 원문을 읽고 상황을 살펴 주세요.<br><b>생명이 급박하게 위험해 보이면 먼저 112·119에 알리고</b>, 그다음 본인이나 비상연락처로 연락해 주세요. 표현만 겹친 글(예: 자살예방 안내)이면 '처리 완료'로 넘기면 돼요.</p>
        <div class="ad-chips">${chip('new', '새 알림')}${chip('done', '처리 완료')}${chip('all', '모두')}</div>
        ${show.length ? `<ul class="ad-inq">${show.map(x => `<li class="${x.status === 'done' ? 'done' : ''}" data-aid="${esc(x.id)}">
          <div class="ad-inq-top"><span class="ad-tag warn">${KIND[x.kind] || '글'}</span><b>${esc(N[x.uid] || '(알 수 없음)')} 님</b><small>${fmt(x.createdAt)}</small></div>
          <p class="ad-words">감지된 표현: ${(x.words || []).map(w => `<span class="ad-tag mute">${esc(w)}</span>`).join(' ')}</p>
          <div class="ad-orig"></div><div class="ad-contact"></div>
          <div class="ad-acts"><button type="button" class="ad-btn ghost sm" data-a="view">원문 확인</button><button type="button" class="ad-btn ghost sm" data-a="contact">연락처 보기</button>
            <button type="button" class="ad-btn ghost sm" data-a="done">${x.status === 'done' ? '새 알림으로 되돌리기' : '처리 완료'}</button><button type="button" class="ad-btn ghost sm" data-a="rm">기록 지우기</button></div></li>`).join('')}</ul>`
          : '<p class="ad-empty">해당하는 알림이 없어요.</p>'}`;
      panel().querySelectorAll('[data-s]').forEach(b => b.onclick = () => { st = b.dataset.s; draw(); });
    };
    panel().onclick = async e => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const li = b.closest('[data-aid]'), x = list.find(r => r.id === li.dataset.aid), a = b.dataset.a;
      const [p1, p2] = String(x.ref || '').split('/');
      try {
        if (a === 'view') {
          const o = x.kind === 'opinion' ? await H.admin.getOpinion(p1, p2) : x.kind === 'comment' ? await H.admin.getComment(p1, p2) : await H.admin.getPost(p1);
          const link = x.kind === 'opinion' ? `press.html?v=${encodeURIComponent(p1)}` : `community.html?post=${encodeURIComponent(p1)}`;
          li.querySelector('.ad-orig').innerHTML = o ? `<p class="ad-orig-body">${o.title ? `<b>${esc(o.title)}</b><br>` : ''}${esc(o.body).replace(/\n/g, '<br>')}</p><p><a class="ad-link" href="${link}" target="_blank" rel="noopener">사이트에서 보기 ↗</a></p>` : '<p class="ad-empty">이미 지워진 글·댓글이에요.</p>';
        } else if (a === 'contact') {
          showContact(li.querySelector('.ad-contact'), x.uid);
        } else if (a === 'done') {
          const next = x.status === 'done' ? 'new' : 'done';
          await H.admin.setAlertStatus(x.id, next); x.status = next; abadge(list); draw();
        } else if (a === 'rm') {
          if (!confirm('이 알림 기록을 지울까요?')) return;
          await H.admin.deleteAlert(x.id); list = list.filter(r => r.id !== x.id); abadge(list); draw();
        }
      } catch (err) { fail(err); }
    };
    draw();
  }

  /* 회원 자세히: 관리자 메모 + 쓴 글·댓글 */
  async function memberDetail(r) {
    const dlg = document.getElementById('ad-dlg');
    dlg.innerHTML = `<div class="ad-form ad-detail"><h2>${esc(r.nickname)} <small>${gname(r.grade)}${r.suspended ? ' · 활동 정지' : ''}</small></h2>
      <label class="ad-f"><span>관리자 메모 (관리자만 볼 수 있어요)</span><textarea id="ad-note" rows="4" placeholder="불러오는 중…" disabled></textarea></label>
      <div class="ad-form-btns"><button type="button" class="ad-btn sm" id="ad-note-save" disabled>메모 저장</button></div>
      <div class="ad-contact" id="ad-contact"><button type="button" class="ad-btn ghost sm" id="ad-contact-btn">본인 확인 정보 보기</button></div>
      <div class="ad-chips"><button type="button" class="ad-chip on" data-w="p">쓴 글</button><button type="button" class="ad-chip" data-w="c">쓴 댓글</button></div>
      <div id="ad-act">${loadingHTML}</div>
      <div class="ad-form-btns"><button type="button" class="ad-btn ghost" id="ad-close">닫기</button></div></div>`;
    dlg.querySelector('#ad-close').onclick = () => dlg.close();
    dlg.showModal();
    dlg.querySelector('#ad-contact-btn').onclick = () => showContact(dlg.querySelector('#ad-contact'), r.uid);
    const ta = dlg.querySelector('#ad-note'), sv = dlg.querySelector('#ad-note-save');
    H.admin.note(r.uid).then(t => { ta.value = t; ta.disabled = false; sv.disabled = false; ta.placeholder = '예: 2026.12 상담 연계 안내함'; }).catch(e => { ta.placeholder = '메모를 불러오지 못했어요'; console.error(e); });
    sv.onclick = async () => { sv.disabled = true; try { await H.admin.setNote(r.uid, ta.value.trim().slice(0, 2000)); toast('메모를 저장했어요'); } catch (e) { fail(e); } sv.disabled = false; };
    const box = dlg.querySelector('#ad-act');
    const show = async w => {
      dlg.querySelectorAll('[data-w]').forEach(b => b.classList.toggle('on', b.dataset.w === w));
      box.innerHTML = loadingHTML;
      try {
        if (w === 'p') {
          const ps = await H.admin.postsBy(r.uid);
          box.innerHTML = ps.length ? `<ul class="ad-mini">${ps.map(p => `<li><small>${fmt(p.createdAt)} · ${esc(p.category)}${p.hidden ? ' · 가림' : ''}</small><b>${esc(p.title || '')}</b> ${esc(String(p.body || '').slice(0, 160))}</li>`).join('')}</ul>` : '<p class="ad-empty">쓴 글이 없어요.</p>';
        } else {
          const cs = await H.admin.commentsBy(r.uid);
          box.innerHTML = cs.length ? `<ul class="ad-mini">${cs.map(c => `<li><small>${fmt(c.createdAt)}${c.hidden ? ' · 가림' : ''}</small>${esc(String(c.body || '').slice(0, 200))}</li>`).join('')}</ul>` : '<p class="ad-empty">쓴 댓글이 없어요.</p>';
        }
      } catch (e) { console.error(e); box.innerHTML = indexHelp(e); }
    };
    dlg.querySelectorAll('[data-w]').forEach(b => b.onclick = () => show(b.dataset.w));
    show('p');
  }

  /* ── 가입 기준 · 등급 ── */
  async function grades() {
    panel().innerHTML = head('가입 기준 · 등급') + loadingHTML;
    try { gradeNames = await H.loadGrades(); } catch (e) { /* 기본 이름 */ }
    const ok = '<span class="ad-yes" aria-label="가능">●</span>', no = '<span class="ad-no" aria-label="불가">–</span>';
    const PERM = [['글 읽기', 1, 1, 1], ['댓글 쓰기 · 신고', 1, 1, 1], ['글쓰기', 0, 1, 1], ['다른 사람 글·댓글 가리기', 0, 0, 1]];
    panel().querySelector('.ad-loading').outerHTML = `
      <section class="ad-card"><h2>가입 기준</h2>
        <dl class="ad-dl"><dt>가입 방식</dt><dd>바로 가입 (승인 없이 닉네임·이메일로 가입)</dd>
        <dt>처음 등급</dt><dd>${gname('sprout')} — 기존 회원도 따로 올려 주기 전까지 ${gname('sprout')}이에요</dd>
        <dt>등급 올리기</dt><dd>관리자가 <a href="#members" data-go="members">회원 목록</a>에서 직접 바꿔요</dd>
        <dt>신고 처리</dt><dd>관리자가 <a href="#reports" data-go="reports">신고함</a>에서 확인한 뒤 처리해요</dd></dl></section>
      <section class="ad-card"><h2>등급별 권한</h2>
        <table class="ad-table"><thead><tr><th></th>${GRADE_KEYS.map(g => `<th>${gname(g)}</th>`).join('')}</tr></thead>
        <tbody>${PERM.map(([t, ...v]) => `<tr><th>${t}</th>${v.map(x => `<td>${x ? ok : no}</td>`).join('')}</tr>`).join('')}</tbody></table>
        <p class="ad-note">활동 정지된 회원은 등급과 관계없이 글 읽기만 할 수 있어요. 관리자는 모든 권한에 더해 공지 고정과 글·댓글 삭제를 할 수 있어요.</p></section>
      <form class="ad-card ad-form" id="ad-gform"><h2>등급 이름</h2><p class="ad-note">닉네임 옆에 보이는 이름이에요.</p>
        ${GRADE_KEYS.map(g => `<label class="ad-f"><span>${GRADE_DESC[g]}</span><input name="${g}" maxlength="10" required value="${esc(gradeNames[g] || GRADE_DEF[g])}"></label>`).join('')}
        <div class="ad-form-btns"><button type="button" class="ad-btn ghost" id="ad-greset">기본 이름으로</button><button class="ad-btn" type="submit">저장</button></div></form>`;
    panel().querySelectorAll('[data-go]').forEach(a => a.onclick = e => { e.preventDefault(); go(a.dataset.go); });
    const f = document.getElementById('ad-gform');
    document.getElementById('ad-greset').onclick = () => GRADE_KEYS.forEach(g => { f.elements[g].value = GRADE_DEF[g]; });
    f.onsubmit = async e => {
      e.preventDefault();
      const names = {}; GRADE_KEYS.forEach(g => { names[g] = f.elements[g].value.trim() || GRADE_DEF[g]; });
      const btn = f.querySelector('[type=submit]'); btn.disabled = true;
      try { await H.admin.saveGrades(names); gradeNames = names; toast('저장했어요'); grades(); } catch (x) { fail(x); btn.disabled = false; }
    };
  }

  /* ── 게시판 분류 ── */
  async function board() {
    panel().innerHTML = head('게시판 분류', 'community.html', '커뮤니티 보기') + loadingHTML;
    let cats;
    try { cats = [...await H.loadBoard()]; } catch (e) { fail(e); return; }
    panel().querySelector('.ad-loading').outerHTML = `<p class="ad-note">커뮤니티 글쓰기와 주제 탭에 나오는 분류예요. 순서대로 보여요. 분류를 지워도 이미 쓴 글은 남아 있고, '전체'에서 볼 수 있어요.</p>
      <form class="ad-card ad-form" id="ad-bform"><ul class="ad-cats" id="ad-cats"></ul>
        <div class="ad-bar"><input id="ad-cat-new" maxlength="10" placeholder="새 분류 이름" aria-label="새 분류 이름"><button type="button" class="ad-btn ghost" id="ad-cat-add">추가</button></div>
        <div class="ad-form-btns"><button class="ad-btn" type="submit">저장</button></div></form>`;
    const ul = document.getElementById('ad-cats');
    const draw = () => {
      ul.innerHTML = cats.map((c, i) => `<li><b>${esc(c)}</b><span class="ad-acts">
        <button type="button" class="ad-btn ghost sm" data-up="${i}" ${i ? '' : 'disabled'} aria-label="위로">↑</button>
        <button type="button" class="ad-btn ghost sm" data-dn="${i}" ${i < cats.length - 1 ? '' : 'disabled'} aria-label="아래로">↓</button>
        <button type="button" class="ad-btn ghost sm danger" data-rm="${i}" ${cats.length > 1 ? '' : 'disabled'}>빼기</button></span></li>`).join('');
    };
    ul.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      const mv = (i, j) => { [cats[i], cats[j]] = [cats[j], cats[i]]; };
      if (b.dataset.up) mv(+b.dataset.up, +b.dataset.up - 1);
      else if (b.dataset.dn) mv(+b.dataset.dn, +b.dataset.dn + 1);
      else if (b.dataset.rm) cats.splice(+b.dataset.rm, 1);
      draw();
    };
    const inp = document.getElementById('ad-cat-new');
    const add = () => {
      const v = inp.value.trim(); if (!v) return;
      if (cats.includes(v)) { toast('이미 있는 분류예요'); return; }
      if (v === '전체') { toast("'전체'는 쓸 수 없어요"); return; }
      if (cats.length >= 12) { toast('분류는 12개까지예요'); return; }
      cats.push(v); inp.value = ''; draw();
    };
    document.getElementById('ad-cat-add').onclick = add;
    inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); add(); } };
    document.getElementById('ad-bform').onsubmit = async e => {
      e.preventDefault();
      const btn = e.target.querySelector('[type=submit]'); btn.disabled = true;
      try { await H.admin.saveBoard(cats); toast('저장했어요. 커뮤니티에 바로 반영돼요'); } catch (x) { fail(x); } finally { btn.disabled = false; }
    };
    draw();
  }

  /* ── 운영 현황 ── */
  async function overview() {
    panel().innerHTML = head('운영 현황') + `<div class="ad-tiles">${'<div class="ad-tile sk"></div>'.repeat(8)}</div>`;
    let d;
    try { d = await H.admin.overview(); } catch (e) { fail(e); return; }
    const T = [['members', '전체 회원', '명'], ['staff', `${gname('staff')}`, '명'], ['suspended', '활동 정지', '명'], ['posts', '전체 글', '개'],
      ['posts7', '최근 7일 새 글', '개'], ['comments7', '최근 7일 새 댓글', '개'], ['inqNew', '처리 안 한 문의·신청', '건', 'inquiry'], ['repNew', '처리 안 한 신고', '건', 'reports']];
    panel().querySelector('.ad-tiles').innerHTML = T.map(([k, label, unit, link]) => {
      const v = d[k];
      const inner = `<small>${esc(label)}</small><b>${v == null ? '–' : Number(v).toLocaleString('ko-KR')}<i>${v == null ? '' : unit}</i></b>`;
      return link ? `<a class="ad-tile" href="#${link}" data-go="${link}">${inner}</a>` : `<div class="ad-tile">${inner}</div>`;
    }).join('');
    panel().insertAdjacentHTML('beforeend', `<p class="ad-note">지금 Firestore에 있는 데이터를 바로 센 숫자예요. '–'는 아직 셀 수 없는 항목이에요${Object.values(d).includes(null) ? ' (Firestore 색인이 필요하거나 데이터가 없어요)' : ''}. 소개 페이지에 보이는 숫자는 <a href="#stats" data-go="stats">숫자로 보는 화커뮤니티</a>에서 따로 정해요.</p>`);
    panel().querySelectorAll('[data-go]').forEach(a => a.onclick = e => { e.preventDefault(); go(a.dataset.go); });
  }

  /* ── 방문 · 활동 통계 ── */
  const PAGE_NAMES = { index: '홈', about: '화커뮤니티 소개', activity: '활동', brand: '로고', space: '공간', notice: '공지사항', schedule: '일정안내', magazine: '매거진', press: '보도·영상',
    community: '커뮤니티', webinar: '배움터', counsel: '상담실', counselors: '상담사 목록', partner: '협업 안내', contact: '문의', faq: '자주 묻는 질문', help: '도움이 필요할 때', start: '커뮤니티 가입하기',
    privacy: '개인정보처리방침', terms: '이용약관', login: '로그인', signup: '회원가입', verify: '본인 확인', mypage: '마이페이지', history: '연혁', members: '구성원', offline: '오프라인 모임', education: '교육' };
  const DAY = 864e5;
  const dkey = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const md = k => `${+k.slice(5, 7)}/${+k.slice(8, 10)}`;
  const num = n => Number(n || 0).toLocaleString('ko-KR');
  const nice = m => { if (m <= 4) return 4; const p = Math.pow(10, Math.floor(Math.log10(m))); for (const f of [1, 2, 2.5, 5, 10]) if (f * p >= m) return f * p; return 10 * p; };
  let insDays = 30, insData = null;

  /* 막대 · 선 차트 (SVG). 마우스를 올린 날짜만 도움말이 떠요 */
  function chart(el, rows, opt) {
    const W = Math.max(280, el.clientWidth), H = opt.h || 180, L = 34, R = 8, T = 10, B = 24;
    const pw = W - L - R, ph = H - T - B, n = rows.length, step = pw / n;
    const top = nice(Math.max(...rows.map(r => r.v), 0));
    const y = v => T + ph - (v / top) * ph;
    const ticks = [0, top / 2, top];
    let g = ticks.map(t => `<line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}" class="st-grid"/><text x="${L - 6}" y="${y(t) + 4}" class="st-ax" text-anchor="end">${num(t)}</text>`).join('');
    const every = Math.ceil(n / (W < 520 ? 4 : 7));
    g += rows.map((r, i) => (n - 1 - i) % every ? '' : `<text x="${L + step * i + step / 2}" y="${H - 6}" class="st-ax" text-anchor="middle">${esc(r.x)}</text>`).join('');
    let marks = '';
    if (opt.type === 'line') {
      const pts = rows.map((r, i) => [L + step * i + step / 2, y(r.v)]);
      const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
      marks = `<path d="${d} L${pts[n - 1][0].toFixed(1)} ${y(0)} L${pts[0][0].toFixed(1)} ${y(0)} Z" class="st-area"/><path d="${d}" class="st-line"/>`;
    } else {
      const bw = Math.max(2, Math.min(18, step - 2));
      marks = rows.map((r, i) => {
        if (!r.v) return '';
        const x = L + step * i + (step - bw) / 2, yy = y(r.v), h = y(0) - yy, rr = Math.min(4, bw / 2, h);
        return `<path class="st-bar" d="M${x} ${y(0)} V${yy + rr} Q${x} ${yy} ${x + rr} ${yy} H${x + bw - rr} Q${x + bw} ${yy} ${x + bw} ${yy + rr} V${y(0)} Z"/>`;
      }).join('');
    }
    const hits = rows.map((r, i) => `<rect class="st-hit" data-i="${i}" x="${L + step * i}" y="${T}" width="${step}" height="${ph + 4}"/>`).join('');
    el.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="${esc(opt.label)}">${g}${marks}<line class="st-cross" x1="0" x2="0" y1="${T}" y2="${y(0)}" hidden/><circle class="st-dot" r="4.5" hidden/>${hits}</svg><div class="st-tip" hidden></div>`;
    const svg = el.firstChild, tip = el.lastChild, cross = svg.querySelector('.st-cross'), dot = svg.querySelector('.st-dot');
    svg.addEventListener('pointermove', e => {
      const h = e.target.closest('.st-hit'); if (!h) return;
      const i = +h.dataset.i, r = rows[i], cx = L + step * i + step / 2;
      tip.innerHTML = opt.tip(r); tip.hidden = false;
      const tw = tip.offsetWidth, th = tip.offsetHeight, above = y(r.v) - th - 12;
      if (above >= 0) { tip.style.left = Math.min(W - tw, Math.max(0, cx - tw / 2)) + 'px'; tip.style.top = above + 'px'; }
      else { tip.style.left = (cx + 14 + tw > W ? cx - 14 - tw : cx + 14) + 'px'; tip.style.top = Math.max(0, y(r.v) - th / 2) + 'px'; }
      if (opt.type === 'line') { cross.removeAttribute('hidden'); dot.removeAttribute('hidden'); cross.setAttribute('x1', cx); cross.setAttribute('x2', cx); dot.setAttribute('cx', cx); dot.setAttribute('cy', y(r.v)); }
    });
    svg.addEventListener('pointerleave', () => { tip.hidden = true; cross.setAttribute('hidden', ''); dot.setAttribute('hidden', ''); });
  }
  const table = (cols, rows) => `<details class="st-raw"><summary>표로 보기</summary><div class="st-scroll"><table><thead><tr>${cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;

  async function insights() {
    const P = [[7, '7일'], [30, '30일'], [90, '90일']];
    panel().innerHTML = head('방문 · 활동 통계') + `<div class="st-period" role="group" aria-label="기간">${P.map(([d, l]) => `<button type="button" class="st-per${d === insDays ? ' on' : ''}" data-d="${d}" aria-pressed="${d === insDays}">최근 ${l}</button>`).join('')}</div><div id="st-body">${loadingHTML}</div>`;
    panel().onclick = e => { const b = e.target.closest('.st-per'); if (b) { insDays = +b.dataset.d; insData = null; insights(); } };
    const today0 = new Date(); today0.setHours(0, 0, 0, 0);
    const since = today0.getTime() - (insDays - 1) * DAY, prev = since - insDays * DAY;
    try {
      if (!insData) {
        const [d, press, views, talk] = await Promise.all([H.admin.insights(prev), H.loadContent('press').catch(() => []), H.loadViews('press_').catch(() => ({})), H.talkStats ? H.talkStats().catch(() => ({})) : {}]);
        insData = { d, press, views, talk };
      }
    } catch (e) { document.getElementById('st-body').innerHTML = indexHelp(e); return; }
    const { d, press, views, talk } = insData;
    const keys = Array.from({ length: insDays }, (_, i) => dkey(since + i * DAY + DAY / 2));
    const vmap = {}; (d.visits || []).forEach(v => { vmap[v.day] = v; });
    const count = (arr, from, to) => (arr || []).filter(t => t >= from && t < to).length;
    const perDay = arr => { const m = {}; (arr || []).forEach(t => { if (t >= since) { const k = dkey(t); m[k] = (m[k] || 0) + 1; } }); return keys.map(k => ({ k, x: md(k), v: m[k] || 0 })); };
    const vsum = (from, to, f) => Object.values(vmap).filter(v => { const t = new Date(v.day + 'T00:00').getTime(); return t >= from && t < to; }).reduce((a, v) => a + (v[f] || 0), 0);
    const end = today0.getTime() + DAY;
    const K = [
      ['방문자', vsum(since, end, 'u'), vsum(prev, since, 'u'), '명', d.visits != null],
      ['페이지 열람', vsum(since, end, 'n'), vsum(prev, since, 'n'), '회', d.visits != null],
      ['새 회원', count(d.joins, since, end), count(d.joins, prev, since), '명', d.joins != null],
      ['새 글', count(d.posts, since, end), count(d.posts, prev, since), '개', true],
      ['커뮤니티 댓글', count(d.comments, since, end), count(d.comments, prev, since), '개', true],
      ['영상 댓글', count(d.opinions, since, end), count(d.opinions, prev, since), '개', true],
    ];
    const delta = (a, b) => { if (!b) return a ? '이전 기간엔 없었어요' : ''; const p = Math.round((a - b) / b * 100); return `이전 ${insDays}일보다 ${p > 0 ? '+' : ''}${p}%`; };
    const visitRows = keys.map(k => ({ k, x: md(k), v: (vmap[k] || {}).u || 0, n: (vmap[k] || {}).n || 0 }));
    // 시간대: 글·댓글·영상 댓글이 남겨진 시각
    const hours = Array.from({ length: 24 }, (_, h) => ({ x: h + '시', h, v: 0 }));
    [d.posts, d.comments, d.opinions].forEach(a => (a || []).forEach(t => { if (t >= since) hours[new Date(t).getHours()].v++; }));
    // 많이 본 페이지
    const pages = {}; Object.values(vmap).forEach(v => { const t = new Date(v.day + 'T00:00').getTime(); if (t >= since && t < end) Object.entries(v.p || {}).forEach(([p, c]) => { pages[p] = (pages[p] || 0) + c; }); });
    const ptop = Object.entries(pages).sort((a, b) => b[1] - a[1]).slice(0, 10), pmax = ptop.length ? ptop[0][1] : 1, ptot = Object.values(pages).reduce((a, b) => a + b, 0) || 1;
    // 영상 반응 (누적)
    const vids = (press || []).filter(x => x.type === 'video' || x.type === 'docu').map(x => ({ t: x.title, s: x.source, v: views['press_' + x.id] || 0, l: (talk[x.id] || {}).likes || 0, c: (talk[x.id] || {}).comments || 0 }))
      .sort((a, b) => (b.v - a.v) || (b.c - a.c)).slice(0, 10);

    const body = document.getElementById('st-body');
    body.innerHTML = `
      <div class="ad-tiles st-tiles">${K.map(([l, v, pv, u, okk]) => `<div class="ad-tile"><small>${l}</small><b>${okk ? num(v) : '–'}<i>${okk ? u : ''}</i></b><span class="st-delta">${okk ? delta(v, pv) : '아직 볼 수 없어요'}</span></div>`).join('')}</div>
      <section class="st-card"><h2>하루 방문자</h2><p class="st-sub">그날 사이트를 처음 연 브라우저 수예요. 마우스를 올리면 페이지 열람 수도 보여요.</p>
        ${d.visits == null ? '<p class="ad-err">방문 기록을 읽지 못했어요. 새 보안 규칙이 게시됐는지 확인해 주세요.</p>' : '<div class="st-chart" id="st-visits"></div>' + table(['날짜', '방문자', '페이지 열람'], visitRows.slice().reverse().map(r => [r.k, num(r.v), num(r.n)]))}</section>
      <div class="st-grid2">
        ${[['st-joins', '새 회원', d.joins, '명'], ['st-posts', '새 글', d.posts, '개'], ['st-cmts', '커뮤니티 댓글', d.comments, '개'], ['st-ops', '영상 댓글', d.opinions, '개']].map(([id, t, arr, u]) =>
          `<section class="st-card"><h2>${t}</h2>${arr == null ? '<p class="ad-err">이 항목은 아직 볼 수 없어요.</p>' : `<div class="st-chart" id="${id}" data-u="${u}"></div>` + table(['날짜', t], perDay(arr).slice().reverse().filter(r => r.v).map(r => [r.k, num(r.v)]))}</section>`).join('')}
      </div>
      <section class="st-card"><h2>활동이 많은 시간대</h2><p class="st-sub">최근 ${insDays}일 동안 글·댓글·영상 댓글이 남겨진 시각이에요.</p><div class="st-chart" id="st-hours"></div>${table(['시간', '건수'], hours.map(h => [h.x, num(h.v)]))}</section>
      <div class="st-grid2">
        <section class="st-card"><h2>많이 본 페이지</h2>${ptop.length ? `<ol class="st-rank">${ptop.map(([p, c]) => `<li><span class="st-rn">${esc(PAGE_NAMES[p] || p)}</span><span class="st-rb"><i style="width:${(c / pmax * 100).toFixed(1)}%"></i></span><b>${num(c)}</b><em>${Math.round(c / ptot * 100)}%</em></li>`).join('')}</ol>` : '<p class="st-empty">아직 쌓인 방문 기록이 없어요.</p>'}</section>
        <section class="st-card"><h2>영상 반응 순위</h2><p class="st-sub">처음부터 지금까지 쌓인 숫자예요.</p>${vids.length ? `<div class="st-scroll"><table class="st-vt"><thead><tr><th>영상</th><th>조회</th><th>좋아요</th><th>댓글</th></tr></thead><tbody>${vids.map(v => `<tr><td><b>${esc(v.t)}</b><small>${esc(v.s || '')}</small></td><td>${num(v.v)}</td><td>${num(v.l)}</td><td>${num(v.c)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="st-empty">등록된 영상이 없어요.</p>'}</section>
      </div>
      <p class="ad-note">방문 기록은 이 기능을 켠 날부터 쌓여요. 누가 봤는지는 남기지 않고 날짜별 횟수만 세요. 같은 브라우저는 하루에 한 번만 방문자로 세요.</p>`;
    const draw = () => {
      const v = document.getElementById('st-visits');
      if (v) chart(v, visitRows, { type: 'line', label: '하루 방문자', h: 220, tip: r => `<b>${r.k}</b><span>방문자 ${num(r.v)}명</span><span>페이지 열람 ${num(r.n)}회</span>` });
      [['st-joins', d.joins], ['st-posts', d.posts], ['st-cmts', d.comments], ['st-ops', d.opinions]].forEach(([id, arr]) => {
        const el = document.getElementById(id); if (el) chart(el, perDay(arr), { label: id, h: 150, tip: r => `<b>${r.k}</b><span>${num(r.v)}${el.dataset.u}</span>` });
      });
      chart(document.getElementById('st-hours'), hours, { label: '시간대별 활동', h: 170, tip: r => `<b>${r.h}시 ~ ${r.h + 1}시</b><span>${num(r.v)}건</span>` });
    };
    draw();
    clearTimeout(insights.rt); window.removeEventListener('resize', insights.onr || (() => {}));
    insights.onr = () => { clearTimeout(insights.rt); insights.rt = setTimeout(() => { if (tab === 'insights' && document.getElementById('st-body')) draw(); }, 150); };
    window.addEventListener('resize', insights.onr);
  }

  /* ── 신고함 ── */
  async function reports() {
    panel().innerHTML = head('신고함', 'community.html', '커뮤니티 보기') + loadingHTML;
    let list, N;
    try { [list, N] = await Promise.all([H.admin.reports(), nicks()]); } catch (e) { fail(e); return; }
    rbadge(list);
    let st = 'new';
    const who = uid => esc(N[uid] || '(알 수 없음)');
    const KIND = { post: '글', comment: '댓글', opinion: '영상 댓글' };
    const draw = () => {
      const show = list.filter(x => st === 'all' || (st === 'new' ? x.status !== 'done' : x.status === 'done'));
      const chip = (v, t) => `<button type="button" class="ad-chip${st === v ? ' on' : ''}" data-s="${v}">${t}</button>`;
      panel().innerHTML = `${head('신고함', 'community.html', '커뮤니티 보기')}
        <p class="ad-note">회원이 신고한 글·댓글·영상 댓글이에요. 원문을 확인한 뒤 가리기·지우기·활동 정지 중에 골라 처리하고 '처리 완료'를 눌러 주세요.</p>
        <div class="ad-chips">${chip('new', '새 신고')}${chip('done', '처리 완료')}${chip('all', '모두')}</div>
        ${show.length ? `<ul class="ad-inq">${show.map(x => `<li class="${x.status === 'done' ? 'done' : ''}" data-rid="${esc(x.id)}">
          <div class="ad-inq-top"><span class="ad-tag">${KIND[x.type] || '글'}</span><b>${who(x.targetUid)} 님의 ${KIND[x.type] || '글'}</b><small>${fmt(x.createdAt)} · 신고한 회원 ${who(x.reporter)}</small></div>
          <blockquote>${esc(x.excerpt)}</blockquote>
          <dl><dt>신고 사유</dt><dd>${esc(x.reason)}</dd></dl>
          <div class="ad-orig"></div>
          <div class="ad-acts"><button type="button" class="ad-btn ghost sm" data-a="view">원문 확인</button><button type="button" class="ad-btn ghost sm" data-a="hide">가리기</button><button type="button" class="ad-btn ghost sm danger" data-a="del">${KIND[x.type] || '글'} 지우기</button>${x.targetUid ? '<button type="button" class="ad-btn ghost sm danger" data-a="susp">작성자 활동 정지</button>' : ''}
            <button type="button" class="ad-btn ghost sm" data-a="done">${x.status === 'done' ? '새 신고로 되돌리기' : '처리 완료'}</button><button type="button" class="ad-btn ghost sm" data-a="rm" aria-label="신고 기록 지우기">기록 지우기</button></div></li>`).join('')}</ul>`
          : '<p class="ad-empty">해당하는 신고가 없어요.</p>'}`;
      panel().querySelectorAll('[data-s]').forEach(b => b.onclick = () => { st = b.dataset.s; draw(); });
    };
    panel().onclick = async e => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const li = b.closest('[data-rid]'), x = list.find(r => r.id === li.dataset.rid), a = b.dataset.a, isC = x.type === 'comment', isO = x.type === 'opinion';
      try {
        if (a === 'view') {
          const o = isO ? await H.admin.getOpinion(x.postId, x.commentId) : isC ? await H.admin.getComment(x.postId, x.commentId) : await H.admin.getPost(x.postId);
          li.querySelector('.ad-orig').innerHTML = o ? `<p class="ad-orig-body">${o.hidden ? '<span class="ad-tag mute">가림</span> ' : ''}${o.title ? `<b>${esc(o.title)}</b><br>` : ''}${esc(o.body).replace(/\n/g, '<br>')}</p>` : '<p class="ad-empty">이미 지워진 글·댓글이에요.</p>';
        } else if (a === 'hide') {
          if (isO) await H.hideOpinion(x.postId, x.commentId, true); else await H.setHidden(x.postId, isC ? x.commentId : '', true);
          toast('가렸어요');
        } else if (a === 'del') {
          if (!confirm(`이 ${KIND[x.type] || '글'}을 지울까요? 되돌릴 수 없어요.`)) return;
          if (isO) await H.admin.deleteOpinion(x.postId, x.commentId); else if (isC) await H.admin.deleteComment(x.postId, x.commentId); else await H.admin.deletePost(x.postId);
          toast('지웠어요');
        } else if (a === 'susp') {
          if (!confirm(`${N[x.targetUid] || '이 회원'} 님의 활동을 정지할까요?`)) return;
          const ms = await H.admin.members(), cur = ms[x.targetUid] || {};
          await H.admin.setMember(x.targetUid, { grade: cur.grade || 'sprout', suspended: true }); toast('활동을 정지했어요');
        } else if (a === 'done') {
          const next = x.status === 'done' ? 'new' : 'done';
          await H.admin.setReportStatus(x.id, next); x.status = next; rbadge(list); draw();
        } else if (a === 'rm') {
          if (!confirm('이 신고 기록을 지울까요?')) return;
          await H.admin.deleteReport(x.id); list = list.filter(r => r.id !== x.id); rbadge(list); draw();
        }
      } catch (err) { fail(err); }
    };
    draw();
  }

  document.addEventListener('DOMContentLoaded', async () => {
    if (!app()) return;
    if (!window.HWA) { app().innerHTML = '<p class="ad-loading">연결하지 못했어요. 새로 고쳐 주세요.</p>'; return; }
    H = await window.HWA.ready;
    let last;
    document.addEventListener('hwa:auth', ev => { const u = ev.detail && ev.detail.uid; if (u !== last) { last = u; gate(); } });
    last = H.user && H.user.uid; gate();
  });
})();
