export function start(count=2,length=36,firstDeal=false,random=Math.random){
 function shuffle(items){
  for(let i=items.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[items[i],items[j]]=[items[j],items[i]]}
  return items
}
  const tiles=shuffle(Array.from({length:47},(_,i)=>i%3))
  const gap=random()<.5?19:28
  tiles.splice(gap,0,null)
  const hidden=Array(48).fill(null)
  shuffle([...Array(12).keys()]).forEach((id,i)=>{
    const corner=2*(i%4)+16*Math.floor(i/4)
    hidden[corner+shuffle([0,1,8,9].filter(n=>corner+n!==gap))[0]]=id
  })
  const deck=Array.from({length:length/12},(_,stage)=>shuffle([...Array(12).keys()]).map((id,i)=>({id,value:stage+1+(i%4===3?1:0),storm:stage>0&&i===5}))).flat()
  // Open the tutorial deal with the winged scarab. Later deals are shuffled.
  if(firstDeal){
    const first=deck.find(c=>c.id===0)
    first.id=deck[0].id
    deck[0].id=0
  }
  return {tiles,hidden,gap,deck,rotation:0,turn:0,index:0,players:Array.from({length:count},()=>({score:0,cards:0}))}
}
export function neighbors(i){return [i-1,i+1,i-8,i+8].filter(n=>n>=0&&n<48&&(Math.abs(n-i)===8||Math.floor(n/8)===Math.floor(i/8)))}
export function move(g,n){
  if(!neighbors(g.gap).includes(n)||g.index===g.deck.length)return
  g.tiles[g.gap]=g.tiles[n];g.tiles[n]=null;g.gap=n
  const found=g.hidden[n],events=[]
  if(found===null)return events
  do{
    const player=g.players[g.turn],card=g.deck[g.index],match=found===card.id
    events.push({turn:g.turn,match,found,value:card.value})
    if(match){player.score+=card.value;player.cards++}
    g.turn=(g.turn+1)%g.players.length
    if(!match&&g.players.length>1)break
    g.index++
    if(g.deck[g.index]?.storm){g.rotation=(g.rotation+1)%4;events.at(-1).storm=true}
  }while(g.deck[g.index]?.id===found)
  return events
}
export function winners(g){
  const rank=p=>100*p.score+p.cards, max=Math.max(...g.players.map(rank))
  return g.players.flatMap((p,i)=>rank(p)===max?[i+1]:[])
}
