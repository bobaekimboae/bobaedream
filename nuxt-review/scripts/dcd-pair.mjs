// 동처띠 원본 캡처(1080px)와 우리 화면을 같은 배율(384 CSS × 2.8125)로 찍어 나란히 붙인다.
// 쓰는 법: node dcd-pair.mjs <사이트 주소(…/nuxt-review/)> <결과 폴더>   (playwright · pillow 필요)
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const ART = resolve(here, "../../artifacts");
const B = process.argv[2] ?? "http://127.0.0.1:4792/bobaedream/nuxt-review/";
const OUT = resolve(process.argv[3] ?? "/tmp/dcd-pair");
mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ["--no-proxy-server"] });
const p = await b.newPage({ viewport: { width: 384, height: 814 }, deviceScaleFactor: 2.8125 });
const errs = [];
p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
const shot = (n) => p.screenshot({ path: `${OUT}/ours-${n}.png` });
const scrollTo = async (sel) => { await p.locator(sel).first().scrollIntoViewIfNeeded().catch(() => {}); await p.waitForTimeout(300); };
// 목록
await p.goto(B + "?board=review&view=list"); await p.waitForTimeout(1500);
await p.locator(".filters__model").click(); await p.waitForTimeout(300);
await p.locator(".sheet, [role=dialog]").last().getByText("S클래스").first().click(); await p.waitForTimeout(500);
await shot("list");
await scrollTo(".rcard__act"); await shot("card");
// 상세
await p.locator(".rcard").first().click(); await p.waitForTimeout(900); await shot("detail");
await p.evaluate(() => document.querySelector(".cmts__list, .cmts")?.scrollIntoView({ block: "start" }));
await p.waitForTimeout(500); await shot("comments");
// 쓰기(차량 고른 뒤 · 오너)
await p.goto(B + "?board=review&view=write"); await p.waitForTimeout(1500); await shot("write-start");
await p.locator(".addcar").click(); await p.waitForTimeout(300);
await p.locator(".picker__search input").fill("타이칸"); await p.waitForTimeout(400);
await p.locator(".picker__results li").first().click(); await p.waitForTimeout(500);
await p.locator(".star-in").first().locator('button[aria-label="3점"]').first().click({ force: true }); await p.waitForTimeout(250);
await shot("write-score");
await p.keyboard.press("Escape"); await p.mouse.click(10, 420);
await p.getByText("오너예요").first().click().catch(() => {}); await p.waitForTimeout(400); await shot("write-owner");
await b.close();
const pairs = [
  ["list", "dongchedi-model-review-1017/source/11-model-list-top.png"],
  ["card", "dongchedi-model-review-1017/source/12-model-list-card.png"],
  ["detail", "dongchedi-model-review-1017/source/01-detail-top.png"],
  ["comments", "dongchedi-model-review-1017/source/04-detail-comments.png"],
  ["write-start", "dongchedi-review-audit-1016/01-review-publisher-start.png"],
  ["write-score", "dongchedi-review-audit-1016/15-score-3.png"],
  ["write-owner", "dongchedi-review-audit-1016/10-owner-mode.png"],
];
const py = `
import sys
from PIL import Image
out=sys.argv[1]
for n,src in [a.split('=',1) for a in sys.argv[2:]]:
    o=Image.open(src).convert('RGB'); u=Image.open(f'{out}/ours-{n}.png').convert('RGB')
    o=o.resize((1080,round(o.height*1080/o.width))).crop((0,110,1080,2290))
    h=min(o.height,u.height); c=Image.new('RGB',(2180,h),'white'); c.paste(o.crop((0,0,1080,h)),(0,0)); c.paste(u.crop((0,0,1080,h)),(1100,0))
    c.resize((1090,h//2)).save(f'{out}/pair-{n}.png')
`;
execFileSync("python3", ["-c", py, OUT, ...pairs.map(([n, s]) => `${n}=${ART}/${s}`)], { stdio: "inherit" });
console.log("콘솔 오류", errs.length, "· 결과", OUT);
