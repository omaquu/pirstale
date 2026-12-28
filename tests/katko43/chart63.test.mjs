import test from 'node:test';
import assert from 'node:assert/strict';
import {reveal} from '../../src/katko/vision.mjs';
import {pan63,chartVisible63} from '../../src/katko/chart63.mjs';

test('pan to the edge of explored terrain and back without changing chart or position',()=>{
 const g={strategy46:{},chart:{},at:'-3,16',ap:7};reveal(g,-3,16,5.35);
 const before=structuredClone(g),v={x:-3,y:16,z:1};
 for(let i=0;i<5;i++)pan63(g,v,35,16);
 assert.ok(chartVisible63(g,v.x,v.y)&&v.x>=2&&v.x<4);
 pan63(g,v,1,16);assert.equal(v.x,1);
 assert.deepEqual(g,before);
 pan63({},v,-124,63);assert.deepEqual(v,{x:-124,y:63,z:1});
});
test('pan to discoveries, recover from a stale position, never reveal cells',()=>{
 const g={strategy46:{},chart:{},at:'16,3'};reveal(g,16,3,2);reveal(g,32,1,2);
 const v={x:156,y:-800};pan63(g,v,132,-810);assert.equal(v.x,16);
 pan63(g,v,32,1);assert.deepEqual(v,{x:32,y:1});
});
