import {mkdir,readFile,rename,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {availableParallelism} from 'node:os'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {CURRENT_RULES,bishopModes,initial,legal,play} from '../src/rules.ts'
import {chooseMove,difficulties} from '../src/bot.ts'
import {practiceDifficulty} from '../src/bot-levels.ts'
import {modernWeights as trainedWeights,activeOfficialWeights,officialWeights} from '../src/bot-model.ts'
import {modernPrior as baselineWeights} from '../src/bot-features.ts'
import {random} from './bot-simulation.mjs'

if(isMainThread){
  const {positionals,values}=parseArgs({allowPositionals:true,options:{
    candidate:{type:'string'}, seed:{type:'string',default:'918373'}, plies:{type:'string',default:'160'},
    threads:{type:'string'}, checkpoint:{type:'string'}, practice:{type:'boolean'}, 'initial-model':{type:'boolean'}, bishops:{type:'string',default:'standard'},
  }})
  const [opponent='prior',count='24',level='tactical',opening='mixed']=positionals
  const games=Number(count), seed=Number(values.seed), plies=Number(values.plies)
  const requestedThreads=Number(values.threads??Math.max(1,Math.min(6,availableParallelism()-1)))
  const practice=Boolean(values.practice)
  const initialModel=Boolean(values['initial-model'])
  const validTarget=value=>/^\d+$/.test(value)&&Number(value)>=100&&Number(value)<=2400
  const validPlayers=practice?[opponent,level].every(validTarget):Object.hasOwn(difficulties,level)
  if(positionals.length>4||!Number.isInteger(games)||games<2||games%2||!validPlayers)throw Error('Supply an even game count and valid level')
  if(!['initial','mixed','endgame'].includes(opening)||!Number.isInteger(plies)||plies<6)throw Error('Supply initial, mixed, or endgame positions and at least six plies')
  if(!Number.isInteger(seed)||seed<0||seed>0xffffffff||!Number.isInteger(requestedThreads)||requestedThreads<1||requestedThreads>32)throw Error('Supply an unsigned 32-bit seed and 1–32 workers')
  const mode=values.bishops
  if(mode!=='standard'&&!bishopModes.includes(mode))throw Error('Choose standard, devastate, or ordinary bishops')
  const bishops=mode==='standard'?undefined:mode
  const candidate=values.candidate&&pathToFileURL(resolve(values.candidate)).href
  const configuration={opponent,level,opening,candidate,seed,plies,bishops,practice,initialModel}
  const pairCount=games/2
  const pairs=new Array(pairCount)
  const checkpoint=values.checkpoint
  let finished=0
  const pairPath=index=>resolve(checkpoint,'pair-'+index+'.json')
  if(checkpoint){
    await mkdir(checkpoint,{recursive:true})
    const source=createHash('sha256')
    for(const file of ['bench-bot.mjs','bot-simulation.mjs','../src/rules.ts','../src/bot.ts','../src/bot-model.ts','../src/bot-features.ts','../src/bot-levels.ts','../src/pawn-endgame.ts','../src/pawn-endgame-data.ts','../src/major-endgame.ts','../src/major-endgame-data.ts']){
      source.update(await readFile(new URL(file,import.meta.url)))
    }
    if(candidate)source.update(await readFile(new URL(candidate)))
    if(!practice&&!['prior','champion','incumbent'].includes(opponent)&&!Object.hasOwn(difficulties,opponent)){
      source.update(await readFile(new URL(opponent,import.meta.url)))
    }
    const manifest=resolve(checkpoint,'manifest.json')
    const expected=JSON.stringify({...configuration,source:source.digest('hex')})
    try{await writeFile(manifest,expected,{flag:'wx'})}
    catch(error){
      if(error.code!=='EEXIST')throw error
      if(await readFile(manifest,'utf8')!==expected)throw Error('Checkpoint belongs to a different benchmark configuration')
    }
    for(let index=0;index<pairCount;index++){
      try{
        pairs[index]=JSON.parse(await readFile(pairPath(index),'utf8'))
        finished+=2
      }catch(error){
        if(error.code!=='ENOENT')throw error
      }
    }
  }
  const pending=Array.from({length:pairCount},(_,index)=>index).filter(index=>!pairs[index])
  const threads=Math.min(pending.length,requestedThreads)
  let writes=Promise.resolve()
  let writeFailure
  const jobs=Array.from({length:threads},(_,index)=>new Promise((resolveWorker,reject)=>{
    const indexes=pending.filter((_,offset)=>offset%threads===index)
    const worker=new Worker(new URL(import.meta.url),{workerData:{...configuration,indexes}})
    worker.on('message',({index,pair})=>{
      pairs[index]=pair
      finished+=2
      if(checkpoint){
        const file=pairPath(index)
        writes=writes.then(async()=>{
          const temporary=file+'.'+process.pid+'.tmp'
          await writeFile(temporary,JSON.stringify(pair))
          await rename(temporary,file)
        }).catch(error=>{writeFailure??=error})
      }
      if(finished%16===0||games<16||finished===games)console.error(`Benchmark ${finished}/${games}`)
    })
    worker.once('error',reject)
    worker.once('exit',code=>code===0?resolveWorker():reject(Error('Benchmark worker exited with code '+code)))
  }))
  await Promise.all(jobs)
  await writes
  if(writeFailure)throw writeFailure
  const results=pairs.flat()
  const countResult=result=>results.filter(game=>game.result===result).length
  const wins=countResult('win'), losses=countResult('loss'), draws=countResult('draw'), capped=countResult('unfinished')
  const knownScore=wins+.5*draws
  const decidedScore=games===capped?null:knownScore/(games-capped)
  const scoreBounds=[knownScore/games,(knownScore+capped)/games]
  // Keep the half-point estimate for comparison. The interval also covers every possible result of unfinished games.
  const score=(knownScore+.5*capped)/games
  const margin=Math.sqrt(Math.log(40)/(2*pairs.length))
  const score95=[Math.max(0,scoreBounds[0]-margin),Math.min(1,scoreBounds[1]+margin)]
  const elo=probability=>probability>0&&probability<1?Math.round(400*Math.log10(probability/(1-probability))):null
  const actions=results.reduce((sum,result)=>sum+result.actions,0)
  console.log(JSON.stringify({
    level,games,opponent,opening,practice,initialModel,mode,rulesVersion:CURRENT_RULES,seed,plies,wins,losses,draws,capped,score,decidedScore,scoreBounds,score95,
    relativeElo:elo(score),relativeElo95:score95.map(elo),
    averageMoveMs:actions?Math.round(results.reduce((sum,result)=>sum+result.elapsed,0)/actions):null,
  }))
}else{
  const {opponent,level,indexes,opening,candidate,seed,plies,bishops,practice,initialModel}=workerData
  const candidateWeights=candidate?(await import(candidate)).trainedWeights:trainedWeights
  if(!Array.isArray(candidateWeights)||candidateWeights.length!==trainedWeights.length||!candidateWeights.every(Number.isFinite)){
    throw Error('Candidate must export a valid trainedWeights array')
  }
  const practiceMove=(game,rng,target,weights)=>{
    const difficulty=practiceDifficulty(Number(target),rng,game.bishops)
    if(difficulty)return chooseMove(game,difficulty,rng,weights)
    const moves=legal(game)
    return moves[Math.floor(rng()*moves.length)]
  }
  const incumbent=officialWeights[bishops??'standard']
  const model=(initialModel?officialWeights:activeOfficialWeights)[bishops??'standard']
  const knownLevel=Object.hasOwn(difficulties,opponent)
  const old=practice||opponent==='prior'||opponent==='champion'||opponent==='incumbent'||knownLevel?null:(await import(new URL(opponent,import.meta.url).href)).chooseMove
  const oursMove=(game,rng)=>practice?practiceMove(game,rng,level,candidate?candidateWeights:model):chooseMove(game,level,rng,candidate?candidateWeights:model)
  const other=practice?(game,rng)=>practiceMove(game,rng,opponent,model):
    opponent==='incumbent'?(game,rng)=>chooseMove(game,level,rng,incumbent):
    opponent==='prior'?(game,rng)=>chooseMove(game,level,rng,baselineWeights):
    opponent==='champion'?(game,rng)=>chooseMove(game,level,rng,trainedWeights):
    knownLevel?(game,rng)=>chooseMove(game,opponent,rng):
    (game,rng)=>old(game,level,rng)
  for(const i of indexes){
    const pairSeed=(seed+Math.imul(i+1,0x9e3779b1))>>>0
    const chooseOpening=random(pairSeed^0x372d)
    let initialPosition=initial(CURRENT_RULES,bishops)
    if(opening==='endgame'){
      // Seeded legal playouts give both players the same sparse position.
      let sampled
      for(let attempt=0;attempt<32&&!sampled;attempt++){
        let position=initial(CURRENT_RULES,bishops)
        for(let ply=0;ply<480&&!position.result;ply++){
          if(position.pieces.length<=9){sampled=position;break}
          const moves=legal(position)
          if(!moves.length)break
          const action=moves[Math.floor(chooseOpening()*moves.length)]
          position=play(position,action,()=>1+Math.floor(chooseOpening()*6)).game
        }
      }
      if(!sampled)throw Error('Could not sample an unfinished endgame for seed '+pairSeed)
      initialPosition=sampled
    }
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
        const action=ours?oursMove(game,oursRng):other(game,otherRng)
        if(ours){elapsed+=performance.now()-started;actions++}
        if(!action)break
        game=play(game,action,()=>1+Math.floor(die()*6)).game
      }
      const result=game.result?.winner===playAs?'win':game.result?.winner?'loss':game.result?'draw':'unfinished'
      pair.push({result,elapsed,actions})
    }
    parentPort.postMessage({index:i,pair})
  }
}
