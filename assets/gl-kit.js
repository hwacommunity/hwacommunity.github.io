/* 화커뮤니티 3D 그래픽 도구: WebGL 셰이더를 캔버스에 올려요.
   - 화면 밖이면 멈추고, '동작 줄이기' 설정이면 한 장만 그려요.
   - WebGL을 못 쓰는 기기에선 null을 돌려주니, 캔버스 안에 넣어 둔 대체 이미지가 보여요.
   사용: hwaGL.mount(canvas, { frag, uniforms: { uTilt: 0.3, uColor: [r,g,b] } }) → { set, uniforms, stop } */
(function () {
  var VERT = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }';
  var HEAD = 'precision highp float;\nuniform vec2 uRes;\nuniform float uTime;\nuniform vec2 uPointer;\n';

  function compile(gl, type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { var log = gl.getShaderInfoLog(s); gl.deleteShader(s); throw new Error('shader: ' + log); }
    return s;
  }

  function mount(canvas, opt) {
    var gl = null;
    try { gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true }); } catch (e) {}
    if (!gl) return null;
    var prog = gl.createProgram();
    try {
      gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, HEAD + opt.frag));
    } catch (e) { console.warn(e.message); return null; }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(prog)); return null; }
    gl.useProgram(prog);
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    var U = Object.assign({}, opt.uniforms || {}), locs = {};
    // 사진 올리기: opt.textures = { uImg: '주소' } → 셰이더에서 sampler2D uImg, vec2 uImgRes 로 써요. 다 받기 전에는 그리지 않아요
    var texNames = Object.keys(opt.textures || {}), pending = texNames.length, shown = false;
    texNames.forEach(function (name, i) {
      var im = new Image();
      im.onload = function () {
        if (dead) return;
        var tx = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tx);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.uniform1i(L(name), i); gl.uniform2f(L(name + 'Res'), im.naturalWidth, im.naturalHeight);
        pending--; kick();
      };
      im.onerror = function () { stop(); };
      im.src = opt.textures[name];
    });
    function L(n) { return n in locs ? locs[n] : (locs[n] = gl.getUniformLocation(prog, n)); }
    var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var maxDpr = opt.maxDpr || 2, pointer = [0, 0], seen = true, raf = 0, dead = false, started = false, t0 = performance.now();
    function stop() { dead = true; var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }

    function size() {
      var d = Math.min(window.devicePixelRatio || 1, maxDpr), r = canvas.getBoundingClientRect();
      var w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    }
    function draw(now) {
      raf = 0; if (dead) return;
      if (pending) return;
      if (started && !canvas.isConnected) { stop(); return; }   // 화면에서 빠지면 그리기를 끝내고 자리를 돌려줘요
      started = true;
      size();
      var t = opt.time != null ? opt.time : (still ? (opt.stillTime || 0) : (now - t0) / 1000);
      gl.uniform2f(L('uRes'), canvas.width, canvas.height);
      gl.uniform1f(L('uTime'), t);
      gl.uniform2f(L('uPointer'), pointer[0], pointer[1]);
      for (var k in U) {
        var v = U[k], l = L(k); if (!l) continue;
        if (typeof v === 'number') gl.uniform1f(l, v);
        else if (v.length === 2) gl.uniform2fv(l, v); else if (v.length === 3) gl.uniform3fv(l, v); else if (v.length === 4) gl.uniform4fv(l, v);
      }
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!shown) { shown = true; if (opt.onReady) opt.onReady(); }
      if (!still && seen && opt.time == null) raf = requestAnimationFrame(draw);
    }
    function kick() { if (!raf && !dead) raf = requestAnimationFrame(draw); }

    if (window.IntersectionObserver) new IntersectionObserver(function (es) { seen = es[0].isIntersecting; if (seen) kick(); }).observe(canvas);
    if (window.ResizeObserver) new ResizeObserver(kick).observe(canvas);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) kick(); });
    if (!still) canvas.addEventListener('pointermove', function (e) {
      var r = canvas.getBoundingClientRect();
      pointer = [((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2];
    });
    canvas.addEventListener('pointerleave', function () { pointer = [0, 0]; });
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); dead = true; });
    kick();
    return {
      uniforms: U,
      set: function (k, v) { U[k] = v; kick(); },
      time: function (t) { opt.time = t; kick(); },   // 특정 시점 한 장(확인·캡처용). null이면 다시 흘러가요
      stop: stop
    };
  }

  /* 조절판: 숫자는 슬라이더, 색은 색상 고르기. '값 복사'로 지금 값을 그대로 가져갈 수 있어요.
     spec: [{ key:'uTilt', label:'기울기', min:0, max:1, step:0.01 }, { key:'uColor', label:'색', color:true }] */
  function hex(c) { return '#' + c.map(function (x) { return ('0' + Math.round(Math.max(0, Math.min(1, x)) * 255).toString(16)).slice(-2); }).join(''); }
  function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16) / 255; }); }
  function panel(el, g, spec) {
    spec.forEach(function (s) {
      var row = document.createElement('label'); row.className = 'gl-row';
      var name = document.createElement('span'); name.textContent = s.label || s.key;
      var inp = document.createElement('input'), out = document.createElement('output');
      if (s.color) { inp.type = 'color'; inp.value = hex(g.uniforms[s.key]); out.textContent = inp.value; }
      else { inp.type = 'range'; inp.min = s.min; inp.max = s.max; inp.step = s.step || 0.01; inp.value = g.uniforms[s.key]; out.textContent = (+inp.value).toFixed(2); }
      inp.addEventListener('input', function () {
        if (s.color) { g.set(s.key, rgb(inp.value)); out.textContent = inp.value; }
        else { g.set(s.key, +inp.value); out.textContent = (+inp.value).toFixed(2); }
      });
      row.appendChild(name); row.appendChild(inp); row.appendChild(out); el.appendChild(row);
    });
    var b = document.createElement('button'); b.type = 'button'; b.className = 'gl-copy'; b.textContent = '값 복사';
    b.addEventListener('click', function () {
      var o = {}; for (var k in g.uniforms) { var v = g.uniforms[k]; o[k] = typeof v === 'number' ? +v.toFixed(3) : Array.prototype.map.call(v, function (x) { return +x.toFixed(3); }); }
      var txt = JSON.stringify(o);
      (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { b.textContent = '복사했어요'; }, function () { window.prompt('값', txt); });
      setTimeout(function () { b.textContent = '값 복사'; }, 1500);
    });
    el.appendChild(b);
  }

  window.hwaGL = { mount: mount, panel: panel };
})();
