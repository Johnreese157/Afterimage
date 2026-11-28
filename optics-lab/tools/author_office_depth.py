"""Author v4 teaching distances against the immutable workshop plate.

No picture is changed. Colour tests within hand-bounded foliage regions create
logical surface masks, not inferred metric depth. All distances below are authored.
Standard-library PNG reader supports this one registered RGB/RGBA, 8-bit master.
"""
from pathlib import Path
import json, hashlib, struct, zlib, math
ROOT=Path(__file__).resolve().parents[1]
art=json.loads((ROOT/'data/office-art.json').read_text(encoding='utf-8'))
master=(ROOT/art['asset']['file']).read_bytes()
assert hashlib.sha256(master).hexdigest()==art['asset']['sha256']

from png_rgb import read_rgb

W,H,C,RGB=read_rgb(master)
def rect(x,y,w,h): return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]]
def ellipse(x,y,rx,ry): return [[round(x+rx*math.cos(i*math.pi/32),3),round(y+ry*math.sin(i*math.pi/32),3)] for i in range(64)]
def stroke(points,width):
    polygons=[]
    for a,b in zip(points,points[1:]):
        dx,dy=b[0]-a[0],b[1]-a[1];n=math.hypot(dx,dy);x,y=-dy/n*width/2,dx/n*width/2
        polygons.append([[a[0]+x,a[1]+y],[b[0]+x,b[1]+y],[b[0]-x,b[1]-y],[a[0]-x,a[1]-y]])
    return polygons
def inside(x,y,poly):
    odd=False
    for a,b in zip(poly,poly[-1:]+poly[:-1]):
        if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]: odd=not odd
    return odd
def leaves(poly):
    spans=[]
    for y in range(max(0,int(min(p[1] for p in poly))),min(H,math.ceil(max(p[1] for p in poly)))):
        run=[];start=None
        lo=max(0,int(min(p[0] for p in poly)));hi=min(W,math.ceil(max(p[0] for p in poly)))
        for x in range(lo,hi+1):
            keep=False
            if x<hi and inside(x+.5,y+.5,poly):
                r,g,b=RGB[y][x*C:x*C+3]
                keep=g>=r*.93 and g>b*1.16 and max(r,g,b)-min(r,g,b)>13
            if keep and start is None: start=x
            if not keep and start is not None: run.extend([start,x]);start=None
        if run: spans.append([y,*run])
    return spans

layers=[]
def layer(id,distance,polygons=(),target=None,spans=None):
    item={'id':id,'distance':distance,'polygons':list(polygons)}
    if target: item['target']=target
    if spans is not None: item['spans']=spans
    layers.append(item);return item
def constant(z): return {'metres':z}
def plane(*samples): return {'inversePlane':list(samples)}
old={l['id']:l for l in art['layers']}
# A complete explicit base surface, then visible surfaces in back-to-front order.
layer('rear-wall',plane([250,100,9.8],[1100,100,10.2],[250,600,9.8]),[rect(0,0,W,H)])
layer('left-reveal',plane([0,0,3.5],[248,0,9.8],[0,600,3.5]),[rect(0,0,249,660)])
layer('floor',plane([0,600,9],[1000,600,9],[0,750,.95]),[rect(0,600,W,392)])
layer('window-frame',plane([0,0,3.6],[214,0,6],[0,420,3.6]),old['window']['polygons'])
panes=[[[0,0],[55,19],[55,117],[0,101]],[[68,23],[185,65],[185,143],[68,121]],
       [[0,116],[55,130],[55,224],[0,214]],[[68,134],[185,158],[185,242],[68,225]],
       [[0,229],[55,238],[55,337],[0,333]],[[68,240],[185,254],[185,340],[68,339]],
       [[0,350],[55,351],[55,393],[0,397]],[[68,353],[184,354],[184,393],[68,394]]]
layer('outside-window',constant(35),panes)
layer('window-sill',plane([0,409,3.1],[216,409,5.3],[0,439,2.8]),[[[0,406],[216,399],[216,430],[0,455]]])
layer('botanical-frame',constant(9.5),[[[297,50],[365,66],[366,256],[297,244]]])
layer('spectacles-frame',constant(9.5),[[[402,86],[561,79],[562,263],[405,271]]])
layer('clock',constant(9.5),old['clock']['polygons'],'clock')
layer('shelf-back',constant(7.25),old['shelf']['polygons'],'shelf')
layer('shelf-uprights',constant(6.85),[rect(1135,0,32,695),rect(1563,0,23,700)],'shelf')
for i,poly in enumerate([[[1164,105],[1586,78],[1586,105],[1164,129]],[[1164,229],[1586,210],[1586,238],[1164,256]],[[1164,362],[1586,349],[1586,377],[1164,390]]]):
    layer('shelf-edge-'+str(i),constant(6.9),[poly],'shelf')
# Book blocks include their small recesses as a common assigned surface.
for i,poly in enumerate([[[1173,20],[1453,0],[1455,94],[1174,112]],[[1172,147],[1277,145],[1279,225],[1172,232]],[[1439,128],[1553,119],[1552,208],[1439,215]],[[1174,270],[1301,264],[1299,354],[1174,365]],[[1415,264],[1548,260],[1548,346],[1415,352]]]):
    layer('books-'+str(i),constant(7),[poly],'shelf')
layer('shelf-box',constant(7),[rect(1300,174,103,45)],'shelf')
layer('shelf-pots',constant(6.95),[ellipse(1281,72,17,20),[[1275,188],[1318,185],[1310,221],[1282,223]],[[1508,439],[1550,438],[1545,477],[1517,477]]],'shelf')
layer('shelf-foliage',constant(6.8),target='shelf',spans=leaves([[1400,0],[1586,0],[1586,483],[1485,483],[1450,317],[1450,218]] )+leaves(rect(1254,148,78,43)))
# Plants are masked only within authored regions; holes keep the surface behind.
layer('left-tree',constant(2.4),spans=leaves([[306,204],[369,158],[414,187],[434,236],[492,254],[505,357],[448,425],[439,492],[385,529],[318,503],[280,433],[281,278]]))
layer('left-tree-stems',constant(2.4),stroke([[374,525],[375,411],[389,311],[385,224]],4)+stroke([[374,461],[338,385],[321,298]],3)+stroke([[378,448],[421,379],[457,317]],3))
layer('left-tree-pot',constant(2.3),[[[336,523],[352,516],[410,515],[434,523],[428,563],[342,574]]])
layer('sill-foliage',constant(3.25),spans=leaves(rect(0,202,205,195)))
layer('sill-flowers',constant(3.25),[ellipse(115,295,8,10),ellipse(132,306,9,8),ellipse(169,293,8,10),ellipse(184,324,9,8),ellipse(83,329,7,9)])
layer('sill-pots-books',constant(3.2),[[[0,356],[29,360],[25,417],[0,419]],[[139,357],[186,357],[183,394],[146,404]],rect(29,377,93,34)])
# Tightening the old bench outline fixes the background strip over its tabletop.
layer('bench-front',constant(4),[[[454,412],[963,410],[964,431],[957,431],[960,636],[945,638],[944,431],[700,431],[699,628],[683,638],[487,634],[477,625],[476,431],[454,427]]],'bench')
layer('bench-top',plane([454,411,4],[940,411,4],[700,388,4.5]),[[[454,411],[802,387],[1129,395],[1134,411],[963,414]]],'bench')
layer('bench-lamp',constant(4.15),[old['bench']['polygons'][1]],'bench')
layer('microscope',constant(4.1),[old['bench']['polygons'][2]],'bench')
layer('tool-rack',constant(4.25),old['bench']['polygons'][3:13],'bench')
layer('spectacle-rack',constant(4.4),old['bench']['polygons'][13:17],'bench')
for x in [1015,1037,1059,1080]:
    layer('hanging-glasses-'+str(x),constant(4.4),[ellipse(x,270,5,12),ellipse(x,304,5,14)],'bench')
layer('bench-bottles',constant(4.2),old['bench']['polygons'][17:22]+[rect(569,356,17,45),rect(835,359,16,32),rect(970,340,25,51),rect(996,349,24,44)],'bench')
layer('bench-vase',constant(4.3),[[[918,341],[951,339],[963,356],[961,389],[917,390],[909,364]]],'bench')
layer('bench-flowers',constant(4.3),target='bench',spans=leaves([[882,254],[948,243],[988,267],[986,324],[950,350],[903,343]]))
layer('bench-glasses',constant(3.95),[ellipse(769,399,17,7),ellipse(799,400,16,7),ellipse(842,400,18,7),rect(680,397,42,9)],'bench')
layer('bench-dish',constant(3.95),[ellipse(931,404,28,7)],'bench')
layer('stool-seat',plane([764,481,3.2],[892,481,3.2],[764,500,3]),[ellipse(829,485,66,17)])
layer('stool-frame',constant(3.1),old['stool']['polygons'][1:]+stroke([[827,599],[830,660]],7)+stroke([[823,600],[802,638]],6)+stroke([[832,600],[858,641]],6))
# Separate back, rails, legs and seat; the open gaps do not become chair pixels.
layer('chair-back',constant(1.95),[[[0,450],[132,437],[158,444],[151,518],[57,546],[23,531],[19,476],[0,470]]])
layer('chair-rails',constant(1.8),stroke([[0,446],[46,436],[126,435],[175,448],[184,463]],12)+stroke([[180,461],[177,533]],8)+stroke([[3,467],[43,485],[58,628]],12))
layer('chair-seat',plane([23,538,1.7],[210,538,1.7],[23,566,1.55]),[[[20,540],[177,516],[210,526],[216,548],[195,561],[52,581],[36,569]]])
layer('chair-legs',constant(1.75),stroke([[188,558],[177,653]],9)+stroke([[61,577],[79,680]],11))
layer('low-plant',constant(1.9),spans=leaves(rect(207,472,72,91)))
layer('label',constant(1.5),old['label']['polygons'],'label')
# Foreground tabletop is a plane in inverse distance, rather than a flat sticker.
layer('desk-top',plane([0,731,.95],[1586,731,.95],[0,943,.43]),[[[0,696],[108,681],[631,730],[1586,741],[1586,942],[0,943]]])
layer('desk-front',constant(.43),[rect(0,943,W,49)])
layer('screen',constant(.7),[old['screen']['polygons'][0]],'screen')
layer('screen-neck',constant(.72),[old['screen']['polygons'][1]],'screen')
layer('screen-foot',plane([1083,785,.8],[1370,785,.8],[1083,837,.66]),[old['screen']['polygons'][2]],'screen')
layer('right-plant',constant(.82),spans=leaves([[1506,601],[1586,580],[1586,786],[1515,781],[1508,746]]))
layer('right-pot',constant(.78),[[[1537,746],[1586,731],[1586,803],[1547,801]]])
layer('right-box',constant(.65),[[[1512,789],[1586,775],[1586,875],[1509,857]]])
layer('brush-pot',constant(.5),[[[0,701],[61,692],[62,778],[48,798],[0,799]]])
for a,b in [([3,703],[3,606]),([12,702],[23,605]),([23,699],[37,622]),([37,699],[60,630]),([51,699],[70,661])]:
    layer('brush-'+str(a[0]),constant(.5),stroke([a,b],5)+[ellipse(b[0],b[1],4,8)])
layer('foreground-tray',constant(.47),[ellipse(30,798,41,20)])
layer('reading',constant(.3),old['reading']['polygons'],'reading')
layer('cloth',plane([0,847,.49],[291,847,.49],[0,918,.4]),[[[0,886],[56,858],[91,866],[114,842],[173,841],[213,853],[251,841],[279,851],[294,865],[280,882],[240,899],[146,920],[45,910],[0,905]]])
layer('pencil',plane([315,876,.47],[540,836,.55]),[[[311,868],[535,830],[545,834],[533,840],[315,880]]])

data={'version':'4.0','assetSha256':art['asset']['sha256'],'width':art['width'],'height':art['height'],
 'logicalWidth':art['logicalWidth'],'logicalHeight':art['logicalHeight'],'cropTop':art['cropTop'],
 'limitsM':[.2,1000],'layers':layers,
 'provenance':'Hand-authored surfaces and metric teaching distances. Bounded colour masks identify foliage, never estimate its distance.',
 'limitations':['Illustrative depth layout, not a measured reconstruction.','Leaves use bounded colour masks; fine stems, translucent edges and hidden surfaces remain approximate.','Single-image depth filtering cannot reveal hidden surfaces.']}
out=ROOT/'data/office-depth.json';out.write_text(json.dumps(data,ensure_ascii=True,separators=(',',':')),encoding='utf-8')
print(json.dumps({'file':str(out),'bytes':out.stat().st_size,'surfaces':len(layers),'foliageRuns':sum(sum((len(row)-1)//2 for row in l.get('spans',[])) for l in layers)}))
