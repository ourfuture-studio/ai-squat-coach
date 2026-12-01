// coach.js — 스쿼트 코치의 "계산" 부분 (카메라·화면 코드 없음 → node에서도 그대로 돈다)
// 흐름: 관절 점 33개 → 세 점 고르기 → 무릎 각도 → 흔들림 다듬기 → 상태 기계로 횟수 → 자세 규칙
// 숫자 설정값(문턱 각도 등)은 이 앱이 정한 값이다. 운동 처방·의학적 기준이 아니다.

// MediaPipe Pose 관절 번호 (33개 중 이 앱이 쓰는 것)
export const LM = {
  NOSE: 0, L_SHOULDER: 11, R_SHOULDER: 12, L_ELBOW: 13, R_ELBOW: 14, L_WRIST: 15, R_WRIST: 16,
  L_HIP: 23, R_HIP: 24, L_KNEE: 25, R_KNEE: 26, L_ANKLE: 27, R_ANKLE: 28,
};

// 그림용 뼈대 선 (점 두 개씩)
export const SKELETON = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [24, 26], [26, 28], [27, 29], [29, 31], [27, 31], [28, 30], [30, 32], [28, 32],
  [0, 2], [0, 5], [2, 7], [5, 8], [9, 10],
];

export const SETTINGS = {
  startDown: 150,   // 이 각도보다 굽으면 "내려가는 중"
  downAngle: 110,   // 이 각도보다 깊으면 "앉음" (= 한 번 인정되는 깊이)
  upAngle: 160,     // 이 각도보다 펴지면 "서 있음" (= 한 번 완료)
  tau: 0.08,        // 흔들림 다듬기 시간 상수(초). 클수록 부드럽지만 늦게 따라온다
  minVisibility: 0.5, // 이보다 안 보이는 점은 믿지 않는다
  maxLean: 45,      // 상체가 세로선에서 이만큼 넘게 숙여지면 "상체를 세워요"
  cooldown: 3,      // 같은 말을 이 시간(초) 안에 되풀이하지 않는다
};

// 정규화 좌표(0~1) → 픽셀. 가로·세로 길이가 달라서 각도는 반드시 픽셀로 잰다
export function toPx(lm, w, h) {
  return { x: lm.x * w, y: lm.y * h, v: lm.visibility ?? 1 };
}

// 세 점 a-b-c 에서 b(무릎)의 안쪽 각도. 두 화살표(b→a, b→c)의 방향 차이
export function angleAt(a, b, c) {
  const a1 = Math.atan2(a.y - b.y, a.x - b.x);
  const a2 = Math.atan2(c.y - b.y, c.x - b.x);
  let d = Math.abs(a1 - a2) * 180 / Math.PI;
  return d > 180 ? 360 - d : d;
}

// 상체 기울기: 엉덩이→어깨 선이 세로(위쪽)에서 얼마나 기울었나 (0 = 똑바로)
export function leanFromVertical(shoulder, hip) {
  return Math.atan2(Math.abs(shoulder.x - hip.x), hip.y - shoulder.y) * 180 / Math.PI;
}

// 카메라에 더 잘 보이는 쪽 다리를 고른다 (옆모습이면 먼 쪽 다리는 가려진다)
export function pickSide(lms) {
  const vis = (i) => lms[i].visibility ?? 1;
  const left = vis(LM.L_HIP) + vis(LM.L_KNEE) + vis(LM.L_ANKLE);
  const right = vis(LM.R_HIP) + vis(LM.R_KNEE) + vis(LM.R_ANKLE);
  return left >= right
    ? { name: '왼쪽', hip: LM.L_HIP, knee: LM.L_KNEE, ankle: LM.L_ANKLE, shoulder: LM.L_SHOULDER }
    : { name: '오른쪽', hip: LM.R_HIP, knee: LM.R_KNEE, ankle: LM.R_ANKLE, shoulder: LM.R_SHOULDER };
}

// 흔들림 다듬기: 지수 이동 평균. 프레임 간격(dt)이 달라도 같은 부드러움이 되도록 시간으로 섞는다
export class Smoother {
  constructor(tau = SETTINGS.tau) { this.tau = tau; this.value = null; this.t = 0; }
  update(v, t) {
    if (this.value === null) { this.value = v; this.t = t; return v; }
    const alpha = 1 - Math.exp(-(t - this.t) / this.tau);
    this.value += alpha * (v - this.value);
    this.t = t;
    return this.value;
  }
  reset() { this.value = null; }
}

// 횟수 세기 = 상태 기계. 문턱을 두 개(앉음 110° / 서 있음 160°) 두어 경계에서 떨려도 두 번 세지 않는다
export const STATES = { stand: '서 있음', down: '내려가는 중', bottom: '앉음', up: '올라오는 중' };

export class RepCounter {
  constructor(s = SETTINGS) { this.s = s; this.reset(); }
  reset() { this.state = 'stand'; this.count = 0; this.rep = null; }
  // angle: 다듬은 무릎 각도, lean: 상체 기울기. 돌려주는 값: 이번 프레임에 생긴 사건들
  update(angle, t, lean = 0) {
    const ev = [];
    if (this.rep) {
      this.rep.min = Math.min(this.rep.min, angle);
      this.rep.maxLean = Math.max(this.rep.maxLean, lean);
    }
    // 화면이 느려 한 프레임에 각도가 크게 뛰면 여러 칸을 한 번에 건너간다 (예: 서 있음 → 앉음)
    for (let i = 0; i < 4; i++) {
      const before = this.state;
      this.#move(angle, t, lean, ev);
      if (this.state === before) break;
    }
    if (this.rep && !this.rep.leanWarned && this.state !== 'stand' && lean > this.s.maxLean) {
      this.rep.leanWarned = true; ev.push({ type: 'lean', lean });
    }
    return ev;
  }
  #move(angle, t, lean, ev) {
    const s = this.s;
    switch (this.state) {
      case 'stand':
        if (angle < s.startDown) { this.state = 'down'; this.rep = { start: t, min: angle, maxLean: lean, leanWarned: false }; }
        break;
      case 'down':
        if (angle < s.downAngle) this.state = 'bottom';
        else if (angle > s.upAngle) { // 깊이 앉지 않고 다시 섰다 → 세지 않음
          if (this.rep.min < s.startDown - 5) ev.push({ type: 'shallow', min: this.rep.min });
          this.state = 'stand'; this.rep = null;
        }
        break;
      case 'bottom':
        if (angle > s.downAngle + 10) this.state = 'up';
        break;
      case 'up':
        if (angle < s.downAngle) this.state = 'bottom';
        else if (angle > s.upAngle) {
          this.count += 1;
          ev.push({ type: 'rep', n: this.count, min: this.rep.min, maxLean: this.rep.maxLean, dur: t - this.rep.start });
          this.state = 'stand'; this.rep = null;
        }
        break;
    }
  }
}

// 비교용: 문턱 하나(110°)만 두고 "위로 넘을 때마다" 세는 순진한 방법 → 떨림에 약하다
export function naiveCount(angles, threshold = 110) {
  let n = 0;
  for (let i = 1; i < angles.length; i++) if (angles[i - 1] <= threshold && angles[i] > threshold) n++;
  return n;
}

// 같은 말 되풀이 막기
export class FeedbackGate {
  constructor(cooldown = SETTINGS.cooldown) { this.cooldown = cooldown; this.last = {}; }
  allow(key, t) {
    if (this.last[key] !== undefined && t - this.last[key] < this.cooldown) return false;
    this.last[key] = t; return true;
  }
}

const NUM = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
export function spokenCount(n) {
  if (n <= 10) return NUM[n];
  if (n < 20) return '열' + NUM[n - 10];
  if (n === 20) return '스물';
  return `${n}`;
}

// 사건 → 화면·목소리에 낼 한마디 (AI 판단이 아니라 우리가 정한 규칙)
export function messageFor(e, s = SETTINGS) {
  if (e.type === 'rep') {
    if (e.maxLean > s.maxLean) return { key: 'rep', text: `${e.n}회. 다음엔 상체를 세워요`, tone: 'warn', say: `${spokenCount(e.n)}. 상체를 세워요` };
    return { key: 'rep', text: `${e.n}회 좋아요`, tone: 'good', say: spokenCount(e.n) };
  }
  if (e.type === 'shallow') return { key: 'shallow', text: '조금 더 앉아요', tone: 'warn', say: '조금 더 앉아요' };
  if (e.type === 'lean') return { key: 'lean', text: '상체를 세워요', tone: 'warn', say: '상체를 세워요' };
  if (e.type === 'hidden') return { key: 'hidden', text: '몸 전체(어깨~발목)가 보이게 서 주세요', tone: 'info', say: '몸 전체가 보이게 서 주세요' };
  return null;
}

// 한 프레임 처리: 관절 점 33개 → 결과 한 묶음. 화면 코드는 이 결과만 그린다
export class Coach {
  constructor(s = SETTINGS) {
    this.s = s; this.smooth = new Smoother(s.tau); this.counter = new RepCounter(s);
    this.gate = new FeedbackGate(s.cooldown); this.hiddenSince = null;
  }
  reset() { this.smooth.reset(); this.counter.reset(); this.gate = new FeedbackGate(this.s.cooldown); }
  step(lms, w, h, t) {
    const side = pickSide(lms);
    const p = {};
    for (const k of ['shoulder', 'hip', 'knee', 'ankle']) p[k] = toPx(lms[side[k]], w, h);
    const minV = Math.min(p.hip.v, p.knee.v, p.ankle.v);
    const out = { side: side.name, pts: p, ok: minV >= this.s.minVisibility, state: this.counter.state, count: this.counter.count, events: [] };
    if (!out.ok) {
      // 잠깐 가려진 건 넘어가고, 1초 넘게 안 보이면 알려 준다
      if (this.hiddenSince === null) this.hiddenSince = t;
      if (t - this.hiddenSince > 1) out.events.push({ type: 'hidden' });
      return out;
    }
    this.hiddenSince = null;
    out.raw = angleAt(p.hip, p.knee, p.ankle);
    out.angle = this.smooth.update(out.raw, t);
    out.lean = leanFromVertical(p.shoulder, p.hip);
    out.events = this.counter.update(out.angle, t, out.lean);
    out.state = this.counter.state; out.count = this.counter.count;
    return out;
  }
}

// ── 연습 모드: 카메라 없이 쓰는 "가상 관절 데이터" (막대 인형이 옆모습으로 스쿼트) ──
// 실제 사람 영상이 아니다. 화면에도 '가상 데이터'라고 표시한다.
export const SIM_W = 1280, SIM_H = 720;
// [가장 깊은 무릎 각도, 가장 숙인 상체 각도]: 좋은 자세 / 얕음 / 많이 숙임 이 섞여 있다
export const SIM_REPS = [[85, 28], [90, 30], [128, 18], [88, 30], [84, 58], [92, 26]];
const REP_DUR = 2.4, PAUSE = 0.9;

function jitter(frame, i, k) { // 정해진 씨앗으로 만든 떨림 (실행할 때마다 같다)
  const x = Math.sin(frame * 12.9898 + i * 78.233 + k * 37.719) * 43758.5453;
  return (x - Math.floor(x)) - 0.5;
}

export function simAngleAt(t) {
  t = Math.max(0, t);
  const cycle = REP_DUR + PAUSE, i = Math.floor(t / cycle), u = t - i * cycle;
  const [depth, lean] = SIM_REPS[i % SIM_REPS.length];
  if (u >= REP_DUR) return { knee: 172, lean: 8 };
  const prog = (1 - Math.cos((u / REP_DUR) * 2 * Math.PI)) / 2; // 0 → 1 → 0
  return { knee: 172 - (172 - depth) * prog, lean: 8 + (lean - 8) * prog };
}

export function simulate(t, { noise = 3 } = {}) {
  const { knee: theta, lean } = simAngleAt(t);
  const rad = Math.PI / 180, L = 150, T = 190, bend = 180 - theta;
  const rot = (v, a) => ({ x: v.x * Math.cos(a) - v.y * Math.sin(a), y: v.x * Math.sin(a) + v.y * Math.cos(a) });
  const ankle = { x: 700, y: 640 };
  const a = bend * 0.42 * rad; // 정강이가 앞으로 기우는 정도
  const knee = { x: ankle.x + L * Math.sin(a), y: ankle.y - L * Math.cos(a) };
  const d1 = { x: -Math.sin(a), y: Math.cos(a) }; // 무릎→발목 방향
  const c1 = rot(d1, theta * rad), c2 = rot(d1, -theta * rad);
  const d2 = c1.x < c2.x ? c1 : c2; // 무릎→엉덩이: 뒤쪽(-x)으로
  const hip = { x: knee.x + L * d2.x, y: knee.y + L * d2.y };
  const sh = { x: hip.x + T * Math.sin(lean * rad), y: hip.y - T * Math.cos(lean * rad) };
  const head = { x: sh.x + 62 * Math.sin(lean * rad) + 14, y: sh.y - 62 * Math.cos(lean * rad) };
  const arm = (bend / 95) * 80 * rad; // 앉을수록 팔을 앞으로
  const dirArm = rot({ x: 0, y: 1 }, -Math.min(arm, 85 * rad));
  const elbow = { x: sh.x + 95 * dirArm.x, y: sh.y + 95 * dirArm.y };
  const wrist = { x: elbow.x + 85 * dirArm.x, y: elbow.y + 85 * dirArm.y };
  const near = { 0: head, 11: sh, 13: elbow, 15: wrist, 23: hip, 25: knee, 27: ankle };
  const P = new Array(33);
  const put = (i, pt, v) => { P[i] = { x: pt.x, y: pt.y, z: 0, visibility: v }; };
  // 가까운 쪽(왼쪽 번호)은 잘 보이고, 먼 쪽(오른쪽 번호)은 조금 뒤에 반쯤 가려진다
  for (const [i, pt] of Object.entries(near)) {
    const n = +i;
    put(n, pt, 0.98);
    if (n !== 0) put(n + 1, { x: pt.x - 16, y: pt.y - 6 }, 0.55);
  }
  for (const i of [1, 2, 3]) put(i, { x: head.x + 6, y: head.y - 10 }, 0.95);
  for (const i of [4, 5, 6]) put(i, { x: head.x - 2, y: head.y - 10 }, 0.5);
  put(7, { x: head.x - 12, y: head.y - 4 }, 0.95); put(8, { x: head.x - 20, y: head.y - 4 }, 0.4);
  put(9, { x: head.x + 10, y: head.y + 14 }, 0.95); put(10, { x: head.x + 4, y: head.y + 14 }, 0.5);
  for (const i of [17, 19, 21]) put(i, { x: wrist.x + 12 * dirArm.x, y: wrist.y + 12 * dirArm.y }, 0.9);
  for (const i of [18, 20, 22]) put(i, { x: wrist.x - 16 + 12 * dirArm.x, y: wrist.y - 6 + 12 * dirArm.y }, 0.5);
  put(29, { x: ankle.x - 22, y: ankle.y + 14 }, 0.95); put(31, { x: ankle.x + 48, y: ankle.y + 16 }, 0.95);
  put(30, { x: ankle.x - 38, y: ankle.y + 8 }, 0.5); put(32, { x: ankle.x + 32, y: ankle.y + 10 }, 0.5);
  // 실제 AI 출력처럼 프레임마다 조금씩 떨리게 + 정규화 좌표(0~1)로
  const frame = Math.round(t * 30);
  return P.map((q, i) => ({
    x: (q.x + noise * jitter(frame, i, 1)) / SIM_W,
    y: (q.y + noise * jitter(frame, i, 2)) / SIM_H,
    z: 0, visibility: q.visibility,
  }));
}
