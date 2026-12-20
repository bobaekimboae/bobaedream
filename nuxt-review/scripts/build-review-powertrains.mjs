import {readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";

// Snapshot format per maker: [model_id, level_id, class_id, year_id, fuel, fuel_type_id].
// Use only active rows from the alpha cars/catalog/specs?maker_id= response.
const read = path => JSON.parse(readFileSync(path,"utf8"));
const dir = process.argv[2];
if (!dir) throw Error("Pass the directory containing spec-{maker_id}.json snapshots");
const root = new URL("../../public/nuxt-review/review-catalog/",import.meta.url);
const result = {}, stats = { exact:0,level:0,unknown:0 };
function add(map,key,value) {
  if (!map.has(key)) map.set(key,new Set());
  map.get(key).add(value);
}
for (const [maker] of read(new URL("index.json",root)).makers) {
  const catalog = read(new URL(maker+".json",root));
  const classes = new Map(), levels = new Map();
  for (const [model,level,grade,,fuel] of read(join(dir,"spec-"+maker+".json"))) {
    if (!catalog[model] || !level || !fuel) continue;
    const value = fuel==="전기" ? "ev" : fuel.includes("하이브리드") ? "hybrid"
      : ["가솔린","디젤","LPG","가솔린/LPG겸용"].includes(fuel) ? "ice" : "unknown";
    add(levels,model+":"+level,value);
    if (grade) add(classes,model+":"+level+":"+grade,value);
  }
  for (const [model,[,,,grades]] of Object.entries(catalog)) {
    for (const [level,grade] of grades) {
      const key = model+":"+level+":"+grade;
      const exact = classes.get(key);
      const candidates = exact ?? levels.get(model+":"+level);
      if (candidates?.size!==1 || candidates.has("unknown")) {stats.unknown++;continue;}
      result[key]=[...candidates][0];
      stats[exact ? "exact" : "level"]++;
    }
  }
}
console.log(stats);
writeFileSync(new URL("../app/data/review-powertrains.json",import.meta.url),JSON.stringify(result,null,2)+"\n");
