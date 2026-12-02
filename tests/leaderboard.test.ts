import test from 'node:test'
import assert from 'node:assert/strict'
import {fillLeaderboard,makeLeaderboardBots} from '../src/leaderboard.ts'

const roster=()=>{let n=0;return makeLeaderboardBots(()=>'bot'+Math.floor(n++/2)).Bullet}

test('labeled bots with unique names fill an empty top 100 from 2200 to 1350',()=>{
  const board=fillLeaderboard([],roster())
  assert.equal(board.length,100)
  assert.equal(board[0].rating,2200)
  assert.equal(board[99].rating,1350)
  assert.equal(new Set(board.map(p=>p.name)).size,100)
  assert.ok(board.every(p=>p.bot===true))
})

test('qualifying players keep their places and players below 1350 are left out',()=>{
  const board=fillLeaderboard([{name:'floor',rating:1350},{name:'below',rating:1349},{name:'BOT0',rating:1500}],roster())
  assert.equal(board.length,100)
  assert.deepEqual(board.filter(p=>!p.bot).map(p=>p.name),['BOT0','floor'])
  assert.ok(!board.some(p=>p.name==='bot0'))
  assert.ok(board.every((p,i)=>p.rating>=1350&&(i===0||board[i-1].rating>=p.rating)))
})

test('a full board of players has no bots, even when bots have higher ratings',()=>{
  const players=Array.from({length:101},(_,i)=>({name:'player'+i,rating:1350+i}))
  const board=fillLeaderboard(players,roster())
  assert.equal(board.length,100)
  assert.ok(board.every(p=>!p.bot))
  assert.equal(board[99].rating,1351)
})

test('the lowest bot stays at 1350 and each new player replaces only one bot',()=>{
  const bots=roster()
  let previous=new Set(bots.map(b=>b.name))
  for(let count=0;count<100;count++){
    const players=Array.from({length:count},(_,i)=>({name:'player'+i,rating:1600+i}))
    const board=fillLeaderboard(players,bots)
    const shown=board.filter(p=>p.bot)
    assert.equal(board.length,100)
    assert.equal(shown.length,100-count)
    assert.equal(shown.at(-1)!.rating,1350)
    if(count<99)assert.equal(shown[0].rating,2200)
    assert.ok(shown.every(b=>previous.has(b.name)))
    previous=new Set(shown.map(b=>b.name))
  }
})

test('pools have separate bot names and rating spreads within the same limits',()=>{
  let n=0
  const pools=Object.values(makeLeaderboardBots(()=>'bot'+n++))
  assert.equal(new Set(pools.flat().map(p=>p.name)).size,300)
  assert.equal(new Set(pools.map(pool=>pool.map(p=>p.rating).join(','))).size,3)
  for(const pool of pools){
    assert.equal(new Set(pool.map(p=>p.rating)).size,100)
    assert.equal(pool[0].rating,2200)
    assert.equal(pool.at(-1)?.rating,1350)
  }
})
