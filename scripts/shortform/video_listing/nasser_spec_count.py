"""나세르 300편 4,002컷 원장(구글 시트 14YNMKiPt5d-z4GoOwpwdr4A_Js7F4-cxYjbvgeKNgZY 01 탭)에서 제원 항목별 등장 영상 수를 셈.
쓰는 법: A1:U4005와 AH1:AO4005를 values JSON으로 받아 두 경로를 인자로 준다."""
import json,glob,re,collections as c,sys
A=json.load(open(sys.argv[1]))['values'];B=json.load(open(sys.argv[2]))['values']
print(A[1][:3]); h=[i for i,r in enumerate(A) if r and r[0]=='영상 순번'][0]
R=[]
for a,b in zip(A[h+1:],B[h+1:]):
    a=a+['']*(21-len(a)); b=b+['']*(8-len(b))
    if a[1]: R.append(a+b)
V=c.defaultdict(list)
for r in R: V[r[1]].append(r)
print('컷',len(R),'영상',len(V)); print(c.Counter(r[8] for r in R).most_common(20))
f=lambda x:float(x) if re.match(r'^[\d.]+$',x or '') else 0
I={'마력':r'마력|\bHP\b|\d ?ps\b','토크':r'토크|뉴턴|\bN\.?m\b','배기량·엔진':r'배기량|\d ?cc\b|\d(\.\d)? ?리터 ?(V\d|엔진|터보)|[VWI]\d{1,2}\b|기통','제로백·가속':r'제로백|0 ?[-→~–] ?100|가속|최고 ?속도|km/h|시속',
'휠·타이어 크기':r'(휠|림|타이어|알로이).{0,18}\d{2} ?(인치|"|″|”)|\d{2} ?(인치|"|″|”).{0,14}(휠|림|타이어|알로이)|\d{3}/\d{2}','트렁크 용량':r'(트렁크|적재|화물).{0,25}\d{2,4}(\.\d+)? ?(리터|L\b|ℓ)|\d{3,4} ?(리터|L\b|ℓ).{0,15}(트렁크|적재|공간)|(트렁크|적재).{0,20}[백천].{0,6}리터',
'차체 크기':r'전장|전폭|전고|축거|휠베이스|차체 (크기|길이)|지상고|길이 ?\d|(\d+(\.\d+)?) ?(m|미터|cm|mm|센티)\b.{0,8}(길이|높이|폭)','화면 크기':r'(화면|스크린|디스플레이|계기판|클러스터).{0,15}\d{1,2}(\.\d+)? ?(인치|"|″)|\d{1,2}(\.\d+)? ?(인치|"|″).{0,15}(화면|스크린|디스플레이|계기판|클러스터)','주행거리(전기·주유)':r'(1회|주행거리|주행 가능).{0,12}\d+ ?km'}
car=[v for v in V if sum(r[8] in('옵션','기능','제원·사양') or '옵션' in r[8] or '기능' in r[8] for r in V[v])>=3]
print('기능·옵션·제원 컷 3개 이상 영상',len(car))
for k,p in I.items():
    cuts=[r for r in R if re.search(p,' '.join((r[12],r[20],r[25])),re.I)]
    vs={r[1] for r in cuts}; pos=[]; 
    for r in cuts:
        e=max(f(x[6]) for x in V[r[1]]); pos.append(f(r[5])/e if e else 0)
    d=sorted(f(r[7]) for r in cuts); pos.sort()
    print(f"{k}|컷 {len(cuts)}|영상 {len(vs)} {len(vs)/len(V):.0%}|차량영상 {len(vs&set(car))/len(car):.0%}|컷 중앙 {d[len(d)//2]:.1f}s|위치 {pos[len(pos)//2]:.2f}")
    for r in cuts[::max(1,len(cuts)//5)][:5]: print('    ',r[1],r[4],r[5],r[12][:60],'/',r[20][:90],'/',r[25][:50])
print('=====')
num=r'(\d[\d,.]*)'
P={'마력':r'\d[\d,]* ?(마력|HP\b|ps\b)','토크':r'(토크|\d ?(Nm|뉴턴))','배기량(cc·리터 숫자)':r'\d ?cc\b|\d\.\d ?(L|리터)\b ?(V\d|가솔린|엔진|터보|디젤)','휠 인치':I['휠·타이어 크기'],'휠·타이어·브레이크(숫자 없어도)':r'휠|타이어|림\b|캘리퍼|브레이크','트렁크 용량(숫자)':I['트렁크 용량'],'트렁크(숫자 없어도)':r'트렁크|적재','차체 크기(숫자)':r'(전장|전폭|전고|축거|휠베이스|지상고|차체 ?길이)[^/]{0,14}\d|\d[\d,.]* ?(mm|cm|m|미터|센티)[^/]{0,8}(전장|전폭|전고|축거|휠베이스|지상고|차체)'}
S=set(car); G={}
for k,p in P.items():
    cs=[r for r in R if r[1] in S and re.search(p,' '.join((r[12],r[20],r[25])),re.I)]
    G[k]={r[1] for r in cs}; pos=sorted(f(r[5])/max(f(x[6]) for x in V[r[1]]) for r in cs)
    n=len(pos); print(f"{k}|컷 {len(cs)}|{len(G[k])}편 {len(G[k])/len(S):.0%}|앞1/3 {sum(x<.33 for x in pos)/n:.0%} 가운데 {sum(.33<=x<.67 for x in pos)/n:.0%} 뒤 {sum(x>=.67 for x in pos)/n:.0%}")
core=['마력','토크','배기량(cc·리터 숫자)','휠 인치','트렁크 용량(숫자)','차체 크기(숫자)']
c5=c.Counter(sum(v in G[k] for k in core) for v in S); print('차량영상별 제원 종류 수',sorted(c5.items()),'하나 이상',1-c5[0]/len(S))
print('마력 있는 영상 중 토크',len(G['마력']&G['토크'])/len(G['마력']))
ty=c.Counter()
for r in R:
    if r[1] in S: ty[r[8]]+=f(r[7])
t=sum(ty.values());print({k:f'{v/t:.0%}' for k,v in ty.most_common()})
for k in ['차체 크기(숫자)','트렁크 용량(숫자)','휠 인치','토크']:
    print('##',k)
    for r in [r for r in R if r[1] in S and re.search(P[k],' '.join((r[12],r[20],r[25])),re.I)][3::9][:12]: print(' ',r[2],'|',r[20],'|',r[13],'|',r[19][:30])
