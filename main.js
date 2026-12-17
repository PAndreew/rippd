import {start,move,winners} from './game.js'
import {render} from './board.js'
import {begin,finish} from './ranking.js'
import {seeded} from './random.js'
let ticket, room
function rankHunt(g){
 ticket=begin('pharaoh')
 ticket?.then(({id})=>{
   if(!id||game!==g||g.index===g.deck.length)return
   g.runId=id
   try{localStorage.pharaoh1=JSON.stringify(g)}catch{/* In-memory game only. */}
 })
}
import {names,card} from './art.js'
const $=id=>document.getElementById(id)
const expand=$('expand')
expand.hidden=!document.fullscreenEnabled
expand.onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
document.onfullscreenchange=()=>{
 expand.title=document.fullscreenElement?'Exit full screen':'Full screen'
 expand.setAttribute('aria-label',expand.title)
 expand.setAttribute('aria-pressed',!!document.fullscreenElement)
}
let saved,angle
try{saved=JSON.parse(localStorage.getItem('pharaoh1'));angle=localStorage.angle}catch{/* Storage may be disabled for local files. */}
let game=saved||start(2,36,true),tilt=angle!=='false',busy=false
const colors=['#7ddac4','#ffb464','#bd9afa','#fa8998','#81bfff']
const player=i=>game.players.length===1?'Solo':room&&i===room.seat?`You (P${i+1})`:`Player ${i+1}`
const dot=i=>`<span class="dot" style="--c:${colors[i]}"></span>`
function draw(message,from){
 const g=game,c=g.deck[g.index]
 g.variants??=g.tiles.map((_,i)=>(i%8+Math.floor(i/8)*2)%3)
 if(!room)try{localStorage.pharaoh1=JSON.stringify(g);localStorage.angle=tilt}catch{/* Play without persistence. */}
 $('turn').textContent=g.players.length===1?'Solo score':room&&g.turn===room.seat?'Your turn':`${player(g.turn)}’s turn`
 $('top').classList.toggle('on',!tilt);$('angle').classList.toggle('on',tilt)
 $('top').setAttribute('aria-pressed',!tilt);$('angle').setAttribute('aria-pressed',tilt)
 $('card').innerHTML=card(c||g.deck.at(-1))
 $('deck').textContent=c?`Card ${g.index+1} of ${g.deck.length}`:'Deck complete'
 $('players').innerHTML=g.players.map((p,i)=>`<div class="row ${i===g.turn?'active':''}" style="--c:${colors[i]}">${dot(i)}${player(i)}<strong>${p.score}</strong><small>pts</small></div>`).join('')
 $('hint').innerHTML=message||'Slide a <b>highlighted pyramid</b> into the open space.'
 render($('board'),g,tilt,from)
 if(!c){
 const win=winners(g);$('result').textContent=g.players.length===1?'Hunt complete':win.length===1?`Player ${win[0]} wins!`:'Shared victory'
 $('final').textContent=g.players.map((p,i)=>`${player(i)}: ${p.score} points · ${p.cards} cards`).join(' / ')
 $('finish').showModal()
 if(ticket){
   finish(ticket,{players:g.players.length,deck:g.deck.length,points:g.players[0].score,cards:g.players[0].cards})
   ticket=null
 }
 }
}
function play(i,actor=room?.seat){
 const remote=room && actor!==room.seat
 if(!Number.isInteger(i)||(!remote&&busy)||(room && game.turn!==actor))return
 const old=game.gap,events=move(game,i)
 if(!events)return
 if(!remote)room?.send(i)
 game.variants[old]=game.variants[i]
 busy=true
 const storm=events.some(e=>e.storm)
 const msg=events.map(e=>e.match?`${player(e.turn)} found the ${names[e.found]}! +${e.value}`:`${names[e.found]} uncovered. ${game.players.length===1?'Card discarded.':'Turn passed.'}`).join(' · ')||'No treasure here. <b>Keep sliding!</b>'
 draw(storm?'Sandstorm! Board rotated clockwise. '+msg:msg,storm?undefined:old)
 if(storm)$('board').animate([{opacity:0,transform:'rotate(-90deg) scale(.6)'}, {opacity:1,transform:'none'}],{duration:600})
 setTimeout(()=>busy=false,storm?600:215)
 return true
}
matchMedia('(max-aspect-ratio: 1/1)').addEventListener('change',()=>render($('board'),game,tilt))
$('board').onclick=e=>{const target=e.target.closest('[data-i]');if(target)play(+target.dataset.i)}
$('board').onkeydown=e=>{if(['Enter',' '].includes(e.key)&&e.target.dataset.i){e.preventDefault();play(+e.target.dataset.i);$('board').querySelector('.legal')?.focus()}}
$('top').onclick=()=>{tilt=false;draw()};$('angle').onclick=()=>{tilt=true;draw()}
$('help').onclick=()=>$('rules').showModal();$('new').onclick=()=>$('setup').showModal()
$('again').onclick=()=>{$('finish').close();$('setup').showModal()}
$('settings').onsubmit=e=>{e.preventDefault();const data=new FormData(e.target);game=start(+data.get('people'),+data.get('length'));rankHunt(game);$('setup').close();draw()}
if(import.meta.env.MODE!=='standalone' && new URLSearchParams(location.search).has('online')){
 $('new').hidden=true
 $('again').textContent='Back to lobby'
 $('again').onclick=()=>location.assign('/')
 import('./invite.js').then(({invite})=>invite('pharaoh', session=>{
   room=session
   game=start(room.count,12,false,seeded(room.seed))
   draw()
 }, play))
}else{
 if(!saved)rankHunt(game)
 else if(saved.runId&&saved.index<saved.deck.length)ticket={id:saved.runId}
 draw()
}
