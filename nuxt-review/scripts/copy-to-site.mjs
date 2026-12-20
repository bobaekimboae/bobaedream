// nuxt generate 결과(.output/public)를 시안 사이트 public/nuxt-review/ 으로 복사한다.
// 기존 GitHub Pages 배포(vite build)가 public/ 을 그대로 올리므로 배포 설정을 바꾸지 않고 함께 올라간다.
import { cpSync, rmSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const from = fileURLToPath(new URL("../.output/public", import.meta.url));
const to = fileURLToPath(new URL("../../public/nuxt-review", import.meta.url));
// The catalog is shared with Nuxt. Never delete or overwrite the source directory.
if (!existsSync(join(from, "review-catalog/index.json"))) throw Error("Catalog missing from build");
for (const name of readdirSync(to)) {
  if (name !== "review-catalog") rmSync(join(to, name), { recursive: true, force: true });
}
for (const name of readdirSync(from)) {
  if (name !== "review-catalog") cpSync(join(from, name), join(to, name), { recursive: true });
}
console.log("copied →", to);
