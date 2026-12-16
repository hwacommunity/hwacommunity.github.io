/* 웨비나 — 관리자 페이지에서 등록한 웨비나(Firestore webinars)만 보여요.
 *   title, sub, area(주제, 스터디와 같은 목록), date('YYYY-MM-DD'), time, duration(분), place, speaker
 *   closed: true면 신청을 받지 않아요 (지난 날짜도 자동으로 마감돼요)
 */

(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const DOW = ['일', '월', '화', '수', '목', '금', '토'];
  const pad = n => String(n).padStart(2, '0');
  const today = (d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`)(new Date());
  const md = s => { if (!/^\d{4}-\d\d-\d\d$/.test(s || '')) return esc(s); const d = new Date(s + 'T00:00'); return window.hwaLang === 'en' ? d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : `${d.getMonth() + 1}월 ${d.getDate()}일 (${DOW[d.getDay()]})`; };
  const MIC = '<span class="ico-circle"><svg class="ico"><use href="#i-mic"/></svg></span>';

  function draw(grid, items) {
    const all = items.filter(x => x && x.title).sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const T = window.hwaTopics || [];
    const Q = (window.hwaQuery || '').toLowerCase();
    const hit = x => !Q || [x.title, x.sub, x.speaker, x.area, x.place].some(v => String(v || '').toLowerCase().includes(Q));
    const list = (T.length ? all.filter(x => T.includes(x.area)) : all).filter(hit);
    if (!list.length) {
      // 스터디와 같은 '준비 중' 자리(같은 카드 모양): 첫 칸에만 안내, 나머지는 흐린 빈 칸
      const EN = window.hwaLang === 'en';
      const tag = T.length === 1 ? esc(T[0]) : (EN ? 'Webinar' : '웨비나');
      const head = Q && all.length ? (EN ? 'No webinars match your search' : '검색한 내용에 맞는 웨비나가 없어요')
        : all.length
        ? (EN ? 'No webinars on the selected topics yet' : '선택한 주제의 웨비나를 준비하고 있어요')
        : (EN ? 'Our next webinar is in the works' : '다음 웨비나를 준비하고 있어요');
      grid.classList.add('is-empty');
      grid.innerHTML = '<ul class="ed-list">' + [0, 1, 2].map(i => `<li class="ed-card ed-slot${i ? ' ed-ghost' : ''}" aria-hidden="${i ? 'true' : 'false'}">
          <span class="ed-thumb ed-thumb-slot"></span>
          ${i ? '' : `<span class="ed-body"><span class="ed-tag">${tag}<i>${EN ? 'Coming soon' : '준비 중'}</i></span><h3>${head}</h3><p>일정이 정해지면 이곳과 공지사항으로 알려 드릴게요.</p></span>`}
        </li>`).join('') + '</ul>';
      return;
    }
    grid.classList.remove('is-empty');
    grid.innerHTML = list.map((w, i) => {
      const closed = w.closed === true || (w.date && w.date < today);
      return `<div class="webinar-card${closed ? ' is-closed' : ''}">
        <div class="webinar-no">WEBINAR ${pad(i + 1)}${w.area ? `<span class="webinar-area">· ${esc(w.area)}</span>` : ''}</div>
        <div class="webinar-title">${esc(w.title)}${w.sub ? `<span>${esc(w.sub)}</span>` : ''}</div>
        <div class="date-box"><div><div class="lbl">일시</div><div class="val">${md(w.date)}<br><small>${esc(w.time)}</small></div></div><div><div class="lbl">진행</div><div class="val">${w.duration ? esc(w.duration) + (window.hwaLang === 'en' ? ' min' : '분') : '&nbsp;'}<br><small>${esc(w.place || 'Zoom')}</small></div></div></div>
        ${w.speaker ? `<div class="webinar-speaker">${MIC}<span>${window.hwaLang === 'en' ? 'Speaker' : '발표'} <strong>${esc(w.speaker)}</strong></span></div>` : ''}
        ${closed ? '<button class="webinar-apply" disabled>신청이 마감됐어요</button>' : `<button class="webinar-apply" data-webinar="${esc(w.title)}">신청하기</button>`}
      </div>`;
    }).join('');
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const grid = document.querySelector('#webinar .webinar-grid'); if (!grid) return;
    window.hwaSkel(grid, 3, 'sk-card');
    const remote = window.hwaContent ? await window.hwaContent('webinars') : null;
    draw(grid, remote || []);
    document.addEventListener('hwa:topics', () => draw(grid, remote || []));
  });
})();

/* 웨비나 / 스터디 탭 전환 + 주제 필터(오른쪽 끝 아이콘)
 * - 탭을 누르면 해당 목록만 보여요. 주소 #webinar · #study 로 바로 열 수 있어요.
 * - 고른 주제는 window.hwaTopics 에 담기고, 'hwa:topics' 이벤트로 두 목록에 알려요.
 */
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const T = s => window.hwaT ? window.hwaT(s) : s;
  window.hwaTopics = [];
  document.addEventListener('DOMContentLoaded', () => {
    const tabs = [...document.querySelectorAll('.ws-tabs [data-panel]')]; if (!tabs.length) return;
    const show = (name, focus) => {
      tabs.forEach(t => {
        const on = t.dataset.panel === name;
        t.classList.toggle('on', on); t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
        $(t.dataset.panel).hidden = !on;
        if (on && focus) t.focus();
      });
    };
    const fromHash = () => (location.hash === '#study' ? 'study' : 'webinar');
    tabs.forEach((t, i) => {
      t.addEventListener('click', e => { e.preventDefault(); show(t.dataset.panel); history.replaceState(null, '', '#' + t.dataset.panel); });
      t.addEventListener('keydown', e => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
        show(n.dataset.panel, true); history.replaceState(null, '', '#' + n.dataset.panel);
      });
    });
    show(fromHash());
    if (location.hash === '#study' || location.hash === '#webinar') {
      requestAnimationFrame(() => { const bar = document.querySelector('.ws-bar'); if (bar) window.scrollTo(0, bar.getBoundingClientRect().top + scrollY - 96); });
    }
    window.addEventListener('hashchange', () => show(fromHash()));

    /* 검색: 입력하는 대로 두 목록을 걸러요 (주제 필터와 함께 적용돼요) */
    const form = $('ws-search'), q = $('ws-q');
    window.hwaQuery = '';
    if (form && q) {
      let st = 0;
      form.addEventListener('submit', e => e.preventDefault());
      q.addEventListener('input', () => { clearTimeout(st); st = setTimeout(() => {
        window.hwaQuery = q.value.trim();
        document.dispatchEvent(new CustomEvent('hwa:topics', { detail: (window.hwaTopics || []).slice() }));
      }, 150); });
    }

    /* 주제 필터 */
    const btn = $('ws-filter-btn'), menu = $('ws-filter-menu'), chips = $('ws-filter-chips'), active = $('ws-active');
    const AREAS = window.HWA_AREAS || [];
    let pick = [];
    const drawChips = () => {
      chips.innerHTML = AREAS.map(a => `<button type="button" role="menuitemcheckbox" class="ws-opt" aria-checked="${pick.includes(a)}" data-a="${esc(a)}"><span class="ws-box" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>${esc(T(a))}</button>`).join('');
    };
    const apply = () => {
      window.hwaTopics = pick.slice();
      $('ws-filter-n').textContent = pick.length || '';
      btn.classList.toggle('on', pick.length > 0);
      active.hidden = !pick.length;
      const names = pick.map(a => `<b>${esc(T(a))}</b>`).join(', ');
      active.innerHTML = `<span>${window.hwaLang === 'en' ? `Showing: ${names}` : `${names} 주제만 보고 있어요`}</span><button type="button" class="ws-clear" data-clear>${esc(T('전체 보기'))}</button>`;
      document.dispatchEvent(new CustomEvent('hwa:topics', { detail: pick.slice() }));
    };
    const open = v => {
      menu.hidden = !v; btn.setAttribute('aria-expanded', String(v));
      if (v) { pick = window.hwaTopics.slice(); drawChips(); const f = chips.querySelector('button'); if (f) f.focus(); }
    };
    btn.addEventListener('click', e => { e.stopPropagation(); open(menu.hidden); });
    chips.addEventListener('click', e => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const a = b.dataset.a; pick = pick.includes(a) ? pick.filter(x => x !== a) : [...pick, a];
      drawChips(); apply();
    });
    $('ws-filter-reset').addEventListener('click', () => { pick = []; drawChips(); apply(); });
    $('ws-filter-done').addEventListener('click', () => { open(false); btn.focus(); });
    active.addEventListener('click', e => { if (!e.target.closest('[data-clear]')) return; pick = []; apply(); });
    document.addEventListener('click', e => { if (!menu.hidden && e.target.isConnected && !e.target.closest('#ws-filter')) open(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { open(false); btn.focus(); } });
  });
})();
