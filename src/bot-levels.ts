import type {BishopRules} from './rules.ts'

export const difficulties={
  rookie:{name:'Rookie',description:'Looks ahead and occasionally misses a tactic.',depth:1,beam:3,roots:12,budget:900,mistake:.15},
  tactical:{name:'Tactician',description:'Searches replies, likely recaptures, and bishop rescues.',depth:2,beam:5,roots:15,budget:5200,mistake:0},
  expert:{name:'Grandmaster',description:'Searches more replies and extends forcing captures and bonus turns.',depth:3,beam:6,roots:18,budget:16_000,mistake:0},
  ranked:{name:'Ranked',description:'Searches wider and deeper, including forcing captures and bonus turns.',depth:4,beam:8,roots:24,budget:46_000,mistake:0},
  championship:{name:'Championship',description:'Searches five turns with a wider set of candidate moves.',depth:5,beam:10,roots:30,budget:110_000,mistake:0},
  elite:{name:'Elite',description:'Searches up to six turns and evaluates a broader set of candidate moves.',depth:6,beam:12,roots:36,budget:160_000,mistake:0},
} as const
export type Difficulty=keyof typeof difficulties

export const practiceStrengths=[
  {elo:100,level:null},
  {elo:500,level:'rookie'},
  {elo:900,level:'tactical'},
  {elo:1400,level:'expert'},
  {elo:1750,level:'ranked'},
  {elo:2000,level:'championship'},
  {elo:2400,level:'elite'},
] as const

const noviceSearchChance=0.25**2.15
function beginnerSearchChance(elo:number,bishops?:BishopRules){
  const ordinary=bishops==='ordinary'
  const anchors=[[100,0],[150,noviceSearchChance],[200,ordinary ? .09 : .108],[300,ordinary ? .17 : .22],[500,1]] as const
  const upper=anchors.findIndex(([rating])=>rating>=elo)
  if(upper<=0)return 0
  const [nextRating,nextChance]=anchors[upper]
  const [lastRating,lastChance]=anchors[upper-1]
  return lastChance+(nextChance-lastChance)*(elo-lastRating)/(nextRating-lastRating)
}

export function practiceDifficulty(elo:number,random=Math.random,bishops?:BishopRules):Difficulty|null{
  const index=practiceStrengths.findIndex(tier=>tier.elo>=elo)
  if(index<0)return practiceStrengths[practiceStrengths.length-1].level
  const upper=practiceStrengths[index],lower=practiceStrengths[index-1]
  if(!lower||elo===upper.elo)return upper.level
  const share=(elo-lower.elo)/(upper.elo-lower.elo)
  // Even occasional tactical moves have a large effect against an entirely random bot.
  const searchChance=lower.level===null?beginnerSearchChance(elo,bishops):share
  return random()<searchChance?upper.level:lower.level
}
