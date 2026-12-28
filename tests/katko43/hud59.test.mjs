import test from 'node:test';
import assert from 'node:assert/strict';
import {available42} from '../../server/katko43/campaign.mjs';
import {starterDraft} from '../../src/cards/equipment.mjs';
import {usvavala} from '../../src/cards/usvavala.mjs';
import {cityLayout46} from '../../src/katko/city46layout.mjs';
import {deckPlan41} from '../../src/katko/deck41.mjs';

const kaiku=id=>({hero:{...usvavala.find(h=>h.name==='Kaiku'),id,packId:'usvavala'},draft:starterDraft,condition:{spent:0}});
test('Kaiku: return a reason for each unavailable print but never offer its id for assignment',()=>{
 const heroes=['free','raid','duel','broken','patrol','forge','queue','dungeon','repair'].map(kaiku);
 heroes[3].condition.spent=16;heroes[8].condition.repairingRounds=1;
 const profile={heroes,hideout:{patrol:{heroIds:['patrol']}},pendingUpgrade:{targetId:'forge'},binder:{heroes:[kaiku('album')]}};
 const slot=id=>({profile:'me',draft:{hero:{id}}});
 const table={round:{phase:'FIGHT',slots:[slot('raid')]},waitlist:[slot('queue')],dungeon:{members:[{profileId:'me',heroId:'dungeon'}]}};
 const held=[];
 assert.deepEqual([...available42(profile,table,'me',['duel'],held).keys()],['free']);
 assert.equal(held.length,9);assert.equal(new Set(held.map(h=>h.reason)).size,9);
 assert.ok(held.every(h=>h.name==='Kaiku'&&h.tier===3&&h.reason));
});
test('Wide display: left quest and travel dock, hero fans, lanes and compact tools do not overlap',()=>{
 for(const [w,h] of [[1152,720],[1440,900],[1920,1080],[3478,1680]]){
  const v=deckPlan41(w,h,false,true);cityLayout46(v);
  assert.ok(v.dock59.x+v.dock59.w<=v.heroes[0].x+1);
  assert.ok(v.heroes[1].x+v.heroes[1].w<=v.rows[0].header.x+1);
  assert.ok(v.tools.w<=w*.21);
 }
});
