// README 캡처 2장 (연습 모드 = 가상 관절 데이터, 실제 사람 영상 없음)
// 준비: npm i playwright (Microsoft Edge 사용)
// 실행: 앱을 8090에 켠 뒤  node docs/capture.cjs
const path = require('path');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 2 });
  await page.goto('http://localhost:8090/?mode=sim&mute=1&why=1');
  const state = () => page.evaluate(() => ({
    bubble: document.getElementById('bubble').className.includes('show') ? document.getElementById('bubble').textContent : '',
    angle: parseFloat(document.querySelector('#data tr.key td:last-child')?.textContent || '999'),
    count: +document.getElementById('count').textContent,
  }));
  const waitFor = async (ok, ms = 40000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { const s = await state(); if (ok(s)) return s; await page.waitForTimeout(30); }
    throw new Error('기다리던 장면이 오지 않음');
  };
  // 06: 상체를 많이 숙인 반복에서 "상체를 세워요"가 뜬 채 깊이 앉은 순간
  console.log('06', await waitFor((s) => s.bubble === '상체를 세워요' && s.angle < 100));
  await page.locator('.main').screenshot({ path: path.join(__dirname, '06_앱화면.png') });
  // 07: 원리 보기 판 (다음 좋은 반복에서 앉는 중)
  await page.waitForTimeout(2500);
  console.log('07', await waitFor((s) => s.angle < 120 && s.angle > 100 && !s.bubble));
  await page.locator('#why').screenshot({ path: path.join(__dirname, '07_원리보기.png') });
  await browser.close();
})();
