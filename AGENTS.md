# Bobaedream Agent Guide

## Before Work

- Read this file before planning or editing.
- For quick-filter work, also read `docs/quick-filter-spec.md` and `docs/보배드림_차량이미지_로고_에셋지침_v1.md`.
- Add new quick-filter rules to `docs/quick-filter-spec.md`, not to this file.

## 보배드림 기술 스택 (2026-12-05 갱신, 필수)

- 모든 새 작업(깃허브 시안, 키트 솔루션, 프런트엔드·백엔드·API)은 보배드림 리뉴얼 기술 스택으로 만든다. 리액트로 새 화면·기능을 만들지 않는다. 기존 리액트 시안(`src/`)은 비교·참고용이다.
- 기준 문서: 노션 「리뉴얼 기술 스택」 https://app.notion.com/p/408ee9c4b60680c3be52caefde283895
- 2026-12-05 개발 저장소(bobae-dev/18st-*) main 실제 값으로 갱신(부의장 요청, 의장 확인). 아래가 새 작업의 기준이다.
- 사용자 프런트엔드: TypeScript 6.0.3 · Nuxt 4.7.1 · Vue 3.5.46 · Node.js 24.22.1 · CSS Custom Properties(SCSS 안 씀) · 상태는 Nuxt `useState` + Vue Composition API(Pinia 안 씀) · 에디터 Tiptap 3.35.1 · 패키지 pnpm 10.33.0 · 브라우저 시험 Playwright 1.64.1(1.65.2 전환 시험 중)
- 관리자 프런트엔드: TypeScript 6.0.3 · Nuxt 4.7.1 · Vue 3.5.47 · Vuetify 3.13.8 · SCSS/Sass · Pinia 3.0.4 · Tiptap 3.35.1 · pnpm 10.33.0 (Vuetify 4는 관리자 브라우저 시험이 생긴 뒤 맨 마지막에 검토)
- 백엔드: PHP ^8.4(PHP-FPM) · Laravel 13.45.0(2026-12-05 #13 병합, 개발용 Laravel Boost 2.11.1) · Laravel Scout 11 · PostgreSQL 15(CI에서 18 병행 시험, 18 전환 예정) · Redis · 검색 Elasticsearch(PHP 클라이언트 9.5) · Composer
- 검색 엔진은 Elasticsearch다. 이전 판에 적혀 있던 Meilisearch 1.54.3은 현재 코드에 쓰이지 않는다(옛 설계 문서에만 남음).
- 화면이 쓰는 데이터는 Laravel API가 줄 모양(JSON)으로 두고, 검색·필터 대수는 Elasticsearch 집계(aggregation, 항목별 개수)로 계산될 수 있게 설계한다.
- 2026-11-04 `nuxt-site/`·`nuxt-shootkit/`도 Nuxt 4.6.2 · Vue 3.5.33 · TS 6.0.3 · pnpm 10.33.0으로 올렸다(폴더 배치는 Nuxt 3 그대로 `srcDir: "."`). 모든 넉스트 앱은 pnpm overrides로 vue·@vue/* 를 3.5.33 하나로 고정하고 engines node >=24.22.1을 둔다.

## Editing Boundary

- App-specific prototype code lives in `src/Prototype.tsx`, `src/prototype.css`, and `src/prototype/`.
- Protected runtime files: `src/App.tsx`, `src/main.tsx`, `src/styles.css`, `src/mobile/`, `public/assets/iphone/`, `public/assets/android/`, `public/assets/status/`, `vite.config.ts`, `worker/index.js`, and `scripts/prepare-sites-build.mjs`.
- Do not edit protected runtime files unless the user explicitly asks for runtime changes. If runtime changes are requested, update lock hashes only after verifying the new behavior.
- Preserve the responsive mobile-web runtime. Do not restore device mockups, simulated status bars, bezels, home indicators, or simulated keyboards.
- See `src/mobile/COMPONENTS.md` for the mobile component, keyboard, carousel, sheet, and gesture contract.

## Quick-Filter Scope

- Until repository splitting is complete, these paths are outside normal quick-filter work: `apps/variable-category-admin`, `admin-server`, `public/category-admin`, `public/shortform*`, `public/option-admin`, and `public/vehicle-history`.
- Do not change those out-of-scope paths for quick-filter tasks unless the user explicitly includes them.

## 작업 방식

- PC 작업 대상은 개발 시안형 레이아웃(기본 `&pc=1`, `.marketplace.is-bbm`) 하나다. 초톳형(`&pcl=chotot`, QF-042~045)은 비교용으로 동결하고 더 이상 수정하지 않는다.
- 지시문에 레이아웃이 적혀 있지 않으면 개발 시안형으로 작업한다. 헷갈리면 시작 전에 묻는다.
- 과제 ID는 사용자가 준 번호만 쓴다. 스스로 새 번호를 만들지 않는다.
- 로컬 미리보기를 보여줄 때는 어느 브랜치·커밋으로 빌드했는지 함께 알린다.

## Validation

- Run `npm run check:runtime` before preview or handoff when prototype files changed.
- Run `npm run verify:qf` for quick-filter and prototype-screen changes. It runs runtime check, TypeScript, and Vite build without Storybook or admin tests.
- Run full `npm run verify` for main deployment or changes that touch deployment, admin, Storybook, shared package scripts, or workflows.
- For narrated shortform media, use `scripts/lib/shortform-audio.mjs` for channel-safe mixing and run `node scripts/check-shortform-audio.mjs` on managed final MP4s before publishing. Register every new managed MP4 and its dry narration reference in `media-contracts/shortform-audio.json`. Never treat codec/duration/loudness checks alone as an audio-quality pass. Measure each narration channel's reference delay; keep stereo narration skew at or below 1ms, and explicitly report whether an independent listening review occurred. Use `adelay=...:all=1` with explicit mono-to-stereo routing; do not introduce voice reverb/delay/chorus as a workaround.
- Korean narrated vehicle shorts use readable sentence/meaning units, not automatic two- or three-word fragments. Show a two-line caption together instead of progressively replacing words. Preserve the spoken words and measured speech starts; review actual rendered wrapping and timing, especially the longest caption. A caption-only edit must preserve the previously corrected audio and pass its channel gate again.
- Run `npm run build` when verifying Pages output; confirm `dist/client` does not contain Storybook unless intentionally building Storybook elsewhere.

## Deploy And Merge

- Publish to the existing GitHub Pages deployment only when the user asks for deployment or the current instruction explicitly approves it.
- Do not merge PRs unless the user approves merge for that step.
- Report PR links, commit hashes, validation results, deployment run, deployed `v` value, bundle name, and itemized ID results when the instruction includes IDs.

## Documentation

- Current implementation state and accepted follow-up direction live in `docs/HANDOFF.md`.
- Legacy preview and Work Mode notes live in `docs/legacy-agent-notes.md`.
- Quick-filter behavior and visual rules live in `docs/quick-filter-spec.md`.
- Vehicle image and logo asset rules live in `docs/보배드림_차량이미지_로고_에셋지침_v1.md`.
