import {createHash} from 'node:crypto'
import {mkdir,readFile,rename,writeFile} from 'node:fs/promises'
import {availableParallelism} from 'node:os'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {Worker} from 'node:worker_threads'
import {modernPrior as prior} from '../src/bot-features.ts'
import {CURRENT_RULES,bishopModes} from '../src/rules.ts'
import {modernWeights,officialWeights} from '../src/bot-model.ts'

const {positionals,values}=parseArgs({allowPositionals:true,options:{
  seed:{type:'string',default:'6149347'}, threads:{type:'string'}, checkpoint:{type:'string'}, output:{type:'string'}, bishops:{type:'string',default:'standard'}, incumbent:{type:'boolean'}, refine:{type:'boolean'},
}})
const requested=Number(positionals[0]??4096)
const seed=Number(values.seed)
const threads=Number(values.threads??Math.max(1,Math.min(6,availableParallelism()-1)))
if(positionals.length>1||!Number.isInteger(requested)||requested<8||requested>50_000)throw Error('Choose 8–50000 training games')
if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('Choose an unsigned 32-bit seed')
if(!Number.isInteger(threads)||threads<1||threads>32)throw Error('Choose 1–32 workers')

const mode=values.bishops
if(mode!=='standard'&&!bishopModes.includes(mode))throw Error('Choose standard, devastate, or ordinary bishops')
const bishops=mode==='standard'?undefined:mode
const champion=values.incumbent?officialWeights[mode]:modernWeights
const batchSize=128
const plies=160
const batches=Array.from({length:Math.ceil(requested/batchSize)},(_,index)=>{
  const start=index*batchSize
  return {start,games:Math.min(batchSize,requested-start)}
})
if(values.checkpoint){
  await mkdir(values.checkpoint,{recursive:true})
  const sourceHash=createHash('sha256')
  for(const path of ['bot-selfplay-worker.mjs','bot-simulation.mjs','../src/bot-features.ts','../src/bot.ts','../src/bot-levels.ts','../src/rules.ts']){
    sourceHash.update(await readFile(new URL(path,import.meta.url)))
  }
  const manifest=join(values.checkpoint,'manifest.json')
  const config=JSON.stringify({seed,plies,batchSize,champion,searchTeacher:Boolean(values.incumbent),mode,rulesVersion:CURRENT_RULES,source:sourceHash.digest('hex')})
  try{
    await writeFile(manifest,config,{flag:'wx'})
  }catch(error){
    if(error.code!=='EEXIST')throw error
    if(await readFile(manifest,'utf8')!==config)throw Error('Checkpoint belongs to a different training configuration')
  }
}

function simulate(batch){
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./bot-selfplay-worker.mjs',import.meta.url),{workerData:{...batch,plies,seed,champion,bishops,searchTeacher:Boolean(values.incumbent)}})
    worker.once('message',resolve)
    worker.once('error',reject)
    worker.once('exit',code=>reject(Error('Self-play worker stopped before reporting its batch ('+code+')')))
  })
}
async function collect(batch){
  if(!values.checkpoint)return simulate(batch)
  // Full-size batches can be reused when the requested total grows.
  const path=join(values.checkpoint,batch.start+'-'+batch.games+'.json')
  try{
    return JSON.parse(await readFile(path,'utf8'))
  }catch(error){
    if(error.code!=='ENOENT')throw error
  }
  const games=await simulate(batch)
  const temp=path+'.'+process.pid+'.tmp'
  await writeFile(temp,JSON.stringify(games))
  await rename(temp,path)
  return games
}

let next=0, completed=0
const output=new Array(batches.length)
await Promise.all(Array.from({length:Math.min(threads,batches.length)},async()=>{
  while(next<batches.length){
    const index=next++
    const batch=batches[index]
    output[index]=await collect(batch)
    completed+=batch.games
    if(completed===requested||completed%1024===0)console.error(`Self-play ${completed}/${requested}`)
  }
}))
const games=output.flat()
const training=games.filter(game=>game.id%7!==0).flatMap(game=>game.rows)
const validation=games.filter(game=>game.id%7===0).flatMap(game=>game.rows)
if(!training.length||!validation.length)throw Error('Self-play did not yield enough positions')
const fitted=champion.slice()
const logistic=x=>1/(1+Math.exp(-x))
const probability=(row,weights)=>{
  let score=0
  for(let i=0;i<weights.length;i++)score+=row.x[i]*weights[i]
  return logistic(score/470)
}
const loss=(rows,weights)=>rows.reduce((sum,row)=>sum+(probability(row,weights)-row.y)**2,0)/rows.length

// Regularize toward the prior (or the incumbent when refining) and select on held-out games.
let best=fitted.slice(), bestLoss=loss(validation,best)
for(let round=0;round<260;round++){
  const grad=new Float64Array(prior.length)
  for(const row of training){
    const prediction=probability(row,fitted)
    const error=prediction-row.y
    const gradient=values.refine?4*error*prediction*(1-prediction):error
    for(let i=0;i<fitted.length;i++)grad[i]+=gradient*row.x[i]
  }
  for(let i=0;i<fitted.length;i++){
    const anchor=values.refine?champion[i]:prior[i]
    const penalty=(fitted[i]-anchor)*(i<5?.12:.035)
    const update=(grad[i]*470/training.length+penalty)*.24
    const max=i<5?prior[i]*.27:Math.max(20,Math.abs(prior[i])*.63)
    const floor=prior[i]>0?Math.max(prior[i]-max,prior[i]*.25):prior[i]-max
    const ceiling=prior[i]<0?Math.min(prior[i]+max,prior[i]*.25):prior[i]+max
    fitted[i]=Math.max(floor,Math.min(ceiling,fitted[i]-update))
  }
  const validationError=loss(validation,fitted)
  if(validationError<bestLoss){bestLoss=validationError;best=fitted.slice()}
}
const weights=best.map(value=>Number(value.toFixed(2)))
const stats={
  mode,rulesVersion:CURRENT_RULES,refine:Boolean(values.refine),games:games.length,completed:games.filter(game=>!game.cutoff).length,
  trainingPositions:training.length,validationPositions:validation.length,seed,plies,
  priorError:loss(validation,prior),championError:loss(validation,champion),trainedError:loss(validation,weights),
}
console.log(JSON.stringify({stats,weights}))
if(values.output){
  await writeFile(values.output,'// Generated by scripts/train-bot.mjs.\nexport const trainedWeights = '+JSON.stringify(weights)+'\nexport const trainingStats = '+JSON.stringify(stats)+'\n')
}
