import {at,bishopInfluence,captureRollRequired,captureTarget,inCheck,legal,name,opposite,type Event,type Game,type Kind,type Piece,type Side} from './rules.ts'
import {reactions,rebornBishop,rules,welcome} from './official-text.ts'

const pieceNames:Record<Kind,string>={p:'Pawn',n:'Knight',b:'Bishop',r:'Rook',q:'Queen',k:'King'}
const label=(piece:Piece)=>pieceNames[piece.kind]+' on '+name(piece.square)
const reaction=(index:number)=>reactions[index].flavor+' '+reactions[index].effect

export const coachLessons={
  welcome:{title:'Welcome to Remorse Chess!',text:welcome},
  devastated:{title:'Devastated',text:reaction(0)},
  guilty:{title:'Guilt-Ridden',text:reaction(1)},
  unaffected:{title:'Unaffected',text:reaction(2)},
  berserker:{title:'Berserker',text:reaction(3)},
  repeat:{title:'Capture Reactions Repeat',text:rules.repeat},
  knight:{title:'Battle Hardened',text:rules.knight},
  mercy:{title:'Mercy Kill',text:rules.mercy},
  unthinkable:{title:'The Unthinkable',text:rules.unthinkable},
  extra:{title:'Extra Move',text:'This Berserker has earned an extra move. Move it again, or select End turn to skip. If it can reach the opposing King, it can capture the King and win.'},
  bloodlust:{title:'Bloodlust',text:rules.bloodlust},
  absolution:{title:'Absolution',text:rules.absolution},
  shame:{title:'Shame',text:rules.shame},
  conversion:{title:'Conversion',text:'A Converted piece joins the opposing army and is Reborn. Reborn pieces will not keep their previous Capture Reaction, so a player will roll for the piece after it makes its first capture.'},
  rally:{title:'Rally the Troops!',text:rules.rally},
  enPassant:{title:'Holy Hell! En Passant!',text:rules.enPassant},
  promotion:{title:'Promotions',text:rules.promotion},
  reborn:{title:'Path of the Righteous',text:rules.righteous},
  selfCapture:{title:'Self-Capture',text:'The Devastated piece was not saved within 3 full turns, so it self-captured. Next time, use a Bishop or King to help it.'},
  check:{title:'Check',text:'Your King is under attack. Move it, block the attack, or capture the attacker. Guilt-Ridden and Devastated pieces can still block, and they cannot check your King.'},
} as const
export type CoachTopic=keyof typeof coachLessons

export const coachText=(topic:CoachTopic,game:Game)=>topic==='reborn'&&game.bishops?rebornBishop:coachLessons[topic].text

// Lists the rules that this turn demonstrated, in the order the player should read them.
export function coachTopics(before:Game,after:Game,event:Event,human:Side):CoachTopic[]{
  const topics:CoachTopic[]=[]
  const {action,capture}=event
  if(capture&&action.type==='move'){
    const actor=at(before,action.from)
    const effects=event.effects?.map(effect=>effect.kind)??[]
    if(effects.includes('mercy'))topics.push('mercy')
    else if(effects.includes('bishop-capture'))topics.push('unthinkable')
    else if(capture.square!==action.to)topics.push('enPassant')
    else if(event.roll)topics.push(event.roll===1?'devastated':event.roll<4?'guilty':event.roll<6?'unaffected':'berserker')
    else if(actor?.roll&&actor.roll<4&&action.promotion!=='b')topics.push('repeat')
    else if(actor?.kind==='n'&&!actor.roll&&!actor.reborn&&actor.kills===0)topics.push('knight')
  }
  if(action.type==='move'&&action.promotion)topics.push(action.promotion==='b'?'reborn':'promotion')
  for(const effect of event.effects??[]){
    if(effect.kind==='absolution'||effect.kind==='shame'||effect.kind==='conversion'||effect.kind==='rally')topics.push(effect.kind)
  }
  if(event.captureState?.mood==='bloodlust')topics.push('bloodlust')
  else if(after.bonus!==null&&after.side===human)topics.push('extra')
  if(event.vanished.length)topics.push('selfCapture')
  if(after.side===human&&!after.result&&inCheck(after,human))topics.push('check')
  return [...new Set(topics)]
}

export function coachPointer(game:Game,human:Side,selected:number|null=null):string{
  if(game.result)return 'Game over. Review the moves, or restart to keep learning.'
  if(game.side!==human)return 'The bot is choosing a move. Watch which pieces it can capture next.'
  const own=game.pieces.filter(piece=>piece.side===human)
  const find=(id:number)=>game.pieces.find(piece=>piece.id===id)
  const bonus=game.bonus===null?undefined:find(game.bonus)
  if(bonus){
    const options=legal(game,bonus.square)
    if(options.some(action=>captureTarget(game,action)?.kind==='k'&&captureTarget(game,action)?.side!==human))return 'Your '+label(bonus)+' can capture the opposing King now. That wins the game!'
    if(bonus.mood==='bloodlust')return 'Your Bloodlusted '+label(bonus)+' must capture again. Check the target first, and avoid your own King if you can.'
    return 'Your Berserker '+label(bonus)+' has an optional extra move. Move it again, or select End turn.'
  }
  if(inCheck(game,human))return 'Your King is in check. Move it, block the attack, or capture the attacker.'
  const influence=bishopInfluence(game,human)
  const piece=selected===null?undefined:at(game,selected)
  if(piece?.side===human){
    const contacts=influence[piece.id]?.length
    if(contacts)return 'Keep your '+label(piece)+' still. Moving it will stop its Absolution or Shame.'
    if(piece.mood==='devastated')return 'Your '+label(piece)+' cannot move. Place a Bishop beside it and keep the Bishop still, or move your King beside it.'
    if(piece.mood==='guilty')return 'Your '+label(piece)+' can move but cannot capture. End its move beside a Bishop or your King to help it recover.'
    if(piece.kind==='b'&&!game.bishops)return 'Bishops cannot capture. Place this one beside a friendly piece to Absolve it, or beside an opposing piece to Shame it.'
    const captures=legal(game,piece.square).filter(action=>captureTarget(game,action))
    if(game.bishops!=='ordinary'&&captures.some(action=>captureTarget(game,action)?.kind==='b')&&piece.kind!=='k'&&piece.mood==='normal')return 'Capturing a Bishop will immediately Devastate your '+label(piece)+'. Is it worth it?'
    if(captures.some(action=>captureRollRequired(game,action)))return 'If your '+label(piece)+' captures, you may roll for its Capture Reaction. Is a Bishop or your King close enough to help?'
    if(piece.kind==='b'&&!captures.length&&piece.mood==='normal')return 'This Bishop can capture. Beside a friendly piece, it can Absolve. Beside an opposing piece, it can cast Shame.'
    if(captures.length&&piece.roll&&piece.roll<4)return 'Your '+label(piece)+' will repeat its Capture Reaction after an ordinary capture.'
  }
  const devastated=own.filter(p=>p.mood==='devastated').sort((a,b)=>a.rescue-b.rescue)[0]
  const distressed=devastated??own.find(p=>p.mood==='guilty')
  if(distressed){
    const helper=own.find(p=>influence[p.id]?.includes(distressed.id))
    if(helper)return 'Keep your '+label(helper)+' still. It will Absolve your '+label(distressed)+' if they stay adjacent for this full turn.'
    return 'Your '+label(distressed)+' needs help'+(devastated?' (turns left: '+devastated.rescue+')':'')+'. Place '+(distressed.kind==='b'?'your other Bishop':'a Bishop')+' beside it and keep the Bishop still, or move your King beside it.'
  }
  const threats=bishopInfluence(game,opposite(human))
  for(const [id,targets] of Object.entries(threats)){
    const bishop=find(Number(id)),target=targets.map(find).find(p=>p?.side===human)
    if(bishop&&target)return 'The opposing '+label(bishop)+' can Shame your '+label(target)+'. Move away, capture the Bishop, or place your own Bishop beside your piece.'
  }
  for(const [id,targets] of Object.entries(influence)){
    const bishop=find(Number(id)),target=targets.map(find).find(p=>p&&p.side!==human)
    if(bishop&&target)return 'Keep your '+label(bishop)+' still to cast Shame on the '+label(target)+'.'
  }
  if(legal(game).some(action=>captureTarget(game,action)))return 'You have a capture available. Before you take it, consider what each roll could do to your piece.'
  return 'Develop your pieces and keep your Bishops nearby. They can Absolve pieces after risky captures.'
}
