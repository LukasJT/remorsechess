import type {Control} from './match.ts'
import type {Side} from './rules.ts'

export type TournamentPlayer={id:string;name:string;account:boolean}
export type TournamentSettings={
  title:string; official:boolean; access:'open'|'invite'; control:Control; capacity:number; rounds:number
}
export type TournamentSummary=TournamentSettings&{
  id:string; host:string; status:'registration'|'running'|'finished'|'cancelled'; players:number; created:number
}
export type TournamentGame={
  id:string; white:string; black:string; result?:{winner:Side|null;reason:string}
}
export type TournamentRound={number:number;games:TournamentGame[];bye?:string;startsAt:number}
export type TournamentView={
  tournament:TournamentSummary; host:boolean; joined:boolean; removed:boolean; invite?:string; updating:boolean
  rounds:{number:number;startsAt:number;bye?:string;games:(TournamentGame&{playing:boolean})[]}[]
  standings:{name:string;score:number;tiebreak:number;removed:boolean}[]
}
export type TournamentEntry={player:TournamentPlayer;removed?:boolean}
export type TournamentStanding={entry:TournamentEntry;score:number;tiebreak:number;byes:number;opponents:string[];balance:number}
export const tournamentId=/^[a-f0-9]{32}$/

export function standings(entries:TournamentEntry[],rounds:TournamentRound[]):TournamentStanding[]{
  const table=new Map(entries.map(entry=>[entry.player.id,{entry,score:0,tiebreak:0,byes:0,opponents:[] as string[],balance:0}]))
  for(const round of rounds){
    const bye=round.bye&&table.get(round.bye)
    if(bye){bye.score++;bye.byes++}
    for(const game of round.games){
      const white=table.get(game.white)!,black=table.get(game.black)!
      white.opponents.push(game.black);black.opponents.push(game.white)
      white.balance++;black.balance--
      if(game.result){
        white.score+=game.result.winner==='white'?1:game.result.winner===null?.5:0
        black.score+=game.result.winner==='black'?1:game.result.winner===null?.5:0
      }
    }
  }
  for(const row of table.values())row.tiebreak=row.opponents.reduce((total,id)=>total+table.get(id)!.score,0)
  return [...table.values()].sort((a,b)=>Number(Boolean(a.entry.removed))-Number(Boolean(b.entry.removed))||
    b.score-a.score||b.tiebreak-a.tiebreak)
}

export function pairRound(entries:TournamentEntry[],history:TournamentRound[],id:()=>string,startsAt:number):TournamentRound{
  const remaining=standings(entries,history).filter(row=>!row.entry.removed)
  const round:TournamentRound={number:history.length+1,games:[],startsAt}
  if(remaining.length%2){
    const minByes=Math.min(...remaining.map(row=>row.byes))
    const index=remaining.findLastIndex(row=>row.byes===minByes)
    round.bye=remaining.splice(index,1)[0].entry.player.id
  }
  // Try nearby scores first and backtrack if a pairing leaves someone stuck with a rematch.
  let attempts=0
  function withoutRematches(players:TournamentStanding[]):[TournamentStanding,TournamentStanding][]|undefined{
    if(!players.length)return []
    if(++attempts>12_000)return
    const [first,...others]=players
    for(const [index,second] of others.entries()){
      if(first.opponents.includes(second.entry.player.id))continue
      const rest=withoutRematches(others.filter((_,i)=>i!==index))
      if(rest)return [[first,second],...rest]
    }
  }
  const pairs=withoutRematches(remaining)??[]
  if(!pairs.length){
    while(remaining.length){
      const first=remaining.shift()!
      const index=remaining.findIndex(row=>!first.opponents.includes(row.entry.player.id))
      pairs.push([first,remaining.splice(Math.max(index,0),1)[0]])
    }
  }
  for(const [first,second] of pairs){
    const [white,black]=first.balance<second.balance||(first.balance===second.balance&&round.number%2)
      ?[first,second]:[second,first]
    round.games.push({id:id(),white:white.entry.player.id,black:black.entry.player.id})
  }
  return round
}
