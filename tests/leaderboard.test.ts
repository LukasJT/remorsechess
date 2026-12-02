import test from 'node:test'
import assert from 'node:assert/strict'
import {fillLeaderboard,makeLeaderboardBots} from '../src/leaderboard.ts'

const roster=()=>{let n=0;return makeLeaderboardBots(()=>'bot'+Math.floor(n++/2)).Bullet}

test('labeled bots with unique names fill an empty top 100 across the pool rating range',()=>{
  const board=fillLeaderboard([],roster())
  assert.equal(board.length,100)
  assert.ok(Math.abs(board[0].rating-2200)<=15)
  assert.equal(board[0].rating-board[99].rating,850)
  assert.equal(new Set(board.map(p=>p.name)).size,100)
  assert.ok(board.every(p=>p.bot===true))
})

test('qualifying players keep their places and players below the pool floor are left out',()=>{
  const bots=roster()
  const floor=bots.at(-1)!.rating
  const board=fillLeaderboard([{name:'floor',rating:floor},{name:'below',rating:floor-1},{name:'BOT0',rating:1500}],bots)
  assert.equal(board.length,100)
  assert.deepEqual(board.filter(p=>!p.bot).map(p=>p.name),['BOT0','floor'])
  assert.ok(!board.some(p=>p.name==='bot0'))
  assert.ok(board.every((p,i)=>p.rating>=floor&&(i===0||board[i-1].rating>=p.rating)))
})

test('a full board of players has no bots, even when bots have higher ratings',()=>{
  const bots=roster()
  const floor=bots.at(-1)!.rating
  const players=Array.from({length:101},(_,i)=>({name:'player'+i,rating:floor+i}))
  const board=fillLeaderboard(players,bots)
  assert.equal(board.length,100)
  assert.ok(board.every(p=>!p.bot))
  assert.equal(board[99].rating,floor+1)
})

test('the lowest bot stays at the pool floor and each new player replaces only one bot',()=>{
  const bots=roster()
  let previous=new Set(bots.map(b=>b.name))
  for(let count=0;count<100;count++){
    const players=Array.from({length:count},(_,i)=>({name:'player'+i,rating:1600+i}))
    const board=fillLeaderboard(players,bots)
    const shown=board.filter(p=>p.bot)
    assert.equal(board.length,100)
    assert.equal(shown.length,100-count)
    assert.equal(shown.at(-1)!.rating,bots.at(-1)!.rating)
    if(count<99)assert.equal(shown[0].rating,bots[0].rating)
    assert.ok(shown.every(b=>previous.has(b.name)))
    previous=new Set(shown.map(b=>b.name))
  }
})

test('each pool has distinct names and its own randomized ceiling and floor',()=>{
  let n=0
  const pools=makeLeaderboardBots(()=>'bot'+n++)
  assert.equal(new Set(Object.values(pools).flat().map(p=>p.name)).size,300)
  for(const [pool,center] of [['Bullet',2200],['Blitz',2300],['Rapid',2100]] as const){
    const bots=pools[pool]
    assert.equal(new Set(bots.map(p=>p.rating)).size,100)
    assert.ok(Math.abs(bots[0].rating-center)<=15)
    assert.equal(bots[0].rating-bots.at(-1)!.rating,850)
  }
  const floorGap=pools.Bullet.at(-1)!.rating-pools.Rapid.at(-1)!.rating
  assert.ok(Math.abs(floorGap-100)<=30)
  const rerated=makeLeaderboardBots(()=>{throw Error('Expected existing names')},pools)
  assert.deepEqual(rerated.Bullet.map(bot=>bot.name),pools.Bullet.map(bot=>bot.name))
})
