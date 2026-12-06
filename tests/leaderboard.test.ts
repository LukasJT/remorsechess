import test from 'node:test'
import assert from 'node:assert/strict'
import {fillLeaderboard,rankLeaderboard} from '../src/leaderboard.ts'

test('sparse leaderboards keep real entries at every rating without filling empty places',()=>{
  assert.deepEqual(rankLeaderboard([]),[])
  assert.deepEqual(rankLeaderboard([{name:'rising',rating:809},{name:'expert',rating:2435}]),[
    {name:'expert',rating:2435},{name:'rising',rating:809},
  ])
})

test('the public leaderboard caps at 50 and resolves tied ratings by name',()=>{
  const players=Array.from({length:103},(_,i)=>({name:'player'+String(i).padStart(3,'0'),rating:900+i}))
  const first={name:'Alice',rating:2300}
  const second={name:'Zora',rating:2300}
  const board=rankLeaderboard([...players,second,first])
  assert.equal(board.length,50)
  assert.deepEqual(board.slice(0,2),[first,second])
  assert.equal(board.at(-1)?.rating,955)
})

test('simulated entries fill only the remaining places below real accounts',()=>{
  const players=[{name:'Alice',rating:1900},{name:'low-ranked',rating:809}]
  const rows=fillLeaderboard('Rapid',players,[{name:'alice',rating:2000},{name:'different',rating:2100}])
  assert.equal(rows.length,50)
  assert.deepEqual(rows.slice(0,2),players)
  assert.equal(rows[2].name,'different')
  const filler=rows.slice(2)
  assert.ok(filler.every(row=>row.bot&&row.rating<809))
  assert.equal(new Set(rows.map(row=>row.name.toLowerCase())).size,50)
  const full=Array.from({length:50},(_,i)=>({name:'Ranked '+i,rating:1500-i}))
  assert.deepEqual(fillLeaderboard('Rapid',full),full)
  assert.ok(fillLeaderboard('Rapid',[]).every(row=>row.bot))
})
