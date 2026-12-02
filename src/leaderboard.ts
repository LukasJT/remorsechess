export const leaderboardSize=100
export type LeaderboardEntry={name:string;rating:number;bot?:true}

export const leaderboardPools=['Bullet','Blitz','Rapid'] as const
export type LeaderboardPool=typeof leaderboardPools[number]

export type LeaderboardBotPools=Record<LeaderboardPool,LeaderboardEntry[]>

const nominalCeiling:Record<LeaderboardPool,number>={Bullet:2200,Blitz:2300,Rapid:2100}
const ratingSpan=850

export function makeLeaderboardBots(handle:()=>string,previous?:LeaderboardBotPools):LeaderboardBotPools{
  const names=new Set<string>()
  const makeEntry=(rating:number,previousName?:string):LeaderboardEntry=>{
    let name=previousName??handle()
    while(names.has(name.toLowerCase()))name=handle()
    names.add(name.toLowerCase())
    return {name,rating,bot:true}
  }
  const makePool=(pool:LeaderboardPool)=>{
    const ceiling=nominalCeiling[pool]+Math.floor(Math.random()*31)-15
    const floor=ceiling-ratingSpan
    const ratings=new Set([ceiling,floor])
    // Pool ratings are sampled once, with more entries in the lower half.
    while(ratings.size<leaderboardSize){
      const share=Math.random()**1.6
      ratings.add(Math.round(floor+ratingSpan*share))
    }
    return [...ratings].sort((a,b)=>b-a).map((rating,i)=>makeEntry(rating,previous?.[pool][i]?.name))
  }
  return {Bullet:makePool('Bullet'),Blitz:makePool('Blitz'),Rapid:makePool('Rapid')}
}

// Keep the lowest bot longest, then the highest bot. The golden ratio spreads the rest across the range.
// The order is fixed, so each new player removes one bot without reshuffling the others.
const keepOrder=(i:number)=>i===leaderboardSize-1?-2:i===0?-1:i*0.618033988749895%1

// Qualifying players always keep their places. Labeled bots only fill what is left.
export function fillLeaderboard(players:LeaderboardEntry[],bots:LeaderboardEntry[]):LeaderboardEntry[]{
  const floor=bots.at(-1)!.rating
  const ranked=players.filter(p=>p.rating>=floor).sort((a,b)=>b.rating-a.rating).slice(0,leaderboardSize)
  const taken=new Set(ranked.map(p=>p.name.toLowerCase()))
  const fill=bots.map((bot,i)=>({bot,order:keepOrder(i)}))
    .filter(({bot})=>!taken.has(bot.name.toLowerCase()))
    .sort((a,b)=>a.order-b.order)
    .slice(0,leaderboardSize-ranked.length).map(({bot})=>bot)
  return [...ranked,...fill].sort((a,b)=>b.rating-a.rating)
}
