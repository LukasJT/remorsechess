import {availableParallelism} from 'node:os'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {CURRENT_RULES,bishopModes,initial,legal,play} from '../src/rules.ts'
import {chooseMove,difficulties} from '../src/bot.ts'
import {modernWeights as trainedWeights} from '../src/bot-model.ts'
import {modernPrior as baselineWeights} from '../src/bot-features.ts'
import {random} from './bot-simulation.mjs'

if(isMainThread){
  const {positionals,values}=parseArgs({allowPositionals:true,options:{
    candidate:{type:'string'}, seed:{type:'string',default:'918373'}, plies:{type:'string',default:'160'},
    threads:{type:'string'}, bishops:{type:'string',default:'standard'},
  }})
  const [opponent='prior',count='24',level='tactical',opening='mixed']=positionals
  const games=Number(count), seed=Number(values.seed), plies=Number(values.plies)
  const requestedThreads=Number(values.threads??Math.max(1,Math.min(6,availableParallelism()-1)))
  if(positionals.length>4||!Number.isInteger(games)||games<2||games%2||!Object.hasOwn(difficulties,level))throw Error('Supply an even game count and valid level')
  if(!['initial','mixed'].includes(opening)||!Number.isInteger(plies)||plies<6)throw Error('Supply initial or mixed openings and at least six plies')
  if(!Number.isInteger(seed)||seed<0||seed>0xffffffff||!Number.isInteger(requestedThreads)||requestedThreads<1||requestedThreads>32)throw Error('Supply an unsigned 32-bit seed and 1–32 workers')
  const mode=values.bishops
  if(mode!=='standard'&&!bishopModes.includes(mode))throw Error('Choose standard, devastate, or ordinary bishops')
  const bishops=mode==='standard'?undefined:mode
  const threads=Math.min(games/2,requestedThreads)
  let finished=0
  const candidate=values.candidate&&pathToFileURL(resolve(values.candidate)).href
  const jobs=Array.from({length:threads},(_,index)=>new Promise((resolve,reject)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:{opponent,level,start:index,count:games/2,threads,opening,candidate,seed,plies,bishops}})
    worker.on('message',message=>{
      if(message){
        resolve(message)
      }else{
        finished+=2
        if(finished%16===0)console.error(`Benchmark ${finished}/${games}`)
      }
    })
    worker.once('error',reject)
    worker.once('exit',code=>reject(Error('Benchmark worker stopped before reporting its matches ('+code+')')))
  }))
  const pairs=(await Promise.all(jobs)).flat()
  const results=pairs.flat()
  const countResult=result=>results.filter(game=>game.result===result).length
  const wins=countResult('win'), losses=countResult('loss'), draws=countResult('draw'), capped=countResult('unfinished')
  // Count a capped game as a half point only for this estimate. Report the underlying outcomes separately.
  const pairScores=pairs.map(pair=>pair.reduce((sum,game)=>sum+(game.result==='win'?1:game.result==='loss'?0:.5),0)/2)
  const score=(wins+.5*(draws+capped))/games
  const variance=pairs.length>1?pairScores.reduce((sum,result)=>sum+(score-result)**2,0)/(pairs.length-1):null
  const margin=variance===null?null:1.96*Math.sqrt(variance/pairs.length)
  const elo=probability=>probability>0&&probability<1?Math.round(400*Math.log10(probability/(1-probability))):null
  const actions=results.reduce((sum,result)=>sum+result.actions,0)
  console.log(JSON.stringify({
    level,games,opponent,opening,mode,rulesVersion:CURRENT_RULES,seed,plies,wins,losses,draws,capped,score,
    relativeElo:elo(score),relativeElo95:margin===null?null:[elo(score-margin),elo(score+margin)],
    averageMoveMs:actions?Math.round(results.reduce((sum,result)=>sum+result.elapsed,0)/actions):null,
  }))
}else{
  const {opponent,level,start,count,threads,opening,candidate,seed,plies,bishops}=workerData
  const candidateWeights=candidate?(await import(candidate)).trainedWeights:trainedWeights
  if(!Array.isArray(candidateWeights)||candidateWeights.length!==trainedWeights.length||!candidateWeights.every(Number.isFinite)){
    throw Error('Candidate must export a valid trainedWeights array')
  }
  const knownLevel=Object.hasOwn(difficulties,opponent)
  const old=opponent==='prior'||opponent==='champion'||knownLevel?null:(await import(new URL(opponent,import.meta.url).href)).chooseMove
  const other=opponent==='prior'?(game,rng)=>chooseMove(game,level,rng,baselineWeights):
    opponent==='champion'?(game,rng)=>chooseMove(game,level,rng,trainedWeights):
    knownLevel?(game,rng)=>chooseMove(game,opponent,rng):
    (game,rng)=>old(game,level,rng)
  const results=[]
  for(let i=start;i<count;i+=threads){
    const pairSeed=(seed+Math.imul(i+1,0x9e3779b1))>>>0
    const chooseOpening=random(pairSeed^0x372d)
    let initialPosition=initial(CURRENT_RULES,bishops)
    for(let ply=0;opening==='mixed'&&ply<4;ply++){
      const moves=legal(initialPosition)
      const action=moves[Math.floor(chooseOpening()*moves.length)]
      initialPosition=play(initialPosition,action,()=>1+Math.floor(chooseOpening()*6)).game
    }
    const pair=[]
    for(const playAs of ['white','black']){
      const die=random(pairSeed), oursRng=random(pairSeed^0xace7), otherRng=random(pairSeed^0xace7)
      let game=initialPosition, elapsed=0, actions=0
      for(let ply=opening==='mixed'?4:0;ply<plies&&!game.result;ply++){
        const ours=game.side===playAs
        const started=performance.now()
        const action=ours?chooseMove(game,level,oursRng,candidateWeights):other(game,otherRng)
        if(ours){elapsed+=performance.now()-started;actions++}
        if(!action)break
        game=play(game,action,()=>1+Math.floor(die()*6)).game
      }
      const result=game.result?.winner===playAs?'win':game.result?.winner?'loss':game.result?'draw':'unfinished'
      pair.push({result,elapsed,actions})
    }
    results.push(pair)
    parentPort.postMessage(null)
  }
  parentPort.postMessage(results)
}
