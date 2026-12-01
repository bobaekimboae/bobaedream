import subprocess,sys,json,numpy as np
from PIL import Image
def load(path,scale=4):
    # returns pts list, gray frames downscaled
    pr=subprocess.run(['ffprobe','-v','error','-select_streams','v:0','-show_entries','frame=pts_time','-of','csv=p=0',path],capture_output=True,text=True)
    pts=[float(x.split(',')[0]) for x in pr.stdout.split() if x.strip(',')]
    w,h=1080//scale,2400//scale
    raw=subprocess.run(['ffmpeg','-v','error','-i',path,'-fps_mode','passthrough','-vf',f'scale={w}:{h}','-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout
    fr=np.frombuffer(raw,np.uint8).reshape(-1,h,w,3)
    return pts[:len(fr)],fr
if __name__=='__main__':
    for p in sys.argv[1:]:
        pts,fr=load(p)
        d=[0]+[float(np.abs(fr[i].astype(int)-fr[i-1].astype(int)).mean()) for i in range(1,len(fr))]
        ch=[i for i,x in enumerate(d) if x>0.15]
        dt=np.diff(pts)
        print(p,'frames',len(fr),'dur',round(pts[-1],2),'median dt ms',round(float(np.median(dt))*1000,1),'min dt',round(float(dt.min())*1000,1))
        if ch: print('  change frames',ch[0],'..',ch[-1],'t',round(pts[ch[0]],3),round(pts[ch[-1]],3),'span ms',round((pts[ch[-1]]-pts[ch[0]])*1000))
