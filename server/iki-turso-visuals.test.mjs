import assert from 'node:assert/strict';
import test from 'node:test';
import { ikiTursoCombat } from '../src/cards/ikiTursoCombat.mjs';
import { beaconReach, BEACON_HEIGHT, BEACON_REACH } from '../src/overlay/ikiTurso/beaconOcclusion.js';
import { buildScene } from '../src/overlay/ikiTurso/model.js';
import { IKI_SCALE, IKI_TOWER_Z } from '../src/overlay/ikiTurso/placement.js';
import { buildSeaBoard } from '../src/overlay/ikiTurso/seaBoard.js';
import { aimWaterSkull } from '../src/overlay/ikiTurso/waterAim.js';

const crew=Array.from({length:12},(_,i)=>{
  const angle=(2*i/11-1)*1.43;
  return [2.14*Math.sin(angle)/IKI_SCALE, (.087+.56-.045)/IKI_SCALE,
    (-.32+1.92*Math.cos(angle)-IKI_TOWER_Z)/IKI_SCALE];
});

test('water aim limits pitch and has an upright orthonormal frame on both sides',()=>{
  for (const [x,y,z] of crew) {
    const rest=v=>v;
    const orient=aimWaterSkull(rest,[0,0,1],[-2,7,3],[0,-.15,1],[x,y,z],1);
    const right=orient([1,0,0]), up=orient([0,1,0]), forward=orient([0,0,1]);
    assert.ok(Math.abs(right[1])<1e-8);
    assert.ok(forward[1]>=Math.sin(-.70)-1e-8);
    for (const axis of [right,up,forward]) assert.ok(Math.abs(Math.hypot(...axis)-1)<1e-8);
    assert.ok(Math.abs(right.reduce((sum,n,i)=>sum+n*forward[i],0))<1e-8);
  }
});

test('dive and sweep reach the same 12 anchors after moving the lighthouse',()=>{
  const rig=buildScene(crew);
  const pose=new Float32Array(rig.jointCount*16);
  for (const move of ['dive','sweep']) {
    for (const [i,ms] of ikiTursoCombat[move].impact.entries()) {
      const sample={};
      rig.animate(ms/1000,pose,0,sample,move,undefined,true);
      assert.ok(Math.hypot(sample.head[0]-crew[i][0],sample.head[2]-crew[i][2])<.2,`${move} seat ${i+1}`);
    }
  }
  const place=({joint,p:[x,y,z]})=>[0,1,2].map(i=>{
    const row=joint*16+i;
    return pose[row]*x+pose[row+4]*y+pose[row+8]*z+pose[row+12];
  });
  for (const target of crew) {
    const sample={};
    rig.animate(1.3,pose,0,sample,'attack',target,true);
    const start=place(rig.shadowHead[0]),end=place(rig.shadowHead.at(-1));
    const angle=Math.atan2(end[0]-start[0],end[2]-start[2])-
      Math.atan2(target[0]-sample.mouth[0],target[2]-sample.mouth[2]);
    assert.ok(Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)))<.07,'mouth follows the target across the table');
  }
});

test('the beacon stops in front of an occluder and otherwise keeps its reach',()=>{
  const pose=Float32Array.from([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
  const body=[{p:[2,BEACON_HEIGHT+.064,0],joint:0,radius:.4}];
  const reach=beaconReach(pose,body,[],0);
  assert.ok(reach>1 && reach<2);
  assert.equal(beaconReach(pose,body,[],Math.PI),BEACON_REACH);
});

test('the sea uses the authored oval water and rain point counts',()=>{
  const board=buildSeaBoard([3.72,4.67],[],[],[0,.045,IKI_TOWER_Z]);
  assert.equal(board.modes.filter(mode=>mode===0).length,9000);
  assert.equal(board.modes.filter(mode=>mode===1).length,4178);
  assert.equal(board.modes.filter(mode=>mode===4).length,2214);
  assert.equal(board.modes.filter(mode=>mode===5).length,2657);
  assert.equal(board.modes.filter(mode=>mode>=10).length,1670);
});
