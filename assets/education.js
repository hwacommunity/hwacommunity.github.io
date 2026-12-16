/* 스터디 — 관리자 페이지에서 등록한 과정(Firestore courses)만 보여요.
 *   area, title, summary, who, when, where, status('open' | 'soon' | 'closed'), url, video, thumb
 */
// 스터디 영역: 탭과 카드에 이 순서·이름으로 나와요. 바꾸려면 여기만 고치면 돼요.
window.HWA_AREAS = ['마음건강', '관계·소통', '일상 회복', '동료 지원'];


(function () {
  const ST = { open: '모집 중', soon: '예정', closed: '마감' };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = u => /^https?:\/\//.test(u || '') ? u : '';
  const ytId = u => { const m = String(u || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/); return m ? m[1] : ''; };

  document.addEventListener('DOMContentLoaded', async () => {
    const list = document.getElementById('ed-list');
    if (!list) return;
    window.hwaSkel(list, 3, 'sk-card');
    window.HWA_COURSES = (window.hwaContent ? await window.hwaContent('courses') : null) || [];
    const items = window.HWA_COURSES || [];
    const draw = () => {
      const T = window.hwaTopics || [];
      const Q = (window.hwaQuery || '').toLowerCase();
      const shown = (T.length ? items.filter(x => T.includes(x.area)) : items).filter(x => !Q || [x.title, x.summary, x.area, x.who, x.when, x.where].some(v => String(v || '').toLowerCase().includes(Q)));
      const cur = T.length === 1 ? T[0] : '전체';
      if (!shown.length) {
        list.innerHTML = [0, 1, 2].map(i => `<li class="ed-card ed-slot${i ? ' ed-ghost' : ''}" aria-hidden="${i ? 'true' : 'false'}">
          <span class="ed-thumb ed-thumb-slot"></span>
          ${i ? '' : `<span class="ed-body"><span class="ed-tag">${cur === '전체' ? '스터디' : esc(cur)}<i>준비 중</i></span><h3>${Q && items.length ? (window.hwaLang === 'en' ? 'No study groups match your search' : '검색한 내용에 맞는 스터디가 없어요') : T.length > 1 || (T.length && items.length) ? (window.hwaLang === 'en' ? 'No study groups on the selected topics yet' : '선택한 주제의 스터디를 준비하고 있어요') : window.hwaLang === 'en' ? 'Our first study group is in the works' : `${cur === '전체' ? '첫 스터디를' : `'${esc(cur)}' 스터디를`} 준비하고 있어요`}</h3><p>과정이 열리면 이곳과 공지사항으로 알려 드릴게요.</p></span>`}
        </li>`).join('');
        return;
      }
      list.innerHTML = shown.map((x, i) => {
        const u = safeUrl(x.url) || 'contact.html';
        const ext = /^https?:/.test(u) ? ' target="_blank" rel="noopener"' : '';
        const id = ytId(x.video);
        const img = safeUrl(x.thumb) || (id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : '');
        const thumbInner = img ? `<img src="${esc(img)}" alt="" loading="lazy" onerror="this.remove()">` : `<span class="ed-thumb-title">${esc(x.title)}</span>`;
        const thumb = id
          ? `<button type="button" class="ed-thumb${img ? ' has-img' : ''}" data-yt="${id}" style="--t:${i % 3}" aria-label="${esc(x.title)} 영상 보기">${thumbInner}</button>`
          : `<span class="ed-thumb${img ? ' has-img' : ''}" style="--t:${i % 3}">${thumbInner}</span>`;
        return `<li class="ed-card ed-${esc(x.status)}">
          ${thumb}
          <span class="ed-body">
            <span class="ed-tag">${esc(x.area || '스터디')}${ST[x.status] ? `<i>${esc(ST[x.status])}</i>` : ''}</span>
            <h3>${esc(x.title)}</h3>
            ${x.summary ? `<p>${esc(x.summary)}</p>` : ''}
            <dl class="ed-meta">
              ${x.who ? `<div><dt>대상</dt><dd>${esc(x.who)}</dd></div>` : ''}
              ${x.when ? `<div><dt>일정</dt><dd>${esc(x.when)}</dd></div>` : ''}
              ${x.where ? `<div><dt>방식</dt><dd>${esc(x.where)}</dd></div>` : ''}
            </dl>
            ${x.status === 'open' ? `<a class="ed-go" href="${esc(u)}"${ext}>신청하기</a>` : ''}
          </span>
        </li>`;
      }).join('');
    };
    // 영상 재생 (이 페이지 안에서)
    const modal = document.createElement('div');
    modal.className = 'ed-modal'; modal.hidden = true;
    modal.innerHTML = '<div class="ed-modal-box" role="dialog" aria-modal="true" aria-label="영상"><button type="button" class="ed-modal-x" aria-label="닫기">✕</button><div class="ed-frame"></div></div>';
    document.body.appendChild(modal);
    const frame = modal.querySelector('.ed-frame');
    let back = null;
    const closeV = () => { modal.hidden = true; frame.innerHTML = ''; document.body.style.overflow = ''; if (back) back.focus(); };
    list.addEventListener('click', e => {
      const b = e.target.closest('[data-yt]'); if (!b) return;
      back = b;
      frame.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${b.dataset.yt}?autoplay=1&rel=0" title="스터디 영상" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
      modal.hidden = false; document.body.style.overflow = 'hidden';
      modal.querySelector('.ed-modal-x').focus();
    });
    modal.addEventListener('click', e => { if (e.target === modal || e.target.closest('.ed-modal-x')) closeV(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.hidden) closeV(); });
    document.addEventListener('hwa:topics', draw);
    draw();
  });
})();
