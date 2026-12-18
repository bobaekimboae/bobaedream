// 리뷰 키트 자가 검수(데이터 규칙 + 화면 끝까지 누르기).
// 실행: public 폴더를 띄운 뒤 `node scripts/review-selfcheck.mjs [주소]`
//   python3 -m http.server 4791 --directory <site 폴더>  (site/bobaedream → 저장소 public)
//   기본 주소 http://127.0.0.1:4791/bobaedream/nuxt-review/
// playwright 가 이 저장소에 없으면 PW_PATH 로 위치를 준다(예: PW_PATH=/tmp/pw/node_modules/playwright).
// 결과: 항목마다 통과/실패 한 줄, 실패가 있으면 종료 코드 1. 캡처는 /tmp/review-selfcheck/ 에 둔다(커밋하지 않음).
import { readFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const BASE = process.argv[2] || "http://127.0.0.1:4791/bobaedream/nuxt-review/";
const OUT = "/tmp/review-selfcheck";
mkdirSync(OUT, { recursive: true });
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW_PATH || "playwright");

const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); console.log(`${ok ? "✅" : "❌"} ${name}${detail ? " — " + detail : ""}`); };

// ── 1. 데이터 규칙(동처띠 점수 함수 스킬과 같은 기준) ──
const raw = JSON.parse(readFileSync(path.join(root, "app/data/review.json"), "utf8"));
const L = Array.isArray(raw) ? raw : Object.values(raw).find(Array.isArray);
const OPT = new Set(["주행 보조", "인포테인먼트"]);
let bad = 0, mis = 0, nosix = 0;
for (const r of L) {
  const s = r.ratings.map((a) => a.score);
  if (s.some((v) => (v * 2) % 1 || v < 0.5 || v > 5)) bad++;
  const q = r.ratings.filter((a) => !OPT.has(a.label));
  if (q.length !== 6) nosix++;
  else if (Math.abs(q.reduce((p, c) => p + c.score, 0) / 6 - r.rating) > 0.006) mis++;
}
check("점수 0.5 단위·0.5~5 범위", bad === 0, `오류 ${bad}건 / ${L.length}건`);
check("필수 항목 6개", nosix === 0, `6개 아님 ${nosix}건`);
check("종합 = 필수 6개 평균", mis === 0, `틀림 ${mis}건`);
check("리뷰 본문 중복 없음", new Set(L.map((x) => x.body)).size === L.length, `중복 ${L.length - new Set(L.map((x) => x.body)).size}건`);
const low = L.filter((x) => x.rating < 3.5).length / L.length;
check("혹평(3.5 미만) 비율 25~40%", low >= 0.25 && low <= 0.4, `${(low * 100).toFixed(0)}%`);
const benchNum = L.filter((x) => /평균\s*[\d.]+/.test(x.benchmark || "")).length;
check("차급 이름에 고정 숫자 없음", benchNum === 0, `${benchNum}건`);
// 알파 기준표 사본과 리뷰 차종 이름 대조
const mk = JSON.parse(readFileSync(path.join(root, "public/alpha-catalog/makers.json"), "utf8"));
const key = (n) => n.replace(/[\s-]/g, "").replace(/^(신형|디올뉴|올뉴|더뉴|뉴)/, "").toLowerCase();
const byName = Object.fromEntries(mk.makers.map((m) => [m.name, m.id]));
const pairs = [...new Set(L.map((r) => `${r.brand}|${r.model}`))];
const miss = pairs.filter((p) => { const [b, m] = p.split("|"); const gs = mk.groups[String(byName[b])] || []; return !gs.some((g) => key(g.name) === key(m)); });
check("리뷰 차종이 알파 기준표에 있음", miss.length === 0, miss.length ? miss.join(", ") : `${pairs.length}종`);

// ── 2. 화면 ──
const browser = await chromium.launch();
async function page(w) {
  const p = await browser.newPage({ viewport: { width: w, height: 900 }, deviceScaleFactor: w < 600 ? 2 : 1 });
  p.errs = [];
  p.on("console", (m) => m.type() === "error" && p.errs.push(m.text()));
  p.on("pageerror", (e) => p.errs.push(e.message));
  p.on("response", (r) => r.status() >= 400 && p.errs.push(`${r.status()} ${r.url()}`));
  return p;
}
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const brokenImgs = (p) => p.evaluate(() => [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.style.visibility !== "hidden" && /^https?:|^\//.test(i.getAttribute("src") || "") && !/^https?:\/\/(?!127\.0\.0\.1)/.test(i.src)).map((i) => i.getAttribute("src")));

for (const w of [384, 1440]) {
  // 목록
  let p = await page(w);
  await p.goto(`${BASE}?board=review&view=list`); await p.waitForTimeout(1500);
  const cards = await p.locator("article, .rcard, [class*=card]").count();
  check(`[${w}] 목록 열림`, cards > 0, `카드류 ${cards}개`);
  check(`[${w}] 목록 가로 넘침 0`, (await overflow(p)) <= 0);
  const b1 = await brokenImgs(p); check(`[${w}] 목록 깨진 그림 0`, b1.length === 0, b1.slice(0, 3).join(" "));
  await p.screenshot({ path: `${OUT}/list_${w}.png` });
  await p.locator(".filters__model").click(); await p.waitForTimeout(400);
  const optTxt = await p.locator(".opt").allInnerTexts();
  check(`[${w}] 차종 고르기: 같은 차 한 줄(카니발)`, optTxt.filter((t) => t.includes("카니발")).length === 1, `${optTxt.length}줄`);
  await p.keyboard.press("Escape"); await p.waitForTimeout(200);
  // 상세(첫 리뷰)
  await p.goto(`${BASE}?board=review&view=detail&id=${L[0].id}`); await p.waitForTimeout(1200);
  const dt = await p.locator("body").innerText();
  check(`[${w}] 상세 열림·종합 점수 표시`, dt.includes(L[0].rating.toFixed(2)) || dt.includes(String(L[0].rating)), `${L[0].id} ${L[0].rating}`);
  check(`[${w}] 상세 가로 넘침 0`, (await overflow(p)) <= 0);
  await p.screenshot({ path: `${OUT}/detail_${w}.png`, fullPage: false });
  check(`[${w}] 목록·상세 콘솔 오류 0`, p.errs.length === 0, p.errs.slice(0, 2).join(" | "));
  await p.close();

  // 쓰기: 차 고르기 → 별점 → 3줄 → 등록 → 상세
  p = await page(w);
  await p.goto(`${BASE}?board=review&view=write`); await p.waitForTimeout(1200);
  // 이전 실행의 임시저장 물음이 뜨면 「불러오지 않기」
  const nod = p.getByText("불러오지 않기"); if (await nod.count()) { await nod.first().click(); await p.waitForTimeout(300); }
  const post0 = p.getByRole("button", { name: /^등록/ }).first();
  await p.getByText("차량 추가").first().click(); await p.waitForTimeout(600);
  const d = p.locator("[role=dialog]"); const s = () => p.waitForTimeout(450);
  await d.getByText("벤츠", { exact: true }).first().click(); await s();
  await d.getByText("E클래스", { exact: true }).first().click(); await s();
  await d.locator(".crm__item").first().click(); await s();
  await d.locator(".crm__fuel > .crm__toggle").first().click(); await s();
  await d.locator(".crm__level > .crm__toggle").first().click(); await s();
  await d.locator(".crm__classes .crm__item").first().click(); await s();
  const ap = d.locator(".crm__apply");
  if (w === 384) { // 코드네임 규칙: 현대에는 코드가 안 보임
    await d.locator(".crm__back").click(); await s(); await d.locator(".crm__back").click(); await s(); await d.locator(".crm__back").click(); await s(); await d.locator(".crm__back").click(); await s();
    await d.getByText("현대", { exact: true }).first().click(); await s(); await d.getByText("그랜저", { exact: true }).first().click(); await s();
    // 코드네임은 BMW·벤츠·포르쉐만: 덧붙인 코드도, 알파 이름 끝의 코드(그랜저IG)도 보이면 안 됨
    const hy = await d.innerText();
    check("[384] 현대 세부모델에 코드 없음(덧붙임·이름 끝)", !/세대 (GN7|IG|HG|TG)/.test(hy) && !/그랜저(IG|HG|TG|XG)/.test(hy));
    await d.locator(".crm__back").click(); await s(); await d.locator(".crm__back").click(); await s();
    await d.getByText("벤츠", { exact: true }).first().click(); await s(); await d.getByText("E클래스", { exact: true }).first().click(); await s();
    await d.locator(".crm__item").first().click(); await s(); await d.locator(".crm__fuel > .crm__toggle").first().click(); await s();
    await d.locator(".crm__level > .crm__toggle").first().click(); await s(); await d.locator(".crm__classes .crm__item").first().click(); await s();
  }
  check(`[${w}] 연식 전 적용하기 꺼짐`, await ap.isDisabled());
  await d.locator(".crm__radio").first().click(); await p.waitForTimeout(200);
  check(`[${w}] 연식 고르면 적용하기 켜짐`, !(await ap.isDisabled()));
  await ap.click(); await p.waitForTimeout(700);
  let body = await p.locator("body").innerText();
  check(`[${w}] 고른 차 표시(코드는 BMW·벤츠·포르쉐만)`, /벤츠\s*E클래스/.test(body) && /W21\d/.test(body), (body.match(/E클래스[^\n]*\n?[^\n]{0,50}/) || [""])[0].replace(/\n/g, " / "));
  check(`[${w}] 선택 결과에 「-」 없음`, !/\s-(\s|$)/m.test((body.match(/E클래스 \d+세대[^\n]*/) || [""])[0]));
  check(`[${w}] 차급 평균 문구(조사 포함)`, /E클래스는 세단에서 리뷰 \d+건 평균/.test(body));
  // 필수 별점: 행마다 4점
  const rows = p.locator(".rate__row").filter({ has: p.locator(".rate__label i") });
  const n = await rows.count();
  for (let i = 0; i < n; i++) { await rows.nth(i).locator('[aria-label="4점"]').first().click({ force: true }); await p.waitForTimeout(120); const pop = p.locator('.star-pop [aria-label="4점"]'); if (await pop.count()) { await pop.first().click(); await p.waitForTimeout(120); if (i === 0) check(`[${w}] 반 별 상자에서 고르면 바로 닫힘`, (await p.locator(".star-pop").count()) === 0); } }
  body = await p.locator("body").innerText();
  check(`[${w}] 필수 ${n}개 4점 → 종합 4.00`, /종합 평점\s*4\.00/.test(body), `필수 ${n}개`);
  await p.locator('[aria-label="좋은 점"]').fill("승차감이 편하고 조용해요");
  await p.locator('[aria-label="아쉬운 점"]').fill("뒷좌석이 조금 좁아요");
  await p.locator('[aria-label="한 줄 총평"]').fill("출퇴근용으로 만족해요");
  check(`[${w}] 쓰기 화면 가로 넘침 0`, (await overflow(p)) <= 0);
  await p.screenshot({ path: `${OUT}/write_${w}.png` });
  await post0.click(); await p.waitForTimeout(1200);
  const url = p.url();
  body = await p.locator("body").innerText();
  check(`[${w}] 등록 → 상세로 이동`, /view=detail/.test(url), url.replace(BASE, ""));
  check(`[${w}] 등록 글에 4.00·차 이름`, /4\.00?/.test(body) && body.includes("E클래스"));
  const b2 = await brokenImgs(p); check(`[${w}] 등록 글 깨진 그림 0`, b2.length === 0, b2.slice(0, 3).join(" "));
  check(`[${w}] 쓰기 흐름 콘솔 오류 0`, p.errs.length === 0, p.errs.slice(0, 2).join(" | "));
  await p.close();
}
await browser.close();
const fail = results.filter((r) => !r.ok);
console.log(`\n합계: 통과 ${results.length - fail.length} / 전체 ${results.length}${fail.length ? " — 실패: " + fail.map((f) => f.name).join(", ") : ""}`);
process.exit(fail.length ? 1 : 0);
