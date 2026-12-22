"""외관 컷 시작에 차 윤곽 빛(car_focus) — 인트로 히어로의 실루엣 빛을 본편 외관 컷에도 (2026-12-21 사용자 「차량 윤곽 뜨는 스킬, 집중되잖아」)
사용: python3 car_focus.py <영상.mp4> <차폴더(cfg.py)> <출력.mp4> [원본영상.mp4.plan.json]
- 정면·옆모습·뒷모습(·3/4) 컷마다 컷 시작 +0.35초(넘김 흐림이 끝난 뒤)부터 1.2초 동안: 차 윤곽 흰 빛 + 왼→오 빛 쓸기, 뒤 0.4초에 사라짐.
- 차 윤곽: rembg isnet(프레임마다), 화면 가운데에 가까운 가장 큰 덩어리만(자막·칩·띠 제외).
- 첫 컷(인트로)은 이미 히어로 실루엣 빛이 있어 건너뛴다. 사진 픽셀은 바꾸지 않고 가장자리에 빛만 얹는다."""
import sys, json, subprocess, importlib.util
import numpy as np, cv2
from PIL import Image
from rembg import remove, new_session
V, CAR, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
PL = sys.argv[4] if len(sys.argv) > 4 else V + '.plan.json'
P = json.load(open(PL))
sp = importlib.util.spec_from_file_location('cfg', CAR + '/cfg.py'); C = importlib.util.module_from_spec(sp); sp.loader.exec_module(C)
EXT = ('정면', '옆모습', '뒷모습', '3/4')
win = [(t + 0.35, t + 1.55) for i, (cu, t) in enumerate(zip(C.CUTS, P['cuts'])) if i > 0 and any(k in cu[1] for k in EXT)]
W, H, FPS, D = 1080, 1920, 30, 1.2
ses = new_session('isnet-general-use')
ease = lambda x: 1 - (1 - min(1, max(0, x))) ** 3
def mask(f):
    sm = cv2.resize(f, (540, 960)); m = np.array(remove(Image.fromarray(sm[..., ::-1]), session=ses, only_mask=True))
    m[:150] = 0; m[880:] = 0   # 위 칩·아래 딜러 띠 자리 제외
    b = cv2.morphologyEx((m > 127).astype(np.uint8), cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))   # 가는 연결(배경 새는 곳) 끊기
    n, lab, st, cen = cv2.connectedComponentsWithStats(b, 8)
    if n < 2: return None
    sc = [st[i, 4] / (1 + np.hypot(cen[i, 0] - 270, cen[i, 1] - 480) / 120) for i in range(1, n)]
    i = 1 + int(np.argmax(sc))
    if st[i, 4] < 540 * 960 * 0.04: return None
    keep = (lab == i).astype(np.uint8); cs, _ = cv2.findContours(keep, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    cv2.drawContours(keep, cs, -1, 1, -1)   # 번호판·창 구멍 메우기(바깥 윤곽만 빛나게)
    k = cv2.GaussianBlur(keep.astype(np.float32), (0, 0), 1.2)
    return cv2.resize(k, (W, H))
def rim(f, a, t):
    edge = np.clip(a - cv2.erode(a, np.ones((11, 11), np.uint8)), 0, 1)
    glow = cv2.GaussianBlur(edge, (0, 0), 16) * 2.6
    base = 0.95 * ease(t / 0.2)
    xx = np.arange(W, dtype=np.float32)[None, :]; sx = -200 + (W + 400) * ease((t - 0.1) / 0.8)
    sweep = np.exp(-((xx - sx) / 220.0) ** 2) if t < 1.0 else 0
    fade = 1 - max(0, (t - 0.85) / 0.35)
    k = np.clip((edge * 1.2 + glow) * (base + 1.6 * sweep) * fade, 0, 1)
    k = np.maximum(k, a * 0.10 * sweep * fade)   # 빛이 지나갈 때 차 몸체도 살짝 밝게
    g = f.astype(np.float32); g += (255 - g) * k[..., None]
    return g.astype(np.uint8)
dec = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', V, '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-'], stdout=subprocess.PIPE)
enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-i', V,
    '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', OUT], stdin=subprocess.PIPE)
i = 0; last = None; hit = 0
while True:
    b = dec.stdout.read(W * H * 3)
    if len(b) < W * H * 3: break
    f = np.frombuffer(b, np.uint8).reshape(H, W, 3); t = i / FPS
    w = next((s for s, e in win if s <= t < e), None)
    if w is not None:
        if i % 2 == 0 or last is None: last = mask(f)   # 2프레임마다 윤곽 다시 찾기
        if last is not None: f = rim(f, last, t - w); hit += 1
    else: last = None
    enc.stdin.write(f.tobytes()); i += 1
enc.stdin.close(); enc.wait()
P2 = dict(P); P2['techniques'] = list(P2.get('techniques', [])) + ['car_focus']; P2['car_focus'] = [list(map(lambda x: round(x, 2), w)) for w in win]
json.dump(P2, open(OUT + '.plan.json', 'w'), ensure_ascii=False, indent=1)
print('윤곽 구간', P2['car_focus'], '프레임', hit)
