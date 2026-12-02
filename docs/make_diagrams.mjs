// README 도식 4개 (09·13·14·15) (SVG): 코드 구조도 · 2×2 실험 · 느린 기기 · 실제 영상 테스트 구조
// 느린 기기 그래프는 앱의 coach.js(Smoother, SETTINGS, simAngleAt)로 실제 계산한다.  node docs/make_diagrams.mjs
import fs from 'fs';
import { Smoother, SETTINGS, simAngleAt } from '../coach.js';
const OUT = new URL('./', import.meta.url);
const INK = '#1b2a30', SUB = '#6b7b80', GRN = '#4f8f0c', BLU = '#3b6fd1', ORG = '#d9801a', RED = '#d23f48', TEAL = '#14897c';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" font-family="'Noto Sans KR','Malgun Gothic',sans-serif">
<defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${INK}"/></marker></defs>
<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="18" fill="#ffffff" stroke="#d5dddd" stroke-width="2"/>${body}</svg>`;
const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.size || 14}" font-weight="${o.w || 400}" fill="${o.fill || INK}" text-anchor="${o.a || 'start'}"${o.mono ? ` font-family="Consolas,'IBM Plex Mono',monospace"` : ''}>${esc(s)}</text>`;
const box = (x, y, w, h, title, sub, o = {}) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${o.fill || '#fff'}" stroke="${o.stroke || INK}" stroke-width="${o.sw || 2}"${o.dash ? ' stroke-dasharray="6 4"' : ''}/>`
  + T(x + (o.left ? 14 : w / 2), y + (sub ? h / 2 - 4 : h / 2 + 5), title, { size: o.ts || 15, w: 700, a: o.left ? 'start' : 'middle', fill: o.tf })
  + (sub ? T(x + (o.left ? 14 : w / 2), y + h / 2 + 16, sub, { size: 12.5, fill: o.sf || SUB, a: o.left ? 'start' : 'middle', mono: o.mono }) : '');
const arrow = (pts, o = {}) => `<polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${o.c || INK}" stroke-width="${o.w || 2}"${o.dash ? ' stroke-dasharray="5 4"' : ''} marker-end="url(#ar)"/>`
  + (o.label ? T(o.lx, o.ly, o.label, { size: 12, fill: o.lc || SUB, a: o.la || 'middle' }) : '');

// ── A. 코드 구조도 ──
{
  let b = T(32, 44, '스쿼트 코치 코드 구조', { size: 24, w: 800 }) + T(32, 70, '화면 쪽(index.html)이 매 프레임 계산 쪽(coach.js)을 부르고, 돌려받은 결과만 그린다. 숫자는 줄 번호', { size: 14, fill: SUB });
  b += `<rect x="20" y="88" width="480" height="652" rx="16" fill="#eef3ff" stroke="${BLU}" stroke-width="2.5"/>` + T(40, 116, 'index.html · 화면', { size: 16, w: 800, fill: BLU });
  b += `<rect x="520" y="88" width="460" height="652" rx="16" fill="#f6faf3" stroke="${GRN}" stroke-width="2.5"/>` + T(540, 116, 'coach.js · 계산 (node에서도 돎)', { size: 16, w: 800, fill: GRN });
  b += box(40, 132, 210, 58, '버튼 「카메라로 시작」', 'startCamera() 264', { mono: true });
  b += box(270, 132, 210, 58, '버튼 「연습 모드」', "begin('sim') 278", { mono: true });
  b += box(40, 212, 440, 58, '카메라 켜기 → 모델 받기 → 미리 한 번', 'getUserMedia · loadModel() 248 · begin() 278', { mono: true });
  b += arrow([[145, 190], [145, 212]]);
  b += box(40, 296, 440, 66, 'loop() 288 · 매 프레임', '새 사진이면 점 33개를 얻어 coach.step()에 넘김', { stroke: INK, sw: 3 });
  b += arrow([[260, 270], [260, 296]]) + arrow([[375, 190], [375, 212]], { dash: true });
  b += box(40, 388, 170, 58, 'AI detectForVideo', '카메라 모드 · 점 33개', { fill: '#fff4e6', stroke: ORG });
  b += arrow([[95, 362], [95, 388]]) + arrow([[155, 388], [155, 362]]);
  b += arrow([[232, 362], [232, 488]], { label: '그리기', lx: 222, ly: 470, la: 'end' });
  b += box(40, 488, 210, 56, 'draw() 333', '영상 · 뼈대 · 각도 호', { mono: true });
  b += box(40, 568, 210, 56, 'drawPanel() 386', '횟수 · 게이지 · 상태 칸', { mono: true });
  b += box(40, 648, 210, 56, 'drawData / drawChart', '416 · 432 · 원리 보기', { mono: true });
  b += box(270, 450, 210, 56, 'handle() 323', '사건 → 한마디 고르기', { mono: true });
  b += box(270, 530, 210, 56, 'show() 234', '말풍선 · speechSynthesis', { mono: true });
  b += box(270, 610, 210, 56, 'finishSet() 217', '목표 채우면 · localStorage', { mono: true });
  b += arrow([[375, 506], [375, 530]]) + arrow([[270, 492], [260, 492], [260, 638], [268, 638]], { dash: true });
  b += box(540, 132, 420, 58, 'simulate() 207', '연습 모드: AI 대신 가상 점 33개 (막대 인형)', { mono: true });
  b += arrow([[480, 318], [508, 318], [508, 161], [540, 161]], { dash: true });
  b += `<rect x="540" y="212" width="420" height="290" rx="12" fill="#fff" stroke="${GRN}" stroke-width="2.5"/>` + T(556, 238, 'Coach.step() 164 · 한 프레임 처리', { size: 15, w: 800 });
  const steps = [['pickSide() 47', '잘 보이는 쪽 다리 고르기'], ['toPx() 29', '0~1 비율 → 픽셀'], ['angleAt() 34', '세 점 → 무릎 각도 (atan2)'], ['leanFromVertical() 42', '상체 기울기'], ['Smoother.update() 59', '떨림 다듬기 (지수 이동 평균)'], ['RepCounter.update() 76', '상태 기계 → 횟수 · 사건']];
  steps.forEach(([f, d], i) => { const y = 252 + i * 40; b += `<rect x="556" y="${y}" width="388" height="32" rx="8" fill="#f6faf3" stroke="#cfe3bd"/>` + T(568, y + 21, f, { size: 13, w: 700, mono: true, fill: TEAL }) + T(932, y + 21, d, { size: 12.5, fill: SUB, a: 'end' }); if (i) b += arrow([[750, y - 8], [750, y]], { w: 1.5 }); });
  b += arrow([[480, 340], [540, 340]], { label: '점 33개', lx: 510, ly: 332 });
  b += arrow([[540, 470], [482, 470]], { label: '사건', lx: 511, ly: 462 });
  b += `<polyline points="482,496 515,496 515,558 538,558" fill="none" stroke="${INK}" stroke-width="2" stroke-dasharray="5 4" marker-start="url(#ar)" marker-end="url(#ar)"/>`;
  b += box(540, 530, 420, 56, 'messageFor() 146 · FeedbackGate 129', '사건 → 한마디 규칙 · 3초 안 반복 막기', { mono: true });
  b += box(540, 610, 420, 56, 'SETTINGS 18', '문턱 150° · 110° · 160° · 상체 45° · 3초', { mono: true });
  b += T(540, 712, '각도 · 단계 · 횟수는 loop()가 돌려받아 왼쪽 그리기 함수로 넘긴다', { size: 12.5, fill: SUB });
  fs.writeFileSync(new URL('09_코드구조.svg', OUT), svg(1000, 760, b));
}

// ── B. 2×2 실험 ──
{
  let b = T(32, 44, '같은 입력, 네 가지 세기', { size: 24, w: 800 }) + T(32, 70, '다듬기와 문턱의 효과를 나눠 재려고, 같은 각도 데이터를 네 방법에 똑같이 넣었다 (docs/ablation.mjs)', { size: 14, fill: SUB });
  b += `<rect x="40" y="150" width="250" height="150" rx="10" fill="#f6faf3" stroke="${GRN}" stroke-width="2"/>` + T(165, 186, '같은 입력', { size: 15, w: 700, a: 'middle' });
  ['가상 데이터 12번 시도', '정답 10회 (얕음 2번 제외)', '1초 30장 · 떨림 ±7.5px'].forEach((s, i) => { b += T(165, 222 + i * 24, s, { size: 13, a: 'middle', fill: SUB }); });
  b += T(520, 122, '다듬기 없음 (원본)', { size: 15, w: 700, a: 'middle' }) + T(790, 122, '다듬기 있음 (EMA)', { size: 15, w: 700, a: 'middle', fill: GRN });
  const cell = (x, y, n, ok, note) => `<rect x="${x}" y="${y}" width="240" height="110" rx="12" fill="${ok ? '#fff' : '#fdecec'}" stroke="${ok ? INK : RED}" stroke-width="${ok ? 2 : 3}"/>` + T(x + 120, y + 62, `${n}회`, { size: 34, w: 800, a: 'middle', fill: ok ? INK : RED }) + T(x + 120, y + 92, note, { size: 12.5, a: 'middle', fill: SUB });
  b += T(385, 193, '문턱 하나', { size: 14, w: 700, a: 'end' }) + T(385, 226, '110°', { size: 13, a: 'end', fill: SUB });
  b += T(385, 323, '두 문턱', { size: 14, w: 700, a: 'end' }) + T(385, 356, '110° · 160°', { size: 13, a: 'end', fill: SUB });
  b += cell(400, 150, 15, false, '±4px에서도 11회') + cell(670, 150, 10, true, '모든 떨림에서 10회');
  b += cell(400, 280, 10, true, '모든 떨림에서 10회') + cell(670, 280, 10, true, '앱이 쓰는 방법');
  b += arrow([[290, 205], [330, 205], [330, 205], [395, 205]]) + arrow([[290, 245], [330, 245], [330, 335], [395, 335]]);
  b += T(40, 440, '떨림이 작으면(±1.5px, ±2.5px) 네 방법 모두 10회. 떨림이 커질 때 “문턱 하나 + 원본”만 더 센다.', { size: 14 });
  b += T(40, 466, '문턱 하나를 얕은 반복 바닥(128°) 바로 위 130°에 두면, 다듬어도 12~14회 — 처음 잰 불공정 비교가 이 자리였다.', { size: 14, fill: RED });
  fs.writeFileSync(new URL('13_같은입력네가지.svg', OUT), svg(960, 500, b));
}

// ── C. 느린 기기: 1초 1.5장으로 찍힌 점과 상태 기계 ──
{
  const s = SETTINGS;
  // 칸 이동 한 번(반복문 없음) / 여러 번(앱) 두 가지를 같은 입력에 돌린다 — coach.js #move와 같은 규칙
  function counter(cascade) {
    let state = 'stand', count = 0, min = 999;
    const move = (a) => {
      if (state === 'stand') { if (a < s.startDown) { state = 'down'; min = a; } }
      else if (state === 'down') { if (a < s.downAngle) state = 'bottom'; else if (a > s.upAngle) state = 'stand'; }
      else if (state === 'bottom') { if (a > s.downAngle + 10) state = 'up'; }
      else if (state === 'up') { if (a < s.downAngle) state = 'bottom'; else if (a > s.upAngle) { count++; state = 'stand'; } }
    };
    return { step(a) { min = Math.min(min, a); for (let i = 0; i < (cascade ? 4 : 1); i++) { const b = state; move(a); if (state === b) break; } return { state, count }; } };
  }
  const FPS = 1.5, DUR = 6.6;
  let pick = null;
  for (let k = 0; k < 10 && !pick; k++) { // 시작 시각 10가지 중 둘이 다른 첫 경우
    const off = k * (1 / FPS) / 10, A = counter(false), B = counter(true), SA = new Smoother(), SB = new Smoother(), pts = [];
    for (let t = off; t <= DUR; t += 1 / FPS) { const raw = simAngleAt(t).knee; const a = SA.update(raw, t); const ra = A.step(a), rb = B.step(SB.update(raw, t)); pts.push({ t, a, A: { ...ra }, B: { ...rb } }); }
    if (pts.at(-1).A.count !== pts.at(-1).B.count) pick = { off, pts };
  }
  const W = 960, H = 560, x0 = 90, x1 = 800, y0 = 110, y1 = 330, X = (t) => x0 + (x1 - x0) * t / DUR, Y = (a) => y0 + (y1 - y0) * (180 - a) / 110;
  let b = T(32, 44, '느린 기기: 1초에 1.5장만 보일 때', { size: 24, w: 800 }) + T(32, 70, `가상 데이터 두 번(정답 2회)을 시작 시각 ${pick.off.toFixed(2)}초에 1초 1.5장으로 찍은 경우. 앱과 같은 규칙·다듬기로 계산`, { size: 14, fill: SUB });
  for (const [a, c, l] of [[s.upAngle, TEAL, '160° 서 있음'], [s.startDown, ORG, '150° 내려가기 시작'], [s.downAngle, GRN, '110° 앉음']]) b += `<line x1="${x0}" x2="${x1}" y1="${Y(a)}" y2="${Y(a)}" stroke="${c}" stroke-dasharray="6 4"/>` + T(x1 + 4, Y(a) + 4, l, { size: 11.5, fill: c });
  let d = ''; for (let t = 0; t <= DUR; t += 0.02) d += `${d ? 'L' : 'M'}${X(t).toFixed(1)},${Y(simAngleAt(t).knee).toFixed(1)}`;
  b += `<path d="${d}" fill="none" stroke="#c3cccf" stroke-width="3"/>` + T(x0, y1 + 24, '회색 = 실제 무릎 각도 (보이지 않는 부분 포함)', { size: 12, fill: SUB });
  const NAME = { stand: '서 있음', down: '내려가는 중', bottom: '앉음', up: '올라오는 중' };
  pick.pts.forEach((p, i) => {
    b += `<circle cx="${X(p.t)}" cy="${Y(p.a)}" r="7" fill="${INK}"/>` + T(X(p.t), Y(p.a) - 12, `${Math.round(p.a)}°`, { size: 11.5, a: 'middle', w: 700 });
    for (const [row, r, col] of [[0, p.A, RED], [1, p.B, GRN]]) {
      const yy = 400 + row * 70, prev = i ? pick.pts[i - 1][row ? 'B' : 'A'] : { count: 0 };
      b += `<rect x="${X(p.t) - 33}" y="${yy}" width="66" height="34" rx="6" fill="#fff" stroke="${r.count > prev.count ? col : '#d5dddd'}" stroke-width="${r.count > prev.count ? 2.5 : 1.5}"/>` + T(X(p.t), yy + 15, NAME[r.state], { size: 10, a: 'middle' }) + T(X(p.t), yy + 29, `${r.count}회`, { size: 11, a: 'middle', w: 700, fill: col });
    }
  });
  b += T(20, 421, '반복문', { size: 12, w: 700, fill: RED }) + T(20, 437, '없음', { size: 12, w: 700, fill: RED });
  b += T(20, 491, '반복문', { size: 12, w: 700, fill: GRN }) + T(20, 507, '있음(앱)', { size: 12, w: 700, fill: GRN });
  b += T(x0, 546, `끝 횟수: 반복문 없음 ${pick.pts.at(-1).A.count}회, 있음 ${pick.pts.at(-1).B.count}회 (정답 2회). 둘째 번: 160° 다음 장이 곧바로 97°여도 한 칸만 옮겨 ‘내려가는 중’, 그다음 114°는 110°보다 커서 ‘앉음’을 못 거친다`, { size: 12.5, fill: SUB });
  fs.writeFileSync(new URL('14_느린기기.svg', OUT), svg(W, H, b));
  console.log('느린 기기 예시', pick.off.toFixed(3), pick.pts.map((p) => `${p.t.toFixed(2)}:${Math.round(p.a)} ${p.A.state}/${p.A.count} ${p.B.state}/${p.B.count}`).join(' | '));
}

// ── D. 실제 영상 테스트 구조 ──
{
  let b = T(32, 44, '실제 사람 영상을 앱에 넣은 방법', { size: 24, w: 800 }) + T(32, 70, '앱 코드는 그대로. 카메라 자리에 영상 파일을 넣고, 앱이 센 횟수를 따로 센 정답과 비교', { size: 14, fill: SUB });
  const xs = [30, 222, 414, 606, 798], W = 172;
  const items = [['공개 무료 영상', 'Pexels · 15.8초 · mp4', '#fff', INK], ['형식 바꾸기', 'ffmpeg → y4m', '#fff', INK], ['가짜 카메라', '브라우저 실행 옵션', '#eef3ff', BLU], ['스쿼트 코치', '카메라 모드 · 코드 그대로', '#f6faf3', GRN], ['기록', '사건 · 각도 · 횟수', '#fff', INK]];
  items.forEach(([t, s2, f, c], i) => { b += box(xs[i], 110, W, 70, t, s2, { fill: f, stroke: c }); if (i) b += arrow([[xs[i] - 20, 145], [xs[i] - 2, 145]]); });
  b += T(xs[1] + W / 2, 206, '양옆 여백 → 1280×720', { size: 12, a: 'middle', fill: SUB }) + T(xs[2] + W / 2, 206, '--use-file-for-fake-video-capture', { size: 11, a: 'middle', fill: BLU, mono: true }) + T(xs[3] + W / 2, 206, '세 바퀴 = 실제 24회', { size: 12, a: 'middle', fill: SUB });
  b += box(30, 250, 364, 70, '정답 만들기', '0.25초 간격 정지 화면을 보고 직접 셈 → 8회', { fill: '#fff', stroke: INK, dash: true });
  b += arrow([[110, 180], [110, 250]], { dash: true });
  b += box(606, 250, 364, 70, '비교: 24회 중 24회', '최저 무릎 46~53° · 상체 40~43° (경고 45° 아래)', { fill: '#f6faf3', stroke: GRN });
  b += arrow([[884, 180], [884, 250]]) + arrow([[394, 285], [606, 285]], { label: '정답 8회 × 3바퀴', lx: 500, ly: 277 });
  fs.writeFileSync(new URL('15_실제영상테스트.svg', OUT), svg(1000, 350, b));
}
console.log('ok');
