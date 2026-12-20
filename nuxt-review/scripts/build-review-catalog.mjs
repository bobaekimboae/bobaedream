import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
// Only public catalog IDs, labels and explicit active year links enter the prototype.
const root = new URL("../../public/nuxt-review/review-catalog/", import.meta.url);
const read = async (path) => {
  const res = await fetch("https://alpha-api.bobaedream.co.kr/v2/car-categories/cars/catalog/" + path, {redirect:"error", signal:AbortSignal.timeout(30000)});
  if (!res.ok) throw new Error(path + " " + res.status);
  const {data} = await res.json();
  if (!Array.isArray(data) || !data.length) throw new Error(path);
  return data;
};
const makers = await read("makers"), groups = await read("groups"), models = await read("models");
const levels = await read("levels"), classes = await read("classes"), years = await read("years");
const byId = rows => new Map(rows.map(r=>[Number(r.id),r]));
const byLevel = byId(levels), byModel = byId(models), byGroup = byId(groups);
const links = new Map();
for (const r of years) {
  if (!r.is_active || !Number.isInteger(r.year)) continue;
  const key = r.model_id + ":" + r.class_id;
  if (!links.has(key)) links.set(key,new Set());
  links.get(key).add(r.year);
}
const cars = new Map();
for (const c of classes) {
  const level = byLevel.get(Number(c.level_id));
  const model = byModel.get(Number(level?.model_id));
  const group = byGroup.get(Number(model?.group_id));
  if (!group || Number(group.maker_id) !== Number(model.maker_id)) continue;
  const available = links.get(model.id + ":" + c.id);
  if (!available?.size) continue;
  const id = String(model.maker_id);
  if (!cars.has(id)) cars.set(id,{});
  const variants = cars.get(id);
  const entry = variants[model.id] ??= [String(group.id),model.name,model.rel_year || "",[]];
  entry[3].push([String(level.id),String(c.id),level.name,c.name,[...available].sort((a,b)=>b-a)]);
}
const labels = makers.filter(m=>cars.has(String(m.id))).map(m=>[String(m.id),m.name]);
const used = new Set([...cars.values()].flatMap(v=>Object.values(v).map(x=>x[0])));
const families = groups.filter(g=>used.has(String(g.id))).map(g=>[String(g.id),String(g.maker_id),g.name]);
const variants = [...cars.values()].flatMap(v=>Object.values(v));
const grades = variants.flatMap(v=>v[3]);
if (!grades.length || labels.length !== cars.size) throw new Error("Incomplete catalog");
mkdirSync(root,{recursive:true});
const write = (name,data) => writeFileSync(new URL(name+".json",root),JSON.stringify(data)+"\n");
for (const [id,data] of cars) {
  if (!/^\d+$/.test(id)) throw new Error("maker");
  write(id,data);
}
write("index",{makers:labels,groups:families});
console.log({makers:labels.length,groups:families.length,models:variants.length,grades:grades.length,links:grades.reduce((n,x)=>n+x[4].length,0)});

// IDs differ between alpha and the older image manifest. Never join on a bare model ID.
const assetRoot = new URL("assets/", new URL("../../public/", import.meta.url));
const sourceRoot = new URL("models/kr/", assetRoot);
const source = JSON.parse(readFileSync(new URL("manifest.json",sourceRoot),"utf8")).makers;
const photos = {};
const verified = JSON.parse(readFileSync(new URL("./review-source-map.json", import.meta.url), "utf8"));
for (const [makeId,brand] of labels) {
  for (const [modelId,[groupId,model,period]] of Object.entries(cars.get(makeId))) {
    const family = byGroup.get(Number(groupId)).name;
    const generation = byModel.get(Number(modelId)).generation;
    const matches = (source[brand]?.models ?? []).filter(row => row.source === "daangn" &&
      row.group === family && row.label === model && (row.relYear || "") === (period || "") &&
      String(row.generation || "") === String(generation || "") && row.file && existsSync(new URL(row.file,sourceRoot)));
    let photo = matches.length === 1 ? "models/kr/" + matches[0].file : "";
    const match = verified[modelId];
    if (!photo && match && match.brand === brand && match.model === family &&
        match.name === model && match.period === period &&
        existsSync(new URL(match.photo, assetRoot))) {
      photo = match.photo;
    }
    if (photo) photos[modelId] = { brand, model:family, photo };
  }
}
writeFileSync(new URL("../app/data/review-photos.json",import.meta.url),JSON.stringify(photos,null,2)+"\n");
