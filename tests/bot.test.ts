import {test} from 'node:test'
import assert from 'node:assert/strict'
import {chooseMove} from '../src/bot.ts'
import {pawnEndgameDistance,safeMajorPromotion} from '../src/pawn-endgame.ts'
import {initial,inCheck,legal,play,bishopModes,searchActions,searchOutcomes,type Game,type Piece} from '../src/rules.ts'

function position(pieces:Partial<Piece>[],side:Game['side']='white'):Game{
  const all:Partial<Piece>[]=[{side:'white',kind:'k',square:4},{side:'black',kind:'k',square:60},...pieces]
  return {...initial(3),side,seen:{},pieces:all.map((p,id)=>({id,side:'white',kind:'p',square:10,mood:'normal',roll:0,kills:0,rescue:0,moved:true,...p}))}
}
test('the expert rescues its immobilized queen on the final turn',()=>{
  const g=position([{kind:'q',square:18,mood:'devastated',roll:1,kills:1,rescue:1},{kind:'b',square:19},{side:'black',square:49}])
  assert.deepEqual(chooseMove(g,'expert'),{type:'absolve',from:19,to:18})
})
test('the bot takes a required bonus and can decline under older rules',()=>{
  const g=position([{kind:'n',square:27,mood:'bloodlust',roll:6,kills:3},{kind:'q',square:44},{side:'black',square:49}])
  g.bonus=2
  assert.deepEqual(legal(g),[{type:'move',from:27,to:44}])
  assert.deepEqual(chooseMove(g,'expert'),{type:'move',from:27,to:44})
  assert.deepEqual(chooseMove({...g,rulesVersion:2},'expert'),{type:'end'})
})
test('a repeat capture reports the current mood and original die without rolling again',()=>{
  const g=position([{kind:'n',square:10,mood:'psychopath',roll:6,kills:2},{side:'black',square:27},{side:'black',square:44}])
  const step=play(g,{type:'move',from:10,to:27},()=>{throw Error('Unexpected reroll')})
  assert.deepEqual(step?.event.captureState,{mood:'bloodlust',originalRoll:6,kills:3})
  assert.equal(step?.event.roll,undefined)
})

test('search branches preserve threefold repetition without mutating saved history',()=>{
  for(const mode of [undefined,...bishopModes]){
    const start=initial(undefined,mode)
    let recorded=start, searched=start
    const moves=[[6,21],[62,45],[21,6],[45,62]]
    for(let i=0;i<8;i++){
      const [from,to]=moves[i%moves.length]
      const action={type:'move',from,to} as const
      recorded=play(recorded,action,()=>4)!.game
      searched=play(searched,action,()=>4,true)!.game
      assert.deepEqual(searched.result,recorded.result)
    }
    assert.equal(searched.result?.reason,'Threefold repetition')
    assert.equal(Object.keys(start.seen).length,1)
  }
})

test('search shares the capture preview across all reactions without changing the positions',()=>{
  for(const mode of [undefined,...bishopModes]){
    let game=initial(undefined,mode)
    game=play(game,{type:'move',from:12,to:28})!.game
    game=play(game,{type:'move',from:51,to:35})!.game
    const capture={type:'move',from:28,to:35} as const
    const prepared=searchActions(game)
    assert.deepEqual(prepared.map(row=>row.action),legal(game))
    const selected=prepared.find(({action})=>action.type==='move'&&action.from===capture.from&&action.to===capture.to)!
    const outcomes=searchOutcomes(game,selected)
    assert.deepEqual(outcomes.map(branch=>branch.weight),[1/6,2/6,2/6,1/6])
    for(const [index,face] of [1,2,4,6].entries()){
      const expected=play(game,capture,()=>face)!.game
      const actual=outcomes[index].game
      assert.deepEqual({...actual,seen:undefined},{...expected,seen:undefined})
      for(const [key,count] of Object.entries(expected.seen))assert.equal(actual.seen[key],count)
    }
  }
})

test('tactician converts healthy major-piece endgames under every Bishop mode',()=>{
  const positions=[
    [undefined,[27,14,26],[21,43,2]],
    ['devastate',[40,62,4],[51,20,9]],
    ['ordinary',[30,33,63],[41,29,6]],
  ] as const
  for(const [mode,queen,rook] of positions){
    for(const [kind,squares] of [['q',queen],['r',rook]] as const){
      let game=initial(undefined,mode)
      const piece=game.pieces.find(piece=>piece.side==='white'&&piece.kind===kind)!
      game.pieces=[...game.pieces.filter(piece=>piece.kind==='k'),piece]
        .map((piece,index)=>({...piece,moved:true,square:squares[index]}))
      game.seen={}
      assert.ok(!inCheck(game,'white')&&!inCheck(game,'black'))
      for(let turn=0;turn<70&&!game.result;turn++){
        const move=chooseMove(game,game.side==='white'?'tactical':'rookie',()=>.7)!
        game=play(game,move,()=>4)!.game
      }
      assert.equal(game.result?.winner,'white')
    }
  }
})

function pawnEnding(squares:readonly number[],mode?:Game['bishops'],side:Game['side']='white',mirror=false){
  const game=initial(undefined,mode)
  const defender=side==='white'?'black':'white'
  const flip=(side==='black'?56:0)^(mirror?7:0)
  game.side=side
  game.seen={}
  game.pieces=[game.pieces.find(p=>p.kind==='k'&&p.side===side)!,
    game.pieces.find(p=>p.kind==='k'&&p.side===defender)!,
    game.pieces.find(p=>p.kind==='p'&&p.side===side)!].map((piece,index)=>({
      ...piece,square:squares[index]^flip,moved:index!==2||squares[index]>=16,
    }))
  return game
}
test('three-piece pawn routes survive optimal defense in all Bishop modes and both colors',()=>{
  for(const mode of [undefined,...bishopModes]){
    for(const side of ['white','black'] as const){
      let game=pawnEnding([1,54,12],mode,side,side==='white')
      for(let remaining=29;remaining>0;remaining--){
        assert.deepEqual(pawnEndgameDistance(game),{side,distance:remaining})
        const move=chooseMove(game,'tactical',()=>.5)!
        game=play(game,move,()=>4)!.game
      }
      assert.ok(safeMajorPromotion(game,side))
    }
  }
})
test('the defending king chooses the only move that holds the pawn ending',()=>{
  for(const mode of [undefined,...bishopModes]){
    const game=pawnEnding([0,35,46],mode)
    game.side='black'
    assert.deepEqual(pawnEndgameDistance(game),{side:'white',distance:null})
    assert.deepEqual(chooseMove(game,'elite'),{type:'move',from:35,to:44})
  }
})
