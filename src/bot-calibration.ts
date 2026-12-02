import type {BishopRules} from './rules.ts'

// Test games against the 100 target. Order: wins, losses, draws, unfinished at 240 actions.
const benchmarkAgainst100:Record<'standard'|BishopRules,Record<number,readonly [number,number,number,number]>>={
  standard:{150:[279,148,21,320],200:[175,52,11,146],300:[242,28,30,84]},
  devastate:{150:[243,140,58,327],200:[167,49,28,140],300:[227,30,47,80]},
  ordinary:{150:[264,140,40,324],200:[158,49,33,144],300:[210,39,40,95]},
}

export function observedPracticeOdds(target:number,reference:number,bishops?:BishopRules){
  if(reference!==100)return ''
  const result=benchmarkAgainst100[bishops??'standard'][target]
  if(!result)return ''
  const [wins,losses,draws,unfinished]=result
  const games=wins+losses+draws+unfinished
  const percent=(count:number)=>(100*count/games).toFixed(1)+'%'
  return 'In '+games+' bot-vs-bot tests with the selected Bishop rules, the '+target+
    ' target won '+percent(wins)+' against 100. Losses '+percent(losses)+', draws '+
    percent(draws)+', unfinished '+percent(unfinished)+'.'
}
