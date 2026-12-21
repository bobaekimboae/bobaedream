"""엔진 마력 자막 밑에 말 등장 (보배드림 편집 기법 power_horse, 2026-12-21 사용자 확정)
사용: python3 power_horse.py <영상.mp4> <출력.mp4> [말그림.png]
- 영상 옆 <영상>.mp4.plan.json에서 '마력' 낱말(말 울음 효과음 시각) ~ 그 칩이 있는 컷 끝까지 말을 띄운다.
- 위치: 말 자막(가운데 y≈1283) 바로 밑, 화면 가운데, 높이 470px. 아래 딜러 띠(y≥1800)는 비운다.
- 동작: 0.35초 튀어나옴(0.6→1.08→1.0배) + 흰 테두리 빛 → 위아래 살짝 흔들림 → 끝 0.2초 사라짐.
- 소리: 말 울음은 렌더러가 이미 '마력' 낱말에 넣는다(horse_neigh_el). 여기서 더하지 않는다."""
import sys, json, os, subprocess, tempfile
import numpy as np
from PIL import Image, ImageFilter
V, OUT = sys.argv[1], sys.argv[2]
HP = sys.argv[3] if len(sys.argv) > 3 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../public/assets/shortform/overlay/horse_chrome_v01.png')
P = json.load(open(V + '.plan.json'))
ch = next(c for c in P['chips'] if '마력' in c['label'])
neigh = [x['t'] for x in P['sfx'] if x['sound'].startswith('horse_neigh') and x['t'] >= ch['t0'] - 0.5]
t0 = round((neigh[0] if neigh else ch['t0']) - 0.1, 3)   # 말 울음 = '마력' 낱말 시각(렌더러가 넣음)
t1 = next((c for c in P['cuts'] if c > t0 + 0.5), P['total'])
FPS = 30; H_PX = 470; CY = 1283 + 120 + H_PX // 2 - 20
src = Image.open(HP).convert('RGBA'); s = H_PX / src.height
horse = src.resize((int(src.width * s), H_PX), Image.LANCZOS)
glow = Image.new('RGBA', (horse.width + 160, horse.height + 160), (0, 0, 0, 0))
a = horse.split()[3]; white = Image.new('RGBA', horse.size, (255, 255, 255, 255)); white.putalpha(a)
glow.paste(white, (80, 80), white); glow = glow.filter(ImageFilter.GaussianBlur(26))
shadow = Image.new('RGBA', glow.size, (0, 0, 0, 0)); blk = Image.new('RGBA', horse.size, (0, 0, 0, 200)); blk.putalpha(a.point(lambda v: v * 0.8))
shadow.paste(blk, (80, 100), blk); shadow = shadow.filter(ImageFilter.GaussianBlur(30))
tmp = tempfile.mkdtemp(); n = int((t1 - t0) * FPS)
BW, BH = 1080, 760
for i in range(n):
    t = i / FPS
    if t < 0.35:
        x = t / 0.35; sc = 0.6 + 0.48 * x if x < 0.7 else 1.08 - 0.08 * (x - 0.7) / 0.3
    else: sc = 1.0
    bob = np.sin(t * 2 * np.pi * 1.6) * 8 if t > 0.35 else 0
    gl = max(0.0, 1 - t / 0.6) * 0.9 + 0.25
    al = min(1, t / 0.12) * min(1, max(0, (t1 - t0 - t) / 0.2))
    fr = Image.new('RGBA', (BW, BH), (0, 0, 0, 0))
    for layer, k in ((shadow, 1.0), (glow, gl)):
        L = layer.resize((int(layer.width * sc), int(layer.height * sc)))
        if k < 1: L.putalpha(L.split()[3].point(lambda v, k=k: int(v * k)))
        fr.alpha_composite(L, ((BW - L.width) // 2, int(BH / 2 - L.height / 2 + bob)))
    Hs = horse.resize((int(horse.width * sc), int(horse.height * sc)), Image.LANCZOS)
    fr.alpha_composite(Hs, ((BW - Hs.width) // 2, int(BH / 2 - Hs.height / 2 + bob)))
    if al < 1: fr.putalpha(fr.split()[3].point(lambda v: int(v * al)))
    fr.save(f'{tmp}/{i:04d}.png', compress_level=1)
y = CY - BH // 2
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', V, '-framerate', str(FPS), '-i', f'{tmp}/%04d.png',
    '-filter_complex', f"[1:v]setpts=PTS+{t0}/TB[h];[0:v][h]overlay=0:{y}:eof_action=pass:enable='between(t,{t0},{t1})'[v]",
    '-map', '[v]', '-map', '0:a', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-c:a', 'copy', '-movflags', '+faststart', OUT], check=True)
P2 = dict(P); P2.setdefault('techniques', []); P2['techniques'] = list(P2['techniques']) + ['power_horse']
P2['power_horse'] = {'t0': t0, 't1': t1, 'cy': CY, 'h': H_PX}
json.dump(P2, open(OUT + '.plan.json', 'w'), ensure_ascii=False, indent=1)
print('말', t0, '~', t1, '초, 가운데 y', CY)
