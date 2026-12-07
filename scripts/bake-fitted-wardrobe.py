"""Bake the fitted wardrobe to the raid scan coordinate system and animation rig.

Run from the Pirstale workspace with numpy, scipy and Pillow installed.
"""
import gzip
import json
import struct
from hashlib import sha256
from pathlib import Path
from runpy import run_path

import numpy as np
from scipy.spatial import cKDTree

PROJECT = Path(__file__).resolve().parents[1]
PLAYER = PROJECT.parent / 'Pirstale-Splat/Pelaajat/Pelaajahahmo'
ACTORS = PROJECT / 'public/cards/actors'
OUTPUT = ACTORS / 'perusasu/wardrobe'
TAILOR = run_path(str(PROJECT.parent / 'Pirstale-ThreeJS-Stage/scripts/bake-collection-clothing.py'))
RIG_Y = [0,.15,.28,.445,.495,.570,.666,.776,.848,.913,.957,1.19]
SCAN_Y = [0,.24,.49,.74,.80,.90,1.04,1.20,1.31,1.41,1.47,1.74]


def ply(path):
    data = path.read_bytes().split(b'end_header\n',1)[1]
    return np.frombuffer(data,'<f4').reshape(-1,17)


def write(id, xyz, scales, rgb, alpha, quat, skin, keep):
    # One opaque surface sample per 3.3 mm cell; preserve joint and anisotropy of its source.
    priority = np.argsort(-alpha,kind='stable')
    _, representatives = np.unique(np.floor(xyz[priority]/.0033).astype('i2'),axis=0,return_index=True)
    choice = np.sort(priority[representatives])
    q = quat[choice].copy()
    q *= np.where(q[:,3:] < 0,-1,1)
    data = b''.join((
        struct.pack('<II',len(choice),len(keep)),
        np.rint(xyz[choice].T*8192).astype('<i2').tobytes(),
        np.rint(np.maximum(scales[choice], [.0014,.0014,.0007]).T*3800).clip(1,255).astype('u1').tobytes(),
        np.rint(rgb[choice].T*255).clip(0,255).astype('u1').tobytes(),
        np.rint(alpha[choice]*255).clip(1,255).astype('u1').tobytes(),
        np.rint(q[:,:3].T*127).clip(-127,127).astype('i1').tobytes(),
        np.rint(skin[choice]*1024).astype('<u2').tobytes(),
        np.packbits(keep,bitorder='little').tobytes(),
    ))
    with (OUTPUT/(id+'.gz')).open('wb') as f:
        f.write(gzip.compress(data, compresslevel=6,mtime=0))
    return id


def male_piece(key,xyz):
    design = TAILOR['DESIGNS'][key]
    palette = TAILOR['PALETTES'][key]
    sx,sy,sz = xyz.T
    result=[]
    bone=[]
    body = TAILOR['torso'](design,True,palette)
    panels = TAILOR['fabric_panels'](design,True,palette)
    legs = TAILOR['legs'](design,True,palette)
    def points(rows):
        return rows[:,:6].copy().view('<i2').astype(float)/4096
    for part in body+panels+legs:
        p=points(part)
        x,y,z=p.T.copy()
        p[:,1]=np.interp(y,RIG_Y,SCAN_Y)
        if any(part is obj for obj in legs):
            sign=np.sign(x.mean())
            # Retarget centerlines of the neutral legacy legs to the wide raid rest pose.
            legacy=sign*np.interp(y,[.014,.09,.19,.32,.49,.665],[.05,.042,.044,.045,.045,.042])
            center=sign*np.interp(p[:,1],[.02,.10,.50,.94],[.125,.119,.099,.085])
            p[:,0]=center+(x-legacy)*1.57
            back=(-.018 if sign>0 else .024)*np.clip((.56-y)/.58,0,1)
            p[:,2]=-.027+(z-back)*1.65
        else:
            p[:,0]=.003+x*1.56
            p[:,2]=-.036+z*1.62
        result.append((part,p))
        # Sentinel delegates skinning to the same bodyJoint used by original arms and legs.
        bone.append(np.full(len(part),63.0 if any(part is obj for obj in panels) else 62.0))
    for sign,side in [(1,'r'),(-1,'l')]:
        part=TAILOR['arm'](design,True,palette,side)
        p=points(part).reshape(54,49,3)
        center=p.mean(axis=1);axis=-np.gradient(center,axis=0)
        axis/=np.linalg.norm(axis,axis=1,keepdims=True)
        cross=np.cross(axis,[0,0,1]);cross/=np.linalg.norm(cross,axis=1,keepdims=True)
        front=np.cross(cross,axis)
        local=p-center[:,None,:]
        a=(local*cross[:,None,:]).sum(axis=2)
        b=(local*front[:,None,:]).sum(axis=2)
        t=np.linspace(0,1,len(center))
        target=np.column_stack([np.interp(t,[0,.57,1],ax) for ax in ((sign*.161,sign*.227,sign*.309),(1.357,1.15,1.002),(-.059,-.025,.017))])
        tangent=-np.gradient(target,axis=0);tangent/=np.linalg.norm(tangent,axis=1,keepdims=True)
        right=np.cross(tangent,[0,0,1]);right/=np.linalg.norm(right,axis=1,keepdims=True)
        forward=np.cross(right,tangent)
        placed=target[:,None,:]+1.54*(a[:,:,None]*right[:,None,:]+b[:,:,None]*forward[:,None,:])
        result.append((part,placed.reshape(-1,3)))
        bone.append(np.full(len(part),62.0))
    records=np.concatenate([k for k,p in result])
    p=np.concatenate([p for k,p in result])
    size=records[:,10:12].copy().view('<u2')/16384*1.23
    scales=np.repeat(size,3,axis=1)
    rot=np.tile([0.,0.,0.,1.],(len(p),1))
    # Preserve face, neck, shoulder transition and exposed hands in rest pose.
    arm=np.abs(sx)>.146+np.maximum(0,1.29-sy)*.34
    keep=(sy>1.409)|(arm & (sy<1.005) & (sy>.73))
    return write(key+'-m',p,scales,records[:,6:9]/255,np.full(len(p),.97),rot,np.concatenate(bone),keep)


def main():
    OUTPUT.mkdir(parents=True,exist_ok=True)
    raw=gzip.decompress((ACTORS/'player-base.splat.gz').read_bytes())
    count=struct.unpack_from('<I',raw)[0]
    xyz=np.frombuffer(raw,'<i2',3*count,4).reshape(3,-1).T/8192
    body=ply(PLAYER/'Pelaajahahmo.ply')
    body_hash=sha256((PLAYER/'Pelaajahahmo.ply').read_bytes()).hexdigest()
    distance,base_index=cKDTree(body[:,:3]).query(xyz)
    sources={f.parent.name:f for f in (PLAYER/'Asut/Kokoelma').glob('*/asu.json')}
    sources.update(goth=PLAYER/'Asut/Goottiasu/asu.json',college=PLAYER/'Asut/College/asu.json')
    names=[]
    for key,path in sorted(sources.items()):
        meta=json.loads(path.read_text('utf8'))
        assert meta['base']['sha256']==body_hash
        rows=ply(path.parent/meta['model'])
        weights=(np.fromfile(path.parent/meta['joints'],'<f4') if meta.get('joints') else np.full(len(rows),63.0))
        keep=np.fromfile(path.parent/meta['visibility'],'u1')[base_index]>127
        keep |= distance>.001
        names.append(write(key+'-f',rows[:,:3],np.exp(rows[:,10:13]),.5+.282094792*rows[:,6:9],
                           1/(1+np.exp(-rows[:,9])),rows[:,[14,15,16,13]],weights,keep))
        names.append(male_piece(key,xyz))
    (PROJECT/'src/overlay/fittedWardrobe.json').write_text(json.dumps(names)+'\n','utf8')

if __name__=='__main__':
    main()
