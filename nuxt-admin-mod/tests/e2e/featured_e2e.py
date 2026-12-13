"""인기글 지정 화면 시험 (390px 모바일). 사용: python3 -I tests/e2e/featured_e2e.py http://localhost:5311/index.html"""
import asyncio, sys
from playwright.async_api import async_playwright, expect

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:5311/index.html'
results = []

def check(name, ok, detail=''):
    results.append((name, ok, detail)); print(('통과 ' if ok else '실패 ') + name + (f' — {detail}' if detail else ''))

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width': 390, 'height': 844})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        await pg.goto(BASE); await pg.evaluate('localStorage.clear()'); await pg.goto(BASE + '#/featured'); await pg.reload(); await pg.wait_for_timeout(1200)

        # 1. 칸 사용량
        t = await pg.locator('.v-main').inner_text()
        check('메인 운영자 추천 칸 1/1 표시', '운영자 추천 1/1칸' in t)

        # 2. 이미 인기글인 글은 고를 수 없음
        await pg.get_by_role('button', name='인기글 지정').click(); await pg.wait_for_timeout(500)
        await pg.get_by_placeholder('글 번호 · 제목으로 찾기').fill('101')
        item = pg.locator('.v-bottom-sheet .v-list-item').first
        check('이미 인기글인 글은 비활성', 'v-list-item--disabled' in (await item.get_attribute('class') or ''))

        # 3. 후방주의 글은 메인 체크 불가
        await pg.get_by_placeholder('글 번호 · 제목으로 찾기').fill('111')
        await pg.locator('.v-bottom-sheet .v-list-item').first.click(); await pg.wait_for_timeout(200)
        main_cb = pg.get_by_label('커뮤니티 메인 · 오늘의 인기글')
        check('후방주의 글은 메인 지정 막힘', await main_cb.is_disabled())

        # 4. 칸이 찼을 때 교체 경고 → 지정 → 교체
        await pg.get_by_placeholder('글 번호 · 제목으로 찾기').fill('103')
        await pg.locator('.v-bottom-sheet .v-list-item').first.click(); await pg.wait_for_timeout(300)
        sheet = await pg.locator('.v-bottom-sheet').inner_text()
        check('칸이 차면 내려갈 글을 미리 알림', '고속도로 사고' in sheet and '내려갑니다' in sheet)
        await pg.get_by_role('button', name='지정하기').click(); await pg.wait_for_timeout(600)
        main = await pg.locator('.v-main').inner_text()
        check('지정 후 새 글이 노출 중', '주차장 문콕' in main)
        live = ' '.join(await pg.locator('.v-main .v-card').filter(has=pg.get_by_role('button', name='내리기')).all_inner_texts())
        check('교체된 글은 노출 목록에서 빠짐(자동 후보로는 다시 보일 수 있음)', '고속도로 사고' not in live)

        # 5. 예약 겹침 막기
        await pg.get_by_role('button', name='인기글 지정').click(); await pg.wait_for_timeout(400)
        await pg.get_by_placeholder('글 번호 · 제목으로 찾기').fill('105')
        await pg.locator('.v-bottom-sheet .v-list-item').first.click()
        await pg.get_by_label('정보 게시판 · 운영자 추천').uncheck()
        await pg.get_by_label('시작 시각 예약').check(); await pg.wait_for_timeout(200)
        await pg.get_by_role('button', name='예약하기').click(); await pg.wait_for_timeout(400)
        sheet = await pg.locator('.v-bottom-sheet').inner_text()
        check('예약 시작 시각에 칸이 차 있으면 막음', '예약 시작 시각' in sheet)
        await pg.get_by_role('button', name='닫기').click(); await pg.wait_for_timeout(300)

        # 6. 내리기 → 칸 비움, 이력 기록
        await pg.locator('.v-main .v-card').filter(has_text='주차장 문콕').get_by_role('button', name='내리기').click(); await pg.wait_for_timeout(400)
        t = (await pg.locator('.v-main').inner_text()).replace('\n', ' ')
        check('내리면 메인 추천 칸 0/1', '운영자 추천 0/1칸' in t)
        await pg.goto(BASE + '#/history'); await pg.wait_for_timeout(600)
        h = await pg.locator('.v-main').inner_text()
        check('이력에 지정 · 교체 · 내림 기록', '지정' in h and '칸이 차서 내림' in h and '에서 내림' in h)

        # 7. 새로고침해도 유지
        await pg.reload(); await pg.wait_for_timeout(800)
        check('새로고침 뒤에도 기록 유지', '칸이 차서 내림' in await pg.locator('.v-main').inner_text())

        # 8. 미리보기: 후방주의 글은 자동 순위에서 제외
        await pg.goto(BASE + '#/preview'); await pg.wait_for_timeout(600)
        pv = await pg.locator('.v-main').inner_text()
        check('메인 미리보기에 후방주의 글 없음', '오늘의 인기글' in pv and '후방주의' not in pv)

        # 9. 게시판 ⋯ 지정
        await pg.goto(BASE + '#/board'); await pg.wait_for_timeout(600)
        await pg.get_by_role('button', name='더보기').first.click(); await pg.wait_for_timeout(200)
        await pg.get_by_text('인기글 지정').last.click(); await pg.wait_for_timeout(400)
        st = await pg.locator('.v-bottom-sheet').inner_text()
        check('게시판에서 글을 골라 시트가 열림', pg.url.endswith('#/board') and '#103' in st and '글 고르기' not in st)

        sw = await pg.evaluate('document.documentElement.scrollWidth')
        check('가로 넘침 없음', sw <= 390, f'scrollWidth {sw}')
        check('콘솔 오류 없음', not errs, '; '.join(errs[:3]))
        await b.close()
    fails = [r for r in results if not r[1]]
    print(f'\n{len(results) - len(fails)} / {len(results)} 통과')
    sys.exit(1 if fails else 0)

asyncio.run(main())
