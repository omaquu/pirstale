"""Re-cut project-owned Pirstale foil and the original Kuunruukki 0.43 paintings.
Run from the worktree root on Windows: python tests/katko43/prepare-packs.py
Requires Pillow, numpy, Georgia Bold and Node 24. No game code or saves are loaded.
"""
from pathlib import Path
import json, shutil, subprocess
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont, ImageOps

source = Path('../Katko-43/Kuunruukki')
art = source/'art'
assets = Path('public/cards')
out = assets/'katko43'
(out/'depth').mkdir(parents=True,exist_ok=True)
resize = Image.Resampling.LANCZOS

# Match build.cjs's alias table, not the superseded numeric expansion art.
aliases = json.loads(subprocess.check_output(['node','--input-type=module','-e',"""
import {art42, depth42} from '../Katko-43/Kuunruukki/soldier42-art.mjs';
console.log(JSON.stringify(Array.from({length:30},(_,i)=>[art42(i),depth42(i)])));
"""]))
rows = []
for src in ('beasts','soldier35','soldier42'):
    for c in json.loads((source/(src+'.json')).read_text(encoding='utf-8')):
        i = len(rows)
        assert c.get('id',i) == i
        image,depth = aliases[i]
        paint = art/((image or str(i))+'.webp')
        assert Image.open(paint).size == (932,608)
        shutil.copyfile(paint,out/f'{i}.webp')
        row = dict(id=i,kind=c.get('kind','Beast'))
        row.update({key:c[key] for key in 'name series tier class element hp atk step range cap skill brief lore'.split()})
        row['heal'] = next((op[1] for op in c['ops'] if op[0]=='heal'),0)
        if c['tier'] not in ('Common','Uncommon'):
            path = art/(depth+'.png') if depth else art/'depth'/f'{i}.png'
            assert Image.open(path).size == Image.open(paint).size
            shutil.copyfile(path,out/'depth'/f'{i}.png')
        rows.append(row)
assert len(rows) == 30
Path('src/viewer/PackKatkoCards.json').write_text('[\n  '+',\n  '.join(json.dumps(row,ensure_ascii=False) for row in rows)+'\n]\n',encoding='utf-8')


def rounded(im,r):
    w,h = im.size
    mask = Image.new('L',(4*w,4*h))
    ImageDraw.Draw(mask).rounded_rectangle((0,0,4*w-1,4*h-1),4*r,fill=255)
    im.putalpha(mask.resize(im.size,resize))
    return im


def tint(im,beast):
    # Keep the foil's actual gold, only recolor the lacquer and gemstones.
    a = np.array(im.convert('RGB'),dtype=float)
    r,g,b = a.transpose(2,0,1)
    if beast:
        w = np.clip((r-g-1.6*np.maximum(g-b,0))/27,0,1)
        alt = [g*.65+b*.35, r*.82+g*.18,r*.87+b*.24]
    else:
        w = np.clip((np.maximum(g,b)-r)/19,0,1)
        alt = [np.maximum(g,b)*1.10, r*.8+g*.2, r*.65+b*.32]
    return Image.fromarray(np.uint8(np.clip(a*(1-w[:,:,None])+np.stack(alt,2)*w[:,:,None],0,255)))


def title(im,text):
    font=ImageFont.truetype('C:/Windows/Fonts/georgiab.ttf',120)
    mask=Image.new('L',(1300,180))
    draw=ImageDraw.Draw(mask)
    x=0
    for c in text:
        draw.text((x,0),c,font=font,fill=255)
        x+=draw.textlength(c,font=font)+24
    textmask=mask.crop(mask.getbbox()).resize((240 if len(text)<6 else 298,32),resize)
    gold=Image.new('RGB',textmask.size)
    d=ImageDraw.Draw(gold)
    for y in range(32):
        lum=np.interp(y,[0,3,14,18,29,31],[1,.81,1,.6,.94,.55])
        d.line((0,y,320,y),fill=tuple(int(v*lum) for v in (255,219,145)))
    x=(im.width-textmask.width)//2
    for dy,col in [(2,'#0e0612'),(-1,'#ffeecc')]: im.paste(col,(x,200+dy,x+textmask.width,232+dy),textmask)
    im.paste(gold,(x,200),textmask)


def wrapper(kind,painting):
    foil=tint(Image.open(assets/'market/weapons.webp'),kind=='Beast')
    # Keep the physical crimps and wordmark. Replace the old title and inset only.
    blank=Image.new('L',foil.size)
    ImageDraw.Draw(blank).rectangle((130,200,409,232),fill=255)
    foil.paste(('#061522' if kind=='Beast' else '#200b13'),(0,0,*foil.size),blank.filter(ImageFilter.GaussianBlur(2)))
    title(foil,kind.upper())
    # Follow the inset of the real stamped gold frame with a soft inner vignette.
    side=[(266,280),(233,248),(96,248),(66,262),(82,284),(67,306),(43,334),(42,466),(68,541),(67,575),(109,601),(119,639),(171,650),(224,649),(244,644),(266,590)]
    mask=Image.new('L',foil.size)
    ImageDraw.Draw(mask).polygon(side+[(532-x,y) for x,y in reversed(side)],fill=255)
    mask=ImageChops.multiply(mask.filter(ImageFilter.GaussianBlur(13)),mask.filter(ImageFilter.GaussianBlur(1)))
    layer=Image.new('RGB',foil.size)
    layer.paste(painting.resize((452,544),resize),(40,238))
    foil.paste(layer,mask=mask)
    return rounded(foil,27)


def reverse(kind,painting):
    # Twin inverted scenes around the centered, upright Pirstale crest.
    beast=kind=='Beast'
    plate=tint(Image.open(assets/'nyx/usvavala/reverse.webp'),beast)
    mask=Image.new('L',plate.size)
    draw=ImageDraw.Draw(mask)
    draw.ellipse((118,110,650,510),fill=255)
    draw.rectangle((126,294,642,540),fill=255)
    layer=Image.new('RGB',plate.size)
    src=painting.crop((0,348,768,932) if beast else (0,10,768,609))
    layer.paste(src.resize((564,444),resize),(102,100))
    mid=Image.new('L',plate.size)
    ImageDraw.Draw(mid).rectangle((0,464,768,616),fill=255)
    layer.paste(('#051526' if beast else '#250916'),(0,0,*layer.size),mid.filter(ImageFilter.GaussianBlur(34)))
    plate.paste(layer,mask=mask.filter(ImageFilter.GaussianBlur(16)))
    top=plate.crop((0,0,768,540))
    plate.paste(top.transpose(Image.Transpose.ROTATE_180),(0,540))
    logo=Image.open(assets/'pirstale-logo.webp').convert('RGBA').resize((488,202),resize)
    plate.paste('#080409',(140,439,628,641),logo.getchannel('A').filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(3)))
    plate.paste(logo,(140,439),logo)
    return rounded(plate,38)


for kind in ['Beast','Soldier']:
    painting=Image.open(art/f'pack42{kind}.webp').convert('RGB')
    for func in (wrapper,reverse):
        func(kind,painting).save(out/f'{func.__name__}{kind}.webp',quality=95,method=6)
print(len(rows),'cards;',len(list((out/'depth').glob('*.png'))),'depth maps')
