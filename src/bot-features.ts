import { file,inCheck,officialRules,rank,squares,type Game,type Kind,type Side } from './rules.ts'

export const prior=[
  100,315,335,505,935, // material
  -23,-60,38,-36,15,-9, // conditions, rescues and Berserker threshold
  5,5,13,29,12,8, // piece placement, development and pawn structure
  24,-85,-10,-26,9,39, // king safety, tempo and bonus phase
]
export const modernPrior=prior.map((weight,i)=>i===2?290:weight).concat([36,30,18,15])
const unit:Record<Kind,number>={p:1,n:3.15,b:3.35,r:5.05,q:9.35,k:0}
const material:Record<Kind,number>={p:0,n:1,b:2,r:3,q:4,k:0}
const knightSteps=[[-1,-2],[1,-2],[-2,-1],[2,-1],[-2,1],[2,1],[-1,2],[1,2]]
export function features(game:Game):Float64Array{
  const modern=game.rulesVersion>=4
  const diagonalShame=officialRules(game.rulesVersion)
  const vector=new Float64Array(modern?modernPrior.length:prior.length)
  const board=squares(game)
  const pawns:{white:number[][];black:number[][]}={white:Array.from({length:8},()=>[]),black:Array.from({length:8},()=>[])}
  const bishops:{white:number[];black:number[]}={white:[],black:[]}
  for(const p of game.pieces){
    if(p.kind==='p')pawns[p.side][file(p.square)].push(p.side==='white'?rank(p.square):7-rank(p.square))
    if(p.kind==='b'&&p.mood!=='devastated'&&p.mood!=='bloodlust')bishops[p.side].push(p.square)
  }
  const kings=modern?game.pieces.filter(p=>p.kind==='k'):[]
  for(const p of game.pieces){
    const sign=p.side==='white'?1:-1
    const other=p.side==='white'?'black':'white'
    const x=file(p.square),y=rank(p.square)
    const advancement=p.side==='white'?y:7-y
    const center=3.5-Math.abs(x-3.5)+3.5-Math.abs(y-3.5)
    const value=unit[p.kind]
    if(modern&&p.kind!=='k'&&p.kind!=='b'&&p.mood!=='psychopath'&&p.mood!=='bloodlust'){
      const threatened=bishops[other].some(s=>diagonalShame
        ?Math.max(Math.abs(file(s)-x),Math.abs(rank(s)-y))===1
        :Math.abs(file(s)-x)+Math.abs(rank(s)-y)===1)
      const covered=bishops[p.side].some(s=>Math.abs(file(s)-x)<=1&&Math.abs(rank(s)-y)<=1)
      const rallied=kings.some(k=>k.side===p.side&&Math.abs(file(k.square)-x)<=1&&Math.abs(rank(k.square)-y)<=1)
      if(threatened&&!covered&&!rallied)vector[23]-=sign*value*(p.mood==='devastated'?2.7:p.mood==='guilty'?1.7:.6)
      if(covered&&threatened)vector[24]+=sign*value
      if(rallied)vector[25]+=sign*value*.3
      if(p.kind==='n'&&!p.roll&&!p.reacted&&!p.reborn&&p.kills===0)vector[26]+=sign
    }
    const rescue=()=>bishops[p.side].some(s=>s!==p.square&&Math.abs(file(s)-x)<=1&&Math.abs(rank(s)-y)<=1)
    if(p.kind!=='k')vector[material[p.kind]]+=sign
    if(p.mood==='guilty'){vector[5]+=sign*value;if(rescue())vector[9]+=sign*value}
    if(p.mood==='devastated'){
      vector[6]+=sign*value*(1.15-.1*p.rescue)
      if(rescue())vector[9]+=sign*value
    }
    if(p.mood==='psychopath'){
      vector[7]+=sign*value
      if(p.kills>=2)vector[10]+=sign*value
    }
    if(p.mood==='bloodlust')vector[8]+=sign*value
    const usable=p.mood==='devastated'?0:p.mood==='bloodlust'?.3:1
    if(p.kind==='n'||p.kind==='b')vector[11]+=sign*usable*(center-2)
    if(p.kind==='p'){
      vector[12]+=sign*usable*advancement
      const enemyFiles=pawns[other].slice(Math.max(0,x-1),Math.min(8,x+2))
      if(advancement>=3&&enemyFiles.every(rows=>rows.every(row=>7-row<=advancement)))vector[14]+=sign*usable*(advancement-2)
      if(!pawns[p.side][x-1]?.length&&!pawns[p.side][x+1]?.length)vector[19]+=sign
    }
    if((p.kind==='n'||p.kind==='b')&&p.moved)vector[13]+=sign*usable
    if(p.kind==='r'&&!pawns[p.side][x].length)vector[15]+=sign*usable
    if(p.kind==='n'&&usable){
      for(const [dx,dy] of knightSteps){
        if(x+dx<0||x+dx>7||y+dy<0||y+dy>7)continue
        const target=board[(y+dy)*8+x+dx]
        if(!target||target.side!==p.side)vector[16]+=sign*usable
      }
    }
    if(p.kind==='k'){
      if(p.moved&&(x===2||x===6)&&advancement<=1)vector[17]+=sign
      if(p.rescue)vector[18]+=sign*(rescue()?2:12/p.rescue)
      if(inCheck(game,p.side))vector[20]+=sign*4
      if(game.pieces.length<12)vector[20]-=sign*center*.1
    }
  }
  vector[21]=game.side==='white'?1:-1
  vector[22]=game.bonus===null?0:vector[21]
  return vector
}
// When a healthy major piece is enough to win, drive the lone king to the edge and bring support.
function conversionPressure(game:Game):number{
  if(!officialRules(game.rulesVersion)||game.pieces.length!==3)return 0
  const major=game.pieces.find(p=>p.kind==='q'||p.kind==='r')
  if(!major||major.mood!=='normal')return 0
  const attacker=game.pieces.find(p=>p.kind==='k'&&p.side===major.side)
  const defender=game.pieces.find(p=>p.kind==='k'&&p.side!==major.side)
  if(!attacker||!defender||attacker.mood!=='normal'||defender.mood!=='normal')return 0
  const x=file(defender.square), y=rank(defender.square)
  const edge=Math.abs(x-3.5)+Math.abs(y-3.5)
  const distance=Math.abs(file(attacker.square)-x)+Math.abs(rank(attacker.square)-y)
  return (major.side==='white'?1:-1)*(22*edge+14*(14-distance))
}

export function valueOf(game:Game,side:Side,weights:readonly number[],convertEndgame=false):number {
  if(game.result)return game.result.winner===null?0:game.result.winner===side?25_000:-25_000
  const values=features(game)
  let score=0
  for(let i=0;i<values.length;i++)score+=values[i]*(weights[i]??0)
  if(convertEndgame)score+=conversionPressure(game)
  return side==='white'?score:-score
}
