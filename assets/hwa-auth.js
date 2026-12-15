/* 화커뮤니티 회원·커뮤니티 데이터 계층
 * - assets/firebase-config.js 에 설정이 있으면 Firebase(Auth + Firestore)를 씁니다.
 * - 설정이 없으면 체험 모드: 이 브라우저(localStorage)에만 저장됩니다.
 * 화면 코드는 window.HWA 만 사용합니다.
 */
const FB_VER = '11.10.0';
const CATEGORIES = ['일상', '고민', '응원', '정보'];
// 안전 알림 기록 보관 기간: 처리를 마친 뒤 1년 (개인정보 처리방침과 같아야 해요)
const ALERT_KEEP_MS = 365 * 24 * 60 * 60 * 1000;

const listeners = new Set();
const HWA = {
  mode: 'demo',
  user: null,            // { uid, nickname }
  categories: CATEGORIES,
  onChange(fn) { listeners.add(fn); fn(HWA.user); return () => listeners.delete(fn); },
};
function emit() {
  window.hwaUser = HWA.user;
  listeners.forEach(fn => { try { fn(HWA.user); } catch (e) { console.error(e); } });
  document.dispatchEvent(new CustomEvent('hwa:auth', { detail: HWA.user }));
}
const toMs = t => (t && typeof t.toMillis === 'function') ? t.toMillis() : (typeof t === 'number' ? t : Date.now());

/* ── 체험 모드 (localStorage) ── */
function demoBackend() {
  const K = { users: 'hwa-demo-users', session: 'hwa-demo-session', posts: 'hwa-demo-posts' };
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
  const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const uidGen = () => Math.random().toString(36).slice(2, 12);
  const err = code => Object.assign(new Error(code), { code });
  const need = () => { if (!HWA.user) throw err('auth/not-signed-in'); return HWA.user; };

  const users = read(K.users, {});
  const sess = read(K.session, null);
  const found = sess && Object.values(users).find(u => u.uid === sess);
  HWA.user = found ? { uid: found.uid, nickname: found.nickname, avatar: found.avatar || '' } : null;

  let demoPhone = '', demoPending = '';
  const posts = () => read(K.posts, []);
  const savePosts = p => write(K.posts, p);
  return {
    async signup({ nickname, email, password }) {
      const all = read(K.users, {});
      if (all[email]) throw err('auth/email-already-in-use');
      const u = { uid: uidGen(), nickname, password, createdAt: Date.now() };
      all[email] = u; write(K.users, all); write(K.session, u.uid);
      HWA.user = { uid: u.uid, nickname }; emit();
    },
    async login(email, password) {
      const u = read(K.users, {})[email];
      if (!u || u.password !== password) throw err('auth/invalid-credential');
      write(K.session, u.uid); HWA.user = { uid: u.uid, nickname: u.nickname, avatar: u.avatar || '' }; emit();
    },
    async logout() { localStorage.removeItem(K.session); HWA.user = null; emit(); },
    /* 마이페이지 */
    async myProfile() { const me = need(); const u = Object.values(read(K.users, {})).find(u => u.uid === me.uid) || {}; return { nickname: me.nickname, avatar: u.avatar || '', createdAt: u.createdAt || 0 }; },
    async updateProfile(patch) {
      const me = need(); const all = read(K.users, {}); const u = Object.values(all).find(u => u.uid === me.uid);
      if (u) { Object.assign(u, patch); write(K.users, all); }
      Object.assign(HWA.user, patch); emit();
    },
    async myPosts() { const me = need(); return posts().filter(p => p.uid === me.uid).sort((a, b) => b.createdAt - a.createdAt); },
    async myComments() { const me = need(); return posts().flatMap(p => (p.comments || []).filter(c => c.uid === me.uid).map(c => ({ ...c, postId: p.id, postTitle: p.title || p.body.slice(0, 40) }))).sort((a, b) => b.createdAt - a.createdAt); },
    async myOpinions() { const me = need(); return Object.entries(read('hwa-demo-talk', {})).flatMap(([pid, t]) => (t.ops || []).filter(o => o.uid === me.uid).map(o => ({ ...o, pid }))).sort((a, b) => b.createdAt - a.createdAt); },
    async resetPassword() { need(); },
    async sendReset(email) { if (!Object.keys(read(K.users, {})).includes(email)) return; },
    /* 본인 확인 (체험 모드: 인증번호는 늘 123456) */
    async myPrivate() { const me = need(); return read('hwa-demo-private', {})[me.uid] || null; },
    async phoneStart(phone) { need(); if (!/^\+821[016789]\d{7,8}$/.test(phone)) throw err('auth/invalid-phone-number'); demoPhone = ''; demoPending = phone; return { demo: true }; },
    async phoneConfirm(code) { need(); if (!demoPending) throw err('auth/code-expired'); if (code !== '123456') throw err('auth/invalid-verification-code'); demoPhone = demoPending; demoPending = ''; return demoPhone; },
    async savePrivate(data) {
      const me = need(); const all = read('hwa-demo-private', {}); const phone = data.phone || demoPhone || (all[me.uid] || {}).phone;
      if (!phone) throw err('auth/missing-phone-number');
      all[me.uid] = { ...data, phone, phoneVerified: !!demoPhone && demoPhone === phone, consentAt: Date.now() }; write('hwa-demo-private', all); HWA.verified = true; HWA.verifiedUid = me.uid;
      // 안전 알림 동의를 하지 않았거나 철회했으면 그동안의 기록을 지워요
      if (!data.crisisConsent) write('hwa-demo-alerts', read('hwa-demo-alerts', []).filter(x => x.uid !== me.uid));
    },
    async reportCrisis(kind, ref, words) { const me = need(); if (!(read('hwa-demo-private', {})[me.uid] || {}).crisisConsent) return; const a = read('hwa-demo-alerts', []); a.unshift({ id: uidGen(), uid: me.uid, kind, ref, words, status: 'new', createdAt: Date.now() }); write('hwa-demo-alerts', a); },
    async listPosts() { need(); return posts().sort((a, b) => b.createdAt - a.createdAt); },
    async addPost({ category, title, body, image, rich, images }) {
      const me = need(); const p = posts();
      const id = uidGen();
      p.push({ id, uid: me.uid, nickname: me.nickname, category, title, body, ...(image ? { image } : {}), ...(rich ? { rich, images: images || [] } : {}), createdAt: Date.now(), likes: [], commentCount: 0, comments: [] });
      savePosts(p); return id;
    },
    async deletePost(id) { const me = need(); savePosts(posts().filter(x => !(x.id === id && x.uid === me.uid))); },
    async toggleLike(id) {
      const me = need(); const p = posts(); const x = p.find(x => x.id === id); if (!x) return;
      const i = x.likes.indexOf(me.uid); i >= 0 ? x.likes.splice(i, 1) : x.likes.push(me.uid); savePosts(p);
    },
    async listComments(id) { need(); const x = posts().find(x => x.id === id); return x ? x.comments.slice() : []; },
    async addComment(id, body) {
      const me = need(); const p = posts(); const x = p.find(x => x.id === id); if (!x) return;
      const cid = uidGen();
      x.comments.push({ id: cid, uid: me.uid, nickname: me.nickname, body, createdAt: Date.now() }); x.commentCount = x.comments.length; savePosts(p); return cid;
    },
    async deleteComment(id, cid) {
      const me = need(); const p = posts(); const x = p.find(x => x.id === id); if (!x) return;
      x.comments = x.comments.filter(c => !(c.id === cid && (c.uid === me.uid || x.uid === me.uid))); x.commentCount = x.comments.length; savePosts(p);
    },

    /* 사이트 콘텐츠 · 관리자 (체험 모드: 이 브라우저에만 저장) */
    async loadContent(name) { return read('hwa-demo-c-' + name, []); },
    async loadBoard() { const c = read('hwa-demo-board', null); return Array.isArray(c) && c.length ? c : CATEGORIES; },
    async loadGrades() { return { sprout: '새싹', member: '멤버', staff: '운영진', ...read('hwa-demo-grades', {}) }; },
    async myMember() { const me = need(); return { grade: 'member', suspended: false, ...(read('hwa-demo-members', {})[me.uid] || {}) }; },
    async membersOf() { return read('hwa-demo-members', {}); },
    async report(r) { const me = need(); const a = read('hwa-demo-reports', []); a.unshift({ id: uidGen(), ...r, reporter: me.uid, status: 'new', createdAt: Date.now() }); write('hwa-demo-reports', a);  if (r.type === 'post') { const p = posts(); const t = p.find(x => x.id === r.postId); if (t) { t.flags = [...new Set([...(t.flags || []), me.uid])]; savePosts(p); } } },
    async setHidden(postId, commentId, hidden) { const p = posts(); const x = p.find(x => x.id === postId); if (!x) return; const t = commentId ? x.comments.find(c => c.id === commentId) : x; if (t) { t.hidden = !!hidden; if (!hidden && !commentId) t.flags = []; } savePosts(p); },
    async loadStats() { return read('hwa-demo-stats', null); },
    /* 조회수: 보도 자료를 누른 횟수 (데모는 이 브라우저에만 저장) */
    async loadViews(prefix) { const v = read('hwa-demo-views', {}); return Object.fromEntries(Object.entries(v).filter(([k]) => k.startsWith(prefix))); },
    async bumpView(key) { const v = read('hwa-demo-views', {}); v[key] = (v[key] || 0) + 1; write('hwa-demo-views', v); },
    /* 방문 기록: 날짜별로 몇 번 열렸는지만 세요 (누가 봤는지는 남기지 않아요) */
    async trackVisit(day, page, fresh) { const v = read('hwa-demo-visits', {}); const d = v[day] || (v[day] = { n: 0, u: 0, p: {} }); d.n++; if (fresh) d.u++; d.p[page] = (d.p[page] || 0) + 1; write('hwa-demo-visits', v); },
    /* 영상·다큐 반응 (좋아요·의견) */
    async talkStats() { const t = read('hwa-demo-talk', {}); return Object.fromEntries(Object.entries(t).map(([k, x]) => [k, { likes: (x.likes || []).length, comments: (x.ops || []).length }])); },
    async myLike(pid) { const me = HWA.user; if (!me) return false; return ((read('hwa-demo-talk', {})[pid] || {}).likes || []).includes(me.uid); },
    async toggleTalkLike(pid, liked) {
      const me = need(); const t = read('hwa-demo-talk', {}); const x = t[pid] = t[pid] || { likes: [], ops: [] };
      x.likes = liked ? x.likes.filter(u => u !== me.uid) : [...new Set([...x.likes, me.uid])]; write('hwa-demo-talk', t);
    },
    async listOpinions(pid) { need(); return ((read('hwa-demo-talk', {})[pid] || {}).ops || []).slice(); },
    async addOpinion(pid, body, parent = '') {
      const me = need(); const t = read('hwa-demo-talk', {}); const x = t[pid] = t[pid] || { likes: [], ops: [] };
      const oid = uidGen();
      x.ops.push({ id: oid, uid: me.uid, nickname: me.nickname, body, parent, likes: [], createdAt: Date.now() }); write('hwa-demo-talk', t); return oid;
    },
    async toggleOpinionLike(pid, oid, liked) {
      const me = need(); const t = read('hwa-demo-talk', {}); const o = ((t[pid] || {}).ops || []).find(o => o.id === oid); if (!o) return;
      const l = o.likes || []; o.likes = liked ? l.filter(u => u !== me.uid) : [...new Set([...l, me.uid])]; write('hwa-demo-talk', t);
    },
    async deleteOpinion(pid, oid) { need(); const t = read('hwa-demo-talk', {}); const x = t[pid]; if (!x) return; x.ops = x.ops.filter(o => o.id !== oid); write('hwa-demo-talk', t); },
    async hideOpinion(pid, oid, hidden) { const t = read('hwa-demo-talk', {}); const o = ((t[pid] || {}).ops || []).find(o => o.id === oid); if (o) o.hidden = !!hidden; write('hwa-demo-talk', t); },
    async submitInquiry(data) { const a = read('hwa-demo-inq', []); a.unshift({ id: uidGen(), ...data, status: 'new', createdAt: Date.now() }); write('hwa-demo-inq', a); },
    async isAdmin() { return !!HWA.user; },
    admin: {
      async list(name) { return read('hwa-demo-c-' + name, []); },
      async save(name, id, data) {
        const a = read('hwa-demo-c-' + name, []); const i = a.findIndex(x => x.id === id);
        if (i >= 0) a[i] = { ...data, id }; else a.push({ ...data, id: uidGen() });
        write('hwa-demo-c-' + name, a);
      },
      async update(name, id, data) { write('hwa-demo-c-' + name, read('hwa-demo-c-' + name, []).map(x => x.id === id ? { ...x, ...data } : x)); },
      async remove(name, id) { write('hwa-demo-c-' + name, read('hwa-demo-c-' + name, []).filter(x => x.id !== id)); },
      async removeAll(name) { write('hwa-demo-c-' + name, []); },
      async saveStats(data) { write('hwa-demo-stats', data); },
      async saveBoard(categories) { write('hwa-demo-board', categories); },
      async saveGrades(names) { write('hwa-demo-grades', names); },
      async profiles() { return Object.values(read(K.users, {})).map(u => ({ uid: u.uid, nickname: u.nickname, createdAt: 0 })); },
      async members() { return read('hwa-demo-members', {}); },
      async setMember(uid, data) { const m = read('hwa-demo-members', {}); m[uid] = { grade: data.grade, suspended: !!data.suspended }; write('hwa-demo-members', m); },
      async note(uid) { return read('hwa-demo-notes', {})[uid] || ''; },
      async setNote(uid, text) { const m = read('hwa-demo-notes', {}); m[uid] = text; write('hwa-demo-notes', m); },
      async postsBy(uid) { return posts().filter(p => p.uid === uid); },
      async commentsBy(uid) { return posts().flatMap(p => p.comments.filter(c => c.uid === uid).map(c => ({ ...c, postId: p.id }))); },
      async reports() { return read('hwa-demo-reports', []); },
      async privateOf(uid) { return read('hwa-demo-private', {})[uid] || null; },
      async alerts() {
        // 처리를 마친 뒤 보관 기간(1년)이 지난 기록은 지워요
        const cut = Date.now() - ALERT_KEEP_MS, a = read('hwa-demo-alerts', []);
        const keep = a.filter(x => !(x.status === 'done' && (x.doneAt || x.createdAt) < cut)); if (keep.length !== a.length) write('hwa-demo-alerts', keep);
        return keep;
      },
      async setAlertStatus(id, status) { const a = read('hwa-demo-alerts', []); const x = a.find(x => x.id === id); if (x) { x.status = status; x.doneAt = status === 'done' ? Date.now() : null; } write('hwa-demo-alerts', a); },
      async deleteAlert(id) { write('hwa-demo-alerts', read('hwa-demo-alerts', []).filter(x => x.id !== id)); },
      async setReportStatus(id, status) { const a = read('hwa-demo-reports', []); const x = a.find(x => x.id === id); if (x) x.status = status; write('hwa-demo-reports', a); },
      async deleteReport(id) { write('hwa-demo-reports', read('hwa-demo-reports', []).filter(x => x.id !== id)); },
      async getPost(id) { return posts().find(p => p.id === id) || null; },
      async getComment(id, cid) { const p = posts().find(p => p.id === id); return p ? p.comments.find(c => c.id === cid) || null : null; },
      async getOpinion(pid, oid) { return ((read('hwa-demo-talk', {})[pid] || {}).ops || []).find(o => o.id === oid) || null; },
      async deleteOpinion(pid, oid) { const t = read('hwa-demo-talk', {}); const x = t[pid]; if (x) { x.ops = x.ops.filter(o => o.id !== oid); write('hwa-demo-talk', t); } },
      async setPinned(id, pinned) { const p = posts(); const x = p.find(x => x.id === id); if (x) x.pinned = !!pinned; savePosts(p); },
      async insights(since) {
        const v = read('hwa-demo-visits', {});
        const ps = posts();
        return {
          visits: Object.entries(v).map(([day, d]) => ({ day, ...d })),
          joins: Object.values(read(K.users, {})).map(u => u.createdAt || 0).filter(t => t >= since),
          posts: ps.filter(p => p.createdAt >= since).map(p => p.createdAt),
          comments: ps.flatMap(p => (p.comments || []).map(c => c.createdAt)).filter(t => t >= since),
          opinions: Object.values(read('hwa-demo-talk', {})).flatMap(t => (t.ops || []).map(o => o.createdAt)).filter(t => t >= since),
        };
      },
      async overview() { return { members: Object.keys(read(K.users, {})).length, posts: posts().length, posts7: null, comments7: null, inqNew: read('hwa-demo-inq', []).filter(x => x.status !== 'done').length, repNew: read('hwa-demo-reports', []).filter(x => x.status !== 'done').length, staff: null, suspended: null }; },
      async inquiries() { return read('hwa-demo-inq', []); },
      async setInquiryStatus(id, status) { const a = read('hwa-demo-inq', []); const x = a.find(x => x.id === id); if (x) x.status = status; write('hwa-demo-inq', a); },
      async deleteInquiry(id) { write('hwa-demo-inq', read('hwa-demo-inq', []).filter(x => x.id !== id)); },
      async deletePost(id) { savePosts(posts().filter(x => x.id !== id)); },
      async movePost(id, category) { const p = posts(); const x = p.find(x => x.id === id); if (x) x.category = category; savePosts(p); },
      async deleteComment(id, cid) { const p = posts(); const x = p.find(x => x.id === id); if (!x) return; x.comments = x.comments.filter(c => c.id !== cid); x.commentCount = x.comments.length; savePosts(p); },
    },
  };
}

/* ── Firebase ── */
async function firebaseBackend(config) {
  const base = `https://www.gstatic.com/firebasejs/${FB_VER}/`;
  const [{ initializeApp }, A, F] = await Promise.all([
    import(base + 'firebase-app.js'), import(base + 'firebase-auth.js'), import(base + 'firebase-firestore.js'),
  ]);
  const app = initializeApp(config);
  const auth = A.getAuth(app);
  const db = F.getFirestore(app);
  const need = () => { if (!HWA.user) throw Object.assign(new Error('auth/not-signed-in'), { code: 'auth/not-signed-in' }); return HWA.user; };
  let pendingNick = null;
  let phoneVerifier = null, phoneConf = null;

  await new Promise(resolve => {
    let first = true;
    A.onAuthStateChanged(auth, async fbUser => {
      if (!fbUser) HWA.user = null;
      else {
        let nickname = pendingNick, avatar = '';
        if (!nickname) {
          try {
            const ref = F.doc(db, 'profiles', fbUser.uid);
            const s = await F.getDoc(ref);
            if (s.exists()) { nickname = s.data().nickname; avatar = s.data().avatar || ''; }
            else { // 프로필이 없는 계정: 닉네임을 하나 정해 저장
              const a = ['포근한','느긋한','다정한','조용한','차분한'], b = ['고래','별','구름','나무','수달'];
              nickname = `${a[Math.random()*a.length|0]} ${b[Math.random()*b.length|0]}`;
              await F.setDoc(ref, { nickname, createdAt: F.serverTimestamp() });
            }
          } catch (e) { console.error(e); }
        }
        HWA.user = { uid: fbUser.uid, nickname: nickname || '익명', avatar };
      }
      if (first) { first = false; resolve(); }
      emit();
    });
  });

  const postRef = id => F.doc(db, 'posts', id);
  return {
    async signup({ nickname, email, password }) {
      pendingNick = nickname;
      try {
        const cred = await A.createUserWithEmailAndPassword(auth, email, password);
        try { await F.setDoc(F.doc(db, 'profiles', cred.user.uid), { nickname, createdAt: F.serverTimestamp() }); }
        catch (e) { try { await A.deleteUser(cred.user); } catch (_) {} HWA.user = null; emit(); throw e; }
        HWA.user = { uid: cred.user.uid, nickname, avatar: '' }; emit();
      } finally { pendingNick = null; }
    },
    async login(email, password) { await A.signInWithEmailAndPassword(auth, email, password); },
    async logout() { await A.signOut(auth); },
    /* 마이페이지 */
    async myProfile() {
      const me = need(); const d = await F.getDoc(F.doc(db, 'profiles', me.uid)); const x = d.exists() ? d.data() : {};
      return { nickname: x.nickname || me.nickname, avatar: x.avatar || '', createdAt: x.createdAt ? toMs(x.createdAt) : 0 };
    },
    async updateProfile(patch) {
      const me = need(); const up = {};
      if ('nickname' in patch) up.nickname = patch.nickname;
      if ('avatar' in patch) up.avatar = patch.avatar ? patch.avatar : F.deleteField();
      await F.updateDoc(F.doc(db, 'profiles', me.uid), up);
      Object.assign(HWA.user, patch); emit();
    },
    async myPosts() {
      const me = need();
      const s = await F.getDocs(F.query(F.collection(db, 'posts'), F.where('uid', '==', me.uid), F.limit(200)));
      return s.docs.map(d => ({ id: d.id, ...d.data(), createdAt: toMs(d.data().createdAt) })).sort((a, b) => b.createdAt - a.createdAt);
    },
    async myComments() {
      const me = need(); let rows;
      try {
        const s = await F.getDocs(F.query(F.collectionGroup(db, 'comments'), F.where('uid', '==', me.uid), F.limit(200)));
        rows = s.docs.map(d => ({ id: d.id, postId: d.ref.parent.parent.id, ...d.data(), createdAt: toMs(d.data().createdAt) }));
      } catch (e) { // 모아 보기 색인이 아직 없으면 최근 글을 하나씩 살펴봐요
        console.warn(e); rows = [];
        const ps = await F.getDocs(F.query(F.collection(db, 'posts'), F.orderBy('createdAt', 'desc'), F.limit(100)));
        await Promise.all(ps.docs.filter(p => (p.data().commentCount || 0) > 0).map(async p => {
          const cs = await F.getDocs(F.collection(db, 'posts', p.id, 'comments'));
          cs.docs.forEach(d => { if (d.data().uid === me.uid) rows.push({ id: d.id, postId: p.id, ...d.data(), createdAt: toMs(d.data().createdAt) }); });
        }));
      }
      return rows.sort((a, b) => b.createdAt - a.createdAt);
    },
    async myOpinions() {
      const me = need(); let rows;
      try {
        const s = await F.getDocs(F.query(F.collectionGroup(db, 'opinions'), F.where('uid', '==', me.uid), F.limit(200)));
        rows = s.docs.map(d => ({ id: d.id, pid: d.ref.parent.parent.id, ...d.data(), createdAt: toMs(d.data().createdAt) }));
      } catch (e) {
        console.warn(e); rows = [];
        const ts = await F.getDocs(F.collection(db, 'talk'));
        await Promise.all(ts.docs.filter(t => (t.data().comments || 0) > 0).map(async t => {
          const os = await F.getDocs(F.collection(db, 'talk', t.id, 'opinions'));
          os.docs.forEach(d => { if (d.data().uid === me.uid) rows.push({ id: d.id, pid: t.id, ...d.data(), createdAt: toMs(d.data().createdAt) }); });
        }));
      }
      return rows.sort((a, b) => b.createdAt - a.createdAt);
    },
    async sendReset(email) { await A.sendPasswordResetEmail(auth, email); },
    /* 본인 확인: 실명·휴대폰번호 등은 private/{uid}에 저장해요.
       문자 인증을 켜면 휴대폰을 이 계정에 연결하고, 그 번호와 같을 때만 phoneVerified가 참이에요. */
    async myPrivate() { const me = need(); const d = await F.getDoc(F.doc(db, 'private', me.uid)); return d.exists() ? { ...d.data(), consentAt: toMs(d.data().consentAt) } : null; },
    async phoneStart(phone, btnId) {
      const u = auth.currentUser; if (!u) throw Object.assign(new Error('auth/not-signed-in'), { code: 'auth/not-signed-in' });
      if (u.phoneNumber === phone) return { already: true };
      if (u.providerData.some(p => p.providerId === 'phone')) await A.unlink(u, 'phone');
      auth.languageCode = 'ko';
      if (!phoneVerifier) phoneVerifier = new A.RecaptchaVerifier(auth, btnId, { size: 'invisible' });
      try { phoneConf = await A.linkWithPhoneNumber(u, phone, phoneVerifier); }
      catch (e) { try { phoneVerifier.clear(); } catch (_) {} phoneVerifier = null; throw e; }
      return {};
    },
    async phoneConfirm(code) {
      if (!phoneConf) throw Object.assign(new Error('auth/code-expired'), { code: 'auth/code-expired' });
      await phoneConf.confirm(code); phoneConf = null;
      await auth.currentUser.getIdToken(true);
      return auth.currentUser.phoneNumber;
    },
    async savePrivate(data) {
      const me = need(); await auth.currentUser.getIdToken(true);
      const linked = auth.currentUser.phoneNumber || '', phone = data.phone || linked;
      if (!phone) throw Object.assign(new Error('auth/missing-phone-number'), { code: 'auth/missing-phone-number' });
      await F.setDoc(F.doc(db, 'private', me.uid), { ...data, phone, phoneVerified: !!linked && linked === phone, consentAt: F.serverTimestamp() });
      HWA.verified = true; HWA.verifiedUid = me.uid;
      // 안전 알림 동의를 하지 않았거나 철회했으면 그동안의 기록을 지워요
      if (!data.crisisConsent) {
        try {
          const s = await F.getDocs(F.query(F.collection(db, 'alerts'), F.where('uid', '==', me.uid), F.limit(200)));
          await Promise.all(s.docs.map(d => F.deleteDoc(d.ref)));
        } catch (e) { console.warn('alerts cleanup', e); }
      }
    },
    async reportCrisis(kind, ref, words) {
      const me = need();
      // 안전 알림(민감정보) 별도 동의를 한 회원만 기록을 남겨요
      const p = await F.getDoc(F.doc(db, 'private', me.uid)); if (!p.exists() || p.data().crisisConsent !== true) return;
      await F.addDoc(F.collection(db, 'alerts'), { uid: me.uid, kind, ref, words, status: 'new', createdAt: F.serverTimestamp() });
    },
    async resetPassword() { const u = auth.currentUser; if (!u || !u.email) throw Object.assign(new Error('auth/no-email'), { code: 'auth/no-email' }); await A.sendPasswordResetEmail(auth, u.email); },
    async listPosts() {
      need();
      const snap = await F.getDocs(F.query(F.collection(db, 'posts'), F.orderBy('createdAt', 'desc'), F.limit(100)));
      return snap.docs.map(d => ({ id: d.id, ...d.data(), createdAt: toMs(d.data().createdAt) }));
    },
    async addPost({ category, title, body, image, rich, images }) {
      const me = need();
      const r = await F.addDoc(F.collection(db, 'posts'), { uid: me.uid, nickname: me.nickname, category, title, body, ...(image ? { image } : {}), ...(rich ? { rich, images: images || [] } : {}), createdAt: F.serverTimestamp(), likes: [], commentCount: 0 });
      return r.id;
    },
    async deletePost(id) {
      need();
      const cs = await F.getDocs(F.collection(db, 'posts', id, 'comments'));
      const b = F.writeBatch(db);
      cs.docs.forEach(d => b.delete(d.ref));
      b.delete(postRef(id));
      await b.commit();
    },
    async toggleLike(id, liked) {
      const me = need();
      await F.updateDoc(postRef(id), { likes: liked ? F.arrayRemove(me.uid) : F.arrayUnion(me.uid) });
    },
    async listComments(id) {
      need();
      const snap = await F.getDocs(F.query(F.collection(db, 'posts', id, 'comments'), F.orderBy('createdAt', 'asc')));
      return snap.docs.map(d => ({ id: d.id, ...d.data(), createdAt: toMs(d.data().createdAt) }));
    },
    async addComment(id, body) {
      const me = need();
      const b = F.writeBatch(db);
      const ref = F.doc(F.collection(db, 'posts', id, 'comments'));
      b.set(ref, { uid: me.uid, nickname: me.nickname, body, createdAt: F.serverTimestamp() });
      b.update(postRef(id), { commentCount: F.increment(1) });
      await b.commit(); return ref.id;
    },
    async deleteComment(id, cid) {
      need();
      const b = F.writeBatch(db);
      b.delete(F.doc(db, 'posts', id, 'comments', cid));
      b.update(postRef(id), { commentCount: F.increment(-1) });
      await b.commit();
    },

    /* ── 등급·게시판 설정·신고 ── */
    async loadBoard() {
      try { const d = await F.getDoc(F.doc(db, 'meta', 'board')); const c = d.exists() && d.data().categories; return Array.isArray(c) && c.length ? c : CATEGORIES; }
      catch (e) { return CATEGORIES; }
    },
    async loadGrades() {
      const def = { sprout: '새싹', member: '멤버', staff: '운영진' };
      try { const d = await F.getDoc(F.doc(db, 'meta', 'grades')); return d.exists() ? { ...def, ...d.data() } : def; } catch (e) { return def; }
    },
    async myMember() {
      const me = need();
      try { const d = await F.getDoc(F.doc(db, 'members', me.uid)); return { grade: 'sprout', suspended: false, ...(d.exists() ? d.data() : {}) }; }
      catch (e) { return { grade: 'sprout', suspended: false }; }
    },
    async membersOf(uids) {
      need();
      const out = {}, list = [...new Set(uids.filter(Boolean))];
      for (let i = 0; i < list.length; i += 30) {
        const snap = await F.getDocs(F.query(F.collection(db, 'members'), F.where(F.documentId(), 'in', list.slice(i, i + 30))));
        snap.docs.forEach(d => { out[d.id] = d.data(); });
      }
      return out;
    },
    async report(r) {
      const me = need();
      await F.addDoc(F.collection(db, 'reports'), { type: r.type, postId: r.postId, commentId: r.commentId || '', targetUid: r.targetUid || '', excerpt: String(r.excerpt || '').slice(0, 200), reason: r.reason, reporter: me.uid, status: 'new', createdAt: F.serverTimestamp() });
      // 신고 누적: 글에 내 uid를 남겨요. 세 명이 모이면 운영진이 확인할 때까지 화면에서 가려져요 (규칙이 아직 없으면 신고만 접수돼요)
      if (r.type === 'post') { try { await F.updateDoc(postRef(r.postId), { flags: F.arrayUnion(me.uid) }); } catch (e) { console.warn(e); } }
    },
    async setHidden(postId, commentId, hidden) {
      need();
      if (!commentId && !hidden) { try { await F.updateDoc(postRef(postId), { hidden: false, flags: [] }); return; } catch (e) { console.warn(e); } }   // 다시 보이게 할 때 신고 누적도 비워요
      await F.updateDoc(commentId ? F.doc(db, 'posts', postId, 'comments', commentId) : postRef(postId), { hidden: !!hidden });
    },

    /* 사이트 콘텐츠: 관리자 페이지에서 등록한 것만 Firestore에서 읽어요 */
    async loadContent(name) {
      const snap = await F.getDocs(F.collection(db, name));
      return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    },
    /* 숫자로 보는 화커뮤니티: meta/stats 문서 하나에 모아 둬요 */
    async loadStats() { const d = await F.getDoc(F.doc(db, 'meta', 'stats')); return d.exists() ? d.data() : null; },
    /* 조회수: views/{종류_문서id} 의 n 을 1씩만 올릴 수 있어요 (누가 눌렀는지는 저장하지 않아요) */
    async loadViews(prefix) {
      const snap = await F.getDocs(F.collection(db, 'views'));
      const o = {}; snap.docs.forEach(d => { if (d.id.startsWith(prefix)) o[d.id] = d.data().n || 0; }); return o;
    },
    async bumpView(key) { await F.setDoc(F.doc(db, 'views', key), { n: F.increment(1) }, { merge: true }); },
    async trackVisit(day, page, fresh) {
      const ref = F.doc(db, 'visits', day);
      // 문서가 없으면 만들어지고, 있으면 1씩 올라가요 (만들기·올리기 규칙이 따로 확인해요)
      await F.setDoc(ref, { n: F.increment(1), u: F.increment(fresh ? 1 : 0), p: { [page]: F.increment(1) } }, { merge: true });
    },
    /* 영상·다큐 반응: talk/{id} 에 좋아요·의견 수, likes/{uid} 에 내 좋아요, opinions 에 의견 */
    async talkStats() {
      const s = await F.getDocs(F.collection(db, 'talk'));
      return Object.fromEntries(s.docs.map(d => [d.id, { likes: d.data().likes || 0, comments: d.data().comments || 0 }]));
    },
    async myLike(pid) {
      const me = HWA.user; if (!me) return false;
      try { return (await F.getDoc(F.doc(db, 'talk', pid, 'likes', me.uid))).exists(); } catch (e) { return false; }
    },
    async toggleTalkLike(pid, liked) {
      const me = need(); const b = F.writeBatch(db); const mine = F.doc(db, 'talk', pid, 'likes', me.uid);
      if (liked) b.delete(mine); else b.set(mine, { at: F.serverTimestamp() });
      b.set(F.doc(db, 'talk', pid), { likes: F.increment(liked ? -1 : 1) }, { merge: true });
      await b.commit();
    },
    async listOpinions(pid) {
      need();
      const s = await F.getDocs(F.query(F.collection(db, 'talk', pid, 'opinions'), F.orderBy('createdAt', 'asc'), F.limit(300)));
      return s.docs.map(d => ({ id: d.id, ...d.data(), createdAt: toMs(d.data().createdAt) }));
    },
    async addOpinion(pid, body, parent = '') {
      const me = need(); const b = F.writeBatch(db);
      const ref = F.doc(F.collection(db, 'talk', pid, 'opinions'));
      b.set(ref, { uid: me.uid, nickname: me.nickname, body, parent, likes: [], createdAt: F.serverTimestamp() });
      b.set(F.doc(db, 'talk', pid), { comments: F.increment(1) }, { merge: true });
      await b.commit(); return ref.id;
    },
    async deleteOpinion(pid, oid) {
      need(); const b = F.writeBatch(db);
      b.delete(F.doc(db, 'talk', pid, 'opinions', oid));
      b.set(F.doc(db, 'talk', pid), { comments: F.increment(-1) }, { merge: true });
      await b.commit();
    },
    async toggleOpinionLike(pid, oid, liked) {
      const me = need();
      await F.updateDoc(F.doc(db, 'talk', pid, 'opinions', oid), { likes: liked ? F.arrayRemove(me.uid) : F.arrayUnion(me.uid) });
    },
    async hideOpinion(pid, oid, hidden) { await F.updateDoc(F.doc(db, 'talk', pid, 'opinions', oid), { hidden: !!hidden }); },
    async submitInquiry(data) {
      await F.addDoc(F.collection(db, 'inquiries'), { ...data, status: 'new', createdAt: F.serverTimestamp() });
    },
    async isAdmin() {
      if (!HWA.user) return false;
      try { return (await F.getDoc(F.doc(db, 'admins', HWA.user.uid))).exists(); } catch (e) { return false; }
    },
    admin: {
      async list(name) { const s = await F.getDocs(F.collection(db, name)); return s.docs.map(d => ({ id: d.id, ...d.data() })); },
      async save(name, id, data) {
        const clean = { ...data }; delete clean.id;
        if (id) await F.setDoc(F.doc(db, name, id), clean); else await F.addDoc(F.collection(db, name), clean);
      },
      async update(name, id, data) { await F.updateDoc(F.doc(db, name, id), data); },
      async remove(name, id) { await F.deleteDoc(F.doc(db, name, id)); },
      async removeAll(name) {
        const snap = await F.getDocs(F.collection(db, name));
        for (let i = 0; i < snap.docs.length; i += 400) { const b = F.writeBatch(db); snap.docs.slice(i, i + 400).forEach(d => b.delete(d.ref)); await b.commit(); }
      },
      async saveStats(data) { await F.setDoc(F.doc(db, 'meta', 'stats'), data); },
      async saveBoard(categories) { await F.setDoc(F.doc(db, 'meta', 'board'), { categories }); },
      async saveGrades(names) { await F.setDoc(F.doc(db, 'meta', 'grades'), names); },
      async profiles() {
        const s = await F.getDocs(F.query(F.collection(db, 'profiles'), F.limit(2000)));
        return s.docs.map(d => ({ uid: d.id, nickname: d.data().nickname, createdAt: toMs(d.data().createdAt) }));
      },
      async members() { const s = await F.getDocs(F.collection(db, 'members')); const o = {}; s.docs.forEach(d => { o[d.id] = d.data(); }); return o; },
      async setMember(uid, data) { await F.setDoc(F.doc(db, 'members', uid), { grade: data.grade, suspended: !!data.suspended, updatedAt: F.serverTimestamp() }); },
      async note(uid) { const d = await F.getDoc(F.doc(db, 'memberNotes', uid)); return d.exists() ? d.data().text || '' : ''; },
      async setNote(uid, text) { await F.setDoc(F.doc(db, 'memberNotes', uid), { text, updatedAt: F.serverTimestamp() }); },
      async postsBy(uid) {
        const s = await F.getDocs(F.query(F.collection(db, 'posts'), F.where('uid', '==', uid), F.limit(200)));
        return s.docs.map(d => ({ id: d.id, ...d.data(), createdAt: toMs(d.data().createdAt) })).sort((a, b) => b.createdAt - a.createdAt);
      },
      async commentsBy(uid) {
        const s = await F.getDocs(F.query(F.collectionGroup(db, 'comments'), F.where('uid', '==', uid), F.limit(200)));
        return s.docs.map(d => ({ id: d.id, postId: d.ref.parent.parent.id, ...d.data(), createdAt: toMs(d.data().createdAt) })).sort((a, b) => b.createdAt - a.createdAt);
      },
      async reports() {
        const s = await F.getDocs(F.query(F.collection(db, 'reports'), F.orderBy('createdAt', 'desc'), F.limit(300)));
        return s.docs.map(d => ({ id: d.id, ...d.data(), createdAt: toMs(d.data().createdAt) }));
      },
      async setReportStatus(id, status) { await F.updateDoc(F.doc(db, 'reports', id), { status }); },
      async deleteReport(id) { await F.deleteDoc(F.doc(db, 'reports', id)); },
      async getPost(id) { const d = await F.getDoc(postRef(id)); return d.exists() ? { id: d.id, ...d.data(), createdAt: toMs(d.data().createdAt) } : null; },
      async getComment(id, cid) { const d = await F.getDoc(F.doc(db, 'posts', id, 'comments', cid)); return d.exists() ? { id: d.id, ...d.data() } : null; },
      async getOpinion(pid, oid) { const d = await F.getDoc(F.doc(db, 'talk', pid, 'opinions', oid)); return d.exists() ? { id: d.id, ...d.data() } : null; },
      async deleteOpinion(pid, oid) {
        const b = F.writeBatch(db);
        b.delete(F.doc(db, 'talk', pid, 'opinions', oid)); b.set(F.doc(db, 'talk', pid), { comments: F.increment(-1) }, { merge: true });
        await b.commit();
      },
      async setPinned(id, pinned) { await F.updateDoc(postRef(id), { pinned: !!pinned }); },
      async insights(since) {
        const ts = F.Timestamp.fromMillis(since);
        const ms = s => s.docs.map(d => toMs(d.data().createdAt));
        // 날짜로 거르는 색인이 없으면 전부 받아서 여기서 걸러요
        const group = async name => {
          try { return ms(await F.getDocs(F.query(F.collectionGroup(db, name), F.where('createdAt', '>=', ts)))); }
          catch (e) { console.warn(e); return ms(await F.getDocs(F.query(F.collectionGroup(db, name), F.limit(5000)))).filter(t => t >= since); }
        };
        const day0 = new Date(since); const key0 = `${day0.getFullYear()}-${String(day0.getMonth() + 1).padStart(2, '0')}-${String(day0.getDate()).padStart(2, '0')}`;
        const [vis, prof, ps, cs, os] = await Promise.all([
          F.getDocs(F.query(F.collection(db, 'visits'), F.where(F.documentId(), '>=', key0))).catch(e => { console.warn(e); return null; }),
          F.getDocs(F.query(F.collection(db, 'profiles'), F.where('createdAt', '>=', ts))).catch(e => { console.warn(e); return null; }),
          F.getDocs(F.query(F.collection(db, 'posts'), F.where('createdAt', '>=', ts))),
          group('comments'), group('opinions'),
        ]);
        return {
          visits: vis ? vis.docs.map(d => ({ day: d.id, ...d.data() })) : null,
          joins: prof ? ms(prof) : null,
          posts: ms(ps), comments: cs, opinions: os,
        };
      },
      async overview() {
        const week = F.Timestamp.fromMillis(Date.now() - 7 * 864e5);
        const cnt = async q => { try { return (await F.getCountFromServer(q)).data().count; } catch (e) { console.warn(e); return null; } };
        const [members, posts, posts7, comments7, inqNew, repNew, staff, suspended] = await Promise.all([
          cnt(F.collection(db, 'profiles')),
          cnt(F.collection(db, 'posts')),
          cnt(F.query(F.collection(db, 'posts'), F.where('createdAt', '>=', week))),
          cnt(F.query(F.collectionGroup(db, 'comments'), F.where('createdAt', '>=', week))),
          cnt(F.query(F.collection(db, 'inquiries'), F.where('status', '==', 'new'))),
          cnt(F.query(F.collection(db, 'reports'), F.where('status', '==', 'new'))),
          cnt(F.query(F.collection(db, 'members'), F.where('grade', '==', 'staff'))),
          cnt(F.query(F.collection(db, 'members'), F.where('suspended', '==', true))),
        ]);
        return { members, posts, posts7, comments7, inqNew, repNew, staff, suspended };
      },
      async privateOf(uid) { const d = await F.getDoc(F.doc(db, 'private', uid)); return d.exists() ? { ...d.data(), consentAt: toMs(d.data().consentAt) } : null; },
      async alerts() {
        const s = await F.getDocs(F.query(F.collection(db, 'alerts'), F.orderBy('createdAt', 'desc'), F.limit(300)));
        const all = s.docs.map(d => ({ id: d.id, ...d.data(), createdAt: toMs(d.data().createdAt), doneAt: d.data().doneAt ? toMs(d.data().doneAt) : 0 }));
        // 처리를 마친 뒤 보관 기간(1년)이 지난 기록은 지워요
        const cut = Date.now() - ALERT_KEEP_MS, old = all.filter(x => x.status === 'done' && (x.doneAt || x.createdAt) < cut);
        if (old.length) await Promise.all(old.map(x => F.deleteDoc(F.doc(db, 'alerts', x.id)).catch(e => console.warn(e))));
        return all.filter(x => !old.includes(x));
      },
      async setAlertStatus(id, status) { await F.updateDoc(F.doc(db, 'alerts', id), { status, doneAt: status === 'done' ? F.serverTimestamp() : null }); },
      async deleteAlert(id) { await F.deleteDoc(F.doc(db, 'alerts', id)); },
      async inquiries() {
        const s = await F.getDocs(F.query(F.collection(db, 'inquiries'), F.orderBy('createdAt', 'desc'), F.limit(300)));
        return s.docs.map(d => ({ id: d.id, ...d.data(), createdAt: toMs(d.data().createdAt) }));
      },
      async setInquiryStatus(id, status) { await F.updateDoc(F.doc(db, 'inquiries', id), { status }); },
      async deleteInquiry(id) { await F.deleteDoc(F.doc(db, 'inquiries', id)); },
      async deletePost(id) {
        const cs = await F.getDocs(F.collection(db, 'posts', id, 'comments'));
        const b = F.writeBatch(db); cs.docs.forEach(d => b.delete(d.ref)); b.delete(postRef(id)); await b.commit();
      },
      async movePost(id, category) { await F.updateDoc(postRef(id), { category }); },
      async deleteComment(id, cid) {
        const b = F.writeBatch(db);
        b.delete(F.doc(db, 'posts', id, 'comments', cid)); b.update(postRef(id), { commentCount: F.increment(-1) });
        await b.commit();
      },
    },
  };
}

/* ── 초기화 ── */
HWA.ready = (async () => {
  const cfg = window.HWA_FIREBASE_CONFIG;
  let be = null;
  if (cfg && cfg.apiKey && cfg.projectId) {
    try { be = await firebaseBackend(cfg); HWA.mode = 'firebase'; }
    catch (e) { console.error('Firebase 연결 실패', e); HWA.mode = 'error'; }
  }
  if (!be) be = demoBackend();
  Object.assign(HWA, be);
  emit();
  return HWA;
})();

/* 오류 코드를 한국어 문장으로 */
HWA.message = function (e) {
  const c = (e && e.code) || '';
  return ({
    'auth/email-already-in-use': ['email', '이미 가입된 이메일이에요.'],
    'auth/invalid-email': ['email', '올바른 이메일 형식이 아니에요.'],
    'auth/weak-password': ['pw', '비밀번호는 6자 이상이어야 해요.'],
    'auth/invalid-credential': ['pw', '이메일 또는 비밀번호가 맞지 않아요.'],
    'auth/wrong-password': ['pw', '이메일 또는 비밀번호가 맞지 않아요.'],
    'auth/user-not-found': ['email', '가입되지 않은 이메일이에요.'],
    'auth/too-many-requests': ['pw', '시도가 너무 많아요. 잠시 후 다시 해 주세요.'],
    'auth/network-request-failed': ['pw', '네트워크 연결을 확인해 주세요.'],
    'auth/invalid-phone-number': ['phone', '휴대폰번호를 다시 확인해 주세요. (예: 010-1234-5678)'],
    'auth/missing-phone-number': ['phone', '휴대폰번호를 입력해 주세요.'],
    'auth/invalid-verification-code': ['code', '인증번호가 맞지 않아요.'],
    'auth/missing-verification-code': ['code', '인증번호를 입력해 주세요.'],
    'auth/code-expired': ['code', '인증번호가 만료됐어요. 다시 받아 주세요.'],
    'auth/credential-already-in-use': ['phone', '이미 다른 계정에 등록된 번호예요.'],
    'auth/account-exists-with-different-credential': ['phone', '이미 다른 계정에 등록된 번호예요.'],
    'auth/quota-exceeded': ['phone', '지금은 문자를 더 보낼 수 없어요. 나중에 다시 시도해 주세요.'],
    'auth/captcha-check-failed': ['phone', '자동 입력 방지 확인에 실패했어요. 새로고침 후 다시 해 주세요.'],
    'auth/operation-not-allowed': ['phone', '문자 인증이 아직 준비되지 않았어요. 운영진에게 알려 주세요.'],
    'auth/billing-not-enabled': ['phone', '문자 인증이 아직 준비되지 않았어요. 운영진에게 알려 주세요.'],
    'permission-denied': ['', '권한이 없어요. 다시 로그인해 주세요.'],
  })[c] || ['', '문제가 생겼어요. 잠시 후 다시 시도해 주세요.'];
};

window.HWA = HWA;
