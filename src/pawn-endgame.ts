import {file,rank,searchActions,searchOutcomes,type Action,type Game,type SearchAction,type Side} from './rules.ts'
import {pawnEndgameData,pawnEndgameRules} from './pawn-endgame-data.ts'

export const pawnEndgameSize=24*64*64*2
export function pawnEndgameIndex(pawn:number,attacker:number,defender:number,defendersTurn:boolean){
  const mirror=file(pawn)>=4?7:0
  pawn^=mirror
  return ((((rank(pawn)-1)*4+file(pawn))*64+(attacker^mirror))*64+(defender^mirror))*2+Number(defendersTurn)
}

let table:string|undefined

export function pawnEndgameDistance(game:Game):{side:Side;distance:number|null}|undefined{
  if(game.rulesVersion!==pawnEndgameRules||game.result||game.bonus!==null||game.pieces.length!==3)return
  if(game.pieces.some(p=>p.mood!=='normal'||p.justDevastated))return
  const pawn=game.pieces.find(p=>p.kind==='p')
  if(!pawn)return
  const attacker=game.pieces.find(p=>p.kind==='k'&&p.side===pawn.side)
  const defender=game.pieces.find(p=>p.kind==='k'&&p.side!==pawn.side)
  if(!attacker||!defender)return
  const flip=pawn.side==='black'?56:0
  const square=pawn.square^flip
  if(rank(square)===0||rank(square)===7||rank(square)===1&&pawn.moved)return
  table??=atob(pawnEndgameData)
  const value=table.charCodeAt(pawnEndgameIndex(square,attacker.square^flip,defender.square^flip,game.side!==pawn.side))
  if(!Number.isFinite(value)||value===255)return
  return {side:pawn.side,distance:value?value-1:null}
}

// A successful promotion leaves a queen or rook the defender cannot capture immediately.
export function safeMajorPromotion(game:Game,side:Side):boolean{
  if(game.result)return game.result.winner===side
  const major=game.pieces.find(p=>p.side===side&&(p.kind==='q'||p.kind==='r'))
  return Boolean(major&&!searchActions(game).some(move=>move.validated.taken?.id===major.id))
}

export function pawnEndgameMove(game:Game,moves:SearchAction[]):Action|undefined{
  const position=pawnEndgameDistance(game)
  if(!position)return
  const attacking=position.side===game.side
  if(attacking&&position.distance===null)return
  let best:Action|undefined
  let bestDistance=attacking?Infinity:-Infinity
  for(const move of moves){
    const [{game:next}]=searchOutcomes(game,move)
    let distance:number|null=null
    if(next.result?.winner===position.side||move.action.type==='move'&&move.action.promotion&&safeMajorPromotion(next,position.side)){
      distance=0
    }else if(!next.result){
      distance=pawnEndgameDistance(next)?.distance??null
    }
    if(!attacking&&distance===null)return move.action
    if(distance===null)continue
    // Earlier repetitions and the live quiet-move clock can shorten the available route.
    if(attacking&&next.quiet+distance>=100)continue
    if(attacking?distance<bestDistance:distance>bestDistance){
      best=move.action
      bestDistance=distance
    }
  }
  return best
}
