import test from 'node:test'
import assert from 'node:assert/strict'
import {start,move,neighbors,winners} from './game.js'

test('setup and boundaries',()=>{
 for(let k=0;k<50;k++){
  const g=start()
  assert.equal(g.tiles.filter(t=>t===null).length,1)
  assert.equal(g.hidden[g.gap],null)
  assert.equal(new Set(g.hidden).size,13)
  assert.equal(g.hidden.filter(i=>i!==null).length,12)
  for(let n=0;n<36;n+=12)assert.equal(new Set(g.deck.slice(n,n+12).map(c=>c.id)).size,12)
 }
 assert.deepEqual(neighbors(7),[6,15])
})
test('adjacent moves, empty space and wrong treasure',()=>{
 const g=start(),[a,b]=neighbors(g.gap)
 const copy=structuredClone(g);move(g,0);assert.deepEqual(g,copy)
 g.hidden[a]=null;move(g,a);assert.equal(g.turn,0);move(g,copy.gap)
 g.hidden[b]=(g.deck[0].id+1)%12;move(g,b);assert.equal(g.turn,1);assert.equal(g.index,0)
})
test('match, storm and visible follow-up',()=>{
 const g=start(),[a]=neighbors(g.gap);g.hidden[a]=2
 g.deck=[{id:2,value:2},{id:2,value:3,storm:true}];move(g,a)
 assert.equal(g.rotation,1);assert.equal(g.index,2);assert.deepEqual(winners(g),[2])
 assert.equal(g.players[0].score,2);assert.equal(g.players[1].score,3)
})
test('solo miss discards card; score ties use cards',()=>{
 const g=start(1),[a]=neighbors(g.gap);g.hidden[a]=2;g.deck=[{id:1,value:2}];move(g,a)
 assert.equal(g.index,1);assert.equal(g.players[0].cards,0)
 g.players=[{score:3,cards:2},{score:3,cards:1}];assert.deepEqual(winners(g),[1])
})
