import {parentPort,workerData} from 'node:worker_threads'
import {CURRENT_RULES,initial,legal,play,captureRollRequired,captureTarget} from '../src/rules.ts'
import {chooseMove} from '../src/bot.ts'
import {features,modernPrior as prior,valueOf} from '../src/bot-features.ts'
import {random} from './bot-simulation.mjs'

const rollFrom=rng=>1+Math.floor(6*rng())
const captureFaces=[[1,1/6],[2,2/6],[4,2/6],[6,1/6]]
const ordinaryFace=[[4,1]]
function teacher(game,noise,rng,weights){
  const side=game.side
  let best, bestScore=-Infinity
  for(const action of legal(game)){
    const capture=captureTarget(game,action)
    const first=captureRollRequired(game,action,capture)
    let score=(rng()-.5)*noise
    for(const [face,p] of first?captureFaces:ordinaryFace){
      const next=play(game,action,()=>face).game
      let value=valueOf(next,side,weights)
      if(next.bonus!==null&&next.side===side&&legal(next).some(move=>(()=>{const victim=captureTarget(next,move);return victim?.kind==='k'&&victim.side!==side})())){
        value=25_000
      }
      score+=p*value
    }
    if(score>bestScore){bestScore=score;best=action}
  }
  return best
}
const {start,games,plies,seed,champion,bishops,searchTeacher}=workerData
const batch=[]
for(let id=start;id<start+games;id++){
  const gameSeed=(seed+Math.imul(id+1,0x9e3779b1))>>>0
  const dice=random(gameSeed),policy=random(gameSeed^0x47e21)
  const scenario=id%8
  const white=scenario===0||scenario===2||scenario===3?prior:champion
  const black=scenario===1||scenario===2||scenario===3?prior:champion
  let game=initial(CURRENT_RULES,bishops), ply=0
  const rows=[]
  for(;ply<plies&&!game.result;ply++){
    const weights=game.side==='white'?white:black
    const action=searchTeacher&&ply>=8&&(ply+id)%16===0
      ?chooseMove(game,'rookie',policy,weights)
      :teacher(game,ply<10?90:55,policy,weights)
    if(!action)break
    if(ply>=8&&ply%3===2)rows.push({x:[...features(game)],ply})
    game=play(game,action,()=>rollFrom(dice)).game
  }
  const result=game.result?.winner==='white'?1:game.result?.winner==='black'?0:.5
  const cutoff=!game.result
  const terminal=valueOf(game,'white',prior)
  for(const row of rows){
    const staticScore=row.x.reduce((total,value,i)=>total+value*prior[i],0)
    const baseline=1/(1+Math.exp(-staticScore/470))
    const final=cutoff?1/(1+Math.exp(-terminal/570)):result
    const influence=(cutoff?.46:.83)*Math.exp(-(ply-row.ply)/130)
    row.y=baseline*(1-influence)+influence*final
  }
  batch.push({id,cutoff,rows})
}
parentPort.postMessage(batch)
