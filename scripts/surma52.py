"""Bake the two local IDOL pincers onto the LuuPaja 44 carapace. No network.
python scripts/surma52.py <IDOL.ply> <output dir>
Input: Modly idol/createSplat, synthetic/spiky 65536, 32 steps, seed 5204,
run 501908a8-65c5-4f9a-b295-119133281aed, Default/idol_1798386592_6e5d7c.ply.
Use --guide <output dir> for the isolated original card crop used by IDOL.
"""
from pathlib import Path
import sys, subprocess
import numpy as np
from scipy.spatial.transform import Rotation as Rot
from scipy.spatial import cKDTree
from PIL import Image,ImageDraw,ImageFilter
art=Path('public/katko43/art')
out=Path(sys.argv[2]);out.mkdir(exist_ok=True,parents=True)
if sys.argv[1]=='--guide':
    p=Image.open('public/katko43/art/4.webp').convert('RGBA')
    mask=Image.new('L',p.size)
    ImageDraw.Draw(mask).polygon([(109,423),(118,388),(143,361),(171,348),(203,343),(222,346),(261,355),(301,370),(353,400),(400,431),(439,470),(458,496),(470,526),(467,504),(452,482),(421,461),(415,468),(403,453),(393,454),(383,439),(362,435),(354,446),(345,430),(329,424),(315,437),(307,451),(304,475),(320,468),(314,491),(332,499),(327,511),(349,518),(341,531),(365,548),(364,558),(432,599),(371,587),(318,583),(263,570),(206,549),(165,523),(134,491),(118,460)],255)
    p.putalpha(mask.filter(ImageFilter.GaussianBlur(1)))
    p=p.crop(p.getbbox()).rotate(28,Image.Resampling.BICUBIC,expand=True)
    p=p.crop(p.getbbox())
    p=p.resize((680,round(p.height*680/p.width)),Image.Resampling.LANCZOS)
    a=Image.new('RGBA',(768,768))
    a.paste(p,(44,(768-p.height)//2))
    a.save(out/'guide.png')
    sys.exit()

rng=np.random.default_rng(5204)
def snorm(v):return np.rint(v*127).clip(-127,127).astype('i1').view('u1')
def put(b,p,q,n):
    b[:,:6]=np.rint(p*32767).astype('<i2').view('u1').reshape(-1,6)
    b[:,13:17]=snorm(q.as_quat());b[:,17:]=snorm(n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-8))

def torso():
    b=np.frombuffer((art/'4.low').read_bytes()+(art/'4.high').read_bytes(),'u1').reshape(-1,20)
    xyz=b[:,:6].copy().view('<i2')*(1000/32767)
    X,Y,Z=xyz.T;R=Rot.from_euler('y',22,degrees=True)
    pos=R.apply(xyz+[0,0,80]);x,y,z=pos.T
    # Detached rear duplicate, floating right pincer and malformed front stubs.
    old=((X<-296)&(Z<-370))|((Z>310)&(X>196))|((z>67)&(x>210+.61*(z-152))&(z<193))|((x>130)&(z<-67))|((x>85)&(x<136)&(z< -157))
    keep=np.where(~old & (b[:,9]>=17))[0]
    ix=keep[np.argsort(-b[keep,9].astype(float)+rng.random(len(keep)))[:45056]]
    rng.shuffle(ix);a=b[ix].copy()
    put(a,pos[ix]/1000,R*Rot.from_quat(a[:,13:17].view('i1')),R.apply(a[:,17:].view('i1')))
    return a

def blade(sign):
    # The IDOL distal shell is open on its underside. Sweep two complete,
    # tapered, toothed cutting surfaces along the registered jaw arcs.
    count=1536
    b=np.zeros((count,20),'u1');t=(np.arange(count)+.5)/count
    angle=np.arange(count)*2.39996323
    arch=np.sin(t*np.pi);x=.327+.18*t
    center=.233-.05*(x-.213)/.294
    radius=.031*(1-t**1.7)**.83+.001
    facet=np.cos(7*angle+.9*np.sin(t*7))
    band=np.mod(t*5+.155*facet,1)
    width=radius*(1+.07*facet-.12*(band<.07))
    teeth=np.maximum(0,-np.cos(angle))**6*np.maximum(0,1-np.abs(t*5%1-.42)*3)*arch
    spread=.035+.016*arch+.007*t+width*np.cos(angle)-.011*teeth
    y=-.043+.016*arch+width*np.sin(angle)+.006*(1-t)*sign
    pos=np.column_stack([x,y,center+sign*spread])
    n=np.column_stack([.15+.2*t,np.sin(angle),sign*np.cos(angle)])
    # Amethyst faces, dark scale seams, luminous inner enamel and gold tips.
    fire=np.clip(.76*t-.32*np.cos(angle)+.28*teeth,.04,1)
    col=np.array([68,31,104])+np.array([168,35,135])*fire[:,None]
    col*=np.maximum(.3,.93+.23*facet+.16*np.sin(angle)+rng.normal(0,.1,count))[:,None]
    col[band<.07]*=.55
    shine=(band>.07)&(band<.124)
    col[shine]=[255,164,235]
    gold=np.clip((t-.8)*5,0,1)[:,None]
    col=col*(1-gold)+[255,207,129]*gold
    b[:,6:9]=col.clip(0,255);b[:,9:13]=[253,152,152,150]
    put(b,pos,Rot.identity(count),n)
    return b

def palm():
    header,raw=Path(sys.argv[1]).read_bytes().split(b'end_header\n',1)
    assert b'binary_little_endian' in header and b'element vertex 65536' in header
    a=np.frombuffer(raw,'<f4').reshape(65536,17).astype(float);assert np.isfinite(a).all()
    a=a[(a[:,9]>-2.5)&(a[:,2]>-.26)]
    x,y,z=a[:,:3].T
    # Square the split IDOL tips to the hinge plane while retaining the relief.
    t=np.clip((z+.25)/.56,0,1);u=.85*x+.53*y;v=.85*y-.53*x
    finger=y<-.014
    t=np.where(finger,t,np.minimum(1,t+np.maximum(0,t-.65)*.12))
    fold=np.clip((z-.025)/.17,0,1);fold=fold*fold*(3-2*fold)
    across=np.where(finger,-.075,.075)
    width=.54*u*(1-.58*fold)+.54*across*.58*fold
    pos=np.column_stack([.213+.294*t,-.044+.408*(v-fold*.018),.233-.05*t+width])
    # Voxel-stratified sampling, preserving bright thin teeth before the second LOD.
    alpha=1/(1+np.exp(-a[:,9]));scale=np.exp(a[:,10:13]);w=(.24+alpha)*np.sqrt(scale.max(1))
    ordered=np.argsort(-np.log(rng.random(len(a)))/w)
    ordered=ordered[pos[ordered,0]<.379]
    _,j=np.unique(np.floor(pos[ordered]/.004).astype(int),axis=0,return_index=True)
    pick=np.r_[ordered[np.sort(j)],ordered[np.setdiff1d(np.arange(len(ordered)),j)]][:5120]
    rng.shuffle(pick);b=np.zeros((len(pick),20),'u1')
    b[:,6:9]=np.clip((.5+.28209479*a[pick,6:9])*255,0,255)
    b[:,9]=np.maximum(alpha[pick]*255,194)
    # Rotate principal axes as well as positions. Estimate surface normals by
    # local PCA; native PLY normal fields are all zero.
    p=pos[pick];neighbors=pos[cKDTree(pos).query(p,k=24)[1]]
    delta=neighbors-neighbors.mean(1,keepdims=True)
    n=np.linalg.eigh(delta.transpose(0,2,1)@delta)[1][:,:,0]
    n*=np.where(np.sum(n*(p-[.332,-.044,.208]),axis=1)>0,1,-1)[:,None]
    q=Rot.from_quat(a[pick][:,[14,15,16,13]]).as_matrix()
    frame=np.array([[0,0,.525],[-.216,.347,0],[.459,.286,-.089]])
    matrix,r,_=np.linalg.svd((frame@q)*scale[pick,None,:]);matrix[:,:,2]*=np.linalg.det(matrix)[:,None]
    radii=np.maximum(np.minimum(r*2.35,.0072),[.0041,.0036,.0023])
    b[:,10:13]=np.rint(24*(12+np.log(radii)))
    put(b,p,Rot.from_matrix(matrix),n)
    hand=np.vstack([b,blade(1),blade(-1)]);rng.shuffle(hand)
    return hand

def arm():
    # Two overlapping segmented chitin sockets, taper, carved seams and gold edges.
    b=np.zeros((2048,20),'u1');p=[];normals=[]
    for i,(start,end) in enumerate([([.132,-.068,.064],[.193,-.06,.166]),([.184,-.06,.143],[.247,-.045,.233])]):
        a=np.array(start);d=np.array(end)-a;f=d/np.linalg.norm(d)
        u=np.cross(f,[0,1,0]);u/=np.linalg.norm(u);v=np.cross(f,u)
        t=(np.arange(1024)+.5)/1024;phi=np.arange(1024)*2.39996323
        r=np.sin(t*np.pi)**.5*(.022+i*.006)*(1+.14*np.cos(6*phi+3*t))
        band=np.mod(t*2+.135*np.cos(4*phi),1)
        n=np.cos(phi[:,None])*u+np.sin(phi[:,None])*v
        p.append(a+d*t[:,None]+(r*(1-.18*(band<.075)))[:,None]*n);normals.append(n)
        col=np.array([94,54,132])*(.76+.49*np.cos(phi*6+3*t)+.39*n[:,1]+rng.normal(0,.25,1024))[:,None]
        col[(t>.52)&(n[:,1]>.6)]+=np.array([43,36,51])
        col[band<.12]*=.32;col[(band>.12)&(band<.18)]=[239,158,97]
        col[(band>.18)&(band<.25)]=[194,140,225]
        b[i*1024:i*1024+1024,6:9]=col.clip(0,255)
    b[:,9:13]=[253,148,148,148];put(b,np.vstack(p),Rot.identity(2048),np.vstack(normals))
    rng.shuffle(b);return b

body=torso();hand=palm();socket=arm()
pack=np.zeros((2048,32,20),'u1');pack[:,10:]=body.reshape(-1,22,20)
pack[:,0]=socket;pack[:,1:5]=hand.reshape(-1,4,20)
# Reflection about the registered sagittal plane, including q, n and skin lanes.
right=pack[:,:5].reshape(-1,20);left=right.copy()
left[:,4:6]=(np.rint(.036*32767)-right[:,4:6].copy().view('<i2')).astype('<i2').view('u1')
left[:,[13,14,19]]=-right[:,[13,14,19]]
pack[:,5:10]=left.reshape(-1,5,20)
for i,ext in enumerate(['low','high']):
    (out/('surma52-4.'+ext)).write_bytes(pack[i*1024:(i+1)*1024].tobytes())
subprocess.run(['node','scripts/surma52-skin.mjs',str(out)],check=True)
