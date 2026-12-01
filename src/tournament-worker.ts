import {DurableObject} from 'cloudflare:workers'
import type {Env,RoomInfo} from './worker.ts'
import {pairRound,standings,type TournamentEntry,type TournamentPlayer,type TournamentRound,type TournamentSettings,type TournamentSummary,type TournamentView} from './tournaments.ts'

type EventState={
  id:string; host:TournamentPlayer; settings:TournamentSettings; invite:string; created:number
  status:TournamentSummary['status']; entries:TournamentEntry[]; rounds:TournamentRound[]
  provisioned:boolean; pendingRemoval?:string
}
const reply=<T>(data:T,status=200)=>({data,status})
const error=(message:string,status=400)=>reply({error:message},status)
const now=()=>Date.now()
const token=()=>crypto.randomUUID().replaceAll('-','')

export class Tournament extends DurableObject<Env>{
  private queue:Promise<unknown>=Promise.resolve()
  private serialize<T>(operation:()=>Promise<T>){
    const result=this.queue.then(operation)
    this.queue=result.catch(()=>{})
    return result
  }
  private load(){return this.ctx.storage.kv.get<EventState>('event')}
  private store(state:EventState){this.ctx.storage.kv.put('event',state)}
  private room(id:string){return this.env.ROOMS.getByName(id)}
  private track(player:string,tournament:string){return this.env.LOBBY.getByName('global-v1').trackTournament(player,tournament)}

  create(id:string,host:TournamentPlayer,settings:TournamentSettings){
    return this.serialize(async()=>{
      if(!this.load()){
        if(!await this.track(host.id,id))return
        this.store({id,host,settings,invite:token(),created:now(),status:'registration',entries:[],rounds:[],provisioned:true})
      }
      return this.summary()
    })
  }

  erasePlayer(player:string){
    return this.serialize(async()=>{
      const state=this.load()
      if(!state)return
      const deleted={id:'deleted:'+token(),name:'Deleted player',account:false}
      if(state.host.id===player){
        state.host=deleted
        if(state.status==='registration')state.status='cancelled'
      }
      const entry=state.entries.find(item=>item.player.id===player)
      if(entry){
        if(!state.rounds.length)state.entries=state.entries.filter(item=>item!==entry)
        else{
          for(const round of state.rounds){
            if(round.bye===player)round.bye=deleted.id
            for(const game of round.games){
              if(game.white!==player&&game.black!==player)continue
              await this.room(game.id).erasePlayer(player)
              if(game.white===player)game.white=deleted.id
              if(game.black===player)game.black=deleted.id
            }
          }
          entry.player=deleted
          entry.removed=true
        }
      }
      if(state.pendingRemoval===player)delete state.pendingRemoval
      this.store(state)
    })
  }

  summary():TournamentSummary|undefined{
    const state=this.load()
    if(!state)return
    return {...state.settings,id:state.id,host:state.host.name,created:state.created,status:state.status,
      players:state.entries.filter(entry=>!entry.removed).length}
  }

  view(player:TournamentPlayer){
    const state=this.load()
    if(!state)return error('Tournament not found',404)
    const host=state.host.id===player.id
    const entry=state.entries.find(entry=>entry.player.id===player.id)
    // Official registration exposes the count only, including to the organizer.
    const names=new Map(state.entries.map(item=>[item.player.id,item.player.name]))
    const rounds=(state.provisioned?state.rounds:state.rounds.slice(0,-1)).map(round=>({
      number:round.number,startsAt:round.startsAt,bye:round.bye?names.get(round.bye):undefined,
      games:round.games.map(game=>({
        id:game.id,white:names.get(game.white)!,black:names.get(game.black)!,result:game.result,
        playing:game.white===player.id||game.black===player.id,
      })),
    }))
    const rows=state.rounds.length?standings(state.entries,state.rounds).map(row=>({
      name:row.entry.player.name,score:row.score,tiebreak:row.tiebreak,removed:Boolean(row.entry.removed),
    })):[]
    return reply<TournamentView>({tournament:this.summary()!,host,joined:Boolean(entry&&!entry.removed),removed:Boolean(entry?.removed),
      invite:host&&state.settings.access==='invite'&&state.status==='registration'?state.invite:undefined,
      rounds,standings:rows,updating:!state.provisioned||Boolean(state.pendingRemoval)})
  }

  change(player:TournamentPlayer,input:{action?:unknown;invite?:unknown;name?:unknown}){
    return this.serialize(()=>this.applyChange(player,input))
  }

  private async applyChange(player:TournamentPlayer,input:{action?:unknown;invite?:unknown;name?:unknown}){
    const state=this.load()
    if(!state)return error('Tournament not found',404)
    const index=state.entries.findIndex(entry=>entry.player.id===player.id)
    if(input.action==='join'||input.action==='leave'){
      if(state.status!=='registration')return error('Registration is closed',409)
      if(input.action==='leave'){
        if(index>=0)state.entries.splice(index,1)
      }else if(index<0){
        if(state.settings.access==='invite'&&input.invite!==state.invite)return error('A tournament invitation is required',403)
        if(state.entries.length>=state.settings.capacity)return error('The tournament is full',409)
        if(!await this.track(player.id,state.id))return error('This account is no longer active',403)
        state.entries.push({player})
      }
      this.store(state)
      return this.view(player)
    }
    if(state.host.id!==player.id)return error('Only the organizer can manage this tournament',403)
    if(input.action==='start'){
      if(state.status!=='registration'||state.entries.length<2)return error('At least two registered players are required',409)
      await this.ctx.storage.setAlarm(now())
      state.status='running'
      this.nextRound(state)
    }else if(input.action==='cancel'){
      if(state.status!=='registration')return error('Only a tournament in registration can be cancelled',409)
      state.status='cancelled'
    }else if(input.action==='remove'){
      if(!state.settings.official||state.status!=='running'||!state.provisioned||state.pendingRemoval)
        return error('Player removal is available during an active official tournament',409)
      const name=input.name
      const target=typeof name==='string'?state.entries.find(entry=>entry.player.name.toLowerCase()===name.toLowerCase()&&!entry.removed):undefined
      if(!target)return error('Active player not found',404)
      await this.ctx.storage.setAlarm(now())
      target.removed=true
      state.pendingRemoval=target.player.id
    }else return error('Unknown tournament action')
    this.store(state)
    return this.view(player)
  }

  private nextRound(state:EventState){
    const active=state.entries.filter(entry=>!entry.removed).length
    if(active<2||state.rounds.length>=Math.min(state.settings.rounds,state.entries.length-(state.entries.length%2?0:1))){
      state.status='finished'
      return
    }
    state.rounds.push(pairRound(state.entries,state.rounds,token,0))
    state.provisioned=false
  }

  alarm(){
    return this.serialize(()=>this.advance())
  }

  wakeForResult(roomId:string){
    return this.serialize(async()=>{
      const state=this.load()
      if(state?.status==='running'&&state.rounds.at(-1)?.games.some(game=>game.id===roomId&&!game.result))
        await this.ctx.storage.setAlarm(now())
    })
  }

  private async advance(){
    const state=this.load()
    const round=state?.rounds.at(-1)
    if(!state||!round||state.status!=='running')return
    const {id}=state
    if(!state.provisioned){
      const seats=new Map(state.entries.map(entry=>[entry.player.id,entry.player]))
      await Promise.all(round.games.map(game=>{
        const white=seats.get(game.white)!,black=seats.get(game.black)!
        const info:RoomInfo={id:game.id,control:state.settings.control,
          seats:{white,black},rated:false,created:now(),open:false,
          tournament:id,tournamentStart:round.startsAt||undefined,tournamentOpensOnMove:round.startsAt===0}
        const deletedSeat=white.id.startsWith('deleted:')?'white':black.id.startsWith('deleted:')?'black':undefined
        return this.room(game.id).initialize(info).then(async()=>{
          if(deletedSeat)await this.room(game.id).tournamentForfeit(id,info.seats[deletedSeat]!.id)
        })
      }))
      round.startsAt ||= now()
      state.provisioned=true
    }
    const pending=state.pendingRemoval
    if(pending){
      const game=round.games.find(game=>!game.result&&(game.white===pending||game.black===pending))
      if(game)await this.room(game.id).tournamentForfeit(id,pending)
      delete state.pendingRemoval
    }
    const results=await Promise.all(round.games.map(game=>game.result??this.room(game.id).tournamentResult(id)))
    round.games.forEach((game,index)=>{if(results[index])game.result=results[index]})
    if(round.games.every(game=>game.result))this.nextRound(state)
    if(state.status==='running')await this.ctx.storage.setAlarm(now()+(state.provisioned?60_000:10))
    this.store(state)
  }
}
