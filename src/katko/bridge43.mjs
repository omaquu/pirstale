// All four panorama plates register to the same 1672 x 941 survey. The
// middle of the deck rises between the piers; these are shoe contacts, not
// the bright upper edge of the stonework. Merge the broad market lanes
// into narrow passing lanes *before* measuring gait length and tangent.
const walk=[
  [410,439,6.1],[456,437,4],[488,436,1.8],[508,435,1.35],
  [524,432,1.35],[542,429,1.35],[559,427.6,1.35],[574,427.5,1.35],
  [590,428.4,1.35],[609,431,1.35],[627,434.5,1.35],[638,436.5,1.35],
  [654,437.4,2.4],[670,438,3.8],
];
export function bridgeWalk(path,lane,scale){
  const start=path[0][0],sx=(path.at(-1)[0]-start)/(walk.at(-1)[0]-walk[0][0]);
  return walk.map(([x,y,width])=>[start+sx*(x-walk[0][0]),(y+width*lane)*scale]);
}

// Restore only the viewer-side pier caps, coping stones and front arch.
// This excludes the far posts and stays above the animated water opening.
const edge=[
  [885,772],[885,734],[889,729.5],[907,729.5],[910,733],[910,742],
  [923,739.5],[946,735.5],[968,733],[991,732],[1008,732.5],[1027,734],
  [1049,736.5],[1070,740],[1090,744],[1090,739],[1094,734.5],
  [1112,734.5],[1116,738],[1116,780],[1090,780],[1069,774],
  [1041,765],[1010,760],[978,759],[947,764],[923,772],
];
let face,opening;
const registered=new WeakMap();
export function bridgePlate(c,im){
  if(!face){
    face=new Path2D();
    for(const [x,y] of edge)face.lineTo(x*960/1672,y*540/941);
    face.closePath();
    opening=new Path2D(face);opening.rect(0,0,960,540);
  }
  registered.set(c,{im,transform:c.getTransform()});
}
export function bridgeFront(c){
  const plate=registered.get(c);if(!plate)return;
  c.save();c.setTransform(plate.transform);c.clip(face);
  c.drawImage(plate.im,0,0,960,540);c.restore();
}
// Clip the shared GS draw (including its projected shadows). A canvas clip
// remains in device space when the actor renderer resets its transform.
export function bridgeClip(c){
  const plate=registered.get(c);if(!plate)return;
  c.setTransform(plate.transform);c.clip(opening,'evenodd');
}
