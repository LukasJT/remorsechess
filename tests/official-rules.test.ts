import {test} from 'node:test'
import assert from 'node:assert/strict'
import {at,captureRollRequired,CURRENT_RULES,IMMEDIATE_ABSOLUTION_RULES,inCheck,initial,legal,play,type Action,type Game,type Piece,type Side} from '../src/rules.ts'
import {command,makeMatch} from '../src/match.ts'

const sq=(s:string)=>s.charCodeAt(0)-97+8*(Number(s[1])-1)
const p=(side:Side,kind:Piece['kind'],square:string,extra:Partial<Piece>={}):Piece=>
  ({id:0,side,kind,square:sq(square),moved:true,roll:0,kills:0,rescue:0,mood:'normal',...extra})
const white=(kind:Piece['kind'],square:string,extra?:Partial<Piece>)=>p('white',kind,square,extra)
const black=(kind:Piece['kind'],square:string,extra?:Partial<Piece>)=>p('black',kind,square,extra)
const game=(...pieces:Piece[]):Game=>({
  ...initial(4),seen:{},pieces:[white('k','a1'),black('k','h8'),...pieces].map((piece,id)=>({...piece,id})),
})
const move=(from:string,to:string,promotion?:Piece['kind']):Action=>({type:'move',from:sq(from),to:sq(to),...(promotion?{promotion}:{})})
const absolve=(from:string,to:string):Action=>({type:'absolve',from:sq(from),to:sq(to)})
const noRoll=()=>{throw Error('Unexpected roll')}
function step(g:Game,action:Action,die=noRoll as ()=>number){
  const result=play(g,action,die)
  assert.ok(result,JSON.stringify(action))
  return result
}

test('version 5 still absolves every eligible teammate immediately for saved games',()=>{
  const start:Game={...game(white('b','c1'),white('p','d4',{mood:'devastated',roll:1,rescue:1,kills:1}),
    white('r','f4',{mood:'guilty',roll:2,kills:2}),black('p','e4',{mood:'guilty',roll:3})),rulesVersion:IMMEDIATE_ABSOLUTION_RULES}
  const result=step(start,move('c1','e3'))
  assert.equal(at(result.game,sq('d4'))?.mood,'normal')
  assert.equal(at(result.game,sq('d4'))?.rescue,0)
  assert.equal(at(result.game,sq('d4'))?.roll,1)
  assert.equal(at(result.game,sq('f4'))?.kills,2)
  assert.equal(at(result.game,sq('e4'))?.mood,'guilty')
  assert.deepEqual(result.event.effects?.filter(effect=>effect.kind==='absolution').map(effect=>effect.square),[sq('d4'),sq('f4')])
  assert.equal(result.game.side,'black')
})

test('version 5 can recover on the capture square without a manual absolution',()=>{
  const start:Game={...game(white('b','b6'),white('p','c4',{mood:'guilty',roll:2})),rulesVersion:IMMEDIATE_ABSOLUTION_RULES}
  assert.equal(at(step(start,move('c4','c5')).game,sq('c5'))?.mood,'normal')
  const capture:Game={...game(white('b','b6'),white('p','d4'),black('p','c5')),rulesVersion:IMMEDIATE_ABSOLUTION_RULES}
  const healed=step(capture,move('d4','c5'),()=>1)
  assert.equal(healed.event.roll,1)
  assert.equal(healed.event.mood,'devastated')
  assert.equal(at(healed.game,sq('c5'))?.mood,'normal')
  assert.equal(at(healed.game,sq('c5'))?.roll,1)
  const manual=absolve('b6','c5')
  const adjacent={...capture,pieces:capture.pieces.map(piece=>piece.square===sq('c5')?{...piece,side:'white' as const,mood:'guilty' as const}:piece)}
  assert.equal(legal(adjacent).some(action=>action.type==='absolve'),false)
  assert.equal(play(adjacent,manual),undefined)
  assert.ok(play({...adjacent,rulesVersion:4},manual))
})

test('a bishop absolves each adjacent teammate only after the opponent completes a turn',()=>{
  const start:Game={...game(white('b','c1'),white('p','d4',{mood:'devastated',roll:1,rescue:2,kills:1}),
    white('r','f4',{mood:'guilty',roll:2,kills:2}),black('b','e4')),rulesVersion:CURRENT_RULES}
  const approach=step(start,move('c1','e3'))
  assert.equal(approach.event.effects,undefined)
  assert.equal(at(approach.game,sq('d4'))?.mood,'devastated')
  assert.equal(at(approach.game,sq('d4'))?.rescue,1)
  assert.equal(at(approach.game,sq('f4'))?.mood,'guilty')
  const reply=step(approach.game,move('h8','h7'))
  assert.equal(reply.game.side,'white')
  assert.deepEqual(reply.event.effects?.map(effect=>[effect.kind,effect.square]),[['absolution',sq('d4')],['absolution',sq('f4')]])
  const pawn=at(reply.game,sq('d4'))!
  assert.deepEqual([pawn.mood,pawn.roll,pawn.kills,pawn.rescue],['normal',1,1,0])
  assert.equal(at(reply.game,sq('f4'))?.kills,2)
})

test('a reply can prevent absolution by taking the bishop or the teammate',()=>{
  const start:Game={...game(white('b','c1'),white('p','d4',{mood:'devastated',roll:1,rescue:3}),
    black('r','e8'),black('r','d8')),rulesVersion:CURRENT_RULES}
  const approach=step(start,move('c1','e3')).game
  const takesBishop=step(approach,move('e8','e3'))
  assert.equal(at(takesBishop.game,sq('d4'))?.mood,'devastated')
  assert.ok(!takesBishop.event.effects?.some(effect=>effect.kind==='absolution'))
  const takesPawn=step(approach,move('d8','d4'))
  assert.equal(at(takesPawn.game,sq('d4'))?.side,'black')
  assert.ok(!takesPawn.event.effects?.some(effect=>effect.kind==='absolution'))
})

test('absolution after a capture waits through the opponent’s entire bonus turn',()=>{
  const start:Game={...game(white('b','b6'),white('p','d4'),black('p','c5'),white('p','g5'),
    black('r','g7')),rulesVersion:CURRENT_RULES}
  const capture=step(start,move('d4','c5'),()=>1)
  assert.equal(capture.event.captureState?.mood,'devastated')
  assert.equal(at(capture.game,sq('c5'))?.mood,'devastated')
  const bonus=step(capture.game,move('g7','g5'),()=>6)
  assert.equal(bonus.game.side,'black')
  assert.notEqual(bonus.game.bonus,null)
  assert.equal(at(bonus.game,sq('c5'))?.mood,'devastated')
  const reply=step(bonus.game,move('g5','g6'))
  assert.equal(reply.game.side,'white')
  assert.equal(at(reply.game,sq('c5'))?.mood,'normal')
  assert.deepEqual(reply.event.effects,[{kind:'absolution',square:sq('c5'),mood:'normal'}])
})

test('a Mercy Kill neither rolls nor uses the knight’s free capture',()=>{
  const start=game(white('n','c3'),black('r','d5',{mood:'devastated',roll:1,rescue:3}))
  assert.equal(captureRollRequired(start,move('c3','d5')),false)
  const result=step(start,move('c3','d5'))
  assert.deepEqual(result.event.effects,[{kind:'mercy',square:sq('d5')}])
  const knight=at(result.game,sq('d5'))!
  assert.deepEqual([knight.mood,knight.roll,knight.kills],['normal',0,0])
})
test('knights roll on their second qualifying capture and the die is recorded',()=>{
  const start=game(white('n','c3'),black('p','d5'),black('p','f6'),black('r','g7'))
  const first=step(start,move('c3','d5'))
  assert.equal(at(first.game,sq('d5'))?.kills,1)
  const afterBlack=step(first.game,move('g7','g6')).game
  assert.equal(captureRollRequired(afterBlack,move('d5','f6')),true)
  const second=step(afterBlack,move('d5','f6'),()=>2)
  assert.equal(second.event.roll,2)
  assert.equal(at(second.game,sq('f6'))?.mood,'guilty')
})
test('manual absolutions can be repeated without using the move or clock increment',()=>{
  const start=game(white('b','d4'),white('q','c3',{mood:'devastated',rescue:1,roll:1}),white('n','e3',{mood:'guilty',roll:2}),black('r','h6'))
  const match={...makeMatch({seconds:60,increment:2},1000),game:start}
  const first=command(match,'white',absolve('d4','c3'),1250,noRoll)!
  assert.equal(first.game.side,'white')
  assert.equal(first.game.turn,match.game.turn)
  assert.equal(first.clock.white,59_750)
  const second=command(first,'white',absolve('d4','e3'),1500,noRoll)!
  assert.equal(second.game.side,'white')
  assert.equal(second.clock.white,59_500)
  assert.equal(play(second.game,{type:'end'},noRoll),undefined)
  const completed=command(second,'white',move('c3','c4'),1800,noRoll)!
  assert.equal(completed.game.side,'black')
  assert.equal(completed.clock.white,61_200)
  assert.equal(at(completed.game,sq('c4'))?.roll,1)
  assert.equal(at(completed.game,sq('e3'))?.mood,'normal')
  for(const action of [move('d4','e5'),move('a1','a2')]){
    const alternative=command(second,'white',action,1800,noRoll)!
    assert.equal(alternative.game.side,'black')
    assert.equal(alternative.game.turn,match.game.turn+1)
    assert.equal(at(alternative.game,sq('c3'))?.mood,'normal')
  }
})
test('shame advances only on the exposed owner’s full turn, then resets a converted piece',()=>{
  const start=game(white('n','d5',{roll:4,kills:2}),white('p','b2'),black('b','e5'),black('p','f6'),white('p','f5'),white('p','f4'))
  const first=step(start,move('b2','b3'))
  assert.deepEqual(first.event.effects,[{kind:'shame',square:sq('d5'),mood:'guilty'},{kind:'shame',square:sq('f5'),mood:'guilty'}])
  const reply=step(first.game,move('h8','h7'))
  assert.equal(at(reply.game,sq('d5'))?.mood,'guilty')
  const second=step(reply.game,move('b3','b4'))
  assert.equal(at(second.game,sq('d5'))?.mood,'devastated')
  const replied=step(second.game,move('h7','h8'))
  const third=step(replied.game,move('b4','b5'))
  const knight=at(third.game,sq('d5'))!
  assert.deepEqual([knight.side,knight.mood,knight.roll,knight.kills],['black','normal',0,0])
  assert.ok(third.event.effects?.some(effect=>effect.kind==='conversion'))
  assert.equal(captureRollRequired(third.game,move('d5','f4')),true)
})
test('a newly exposed piece and a piece that escapes are not shamed that turn',()=>{
  const exposed=step(game(white('r','a5'),black('b','e5')),move('a5','d5'))
  assert.equal(at(exposed.game,sq('d5'))?.mood,'normal')
  const escaped=step(game(white('r','d5'),black('b','e5')),move('d5','d4'))
  assert.equal(at(escaped.game,sq('d4'))?.mood,'normal')
})
test('a friendly bishop blocks shame and reverses one stage each turn',()=>{
  const start=game(white('r','d5',{mood:'devastated',roll:1,rescue:1}),white('b','c4'),white('p','b2'),black('b','e5'))
  const one=step(start,move('b2','b3'))
  assert.equal(at(one.game,sq('d5'))?.mood,'guilty')
  assert.equal(one.event.effects?.[0].kind,'protection')
  const replied=step(one.game,move('h8','h7'))
  const two=step(replied.game,move('b3','b4'))
  assert.equal(at(two.game,sq('d5'))?.mood,'normal')
  assert.equal(at(two.game,sq('d5'))?.roll,1)
})
test('diagonals, bishops, kings and Berserkers cannot be shamed',()=>{
  const start=game(white('r','f6'),white('b','d5'),white('q','f5',{mood:'psychopath',roll:6,kills:1}),white('p','b2'),black('b','e5'),black('b','b1'))
  const result=step(start,move('b2','b3'))
  assert.equal(result.event.effects,undefined)
  assert.equal(at(result.game,sq('a1'))?.mood,'normal')
})
test('a king rallies distressed neighbors immediately and never rolls',()=>{
  const start=game(white('r','c1',{mood:'guilty',roll:3}),white('n','c2',{mood:'devastated',roll:1,rescue:1}),black('p','b1'))
  const result=step(start,move('a1','b1'))
  assert.deepEqual(result.event.effects?.map(effect=>effect.kind),['rally','rally'])
  assert.equal(at(result.game,sq('b1'))?.roll,0)
  assert.equal(at(result.game,sq('c1'))?.mood,'normal')
  assert.equal(at(result.game,sq('c2'))?.mood,'normal')
})
test('bishops are pacifists and capturing one devastates an ordinary piece',()=>{
  const position=game(white('b','c3'),black('b','e5'),white('p','d4'))
  assert.equal(play(position,move('c3','e5'),noRoll),undefined)
  assert.equal(inCheck(game(black('b','c3')),'white'),false)
  const result=step(position,move('d4','e5'))
  assert.equal(result.event.effects?.[0].kind,'bishop-capture')
  const pawn=at(result.game,sq('e5'))!
  assert.deepEqual([pawn.mood,pawn.roll,pawn.rescue],['devastated',0,3])
})
test('Berserkers can capture bishops and keep their reaction and bonus',()=>{
  const start=game(white('r','a4',{mood:'psychopath',roll:6,kills:1}),black('b','d4'))
  const result=step(start,move('a4','d4'))
  assert.equal(result.game.side,'white')
  assert.equal(at(result.game,sq('d4'))?.mood,'psychopath')
  assert.ok(result.game.bonus!==null)
})
test('shame waits until the bonus move is complete',()=>{
  const start=game(white('r','a4',{mood:'psychopath',roll:6,kills:1}),white('q','f6'),black('b','e6'),black('p','d4'))
  const first=step(start,move('a4','d4'))
  assert.equal(at(first.game,sq('f6'))?.mood,'normal')
  const second=step(first.game,move('d4','d5'))
  assert.equal(at(second.game,sq('f6'))?.mood,'guilty')
})
test('promotion preserves the reaction and capture count except for priesthood',()=>{
  const start=game(white('p','b7',{mood:'guilty',roll:3,kills:2}))
  const queen=at(step(start,move('b7','b8','q')).game,sq('b8'))!
  assert.deepEqual([queen.kind,queen.mood,queen.roll,queen.kills],['q','guilty',3,2])
  const bishop=at(step(start,move('b7','b8','b')).game,sq('b8'))!
  assert.deepEqual([bishop.kind,bishop.mood,bishop.roll,bishop.kills],['b','normal',0,0])
})
test('a king cannot be captured in version 4, even by a bonus piece',()=>{
  const start=game(white('r','h4',{mood:'psychopath',roll:6,kills:1}),black('p','h5'))
  const result=step(start,move('h4','h5'))
  assert.ok(result.game.bonus!==null)
  assert.equal(play(result.game,move('h5','h8'),noRoll),undefined)
  assert.ok(legal(result.game).every(a=>a.type!=='move'||a.to!==sq('h8')))
})

test('taking a bishop cannot trigger instant conversion from another bishop',()=>{
  const start=game(white('q','d4'),black('b','e5'),black('b','e4'))
  const result=step(start,move('d4','e5'))
  const queen=at(result.game,sq('e5'))!
  assert.deepEqual([queen.side,queen.mood,queen.rescue],['white','devastated',3])
  assert.equal(result.event.effects?.length,1)
})
test('absolution can unlock a legal reply while the king is in check',()=>{
  const start=game(white('b','b3'),white('r','b2',{mood:'devastated',roll:1,rescue:1}),black('r','a8'))
  assert.equal(inCheck(start,'white'),true)
  const cured=step(start,absolve('b3','b2')).game
  assert.equal(inCheck(cured,'white'),true)
  assert.equal(inCheck(step(cured,move('b2','a2')).game,'white'),false)
})
test('daily uses a single deadline across a passive absolution and board move',()=>{
  const control={seconds:86_400,increment:0,days:1}
  const start=game(white('b','d4'),white('n','e3',{mood:'guilty',roll:2}))
  const match={...makeMatch(control,1000),game:start}
  const passive=command(match,'white',absolve('d4','e3'),1500,noRoll)!
  assert.equal(passive.start+passive.clock.white,match.start+match.clock.white)
  const completed=command(passive,'white',move('e3','f5'),2000,noRoll)!
  assert.equal(completed.clock.white,match.clock.white)
})
test('standard checkmate ends a version 4 game',()=>{
  const start=game(white('q','f7'))
  start.pieces[0]={...start.pieces[0],square:sq('g6')}
  const result=step(start,move('f7','g7'))
  assert.deepEqual(result.game.result,{winner:'white',reason:'Checkmate'})
})
test('unprotected devastation expires after three of the owner’s completed turns',()=>{
  const start=game(white('r','d4',{mood:'devastated',roll:1,rescue:3}),white('p','b2'),black('p','g7'))
  const first=step(start,move('b2','b3'))
  assert.equal(at(first.game,sq('d4'))?.rescue,2)
  const replied=step(first.game,move('g7','g6'))
  assert.equal(at(replied.game,sq('d4'))?.rescue,2)
  const second=step(replied.game,move('b3','b4'))
  assert.equal(at(second.game,sq('d4'))?.rescue,1)
  const third=step(step(second.game,move('g6','g5')).game,move('b4','b5'))
  assert.equal(at(third.game,sq('d4')),undefined)
  assert.equal(third.event.vanished[0]?.square,sq('d4'))
})
