export const leaderboardPools=['Bullet','Blitz','Rapid'] as const
export type LeaderboardEntry={name:string;rating:number;self?:boolean}

export function rankLeaderboard<T extends LeaderboardEntry>(players:T[],limit=100):T[]{
  return players.sort((a,b)=>b.rating-a.rating||a.name.localeCompare(b.name)).slice(0,limit)
}
