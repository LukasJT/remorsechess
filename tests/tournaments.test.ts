import assert from 'node:assert/strict'
import {test} from 'node:test'
import {pairRound,standings} from '../src/tournaments.ts'
import {updateChat} from '../src/game-chat.ts'
import {practiceDifficulty} from '../src/bot-levels.ts'

test('Swiss rounds distribute byes and score draws, wins and opponents’ points',()=>{
  const entries=['a','b','c','d','e'].map(id=>({player:{id,name:id,account:true}}))
  let match=0
  const id=()=>String(++match)
  const first=pairRound(entries,[],id,0)
  assert.equal(first.bye,'e')
  first.games[0].result={winner:'white',reason:'Resignation'}
  first.games[1].result={winner:null,reason:'Draw agreed'}
  const table=standings(entries,[first])
  assert.equal(table.find(row=>row.entry.player.id==='e')?.score,1)
  assert.equal(table.find(row=>row.entry.player.id==='c')?.tiebreak,.5)
  const second=pairRound(entries,[first],id,0)
  assert.notEqual(second.bye,first.bye)
  for(const game of second.games)
    assert.ok(!table.find(row=>row.entry.player.id===game.white)?.opponents.includes(game.black))
})

test('declining or closing chat ends consent for the rest of the game',()=>{
  const request=updateChat(undefined,'white','request',null,0)
  assert.equal(updateChat(request,'white','accept',null,0),undefined)
  const declined=updateChat(request,'black','decline',null,0)
  assert.equal(declined?.state,'closed')
  assert.equal(updateChat(declined,'white','request',null,10_000),undefined)
  const accepted=updateChat(request,'black','accept',null,0)
  assert.equal(updateChat(accepted,'white','close',null,0)?.state,'closed')
})

test('practice ratings select each intended tier through the 2400 target',()=>{
  assert.equal(practiceDifficulty(100),null)
  assert.equal(practiceDifficulty(1400),'expert')
  assert.equal(practiceDifficulty(1750),'ranked')
  assert.equal(practiceDifficulty(2000),'championship')
  assert.equal(practiceDifficulty(2400),'elite')
  assert.equal(practiceDifficulty(2200,()=>0),'elite')
  assert.equal(practiceDifficulty(2200,()=>.99),'championship')
  assert.equal(practiceDifficulty(150,()=>.04),'rookie')
  assert.equal(practiceDifficulty(150,()=>.06),null)
  assert.equal(practiceDifficulty(200,()=>.1,'ordinary'),null)
  assert.equal(practiceDifficulty(200,()=>.1,'devastate'),'rookie')
  assert.equal(practiceDifficulty(500),'rookie')
  assert.equal(practiceDifficulty(1900,()=>0),'championship')
  assert.equal(practiceDifficulty(1900,()=>.99),'ranked')
})
