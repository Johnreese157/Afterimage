"""Generate a minimal original prism icon for the Windows executable resource."""
import pathlib, struct

def generate():
    size=32
    pixels=bytearray()
    segments=[(16,4,4,27),(4,27,28,27),(28,27,16,4),(16,4,16,20),(16,20,4,27),(16,20,28,27)]
    for y in reversed(range(size)):
        for x in range(size):
            distance=100
            for ax,ay,bx,by in segments:
                dx,dy=bx-ax,by-ay
                t=max(0,min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)))
                distance=min(distance,((x-ax-t*dx)**2+(y-ay-t*dy)**2)**0.5)
            r,g,b=(239,192,128) if distance<0.8 else (25,25,23)
            pixels.extend((b,g,r,255))
    dib=struct.pack('<IIIHHIIIIII',40,size,size*2,1,32,0,len(pixels),0,0,0,0)+pixels+bytes(size*4)
    icon=struct.pack('<HHH',0,1,1)+struct.pack('<BBBBHHII',size,size,0,0,1,32,len(dib),22)+dib
    target=pathlib.Path(__file__).parent/'src-tauri/icons/icon.ico'
    target.parent.mkdir(exist_ok=True)
    target.write_bytes(icon)

if __name__=='__main__': generate()
