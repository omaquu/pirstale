import {gunner51} from './artillery49.mjs';
import {armsArt49} from './armsArt49.mjs';

export function siegeDetail51(b){
  const {engines51,cover}=b.siege;
  if(engines51.volley59)return `Katapultit ${engines51.initial} · Avausisku −${engines51.volley59.damage} HP · Kilpi −${engines51.volley59.absorb}`;
  const salvo=engines51.initial===2?'2 katapulttia · Omat +5':'1 katapultti';
  return `${salvo} · Muuri +${cover} kilpeä`+(gunner51(b)?' · Vastatuli K2':'');
}

// Use only the free part of the player's commander lane, never a playable hex.
export function artilleryView51(s,u,l,b){
  const shown=s.anim?.old??b, engines=shown.siege?.engines51, hero=l.commanders50?.[0];
  if(!hero||!engines||shown.result)return;
  const {left,initial,volley59}=engines, danger=!volley59&&left&&gunner51(shown);
  const end=hero.y+hero.d/2, wide=l.portrait;
  const w=wide?Math.min(145,hero.x-hero.d/2-12):hero.d;
  const h=wide?Math.min(43,hero.d):Math.min(82,l.bottom-end-5);
  if(h<30||w<30)return;
  const x=wide?hero.x-hero.d/2-w-7:hero.x-w/2,y=wide?hero.y-h/2:end+4;
  const d=wide?Math.min(h-4,w*.29):Math.min(w-6,h-36);
  const icon=d>=20, pad=wide&&icon?d+3:0;
  const mid=x+(w+pad)/2,base=y+(h+(!wide&&icon?d:0))/2;
  u.plate(x,y,w,h);
  if(icon)armsArt49(u.c,wide?x+d/2+3:mid,wide?y+h/2:y+d/2+2,d,'engine49');
  const round=shown.round+shown.round%2;
  const message=volley59?`Isku −${volley59.damage+volley59.absorb}`:!left?'Tuhottu':danger?(w<67?'Tuli K':'Vastatuli K')+round:'Turvassa';
  u.txt(`${w>105?'Katapultit ':''}${left}/${initial}`,mid,base-7,13,'#ffe8ad','center',w-pad-4,true);
  u.txt(message,mid,base+7,12,danger||!left?'#ffab89':'#87ebc3','center',w-pad-4);
  if(!s.m&&s.mx>=x&&s.mx<x+w&&s.my>=y&&s.my<y+h)
    s.tip=volley59?siegeDetail51(shown):!left?'Katapultit tuhottu. Aukko pysyy auki.':danger?
      `Tuhoa vihollisampujat ennen kierroksen ${round} loppua tai menetät katapultin.`:'Katapultit ovat suojassa vastatulelta.';
}
