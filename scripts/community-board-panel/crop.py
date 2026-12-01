import subprocess,numpy as np
def pts_of(path):
    pr=subprocess.run(['ffprobe','-v','error','-select_streams','v:0','-show_entries','frame=pts_time','-of','csv=p=0',path],capture_output=True,text=True)
    return [float(x.split(',')[0]) for x in pr.stdout.split() if x.strip(',')]
def crop(path,x,y,w,h):
    raw=subprocess.run(['ffmpeg','-v','error','-i',path,'-fps_mode','passthrough','-vf',f'crop={w}:{h}:{x}:{y},format=gray','-f','rawvideo','-pix_fmt','gray','-'],capture_output=True).stdout
    return np.frombuffer(raw,np.uint8).reshape(-1,h,w)
