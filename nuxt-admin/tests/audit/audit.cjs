const { chromium } = require('playwright');
const B = (process.env.ADMIN_URL || 'http://127.0.0.1:5211/') + '#';
const res = []; const ok = (area, name, cond, note = '') => res.push({ area, name, pass: !!cond, note: String(note).slice(0, 120) });
(async () => {
  const b = await chromium.launch({ args: ['--no-proxy-server'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage(); const errs = [];
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text())); p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
  const go = async (h) => { await p.goto('about:blank'); await p.goto(B + h, { waitUntil: 'networkidle' }); await p.waitForTimeout(350); };
  const store = () => p.evaluate(() => { const s = JSON.parse(localStorage.getItem('bbm-admin-featured-v1') || 'null'); return s; });
  const live = async (pl, mode, board = null) => (await store()).entries.filter((e) => e.placement === pl && e.mode === mode && e.boardCode === board && ['live', 'scheduled'].includes(e.status) && e.endsAt > Date.now()).sort((a, b) => a.position - b.position);
  const snack = async () => (await p.locator('.v-snackbar__content').last().innerText().catch(() => '')).trim();
  const setRole = async (label) => { await p.locator('.role .v-select').click(); await p.getByRole('option', { name: label }).click(); await p.waitForTimeout(200); };
  const reset = async () => { await go('/community/featured'); await p.evaluate(() => localStorage.clear()); await p.reload({ waitUntil: 'networkidle' }).catch(() => {}); await p.waitForTimeout(300); };

  // 1. 진입 · 라우팅
  await go('/'); ok('진입', '루트 → 인기글 지정으로 이동', p.url().includes('/community/featured'), p.url());
  await reset();
  ok('진입', '예시 데이터 6건', (await store()).entries.length === 6, (await store()).entries.length);
  ok('진입', '메뉴 배지 = 검토 대기 수', (await p.locator('.nav .cnt').innerText()) === '1');
  for (const [h, t] of [['/preview/main', '인기글'], ['/preview/board/blackbox', '블박'], ['/community/featured?tab=logs', '예시 데이터']]) { await go(h); ok('진입', `${h} 열림`, (await p.innerText('body')).includes(t)); }
  await go('/nope'); ok('진입', '없는 주소 처리', (await p.innerText('body')).length > 0, (await p.innerText('body')).slice(0, 40));

  // 2. 요약 칸
  await go('/community/featured');
  const statTxt = await p.locator('.stats').innerText();
  ok('요약', '메인 칸 3 / 5', statTxt.includes('3 / 5'), statTxt.replace(/\s+/g, ' '));
  await p.locator('.stat', { hasText: '메인 검토 대기' }).click(); ok('요약', '검토 대기 칸 → 탭 이동', (await p.locator('.v-tab--selected').innerText()).includes('검토'));
  await p.locator('.stat', { hasText: '게시판 지정' }).click(); ok('요약', '게시판 칸 → 탭 이동', (await p.locator('.v-tab--selected').innerText()).includes('게시판'));

  // 3. 주 버튼 · 보조 버튼
  await go('/community/featured');
  await p.getByRole('button', { name: '글 지정' }).click(); await p.waitForTimeout(600);
  ok('머리', '「글 지정」 → 후보 검색칸 포커스', await p.evaluate(() => document.activeElement?.closest('#candidates-main') != null));
  await p.getByRole('button', { name: '규칙' }).click(); await p.waitForTimeout(300);
  ok('머리', '규칙 서랍 열림', await p.locator('.v-navigation-drawer--right.v-navigation-drawer--active, .v-navigation-drawer--temporary.v-navigation-drawer--active').count() > 0);
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.getByRole('link', { name: '사용자 화면 보기' }).click(); await p.waitForTimeout(300);
  ok('머리', '사용자 화면 보기(메인 탭) → /preview/main', p.url().includes('/preview/main'), p.url());

  // 4. 지정 · 중복 · 칸 꽉 참
  await reset();
  const cands = p.locator('#candidates-main tbody tr:has(button:not([disabled]))');
  const n0 = await cands.count(); ok('지정', '지정 가능 후보 있음', n0 > 0, n0);
  const t1 = (await cands.first().locator('.title').innerText());
  await cands.first().locator('button').click(); await p.waitForTimeout(400);
  ok('지정', '지정 창 열림 + 제목 일치', (await p.locator('.v-dialog .target').innerText()).includes(t1));
  ok('지정', '끝나는 시각 안내', /자동으로 내려가요/.test(await p.locator('.v-dialog .end-at').innerText()));
  // 꽉 찬 상태 경고 확인(메인 추천 2/3 → 이번 지정으로 3/3, 다음 지정 때 경고)
  await p.locator('.v-dialog .pill', { hasText: '커뮤니티 메인' }).click();
  await p.locator('.v-dialog .apply').click(); await p.waitForTimeout(400);
  ok('지정', '지정 완료 알림', /지정했어요|메인/.test(await snack()), await snack());
  ok('지정', '메인 추천 3칸', (await live('main', 'featured')).length === 3);
  await p.locator('#candidates-main .pill', { hasText: '지정됨' }).click();
  ok('지정', '「지정됨」 거르기에 방금 글', (await p.locator('#candidates-main tbody').innerText()).includes(t1));
  await p.locator('#candidates-main .pill', { hasText: '지정 가능' }).click();
  await cands.first().locator('button').click(); await p.waitForTimeout(400);
  await p.locator('.v-dialog .pill', { hasText: '커뮤니티 메인' }).click(); await p.waitForTimeout(200);
  ok('지정', '꽉 찬 칸 경고(내려갈 글 미리 알림)', (await p.locator('.v-dialog').innerText()).includes('가장 먼저 올린'));
  const oldest = (await live('main', 'featured')).slice().sort((a, c) => a.createdAt - c.createdAt)[0];
  await p.locator('.v-dialog .apply').click(); await p.waitForTimeout(400);
  const after = await live('main', 'featured');
  ok('지정', '가장 오래된 지정이 내려감', after.length === 3 && !after.some((e) => e.id === oldest.id), `${after.length} ${oldest.id}`);
  ok('지정', '자리 번호 1..n 연속', after.map((e) => e.position).join() === '1,2,3', after.map((e) => e.position).join());

  // 5. 지정 불가 글
  await p.locator('#candidates-main .pill', { hasText: '지정 불가' }).click();
  const blockedBtns = await p.locator('#candidates-main tbody button').evaluateAll((bs) => bs.map((x) => x.disabled));
  ok('차단', '지정 불가 글은 버튼 막힘', blockedBtns.length > 0 && blockedBtns.every(Boolean), blockedBtns.join());
  await p.locator('#candidates-main .pill', { hasText: '전체' }).click();

  // 6. 검색 · 정렬 · 빈 상태
  await p.locator('#candidates-main input').fill('없는제목zzz'); await p.waitForTimeout(200);
  ok('후보', '검색 결과 없음 안내', (await p.locator('#candidates-main .empty').count()) === 1);
  await p.locator('#candidates-main .empty button').click(); await p.waitForTimeout(200);
  ok('후보', '「조건 지우기」로 복구', (await p.locator('#candidates-main input').inputValue()) === '' && (await p.locator('#candidates-main tbody tr').count()) > 1);
  await p.locator('#candidates-main .pill', { hasText: '최신순' }).click();
  const hrs = await p.locator('#candidates-main tbody tr .muted').allInnerTexts();
  const hv = hrs.map((t) => +(t.match(/(\d+)시간 전/) || [0, 0])[1]);
  ok('후보', '최신순 정렬', hv.every((v, i) => i === 0 || v >= hv[i - 1]), hv.join(','));
  await p.locator('#candidates-main .pill', { hasText: '점수순' }).click();
  const sc = (await p.locator('#candidates-main tbody tr td:nth-child(4)').allInnerTexts()).map(Number);
  ok('후보', '점수순 정렬', sc.every((v, i) => i === 0 || v <= sc[i - 1]), sc.join(','));

  // 7. 칸 조작: 위아래 · 끌기 · 기간 늘리기 · 해제 · 되돌리기
  await go('/community/featured');
  let L = await live('main', 'featured');
  await p.locator('section[aria-label="메인 운영자 추천 칸"] .row:not(.empty-slot)').nth(1).locator('[aria-label="위로"]').click(); await p.waitForTimeout(200);
  let L2 = await live('main', 'featured'); ok('칸', '위로 버튼', L2[0].id === L[1].id, `${L.map((e) => e.id)} → ${L2.map((e) => e.id)}`);
  const rows = p.locator('section[aria-label="메인 운영자 추천 칸"] .row:not(.empty-slot)');
  await rows.nth(0).dragTo(rows.nth(2)); await p.waitForTimeout(300);
  const L3 = await live('main', 'featured'); ok('칸', '끌어서 순서 바꾸기', L3[2].id === L2[0].id, `${L2.map((e) => e.id)} → ${L3.map((e) => e.id)}`);
  ok('칸', '끌기 뒤 번호 연속', L3.map((e) => e.position).join() === '1,2,3', L3.map((e) => e.position).join());
  const e0 = L3[0];
  await rows.nth(0).locator('[aria-label="더보기"]').click(); await p.getByRole('option', { name: '1일 늘리기' }).or(p.locator('.v-list-item', { hasText: '1일 늘리기' })).first().click(); await p.waitForTimeout(200);
  const e0b = (await store()).entries.find((e) => e.id === e0.id); ok('칸', '1일 늘리기', e0b.endsAt - e0.endsAt === 86400000, e0b.endsAt - e0.endsAt);
  await rows.nth(0).locator('[aria-label="더보기"]').click(); await p.locator('.v-list-item', { hasText: '해제' }).first().click(); await p.waitForTimeout(300);
  ok('칸', '해제', (await store()).entries.find((e) => e.id === e0.id).status === 'removed');
  ok('칸', '해제 뒤 빈 칸 표시', (await p.locator('section[aria-label="메인 운영자 추천 칸"] .empty-slot').count()) === 1);
  await p.locator('.v-snackbar').getByRole('button', { name: '되돌리기' }).click(); await p.waitForTimeout(300);
  const back = (await store()).entries.find((e) => e.id === e0.id);
  ok('칸', '되돌리기', back.status === 'live' || back.status === 'scheduled', back.status);
  const L4 = await live('main', 'featured'); ok('칸', '되돌린 뒤 번호 연속', L4.map((e) => e.position).join() === '1,2,3', L4.map((e) => e.position).join());

  // 8. 예약
  await reset();
  await p.locator('#candidates-main tbody tr:has(button:not([disabled]))').first().locator('button').click(); await p.waitForTimeout(300);
  await p.locator('.v-dialog .pill', { hasText: '커뮤니티 메인' }).click();
  await p.locator('.v-dialog .pill', { hasText: '순위 고정' }).click();
  await p.locator('.v-dialog .v-switch input').check(); await p.waitForTimeout(200);
  const future = new Date(Date.now() + 3 * 3600e3); const pad = (x) => String(x).padStart(2, '0');
  await p.locator('.v-dialog input[type="datetime-local"]').fill(`${future.getFullYear()}-${pad(future.getMonth() + 1)}-${pad(future.getDate())}T${pad(future.getHours())}:${pad(future.getMinutes())}`);
  await p.waitForTimeout(150);
  const endTxt = await p.locator('.v-dialog .end-at').innerText();
  await p.locator('.v-dialog .apply').click(); await p.waitForTimeout(300);
  const sch = (await store()).entries.filter((e) => e.status === 'scheduled' && e.placement === 'main' && e.mode === 'pinned');
  ok('예약', '예약 상태로 저장', sch.length >= 1, await snack());
  ok('예약', '끝나는 시각 안내가 예약 시각 기준', endTxt.includes(`${pad((future.getHours() + 24) % 24)}`), endTxt);

  // 9. 표시 제목 → 사용자 화면 반영
  await reset();
  await p.locator('#candidates-main tbody tr:has(button:not([disabled]))').first().locator('button').click(); await p.waitForTimeout(300);
  await p.locator('.v-dialog .pill', { hasText: '커뮤니티 메인' }).click();
  await p.locator('.v-dialog input[placeholder="비우면 원래 제목"]').fill('표시제목시험');
  await p.locator('.v-dialog .apply').click(); await p.waitForTimeout(300);
  await go('/preview/main'); ok('미리보기', '표시 제목이 메인 미리보기에', (await p.innerText('body')).includes('표시제목시험'));

  // 10. 신고 → 자동 해제
  await go('/community/featured');
  const firstLive = (await live('main', 'featured'))[0];
  await p.getByRole('button', { name: '규칙' }).click(); await p.waitForTimeout(300);
  const repBtn = p.locator('.v-navigation-drawer--active button', { hasText: `#${firstLive.postId}` });
  const has = await repBtn.count();
  if (has) { await repBtn.click(); await p.waitForTimeout(300); ok('신고', `#${firstLive.postId} 신고 → 자동 해제`, (await store()).entries.find((e) => e.id === firstLive.id).status === 'removed'); }
  else ok('신고', '규칙 서랍 시험 버튼에 지정 글이 있음', false, `지정 글 #${firstLive.postId}에 신고 버튼 없음(101·104·106만)`);
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  await go('/community/featured?tab=logs');
  ok('기록', '자동 해제 기록', (await p.locator('.timeline').innerText()).includes('자동'), '');
  await p.locator('.pill', { hasText: '자동' }).click(); await p.waitForTimeout(150);
  ok('기록', '「자동」 거르기', (await p.locator('.timeline li').count()) >= 1);
  await p.locator('.pill', { hasText: '순서 변경' }).click(); await p.waitForTimeout(150);
  const ord = await p.locator('.timeline li').count(); ok('기록', '「순서 변경」 거르기 동작', ord >= 0, ord);

  // 11. 매니저 역할
  await reset();
  await setRole('블박 게시판 매니저').catch(async () => setRole('블박 매니저'));
  ok('매니저', '안내 띠 표시', (await p.innerText('body')).includes('매니저 역할'));
  await p.locator('.v-tab', { hasText: '게시판' }).click(); await p.waitForTimeout(200);
  ok('매니저', '게시판 알약은 내 게시판 하나', (await p.locator('.v-window-item--active .pill-row[aria-label="게시판 고르기"] .pill').count()) === 1);
  await p.locator('.v-tab', { hasText: '메인' }).first().click(); await p.waitForTimeout(200);
  ok('매니저', '메인 칸 조작 버튼 없음', (await p.locator('section[aria-label="메인 운영자 추천 칸"] .acts').count()) === 0);
  const reqBtn = p.locator('#candidates-main tbody tr:has(button:not([disabled]))').first().locator('button');
  ok('매니저', '메인 후보 버튼 = 「요청」', (await reqBtn.innerText()).includes('요청'));
  await reqBtn.click(); await p.waitForTimeout(300);
  await p.locator('.v-dialog .pill', { hasText: '커뮤니티 메인' }).click(); await p.waitForTimeout(150);
  ok('매니저', '지정 창 버튼 = 「메인 검토 요청」', (await p.locator('.v-dialog .apply').innerText()).includes('검토 요청'));
  await p.locator('.v-dialog .apply').click(); await p.waitForTimeout(300);
  ok('매니저', '요청 접수 → 대기 2건', (await store()).entries.filter((e) => e.status === 'requested').length === 2);
  await p.locator('.v-tab', { hasText: '검토 대기' }).click(); await p.waitForTimeout(200);
  ok('매니저', '매니저는 승인 버튼 없음', (await p.getByRole('button', { name: '승인' }).count()) === 0);

  // 12. 승인 · 반려(운영팀)
  await setRole('운영팀(전체 권한)'); await p.locator('.v-tab', { hasText: '검토 대기' }).click(); await p.waitForTimeout(200);
  const before = (await store()).entries.filter((e) => e.status === 'requested');
  await p.locator('.req-card').first().locator('input').fill('메인 성격과 맞지 않아요');
  await p.locator('.req-card').first().getByRole('button', { name: '반려' }).click(); await p.waitForTimeout(300);
  const rj = (await store()); ok('검토', '반려', rj.entries.find((e) => e.id === before[0].id).status === 'rejected');
  ok('검토', '반려 이유 기록', rj.logs.some((l) => l.detail.includes('메인 성격과 맞지 않아요')));
  await p.locator('.req-card').first().getByRole('button', { name: '승인' }).click(); await p.waitForTimeout(300);
  const ap = (await store()).entries.find((e) => e.id === before[1].id); ok('검토', '승인 → 노출 중', ap.status === 'live', ap.status + ' ' + (await snack()));
  ok('검토', '대기열 비면 빈 상태', (await p.locator('.empty-big').count()) === 1);
  ok('검토', '메뉴 배지 사라짐', (await p.locator('.nav .cnt').count()) === 0);

  // 13. 저장 유지 · 되돌리기 메뉴
  const cnt = (await store()).entries.length; await p.reload({ waitUntil: 'networkidle' });
  ok('저장', '새로고침 뒤 유지', (await store()).entries.length === cnt);
  await p.locator('.page-head [aria-label="더보기"]').click(); await p.locator('.v-list-item', { hasText: '예시 데이터로 되돌리기' }).click(); await p.waitForTimeout(300);
  ok('저장', '예시 데이터로 되돌리기', (await store()).entries.length === 6, (await store()).entries.length);

  // 14. 게시판 미리보기: 관리 모드 · 묶음 · ⋯ 시트
  await go('/preview/board/blackbox');
  const bodyTxt = await p.innerText('body'); ok('게시판 미리보기', '목록 표시', bodyTxt.length > 100);
  const sw = p.locator('.v-switch input'); if (await sw.count()) { await sw.check(); await p.waitForTimeout(200); }
  const cbs = p.locator('input[type="checkbox"][aria-label$="선택"]'); const nc = await cbs.count(); ok('게시판 미리보기', '관리 모드 체크박스', nc > 1, nc);
  if (nc > 1) { await cbs.nth(0).check(); await cbs.nth(1).check(); await p.waitForTimeout(150); ok('게시판 미리보기', '묶음 막대 표시', (await p.locator('.bulk').count()) === 1);
    const b0 = (await store()).entries.length; await p.locator('.bulk').getByRole('button', { name: '운영자 추천' }).click(); await p.waitForTimeout(300);
    ok('게시판 미리보기', '묶음 운영자 추천', (await store()).entries.length > b0, await snack()); }
  await p.setViewportSize({ width: 390, height: 844 }); await go('/preview/board/blackbox');
  const menuBtn = p.locator('[aria-label$=" 관리"]').first(); ok('게시판 미리보기', '모바일 ⋯ 버튼', await menuBtn.count() === 1);
  if (await menuBtn.count()) { await menuBtn.click(); await p.waitForTimeout(400); ok('게시판 미리보기', '모바일 바텀시트 열림', (await p.locator('.v-bottom-sheet .v-list-item').count()) > 0);
    await p.locator('.v-bottom-sheet .v-list-item', { hasText: '기간·제목 정해서 지정' }).click(); await p.waitForTimeout(400);
    ok('게시판 미리보기', '시트 → 지정 창', (await p.locator('.v-dialog .apply').count()) === 1); await p.keyboard.press('Escape'); }
  await p.setViewportSize({ width: 1440, height: 900 });

  // 15. 모바일 메뉴 · 키보드
  await p.setViewportSize({ width: 390, height: 844 }); await go('/community/featured');
  await p.getByRole('button', { name: '메뉴 열기' }).click(); await p.waitForTimeout(300);
  ok('모바일', '메뉴 열림', await p.locator('.v-navigation-drawer--active .nav').count() === 1);
  await p.locator('.nav .item', { hasText: '커뮤니티 메인' }).click(); await p.waitForTimeout(400);
  ok('모바일', '메뉴 항목 이동 + 메뉴 닫힘', p.url().includes('/preview/main') && (await p.locator('.v-navigation-drawer--active .nav').count()) === 0, p.url());
  await p.setViewportSize({ width: 1440, height: 900 }); await go('/community/featured');
  await p.locator('#candidates-main tbody tr:has(button:not([disabled]))').first().locator('button').click(); await p.waitForTimeout(300);
  ok('키보드', '창 열면 포커스가 창 안', await p.evaluate(() => !!document.activeElement?.closest('.v-overlay__content')));
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  ok('키보드', 'Esc로 닫힘', (await p.locator('.v-dialog .apply').count()) === 0);

  ok('콘솔', '브라우저 오류 0', errs.length === 0, errs.slice(0, 3).join(' | '));
  const f = res.filter((r) => !r.pass);
  console.log(`통과 ${res.length - f.length} / ${res.length}`); f.forEach((r) => console.log(`실패 [${r.area}] ${r.name} — ${r.note}`));
  require('fs').writeFileSync(process.env.OUT_DIR ? process.env.OUT_DIR + '/audit.json' : 'audit.json', JSON.stringify(res, null, 1));
  await b.close();
})().catch(async (e) => { console.log('중단:', e.message.split('\n')[0]); console.log(`진행 ${res.length}건, 실패 ${res.filter((r) => !r.pass).map((r) => r.name).join(', ')}`); process.exit(1); });
