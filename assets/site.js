/* 관리자 페이지에서 관리하는 콘텐츠 불러오기
   관리자 페이지에서 등록한 것만 Firebase에서 읽어요. 없으면 빈 배열, 연결하지 못하면 null이에요 */
window.hwaContent = function (name) {
  return hwaLoad(function (h) { return h.loadContent ? h.loadContent(name) : null; }, function (r) { return Array.isArray(r) ? r : []; });
};
/* 조회수 읽기·올리기 (보도 자료) */
window.hwaViews = function (prefix) {
  return hwaLoad(function (h) { return h.loadViews ? h.loadViews(prefix) : {}; }, function (r) { return r || {}; });
};
window.hwaBumpView = function (key) {
  var H = window.HWA; if (!H || !H.ready) return;
  H.ready.then(function (h) { return h.bumpView && h.bumpView(key); }).catch(function (e) { console.warn(e); });
};
/* 숫자로 보는 화커뮤니티 (Firestore meta/stats) */
window.hwaStats = function () {
  return hwaLoad(function (h) { return h.loadStats ? h.loadStats() : null; }, function (r) { return r || null; });
};
/* Firestore에서 읽어 와요. 연결하지 못하면 null(→ 빈 화면 안내)이에요 */
function hwaLoad(get, ok) {
  return new Promise(function (res) {
    var H = window.HWA; if (!H || !H.ready) return res(null);
    var t = setTimeout(function () { res(null); }, 10000);
    H.ready.then(get)
      .then(function (r) { clearTimeout(t); res(ok(r)); })
      .catch(function (e) { clearTimeout(t); console.warn(e); res(null); });
  });
}
/* 불러오는 동안 보여 줄 회색 뼈대 */
window.hwaSkel = function (el, n, cls) {
  /* 불러오는 동안: 고리가 옆으로 누운 8자로 꼬였다가 다시 원으로 풀려요. 3D를 못 그리는 기기에선 평면 고리가 천천히 돌아요 */
  if (!el) return;
  var tag = /^(UL|OL)$/.test(el.tagName) ? 'li' : 'div';
  var t = (window.hwaL || function (k) { return k; })('불러오는 중이에요', 'Loading');
  el.innerHTML = '<' + tag + ' class="sk-wrap mole-load m-' + (cls || 'sk-row') + '" role="status" aria-label="' + t + '">' +
    '<svg class="ring-2d" viewBox="0 0 64 64" aria-hidden="true">' +
      '<defs><linearGradient id="ring-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".45" stop-color="#CCD4E0"/><stop offset="1" stop-color="#2A6BF2"/></linearGradient></defs>' +
      '<circle cx="32" cy="32" r="23" fill="none" stroke="url(#ring-g)" stroke-width="9"/>' +
    '</svg><span class="mole-t">' + t + '</span></' + tag + '>';
  hwaRing3d(el);
};
/* 고리를 3D로: 도구(gl-kit, gl-ring)를 한 번만 받아 와서, 그릴 수 있는 기기면 평면 그림을 3D로 바꿔요. 안 되면 평면 그림 그대로예요 */
var hwaGLBase = (document.currentScript && document.currentScript.src || '').replace(/site\.js.*$/, '');
var hwaGLLoad = null;
function hwaRing3d(el) {
  if (!hwaGLBase || !window.WebGLRenderingContext) return;
  if (!hwaGLLoad) hwaGLLoad = Promise.all(['gl-kit.js', 'gl-ring.js'].map(function (f) {
    if ((f === 'gl-kit.js' && window.hwaGL) || (f === 'gl-ring.js' && window.hwaRing)) return Promise.resolve();
    return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = hwaGLBase + f; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  }));
  hwaGLLoad.then(function () {
    var svg = el.querySelector('svg.ring-2d'); if (!svg || !svg.isConnected) return;
    var c = document.createElement('canvas'); c.className = 'ring-3d'; c.setAttribute('aria-hidden', 'true');
    svg.parentNode.insertBefore(c, svg);
    var M = window.hwaRing, g = window.hwaGL.mount(c, { frag: M.frag, stillTime: M.stillTime, uniforms: Object.assign({}, M.uniforms, { uShadow: 0.7 }) });
    if (g) svg.remove(); else c.remove();
  }).catch(function () {});
}
/* 문의·신청 보내기 (관리자 페이지 접수함으로 가요) */
window.hwaSubmit = function (data) {
  var H = window.HWA; if (!H || !H.ready) return Promise.reject(new Error('not-ready'));
  return H.ready.then(function (h) { return h.submitInquiry(data); });
};

/* 소셜 채널 주소: 주소를 넣으면 푸터에 그 버튼이 나타나요 (비워 두면 숨겨요) */
var HWA_SNS = {
  youtube: 'https://www.youtube.com/@화커뮤니티',
  discord: 'https://discord.gg/PDA45PzjB4'
};
/* 단체 정보: 비영리단체 등록을 마치면 채워 주세요. 비워 둔 칸은 푸터에서 숨겨요 */
var HWA_ORG = {
  name: '화커뮤니티',   // 등록증의 정식 명칭 (예: 비영리민간단체 화커뮤니티)
  ceo: '이한빈',        // 대표자
  regNo: '',            // 고유번호 (법인이면 법인등록번호)
  address: '',          // 소재지
  phone: ''             // 전화번호 (넣지 않으려면 비워 두세요)
};
/* ── 아바타: 사진이 있으면 사진, 없으면 전화번호 앞 원처럼 색이 번지는 원 ── */
const AV_HUE = ['#E8804F', '#7B6CF0', '#3D7DF5', '#3D7FF2', '#1FA493'];
window.hwaAvColor = key => { let h = 0; for (const c of String(key || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0; return AV_HUE[h % AV_HUE.length]; };
window.hwaAvatar = (u, cls = '') => {
  const safe = u && typeof u.avatar === 'string' && /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(u.avatar) ? u.avatar : '';
  return `<span class="hwa-av ${cls}" style="--c:${window.hwaAvColor(u && (u.uid || u.nickname))}" aria-hidden="true">${safe ? `<img src="${safe}" alt="">` : ''}</span>`;
};

/* ── 좋아요 버튼: 하트가 눌렸다 튀어 오르며 작은 점들이 터지고, 숫자가 굴러 올라가요 ── */
(function () {
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var COLORS = ['#2A6BF2', '#E8804F', '#7FA8FF', '#7B6CF0', '#1FA493', '#3D7FF2', '#7FA8FF', '#2A6BF2'];
  var live = [], raf = 0, last = 0;
  function step(s, dt) { for (var k = 0; k < 4; k++) { var a = -s.k * (s.x - s.t) - s.c * s.v; s.v += a * dt / 4; s.x += s.v * dt / 4; } }
  function frame(now) {
    var dt = Math.min(0.033, (now - last) / 1000); last = now;
    live = live.filter(function (m) {
      step(m.H, dt); if (m.N) step(m.N, dt); m.bt += dt;
      var sq = m.H.x; m.icon.style.transform = 'scale(' + (sq * (2 - Math.min(sq, 1.15))).toFixed(4) + ',' + sq.toFixed(4) + ')';
      var k = Math.min(1, m.bt / 0.55), e = 1 - Math.pow(1 - k, 3);
      if (m.dots) m.dots.forEach(function (d, i) {
        var r = 8 + e * (16 + (i % 2) * 5);
        d.style.opacity = k >= 1 ? 0 : (1 - k * k).toFixed(3);
        d.style.transform = 'translate(' + (Math.cos(d._a) * r).toFixed(2) + 'px,' + (Math.sin(d._a) * r).toFixed(2) + 'px) scale(' + (1 - 0.7 * k).toFixed(3) + ')';
      });
      if (m.N) m.col.style.transform = 'translateY(' + (-(m.up ? m.N.x : 1 - m.N.x) * m.lh).toFixed(2) + 'px)';
      var still = Math.abs(m.H.x - 1) < 0.001 && Math.abs(m.H.v) < 0.001 && k >= 1 && (!m.N || (Math.abs(m.N.x - 1) < 0.002 && Math.abs(m.N.v) < 0.002));
      if (still) { m.icon.style.transform = ''; if (m.N) m.num.textContent = m.to; if (m.burst) m.burst.remove(); m.btn._lb = null; }
      return !still;
    });
    raf = live.length ? requestAnimationFrame(frame) : 0;
  }
  // btn: 버튼, on: 눌러서 켜졌는지, num: 숫자 칸(없어도 돼요), from/to: 바뀌기 전·후 숫자
  window.hwaLike = function (btn, on, num, from, to) {
    var icon = btn && btn.querySelector('svg'); if (!icon || reduce) return;
    var old = btn._lb; if (old) { live = live.filter(function (m) { return m !== old; }); if (old.burst) old.burst.remove(); if (old.N) old.num.textContent = old.to; }
    var m = { btn: btn, icon: icon, H: { x: on ? 0.6 : 0.85, v: on ? 9 : 3, t: 1, k: 520, c: 13 }, bt: on ? 0 : 9 };
    if (on) {
      var host = icon.parentNode;
      if (!host.classList.contains('lb-host')) { host = document.createElement('span'); host.className = 'lb-host'; icon.parentNode.insertBefore(host, icon); host.appendChild(icon); }
      var br = document.createElement('span');
      br.className = 'lb-burst'; br.setAttribute('aria-hidden', 'true');
      m.dots = COLORS.map(function (c, i) { var d = document.createElement('i'); d.style.background = c; d._a = i / COLORS.length * Math.PI * 2 + 0.2; br.appendChild(d); return d; });
      host.insertBefore(br, icon); m.burst = br;
    }
    if (num && String(from) !== String(to)) {
      // 늘면 아래 숫자가 올라오고, 줄면 위 숫자가 내려와요
      var lh = num.getBoundingClientRect().height || 18, up = (parseInt(String(to).replace(/\D/g, ''), 10) || 0) > (parseInt(String(from).replace(/\D/g, ''), 10) || 0);
      var cell = function (t) { return '<span style="display:block;height:' + lh + 'px;line-height:' + lh + 'px">' + (String(t) || '&nbsp;') + '</span>'; };
      num.innerHTML = '<span class="lb-num" style="height:' + lh + 'px"><span class="lb-col">' + (up ? cell(from) + cell(to) : cell(to) + cell(from)) + '</span></span>';
      m.col = num.querySelector('.lb-col'); m.num = num; m.to = to; m.lh = lh; m.up = up;
      m.N = { x: 0, v: 0, t: 1, k: 260, c: 20 };
    }
    btn._lb = m; live.push(m);
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  };
})();

/* 휴대폰번호 보기 좋게: +821012345678 · 01012345678 → 010-1234-5678 */
window.hwaPhoneFmt = function (v) {
  var d = String(v || '').replace(/\D/g, ''); if (d.indexOf('82') === 0) d = '0' + d.slice(2);
  return d.length === 11 ? d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7) : d.length === 10 ? d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6) : d;
};
/* 본인 확인을 마친 계정인지 (실명·문자 인증). 확인할 수 없으면 막지 않아요. */
window.hwaIsVerified = async function () {
  var H = await window.HWA.ready;
  if (!H.user) return false;
  if (H.verified === true && H.verifiedUid === H.user.uid) return true;
  try { var p = await H.myPrivate(); H.verified = !!p; H.verifiedUid = H.user.uid; return H.verified; }
  catch (e) { console.warn(e); return true; }
};

/* 위기 신호 살피기: 글·댓글에 아래 표현이 있으면 쓴 사람에게 도움 받을 곳을 알려 주고,
   안전 알림(민감정보) 별도 동의를 한 회원이면 운영진에게 '안전 알림'을 남겨요
   (글 내용은 옮기지 않고, 어디에 쓴 글인지만 남겨요). 동의하지 않았으면 안내 창만 보여요. */
(function () {
  var WORDS = ['죽고싶', '죽고만싶', '자살', '극단적선택', '극단선택', '사라지고싶', '없어지고싶', '살기싫', '살고싶지않', '목숨을끊', '목숨끊', '유서를쓰', '유서를썼', '유서써', '유서쓰', '자해', '손목을긋', '손목긋', '뛰어내리', '생을마감', '삶을끝내', '다끝내고싶', '죽어버리', '죽어야겠', '수면제를모', '번개탄'];
  window.hwaCrisisWords = function (text) {
    var t = String(text || '').replace(/\s+/g, '');
    return WORDS.filter(function (w) { return t.indexOf(w) >= 0; });
  };
  var L = function (ko, en) { return window.hwaL ? window.hwaL(ko, en) : ko; };
  function dialog(cls, html) {
    var d = document.createElement('dialog');
    d.className = 'care ' + cls; d.innerHTML = html;
    document.body.appendChild(d);
    d.addEventListener('close', function () { d.remove(); });
    d.addEventListener('click', function (e) { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
    d.showModal();
    return d;
  }
  // 글을 올린 뒤 부르면: 위기 신호가 있으면 알림을 남기고 안내 창을 띄워요
  window.hwaCare = function (kind, ref, text) {
    var w = window.hwaCrisisWords(text);
    if (!w.length || !ref) return false;
    var line = function (num, tel, name, desc) { return '<li><a href="tel:' + tel + '"><b>' + num + '</b><span><strong>' + name + '</strong>' + desc + '</span></a></li>'; };
    var d = dialog('care-crisis',
      '<h2>' + L('많이 힘든 하루였나 봐요', 'It sounds like today has been really hard') + '</h2>' +
      '<p>' + L('혼자 견디지 않아도 돼요. 지금 바로 이야기할 수 있는 곳이 있어요.', 'You don\'t have to carry this alone. You can talk to someone right now.') + '</p>' +
      '<ul class="care-lines">' +
        line('109', '109', L('자살예방 상담전화', 'Suicide prevention line'), L('24시간, 누구나', '24 hours, anyone')) +
        line('1577-0199', '15770199', L('정신건강 위기상담', 'Mental health crisis line'), L('24시간, 가까운 정신건강복지센터로 연결', '24 hours, connects to a local centre')) +
        line('1388', '1388', L('청소년 상담', 'Youth counselling'), L('24시간, 만 24세 이하', '24 hours, ages 24 and under')) +
      '</ul>' +
      '<p class="care-urgent">' + L('지금 위험하거나 다쳤다면 112 또는 119에 바로 연락하세요.', 'If you are in danger or hurt right now, call 112 or 119.') + '</p>' +
      '<p class="care-staff" hidden>' + L('동의하신 대로 운영진도 이 글을 살펴보고, 필요하면 연락드릴게요.', 'As you agreed, our team will also look at this and may reach out to you.') + '</p>' +
      '<div class="care-act"><a href="help.html">' + L('도움 받을 곳 더 보기', 'More places to get help') + '</a><button type="button" class="form-submit" data-close autofocus>' + L('닫기', 'Close') + '</button></div>');
    // 안전 알림 동의를 한 회원만 기록을 남기고, 운영진 안내 문장을 보여요
    window.HWA.ready.then(function (H) {
      if (!H.myPrivate || !H.reportCrisis) return;
      return H.myPrivate().then(function (p) {
        if (!p || p.crisisConsent !== true) return;
        var st = d.querySelector('.care-staff'); if (st) st.hidden = false;
        return H.reportCrisis(kind, String(ref).slice(0, 200), w.slice(0, 10));
      });
    }).catch(function (e) { console.warn(e); });
    return true;
  };
  // 본인 확인을 안 한 회원이 글·댓글을 쓰려 할 때
  window.hwaNeedVerify = function () {
    var here = (location.pathname.split('/').pop() || './') + location.search + location.hash;
    dialog('care-verify',
      '<h2>' + L('본인 확인이 필요해요', 'Verification needed') + '</h2>' +
      '<p>' + L('안전한 커뮤니티를 위해 실명과 휴대폰 인증을 마친 회원만 글과 댓글을 쓸 수 있어요. 다른 회원에게는 닉네임만 보여요.', 'To keep the community safe, only members who have verified their name and phone can post or comment. Other members only see your nickname.') + '</p>' +
      '<div class="care-act"><button type="button" class="au-link" data-close>' + L('나중에', 'Later') + '</button><a class="form-submit" href="verify.html?next=' + encodeURIComponent(here) + '">' + L('본인 확인하기', 'Verify now') + '</a></div>');
  };
})();

/* 휠 피커 — Kokonut UI의 wheel-picker(MIT, https://kokonutui.com, @dorianbaffier)를 바닐라 JS로 옮겼어요.
   원통에 줄을 rotateX·translateZ로 둘러 세우고, 원통 전체를 한 번에 돌려요.
   같은 원통을 두 장 그려서 아래는 흐리게, 위는 선택 띠 안쪽만 진하게 보여요.
   hwaWheel(host, { label, columns: [{ id, label, options: [{ value, label }], loop, w }], value, onChange, angle, view }) */
(function () {
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var H = 36, TAP = 4, VWIN = 80, COAST = 0.32, OVER = 1.2;
  var live = [], raf = 0, last = 0;
  var mod = function (n, m) { return ((n % m) + m) % m; };
  var esc = function (t) { return String(t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000) / 4, done = []; last = now;
    live = live.filter(function (c) {
      var s = c.S;
      for (var i = 0; i < 4; i++) { var a = -s.k * (c.p - s.t) - s.c * s.v; s.v += a * dt; c.p += s.v * dt; }
      if (Math.abs(c.p - s.t) < 0.003 && Math.abs(s.v) < 0.02) { c.p = s.t; c.S = null; done.push(c); }
      c.draw(); return !!c.S;
    });
    done.forEach(function (c) { c.settle(); });
    raf = live.length ? requestAnimationFrame(frame) : 0;
  }
  window.hwaWheel = function (host, o) {
    var A = o.angle || 20, R = Math.round(H / 2 / Math.tan(A / 2 * Math.PI / 180) * 100) / 100;
    var WIN = Math.ceil(90 / A), VH = o.view || Math.round(R * 2) + H / 2;
    var value = Object.assign({}, o.value);
    host.classList.add('wp'); host.setAttribute('role', 'group'); if (o.label) host.setAttribute('aria-label', o.label);
    host.innerHTML = '<span class="wp-band" aria-hidden="true"></span><span class="wp-tick l" aria-hidden="true"></span><span class="wp-tick r" aria-hidden="true"></span>';
    var cols = o.columns.map(function (def) {
      var opts = def.options, n = opts.length, loop = !!def.loop;
      var el = document.createElement('div');
      el.className = 'wp-col'; el.tabIndex = 0; el.setAttribute('role', 'spinbutton'); el.setAttribute('aria-label', def.label);
      el.setAttribute('aria-valuemin', 0); el.setAttribute('aria-valuemax', n - 1);
      el.style.height = VH + 'px'; if (def.w) el.style.width = def.w;
      el.innerHTML = '<div class="wp-fade"><div class="wp-drum" aria-hidden="true"><div class="wp-rot"></div></div><div class="wp-drum on" aria-hidden="true"><div class="wp-rot"></div></div></div>';
      host.appendChild(el);
      var rots = el.querySelectorAll('.wp-rot');
      var at = function (i) { return opts[mod(i, n)]; };
      var clamp = function (i) { return loop ? i : Math.min(Math.max(i, 0), n - 1); };
      var damp = function (d) { return OVER * (1 - Math.exp(-d / OVER)); };
      var c = { p: Math.max(0, opts.findIndex(function (x) { return x.value === value[def.id]; })), S: null, center: null, kind: 'mouse' };
      c.draw = function () {
        var t = 'translateZ(' + (-R) + 'px) rotateX(' + (c.p * A) + 'deg)';
        rots[0].style.transform = rots[1].style.transform = t;
        var ce = Math.round(c.p);
        if (ce === c.center) return;
        if (c.center !== null && c.kind === 'touch' && navigator.vibrate) { try { navigator.vibrate(1); } catch (e) {} }
        c.center = ce;
        var h = '';
        for (var i = ce - WIN; i <= ce + WIN; i++) if (loop || (i >= 0 && i < n)) h += '<div class="wp-row" style="transform:rotateX(' + (-i * A) + 'deg) translateZ(' + R + 'px)">' + esc(at(i).label) + '</div>';
        rots[0].innerHTML = rots[1].innerHTML = h;
      };
      c.aria = function () { var i = mod(Math.round(c.p), n); el.setAttribute('aria-valuenow', i); el.setAttribute('aria-valuetext', opts[i].label); };
      c.settle = function () {
        c.aria();
        var v = at(Math.round(c.p)).value;
        if (value[def.id] !== v) { value[def.id] = v; if (o.onChange) o.onChange(Object.assign({}, value), def.id); }
      };
      c.stop = function () { if (c.S) { c.S = null; live = live.filter(function (x) { return x !== c; }); } };
      // k·c는 손수 맞춘 스프링 값이에요. 기본은 살짝 튕기며 멈추고, 튕겨 보낼 때는 부드럽게 감속해요.
      c.go = function (t, v, k, d) {
        if (reduce) { c.stop(); c.p = t; c.draw(); c.settle(); return; }
        var was = !!c.S;
        c.S = { t: t, v: v || 0, k: k || 260, c: d || 27 };
        if (!was) live.push(c);
        if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
      };
      c.set = function (v) {
        var i = opts.findIndex(function (x) { return x.value === v; }); if (i < 0) i = 0;
        var cur = Math.round(c.p), d = i - mod(cur, n);
        if (loop && Math.abs(d) > n / 2) d -= Math.sign(d) * n;
        c.stop(); c.p = cur + d; value[def.id] = opts[i].value; c.draw(); c.aria();
      };
      var drag = null;
      el.addEventListener('pointerdown', function (e) {
        if (drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
        c.stop(); c.kind = e.pointerType;
        try { el.setPointerCapture(e.pointerId); } catch (er) {}
        drag = { id: e.pointerId, y: e.clientY, p: c.p, moved: false, s: [{ t: e.timeStamp, v: c.p }] };
      });
      el.addEventListener('pointermove', function (e) {
        if (!drag || drag.id !== e.pointerId) return;
        var dy = e.clientY - drag.y;
        if (!drag.moved && Math.abs(dy) < TAP) return;
        drag.moved = true;
        var raw = drag.p - dy / H;
        c.p = loop ? raw : raw < 0 ? -damp(-raw) : raw > n - 1 ? n - 1 + damp(raw - (n - 1)) : raw;
        c.draw();
        drag.s.push({ t: e.timeStamp, v: raw });
        while (drag.s.length > 2 && e.timeStamp - drag.s[0].t > VWIN) drag.s.shift();
      });
      var up = function (e) {
        if (!drag || drag.id !== e.pointerId) return;
        var g = drag; drag = null;
        if (!g.moved && e.type !== 'pointerup') { c.go(clamp(Math.round(c.p))); return; }
        if (!g.moved) {
          // 누른 줄로 돌려요. asin으로 원통의 원근 왜곡을 풀어서 가장자리 줄도 정확히 맞혀요.
          var r = el.getBoundingClientRect(), off = e.clientY - (r.top + r.height / 2);
          var rows = Math.round(Math.asin(Math.max(-1, Math.min(1, off / R))) * 180 / Math.PI / A);
          c.go(clamp(Math.round(c.p) + rows)); return;
        }
        var f = g.s[0], l = g.s[g.s.length - 1], el2 = (l.t - f.t) / 1000;
        var vel = el2 > 0 && e.timeStamp - l.t <= VWIN ? (l.v - f.v) / el2 : 0;
        if (!loop && (c.p < 0 || c.p > n - 1) || Math.abs(vel) < 2) { c.go(clamp(Math.round(c.p))); return; }
        c.go(clamp(Math.round(c.p + vel * COAST)), vel, 140, 24);
      };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('lostpointercapture', up);
      el.addEventListener('keydown', function (e) {
        var i = Math.round(c.p), mv = { ArrowUp: 1, ArrowDown: -1, PageUp: 5, PageDown: -5 }, t;
        if (e.key === 'Home') t = i - mod(i, n);
        else if (e.key === 'End') t = i - mod(i, n) + n - 1;
        else if (e.key in mv) t = clamp(i + mv[e.key]);
        else return;
        e.preventDefault(); c.stop(); c.kind = 'keyboard'; c.p = t; c.draw(); c.settle();
      });
      var timer;
      el.addEventListener('wheel', function (e) {
        e.preventDefault(); c.stop(); c.kind = 'mouse';
        var raw = c.p + e.deltaY / H * 0.4;
        c.p = loop ? raw : Math.min(Math.max(raw, -0.4), n - 1 + 0.4); c.draw();
        clearTimeout(timer);
        timer = setTimeout(function () { c.go(clamp(Math.round(c.p))); }, 120);
      }, { passive: false });
      c.draw(); c.aria();
      return { id: def.id, c: c };
    });
    return {
      get: function () { return Object.assign({}, value); },
      set: function (v) { cols.forEach(function (x) { if (v && x.id in v) x.c.set(v[x.id]); }); }
    };
  };
})();

document.addEventListener('DOMContentLoaded', function () {
  var label = { name: '', ceo: '대표 ', regNo: '고유번호 ', address: '주소 ', phone: '전화 ' };
  document.querySelectorAll('.ft-org [data-org]').forEach(function (el) {
    var k = el.getAttribute('data-org'), v = HWA_ORG[k];
    if (v) { el.textContent = label[k] + v; el.hidden = false; } else { el.hidden = true; }
  });
});
document.addEventListener('DOMContentLoaded', function () {
  document.querySelectorAll('.ft-social [data-sns]').forEach(function (li) {
    var url = HWA_SNS[li.getAttribute('data-sns')];
    if (url) { li.querySelector('a').href = url; li.hidden = false; }
  });
});

/* 화커뮤니티 — shared page script */
document.addEventListener('DOMContentLoaded', function () {

  /* ── 공지 데이터: 관리자 페이지에서 등록한 공지(Firestore notices)만 보여요 ── */
  let noticeData = [];

  const $ = id => document.getElementById(id);
  const hasNotice = !!$('notice-list');

  /* ── 공지 목록 렌더링: 분류 탭(전체·안내·모임·이벤트)으로 골라 봐요 ── */
  let noticeExpanded = false;
  const NOTICE_TABS = ['전체', '안내', '모임', '이벤트'];
  const NOTICE_HASH = { '안내': 'info', '모임': 'meetup', '이벤트': 'event' };
  let noticeTab = Object.keys(NOTICE_HASH).find(k => '#' + NOTICE_HASH[k] === location.hash) || '전체';
  /* 검색: 제목·내용에서 찾아요 (띄어쓰기로 여러 낱말을 모두 포함) */
  let noticeQ = '';
  const nNorm = t => String(t || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const qMatch = n => { const w = nNorm(noticeQ).split(' ').filter(Boolean); if (!w.length) return true; const h = nNorm(n.title + ' ' + n.body); return w.every(x => h.includes(x)); };
  const shownNotices = () => noticeData.filter(n => (noticeTab === '전체' || n.badge === noticeTab) && qMatch(n));
  let noticeLoaded = false;
  function renderNoticeTabs() {
    const tabs = document.getElementById('notice-tabs'); if (!tabs) return;
    const T = window.hwaT || (x => x);
    const bar = document.getElementById('notice-bar');
    (bar || tabs).hidden = noticeLoaded && !noticeData.length;
    tabs.innerHTML = NOTICE_TABS.map(k => {
      const c = noticeData.filter(n => (k === '전체' || n.badge === k) && qMatch(n)).length;
      return `<button type="button" role="tab" class="mz-tab${k === noticeTab ? ' on' : ''}" aria-selected="${k === noticeTab}" data-k="${k}">${T(k)}${noticeLoaded ? `<span>${c}</span>` : ''}</button>`;
    }).join('');
  }
  function renderNoticeList() {
    const list = document.getElementById('notice-list');
    list.innerHTML = '';
    renderNoticeTabs();
    const more = document.getElementById('notice-more-btn');
    const rows = shownNotices();
    if (more) { more.style.display = rows.length > 5 ? '' : 'none'; more.textContent = '더보기 ↓'; }
    noticeExpanded = false;
    if (!noticeData.length) { list.innerHTML = '<p class="notice-empty">아직 올라온 공지가 없어요.</p>'; return; }
    if (!rows.length) { list.innerHTML = noticeQ.trim() ? `<p class="notice-empty">‘${String(noticeQ).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))}’에 맞는 공지가 없어요.</p>` : '<p class="notice-empty">이 분류에는 아직 공지가 없어요.</p>'; return; }
    const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    rows.forEach((n, i) => {
      const el = document.createElement('div');
      el.className = 'notice-item' + (i >= 5 ? ' notice-extra' : '');
      if (i >= 5) el.style.display = 'none';
      el.innerHTML = `
        <span class="notice-badge ${n.bc}">${esc(n.badge)}</span>
        <span class="notice-title">${esc(n.title)}</span>
        <div class="notice-meta"><span>${esc(n.date)}</span></div>`;
      el.addEventListener('click', () => openNoticeModal(noticeData.indexOf(n)));
      list.appendChild(el);
    });
  }
  if (hasNotice && $('notice-tabs')) $('notice-tabs').addEventListener('click', e => {
    const b = e.target.closest('.mz-tab'); if (!b || b.dataset.k === noticeTab) return;
    noticeTab = b.dataset.k;
    history.replaceState(null, '', noticeTab === '전체' ? location.pathname + location.search : '#' + NOTICE_HASH[noticeTab]);
    noticeLoaded = true;
    renderNoticeList();
  });
  if (hasNotice && $('notice-q')) {
    const qi = $('notice-q'); let qt;
    if (window.hwaL) qi.placeholder = window.hwaL('제목·내용 검색', 'Search notices');
    qi.addEventListener('input', () => { clearTimeout(qt); qt = setTimeout(() => { noticeQ = qi.value; if (noticeLoaded) renderNoticeList(); }, 160); });
  }
  if (hasNotice) {
    renderNoticeTabs();
    window.hwaSkel(document.getElementById('notice-list'), 5, 'sk-row');
    document.getElementById('notice-more-btn').style.display = 'none';
  }
  if (hasNotice) window.hwaContent('notices').then(r => {
    r = r || [];
    const BC = { 'NEW': 'badge-new', '모임': 'badge-meet', '이벤트': 'badge-event' };
    noticeData = r.filter(n => n.title).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
      .map(n => ({ badge: n.badge || '안내', bc: BC[n.badge] || 'badge-info', title: n.title, date: String(n.date || '').replace(/-/g, '.'), body: n.body || '' }));
    noticeLoaded = true;
    renderNoticeList();
  });

  /* ── 공지 더보기 ── */

  if (hasNotice) document.getElementById('notice-more-btn').addEventListener('click', function () {
    noticeExpanded = !noticeExpanded;
    document.querySelectorAll('.notice-extra').forEach(el => el.style.display = noticeExpanded ? 'flex' : 'none');
    this.textContent = noticeExpanded ? '접기 ↑' : '더보기 ↓';
  });

  /* ── 공지 모달 ── */

  function openNoticeModal(idx) {
    const n = noticeData[idx];
    const badge = document.getElementById('nm-badge');
    badge.textContent = n.badge; badge.className = 'notice-modal-badge ' + n.bc;
    document.getElementById('nm-title').textContent = n.title;
    document.getElementById('nm-date').textContent = n.date;
    document.getElementById('nm-body').textContent = n.body;
    document.getElementById('notice-modal').classList.add('active');
  }
  if (hasNotice) {
  document.getElementById('notice-modal-close').addEventListener('click', () => document.getElementById('notice-modal').classList.remove('active'));
  document.getElementById('notice-modal').addEventListener('click', e => { if (e.target === e.currentTarget) document.getElementById('notice-modal').classList.remove('active'); });
  }

  /* ── 회원 / 인증 (데이터는 assets/hwa-auth.js 의 window.HWA) ── */
  const EN_NICK = window.hwaLang === 'en';
  const NICK_A = EN_NICK ? ['Cozy','Easygoing','Kind','Quiet','Shiny','Shy','Steady','Soft','Strolling','Dreamy','Sunny','Calm'] : ['포근한','느긋한','다정한','조용한','반짝이는','수줍은','단단한','말랑한','산책하는','꿈꾸는','햇살 같은','차분한'];
  const NICK_B = EN_NICK ? ['Whale','Sunflower','Cat','Otter','Dandelion','Star','Penguin','Squirrel','Tree','Cloud','Acorn','Breeze'] : ['고래','해바라기','고양이','수달','민들레','별','펭귄','다람쥐','나무','구름','도토리','바람'];
  const randomNick = () => `${NICK_A[Math.random()*NICK_A.length|0]} ${NICK_B[Math.random()*NICK_B.length|0]}`;
  window.hwaRandomNick = randomNick;

  /* 로그인·회원가입은 팝업이 아니라 별도 페이지(login.html · signup.html)에서 해요.
     ?next= 로 원래 보던 페이지를 기억했다가 끝나면 돌아가요. */
  const AUTH_PAGE = /^(login|signup)\.html/;
  const SAFE_NEXT = /^(?:\.\/|[\w-]+\.html)(?:[?#]\S*)?$/;
  const herePath = () => (location.pathname.split('/').pop() || './') + location.search + location.hash;
  const nextOf = () => { const n = new URLSearchParams(location.search).get('next') || ''; return SAFE_NEXT.test(n) && !/^(login|signup|verify)\.html/.test(n) ? n : ''; };
  const onAuthPage = AUTH_PAGE.test(location.pathname.split('/').pop() || '');
  const authHref = tab => {
    const back = onAuthPage ? nextOf() : herePath();
    const page = tab === 'signup' ? 'signup.html' : 'login.html';
    return back ? `${page}?next=${encodeURIComponent(back)}` : page;
  };
  let submitting = false;
  // 로그인을 마치면 원래 페이지로 가요. 본인 확인을 아직 안 한 계정이면 본인 확인 페이지를 먼저 들러요.
  const authDone = async () => {
    try { if (!(await window.hwaIsVerified())) { const n = nextOf(); location.replace('verify.html' + (n ? '?next=' + encodeURIComponent(n) : '')); return; } } catch (e) {}
    location.replace(nextOf() || './');
  };
  window.hwaNextOf = nextOf;
  window.hwaOpenAuth = tab => { location.href = authHref(tab); };
  document.getElementById('auth-open-btn').addEventListener('click', () => window.hwaOpenAuth('login'));
  document.querySelectorAll('[data-auth]').forEach(el => {
    if (el.tagName === 'A') el.setAttribute('href', authHref(el.dataset.auth));
    el.addEventListener('click', e => { e.preventDefault(); window.hwaOpenAuth(el.dataset.auth); });
  });
  if (document.getElementById('nick-reroll')) document.getElementById('nick-reroll').addEventListener('click', () => { document.getElementById('signup-nick').value = randomNick(); clearErr('signup-nick'); });
  if (document.getElementById('signup-nick') && !document.getElementById('signup-nick').value) document.getElementById('signup-nick').value = randomNick();
  // 이미 로그인한 채로 로그인·회원가입 페이지에 오면 원래 페이지로 돌려보내요
  if (onAuthPage) {
    const check = () => { if (!submitting && window.HWA && window.HWA.user) authDone(); };
    if (window.HWA && window.HWA.ready) window.HWA.ready.then(check); else document.addEventListener('hwa:auth', check, { once: true });
  }
  // 비밀번호 찾기: 적어 둔 이메일로 재설정 메일을 보내요 (가입 여부는 알려 주지 않아요)
  const forgot = document.getElementById('login-forgot');
  if (forgot) forgot.addEventListener('click', async () => {
    const email = document.getElementById('login-email').value.trim(), msg = document.getElementById('login-forgot-msg');
    if (!emailRe.test(email)) { showErr('login-email', window.hwaL('비밀번호를 다시 정할 이메일을 먼저 적어 주세요.', 'Please enter your email first.')); document.getElementById('login-email').focus(); return; }
    forgot.disabled = true;
    try { await window.HWA.ready; await window.HWA.sendReset(email); } catch (e) { console.warn(e); }
    forgot.disabled = false;
    msg.hidden = false;
    msg.textContent = window.HWA && window.HWA.mode !== 'firebase' ? window.hwaL('체험 모드에서는 메일을 보내지 않아요.', 'No email is sent in demo mode.') : window.hwaL(`${email}(으)로 가입된 계정이 있다면 비밀번호를 다시 정하는 메일을 보냈어요. 메일함과 스팸함을 확인해 주세요.`, `If an account exists for ${email}, we’ve sent a password reset email. Please check your inbox and spam folder.`);
  });
  // 엔터로 제출
  [['login-pw', 'login-submit'], ['login-email', 'login-submit']].forEach(([f, b]) => {
    const el = document.getElementById(f); if (el) el.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) document.getElementById(b).click(); });
  });

  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  function showErr(id, msg) { const i=document.getElementById(id); if(i) i.classList.add('input-error'); const e=document.getElementById(id+'-err'); e.textContent=msg; e.style.display='block'; }
  function clearErr(id) { const i=document.getElementById(id), e=document.getElementById(id+'-err'); if(i) i.classList.remove('input-error'); if(e){e.textContent='';e.style.display='none';} }
  ['login-email','login-pw','signup-nick','signup-email','signup-pw','signup-pw2'].forEach(id => { const el=document.getElementById(id); if(el) el.addEventListener('input',()=>clearErr(id)); });

  async function withBusy(btn, fn) {
    const t = btn.textContent; btn.disabled = true; btn.textContent = '잠시만요…';
    try { await fn(); } finally { btn.disabled = false; btn.textContent = t; }
  }
  function showAuthError(e, prefix) {
    const [field, msg] = window.HWA.message(e);
    showErr(prefix + '-' + (field || 'pw'), msg);
  }

  if (document.getElementById('login-submit')) document.getElementById('login-submit').addEventListener('click', e => {
    const email=document.getElementById('login-email').value.trim(), pw=document.getElementById('login-pw').value;
    let ok=true;
    if (!email) { showErr('login-email','이메일을 입력해 주세요.'); ok=false; }
    else if (!emailRe.test(email)) { showErr('login-email','올바른 이메일 형식이 아니에요.'); ok=false; }
    if (!pw) { showErr('login-pw','비밀번호를 입력해 주세요.'); ok=false; }
    if (!ok || !window.HWA) return;
    withBusy(e.currentTarget, async () => {
      try { await window.HWA.ready; submitting = true; await window.HWA.login(email, pw); document.getElementById('login-pw').value=''; authDone(); }
      catch (err) { submitting = false; showAuthError(err, 'login'); }
    });
  });
  if (document.getElementById('signup-submit')) document.getElementById('signup-submit').addEventListener('click', e => {
    const nickname=document.getElementById('signup-nick').value.trim().replace(/\s+/g,' '), email=document.getElementById('signup-email').value.trim(), pw=document.getElementById('signup-pw').value, pw2=document.getElementById('signup-pw2').value;
    let ok=true;
    if (nickname.length < 2 || nickname.length > 16) { showErr('signup-nick','닉네임은 2~16자로 정해 주세요.'); ok=false; }
    if (!email) { showErr('signup-email','이메일을 입력해 주세요.'); ok=false; }
    else if (!emailRe.test(email)) { showErr('signup-email','올바른 이메일 형식이 아니에요.'); ok=false; }
    if (!pw) { showErr('signup-pw','비밀번호를 입력해 주세요.'); ok=false; }
    else if (pw.length<6) { showErr('signup-pw','비밀번호는 6자 이상이어야 해요.'); ok=false; }
    if (!pw2) { showErr('signup-pw2','비밀번호 확인을 입력해 주세요.'); ok=false; }
    else if (pw!==pw2) { showErr('signup-pw2','비밀번호가 일치하지 않아요.'); ok=false; }
    if (!ok || !window.HWA) return;
    withBusy(e.currentTarget, async () => {
      try {
        await window.HWA.ready; submitting = true; await window.HWA.signup({ nickname, email, password: pw });
        ['signup-pw','signup-pw2'].forEach(id => document.getElementById(id).value='');
        if (window.hwaSignupDone) window.hwaSignupDone(nickname); else authDone();
      } catch (err) { submitting = false; showAuthError(err, 'signup'); if (window.hwaSignupFail) window.hwaSignupFail(window.HWA.message(err)[0]); }
    });
  });

  /* ── 비밀번호 튼튼함: 막대 네 칸이 하나씩 차오르며 색이 바뀌고, 눈 아이콘은 사선이 그려지며 숨겨요 ── */
  const PW = document.getElementById('signup-pw');
  if (PW && document.querySelector('.ps')) {
    const L = window.hwaL || (k => k);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fills = [...document.querySelectorAll('.ps-bars i')].map(i => { const b = document.createElement('b'); i.appendChild(b); return { b, x: 0, v: 0, t: 0, at: 0 }; });
    const word = document.getElementById('ps-word'), eye = document.getElementById('pw-eye'), slash = eye.querySelector('.pw-slash'), pupil = eye.querySelector('.pw-pupil');
    const COLORS = ['#C0392B', '#E8804F', '#C9A227', '#2A6BF2'];
    const WORDS = () => [L('너무 짧아요', 'Too short'), L('약해요', 'Weak'), L('보통이에요', 'Fair'), L('좋아요', 'Good'), L('튼튼해요', 'Strong')];
    const E = { x: 1, v: 0, t: 1 }, WD = { x: 1, v: 0, t: 1 };
    let score = -1, raf = 0, last = 0, clock = 0, shown = false;
    function rate(p) {
      if (p.length < 6) return 0;
      let s = 1;
      if (p.length >= 8 && /[a-z]/i.test(p) && /[^a-z]/i.test(p)) s++;
      if (/\d/.test(p) && /[a-z]/i.test(p)) s++;
      if (/[^A-Za-z0-9]/.test(p) && p.length >= 10) s++;
      return s;
    }
    const spr = (s, dt, k, c) => { for (let n = 0; n < 4; n++) { const a = -k * (s.x - s.t) - c * s.v; s.v += a * dt / 4; s.x += s.v * dt / 4; } };
    function paint() {
      const col = COLORS[Math.max(0, Math.min(3, score - 1))];
      fills.forEach(f => { f.b.style.width = (Math.max(0, Math.min(1.05, f.x)) * 100).toFixed(2) + '%'; f.b.style.background = col; });
      const w = Math.max(0, Math.min(1, WD.x));
      word.style.color = score > 0 && PW.value ? col : '';
      word.style.opacity = w.toFixed(3); word.style.transform = `translateY(${((1 - w) * 6).toFixed(2)}px)`;
      const e = Math.max(0, Math.min(1, E.x));
      slash.style.strokeDashoffset = (22 * (1 - e)).toFixed(2);
      pupil.style.transform = `scale(${(1 - 0.5 * e).toFixed(3)})`;
    }
    function tick(now) {
      const dt = Math.min(0.033, (now - last) / 1000); last = now; clock += dt;
      let busy = false;
      fills.forEach(f => { if (clock >= f.at) spr(f, dt, 260, 24); else busy = true; if (Math.abs(f.x - f.t) > 0.001 || Math.abs(f.v) > 0.001) busy = true; });
      spr(E, dt, 300, 24); spr(WD, dt, 300, 24);
      if ([E, WD].some(s => Math.abs(s.x - s.t) > 0.001 || Math.abs(s.v) > 0.001)) busy = true;
      paint(); raf = busy ? requestAnimationFrame(tick) : 0;
    }
    const kick = () => { if (reduce) { fills.forEach(f => { f.x = f.t; }); E.x = E.t; WD.x = WD.t; paint(); return; } if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    function update() {
      const s = PW.value ? rate(PW.value) : -1;
      if (s === score) return;
      score = s;
      fills.forEach((f, i) => { f.t = i < score ? 1 : 0; f.at = clock + i * 0.06; });
      WD.x = 0; WD.t = 1;
      word.textContent = score < 0 ? '' : WORDS()[score];
      kick();
    }
    PW.addEventListener('input', update);
    eye.addEventListener('click', () => {
      shown = !shown;
      ['signup-pw', 'signup-pw2'].forEach(id => { const el = document.getElementById(id); if (el) el.type = shown ? 'text' : 'password'; });
      eye.setAttribute('aria-pressed', String(shown)); eye.setAttribute('aria-label', shown ? L('비밀번호 숨기기', 'Hide password') : L('비밀번호 보기', 'Show password'));
      E.t = shown ? 0 : 1; kick();
    });
    paint();
  }

  /* ── 회원가입 단계: 닉네임 → 이메일 → 비밀번호 → 본인 확인 → 완료
     선이 스프링으로 다음 단계까지 차오르고, 마친 단계는 체크가 그려지며, 지금 단계는 톡 튀어 올라요. ── */
  const SP = document.getElementById('sp');
  if (SP) {
    const L = window.hwaL || ((k) => k);
    const NAMES = [L('닉네임', 'Nickname'), L('이메일', 'Email'), L('비밀번호', 'Password'), L('본인 확인', 'Verify'), L('완료', 'Done')], N = NAMES.length;
    const vf = document.getElementById('vf-box') && window.hwaVerify ? window.hwaVerify(document.getElementById('vf-box')) : null;
    const panes = [...document.querySelectorAll('.sp-step')];
    const bar = SP.querySelector('.sp-bar'), dotsEl = SP.querySelector('.sp-dots'), namesEl = SP.querySelector('.sp-names');
    const next = document.getElementById('sp-next'), back = document.getElementById('sp-back'), sr = document.getElementById('sp-sr');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sp = (x, k, c) => ({ x, v: 0, t: x, k, c });
    const dots = NAMES.map((nm, i) => {
      const d = document.createElement('span'); d.className = 'sp-dot'; d.style.left = (i / (N - 1) * 100) + '%';
      d.innerHTML = `<b>${i + 1}</b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
      dotsEl.appendChild(d);
      const t = document.createElement('span'); t.textContent = nm; t.style.left = d.style.left; namesEl.appendChild(t);
      return { d, num: d.firstChild, path: d.querySelector('path'), nm: t, f: sp(0, 260, 24), c: sp(0, 140, 20), p: sp(1, 500, 14), on: sp(0, 300, 26), wait: 0 };
    });
    const Lsp = sp(0, 160, 22);
    let cur = -1, raf = 0, last = 0;
    const all = () => [Lsp, ...dots.flatMap(s => [s.f, s.c, s.p, s.on])];
    function paint() {
      bar.style.width = (Math.max(0, Math.min(1, Lsp.x)) * 100).toFixed(3) + '%';
      dots.forEach(s => {
        const f = Math.max(0, Math.min(1, s.f.x)), o = Math.max(0, Math.min(1, s.on.x));
        s.d.style.background = f > .01 ? `color-mix(in srgb, #2A6BF2 ${(f * 100).toFixed(1)}%, #F2F3F5)` : o > .01 ? `color-mix(in srgb, #222222 ${(o * 100).toFixed(1)}%, #F2F3F5)` : '';
        s.d.style.color = o > .5 ? '#FFFFFF' : '';
        s.num.style.opacity = (1 - f).toFixed(3);
        s.path.style.strokeDashoffset = (22 * (1 - Math.max(0, Math.min(1, s.c.x)))).toFixed(2);
        s.d.style.transform = `scale(${s.p.x.toFixed(4)})`;
      });
    }
    function tick(now) {
      const dt = Math.min(0.033, (now - last) / 1000); last = now;
      let busy = false;
      dots.forEach(s => { if (s.wait > 0) { s.wait -= dt; busy = true; if (s.wait <= 0) s.c.t = 1; } });
      for (const s of all()) {
        for (let k = 0; k < 4; k++) { const a = -s.k * (s.x - s.t) - s.c * s.v; s.v += a * dt / 4; s.x += s.v * dt / 4; }
        if (Math.abs(s.x - s.t) > 0.0005 || Math.abs(s.v) > 0.0005) busy = true; else { s.x = s.t; s.v = 0; }
      }
      paint();
      raf = busy ? requestAnimationFrame(tick) : 0;
    }
    function go(i, dir) {
      i = Math.max(0, Math.min(N - 1, i)); if (i === cur) return;
      const prev = cur; cur = i;
      Lsp.t = i / (N - 1);
      dots.forEach((s, k) => {
        const done = k < i || (i === N - 1 && k === N - 1);
        s.f.t = done ? 1 : 0; s.on.t = k === i && !done ? 1 : 0;
        s.nm.classList.toggle('on', k <= i);
        if (done) { if (s.c.t !== 1) s.wait = 0.12; } else { s.c.t = 0; s.wait = 0; }
      });
      dots[i].p.x = 0.7; dots[i].p.v = 6;
      panes.forEach((p, k) => { p.hidden = k !== i; p.classList.remove('sp-in-l', 'sp-in-r'); });
      if (prev >= 0 && !reduce) { void panes[i].offsetWidth; panes[i].classList.add(dir < 0 ? 'sp-in-l' : 'sp-in-r'); }
      back.hidden = i === 0 || i >= 3;
      next.textContent = label(i);
      sr.textContent = L(`${N}단계 중 ${i + 1}단계: ${NAMES[i]}`, `Step ${i + 1} of ${N}: ${NAMES[i]}`);
      if (reduce) { all().forEach(s => { s.x = s.t; s.v = 0; }); dots.forEach(s => { if (s.wait) { s.c.x = s.c.t = 1; s.wait = 0; } }); paint(); }
      else if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
      if (prev >= 0) { const f = panes[i].querySelector('input'); if (f) f.focus(); }
    }
    const label = i => i === 2 ? L('가입하기', 'Sign up') : i === 3 ? L('본인 확인 마치기', 'Finish verification') : i === N - 1 ? L('시작하기', 'Get started') : L('다음', 'Next');
    const val = id => document.getElementById(id).value;
    function check(i) {
      if (i === 0) { const v = val('signup-nick').trim().replace(/\s+/g, ' '); if (v.length < 2 || v.length > 16) { showErr('signup-nick', '닉네임은 2~16자로 정해 주세요.'); return false; } }
      if (i === 1) { const v = val('signup-email').trim(); if (!v) { showErr('signup-email', '이메일을 입력해 주세요.'); return false; } if (!emailRe.test(v)) { showErr('signup-email', '올바른 이메일 형식이 아니에요.'); return false; } }
      return true;
    }
    next.addEventListener('click', () => {
      if (cur === N - 1) { authDone(); return; }
      if (cur === 2) { document.getElementById('signup-submit').click(); return; }
      if (cur === 3) {
        if (!vf || next.disabled) return;
        next.disabled = true; next.textContent = L('저장하는 중…', 'Saving…');
        vf.submit().then(ok => { next.disabled = false; next.textContent = label(cur); if (ok) go(4, 1); });
        return;
      }
      if (check(cur)) go(cur + 1, 1);
    });
    back.addEventListener('click', () => go(cur - 1, -1));
    panes.forEach((p, k) => p.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox') { e.preventDefault(); if (e.target.id === 'vf-phone') document.getElementById('vf-send').click(); else if (e.target.id === 'vf-code') document.getElementById('vf-check').click(); else next.click(); } }));
    // 가입 버튼이 바쁠 때 '다음' 버튼도 함께 잠가요
    new MutationObserver(() => { const b = document.getElementById('signup-submit'); next.disabled = b.disabled; if (b.disabled) next.textContent = b.textContent; else next.textContent = label(cur); }).observe(document.getElementById('signup-submit'), { attributes: true, attributeFilter: ['disabled'] });
    window.hwaSignupDone = nick => { document.getElementById('sp-nick').textContent = nick; document.querySelector('.au-switch').hidden = true; go(3, 1); };
    window.hwaSignupFail = field => { const at = { nick: 0, email: 1 }[field]; if (at != null) go(at, -1); };
    go(0, 1);
  }
  /* ── 로그인한 이름 메뉴: 알약이 스프링처럼 펼쳐지며 바로가기가 차례로 올라와요 ── */
  const acct = (() => {
    const btn = document.getElementById('auth-open-btn');
    if (!btn) return null;
    const en = () => window.hwaLang === 'en';
    const wrap = document.createElement('div');
    wrap.className = 'acct'; wrap.hidden = true;
    wrap.innerHTML = '<div class="acct-box"><button class="acct-head" type="button" aria-expanded="false" aria-haspopup="true"><span class="acct-who"><span class="acct-av"></span><span class="acct-name"></span></span><span class="acct-tg" aria-hidden="true"><i></i><i></i></span></button><ul class="acct-list" role="menu"></ul></div>';
    btn.after(wrap);
    const box = wrap.firstChild, head = box.firstChild, nameEl = head.querySelector('.acct-name'), avEl = head.querySelector('.acct-av'), lines = head.querySelectorAll('.acct-tg i'), list = box.lastChild;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const sp = (k, c) => ({ x: 0, v: 0, t: 0, k, c, at: 0 });
    const W = sp(320, 26), H = sp(240, 22), X = sp(380, 24);
    let items = [], S = [], open = false, raf = 0, last = 0, clock = 0, dim = { cw: 0, ch: 40, ow: 0, oh: 0 };
    let admin = false;
    const IC = {
      me: '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',
      cart: '<path d="M3 4h2l2.2 10.5a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.2L20.5 8H6.2"/><circle cx="9.5" cy="19.5" r="1.2"/><circle cx="17" cy="19.5" r="1.2"/>',
      admin: '<path d="M12 3 5 6v5c0 4.4 3 8.3 7 9.5 4-1.2 7-5.1 7-9.5V6l-7-3Z"/><path d="m9.2 12 2 2 3.8-4"/>',
      out: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M10 16 6 12l4-4M6 12h10"/>'
    };
    const ico = k => `<svg class="acct-ic" viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
    function build() {
      const L = [['me', en() ? 'My page' : '마이페이지', 'mypage.html'], ['cart', en() ? 'Cart' : '장바구니', 'cart.html']];
      if (admin) L.push(['admin', en() ? 'Admin menu' : '관리자메뉴', 'admin.html']);
      L.push(['out', en() ? 'Log out' : '로그아웃', '']);
      list.innerHTML = L.map(([k, t, h]) => `<li role="none">${h ? `<a class="acct-item" role="menuitem" href="${h}" tabindex="-1">${ico(k)}<span>${t}</span>${k === 'cart' ? '<b class="acct-n" hidden></b>' : ''}</a>` : `<button class="acct-item acct-${k}" role="menuitem" type="button" tabindex="-1">${ico(k)}<span>${t}</span></button>`}</li>`).join('');
      items = [...list.children];
      cartN();
      S = items.map(() => sp(260, 22));
      if (open) S.forEach(s => { s.x = s.t = 1; });
      measure(); paint();
    }
    /* 장바구니에 담은 개수 (스토어 장바구니는 이 브라우저에만 있어요) */
    function cartN() {
      const el = list.querySelector('.acct-n'); if (!el) return;
      let n = 0; try { n = Object.values(JSON.parse(localStorage.getItem('hwa-cart') || '{}') || {}).reduce((a, b) => a + (Number(b) || 0), 0); } catch (e) {}
      el.textContent = n || ''; el.hidden = !n;
    }
    addEventListener('storage', e => { if (e.key === 'hwa-cart') cartN(); });
    function measure() {
      box.style.width = 'max-content';
      const ch = head.offsetHeight || 40;
      const cw = Math.ceil(head.offsetWidth);
      box.style.width = '';
      dim = { cw, ch, ow: Math.max(cw, 210), oh: ch + 4 + items.length * 44 + 8 };
      wrap.style.width = cw + 'px'; wrap.style.height = ch + 'px';
      list.style.top = (ch + 4) + 'px';
    }
    function paint() {
      const { cw, ch, ow, oh } = dim, w = W.x, hh = H.x, p = Math.max(0, Math.min(1, hh));
      box.style.width = (cw + (ow - cw) * w) + 'px';
      box.style.height = (ch + (oh - ch) * hh) + 'px';
      box.style.borderRadius = (ch / 2 + (16 - ch / 2) * p) + 'px';
      box.style.setProperty('--p', p.toFixed(3));
      const x = X.x;
      lines[0].style.transform = `translateY(${-3.5 * (1 - x)}px) rotate(${45 * x}deg)`;
      lines[1].style.transform = `translateY(${3.5 * (1 - x)}px) rotate(${-45 * x}deg)`;
      items.forEach((el, i) => { const s = S[i].x; el.style.opacity = Math.max(0, Math.min(1, s)); el.style.transform = `translateY(${(1 - s) * 16}px)`; });
    }
    const all = () => [W, H, X, ...S];
    function tick(now) {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; clock += dt;
      let busy = false;
      for (const s of all()) {
        if (clock < s.at) { busy = true; continue; }
        for (let k = 0; k < 4; k++) { const f = -s.k * (s.x - s.t) - s.c * s.v; s.v += f * dt / 4; s.x += s.v * dt / 4; }
        if (Math.abs(s.x - s.t) > 0.001 || Math.abs(s.v) > 0.001) busy = true; else { s.x = s.t; s.v = 0; }
      }
      paint();
      raf = busy ? requestAnimationFrame(tick) : 0;
      if (!busy && !open) box.classList.remove('is-open');
    }
    function set(on) {
      if (on === open) return;
      if (on) cartN();
      open = on; clock = 0;
      head.setAttribute('aria-expanded', on);
      items.forEach(el => el.firstChild.tabIndex = on ? 0 : -1);
      const n = S.length;
      W.t = H.t = X.t = on ? 1 : 0;
      W.at = X.at = 0; H.at = on ? 0 : 0.03 * n;
      W.at = on ? 0 : 0.03 * n;
      S.forEach((s, i) => { s.t = on ? 1 : 0; s.at = on ? 0.08 + i * 0.05 : 0.03 * (n - 1 - i); });
      if (on) box.classList.add('is-open');
      if (reduce.matches) { all().forEach(s => { s.x = s.t; s.v = 0; }); paint(); if (!on) box.classList.remove('is-open'); return; }
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    }
    const remeasure = () => { if (!wrap.hidden) { measure(); paint(); } };
    if (document.fonts) document.fonts.ready.then(remeasure);
    if (window.ResizeObserver) new ResizeObserver(() => { if (!open && !raf) remeasure(); }).observe(nameEl);
    addEventListener('resize', remeasure);
    head.addEventListener('click', () => set(!open));
    list.addEventListener('click', async e => {
      const it = e.target.closest('.acct-item'); if (!it) return;
      if (it.classList.contains('acct-out')) { set(false); await window.HWA.logout(); }
    });
    document.addEventListener('pointerdown', e => { if (open && !wrap.contains(e.target)) set(false); });
    document.addEventListener('keydown', e => { if (open && e.key === 'Escape') { set(false); head.focus(); } });
    return {
      show(u) {
        btn.hidden = !!u; wrap.hidden = !u;
        if (!u) { if (open) { open = false; all().forEach(s => { s.x = s.t = 0; s.v = 0; }); box.classList.remove('is-open'); paint(); } return; }
        nameEl.textContent = u.nickname; avEl.innerHTML = window.hwaAvatar(u); build();
      },
      admin(on) { if (admin !== on) { admin = on; if (!wrap.hidden) build(); } }
    };
  })();
  function applyAuthNav(u) {
    const btn = document.getElementById('auth-open-btn');
    btn.textContent = u ? u.nickname : '회원가입 / 로그인';
    btn.classList.toggle('signed-in', !!u);
    if (acct) acct.show(u);
    /* 로그인하면 장바구니는 계정 메뉴(마이페이지 아래)에서 열어요 */
    document.querySelectorAll('[data-cart-guest]').forEach(el => { el.hidden = !!u; });
    applyAdminLinks(u);
  }
  /* 관리자 계정일 때만 계정 창에 관리자 페이지 바로가기를 보여줘요 */
  const adminCache = {};
  function setAdminLinks(on) {
    // 상단 메뉴의 '관리자' 버튼은 없앴어요. 로그인한 이름을 눌러 여는 계정 창에서 들어가요
    const navA = document.getElementById('nav-admin-link'); if (navA) navA.remove();
    if (acct) acct.admin(!!on);
  }
  function applyAdminLinks(u) {
    const h = window.HWA;
    if (!u || !h || h.mode !== 'firebase' || !h.isAdmin) { setAdminLinks(false); return; }
    const uid = u.uid || u.id || '';
    if (!(uid in adminCache)) adminCache[uid] = Promise.resolve().then(() => h.isAdmin()).catch(() => false);
    adminCache[uid].then(ok => {
      const cur = window.HWA && window.HWA.user;
      if (cur && (cur.uid || cur.id || '') === uid) setAdminLinks(!!ok);
    });
  }
  document.addEventListener('hwa:auth', ev => applyAuthNav(ev.detail));
  // hwa-auth.js(모듈)가 이 스크립트보다 먼저 끝났을 수 있어요
  if (window.HWA) applyAuthNav(window.HWA.user);

  /* ── 웨비나 모달 ── */
  if ($('webinar-modal')) {
  let curWebinar = '';
  document.addEventListener('click', e => {
    const btn = e.target.closest('.webinar-apply'); if (!btn) return;
    curWebinar = btn.dataset.webinar || '';
    document.getElementById('modal-title').textContent = curWebinar + ' 웨비나 신청';
    document.getElementById('webinar-modal-content').style.display='block';
    document.getElementById('modal-success').style.display='none';
    document.getElementById('webinar-modal').classList.add('active');
  });
  document.getElementById('webinar-close').addEventListener('click', () => document.getElementById('webinar-modal').classList.remove('active'));
  document.getElementById('webinar-modal').addEventListener('click', e => { if(e.target===e.currentTarget) document.getElementById('webinar-modal').classList.remove('active'); });
  document.getElementById('webinar-submit').addEventListener('click', async function () {
    const v = id => document.getElementById(id).value.trim();
    if (!v('m-name') || (!v('m-email') && !v('m-phone'))) { alert('이름과 이메일 또는 연락처를 입력해 주세요.'); return; }
    this.disabled = true;
    try {
      await window.hwaSubmit({ type: '웨비나', target: curWebinar, name: v('m-name'), contact: v('m-phone'), email: v('m-email'), message: '' });
      ['m-name','m-email','m-phone'].forEach(id => document.getElementById(id).value = '');
      document.getElementById('webinar-modal-content').style.display='none';
      document.getElementById('modal-success').style.display='block';
    } catch (err) { console.error(err); alert('신청을 보내지 못했어요. 잠시 후 다시 시도해 주세요.'); }
    finally { this.disabled = false; }
  });
  }

  /* ── 오프라인 / 문의 ── */
  const sendForm = async (btn, data, ids, ok) => {
    btn.disabled = true;
    try { await window.hwaSubmit(data); ids.forEach(id => { const el = document.getElementById(id); if (el) { el.value = ''; el.dispatchEvent(new Event('change')); } }); alert(ok); }
    catch (err) { console.error(err); alert('보내지 못했어요. 잠시 후 다시 시도해 주세요.'); }
    finally { btn.disabled = false; }
  };
  const val = id => (document.getElementById(id) || {}).value?.trim() || '';
  /* 다음 오프라인 소모임: 관리자 페이지 '일정'에서 종류를 '소모임'으로 등록한 것 중 가장 가까운 날 */
  if ($('off-next')) {
    const box = $('off-next'), btn = $('offline-submit');
    window.hwaSkel(box, 1, 'sk-off');
    btn.disabled = true;
    window.hwaContent('events').then(r => {
      const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
      const pad = n => String(n).padStart(2, '0'), d0 = new Date(), today = `${d0.getFullYear()}-${pad(d0.getMonth() + 1)}-${pad(d0.getDate())}`;
      const ev = (r || []).filter(x => x.kind === '소모임' && /^\d{4}-\d\d-\d\d$/.test(x.date || '') && x.date >= today)
        .sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')))[0];
      if (!ev) {
        box.innerHTML = '<h3>다음 소모임을 준비하고 있어요</h3><p>일정이 정해지면 일정 페이지와 공지사항으로 알려 드릴게요.</p>';
        btn.textContent = '지금은 모집 중인 소모임이 없어요';
        return;
      }
      const d = new Date(ev.date + 'T00:00'), DOW = ['일', '월', '화', '수', '목', '금', '토'];
      const EN = window.hwaLang === 'en';
      const t = /^\d\d?:\d\d$/.test(ev.time || '') ? (([h, m]) => EN ? `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}` : `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시${m ? ' ' + m + '분' : ''}`)(ev.time.split(':').map(Number)) : esc(ev.time || '');
      const dd = EN ? d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : `${d.getMonth() + 1}월 ${d.getDate()}일 (${DOW[d.getDay()]})`;
      box.innerHTML = `<h3>${esc(ev.title)}</h3>
        <div class="date-box" style="background:var(--surface);"><div><div class="lbl">모임</div><div class="val">${dd}${t ? `<br><small>${t}</small>` : ''}</div></div>${ev.place ? `<div><div class="lbl">장소</div><div class="val">${esc(ev.place)}</div></div>` : ''}</div>`;
      btn.disabled = false;
    });
  }
  /* 나이대: 숨긴 select가 값을 갖고, 휠 피커는 그 값을 보여 주고 바꿔요 */
  if ($('off-age') && window.hwaWheel) {
    const sel = $('off-age'), box = document.createElement('div');
    const opts = [].map.call(sel.options, o => ({ value: o.value, label: o.value ? o.textContent : '선택 안 함' }));
    box.className = 'wp-form';
    sel.hidden = true; sel.tabIndex = -1; sel.after(box);
    const wh = window.hwaWheel(box, { label: window.hwaL ? window.hwaL('나이대', 'Age group') : '나이대', angle: 24, view: 176,
      columns: [{ id: 'age', label: '나이대', options: opts, w: '100%' }],
      value: { age: sel.value }, onChange: v => { sel.value = v.age; } });
    sel.addEventListener('change', () => wh.set({ age: sel.value }));
    const lab = document.querySelector('label[for="off-age"]');
    if (lab) { lab.removeAttribute('for'); lab.id = 'off-age-lab'; box.querySelector('.wp-col').setAttribute('aria-labelledby', 'off-age-lab'); lab.addEventListener('click', () => box.querySelector('.wp-col').focus()); }
  }
  // 본인 확인을 마친 회원이면 이름·연락처·비상연락처를 미리 채워요 (고칠 수 있어요)
  if ($('off-name') && window.HWA) window.HWA.ready.then(async H => {
    if (!H.user || !H.myPrivate) return;
    const p = await H.myPrivate().catch(() => null); if (!p) return;
    const fill = (id, v) => { const el = $(id); if (el && !el.value && v) el.value = v; };
    const f = window.hwaPhoneFmt || (x => x);
    fill('off-name', p.realName); fill('off-phone', f(p.phone));
    if (p.emergency) fill('off-em', [p.emergency.relation || p.emergency.name, f(p.emergency.phone)].filter(Boolean).join(' '));
  });
  if ($('offline-submit')) document.getElementById('offline-submit').addEventListener('click', function () {
    if (!val('off-name') || !val('off-phone')) { alert('이름과 연락처를 입력해 주세요.'); return; }
    if (!$('off-agree').checked) { alert('신청 정보 수집·이용에 동의해 주세요.'); $('off-agree').focus(); return; }
    const title = (document.querySelector('#off-next h3') || {}).textContent || '오프라인 소모임';
    sendForm(this, { type: '소모임', target: title.trim(), name: val('off-name'), contact: val('off-phone'), email: '', message: [val('off-age') && '나이대: ' + val('off-age'), val('off-em') && '비상연락처: ' + val('off-em'), val('off-intro')].filter(Boolean).join('\n') },
      ['off-name','off-phone','off-age','off-em','off-intro'], '참가 신청이 완료되었어요!\n확인 후 연락드릴게요 :)');
    $('off-agree').checked = false;
  });
  if ($('contact-submit')) document.getElementById('contact-submit').addEventListener('click', function () {
    if (!val('c-name') || !val('c-contact') || !val('c-msg')) { alert('모든 항목을 입력해 주세요.'); return; }
    sendForm(this, { type: '문의', target: '', name: val('c-name'), contact: val('c-contact'), email: '', message: val('c-msg') },
      ['c-name','c-contact','c-msg'], '문의가 접수되었어요!\n빠르게 답변드릴게요 :)');
  });

  /* ── 모바일 메뉴 ── */
  const menuBtn = $('nav-menu-btn'), links = document.querySelector('#hwa-nav .nav-links');
  if (menuBtn && links) {
    menuBtn.addEventListener('click', () => {
      const open = links.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && links.classList.contains('open')) { links.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); menuBtn.focus(); } });
  }

  /* ── 페이드인 ── */
  const obs = new IntersectionObserver(els => els.forEach(el => { if(el.isIntersecting){el.target.classList.add('visible');obs.unobserve(el.target);} }), {threshold:0.1});
  document.querySelectorAll('.fade-in').forEach(el => obs.observe(el));
});


/* 페이지 안 바로가기 탭(웨비나 & 스터디 등): 지금 보고 있는 구역에 밑줄 */
(function () {
  var nav = document.querySelector('.ws-jump:not(.ws-tabs)'); if (!nav) return;
  var links = [].slice.call(nav.querySelectorAll('a[href^="#"]'));
  var secs = links.map(function (a) { return document.querySelector(a.getAttribute('href')); });
  function upd() {
    var y = window.innerHeight * 0.35, cur = 0;
    secs.forEach(function (s, i) { if (s && s.getBoundingClientRect().top <= y) cur = i; });
    links.forEach(function (a, i) { a.classList.toggle('on', i === cur); });
  }
  window.addEventListener('scroll', upd, { passive: true }); upd();
})();

/* hero word roll (home only) */
  // Hero phrase roll: "우리는 ___ 화커뮤니티" turns through the ways we are here.
  (function () {
    var slot = document.getElementById('hero-roll');
    if (!slot) return;
    var WORDS = window.hwaLang === 'en' ? ['by your side', 'walking slowly', 'sharing hearts', 'smiling again', 'leaning on each other', 'pausing to rest', 'blooming together'] : ['곁에 있는', '천천히 걷는', '마음을 나누는', '다시 웃는', '서로 기대는', '잠시 쉬어가는', '같이 피어나는'];
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;   // keep the static word

    function S(x, k, c) { return { x: x, v: 0, t: x, k: k, c: c }; }
    function step(s, dt) { var a = -s.k * (s.x - s.t) - s.c * s.v; s.v += a * dt; s.x += s.v * dt; }
    var width = S(0, 320, 30), live = [], timers = [], i = 0, running = false, last = 0;
    function after(sec, fn) { timers.push({ t: sec, fn: fn }); }

    function make(word) {
      var el = document.createElement('span'); el.className = 'roll-word';
      var letters = Array.from(word).map(function (ch) {
        var l = document.createElement('span'); l.className = 'roll-ch'; l.textContent = ch; el.appendChild(l);
        return { el: l, s: S(1, 420, 26) };   // 1 = below, 0 = in place, -1 = above
      });
      slot.appendChild(el);
      return { el: el, letters: letters, out: false };
    }
    function show(word, first) {
      live.forEach(function (w) {
        if (w.out) return; w.out = true;
        w.letters.forEach(function (l, k) { after(k * 0.03, function () { l.s.t = -1; }); });
        after(1, function () { w.el.remove(); live = live.filter(function (x) { return x !== w; }); });
      });
      var w = make(word);
      w.letters.forEach(function (l, k) {
        if (first) { l.s.x = l.s.t = 0; } else after(0.08 + k * 0.04, function () { l.s.t = 0; });
      });
      live.push(w);
      width.t = w.el.offsetWidth; if (first) width.x = width.t;
      wake();
    }
    function settled() {
      if (timers.length || Math.abs(width.x - width.t) > 0.3 || Math.abs(width.v) > 0.3) return false;
      return live.every(function (w) { return w.letters.every(function (l) { return Math.abs(l.s.x - l.s.t) < 0.002 && Math.abs(l.s.v) < 0.01; }); });
    }
    function frame(now) {
      var dt = Math.min((now - last) / 1000, 1 / 30); last = now;
      for (var j = timers.length - 1; j >= 0; j--) if ((timers[j].t -= dt) <= 0) timers.splice(j, 1)[0].fn();
      for (var n = 0; n < 4; n++) {
        step(width, dt / 4);
        live.forEach(function (w) { w.letters.forEach(function (l) { step(l.s, dt / 4); }); });
      }
      slot.style.width = width.x + 'px';
      live.forEach(function (w) { w.letters.forEach(function (l) {
        l.el.style.transform = 'translateY(' + (l.s.x * 105) + '%)';
        l.el.style.opacity = Math.max(0, Math.min(1, 1 - Math.abs(l.s.x) * 0.9));
      }); });
      if (settled()) { running = false; return; }
      requestAnimationFrame(frame);
    }
    function wake() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } }

    slot.innerHTML = '';
    show(WORDS[0], true);
    if (document.fonts) document.fonts.ready.then(function () { width.t = live[live.length - 1].el.offsetWidth; wake(); });
    setInterval(function () {
      if (document.hidden) return;
      i = (i + 1) % WORDS.length; show(WORDS[i]);
    }, 2600);
  })();

/* infographic count-up */
(function () {
  const els = document.querySelectorAll('.ig [data-count], .sc [data-count]');
  if (!els.length || !('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const fmt = (v, dec, comma) => {
    const s = v.toFixed(dec);
    return comma ? Number(s).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : s;
  };
  const items = [...els].map(el => {
    const raw = el.dataset.count;
    const it = { el, to: parseFloat(raw.replace(/,/g, '')), dec: (raw.split('.')[1] || '').length, comma: raw.includes(','), raw };
    el.textContent = fmt(0, it.dec, it.comma);
    return it;
  });
  const run = it => {
    const t0 = performance.now(), dur = it.to >= 100 ? 1600 : 1200;
    const step = now => {
      const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      it.el.textContent = p < 1 ? fmt(it.to * e, it.dec, it.comma) : it.raw;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const io = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      io.unobserve(en.target);
      items.filter(it => en.target.contains(it.el)).forEach(run);
    });
  }, { threshold: 0.35 });
  document.querySelectorAll('.sc, .ig-hero, .ig-panel, .ig-ansan').forEach(b => io.observe(b));
})();

/* home scenes: reveal each screen, and a side table of contents like toss.im */
(function () {
  const scenes = [...document.querySelectorAll('.sc, .sc-first, .morph')];
  if (!scenes.length) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!('IntersectionObserver' in window) || reduce) { scenes.forEach(s => s.classList.add('in')); }
  else {
    const rv = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rv.unobserve(e.target); } }), { threshold: 0.28 });
    scenes.forEach(s => rv.observe(s));
  }
  const nav = document.getElementById('sc-nav');
  if (!nav) return;

  // 목차 항목: 일반 화면은 1개, 모핑 구간은 단계마다 1개
  const items = [];
  scenes.forEach(s => {
    if (s.classList.contains('morph')) {
      const steps = [...s.querySelectorAll('.mt')];
      const names = ['전국', '이유', '마음', '경기도', '안산'];
      steps.forEach((_, k) => items.push({ label: names[k] || `단계 ${k + 1}`, el: s, step: k, steps: steps.length, dark: k === 2 }));
    } else items.push({ label: s.dataset.label || '', el: s, dark: s.classList.contains('sc-dark') });
  });
  const targetY = it => {
    const top = it.el.getBoundingClientRect().top + window.scrollY;
    if (it.step == null) return top;
    const total = it.el.offsetHeight - window.innerHeight;
    return top + total * (it.step / (it.steps - 1));
  };
  nav.innerHTML = '<ol>' + items.map((it, i) => `<li><button type="button" data-i="${i}"><i aria-hidden="true"></i><span>${it.label}</span></button></li>`).join('') + '</ol>';
  const btns = [...nav.querySelectorAll('button')];
  btns.forEach((b, i) => b.addEventListener('click', () => window.scrollTo({ top: targetY(items[i]) + 1, behavior: reduce ? 'auto' : 'smooth' })));
  // 초점(가리킨 항목, 없으면 현재 화면)에서 멀어질수록 줄이 짧아져요
  let hover = -1;
  const focusOn = () => {
    nav.classList.toggle('open', hover >= 0);
    btns.forEach((b, i) => {
      if (hover < 0) { b.style.removeProperty('--w'); b.classList.remove('focus'); return; }
      const d = Math.abs(i - hover);
      b.style.setProperty('--w', Math.max(8, 36 - d * 7) + 'px');
      b.classList.toggle('focus', i === hover);
    });
  };
  btns.forEach((b, i) => {
    b.addEventListener('mouseenter', () => { hover = i; focusOn(); });
    b.addEventListener('focus', () => { hover = i; focusOn(); });
    b.addEventListener('blur', () => { hover = -1; focusOn(); });
  });
  nav.addEventListener('mouseleave', () => { hover = -1; focusOn(); });

  let current = -1;
  const setActive = () => {
    const y = window.scrollY + window.innerHeight * 0.45;
    let idx = 0;
    items.forEach((it, i) => { if (targetY(it) - (it.step ? (it.el.offsetHeight - window.innerHeight) / (2 * (it.steps - 1)) : 0) <= y) idx = i; });
    if (idx === current) return;
    current = idx;
    btns.forEach((b, i) => { b.classList.toggle('on', i === idx); if (i === idx) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    nav.classList.toggle('on-dark', !!items[idx].dark);
    focusOn();
  };
  // 첫 화면을 지나면 나타나요
  const showHide = () => nav.classList.toggle('shown', window.scrollY > window.innerHeight * 0.35);
  let ticking = false;
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { setActive(); showHide(); ticking = false; }); } }, { passive: true });
  window.addEventListener('resize', () => { current = -1; setActive(); });
  setActive(); showHide();
})();

/* 상단 메뉴: 스크롤 선 + 펼침 메뉴 */
(function () {
  const nav = document.getElementById('hwa-nav');
  if (!nav) return;
  const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 4);
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  const links = nav.querySelector('.nav-links');
  if (!links) return;
  // 상단 메뉴별 하위 메뉴 (href로 찾아요). 하위 메뉴가 없는 항목은 펼치지 않아요.
  const SUBS = {
    'about.html': [
      ['화커뮤니티를 알아가고', [['화커뮤니티 소개', 'about.html'], ['화커뮤니티 활동', 'activity.html'], ['화커뮤니티 로고', 'brand.html'], ['화커뮤니티 공간', 'space.html']]],
    ],
    'notice.html': [
      ['소식을 놓치지 않게', [['공지사항', 'notice.html'], ['일정안내', 'schedule.html'], ['매거진', 'magazine.html'], ['보도·영상', 'press.html']]],
    ],
    'community.html': [
      ['온라인에서, 함께 배우며', [['커뮤니티', 'community.html', 'NEW'], ['배움터', 'webinar.html', '준비중'], ['상담실', 'counsel.html', '준비중']]],
    ],
    'store.html': [
      ['청년 작가의 작품을 만나고', [['스토어 소개', 'store-about.html'], ['작가들 소개', 'store.html?view=artists'], ['스토어', 'store.html', 'NEW']]],
    ],
    'partner.html': [
      ['기관과 함께 일해요', [['협업 안내', 'partner.html']]],
    ],
    'contact.html': [
      ['궁금한 점을 물어보고', [['자주 묻는 질문', 'faq.html'], ['도움이 필요할 때', 'help.html'], ['커뮤니티 가입하기', 'start.html']]],
    ],
  };
  // 표시(NEW·준비중): 글자색과 가는 테두리만. 모바일 메뉴의 같은 항목에도 똑같이 달아요.
  const megaTag = tag => `<span class="mega-tag ${tag === 'NEW' ? 'is-new' : 'is-soon'}">${tag}</span>`;
  const TAGS = {};
  Object.values(SUBS).forEach(cols => cols.forEach(([, items]) => items.forEach(([, h, tag]) => { if (tag) TAGS[h] = tag; })));
  links.querySelectorAll('.nav-sub a').forEach(a => {
    const tag = TAGS[a.getAttribute('href')];
    if (tag && !a.querySelector('.mega-tag')) a.insertAdjacentHTML('beforeend', megaTag(tag));
  });
  const mega = document.createElement('div');
  mega.className = 'mega'; mega.id = 'mega';
  mega.innerHTML = '<div class="mega-grid"></div>';
  nav.after(mega);
  const grid = mega.querySelector('.mega-grid');
  const tops = [...links.querySelectorAll(':scope > li > a')];

  const wide = window.matchMedia('(min-width: 901px)');
  let timer = null, shown = null;
  const place = a => {
    const cols = grid.querySelectorAll('.mega-col');
    const w = cols.length ? cols[cols.length - 1].getBoundingClientRect().right - cols[0].getBoundingClientRect().left : 0;
    const x = Math.min(a.getBoundingClientRect().left, window.innerWidth - w - 48);
    mega.style.setProperty('--mega-x', Math.max(24, Math.round(x)) + 'px');
  };
  const render = key => {
    grid.innerHTML = SUBS[key].map(([cap, items], i) =>
      `<div class="mega-col" style="--i:${i}"><ul>` +
      items.map(([t, h, tag]) => `<li><a href="${h}">${t}${tag ? megaTag(tag) : ''}</a></li>`).join('') + '</ul></div>').join('');
  };
  const hide = () => {
    clearTimeout(timer); shown = null;
    mega.classList.remove('open'); nav.classList.remove('mega-on');
    tops.forEach(x => x.classList.remove('mega-hot'));
  };
  const open = a => {
    if (!wide.matches) return;
    const key = a.getAttribute('href');
    if (!SUBS[key]) { hide(); return; }
    clearTimeout(timer);
    if (shown !== key) {
      shown = key; render(key); place(a);
      mega.classList.remove('open'); void mega.offsetWidth;   // 다시 펼치는 움직임
    }
    mega.classList.add('open'); nav.classList.add('mega-on');
    tops.forEach(x => x.classList.toggle('mega-hot', x === a));
  };
  const close = () => {
    if (!mega.classList.contains('open')) return;
    clearTimeout(timer);
    timer = setTimeout(hide, 140);
  };
  tops.forEach(a => { a.addEventListener('mouseenter', () => open(a)); a.addEventListener('focus', () => open(a)); });
  links.addEventListener('mouseleave', close);
  mega.addEventListener('mouseenter', () => clearTimeout(timer));
  // 메뉴 글자 영역 아래로 내려가면 접어요
  mega.addEventListener('mousemove', e => {
    const g = grid.getBoundingClientRect();
    if (e.clientY > g.bottom + 56) close(); else clearTimeout(timer);
  });
  mega.addEventListener('mouseleave', close);
  mega.addEventListener('click', e => { if (e.target.closest('a')) hide(); });
  mega.addEventListener('focusout', e => { if (!mega.contains(e.relatedTarget) && !links.contains(e.relatedTarget)) close(); });
  links.addEventListener('focusout', e => { if (!mega.contains(e.relatedTarget) && !links.contains(e.relatedTarget)) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
  window.addEventListener('resize', () => { const h = tops.find(x => x.classList.contains('mega-hot')); if (h) place(h); });
})();

/* 브랜드 색 복사 */
document.addEventListener('click', e => {
  const b = e.target.closest('.br-sw'); if (!b) return;
  const hex = b.dataset.hex;
  const done = () => { b.classList.add('copied'); clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('copied'), 1400); };
  if (navigator.clipboard) navigator.clipboard.writeText(hex).then(done, done); else done();
});

/* 구성원: 사진(화살표)을 누르면 자세히 보기 창이 열려요 */
(function () {
  const dlg = document.querySelector('.mb-dlg'); if (!dlg) return;
  const $ = s => dlg.querySelector(s);
  document.addEventListener('click', e => {
    const btn = e.target.closest('.mb-photo'); if (!btn) return;
    const li = btn.closest('.mb-card');
    const h = $('#mb-dlg-name'); h.textContent = li.dataset.name;
    if (li.dataset.role) { const sep = document.createElement('span'); sep.className = 'mb-sep'; sep.textContent = ' | '; h.append(sep, li.dataset.role); }
    $('.mb-dlg-text').textContent = li.querySelector(':scope > p').textContent;
    const more = li.querySelector('.mb-more'), intro = more && more.querySelector('.mb-intro');
    // 소개·경력이 아직 없으면 자리만 회색 막대(스켈레톤)로 보여 줘요
    const sk = w => `<span class="mb-sk" style="width:${w}%"></span>`;
    const introText = intro ? intro.textContent.trim() : '';
    const iEl = $('.mb-dlg-intro');
    if (introText) { iEl.textContent = introText; iEl.classList.remove('is-sk'); }
    else { iEl.innerHTML = [96, 100, 88, 62].map(sk).join(''); iEl.classList.add('is-sk'); }
    const items = more ? [...more.querySelectorAll('.mb-career li')].map(x => x.cloneNode(true)) : [];
    const hasYear = items.length > 0;
    if (li.dataset.cred) li.dataset.cred.split(/\s*;\s*/).filter(Boolean).forEach(c => { const x = document.createElement('li'); x.textContent = c; items.push(x); });
    items.forEach(x => { if (!x.querySelector('b')) x.classList.add('no-year'); });
    if (!hasYear) [58, 72, 46, 64].forEach(w => { const x = document.createElement('li'); x.className = 'is-sk'; x.setAttribute('aria-hidden', 'true'); x.innerHTML = sk(70) + sk(w); items.push(x); });
    $('.mb-dlg-career').replaceChildren(...items);
    $('.mb-dlg-in').scrollTop = 0;
    const ph = btn.querySelector('img, .mb-ph').cloneNode(true);
    $('.mb-dlg-photo').replaceChildren(ph);
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  });
  // 닫을 때 시트가 오른쪽으로 빠지는 움직임을 보여 주고 닫아요
  const shut = () => {
    if (!dlg.open || dlg.classList.contains('is-closing')) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return dlg.close();
    dlg.classList.add('is-closing');
    setTimeout(() => { dlg.classList.remove('is-closing'); dlg.close(); }, 290);
  };
  $('.mb-dlg-x').addEventListener('click', shut);
  dlg.addEventListener('click', e => { if (e.target === dlg) shut(); });
  dlg.addEventListener('cancel', e => { e.preventDefault(); shut(); });
})();

/* 왼쪽 바로가기 목차
   - 브랜드 페이지: .tb-side가 이미 있어요.
   - 다른 페이지: data-toc="제목 선택자"를 붙인 상자에서 제목을 모아 목차를 만들어요. */
(function () {
  document.querySelectorAll('[data-toc]').forEach(box => {
    const hs = [...box.querySelectorAll(box.dataset.toc)]; if (hs.length < 2) return;
    const aside = document.createElement('aside');
    aside.className = 'tb-side' + (box.dataset.tocMobile === 'hide' ? ' tb-side-mhide' : '');
    aside.setAttribute('aria-label', '바로가기');
    const ul = document.createElement('ul');
    hs.forEach((h, i) => {
      if (!h.id) h.id = 'sec-' + (i + 1);
      h.classList.add('toc-target');
      const a = document.createElement('a'); a.href = '#' + h.id; a.textContent = h.textContent.trim();
      const li = document.createElement('li'); li.appendChild(a); ul.appendChild(li);
    });
    if (box.dataset.tocTitle) { const t = document.createElement('p'); t.className = 'tb-side-h'; t.textContent = box.dataset.tocTitle; aside.appendChild(t); }
    aside.appendChild(ul);
    const body = document.createElement('div'); body.className = 'toc-body';
    while (box.firstChild) body.appendChild(box.firstChild);
    box.classList.add('has-toc'); box.append(aside, body);
  });
  const links = [...document.querySelectorAll('.tb-side:not(.mp-side) a[href^="#"]')]; if (!links.length) return;
  const secs = links.map(a => document.getElementById(a.getAttribute('href').slice(1))).filter(Boolean);
  const onScroll = () => {
    let cur = secs[0];
    for (const s of secs) if (s.getBoundingClientRect().top < window.innerHeight * 0.35) cur = s;
    links.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + cur.id));
  };
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
})();

/* AI로 만든 이미지에는 모서리에 작은 'AI 생성 이미지' 표시를 붙여요.
   사이트의 사진(cine·about·vision·acts 폴더)은 모두 AI로 만든 가상 장면이에요. */
(function () {
  var re = /assets\/(cine|about|vision|acts|call)\//;
  var txt = (window.hwaL || function (k) { return k; })('AI 생성 이미지', 'AI-generated image');
  document.querySelectorAll('img').forEach(function (img) {
    if (!re.test(img.getAttribute('src') || '')) return;
    var box = img.parentElement;
    if (!box || box.querySelector(':scope > .ai-mark')) return;
    if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
    var m = document.createElement('span');
    m.className = 'ai-mark';
    m.textContent = txt;
    box.appendChild(m);
  });
})();

/* 페이지 맨 아래 콜아웃: 왼쪽 그림이 내용에 맞게 그려져요 (흐린 것들 사이에서 하나만 브랜드 파랑으로) */
(function () {
  const ico = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const I = {
    phone: 'M6 4h3l1.5 4-2 1.3a10 10 0 0 0 6.2 6.2l1.3-2 4 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 4 6a2 2 0 0 1 2-2z',
    book: 'M4 5.5C6.5 4.5 9.5 4.5 12 6c2.5-1.5 5.5-1.5 8-.5V19c-2.5-1-5.5-1-8 .5-2.5-1.5-5.5-1.5-8-.5zM12 6v13.5',
  };
  const T = (ko, en) => window.hwaL ? window.hwaL(ko, en) : ko;
  // 세로로 늘어선 항목 중 가운데 하나가 또렷해요
  // 7줄을 그려 두고 천천히 한 줄씩 위로 올라가요. 줄마다 가운데에서 떨어진 거리(--k)에 따라
  // 카드 밝기·크기·파란 원이 매 프레임 이어서 바뀌어서, 바꿔치기나 깜빡임 없이 카드 자체가 올라와요.
  const N = 7, K = 3;
  // 번호마다 다른 색 (위는 진하고 아래로 갈수록 흰색으로 — 톤은 맞추고 색만 달리)
  const HUE = ['#E8804F', '#7B6CF0', '#3D7DF5', '#3D7FF2', '#1FA493'];
  const list = (rows, key) => {
    const start = (key - K + rows.length * 3) % rows.length;
    const html = Array.from({ length: N }, (_, i) => `<div class="hc-row" style="--c:${HUE[(start + i) % rows.length % HUE.length]}"><span class="hc-dot"></span><span class="hc-txt">${rows[(start + i) % rows.length]}</span></div>`).join('');
    return `<div class="hc-list" data-start="${start}" data-items="${encodeURIComponent(JSON.stringify(rows))}"><div class="hc-track">${html}</div></div>`;
  };
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  function roll(box) {
    const track = box.querySelector('.hc-track'), items = JSON.parse(decodeURIComponent(box.dataset.items));
    let start = +box.dataset.start, seen = false, busy = false;
    const paint = off => [...track.children].forEach((r, i) => {
      const d = Math.abs(i - K - off);
      r.style.setProperty('--k', Math.max(0, 1 - d).toFixed(3));
      r.style.opacity = Math.max(0, d <= 1 ? 1 - .5 * d : d <= 2 ? .5 - .34 * (d - 1) : .16 - .16 * (d - 2)).toFixed(3);
    });
    paint(0);
    function step() {
      if (busy || !seen || document.hidden || still.matches) return;
      busy = true;
      const rs = track.children, dy = rs[1].offsetTop - rs[0].offsetTop, t0 = performance.now(), dur = 1200;
      (function frame(now) {
        const t = Math.min(1, (now - t0) / dur), o = ease(t);
        track.style.transform = `translateY(${(-dy * o).toFixed(2)}px)`; paint(o);
        if (t < 1) return requestAnimationFrame(frame);
        const first = track.firstElementChild;
        first.querySelector('.hc-txt').textContent = items[(start + N) % items.length];
        first.style.setProperty('--c', HUE[(start + N) % items.length % HUE.length]);
        track.appendChild(first); track.style.transform = 'none'; start++; paint(0);
        busy = false;
      })(t0);
    }
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { seen = es[0].isIntersecting; }, { threshold: .2 }).observe(box); else seen = true;
    setInterval(step, 3000);
  }
  const S = {
    heart: () => list([T('생명의전화 1588-9191', 'Lifeline 1588-9191'), T('정신건강위기상담 1577-0199', 'Mental health crisis 1577-0199'), T('자살예방상담 109', 'Suicide prevention 109'), T('청소년상담 1388', 'Youth counseling 1388'), T('여성긴급전화 1366', "Women's hotline 1366")], 2),
    // 장바구니: 작품은 담겨 있지만 '주문하기'는 잠겨 있어요 (오픈 전)
    cart: () => `<div class="hc-shop"><p class="hk-hd"><b>${T('장바구니', 'Cart')}</b><span>1</span></p>
      <div class="hk-item"><span class="hk-thumb"></span><span class="hk-info"><i></i><i></i></span></div>
      <p class="hk-lock"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="9.5" rx="2.4"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>${T('오픈하면 주문할 수 있어요', 'Orders open soon')}</p>
      <span class="hk-btn">${T('주문하기', 'Order')}</span></div>`,
    // 팻말: 문에 걸린 '곧 열어요' 팻말이 천천히 흔들려요
    sign: () => `<div class="hc-sign"><div class="hgs-swing">
      <div class="hgs-board"><i class="hgs-eye"></i><i class="hgs-eye"></i>
        <svg class="hgs-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1.2 12H6.2z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 10V6.5a3 3 0 0 1 6 0V10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
        <b>${T('곧 열어요', 'Opening soon')}</b><span>${T('작품 구경은 지금도 돼요', 'Browse the works anytime')}</span><em class="hgs-sheen"></em></div>
      <svg class="hgs-cord" viewBox="0 0 260 104" aria-hidden="true"><path d="M50 97 Q84 52 130 16 Q176 52 210 97" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>
    </div><i class="hgs-nail"></i></div>`,
    store: () => list([T('엽서', 'Postcards'), T('포스터', 'Posters'), T('스티커', 'Stickers'), T('굿즈', 'Goods'), T('세트', 'Sets')], 2),
    books: () => list([T('우울과 회복', 'Depression & recovery'), T('고립·은둔 청년 이해', 'Understanding isolated youth'), T('기관 맞춤 스터디', 'Custom study for your team'), T('온라인 웨비나', 'Online webinar'), T('자료 나눔', 'Shared materials')], 2),
    // 달력: 흐린 날짜들 사이에 새 일정 하루만 파랑
    calendar: () => {
      const wd = T('일 월 화 수 목 금 토', 'S M T W T F S').split(' ');
      let cells = wd.map(w => `<span class="hc-wd">${w}</span>`).join('');
      for (let i = 0; i < 35; i++) { const d = i - 2; cells += d < 1 || d > 31 ? '<span></span>' : `<span class="hc-day${d === 18 ? ' is-key' : ''}">${d}</span>`; }
      return `<div class="hc-cal">${cells}</div>`;
    },
    // 시간표: 시간대별 일정 카드들 사이에 웨비나 하나만 파랑
    agenda: () => {
      const c = (t, w, k, h) => `<div class="ha-c${k ? ' ' + k : ''}"${h ? ` style="height:${h}px"` : ''}><b>${t}</b><i>${w}</i></div>`;
      const st = T('스터디 모임', 'Study group');
      const A = [c(st, T('오전 10:00 – 12:00', '10:00 – 12:00 AM')), c(T('온라인 챌린지', 'Online challenge'), T('오후 9:00 – 9:30', '9:00 – 9:30 PM'), 'is-tint'), c(st, T('오후 1:00 – 2:30', '1:00 – 2:30 PM')), c(T('편안한 소통', 'Casual chat'), T('오후 8:00 – 9:00', '8:00 – 9:00 PM'))].join('');
      const B = [c(T('오프라인 소모임', 'Offline meetup'), T('오후 2:00 – 4:00', '2:00 – 4:00 PM'), 'is-tint', 92), c(st, T('오후 4:30 – 6:00', '4:30 – 6:00 PM')), c(T('편안한 소통', 'Casual chat'), T('오후 10:00 – 11:00', '10:00 – 11:00 PM')), c(T('온라인 챌린지', 'Online challenge'), T('오전 7:00 – 7:30', '7:00 – 7:30 AM'))].join('');
      // 두 줄이 서로 반대로 천천히 흐르고(같은 묶음을 두 번 이어 끊김 없이), 파란 웨비나 카드만 제자리에 떠 있어요
      return `<div class="hc-agenda"><div class="ha-tilt"><div class="ha-col"><div class="ha-run">${A}${A}</div></div><div class="ha-col"><div class="ha-run">${B}${B}</div></div>${c(T('웨비나', 'Webinar'), T('오후 7:30 – 9:00 · 온라인', '7:30 – 9:00 PM · Online'), 'is-key')}</div><div class="ha-fade"></div></div>`;
    },
    // 말풍선: 흐린 질문들 사이에 내 질문 하나가 또렷해요
    question: () => {
      const q = [[T('가입은 어떻게 하나요?', 'How do I join?'), 0], [T('모임은 어디서 해요?', 'Where do we meet?'), 1], [T('처음인데 괜찮을까요?', "I'm new — is that okay?"), 2], [T('비용이 있나요?', 'Is there a fee?'), 1], [T('혼자 가도 되나요?', 'Can I come alone?'), 0]];
      return `<div class="hc-chat">${q.map(([t, s], i) => `<div class="hc-bub${i === 2 ? ' is-key' : ''}" style="--x:${s};--d:${i - 2}">${t}</div>`).join('')}</div>`;
    },
    // 소통방: 대화방처럼 새 말이 아래에서 올라오며 앞선 말을 밀어 올려요
    talk: () => {
      const bars = [0, 1, 2, 3, 4, 5, 6].map(i => `<i style="--i:${i}"></i>`).join('');
      const typing = '<div class="hb hb-type"><i></i><i></i><i></i></div>';
      const msgs = [
        { h: `<div class="hb hb-note"><b>${T('공지', 'Notice')}</b>${T('이번 주 오프라인 모임', "This week's meetup")}</div>` },
        { r: 1, h: `<div class="hb hb-say">${T('같이 챌린지 해요!', "Let's do the challenge!")}</div>` },
        { h: `<div class="hb hb-soft">${T('오늘도 수고했어요', 'Good job today')}</div>` },
        { r: 1, h: `<div class="hb hb-say">${T('저도 참여할래요', "I'm in too")}</div>` },
        { h: `<div class="hb hb-soft">${T('음성방에서 만나요', 'See you in voice')}</div>` },
      ];
      return `<div class="hc-buzz"><div class="hb-feed" data-msgs="${encodeURIComponent(JSON.stringify(msgs))}" data-typing="${encodeURIComponent(typing)}"></div></div>`;
    },
  };
  // 대화 흐름: 새 말은 맨 아래에 생기며 앞선 말들을 밀어 올려요.
  // 상대가 말할 때는 '입력 중' 점이 먼저 뜨고 그 자리에서 말로 바뀌어요. 내 말(파란 말풍선) 앞에는 입력 중이 없어요
  function feed(box) {
    const msgs = JSON.parse(decodeURIComponent(box.dataset.msgs)), typing = decodeURIComponent(box.dataset.typing), MAX = 4, ROW = 52;
    const inner = document.createElement('div'); inner.className = 'hb-rows'; box.appendChild(inner);
    const row = (m, html) => { const r = document.createElement('div'); r.className = 'hb-row' + (m.r ? ' r' : ''); r.innerHTML = html; return r; };
    if (still.matches) {
      msgs.slice(0, 3).forEach(m => inner.appendChild(row(m, m.h)));
      if (!msgs[3 % msgs.length].r) inner.appendChild(row({}, typing));
      return;
    }
    let i = 0, seen = false, tp = null;
    // 새 줄은 높이를 늘리지 않고(그러면 매번 배치를 다시 계산해 버벅여요), 묶음 전체를 한 줄만큼 아래에서 위로 밀어 올려요
    const push = (m, html) => {
      const r = row(m, html); r.classList.add('new'); inner.appendChild(r);
      while (inner.children.length > MAX + 1) inner.firstElementChild.remove();
      if (inner.children.length > MAX) inner.firstElementChild.classList.add('out');
      inner.style.transition = 'none'; inner.style.transform = `translate3d(0,${ROW}px,0)`;
      void inner.offsetHeight;
      inner.style.transition = ''; inner.style.transform = 'translate3d(0,0,0)';
      return r;
    };
    const type = () => { tp = push({}, typing); };
    function step() {
      if (!seen || document.hidden) return;
      const m = msgs[i % msgs.length]; i++;
      if (!m.r && tp) { tp.innerHTML = m.h; tp.firstElementChild.classList.add('swap'); tp = null; }   // 입력 중이던 자리에서 그대로 말이 돼요
      else push(m, m.h);
      if (!msgs[i % msgs.length].r) setTimeout(type, 800);                   // 다음이 상대 차례면 조금 뒤에 입력 중이 떠요
    }
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { seen = es[0].isIntersecting; }, { threshold: .2 }).observe(box); else seen = true;
    type(); setInterval(step, 1900);
  }
  const L = { '더 궁금하다면': 'Still curious', '도움이 필요할 때': 'When you need help', '디스코드 소통방': 'Discord chat room', '소식 받기': 'Stay updated', '일정안내': 'Schedule', '문의': 'Contact', '스토어 오픈': 'Store opening' };
  function build() {
    document.querySelectorAll('.hw-call-art[data-icon]:not(.is-built)').forEach(art => {
      const make = S[art.dataset.icon] || S.heart, call = art.closest('.hw-call'), lab = call && call.getAttribute('aria-label');
      art.innerHTML = `${lab ? `<span class="hw-call-lab">${T(lab, L[lab] || lab)}</span>` : ''}<span class="hw-glow"></span>${make()}`;
      art.classList.add('is-built');
      // 화면 밖에선 그림 움직임을 멈춰 다른 부분이 버벅이지 않게 해요
      if ('IntersectionObserver' in window) new IntersectionObserver(es => art.classList.toggle('is-paused', !es[0].isIntersecting)).observe(art);
      art.querySelectorAll('.hc-list[data-items]').forEach(roll);
      art.querySelectorAll('.hb-feed').forEach(feed);
    });
  }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', build) : build();
})();

/* 컴퓨터(마우스 환경)에서 전화 링크를 누르면 바로 걸리지 않게, 한 번 물어봐요.
   휴대폰은 자체 확인 화면이 있어서 그대로 둬요. */
(function () {
  const desk = matchMedia('(hover: hover) and (pointer: fine)');
  const T = (ko, en) => window.hwaL ? window.hwaL(ko, en) : ko;
  const fmt = d => d.length === 8 ? d.slice(0, 4) + '-' + d.slice(4) : d;
  let dlg;
  function open(href) {
    const num = fmt(href.replace(/^tel:/, '').replace(/[^\d+]/g, ''));
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.className = 'tel-dlg';
      dlg.innerHTML = `<p class="tel-num"></p><p class="tel-sub"></p>
        <div class="tel-act"><button type="button" class="tel-copy"></button><button type="button" class="tel-x"></button><a class="tel-go"></a></div>`;
      document.body.appendChild(dlg);
      dlg.querySelector('.tel-x').onclick = () => dlg.close();
      dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
      dlg.querySelector('.tel-go').addEventListener('click', () => setTimeout(() => dlg.close(), 300));
      dlg.querySelector('.tel-copy').onclick = async e => {
        try { await navigator.clipboard.writeText(dlg.dataset.num); e.target.textContent = T('복사했어요', 'Copied'); } catch (_) { e.target.textContent = dlg.dataset.num; }
      };
    }
    dlg.dataset.num = num;
    dlg.querySelector('.tel-num').textContent = T(`${num}에 전화를 걸까요?`, `Call ${num}?`);
    dlg.querySelector('.tel-sub').textContent = T('이 컴퓨터에 연결된 휴대폰이나 통화 앱으로 바로 걸릴 수 있어요. 휴대폰으로 직접 거셔도 돼요.', 'This may place the call right away through a linked phone or calling app. You can also dial it on your phone.');
    dlg.querySelector('.tel-copy').textContent = T('번호 복사', 'Copy number');
    dlg.querySelector('.tel-x').textContent = T('취소', 'Cancel');
    const go = dlg.querySelector('.tel-go'); go.href = href; go.textContent = T('전화 걸기', 'Call');
    dlg.showModal ? dlg.showModal() : (location.href = href);
    dlg.querySelector('.tel-x').focus();
  }
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href^="tel:"]');
    if (!a || a.classList.contains('tel-go') || !desk.matches || e.metaKey || e.ctrlKey) return;
    e.preventDefault(); open(a.getAttribute('href'));
  }, true);
})();

/* ── 방문 기록: 날짜별로 페이지가 몇 번 열렸는지만 세요. 누가 봤는지는 남기지 않아요. ── */
document.addEventListener('DOMContentLoaded', function () {
  var page = (location.pathname.split('/').pop() || 'index.html').replace(/\.html$/, '') || 'index';
  if (page === 'admin' || navigator.webdriver || !/^[a-z-]+$/.test(page)) return;
  var d = new Date(), day = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  var fresh = true;
  try { fresh = localStorage.getItem('hwa-vday') !== day; localStorage.setItem('hwa-vday', day); } catch (e) {}
  if (!window.HWA || !window.HWA.ready) return;
  window.HWA.ready.then(function (h) { if (h.trackVisit) return h.trackVisit(day, page, fresh); }).catch(function (e) { console.warn('visit', e); });
});

/* 화면 밝기: 어두운 화면 하나만 써요(밝은 화면 전환 버튼은 없앴어요). 예전에 저장한 선택은 지워요. */
(function () {
  document.documentElement.dataset.theme = 'dark';
  try { localStorage.removeItem('hwa-theme'); } catch (e) {}
})();

/* ── 안내 묶음(.hw-rot): 정해진 시간마다 옆으로 넘어가요. 손으로 밀거나 아래 점을 눌러도 넘어가요 ── */
(function () {
  function setup(box) {
    var track = box.querySelector('.hw-rot-track'); if (!track) return;
    var slides = [].slice.call(track.children), n = slides.length, dots = box.querySelector('.hw-rot-dots');
    if (n < 2) { if (dots) dots.hidden = true; return; }
    var en = document.documentElement.lang === 'en';
    var still = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
    var every = Math.max(3000, +box.dataset.every || 5000), cur = 0, held = false, seen = true, btns = [];
    slides.forEach(function (s, i) {
      s.setAttribute('role', 'group'); s.setAttribute('aria-roledescription', 'slide');
      if (!dots) return;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'hw-rot-dot';
      b.setAttribute('aria-label', en ? 'Notice ' + (i + 1) + ' of ' + n : '안내 ' + (i + 1) + ' / ' + n);
      b.addEventListener('click', function () { go(i); });
      dots.appendChild(b); btns.push(b);
    });
    // 멈춤 버튼: 점 옆에 있어요. 누르면 자동 넘김이 멈추고, 다시 누르면 이어져요
    var paused = false, pb = null;
    if (dots && !still.matches) {
      pb = document.createElement('button'); pb.type = 'button'; pb.className = 'hw-rot-pause';
      pb.innerHTML = '<svg class="i-pause" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="7" y="6" width="3.4" height="12" rx="1.2"/><rect x="13.6" y="6" width="3.4" height="12" rx="1.2"/></svg><svg class="i-play" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8.5 6.2v11.6a.8.8 0 0 0 1.2.7l9.3-5.8a.8.8 0 0 0 0-1.4L9.7 5.5a.8.8 0 0 0-1.2.7z"/></svg>';
      var lab = function () { pb.setAttribute('aria-label', paused ? (en ? 'Resume auto-advance' : '자동 넘김 다시 켜기') : (en ? 'Pause auto-advance' : '자동 넘김 멈추기')); pb.setAttribute('aria-pressed', paused ? 'true' : 'false'); };
      pb.addEventListener('click', function () { paused = !paused; box.classList.toggle('is-paused', paused); lab(); });
      lab(); dots.appendChild(pb);
    }
    var moving = 0;
    function mark(i) {
      cur = i;
      slides.forEach(function (s, k) { if (k === i) s.removeAttribute('inert'); else s.setAttribute('inert', ''); });
      btns.forEach(function (b, k) { b.classList.toggle('on', k === i); if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    }
    function go(i) {
      i = (i + n) % n;
      var to = slides[i].offsetLeft - slides[0].offsetLeft;
      mark(i);
      if (still.matches) { track.scrollLeft = to; return; }
      // 브라우저 기본 넘김은 너무 빨라서, 0.9초에 걸쳐 천천히 밀어요
      var from = track.scrollLeft, t0 = performance.now(), id = ++moving;
      track.style.scrollSnapType = 'none';
      (function frame(now) {
        if (id !== moving) return;
        var t = Math.min(1, (now - t0) / 900), e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        track.scrollLeft = from + (to - from) * e;
        if (t < 1) requestAnimationFrame(frame); else { track.style.scrollSnapType = ''; moving = 0; }
      })(t0);
    }
    var st = 0;
    track.addEventListener('scroll', function () {
      clearTimeout(st); if (moving) return;
      st = setTimeout(function () { var w = track.clientWidth || 1, i = Math.round(track.scrollLeft / w); if (i !== cur && i >= 0 && i < n) mark(i); }, 120);
    }, { passive: true });
    track.addEventListener('touchstart', function () { if (moving) { moving = 0; track.style.scrollSnapType = ''; } }, { passive: true });
    ['pointerenter', 'focusin', 'touchstart'].forEach(function (t) { box.addEventListener(t, function () { held = true; }, { passive: true }); });
    box.addEventListener('pointerleave', function () { held = false; });
    box.addEventListener('focusout', function () { if (!box.contains(document.activeElement)) held = false; });
    box.addEventListener('touchend', function () { setTimeout(function () { held = false; }, every); }, { passive: true });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { seen = es[0].isIntersecting; }, { threshold: .3 }).observe(box);
    mark(0);
    setInterval(function () { if (paused || held || !seen || document.hidden || still.matches) return; go(cur + 1); }, every);
  }
  function init() { [].forEach.call(document.querySelectorAll('.hw-rot'), setup); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

/* 줄바꿈 가독성: 글은 이어서 흐르게 두되, 앞 문장이 줄을 절반 넘게 채웠고 다음 문장이 남은 자리에는 안 들어가지만
   한 줄에는 통째로 들어갈 때만, 그 문장을 새 줄에서 시작해요. (문장이 줄 끝에서 두세 단어만 걸치고 잘리는 걸 막아요)
   글쓰기·약관·관리 화면은 건드리지 않아요. */
(function () {
  if (/(admin|community|mypage|order|cart|login|signup|verify|privacy|terms|store-policy)\.html/.test(location.pathname)) return;
  var done = [];
  function split(el) {
    if (el.dataset.sn || el.closest('form, [contenteditable], [aria-hidden="true"], [data-nosent]')) return;
    if (el.querySelector('br, p, div, ul, ol, img, svg, button, input')) return;
    if (!/[.?!。]["'”’)]?\s+\S/.test(el.textContent)) return;          // 문장이 하나뿐이면 그대로
    var groups = [[]];
    Array.prototype.slice.call(el.childNodes).forEach(function (n) {
      if (n.nodeType !== 3) { groups[groups.length - 1].push(n); return; }
      var parts = n.nodeValue.split(/([.?!。]["'”’)]?\s+)/);          // [문장, 끝부호+공백, 문장, …]
      for (var i = 0; i < parts.length; i += 2) {
        var end = parts[i + 1] || '', txt = parts[i] + end.replace(/\s+$/, '');
        if (txt) groups[groups.length - 1].push(document.createTextNode(txt));
        if (end) groups.push([]);
      }
    });
    groups = groups.filter(function (g) { return g.length; });
    if (groups.length < 2) return;
    el.dataset.sn = '1';
    var frag = document.createDocumentFragment();
    groups.forEach(function (g, i) {
      var s = document.createElement('span'); s.className = 'sn';
      g.forEach(function (n) { s.appendChild(n); });
      if (i) frag.appendChild(document.createTextNode(' '));
      frag.appendChild(s);
    });
    el.textContent = ''; el.appendChild(frag);
    done.push(el);
  }
  function fit(el) {
    var sp = el.querySelectorAll(':scope > .sn'), i;
    for (i = 0; i < sp.length; i++) sp[i].classList.remove('sn-b');
    var box = el.getBoundingClientRect(), cs = getComputedStyle(el);
    var left = box.left + parseFloat(cs.paddingLeft), W = box.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    if (W < 40) return;
    for (i = 1; i < sp.length; i++) {
      var pr = sp[i - 1].getClientRects(); if (!pr.length) continue;
      var used = pr[pr.length - 1].right - left;                         // 앞 문장이 끝난 자리
      sp[i].classList.add('sn-m'); var w = sp[i].offsetWidth; sp[i].classList.remove('sn-m');   // 이 문장을 한 줄로 썼을 때 너비
      if (used / W >= 0.5 && w > W - used - 4 && w <= W) sp[i].classList.add('sn-b');
    }
  }
  function run() { document.querySelectorAll('main p, main dd').forEach(split); done.forEach(fit); }
  var t; function again() { clearTimeout(t); t = setTimeout(function () { done.forEach(fit); }, 150); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
  window.addEventListener('resize', again);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(again);
})();

/* ── 장바구니 아이콘: 상단 오른쪽, 언어 선택 앞에 둬요.
   스토어 쪽 페이지에서는 늘 보이고, 다른 페이지에서는 담은 작품이 있을 때만 보여요.
   개수는 이 브라우저에 저장된 장바구니(hwa-cart)에서 세요. ── */
(function () {
  var right = document.querySelector('#hwa-nav .nav-right');
  if (!right || document.getElementById('nav-cart')) return;
  var storeSide = /(store|store-about|store-policy|cart|order)\.html$/.test(location.pathname);
  var label = window.hwaL ? window.hwaL('장바구니', 'Cart') : '장바구니';
  var a = document.createElement('a');
  a.className = 'nav-cart'; a.id = 'nav-cart'; a.href = 'cart.html';
  a.setAttribute('aria-label', label); a.title = label;
  if (/cart\.html$/.test(location.pathname)) a.setAttribute('aria-current', 'page');
  a.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4h2l2.2 10.5a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.2L20.5 8H6.2"/><circle cx="9.5" cy="19.5" r="1.2"/><circle cx="17" cy="19.5" r="1.2"/></svg><b class="nav-cart-n" data-cart-n hidden></b>';
  var lang = right.querySelector('.lang-sel');
  right.insertBefore(a, lang || right.firstChild);
  var n = a.querySelector('.nav-cart-n');
  function count() {
    var c = 0;
    try { var o = JSON.parse(localStorage.getItem('hwa-cart') || '{}') || {}; Object.keys(o).forEach(function (k) { c += Number(o[k]) || 0; }); } catch (e) {}
    n.textContent = c || ''; n.hidden = !c;
    a.hidden = !storeSide && !c;
    a.setAttribute('aria-label', c ? label + ' ' + c : label);
  }
  count();
  addEventListener('storage', function (e) { if (e.key === 'hwa-cart') count(); });
  addEventListener('pageshow', count);
  window.hwaCartIcon = count;
})();
