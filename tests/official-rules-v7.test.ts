import {test} from 'node:test'
import assert from 'node:assert/strict'
import {assignedReaction,at,bonusIsRequired,captureRollRequired,CURRENT_RULES,inCheck,initial,legal,play,type Action,type Game,type Piece,type Side} from '../src/rules.ts'
import {chooseMove} from '../src/bot.ts'
import {command,makeMatch} from '../src/match.ts'

const sq=(s:string)=>s.charCodeAt(0)-97+8*(Number(s[1])-1)
const p=(side:Side,kind:Piece['kind'],square:string,extra:Partial<Piece>={}):Piece=>
  ({id:0,side,kind,square:sq(square),moved:true,roll:0,kills:0,rescue:0,mood:'normal',...extra})
const white=(kind:Piece['kind'],square:string,extra?:Partial<Piece>)=>p('white',kind,square,extra)
const black=(kind:Piece['kind'],square:string,extra?:Partial<Piece>)=>p('black',kind,square,extra)
const custom=(...pieces:Piece[]):Game=>({...initial(),seen:{},pieces:pieces.map((piece,id)=>({...piece,id}))})
const game=(...pieces:Piece[])=>custom(white('k','a1'),black('k','h8'),...pieces)
const move=(from:string,to:string,promotion?:Piece['kind']):Action=>({type:'move',from:sq(from),to:sq(to),...(promotion?{promotion}:{})})
const noRoll=()=>{throw Error('Unexpected roll')}
function step(g:Game,action:Action,die:()=>number=noRoll){
  const result=play(g,action,die)
  assert.ok(result,JSON.stringify(action))
  return result
}
// Plays quiet moves in order, such as 'a1a2'.
const line=(g:Game,...moves:string[])=>moves.reduce((state,m)=>step(state,move(m.slice(0,2),m.slice(2))).game,g)
const mood=(g:Game,square:string)=>at(g,sq(square))?.mood
const berserk={mood:'psychopath',roll:6} as const
const lusting={mood:'bloodlust',roll:6,kills:3} as const
const guilty={mood:'guilty',roll:2,kills:1} as const
const devastated={mood:'devastated',roll:1,kills:1,rescue:3} as const

test('new games use version 7',()=>assert.deepEqual([initial().rulesVersion,CURRENT_RULES],[7,7]))

test('each roll of the D6 gives its Capture Reaction',()=>{
  for(const [roll,expected] of [[1,'devastated'],[2,'guilty'],[3,'guilty'],[4,'normal'],[5,'normal'],[6,'psychopath']] as const){
    const result=step(game(white('r','d1'),black('p','d5')),move('d1','d5'),()=>roll)
    assert.equal(mood(result.game,'d5'),expected)
    assert.equal(result.event.roll,roll)
  }
})
test('Devastated pieces cannot move or check, but still block',()=>{
  const g=game(white('r','h1',devastated))
  assert.equal(legal(g,sq('h1')).length,0)
  assert.equal(inCheck(g,'black'),false)
  assert.equal(inCheck(game(white('r','h1'),white('p','h4',devastated)),'black'),false)
  assert.equal(inCheck(game(white('r','h1')),'black'),true)
})
test('a Devastated piece self-captures after three full turns that follow the capture turn',()=>{
  let g=step(game(white('r','d1'),black('p','d5')),move('d1','d5'),()=>1).game
  g=line(g,'h8h7')
  assert.equal(at(g,sq('d5'))?.rescue,3)
  g=line(g,'a1a2','h7h8')
  assert.equal(at(g,sq('d5'))?.rescue,2)
  g=line(g,'a2a1','h8g8')
  assert.equal(at(g,sq('d5'))?.rescue,1)
  g=line(g,'a1b1')
  assert.equal(mood(g,'d5'),'devastated')
  const last=step(g,move('g8','h8'))
  assert.equal(at(last.game,sq('d5')),undefined)
  assert.equal(last.event.vanished[0].square,sq('d5'))
})
test('Guilt-Ridden pieces move and block without capturing or checking',()=>{
  const g=game(white('r','h1',guilty),black('p','d1'))
  assert.ok(legal(g,sq('h1')).some(a=>a.type==='move'&&a.to===sq('h4')))
  assert.equal(play(g,move('h1','d1'),noRoll),undefined)
  assert.equal(inCheck(g,'black'),false)
})
test('a Capture Reaction returns on every later capture without another roll',()=>{
  for(const [roll,expected] of [[1,'devastated'],[2,'guilty'],[3,'guilty'],[4,'normal'],[5,'normal']] as const){
    const g=game(white('r','d1',{roll,kills:1}),black('p','d5'))
    assert.equal(captureRollRequired(g,move('d1','d5')),false)
    const result=step(g,move('d1','d5'))
    assert.equal(mood(result.game,'d5'),expected)
    assert.equal(result.event.roll,undefined)
    assert.equal(at(result.game,sq('d5'))?.rescue,expected==='devastated'?3:0)
  }
})

test('a Berserker earns an optional extra move with its second capture, not its first',()=>{
  const first=step(game(white('r','d1'),black('p','d5')),move('d1','d5'),()=>6)
  assert.equal(first.game.bonus,null)
  assert.equal(first.game.side,'black')
  const second=step(game(white('r','d1',{...berserk,kills:1}),black('p','d5')),move('d1','d5'))
  assert.notEqual(second.game.bonus,null)
  assert.equal(second.game.side,'white')
  assert.equal(bonusIsRequired(second.game),false)
  assert.ok(legal(second.game).some(a=>a.type==='end'))
  const skipped=step(second.game,{type:'end'})
  assert.equal(skipped.game.side,'black')
  assert.equal(skipped.game.bonus,null)
  assert.equal(step(second.game,move('d5','d6')).game.side,'black')
  assert.equal(play(second.game,move('a1','a2'),noRoll),undefined)
})
test('skipping an extra move completes the turn on the clock',()=>{
  const start=game(white('r','d1',{...berserk,kills:1}),black('p','d5'))
  const match={...makeMatch({seconds:60,increment:2},1000),game:start}
  const captured=command(match,'white',move('d1','d5'),1500,noRoll)!
  assert.equal(captured.clock.white,59_500)
  const skipped=command(captured,'white',{type:'end'},2000,noRoll)!
  assert.equal(skipped.game.side,'black')
  assert.equal(skipped.clock.white,61_000)
})
test('a turn has at most two moves',()=>{
  const start=game(white('r','d1',{...berserk,kills:1}),black('p','d5'),black('p','d7'))
  const second=step(step(start,move('d1','d5')).game,move('d5','d7'))
  assert.equal(second.game.side,'black')
  assert.equal(mood(second.game,'d7'),'bloodlust')
})
test('three total captures cause Bloodlust, with a forced second capture of either color',()=>{
  const start=game(white('r','d1',{...berserk,kills:2}),black('p','d5'),white('p','d7'))
  const third=step(start,move('d1','d5'))
  assert.equal(mood(third.game,'d5'),'bloodlust')
  assert.equal(bonusIsRequired(third.game),true)
  assert.deepEqual(legal(third.game),[move('d5','d7')])
  assert.equal(play(third.game,{type:'end'},noRoll),undefined)
  assert.equal(step(third.game,move('d5','d7')).game.side,'black')
})
test('a Bloodlusted piece moves only to capture, and its turn ends if it has no second capture',()=>{
  assert.equal(legal(game(white('r','d4',lusting)),sq('d4')).length,0)
  const result=step(game(white('r','d1',lusting),white('p','d5')),move('d1','d5'))
  assert.equal(result.event.capture?.side,'white')
  assert.equal(result.game.side,'black')
})
test('a Berserker or Bloodlusted piece can capture the enemy King only on its second move',()=>{
  for(const state of [{...berserk,kills:1},{...lusting}]){
    const start=game(white('r','h1',state),black('p','h5'),black('n','a8'))
    assert.equal(play({...start,pieces:start.pieces.filter(x=>x.square!==sq('h5'))},move('h1','h8'),noRoll),undefined)
    const first=step(start,move('h1','h5'))
    assert.equal(inCheck(first.game,'black'),true)
    const won=step(first.game,move('h5','h8'))
    assert.deepEqual(won.game.result,{winner:'white',reason:'King captured on second move'})
    for(const level of ['rookie','tactical'] as const)assert.deepEqual(chooseMove(first.game,level),move('h5','h8'))
  }
})
test('capturing the enemy King wins even if the capturing piece was pinned',()=>{
  const g={...custom(white('k','a1'),white('r','a2',{...berserk,kills:2}),black('r','a8'),black('k','h2')),bonus:1}
  assert.equal(step(g,move('a2','h2')).game.result?.winner,'white')
})
test('a Bloodlusted piece must capture its own King if that is its only second capture, and loses',()=>{
  const start=game(white('r','d4',lusting),black('p','a4'))
  const first=step(start,move('d4','a4'))
  assert.deepEqual(legal(first.game),[move('a4','a1')])
  assert.deepEqual(chooseMove(first.game,'tactical'),move('a4','a1'))
  const lost=step(first.game,move('a4','a1'))
  assert.deepEqual(lost.game.result,{winner:'black',reason:'Own king captured on second move'})
})
test('a Bloodlusted piece cannot capture its own King first, and a Berserker never can',()=>{
  assert.equal(play(game(white('r','a4',lusting)),move('a4','a1'),noRoll),undefined)
  const first=step(game(white('r','d4',{...berserk,kills:1}),black('p','a4')),move('d4','a4'))
  assert.equal(play(first.game,move('a4','a1'),noRoll),undefined)
})
test('bots avoid capturing their own King when another second capture is available',()=>{
  const first=step(game(white('r','d4',lusting),black('p','a4'),black('p','a7')),move('d4','a4'))
  assert.equal(legal(first.game).length,2)
  for(const level of ['rookie','tactical','expert'] as const)assert.deepEqual(chooseMove(first.game,level,()=>1),move('a4','a7'))
})

test('a Mercy Kill triggers no reaction, and the piece can still roll later',()=>{
  const g=game(white('r','d1'),black('n','d5',devastated),black('p','d7'))
  const mercy=step(g,move('d1','d5'))
  assert.deepEqual(mercy.event.effects,[{kind:'mercy',square:sq('d5')}])
  assert.equal(mood(mercy.game,'d5'),'normal')
  assert.equal(captureRollRequired(line(mercy.game,'h8h7'),move('d5','d7')),true)
  assert.equal(mood(step(game(white('r','d1',{roll:2,kills:1}),black('n','d5',devastated)),move('d1','d5')).game,'d5'),'normal')
})
test('every capture counts toward a Berserker’s total, including a Mercy Kill',()=>{
  const mercy=step(game(white('r','d1',{...berserk,kills:1}),black('n','d5',devastated)),move('d1','d5'))
  assert.notEqual(mercy.game.bonus,null)
  assert.equal(mood(step(game(white('r','d1',{...berserk,kills:2}),black('n','d5',devastated)),move('d1','d5')).game,'d5'),'bloodlust')
})
test('capturing a Bishop devastates temporarily without assigning a reaction',()=>{
  for(const kind of ['p','n','r','q'] as const){
    const from=kind==='n'?'e3':kind==='p'?'c4':'d1'
    const result=step(game(white(kind,from),black('b','d5')),move(from,'d5'))
    const piece=at(result.game,sq('d5'))!
    assert.deepEqual([piece.mood,piece.roll,piece.rescue],['devastated',0,3])
    assert.deepEqual(result.event.effects?.map(e=>e.kind),['bishop-capture'])
    const cured={...result.game,side:'white' as const,bishopContacts:{},pieces:[...result.game.pieces.map(x=>x.id===piece.id?{...x,mood:'normal' as const,rescue:0}:x),
      black('p',kind==='n'?'f6':kind==='p'?'e6':'d7',{id:9})]}
    assert.equal(captureRollRequired(cured,move('d5',kind==='n'?'f6':kind==='p'?'e6':'d7')),true,kind)
  }
})
test('Kings, Berserkers and Bloodlusted pieces are Unaffected by capturing a Bishop',()=>{
  assert.equal(mood(step(game(black('b','b2')),move('a1','b2')).game,'b2'),'normal')
  assert.equal(mood(step(game(white('r','d1',{...berserk,kills:1}),black('b','d5')),move('d1','d5')).game,'d5'),'psychopath')
  assert.equal(mood(step(game(white('r','d1',lusting),black('b','d5')),move('d1','d5')).game,'d5'),'bloodlust')
})
test('a Knight rolls on its second capture, but a Reborn Knight rolls on its first',()=>{
  const first=step(game(white('n','c3'),black('p','d5'),black('p','f6')),move('c3','d5'))
  assert.equal(first.event.roll,undefined)
  assert.equal(step(line(first.game,'h8h7'),move('d5','f6'),()=>2).event.roll,2)
  assert.equal(captureRollRequired(game(white('n','c3',{reborn:true}),black('p','d5')),move('c3','d5')),true)
})

test('Absolution example 1: the Pawn moves beside the same Bishop and is Absolved on White’s turn',()=>{
  let g=game(white('b','h3'),white('p','f3',guilty))
  g=line(g,'h3g4')
  g=line(g,'h8h7')
  assert.equal(mood(g,'f3'),'guilty')
  g=line(g,'f3f4')
  assert.equal(mood(g,'f4'),'guilty')
  const reply=step(g,move('h7','h8'))
  assert.equal(reply.game.side,'white')
  assert.equal(mood(reply.game,'f4'),'normal')
  assert.equal(at(reply.game,sq('f4'))?.roll,2)
  assert.equal(assignedReaction(at(reply.game,sq('f4'))!),'guilty')
  assert.deepEqual(reply.event.effects?.map(e=>e.kind),['absolution'])
})
test('Absolution example 2: a Bishop that keeps moving does not Absolve its neighbor',()=>{
  let g=game(white('b','g5'),white('p','g3',guilty),black('p','a7'))
  g=line(g,'g3g4','a7a6','g5h4','a6a5','h4g3','a5a4')
  assert.equal(mood(g,'g4'),'guilty')
  g=line(g,'a1b1','h8g8')
  assert.equal(mood(g,'g4'),'normal')
})
test('a Bishop Absolves several neighbors while another piece moves, on diagonals too',()=>{
  const g=game(white('b','d4'),white('r','e5',devastated),white('p','d3',guilty),white('n','c5',guilty))
  const done=line(g,'a1b1','h8h7')
  assert.deepEqual(['e5','d3','c5'].map(s=>mood(done,s)),['normal','normal','normal'])
})
test('a piece that leaves its Bishop, or whose Bishop is captured, is not Absolved',()=>{
  const left=line(game(white('b','d4'),white('r','e5',guilty)),'e5e7','h8g8')
  assert.equal(mood(left,'e7'),'guilty')
  const taken=step(line(game(white('b','d4'),white('p','e5',guilty),black('r','d8')),'a1b1'),move('d8','d4'))
  assert.equal(mood(taken.game,'e5'),'guilty')
})
test('Absolution on the last turn saves a Devastated piece',()=>{
  const done=line(game(white('b','d4'),white('r','e5',{...devastated,rescue:1})),'a1b1','h8h7')
  assert.deepEqual([mood(done,'e5'),at(done,sq('e5'))?.rescue],['normal',0])
})
test('Berserkers and Bloodlusted pieces cannot be Absolved, Shamed or rallied',()=>{
  for(const state of [{...berserk,kills:1},{...lusting}]){
    const g=game(white('b','d4'),white('r','e5',state),white('q','b2',state),black('b','f6'))
    const done=line(g,'d4c5','h8h7','c5d4','h7h8','a1b1','h8h7','b1a1','h7h8')
    assert.deepEqual([mood(done,'e5'),mood(done,'b2')],[state.mood,state.mood])
  }
})
test('Bishops cannot capture or check',()=>{
  const g=game(white('b','d4'),black('p','e5'))
  assert.equal(play(g,move('d4','e5'),noRoll),undefined)
  assert.equal(inCheck(game(white('b','d4')),'black'),false)
})

test('Shame takes one full turn per step, works diagonally, and ends in Conversion and rebirth',()=>{
  // Black's bishop arrives beside the white knight diagonally.
  let g=line(game(white('n','d4',{roll:4,kills:2}),white('p','a2'),black('b','g7')),'a1b1','g7f6','b1a1','f6e5')
  g=line(g,'a1b1')
  assert.equal(mood(g,'d4'),'normal')
  g=line(g,'h8h7','b1a1')
  assert.equal(mood(g,'d4'),'guilty')
  g=line(g,'h7h8','a1b1')
  assert.deepEqual([mood(g,'d4'),at(g,sq('d4'))?.rescue],['devastated',3])
  const converted=step(line(g,'h8h7'),move('b1','a1'))
  const knight=at(converted.game,sq('d4'))!
  assert.deepEqual([knight.side,knight.mood,knight.roll,knight.kills,knight.reborn],['black','normal',0,0,true])
  assert.equal(assignedReaction(knight),undefined)
  assert.ok(converted.event.effects?.some(e=>e.kind==='conversion'))
})
test('assigned reactions follow the original roll until a piece becomes Bloodlusted',()=>{
  const rolls=[undefined,'devastated','guilty','guilty','normal','normal','psychopath']
  for(const [roll,expected] of rolls.entries()){
    assert.equal(assignedReaction(white('r','d4',{roll,mood:'normal'})),expected)
  }
  assert.equal(assignedReaction(white('r','d4',lusting)),'bloodlust')
  assert.equal(assignedReaction(white('r','d4',{mood:'devastated',roll:0})),undefined)
  assert.equal(assignedReaction(white('n','d4',{reborn:true,roll:1,mood:'normal'})),'devastated')
})
test('Shame continues from a piece’s current state, and extra Bishops do not speed it up',()=>{
  const g={...game(white('r','d4',guilty),white('p','a2'),black('b','e5'),black('b','c5')),side:'black' as const}
  const next=line(g,'h8h7','a1b1')
  assert.equal(mood(next,'d4'),'devastated')
})
test('Shame follows a piece that stays beside the same Bishop but stops if either one leaves',()=>{
  const start=()=>({...game(white('r','d4'),black('b','e5')),side:'black' as const})
  assert.equal(mood(line(start(),'h8h7','d4e4'),'e4'),'guilty')
  assert.equal(mood(line(start(),'h8h7','d4a4'),'a4'),'normal')
  assert.equal(mood(line(start(),'e5d6','d4d5'),'d5'),'normal')
})
test('a friendly Bishop nullifies Shame and Absolves the piece after one full turn',()=>{
  let g:Game={...game(white('r','d4',{mood:'guilty'}),white('b','c3'),black('b','e5')),side:'black'}
  g=line(g,'h8h7')
  assert.equal(mood(g,'d4'),'guilty')
  const own=step(g,move('a1','b1'))
  assert.equal(mood(own.game,'d4'),'guilty')
  const reply=step(own.game,move('h7','h8'))
  assert.deepEqual([mood(reply.game,'d4'),at(reply.game,sq('d4'))?.roll],['normal',0])
})
test('Bishops and Kings cannot be Shamed, and a King protects its neighbors',()=>{
  const g:Game={...custom(white('k','d1'),black('k','h8'),white('b','c3'),white('r','e1'),black('b','d2'),black('b','b4')),side:'black'}
  const next=line(g,'h8h7','c3a1','h7h8','a1c3')
  assert.equal(next.pieces.filter(x=>x.side==='white').every(x=>x.mood==='normal'),true)
})
test('capturing a Bishop beside another enemy Bishop does not cause instant Conversion',()=>{
  const g:Game={...game(white('q','d4'),black('b','e5'),black('b','d5')),side:'black'}
  const result=step(line(g,'h8h7'),move('d4','e5'))
  assert.deepEqual([at(result.game,sq('e5'))?.side,mood(result.game,'e5')],['white','devastated'])
})

test('promotion keeps the Capture Reaction, except that a new Bishop is Reborn',()=>{
  const start=game(white('p','b7',{mood:'guilty',roll:3,kills:2}))
  for(const kind of ['q','r','n'] as const){
    const piece=at(step(start,move('b7','b8',kind)).game,sq('b8'))!
    assert.deepEqual([piece.kind,piece.mood,piece.roll,piece.kills],[kind,'guilty',3,2])
  }
  for(const state of [{mood:'guilty',roll:3,kills:2},{...berserk,kills:2},{...lusting}] as const){
    const result=step(game(white('p','b7',state),...(state.mood==='guilty'?[]:[black('r','c8')])),move('b7',state.mood==='guilty'?'b8':'c8','b'))
    const bishop=result.game.pieces.find(x=>x.kind==='b')!
    assert.deepEqual([bishop.mood,bishop.roll,bishop.kills,result.game.bonus],['normal',0,0,null])
  }
})
test('a King immediately rallies Guilt-Ridden and Devastated neighbors, including after a capture',()=>{
  const g=game(white('r','c1',guilty),white('n','c2',devastated))
  const result=step(g,move('a1','b1'))
  assert.deepEqual([mood(result.game,'c1'),mood(result.game,'c2')],['normal','normal'])
  const capture=step(game(white('r','b5'),black('p','b2')),move('b5','b2'),()=>1)
  assert.equal(capture.event.roll,1)
  assert.deepEqual([mood(capture.game,'b2'),at(capture.game,sq('b2'))?.roll],['normal',1])
})
test('a King stays Unaffected by captures',()=>{
  const king=at(step(game(black('p','b2')),move('a1','b2')).game,sq('b2'))!
  assert.deepEqual([king.mood,king.roll],['normal',0])
})
test('En Passant triggers neither a roll nor a repeated reaction, and the Pawn can still roll later',()=>{
  for(const roll of [0,1,2]){
    const g:Game={...game(white('p','e5',{roll,kills:roll?1:0}),black('p','d7',{moved:false})),side:'black'}
    const ready=line(g,'d7d5')
    assert.equal(captureRollRequired(ready,move('e5','d6')),false)
    const result=step(ready,move('e5','d6'))
    assert.deepEqual([result.event.capture?.kind,mood(result.game,'d6'),at(result.game,sq('d6'))?.roll],['p','normal',roll])
  }
})
test('standard castling still works, but not through check',()=>{
  const castle=(...extra:Piece[])=>custom(white('k','e1',{moved:false}),black('k','h8'),white('r','h1',{moved:false}),...extra)
  assert.equal(at(step(castle(),move('e1','g1')).game,sq('f1'))?.kind,'r')
  assert.equal(play(castle(black('r','f8')),move('e1','g1'),noRoll),undefined)
})
test('matches saved under version 6 keep their old bonus and absolution rules',()=>{
  const old={...game(white('r','d1'),black('p','d5')),rulesVersion:6 as const}
  const bonus=step(old,move('d1','d5'),()=>6).game
  assert.notEqual(bonus.bonus,null)
  assert.equal(bonusIsRequired(bonus),true)
  assert.equal(bonus.bishopContacts,undefined)
  const repeat={...game(white('r','d1',{roll:2,kills:1}),black('p','d5')),rulesVersion:6 as const}
  assert.equal(mood(step(repeat,move('d1','d5')).game,'d5'),'normal')
})
