# 엔카 기준표(public/data/encar-car-depth-1005/catalog.json)로 리뷰 키트 차량 고르기 자료를 만든다.
# 결과: nuxt-review/public/encar/index.json(제조사 · 모델 · 세부모델 · 그림), encar/m/<번호>.json(연료 · 등급 · 세부등급)
# 그림 순서: 엔카 세대 그림(public/assets/maker-model/generations) → 구글 드라이브 모델 그림(review-models-v01) → 페라리 모델 그림 → 없음
# 다시 만들기: python3 nuxt-review/scripts/build-encar-catalog.py
import glob, json, os, re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
P = lambda *a: os.path.join(ROOT, *a)
OUT = P("nuxt-review", "public", "encar")
GEN_DIR = "maker-model/generations/"

cat = json.load(open(P("public/data/encar-car-depth-1005/catalog.json")))

# ① 엔카 세대 키 → 세대 그림
gen_img = {}
for f in glob.glob(P("public/data/encar-car-depth-1005/generation-images/*.json")) + glob.glob(P("public/data/*-catalog-v1/generation-images-available.json")):
    for k, v in json.load(open(f)).items():
        if os.path.exists(P("public/assets", GEN_DIR + v)):
            gen_img.setdefault(k, GEN_DIR + v)
# 현대는 v2 키라서 원본 엔카 키로 바꾼다
smap = json.load(open(P("public/data/hyundai-catalog-v2/source-map.json")))["models"]
for k, v in json.load(open(P("public/data/hyundai-catalog-v2/generation-images-available.json"))).items():
    src = smap.get(k, {}).get("sourceGenerationKey")
    if src and os.path.exists(P("public/assets", GEN_DIR + v)):
        gen_img.setdefault(src, GEN_DIR + v)

# ② 모델 대표 그림(드라이브) : (엔카 제조사, 엔카 모델) → 파일
norm = lambda s: re.sub(r"[\s\-·()]", "", s).lower()
art = {}
for m in json.load(open(P("nuxt-review/app/data/models-extra.json")))["models"]:
    art[(m["brand"], norm(m["model"]))] = m["photo"]
BRAND = {"토요타": "도요타", "쉐보레": "쉐보레(GM대우)", "KGM": "KG모빌리티(쌍용)", "르노": "르노코리아(삼성)"}
art = {**{(BRAND.get(b, b), n): v for (b, n), v in art.items()}, **{(b, n): v for (b, n), v in art.items() if b == "쉐보레"}}  # 수입 쉐보레(콜로라도 등)도
EXTRA = {  # 이름이 달라 자동으로 안 맞는 것
    ("포르쉐", "타이칸"): "porsche-taycan.png", ("포르쉐", "마칸"): "porsche-macan.png", ("람보르기니", "우루스"): "lamborghini-urus.png",
    ("렉서스", "RX"): "lexus-rx.png", ("랜드로버", "디펜더"): "landrover-defender.png", ("벤틀리", "플라잉스퍼"): "bentley-flying-spur.png",
    ("재규어", "F-TYPE"): "jaguar-f-type.png", ("현대", "아반떼"): "hyundai-avante.png", ("기아", "카니발"): "kia-carnival.png",
    ("벤츠", "GLS-클래스"): "mercedes-gls.png", ("벤츠", "GLC-클래스"): "mercedes-glc.png", ("벤츠", "E-클래스"): "mercedes-e-class.png",
    ("벤츠", "S-클래스"): "mercedes-s-class.png", ("벤츠", "GLA-클래스"): "mercedes-gla.png", ("벤츠", "CLS-클래스"): "mercedes-cls.png",
    ("볼보", "C40"): "volvo-c40.png", ("볼보", "V90"): "volvo-v90.png", ("벤틀리", "컨티넨탈"): "bentley-continental-gt.png",
    ("재규어", "F-PACE"): "jaguar-f-pace.png", ("재규어", "E-PACE"): "jaguar-e-pace.png", ("재규어", "I-PACE"): "jaguar-i-pace.png",
    ("재규어", "XJ"): "jaguar-xj.png", ("현대", "아이오닉5"): "", ("맥라렌", "아투라"): "mclaren-artura.png",
}
for (b, m), f in EXTRA.items():
    if f:
        art[(b, norm(m))] = "cars/review-models-v01/" + f
# ③ 페라리 등 기존 모델 그림(vehicle-catalog)
vc = json.load(open(P("public/data/vehicle-catalog/cars-index-v1.json")))
for g in vc["modelGroups"]:
    if g.get("imagePath"):
        art.setdefault((g["makeName"], norm(g["name"])), g["imagePath"].removeprefix("assets/"))

# 로고: 엔카 로고 원본(여백 자른 것)
LOGO_DIR = "maker-model/logos/encar-1005-trim/"
logos = {norm(re.sub(r"^\d+b?_", "", f[:-4])): LOGO_DIR + f for f in os.listdir(P("public/assets", LOGO_DIR)) if f.endswith(".png")}
logo_of = lambda en: logos.get(norm(en.replace("-", "_").replace(" ", "_"))) or logos.get(norm(en)) or LOGO_DIR + "etc_maker_icon.png"

def pt(fuel, grade):
    g = grade.upper()
    if "플러그인" in grade or "PHEV" in g: return "phev"
    if "+전기" in fuel: return "hybrid"
    if fuel in ("전기", "수소"): return "ev"
    return "ice"

ym = lambda s: (s or "").replace("-", ".")[2:] if s else ""
os.makedirs(P(OUT, "m"), exist_ok=True)
for f in glob.glob(P(OUT, "m", "*.json")):
    os.remove(f)
makes = []
n_group = n_photo = n_gen = n_gen_img = n_trim = 0
for i, m in enumerate(cat["manufacturers"]):
    if not m["isVisible"]:
        continue
    groups, trims = [], {}
    for g in sorted(m["modelGroups"], key=lambda x: x["sortOrder"]):
        if not g["isVisible"]:
            continue
        gens = []
        for ge in sorted(g["generations"], key=lambda x: (x["releaseYm"] or "0000"), reverse=True):
            if not ge["isVisible"]:
                continue
            fuels = []
            for fd in sorted(ge["fuelDrives"], key=lambda x: x["sortOrder"]):
                if not fd["isVisible"]:
                    continue
                items = []
                for gr in sorted(fd["grades"], key=lambda x: x["sortOrder"]):
                    if not gr["isVisible"]:
                        continue
                    subs = [s["displayName"] for s in sorted(gr["subgrades"], key=lambda x: x["sortOrder"]) if s["isVisible"]]
                    items.append([gr["displayName"], subs, pt(fd["fuel"] or "", gr["displayName"])])
                    n_trim += max(1, len(subs))
                if items:
                    fuels.append([fd["displayName"], items])
            trims[ge["key"]] = fuels
            img = gen_img.get(ge["key"], "")
            n_gen += 1; n_gen_img += bool(img)
            gens.append({"k": ge["key"], "n": ge["displayName"], "c": ge["generationCode"] or "", "y": [ym(ge["releaseYm"]), ym(ge["endYm"])],
                         "s": ge["salesStatus"] == "판매중", "p": img})
        if not gens:
            continue
        photo = next((x["p"] for x in gens if x["p"]), "") or art.get((m["displayName"], norm(g["displayName"])), "")
        n_group += 1; n_photo += bool(photo)
        groups.append({"k": g["key"], "n": g["displayName"], "p": photo, "l": g["listingCount"] or 0, "g": gens})
    if not groups:
        continue
    file = f"{len(makes)}.json"
    json.dump(trims, open(P(OUT, "m", file), "w"), ensure_ascii=False, separators=(",", ":"))
    makes.append({"k": m["key"], "n": m["displayName"], "o": m["origin"], "pop": bool(m["isPopular"]), "logo": logo_of(m["englishName"]),
                  "f": file, "groups": groups})
json.dump({"source": "엔카 기준표 2026-10-04 스냅숏", "makes": makes}, open(P(OUT, "index.json"), "w"), ensure_ascii=False, separators=(",", ":"))
print(f"제조사 {len(makes)} · 모델 {n_group}(그림 {n_photo}) · 세부모델 {n_gen}(그림 {n_gen_img}) · 등급 줄 {n_trim}")
miss_logo = [mk["n"] for mk in makes if mk["logo"].endswith("etc_maker_icon.png")]
print("로고 없음", miss_logo)
