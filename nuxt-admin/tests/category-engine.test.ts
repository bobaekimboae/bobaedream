// PHP 엔진(category-api/app/Support/Engine.php)이 만든 비교 파일과 브라우저 엔진 출력이 같은지 확인.
// 비교 파일 다시 만들기: category-api 에서 php tests/make-fixture.php
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { Engine } from '../app/lib/category/engine'
import { STATUSES } from '../app/lib/category/types'

const fx = JSON.parse(readFileSync(new URL('../../category-api/tests/fixtures/engine.json', import.meta.url), 'utf8'))

describe('카테고리 엔진 PHP ↔ TS 같은 답', () => {
  const e = new Engine(fx.snapshot, fx.year)
  it('사용자 트리(공개 · 시범 포함)', () => {
    expect(e.tree(['open'])).toEqual(fx.tree.open)
    expect(e.tree(['open', 'pilot'])).toEqual(fx.tree.pilot)
  })
  it('모든 노드의 스키마', () => {
    for (const [code, want] of Object.entries<{ open: unknown; all: unknown }>(fx.schema)) {
      expect(e.schema(code, ['open']), code).toEqual(want.open)
      expect(e.schema(code, STATUSES), code).toEqual(want.all)
    }
  })
  it('검사(초기값 = 오류 없음, 틀린 편집본 = 같은 오류 목록)', () => {
    expect(e.validate()).toEqual(fx.validate)
    expect(new Engine(fx.validateBad.snapshot, fx.year).validate()).toEqual(fx.validateBad.issues)
  })
})
