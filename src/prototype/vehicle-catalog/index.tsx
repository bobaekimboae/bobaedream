import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeftIcon, MagnifyingGlassIcon } from "@radix-ui/react-icons";
import type { QuickGenerationOption, QuickModelVisual } from "../data";
import { searchVehicleCatalog, type VehicleSearchRecord } from "./search.mjs";
import { carMakerLogoAsset } from "./car-maker-logos-v4";
import { daangnImportedModelImages } from "./daangn-imported-visuals.generated";
import { daangnGenerationImages, daangnMakerLogos, daangnModelImages } from "./daangn-drive-visuals.generated";
import { selectedBikeBrandLogo } from "../listing/brand-logos-bike-motofan-v01";
import "./vehicle-catalog.css";

export type CatalogScope = "car" | "bike";
type CatalogMake = { id: string; name: string; englishName?: string | null; logoPath?: string | null; kind?: string | null; sortOrder: number };
type CatalogGroup = { id: string; makeId: string; makeName: string; name: string; sortOrder: number; imagePath?: string | null };
type CatalogGeneration = { id: string; makeId: string; groupId: string; makeName: string; groupName: string; name: string; generationCode?: string | null; releaseYm?: string | null; endYm?: string | null; sortOrder: number; imagePath?: string | null };
type BikeModel = { id: string; makeId: string; groupId: string; makeName: string; groupName: string; name: string; firstYear?: string | null; latestYear?: string | null; genre?: string | null; displacementBand?: string | null; sortOrder: number };
type CatalogIndex = { manufacturers: CatalogMake[]; modelGroups: CatalogGroup[]; generations?: CatalogGeneration[]; models?: BikeModel[] };
type Fuel = { id: string; generationId: string; name: string; sortOrder: number };
type Grade = { id: string; generationId: string; fuelId: string; name: string; sortOrder: number };
type Subgrade = { id: string; generationId: string; fuelId: string; gradeId: string; name: string; sortOrder: number };
type CarMakeFile = { make: CatalogMake; modelGroups: CatalogGroup[]; generations: CatalogGeneration[]; fuelDrive: Fuel[]; grades: Grade[]; subgrades: Subgrade[] };
type BikeMakeFile = { make: CatalogMake; modelGroups: CatalogGroup[]; models: BikeModel[] };
export type CatalogMakeFile = CarMakeFile | BikeMakeFile;
export type CatalogGradeTreeNode = {
  id: string;
  name: string;
  count: number;
  grades: Array<{
    id: string;
    name: string;
    count: number;
    subgrades: Array<{ id: string; name: string; count: number; token: string }>;
  }>;
};

const publicBase = typeof document === "undefined" ? import.meta.env.BASE_URL : new URL(".", document.baseURI).pathname;
const catalogBase = `${publicBase}data/vehicle-catalog`;
const ferrariSilverAsset = (path: string) => {
  if (typeof window === "undefined" || new URLSearchParams(window.location.search).get("ferrariStyle") !== "silver") return path;
  if (!path.includes("assets/quickfilter/car/ferrari-models/angle/ferrari_")) return path;
  const silverPath = path
    .replace("/ferrari-models/angle/", "/ferrari-models/angle-silver/")
    .replace(/_angle_v01\.png$/, "_angle_silver_v01.png");
  return `${silverPath}?v=ferrari-silver-v01`;
};
const publicCatalogOriginalAsset = (path?: string | null) => {
  if (!path) return null;
  const originalPath = path
    .replace("/ferrari-models/angle-silver/", "/ferrari-models/angle/")
    .replace(/_angle_silver_v01\.png(?:\?[^#]*)?$/, "_angle_v01.png");
  return /^(?:https?:)?\/\//.test(originalPath) || originalPath.startsWith("/") ? originalPath : `${publicBase}${originalPath}`;
};
export const publicCatalogAsset = (path?: string | null) => {
  if (!path) return null;
  const variantPath = ferrariSilverAsset(path);
  return /^(?:https?:)?\/\//.test(variantPath) || variantPath.startsWith("/") ? variantPath : `${publicBase}${variantPath}`;
};
const yearsLabel = (start?: string | null, end?: string | null) => start ? `${start.slice(0, 4)}~${end?.slice(0, 4) ?? "현재"}` : "연식 정보 없음";
const daangnModelImage = (makeName?: string | null, modelName?: string | null) => makeName && modelName
  ? daangnModelImages[makeName]?.[modelName] ?? daangnImportedModelImages[makeName]?.[modelName] ?? null
  : null;
const daangnGenerationImage = (generation: Pick<CatalogGeneration, "id" | "makeName" | "groupName">) => daangnGenerationImages[generation.id]
  ?? daangnModelImage(generation.makeName, generation.groupName);
const daangnRecordImage = (record: VehicleSearchRecord) => daangnGenerationImages[record.pathIds[2] ?? ""]
  ?? daangnModelImage(record.path[0], record.path[1]);

async function fetchJson<T>(path: string): Promise<T> {
  const response = await fetch(`${catalogBase}/${path}`);
  if (!response.ok) throw new Error(`차량 기준표를 불러오지 못했습니다 (${response.status})`);
  return response.json() as Promise<T>;
}

export function useVehicleCatalog(scope: CatalogScope, selectedMake?: string | null) {
  const [index, setIndex] = useState<CatalogIndex | null>(null);
  const [records, setRecords] = useState<VehicleSearchRecord[] | null>(null);
  const [makeFiles, setMakeFiles] = useState<Record<string, CatalogMakeFile>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setIndex(null);
    setRecords(null);
    setMakeFiles({});
    setError(null);
    fetchJson<CatalogIndex>(`${scope === "bike" ? "bikes" : "cars"}-index-v1.json`)
      .then((value) => { if (active) setIndex(value); })
      .catch((reason: Error) => { if (active) setError(reason.message); });
    return () => { active = false; };
  }, [scope]);

  const ensureSearch = useCallback(async () => {
    if (records) return records;
    const payload = await fetchJson<{ records: VehicleSearchRecord[] }>(`${scope === "bike" ? "bikes" : "cars"}-search-v1.json`);
    setRecords(payload.records);
    return payload.records;
  }, [records, scope]);

  const loadMake = useCallback(async (makeName: string) => {
    const make = index?.manufacturers.find((item) => item.name === makeName);
    if (!make) return null;
    if (makeFiles[make.id]) return makeFiles[make.id];
    const file = await fetchJson<CatalogMakeFile>(`${scope === "bike" ? "bikes" : "cars"}/${make.id}.json`);
    setMakeFiles((current) => ({ ...current, [make.id]: file }));
    return file;
  }, [index, makeFiles, scope]);

  useEffect(() => { if (selectedMake) void loadMake(selectedMake).catch((reason: Error) => setError(reason.message)); }, [loadMake, selectedMake]);

  const activeMakeFile = useMemo(() => {
    const makeId = index?.manufacturers.find((item) => item.name === selectedMake)?.id;
    return makeId ? makeFiles[makeId] ?? null : null;
  }, [index, makeFiles, selectedMake]);

  const modelsByMaker = useMemo<Record<string, string[]>>(() => {
    if (!index) return {};
    const result: Record<string, string[]> = {};
    for (const make of index.manufacturers) result[make.name] = index.modelGroups.filter((group) => group.makeId === make.id).sort((a, b) => a.sortOrder - b.sortOrder).map((group) => group.name);
    return result;
  }, [index]);

  const generationsByMakerModel = useMemo<Record<string, Record<string, QuickGenerationOption[]>>>(() => {
    if (!index) return {};
    const result: Record<string, Record<string, QuickGenerationOption[]>> = {};
    for (const make of index.manufacturers) result[make.name] = {};
    if (scope === "bike") {
      for (const model of index.models ?? []) {
        const variants = result[model.makeName][model.groupName] ??= [];
        variants.push({ name: model.name, years: yearsLabel(model.firstYear, model.latestYear), variants: [], count: 1 });
      }
    } else {
      const details = activeMakeFile && "grades" in activeMakeFile ? activeMakeFile : null;
      for (const generation of index.generations ?? []) {
        const variants = details?.grades.filter((grade) => grade.generationId === generation.id).sort((a, b) => a.sortOrder - b.sortOrder).map((grade) => ({ name: grade.name, count: 1 })) ?? [];
        const rows = result[generation.makeName][generation.groupName] ??= [];
        rows.push({ name: generation.name, years: yearsLabel(generation.releaseYm, generation.endYm), variants, image: publicCatalogAsset(generation.imagePath) ?? daangnGenerationImage(generation), count: 1, cardLabel: generation.generationCode ?? generation.name, cardSub: yearsLabel(generation.releaseYm, generation.endYm) });
      }
    }
    return result;
  }, [activeMakeFile, index, scope]);

  const gradeTreeByGeneration = useMemo<Record<string, CatalogGradeTreeNode[]>>(() => {
    if (!activeMakeFile || !("grades" in activeMakeFile)) return {};
    const result: Record<string, CatalogGradeTreeNode[]> = {};
    const generationNames = new Map(activeMakeFile.generations.map((generation) => [generation.id, generation.name]));
    for (const fuel of [...activeMakeFile.fuelDrive].sort((a, b) => a.name.localeCompare(b.name, "ko") || a.sortOrder - b.sortOrder)) {
      const grades = activeMakeFile.grades
        .filter((grade) => grade.fuelId === fuel.id)
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((grade) => {
          const subgrades = activeMakeFile.subgrades
            .filter((subgrade) => subgrade.gradeId === grade.id)
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map((subgrade) => ({
              id: subgrade.id,
              name: subgrade.name,
              count: 1,
              token: `${fuel.name} › ${grade.name} › ${subgrade.name}`,
            }));
          const fallback = subgrades.length ? subgrades : [{ id: grade.id, name: grade.name, count: 1, token: `${fuel.name} › ${grade.name}` }];
          return { id: grade.id, name: grade.name, count: fallback.length, subgrades: fallback };
        });
      const generationName = generationNames.get(fuel.generationId);
      if (!generationName) continue;
      result[generationName] ??= [];
      result[generationName].push({ id: fuel.id, name: fuel.name, count: grades.reduce((sum, grade) => sum + grade.count, 0), grades });
    }
    return result;
  }, [activeMakeFile]);

  const modelVisualsByMaker = useMemo<Record<string, Record<string, QuickModelVisual>>>(() => {
    if (!index) return {};
    const result: Record<string, Record<string, QuickModelVisual>> = {};
    for (const make of index.manufacturers) result[make.name] = {};
    for (const group of index.modelGroups) result[group.makeName][group.name] = {
      image: publicCatalogAsset(group.imagePath) ?? daangnModelImage(group.makeName, group.name) ?? "",
      count: "1대",
    };
    return result;
  }, [index]);

  return { scope, index, records, makeFiles, activeMakeFile, error, ensureSearch, loadMake, modelsByMaker, generationsByMakerModel, gradeTreeByGeneration, modelVisualsByMaker };
}

export function CatalogLogo({ path, name, kind = "list", scope = "car" }: { path?: string | null; name: string; kind?: "rail" | "list" | "chip" | "sheet"; scope?: CatalogScope }) {
  const selectedBikeLogo = scope === "bike" ? selectedBikeBrandLogo(name) : null;
  const bikeLogo = selectedBikeLogo?.logo ?? null;
  const approved = scope === "car" ? carMakerLogoAsset(name) : null;
  const daangnLogo = scope === "car" ? daangnMakerLogos[name] : null;
  const latestKgmLogo = scope === "car" && name === "KG모빌리티(쌍용)"
    ? `${publicBase}assets/brand/rail-v01/kgm.png`
    : null;
  const approvedSource = approved ? `${publicBase}assets/maker-model/logos/encar-1005-trim/${approved.file}` : null;
  const source = bikeLogo
    ? `${publicBase}assets/bike/logos/${selectedBikeLogo?.directory}/${bikeLogo.file}`
    : latestKgmLogo
      ? latestKgmLogo
      : kind === "sheet" && approvedSource
        ? approvedSource
      : daangnLogo
      ? daangnLogo
      : approvedSource
        ? approvedSource
        : publicCatalogAsset(path);
  const scale = kind === "rail" || kind === "sheet" ? 1 : 24 / 38;
  const bikeSize = bikeLogo ? (() => {
    let width = 26 * Math.sqrt(bikeLogo.ratio);
    let height = 26 / Math.sqrt(bikeLogo.ratio);
    if (width > 38) { width = 38; height = width / bikeLogo.ratio; }
    if (height > 26) { height = 26; width = height * bikeLogo.ratio; }
    return { width: `${width * scale}px`, height: `${height * scale}px` };
  })() : null;
  const sheetSize = kind === "sheet" && approved ? (() => {
    const ratio = approved.width / approved.height;
    // 2026-12-01 차란차 앱 제조사 목록 실측(같은 폰, 잉크 크기): 원형 28 · 세로형 너비 약 24(높이 최대 35) · 가로형 높이 약 19(너비 32.6~38.8)
    if (name === "현대") return { width: 34.9, height: 34.9 / ratio };
    if (name === "아우디") return { width: 32.6, height: 32.6 / ratio };
    if (name === "제네시스") return { width: 40, height: 40 / ratio };
    if (name === "포르쉐") return { width: 29.5 * ratio, height: 29.5 };
    if (name === "기타 제조사" || name === "기타 수입차") return { width: 28, height: 28 };
    if (ratio <= 1.25) {
      const height = Math.min(35, Math.max(28, 24 / ratio));
      return { width: Math.min(40, height * ratio), height };
    }
    const width = Math.min(38.8, Math.max(32.6, 19 * ratio));
    return { width, height: width / ratio };
  })() : null;
  const style = sheetSize
    ? { width: `${sheetSize.width}px`, height: `${sheetSize.height}px` }
    : latestKgmLogo
    ? { width: `${38 * scale}px`, height: `${6 * scale}px` }
    : daangnLogo
      ? undefined
      : bikeSize ?? (approved ? { width: `${approved.width * scale}px`, height: `${approved.height * scale}px` } : undefined);
  return <span className={`catalog-logo is-${kind}${source ? "" : " is-placeholder"}`} data-testid={`catalog-logo-${name}`} data-logo-standard={selectedBikeLogo?.set ?? (latestKgmLogo ? "kgm-drive-latest" : daangnLogo ? "daangn-drive" : approved ? "v4" : "legacy")}>{source ? <img src={source} alt="" draggable={false} style={style} /> : <span aria-hidden="true">{name.slice(0, 1)}</span>}</span>;
}

export function CatalogVehicleImage({ path, name, compact = false }: { path?: string | null; name: string; compact?: boolean }) {
  const source = publicCatalogAsset(path);
  const fallbackSource = publicCatalogOriginalAsset(path);
  return <span className={`catalog-vehicle-image${compact ? " is-compact" : ""}${source ? "" : " is-placeholder"}`}>{source ? <img src={source} alt={`${name} 차량`} loading="lazy" draggable={false} onError={(event) => {
    const image = event.currentTarget;
    const stage = image.dataset.fallbackStage;
    if (fallbackSource && !stage && image.src !== new URL(fallbackSource, document.baseURI).href) {
      image.dataset.fallbackStage = "switching";
      requestAnimationFrame(() => {
        image.dataset.fallbackStage = "fallback";
        image.src = fallbackSource;
      });
      return;
    }
    if (stage === "switching") return;
    image.hidden = true;
  }} /> : <span aria-label={`${name} 이미지 없음`}><i /></span>}</span>;
}

export function CatalogSearchResults({ records, query, onChoose, scope = "car" }: { records: VehicleSearchRecord[] | null; query: string; onChoose: (record: VehicleSearchRecord) => void; scope?: CatalogScope }) {
  const results = useMemo(() => records ? searchVehicleCatalog(records, query, 30) : [], [query, records]);
  if (!query.trim()) return null;
  return <div className="catalog-search-results" role="listbox" aria-label="차량 기준표 검색 결과" data-testid="catalog-search-results">
    {!records ? <p>차량 기준표를 불러오는 중입니다.</p> : results.length ? results.map((record) => <button key={record.id} type="button" role="option" onMouseDown={(event) => event.preventDefault()} onClick={() => onChoose(record)} data-testid={`catalog-result-${record.id}`}>
      <CatalogLogo path={record.logoPath} name={record.path[0]} scope={scope} />
      <CatalogVehicleImage path={record.imagePath ?? daangnRecordImage(record)} name={record.path[2] ?? record.name} compact />
      <span><strong>{record.path.join(" › ")}</strong><small>{yearsLabel(record.releaseYm, record.endYm)}</small></span>
    </button>) : <p>일치하는 제조사·모델·등급이 없습니다.</p>}
  </div>;
}

type PickerProps = {
  catalog: ReturnType<typeof useVehicleCatalog>;
  maker: string | null;
  model: string | null;
  generation: string | null;
  initialRecord?: VehicleSearchRecord | null;
  onChoose: (record: VehicleSearchRecord) => void;
  onReset: () => void;
};

export function CatalogVehiclePickerSheet({ catalog, maker, model, generation, initialRecord, onChoose, onReset }: PickerProps) {
  const initialPath = initialRecord?.path ?? ([maker, model, generation].filter(Boolean) as string[]);
  const initialIds = initialRecord?.pathIds ?? [];
  const [path, setPath] = useState<string[]>(initialPath);
  const [ids, setIds] = useState<string[]>(initialIds);
  const [query, setQuery] = useState("");
  const [step, setStep] = useState(initialPath.length);
  const make = catalog.index?.manufacturers.find((item) => item.name === path[0]);
  const makeFile = make ? catalog.makeFiles[make.id] ?? null : null;

  useEffect(() => { setPath(initialPath); setIds(initialIds); setStep(initialPath.length); }, [maker, model, generation, initialRecord]);
  useEffect(() => { if (path[0]) void catalog.loadMake(path[0]); }, [catalog.loadMake, path]);

  const choose = (name: string, id: string) => {
    const nextPath = [...path.slice(0, step), name];
    const nextIds = [...ids.slice(0, step), id];
    setPath(nextPath);
    setIds(nextIds);
    setStep(step + 1);
  };
  const chooseLeaf = (name: string, id: string, type: VehicleSearchRecord["type"]) => onChoose({ id, type, name, path: [...path.slice(0, step), name], pathIds: [...ids.slice(0, step), id] });
  const goBack = () => { setStep((value) => Math.max(0, value - 1)); setPath((value) => value.slice(0, -1)); setIds((value) => value.slice(0, -1)); };
  const groups = catalog.index?.modelGroups.filter((group) => group.makeId === make?.id).sort((a, b) => a.sortOrder - b.sortOrder) ?? [];
  const selectedGroup = groups.find((group) => group.name === path[1]);
  const carFile = makeFile && "generations" in makeFile ? makeFile : null;
  const bikeFile = makeFile && "models" in makeFile ? makeFile : null;
  const generations = carFile?.generations.filter((item) => item.groupId === selectedGroup?.id).sort((a, b) => a.sortOrder - b.sortOrder) ?? [];
  const selectedGeneration = generations.find((item) => item.name === path[2]);
  const fuels = carFile?.fuelDrive.filter((item) => item.generationId === selectedGeneration?.id).sort((a, b) => a.sortOrder - b.sortOrder) ?? [];
  const selectedFuel = fuels.find((item) => item.name === path[3]);
  const grades = carFile?.grades.filter((item) => item.fuelId === selectedFuel?.id).sort((a, b) => a.sortOrder - b.sortOrder) ?? [];
  const selectedGrade = grades.find((item) => item.name === path[4]);
  const subgrades = carFile?.subgrades.filter((item) => item.gradeId === selectedGrade?.id).sort((a, b) => a.sortOrder - b.sortOrder) ?? [];
  const bikeModels = bikeFile?.models.filter((item) => item.groupId === selectedGroup?.id).sort((a, b) => a.sortOrder - b.sortOrder) ?? [];
  const titles = catalog.scope === "bike" ? ["제조사", "모델그룹", "모델"] : ["제조사", "모델그룹", "세대", "연료·구동", "등급", "세부등급"];

  return <div className="catalog-picker" data-testid="catalog-picker">
    <label className="catalog-picker-search"><MagnifyingGlassIcon /><input value={query} placeholder="제조사·모델·등급 검색" onFocus={() => void catalog.ensureSearch()} onChange={(event) => { setQuery(event.currentTarget.value); void catalog.ensureSearch(); }} /></label>
    {query ? <CatalogSearchResults records={catalog.records} query={query} onChoose={onChoose} scope={catalog.scope} /> : <>
      <header><button type="button" onClick={goBack} disabled={step === 0} aria-label="이전 단계"><ChevronLeftIcon /></button><strong>{titles[Math.min(step, titles.length - 1)]}</strong><small>{path.join(" › ") || "전체 차량"}</small></header>
      <div className="catalog-picker-list">
        {step === 0 ? catalog.index?.manufacturers.map((item) => <button key={item.id} type="button" onClick={() => choose(item.name, item.id)}><CatalogLogo path={item.logoPath} name={item.name} scope={catalog.scope} /><span>{item.name}</span></button>) : null}
        {step === 1 ? groups.map((item) => <button key={item.id} type="button" onClick={() => choose(item.name, item.id)}><CatalogVehicleImage path={item.imagePath ?? daangnModelImage(item.makeName, item.name)} name={item.name} compact /><span>{item.name}</span></button>) : null}
        {catalog.scope === "bike" && step === 2 ? bikeModels.map((item) => <button key={item.id} type="button" onClick={() => chooseLeaf(item.name, item.id, "BIKE_MODEL")}><CatalogVehicleImage name={item.name} compact /><span><strong>{item.name}</strong><small>{[item.genre, item.displacementBand].filter(Boolean).join(" · ")}</small></span></button>) : null}
        {catalog.scope === "car" && step === 2 ? generations.map((item) => <button key={item.id} type="button" onClick={() => choose(item.name, item.id)}><CatalogVehicleImage path={item.imagePath ?? daangnGenerationImage(item)} name={item.name} compact /><span><strong>{item.name}</strong><small>{yearsLabel(item.releaseYm, item.endYm)}</small></span></button>) : null}
        {catalog.scope === "car" && step === 3 ? fuels.map((item) => <button key={item.id} type="button" onClick={() => choose(item.name, item.id)}><span>{item.name}</span></button>) : null}
        {catalog.scope === "car" && step === 4 ? grades.map((item) => <button key={item.id} type="button" onClick={() => { const children = carFile?.subgrades.filter((child) => child.gradeId === item.id) ?? []; if (children.length) choose(item.name, item.id); else chooseLeaf(item.name, item.id, "GRADE"); }}><span>{item.name}</span></button>) : null}
        {catalog.scope === "car" && step === 5 ? subgrades.map((item) => <button key={item.id} type="button" onClick={() => chooseLeaf(item.name, item.id, "SUBGRADE")}><span>{item.name}</span></button>) : null}
        {make && !makeFile && step > 0 ? <p>선택한 제조사 기준표를 불러오는 중입니다.</p> : null}
      </div>
    </>}
    <div className="catalog-picker-actions"><button type="button" onClick={() => { setPath([]); setIds([]); setStep(0); setQuery(""); onReset(); }}>초기화</button></div>
  </div>;
}

export type { VehicleSearchRecord } from "./search.mjs";
