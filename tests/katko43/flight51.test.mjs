import test from 'node:test';
import assert from 'node:assert/strict';
import {cards,moves,act} from '../../src/katko/combat.mjs';
import {create46} from '../../src/katko/realm42.mjs';
import {scout39} from '../../src/katko/game.mjs';
import {startSites,coords} from '../../src/katko/land.mjs';
import {station37} from '../../src/katko/nav37.mjs';
import {reveal} from '../../src/katko/vision.mjs';
test('Lentäjä ylittää ehjän sivumuurin, mutta ei voi laskeutua seinälle tai toisen päälle',()=>{
 const g=create46(1800000123456,731), fort=startSites(g.seed).find(t=>t.kind==='fort');
 g.army=[24];g.ready[24]=5;g.troops42={24:5};
 reveal(g,...coords(fort.id));g.at=station37(g,fort.id);
 const b=scout39(g,fort.id);assert.ok(b?.field50 && b.blocks.includes(18));
 b.turn=0;b.command=false;b.units=b.units.slice(0,2);const [a,t]=b.units;
 a.cell=17;t.cell=20;assert.equal(moves(b).has(19),false);
 a.type=cards.findIndex(c=>c.moveMode==='fly');assert.ok(a.type>=0);
 const legal=moves(b);assert.equal(legal.has(18),false);assert.equal(legal.has(20),false);
 assert.ok(legal.has(19));assert.ok(act(b,19));assert.equal(a.cell,19);
});
