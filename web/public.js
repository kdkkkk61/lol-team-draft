// ROSTER 공개본 — 프로 선수 점수 페이지. pros.json(계산이 끝난 점수)만 읽어 그린다. 계산은 하지 않는다.
// #/ 선수 목록 · #/p/<이름> 선수 점수 페이지
'use strict';
const POS = { TOP: '탑', JUNGLE: '정글', MIDDLE: '미드', BOTTOM: '원딜', UTILITY: '서포터' };
const MID = 45;   // 7축 점수의 '같은 포지션 보통'
const HEADLINE = {
  '체급': '라인전을 이기는 선수', '템포': '유리할 때 굴리는 선수', '복구': '열세를 뒤집는 선수', '킬포인트': '킬에 많이 관여하는 선수',
  '골드 수급력': '골드를 잘 버는 선수', '운영': '오브젝트 · 시야형 선수', '안정성': '잘 안 무너지는 선수',
};
const AX_MEAN = {
  '체급': '라인전을 이기는 힘', '템포': '유리할 때 격차를 벌리는 힘', '복구': '불리할 때 버티고 뒤집는 힘', '킬포인트': '교전 · 킬에 관여하는 정도',
  '골드 수급력': '골드 · CS 를 버는 힘', '운영': '오브젝트 · 시야 기여', '안정성': '덜 끊기고 덜 무너지는 정도',
};
const AX_HI = { '체급': '라인전에서 앞서는 편', '템포': '앞서면 팀 격차를 더 벌린다', '복구': '밀려도 잘 버틴다', '킬포인트': '싸움에 자주 낀다',
  '골드 수급력': '골드 · CS 를 잘 번다', '운영': '오브젝트 · 시야 기여가 크다', '안정성': '잘 안 죽는다' };
const AX_LO = { '체급': '라인전에서 자주 밀린다', '템포': '앞서도 팀으로 번지지 않는다', '복구': '밀리면 그대로 무너진다', '킬포인트': '킬 관여가 적다',
  '골드 수급력': '파밍이 약하다', '운영': '오브젝트 · 시야 기여가 적다', '안정성': '자주 끊긴다' };
const QUADS = [['carry', '캐리', 'var(--accent)'], ['waste', '낭비', 'var(--gC)'], ['eff', '효율', 'var(--blue)'], ['bus', '버스', 'var(--line2)']];
const TIP = {
  axes: '같은 포지션 표본과 견준 점수(0~100). 45 = 보통, 높을수록 좋은 쪽.',
  wcp: '승리에 이어지는 플레이를 같은 포지션 표본과 견준 점수. 50 = 보통, 높을수록 기여가 큼. 승률 예측 값은 아님.',
  lead: '이긴 판에서 팀 다섯 명 중 얼마나 앞장섰는지. 50 = 같은 포지션 보통, 높을수록 직접 이끈 승리가 많음.',
  res: '판마다 팀 골드를 많이/적게 받았는지와 피해를 많이/적게 냈는지로 나눈 비율. 캐리 = 많이 받고 많이 때림 · 낭비 = 많이 받고 적게 때림 · 효율 = 적게 받고 많이 때림 · 버스 = 적게 받고 적게 때림.',
  champs: '이 선수의 판 기록으로 매긴 챔피언 등급(S > A > B > C)과 점수(0~100). 메타 티어가 아니라 이 선수에게 맞는 정도.',
};

let D = null;
const app = document.getElementById('app');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const isNum = v => typeof v === 'number' && isFinite(v);
const num = v => (isNum(v) ? String(Math.round(v)) : '-');
const pct = v => (isNum(v) ? Math.round(v * 100) + '%' : '-');
const wr = p => (isNum(p.games) && p.games > 0 && isNum(p.wins) ? pct(p.wins / p.games) : '-');
const posName = p => POS[p] || esc(p || '-');
const tipQ = t => `<span class="q" tabindex="0" role="button" aria-label="설명" data-tip="${esc(t)}">?</span>`;
const href = name => '#/p/' + encodeURIComponent(name);
// 묶음 = 로스터(27 T1 · 26 T1 …) + 그 외. 한 선수가 여러 묶음에 든다(쵸비 · 룰러 등) → 선수 페이지엔 든 묶음을 모두 적는다
const groupsOf = name => D.groups.filter(g => g.pros.some(x => x.name === name)).map(g => g.label).join(' · ');
const allPros = () => D.groups.flatMap(g => g.pros.map(p => ({ ...p, group: groupsOf(p.name) })));

// 초상화 — 실제 사이트(web/app.js portrait)와 같은 Data Dragon 주소. 못 받으면 이름 첫 글자
function portrait(id) {
  const c = D.champions[String(id)] || [];
  const name = c[0] || '?', key = c[1];
  const src = key && D.ddragon_version
    ? `https://ddragon.leagueoflegends.com/cdn/${encodeURIComponent(D.ddragon_version)}/img/champion/${encodeURIComponent(key)}.png` : '';
  return `<span class="pt" aria-hidden="true"><i>${esc(name.slice(0, 1))}</i>${src ? `<img loading="lazy" alt="" src="${esc(src)}" onerror="this.remove()">` : ''}</span>`;
}
const champName = id => (D.champions[String(id)] || ['#' + id])[0];
const gradeMark = g => `<span class="grade g${esc(g)}">${esc(g)}</span>`;

// 7축 다각형(SVG) — vals: 축 이름 옆에 점수
function radar(ax, size, vals) {
  const axes = D.axes, n = axes.length, r = size / 2, f = vals ? 13 : 11, m = vals ? 92 : 58, pad = r * 0.13 + f * 1.3;
  const pt = (i, v) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; return [r + Math.cos(a) * r * v / 100, r + Math.sin(a) * r * v / 100]; };
  const xy = p => p.map(x => x.toFixed(1)).join(',');
  let s = `<svg class="radar" viewBox="${-m} ${(-pad).toFixed(1)} ${size + 2 * m} ${(size + 2 * pad).toFixed(1)}" role="img" aria-label="${esc(axes.map(a => a + ' ' + num(ax[a])).join(', '))}">`;
  for (const v of [25, MID, 75, 100]) s += `<polygon class="ring${v === MID ? ' mid' : ''}" points="${axes.map((_, i) => xy(pt(i, v))).join(' ')}"/>`;
  axes.forEach((_, i) => { const [x, y] = pt(i, 100); s += `<line class="spoke" x1="${r}" y1="${r}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`; });
  const vs = axes.map(a => (isNum(ax[a]) ? Math.max(0, Math.min(100, ax[a])) : 0));
  s += `<polygon class="area" points="${vs.map((v, i) => xy(pt(i, v))).join(' ')}"/>`;
  vs.forEach((v, i) => { const [x, y] = pt(i, v); s += `<circle class="dot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${vals ? 3 : 2.2}"/>`; });
  axes.forEach((a, i) => {
    const [x, y] = pt(i, 112), c = Math.cos(-Math.PI / 2 + (i * 2 * Math.PI) / n);
    const anchor = c > 0.3 ? 'start' : c < -0.3 ? 'end' : 'middle', nil = !isNum(ax[a]);
    s += `<text class="lbl${nil ? ' nil' : ''}" x="${x.toFixed(1)}" y="${(y + f / 3).toFixed(1)}" font-size="${f}" text-anchor="${anchor}"><title>${esc(AX_MEAN[a] || a)}</title>${esc(a)}${vals ? `<tspan class="v"> ${num(ax[a])}</tspan>` : ''}</text>`;
  });
  return s + '</svg>';
}
function bestAxis(ax) {
  let best = null;
  for (const a of D.axes) if (isNum(ax[a]) && (best == null || ax[a] > ax[best])) best = a;
  return best;
}

// ---------- 목록 ----------
function viewList() {
  document.title = 'ROSTER · 프로 선수 분석';
  const card = p => {
    const w = p.wcp || {}, best = bestAxis(p.axes);
    return `<a class="m-pc" href="${href(p.name)}">
      <span class="lane-tag">${posName(p.pos)}</span><span class="nm">${esc(p.name)}</span>
      <span class="sub">${num(p.games)}판 · 승률 ${wr(p)}${best ? ` · ${esc(HEADLINE[best])}` : ''}</span>
      ${radar(p.axes, 150, false)}
      <span class="wc"><span>승리 기여 포인트</span><span><b${w.level ? ' class="hi"' : ''}>${num(w.score)}</b> ${esc(w.level || '보통')}</span></span>
      <span class="go">점수 보기 ›</span></a>`;
  };
  app.innerHTML = `<div class="m-h1"><h1>프로 선수</h1></div>
    <p class="m-sub">선수를 누르면 점수 페이지로 갑니다. 주 포지션 판만 봅니다.</p>
    ${D.groups.map(g => `<section class="grp"><h2>${esc(g.label)} <small>${g.pros.length}명</small></h2><div class="m-pgrid">${g.pros.map(card).join('')}</div></section>`).join('')}`;
}

// ---------- 선수 점수 페이지 ----------
function bigBlock(title, tip, o, note) {
  const body = !o || !isNum(o.score) ? '<p class="muted">판수 부족</p>'
    : `<div class="m-big"><div><span class="n${o.level ? ' hi' : ''}">${num(o.score)}</span><span class="cap">${esc(o.level || '보통')}</span></div></div>`;
  return `<section class="panel"><div class="m-gtitle"><h2>${title}${tipQ(tip)}</h2></div>${body}<p class="m-note">${note}</p></section>`;
}
function resBlock(p) {
  const q = p.quad;
  const body = !q ? '<p class="muted">자료 없음</p>'
    : `<div class="m-bar">${QUADS.map(([k, l, c]) => { const w = Math.round((q[k] || 0) * 100);
        return `<span style="width:${w}%;background:${c}${k === 'bus' ? ';color:var(--text)' : ''}" title="${esc(l)} ${w}%">${w >= 10 ? w + '%' : ''}</span>`; }).join('')}</div>
      <div class="m-keys">${QUADS.map(([k, l, c]) => `<span><i style="background:${c}"></i>${esc(l)} <b>${pct(q[k])}</b></span>`).join('')}</div>`;
  return `<section class="panel res"><div class="m-gtitle"><h2>자원 · 효율${tipQ(TIP.res)}</h2><span class="muted">${posName(p.pos)}${isNum(p.quad_n) ? ' ' + num(p.quad_n) + '판' : ''}</span></div>${body}</section>`;
}
function axItem(a, v, good) {
  const cls = good ? (v > MID ? ' good' : '') : (v < MID ? ' bad' : '');
  const why = good ? (v > MID ? AX_HI[a] : '같은 포지션 보통 수준') : (v < MID ? AX_LO[a] : '낮은 편이지만 보통 이상');
  return `<div class="m-item${cls}"><div class="k"><span>${esc(a)}</span><span class="v">${num(v)}</span><span class="unit">점</span></div><div class="why">${esc(why)} <small class="muted">· ${esc(AX_MEAN[a] || '')}</small></div></div>`;
}
function viewPlayer(name) {
  const p = allPros().find(x => x.name === name);
  if (!p) { app.innerHTML = `<p class="err">선수를 찾지 못했습니다.</p><a class="btn-s" href="#/">‹ 선수 목록</a>`; return; }
  document.title = `${p.name} · ROSTER`;
  const best = bestAxis(p.axes);
  const axList = D.axes.filter(a => isNum(p.axes[a])).sort((a, b) => p.axes[b] - p.axes[a]);
  const champs = (p.champs || []).map(c => `<div class="m-champ">${portrait(c.id)}<span class="nm">${esc(champName(c.id))}</span>${gradeMark(c.grade)}<span><span class="sc">${num(c.score)}</span> <span class="g">${num(c.games)}판</span></span></div>`).join('');
  app.innerHTML = `<div class="m-head"><h1>${esc(p.name)}</h1><span class="lane-tag">${posName(p.pos)}</span>
      <span class="trait">${best ? `<span class="hl-t">${esc(HEADLINE[best])}</span> · <b>${esc(best)} ${num(p.axes[best])}점</b>` : ''}</span>
      <a class="btn-s back" href="#/">‹ 선수 목록</a></div>
    <div class="m-scope"><span>${esc(p.group)}</span><span>주 포지션 <b>${posName(p.pos)}</b></span><span><b>${num(p.games)}판</b> · 승률 <b>${wr(p)}</b></span>
      <span>기준 ${esc(D.base)} · 보기 ${esc(D.view)}</span></div>
    <div class="m-blocks">${bigBlock('승리 기여 포인트', TIP.wcp, p.wcp, `${posName(p.pos)} ${num(p.games)}판 기준`)}${bigBlock('승리 주도도', TIP.lead, p.lead, '이긴 판에서 팀 안 몇 번째로 앞장섰나')}${resBlock(p)}</div>
    <div class="m-sum"><div><section class="panel"><div class="m-gtitle"><h2>다각형${tipQ(TIP.axes)}</h2><span class="muted">7축 · ${posName(p.pos)}</span></div>${radar(p.axes, 220, true)}</section>
      <section class="panel"><div class="m-gtitle"><h2>맞춤 챔프${tipQ(TIP.champs)}</h2><span class="muted">상위 ${(p.champs || []).length}개</span></div><div class="m-champs">${champs || '<p class="muted">자료 없음</p>'}</div></section></div>
      <div><section class="panel"><div class="m-gtitle"><h2>장점</h2><span class="muted">점수 높은 축 3개</span></div><div class="m-list">${axList.slice(0, 3).map(a => axItem(a, p.axes[a], true)).join('')}</div></section>
      <section class="panel"><div class="m-gtitle"><h2>약점</h2><span class="muted">점수 낮은 축 3개</span></div><div class="m-list">${axList.slice(-3).reverse().map(a => axItem(a, p.axes[a], false)).join('')}</div></section></div></div>`;
}

// ---------- 물음표 설명(web/app.js 와 같은 방식: 올리면 · 누르면 보임) ----------
let tipEl = null, tipFor = null;
function tipShow(q) {
  if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'tipbox'; tipEl.setAttribute('role', 'tooltip'); document.body.append(tipEl); }
  tipEl.textContent = q.dataset.tip;
  tipEl.hidden = false;
  tipFor = q;
  const r = q.getBoundingClientRect(), w = tipEl.offsetWidth, h = tipEl.offsetHeight;
  const x = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2));
  const y = r.bottom + 8 + h > window.innerHeight ? r.top - h - 8 : r.bottom + 8;
  tipEl.style.left = x + 'px'; tipEl.style.top = Math.max(8, y) + 'px';
}
function tipHide() { if (tipEl) tipEl.hidden = true; tipFor = null; }
document.addEventListener('mouseover', e => { const q = e.target.closest && e.target.closest('.q'); if (q) tipShow(q); });
document.addEventListener('mouseout', e => { const q = e.target.closest && e.target.closest('.q'); if (q && !q.contains(e.relatedTarget)) tipHide(); });
document.addEventListener('focusin', e => { if (e.target.classList && e.target.classList.contains('q')) tipShow(e.target); });
document.addEventListener('focusout', e => { if (e.target.classList && e.target.classList.contains('q')) tipHide(); });
document.addEventListener('click', e => {
  const q = e.target.closest && e.target.closest('.q');
  if (q) { e.preventDefault(); if (tipFor === q && tipEl && !tipEl.hidden) tipHide(); else tipShow(q); }
  else if (tipFor) tipHide();
}, true);
window.addEventListener('scroll', tipHide, { passive: true });

// ---------- 길 ----------
function render() {
  tipHide();
  const h = location.hash.replace(/^#\/?/, '');
  if (h.startsWith('p/')) {
    let name = h.slice(2);
    try { name = decodeURIComponent(name); } catch (e) { /* 그대로 */ }
    viewPlayer(name);
  } else viewList();
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', render);
fetch('pros.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(d => {
  D = d;
  document.getElementById('meta').textContent = `기준 ${d.base} · 보기 ${d.view} · 패치 ${d.patch} · ${d.updated} 집계`;
  render();
}).catch(() => { app.innerHTML = '<p class="err">자료를 불러오지 못했습니다.</p>'; });
