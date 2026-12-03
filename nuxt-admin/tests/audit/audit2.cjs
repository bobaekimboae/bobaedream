const { chromium } = require('playwright');
const B = (process.env.ADMIN_URL || 'http://127.0.0.1:5211/') + '#'; const KEY = 'bbm-admin-featured-v1';
const res = []; const ok = (area, name, cond, note = '') => res.push({ area, name, pass: !!cond, note: String(note).slice(0, 140) });
(async () => {
  const b = await chromium.launch({ args: ['--no-proxy-server'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage(); const errs = [];
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text())); p.on('pageerror', (e) => errs.push('PE ' + e.message));
  const go = async (h) => { await p.goto('about:blank'); await p.goto(B + h, { waitUntil: 'networkidle' }); await p.waitForTimeout(350); };
  const st = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
  const put = (fn) => p.evaluate(([k, f]) => { const s = JSON.parse(localStorage.getItem(k)); new Function('s', f)(s); localStorage.setItem(k, JSON.stringify(s)); }, [KEY, fn]);
  const reset = async () => { await go('/community/featured'); await p.evaluate(() => localStorage.clear()); await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(300); };
  const openPick = async (scope, title) => { const row = p.locator(`${scope} tbody tr`, { hasText: title }); await row.locator('button').click(); await p.waitForTimeout(300); };

  // A. 없는 주소 · 없는 게시판
  await go('/nope'); ok('주소', '없는 주소 안내', (await p.innerText('body')).includes('찾는 화면이 없어요'));
  await go('/preview/board/zzz'); ok('주소', '없는 게시판 안내', (await p.innerText('body')).includes('없는 게시판'));

  // B. 규칙 서랍 Esc · 포커스
  await reset(); await p.getByRole('button', { name: '규칙' }).click(); await p.waitForTimeout(400);
  ok('규칙', '열면 닫기 버튼에 포커스', await p.evaluate(() => document.activeElement?.getAttribute('aria-label') === '닫기'));
  ok('규칙', '신고 시험 버튼에 지정 글 포함', await p.locator('.v-navigation-drawer--active button', { hasText: '#10' }).count() >= 3);
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  ok('규칙', 'Esc로 닫힘', await p.locator('.v-navigation-drawer--right.v-navigation-drawer--active').count() === 0);
  ok('규칙', '닫으면 「규칙」 버튼으로 포커스 복귀', await p.evaluate(() => document.activeElement?.textContent?.trim() === '규칙'));

  // C. 성인 글 → 메인 막힘, 신고 글 → 지정 불가
  await p.locator('#candidates-main .pill', { hasText: '전체' }).click();
  const adultRow = p.locator('#candidates-main tbody tr', { hasText: '레이싱모델' });
  ok('차단', '성인 글은 메인 후보에서 막힘', (await adultRow.count()) === 0 || await adultRow.locator('button').isDisabled(), await adultRow.innerText().catch(() => '없음'));
  const repRow = p.locator('#candidates-main tbody tr', { hasText: 'W214' });
  ok('차단', '신고 처리 중 글 막힘 + 사유 표시', (await repRow.count()) === 0 || (await repRow.locator('button').isDisabled() && /신고/.test(await repRow.innerText())), await repRow.innerText().catch(() => '없음'));

  // D. 지정 창 초기화 · 기간 경계
  await p.locator('#candidates-main .pill', { hasText: '지정 가능' }).click();
  await p.locator('#candidates-main tbody tr:has(button:not([disabled]))').first().locator('button').click(); await p.waitForTimeout(300);
  await p.locator('.v-dialog .v-switch input').check(); await p.waitForTimeout(150);
  ok('지정 창', '예약 켜고 시각 비우면 막힘', await p.locator('.v-dialog .apply').isDisabled());
  await p.locator('.v-dialog input[type="datetime-local"]').fill('2020-01-01T10:00'); await p.waitForTimeout(150);
  ok('지정 창', '지난 시각 예약 막힘 + 안내', await p.locator('.v-dialog .apply').isDisabled() && (await p.locator('.v-dialog').innerText()).includes('지금보다 뒤'));
  await p.locator('.v-dialog .v-switch input').uncheck(); await p.waitForTimeout(150);
  await p.locator('.v-dialog input[placeholder="비우면 원래 제목"]').fill('바꿔본 제목');
  await p.locator('.v-dialog .reset').click(); await p.waitForTimeout(150);
  ok('지정 창', '초기화 → 표시 제목 비움', (await p.locator('.v-dialog input[placeholder="비우면 원래 제목"]').inputValue()) === '');
  ok('지정 창', '초기화해도 창 유지', (await p.locator('.v-dialog .apply').count()) === 1);
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  ok('지정 창', 'Esc 닫으면 저장 안 됨', (await st()).entries.length === 6);

  // E. 기간 끝 → 자동 내림, 예약 시작 → 노출
  await put("s.entries.find(x=>x.id===1).endsAt = Date.now() - 1000; const e=s.entries.find(x=>x.id===6); e.startsAt = Date.now() - 1000;");
  await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(400);
  const mainTxt = await p.locator('section[aria-label="메인 운영자 추천 칸"]').innerText();
  ok('자동', '기간 끝난 지정은 칸에서 빠짐', !mainTxt.includes(await p.evaluate(() => 'xx')) && (await p.locator('section[aria-label="메인 운영자 추천 칸"] .row:not(.empty-slot)').count()) === 1, mainTxt.slice(0, 80));
  ok('자동', '시작 시각 지난 예약은 「예약」 표시 안 함', (await p.locator('.badge.notice').count()) === 0);
  // F. 3일 늘리기
  await reset();
  const r0 = p.locator('section[aria-label="메인 운영자 추천 칸"] .row:not(.empty-slot)').first();
  const id0 = (await st()).entries.filter((e) => e.placement === 'main' && e.mode === 'featured' && e.status === 'live').sort((a, c) => a.position - c.position)[0];
  await r0.locator('[aria-label="더보기"]').click(); await p.locator('.v-list-item', { hasText: '3일 늘리기' }).click(); await p.waitForTimeout(200);
  const id0b = (await st()).entries.find((e) => e.id === id0.id); ok('칸', '3일 늘리기', id0b.endsAt - id0.endsAt === 72 * 3600e3);
  for (let i = 0; i < 12; i++) { await r0.locator('[aria-label="더보기"]').click(); const it = p.locator('.v-list-item', { hasText: '3일 늘리기' }); if (await it.getAttribute('aria-disabled') === 'true' || (await it.getAttribute('class')).includes('disabled')) { await p.keyboard.press('Escape'); break; } await it.click(); await p.waitForTimeout(100); }
  const id0c = (await st()).entries.find((e) => e.id === id0.id);
  ok('칸', '여러 번 늘려도 30일 넘지 않음', id0c.endsAt - id0c.startsAt <= 720 * 3600e3, Math.round((id0c.endsAt - id0c.startsAt) / 3600e3) + 'h');
  ok('칸', '늘린 뒤 720시간 넘지 않음(규칙)', id0b.endsAt - id0b.startsAt <= 720 * 3600e3, Math.round((id0b.endsAt - id0b.startsAt) / 3600e3) + 'h');

  // G. 게시판 칸 꽉 참 → 자동 내림
  await p.locator('.v-tab', { hasText: '게시판' }).click(); await p.waitForTimeout(300);
  const limitTxt = await p.locator('.v-window-item--active section[aria-label="게시판 순위 고정 칸"] .usage').innerText();
  ok('게시판', '순위 고정 칸 사용량 표시', /\d+ \/ 2/.test(limitTxt), limitTxt);
  for (let i = 0; i < 3; i++) {
    const row = p.locator('#candidates-board tbody tr:has(button:not([disabled]))').first(); if (!(await row.count())) break;
    await row.locator('button').click(); await p.waitForTimeout(300);
    await p.locator('.v-dialog .pill', { hasText: '순위 고정' }).click(); await p.locator('.v-dialog .apply').click(); await p.waitForTimeout(300);
  }
  const bp = (await st()).entries.filter((e) => e.placement === 'board' && e.boardCode === 'blackbox' && e.mode === 'pinned' && ['live', 'scheduled'].includes(e.status));
  ok('게시판', '순위 고정 2칸을 넘지 않음', bp.length <= 2, bp.length);

  // H. 반려 이유 새로고침 뒤 유지
  await reset(); await p.locator('.v-tab', { hasText: '검토 대기' }).click(); await p.waitForTimeout(200);
  await p.locator('.req-card').first().locator('input').fill('사진 저작권 확인 필요'); await p.locator('.req-card').first().getByRole('button', { name: '반려' }).click(); await p.waitForTimeout(300);
  await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(300);
  ok('검토', '반려 이유가 새로고침 뒤에도 남음', (await st()).logs.some((l) => l.detail.includes('사진 저작권 확인 필요')));

  // I. 매니저: 남의 게시판 미리보기
  await p.locator('.role .v-select').click(); await p.getByRole('option', { name: /매니저/ }).first().click(); await p.waitForTimeout(200);
  const myBoard = (await p.locator('.role-who').innerText());
  await go('/preview/board/free');
  const isMine = myBoard.includes('자유');
  ok('매니저', '남의 게시판 미리보기는 권한 안내', isMine || (await p.innerText('body')).includes('지정 권한이 없어요'), myBoard);
  ok('매니저', '남의 게시판에서 관리 모드 스위치 숨김', isMine || (await p.locator('.v-switch').count()) === 0);

  // J. 화면 넘침 · 콘솔
  for (const vw of [390, 768, 1024, 1440]) {
    await p.setViewportSize({ width: vw, height: 900 });
    for (const h of ['/community/featured', '/community/featured?tab=board', '/community/featured?tab=requests', '/community/featured?tab=logs', '/preview/main', '/preview/board/blackbox']) {
      await go(h); const ov = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (ov > 1) ok('넘침', `${vw} ${h}`, false, `가로 넘침 ${ov}px`);
    }
  }
  ok('넘침', '4개 폭 × 6개 화면 가로 넘침 없음', !res.some((r) => r.area === '넘침' && !r.pass));
  ok('콘솔', '오류 0', errs.length === 0, errs.slice(0, 3).join(' | '));
  const f = res.filter((r) => !r.pass); console.log(`통과 ${res.length - f.length} / ${res.length}`); f.forEach((r) => console.log(`실패 [${r.area}] ${r.name} — ${r.note}`));
  require('fs').writeFileSync(process.env.OUT_DIR ? process.env.OUT_DIR + '/audit2.json' : 'audit2.json', JSON.stringify(res, null, 1)); await b.close();
})().catch((e) => { console.log('중단:', e.message.split('\n')[0]); console.log(res.filter((r) => !r.pass).map((r) => r.name).join(', ')); process.exit(1); });
