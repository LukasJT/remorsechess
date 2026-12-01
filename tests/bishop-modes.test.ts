import {test} from 'node:test'
import assert from 'node:assert/strict'
import {at,captureRollRequired,inCheck,initial,legal,play,type Action,type BishopRules,type Game,type Piece,type Side} from '../src/rules.ts'
import {chooseMove} from '../src/bot.ts'
import {coachPointer} from '../src/coach.ts'
import {compatibleClock,makeMatch,withBishops} from '../src/match.ts'
import {rules,rulesSummary,rulesSummaryFor} from '../src/official-text.ts'

const modes=['devastate','ordinary'] as const
const sq=(s:string)=>s.charCodeAt(0)-97+8*(Number(s[1])-1)
const p=(side:Side,kind:Piece['kind'],square:string,extra:Partial<Piece>={}):Piece=>
  ({id:0,side,kind,square:sq(square),moved:true,roll:0,kills:0,rescue:0,mood:'normal',...extra})
const game=(bishops:BishopRules|undefined,...pieces:Piece[]):Game=>({...initial(7,bishops),seen:{},
  pieces:[p('white','k','a1'),p('black','k','h8'),...pieces].map((piece,id)=>({...piece,id}))})
const move=(from:string,to:string,promotion?:Piece['kind']):Action=>({type:'move',from:sq(from),to:sq(to),...(promotion?{promotion}:{})})
const noRoll=()=>{throw Error('Unexpected roll')}
function step(g:Game,action:Action,die:()=>number=noRoll){
  const result=play(g,action,die)
  assert.ok(result,JSON.stringify(action))
  assert.equal(result.game.bishops,g.bishops)
  return result
}

test('the newest rules are the default, and matches keep their chosen mode',()=>{
  assert.equal('bishops' in initial(),false)
  assert.equal(makeMatch({seconds:60,increment:0}).game.bishops,undefined)
  for(const mode of modes){
    const control=withBishops({seconds:180,increment:0},mode)
    assert.equal(makeMatch(control).game.bishops,mode)
    assert.deepEqual(withBishops(control),{seconds:180,increment:0})
    assert.ok(compatibleClock(control,'any'))
  }
})
test('Bishops can capture and give check only in the two optional modes',()=>{
  const pieces=[p('white','b','d4'),p('black','p','f6')]
  assert.equal(play(game(undefined,...pieces),move('d4','f6'),noRoll),undefined)
  assert.equal(inCheck(game(undefined,pieces[0]),'black'),false)
  for(const mode of modes){
    assert.equal(inCheck(game(mode,pieces[0]),'black'),true)
    assert.ok(legal(game(mode,...pieces),sq('d4')).some(a=>a.type==='move'&&a.to===sq('f6')))
  }
})
test('capturing Bishops use every normal Capture Reaction, including repeats',()=>{
  for(const mode of modes){
    for(const [roll,mood] of [[1,'devastated'],[2,'guilty'],[3,'guilty'],[4,'normal'],[5,'normal'],[6,'psychopath']] as const){
      assert.equal(at(step(game(mode,p('white','b','b4'),p('black','p','d6')),move('b4','d6'),()=>roll).game,sq('d6'))?.mood,mood)
    }
    const repeat=step(game(mode,p('white','b','b4',{roll:2,kills:1}),p('black','p','d6')),move('b4','d6'))
    assert.equal(at(repeat.game,sq('d6'))?.mood,'guilty')
    const extra=step(game(mode,p('white','b','b4',{mood:'psychopath',roll:6,kills:1}),p('black','p','d6')),move('b4','d6'))
    assert.notEqual(extra.game.bonus,null)
    const lust=step(game(mode,p('white','b','b4',{mood:'psychopath',roll:6,kills:2}),p('black','p','d6')),move('b4','d6'))
    assert.equal(at(lust.game,sq('d6'))?.mood,'bloodlust')
  }
})
test('capturing a Bishop devastates in the middle mode and is ordinary in the right mode',()=>{
  for(const [kind,from] of [['r','d1'],['b','b4'],['q','a6']] as const){
    const pieces=[p('white',kind,from),p('black','b','d6')]
    const middle=step(game('devastate',...pieces),move(from,'d6'))
    assert.deepEqual([at(middle.game,sq('d6'))?.mood,at(middle.game,sq('d6'))?.roll],['devastated',0])
    const right=game('ordinary',...pieces)
    assert.equal(captureRollRequired(right,move(from,'d6')),true)
    const result=step(right,move(from,'d6'),()=>4)
    assert.deepEqual([at(result.game,sq('d6'))?.mood,at(result.game,sq('d6'))?.roll,result.event.effects],['normal',4,undefined])
  }
  const repeat=step(game('ordinary',p('white','r','d1',{roll:2,kills:1}),p('black','b','d6')),move('d1','d6'))
  assert.equal(at(repeat.game,sq('d6'))?.mood,'guilty')
})
test('other rules stay the same for Knights, Mercy Kills, Shame and promotion',()=>{
  for(const mode of modes){
    assert.equal(captureRollRequired(game(mode,p('white','n','c4'),p('black','p','d6')),move('c4','d6')),false)
    const mercy=step(game(mode,p('white','b','b4'),p('black','b','d6',{mood:'devastated',roll:1,kills:1,rescue:3})),move('b4','d6'))
    assert.deepEqual(mercy.event.effects?.map(e=>e.kind),['mercy'])
    const shame:Game={...game(mode,p('white','b','d4'),p('white','r','c5'),p('black','b','d5')),side:'black'}
    const next=step(step(shame,move('h8','h7')).game,move('a1','b1')).game
    assert.equal(at(next,sq('d4'))?.mood,'normal')
    const bishop=at(step(game(mode,p('white','p','b7',{mood:'guilty',roll:2,kills:1})),move('b7','b8','b')).game,sq('b8'))!
    assert.deepEqual([bishop.mood,bishop.roll,bishop.kills,bishop.reborn],['normal',0,0,true])
  }
})
test('a distressed Bishop needs another Bishop or its King, and cannot Absolve itself',()=>{
  const hurt={mood:'guilty',roll:2,kills:1} as const
  const round=(g:Game)=>step(step(g,move('a1','b1')).game,move('h8','h7')).game
  for(const mode of modes){
    assert.equal(at(round(game(mode,p('white','b','e4',hurt))),sq('e4'))?.mood,'guilty')
    assert.equal(at(round(game(mode,p('white','b','e4',hurt),p('white','b','d4'))),sq('e4'))?.mood,'normal')
    assert.equal(at(step(game(mode,p('white','b','c2',hurt)),move('a1','b1')).game,sq('c2'))?.mood,'normal')
  }
})
test('bots, coach and rules text follow the selected mode',()=>{
  for(const mode of modes){
    const g=game(mode,p('white','b','b4'),p('black','q','d6'))
    assert.deepEqual(chooseMove(g,'tactical',()=>1),move('b4','d6'))
    assert.ok(!coachPointer(g,'white',sq('b4')).includes('cannot capture'))
    const text=rulesSummaryFor(mode)
    assert.ok(!text.includes(rules.pacifist)&&!text.includes(rules.righteous))
    assert.equal(text.includes(rules.unthinkable),mode==='devastate')
  }
  assert.equal(rulesSummaryFor(),rulesSummary)
})
