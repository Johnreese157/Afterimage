"""Bounded source PNG reader shared by the two depth-authoring tools."""
import struct, zlib

def read_rgb(png):
    assert png[:8]==b'\x89PNG\r\n\x1a\n'
    pos=8;data=bytearray()
    while pos<len(png):
        n=struct.unpack('>I',png[pos:pos+4])[0];kind=png[pos+4:pos+8];chunk=png[pos+8:pos+8+n];pos+=n+12
        if kind==b'IHDR': w,h,bits,colour,compression,filtering,interlace=struct.unpack('>IIBBBBB',chunk)
        if kind==b'IDAT': data.extend(chunk)
    assert bits==8 and colour in (2,6) and not interlace and compression==filtering==0
    channels=3 if colour==2 else 4;stride=w*channels;raw=zlib.decompress(data);previous=bytearray(stride);rows=[];p=0
    for _ in range(h):
        f=raw[p];row=bytearray(raw[p+1:p+1+stride]);p+=stride+1
        for i in range(stride):
            a=row[i-channels] if i>=channels else 0;b=previous[i];c=previous[i-channels] if i>=channels else 0
            if f==1: predictor=a
            elif f==2: predictor=b
            elif f==3: predictor=(a+b)//2
            elif f==4:
                q=a+b-c;pa,pb,pc=abs(q-a),abs(q-b),abs(q-c)
                predictor=a if pa<=pb and pa<=pc else b if pb<=pc else c
            elif f==0: predictor=0
            else: raise ValueError('PNG filter')
            row[i]=(row[i]+predictor)&255
        rows.append(row);previous=row
    return w,h,channels,rows
