/* 상담사: 상담실 페이지의 대표 상담사 미리보기와 상담사 목록 페이지.
 * 관리자 페이지에서 등록한 것만 보여요 (Firestore counselors).
 *   title(이름·활동명), line(한 줄 소개), topics(쉼표로 나눈 주제), story(자세한 소개), image(사진 주소),
 *   featured(상담실 페이지에 대표로), order, consent(공개 동의), hidden
 * 공개 동의를 받았고 숨기지 않은 상담사만 나와요. 한 명도 없으면 '준비 중' 모습 그대로 둬요. */
(function () {
  var T = window.hwaL || function (ko) { return ko; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var okUrl = function (u) { return /^(https:\/\/|assets\/)/.test(String(u || '')); };
  var topics = function (c) { return String(c.topics || '').split(/[,，·]/).map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 6); };
  var byOrder = function (a, b) { return (Number(a.order) || 999) - (Number(b.order) || 999) || String(a.title || '').localeCompare(String(b.title || ''), 'ko'); };
  function face(c, cls) {
    return okUrl(c.image)
      ? '<span class="' + cls + '"><img src="' + esc(c.image) + '" alt="" loading="lazy"></span>'
      : '<span class="' + cls + ' is-ini" aria-hidden="true">' + esc(String(c.title || '?').trim().charAt(0)) + '</span>';
  }
  function tags(c) { var t = topics(c); return t.length ? '<span class="cn-tags">' + t.map(function (x) { return '<i>' + esc(x) + '</i>'; }).join('') + '</span>' : ''; }
  function card(c) {
    return '<li><a class="cn-card" href="counselors.html?id=' + encodeURIComponent(c.id) + '" data-id="' + esc(c.id) + '">' + face(c, 'cn-ph') +
      '<b class="cn-name">' + esc(c.title) + '</b>' + (c.line ? '<span class="cn-line">' + esc(c.line) + '</span>' : '') + tags(c) + '</a></li>';
  }
  function load() {
    if (!window.hwaContent) return Promise.resolve(null);
    return window.hwaContent('counselors').then(function (a) {
      return Array.isArray(a) ? a.filter(function (c) { return c && c.title && c.consent && !c.hidden; }).sort(byOrder) : null;
    }).catch(function () { return null; });
  }

  // 회원·데이터 모듈(hwa-auth.js)이 준비된 뒤에 읽어야 해서 문서가 다 읽힌 다음에 시작해요
  function init() {
  /* 상담실 페이지: 대표로 고른 상담사부터 세 명까지 */
  var prev = document.getElementById('cn-prev');
  if (prev) load().then(function (list) {
    if (!list || !list.length) return;                       // 준비 중 카드를 그대로 둬요
    var f = list.filter(function (c) { return c.featured; }), rest = list.filter(function (c) { return !c.featured; });
    prev.innerHTML = f.concat(rest).slice(0, 3).map(card).join('');   // 대표로 고른 사람이 먼저, 모자라면 순서대로 채워요
    var box = prev.closest('.cn'); if (box) box.classList.add('is-on');
  });

  /* 목록 페이지 */
  var grid = document.getElementById('cn-list');
  if (!grid) return;
  var empty = document.getElementById('cn-empty'), dlg = document.getElementById('cn-dlg'), all = [];
  function open(id, push) {
    var c = all.find(function (x) { return x.id === id; }); if (!c || !dlg) return;
    dlg.querySelector('.cn-dlg-body').innerHTML = face(c, 'cn-ph') + '<h2 class="cn-name" id="cn-dlg-t">' + esc(c.title) + '</h2>' +
      (c.line ? '<p class="cn-line">' + esc(c.line) + '</p>' : '') + tags(c) +
      (c.story ? '<p class="cn-story">' + esc(c.story).replace(/\n/g, '<br>') + '</p>' : '') +
      '<p class="cn-soon">' + T('상담 신청은 준비 중이에요. 열리면 이곳에서 바로 신청할 수 있어요.', 'Booking is not open yet. When it opens, you can request a session right here.') + '</p>';
    if (dlg.showModal && !dlg.open) dlg.showModal();
    if (push) history.replaceState(null, '', 'counselors.html?id=' + encodeURIComponent(id));
  }
  if (dlg) {
    dlg.addEventListener('close', function () { history.replaceState(null, '', 'counselors.html'); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target.closest('.cn-dlg-x')) dlg.close(); });
  }
  grid.addEventListener('click', function (e) {
    var a = e.target.closest('.cn-card'); if (!a || !dlg || !dlg.showModal) return;
    e.preventDefault(); open(a.dataset.id, true);
  });
  load().then(function (list) {
    all = list || [];
    grid.innerHTML = all.map(card).join('');
    grid.hidden = !all.length; if (empty) empty.hidden = !!all.length;
    var id = new URLSearchParams(location.search).get('id'); if (id) open(id, false);
  });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
