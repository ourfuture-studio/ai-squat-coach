// 연습 모드 가상 데이터로 계산 부분을 검사한다:  node test_coach.mjs
import { Coach, simulate, simAngleAt, angleAt, naiveCount, SIM_W, SIM_H, SIM_REPS } from './coach.js';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? '통과' : '실패'}  ${name} ${extra}`); if (!ok) fail++; };

// 1) 각도 공식: 직각, 일직선, 135°
check('직각 = 90°', Math.abs(angleAt({ x: 0, y: -1 }, { x: 0, y: 0 }, { x: 1, y: 0 }) - 90) < 1e-9);
check('일직선 = 180°', Math.abs(angleAt({ x: 0, y: -1 }, { x: 0, y: 0 }, { x: 0, y: 1 }) - 180) < 1e-9);
check('135°', Math.abs(angleAt({ x: -1, y: -1 }, { x: 0, y: 0 }, { x: 0, y: 1 }) - 135) < 1e-9);

// 2) 막대 인형의 각도를 되읽으면 만든 각도와 같아야 한다 (떨림 없이)
let maxErr = 0;
for (let t = 0; t < 20; t += 0.05) {
  const lm = simulate(t, { noise: 0 });
  const px = (i) => ({ x: lm[i].x * SIM_W, y: lm[i].y * SIM_H });
  maxErr = Math.max(maxErr, Math.abs(angleAt(px(23), px(25), px(27)) - simAngleAt(t).knee));
}
check('가상 데이터 각도 되읽기', maxErr < 0.01, `(최대 오차 ${maxErr.toFixed(4)}°)`);

// 3) 두 바퀴(12번 시도) 돌리기: 30fps
function run(noise, fps = 30) {
  const coach = new Coach(), raws = [], events = [];
  const total = SIM_REPS.length * 2 * 3.3;
  for (let f = 0; f <= total * fps; f++) {
    const t = f / fps, r = coach.step(simulate(t, { noise }), SIM_W, SIM_H, t);
    raws.push(r.raw); events.push(...r.events.map((e) => ({ ...e, t })));
  }
  return { coach, raws, events };
}
const good = SIM_REPS.filter(([d]) => d < 110).length * 2;
const shallow = SIM_REPS.filter(([d]) => d >= 110).length * 2;
const leaning = SIM_REPS.filter(([d, l]) => d < 110 && l > 45).length * 2;
for (const noise of [3, 8]) {
  const { coach, raws, events } = run(noise);
  const cnt = (k) => events.filter((e) => e.type === k).length;
  check(`떨림 ${noise}px: 횟수`, coach.counter.count === good, `(${coach.counter.count} / 기대 ${good})`);
  check(`떨림 ${noise}px: 얕음 알림`, cnt('shallow') === shallow, `(${cnt('shallow')} / 기대 ${shallow})`);
  check(`떨림 ${noise}px: 상체 알림`, cnt('lean') === leaning, `(${cnt('lean')} / 기대 ${leaning})`);
  console.log(`      비교: 문턱 하나(110°)로 다듬지 않은 각도를 세면 ${naiveCount(raws)}회 (정답 ${good})`);
}
// 4) 느린 기기: 1초에 10장 / 6장만 처리해도 같은 결과여야 한다
for (const fps of [10, 6]) {
  const { coach, events } = run(5, fps);
  check(`${fps}fps: 횟수`, coach.counter.count === good, `(${coach.counter.count} / 기대 ${good})`);
  check(`${fps}fps: 얕음 알림`, events.filter((e) => e.type === 'shallow').length === shallow);
}
process.exit(fail ? 1 : 0);
