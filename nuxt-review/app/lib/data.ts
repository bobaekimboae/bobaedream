// 게시판 데이터: 기존 커뮤니티 표(scripts/build-data.mjs로 만든 JSON) + 이 브라우저에서 새로 쓴 글(localStorage).
import reviewSeed from "../data/review.json";
import fuelSeed from "../data/fuel.json";
import extraSeed from "../data/models-extra.json";
import { ratingCategories, ratingComment, ratingProfiles, reviewModels, type Powertrain, type RatingCategoryId } from "@proto/dealer-page/vehicle-review-data";

export type { Powertrain, RatingCategoryId };
export { ratingCategories, ratingComment, ratingProfiles };

export type Comment = { id: string; author: string; avatar: string; body: string; likes: number; region: string; daysAgo: number; replies: number };
export type Review = {
  id: string; modelId: string; brand: string; model: string; trim: string; year: number; powertrain: Powertrain; brandLogo: string;
  title: string; body: string; author: string; avatar: string; publishedAt: string; images: string[];
  views: number; comments: number; likes: number; rating: number; ratings: { label: string; score: number }[];
  owner: boolean; ownership: string; location: string; benchmark: string;
  purchase: { month: string; price: number; city: string; metric: string } | null; commentList: Comment[]; mine?: boolean; can?: { update: boolean; delete: boolean; report: boolean };
};
export type FuelPost = {
  id: string; modelId: string; brand: string; model: string; trim: string; powertrain: "ice" | "hybrid" | "ev" | "phev"; brandLogo: string; photo: string;
  title: string; body: string; author: string; avatar: string; publishedAt: string; images: string[]; comments: number; likes: number; views: number;
  city: string; odometer: number; fuel: number | null; energy: number | null; range: number | null; temperature: number | null; ownerYears: number;
  commentList: Comment[]; mine?: boolean; can?: { update: boolean; delete: boolean; report: boolean };
};
export type CarModel = { id: string; brand: string; model: string; trim: string; powertrain: Powertrain; brandLogo: string; photo: string; year?: number };

const KEY_REVIEW = "bbm-nuxt-review-posts-v1";
const KEY_FUEL = "bbm-nuxt-fuel-posts-v1";
const read = <T>(k: string): T[] => {
  try { return JSON.parse(localStorage.getItem(k) || "[]") as T[]; } catch { return []; }
};
const write = (k: string, v: unknown[]) => {
  try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; }
};

export const reviews = (): Review[] => [...read<Review>(KEY_REVIEW), ...(reviewSeed as Review[])];
export const fuelPosts = (): FuelPost[] => [...read<FuelPost>(KEY_FUEL), ...((fuelSeed as { posts: FuelPost[] }).posts)];
export const saveReview = (r: Review) => write(KEY_REVIEW, [r, ...read<Review>(KEY_REVIEW)]);
export const saveFuel = (p: FuelPost) => write(KEY_FUEL, [p, ...read<FuelPost>(KEY_FUEL)]);
export const removeMine = (board: "review" | "fuel", id: string) => {
  const k = board === "review" ? KEY_REVIEW : KEY_FUEL;
  write(k, read<{ id: string }>(k).filter((x) => x.id !== id));
};

/** 모델 대표 그림(배경 없는 차 그림). 구글 드라이브 「모델이미지_승용_글로벌」 원본을 그대로 쓴다 */
const ART = "cars/review-models-v01/";
const MODEL_ART: Record<string, string> = {
  "포르쉐|타이칸": "porsche-taycan.png", "포르쉐|마칸": "porsche-macan.png", "람보르기니|우루스 SE": "lamborghini-urus.png",
  "렉서스|RX": "lexus-rx.png", "랜드로버|올 뉴 디펜더": "landrover-defender.png", "벤틀리|플라잉스퍼": "bentley-flying-spur.png",
  "재규어|F-타입": "jaguar-f-type.png", "현대|더 뉴아반떼": "hyundai-avante.png", "기아|신형 카니발": "kia-carnival.png",
  "벤츠|GLS클래스": "mercedes-gls.png", "벤츠|GLC클래스": "mercedes-glc.png", "벤츠|E클래스": "mercedes-e-class.png",
  "벤츠|S클래스": "mercedes-s-class.png", "벤츠|GLA클래스": "mercedes-gla.png", "벤츠|CLS클래스": "mercedes-cls.png",
};
export const modelArt = (brand: string, model: string) => { const f = MODEL_ART[`${brand}|${model}`]; return f ? ART + f : ""; };

/** 차량 고르기 목록: 리뷰 · 연비 표의 차종을 합친다(같은 이름은 하나로). 사진은 모델 대표 그림 → 같은 모델의 그림 → 매물 사진 순 */
export const carModels = (): CarModel[] => {
  const map = new Map<string, CarModel>();
  const art = new Map<string, string>();
  for (const m of (fuelSeed as { models: CarModel[] }).models) {
    const photo = modelArt(m.brand, m.model) || m.photo;
    art.set(`${m.brand}|${m.model}`, photo);
    map.set(`${m.brand}|${m.model}|${m.trim}`, { ...m, photo });
  }
  /* 구글 드라이브 모델 그림으로 더한 차종(등급 확인 전이라 「전체 등급」 한 줄) */
  for (const m of (extraSeed as { models: CarModel[] }).models) {
    if (!art.has(`${m.brand}|${m.model}`)) { art.set(`${m.brand}|${m.model}`, m.photo); map.set(`${m.brand}|${m.model}|${m.trim}`, m); }
  }
  for (const r of reviewSeed as Review[]) {
    const k = `${r.brand}|${r.model}|${r.trim}`;
    if (!map.has(k)) map.set(k, { id: r.modelId, brand: r.brand, model: r.model, trim: r.trim, powertrain: r.powertrain, brandLogo: r.brandLogo, photo: modelArt(r.brand, r.model) || art.get(`${r.brand}|${r.model}`) || (r.images[0] ?? "") });
  }
  return [...map.values()];
};

/** 동처띠 평가 말: 5.00 「优秀」 · 3.50 「良好」 실측 → 4.0 이상 우수 · 3.0 이상 양호 · 2.0 이상 보통 · 그 아래 아쉬움 */
export const scoreWord = (s: number) => (s >= 4 ? "우수" : s >= 3 ? "양호" : s >= 2 ? "보통" : "아쉬움");
export const fmtScore = (s: number) => s.toFixed(2);
export const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export const ptLabel: Record<string, string> = { ev: "전기차", phev: "플러그인 하이브리드", erev: "주행거리 연장형", hybrid: "하이브리드", ice: "내연기관" };

/** 날짜: 동처띠 목록 「2026-10-14」 · 댓글 「10월26일」 */
export const ymd = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export const ymdKo = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
};
export const daysAgo = (n: number) => {
  const d = new Date(Date.now() - n * 864e5);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
};

/** 연비 단위: 내연·하이브리드 km/L, 전기 km/kWh(표의 전비는 kWh/100km라 100으로 나눠 바꾼다) */
export const fuelText = (p: Pick<FuelPost, "fuel" | "energy" | "powertrain">) => {
  const out: { label: string; value: string; unit: string }[] = [];
  if (p.energy != null) out.push({ label: "평균 전비", value: (100 / p.energy).toFixed(1), unit: "km/kWh" });
  if (p.fuel != null) out.push({ label: "평균 연비", value: p.fuel.toFixed(1), unit: "km/L" });
  return out;
};

export const SIDO = ["서울", "부산", "대구", "인천", "광주", "대전", "울산", "세종", "경기", "강원", "충북", "충남", "전북", "전남", "경북", "경남", "제주"];

/** 원본 「揽胜在SUV中综合评分为 4.36，可供参考」: 차종의 차급 평균(기준표 benchmark)이 있으면 평점 칸 위에 보여 준다 */
/** 차급 이름: reviewModels.benchmark 의 「평균」 앞부분(예: 「대형 세단」). 숫자는 쓰지 않는다. */
/** 모델 이름 비교용: 띄어쓰기·-·세대 머리말(신형·올 뉴·더 뉴·디 올 뉴)을 지운다. 알파 「카니발」 = 리뷰 「신형 카니발」 */
export const modelKey = (name: string) => name.replace(/[\s\-]/g, "").replace(/^(신형|디올뉴|올뉴|더뉴|뉴)/, "").toLowerCase();
/** 은/는: 마지막 글자가 한글이면 받침으로 고르고, 영문·숫자로 끝나면 「은(는)」 */
export const eunNeun = (w: string) => { const c = w.trim().slice(-1).charCodeAt(0) - 0xac00; return c >= 0 && c < 11172 ? (c % 28 ? "은" : "는") : "은(는)"; };
export const segmentOf = (brand: string, model: string) => {
  const key = modelKey(model);
  const m = (reviewModels as readonly { brand: string; model: string; benchmark: string }[]).find((x) => x.brand === brand && modelKey(x.model) === key);
  return m?.benchmark.replace(/\s*평균.*$/, "").trim() || "";
};
/** 평가가 이보다 적으면 평균을 보이지 않고 「평가 부족」 */
export const MIN_REVIEWS = 3;
/** 같은 차급 평균: 실제 리뷰 점수로 계산(고정 숫자 금지). 리뷰가 MIN_REVIEWS 미만이면 null */
/** 리뷰의 차급: 리뷰에 적힌 차급 이름(숫자 없는 benchmark) → 없으면 차종 목록에서 찾기 */
export const reviewSegment = (r: { brand: string; model: string; benchmark?: string }) =>
  (r.benchmark && !/평균\s*[\d.]+/.test(r.benchmark) ? r.benchmark.trim() : "") || segmentOf(r.brand, r.model);
export const segmentAverage = (list: readonly { brand: string; model: string; rating: number; benchmark?: string }[], segment: string) => {
  if (!segment) return null;
  const xs = list.filter((r) => reviewSegment(r) === segment).map((r) => r.rating);
  return xs.length >= MIN_REVIEWS ? { segment, score: avg(xs), n: xs.length } : null;
};
