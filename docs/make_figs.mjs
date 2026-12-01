// README 그래프 2장을 "실제 계산 결과"로 그린다:  node docs/make_figs.mjs
// 데이터: 연습 모드 가상 관절 데이터(떨림 ±4px, 30fps) → coach.js 그대로 통과시킨 값
import { writeFileSync } from 'node:fs';
import { Coach, RepCounter, angleAt, simulate, SIM_W, SIM_H, SETTINGS } from '../coach.js';

const FONT = "'Noto Sans KR','Malgun Gothic',sans-serif";
const C = { ink: '#1b2a30', dim: '#6b7b80', grid: '#e6ecec', raw: '#9aa7aa', ok: '#4f8f0c', teal: '#14897c', warn: '#d9801a', bad: '#d23f48', card: '#ffffff', line: '#d5dddd' };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// 데이터 만들기
const FPS = 30, T_END = 10.2, NOISE = 8;
const coach = new Coach(), rows = [];
for (let f = 0; f <= T_END * FPS; f++) {
  const t = f / FPS, r = coach.step(simulate(t, { noise: NOISE }), SIM_W, SIM_H, t);
  rows.push({ t, raw: r.raw, angle: r.angle, state: r.state, events: r.events });
}

function frame(w, h, title, sub) {
  return [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" font-family="${FONT}">`,
    `<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="18" fill="${C.card}" stroke="${C.line}" stroke-width="2"/>`,
    `<text x="32" y="48" font-size="24" font-weight="800" fill="${C.ink}">${esc(title)}</text>`,
    `<text x="32" y="78" font-size="15" fill="${C.dim}">${esc(sub)}</text>`];
}
// 각도 그래프 한 칸
function plot(o) {
  const { x0, y0, w, h, t0 = 0, t1 = T_END, a0 = 60, a1 = 185 } = o;
  const X = (t) => x0 + (t - t0) / (t1 - t0) * w, Y = (a) => y0 + h - (a - a0) / (a1 - a0) * h;
  const out = [`<rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="#fafcfc" stroke="${C.grid}"/>`];
  for (const a of [90, 120, 150, 180]) out.push(`<line x1="${x0}" x2="${x0 + w}" y1="${Y(a)}" y2="${Y(a)}" stroke="${C.grid}"/><text x="${x0 - 8}" y="${Y(a) + 5}" font-size="13" text-anchor="end" fill="${C.dim}">${a}°</text>`);
  for (let s = Math.ceil(t0); s <= t1; s += (o.step || 2)) out.push(`<text x="${X(s)}" y="${y0 + h + 20}" font-size="13" text-anchor="middle" fill="${C.dim}">${s}초</text>`);
  return { out, X, Y };
}
const path = (pts) => 'M' + pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L');

// ── 그림 03: 흔들림 다듬기 ──
{
  const W = 1000, H = 470, svg = frame(W, H, '흔들림 다듬기: 지수 이동 평균(EMA)', 'AI가 찍은 점은 매 프레임 조금씩 떨린다 → 이전 값과 섞어서 부드럽게 (가상 데이터, 떨림 ±4px, 30fps)');
  const t0 = 0.2, t1 = 3.4;
  const { out, X, Y } = plot({ x0: 80, y0: 110, w: 880, h: 280, t0, t1, step: 1 });
  svg.push(...out);
  const seg = rows.filter((r) => r.t >= t0 && r.t <= t1);
  svg.push(`<path d="${path(seg.map((r) => [X(r.t), Y(r.raw)]))}" fill="none" stroke="${C.raw}" stroke-width="1.6"/>`);
  svg.push(`<path d="${path(seg.map((r) => [X(r.t), Y(r.angle)]))}" fill="none" stroke="${C.ok}" stroke-width="3.5"/>`);
  // 확대 상자: 떨림이 잘 보이는 곳
  const ly = 430;
  svg.push(`<line x1="80" x2="110" y1="${ly}" y2="${ly}" stroke="${C.raw}" stroke-width="2"/><text x="118" y="${ly + 5}" font-size="15" fill="${C.ink}">AI 점으로 바로 잰 각도 (떨림 그대로)</text>`);
  svg.push(`<line x1="420" x2="450" y1="${ly}" y2="${ly}" stroke="${C.ok}" stroke-width="4"/><text x="458" y="${ly + 5}" font-size="15" fill="${C.ink}">다듬은 각도 = 이전 값 + α × (새 값 − 이전 값),  α = 1 − e^(−Δt/0.08초)</text>`);
  svg.push('</svg>');
  writeFileSync(new URL('./03_흔들림다듬기.svg', import.meta.url), svg.join('\n'));
}

// ── 그림 05: 문턱 하나 vs 두 개 ──
{
  // 두 방법에 똑같이 "다듬지 않은 각도"를 넣어 문턱만 비교한다 (떨림 ±7.5px)
  const rows = [], counter = new RepCounter(), TH = SETTINGS.downAngle;
  for (let f = 0; f <= T_END * FPS; f++) {
    const t = f / FPS, l = simulate(t, { noise: 15 }), p = (i) => ({ x: l[i].x * SIM_W, y: l[i].y * SIM_H });
    const raw = angleAt(p(23), p(25), p(27)), events = counter.update(raw, t);
    rows.push({ t, raw, state: counter.state, events });
  }
  const W = 1000, H = 760;
  const svg = frame(W, H, '횟수 세기: 문턱 하나 vs 두 개', '같은 10초 데이터(가상 3번 시도: 좋음·좋음·얕음)를 두 방법으로 셌다. 떨림 ±7.5px, 다듬기 없음');
  // 위: 문턱 하나 (다듬지 않은 각도, 110°를 위로 넘을 때마다 1회)
  const A = plot({ x0: 80, y0: 140, w: 880, h: 220 });
  svg.push(`<text x="80" y="124" font-size="17" font-weight="700" fill="${C.bad}">① 문턱 하나 (110°를 위로 넘을 때마다 +1, 다듬지 않음)</text>`, ...A.out);
  svg.push(`<line x1="80" x2="960" y1="${A.Y(TH)}" y2="${A.Y(TH)}" stroke="${C.bad}" stroke-dasharray="6 5" stroke-width="1.5"/>`);
  svg.push(`<path d="${path(rows.map((r) => [A.X(r.t), A.Y(r.raw)]))}" fill="none" stroke="${C.raw}" stroke-width="1.6"/>`);
  let naive = 0, lastX = -99, stack = 0;
  for (let i = 1; i < rows.length; i++) if (rows[i - 1].raw <= TH && rows[i].raw > TH) {
    naive++; const x = A.X(rows[i].t);
    stack = x - lastX < 22 ? stack + 1 : 0; lastX = x; // 붙어 있는 표시는 위로 쌓기
    const y = A.Y(TH) - stack * 22;
    if (stack) svg.push(`<line x1="${x}" x2="${x}" y1="${A.Y(TH)}" y2="${y}" stroke="${C.bad}" stroke-width="1.5"/>`);
    svg.push(`<circle cx="${x}" cy="${y}" r="9" fill="${C.bad}"/><text x="${x}" y="${y + 4.5}" font-size="12" font-weight="800" fill="#fff" text-anchor="middle">${naive}</text>`);
  }
  // 아래: 두 문턱 + 상태 기계 (다듬은 각도)
  const B = plot({ x0: 80, y0: 450, w: 880, h: 220 });
  svg.push(`<text x="80" y="434" font-size="17" font-weight="700" fill="${C.ok}">② 두 문턱 + 상태 기계 (같은 각도: 110° 아래로 앉았다가 160° 위로 서면 +1)</text>`, ...B.out);
  const bandCol = { down: 'rgba(217,128,26,.10)', bottom: 'rgba(79,143,12,.16)', up: 'rgba(20,137,124,.12)' };
  for (let i = 1; i < rows.length; i++) {
    const c = bandCol[rows[i].state]; if (!c) continue;
    svg.push(`<rect x="${B.X(rows[i - 1].t)}" y="450" width="${(B.X(rows[i].t) - B.X(rows[i - 1].t) + 0.4).toFixed(2)}" height="220" fill="${c}"/>`);
  }
  for (const [a, col, lab] of [[SETTINGS.upAngle, C.teal, '160° 서 있음'], [SETTINGS.startDown, C.warn, '150° 내려가기 시작'], [SETTINGS.downAngle, C.teal, '110° 앉음']]) {
    svg.push(`<line x1="80" x2="960" y1="${B.Y(a)}" y2="${B.Y(a)}" stroke="${col}" stroke-dasharray="6 5" stroke-width="1.5"/><text x="955" y="${B.Y(a) + (a === 160 ? 14 : a === 150 ? 16 : -6)}" font-size="13" text-anchor="end" fill="${col}">${lab}</text>`);
  }
  svg.push(`<path d="${path(rows.map((r) => [B.X(r.t), B.Y(r.raw)]))}" fill="none" stroke="${C.ok}" stroke-width="3"/>`);
  let good = 0;
  for (const r of rows) for (const e of r.events) {
    const x = B.X(r.t), y = B.Y(SETTINGS.upAngle);
    if (e.type === 'rep') { good++; svg.push(`<circle cx="${x}" cy="${y}" r="10" fill="${C.ok}"/><text x="${x}" y="${y + 5}" font-size="13" font-weight="800" fill="#fff" text-anchor="middle">${good}</text>`); }
    if (e.type === 'shallow') svg.push(`<rect x="${x - 58}" y="${y - 34}" width="116" height="24" rx="12" fill="${C.warn}"/><text x="${x}" y="${y - 17}" font-size="13" font-weight="700" fill="#fff" text-anchor="middle">조금 더 앉아요</text>`);
  }
  svg.push(`<text x="80" y="728" font-size="16" fill="${C.ink}"><tspan font-weight="800" fill="${C.bad}">① ${naive}회</tspan>로 셈 (110° 근처에서 떨려 여러 번 넘나듦)   →   <tspan font-weight="800" fill="${C.ok}">② ${good}회</tspan> + “조금 더 앉아요” 1번</text>`);
  svg.push(`<text x="80" y="750" font-size="13" fill="${C.dim}">배경 색: 주황 = 내려가는 중, 초록 = 앉음, 청록 = 올라오는 중</text>`);
  svg.push('</svg>');
  writeFileSync(new URL('./05_문턱하나vs두개.svg', import.meta.url), svg.join('\n'));
  console.log('그림 05: 문턱 하나', naive, '회 / 두 문턱', good, '회');
}
