export const leaderboardSize=100
export const leaderboardFloor=1350
const leaderboardCeiling=2200
export type LeaderboardEntry={name:string;rating:number;bot?:true}

// Ratings thin out toward the top.
export function makeLeaderboardBots(handle:()=>string):LeaderboardEntry[]{
  const names=new Set<string>()
  return Array.from({length:leaderboardSize},(_,i)=>{
    let name=handle()
    while(names.has(name))name=handle()
    names.add(name)
    const share=1-i/(leaderboardSize-1)
    return {name,rating:Math.round(leaderboardFloor+(leaderboardCeiling-leaderboardFloor)*share**2),bot:true as const}
  })
}

// Qualifying players always keep their places. Labeled bots only fill what is left.
export function fillLeaderboard(players:LeaderboardEntry[],bots:LeaderboardEntry[]):LeaderboardEntry[]{
  const ranked=players.filter(p=>p.rating>=leaderboardFloor).sort((a,b)=>b.rating-a.rating).slice(0,leaderboardSize)
  const taken=new Set(ranked.map(p=>p.name.toLowerCase()))
  const fill=bots.filter(b=>!taken.has(b.name.toLowerCase())).slice(0,leaderboardSize-ranked.length)
  return [...ranked,...fill].sort((a,b)=>b.rating-a.rating)
}
