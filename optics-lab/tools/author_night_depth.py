"""Author bounded foliage masks and visible-surface distances; no image edits.

RGB thresholds only identify leaves inside manually selected regions. They do
not infer distance. Fine twigs, transparent edges and hidden geometry remain
approximate. The registered PNG and its SHA-256 are required inputs.
"""
from pathlib import Path
import hashlib, json
ROOT=Path(__file__).resolve().parents[1]
data=json.loads((ROOT/'data/night-road.json').read_text(encoding='utf-8'))
raw=(ROOT/data['asset']['file']).read_bytes()
assert hashlib.sha256(raw).hexdigest()==data['asset']['sha256']
from png_rgb import read_rgb
W,H,C,rows=read_rgb(raw)
print(json.dumps({'nativeWidth':W,'nativeHeight':H}))
regions=[
    ('right-tree',10,[1290,0,1586,480]),
    ('middle-tree',24,[980,120,1220,460]),
    ('left-tree',12,[180,210,470,570]),
    ('left-middle-tree',28,[450,280,640,540]),
    ('right-shrub',8,[1315,425,1510,540]),
]
layers=[]
for name,metres,(x0,y0,x1,y1) in regions:
    x0,x1=round(x0*W/1586),round(x1*W/1586)
    y0,y1=round(y0*H/992),round(y1*H/992)
    runs=[]
    for y in range(y0,y1):
        row=[];start=None
        for x in range(x0,x1+1):
            keep=False
            if x<x1:
                r,g,b=rows[y][x*C:x*C+3]
                keep=g>b*1.7 and g>r*.56 and r<g*1.8 and max(r,g,b)-min(r,g,b)>16
            if keep and start is None:start=x
            if not keep and start is not None:row.extend([start,x]);start=None
        if row:runs.append([y,*row])
    layers.append({'id':name,'distanceM':metres,'spans':runs})
out={'schema':1,'version':'1.0','assetSha256':data['asset']['sha256'],'width':W,'height':H,'provenance':'Authored visible-surface distances. Colour masks are bounded selections, not depth estimation.','layers':layers}
(ROOT/'data/night-depth.json').write_text(json.dumps(out,separators=(',',':')),encoding='utf-8')
print(json.dumps({'surfaces':len(layers),'runs':sum(sum((len(r)-1)//2 for r in l['spans']) for l in layers)}))
