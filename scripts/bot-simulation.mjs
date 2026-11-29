// Mulberry32 gives deterministic, independent streams for self-play, openings and dice.
export function random(seed){
  return ()=>{
    seed=(seed+0x6d2b79f5)>>>0
    let value=Math.imul(seed^(seed>>>15),seed|1)
    value^=value+Math.imul(value^(value>>>7),value|61)
    return ((value^(value>>>14))>>>0)/0x100000000
  }
}
