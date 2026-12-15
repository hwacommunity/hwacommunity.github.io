/* 커뮤니티 페이지: 글 목록, 글쓰기, 공감, 댓글 */
const HWA = window.HWA;
const $ = id => document.getElementById(id);
const L = (ko, en) => window.hwaLang === 'en' ? en : ko;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let CATS = HWA.categories;
let GRADES = { sprout: '새싹', member: '멤버', staff: '운영진' };
let my = { grade: 'sprout', suspended: false };
let grades = {};
const staff = () => my.grade === 'staff' || my.admin;
const canPost = () => !my.suspended && (my.grade === 'member' || staff());

let posts = [];
/* 신고 누적: 서로 다른 회원 3명이 신고하면 운영진이 확인할 때까지 임시로 가려요 */
const FLAG_HIDE = 3;
function markFlagged(p) { p.flagged = !p.hidden && (p.flags || []).length >= FLAG_HIDE; if (p.flagged) p.hidden = true; return p; }
let filter = '전체';
let composeCat = CATS[0];
let loading = false;
let focusId = '';
let deepPost = new URLSearchParams(location.search).get('post') || '';

function ago(ms) {
  const s = Math.max(0, (Date.now() - ms) / 1000);
  if (s < 60) return L('방금', 'just now');
  if (s < 3600) return L(`${Math.floor(s / 60)}분 전`, `${Math.floor(s / 60)} min ago`);
  if (s < 86400) return L(`${Math.floor(s / 3600)}시간 전`, `${Math.floor(s / 3600)} h ago`);
  if (s < 86400 * 7) return L(`${Math.floor(s / 86400)}일 전`, `${Math.floor(s / 86400)} d ago`);
  const d = new Date(ms);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}
const initial = nick => esc((nick || '?').trim().split(' ').pop().charAt(0));
/* 프로필 동그라미: 마이페이지·계정 메뉴와 같은 모양 (사진이 있으면 사진, 없으면 회원마다 다른 색) */
const av = (uid, cls) => window.hwaAvatar ? window.hwaAvatar({ uid, avatar: (HWA.user && HWA.user.uid === uid && HWA.user.avatar) || '' }, cls) : '';
const CM_HELP = `<span class="tc-help">${L('댓글 관련 문의', 'Questions about comments')}: <a href="mailto:hwacommunity@gmail.com">hwacommunity@gmail.com</a></span>`;
function tcForm() {
  const me = HWA.user;
  if (!me) return `<p class="tc-login">${L('로그인하면 댓글을 남길 수 있어요.', 'Log in to leave a comment.')} <a href="#" data-auth="login">${L('로그인하기', 'Log in')}</a></p>`;
  return `<form class="tc-form">
      <div class="tc-me">${av(me.uid)}<div class="tc-nick"><span>${esc(me.nickname)}</span><a href="mypage.html#profile">${L('닉네임 바꾸기', 'Change')}</a></div></div>
      <label class="sr-only" for="tc-${Math.random().toString(36).slice(2, 8)}">${L('댓글', 'Comment')}</label>
      <textarea class="tc-text" maxlength="1000" rows="3" placeholder="${L('따뜻한 한마디를 남겨 주세요. 욕설, 다른 사람을 판단하는 말, 알아볼 수 있는 개인정보가 담긴 댓글은 운영진이 가릴 수 있어요.', 'Leave a kind word. Comments with abuse, judgement of others or identifying personal details may be hidden by moderators.')}"></textarea>
      <div class="tc-foot"><span class="tc-len"></span><button type="submit" class="tc-send" disabled>${L('댓글 남기기', 'Post comment')}</button></div>
    </form>`;
}

function toast(msg) {
  let t = document.querySelector('.cm-toast');
  if (!t) { t = document.createElement('div'); t.className = 'cm-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2600);
}
function fail(e) { console.error(e); if (e && e.code === 'permission-denied' && my.verified === false && window.hwaNeedVerify) { window.hwaNeedVerify(); return; } toast(HWA.message(e)[1]); }

/* ── 주제 버튼 ── */
function renderCats() {
  $('cm-compose-cats').innerHTML = CATS.map(c =>
    `<button type="button" role="radio" aria-checked="${c === composeCat}" class="cm-chip${c === composeCat ? ' on' : ''}" data-cat="${c}">${c}</button>`).join('');
  $('cm-filter').innerHTML = ['전체', ...CATS].map(c =>
    `<button type="button" role="tab" aria-selected="${c === filter}" class="cm-tab${c === filter ? ' on' : ''}" data-filter="${c}">${c}</button>`).join('') + '<span class="cm-ink" aria-hidden="true"></span>';
  moveInk(false);
}
/* 탭 밑줄이 고른 탭으로 미끄러져 가요 */
function moveInk(slide) {
  const box = $('cm-filter'), ink = box.querySelector('.cm-ink'), on = box.querySelector('.cm-tab.on');
  if (!ink || !on) return;
  ink.classList.toggle('go', !!slide);
  ink.style.width = on.offsetWidth + 'px'; ink.style.transform = `translateX(${on.offsetLeft}px)`;
}
if (window.ResizeObserver) new ResizeObserver(() => moveInk(false)).observe($('cm-filter'));
$('cm-compose-cats').addEventListener('click', e => { const b = e.target.closest('[data-cat]'); if (b) { composeCat = b.dataset.cat; renderCats(); } });
$('cm-filter').addEventListener('click', e => { const b = e.target.closest('[data-filter]'); if (!b || b.dataset.filter === filter) return;
  filter = b.dataset.filter; page = 1;
  $('cm-filter').querySelectorAll('.cm-tab').forEach(t => { const on = t === b; t.classList.toggle('on', on); t.classList.toggle('pop', on); t.setAttribute('aria-selected', on); });
  moveInk(true);
  if (b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  renderList();
  const list = $('cm-list'); list.classList.remove('cm-swap'); void list.offsetWidth; list.classList.add('cm-swap');   // 목록도 살짝 떠오르며 바뀌어요
});

/* ── 글쓰기 (몰입형 전체 화면, 글 꾸미기) ── */
const R = window.hwaRich, dlg = $('cm-write'), DRAFT = 'hwa-cm-draft';
/* 글자 색 고르는 칸 */
$('cm-rt-bar').querySelector('.rt-pop').innerHTML = R.COLORS.map(c =>
  `<button type="button" data-rt-color="${c[0]}" title="${esc(L(c[1], c[2]))}" aria-label="${esc(L(c[1], c[2]))}"><i style="background:${c[3]}"></i></button>`).join('');
let draftT;
const ed = R.Editor({ el: $('cm-editor'), toolbar: $('cm-rt-bar'), onChange: () => { syncCompose(); clearTimeout(draftT); draftT = setTimeout(saveDraft, 400); } });
function saveDraft() {
  try {
    const v = ed.value(), d = { cat: composeCat, title: $('cm-title').value, doc: v.doc, images: v.images };
    if (d.title.trim() || v.text || v.images.length) {
      try { sessionStorage.setItem(DRAFT, JSON.stringify(d)); }
      catch (x) { sessionStorage.setItem(DRAFT, JSON.stringify({ ...d, doc: d.doc.filter(b => b.t !== 'img'), images: [] })); } // 사진이 커서 못 담으면 글만
    } else sessionStorage.removeItem(DRAFT);
  } catch (e) {}
}
function loadDraft() {
  try {
    const d = JSON.parse(sessionStorage.getItem(DRAFT) || 'null'); if (!d) return;
    if (!ed.value().text && !ed.imageCount() && Array.isArray(d.doc)) ed.set(d.doc, d.images);
    if (!$('cm-title').value && d.title) $('cm-title').value = d.title;
    if (d.cat && CATS.includes(d.cat)) { composeCat = d.cat; renderCats(); }
  } catch (e) {}
}
function syncCompose() {
  const n = ed.value().text.length;
  $('cm-count').textContent = `${n} / 3000`;
  $('cm-count').classList.toggle('is-over', n > 3000);
  $('cm-submit').disabled = !n || n > 3000;
}
$('cm-title').addEventListener('input', saveDraft);
$('cm-compose-cats').addEventListener('click', saveDraft);
$('cm-title').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ed.focusEnd(); } });
$('cm-editor').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); $('cm-compose').requestSubmit(); } });

/* 사진: 긴 변 1280px 이하로 다시 그려 줄여요 (위치정보 같은 메타데이터도 함께 지워져요). 지금 커서가 있는 문단 아래에 들어가요 */
async function shrinkPhoto(file) {
  const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(file); });
  const c = document.createElement('canvas'), g = c.getContext('2d');
  try {
    for (const max of [1280, 1024, 800]) {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
      for (const qq of [0.8, 0.68, 0.56]) {
        let d = c.toDataURL('image/webp', qq);
        if (!d.startsWith('data:image/webp')) d = c.toDataURL('image/jpeg', qq);
        if (d.length <= 180000) return d;
      }
    }
  } finally { URL.revokeObjectURL(img.src); }
  throw new Error('too-big');
}
$('cm-file').addEventListener('click', e => { if (ed.imageCount() >= R.MAX_IMG) { e.preventDefault(); toast(L(`사진은 한 글에 ${R.MAX_IMG}장까지 넣을 수 있어요.`, `Up to ${R.MAX_IMG} photos per post.`)); } });
$('cm-file').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if (!/^image\/(png|jpeg|webp)$/.test(f.type)) return toast(L('PNG·JPG·WEBP 사진만 올릴 수 있어요.', 'Please choose a PNG, JPG or WEBP image.'));
  try { const d = await shrinkPhoto(f); if (!ed.insertImage(d)) toast(L(`사진은 한 글에 ${R.MAX_IMG}장까지 넣을 수 있어요.`, `Up to ${R.MAX_IMG} photos per post.`)); }
  catch (x) { toast(L('사진을 줄이지 못했어요. 다른 사진으로 해 주세요.', 'Couldn’t shrink that photo. Please try another.')); }
});

let pushed = false;
function openWrite() {
  if (dlg.open) return;
  loadDraft(); syncCompose();
  dlg.showModal(); document.documentElement.classList.add('cm-writing');
  try { history.pushState({ cmWrite: 1 }, ''); pushed = true; } catch (e) { pushed = false; }
  requestAnimationFrame(() => ed.focusEnd());
}
function closeWrite(fromPop) {
  if (!dlg.open) return;
  dlg.close(); document.documentElement.classList.remove('cm-writing');
  if (pushed && !fromPop) { pushed = false; history.back(); } else pushed = false;
  const n = ed.value().text || $('cm-title').value.trim() || ed.imageCount();
  if (n) toast(L('쓰던 글은 이 창을 닫기 전까지 남아 있어요.', 'Your draft stays until you close this tab.'));
  $('cm-write-open2').focus({ preventScroll: true });
}
$('cm-write-open2').addEventListener('click', openWrite);
$('cm-write-x').addEventListener('click', () => closeWrite());
dlg.addEventListener('cancel', e => { e.preventDefault(); closeWrite(); });
dlg.addEventListener('click', e => { if (e.target === dlg) closeWrite(); });
window.addEventListener('popstate', () => { if (dlg.open) closeWrite(true); });

$('cm-compose').addEventListener('submit', async e => {
  e.preventDefault();
  const v = ed.value(), text = v.text; if (!text || text.length > 3000) return;
  if (!await askRecheck(checkText($('cm-title').value + '\n' + text))) return;
  const btn = $('cm-submit'); btn.disabled = true; btn.textContent = L('올리는 중…', 'Posting…');
  try {
    const title = $('cm-title').value.trim();
    const plainOnly = !v.images.length && v.doc.every(b => b.t === 'p' && b.r.every(r => !r.b && !r.i && !r.u && !r.s && !r.c));
    const pid = await HWA.addPost({ category: composeCat, title, body: text, ...(plainOnly ? {} : { rich: JSON.stringify(v.doc), images: v.images }) });
    ed.clear(); $('cm-title').value = ''; syncCompose();
    try { sessionStorage.removeItem(DRAFT); } catch (x) {}
    closeWrite();
    window.hwaCare && window.hwaCare('post', pid, title + ' ' + text);
    if (filter !== '전체' && filter !== composeCat) { filter = '전체'; renderCats(); }
    page = 1; q = ''; $('cm-q').value = '';
    await load();
    toast(L('글을 올렸어요.', 'Posted.'));
  } catch (err) { fail(err); }
  finally { btn.textContent = L('올리기', 'Post'); syncCompose(); }
});

/* ── 목록 ── */
/* 글 목록: 토스 블로그 카드처럼 — 주제·작성자 태그, 제목, 두 줄 요약, 사진(있을 때만). 누르면 그 글만 보는 화면으로 가요 */
const nz = n => n ? String(n) : '';
function cardText(p) {
  const body = (p.body || '').trim();
  if (p.title) return [p.title, body];
  const nl = body.indexOf('\n'), first = (nl < 0 ? body : body.slice(0, nl)).trim();
  if (first.length <= 60) return [first, nl < 0 ? '' : body.slice(nl + 1).trim()];
  return [first.slice(0, 58).trim() + '…', body];
}
const tagsHTML = p => `<span class="cm-tags">${p.pinned ? `<span class="cm-tag is-pin">${L('공지', 'Notice')}</span>` : ''}<span class="cm-tag is-cat">${esc(p.category)}</span><span class="cm-tag">${esc(p.nickname)}</span>${p.hidden ? `<span class="cm-tag is-off">${L('가려진 글', 'Hidden')}</span>` : ''}</span>`;
const metaText = p => { const nl = (p.likes || []).length, nc = p.commentCount || 0; return `${ago(p.createdAt)}${nl ? ` · ${L('공감', 'Likes')} ${nl}` : ''}${nc ? ` · ${L('댓글', 'Comments')} ${nc}` : ''}`; };
function postHTML(p) {
  const hide = p.hidden && !staff();
  const [t, ex] = hide ? [p.flagged ? L('신고가 접수되어 운영진이 확인하는 동안 잠시 가려 둔 글이에요.', 'Hidden for now while our team reviews reports.') : L('운영진이 가린 글이에요.', 'Hidden by moderators.'), ''] : cardText(p);
  const im = hide ? '' : R.firstImage(p);
  const img = im ? `<span class="cm-card-img"><img src="${im}" alt="" loading="lazy" decoding="async"></span>` : '';
  const inner = `<span class="cm-card-txt">${tagsHTML(p)}<span class="cm-card-t">${esc(t)}</span>${ex ? `<span class="cm-card-ex">${esc(ex)}</span>` : ''}<span class="cm-card-meta">${metaText(p)}</span></span>${img}`;
  const pickable = !!HWA.user && (my.admin || !my.suspended);   // 회원은 골라서 신고, 관리자는 이동·삭제까지
  const pk = pickable ? `<label class="cm-pick"><input type="checkbox" data-pick="${esc(p.id)}"${pick.has(p.id) ? ' checked' : ''} aria-label="${esc(L('이 글 고르기', 'Select this post'))}"></label>` : '';
  return `<li class="cm-post${pickable ? ' is-picking' : ''}${pick.has(p.id) ? ' is-picked' : ''}${p.pinned ? ' pinned' : ''}${p.id === focusId ? ' is-focus' : ''}${p.hidden ? ' is-hidden' : ''}" data-id="${esc(p.id)}">
    ${pk}${hide ? `<div class="cm-card is-locked">${inner}</div>` : `<a class="cm-card${img ? ' has-img' : ''}" href="?post=${encodeURIComponent(p.id)}" data-act="open">${inner}</a>`}
  </li>`;
}
/* 글 하나만 보는 화면 */
function viewHTML(p) {
  const me = HWA.user;
  const liked = me && (p.likes || []).includes(me.uid);
  const mine = me && p.uid === me.uid;
  const nl = (p.likes || []).length, nc = p.commentCount || 0;
  const [t] = cardText(p), skip = !p.title && !t.endsWith('…');
  return `<li class="cm-post is-view${p.hidden ? ' is-hidden' : ''}" data-id="${esc(p.id)}">
    <a class="cm-back" href="community.html" data-act="back"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>${L('목록으로', 'Back to list')}</a>
    ${tagsHTML(p)}
    <h3 class="cm-view-t" tabindex="-1">${esc(t)}</h3>
    <div class="cm-detail-who">${av(p.uid, 'cm-av')}<div class="cm-who"><strong>${esc(p.nickname)}</strong>${gradeTag(p.uid)}${mine ? '<em>나</em>' : ''}<span>${ago(p.createdAt)}</span></div>${moreHTML(p, me, mine)}</div>
    ${p.hidden ? `<p class="cm-hidden-note">${p.flagged ? L(`신고 ${(p.flags || []).length}건으로 임시로 가려진 글 · 운영진에게만 보여요`, `Hidden after ${(p.flags || []).length} reports · visible to staff only`) : L('가려진 글 · 운영진에게만 보여요', 'Hidden · visible to staff only')}</p>` : ''}
    <div class="cm-rt">${R.render(p, skip)}</div>
    <div class="cm-actions">
      <button type="button" class="cm-act${liked ? ' on' : ''}" data-act="like" aria-pressed="${!!liked}" aria-label="${L('공감', 'Like')}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.2-9.4C1.6 7.7 3.8 4.5 7.2 4.5c2 0 3.6 1.1 4.8 2.8 1.2-1.7 2.8-2.8 4.8-2.8 3.4 0 5.6 3.2 4.4 6.6-1.7 4.8-9.2 9.4-9.2 9.4z"/></svg>
        <b>${nz(nl)}</b></button>
      <button type="button" class="cm-act${openC ? ' open' : ''}" data-act="comments" aria-expanded="${openC}" aria-label="${L('댓글', 'Comments')}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16v10H9l-5 4v-14z"/></svg>
        <b>${nz(nc)}</b></button>
    </div>
    <div class="cm-comments" hidden></div>
  </li>`;
}
const PER = 10;
let q = '', page = 1;
function visible() {
  const k = q.trim().toLowerCase();
  return posts.filter(p => (filter === '전체' || p.category === filter)
    && (!k || [p.title, p.body, p.nickname].some(v => (v || '').toLowerCase().includes(k)) && !(p.hidden && !staff())));
}
let viewId = '';
function renderList() {
  const list = $('cm-list'), nav = $('cm-pages');
  const shown = visible();
  nav.hidden = true;
  const vp = viewId && posts.find(p => p.id === viewId && !(p.hidden && !staff()));
  $('cm-board').classList.toggle('is-viewing', !!vp);
  if (vp) { list.innerHTML = viewHTML(vp); if (openC) loadComments(list.firstElementChild); syncFoot(); return; }
  syncFoot();
  // 불러오는 동안: 틀(탭·검색)은 그대로 두고, 글 자리에만 로딩 모션을 보여요
  if (loading && !posts.length) {
    if (!list.querySelector('.cm-loading')) {
      if (window.hwaSkel) { window.hwaSkel(list); list.firstElementChild.classList.add('cm-empty', 'cm-loading'); }
      else list.innerHTML = '<li class="cm-empty cm-loading">불러오는 중…</li>';
    }
    return;
  }
  if (!shown.length) {
    list.innerHTML = q.trim()
      ? `<li class="cm-empty"><strong>${esc(L(`'${q.trim()}'에 맞는 글이 없어요.`, `No posts match '${q.trim()}'.`))}</strong><span>${L('다른 낱말로 찾아보세요.', 'Try another word.')}</span></li>`
      : `<li class="cm-empty"><strong>${window.hwaLang === 'en' ? 'No posts yet.' : `아직 ${filter === '전체' ? '' : `'${esc(filter)}' `}글이 없어요.`}</strong><span>첫 이야기를 남겨 주세요. 짧아도 괜찮아요.</span></li>`;
    return;
  }
  const last = Math.max(1, Math.ceil(shown.length / PER)); page = Math.min(Math.max(1, page), last);
  list.innerHTML = shown.slice((page - 1) * PER, page * PER).map(postHTML).join('');
  if (last > 1) {
    const from = Math.max(1, Math.min(page - 2, last - 4)), to = Math.min(last, from + 4);
    const arrow = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
    let h = `<button type="button" class="cm-pg cm-pg-arr" data-page="${page - 1}" aria-label="${L('이전 페이지', 'Previous page')}"${page === 1 ? ' disabled' : ''}>${arrow('m14.5 6-6 6 6 6')}</button>`;
    for (let i = from; i <= to; i++) h += `<button type="button" class="cm-pg${i === page ? ' on' : ''}" data-page="${i}"${i === page ? ' aria-current="page"' : ''}>${i}</button>`;
    h += `<button type="button" class="cm-pg cm-pg-arr" data-page="${page + 1}" aria-label="${L('다음 페이지', 'Next page')}"${page === last ? ' disabled' : ''}>${arrow('m9.5 6 6 6-6 6')}</button>`;
    nav.innerHTML = h; nav.hidden = false;
  }
}
$('cm-pages').addEventListener('click', e => {
  const b = e.target.closest('[data-page]'); if (!b || b.disabled) return;
  page = +b.dataset.page; renderList();
  const top = $('cm-filter').closest('.cm-bar').getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 64) - 16;
  scrollTo({ top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
});
let qt;
$('cm-q').addEventListener('input', () => { clearTimeout(qt); qt = setTimeout(() => { q = $('cm-q').value; page = 1; renderList(); }, 180); });
$('cm-search').addEventListener('submit', e => { e.preventDefault(); clearTimeout(qt); q = $('cm-q').value; page = 1; renderList(); });
async function load() {
  loading = true; renderList();
  try {
    posts = (await HWA.listPosts()).map(markFlagged);
    posts.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
    await loadGrades(posts.map(p => p.uid));
  } catch (e) { fail(e); }
  loading = false; renderList();
  // 마이페이지·주소로 들어온 글: 그 글만 보는 화면으로 열어요
  if (deepPost) {
    const id = deepPost; deepPost = '';
    if (posts.some(p => p.id === id)) {
      page = Math.floor(visible().findIndex(p => p.id === id) / PER) + 1 || 1;
      history.replaceState({ cmPost: id }, '', `?post=${encodeURIComponent(id)}`);
      openPost(id, false);
    }
  }
}

async function loadGrades(uids) {
  const need = [...new Set(uids)].filter(u => u && !(u in grades));
  if (!need.length) return;
  need.forEach(u => { grades[u] = 'sprout'; });
  try { const m = await HWA.membersOf(need); Object.entries(m).forEach(([u, d]) => { grades[u] = d.grade || 'sprout'; }); } catch (e) { console.warn(e); }
}
const gradeTag = uid => { const g = grades[uid] || 'sprout'; return `<i class="cm-grade g-${g}">${esc(GRADES[g] || g)}</i>`; };
const hiddenNote = what => `<p class="cm-hidden-note">${what === 'c' ? '운영진이 가린 댓글이에요.' : '운영진이 가린 글이에요.'}</p>`;

/* 올리기 전 살펴보기: 연락처나 거친 표현이 들어 있는 것 같으면 한 번 더 물어봐요. 막지는 않고, 어디에도 기록하지 않아요 */
const BAD_WORDS = ['씨발', '시발', '씨바', 'ㅅㅂ', 'ㅆㅂ', '병신', 'ㅂㅅ', '개새끼', '개새', '좆', '존나', 'ㅈㄴ', '지랄', 'ㅈㄹ', '미친놈', '미친년', '닥쳐', '꺼져', '죽어라', 'fuck', 'shit'];
function checkText(text) {
  const t = String(text || ''), found = [];
  const phone = /(?:\+?82[\s.\-]?)?0?1[016789][\s.\-]?\d{3,4}[\s.\-]?\d{4}(?!\d)/.test(t) || /(?<!\d)0\d{1,2}[\s.\-]\d{3,4}[\s.\-]\d{4}(?!\d)/.test(t);
  const mail = /[\w.+-]+@[\w-]+\.[a-z]{2,}/i.test(t);
  const msgr = /(카톡|카카오톡|오픈\s?채팅|텔레그램|라인|인스타|디엠|kakao|telegram)\s*(아이디|id|주소|방|링크)/i.test(t);
  if (phone || mail || msgr) found.push('contact');
  const flat = t.toLowerCase().replace(/시발점/g, '').replace(/[\s.,!?~_\-*^'"`·…1]/g, '');
  if (BAD_WORDS.some(w => flat.includes(w))) found.push('rough');
  return found;
}
function askRecheck(found) {
  if (!found.length) return Promise.resolve(true);
  let d = $('cm-recheck');
  if (!d) {
    d = document.createElement('dialog'); d.id = 'cm-recheck'; d.className = 'cm-report'; d.setAttribute('aria-labelledby', 'cm-recheck-h');
    d.innerHTML = `<form method="dialog" class="cm-report-f">
      <h3 id="cm-recheck-h">${L('올리기 전에 다시 한번 확인해 주세요', 'Please take one more look before posting')}</h3>
      <ul class="cm-recheck-list"></ul>
      <div class="cm-report-btns"><button type="button" class="cm-report-no" data-go>${L('그대로 올리기', 'Post anyway')}</button><button type="button" class="cm-report-ok" data-fix autofocus>${L('고칠게요', 'Let me edit')}</button></div>
    </form>`;
    document.body.appendChild(d);
    d.querySelector('[data-go]').addEventListener('click', () => d.close('go'));
    d.querySelector('[data-fix]').addEventListener('click', () => d.close('fix'));
    d.addEventListener('click', e => { if (e.target === d) d.close('fix'); });
  }
  const MSG = {
    contact: L('전화번호·이메일 같은 연락처가 들어 있는 것 같아요. 올리면 모든 회원이 볼 수 있어요.', 'This seems to include contact details such as a phone number or email. Every member will be able to see it.'),
    rough: L('거친 표현이 들어 있는 것 같아요. 읽는 사람이 상처받지 않을지 한 번만 살펴봐 주세요.', 'This seems to include harsh language. Please check that it won’t hurt someone reading it.')
  };
  d.querySelector('.cm-recheck-list').innerHTML = found.map(k => `<li>${esc(MSG[k])}</li>`).join('');
  return new Promise(res => { d.addEventListener('close', () => res(d.returnValue === 'go'), { once: true }); d.returnValue = ''; d.showModal(); });
}

const REPORT_WHY = [['욕설·비방', 'Abuse or insults'], ['개인정보 노출', 'Personal information'], ['광고·홍보', 'Ads or spam'], ['위기·자해 관련', 'Crisis or self-harm'], ['기타', 'Other']];
/* 신고 화면: 사유를 고르고(필요하면 한마디 덧붙여) 보내요. 고른 사유는 신고 내용 맨 앞에 [사유]로 붙어요 */
function askReport() {
  let d = $('cm-report');
  if (!d) {
    d = document.createElement('dialog'); d.id = 'cm-report'; d.className = 'cm-report'; d.setAttribute('aria-labelledby', 'cm-report-h');
    d.innerHTML = `<form method="dialog" class="cm-report-f">
      <h3 id="cm-report-h">${L('신고하기', 'Report')}</h3>
      <p class="cm-report-sub">${L('누가 신고했는지 다른 회원에게는 알려지지 않아요. 운영진이 확인한 뒤 처리해요.', 'Other members won’t know who reported. Our team reviews every report.')}</p>
      <div class="cm-report-why" role="radiogroup" aria-label="${L('신고 사유', 'Reason')}">${REPORT_WHY.map((w, i) => `<label><input type="radio" name="why" value="${i}"><span>${L(w[0], w[1])}</span></label>`).join('')}</div>
      <p class="cm-report-help" hidden>${L('지금 위험한 상황이라면 자살예방상담 109로 바로 전화해 주세요.', 'If someone is in danger right now, please call the suicide prevention line 109.')}</p>
      <textarea class="cm-report-more" maxlength="250" rows="3" placeholder="${L('덧붙일 말이 있으면 적어 주세요. (선택)', 'Anything to add? (optional)')}"></textarea>
      <div class="cm-report-btns"><button type="button" class="cm-report-no">${L('취소', 'Cancel')}</button><button type="submit" class="cm-report-ok" disabled>${L('신고하기', 'Report')}</button></div>
    </form>`;
    document.body.appendChild(d);
    const ok = d.querySelector('.cm-report-ok'), more = d.querySelector('.cm-report-more');
    const sync = () => {
      const c = d.querySelector('input[name="why"]:checked'), i = c ? +c.value : -1;
      d.querySelector('.cm-report-help').hidden = i !== 3;
      more.placeholder = i === 4 ? L('어떤 점이 문제인지 적어 주세요.', 'Tell us what the problem is.') : L('덧붙일 말이 있으면 적어 주세요. (선택)', 'Anything to add? (optional)');
      ok.disabled = i < 0 || (i === 4 && !more.value.trim());
    };
    d.addEventListener('change', sync); more.addEventListener('input', sync); d._sync = sync;
    d.querySelector('.cm-report-no').addEventListener('click', () => d.close('no'));
    d.addEventListener('click', e => { if (e.target === d) d.close('no'); });
    d.querySelector('form').addEventListener('submit', () => { d.returnValue = 'ok'; });
  }
  d.querySelectorAll('input[name="why"]').forEach(i => { i.checked = false; }); d.querySelector('.cm-report-more').value = ''; d._sync();
  return new Promise(res => {
    d.addEventListener('close', () => {
      const c = d.querySelector('input[name="why"]:checked');
      if (d.returnValue !== 'ok' || !c) { res(null); return; }
      const t = d.querySelector('.cm-report-more').value.trim();
      res(`[${REPORT_WHY[+c.value][0]}]${t ? ' ' + t : ''}`.slice(0, 300));
    }, { once: true });
    d.returnValue = ''; d.showModal();
  });
}
function flagLocal(id) {
  const p = posts.find(x => x.id === id), me = HWA.user; if (!p || !me) return;
  if (!(p.flags || []).includes(me.uid)) p.flags = [...(p.flags || []), me.uid];
  const was = p.hidden; markFlagged(p);
  if (!was && p.hidden) { if (viewId === id && !staff()) closePost(true); else renderList(); }
}
async function report(type, postId, commentId, targetUid, excerpt) {
  const reason = await askReport();
  if (!reason) return;
  try { await HWA.report({ type, postId, commentId, targetUid, excerpt, reason }); if (type === 'post') flagLocal(postId); toast(L('신고가 접수되었어요. 확인 후 처리할게요.', 'Report received. We’ll review it.')); }
  catch (e) { fail(e); }
}

/* 카드의 '공감 n · 댓글 n' 줄을 다시 써요 (0이면 숨겨요) */
function syncMeta(li, p) {
  const m = li.querySelector('.cm-card-meta'); if (!m) return;
  const nl = (p.likes || []).length, nc = p.commentCount || 0;
  m.textContent = `${ago(p.createdAt)}${nl ? ` · ${L('공감', 'Likes')} ${nl}` : ''}${nc ? ` · ${L('댓글', 'Comments')} ${nc}` : ''}`;
}

/* 글 상세의 '더 보기'(세로 점 세 개): 신고하기·가리기·삭제를 여기에 모아요 */
let openC = false;   // 지금 보는 글의 댓글을 펼쳐 뒀는지
function moreHTML(p, me, mine) {
  const items = [];
  if (me && (!mine || my.admin) && !my.suspended) items.push(`<button type="button" role="menuitem" data-act="report">${L('신고하기', 'Report')}</button>`);
  if (staff()) items.push(`<button type="button" role="menuitem" data-act="hide">${p.hidden ? L('다시 보이기', 'Show again') : L('가리기', 'Hide')}</button>`);
  if (mine || my.admin) items.push(`<button type="button" role="menuitem" class="is-del" data-act="delete">${L('삭제', 'Delete')}</button>`);
  if (!items.length) return '';
  return `<div class="cm-more"><button type="button" class="cm-more-btn" data-act="more" aria-haspopup="menu" aria-expanded="false" aria-label="${L('더 보기', 'More')}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="12" cy="19" r="1.7"/></svg></button><div class="cm-more-menu" role="menu" hidden>${items.join('')}</div></div>`;
}
function closeMore() { document.querySelectorAll('.cm-more-menu:not([hidden])').forEach(m => { m.hidden = true; m.previousElementSibling.setAttribute('aria-expanded', 'false'); }); }
document.addEventListener('click', e => { if (!e.target.closest('.cm-more')) closeMore(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMore(); });

/* ── 댓글 ── */
async function loadComments(li) {
  const id = li.dataset.id, box = li.querySelector('.cm-comments');
  const post = posts.find(p => p.id === id);
  box.hidden = false;
  if (!box.innerHTML) box.innerHTML = '<p class="cm-c-empty">불러오는 중…</p>';
  let cs = [];
  try { cs = await HWA.listComments(id); await loadGrades(cs.map(c => c.uid)); } catch (e) { fail(e); return; }
  const me = HWA.user;
  /* 토스 댓글처럼: 댓글 수와 문의처 → 내 프로필과 큰 입력칸, 오른쪽 아래 버튼 → 둥근 회색 카드 목록 */
  const prevText = box.querySelector('.tc-text'), draft = prevText ? prevText.value : '';
  box.innerHTML = `
    <div class="tc-head"><h4 class="tc-title">${L('댓글', 'Comments')} <b>${cs.length}</b></h4>${CM_HELP}</div>
    ${my.suspended ? `<p class="tc-login">${L('활동이 정지된 계정이라 댓글을 쓸 수 없어요.', 'This account is suspended and can’t comment.')}</p>` : tcForm()}
    <ul class="tc-list">${cs.length ? cs.map(c => `
      <li class="tc-card${c.hidden ? ' is-hidden' : ''}" data-cid="${esc(c.id)}" data-uid="${esc(c.uid)}">
        <div class="tc-card-h">${av(c.uid)}<div class="cm-who"><strong>${esc(c.nickname)}</strong>${gradeTag(c.uid)}${post && c.uid === post.uid ? '<em>글쓴이</em>' : ''}<span class="tc-time">${ago(c.createdAt)}</span></div>
          <span class="cm-c-tools">
          ${staff() ? `<button type="button" class="cm-c-del" data-act="chide">${c.hidden ? '다시 보이기' : '가리기'}</button>` : ''}
          ${me && (c.uid !== me.uid || my.admin) && !my.suspended ? '<button type="button" class="cm-c-del" data-act="creport">신고</button>' : ''}
          ${me && (c.uid === me.uid || (post && post.uid === me.uid)) ? '<button type="button" class="cm-c-del" data-act="cdel">삭제</button>' : ''}</span></div>
        ${c.hidden && !staff() ? hiddenNote('c') : `<p class="tc-body">${esc(c.body)}</p>`}
      </li>`).join('') : `<li class="tc-empty">${L('첫 댓글로 마음을 전해 보세요.', 'Be the first to leave a kind word.')}</li>`}</ul>`;
  const ta = box.querySelector('.tc-text'); if (ta && draft) { ta.value = draft; box.querySelector('.tc-send').disabled = !draft.trim(); }
  if (post) {
    post.commentCount = cs.length;
    const b = li.querySelector('[data-act="comments"] b'); if (b) b.textContent = nz(cs.length);
    syncMeta(li, post);
  }
}

/* 글 하나 보기 ↔ 목록: 주소(?post=)와 뒤로 가기를 맞춰요 */
let listY = 0;
function boardTop() { return $('cm-board').getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 64) - 16; }
function openPost(id, push) {
  if (!viewId) listY = scrollY;
  if (viewId !== id) openC = false;
  viewId = id; renderList();
  if (push) history.pushState({ cmPost: id }, '', `?post=${encodeURIComponent(id)}`);
  scrollTo({ top: Math.max(0, boardTop()), behavior: 'auto' });
  const h = $('cm-list').querySelector('.cm-view-t'); if (h) h.focus({ preventScroll: true });
}
function closePost(fromUser) {
  if (fromUser && history.state && history.state.cmPost) { history.back(); return; }
  const was = viewId; viewId = '';
  if (fromUser) history.replaceState(null, '', location.pathname);
  renderList(); scrollTo({ top: listY || boardTop(), behavior: 'auto' });
  const c = was && $('cm-list').querySelector(`[data-id="${CSS.escape(was)}"] .cm-card`); if (c) c.focus({ preventScroll: true });
}
window.addEventListener('popstate', e => {
  if (dlg.open) return;
  const id = new URLSearchParams(location.search).get('post') || '';
  if (id && posts.some(p => p.id === id)) openPost(id, false); else if (viewId) closePost(false);
});

$('cm-list').addEventListener('click', async e => {
  const btn = e.target.closest('[data-act]'); if (!btn) return;
  const li = btn.closest('.cm-post'); const id = li.dataset.id; const p = posts.find(x => x.id === id);
  const act = btn.dataset.act;
  if (act === 'open') { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); openPost(id, true); return; }
  if (act === 'back') { e.preventDefault(); closePost(true); return; }
  if (act === 'more') { const m = btn.nextElementSibling, was = !m.hidden; closeMore(); if (!was) { m.hidden = false; btn.setAttribute('aria-expanded', 'true'); } return; }
  if (btn.closest('.cm-more-menu')) closeMore();
  if (act === 'comments') {
    // 댓글 아이콘을 누르면 아래에 댓글과 입력칸이 펼쳐지고, 다시 누르면 접혀요
    const box = li.querySelector('.cm-comments');
    openC = box.hidden; btn.classList.toggle('open', openC); btn.setAttribute('aria-expanded', String(openC));
    if (!openC) { box.hidden = true; return; }
    await loadComments(li);
    const h = box.querySelector('.tc-head'); if (h) h.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    return;
  }
  if (act === 'like' && p) {
    const me = HWA.user; const liked = p.likes.includes(me.uid);
    p.likes = liked ? p.likes.filter(u => u !== me.uid) : [...p.likes, me.uid];
    const lb = btn.querySelector('b'), from = lb.textContent;
    btn.classList.toggle('on', !liked); btn.setAttribute('aria-pressed', String(!liked)); lb.textContent = nz(p.likes.length); syncMeta(li, p);
    if (window.hwaLike) window.hwaLike(btn, !liked, lb, from, lb.textContent);
    try { await HWA.toggleLike(id, liked); }
    catch (err) { p.likes = liked ? [...p.likes, me.uid] : p.likes.filter(u => u !== me.uid); renderList(); fail(err); }
    return;
  }
  if (act === 'delete') {
    if (!confirm('이 글을 삭제할까요? 달린 댓글도 함께 지워져요.')) return;
    try { await (p && p.uid !== (HWA.user || {}).uid && my.admin ? HWA.admin.deletePost(id) : HWA.deletePost(id)); posts = posts.filter(x => x.id !== id); if (viewId === id) closePost(true); else renderList(); toast('글을 삭제했어요.'); } catch (err) { fail(err); }
    return;
  }
  if (act === 'report' && p) { report('post', id, '', p.uid, (p.title ? p.title + ' · ' : '') + p.body); return; }
  if (act === 'hide' && p) {
    try { await HWA.setHidden(id, '', !p.hidden); p.hidden = !p.hidden; if (!p.hidden) { p.flags = []; p.flagged = false; } renderList(); toast(p.hidden ? '글을 가렸어요.' : '글을 다시 보이게 했어요.'); } catch (err) { fail(err); }
    return;
  }
  if (act === 'creport' || act === 'chide') {
    const c = btn.closest('[data-cid]'); const cid = c.dataset.cid;
    if (act === 'creport') report('comment', id, cid, c.dataset.uid, c.querySelector('p') ? c.querySelector('p').textContent : '');
    else { try { await HWA.setHidden(id, cid, !c.classList.contains('is-hidden')); await loadComments(li); } catch (err) { fail(err); } }
    return;
  }
  if (act === 'cdel') {
    if (!confirm('이 댓글을 삭제할까요?')) return;
    const cid = btn.closest('[data-cid]').dataset.cid;
    try { await HWA.deleteComment(id, cid); await loadComments(li); } catch (err) { fail(err); }
  }
});
$('cm-list').addEventListener('submit', async e => {
  const form = e.target.closest('.tc-form'); if (!form) return;
  e.preventDefault();
  const inp = form.querySelector('.tc-text'); const text = inp.value.trim(); if (!text) return;
  const li = form.closest('.cm-post'); const btn = form.querySelector('.tc-send');
  if (my.verified === false && !my.admin) { window.hwaNeedVerify && window.hwaNeedVerify(); return; }
  if (!await askRecheck(checkText(text))) { inp.focus(); return; }
  btn.disabled = true;
  try {
    const cid = await HWA.addComment(li.dataset.id, text); inp.value = ''; await loadComments(li);
    const first = li.querySelector('.tc-list > .tc-card:last-child'); if (first) first.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    window.hwaCare && window.hwaCare('comment', li.dataset.id + '/' + cid, text);
  }
  catch (err) { fail(err); }
  finally { const f = li.querySelector('.tc-send'); if (f) f.disabled = !(li.querySelector('.tc-text') || {}).value; }
});
/* 댓글 입력: 쓰면 버튼이 켜지고, 800자가 넘으면 글자 수를 보여요. Ctrl/⌘+Enter로도 남길 수 있어요 */
$('cm-list').addEventListener('input', e => {
  const ta = e.target.closest('.tc-text'); if (!ta) return;
  const f = ta.closest('.tc-form'); f.querySelector('.tc-send').disabled = !ta.value.trim();
  f.querySelector('.tc-len').textContent = ta.value.length > 800 ? `${ta.value.length} / 1000` : '';
});
$('cm-list').addEventListener('keydown', e => {
  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && e.target.closest('.tc-text')) { e.preventDefault(); e.target.closest('.tc-form').requestSubmit(); }
});

/* ── 목록 아래: 글쓰기 · (관리자) 고른 글 이동·삭제. 관리자에게만 글 앞 체크박스가 보여요 ── */
const pick = new Set();
function togglePick(id, on, li) { on ? pick.add(id) : pick.delete(id); if (li) li.classList.toggle('is-picked', on); syncFoot(); }
function syncFoot() {
  const adm = !!my.admin, w2 = $('cm-write-open2'), info = $('cm-sel-info');
  const viewing = $('cm-board').classList.contains('is-viewing');
  [...pick].forEach(id => { if (!posts.some(p => p.id === id)) pick.delete(id); });
  $('cm-admin').hidden = !adm || viewing;
  const canRep = !!HWA.user && !my.suspended;
  $('cm-sel-report').hidden = !canRep;
  $('cm-foot').hidden = !HWA.user || viewing || (!adm && !canRep && w2.hidden);
  const n = pick.size;
  $('cm-move-cat').hidden = !adm || !n;
  if ($('cm-move-cat').dataset.cats !== CATS.join()) { $('cm-move-cat').innerHTML = `<option value="">${esc(L('옮길 주제', 'Move to'))}</option>` + CATS.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join(''); $('cm-move-cat').dataset.cats = CATS.join(); }
  $('cm-sel-move').disabled = !n || !$('cm-move-cat').value; $('cm-sel-del').disabled = !n; $('cm-sel-report').disabled = !n;
  info.hidden = !n || viewing;
  info.innerHTML = n ? `${esc(L(`${n}개 골랐어요`, `${n} selected`))} <button type="button" class="cm-sel-clear" id="cm-sel-clear" aria-label="${esc(L('선택 풀기', 'Clear selection'))}" title="${esc(L('선택 풀기', 'Clear selection'))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>` : '';
}
$('cm-move-cat').addEventListener('change', syncFoot);
$('cm-sel-info').addEventListener('click', e => { if (e.target.closest('#cm-sel-clear')) { pick.clear(); renderList(); } });
$('cm-list').addEventListener('change', e => { const c = e.target.closest('[data-pick]'); if (c) togglePick(c.dataset.pick, c.checked, c.closest('.cm-post')); });
/* 목록에서 고른 글을 한 번에 신고해요 (내 글은 빼요. 관리자는 내 글도 신고할 수 있어요) */
$('cm-sel-report').addEventListener('click', async () => {
  const me = HWA.user; if (!me || !pick.size) return;
  const ts = posts.filter(p => pick.has(p.id) && !(p.hidden && !staff()) && (p.uid !== me.uid || my.admin));
  if (!ts.length) { toast(L('내가 쓴 글은 신고할 수 없어요.', 'You can’t report your own posts.')); return; }
  const reason = await askReport(); if (!reason) return;
  try {
    for (const p of ts) { await HWA.report({ type: 'post', postId: p.id, commentId: '', targetUid: p.uid, excerpt: (p.title ? p.title + ' · ' : '') + p.body, reason }); const u = p.flags || []; if (!u.includes(me.uid)) p.flags = [...u, me.uid]; markFlagged(p); }
    toast(ts.length > 1 ? L(`글 ${ts.length}개를 신고했어요. 확인 후 처리할게요.`, `Reported ${ts.length} posts. We’ll review them.`) : L('신고가 접수되었어요. 확인 후 처리할게요.', 'Report received. We’ll review it.'));
    pick.clear(); renderList();
  } catch (err) { fail(err); }
});
$('cm-admin').addEventListener('click', async e => {
  const b = e.target.closest('[data-mode]'); if (!b || !my.admin || !pick.size) return;
  const ids = [...pick];
  try {
    if (b.dataset.mode === 'delete') {
      if (!confirm(L(`고른 글 ${ids.length}개를 지울까요? 달린 댓글도 함께 지워지고 되돌릴 수 없어요.`, `Delete ${ids.length} posts? Their comments will be deleted too. This can’t be undone.`))) return;
      b.disabled = true;
      for (const id of ids) await HWA.admin.deletePost(id);
      posts = posts.filter(p => !pick.has(p.id));
      toast(L(`글 ${ids.length}개를 지웠어요.`, `Deleted ${ids.length} posts.`));
    } else {
      const cat = $('cm-move-cat').value; if (!cat) return; b.disabled = true;
      for (const id of ids) await HWA.admin.movePost(id, cat);
      posts.forEach(p => { if (pick.has(p.id)) p.category = cat; });
      toast(L(`글 ${ids.length}개를 '${cat}'(으)로 옮겼어요.`, `Moved ${ids.length} posts to '${cat}'.`));
    }
    pick.clear(); $('cm-move-cat').value = ''; renderList();
  } catch (err) { fail(err); syncFoot(); }
});

function applyGate() {
  const gate = $('cm-gate'), form = $('cm-write-open2');
  const gn = g => window.hwaT ? window.hwaT(GRADES[g]) : GRADES[g];
  const needV = my.verified === false && !my.admin;
  const msg = my.suspended ? L('활동이 정지된 계정이에요. 글과 댓글을 쓸 수 없어요. 궁금한 점은 문의하기로 남겨 주세요.', 'Your account is suspended. You can’t write posts or comments. Please reach us via Contact if you have questions.')
    : canPost() ? '' : L(`지금은 '${GRADES.sprout}' 등급이라 글 읽기와 댓글만 할 수 있어요. 관리자가 '${GRADES.member}' 등급으로 올려 드리면 글을 쓸 수 있어요.`,
      `You’re currently at the '${gn('sprout')}' level, so you can read and comment. Once an admin moves you up to '${gn('member')}', you can write posts.`);
  if (!msg && needV) {
    gate.innerHTML = esc(L('안전한 커뮤니티를 위해 본인 확인을 마친 회원만 글과 댓글을 쓸 수 있어요.', 'To keep the community safe, only verified members can post or comment.')) + ` <a href="verify.html?next=community.html">${esc(L('본인 확인하기', 'Verify now'))}</a>`;
    gate.hidden = false; form.hidden = true;
  } else { gate.textContent = msg; gate.hidden = !msg; form.hidden = !!msg; }
  syncFoot();
}

/* ── 로그인 상태에 따라 ── */
function applyUser(u) {
  $('cm-locked').hidden = !!u;
  $('cm-board').hidden = !u;
  try { if (u) localStorage.setItem(SEEN, '1'); else localStorage.removeItem(SEEN); } catch (e) {}
  if (u) {
    $('cm-write-open2').hidden = true; $('cm-gate').hidden = true; syncFoot();
    renderCats(); syncCompose(); load();
    Promise.all([HWA.myMember(), HWA.loadBoard(), HWA.loadGrades(), HWA.isAdmin ? HWA.isAdmin().catch(() => false) : false, window.hwaIsVerified ? window.hwaIsVerified() : true]).then(([m, cats, g, admin, ok]) => {
      my = { ...m, admin: !!admin, verified: !!ok }; GRADES = g; grades[u.uid] = m.grade;
      try { localStorage.setItem(SEEN_CATS, JSON.stringify(cats)); } catch (e) {}
      if (cats.join() !== CATS.join()) { CATS = cats; if (!CATS.includes(composeCat)) composeCat = CATS[0]; if (filter !== '전체' && !CATS.includes(filter)) filter = '전체'; renderCats(); }
      applyGate(); renderList();
    }).catch(e => console.warn(e));
  } else { posts = []; viewId = ''; pick.clear(); my = { grade: 'sprout', suspended: false }; syncFoot(); }
}

/* 새로고침해도 틀이 깜빡이지 않게: 지난번에 로그인해 있었으면 로그인 확인을 기다리지 않고 게시판 틀(탭·검색)부터 보여 주고,
   글 자리에는 로딩 모션을 둬요. 아니었으면 로그인 전 화면을 바로 보여요. 확인이 끝나면 applyUser가 바로잡아요. */
const SEEN = 'hwa-cm-in', SEEN_CATS = 'hwa-cm-cats';
(function () {
  let seen = false, cats = null;
  try { seen = localStorage.getItem(SEEN) === '1'; cats = JSON.parse(localStorage.getItem(SEEN_CATS) || 'null'); } catch (e) {}
  if (!seen) { $('cm-locked').hidden = false; return; }
  if (Array.isArray(cats) && cats.length && cats.every(c => typeof c === 'string' && c.length <= 20 && !/[<>"'&]/.test(c))) { CATS = cats; if (!CATS.includes(composeCat)) composeCat = CATS[0]; }
  $('cm-board').hidden = false;
  loading = true; renderCats(); renderList();
})();

HWA.ready.then(() => {
  $('cm-demo').hidden = HWA.mode !== 'demo';
  $('cm-error').hidden = HWA.mode !== 'error';
  let last;
  HWA.onChange(u => { const k = u ? u.uid : null; if (k === last) return; last = k; applyUser(u); });
});
