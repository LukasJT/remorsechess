// Use a disposable local Worker and an unused organizer handle fixture.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { base, register, session } from './support/passkey.mjs'

assert.ok(['127.0.0.1','localhost'].includes(new URL(base).hostname))
const organizer=session(), alice=session(), bob=session(), spectator=session()
const suffix=randomBytes(4).toString('hex')
await register(organizer,'Bardelo_Bardalini')
await Promise.all([register(alice,'alice-'+suffix),register(bob,'bob-'+suffix),spectator('session')])
assert.equal((await organizer('session')).admin,false)
await organizer('admin/users',undefined,403)
assert.equal((await organizer('tournaments')).canOfficial,true)
assert.equal((await alice('tournaments')).canOfficial,false)

const settings={title:'Round night',seconds:300,increment:3,capacity:2,rounds:1}
await alice('tournaments',{...settings,type:'official',access:'open'},403)
const official=await organizer('tournaments',{...settings,type:'official',access:'open'},201)
const path='tournaments/'+official.id
await alice(path,{action:'join'})
await organizer(path,{action:'start'},409)
await bob(path,{action:'join'})
const signups=await organizer(path)
assert.equal(signups.tournament.players,2)
assert.deepEqual(signups.standings,[])
assert.deepEqual(signups.rounds,[])
assert.ok(!JSON.stringify(signups).includes('alice-'+suffix))
await alice(path,{action:'start'},403)
await organizer(path,{action:'start'})

async function until(load,predicate){
  for(let attempt=0;attempt<32;attempt++){
    const value=await load()
    if(predicate(value))return value
    await new Promise(resolve=>setTimeout(resolve,750))
  }
  assert.fail('Worker state did not advance in time')
}
async function enterRoom(player,room){
  await player(room)
  const socket=new WebSocket(base+'/api/'+room+'/ws',{headers:{cookie:player.cookie(),origin:base}})
  try{
    await once(socket,'open',{signal:AbortSignal.timeout(5000)})
    return socket
  }catch(error){
    socket.close()
    throw error
  }
}
const running=await until(()=>organizer(path),view=>view.rounds.length>0)
const {id,white}=running.rounds[0].games[0]
const room='room/'+id
assert.equal((await alice(room+'/cancel-unplayed',{})).resumable,true)
const watcher=await spectator(room)
assert.equal(watcher.seat,null)
assert.equal(watcher.room.control.increment,3)
assert.equal(watcher.match.game.result,null)
assert.equal(watcher.room.tournamentReady,false)
assert.equal(watcher.match.start,0)
assert.equal(watcher.match.clock.white,settings.seconds*1000)
const whitePlayer=white==='alice-'+suffix?alice:bob
const blackPlayer=whitePlayer===alice?bob:alice
const move={type:'move',from:12,to:28}
const cmd={version:watcher.match.version,id:crypto.randomUUID(),action:move}
await whitePlayer(room+'/command',cmd,409)

await spectator(room+'/chat',{action:'request'},403)
await whitePlayer(room+'/chat',{action:'request'})
assert.equal((await blackPlayer(room)).chat.state,'pending')
await whitePlayer(room+'/chat',{action:'accept'},409)
await whitePlayer(room+'/chat',{action:'message',phrase:'hello'},409)
await blackPlayer(room+'/chat',{action:'accept'})
await whitePlayer(room+'/chat',{action:'message',phrase:'<script>alert(1)</script>'},409)
await whitePlayer(room+'/chat',{action:'message',phrase:'constructor'},409)
await whitePlayer(room+'/chat',{action:'message',phrase:'niceMove'})
await whitePlayer(room+'/chat',{action:'message',phrase:'hello'},409)
assert.equal((await blackPlayer(room)).chat.messages[0].phrase,'niceMove')
assert.equal((await spectator(room)).chat,undefined)

let whiteSocket,blackSocket,spectatorSocket
try{
  whiteSocket=await enterRoom(whitePlayer,room)
  spectatorSocket=await enterRoom(spectator,room)
  await whitePlayer(room+'/command',cmd,409)
  blackSocket=await enterRoom(blackPlayer,room)
  const ready=await until(()=>whitePlayer(room),state=>state.room.tournamentReady===true)
  assert.equal(ready.match.start,0)
  assert.equal(ready.match.clock.white,settings.seconds*1000)
  assert.equal(ready.match.clock.black,settings.seconds*1000)
  await blackPlayer(room+'/command',{...cmd,action:{type:'move',from:52,to:36}},422)
  await whitePlayer(room+'/command',{...cmd,action:{type:'move',from:12,to:36}},422)
  assert.equal((await whitePlayer(room)).match.start,0)
  blackSocket.close()
  await until(()=>whitePlayer(room),state=>state.room.tournamentReady===false)
  await whitePlayer(room+'/command',cmd,409)
  blackSocket=await enterRoom(blackPlayer,room)
  await until(()=>whitePlayer(room),state=>state.room.tournamentReady===true)
  const played=await whitePlayer(room+'/command',cmd)
  assert.equal(played.match.log.length,1)
  assert.equal(played.match.game.side,'black')
  assert.ok(played.match.start>=ready.now)
  assert.equal(played.match.clock.white,(settings.seconds+settings.increment)*1000)
  assert.equal(played.match.clock.black,settings.seconds*1000)
  assert.equal(played.room.tournamentReady,undefined)
}finally{
  whiteSocket?.close()
  blackSocket?.close()
  spectatorSocket?.close()
}
await alice(path,{action:'remove',name:white},403)
await organizer(path,{action:'remove',name:white})
const finished=await until(()=>spectator(path),view=>view.tournament.status==='finished')
assert.equal(finished.rounds[0].games[0].result.reason,'Tournament forfeit')
assert.equal(finished.rounds[0].games[0].result.winner,'black')
assert.equal(finished.standings[0].score,1)
assert.equal(finished.standings[1].removed,true)
assert.equal((await spectator(room)).match.game.result.reason,'Tournament forfeit')
await whitePlayer(room+'/rematch',{},409)

const privateEvent=await alice('tournaments',{...settings,type:'player',access:'invite'},201)
const privatePath='tournaments/'+privateEvent.id
assert.ok(!(await spectator('tournaments')).tournaments.some(event=>event.id===privateEvent.id))
assert.equal((await bob(privatePath)).invite,undefined)
await bob(privatePath,{action:'join'},403)
const invite=(await alice(privatePath)).invite
assert.ok(invite)
await bob(privatePath,{action:'join',invite})
await alice(privatePath,{action:'join',invite})
await organizer(privatePath,{action:'join',invite},409)
await bob(privatePath,{action:'leave'})
assert.equal((await alice(privatePath)).tournament.players,1)
await alice(privatePath,{action:'cancel'})
assert.equal((await bob(privatePath)).tournament.status,'cancelled')

const swiss=await alice('tournaments',{...settings,type:'player',access:'open',capacity:3,rounds:2},201)
const swissPath='tournaments/'+swiss.id
await Promise.all([alice,bob,organizer].map(player=>player(swissPath,{action:'join'})))
await alice(swissPath,{action:'start'})
const first=await until(()=>alice(swissPath),view=>view.rounds.length===1)
assert.ok(first.rounds[0].bye)
const firstGame=first.rounds[0].games[0]
const participants=new Map([['alice-'+suffix,alice],['bob-'+suffix,bob],['bardelo_bardalini',organizer]])
await alice(swissPath,{action:'remove',name:firstGame.white},409)
const firstRoom='room/'+firstGame.id
const firstState=await spectator(firstRoom)
assert.equal(firstState.match.start,0)
await participants.get(firstGame.white)(firstRoom+'/command',{
  id:crypto.randomUUID(),version:firstState.match.version,action:{type:'resign'},
})
const second=await until(()=>alice(swissPath),view=>view.rounds.length===2)
assert.notEqual(second.rounds[1].bye,first.rounds[0].bye)
const secondGame=await spectator('room/'+second.rounds[1].games[0].id)
assert.equal(secondGame.seat,null)
assert.equal(secondGame.room.tournament,swiss.id)
assert.equal(secondGame.match.start,0)

const {receipt}=await bob('auth/delete-account',{confirm:'DELETE'},202)
await until(()=>spectator('account-deletion/'+receipt),state=>state.done)
const redacted=await spectator(swissPath)
assert.ok(!JSON.stringify(redacted).includes('bob-'+suffix))
assert.ok(redacted.standings.some(row=>row.name==='Deleted player'&&row.removed))
console.log('Official roles, private registration, live games, forfeits, invitations, consent chat, and account deletion passed')
