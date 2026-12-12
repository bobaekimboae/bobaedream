from pathlib import Path
from PIL import Image, ImageFilter
import csv, math, subprocess
ROOT=Path(__file__).resolve().parents[3]
D=Path(__file__).resolve().parent
def render_shadow(subject, scale):
    # Elliptical feather before blur, using the peak layer opacity from manual 3.8.
    import numpy as np
    a=np.asarray(subject.getchannel('A')); ys,xs=np.nonzero(a>=12)
    w=xs.max()-xs.min()+1
    y,x=np.ogrid[:subject.height,:subject.width]
    radius=((x+0.5-256*scale)/(0.36*w))**2+((y+0.5-264*scale)/(5*scale))**2
    mask=Image.fromarray(np.rint(255*.12*np.clip(1-radius,0,1)).astype('uint8')).filter(ImageFilter.GaussianBlur(8*scale))
    shadow=Image.new('RGBA',subject.size,(18,24,28));shadow.putalpha(mask);shadow.alpha_composite(subject)
    return shadow
if __name__=='__main__':
    subprocess.run(['python',str(ROOT/'scripts/normalize-quickfilter-image.py'),'--manifest',str(D/'manifest.csv')],check=True)
    for r in csv.DictReader(open(D/'manifest.csv',encoding='utf-8-sig')):
        f=ROOT/r['output_file']; im=Image.open(f).convert('RGBA');render_shadow(im,1).save(f,optimize=True)
