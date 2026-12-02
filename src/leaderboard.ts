export const leaderboardSize=100
export const leaderboardFloor=1350
const leaderboardCeiling=2200
export type LeaderboardEntry={name:string;rating:number;bot?:true}

export const leaderboardPools=['Bullet','Blitz','Rapid'] as const
export type LeaderboardPool=typeof leaderboardPools[number]

export function makeLeaderboardBots(handle:()=>string):Record<LeaderboardPool,LeaderboardEntry[]>{
  const names=new Set<string>()
  const makeEntry=(rating:number):LeaderboardEntry=>{
    let name=handle()
    while(names.has(name.toLowerCase()))name=handle()
    names.add(name.toLowerCase())
    return {name,rating,bot:true}
  }
  const makePool=()=>{
    const ratings=new Set([leaderboardCeiling,leaderboardFloor])
    // Pool ratings are sampled once, with more entries in the lower half.
    while(ratings.size<leaderboardSize){
      const share=Math.random()**1.6
      ratings.add(Math.round(leaderboardFloor+(leaderboardCeiling-leaderboardFloor)*share))
    }
    return [...ratings].sort((a,b)=>b-a).map(makeEntry)
  }
  return {Bullet:makePool(),Blitz:makePool(),Rapid:makePool()}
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
