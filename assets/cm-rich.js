/* 커뮤니티 글 꾸미기: 제목(H1·H2·H3), 굵게·기울임·밑줄·취소선, 글자 색, 번호·점 목록, 문단 사이 사진.
   - 편집은 contenteditable로 하고, 저장할 때는 HTML을 그대로 두지 않고 정해진 모양의 JSON으로 바꿔요.
   - 보여 줄 때는 그 JSON을 이 파일의 render()가 직접 HTML로 만들어요(글자는 모두 이스케이프, 색은 정해진 것만).
   그래서 다른 사람이 쓴 글에 스크립트나 이상한 스타일이 섞여 들어올 수 없어요. */
(function () {
  'use strict';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var L = function (ko, en) { return window.hwaLang === 'en' ? en : ko; };

  /* 글자 색: 키로만 저장해요 */
  var COLORS = [
    ['', '기본', 'Default', '#222222'],
    ['green', '초록', 'Green', '#5C792A'],
    ['red', '빨강', 'Red', '#C8372D'],
    ['blue', '파랑', 'Blue', '#2D6BC8'],
    ['orange', '주황', 'Orange', '#C76A16'],
    ['gray', '회색', 'Gray', '#6A6A6A']
  ];
  var HEX = {}; COLORS.forEach(function (c) { if (c[0]) HEX[c[0]] = c[3]; });
  function rgb(h) { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  function colorKey(css) {
    if (!css) return '';
    var m = String(css).trim().toLowerCase(), v;
    if (m[0] === '#') { if (m.length === 4) m = '#' + m[1] + m[1] + m[2] + m[2] + m[3] + m[3]; v = rgb(m); }
    else { var r = m.match(/\d+(\.\d+)?/g); if (!r || r.length < 3) return ''; v = [+r[0], +r[1], +r[2]]; }
    var best = '', bd = 1e9;
    COLORS.forEach(function (c) { var w = rgb(c[3]), d = Math.pow(w[0] - v[0], 2) + Math.pow(w[1] - v[1], 2) + Math.pow(w[2] - v[2], 2); if (d < bd) { bd = d; best = c[0]; } });
    return best;
  }

  /* ── 편집기 DOM → 블록 ── */
  var BLOCK = /^(P|DIV|H1|H2|H3|H4|H5|H6|UL|OL|LI|FIGURE|BLOCKQUOTE|PRE|SECTION|ARTICLE)$/;
  function runsOf(node, st, out) {
    st = st || {}; out = out || [];
    node.childNodes.forEach(function (n) {
      if (n.nodeType === 3) { var t = n.nodeValue.replace(/ /g, ' ').replace(/[\r\n]+/g, ' '); if (t) push(out, t, st); return; }
      if (n.nodeType !== 1) return;
      var tag = n.tagName;
      if (tag === 'BR') { push(out, '\n', {}); return; }
      if (tag === 'FIGURE' || tag === 'IMG' || tag === 'UL' || tag === 'OL') return;
      var s = { b: st.b, i: st.i, u: st.u, s: st.s, c: st.c };
      if (tag === 'B' || tag === 'STRONG') s.b = 1;
      if (tag === 'I' || tag === 'EM') s.i = 1;
      if (tag === 'U') s.u = 1;
      if (tag === 'S' || tag === 'STRIKE' || tag === 'DEL') s.s = 1;
      if (tag === 'FONT' && n.getAttribute('color')) s.c = colorKey(n.getAttribute('color'));
      var sty = n.style;
      if (sty) {
        if (sty.fontWeight && (sty.fontWeight === 'bold' || +sty.fontWeight >= 600)) s.b = 1;
        if (sty.fontStyle === 'italic') s.i = 1;
        var td = (sty.textDecorationLine || sty.textDecoration || '');
        if (td.indexOf('underline') >= 0) s.u = 1;
        if (td.indexOf('line-through') >= 0) s.s = 1;
        if (sty.color) s.c = colorKey(sty.color);
      }
      if (BLOCK.test(tag) && out.length && out[out.length - 1].x.slice(-1) !== '\n') push(out, '\n', {});
      runsOf(n, s, out);
    });
    return out;
  }
  function push(out, x, st) {
    var r = { x: x }; if (st.b) r.b = 1; if (st.i) r.i = 1; if (st.u) r.u = 1; if (st.s) r.s = 1; if (st.c) r.c = st.c;
    var p = out[out.length - 1];
    if (p && p.b === r.b && p.i === r.i && p.u === r.u && p.s === r.s && p.c === r.c) p.x += x; else out.push(r);
  }
  function tidy(runs) {
    // 앞뒤 줄바꿈과 빈 조각을 정리해요
    while (runs.length && /^\n*$/.test(runs[runs.length - 1].x)) runs.pop();
    while (runs.length && /^\n*$/.test(runs[0].x)) runs.shift();
    if (runs.length) { runs[runs.length - 1].x = runs[runs.length - 1].x.replace(/\n+$/, ''); runs[0].x = runs[0].x.replace(/^\n+/, ''); }
    return runs.filter(function (r) { return r.x; });
  }
  var txt = function (runs) { return runs.map(function (r) { return r.x; }).join(''); };

  /* 편집기 → { doc, images, text }  (images는 글에 들어간 순서대로, 블록은 화면 순서 그대로) */
  var HAS_BLOCK = 'p,div,h1,h2,h3,h4,h5,h6,ul,ol,li,figure,img,blockquote,pre,section,article';
  function serialize(ed) {
    var doc = [], images = [], loose = [];
    function flush(kind) {
      if (!loose.length) return;
      var w = document.createElement('div'); loose.forEach(function (n) { w.appendChild(n.cloneNode(true)); }); loose = [];
      var r = tidy(runsOf(w)); if (r.length) doc.push({ t: kind, r: r });
    }
    function addImg(el) {
      var img = el.tagName === 'IMG' ? el : el.querySelector('img'), src = img && img.getAttribute('src');
      if (src && okImg(src) && images.length < MAX_IMG) { doc.push({ t: 'img', i: images.length }); images.push(src); }
    }
    function list(el) {
      var items = [];
      (function walkLi(l) {
        Array.prototype.forEach.call(l.children, function (li) {
          if (li.tagName !== 'LI') return;
          var c = li.cloneNode(true); c.querySelectorAll('ul,ol,figure,img').forEach(function (x) { x.remove(); });
          var r = tidy(runsOf(c)); if (r.length) items.push(r);
          li.querySelectorAll(':scope > ul, :scope > ol').forEach(walkLi);
        });
      })(el);
      if (items.length) doc.push({ t: el.tagName === 'OL' ? 'ol' : 'ul', items: items });
      el.querySelectorAll('figure, img').forEach(addImg);
    }
    function walk(parent, kind) {
      parent.childNodes.forEach(function (n) {
        if (n.nodeType === 3) { if (n.nodeValue.replace(/ /g, ' ').trim() || loose.length) loose.push(n); return; }
        if (n.nodeType !== 1) return;
        var tag = n.tagName;
        if (tag !== 'IMG' && !BLOCK.test(tag)) {
          if (n.querySelector && n.querySelector(HAS_BLOCK)) { flush(kind); walk(n, kind); } else loose.push(n);
          return;
        }
        flush(kind);
        if (tag === 'FIGURE' || tag === 'IMG') { addImg(n); return; }
        if (tag === 'UL' || tag === 'OL') { list(n); return; }
        var k = /^H[1-3]$/.test(tag) ? tag.toLowerCase() : 'p';
        if (n.querySelector(HAS_BLOCK)) walk(n, k);
        else { var r = tidy(runsOf(n)); if (r.length) doc.push({ t: k, r: r }); }
      });
      flush(kind);
    }
    walk(ed, 'p');
    return { doc: doc, images: images, text: plain(doc) };
  }
  function plain(doc) {
    var out = [];
    doc.forEach(function (b) {
      if (b.t === 'img') return;
      if (b.items) b.items.forEach(function (it, k) { out.push((b.t === 'ol' ? (k + 1) + '. ' : '• ') + txt(it)); });
      else out.push(txt(b.r));
    });
    return out.join('\n').trim();
  }

  /* ── 블록 → HTML (보기·편집 공용) ── */
  function runsHTML(runs) {
    return (runs || []).map(function (r) {
      if (!r || typeof r.x !== 'string') return '';
      var h = esc(r.x).replace(/\n/g, '<br>');
      if (r.s) h = '<s>' + h + '</s>';
      if (r.u) h = '<u>' + h + '</u>';
      if (r.i) h = '<em>' + h + '</em>';
      if (r.b) h = '<strong>' + h + '</strong>';
      if (r.c && HEX[r.c]) h = '<span class="rt-c-' + r.c + '" style="color:' + HEX[r.c] + '">' + h + '</span>';
      return h;
    }).join('');
  }
  function okImg(s) { return typeof s === 'string' && /^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(s); }
  function toHTML(doc, images, opt) {
    opt = opt || {};
    return (doc || []).map(function (b) {
      if (!b || typeof b !== 'object') return '';
      if (b.t === 'img') {
        var src = images && images[b.i]; if (!okImg(src)) return '';
        return opt.edit
          ? '<figure class="rt-img" contenteditable="false"><img src="' + src + '" alt=""><button type="button" class="rt-img-x" data-rt-x>' + esc(L('사진 빼기', 'Remove photo')) + '</button></figure>'
          : '<figure class="rt-img"><img src="' + src + '" alt="' + esc(L('글쓴이가 올린 사진', 'Photo shared by the writer')) + '" loading="lazy" decoding="async"></figure>';
      }
      if ((b.t === 'ul' || b.t === 'ol') && Array.isArray(b.items)) return '<' + b.t + '>' + b.items.map(function (it) { return '<li>' + runsHTML(it) + '</li>'; }).join('') + '</' + b.t + '>';
      var tag = /^(h1|h2|h3)$/.test(b.t) ? b.t : 'p';
      return '<' + tag + '>' + (runsHTML(b.r) || (opt.edit ? '<br>' : '')) + '</' + tag + '>';
    }).join('');
  }
  function parse(s) { try { var d = JSON.parse(s); return Array.isArray(d) ? d : null; } catch (e) { return null; } }

  /* 보기용: 글 하나를 HTML로 (꾸밈 없는 예전 글은 줄바꿈만 살려요) */
  function render(p, skipFirst) {
    var doc = p.rich ? parse(p.rich) : null;
    var images = Array.isArray(p.images) ? p.images : [];
    if (!doc) {
      var body = String(p.body || '');
      if (skipFirst) { var nl = body.indexOf('\n'); body = nl < 0 ? '' : body.slice(nl + 1); }
      return (body.trim() ? '<p>' + esc(body.trim()).replace(/\n/g, '<br>') + '</p>' : '') + (okImg(p.image) ? toHTML([{ t: 'img', i: 0 }], [p.image]) : '');
    }
    if (skipFirst) {
      var k = doc.findIndex(function (b) { return b && b.r; });
      if (k >= 0) {
        var first = doc[k].r, all = txt(first), cut = all.indexOf('\n');
        doc = doc.slice();
        if (cut < 0) doc.splice(k, 1);
        else { var left = cut + 1, rest = []; first.forEach(function (r) { if (left >= r.x.length) { left -= r.x.length; return; } var c = Object.assign({}, r); c.x = r.x.slice(left); left = 0; rest.push(c); }); doc[k] = { t: doc[k].t, r: tidy(rest) }; }
      }
    }
    return toHTML(doc, images);
  }
  function firstImage(p) {
    if (Array.isArray(p.images)) { for (var i = 0; i < p.images.length; i++) if (okImg(p.images[i])) return p.images[i]; }
    return okImg(p.image) ? p.image : '';
  }

  /* ── 편집기 ── */
  var MAX_IMG = 4;
  function Editor(o) {
    var ed = o.el, bar = o.toolbar, onChange = o.onChange || function () {};
    try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) {}
    function toggleList(type) {
      ed.focus(); var bl = block(); if (!bl) return;
      var T = type === 'ol' ? 'OL' : 'UL', caret;
      if (bl.tagName === 'UL' || bl.tagName === 'OL') {
        if (bl.tagName === T) { // 목록 풀기: 항목마다 문단으로
          var frag = document.createDocumentFragment();
          Array.prototype.slice.call(bl.children).forEach(function (li) { var p = document.createElement('p'); while (li.firstChild) p.appendChild(li.firstChild); if (!p.firstChild) p.innerHTML = '<br>'; frag.appendChild(p); caret = caret || p; });
          bl.parentNode.replaceChild(frag, bl);
        } else { var nl = document.createElement(T); while (bl.firstChild) nl.appendChild(bl.firstChild); bl.parentNode.replaceChild(nl, bl); caret = nl.lastElementChild; }
      } else if (bl.tagName !== 'FIGURE') {
        var l = document.createElement(T), li = document.createElement('li');
        while (bl.firstChild) li.appendChild(bl.firstChild); if (!li.textContent && !li.querySelector('br')) li.innerHTML = '<br>';
        l.appendChild(li); bl.parentNode.replaceChild(l, bl); caret = li;
      }
      if (caret) { var r = document.createRange(); r.selectNodeContents(caret); r.collapse(false); var s = getSelection(); s.removeAllRanges(); s.addRange(r); keep(); }
      normalize(); changed();
    }
    function exec(cmd, val) { ed.focus(); try { document.execCommand('styleWithCSS', false, false); } catch (e) {} document.execCommand(cmd, false, val == null ? null : val); normalize(); changed(); }
    function changed() { syncBar(); onChange(); }
    function normalize() {
      // 맨 위에 맨글자나 div가 생기면 문단으로 감싸요
      Array.prototype.slice.call(ed.childNodes).forEach(function (n) {
        if (n.nodeType === 3 && n.nodeValue.trim()) { var p = document.createElement('p'); ed.insertBefore(p, n); p.appendChild(n); }
        else if (n.nodeType === 1 && n.tagName === 'DIV') { var q = document.createElement('p'); while (n.firstChild) q.appendChild(n.firstChild); ed.replaceChild(q, n); }
      });
      if (!ed.firstElementChild) ed.innerHTML = '<p><br></p>';
      ed.classList.toggle('is-empty', !ed.textContent.trim() && !ed.querySelector('figure'));
    }
    function block() {
      var s = getSelection(); if (!s.rangeCount) return null;
      var n = s.getRangeAt(0).startContainer; if (!ed.contains(n)) return null;
      while (n && n.parentNode !== ed) n = n.parentNode;
      return n && n.nodeType === 1 ? n : null;
    }
    function syncBar() {
      if (!bar) return;
      var inEd = ed.contains((getSelection().anchorNode) || null);
      var fb = ''; try { fb = String(document.queryCommandValue('formatBlock') || '').toLowerCase().replace(/[<>]/g, ''); } catch (e) {}
      bar.querySelectorAll('[data-rt-block]').forEach(function (b) { var on = inEd && (b.dataset.rtBlock === fb || (b.dataset.rtBlock === 'p' && !/^h[1-3]$/.test(fb))); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      var bk = inEd && block(); var lt = bk && (bk.tagName === 'OL' ? 'insertOrderedList' : bk.tagName === 'UL' ? 'insertUnorderedList' : '');
      bar.querySelectorAll('[data-rt-cmd]').forEach(function (b) { var c = b.dataset.rtCmd, on = false; if (/List$/.test(c)) on = lt === c; else { try { on = inEd && document.queryCommandState(c); } catch (e) {} } b.classList.toggle('on', !!on); b.setAttribute('aria-pressed', !!on); });
    }
    var saved = null;
    function keep() { var s = getSelection(); if (s.rangeCount && ed.contains(s.anchorNode)) saved = s.getRangeAt(0).cloneRange(); }
    function restore() { ed.focus(); if (saved) { var s = getSelection(); s.removeAllRanges(); s.addRange(saved); } }

    if (bar) {
      bar.addEventListener('mousedown', function (e) { if (e.target.closest('button')) e.preventDefault(); });
      bar.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (b.dataset.rtBlock) { restore(); exec('formatBlock', '<' + b.dataset.rtBlock + '>'); return; }
        if (b.dataset.rtCmd === 'insertOrderedList' || b.dataset.rtCmd === 'insertUnorderedList') { restore(); toggleList(b.dataset.rtCmd === 'insertOrderedList' ? 'ol' : 'ul'); return; }
        if (b.dataset.rtCmd) { restore(); exec(b.dataset.rtCmd); return; }
        if (b.hasAttribute('data-rt-colors')) { var pop = bar.querySelector('.rt-pop'); var open = pop.hidden; pop.hidden = !open; b.setAttribute('aria-expanded', open); if (open) { var rc = b.getBoundingClientRect(); pop.style.top = (rc.bottom + 6) + 'px'; pop.style.left = Math.max(8, Math.min(rc.left - 8, innerWidth - pop.offsetWidth - 8)) + 'px'; } return; }
        if (b.dataset.rtColor != null) {
          restore(); var k = b.dataset.rtColor;
          if (!k) exec('removeFormat'); else exec('foreColor', HEX[k]);
          var sw = bar.querySelector('[data-rt-colors] i'); if (sw) sw.style.background = k ? HEX[k] : '';
          bar.querySelector('.rt-pop').hidden = true; bar.querySelector('[data-rt-colors]').setAttribute('aria-expanded', 'false');
        }
      });
      document.addEventListener('click', function (e) { var pop = bar.querySelector('.rt-pop'); if (pop && !pop.hidden && !e.target.closest('.rt-color')) { pop.hidden = true; bar.querySelector('[data-rt-colors]').setAttribute('aria-expanded', 'false'); } });
    }
    ed.addEventListener('keyup', function () { keep(); syncBar(); });
    ed.addEventListener('mouseup', function () { keep(); syncBar(); });
    document.addEventListener('selectionchange', function () { if (ed.contains(getSelection().anchorNode)) { keep(); syncBar(); } });
    ed.addEventListener('input', function (e) {
      // 줄 처음에 "1. ", "- ", "* "를 쓰면 목록으로 바꿔요
      if (e.inputType === 'insertText' && e.data === ' ') {
        var bl = block();
        if (bl && bl.tagName === 'P') {
          var t = bl.textContent.replace(/ /g, ' ');
          var m = t.match(/^(1\.|[-*]) $/);
          if (m) { bl.innerHTML = '<br>'; toggleList(m[1] === '1.' ? 'ol' : 'ul'); return; }
        }
      }
      normalize(); changed();
    });
    ed.addEventListener('paste', function (e) {
      // 다른 곳의 서식·스크립트가 들어오지 않게 글자만 붙여 넣어요
      e.preventDefault();
      var t = (e.clipboardData || window.clipboardData).getData('text/plain'); if (!t) return;
      document.execCommand('insertText', false, t); normalize(); changed();
    });
    ed.addEventListener('drop', function (e) { e.preventDefault(); });
    ed.addEventListener('click', function (e) {
      var x = e.target.closest('[data-rt-x]'); if (!x) return;
      var f = x.closest('figure'); var next = f.nextElementSibling; f.remove();
      if (next && next.tagName === 'P' && !next.textContent.trim() && !next.querySelector('figure') && next.previousElementSibling && next.previousElementSibling.tagName === 'P' && !next.previousElementSibling.textContent.trim()) next.remove();
      normalize(); changed();
    });
    ed.addEventListener('keydown', function (e) {
      // 사진 바로 뒤 빈 문단에서 지우기를 누르면 사진을 지워요(확인 대신 사진 빼기 버튼과 같은 동작)
      if (e.key === 'Backspace') {
        var bl = block(); var s = getSelection();
        if (bl && bl.tagName === 'P' && !bl.textContent && s.isCollapsed && bl.previousElementSibling && bl.previousElementSibling.tagName === 'FIGURE') { e.preventDefault(); bl.previousElementSibling.remove(); normalize(); changed(); }
      }
    });

    function insertImage(src) {
      if (ed.querySelectorAll('figure').length >= MAX_IMG) return false;
      restore();
      var bl = block() || ed.lastElementChild;
      var fig = document.createElement('div'); fig.innerHTML = toHTML([{ t: 'img', i: 0 }], [src], { edit: true }); fig = fig.firstChild;
      var after = document.createElement('p'); after.innerHTML = '<br>';
      if (bl && bl.tagName === 'P' && !bl.textContent.trim() && !bl.querySelector('figure')) { ed.replaceChild(fig, bl); }
      else if (bl) { ed.insertBefore(fig, bl.nextSibling); }
      else ed.appendChild(fig);
      if (!fig.nextElementSibling || fig.nextElementSibling.tagName === 'FIGURE') ed.insertBefore(after, fig.nextSibling); else after = fig.nextElementSibling;
      var r = document.createRange(); r.setStart(after, 0); r.collapse(true); var s = getSelection(); s.removeAllRanges(); s.addRange(r); saved = r.cloneRange();
      normalize(); changed();
      return true;
    }
    function set(doc, images) { ed.innerHTML = toHTML(doc || [], images || [], { edit: true }); normalize(); syncBar(); }
    function clear() { ed.innerHTML = '<p><br></p>'; normalize(); syncBar(); }
    function focusEnd() { ed.focus(); var r = document.createRange(); r.selectNodeContents(ed.lastElementChild || ed); r.collapse(false); var s = getSelection(); s.removeAllRanges(); s.addRange(r); keep(); }
    normalize();
    return { insertImage: insertImage, value: function () { return serialize(ed); }, set: set, clear: clear, focusEnd: focusEnd, imageCount: function () { return ed.querySelectorAll('figure').length; }, MAX_IMG: MAX_IMG };
  }

  window.hwaRich = { Editor: Editor, render: render, firstImage: firstImage, COLORS: COLORS, parse: parse, MAX_IMG: 4 };
})();
