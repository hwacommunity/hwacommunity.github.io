/* 화커뮤니티 스토어 — 청년 작가의 그림으로 만든 엽서·굿즈를 작가 이야기와 함께 소개하고 팔아요.
 * 관리자 페이지에서 등록한 것만 보여요 (Firestore artists, products).
 *   artists : title(활동명), line(한 줄 소개), story(작가 이야기), image(대표 그림), consent(공개 동의), hidden, order
 *   products: title, artist(작가 문서 id), kind, price, share(작가 몫 %), stock, story(작품 이야기), image, image2,
 *             status('ready' 준비 중 | 'on' 판매 중 | 'soldout' 품절 | 'off' 숨김), order
 * 작가는 활동명만 보여요. 공개 동의(consent)를 받지 않았거나 숨긴 작가와 그 작품은 사이트에 나오지 않아요.
 * 장바구니는 이 브라우저(localStorage)에만 있어요. 금액은 결제 전에 서버가 상품 문서로 다시 계산해요.
 */
(function () {
  const S = window.HWA_STORE || { open: false, seller: {} };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeImg = u => /^(https:\/\/|assets\/)/.test(u || '') ? u : '';
  const won = n => (Number(n) || 0).toLocaleString('ko-KR') + '원';
  const para = t => String(t || '').split(/\n{2,}/).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
  const $ = id => document.getElementById(id);
  const qs = k => new URLSearchParams(location.search).get(k) || '';
  const byOrder = (a, b) => (Number(a.order) || 999) - (Number(b.order) || 999) || String(a.title).localeCompare(String(b.title), 'ko');

  /* ── 장바구니 ── */
  const CART = 'hwa-cart';
  const cart = {
    get() { try { const c = JSON.parse(localStorage.getItem(CART) || '{}'); return c && typeof c === 'object' ? c : {}; } catch (e) { return {}; } },
    set(c) { try { localStorage.setItem(CART, JSON.stringify(c)); } catch (e) {} badge(); },
    add(id, n) { const c = cart.get(); c[id] = Math.min(20, (c[id] || 0) + n); cart.set(c); },
    qty(id, n) { const c = cart.get(); if (n > 0) c[id] = Math.min(20, n); else delete c[id]; cart.set(c); },
    clear() { cart.set({}); },
    count() { return Object.values(cart.get()).reduce((a, b) => a + (Number(b) || 0), 0); }
  };
  window.hwaCart = cart;

  /* 상단 사진의 화분 가지가 흔들리는 축(화병 입구)을 화면에 보이는 사진 위치에 맞춰요 (사진이 cover로 잘려 보이기 때문) */
  (function () {
    const pl = document.querySelector('.st-art .st-plant'); if (!pl) return;
    const PX = 0.5379, PY = 0.4509;
    const fit = () => {
      const W = pl.naturalWidth, H = pl.naturalHeight, w = pl.clientWidth, h = pl.clientHeight; if (!W || !w) return;
      const s = Math.max(w / W, h / H), op = getComputedStyle(pl).objectPosition.split(' ').map(v => parseFloat(v) / 100);
      pl.style.setProperty('--px', ((w - W * s) * op[0] + PX * W * s) + 'px');
      pl.style.setProperty('--py', ((h - H * s) * op[1] + PY * H * s) + 'px');
    };
    pl.complete ? fit() : pl.addEventListener('load', fit);
    addEventListener('resize', fit, { passive: true });
  })();
  function badge() { document.querySelectorAll('[data-cart-n]').forEach(el => { const n = cart.count(); el.textContent = n || ''; el.hidden = !n; }); }

  /* ── 데이터 ── */
  async function load() {
    const get = n => window.hwaContent ? window.hwaContent(n) : Promise.resolve([]);
    const [as, ps] = await Promise.all([get('artists'), get('products')]);
    const artists = (as || []).filter(a => a.consent && !a.hidden).sort(byOrder);
    const ids = new Set(artists.map(a => a.id));
    const products = (ps || []).filter(p => p.status && p.status !== 'off' && (!p.artist || ids.has(p.artist))).sort(byOrder);
    return { artists, products, artist: id => artists.find(a => a.id === id), product: id => products.find(p => p.id === id) };
  }
  const buyable = p => S.open && p.status === 'on' && !(typeof p.stock === 'number' && p.stock <= 0);
  const stateLabel = p => !S.open ? '오픈 준비 중' : p.status === 'soldout' || (typeof p.stock === 'number' && p.stock <= 0) ? '품절' : p.status === 'ready' ? '준비 중' : '';
  const shareLine = p => Number(p.share) > 0 ? `<p class="st-share">이 작품 판매 수익의 <b>${esc(p.share)}%</b>는 작가에게 돌아가요.</p>` : '';

  /* 작품 카드: 그림이 주인공. 모서리에 NEW·품절 표시, 마우스를 올리면 두 번째 사진으로 바뀌어요 */
  const soldout = p => p.status === 'soldout' || (typeof p.stock === 'number' && p.stock <= 0);
  function card(p, D) {
    const a = D.artist(p.artist), img = safeImg(p.image), img2 = safeImg(p.image2), st = stateLabel(p);
    const badge = soldout(p) && S.open ? '<b class="st-badge is-out">품절</b>' : p.isNew ? '<b class="st-badge">NEW</b>' : '';
    return `<li><a class="st-card" href="store.html?item=${encodeURIComponent(p.id)}">
      <span class="st-thumb">${img ? `<img src="${esc(img)}" alt="" loading="lazy">${img2 ? `<img class="st-alt" src="${esc(img2)}" alt="" loading="lazy">` : ''}` : '<span class="st-noimg">그림 준비 중</span>'}${badge}</span>
      <span class="st-body">
        <span class="st-kind">${esc(p.kind || '')}${a ? ` · ${esc(a.title)}` : ''}</span>
        <h3>${esc(p.title)}</h3>
        <span class="st-price">${won(p.price)}${st ? ` <em>${esc(st)}</em>` : ''}</span>
      </span></a></li>`;
  }
  /* 가로로 넘겨 보는 작품 줄 (묶음, 작가 작품, 이 작가의 다른 작품) */
  const rowHTML = (list, D) => `<ul class="st-row">${list.map(p => card(p, D)).join('')}</ul>`;
  const firstLine = t => (String(t || '').trim().match(/^[^\n]*?[.!?](?=\s|$)|^[^\n]*/) || [''])[0];

  /* 신작 배너: 관리 페이지에서 '배너에 올리기'를 고르고 기간 안에 든 작품. 자동으로 넘어가지 않고 화살표로 넘겨요 */
  const today = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
  const banners = D => { const t = today(); return D.products.filter(p => p.banner && (!p.bannerFrom || p.bannerFrom <= t) && (!p.bannerTo || t <= p.bannerTo)); };
  function bannerHTML(D) {
    const list = banners(D); if (!list.length) return '';
    const slide = (p, i) => {
      const a = D.artist(p.artist), img = safeImg(p.bannerImage) || safeImg(p.image), copy = p.bannerCopy || firstLine(p.story);
      const tag = S.open && p.status === 'on' ? '새로 나왔어요' : '출시 예정';
      return `<a class="sb-slide${i ? '' : ' on'}" href="store.html?item=${encodeURIComponent(p.id)}"${i ? ' hidden' : ''}>
        <span class="sb-img">${img ? `<img src="${esc(img)}" alt="">` : '<span class="st-noimg">그림 준비 중</span>'}</span>
        <span class="sb-txt"><em class="sb-tag">${tag}</em><b class="sb-t">${esc(p.title)}</b>${a ? `<span class="sb-by">${esc(a.title)} 작가</span>` : ''}
          ${copy ? `<span class="sb-copy">${esc(copy)}</span>` : ''}<span class="sb-go">작품 보기 <span aria-hidden="true">→</span></span></span></a>`;
    };
    return `<section class="st-sec sb" id="st-banner" aria-label="신작" aria-roledescription="carousel">${list.map(slide).join('')}
      ${list.length > 1 ? `<div class="sb-nav"><button type="button" class="sb-btn" data-d="-1" aria-label="이전 신작">‹</button><span class="sb-n"><b>1</b> / ${list.length}</span><button type="button" class="sb-btn" data-d="1" aria-label="다음 신작">›</button></div>` : ''}</section>`;
  }
  function bindBanner() {
    const box = $('st-banner'); if (!box) return;
    const ss = [...box.querySelectorAll('.sb-slide')]; let i = 0;
    box.onclick = e => {
      const b = e.target.closest('[data-d]'); if (!b) return;
      ss[i].hidden = true; ss[i].classList.remove('on');
      i = (i + Number(b.dataset.d) + ss.length) % ss.length;
      ss[i].hidden = false; ss[i].classList.add('on'); box.querySelector('.sb-n b').textContent = i + 1;
    };
  }
  /* 묶음 줄: 관리 페이지 '묶음'에 같은 이름을 단 작품이 두 개 이상이면 가로 줄로 보여요 */
  function tagRowsHTML(D) {
    const m = new Map();
    D.products.forEach(p => String(p.tags || '').split(',').map(t => t.trim()).filter(Boolean).forEach(t => { if (!m.has(t)) m.set(t, []); m.get(t).push(p); }));
    return [...m].filter(([, l]) => l.length > 1).map(([t, l]) => `<section class="st-sec" aria-label="${esc(t)}"><h2 class="st-h">${esc(t)}</h2>${rowHTML(l, D)}</section>`).join('');
  }
  /* 작가 스포트라이트: 관리 페이지에서 고른 작가 한 명의 이야기와 작품 */
  function spotlightHTML(D) {
    const a = D.artists.find(x => x.spotlight); if (!a) return '';
    const works = D.products.filter(p => p.artist === a.id), img = safeImg(a.image), href = `store.html?artist=${encodeURIComponent(a.id)}`;
    const story = String(a.story || '').split(/\n{2,}/)[0];
    return `<section class="st-sec ss" aria-label="작가 스포트라이트"><div class="ss-in">
        ${img ? `<a class="ss-fig" href="${href}"><img src="${esc(img)}" alt="${esc(a.title)} 작가의 그림" loading="lazy"></a>` : ''}
        <div class="ss-txt"><p class="ss-k">작가 스포트라이트</p><h2 class="ss-t">${esc(a.title)}</h2>${a.line ? `<p class="ss-line">${esc(a.line)}</p>` : ''}
          ${story ? `<p class="ss-story">${esc(story)}</p>` : ''}<a class="ss-more" href="${href}">작가 이야기 더 보기 <span aria-hidden="true">→</span></a></div></div>
      ${works.length ? rowHTML(works, D) : ''}</section>`;
  }

  /* ── 스토어 첫 화면 · 작가 · 작품 ── */
  async function storePage(box) {
    const item = qs('item'), artist = qs('artist');
    /* 목록 첫 화면은 탭바를 데이터 기다리지 않고 바로 띄우고, 탭 아래 칸만 불러오는 동안 자리 표시를 보여요 */
    if (!item && !artist && qs('view') !== 'artists') return listView(box);
    window.hwaSkel && window.hwaSkel(box, 1, 'sk-card');
    let D;
    try { D = await load(); } catch (e) { console.error(e); box.innerHTML = '<p class="st-empty">작품을 불러오지 못했어요. 잠시 후 다시 열어 주세요.</p>'; return; }
    if (item) return itemView(box, D, D.product(item));
    if (artist) return artistView(box, D, D.artist(artist));
    artistsView(box, D);
  }

  /* 작가 목록 (상단메뉴 스토어 > 작가 = store.html?view=artists) */
  const artistsHTML = D => D.artists.length ? `<ul class="st-artists">${D.artists.map(a => `<li><a href="store.html?artist=${encodeURIComponent(a.id)}">
          <span class="st-art-img">${safeImg(a.image) ? `<img src="${esc(safeImg(a.image))}" alt="" loading="lazy">` : ''}</span>
          <b>${esc(a.title)}</b>${a.line ? `<small>${esc(a.line)}</small>` : ''}</a></li>`).join('')}</ul>`
    : '<p class="st-empty">작가 소개를 준비하고 있어요.</p>';
  /* 상단메뉴(모바일)에서 지금 보는 하위메뉴를 '작가들 소개'로 표시해요 */
  const navCur = href => document.querySelectorAll('#hwa-nav .nav-sub a[href^="store.html"]').forEach(x => {
    if (x.getAttribute('href') === href) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current');
  });
  function artistsView(box, D) {
    navCur('store.html?view=artists');
    box.innerHTML = `<section class="st-sec"><h2 class="st-h">작가들 소개</h2>${artistsHTML(D)}</section>`;
  }

  /* 목록: 매거진처럼 위쪽 탭바로 종류를 골라 봐요. 주소 끝 #postcard 같은 표시로 고른 탭을 기억해요.
     종류 이름은 관리자 페이지 '작품 · 상품'의 종류 목록과 같아요. 작가는 따로(?view=artists) 봐요. */
  const KINDS = [['all', '전체'], ['postcard', '엽서'], ['poster', '포스터'], ['sticker', '스티커'], ['goods', '굿즈'], ['set', '세트'], ['etc', '기타']];
  async function listView(box) {
    if (location.hash === '#artists') { location.replace('store.html?view=artists'); return; }   // 예전 주소(#artists)
    const known = new Set(KINDS.map(k => k[1]));
    let D = null, cur = location.hash.slice(1);
    const of = key => {
      if (key === 'all') return D.products;
      const name = (KINDS.find(k => k[0] === key) || [])[1];
      return key === 'etc' ? D.products.filter(p => p.kind === '기타' || !known.has(p.kind)) : D.products.filter(p => p.kind === name);
    };
    const tabHTML = ([k, t]) => `<button type="button" role="tab" class="mz-tab${k === cur ? ' on' : ''}" data-k="${k}" aria-selected="${k === cur}">${esc(t)}<span></span></button>`;
    /* '기타'는 해당 작품이 있을 때만 보여요. 데이터가 오기 전에는 빼 두고, 있으면 그때 붙여요 */
    if (cur !== 'etc' && !KINDS.some(t => t[0] === cur)) cur = 'all';
    box.innerHTML = `<div class="mz-tabs st-tabs" id="st-tabs" role="tablist" aria-label="스토어 분류">${KINDS.filter(([k]) => k !== 'etc').map(tabHTML).join('')}</div>
      <div id="st-body" role="tabpanel"></div>`;
    const bar = $('st-tabs'), panel = $('st-body');
    const gridHTML = (list, lead) => list.length ? `<ul class="st-grid${lead && list.length > 2 ? ' is-lead' : ''}">${list.map(p => card(p, D)).join('')}</ul>`
      : `<p class="st-empty">${D.products.length ? '이 종류의 작품은 아직 없어요. 다른 탭도 둘러보세요.' : '준비 중이에요.'}</p>`;
    /* 탭바가 이미 무엇을 보는지 알려 주니 탭 아래 제목은 따로 두지 않아요 */
    const body = () => {
      if (!D) return;
      const name = (KINDS.find(t => t[0] === cur) || [])[1] || '작품';
      const grid = `<section class="st-sec" aria-label="${esc(cur === 'all' ? '작품' : name)}">${gridHTML(of(cur), cur === 'all')}</section>`;
      /* 전체 탭: 신작 배너 → 작품(첫 작품은 크게) → 묶음 줄 → 작가 스포트라이트 */
      panel.innerHTML = cur === 'all' ? bannerHTML(D) + grid + tagRowsHTML(D) + spotlightHTML(D) : grid;
      bindBanner();
    };
    const go = (k, push) => {
      cur = k;
      bar.querySelectorAll('[data-k]').forEach(x => { const on = x.dataset.k === k; x.classList.toggle('on', on); x.setAttribute('aria-selected', on); if (on) x.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
      body();
      if (push) history.replaceState(null, '', k === 'all' ? location.pathname + location.search : '#' + k);
    };
    bar.onclick = e => { const b = e.target.closest('[data-k]'); if (b && b.dataset.k !== cur) go(b.dataset.k, true); };
    bar.onkeydown = e => {
      if (!/^Arrow(Left|Right)$/.test(e.key)) return;
      const bs = [...bar.querySelectorAll('[data-k]')], i = bs.findIndex(x => x.dataset.k === cur);
      const n = bs[(i + (e.key === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length]; n.focus(); go(n.dataset.k, true);
    };
    if (cur === 'etc') go('all');   // '기타'는 데이터를 본 뒤에 다시 골라요
    window.hwaSkel && window.hwaSkel(panel, 1, 'sk-card');
    const want = location.hash.slice(1);
    try { D = await load(); } catch (e) { console.error(e); panel.innerHTML = '<p class="st-empty">작품을 불러오지 못했어요. 잠시 후 다시 열어 주세요.</p>'; return; }
    if (of('etc').length) bar.insertAdjacentHTML('beforeend', tabHTML(KINDS.find(t => t[0] === 'etc')));
    bar.querySelectorAll('[data-k]').forEach(x => { x.querySelector('span').textContent = of(x.dataset.k).length || ''; });
    go(want === 'etc' && of('etc').length && cur === 'all' ? 'etc' : cur);
  }


  function artistView(box, D, a) {
    if (!a) { box.innerHTML = '<p class="st-empty">작가를 찾지 못했어요. <a href="store.html">스토어로 돌아가기</a></p>'; return; }
    document.title = `${a.title} — 화커뮤니티 스토어`;
    navCur('store.html?view=artists');
    const list = D.products.filter(p => p.artist === a.id);
    box.innerHTML = `<p class="st-back"><a href="store.html?view=artists">← 작가들 소개</a></p>
      <article class="st-artist">
        ${safeImg(a.image) ? `<figure class="st-artist-fig"><img src="${esc(safeImg(a.image))}" alt="${esc(a.title)} 작가의 그림"></figure>` : ''}
        <div><p class="st-kind">작가</p><h2 class="st-title">${esc(a.title)}</h2>${a.line ? `<p class="st-lead">${esc(a.line)}</p>` : ''}
        <div class="st-story">${para(a.story)}</div></div>
      </article>
      <section class="st-sec"><h2 class="st-h">${esc(a.title)}의 작품</h2>
        ${list.length ? `<ul class="st-grid">${list.map(p => card(p, D)).join('')}</ul>` : '<p class="st-empty">작품을 준비하고 있어요.</p>'}</section>`;
  }

  function itemView(box, D, p) {
    if (!p) { box.innerHTML = '<p class="st-empty">작품을 찾지 못했어요. <a href="store.html">스토어로 돌아가기</a></p>'; return; }
    document.title = `${p.title} — 화커뮤니티 스토어`;
    const a = D.artist(p.artist), imgs = [p.image, p.image2].map(safeImg).filter(Boolean), ok = buyable(p), st = stateLabel(p);
    box.innerHTML = `<p class="st-back"><a href="store.html">← 스토어</a></p>
      <article class="st-item">
        <div class="st-gallery">${imgs.length ? imgs.map((u, i) => `<img src="${esc(u)}" alt="${i ? '' : esc(p.title)}">`).join('') : '<span class="st-noimg">그림 준비 중</span>'}</div>
        <div class="st-info">
          <p class="st-kind">${esc(p.kind || '')}</p>
          <h2 class="st-title">${esc(p.title)}</h2>
          ${a ? `<p class="st-by"><a href="store.html?artist=${encodeURIComponent(a.id)}">${esc(a.title)}</a> 작가</p>` : ''}
          <p class="st-price-lg">${won(p.price)}</p>
          ${shareLine(p)}
          <div class="st-buy">
            <label class="st-qty"><span>수량</span><input type="number" id="st-n" min="1" max="20" value="1"${ok ? '' : ' disabled'}></label>
            <button type="button" class="st-btn" id="st-add"${ok ? '' : ' disabled'}>${ok ? '장바구니에 담기' : esc(st || '구매할 수 없어요')}</button>
          </div>
          ${!S.open ? '<p class="st-note">스토어는 사업자 등록을 마친 뒤 문을 열어요. 지금은 작품과 이야기만 먼저 보여 드려요.</p>' : ''}
          ${p.story ? `<h3 class="st-sub">작품 이야기</h3><div class="st-story">${para(p.story)}</div>` : ''}
          ${a && a.story ? `<h3 class="st-sub">작가 이야기</h3><div class="st-story">${para(a.story)}</div>` : ''}
          <p class="st-policy"><a href="store-about.html#guide">배송 · 교환 · 환불 안내</a></p>
        </div>
      </article>${(() => { const more = a ? D.products.filter(x => x.artist === a.id && x.id !== p.id) : [];
        return more.length ? `<section class="st-sec"><h2 class="st-h">이 작가의 다른 작품</h2>${rowHTML(more, D)}</section>` : ''; })()}`;
    const add = $('st-add');
    if (ok) add.onclick = () => {
      const n = Math.max(1, Math.min(20, parseInt($('st-n').value, 10) || 1));
      cart.add(p.id, n);
      add.textContent = '담았어요'; setTimeout(() => { add.textContent = '장바구니에 담기'; }, 1600);
      if (confirm('장바구니에 담았어요. 장바구니로 갈까요?')) location.href = 'cart.html';
    };
  }

  /* ── 장바구니 · 주문서 ── */
  const shipFee = sub => sub <= 0 ? 0 : (S.freeShippingOver && sub >= S.freeShippingOver ? 0 : (S.shippingFee || 0));

  async function cartPage(box) {
    window.hwaSkel && window.hwaSkel(box, 1, 'sk-card');
    let D;
    try { D = await load(); } catch (e) { console.error(e); box.innerHTML = '<p class="st-empty">장바구니를 불러오지 못했어요.</p>'; return; }
    const draw = () => {
      const c = cart.get(), rows = Object.entries(c).map(([id, n]) => ({ p: D.product(id), n })).filter(r => r.p);
      // 사라졌거나 숨긴 작품은 장바구니에서도 빼요
      if (rows.length !== Object.keys(c).length) cart.set(Object.fromEntries(rows.map(r => [r.p.id, r.n])));
      if (!rows.length) { box.innerHTML = '<p class="st-empty">장바구니가 비어 있어요. <a href="store.html">작품 보러 가기</a></p>'; return; }
      const sub = rows.reduce((s, r) => s + (Number(r.p.price) || 0) * r.n, 0), ship = shipFee(sub), allOk = rows.every(r => buyable(r.p));
      box.innerHTML = `<ul class="st-cart">${rows.map(({ p, n }) => `<li>
          <span class="st-cart-img">${safeImg(p.image) ? `<img src="${esc(safeImg(p.image))}" alt="">` : ''}</span>
          <div><a href="store.html?item=${encodeURIComponent(p.id)}"><b>${esc(p.title)}</b></a><small>${won(p.price)}${buyable(p) ? '' : ` · ${esc(stateLabel(p))}`}</small></div>
          <input type="number" min="0" max="20" value="${n}" data-q="${esc(p.id)}" aria-label="${esc(p.title)} 수량">
          <span class="st-cart-sum">${won((Number(p.price) || 0) * n)}</span></li>`).join('')}</ul>
        <dl class="st-total"><dt>상품</dt><dd>${won(sub)}</dd><dt>배송비</dt><dd>${ship ? won(ship) : '무료'}</dd><dt class="st-grand">합계</dt><dd class="st-grand">${won(sub + ship)}</dd></dl>
        ${S.freeShippingOver && sub < S.freeShippingOver ? `<p class="st-note">${won(S.freeShippingOver)} 이상이면 배송비가 무료예요.</p>` : ''}
        <form class="st-order" id="st-order" novalidate>
          <h2 class="st-h">받는 분</h2>
          <label><span>이름</span><input name="name" autocomplete="name" required maxlength="30"></label>
          <label><span>휴대전화</span><input name="phone" type="tel" autocomplete="tel" required maxlength="20" placeholder="010-0000-0000"></label>
          <label><span>이메일 (주문 안내를 받을 곳)</span><input name="email" type="email" autocomplete="email" required maxlength="80"></label>
          <label><span>우편번호</span><input name="zip" autocomplete="postal-code" required maxlength="10"></label>
          <label class="wide"><span>주소</span><input name="address" autocomplete="street-address" required maxlength="120"></label>
          <label class="wide"><span>상세 주소</span><input name="address2" maxlength="80"></label>
          <label class="wide"><span>배송 메모 (선택)</span><input name="memo" maxlength="100"></label>
          <label class="st-agree wide"><input type="checkbox" name="agree" required><span>주문 정보(이름 · 연락처 · 주소)를 배송과 주문 안내에만 쓰는 데 동의해요. <a href="privacy.html" target="_blank" rel="noopener">개인정보처리방침</a> · <a href="store-about.html#guide" target="_blank" rel="noopener">배송 · 교환 · 환불 안내</a></span></label>
          <div id="st-pay-methods" class="wide"></div><div id="st-pay-agree" class="wide"></div>
          <p class="st-err wide" id="st-err" role="alert" hidden></p>
          <button class="st-btn wide" type="submit" id="st-pay"${S.open && allOk ? '' : ' disabled'}>${!S.open ? '스토어 오픈 준비 중이에요' : allOk ? `${won(sub + ship)} 결제하기` : '살 수 없는 작품이 있어요'}</button>
          ${!S.open ? '<p class="st-note wide">사업자 등록을 마친 뒤 결제를 열어요. 장바구니는 이 브라우저에 남아 있어요.</p>' : ''}
        </form>`;
      box.querySelectorAll('[data-q]').forEach(i => i.onchange = () => { cart.qty(i.dataset.q, Math.max(0, parseInt(i.value, 10) || 0)); draw(); });
      const f = $('st-order');
      f.onsubmit = e => { e.preventDefault(); if (S.open && allOk) checkout(f, rows); };
    };
    draw();
  }

  /* 결제: 1) 서버가 주문서를 만들고 금액을 다시 계산 → 2) 결제위젯에서 결제 → 3) order.html 에서 서버가 금액 확인 후 승인 */
  let widgets = null, prepared = null;
  async function checkout(f, rows) {
    const err = $('st-err'), btn = $('st-pay'), say = m => { err.textContent = m; err.hidden = !m; };
    say('');
    const v = n => (f.elements[n].value || '').trim();
    if (!f.reportValidity() || !f.elements.agree.checked) { say('받는 분 정보와 동의를 확인해 주세요.'); return; }
    if (!S.clientKey || !S.apiBase) { say('결제 설정이 아직 끝나지 않았어요.'); return; }
    btn.disabled = true;
    try {
      if (!prepared) {
        const r = await fetch(S.apiBase.replace(/\/$/, '') + '/prepareOrder', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: rows.map(r => ({ id: r.p.id, qty: r.n })), buyer: { name: v('name'), phone: v('phone'), email: v('email'), zip: v('zip'), address: v('address'), address2: v('address2'), memo: v('memo') } })
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.message || '주문서를 만들지 못했어요.');
        prepared = j; // { orderId, orderName, amount }
        await loadToss();
        widgets = window.TossPayments(S.clientKey).widgets({ customerKey: window.TossPayments.ANONYMOUS });
        await widgets.setAmount({ currency: 'KRW', value: prepared.amount });
        await Promise.all([widgets.renderPaymentMethods({ selector: '#st-pay-methods', variantKey: 'DEFAULT' }), widgets.renderAgreement({ selector: '#st-pay-agree', variantKey: 'AGREEMENT' })]);
        f.querySelectorAll('input').forEach(i => { if (i.type !== 'checkbox') i.readOnly = true; });
        box_lock();
        btn.textContent = `${won(prepared.amount)} 결제하기`; btn.disabled = false;
        say('결제 수단을 고른 뒤 결제하기를 눌러 주세요.');
        return;
      }
      const base = location.href.replace(/[^/]*$/, '');
      await widgets.requestPayment({
        orderId: prepared.orderId, orderName: prepared.orderName,
        customerName: v('name'), customerEmail: v('email'), customerMobilePhone: v('phone').replace(/\D/g, ''),
        successUrl: base + 'order.html', failUrl: base + 'order.html?fail=1'
      });
    } catch (e) {
      console.error(e); say(e && e.message ? e.message : '결제를 시작하지 못했어요. 잠시 후 다시 해 주세요.'); btn.disabled = false;
    }
  }
  const box_lock = () => document.querySelectorAll('[data-q]').forEach(i => { i.disabled = true; });
  function loadToss() {
    if (window.TossPayments) return Promise.resolve();
    return new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://js.tosspayments.com/v2/standard'; s.onload = ok; s.onerror = () => no(new Error('결제 모듈을 불러오지 못했어요.')); document.head.appendChild(s); });
  }

  /* ── 결제 결과 ── */
  async function orderPage(box) {
    const p = new URLSearchParams(location.search);
    if (p.get('fail')) {
      box.innerHTML = `<div class="st-result"><h2 class="st-title">결제가 끝나지 않았어요</h2><p>${esc(p.get('message') || '결제를 취소했거나 문제가 생겼어요.')}</p><p class="st-note">돈은 빠져나가지 않았어요. 장바구니는 그대로 남아 있어요.</p><a class="st-btn" href="cart.html">장바구니로 돌아가기</a></div>`;
      return;
    }
    const paymentKey = p.get('paymentKey'), orderId = p.get('orderId'), amount = Number(p.get('amount'));
    if (!paymentKey || !orderId || !amount || !S.apiBase) { box.innerHTML = '<p class="st-empty">주문 정보를 찾지 못했어요. <a href="store.html">스토어로 돌아가기</a></p>'; return; }
    box.innerHTML = '<p class="st-empty">결제를 확인하고 있어요. 창을 닫지 말아 주세요…</p>';
    try {
      const r = await fetch(S.apiBase.replace(/\/$/, '') + '/confirmPayment', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ paymentKey, orderId, amount }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.message || '결제를 확인하지 못했어요.');
      cart.clear();
      history.replaceState(null, '', 'order.html?done=' + encodeURIComponent(orderId));
      box.innerHTML = `<div class="st-result"><h2 class="st-title">주문이 들어왔어요</h2>
        <p>주문번호 <b>${esc(orderId)}</b> · ${won(j.amount)}</p>
        <p>보내 주신 마음이 작가에게 닿도록 정성껏 포장해서 보내 드릴게요. 주문 안내는 적어 주신 이메일로 가요.</p>
        ${j.receiptUrl && /^https:\/\//.test(j.receiptUrl) ? `<p><a href="${esc(j.receiptUrl)}" target="_blank" rel="noopener">영수증 보기 ↗</a></p>` : ''}
        <a class="st-btn" href="store.html">스토어로 돌아가기</a></div>`;
    } catch (e) {
      console.error(e);
      box.innerHTML = `<div class="st-result"><h2 class="st-title">결제를 확인하지 못했어요</h2><p>${esc(e.message)}</p><p class="st-note">결제가 됐는지 헷갈리면 주문번호 <b>${esc(orderId)}</b>와 함께 <a href="mailto:${esc(S.seller && S.seller.email || 'hwacommunity@gmail.com')}">이메일</a>로 알려 주세요.</p></div>`;
    }
  }

  /* ── 판매자 정보 · 배송 숫자 채우기 (store-about.html 이용 안내, 스토어 아래쪽) ── */
  function fillSeller() {
    const s = S.seller || {}, L = { name: '상호', ceo: '대표', regNo: '사업자등록번호', mailOrderNo: '통신판매업 신고', address: '주소', phone: '고객센터', email: '이메일' };
    document.querySelectorAll('[data-seller]').forEach(el => {
      const rows = Object.keys(L).filter(k => s[k]).map(k => `<span>${L[k]} ${esc(s[k])}</span>`);
      el.innerHTML = rows.length > 1 ? rows.join('') : '<span>판매자 정보는 사업자 등록을 마친 뒤 이곳에 적어요.</span>';
    });
    document.querySelectorAll('[data-ship]').forEach(el => { const k = el.dataset.ship; if (S[k] != null) el.textContent = won(S[k]); });
  }

  document.addEventListener('DOMContentLoaded', () => {
    badge(); fillSeller();
    if (S.open) document.querySelectorAll('[data-store-closed]').forEach(el => { el.hidden = true; });
    const box = $('st-app'); if (!box) return;
    const page = box.dataset.page;
    if (page === 'store') storePage(box);
    else if (page === 'cart') cartPage(box);
    else if (page === 'order') orderPage(box);
  });
})();
