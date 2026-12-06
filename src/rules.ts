export type Side = 'white' | 'black'
export type Kind = 'p' | 'n' | 'b' | 'r' | 'q' | 'k'
export type Mood = 'normal' | 'devastated' | 'guilty' | 'psychopath' | 'bloodlust'
export type Piece = { id: number; side: Side; kind: Kind; square: number; mood: Mood; roll: number; kills: number; rescue: number; moved: boolean; reacted?: boolean; reborn?: boolean; justDevastated?: boolean }
export type Action = { type: 'move'; from: number; to: number; promotion?: Kind } | { type: 'absolve'; from: number; to: number } | { type: 'end' }
export type Result = { winner: Side | null; reason: string }
export type Ep = { pawn: number; square: number; target: number }
export const LEGACY_RULES = 3
export const MANUAL_ABSOLUTION_RULES = 4
export const IMMEDIATE_ABSOLUTION_RULES = 5
const DELAYED_ABSOLUTION_RULES = 6
export const OFFICIAL_RULES = 7
export const CURRENT_RULES = OFFICIAL_RULES
export type RulesVersion = 1 | 2 | typeof LEGACY_RULES | typeof MANUAL_ABSOLUTION_RULES | typeof IMMEDIATE_ABSOLUTION_RULES | typeof DELAYED_ABSOLUTION_RULES | typeof OFFICIAL_RULES
export const automaticAbsolution = (version:RulesVersion) => version >= IMMEDIATE_ABSOLUTION_RULES
export const delayedAbsolution = (version:RulesVersion) => version >= DELAYED_ABSOLUTION_RULES
export const officialRules = (version:RulesVersion) => version >= OFFICIAL_RULES
// A Berserker may skip its extra move under the official rules. A Bloodlusted Berserker may not.
export const bonusIsRequired = (game:Game) => game.rulesVersion >= 3 &&
  (!officialRules(game.rulesVersion) || game.pieces.some(p=>p.id===game.bonus&&p.mood==='bloodlust'))
// Optional modes where bishops can capture. Leaving this unset means the newest rules.
// 'devastate': capturing a bishop still devastates. 'ordinary': it is like any other capture.
export const bishopModes = ['devastate','ordinary'] as const
export type BishopRules = typeof bishopModes[number]
export type Game = { rulesVersion: RulesVersion; pieces: Piece[]; side: Side; bonus: number | null; turn: number; ep: Ep | null; nextEp: Ep | null; quiet: number; irreversible: boolean; seen: Record<string, number>; result: Result | null; shameAtStart?: ShameContacts; bishopContacts?: BishopContacts; bishops?: BishopRules }
type ShameContacts = Record<number, number[]>
// Bishop id to the ids of the pieces it has stayed beside since the start of its side's last turn.
type BishopContacts = Record<number, number[]>
export type RuleEffect = { kind: 'mercy' | 'shame' | 'conversion' | 'protection' | 'rally' | 'bishop-capture' | 'absolution'; square: number; mood?: Mood }
export type Event = { turn: number; side: Side; action: Action; text: string; roll?: number; mood?: Mood; capture?: Piece; captureState?: {mood:Mood; originalRoll:number; kills:number}; vanished: Piece[]; effects?: RuleEffect[] }
export const opposite = (side: Side): Side => side === 'white' ? 'black' : 'white'
export const file = (square: number) => square % 8
export const rank = (square: number) => Math.floor(square / 8)
export const name = (square: number) => 'abcdefgh'[file(square)] + (rank(square) + 1)
const boards=new WeakMap<Piece[],(Piece|undefined)[]>()
export function squares(game:Game):readonly (Piece|undefined)[]{
  let board=boards.get(game.pieces)
  if(!board){
    board=new Array<Piece|undefined>(64)
    for(const p of game.pieces)board[p.square]=p
    boards.set(game.pieces,board)
  }
  return board
}
export const at=(game:Game,square:number)=>squares(game)[square]
export const moodNames: Record<Mood, string> = { normal:'Unaffected', devastated:'Devastated', guilty:'Guilt-Ridden', psychopath:'Berserker', bloodlust:'Bloodlusted' }
const reactionForRoll=(roll:number):Mood=>roll===1?'devastated':roll<4?'guilty':roll===6?'psychopath':'normal'
export function assignedReaction(piece:Piece):Mood|undefined{
  if(piece.mood==='bloodlust')return 'bloodlust'
  return piece.roll?reactionForRoll(piece.roll):undefined
}
const canCapture = (game:Game,p:Piece) => p.mood !== 'devastated' && p.mood !== 'guilty' && (game.rulesVersion<4 || p.kind!=='b' || game.bishops!==undefined)
const distressed = (p:Piece) => p.mood==='guilty' || p.mood==='devastated'
const beside = (a:number,b:number) => Math.max(Math.abs(file(a)-file(b)),Math.abs(rank(a)-rank(b)))===1
const directlyBeside = (a:number,b:number) => Math.abs(file(a)-file(b))+Math.abs(rank(a)-rank(b))===1
const berserk = (p:Piece) => p.mood==='psychopath'||p.mood==='bloodlust'
const canAbsolve = (bishop:Piece) => bishop.kind==='b'&&bishop.mood!=='devastated'&&!berserk(bishop)
export const canCaptureKing = (version:RulesVersion) => version===2||version===3||officialRules(version)
const promotions: Kind[] = ['q', 'r', 'b', 'n']

export function initial(rulesVersion: RulesVersion = CURRENT_RULES, bishops?: BishopRules): Game {
  const game: Game = { rulesVersion, pieces: [], side: 'white', bonus: null, turn: 1, ep: null, nextEp: null, quiet: 0, irreversible: false, seen: {}, result: null, ...(bishops?{bishops}:{}) }
  const back: Kind[] = ['r','n','b','q','k','b','n','r']
  for (const side of ['white', 'black'] as const) {
    for (let column = 0; column < 8; column++) {
      for (const [kind, row] of [[back[column], side === 'white' ? 0 : 7], ['p', side === 'white' ? 1 : 6]] as [Kind, number][]) {
        game.pieces.push({ id: game.pieces.length, side, kind, square: row * 8 + column, mood: 'normal', roll: 0, kills: 0, rescue: 0, moved: false })
      }
    }
  }
  game.seen[key(game)] = 1
  return game
}

function geometry(game: Game, p: Piece, to: number, capture: boolean): boolean {
  const dx = file(to) - file(p.square), dy = rank(to) - rank(p.square)
  const x = Math.abs(dx), y = Math.abs(dy)
  if (!x && !y) return false
  switch (p.kind) {
    case 'k': return x <= 1 && y <= 1
    case 'n': return x * y === 2
    case 'p': {
      const step = p.side === 'white' ? 1 : -1
      if (capture) return x === 1 && dy === step
      return !x && (dy === step || (dy === 2 * step && !p.moved && rank(p.square) === (step === 1 ? 1 : 6) && !at(game, p.square + step * 8)))
    }
    case 'b': if (x !== y) return false; break
    case 'r': if (x && y) return false; break
    case 'q': if (x && y && x !== y) return false; break
  }
  const stride = Math.sign(dx) + 8 * Math.sign(dy)
  for (let square = p.square + stride; square !== to; square += stride) if (at(game, square)) return false
  return true
}

function attacked(game: Game, square: number, by: Side): boolean {
  return game.pieces.some(p => p.side === by && (p.kind === 'k' || canCapture(game,p)) && geometry(game, p, square, true))
}
export function inCheck(game: Game, side: Side): boolean {
  const king = game.pieces.find(p => p.side === side && p.kind === 'k')
  return !king || attacked(game, king.square, opposite(side))
}

function victim(game: Game, p: Piece, to: number): Piece | undefined {
  const occupant = at(game, to)
  if (occupant) return occupant
  if (p.kind !== 'p' || game.ep?.target !== to || !geometry(game, p, to, true)) return
  return game.pieces.find(v => v.kind === 'p' && v.side !== p.side && v.id === game.ep?.pawn && v.square === game.ep.square)
}

function castle(game: Game, king: Piece, to: number): Piece | undefined {
  const start = king.side === 'white' ? 4 : 60
  const offset = to - start
  if (king.kind !== 'k' || king.square !== start || king.moved || Math.abs(offset) !== 2 || game.bonus !== null || inCheck(game, king.side)) return
  const rook = at(game, start + (offset > 0 ? 3 : -4))
  if (!rook || rook.kind !== 'r' || rook.side !== king.side || rook.moved || ['devastated','bloodlust'].includes(rook.mood)) return
  const step = Math.sign(offset)
  for (let square = start + step; square !== rook.square; square += step) if (at(game, square)) return
  const intermediate = { ...game, pieces: game.pieces.map(p => p.id === king.id ? { ...p, square: start + step } : p) }
  if (!inCheck(intermediate, king.side)) return rook
}

function applyBoard(game: Game, action: Exclude<Action, { type:'end' }>, p: Piece, taken?: Piece, rook?: Piece): Game {
  const pieces = game.pieces.filter(piece => piece.id !== taken?.id).map(piece => {
    if (action.type === 'absolve' && piece.square === action.to) return { ...piece, mood: 'normal' as const, rescue: 0 }
    if (action.type === 'move' && piece.id === p.id) return { ...piece, square: action.to, moved: true, kind: action.promotion ?? piece.kind }
    if (rook && piece.id === rook.id) return { ...piece, square: (action.to + action.from) / 2, moved: true }
    return piece
  })
  return { ...game, pieces }
}

type MovePreview = { next:Game; actor?:Piece; taken?:Piece }
function preview(game:Game,action:Action):MovePreview|undefined {
  if (game.result) return
  if (action.type === 'end') return game.bonus !== null && !bonusIsRequired(game) ? { next: game } : undefined
  if (!Number.isInteger(action.from) || !Number.isInteger(action.to) || action.to < 0 || action.to > 63) return
  const p = at(game, action.from)
  if (!p || p.side !== game.side || p.mood === 'devastated' || (game.bonus !== null && p.id !== game.bonus)) return
  let taken: Piece | undefined, rook: Piece | undefined
  if (action.type === 'absolve') {
    const target = at(game, action.to)
    if (automaticAbsolution(game.rulesVersion) || game.bonus !== null || p.kind !== 'b' || p.mood === 'bloodlust' || !target || target.side !== p.side || target.id === p.id ||
      !distressed(target) || !beside(p.square,target.square)) return
  } else {
    taken = victim(game, p, action.to)
    if (taken?.kind === 'k' && (!canCaptureKing(game.rulesVersion) || game.bonus !== p.id ||
      (taken.side === p.side && !(officialRules(game.rulesVersion) && p.mood === 'bloodlust')))) return
    if ((taken && (!canCapture(game,p) || (taken.side === p.side && p.mood !== 'bloodlust'))) || (!taken && p.mood === 'bloodlust')) return
    if (!taken && p.kind === 'k' && Math.abs(action.from - action.to) === 2) {
      rook = castle(game, p, action.to)
      if (!rook) return
    } else if (!geometry(game, p, action.to, Boolean(taken))) return
    const promotes = p.kind === 'p' && rank(action.to) === (p.side === 'white' ? 7 : 0)
    if (promotes ? !promotions.includes(action.promotion as Kind) : action.promotion !== undefined) return
  }
  const next = applyBoard(game, action, p, taken, rook)
  // Capturing a king ends the game at once, so the mover's own king no longer needs to be safe.
  if (taken?.kind === 'k' && officialRules(game.rulesVersion)) return { next, actor: p, taken }
  const position=game.rulesVersion===IMMEDIATE_ABSOLUTION_RULES?absolveNeighbors(next):next
  if ((game.rulesVersion>=4 && action.type==='absolve') || !inCheck(position, game.side)) return { next, actor: p, taken }
}

const directions={
  n:[[-1,-2],[1,-2],[-2,-1],[2,-1],[-2,1],[2,1],[-1,2],[1,2]],
  r:[[-1,0],[1,0],[0,-1],[0,1]],
  b:[[-1,-1],[-1,1],[1,-1],[1,1]],
}
const allDirections=[...directions.r,...directions.b]
function* moveTargets(game:Game,p:Piece):Generator<number>{
  const x=file(p.square),y=rank(p.square)
  const valid=(f:number,r:number)=>f>=0&&f<8&&r>=0&&r<8
  const single=p.kind==='n'||p.kind==='k'
  if(p.kind==='p'){
    const forward=p.side==='white'?1:-1
    for(const step of [1,2])if(valid(x,y+step*forward))yield (y+step*forward)*8+x
    for(const dx of [-1,1])if(valid(x+dx,y+forward))yield (y+forward)*8+x+dx
    return
  }
  const lines=p.kind==='q'||p.kind==='k'?allDirections:directions[p.kind]
  for(const [dx,dy] of lines){
    for(let step=1;valid(x+dx*step,y+dy*step);step++){
      const target=(y+dy*step)*8+x+dx*step
      yield target
      if(single||at(game,target))break
    }
  }
  if(p.kind==='k'&&!p.moved&&x===4){yield p.square-2;yield p.square+2}
}
function* legalActions<T>(game:Game,only:number|undefined,emit:(action:Action,validated:MovePreview)=>T):Generator<T>{
  if(game.result)return
  if(game.bonus!==null&&only===undefined&&!bonusIsRequired(game))yield emit({type:'end'},{next:game})
  for(const p of game.pieces){
    if(p.side!==game.side||p.mood==='devastated'||(only!==undefined&&p.square!==only)||(game.bonus!==null&&game.bonus!==p.id))continue
    for(const to of moveTargets(game,p)){
      const kinds=p.kind==='p'&&(rank(to)===0||rank(to)===7)?promotions:[undefined]
      for(const promotion of kinds){
        const action:Action=promotion?{type:'move',from:p.square,to,promotion}:{type:'move',from:p.square,to}
        const validated=preview(game,action)
        if(validated)yield emit(action,validated)
      }
    }
    if(!automaticAbsolution(game.rulesVersion)&&p.kind==='b'&&game.bonus===null&&p.mood!=='bloodlust'){
      for(const target of game.pieces){
        if(target.side!==p.side||!distressed(target))continue
        const action:Action={type:'absolve',from:p.square,to:target.square}
        const validated=preview(game,action)
        if(validated)yield emit(action,validated)
      }
    }
  }
}
const actionOnly=(action:Action)=>action
export const legal=(game:Game,only?:number):Action[]=>[...legalActions(game,only,actionOnly)]
const hasLegal=(game:Game,only?:number)=>!legalActions(game,only,actionOnly).next().done

export type SearchAction={action:Action;validated:MovePreview}
const withPreview=(action:Action,validated:MovePreview):SearchAction=>({action,validated})
export const searchActions=(game:Game):SearchAction[]=>[...legalActions(game,undefined,withPreview)]

function hasTurnMove(game:Game):boolean {
  if(game.rulesVersion!==MANUAL_ABSOLUTION_RULES)return hasLegal(game)
  const absolutions:Action[]=[]
  for(const action of legalActions(game,undefined,actionOnly)){
    if(action.type==='move')return true
    if(action.type==='absolve')absolutions.push(action)
  }
  // An absolution changes only one friendly piece's mobility. If a cure unlocks
  // a legal board move, only the piece making that move needs to be cured.
  return absolutions.some(action=>{
    const cured=preview(game,action)!.next
    for(const move of legalActions(cured,undefined,actionOnly)){
      if(move.type==='move')return true
    }
    return false
  })
}

export function captureTarget(game:Game,action:Action):Piece|undefined{
  if(action.type!=='move')return
  const actor=at(game,action.from)
  if(actor)return victim(game,actor,action.to)
}

export function captureRollRequired(game:Game,action:Action,taken=captureTarget(game,action)):boolean {
  if(action.type!=='move'||!taken)return false
  const actor=at(game,action.from)
  if(!actor||actor.roll)return false
  if(game.rulesVersion<4)return true
  // The official rules never set `reacted`: capturing a bishop is temporary, so that piece still rolls later.
  if(officialRules(game.rulesVersion)&&at(game,action.to)?.id!==taken.id)return false
  return !actor.reacted&&actor.kind!=='k'&&(actor.kind!=='b'||game.bishops!==undefined)&&action.promotion!=='b'&&
    (taken.kind!=='b'||game.bishops==='ordinary')&&taken.mood!=='devastated'&&
    (actor.kind!=='n'||actor.reborn===true||actor.kills>0)
}

function recordEffect(event:Event, effect:RuleEffect) {
  (event.effects??=[]).push(effect)
}

function absolved(piece:Piece,event?:Event):Piece {
  if(event)recordEffect(event,{kind:'absolution',square:piece.square,mood:'normal'})
  return {...piece,mood:'normal',rescue:0}
}

function absolveNeighbors(game:Game,event?:Event):Game {
  if(!game.pieces.some(distressed))return game
  // Healing a distressed bishop can let it heal another neighbor on the same move.
  let pieces=game.pieces
  for(;;){
    const bishops=pieces.filter(canAbsolve)
    let changed=false
    const healed=pieces.map(piece=>{
      if(!distressed(piece)||!bishops.some(bishop=>bishop.side===piece.side&&beside(bishop.square,piece.square)))return piece
      changed=true
      return absolved(piece,event)
    })
    if(!changed)return pieces===game.pieces?game:{...game,pieces,irreversible:true}
    pieces=healed
  }
}

function absolveAfterReply(before:Game,next:Game,event:Event) {
  const side=opposite(before.side)
  if(!next.pieces.some(piece=>piece.side===side&&distressed(piece)))return
  const bishops=next.pieces.filter(piece=>{
    if(piece.side!==side||!canAbsolve(piece))return false
    const previous=at(before,piece.square)
    return previous?.id===piece.id&&canAbsolve(previous)
  })
  if(!bishops.length)return
  // The replying side cannot move either member of an opposing pair, even on a bonus move.
  // Check both positions so a captured bishop or teammate cannot complete the absolution.
  next.pieces=next.pieces.map(piece=>{
    if(piece.side!==side||!distressed(piece))return piece
    const previous=at(before,piece.square)
    if(previous?.id!==piece.id||!distressed(previous)||!bishops.some(bishop=>beside(bishop.square,piece.square)))return piece
    next.irreversible=true
    return absolved(piece,event)
  })
}

function collectShame(game:Game):ShameContacts {
  const contacts:ShameContacts={}
  for(const bishop of game.pieces){
    if(bishop.kind!=='b'||bishop.mood==='devastated'||berserk(bishop))continue
    const x=file(bishop.square),y=rank(bishop.square)
    for(const square of [x>0?bishop.square-1:-1,x<7?bishop.square+1:-1,y>0?bishop.square-8:-1,y<7?bishop.square+8:-1]){
      const target=at(game,square)
      if(target&&target.side!==bishop.side&&target.kind!=='k'&&target.kind!=='b'&&!berserk(target)){
        (contacts[target.id]??=[]).push(bishop.id)
      }
    }
  }
  return contacts
}

function resetReaction(piece:Piece):Piece {
  return {...piece,mood:'normal',roll:0,kills:0,rescue:0,reacted:false,reborn:true,...(piece.justDevastated===undefined?{}:{justDevastated:false})}
}

function rally(game:Game,event:Event) {
  const kings=game.pieces.filter(piece=>piece.kind==='k')
  let changed=false
  const pieces=game.pieces.map(piece=>{
    if(!distressed(piece)||!kings.some(king=>king.side===piece.side&&beside(king.square,piece.square)))return piece
    changed=true
    recordEffect(event,{kind:'rally',square:piece.square,mood:'normal'})
    return {...piece,mood:'normal' as const,rescue:0,...(piece.justDevastated===undefined?{}:{justDevastated:false})}
  })
  if(changed){game.pieces=pieces;game.irreversible=true}
}

function devastate(piece:Piece):Piece {
  return {...piece,mood:'devastated',rescue:3,justDevastated:true}
}

function neighbors(game:Game,square:number):Piece[] {
  const found:Piece[]=[]
  const x=file(square),y=rank(square)
  for(let row=Math.max(0,y-1);row<=Math.min(7,y+1);row++){
    for(let column=Math.max(0,x-1);column<=Math.min(7,x+1);column++){
      const piece=at(game,row*8+column)
      if(piece&&piece.square!==square)found.push(piece)
    }
  }
  return found
}

function bishopAffects(game:Game,bishop:Piece,target:Piece):boolean {
  if(!canAbsolve(bishop)||!beside(bishop.square,target.square))return false
  if(target.side===bishop.side)return distressed(target)
  if(target.kind==='k'||target.kind==='b'||berserk(target))return false
  // A friendly bishop beside the target nullifies shame.
  return !neighbors(game,target.square).some(p=>p.side===target.side&&canAbsolve(p))
}

function bishopContacts(game:Game,side:Side):BishopContacts {
  const contacts:BishopContacts={}
  for(const bishop of game.pieces){
    if(bishop.side!==side||bishop.kind!=='b')continue
    const targets=neighbors(game,bishop.square).filter(target=>bishopAffects(game,bishop,target)).map(target=>target.id)
    if(targets.length)contacts[bishop.id]=targets
  }
  return contacts
}

// Official rules: a full turn runs from the start of one of a side's turns to the start of its next.
// A bishop must stay on its square for that whole turn. Its neighbor may move but must end each turn beside it.
function finishFullTurn(before:Game,next:Game,event:Event,changedByCapture:number|undefined) {
  const returning=opposite(before.side)
  const previousContacts=Object.entries(before.bishopContacts??bishopContacts(before,before.side))
  if(!previousContacts.length&&!next.pieces.some(p=>p.side===returning&&p.mood==='devastated')){
    next.bishopContacts=bishopContacts(next,returning)
    return
  }
  const kept:BishopContacts={}
  for(const [id,targets] of previousContacts){
    const bishop=next.pieces.find(p=>p.id===Number(id))
    const previous=before.pieces.find(p=>p.id===Number(id))
    if(!bishop||!previous||bishop.square!==previous.square||bishop.side!==previous.side)continue
    const remaining=targets.filter(target=>{
      const piece=next.pieces.find(p=>p.id===target)
      return Boolean(piece&&bishopAffects(next,bishop,piece))
    })
    if(remaining.length)kept[bishop.id]=remaining
  }
  // The side about to move has now completed a full turn, so its bishops' effects resolve.
  const sideOf=new Map(next.pieces.map(p=>[p.id,p.side]))
  const affected=new Set(Object.entries(kept).flatMap(([id,targets])=>sideOf.get(Number(id))===returning?targets:[]))
  const kings=next.pieces.filter(p=>p.kind==='k')
  next.pieces=next.pieces.flatMap(piece=>{
    if(affected.has(piece.id)&&piece.side===returning){
      next.irreversible=true
      return [{...absolved(piece,event),justDevastated:false}]
    }
    if(affected.has(piece.id)&&piece.id!==changedByCapture&&!kings.some(k=>k.side===piece.side&&beside(k.square,piece.square))){
      next.irreversible=true
      if(piece.mood==='devastated'){
        recordEffect(event,{kind:'conversion',square:piece.square,mood:'normal'})
        if(next.nextEp?.pawn===piece.id)next.nextEp=null
        return [{...resetReaction(piece),side:returning,moved:true}]
      }
      const mood=piece.mood==='guilty'?'devastated':'guilty'
      recordEffect(event,{kind:'shame',square:piece.square,mood})
      return [mood==='devastated'?devastate(piece):{...piece,mood,rescue:0}]
    }
    if(piece.side!==returning||piece.mood!=='devastated')return [piece]
    if(piece.justDevastated)return [{...piece,justDevastated:false}]
    if(piece.rescue>1)return [{...piece,rescue:piece.rescue-1}]
    event.vanished.push(piece)
    return []
  })
  const carried=Object.fromEntries(Object.entries(kept).filter(([id])=>sideOf.get(Number(id))===before.side))
  next.bishopContacts={...carried,...bishopContacts(next,returning)}
}

function finishReactions(before:Game,next:Game,event:Event,newlyDevastated:number|undefined) {
  const contacts=collectShame(next)
  const atStart=before.shameAtStart??collectShame(before)
  delete next.shameAtStart
  const bishops=next.pieces.filter(canAbsolve)
  const kings=next.pieces.filter(piece=>piece.kind==='k')
  next.pieces=next.pieces.flatMap(piece=>{
    if(piece.side!==before.side||piece.id===newlyDevastated)return [piece]
    const enemy=contacts[piece.id]
    const underPressure=enemy?.some(id=>atStart[piece.id]?.includes(id))
    const covered=enemy?.length&&bishops.some(bishop=>bishop.side===piece.side&&beside(bishop.square,piece.square))
    if(covered&&distressed(piece)&&!delayedAbsolution(before.rulesVersion)){
      const mood=piece.mood==='devastated'?'guilty':'normal'
      recordEffect(event,{kind:'protection',square:piece.square,mood})
      next.irreversible=true
      return [{...piece,mood,rescue:0}]
    }
    if(underPressure&&!covered&&!kings.some(king=>king.side===piece.side&&beside(king.square,piece.square))){
      next.irreversible=true
      if(piece.mood==='devastated'){
        recordEffect(event,{kind:'conversion',square:piece.square,mood:'normal'})
        if(next.nextEp?.pawn===piece.id)next.nextEp=null
        return [{...resetReaction(piece),side:opposite(piece.side),moved:true}]
      }
      const mood=piece.mood==='guilty'?'devastated':'guilty'
      recordEffect(event,{kind:'shame',square:piece.square,mood})
      return [{...piece,mood,rescue:mood==='devastated'?3:0}]
    }
    if(piece.mood!=='devastated')return [piece]
    if(piece.rescue>1)return [{...piece,rescue:piece.rescue-1}]
    event.vanished.push(piece)
    return []
  })
}

function key(game: Game): string {
  const rights = [4,60].map(square => {
    const king = at(game, square)
    return king?.kind === 'k' && !king.moved ? [square-4,square+3].map(r => {
      const rook = at(game, r)
      return rook?.kind === 'r' && rook.side === king.side && !rook.moved ? 1 : 0
    }).join('') : '00'
  }).join('')
  const ep = game.ep
  const epKey = ep && game.pieces.some(p => p.side === game.side && p.kind === 'p' && !at(game, ep.target) && preview(game, { type:'move', from:p.square, to:ep.target })) ? ep.target : '-'
  const ordered=game.pieces.slice().sort((a,b)=>a.square-b.square)
  const board = ordered.map(p =>
    [p.square,p.side[0],p.kind,p.mood,Number(Boolean(p.roll)),p.mood === 'psychopath' ? p.kills : 0,p.rescue,
      p.kind === 'p' && rank(p.square) === (p.side === 'white' ? 1 : 6) ? Number(p.moved) : 0,
      ...(game.rulesVersion>=4?[Number(Boolean(p.reacted)),Number(Boolean(p.reborn)),Math.min(p.kills,3)]:[])].join('/')
  )
  if(!officialRules(game.rulesVersion))return [game.side, rights, epKey, ...board].join('|')
  // Reactions repeat, and bishop contact carries between turns, so both are part of the position.
  const reactions=ordered.map(p=>(p.roll===3?2:p.roll===5?4:p.roll)+(p.justDevastated?'!':'')).join('')
  const entries=Object.entries(game.bishopContacts??{})
  let contacts=''
  if(entries.length){
    const squareOf=new Map(ordered.map(p=>[p.id,p.square]))
    contacts=entries.map(([id,targets])=>
      squareOf.get(Number(id))+':'+targets.map(target=>squareOf.get(target)).sort().join(',')).sort().join(';')
  }
  return [game.side, rights, epKey, ...board, reactions, contacts].join('|')
}

export function rollDie(): number {
  const value = new Uint8Array(1)
  do crypto.getRandomValues(value); while (value[0] >= 252)
  return value[0] % 6 + 1
}

export function play(game: Game, action: Action, die: () => number = rollDie, transient = false): { game: Game; event: Event } | undefined {
  const validated = preview(game, action)
  if(validated)return applyValidated(game,action,die,transient,validated)
}

// Search only needs the resulting positions. All rolls share the same legal-action preview.
export function searchOutcomes(game:Game,{action,validated}:SearchAction){
  const faces=captureRollRequired(game,action,validated.taken)?[[1,1],[2,2],[4,2],[6,1]]:[[4,6]]
  return faces.map(([face,count])=>({
    game:applyValidated(game,action,()=>face,true,validated).game, weight:count/6,
  }))
}

function applyValidated(game:Game,action:Action,die:()=>number,transient:boolean,validated:MovePreview){
  const { actor, taken } = validated
  let next = { ...validated.next }
  const event: Event = { turn:game.turn, side:game.side, action, text:'Bonus declined', vanished:[] }
  let newlyDevastated: number | undefined
  let changedByCapture: number | undefined
  if (action.type === 'absolve') {
    event.text = 'B' + name(action.from) + ' absolves ' + name(action.to)
    next.irreversible = true
    if(game.rulesVersion>=4)return {game:next,event}
  }
  if (action.type === 'move' && actor) {
    event.text = (actor.kind === 'p' ? '' : actor.kind.toUpperCase()) + name(action.from) + (taken ? '×' : '–') + name(action.to) + (action.promotion ? '=' + action.promotion.toUpperCase() : '')
    next.irreversible ||= actor.kind === 'p' || Boolean(taken)
    if (actor.kind === 'p' && Math.abs(action.to-action.from) === 16) {
      next.nextEp = { pawn:actor.id, square:action.to, target:(action.from+action.to)/2 }
    } else if (actor.id === next.nextEp?.pawn) next.nextEp = null
    if (taken) {
      event.capture = taken
      let moved = { ...next.pieces.find(p => p.id === actor.id)! }
      const modern=game.rulesVersion>=4
      const official=officialRules(game.rulesVersion)
      const mercy=modern&&taken.mood==='devastated'
      const enPassant=taken.square!==action.to
      // Under the official rules every capture counts toward the totals, even when it triggers no reaction.
      if(!mercy||official)moved.kills++
      if(mercy)recordEffect(event,{kind:'mercy',square:action.to})
      if(modern&&action.promotion==='b'){
        moved=resetReaction(moved)
      }else if(modern&&!mercy&&taken.kind==='b'&&game.bishops!=='ordinary'&&moved.kind!=='k'&&!berserk(moved)){
        if(official)moved=devastate(moved)
        else{moved.mood='devastated';moved.rescue=3;moved.reacted=true}
        newlyDevastated=changedByCapture=moved.id
        event.mood=moved.mood
        recordEffect(event,{kind:'bishop-capture',square:action.to,mood:moved.mood})
      }else if(captureRollRequired(game,action,taken)){
        const roll = die()
        if (!Number.isInteger(roll) || roll < 1 || roll > 6) throw new Error('Invalid die result')
        moved.roll = event.roll = roll
        moved.mood = reactionForRoll(roll)
        if (roll === 1) {
          if(official)moved=devastate(moved)
          else moved.rescue = 3
          newlyDevastated = moved.id
        }
        if(roll<4)changedByCapture=moved.id
        event.mood = moved.mood
      }else if(official&&!mercy&&!enPassant&&moved.roll>0&&moved.roll<4&&moved.kind!=='k'){
        // An assigned Capture Reaction returns on every later capture, without another roll.
        moved=moved.roll===1?devastate(moved):{...moved,mood:'guilty',rescue:0}
        changedByCapture=moved.id
        event.mood=moved.mood
      }
      if ((!mercy||official) && moved.mood === 'psychopath' && moved.kills >= 3) {
        moved.mood = 'bloodlust'
        event.mood = moved.mood
      }
      next.pieces = next.pieces.map(p => p.id === moved.id ? moved : p)
      if(game.rulesVersion===IMMEDIATE_ABSOLUTION_RULES)next=absolveNeighbors(next,event)
      if(modern)rally(next,event)
      moved=next.pieces.find(p=>p.id===actor.id)!
      event.captureState = {mood:moved.mood,originalRoll:moved.roll,kills:moved.kills}
      if (taken.kind === 'k') {
        next.bonus = null
        next.result = taken.side===game.side
          ? { winner:opposite(game.side), reason:'Own king captured on second move' }
          : { winner:game.side, reason:official?'King captured on second move':'King captured on bonus move' }
        event.text += '#'
        return { game:next, event }
      }
      if (game.bonus === null && (moved.mood === 'bloodlust' || (moved.mood === 'psychopath' && (!official || moved.kills >= 2)))) {
        next.bonus = moved.id
        if (hasLegal(next, moved.square)) {
          if(official)next.bishopContacts=game.bishopContacts??bishopContacts(game,game.side)
          else if(modern)next.shameAtStart=collectShame(game)
          return {game:next,event}
        }
      }
    }else if(game.rulesVersion>=4&&action.promotion==='b'){
      next.pieces=next.pieces.map(piece=>piece.id===actor.id?resetReaction(piece):piece)
    }
  }
  next.bonus = null
  if(game.rulesVersion>=4){
    if(game.rulesVersion===IMMEDIATE_ABSOLUTION_RULES)next=absolveNeighbors(next,event)
    rally(next,event)
    if(officialRules(game.rulesVersion))finishFullTurn(game,next,event,changedByCapture)
    else finishReactions(game,next,event,newlyDevastated)
    if(game.rulesVersion===IMMEDIATE_ABSOLUTION_RULES)next=absolveNeighbors(next,event)
    if(game.rulesVersion===DELAYED_ABSOLUTION_RULES)absolveAfterReply(game,next,event)
  }else next.pieces = next.pieces.flatMap(p => {
    if (p.side !== game.side || p.mood !== 'devastated' || p.id === newlyDevastated) return [p]
    if (p.rescue > 1) return [{ ...p, rescue:p.rescue-1 }]
    event.vanished.push(p)
    return []
  })
  if (event.vanished.some(p => p.kind === 'k')) next.result = { winner:opposite(game.side), reason:'King lost to remorse' }
  else if (inCheck(next, game.side)) next.result = { winner:opposite(game.side), reason:'King exposed by remorse' }
  next.side = opposite(game.side)
  next.turn++
  next.ep = next.nextEp
  next.nextEp = null
  next.quiet = next.irreversible || event.vanished.length ? 0 : next.quiet+1
  next.irreversible = false
  if (!next.result) {
    const canMove=hasTurnMove(next)
    const check=(!transient||!canMove)&&inCheck(next,next.side)
    if(!canMove)next.result=check? { winner:game.side,reason:'Checkmate' } : { winner:null,reason:'Stalemate' }
    else if (next.pieces.length === 2 && next.pieces.every(p => p.kind === 'k' && p.mood !== 'devastated')) next.result = { winner:null,reason:'Bare kings' }
    else {
      const position = key(next)
      const repetitions=(next.seen[position]??0)+1
      // Search positions are never serialized and can share their immutable history.
      next.seen=transient
        ?Object.create(next.seen,{[position]:{value:repetitions}})
        :{...next.seen,[position]:repetitions}
      if (repetitions >= 3) next.result = { winner:null,reason:'Threefold repetition' }
      else if (next.quiet >= 100) next.result = { winner:null,reason:'50-move rule' }
    }
    if (check) event.text += next.result?.reason === 'Checkmate' ? '#' : '+'
  }
  return { game:next, event }
}

// Pieces each of this side's bishops is currently beside and can absolve or shame.
export const bishopInfluence=(game:Game,side:Side)=>bishopContacts(game,side)
