import json, os, re, sys, difflib
# 2026-12-21 부의장: 서울오토갤러리(sag_auto) 밖 딜러 매물용 cfg 생성기. 사용: python3 dealer_cfg.py <키>  (작업 폴더에 cars.json · <키>/script.json · voice_a_words.json)
def _norm(s): return re.sub(r'[^0-9a-z가-힣]', '', s.lower())
ICON={'km':'🛣️','등록':'🗓️','마력':'🏁','제로백':'🏁','브레이크':'🛑','캘리퍼':'🛑','시트':'💺','PPF':'🛡️','오디오':'🔊','카메라':'📷','선루프':'☀️','신차가':'💰','만원':'💰','한정':'⭐','배지':'⭐','패키지':'⭐','L':'🧳','디스플레이':'🖥️','버튼':'🎛️','헤드라이너':'✨','보관함':'🥂','/':'🎨'}
EXT={'정면','옆모습','뒷모습'}
car=sys.argv[1]; S=json.load(open(f'{car}/script.json')); W=json.load(open(f'{car}/voice_a_words.json'))
cars=json.load(open('cars.json')); brand,model,fact=cars[car][:3]
wc,wi=[],[]
for i,w in enumerate(W):
    for ch in _norm(w[2]): wc.append(ch); wi.append(i)
sc,si=[],[]
for k,s in enumerate(S):
    for ch in _norm(s['text']): sc.append(ch); si.append(k)
sm=difflib.SequenceMatcher(None,''.join(sc),''.join(wc),autojunk=False)
first,s2w={},{}
for a,b,n in sm.get_matching_blocks():
    for j in range(n):
        k,i=si[a+j],wi[b+j]; first[k]=min(first.get(k,1e9),i); s2w[a+j]=i
starts=[]; prev=-1
for k in range(len(S)):
    st=first.get(k)
    if st is None or st<=prev: sys.exit(f'문장 {k} 못 찾음 {S[k]["text"]}')
    starts.append(int(st)); prev=st
starts.append(len(W))
cuts=[]; marks={}; trs=['whip_l','whip_r','push_up','zoom']
for k,s in enumerate(S):
    a,b=starts[k],starts[k+1]; base=sum(len(_norm(S[j]['text'])) for j in range(k)); pos=0; last=a; caps=[]
    for t in s['text'].split():
        n=len(_norm(t)); hit=[s2w[base+pos+q] for q in range(n) if base+pos+q in s2w]
        i=max(last,min(hit)) if hit else last; i=min(max(i,a),b-1); tt=t.rstrip('.,!')
        if tt: caps.append((tt,i))
        pos+=n; last=i
    # 연월 붙이기: 2022년 9월 → 22년09월
    out=[]; j=0
    while j<len(caps):
        m=re.fullmatch(r'(\d{4})년',caps[j][0])
        if m and j+1<len(caps) and re.fullmatch(r'\d{1,2}월',caps[j+1][0]):
            out.append((f"{m.group(1)[2:]}년{int(caps[j+1][0][:-1]):02d}월",caps[j][1])); j+=2; continue
        out.append(caps[j]); j+=1
    caps=out
    if len(caps)>3: caps.insert((len(caps)+1)//2,'|')
    chip=None
    if s.get('chip'):
        key=_norm(s['chip'])[:3]
        ci=next((i for i in range(a,b) if key and key in _norm(W[i][2])),a)
        chip=(s['chip'],ci); marks[s['chip']]=next((v for kk,v in ICON.items() if kk in s['chip']),'✅')
    tr=None if k==0 else ('flash' if k==len(S)-1 else trs[k%4])
    kb=(.5,.5,1.0,1.08,.5) if k%2==0 else (.5,.5,1.08,1.0,.5)
    cuts.append((s['p'],s['label'],a,caps,chip,tr,kb))
fit=sorted({s['p'] for s in S if s['label'] in EXT})
cfg=f'''# 2026-12-21 부의장(클로드 마스터 2) — e-조이모터스 신규 매물 사진판 · 사실 출처: 조이모터스 공개 매물 상세(조이모터스.com) + 사진 + 제조사 공식 제원
OUT = 'bobae_be_joy_{car}.mp4'
SPEED = 1.0
HOOK = ({brand!r}, {model!r}, {fact!r})
HOOK_HIDE_CAPS = False
HOOK_DROP = True
CAPS_ALWAYS = True
CAPS_UNDER_PHOTO = True
CHIP_Y = 470
FIT = {fit!r}
WHOOSH_AT = [3, 7]
SFX_RICH = True
AUTO_VISUALS = False
AUTO_ZOOM = True
PUNCH = 0.06
BEAT_SNAP = True
DEALER_LOGO = None
DEALER_CHIP = 'SK V1 모터스'
DEALER_CHIP_LINES = ['SK V1 모터스', 'e-조이모터스']
DEALER_FOOTER = True
DEALER_FOOTER_STYLE = 'text'
MARKS = {marks!r}
INTRO_CLIP = 'intro.mp4'
INTRO_HERO_AT = 0.9
PHOTO_DOWN = 300
B = '|'
CUTS = [
'''+''.join(f'    {c!r},\n' for c in cuts)+']\n'
open(f'{car}/cfg.py','w').write(cfg)
t2=W[starts[1]][0]
json.dump({'first_sentence_end':t2},open(f'{car}/intro_len.json','w'))
print(car,'cuts',len(cuts),'sent2 start',t2, 'total',W[-1][1])
