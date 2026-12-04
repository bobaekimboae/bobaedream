"""신고·회원 제재·금칙어·권한·되돌리기 화면 시험 (390px 모바일). 사용: python3 -I tests/e2e/moderation_e2e.py http://localhost:5311/index.html"""
import asyncio, sys
from playwright.async_api import async_playwright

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
        await pg.goto(BASE); await pg.evaluate('localStorage.clear()'); await pg.reload(); await pg.wait_for_timeout(1200)
        main_ = pg.locator('.v-main')

        # 1. 첫 화면 = 처리함(레딧 모드 대기열), 인기글 탭에 자동 후보
        t = await main_.inner_text()
        check('첫 화면이 처리함', '처리할 신고 4' in t)
        await pg.goto(BASE + '#/featured'); await pg.wait_for_timeout(600)
        t = await main_.inner_text()
        check('인기글 화면에 자동 후보가 보임', '자동 후보' in t and '추천 300 이상' in t)

        # 2. 신고 탭 배지 + 목록
        nav = await pg.locator('.v-bottom-navigation').inner_text()
        check('아래 메뉴 3칸 + 처리함 배지', '4' in nav and '더보기' in nav and '설정' not in nav)
        await pg.get_by_role('link', name='처리함').click(); await pg.wait_for_timeout(600)
        t = await main_.inner_text()
        check('신고 처리 대기 4건, 신고 많은 순', '처리할 신고 4' in t and t.index('광고·도배 12') < t.index('개인정보 노출 7'))
        check('개인정보 신고에 회사 검토 기한 표시', '시간 남음' in t)

        # 3. 삭제 사유 → 안내 문구
        card = main_.locator('.v-card').filter(has_text='면허 뺏어야지')
        await card.get_by_role('button', name='삭제', exact=True).click(); await pg.wait_for_timeout(400)
        st = await pg.locator('.v-bottom-sheet').inner_text()
        check('삭제 사유를 고르면 작성자 안내 문구가 보임', '작성자에게 가는 안내' in st and '욕설' in st)
        await pg.get_by_role('button', name='삭제하고 안내 보내기').click(); await pg.wait_for_timeout(500)
        t = await main_.inner_text()
        check('삭제 뒤 처리할 신고 3건', '처리할 신고 3' in t)

        # 4. 작성자 제재 시트: 추천 단계
        card = main_.locator('.v-card').filter(has_text='사기꾼')
        await card.get_by_role('button', name='더 많은 처리').click(); await pg.wait_for_timeout(300)
        await pg.locator('.v-overlay--active .v-list-item').filter(has_text='작성자 제재').click(); await pg.wait_for_timeout(500)
        st = await pg.locator('.v-bottom-sheet').last.inner_text()
        check('제재 시트에 추천 단계(경고) 표시', '추천 단계' in st and '경고' in st)
        await pg.get_by_role('button', name='제재하기').click(); await pg.wait_for_timeout(500)

        # 5. 회원 화면: 제재 중 + 프로필 패널
        await pg.get_by_role('link', name='더보기').click(); await pg.wait_for_timeout(500)
        await main_.get_by_role('link', name='회원 제재').click(); await pg.wait_for_timeout(600)
        t = await main_.inner_text()
        check('제재 중 목록에 광택왕 3일 정지', '광택왕' in t and '3일 정지' in t)
        await main_.get_by_role('button', name='광택왕').first.click(); await pg.wait_for_timeout(500)
        st = await pg.locator('.v-bottom-sheet').last.inner_text()
        check('닉네임을 누르면 제재 이력 패널이 열림', '제재 이력' in st and '신고된 글' in st)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)

        # 6. 이의제기 받아들이기
        await pg.get_by_role('button', name='이의제기 1').click(); await pg.wait_for_timeout(400)
        await main_.get_by_label('회원에게 보낼 답변').fill('지도 링크 확인했어요'); await pg.get_by_role('button', name='받아들이기').click(); await pg.wait_for_timeout(500)
        await pg.get_by_role('button', name='제재 중 0').click(); await pg.wait_for_timeout(300)
        t = await main_.inner_text()
        check('이의제기를 받아들이면 제재가 풀림', '제재 중인 회원이 없어요' in t)

        # 7. 금칙어 시험
        await pg.goto(BASE + '#/settings'); await pg.wait_for_timeout(600)
        await main_.get_by_label('글을 넣어 시험해 보기').fill('대출상담 카톡문의 주세요'); await pg.wait_for_timeout(300)
        t = await main_.inner_text()
        check('금칙어 시험: 가장 센 처리(등록 막기)', '등록이 막혀요' in t)

        # 8. 권한: 모니터링 담당은 삭제 버튼이 막힘
        await pg.get_by_role('link', name='더보기').click(); await pg.wait_for_timeout(500)
        await main_.get_by_text('내 권한(시험용)').click(); await pg.wait_for_timeout(400)
        await pg.locator('.role-list .v-list-item').filter(has_text='모니터링 담당').click(); await pg.wait_for_timeout(400)
        await pg.get_by_role('link', name='처리함').click(); await pg.wait_for_timeout(600)
        dis = await main_.get_by_role('button', name='삭제', exact=True).first.is_disabled()
        t = await main_.inner_text()
        check('모니터링 담당은 삭제 버튼이 막히고 안내가 보임', dis and '가리기까지만' in t)

        # 9. 기록: 되돌리기
        await pg.get_by_role('link', name='더보기').click(); await pg.wait_for_timeout(500)
        await main_.get_by_text('내 권한(시험용)').click(); await pg.wait_for_timeout(400)
        await pg.locator('.role-list .v-list-item').filter(has_text='총괄 관리자').click(); await pg.wait_for_timeout(400)
        await main_.get_by_role('link', name='작업 기록').click(); await pg.wait_for_timeout(600)
        t = await main_.inner_text()
        check('기록에 운영자별 처리 건수와 작업 기록', '이번 달 운영자별 처리' in t and '이의제기 받아들임' in t)
        await main_.get_by_role('button', name='되돌리기').first.click(); await pg.wait_for_timeout(500)
        t = await main_.inner_text()
        check('되돌리기 하면 「되돌림」 기록이 남음', '되돌림 —' in t)
        await pg.reload(); await pg.wait_for_timeout(1000)
        await pg.goto(BASE + '#/members'); await pg.wait_for_timeout(600)
        t = await main_.inner_text()
        check('되돌린 결과가 새로고침 뒤에도 유지(제재 다시 걸림)', '광택왕' in t)

        for path in ['#/', '#/featured', '#/more', '#/members', '#/settings', '#/history']:
            await pg.goto(BASE + path); await pg.wait_for_timeout(400)
            sw = await pg.evaluate('document.documentElement.scrollWidth')
            if sw > 390: check(f'가로 넘침 없음 {path}', False, f'scrollWidth {sw}')
        check('여섯 화면 가로 넘침 없음', all(r[0] != '가로 넘침 없음' for r in results))
        check('콘솔 오류 없음', not errs, '; '.join(errs[:3]))
        await b.close()
    fails = [r for r in results if not r[1]]
    print(f'\n{len(results) - len(fails)} / {len(results)} 통과')
    sys.exit(1 if fails else 0)

asyncio.run(main())
