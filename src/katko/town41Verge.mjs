// Original keyed 2D plate; qa/town41bake.py records the alpha treatment.
import {surface} from './relief.mjs';
import {occlusion} from './town39Stone.mjs';

const atlas=new Image();atlas.src=ART.town41Verge;
export const vergeReady41=atlas.decode();
export const edges41=new Image();edges41.src=ART.town41Edges;
// The surveyed crowns, trunks and foreground rocks belong in front of the
// masonry. Remove only covered pixels, preserving the moving plate below.
export function holdout41(c,race,front){
 if(!edges41.naturalWidth)return;
 const row=['vale','elf','iron','ember'].indexOf(race),h=front?200:300;
 c.save();c.globalCompositeOperation='destination-out';
 for(const x of [0,1272]){
  const y=front?741:x?360:395;
  c.drawImage(edges41,x?400:0,row*500+(front?300:0),400,h,
   x*960/1672,y*540/941,400*960/1672,h*540/941);
 }
 c.restore();
}
const tiles=[
 [8,9,302,295],[343,6,241,297],[619,80,304,224],[936,7,312,299],
 [16,321,263,275],[303,327,254,262],[575,400,379,181],[967,342,271,249],
 [11,617,301,271],[319,621,244,259],[583,728,355,146],[962,656,283,223],
 [9,927,325,307],[344,906,275,315],[632,1021,306,201],[954,1018,292,193],
];
// Hand-placed clumps, not a tiling brush. Negative widths face inwards.
// The two river abutments must be on opposite banks even without a wall.
const fringe={
 vale:[ [1,28,531,81],[0,86,554,94],[2,133,541,40],[6,340,533,48],
        [2,318,546,41],[1,922,550,-74],[2,876,538,-45] ],
 elf: [ [3,23,546,128],[2,77,536,42],[1,325,543,-48],[2,354,549,33],
        [2,584,542,-39],[1,956,527,-74],[0,891,551,94] ],
 iron:[ [4,35,539,92],[7,84,544,56],[6,123,548,-52],[5,343,544,-43],
        [6,592,546,82],[4,950,529,-95],[5,902,551,65] ],
 ember:[[8,49,538,99],[10,90,539,71],[11,328,545,-55],[10,579,542,61],
        [9,938,534,-89],[11,882,546,53] ],
};
// Small cover on the uphill side tucks the terminal masonry into the crags.
const ridge={
 vale:[[2,280,294,30],[1,547,304,32],[2,711,305,-33]],
 elf:[[1,277,294,34],[3,544,305,39],[2,728,304,29]],
 iron:[[6,280,294,43],[4,549,305,31],[7,719,304,32]],
 ember:[[11,276,294,30],[9,552,305,31],[10,713,305,48]],
};
const tint={vale:'#50612921',elf:'#153d2827',iron:'#1e233a43',ember:'#380b0a65'};
let variant;
function sheet(race){
 if(variant?.race===race)return variant.canvas;
 const c=surface(atlas.width,atlas.height).getContext('2d');
 c.drawImage(atlas,0,0);
 c.globalCompositeOperation='source-atop';c.fillStyle=tint[race];c.fillRect(0,0,atlas.width,atlas.height);
 variant={race,canvas:c.canvas};return c.canvas;
}
function prop(c,im,key,x,y,size){
 const rect=tiles[key],w=Math.abs(size),h=w*rect[3]/rect[2];
 c.save();c.imageSmoothingQuality='medium';c.translate(x,y);if(size<0)c.scale(-1,1);
 occlusion(c,w*.07,-w*.049,w*.65,w*.116,.76);
 occlusion(c,0,-w*.033,w*.43,w*.063,.82);
 c.drawImage(im,...rect,-w*.5,-h,w,h);c.restore();
}
// Small loose stones on the bank, baked behind the walls rather than
// tested as part of the building. A darker tint keeps them below the sill.
export function scree42(c,race,x,y,w,h,brush=false){
 const index=race==='ember'?10:brush&&race!=='iron'?2:6;
 c.drawImage(atlas,...tiles[index],x-w*.5,y-h,w,h);
}
export function verge41(c,race,items){
 if(!atlas.naturalWidth)return;
 const im=sheet(race);
 for(const a of ridge[race])prop(c,im,...a);
 // Draw over the actual wall and hoist, not on the background panorama.
 items.push([539,()=>{for(const a of fringe[race])prop(c,im,...a)}]);
}
export function works41(c,race,level,p){
 if(!atlas.naturalWidth)return;
 const im=sheet(race),stone=level>1;
 // A single gatehouse site, on the dry approach west of the stream. Neither
 // the frame nor the bracing scales up with progress: the wall grows inside.
 prop(c,im,12,190,523,stone?52:42);
 prop(c,im,14,164,526,24);
 if(stone){
  prop(c,im,13,276,521,-47);
  prop(c,im,15,296,526,22);
 }else if(p<.75)prop(c,im,14,262,521,-29);
}
