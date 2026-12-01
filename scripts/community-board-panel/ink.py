import numpy as np,sys
from PIL import Image
S=2.8125
def rows(a,x0,x1,y0,y1,SB,thr=140):
    x0,x1,y0,y1=[int(round(v*S)) for v in (x0,x1,y0,y1)]; y0+=SB; y1+=SB
    g=a[y0:y1,x0:x1].sum(2)/3; m=g<thr
    ys=np.where(m.any(1))[0]; xs=np.where(m.any(0))[0]
    if not len(ys): return None
    return (round((y0+ys[0]-SB)/S,1),round((y0+ys[-1]+1-SB)/S,1),round((ys[-1]-ys[0]+1)/S,1),round((x0+xs[0])/S,1),round((x0+xs[-1]+1)/S,1))
def measure(f,SB):
    a=np.asarray(Image.open(f).convert('RGB')).astype(int)
    return {
     'title ink (top,bot,h,x0,x1)':rows(a,14,200,6,46,SB),
     'close icon':rows(a,330,372,6,46,SB),
     'label ink':rows(a,14,110,56,92,SB),
     'actions ink':rows(a,200,372,56,92,SB),
     'chip1 text':rows(a,24,90,104,138,SB),
     'chip4 text':rows(a,294,360,104,138,SB),
    }
T=measure(sys.argv[2],121); O=measure(sys.argv[1],0)
for k in T: print(f'{k:30s} T {T[k]}  O {O[k]}')


