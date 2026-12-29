// 차량 기준표 공개 JSON에 보충 목록(scripts/data/vehicle-catalog-supplement.json)을 더한다.
// 여러 번 돌려도 결과가 같다. catalog:data(엔카 CSV로 다시 만들기) 뒤에도 자동으로 돌아간다.
import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

const root = resolve(process.env.VEHICLE_CATALOG_OUTPUT || "public/data/vehicle-catalog");
const read = async (path) => JSON.parse(await readFile(path, "utf8"));
const write = (path, value) => writeFile(path, `${JSON.stringify(value)}\n`, "utf8");
// build-vehicle-catalog-static.mjs 와 같은 번호 규칙
const idOf = (level, ...parts) => `${level}_${createHash("sha256").update(parts.join("\u0000")).digest("hex").slice(0, 14)}`;

const supplement = await read(new URL("./data/vehicle-catalog-supplement.json", import.meta.url));
const names = new Set(supplement.manufacturers.map((make) => make.name));
const index = await read(join(root, "cars-index-v1.json"));
const search = await read(join(root, "cars-search-v1.json"));
const manifest = await read(join(root, "manifest-v1.json"));

index.manufacturers = index.manufacturers.filter((row) => !names.has(row.name));
index.modelGroups = index.modelGroups.filter((row) => !names.has(row.makeName));
index.generations = index.generations.filter((row) => !names.has(row.makeName));
search.records = search.records.filter((row) => !names.has(row.path[0]));

for (const source of supplement.manufacturers) {
  const make = {
    id: idOf("make", source.name), kind: source.kind, name: source.name, englishName: source.englishName, countryCode: source.countryCode,
    sortOrder: source.sortOrder, popular: false, logoPath: `assets/vehicle-catalog/logos/logo_${source.logoSlug}.png`,
  };
  const file = { version: 1, make, modelGroups: [], generations: [], fuelDrive: [], grades: [], subgrades: [] };
  const record = (id, type, path, pathIds, extra) => search.records.push({ id, type, name: path.at(-1), path, pathIds, ...extra, logoPath: make.logoPath });
  record(make.id, "MAKE", [make.name], [make.id], { englishName: make.englishName, releaseYm: null, imagePath: null });
  source.modelGroups.forEach((groupSource, groupIndex) => {
    const group = { id: idOf("group", make.name, groupSource.name), makeId: make.id, makeName: make.name, name: groupSource.name, englishName: groupSource.englishName, sortOrder: groupIndex + 1, imagePath: null };
    file.modelGroups.push(group);
    record(group.id, "MODEL_GROUP", [make.name, group.name], [make.id, group.id], { englishName: group.englishName, releaseYm: null, imagePath: null });
    groupSource.generations.forEach((item, generationIndex) => {
      const base = [make.name, group.name, item.name];
      const generation = {
        id: idOf("generation", ...base), makeId: make.id, groupId: group.id, makeName: make.name, groupName: group.name, name: item.name,
        generationCode: item.generationCode ?? null, releaseYm: item.releaseYm, endYm: item.endYm ?? null, saleStatus: item.saleStatus, sortOrder: generationIndex + 1, imagePath: null,
      };
      file.generations.push(generation);
      const ids = [make.id, group.id, generation.id];
      record(generation.id, "GENERATION", base, ids, { generationCode: generation.generationCode, releaseYm: generation.releaseYm, endYm: generation.endYm, imagePath: null });
      for (const fuelSource of item.fuelDrive) {
        const fuel = { id: idOf("fuel", ...base, fuelSource.name), makeName: make.name, groupName: group.name, generationName: item.name, generationId: generation.id, name: fuelSource.name, sortOrder: file.fuelDrive.length };
        file.fuelDrive.push(fuel);
        record(fuel.id, "FUEL_DRIVE", [...base, fuel.name], [...ids, fuel.id], { releaseYm: generation.releaseYm, imagePath: null });
        fuelSource.grades.forEach((name, gradeIndex) => {
          const grade = { id: idOf("grade", ...base, fuel.name, name), makeName: make.name, groupName: group.name, generationName: item.name, generationId: generation.id, fuelId: fuel.id, fuelName: fuel.name, name, sortOrder: gradeIndex };
          file.grades.push(grade);
          record(grade.id, "GRADE", [...base, fuel.name, name], [...ids, fuel.id, grade.id], { releaseYm: generation.releaseYm, imagePath: null });
        });
      }
    });
  });
  const position = index.manufacturers.findIndex((row) => row.sortOrder > make.sortOrder);
  const before = position < 0 ? null : index.manufacturers[position].name;
  index.manufacturers.splice(position < 0 ? index.manufacturers.length : position, 0, make);
  for (const key of ["modelGroups", "generations"]) {
    const at = before ? index[key].findIndex((row) => row.makeName === before) : -1;
    index[key].splice(at < 0 ? index[key].length : at, 0, ...file[key]);
  }
  await write(join(root, "cars", `${make.id}.json`), file);
}

index.counts = { manufacturers: index.manufacturers.length, modelGroups: index.modelGroups.length, generations: index.generations.length };
const totals = { fuelDrive: 0, grades: 0, subgrades: 0 };
for (const name of (await readdir(join(root, "cars"))).filter((file) => file.endsWith(".json"))) {
  const payload = await read(join(root, "cars", name));
  for (const key of Object.keys(totals)) totals[key] += payload[key].length;
}
manifest.cars.publicCounts = { ...index.counts, ...totals };
manifest.cars.searchRecords = search.records.length;
manifest.cars.makerFiles = index.manufacturers.length;
manifest.cars.supplement = [...names];
await write(join(root, "cars-index-v1.json"), index);
await write(join(root, "cars-search-v1.json"), search);
await write(join(root, "manifest-v1.json"), manifest);
process.stdout.write(`보충 제조사 ${[...names].join(", ")} · 제조사 ${index.counts.manufacturers} · 모델 ${index.counts.modelGroups} · 검색 ${search.records.length}\n`);
