import cv2, numpy as np, subprocess, glob
from PIL import Image, ImageDraw, ImageFont
from rembg import remove, new_session
W,H=360,640; FPS=30; T=2.4; T0=0.8; D=0.6
S='/home/claude/joy/work/f296/src2/'
def cover(p,z=1.0):
    im=cv2.imread(p); s=max(W/im.shape[1],H/im.shape[0])*z
    r=cv2.resize(im,(int(im.shape[1]*s)+1,int(im.shape[0]*s)+1),interpolation=cv2.INTER_AREA)
    y=(r.shape[0]-H)//2; x=(r.shape[1]-W)//2; return r[y:y+H,x:x+W]
A0=cover(S+'p07.png',1.0); B0=cover(S+'p01.png',1.0)
m=np.array(remove(Image.fromarray(cv2.cvtColor(B0,cv2.COLOR_BGR2RGB)),session=new_session('isnet-general-use'),only_mask=True))
M=cv2.GaussianBlur(m,(0,0),3).astype(np.float32)/255
def zoom(im,z):
    Mx=cv2.getRotationMatrix2D((W/2,H/2),0,z); return cv2.warpAffine(im,Mx,(W,H),borderMode=cv2.BORDER_REFLECT)
def ease(u): u=min(1,max(0,u)); return u*u*(3-2*u)
LUMB=cv2.cvtColor(B0,cv2.COLOR_BGR2GRAY).astype(np.float32)/255
def frame(kind,t):
    za=1.0+0.04*t; zb=1.0+0.04*max(0,t-T0)
    A=zoom(A0,za); B=zoom(B0,zb); u=(t-T0)/D
    if u<=0: return A
    if u>=1: return B
    e=ease(u)
    if kind==0: return cv2.addWeighted(A,1-u,B,u,0)
    if kind==1:
        A=zoom(A0,za*(1+0.18*e)); B=zoom(B0,1.12-0.12*e); return cv2.addWeighted(A,1-e,B,e,0)
    if kind==2:
        ra=1+int(22*e); rb=1+int(22*(1-e))
        return cv2.addWeighted(cv2.blur(A,(ra,ra)),1-e,cv2.blur(B,(rb,rb)),e,0)
    if kind==3:
        w=np.sin(np.pi*u); g=cv2.GaussianBlur(A if u<.5 else B,(0,0),18)
        base=A if u<.5 else B; out=cv2.addWeighted(base,1,g,0.9*w,0)
        return cv2.addWeighted(out,1-0.75*w,np.full_like(out,255),0.75*w,0)
    if kind==4:
        th=1-e*1.25; a=np.clip((LUMB-th)/0.25,0,1)[...,None]
        return (A*(1-a)+B*a).astype(np.uint8)
    if kind==5:
        mz=cv2.warpAffine(M,cv2.getRotationMatrix2D((W/2,H/2),0,zb),(W,H))
        ac=ease(u/0.5); ab=ease((u-0.4)/0.6); a=np.maximum(mz*ac,ab)[...,None]
        return (A*(1-a)+B*a).astype(np.uint8)
names=['① 지금 페이드','② 줌 페이드','③ 흐림 페이드','④ 빛 번짐 페이드','⑤ 밝은 곳부터','⑥ 차 먼저 페이드']
f=ImageFont.truetype(glob.glob('/usr/share/fonts/**/*Pretendard*Bold*',recursive=True)[0] if glob.glob('/usr/share/fonts/**/*Pretendard*Bold*',recursive=True) else glob.glob('/usr/share/fonts/**/*CJK*Bold*',recursive=True)[0],26)
p=subprocess.Popen(['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','bgr24','-s','1080x1280','-r','30','-i','-','-vf','loop=1:size=72:start=0','-c:v','libx264','-crf','20','-pix_fmt','yuv420p','fade_compare.mp4'],stdin=subprocess.PIPE)
for i in range(int(T*FPS)):
    t=i/FPS; G=np.zeros((1280,1080,3),np.uint8)
    for k in range(6):
        c=frame(k,t).copy(); im=Image.fromarray(cv2.cvtColor(c,cv2.COLOR_BGR2RGB)); d=ImageDraw.Draw(im)
        d.rounded_rectangle((10,10,16+d.textlength(names[k],font=f)+12,52),8,fill=(0,0,0)); d.text((22,14),names[k],font=f,fill=(255,255,255))
        G[(k//3)*H:(k//3)*H+H,(k%3)*W:(k%3)*W+W]=cv2.cvtColor(np.array(im),cv2.COLOR_RGB2BGR)
    p.stdin.write(G.tobytes())
p.stdin.close(); p.wait()
