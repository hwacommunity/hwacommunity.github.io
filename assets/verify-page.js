/* verify.html — 기존 회원이 본인 확인을 하거나, 확인한 정보를 고쳐요 */
document.addEventListener('DOMContentLoaded', async function () {
  var L = window.hwaL || function (k) { return k; };
  var H = await window.HWA.ready;
  var gate = document.getElementById('vf-gate'), wrap = document.getElementById('vf-wrap');
  var next = (window.hwaNextOf && window.hwaNextOf()) || './';
  var later = document.getElementById('vf-later'), save = document.getElementById('vf-save'), done = document.getElementById('vf-done');
  later.href = next;
  if (!H.user) { gate.hidden = false; return; }
  wrap.hidden = false;
  var vf = window.hwaVerify(document.getElementById('vf-box'));
  var had = await vf.load();
  if (had) { save.textContent = L('저장하기', 'Save'); later.textContent = L('돌아가기', 'Back'); }
  save.addEventListener('click', async function () {
    if (save.disabled) return;
    var t = save.textContent;
    save.disabled = true; save.textContent = L('저장하는 중…', 'Saving…'); done.hidden = true;
    var ok = await vf.submit();
    save.disabled = false; save.textContent = t;
    if (!ok) return;
    if (had) { done.hidden = false; done.textContent = L('저장했어요.', 'Saved.'); }
    else location.replace(next);
  });
});
