/* 본인 확인 입력 — 실명, 휴대폰번호(필수, 문자 인증은 SMS_VERIFY로 켜요), 비상연락처·지역(선택), 안전 알림(선택, 민감정보 별도 동의), 동의
   회원가입 4단계와 verify.html(기존 회원)이 함께 써요.
   const vf = hwaVerify(box); await vf.load(); const ok = await vf.submit(); */
(function () {
  var CONSENT_VER = '2026-12-15';
  // 문자 인증: Firebase를 종량제(Blaze) 요금제로 바꾼 뒤 true로 켜요. 꺼져 있으면 번호를 적기만 하면 저장돼요.
  var SMS_VERIFY = false;
  function L(ko, en) { return window.hwaL ? window.hwaL(ko, en) : ko; }
  function digits(v) { return String(v || '').replace(/\D/g, ''); }
  function fmt(d) { d = digits(d); if (d.indexOf('82') === 0) d = '0' + d.slice(2); return d.length === 11 ? d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7) : d.length === 10 ? d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6) : d; }
  function e164(d) { d = digits(d); return /^01[016789]\d{7,8}$/.test(d) ? '+82' + d.slice(1) : ''; }

  var HTML =
    '<div class="form-group"><label for="vf-name">실명</label><input type="text" id="vf-name" maxlength="20" autocomplete="name" placeholder="홍길동"><p class="form-hint">다른 회원에게는 보이지 않아요. 운영진만 안전을 위해 확인해요.</p><p class="error-msg" id="vf-name-err"></p></div>' +
    '<div class="form-group"><label for="vf-phone">휴대폰번호</label><div class="vf-row"><input type="tel" id="vf-phone" inputmode="numeric" autocomplete="tel" maxlength="13" placeholder="010-0000-0000"><button type="button" class="vf-btn" id="vf-send">인증번호 받기</button></div><p class="vf-ok" id="vf-ok" hidden></p><p class="form-hint" id="vf-phone-hint" hidden>위급할 때나 모임 안내로 연락할 번호예요. 다른 회원에게는 보이지 않아요.</p><p class="error-msg" id="vf-phone-err"></p></div>' +
    '<div class="form-group vf-code" id="vf-code-g" hidden><label for="vf-code">인증번호</label><div class="vf-row"><input type="text" id="vf-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6자리 숫자"><button type="button" class="vf-btn" id="vf-check">확인</button></div><p class="form-hint" id="vf-code-hint">문자로 받은 6자리를 입력해 주세요.</p><p class="error-msg" id="vf-code-err"></p></div>' +
    '<details class="vf-opt" id="vf-opt"><summary>비상연락처 · 사는 지역 <span>(선택)</span></summary>' +
      '<div class="vf-two"><div class="form-group"><label for="vf-em-name">비상연락처 이름</label><input type="text" id="vf-em-name" maxlength="20" placeholder="예: 김보호"></div>' +
      '<div class="form-group"><label for="vf-em-rel">관계</label><input type="text" id="vf-em-rel" maxlength="20" placeholder="예: 어머니, 친구"></div></div>' +
      '<div class="form-group"><label for="vf-em-phone">비상연락처 번호</label><input type="tel" id="vf-em-phone" inputmode="numeric" maxlength="13" placeholder="010-0000-0000"><p class="form-hint">위급한 상황에서만 연락할 분을 적어 주세요. 다른 회원에게는 보이지 않고, 지정된 관리자만 확인해요.</p>' +
        '<label class="vf-chk"><input type="checkbox" id="vf-em-ok"><span>이분께 비상연락처로 적는다는 걸 알리고 동의를 받았어요</span></label><p class="error-msg" id="vf-em-phone-err"></p></div>' +
      '<div class="form-group"><label for="vf-region">사는 지역 (시·구까지만)</label><input type="text" id="vf-region" maxlength="30" placeholder="예: 안산시 단원구"><p class="form-hint">가까운 오프라인 모임을 안내할 때 써요. 자세한 주소는 받지 않아요.</p><p class="error-msg" id="vf-region-err"></p></div>' +
    '</details>' +
    '<div class="vf-agree">' +
      '<label class="vf-chk"><input type="checkbox" id="vf-a14"><span><b>[필수]</b> 만 14세 이상이에요</span></label>' +
      '<label class="vf-chk"><input type="checkbox" id="vf-a1"><span><b>[필수]</b> 본인 확인 정보 수집·이용에 동의해요</span></label>' +
      '<details class="vf-terms"><summary>자세히 보기</summary><dl>' +
        '<div><dt>항목</dt><dd>실명, 휴대폰번호</dd></div>' +
        '<div><dt>목적</dt><dd>회원 본인 확인과 악용 방지, 위기 상황이나 오프라인 모임에서 연락</dd></div>' +
        '<div><dt>보유 기간</dt><dd>탈퇴할 때까지</dd></div>' +
        '<div><dt>거부할 권리</dt><dd>동의하지 않을 수 있어요. 동의하지 않으면 가입할 수 없지만, 사이트의 다른 내용은 볼 수 있어요.</dd></div></dl>' +
        '<p>입력한 정보는 Google LLC(Firebase)의 국외 서버에 보관돼요. 자세한 내용은 <a href="privacy.html#privacy" target="_blank" rel="noopener">개인정보 처리방침</a>에서 볼 수 있어요.</p></details>' +
      '<label class="vf-chk"><input type="checkbox" id="vf-a2"><span><b>[선택]</b> 비상연락처·사는 지역 수집·이용에 동의해요</span></label>' +
      '<details class="vf-terms"><summary>자세히 보기</summary><dl>' +
        '<div><dt>항목</dt><dd>비상연락처(이름·관계·번호), 사는 지역(시·구)</dd></div>' +
        '<div><dt>목적</dt><dd>생명이 위급할 때 연락, 가까운 오프라인 모임 안내</dd></div>' +
        '<div><dt>보유 기간</dt><dd>탈퇴하거나 직접 지울 때까지</dd></div>' +
        '<div><dt>거부할 권리</dt><dd>동의하지 않아도 가입과 커뮤니티 이용에 아무 제한이 없어요.</dd></div></dl></details>' +
      '<label class="vf-chk"><input type="checkbox" id="vf-a3"><span><b>[선택]</b> 안전 알림(민감정보) 수집·이용에 동의해요</span></label>' +
      '<details class="vf-terms"><summary>자세히 보기</summary><dl>' +
        '<div><dt>항목</dt><dd>위기 표현(자살·자해 등)이 들어간 글·댓글의 위치, 감지된 표현, 작성 시각</dd></div>' +
        '<div><dt>목적</dt><dd>위기 상황을 확인하고, 필요하면 연락하거나 도움 기관으로 연결</dd></div>' +
        '<div><dt>보유 기간</dt><dd>처리를 마친 뒤 1년 안에 파기, 동의를 철회하거나 탈퇴하면 지체 없이 파기</dd></div>' +
        '<div><dt>거부할 권리</dt><dd>동의하지 않아도 가입과 커뮤니티 이용에 제한이 없어요. 다만 운영진이 위기 신호를 확인하고 먼저 연락드리기는 어려워요.</dd></div></dl>' +
        '<p>이 정보는 건강에 관한 정보라서 다른 동의와 따로 받아요. 마이페이지의 본인 확인 정보에서 언제든 철회할 수 있어요.</p></details>' +
      '<p class="error-msg" id="vf-agree-err"></p>' +
    '</div>' +
    '<div id="vf-recap"></div><p class="vf-note">위기 표현이 담긴 글이나 댓글을 쓰면 도움받을 수 있는 연락처를 바로 안내해 드려요. 안전 알림에 동의하면 운영진도 그 글을 확인하고, 생명이 위급하다고 판단되면 적어 주신 비상연락처로 연락하거나 112·119에 알릴 수 있어요.</p>';

  window.hwaVerify = function (box) {
    box.classList.add('vf'); box.innerHTML = HTML;
    var $ = function (id) { return document.getElementById(id); };
    var st = { phone: '', sending: false, prev: null };
    var err = function (id, msg) { var e = $(id + '-err'); if (e) { e.textContent = msg; e.style.display = msg ? 'block' : 'none'; e.setAttribute('role', 'alert'); } var i = $(id); if (i && i.tagName === 'INPUT') { i.classList.toggle('input-error', !!msg); if (msg) i.setAttribute('aria-invalid', 'true'); else i.removeAttribute('aria-invalid'); } };
    var onFmt = function (e) { var el = e.target, v = fmt(el.value); if (v !== el.value) el.value = v; };
    $('vf-phone').addEventListener('input', function (e) { onFmt(e); err('vf-phone', ''); if (st.phone && e164($('vf-phone').value) !== st.phone) unverify(); });
    $('vf-em-phone').addEventListener('input', function (e) { onFmt(e); var p = st.prev && st.prev.emergency; if (!p || digits(e.target.value) !== p.phone) $('vf-em-ok').checked = false; });
    $('vf-em-ok').addEventListener('change', function () { err('vf-em-phone', ''); });
    $('vf-code').addEventListener('input', function (e) { e.target.value = digits(e.target.value).slice(0, 6); err('vf-code', ''); if (e.target.value.length === 6) $('vf-check').click(); });
    ['vf-name', 'vf-region'].forEach(function (id) { $(id).addEventListener('input', function () { err(id, ''); }); });
    if (!SMS_VERIFY) { $('vf-send').hidden = true; $('vf-phone-hint').hidden = false; }
    ['vf-a14', 'vf-a1', 'vf-a2', 'vf-a3'].forEach(function (id) { $(id).addEventListener('change', function () { err('vf-agree', ''); }); });

    function verified(phone) {
      st.phone = phone;
      $('vf-code-g').hidden = true;
      var ok = $('vf-ok'); ok.hidden = false; ok.textContent = L('✓ ' + fmt(phone) + ' 인증을 마쳤어요', '✓ ' + fmt(phone) + ' verified');
      $('vf-send').textContent = L('다시 인증', 'Verify again');
    }
    function unverify() { st.phone = ''; $('vf-ok').hidden = true; $('vf-send').textContent = L('인증번호 받기', 'Get code'); }
    var busy = function (btn, on, txt) { btn.disabled = on; if (txt) btn.textContent = txt; };

    $('vf-send').addEventListener('click', async function () {
      var b = this, ph = e164($('vf-phone').value);
      if (!ph) { err('vf-phone', L('휴대폰번호를 다시 확인해 주세요. (예: 010-1234-5678)', 'Please check the mobile number.')); $('vf-phone').focus(); return; }
      busy(b, true, L('보내는 중…', 'Sending…'));
      try {
        var H = await window.HWA.ready, r = await H.phoneStart(ph, 'vf-recap');
        if (r && r.already) { verified(ph); busy(b, false); return; }
        $('vf-code-g').hidden = false; $('vf-code').value = '';
        $('vf-code-hint').textContent = H.mode === 'demo' ? L('체험 모드라 실제 문자는 가지 않아요. 123456을 입력하세요.', 'Demo mode: no SMS is sent. Enter 123456.') : L('문자로 받은 6자리를 입력해 주세요.', 'Enter the 6-digit code from the text message.');
        $('vf-code').focus();
        busy(b, false, L('다시 받기', 'Resend'));
      } catch (e) {
        console.error(e); var m = window.HWA.message(e);
        err('vf-phone', m[1]); busy(b, false, L('인증번호 받기', 'Get code'));
      }
    });
    $('vf-check').addEventListener('click', async function () {
      var b = this, code = $('vf-code').value;
      if (code.length !== 6) { err('vf-code', L('인증번호 6자리를 입력해 주세요.', 'Enter the 6-digit code.')); return; }
      if (b.disabled) return;
      busy(b, true);
      try { var ph = await window.HWA.phoneConfirm(code); verified(ph || e164($('vf-phone').value)); }
      catch (e) { console.error(e); var m = window.HWA.message(e); (m[0] === 'phone' ? err('vf-phone', m[1]) : err('vf-code', m[1])); }
      finally { busy(b, false); }
    });

    return {
      load: async function () {
        var H = await window.HWA.ready, p = null;
        try { p = await H.myPrivate(); } catch (e) { console.warn(e); }
        st.prev = p;
        if (!p) return null;
        $('vf-name').value = p.realName || ''; $('vf-phone').value = fmt(p.phone); if (SMS_VERIFY && p.phoneVerified !== false) verified(p.phone);
        var em = p.emergency || {};
        $('vf-em-name').value = em.name || ''; $('vf-em-rel').value = em.relation || ''; $('vf-em-phone').value = em.phone ? fmt(em.phone) : '';
        $('vf-region').value = p.region || '';
        if (em.phone || p.region) $('vf-opt').open = true;
        // 필수 동의는 고칠 때마다 다시 확인받아요. 선택 동의는 지금 상태를 보여 주고, 해제하면 철회돼요.
        $('vf-a14').checked = $('vf-a1').checked = false; $('vf-a2').checked = !!p.optConsent; $('vf-a3').checked = p.crisisConsent === true;
        $('vf-em-ok').checked = !!em.phone;
        return p;
      },
      submit: async function () {
        var ok = true, name = $('vf-name').value.trim().replace(/\s+/g, ' ');
        if (name.length < 2) { err('vf-name', L('실명을 2자 이상 입력해 주세요.', 'Please enter your legal name.')); ok = false; }
        var myPhone = SMS_VERIFY ? st.phone : e164($('vf-phone').value);
        if (!SMS_VERIFY && !myPhone) { err('vf-phone', L('휴대폰번호를 다시 확인해 주세요. (예: 010-1234-5678)', 'Please check the mobile number.')); ok = false; }
        else if (!myPhone) { err('vf-phone', L('휴대폰 문자 인증을 마쳐 주세요.', 'Please verify your mobile number.')); ok = false; }
        var en = $('vf-em-name').value.trim(), er = $('vf-em-rel').value.trim(), ep = digits($('vf-em-phone').value), rg = $('vf-region').value.trim().replace(/\s+/g, ' ');
        var anyOpt = !!(en || er || ep || rg);
        if ((en || er) && !ep) { err('vf-em-phone', L('비상연락처 번호도 적어 주세요.', 'Please add the emergency contact number.')); $('vf-opt').open = true; ok = false; }
        else if (ep && !/^0\d{8,10}$/.test(ep)) { err('vf-em-phone', L('번호를 다시 확인해 주세요.', 'Please check the number.')); $('vf-opt').open = true; ok = false; }
        else if (ep && e164(ep) && e164(ep) === myPhone) { err('vf-em-phone', L('본인 번호가 아닌 다른 분의 번호를 적어 주세요.', 'Use someone else\'s number.')); $('vf-opt').open = true; ok = false; }
        else if (ep && !$('vf-em-ok').checked) { err('vf-em-phone', L('비상연락처로 적는다는 걸 그분께 알리고 동의를 받았는지 확인해 주세요.', 'Please confirm that you told this person and they agreed to be your emergency contact.')); $('vf-opt').open = true; ok = false; }
        else err('vf-em-phone', '');
        if (rg && rg.length < 2) { err('vf-region', L('지역을 시·구까지 적어 주세요.', 'Please enter your city and district.')); $('vf-opt').open = true; ok = false; }
        if (!$('vf-a14').checked || !$('vf-a1').checked) { err('vf-agree', L('필수 항목에 동의해 주세요. 만 14세 미만은 가입할 수 없어요.', 'Please accept the required items. Under-14s cannot sign up.')); ok = false; }
        else if (anyOpt && !$('vf-a2').checked) { err('vf-agree', L('비상연락처·지역을 적었다면 선택 항목에도 동의해 주세요. 원하지 않으면 칸을 비워 주세요.', 'To save the optional details, please accept the optional item, or leave them blank.')); ok = false; }
        if (!ok) { var f = box.querySelector('input.input-error'); if (f && f.focus) f.focus(); if (f && f.scrollIntoView) f.scrollIntoView({ block: 'center', behavior: 'smooth' }); return false; }
        var data = { realName: name, phone: myPhone, consentVer: CONSENT_VER, crisisConsent: $('vf-a3').checked };
        if (anyOpt) {
          data.optConsent = true;
          if (ep) data.emergency = { name: en, relation: er, phone: ep };
          if (rg) data.region = rg;
        }
        try { await window.HWA.savePrivate(data); return true; }
        catch (e) { console.error(e); err('vf-agree', window.HWA.message(e)[1]); return false; }
      }
    };
  };
})();
