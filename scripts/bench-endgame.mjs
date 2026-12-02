import assert from 'node:assert/strict'
import {chooseMove as challenger} from '../src/bot.ts'
import {initial,inCheck,play,bishopModes} from '../src/rules.ts'
import {random} from './bot-simulation.mjs'
const [reference,mode='standard',seedText='50221',sampleText='64']=process.argv.slice(2)
if(!reference)throw Error('Pass a reference bot module URL relative to this script')
if(mode!=='standard'&&!bishopModes.includes(mode))throw Error('Choose standard, devastate, or ordinary bishops')
const seed=Number(seedText), samples=Number(sampleText)
if(!Number.isInteger(seed)||seed<0||seed>0xffffffff||!Number.isInteger(samples)||samples<1||samples>512)
  throw Error('Supply an unsigned 32-bit seed and 1–512 positions')
const {chooseMove:incumbent}=await import(new URL(reference,import.meta.url))
if(typeof incumbent!=='function')throw Error('Reference module must export chooseMove')
const rng=random(seed)
const positions=[]
for(let i=0;positions.length<samples&&i<10_000;i++){
 const game=initial(undefined,mode==='standard'?undefined:mode)
 const side=positions.length%2?'black':'white'
 const opponent=side==='white'?'black':'white'
 const major=positions.length%4<2?'q':'r'
 game.side=side
 game.seen={}
 const piece=game.pieces.find(p=>p.side===side&&p.kind===major)
 game.pieces=[...game.pieces.filter(p=>p.kind==='k'),piece]
   .map(p=>({...p,moved:true,square:Math.floor(rng()*64)}))
 if(game.pieces.filter(p=>p.kind==='k').length!==2||new Set(game.pieces.map(p=>p.square)).size!==3||inCheck(game,'white')||inCheck(game,'black'))continue
 positions.push({game,side,opponent,major})
}
assert.equal(positions.length,samples)
const results=[]
for(const [index,{game,side,opponent,major}] of positions.entries()){
 const row={index,major,side}
 for(const [name,attacker] of [['old',incumbent],['new',challenger]]){
  let position=game,ply=0
  const dice=random(seed+index)
  for(;ply<70&&!position.result;ply++){
   const engine=position.side===side?attacker:incumbent
   const action=engine(position,position.side===side?'tactical':'rookie',()=>.7)
   if(!action)break
   position=play(position,action,()=>1+Math.floor(dice()*6)).game
  }
  row[name]={outcome:position.result?.winner===side?'win':position.result?.winner===opponent?'loss':position.result?'draw':'unfinished',plies:ply}
 }
 results.push(row)
 if((index+1)%16===0)console.error(mode, (index+1)+'/'+samples)
}
const summarize=key=>Object.fromEntries(['win','loss','draw','unfinished'].map(outcome=>
 [outcome,results.filter(row=>row[key].outcome===outcome).length]))
console.log(JSON.stringify({mode,seed,positions:samples,limit:70,reference:summarize('old'),candidate:summarize('new'),results}))
