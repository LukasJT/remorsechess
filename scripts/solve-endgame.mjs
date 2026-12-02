import assert from 'node:assert/strict'

export const unavailable=255
export const won=-1
export const drawn=-2

// Values are one plus the mate distance. Zero marks a draw.
export function solveEndgame(distance,transitions,count,width){
  let winning=distance.filter(value=>value===1).length
  for(let ply=1;;ply++){
    let changed=0
    for(let i=0;i<distance.length;i++){
      if(distance[i]||!count[i])continue
      const defended=i%2===1
      let canWin=defended
      for(let j=0;j<count[i];j++){
        const child=transitions[i*width+j]
        const winningChild=child===won||child>=0&&distance[child]>0&&distance[child]<=ply
        if(winningChild!==defended){canWin=winningChild;break}
      }
      if(canWin){distance[i]=ply+1;changed++}
    }
    winning+=changed
    if(!changed)break
    assert.ok(ply<100,'Table must converge before the quiet-move draw threshold')
  }
  assert.ok(winning>0)
  assert.equal(winning,distance.filter(n=>n>0&&n<unavailable).length)
  // Check every wave result against its legal children and verify the draw partition is closed.
  for(let index=0;index<distance.length;index++){
    const value=distance[index]
    if(value===unavailable||!count[index])continue
    const defended=index%2===1
    let best=defended?0:Infinity
    let drawEscape=false
    for(let i=0;i<count[index];i++){
      const child=transitions[index*width+i]
      const reply=child===won?1:child===drawn?0:distance[child]
      assert.ok(typeof reply==='number'&&reply<unavailable,'Legal edge left the table')
      if(!reply)drawEscape=true
      if(reply)best=defended?Math.max(best,reply):Math.min(best,reply)
    }
    assert.equal(value,defended&&drawEscape||!Number.isFinite(best)?0:best+1)
  }
  return winning
}
