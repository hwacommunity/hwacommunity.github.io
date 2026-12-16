/* 화커뮤니티 모션 (토스 회사소개 페이지의 움직임을 참고)
 * 1. 아래로 스크롤하면 상단 메뉴가 숨고, 위로 올리면 다시 나와요.
 * 2. 큰 제목은 단어마다 아래에서 흐릿하게 떠올라요. (투명 → 또렷, 24px 위로, 블러 16px → 0)
 * 3. 문단·카드는 블러가 걷히며 살짝 떠올라요. 같은 묶음은 차례로 나와요.
 * 4. 소개 페이지 Activities: 문구가 한 줄씩 크게 떠오르고, 카드가 덮을수록 작아지며 사라져요.
 * 5. 카드 사진은 스크롤에 따라 살짝 다른 속도로 움직여요(패럴랙스).
 * 6. 소개 페이지 Culture: 마우스를 올린 모토가 밝아져요.
 * 7. 소개 페이지 Vision 사진 3장은 스크롤에 따라 1열부터 차례로 올라와요.
 * 9. 브랜드 페이지 和: 스크롤하면 큰 로고가 흐림에서 또렷해지며 제자리를 찾아요.
 * 8. 구성원 카드·브랜드 블록처럼 줄 맞춰 놓인 카드는 열 순서대로(왼쪽부터) 떠올라요.
 * 움직임 줄이기 설정을 켠 사람에게는 모두 꺼져요. */
(function () {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;

  /* 1. 스크롤 방향에 따라 메뉴 숨기기 */
  function navAutoHide() {
    const nav = document.getElementById('hwa-nav');
    if (!nav) return;
    let lastY = scrollY, acc = 0, raf = 0;
    const busy = () => nav.classList.contains('mega-on') || nav.querySelector('.nav-links.open') || document.querySelector('.hwa-overlay.open, .hwa-overlay.active');
    const tick = () => {
      raf = 0;
      const y = scrollY, dy = y - lastY; lastY = y;
      if (y < 120 || busy()) { nav.classList.remove('nav-hide'); acc = 0; return; }
      acc = (Math.sign(dy) === Math.sign(acc)) ? acc + dy : dy;
      if (acc > 24) nav.classList.add('nav-hide');
      else if (acc < -12) nav.classList.remove('nav-hide');
    };
    addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(tick); }, { passive: true });
    nav.addEventListener('focusin', () => nav.classList.remove('nav-hide'));
  }

  /* 2. 단어별 등장: 글자 노드를 단어 단위로 감싸요(줄바꿈·강조 span은 그대로) */
  function splitWords(el) {
    if (el.dataset.split) return; el.dataset.split = '1';
    let i = 0;
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const parts = n.textContent.split(/(\s+)/);
          const frag = document.createDocumentFragment();
          parts.forEach(t => {
            if (!t) return;
            if (/^\s+$/.test(t)) { frag.appendChild(document.createTextNode(t)); return; }
            const s = document.createElement('span');
            s.className = 'mw'; s.style.setProperty('--d', (i++ * 70) + 'ms'); s.textContent = t;
            frag.appendChild(s);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== 'BR' && !n.classList.contains('roll-slot')) walk(n);
      });
    };
    walk(el);
    el.classList.add('mw-wrap');
  }

  function reveals() {
    const words = [...document.querySelectorAll('[data-words], .section-title, .ab-title h1, .ab-vision h2, .ab-h2, .ms-title, .sv-t, .sf-t, .pt-title, .pt-h, .cu-title, .hw-call-t')];
    const rises = [...document.querySelectorAll('[data-rise], .ab-vision p, .hx-head, .hx-body > *, .hx-more, .mz-lead, .pr-lead'
      + ', .mb-row > .ab-label, .ms-sec .ab-label, .ms-lead, .ms-meta'
      + ', .br-lead, .br-head, .br-desc, .br-logo > *, .br-rules > li, .br-colors > li, .br-fonts > *, .br-voice > li, .bd-sec .ab-label, .bd-rule, .bd-colors > li')];
    // 같은 부모 안의 차례
    rises.forEach(el => {
      const sib = [...el.parentElement.children].filter(c => rises.includes(c));
      el.style.setProperty('--d', (sib.indexOf(el) * 90) + 'ms');
      el.classList.add('mr');
    });
    // 8. 격자 카드는 같은 줄 안에서 왼쪽부터 차례로 (윗줄을 기다리지 않아요)
    const cols = () => document.querySelectorAll('.mb-grid, .br-colors, .br-fonts, .br-voice, .br-rules, .br-logo, .bd-rules, .bd-colors').forEach(g => {
      const kids = [...g.children].filter(c => rises.includes(c)); if (!kids.length) return;
      const tops = [...new Set(kids.map(k => k.offsetTop))];
      kids.forEach(k => { const row = kids.filter(x => x.offsetTop === k.offsetTop); k.style.setProperty('--d', (row.indexOf(k) * 120) + 'ms'); });
      return tops;
    });
    rises.push(...document.querySelectorAll('.mb-card'));
    document.querySelectorAll('.mb-card').forEach(el => el.classList.add('mr'));
    cols(); addEventListener('resize', cols);
    words.forEach(splitWords);
    const all = [...words, ...rises];
    if (reduce || !('IntersectionObserver' in window)) { all.forEach(e => e.classList.add('m-in')); return; }
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('m-in'); io.unobserve(e.target); }
    }), { threshold: 0.18, rootMargin: '0px 0px -6% 0px' });
    all.forEach(e => io.observe(e));
  }

  /* 4. Activities: 문구가 떠오르고, 카드 6장이 열마다 다른 속도로 올라와 2행 3열로 맞춰져요 */
  function acts() {
    const sec = document.querySelector('.ab-acts'); if (!sec) return;
    const head = sec.querySelector('.ac-head'), stage = sec.querySelector('.ac-stage');
    const cards = [...sec.querySelectorAll('.ac-card')];
    sec.querySelectorAll('.ac-line').forEach((l, i) => l.style.setProperty('--d', (i * 140) + 'ms'));
    if (reduce || !('IntersectionObserver' in window)) { head.classList.add('m-in'); return; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { head.classList.add('m-in'); io.disconnect(); } }), { threshold: 0.3 });
    io.observe(head);
    const COLS = [ // 열마다 출발 시점과 올라올 거리(무대 높이 배수)가 달라요 → 속도가 달라 보여요
      { start: 0.22, dist: 0.80 },
      { start: 0.00, dist: 3.40 },
      { start: 0.42, dist: 1.90 },
    ];
    const END = 0.8, ease = t => 1 - Math.pow(1 - t, 3), clamp = v => Math.min(1, Math.max(0, v));
    const mq = matchMedia('(max-width: 860px)');
    let raf = 0;
    const tick = () => {
      raf = 0;
      if (mq.matches) { cards.forEach(c => c.style.removeProperty('--ty')); head.style.setProperty('--sc', 1); head.style.setProperty('--op', 1); return; }
      const r = sec.getBoundingClientRect(), H = stage.offsetHeight;
      const p = clamp(((parseFloat(getComputedStyle(stage).top) || 0) - r.top) / Math.max(1, r.height - H));
      cards.forEach((c, i) => {
        const col = COLS[i % 3];
        const t = ease(clamp((p - col.start) / (END - col.start)));
        c.style.setProperty('--ty', ((1 - t) * col.dist * H).toFixed(1) + 'px');
      });
      const f = clamp((p - 0.22) / 0.4);
      head.style.setProperty('--sc', (1 - f * 0.12).toFixed(4));
      head.style.setProperty('--op', (1 - f).toFixed(4));
    };
    addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(tick); }, { passive: true });
    addEventListener('resize', tick);
    tick();
  }

  /* 5. 패럴랙스 */
  function parallax() {
    if (reduce) return;
    const imgs = [...document.querySelectorAll('.ac-card .ac-bg, .ab-photo img, .hx-photo img, .ab-wide-frame img')];
    if (!imgs.length) return;
    imgs.forEach(i => i.classList.add('m-px'));
    let raf = 0;
    const tick = () => {
      raf = 0;
      const vh = innerHeight;
      imgs.forEach(img => {
        if (!img.isConnected || !img.parentElement) return;
        const r = img.parentElement.getBoundingClientRect();
        if (r.bottom < -50 || r.top > vh + 50) return;
        const p = ((r.top + r.height / 2) - vh / 2) / (vh / 2 + r.height / 2);   // -1(위) ~ 1(아래)
        img.style.setProperty('--py', (p * 6).toFixed(2) + '%');
      });
    };
    addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(tick); }, { passive: true });
    addEventListener('resize', tick);
    tick();
  }

  /* 6. Culture: 마우스를 올린(또는 키보드로 고른) 항목이 밝아져요 */
  function culture() {
    const sec = document.querySelector('.ab-culture'); if (!sec) return;
    const items = [...sec.querySelectorAll('.cu-item')];
    const set = i => {
      items.forEach((el, k) => el.classList.toggle('is-on', k === i));
    };
    items.forEach((el, i) => {
      el.tabIndex = 0;
      el.addEventListener('mouseenter', () => set(i));
      el.addEventListener('focus', () => set(i));
    });
    set(0);
  }

  /* 7. Vision 사진 3장: 스크롤하면 1열부터 차례로 아래에서 올라와요 */
  function visionRise() {
    const photos = [...document.querySelectorAll('.ab-photos .ab-photo')]; if (!photos.length) return;
    if (reduce) return;
    const wrap = photos[0].parentElement, mq = matchMedia('(max-width: 860px)');
    const ease = t => 1 - Math.pow(1 - t, 3), clamp = v => Math.min(1, Math.max(0, v));
    let raf = 0;
    const tick = () => {
      raf = 0;
      if (mq.matches) { photos.forEach(el => { el.style.removeProperty('--vy'); el.style.removeProperty('--vo'); }); return; }
      const r = wrap.getBoundingClientRect(), vh = innerHeight;
      const p = clamp((vh - r.top) / (vh * 0.85));        // 사진 줄이 화면 아래에 닿으면 0, 충분히 올라오면 1
      photos.forEach((el, i) => {
        const t = ease(clamp((p - i * 0.2) / 0.55));
        el.style.setProperty('--vy', ((1 - t) * r.height * 0.6).toFixed(1) + 'px');
        el.style.setProperty('--vo', Math.min(1, 0.15 + t * 1.2).toFixed(3));
      });
    };
    addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(tick); }, { passive: true });
    addEventListener('resize', tick);
    tick();
  }

  /* 9. 브랜드 和: 화면 가운데로 올수록 흐림이 걷히고 크기가 제자리로 와요 */
  function hanFocus() {
    const el = document.querySelector('.bd-han-mark'); if (!el || reduce) return;
    const clamp = v => Math.min(1, Math.max(0, v));
    let raf = 0;
    const tick = () => {
      raf = 0;
      const r = el.getBoundingClientRect(), vh = innerHeight;
      const t = clamp((vh - r.top) / (vh * 0.75));          // 아래에서 들어오면 0, 화면 위쪽 1/4쯤 오면 1
      const e = 1 - Math.pow(1 - t, 3);
      el.style.setProperty('--hb', ((1 - e) * 24).toFixed(1) + 'px');
      el.style.setProperty('--hs', (1.25 - e * 0.25).toFixed(3));
      el.style.setProperty('--ho', (0.15 + e * 0.85).toFixed(3));
    };
    addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(tick); }, { passive: true });
    addEventListener('resize', tick);
    tick();
  }

  const start = () => {
    root.classList.add('motion-ready');
    navAutoHide(); reveals(); acts(); parallax(); culture(); visionRise(); hanFocus();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
