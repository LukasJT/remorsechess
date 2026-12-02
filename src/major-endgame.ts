import {file,rank,searchOutcomes,type Action,type Game,type SearchAction,type Side} from './rules.ts'
import {majorEndgameData,majorEndgameRules} from './major-endgame-data.ts'

export const majorEndgameSize=10*64*64*2
export type Major='q'|'r'

export function majorEndgameIndex(major:number,attacker:number,defender:number,defendersTurn:boolean){
  const mirror=(file(major)>=4?7:0)^(rank(major)>=4?56:0)
  major^=mirror
  attacker^=mirror
  defender^=mirror
  if(file(major)>rank(major)){
    const transpose=(square:number)=>file(square)*8+rank(square)
    major=transpose(major)
    attacker=transpose(attacker)
    defender=transpose(defender)
  }
  const y=rank(major)
  const triangle=y*(y+1)/2+file(major)
  return ((triangle*64+attacker)*64+defender)*2+Number(defendersTurn)
}

const tables:Partial<Record<Major,string>>={}

export function majorEndgameDistance(game:Game):{side:Side;distance:number|null}|undefined{
  if(game.rulesVersion!==majorEndgameRules||game.result||game.bonus!==null||game.pieces.length!==3)return
  if(game.pieces.some(p=>p.mood!=='normal'||p.justDevastated))return
  const major=game.pieces.find(p=>p.kind!=='k')
  if(!major||major.kind!=='q'&&major.kind!=='r')return
  const attacker=game.pieces.find(p=>p.kind==='k'&&p.side===major.side)
  const defender=game.pieces.find(p=>p.kind==='k'&&p.side!==major.side)
  if(!attacker||!defender)return
  // The symmetric table assumes the attacking pair cannot castle.
  if(major.kind==='r'&&!attacker.moved&&!major.moved)return
  const table=tables[major.kind]??=atob(majorEndgameData[major.kind])
  const value=table.charCodeAt(majorEndgameIndex(major.square,attacker.square,defender.square,game.side!==major.side))
  if(!Number.isFinite(value)||value===255)return
  return {side:major.side,distance:value?value-1:null}
}

export function majorEndgameMove(game:Game,moves:SearchAction[]):Action|undefined{
  const position=majorEndgameDistance(game)
  if(!position)return
  const attacking=position.side===game.side
  if(attacking&&position.distance===null)return
  let best:Action|undefined
  let bestDistance=attacking?Infinity:-Infinity
  for(const move of moves){
    const [{game:next}]=searchOutcomes(game,move)
    const distance=next.result?.winner===position.side?0:majorEndgameDistance(next)?.distance??null
    if(attacking&&distance===0)return move.action
    if(!attacking&&(distance===null||distance>0&&next.quiet+distance>100))return move.action
    if(distance===null||attacking&&distance>0&&next.quiet+distance>100)continue
    if(attacking?distance<bestDistance:distance>bestDistance){
      best=move.action
      bestDistance=distance
    }
  }
  return best
}
