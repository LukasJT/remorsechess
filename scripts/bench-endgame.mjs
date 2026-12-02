import assert from 'node:assert/strict'
import {chooseMove as challenger} from '../src/bot.ts'
import {initial,inCheck,play,bishopModes} from '../src/rules.ts'
import {random} from './bot-simulation.mjs'
import {pawnEndgameDistance} from '../src/pawn-endgame.ts'
import {majorEndgameDistance} from '../src/major-endgame.ts'
const [reference,mode='standard',seedText='50221',sampleText='64',suite='major']=process.argv.slice(2)
if(!reference)throw Error('Pass a reference bot module URL relative to this script')
if(mode!=='standard'&&!bishopModes.includes(mode))throw Error('Choose standard, devastate, or ordinary bishops')
if(!['major','major-optimal','pawn','pawn-defense'].includes(suite))throw Error('Choose major, major-optimal, pawn, or pawn-defense endgames')
const defending=suite==='pawn-defense'
const pawnSuite=suite.startsWith('pawn')
const optimalDefense=suite==='major-optimal'
const seed=Number(seedText), samples=Number(sampleText)
if(!Number.isInteger(seed)||seed<0||seed>0xffffffff||!Number.isInteger(samples)||samples<1||samples>512)
  throw Error('Supply an unsigned 32-bit seed and 1–512 positions')
const {chooseMove:incumbent}=await import(new URL(reference,import.meta.url))
if(typeof incumbent!=='function')throw Error('Reference module must export chooseMove')
const rng=random(seed)
const positions=[]
const sampled=new Set()
for(let i=0;positions.length<samples&&i<10_000;i++){
 const game=initial(undefined,mode==='standard'?undefined:mode)
 const side=positions.length%2?'black':'white'
 const opponent=side==='white'?'black':'white'
 const major=pawnSuite?'p':positions.length%4<2?'q':'r'
 game.side=defending?opponent:side
 game.seen={}
 const piece=game.pieces.find(p=>p.side===side&&p.kind===major)
 game.pieces=[...game.pieces.filter(p=>p.kind==='k'),piece].map(p=>{
  const square=Math.floor(rng()*64)
  return {...p,square,moved:p.kind!=='p'||(square>>3)!==(side==='white'?1:6)}
 })
 if(game.pieces.filter(p=>p.kind==='k').length!==2||new Set(game.pieces.map(p=>p.square)).size!==3||inCheck(game,'white')||inCheck(game,'black'))continue
 if(pawnSuite){
  const strategy=pawnEndgameDistance(game)
  if(!strategy||(strategy.distance===null)!==defending)continue
 }else if(optimalDefense){
  const key=major+side+game.pieces.map(p=>p.square).join(',')
  if(sampled.has(key))continue
  sampled.add(key)
  assert.ok(majorEndgameDistance(game)?.distance,'Every legal, unchecked queen or rook attacking start can force mate')
 }
 positions.push({game,side,opponent,major})
}
assert.equal(positions.length,samples)
const results=[]
for(const [index,{game,side,opponent,major}] of positions.entries()){
 const row={index,major,side}
 const evaluatedSide=defending?opponent:side
 for(const [name,engine] of [['old',incumbent],['new',challenger]]){
  let position=game,ply=0,promoted=false
  const dice=random(seed+index)
  for(;ply<70&&!position.result;ply++){
   const evaluated=position.side===evaluatedSide
   const choose=evaluated?engine:defending||optimalDefense?challenger:incumbent
   const action=choose(position,evaluated||defending||optimalDefense?'tactical':'rookie',()=>.7)
   if(!action)break
   if(action.promotion)promoted=true
   position=play(position,action,()=>1+Math.floor(dice()*6)).game
  }
  if(name==='new'&&optimalDefense){
   assert.equal(position.result?.reason,'Checkmate')
   assert.equal(position.result.winner,side)
   assert.equal(ply,majorEndgameDistance(game).distance)
  }
  row[name]={outcome:position.result?.winner===evaluatedSide?'win':position.result?.winner?'loss':position.result?'draw':'unfinished',plies:ply,promoted}
 }
 results.push(row)
 if((index+1)%16===0)console.error(mode, (index+1)+'/'+samples)
}
const summarize=key=>Object.fromEntries(['win','loss','draw','unfinished'].map(outcome=>
 [outcome,results.filter(row=>row[key].outcome===outcome).length]))
const meanMateActions=key=>{
 const wins=results.filter(row=>row[key].outcome==='win')
 return wins.length?wins.reduce((total,row)=>total+row[key].plies,0)/wins.length:null
}
console.log(JSON.stringify({mode,suite,seed,positions:samples,limit:70,reference:summarize('old'),candidate:summarize('new'),
 meanMateActions:{reference:meanMateActions('old'),candidate:meanMateActions('new')},results}))
