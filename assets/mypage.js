/* 마이페이지: 프로필(닉네임·사진), 내가 쓴 글·댓글, 계정 */
const HWA = window.HWA;
const $ = id => document.getElementById(id);
const L = (ko, en) => window.hwaLang === 'en' ? en : ko;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const day = ms => { if (!ms) return ''; const d = new Date(ms); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`; };
const cut = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; };

let data = { posts: null, comments: null, ops: null };
let tab = 'posts', prof = null, pressTitles = {};

function toast(msg) {
  let t = document.querySelector('.pt-toast');
  if (!t) { t = document.createElement('div'); t.className = 'pt-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2200);
}
const fail = e => { console.error(e); toast(HWA.message(e)[1]); };

function drawProfile() {
  const u = HWA.user; if (!u) return;
  $('mp-av').innerHTML = window.hwaAvatar ? window.hwaAvatar({ uid: u.uid, avatar: prof ? prof.avatar : u.avatar }) : '';
  $('mp-nick').textContent = u.nickname;
  $('mp-since').textContent = prof && prof.createdAt ? L(`${day(prof.createdAt)}에 함께하기 시작했어요`, `Joined ${day(prof.createdAt)}`) : '';
  $('mp-av-del').hidden = !(prof && prof.avatar);
}

function rowsHTML() {
  const rows = data[tab];
  if (rows === null) return `<li class="mp-empty">${L('불러오는 중…', 'Loading…')}</li>`;
  if (rows === 'err') return `<li class="mp-empty">${L('목록을 불러오지 못했어요. 잠시 후 다시 열어 주세요.', 'Couldn’t load this list. Please try again shortly.')}</li>`;
  if (!rows.length) {
    const t = { posts: [L('아직 쓴 글이 없어요.', 'No posts yet.'), 'community.html', L('커뮤니티 둘러보기', 'Visit the community')],
      comments: [L('아직 남긴 댓글이 없어요.', 'No comments yet.'), 'community.html', L('커뮤니티 둘러보기', 'Visit the community')],
      ops: [L('아직 영상에 남긴 댓글이 없어요.', 'No video comments yet.'), 'press.html#video', L('영상 보러 가기', 'Watch videos')] }[tab];
    return `<li class="mp-empty"><strong>${t[0]}</strong><a class="mp-link" href="${t[1]}">${t[2]}</a></li>`;
  }
  return rows.map(r => {
    if (tab === 'posts') return `<li><a class="mp-item" href="community.html?post=${encodeURIComponent(r.id)}">
      <span class="mp-k">${esc(r.category || '')}${r.hidden ? ` · ${L('가려진 글', 'Hidden')}` : ''}</span>
      <strong>${esc(r.title || cut(r.body, 60))}</strong>
      ${r.title ? `<span class="mp-body">${esc(cut(r.body, 110))}</span>` : ''}
      <span class="mp-meta">${day(r.createdAt)} · ${L('공감', 'Likes')} ${(r.likes || []).length} · ${L('댓글', 'Comments')} ${r.commentCount || 0}</span></a></li>`;
    if (tab === 'comments') return `<li><a class="mp-item" href="community.html?post=${encodeURIComponent(r.postId)}">
      <strong class="mp-quote">${esc(cut(r.body, 120))}</strong>
      <span class="mp-meta">${day(r.createdAt)}${r.postTitle ? ` · ${esc(cut(r.postTitle, 30))}` : ''} · ${L('글 보러 가기', 'Open post')}</span></a></li>`;
    const ti = pressTitles[r.pid];
    return `<li><a class="mp-item" href="press.html?v=${encodeURIComponent(r.pid)}">
      <strong class="mp-quote">${esc(cut(r.body, 120))}</strong>
      <span class="mp-meta">${day(r.createdAt)}${r.parent ? ` · ${L('답글', 'Reply')}` : ''} · ${L('좋아요', 'Likes')} ${(r.likes || []).length}${ti ? ` · ${esc(cut(ti, 34))}` : ''}</span></a></li>`;
  }).join('');
}
function drawList() {
  document.querySelectorAll('.mp-tab').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab));
  for (const k of ['posts', 'comments', 'ops']) $('mp-n-' + k).textContent = Array.isArray(data[k]) ? data[k].length : '';
  $('mp-list').innerHTML = rowsHTML();
}

async function load() {
  data = { posts: null, comments: null, ops: null }; drawList();
  HWA.myProfile().then(p => { prof = p; drawProfile(); }).catch(e => console.warn(e));
  HWA.myPrivate().then(p => {
    const t = $('mp-vf'), a = $('mp-vf-link');
    if (!p) { t.textContent = L('아직 본인 확인을 하지 않았어요. 마치면 글과 댓글을 쓸 수 있어요.', 'Not verified yet. Verify to post and comment.'); a.textContent = L('본인 확인하기', 'Verify now'); return; }
    const em = p.emergency ? L(' · 비상연락처 있음', ' · emergency contact saved') : '';
    const cc = p.crisisConsent === true ? L(' · 안전 알림 동의', ' · safety alerts on') : '';
    t.textContent = `${p.realName} · ${window.hwaPhoneFmt ? window.hwaPhoneFmt(p.phone) : p.phone}${em}${p.region ? ' · ' + p.region : ''}${cc}`;
    a.textContent = L('고치기', 'Edit');
  }).catch(e => { console.warn(e); $('mp-vf').textContent = L('불러오지 못했어요.', 'Could not load.'); });
  HWA.loadContent('press').then(list => { (list || []).forEach(x => { pressTitles[x.id] = x.title; }); drawList(); }).catch(() => {});
  HWA.myMember().then(m => HWA.loadGrades().then(g => { const el = $('mp-grade'); el.className = `cm-grade g-${m.grade}`; el.textContent = (g[m.grade] || '') + (m.suspended ? L(' · 활동 정지', ' · Suspended') : ''); })).catch(() => {});
  const get = (k, fn) => fn().then(r => { data[k] = r; }).catch(e => { console.warn(e); data[k] = 'err'; }).then(drawList);
  get('posts', HWA.myPosts); get('comments', HWA.myComments); get('ops', HWA.myOpinions);
}

/* 닉네임 바꾸기 */
const form = $('mp-nick-form'), inp = $('mp-nick-in'), err = $('mp-nick-err');
const showErr = m => { err.textContent = m || ''; err.hidden = !m; };
$('mp-nick-edit').addEventListener('click', () => { form.hidden = !form.hidden; if (!form.hidden) { inp.value = HWA.user.nickname; showErr(''); inp.focus(); inp.select(); } });
$('mp-nick-cancel').addEventListener('click', () => { form.hidden = true; });
$('mp-nick-rand').addEventListener('click', () => { if (window.hwaRandomNick) inp.value = window.hwaRandomNick(); showErr(''); inp.focus(); });
form.addEventListener('submit', async e => {
  e.preventDefault();
  const v = inp.value.replace(/\s+/g, ' ').trim();
  if (v.length < 2 || v.length > 16) return showErr(L('닉네임은 2~16자로 지어 주세요.', 'Please use 2–16 characters.'));
  if (v === HWA.user.nickname) { form.hidden = true; return; }
  const btn = form.querySelector('.mp-save'); btn.disabled = true;
  try { await HWA.updateProfile({ nickname: v }); form.hidden = true; drawProfile(); toast(L('닉네임을 바꿨어요.', 'Nickname updated.')); }
  catch (e2) { console.error(e2); showErr(HWA.message(e2)[1]); }
  btn.disabled = false;
});

/* 프로필 사진: 정사각형으로 잘라 작게 줄여서 저장해요 */
async function shrink(file) {
  const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(file); });
  const s = Math.min(img.naturalWidth, img.naturalHeight), S = 192;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  g.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, S, S);
  URL.revokeObjectURL(img.src);
  for (const q of [0.85, 0.72, 0.6]) {
    let d = c.toDataURL('image/webp', q);
    if (!d.startsWith('data:image/webp')) d = c.toDataURL('image/jpeg', q);
    if (d.length <= 88000) return d;
  }
  throw new Error('too-big');
}
$('mp-file').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if (!/^image\/(png|jpeg|webp)$/.test(f.type)) return toast(L('PNG·JPG·WEBP 사진만 올릴 수 있어요.', 'Please choose a PNG, JPG or WEBP image.'));
  try { const d = await shrink(f); await HWA.updateProfile({ avatar: d }); prof = { ...(prof || {}), avatar: d }; drawProfile(); toast(L('프로필 사진을 바꿨어요.', 'Profile photo updated.')); }
  catch (e2) { e2.message === 'too-big' ? toast(L('사진을 줄이지 못했어요. 다른 사진으로 해 주세요.', 'Couldn’t shrink that photo. Please try another.')) : fail(e2); }
});
$('mp-av-del').addEventListener('click', async () => {
  try { await HWA.updateProfile({ avatar: '' }); prof = { ...(prof || {}), avatar: '' }; drawProfile(); toast(L('프로필 사진을 지웠어요.', 'Profile photo removed.')); } catch (e) { fail(e); }
});

document.querySelector('.mp-tabs').addEventListener('click', e => { const b = e.target.closest('.mp-tab'); if (b) { tab = b.dataset.tab; drawList(); } });
$('mp-reset').addEventListener('click', async () => {
  if (HWA.mode !== 'firebase') return toast(L('체험 모드에서는 메일을 보내지 않아요.', 'No email is sent in demo mode.'));
  try { await HWA.resetPassword(); toast(L('가입한 이메일로 메일을 보냈어요.', 'We’ve sent the email to your address.')); } catch (e) { fail(e); }
});
$('mp-logout').addEventListener('click', async () => { await HWA.logout(); });

HWA.ready.then(() => {
  let last;
  HWA.onChange(u => {
    $('mp-locked').hidden = !!u; $('mp-body').hidden = !u;
    if (!u) { last = null; prof = null; return; }
    drawProfile();
    if (u.uid !== last) { last = u.uid; load(); }
  });
});
