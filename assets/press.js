/* 보도·영상 — 관리자 페이지에서 등록한 자료(Firestore press)만 날짜가 최근인 것부터 보여요.
 *   type('article' | 'video' | 'docu'), title, source, date, url(유튜브면 이 페이지에서 재생), summary, image
 */

(function () {
  const TYPES = { article: '뉴스 기사', video: '뉴스 영상', docu: '다큐멘터리' };
  const SECTIONS = {
    article: ['뉴스 기사', '우울과 고립·은둔 청년 문제를 깊이 있게 다룬 기사를 골라요.', '첫 기사를 고르고 있어요'],
    video: ['뉴스 영상', '짧게 보기 좋은 뉴스 리포트와 인터뷰 영상이에요.', '첫 영상을 고르고 있어요'],
    docu: ['다큐멘터리', '조금 길지만 오래 남는 이야기들이에요.', '첫 다큐멘터리를 고르고 있어요'],
  };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = u => /^(https?:\/\/|assets\/)/.test(u || '') ? u : '';
  const ytId = u => { const m = String(u || '').match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/); return m ? m[1] : ''; };
  const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>';
  const OUT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>';

  document.addEventListener('DOMContentLoaded', async () => {
    const tabs = document.getElementById('pr-tabs'), list = document.getElementById('pr-secs'), dlg = document.getElementById('pr-watch');
    if (!tabs || !list) return;
    let cur = ['article', 'video', 'docu'].find(k => location.hash === '#' + k) || 'article';
    /* 불러오는 동안에도 탭은 먼저 보여요 (개수는 불러온 뒤에 채워요) */
    const preTabs = () => { tabs.innerHTML = Object.entries(TYPES).map(([k, v]) => `<button type="button" role="tab" class="mz-tab${k === cur ? ' on' : ''}" aria-selected="${k === cur}" data-k="${k}">${v}</button>`).join(''); };
    preTabs();
    // 영상 주소(?v=)로 들어오면 처음부터 보는 화면 자리를 잡아 둬요
    if (dlg && new URLSearchParams(location.search).get('v')) { document.body.classList.add('is-watch'); document.getElementById('press').hidden = true; dlg.hidden = false; }
    if (cur !== 'article') { const sp = document.querySelector('.pr-info span'); if (sp) { sp.removeAttribute('data-en'); sp.textContent = (window.hwaL || (k => k))('각 자료의 저작권은 해당 언론사와 방송사에 있어요.', 'Copyright of each item belongs to its news outlet or broadcaster.'); } }
    tabs.onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; cur = b.dataset.k; history.replaceState(null, '', '#' + cur); preTabs(); const sp = document.querySelector('.pr-info span'); if (sp) { sp.removeAttribute('data-en'); sp.textContent = (window.hwaL || (k => k))(cur === 'article' ? '각 자료의 저작권은 해당 언론사와 방송사에 있어요. 원문은 해당 사이트에서 볼 수 있어요.' : '각 자료의 저작권은 해당 언론사와 방송사에 있어요.', cur === 'article' ? 'Copyright of each item belongs to its news outlet or broadcaster. You can read the original on their site.' : 'Copyright of each item belongs to its news outlet or broadcaster.'); } };
    /* 뉴스 기사 탭은 불러오는 동안에도 다 불러온 뒤와 같은 높이의 빈 가판대 자리를 잡아 둬요.
       그래야 아래 콜아웃이 위아래로 움직이지 않아요 (넘기기 화살표가 있었는지는 지난번 방문을 기억해요) */
    if (cur === 'article') {
      const per = matchMedia('(max-width: 720px)').matches ? 3 : 5;
      let nav = false; try { nav = localStorage.getItem('hwa-press-nav') === '1'; } catch (_) {}
      const btn = '<button type="button" class="ns-nav" disabled tabindex="-1"><svg viewBox="0 0 24 24"></svg></button>';
      list.innerHTML = `<li class="mz-sec ns-loading"><div class="ns-stand${nav ? ' has-nav' : ''}" aria-hidden="true">${nav ? `<div class="ns-ctl">${btn}${btn}</div>` : ''}<div class="ns-view"><div class="ns-row">${'<div class="ns-paper is-blank"><span class="ns-sheet"></span></div>'.repeat(per)}</div></div></div><div class="ns-loader"></div></li>`;
      window.hwaSkel(list.querySelector('.ns-loader'), 1, 'sk-card');
    } else window.hwaSkel(list, 3, 'sk-card');
    const topBox = document.getElementById('pr-top');
    // 많이 본 기사 자리도 지난번 줄 수만큼 미리 잡아 둬요 (콜아웃이 움직이지 않게)
    let topN = 0; try { topN = +localStorage.getItem('hwa-press-top') || 0; } catch (_) {}
    if (topBox && cur === 'article' && topN) { topBox.hidden = false; topBox.classList.add('is-ph'); topBox.innerHTML = `<h2 class="pr-top-h">&nbsp;</h2><ol>${'<li><a><span class="pr-top-n">0</span><span class="pr-top-b"><span class="pr-top-t">&nbsp;</span><span class="pr-top-m">&nbsp;</span></span></a></li>'.repeat(topN)}</ol>`; }
    const viewsP = window.hwaViews ? window.hwaViews('press_') : Promise.resolve({});
    // 영상·다큐의 좋아요·의견 수 (누구나 볼 수 있어요)
    const talkP = window.HWA && window.HWA.ready ? window.HWA.ready.then(h => h.talkStats ? h.talkStats() : {}).catch(() => ({})) : Promise.resolve({});
    window.HWA_PRESS = (window.hwaContent ? await window.hwaContent('press') : null) || [];
    const views = await viewsP;
    const talk = await talkP;
    /* 테스트용: 주소에 ?sample=1 을 붙이면 가상의 기사를 보여 줘요 (실제 목록에는 저장되지 않아요) */
    if (/[?&]sample=1\b/.test(location.search)) window.HWA_PRESS = [
      { type: 'article', title: '[테스트] 가판대 미리보기용 가상의 기사 제목이에요', source: '예시신문', date: new Date().toISOString().slice(0, 10), url: 'https://example.com/' },
    ].concat(window.HWA_PRESS || []);
    const all = (window.HWA_PRESS || []).filter(x => x && x.title && TYPES[x.type] && safeUrl(x.url))
      .slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
    /* 검색: 제목·언론사·요약에서 찾아요 (띄어쓰기로 여러 낱말을 모두 포함) */
    const qEl = document.getElementById('pr-q');
    let q = '', items = all;
    const norm = t => String(t || '').toLowerCase().replace(/\s+/g, ' ').trim();
    function filter() {
      const words = norm(q).split(' ').filter(Boolean);
      items = words.length ? all.filter(x => { const h = norm([x.title, x.source, x.summary].join(' ')); return words.every(w => h.includes(w)); }) : all;
    }
    if (qEl && window.hwaL) qEl.placeholder = window.hwaL('제목·언론사 검색', 'Search titles, outlets');
    if (qEl) { let t; qEl.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { q = qEl.value; filter(); start = null; draw(); }, 160); }); }

    const ICON = {
      eye: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/></svg>',
      heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3s-7.6-4.6-9.2-9.4C1.7 7.6 3.8 4.6 7 4.6c2 0 3.5 1.1 5 2.9 1.5-1.8 3-2.9 5-2.9 3.2 0 5.3 3 4.2 6.3-1.6 4.8-9.2 9.4-9.2 9.4z"/></svg>',
      chat: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16v10.5H9.5L5 19.8V16H4z"/></svg>',
    };
    const L = (k, e) => (window.hwaL ? window.hwaL(k, e) : k);
    // 카드 아래 작은 숫자: 조회 · 좋아요 · 의견
    function stats(id) {
      const v = views['press_' + id] || 0, t = talk[id] || {};
      return `<span title="${L('조회', 'Views')}"><span class="sr-only">${L('조회', 'Views')}</span>${ICON.eye}${v}</span>`
        + `<span title="${L('좋아요', 'Likes')}"><span class="sr-only">${L('좋아요', 'Likes')}</span>${ICON.heart}${t.likes || 0}</span>`
        + `<span title="${L('댓글', 'Comments')}"><span class="sr-only">${L('댓글', 'Comments')}</span>${ICON.chat}${t.comments || 0}</span>`;
    }
    function restat(id) { document.querySelectorAll(`.pr-stats[data-sid="${CSS.escape(id)}"]`).forEach(el => { el.innerHTML = stats(id); }); }
    function card(x) {
      const yt = ytId(x.url), vid = x.type !== 'article', img = safeUrl(x.image) || (yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : '');
      const date = esc(String(x.date || '').replace(/-/g, '.'));
      const thumb = img ? `<img src="${esc(img)}" alt="" loading="lazy">` : `<span class="pr-type">${esc(x.source || TYPES[x.type])}</span><span class="pr-ttl">${esc(x.title)}</span>`;
      const badge = vid ? `<span class="pr-play">${PLAY}</span>` : '';
      const watchable = yt && x.id;
      const attrs = (watchable ? `href="press.html?v=${encodeURIComponent(x.id)}" data-watch="${esc(x.id)}"` : `href="${esc(x.url)}" target="_blank" rel="noopener"`) + ` data-id="${esc(x.id || '')}"`;
      return `<li><a class="pr-card pr-${x.type}" ${attrs}>
        <span class="pr-thumb${img ? ' has-img' : ''}">${thumb}${badge}</span>
        <span class="pr-body">
          <span class="pr-meta">${esc(TYPES[x.type])}${x.source ? ' · ' + esc(x.source) : ''}${date ? ' · ' + date : ''}</span>
          <h3>${esc(x.title)}</h3>
          ${x.summary ? `<p>${esc(x.summary)}</p>` : ''}
          ${vid && x.id ? `<span class="pr-stats" data-sid="${esc(x.id)}">${stats(x.id)}</span>` : ''}
          <span class="pr-go">${watchable ? '보러 가기' : '원문 보기'}${watchable ? '' : OUT}</span>
        </span></a></li>`;
    }

    /* 뉴스 기사: 가판대 선반에 신문이 꽂혀 있어요. 마우스를 올리면 한 부가 쑥 올라와요 */
    function paper(x, i) {
      const date = esc(String(x.date || '').replace(/-/g, '.')), img = safeUrl(x.image);
      return `<a class="ns-paper" data-id="${esc(x.id || '')}" data-y="${esc(String(x.date || '').slice(0, 4))}" href="${esc(x.url)}" target="_blank" rel="noopener" style="--i:${i};--r:${((i * 37) % 5 - 2) * .6}deg">
        <span class="ns-sheet">
          <span class="ns-mast">${esc(x.source || '뉴스')}</span>
          <span class="ns-date">${date}</span>
          <span class="ns-head">${esc(x.title)}</span>
          ${img ? `<span class="ns-img"><img src="${esc(img)}" alt="" loading="lazy"></span>` : ''}
          <span class="ns-lines" aria-hidden="true">${'<i></i>'.repeat(90)}</span>
        </span>
      </a>`;
    }
    function blank(i, soon) {
      return `<div class="ns-paper is-blank" style="--i:${i};--r:${((i * 37) % 5 - 2) * .6}deg"${i ? ' aria-hidden="true"' : ''}>
        <span class="ns-sheet">
          <span class="ns-mast">${i ? '' : '화커뮤니티'}</span>
          <span class="ns-date"></span>
          <span class="ns-head">${i ? '' : soon}</span>
          <span class="ns-lines" aria-hidden="true">${'<i></i>'.repeat(90)}</span>
        </span>
      </div>`;
    }
    /* 가판대 한 줄: 새 기사가 오른쪽에 쌓이고, 칸이 넘치면 가장 왼쪽(오래된) 기사부터 흐려져 사라져요.
       양옆 화살표로 옮겨 가며 지난 기사를 볼 수 있어요. */
    const mobile = () => matchMedia('(max-width: 720px)').matches;
    let start = null;          // 보이는 첫 신문의 순서 (null = 가장 최근 쪽 끝)
    const CHEV = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
    function stand(mine, soon) {
      if (!mine.length && q) return `<p class="ns-none">‘${esc(q)}’에 맞는 기사가 없어요.</p>`;
      const per = mobile() ? 3 : 5;
      const old = mine.slice().reverse();           // 왼쪽이 오래된 기사, 오른쪽이 새 기사
      const papers = old.length ? old.map(paper) : [0, 1, 2, 3, 4, 5].slice(0, per).map(i => blank(i, soon));
      const max = Math.max(0, papers.length - per);
      const s0 = start == null ? max : Math.min(Math.max(0, start), max);
      // 탭 아래 오른쪽에 화살표만 두어 앞뒤 기사로 넘겨요
      const nav = max ? `<div class="ns-ctl">
          <button type="button" class="ns-nav ns-prev" aria-label="이전 기사">${CHEV('M19 12H5M11 6l-6 6 6 6')}</button>
          <button type="button" class="ns-nav ns-next" aria-label="최근 기사">${CHEV('M5 12h14M13 6l6 6-6 6')}</button>
        </div>` : '';
      return `<div class="ns-stand${max ? ' has-nav' : ''}" data-max="${max}" data-per="${per}">${nav}
          <div class="ns-view"><div class="ns-row" style="--s:${s0}">${papers.join('')}</div></div>
        </div>`;
    }
    // 창 밖으로 밀려난 신문은 흐려지고 누를 수 없어요
    function frame(st) {
      const row = st.querySelector('.ns-row'), max = +st.dataset.max, per = +st.dataset.per;
      const s0 = Math.min(Math.max(0, start == null ? max : start), max);
      row.style.setProperty('--s', s0);
      [...row.children].forEach((el, i) => {
        const off = i < s0 || i >= s0 + per;
        el.classList.toggle('is-off', off);
        el.classList.toggle('is-edge', i === Math.min(row.children.length, s0 + per) - 1);
        if (el.tagName === 'A') { el.tabIndex = off ? -1 : 0; off ? el.setAttribute('aria-hidden', 'true') : el.removeAttribute('aria-hidden'); }
      });
      const pv = st.querySelector('.ns-prev'), nx = st.querySelector('.ns-next');
      if (pv) pv.disabled = s0 <= 0; if (nx) nx.disabled = s0 >= max;
    }
    function move(st, d) {
      const max = +st.dataset.max, per = +st.dataset.per, step = Math.max(1, per - 2);
      const s0 = start == null ? max : start;
      start = Math.min(Math.max(0, s0 + d * step), max);
      if (start === max) start = null;
      frame(st);
    }
    /* 많이 본 기사: 이 페이지에서 원문으로 넘어간 횟수가 많은 뉴스 기사 3개 (한 번이라도 열린 것만) */
    function drawTop() {
      if (!topBox) return;
      const top = all.filter(x => x.type === 'article' && x.id && views['press_' + x.id] > 0)
        .sort((a, b) => views['press_' + b.id] - views['press_' + a.id] || String(b.date).localeCompare(String(a.date))).slice(0, 3);
      try { localStorage.setItem('hwa-press-top', String(top.length)); } catch (_) {}
      topBox.classList.remove('is-ph');
      if (cur !== 'article' || q || !top.length) { topBox.hidden = true; topBox.innerHTML = ''; return; }
      topBox.hidden = false;
      topBox.innerHTML = `<h2 class="pr-top-h">${window.hwaL ? window.hwaL('많이 본 기사', 'Most read') : '많이 본 기사'}</h2><ol>${top.map((x, i) => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener" data-id="${esc(x.id)}">
        <span class="pr-top-n">${i + 1}</span>
        <span class="pr-top-b"><span class="pr-top-t">${esc(x.title)}</span><span class="pr-top-m">${esc(x.source || '')}${x.date ? ' · ' + esc(String(x.date).replace(/-/g, '.')) : ''}</span></span>
        ${OUT}</a></li>`).join('')}</ol>`;
    }
    /* 안내 문구: 영상·다큐는 유튜브로 여기서 보니까 '원문은 해당 사이트에서' 문장은 빼요 */
    const infoEl = document.querySelector('.pr-info span');
    function drawInfo() {
      if (!infoEl) return;
      const L = window.hwaL || (k => k);
      infoEl.textContent = cur === 'article'
        ? L('각 자료의 저작권은 해당 언론사와 방송사에 있어요. 원문은 해당 사이트에서 볼 수 있어요.', 'Copyright of each item belongs to its news outlet or broadcaster. You can read the original on their site.')
        : L('각 자료의 저작권은 해당 언론사와 방송사에 있어요.', 'Copyright of each item belongs to its news outlet or broadcaster.');
    }
    function draw() {
      drawInfo();
      drawTop();
      tabs.innerHTML = Object.entries(TYPES).map(([k, v]) => {
        const n = items.filter(x => x.type === k).length;
        return `<button type="button" role="tab" class="mz-tab${k === cur ? ' on' : ''}" aria-selected="${k === cur}" data-k="${k}">${v}<span>${n}</span></button>`;
      }).join('');
      const keys = [cur];
      list.innerHTML = keys.map(k => {
        const [name, desc, soon] = SECTIONS[k];
        const mine = items.filter(x => x.type === k);
        if (k === 'article') return `<li class="mz-sec">${stand(mine, soon)}</li>`;
        if (!mine.length && q) return `<li class="mz-sec"><p class="ns-none">‘${esc(q)}’에 맞는 자료가 없어요.</p></li>`;
        const body = mine.length ? mine.map(card).join('') : [0, 1, 2].map(i => `<li class="pr-slot${i ? ' pr-ghost' : ''}" aria-hidden="${i ? 'true' : 'false'}">
            <span class="pr-thumb pr-thumb-slot">${i ? '' : `<span class="pr-type">${name}</span><span class="pr-ttl">${soon}</span>`}</span>
            ${i ? '' : `<span class="pr-body"><span class="pr-meta">${name}</span><h3>${soon}</h3><p>${window.hwaL ? window.hwaL('좋은 자료를 찾는 대로 공유드릴게요.', "We'll share good material as soon as we find it.") : '좋은 자료를 찾는 대로 공유드릴게요.'}</p></span>`}
          </li>`).join('');
        return `<li class="mz-sec"><ul class="pr-grid">${body}</ul></li>`;
      }).join('');
      list.querySelectorAll('.ns-stand').forEach(frame);
      if (cur === 'article' && !q) try { localStorage.setItem('hwa-press-nav', list.querySelector('.ns-stand.has-nav') ? '1' : '0'); } catch (_) {}
      watch();
    }
    tabs.onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; cur = b.dataset.k; start = null; history.replaceState(null, '', '#' + cur); draw(); };
    // 화살표와 밀기(스와이프)로 앞뒤 기사를 넘겨요
    list.addEventListener('click', e => { const b = e.target.closest('.ns-nav'); if (!b) return; move(b.closest('.ns-stand'), b.classList.contains('ns-prev') ? -1 : 1); });
    list.addEventListener('keydown', e => { const st = e.target.closest('.ns-stand.has-nav'); if (!st || !/^Arrow(Left|Right)$/.test(e.key)) return; e.preventDefault(); move(st, e.key === 'ArrowLeft' ? -1 : 1); });
    let tx = null;
    list.addEventListener('touchstart', e => { tx = e.target.closest('.ns-stand.has-nav') ? e.touches[0].clientX : null; }, { passive: true });
    list.addEventListener('touchend', e => { if (tx == null) return; const dx = e.changedTouches[0].clientX - tx; tx = null; if (Math.abs(dx) > 40) move(e.target.closest('.ns-stand'), dx > 0 ? -1 : 1); });

    // 화면 폭이 바뀌면 선반 한 줄의 신문 수(4 ↔ 2)를 다시 맞춰요
    matchMedia('(max-width: 720px)').addEventListener('change', () => { start = null; if (cur === 'article') draw(); });
    // 뽑아 든 신문은 마우스 위치에 따라 입체적으로 기울고, 빛이 따라와요
    list.addEventListener('pointermove', e => {
      const a = e.target.closest('.ns-paper'); if (!a) return;
      const sh = a.querySelector('.ns-sheet'), b = sh.getBoundingClientRect();
      sh.style.setProperty('--px', (((e.clientX - b.left) / b.width) * 2 - 1).toFixed(3));
      sh.style.setProperty('--py', (((e.clientY - b.top) / b.height) * 2 - 1).toFixed(3));
    });
    list.addEventListener('pointerout', e => {
      const a = e.target.closest('.ns-paper'); if (!a || a.contains(e.relatedTarget)) return;
      const sh = a.querySelector('.ns-sheet'); sh.style.setProperty('--px', 0); sh.style.setProperty('--py', 0);
    });
    // 선반이 화면에 들어올 때 신문이 꽂혀요
    var io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add('is-in'); io.unobserve(x.target); } }), { threshold: .2 }) : null;
    function watch() { list.querySelectorAll('.ns-stand:not(.is-in)').forEach(st => io ? io.observe(st) : st.classList.add('is-in')); }

    // 원문(또는 영상)을 열면 조회수를 1 올려요. 같은 자료는 이 창을 닫기 전까지 한 번만 세요
    function count(e) {
      const a = e.target.closest('a[data-id]'); if (!a || !a.dataset.id || a.dataset.watch) return;
      const key = 'press_' + a.dataset.id;
      try { if (sessionStorage.getItem('hwa-v-' + key)) return; sessionStorage.setItem('hwa-v-' + key, '1'); } catch (_) {}
      window.hwaBumpView && window.hwaBumpView(key);
      views[key] = (views[key] || 0) + 1;
    }
    function countId(id) {
      const key = 'press_' + id;
      try { if (sessionStorage.getItem('hwa-v-' + key)) return; sessionStorage.setItem('hwa-v-' + key, '1'); } catch (_) {}
      window.hwaBumpView && window.hwaBumpView(key);
      views[key] = (views[key] || 0) + 1;
    }
    list.addEventListener('click', count, true);
    if (topBox) topBox.addEventListener('click', count, true);
    /* 영상·다큐는 따로 보는 화면(press.html?v=id)에서 봐요. 영상, 좋아요, 댓글, 다른 영상 목록이 함께 있어요.
       페이지를 새로 불러오지 않고 주소만 바꿔서, 뒤로 가기·링크 공유가 자연스러워요 */
    const sideList = dlg && dlg.querySelector('.pw-list');
    const thumbOf = x => safeUrl(x.image) || (ytId(x.url) ? `https://i.ytimg.com/vi/${ytId(x.url)}/mqdefault.jpg` : '');
    function side(cur) {
      const others = all.filter(x => x.type !== 'article' && x.id && x.id !== cur.id && ytId(x.url));
      // 같은 분류를 먼저, 그다음 최신순
      others.sort((a, b) => (b.type === cur.type) - (a.type === cur.type) || String(b.date).localeCompare(String(a.date)));
      dlg.querySelector('.pw-side').hidden = !others.length;
      sideList.innerHTML = others.slice(0, 12).map(x => `<li><a href="press.html?v=${encodeURIComponent(x.id)}" data-watch="${esc(x.id)}">
        <span class="pw-th">${thumbOf(x) ? `<img src="${esc(thumbOf(x))}" alt="" loading="lazy">` : ''}</span>
        <span class="pw-tb"><span class="pw-tt">${esc(x.title)}</span><span class="pw-tm">${esc([x.source, TYPES[x.type]].filter(Boolean).join(' · '))}</span>
        <span class="pw-tm">${L(`조회 ${views['press_' + x.id] || 0}`, `${views['press_' + x.id] || 0} views`)}${x.date ? ' · ' + esc(String(x.date).replace(/-/g, '.')) : ''}</span></span></a></li>`).join('');
    }
    function showWatch(id, push) {
      const x = id && all.find(y => y.id === id && ytId(y.url));
      if (!x) { // 없는 영상이면 목록으로
        if (id) history.replaceState(null, '', 'press.html#video');
        document.body.classList.remove('is-watch'); dlg.hidden = true; dlg.querySelector('.pr-frame').innerHTML = '';
        document.getElementById('press').hidden = false; document.title = baseTitle;
        if (id) { cur = 'video'; draw(); }
        return;
      }
      if (push) history.pushState({ v: id }, '', 'press.html?v=' + encodeURIComponent(id));
      document.body.classList.add('is-watch');
      document.getElementById('press').hidden = true;
      dlg.hidden = false;
      document.title = `${x.title} — ${baseTitle}`;
      dlg.querySelector('.pw-back').href = 'press.html#' + x.type;
      dlg.querySelector('.pw-back span').textContent = x.type === 'docu' ? L('다큐멘터리 목록', 'Documentaries') : L('영상 목록', 'Videos');
      dlg.querySelector('.pr-frame').innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${ytId(x.url)}?autoplay=1&rel=0" title="${esc(x.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
      dlg.querySelector('.pr-orig').href = x.url;
      dlg.querySelector('.pt-sum').textContent = x.summary || '';
      countId(id);
      side(x);
      openTalk(id);
      window.scrollTo(0, 0);
    }
    function hideWatch() {
      document.body.classList.remove('is-watch'); dlg.hidden = true; dlg.querySelector('.pr-frame').innerHTML = '';
      document.getElementById('press').hidden = false; document.title = baseTitle; tid = '';
      cur = ['article', 'video', 'docu'].find(k => location.hash === '#' + k) || cur;
      draw();
    }
    const baseTitle = document.title;
    // 카드나 옆 목록을 누르면 주소만 바꿔 보여 줘요 (새 탭·가운데 클릭은 그대로)
    document.addEventListener('click', e => {
      const a = e.target.closest('a[data-watch]'); if (!a || !dlg || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault(); showWatch(a.dataset.watch, true);
    });
    dlg && dlg.querySelector('.pw-back').addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey) return;
      e.preventDefault(); history.pushState(null, '', e.currentTarget.getAttribute('href')); hideWatch();
    });
    window.addEventListener('popstate', () => {
      const v = new URLSearchParams(location.search).get('v');
      v ? showWatch(v, false) : (dlg.hidden ? null : hideWatch());
    });
    // 공유: 이 영상 주소를 복사해요 (휴대폰은 공유 창)
    dlg && dlg.querySelector('.pt-share').addEventListener('click', async () => {
      const url = location.origin + location.pathname + '?v=' + encodeURIComponent(tid), title = T.title.textContent;
      try {
        if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ title, url }); return; }
        await navigator.clipboard.writeText(url); toast(L('링크를 복사했어요.', 'Link copied.'));
      } catch (e) { if (e && e.name !== 'AbortError') prompt(L('이 주소를 복사해 주세요', 'Copy this link'), url); }
    });

    /* ── 영상 아래: 좋아요와 의견 나누기 ──
       좋아요·의견 수는 누구나 보고, 의견 내용은 회원만 보고 남길 수 있어요 (당사자 이야기라 회원 사이에서만 나눠요) */
    const T = dlg && {
      title: dlg.querySelector('.pt-title'), meta: dlg.querySelector('.pt-meta'), like: dlg.querySelector('.pt-like'),
      n: dlg.querySelector('.pt-n'), write: dlg.querySelector('.pt-write'), list: dlg.querySelector('.pt-list'), sort: dlg.querySelector('.yc-sort'),
    };
    let tid = '', me = null, my = { grade: 'sprout', suspended: false }, admin = false, ops = [];
    const ago = ms => {
      const s = Math.max(0, (Date.now() - ms) / 1000);
      if (s < 60) return L('방금', 'just now');
      if (s < 3600) return L(`${Math.floor(s / 60)}분 전`, `${Math.floor(s / 60)} min ago`);
      if (s < 86400) return L(`${Math.floor(s / 3600)}시간 전`, `${Math.floor(s / 3600)} h ago`);
      if (s < 86400 * 30) return L(`${Math.floor(s / 86400)}일 전`, `${Math.floor(s / 86400)} d ago`);
      const d = new Date(ms); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
    };
    const toast = msg => { if (window.hwaToast) return window.hwaToast(msg); let t = document.querySelector('.pt-toast'); if (!t) { t = document.createElement('div'); t.className = 'pt-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); } t.textContent = msg; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), 2400); };
    const H = () => window.HWA;
    const staff = () => admin || my.grade === 'staff';
    function head() {
      const x = all.find(y => y.id === tid) || {}, t = talk[tid] || {};
      T.title.textContent = x.title || '';
      T.meta.textContent = [TYPES[x.type], x.source, String(x.date || '').replace(/-/g, '.'), L(`조회 ${views['press_' + tid] || 0}`, `${views['press_' + tid] || 0} views`)].filter(Boolean).join(' · ');
      T.like.querySelector('b').textContent = t.likes || 0;
      T.n.textContent = t.comments ? String(t.comments) : '';
    }
    function setLiked(on) { T.like.classList.toggle('on', on); T.like.setAttribute('aria-pressed', String(on)); }
    /* 유튜브와 비슷한 댓글: 동그란 프로필, 이름·시간, 긴 글 접기, 좋아요·답글, ⋮ 메뉴, 답글 펼치기, 인기순/최신순 */
    let sort = 'top', openReplies = new Set(), replyTo = '';
    const AV = ['#2A6BF2', '#7B6CF0', '#E8804F', '#3D7FF2', '#1FA493', '#C0587E', '#B08A2E'];
    const avColor = uid => { let h = 0; for (const c of String(uid)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return AV[h % AV.length]; };
    /* 프로필 동그라미: 커뮤니티·마이페이지와 같은 모양 (내 사진이 있으면 사진) */
    const avatar = (uid, nick, sm) => window.hwaAvatar ? window.hwaAvatar({ uid, avatar: me && me.uid === uid ? me.avatar || '' : '' }, 'yc-av' + (sm ? ' sm' : ''))
      : `<span class="yc-av${sm ? ' sm' : ''}" style="--c:${avColor(uid)}" aria-hidden="true">${esc(String(nick || '?').trim().charAt(0) || '?')}</span>`;
    const THUMB = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 10.5v9H4.2a.7.7 0 0 1-.7-.7v-7.6c0-.4.3-.7.7-.7zm0 0 3.6-6.4c.3-.5.9-.8 1.5-.6 1 .3 1.6 1.3 1.4 2.3l-.6 3.2h5.1c1.3 0 2.2 1.2 1.9 2.4l-1.6 6.2c-.2.9-1 1.5-1.9 1.5H7.5"/></svg>';
    const DOTS = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5.5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="18.5" r="1.6"/></svg>';
    const CARET = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>';
    const nLikes = o => (o.likes || []).length;
    function box(parent, at) {
      /* 맨 위 댓글 쓰기: 토스 댓글처럼 내 프로필 + 닉네임 칸, 큰 입력칸, 오른쪽 아래 버튼 */
      if (!parent) return `<form class="yc-box tc-form" data-parent="">
        <div class="tc-me">${avatar(me.uid, me.nickname)}<div class="tc-nick"><span>${esc(me.nickname)}</span><a href="mypage.html#profile">${L('닉네임 바꾸기', 'Change')}</a></div></div>
        <label class="sr-only" for="yc-in-top">${L('댓글', 'Comment')}</label>
        <textarea id="yc-in-top" class="tc-text" rows="3" maxlength="1000" placeholder="${L('영상을 보고 든 생각을 나눠 주세요. 욕설, 다른 사람을 판단하는 말, 알아볼 수 있는 개인정보가 담긴 댓글은 운영진이 가릴 수 있어요.', 'Share what you thought. Comments with abuse, judgement of others or identifying personal details may be hidden by moderators.')}"></textarea>
        <div class="yc-box-bar tc-foot"><span class="yc-len tc-len"></span><button type="submit" class="yc-send tc-send" disabled>${L('댓글 남기기', 'Post comment')}</button></div>
      </form>`;
      return `<form class="yc-box${parent ? ' is-reply' : ''}" data-parent="${esc(parent)}">
        ${avatar(me.uid, me.nickname, !!parent)}
        <div class="yc-box-m">
          <label class="sr-only" for="yc-in-${esc(parent || 'top')}">${parent ? L('답글', 'Reply') : L('댓글', 'Comment')}</label>
          <textarea id="yc-in-${esc(parent || 'top')}" rows="1" maxlength="1000" placeholder="${parent ? L('답글 추가…', 'Add a reply…') : L('댓글 추가…', 'Add a comment…')}">${at ? esc('@' + at + ' ') : ''}</textarea>
          <div class="yc-box-bar"${parent ? '' : ' hidden'}><span class="yc-len"></span><button type="button" data-act="cancel">${L('취소', 'Cancel')}</button><button type="submit" class="yc-send"${at ? '' : ' disabled'}>${parent ? L('답글', 'Reply') : L('댓글', 'Comment')}</button></div>
        </div></form>`;
    }
    function item(o, isReply) {
      const mine = o.uid === me.uid, hid = o.hidden && !staff(), liked = (o.likes || []).includes(me.uid), n = nLikes(o);
      const long = !hid && (o.body.length > 220 || (o.body.match(/\n/g) || []).length > 3);
      const menu = [
        staff() ? `<button type="button" role="menuitem" data-act="hide">${o.hidden ? L('다시 보이기', 'Unhide') : L('가리기', 'Hide')}</button>` : '',
        !mine && !my.suspended ? `<button type="button" role="menuitem" data-act="report">${L('신고', 'Report')}</button>` : '',
        mine || admin ? `<button type="button" role="menuitem" data-act="del">${L('삭제', 'Delete')}</button>` : '',
      ].join('');
      return `<div class="yc-c${o.hidden ? ' is-hidden' : ''}" data-oid="${esc(o.id)}" data-uid="${esc(o.uid)}">
        ${avatar(o.uid, o.nickname, isReply)}
        <div class="yc-m">
          <div class="yc-h"><strong${mine ? ' class="is-me"' : ''}>${esc(o.nickname)}</strong><span>${ago(o.createdAt)}</span></div>
          ${hid ? `<p class="yc-hidden">${L('운영진이 가린 댓글이에요.', 'Hidden by moderators.')}</p>`
            : `${o.hidden ? `<p class="yc-hidden">${L('가려진 댓글 · 운영진에게만 보여요', 'Hidden · visible to moderators only')}</p>` : ''}<p class="yc-b${long ? ' clamp' : ''}">${esc(o.body)}</p>${long ? `<button type="button" class="yc-more" data-act="more">${L('자세히 보기', 'Read more')}</button>` : ''}`}
          <div class="yc-a">
            <button type="button" class="yc-like${liked ? ' on' : ''}" data-act="like" aria-pressed="${liked}" aria-label="${L('좋아요', 'Like')}">${THUMB}</button><span class="yc-ln">${n || ''}</span>
            ${my.suspended ? '' : `<button type="button" class="yc-rep" data-act="reply">${L('답글', 'Reply')}</button>`}
          </div>
          <div class="yc-rbox"></div>
        </div>
        ${menu ? `<div class="yc-menu"><button type="button" class="yc-dots" data-act="menu" aria-haspopup="true" aria-expanded="false" aria-label="${L('더보기', 'More')}">${DOTS}</button><div class="yc-pop" role="menu" hidden>${menu}</div></div>` : ''}
      </div>`;
    }
    function drawOps() {
      if (!me) {
        T.write.innerHTML = `<p class="tc-login">${L('댓글은 회원끼리만 보고 나눠요.', 'Comments are shared among members only.')} <button type="button" data-act="login">${L('로그인하고 댓글 보기', 'Log in to see comments')}</button></p>`;
        T.list.innerHTML = '';
        T.sort.hidden = true;
        return;
      }
      T.sort.hidden = !ops.length;
      T.sort.querySelectorAll('[data-sort]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.sort === sort)));
      // 다시 그려도 쓰고 있던 댓글은 그대로 둬요
      const prev = T.write.querySelector('#yc-in-top'), draft = prev ? prev.value : '';
      T.write.innerHTML = my.suspended ? `<p class="tc-login">${L('활동이 정지된 계정이라 댓글을 남길 수 없어요.', 'This account is suspended.')}</p>` : box('');
      const ta = T.write.querySelector('#yc-in-top');
      if (ta && draft) { ta.value = draft; T.write.querySelector('.yc-send').disabled = !draft.trim(); }
      const byId = new Map(ops.map(o => [o.id, o]));
      const tops = ops.filter(o => !o.parent), kids = {};
      ops.filter(o => o.parent).forEach(o => {
        (kids[o.parent] = kids[o.parent] || []).push(o);
        // 원댓글이 지워진 답글은 '삭제된 댓글' 아래에 모아 둬요
        if (!byId.has(o.parent)) { byId.set(o.parent, { id: o.parent, gone: true, createdAt: o.createdAt, likes: [] }); tops.push(byId.get(o.parent)); }
      });
      const score = o => nLikes(o) * 3 + (kids[o.id] || []).length * 2;
      tops.sort(sort === 'top' ? (a, b) => score(b) - score(a) || b.createdAt - a.createdAt : (a, b) => b.createdAt - a.createdAt);
      T.list.innerHTML = tops.length ? tops.map(o => {
        const rs = (kids[o.id] || []).sort((a, b) => a.createdAt - b.createdAt), open = openReplies.has(o.id);
        return `<li class="yc-t" data-top="${esc(o.id)}">
          ${o.gone ? `<div class="yc-c is-gone"><span class="yc-av" aria-hidden="true"></span><div class="yc-m"><p class="yc-hidden">${L('삭제된 댓글이에요.', 'This comment was deleted.')}</p></div></div>` : item(o, false)}
          ${rs.length ? `<div class="yc-rs"><button type="button" class="yc-tog${open ? ' on' : ''}" data-act="toggle" aria-expanded="${open}">${CARET}${L(`답글 ${rs.length}개`, `${rs.length} ${rs.length > 1 ? 'replies' : 'reply'}`)}</button>
            <div class="yc-rlist"${open ? '' : ' hidden'}>${rs.map(r => item(r, true)).join('')}</div></div>` : ''}
        </li>`;
      }).join('') : `<li class="pt-empty">${L('아직 댓글이 없어요. 첫 생각을 들려주세요.', 'No comments yet. Be the first to share.')}</li>`;
    }
    async function loadOps() {
      const id = tid;
      if (!me) { drawOps(); return; }
      T.list.innerHTML = `<li class="pt-empty">${L('불러오는 중…', 'Loading…')}</li>`;
      try {
        const [list, liked] = await Promise.all([H().listOpinions(id), H().myLike(id)]);
        if (id !== tid) return;
        ops = list; setLiked(liked);
        // 실제 의견 수로 숫자를 맞춰요
        talk[id] = { ...(talk[id] || {}), comments: list.length }; head(); restat(id);
      } catch (e) { console.warn(e); ops = []; }
      drawOps();
    }
    async function openTalk(id) {
      if (!T) return;
      tid = id || ''; ops = []; setLiked(false); openReplies = new Set(); sort = 'top';
      dlg.querySelector('.pt').hidden = !tid;
      if (!tid) return;
      head(); drawOps();
      const h = window.HWA && await window.HWA.ready.catch(() => null);
      if (!h || id !== tid) return;
      me = h.user;
      if (me) {
        try { [my, admin] = await Promise.all([h.myMember ? h.myMember() : my, h.isAdmin ? h.isAdmin().catch(() => false) : false]); } catch (_) {}
      }
      loadOps();
    }
    /* 신고: 사유를 고르고(필요하면 덧붙여) 보내요. 관리자 페이지 신고함으로 들어가요 */
    const REASONS = [
      ['욕설·비하·혐오 표현', 'Abuse, insults or hate'],
      ['다른 사람을 판단하거나 상처 주는 말', 'Judging or hurtful toward others'],
      ['자해·자살을 부추기거나 방법을 알려 주는 내용', 'Encourages or describes self-harm or suicide'],
      ['개인정보 노출', 'Personal information exposed'],
      ['광고·홍보·도배', 'Ads, promotion or spam'],
      ['기타', 'Other'],
    ];
    let rdlg = null, rTarget = null;
    function askReport(o) {
      rTarget = o;
      if (!rdlg) {
        rdlg = document.createElement('dialog');
        rdlg.className = 'tel-dlg pt-rep';
        rdlg.setAttribute('aria-labelledby', 'pt-rep-h');
        rdlg.innerHTML = `<form method="dialog" class="pt-rep-f">
          <h2 id="pt-rep-h" class="tel-num">${L('이 댓글을 신고할까요?', 'Report this comment?')}</h2>
          <p class="tel-sub">${L('신고한 사람은 공개되지 않아요. 관리자가 확인한 뒤 가리거나 지워요.', 'Your report is anonymous. An admin will review it.')}</p>
          <blockquote class="pt-rep-q"></blockquote>
          <fieldset><legend class="sr-only">${L('신고 사유', 'Reason')}</legend>
            ${REASONS.map(([k, e], i) => `<label class="pt-rep-r"><input type="radio" name="r" value="${i}"><span>${L(k, e)}</span></label>`).join('')}</fieldset>
          <label class="sr-only" for="pt-rep-t">${L('자세한 내용', 'Details')}</label>
          <textarea id="pt-rep-t" maxlength="200" rows="2" placeholder="${L('자세한 내용 (선택)', 'Details (optional)')}"></textarea>
          <div class="tel-act"><button type="button" data-r="cancel">${L('취소', 'Cancel')}</button><button type="submit" class="tel-go" disabled>${L('신고하기', 'Report')}</button></div>
        </form>`;
        document.body.appendChild(rdlg);
        const f = rdlg.querySelector('form'), go = rdlg.querySelector('[type=submit]');
        f.addEventListener('change', () => { go.disabled = !f.querySelector('input[name=r]:checked'); });
        rdlg.querySelector('[data-r=cancel]').addEventListener('click', () => rdlg.close());
        rdlg.addEventListener('click', e => { if (e.target === rdlg) rdlg.close(); });
        f.addEventListener('submit', async e => {
          e.preventDefault();
          const r = f.querySelector('input[name=r]:checked'); if (!r || !rTarget) return;
          const more = rdlg.querySelector('textarea').value.trim();
          const reason = (REASONS[+r.value][0] + (more ? ' — ' + more : '')).slice(0, 300);
          go.disabled = true;
          try {
            await H().report({ type: 'opinion', postId: tid, commentId: rTarget.id, targetUid: rTarget.uid, excerpt: rTarget.body, reason });
            rdlg.close(); toast(L('신고가 접수되었어요. 확인 후 처리할게요.', 'Report received.'));
          } catch (err) { console.warn(err); go.disabled = false; toast(H().message ? H().message(err)[1] : L('문제가 생겼어요.', 'Something went wrong.')); }
        });
      }
      rdlg.querySelector('form').reset();
      rdlg.querySelector('[type=submit]').disabled = true;
      rdlg.querySelector('.pt-rep-q').textContent = o.body.length > 120 ? o.body.slice(0, 120) + '…' : o.body;
      rdlg.showModal();
    }
    if (T) {
      document.addEventListener('hwa:auth', () => { if (!dlg.hidden && tid) { me = window.HWA.user; loadOps(); } });
      T.like.addEventListener('click', async () => {
        const h = H(); if (!tid) return;
        if (!h || !h.user) { window.hwaOpenAuth && window.hwaOpenAuth('login'); return; }
        if (my.suspended) { toast(L('활동이 정지된 계정이에요.', 'This account is suspended.')); return; }
        const on = T.like.classList.contains('on'), t = talk[tid] = { ...(talk[tid] || {}) };
        const lb = T.like.querySelector('b'), from = lb.textContent;
        t.likes = Math.max(0, (t.likes || 0) + (on ? -1 : 1)); setLiked(!on); head(); restat(tid);
        if (window.hwaLike) window.hwaLike(T.like, !on, lb, from, lb.textContent);
        T.like.disabled = true;
        try { await h.toggleTalkLike(tid, on); }
        catch (e) { console.warn(e); t.likes = Math.max(0, t.likes + (on ? 1 : -1)); setLiked(on); head(); restat(tid); toast(h.message ? h.message(e)[1] : L('문제가 생겼어요.', 'Something went wrong.')); }
        finally { T.like.disabled = false; }
      });
      const grow = ta => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; };
      const sec = dlg.querySelector('.pt-ops');
      const closeMenus = except => sec.querySelectorAll('.yc-pop:not([hidden])').forEach(p => { if (p !== except) { p.hidden = true; p.previousElementSibling.setAttribute('aria-expanded', 'false'); } });
      sec.addEventListener('focusin', e => {
        const f = e.target.closest('.yc-box'); if (!f || e.target.tagName !== 'TEXTAREA') return;
        f.querySelector('.yc-box-bar').hidden = false;
      });
      sec.addEventListener('input', e => {
        const f = e.target.closest('.yc-box'); if (!f) return;
        if (f.dataset.parent) grow(e.target);
        const v = e.target.value; f.querySelector('.yc-send').disabled = !v.trim();
        f.querySelector('.yc-len').textContent = v.length > 800 ? `${v.length} / 1000` : '';
      });
      sec.addEventListener('keydown', e => {
        const f = e.target.closest('.yc-box'); if (!f) return;
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); f.requestSubmit(); }
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancel(f); }
      });
      function cancel(f) {
        if (f.dataset.parent) { f.remove(); replyTo = ''; return; }
        const ta = f.querySelector('textarea'); ta.value = ''; ta.blur();
        f.querySelector('.yc-send').disabled = true; f.querySelector('.yc-len').textContent = '';
      }
      sec.addEventListener('submit', async e => {
        const f = e.target.closest('.yc-box'); if (!f) return;
        e.preventDefault();
        const ta = f.querySelector('textarea'), btn = f.querySelector('.yc-send'), body = ta.value.trim(), parent = f.dataset.parent || '';
        if (!body) return;
        if (window.hwaIsVerified && !admin && !(await window.hwaIsVerified())) { window.hwaNeedVerify && window.hwaNeedVerify(); return; }
        btn.disabled = true;
        try {
          const oid = await H().addOpinion(tid, body.slice(0, 1000), parent);
          window.hwaCare && window.hwaCare('opinion', tid + '/' + oid, body);
          if (!parent) ta.value = '';
          if (parent) openReplies.add(parent); else sort = 'new';
          replyTo = '';
          await loadOps();
          const el = parent ? T.list.querySelector(`[data-top="${CSS.escape(parent)}"] .yc-rlist > .yc-c:last-child`) : T.list.querySelector('.yc-t');
          el && el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        } catch (err) { console.warn(err); toast(H().message ? H().message(err)[1] : L('문제가 생겼어요.', 'Something went wrong.')); btn.disabled = false; }
      });
      document.addEventListener('click', e => { if (!dlg.hidden && !e.target.closest('.yc-menu, .yc-sort')) { closeMenus(); T.sort.querySelector('.yc-pop').hidden = true; } });
      T.sort.addEventListener('click', e => {
        const pop = T.sort.querySelector('.yc-pop'), b = e.target.closest('[data-sort]');
        if (b) { sort = b.dataset.sort; pop.hidden = true; drawOps(); return; }
        if (e.target.closest('.yc-sort-b')) { closeMenus(); pop.hidden = !pop.hidden; T.sort.querySelector('.yc-sort-b').setAttribute('aria-expanded', String(!pop.hidden)); }
      });
      sec.addEventListener('click', async e => {
        const b = e.target.closest('[data-act]'); if (!b || !sec.contains(b)) return;
        const act = b.dataset.act, h = H();
        if (act === 'login') { window.hwaOpenAuth && window.hwaOpenAuth('login'); return; }
        if (act === 'cancel') { cancel(b.closest('.yc-box')); return; }
        if (act === 'toggle') {
          const top = b.closest('[data-top]').dataset.top, open = !openReplies.has(top);
          open ? openReplies.add(top) : openReplies.delete(top);
          b.classList.toggle('on', open); b.setAttribute('aria-expanded', String(open)); b.nextElementSibling.hidden = !open;
          return;
        }
        const c = b.closest('[data-oid]'); if (!c) return;
        const oid = c.dataset.oid, o = ops.find(x => x.id === oid);
        if (act === 'more') { const p = c.querySelector('.yc-b'); const on = p.classList.toggle('clamp'); b.textContent = on ? L('자세히 보기', 'Read more') : L('간략히', 'Show less'); return; }
        if (act === 'menu') { const pop = b.nextElementSibling; closeMenus(pop); T.sort.querySelector('.yc-pop').hidden = true; pop.hidden = !pop.hidden; b.setAttribute('aria-expanded', String(!pop.hidden)); return; }
        if (!o) return;
        closeMenus();
        try {
          if (act === 'like') {
            if (my.suspended) return;
            const on = (o.likes || []).includes(me.uid);
            o.likes = on ? o.likes.filter(u => u !== me.uid) : [...(o.likes || []), me.uid];
            const ln = b.nextElementSibling, from = ln.textContent;
            b.classList.toggle('on', !on); b.setAttribute('aria-pressed', String(!on)); ln.textContent = nLikes(o) || '';
            if (window.hwaLike) window.hwaLike(b, !on, ln, from, ln.textContent);
            try { await h.toggleOpinionLike(tid, oid, on); }
            catch (err) { o.likes = on ? [...o.likes, me.uid] : o.likes.filter(u => u !== me.uid); drawOps(); throw err; }
          } else if (act === 'reply') {
            // 답글은 한 단계만: 답글에 답하면 원댓글 아래에 '@이름'을 붙여 달아요
            const top = c.closest('[data-top]').dataset.top, at = o.parent ? o.nickname : '';
            sec.querySelectorAll('.yc-box.is-reply').forEach(f => f.remove());
            const slot = c.querySelector('.yc-rbox');
            slot.innerHTML = box(top, at);
            replyTo = top;
            const ta = slot.querySelector('textarea'); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
          } else if (act === 'del') {
            if (!confirm(L('이 댓글을 삭제할까요?', 'Delete this comment?'))) return;
            await h.deleteOpinion(tid, oid); toast(L('댓글을 삭제했어요.', 'Deleted.')); await loadOps();
          } else if (act === 'hide') {
            await h.hideOpinion(tid, oid, !o.hidden); o.hidden = !o.hidden; drawOps();
          } else if (act === 'report') {
            askReport(o);
          }
        } catch (err) { console.warn(err); toast(h.message ? h.message(err)[1] : L('문제가 생겼어요.', 'Something went wrong.')); }
      });
    }
    const v0 = new URLSearchParams(location.search).get('v');
    if (v0 && dlg) showWatch(v0, false); else draw();
  });
})();
