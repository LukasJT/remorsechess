export const leaderboardPools=['Bullet','Blitz','Rapid'] as const
export const leaderboardSize=50
export type LeaderboardPool=typeof leaderboardPools[number]
export type LeaderboardEntry={name:string;rating:number;self?:boolean;bot?:true}

export function rankLeaderboard<T extends LeaderboardEntry>(players:T[]):T[]{
  return players.sort((a,b)=>b.rating-a.rating||a.name.localeCompare(b.name)).slice(0,leaderboardSize)
}

const ceilings:Record<LeaderboardPool,number>={Bullet:2200,Blitz:2300,Rapid:2100}
export function fillLeaderboard(pool:LeaderboardPool,ranked:LeaderboardEntry[],previous:LeaderboardEntry[]=[]){
  const players=ranked.slice(0,leaderboardSize)
  const names=new Set(players.map(player=>player.name.toLowerCase()))
  const ceiling=Math.min(ceilings[pool],(players.at(-1)?.rating??Infinity)-1)
  const missing=leaderboardSize-players.length
  const entries:LeaderboardEntry[]=[]
  for(const entry of previous){
    if(entries.length===missing)break
    const name=entry.name.toLowerCase()
    if(names.has(name))continue
    names.add(name)
    entries.push(entry)
  }
  return players.concat(Array.from({length:missing},(_,i):LeaderboardEntry=>({
    name:entries[i]?.name??'Simulated '+pool+' '+(i+1),
    rating:Math.max(0,ceiling-10*i-i*7%9),
    bot:true,
  })))
}
