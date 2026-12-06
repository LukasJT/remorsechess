import test from 'node:test'
import assert from 'node:assert/strict'
import {rankLeaderboard} from '../src/leaderboard.ts'

test('sparse leaderboards keep real entries at every rating without filling empty places',()=>{
  assert.deepEqual(rankLeaderboard([]),[])
  assert.deepEqual(rankLeaderboard([{name:'rising',rating:809},{name:'expert',rating:2435}]),[
    {name:'expert',rating:2435},{name:'rising',rating:809},
  ])
})

test('the public leaderboard caps at 100 and resolves tied ratings by name',()=>{
  const players=Array.from({length:103},(_,i)=>({name:'player'+String(i).padStart(3,'0'),rating:900+i}))
  const first={name:'Alice',rating:2300}
  const second={name:'Zora',rating:2300}
  const board=rankLeaderboard([...players,second,first])
  assert.equal(board.length,100)
  assert.deepEqual(board.slice(0,2),[first,second])
  assert.equal(board.at(-1)?.rating,905)
})
