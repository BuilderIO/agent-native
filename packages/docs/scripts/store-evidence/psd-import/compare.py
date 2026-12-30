"""Run from this evidence directory after opening samples and exporting PNGs."""
import hashlib, json
from pathlib import Path
import numpy as np
from PIL import Image
sources=json.loads(Path("sources.json").read_text())
diffdir=Path('diff');diffdir.mkdir(exist_ok=True)
def pixels(png):
    with Image.open(png) as image:
        return np.asarray(image.convert('RGBA'),dtype=np.int32)
def composite(arr,base):
    return (arr[:,:,:3]*arr[:,:,3:]+base*(255-arr[:,:,3:])+127)//255
for sample in sources:
    name=sample["id"]
    assert hashlib.sha256(Path("input",name+".psd").read_bytes()).hexdigest()==sample['sha256']
    a=pixels('web/'+name+'.png')
    assert a.shape[:2] == (sample['height'],sample['width'])
    sample['photocraftExported']=True
    if sample['depth']!=8:continue
    b=pixels('adobe/'+name+'.png')
    if a.shape!=b.shape:
        print(name,'size mismatch',a.shape,b.shape)
        continue
    deltas=np.maximum(*[np.abs(composite(a,k)-composite(b,k)) for k in (0,255)])
    peak=deltas.max(axis=2)
    n=int(peak.size)
    value=int((peak>8).sum())
    sample.update(pixelCount=n,changedPixels=int((peak>0).sum()),over8=value,over8Percent=round(100*value/n,4),maxDelta=int(peak.max()))
    heat=np.where((peak>8)[:,:,None],[255,99,82],[20,24,37]).astype(np.uint8)
    Image.fromarray(heat).save(diffdir/(name+'.png'))
    print(name,sample['changedPixels'],sample['maxDelta'],sample['over8Percent'])
Path('metrics.json').write_text(json.dumps(sources,indent=2)+'\n')
