# 비교용(2026-12-21 사용자: 인트로 말 아님 → 마력 자막 밑 말 = photo_listing/power_horse.py). 출고에 쓰지 않음
# 2026-12-21 부의장: 인트로 앞 1.6초 말 등장 비트(크롬 말 1장 + N마력 카운트업 + 흰 섬광). 사용: 작업 폴더에 horse.png 두고 실행 → beat2.mp4. 말 그림=일레븐랩스 Seedream 5.5 생성(페라리 엠블럼 아님)
import cv2, numpy as np, subprocess
from PIL import Image, ImageDraw, ImageFont, ImageFilter
W,H,FPS=1080,1920,30; T=1.6; N=int(T*FPS)
im=cv2.imread('horse.png'); s=max(W/im.shape[1],H/im.shape[0])*1.02
im=cv2.resize(im,(int(im.shape[1]*s),int(im.shape[0]*s)),interpolation=cv2.INTER_AREA)
y0=(im.shape[0]-H)//2+60; x0=(im.shape[1]-W)//2; base=np.zeros((H,W,3),np.uint8)
crop=im[max(0,y0):y0+H,x0:x0+W]; base[:crop.shape[0]]=crop
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
vig=np.clip(((yy-H*0.55)/(H*0.45)),0,1)**1.5*0.85  # 아래 어둡게(숫자 자리)
FN=ImageFont.truetype('/usr/share/fonts/opentype/inter/InterDisplay-BlackItalic.otf',300)
FK=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc',120,index=1)
def num_layer(v,sc):
    L=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(L)
    t=f'{v}'; bw=d.textlength(t,font=FN); kw=d.textlength('마력',font=FK); tot=bw+24+kw; x=(W-tot)/2; y=1440
    d.text((x,y),t,font=FN,fill=(255,255,255,255)); d.text((x+bw+24,y+150),'마력',font=FK,fill=(245,242,0,255))
    g=L.filter(ImageFilter.GaussianBlur(22)); out=Image.alpha_composite(g,L)
    if sc!=1: out=out.resize((int(W*sc),int(H*sc)),Image.BICUBIC); c=Image.new('RGBA',(W,H)); c.paste(out,((W-out.width)//2,(H-out.height)//2+int(140*(1-sc)))); out=c
    a=np.array(out); return a[...,:3][...,::-1].astype(np.float32), a[...,3:].astype(np.float32)/255
ease=lambda x:1-(1-min(1,max(0,x)))**3
p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-c:v','libx264','-preset','veryfast','-crf','17','-pix_fmt','yuv420p','beat2.mp4'],stdin=subprocess.PIPE)
for i in range(N):
    tt=i/FPS
    e=ease(tt/0.75); z=1.38-0.38*e
    if tt>1.32: z*=1+((tt-1.32)/0.28)**2*0.9   # 끝: 말 속으로 돌진
    sh=(np.sin(i*7.3)*18*max(0,1-(tt-0.45)/0.25) if 0.45<=tt<0.7 else 0)
    M=cv2.getRotationMatrix2D((W*0.42,H*0.42),-7*(1-e),z); M[0,2]+=sh; M[1,2]+=sh*0.6
    f=cv2.warpAffine(base,M,(W,H)).astype(np.float32)
    f*=min(1,max(0,(tt-0.06)/0.22))
    c=-700+2600*min(1,max(0,(tt-0.15)/0.7)); band=np.exp(-((xx+yy*0.5-c)/80)**2)*0.6*(0.15<tt<0.9)
    f+=band[...,None]*255
    f*=(1-vig[...,None]*ease((tt-0.35)/0.3))
    if tt>=0.45:
        k=ease((tt-0.45)/0.5); v=int(round(830*k)); sc=1.25-0.25*ease((tt-0.45)/0.18)
        rgb,a=num_layer(v,sc); fade=1-max(0,(tt-1.3)/0.15); a=a*min(1,fade)
        f=f*(1-a)+rgb*a
    if 0.45<=tt<0.52: f=f*0.6+255*0.4
    if tt>1.45: k=(tt-1.45)/0.15; f=f*(1-k)+255*k
    p.stdin.write(np.clip(f,0,255).astype(np.uint8).tobytes())
p.stdin.close(); p.wait()
