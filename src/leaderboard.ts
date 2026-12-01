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

// Keep the 1350 bot longest, then the 2200 bot. The golden ratio spreads the rest across the range.
// The order is fixed, so each new player removes one bot without reshuffling the others.
const keepOrder=(i:number)=>i===leaderboardSize-1?-2:i===0?-1:i*0.618033988749895%1

// Qualifying players always keep their places. Labeled bots only fill what is left.
export function fillLeaderboard(players:LeaderboardEntry[],bots:LeaderboardEntry[]):LeaderboardEntry[]{
  const ranked=players.filter(p=>p.rating>=leaderboardFloor).sort((a,b)=>b.rating-a.rating).slice(0,leaderboardSize)
  const taken=new Set(ranked.map(p=>p.name.toLowerCase()))
  const fill=bots.map((bot,i)=>({bot,order:keepOrder(i)}))
    .filter(({bot})=>!taken.has(bot.name.toLowerCase()))
    .sort((a,b)=>a.order-b.order)
    .slice(0,leaderboardSize-ranked.length).map(({bot})=>bot)
  return [...ranked,...fill].sort((a,b)=>b.rating-a.rating)
}
