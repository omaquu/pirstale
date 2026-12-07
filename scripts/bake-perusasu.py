"""Bake the alternate Perusasu heads and fit existing raid clothing in the base rig's metres."""
import argparse
import gzip
import json
from pathlib import Path
import struct

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'public/cards/actors'
OUTPUT = ASSETS / 'perusasu'
SH = .28209479177


def write_part(name, centers, scales, colors, alpha, quaternions, tags):
    count = len(centers)
    assert count == len(scales) == len(colors) == len(tags)
    scale = np.broadcast_to(scales, (count, 3))
    quat = quaternions * np.where(quaternions[:, 3:4] < 0, -1, 1)
    data = b''.join((
        struct.pack('<I', count), np.rint(centers.T*8192).astype('<i2').tobytes(),
        np.rint(scale.T*3800).clip(1,255).astype('u1').tobytes(),
        np.rint(colors.T*255).clip(0,255).astype('u1').tobytes(),
        np.rint(alpha*255).clip(1,255).astype('u1').tobytes(),
        np.rint(quat[:,:3].T*127).clip(-127,127).astype('i1').tobytes(), tags.astype('u1').tobytes()))
    assert len(data) == 4 + 17*count and np.isfinite(centers).all()
    (OUTPUT / (name+'.splat.gz')).write_bytes(gzip.compress(data, compresslevel=9, mtime=0))
    print(name, count)


def bake_original_head(path, name):
    lines, data = path.read_bytes().split(b'end_header\n',1)
    assert b'format binary_little_endian' in lines
    rows = np.frombuffer(data,'<f4').reshape(-1,17)
    rows = rows[np.isfinite(rows).all(axis=1) & (rows[:,9] > -2.0)]
    cell = .0041
    order = np.argsort(-rows[:,9],kind='stable')
    _, representatives = np.unique(np.floor(rows[order,:3]/cell).astype('i2'),axis=0,return_index=True)
    rows = rows[np.sort(order[representatives])].copy()
    center = rows[:,:3].copy()
    # Naama 3's approved head-specific fit relative to the default head transform.
    if name == 'face-3':
        angle = np.deg2rad(11)
        delta = np.array([-.0265,-.023])
        center[:,1:] += [[np.cos(angle)*delta[0]-np.sin(angle)*delta[1],
                          np.sin(angle)*delta[0]+np.cos(angle)*delta[1]]]
    colors = (.5+SH*rows[:,6:9]).clip(0,1)
    x, y, z = rows[:,:3].T
    r,g,b = colors.T
    scalp = (y>1.653) | (z < -.046) | (abs(x-.003) > .073)
    if name == 'face-2':
        hair = scalp & ((r-g > .09) & (g-b > .045) | (g < .22))
    else:
        hair = scalp & ((r-b > .035) | (y > 1.665) | (z < -.065))
    hair &= ~((abs(x-.003)<.060) & (y<1.649) & (z>-.034))
    scales = np.maximum(np.exp(rows[:,10:13])*1.15, [cell*.48,cell*.48,.0007])
    write_part(name, center, scales, colors, 1/(1+np.exp(-rows[:,9])),rows[:,[14,15,16,13]],1+2*hair)


def smooth(lo,hi,x):
    t = np.clip((x-lo)/(hi-lo),0,1)
    return t*t*(3-2*t)


def bake_male_head():
    source = np.asarray(Image.open(ROOT/'scripts/perusasu-male-reference.webp').convert('RGB'))/255
    # Pixel-space rings are traced from the generated frontal atlas. The profile view supplies
    # the forehead, occiput and jaw depths. +Z points toward the camera.
    ring_y = [10,43,105,205,340,500,630,760,868,940,1005,1050,1073,1080]
    half_px = [8,165,277,348,396,395,337,295,280,251,178,101,39,4]
    front_depth = [.008,.047,.073,.082,.084,.085,.081,.073,.065,.060,.062,.060,.044,.024]
    rear_depth = [.012,.056,.084,.105,.118,.120,.113,.095,.073,.055,.041,.028,.019,.012]
    theta = np.linspace(-np.pi,np.pi,192,endpoint=False)[None,:]
    ys = np.linspace(ring_y[0],ring_y[-1],119)[:,None]
    cs,sn=np.cos(theta),np.sin(theta)
    half=np.interp(ys,ring_y,half_px)
    y=(1.765-(ys-10)*.000246)+np.zeros_like(theta)
    x=half*sn*.000239
    u=627+half*sn
    v=ys+np.zeros_like(theta)
    front=cs>=0
    z=-.049+cs*np.where(front,np.interp(ys,ring_y,front_depth),np.interp(ys,ring_y,rear_depth))
    # Nose bridge and tip, cheeks, recessed eyes, lips and chin have independent depth.
    for cx,cy,sx,sy,d in [(627,687,48,145,.022),(627,776,56,40,.023),(492,584,85,47,-.007),
                    (776,584,85,47,-.007),(438,720,105,95,.008),(813,720,105,95,.008),
                    (626,896,83,47,.004),(626,1005,86,42,.008)]:
        z+=np.maximum(cs,0)**3*d*np.exp(-((u-cx)/sx)**2-((v-cy)/sy)**2)
    ix=(u/1254*source.shape[1]).astype(int).clip(0,source.shape[1]-1)
    iy=(v/1254*source.shape[0]).astype(int).clip(0,source.shape[0]-1)
    tex=source[iy,ix]
    rear_hairline = 765+103*np.maximum(-cs,0)-85*np.abs(sn)**3
    hair_back = v < rear_hairline
    strands=.5+.5*np.cos(105*theta+.016*v+2.6*np.sin(theta*3-v*.006))
    back=np.where(hair_back[:,:,None],np.array([.115,.091,.080])+strands[:,:,None]*.052,
                  np.array([.69,.485,.391])*(.90+.10*strands[:,:,None]))
    blend=smooth(-.06,.50,cs)[:,:,None]
    rgb=tex*blend+back*(1-blend)
    hair=(front & (v<560) & (tex[:,:,0]<.44) & ((tex[:,:,0]-tex[:,:,2])<.17)) | ((cs<.25) & hair_back)
    centers=[np.stack((x+.003,y,z),-1).reshape(-1,3)]
    colors=[rgb.reshape(-1,3)]
    masks=[hair.ravel()]
    # Ears stand clear of the head in profile; the front atlas gives the helix and concha.
    lat=np.linspace(-np.pi/2,np.pi/2,36)[:,None]
    lon=np.linspace(-np.pi,np.pi,44,endpoint=False)[None,:]
    for sign in (-1,1):
        a,b,c=np.cos(lat)*np.sin(lon),np.sin(lat)+np.zeros_like(lon),np.cos(lat)*np.cos(lon)
        centers.append(np.stack((.003+sign*(.081+.013*a),1.609+.029*b,-.051+.015*c),-1).reshape(-1,3))
        px=((627+sign*(360+33*a))/1254*source.shape[1]).astype(int)
        py=((652-95*b)/1254*source.shape[0]).astype(int)
        colors.append(source[py,px].reshape(-1,3))
        masks.append(np.zeros(a.size,bool))
    centers=np.concatenate(centers); count=len(centers)
    quat=np.zeros((count,4)); quat[:,3]=1
    write_part('face-male',centers,np.full((count,3),.00235),np.concatenate(colors),np.full(count,.96),
               quat,1+2*np.concatenate(masks))


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--player',type=Path, help='Pelaajahahmo source folder containing Paat/')
    args=parser.parse_args()
    OUTPUT.mkdir(parents=True,exist_ok=True)
    bake_male_head()
    if args.player:
        for path,name in [('Kupari.ply','face-2'),('Naama-3.ply','face-3')]:
            bake_original_head(args.player/'Paat'/path,name)


if __name__=='__main__':
    main()
