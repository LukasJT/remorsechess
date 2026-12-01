export function ratingDistribution(counts:readonly number[],first:number,step:number){
  const total=counts.reduce((sum,n)=>sum+n,0)
  let cumulative=0
  return counts.map((count,i)=>({rating:first+i*step,count,percentile: total ? 100*(cumulative+=count)/total : 0}))
}
