import json, os, re, sys, difflib
sys.path.insert(0, '/home/claude/bobaedream/scripts/shortform/photo_listing')
from sag_auto import _norm
car = os.path.abspath('car')
S = json.load(open(f'{car}/script.json')); W = json.load(open(f'{car}/voice_a_words.json'))
wchars, wid = [], []
for i, w in enumerate(W):
    for ch in _norm(w[2]): wchars.append(ch); wid.append(i)
schars, sid = [], []
for k, s in enumerate(S):
    for ch in _norm(s['text']): schars.append(ch); sid.append(k)
sm = difflib.SequenceMatcher(None, ''.join(schars), ''.join(wchars), autojunk=False)
first, s2w = {}, {}
for a, b, n in sm.get_matching_blocks():
    for j in range(n):
        k, i = sid[a+j], wid[b+j]; first[k] = min(first.get(k, 10**9), i); s2w[a+j] = i
starts = []; prev = -1
for k in range(len(S)):
    st = first.get(k)
    assert st is not None and st > prev, (k, S[k]['text']); starts.append(st); prev = st
starts.append(len(W))
MARKS = {'6,400km':'🛣️','일체형 리어 윙':'💨','640마력':'🐎','0→100 2.9초':'⏱️','7단 듀얼클러치':'⚙️','버킷 시트':'💺','후방 카메라':'📷','앞 트렁크':'🧳','빨간 캘리퍼':'🛞','상단 배기':'💨','가격 문의':'🏷️'}
TRANS = [None,'whip_l','whip_r','zoom',None,'whip_l','zoom',None,'whip_r',None,'whip_l',None,'flash','blur']
cuts = []
for k, s in enumerate(S):
    a, b = starts[k], starts[k+1]; ids = range(a, b)
    caps, pos, last = [], 0, a
    base = sum(len(_norm(S[j]['text'])) for j in range(k))
    for tok in s['text'].split():
        t = tok.rstrip('.,!'); n = len(_norm(tok))
        hit = [s2w[base+pos+q] for q in range(n) if base+pos+q in s2w]
        i = min(max(max(last, min(hit)) if hit else last, a), b-1)
        if t: caps.append((t.replace('이조이모터스로', 'e-조이모터스로').replace('2018년식', '2018'), i))
        pos += n; last = i
    if len(caps) > 3: caps.insert((len(caps)+1)//2, '|')
    chip = None
    if s.get('chip'):
        key = _norm(s['chip'].replace('0→100 ', '').split()[0])[:3]
        ci = next((i for i in ids if key and key in _norm(W[i][2])), a)
        chip = (s['chip'], ci)
    kb = (.5, .5, 1.0, 1.08, .5) if k % 2 == 0 else (.5, .5, 1.08, 1.0, .5)
    cuts.append((s['p'], s['label'], a, caps, chip, TRANS[k], kb))
whoosh = [i for i, c in enumerate(cuts) if i and c[5] in ('zoom', 'whip_l', 'flash')]
cfg = f'''# 람보르기니 우라칸 퍼포만테 · 조이모터스 · 사진판(ED-PHOTO) · 클로드 의장 2026-12-21
# 사실 출처: 조이모터스 매물 상세(2018 · 6,400km · 가솔린 · 블랙 · 가격문의) + 람보르기니 공식 보도자료 2017-03-07(5.2 V10 · 640hp · 600Nm · 2.9s · 7단 LDF · AWD · 포르지드 컴포지트 리어 윙·실내)
OUT = 'bobae_be_joy_huracan_r01.mp4'
SPEED = 1.1
HOOK = ('람보르기니', 'Huracan Performante', '2018 · 6,400km · 가솔린')
HOOK_HIDE_CAPS = False
HOOK_DROP = True
CAPS_ALWAYS = True
CAPS_UNDER_PHOTO = True
CHIP_Y = 470
FIT = {sorted(set(c[0] for c in cuts))!r}
WHOOSH_AT = {whoosh!r}
SFX_RICH = True
AUTO_VISUALS = False
AUTO_ZOOM = True
PUNCH = 0.06
BEAT_SNAP = True
LISTING_OPTIONS = {{}}
DEALER_LOGO = None
DEALER_CHIP = 'e-조이모터스'
DEALER_CHIP_LINES = ['e-조이모터스', 'SK V1 모터스']
DEALER_FOOTER = True
DEALER_FOOTER_STYLE = 'text'
MARKS = {MARKS!r}
FACT_SOURCES = {{'trunk': 'photo p14', 'cluster': 'photo p06·p07', 'camera': 'photo p07', 'engine': 'lamborghini press 2017-03-07', 'torque': 'lamborghini press 2017-03-07', 'seat': 'photo p09', 'wheel': 'photo p15'}}
B = '|'
CUTS = [
'''
for c in cuts: cfg += f'    {c!r},\n'
cfg += ']\n'
open(f'{car}/cfg.py', 'w').write(cfg)
for c in cuts: print(c[0], c[1], c[4], ' '.join(x if x == '|' else x[0] for x in c[3]))
