import {repeat,coin,names} from './art.js'
import {neighbors} from './game.js'
import grain from './grain.png?inline'
const stones=import.meta.glob('./materials/stone-*.webp',{query:'?inline',import:'default',eager:true})

function definitions(tilt,sy){
 const assets=repeat(9,i=>{
  const url=stones[`./materials/stone-${+tilt}-${Math.floor(i/3)}-${i%3}.webp`]
  return `<image id="stone${i}" href="${url}" x="-54" y="-54" width="108" height="108" transform="scale(1 ${1/sy})"/>`
 })
 return `<defs>${assets}
 <pattern id="grain" width="150" height="150" patternUnits="userSpaceOnUse"><image href="${grain}" width="150" height="150"/></pattern>
 <linearGradient id="edge" x2="0" y2="1"><stop stop-color="#9c5e33"/><stop offset="1" stop-color="#45200e"/></linearGradient>
 <linearGradient id="rim" x2=".7" y2="1"><stop stop-color="#b58048"/><stop offset=".26" stop-color="#f2cf89"/><stop offset=".53" stop-color="#99612f"/><stop offset=".82" stop-color="#deac63"/><stop offset="1" stop-color="#945625"/></linearGradient>
 <radialGradient id="hole"><stop stop-color="#48281a"/><stop offset=".85" stop-color="#26140e"/><stop offset="1" stop-color="#110904"/></radialGradient>
 <filter id="shade" x="-20%" y="-20%" width="150%" height="160%"><feGaussianBlur stdDeviation="3"/></filter></defs>`
}
function frame(w,h,t){
 const rect=(pad,fill,y=0,stroke='none')=>`<rect x="${-pad}" y="${y-pad}" width="${w+2*pad}" height="${h+2*pad}" rx="${pad*.38+3}" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>`
 const rim=len=>`<path d="M0 -21H${len}M0 -10H${len}" fill="none" stroke="#714213" stroke-width="1.5"/>${repeat(len/25,i=>`<path transform="translate(${25*i} -20)" d="M1 0H24L12 9ZM5 0L12 5L19 0" fill="${i%4?'#753e1c':'#104d48'}" stroke="#ffe2a6"/>`)}`
 const corners=[[0,0],[w+30,0],[0,h+30],[w+30,h+30]].map(([x,y])=>`<g transform="translate(${x-15} ${y-15}) rotate(45)"><rect x="-7" y="-7" width="14" height="14" fill="#075757" stroke="#663615" stroke-width="3"/><rect x="-3" y="-3" width="6" height="6" fill="#ffda74"/></g>`).join('')
 return `${rect(30,'#251307',t?16:4)}${rect(30,'url(#edge)',t?13:2)}${rect(30,'#482718')}${rect(28,'url(#rim)',0,'#ffe3a2')}${rect(24,'none',0,'#774321')}${rim(w)}<g transform="translate(${w} ${h}) rotate(180)">${rim(w)}</g><g transform="translate(0 ${h}) rotate(-90)">${rim(h)}</g><g transform="translate(${w} 0) rotate(90)">${rim(h)}</g>${corners}${rect(6,'#582c10',0,'#ffe08a')}${rect(3,'#301909')}<g opacity=".26">${rect(27,'url(#grain)')}</g>`
}
function opening(x,y,found){
 const center=found===null?'<path d="M0 -18L18 0L0 18L-18 0ZM0 -9L9 0L0 9L-9 0Z" fill="#be926677"/>':`<g transform="scale(.41)">${coin(found)}</g>`
 return `<g transform="translate(${x} ${y})"><rect x="-49" y="-49" width="98" height="98" fill="url(#rim)"/><rect x="-49" y="-49" width="98" height="98" fill="url(#grain)" opacity=".25"/><circle r="43" cy="2" fill="#ffda8b"/><circle r="43" fill="url(#hole)" stroke="#794214" stroke-width="2"/>${center}</g>`
}
function marker(dx,dy,tilt){
 return `<path d="M-48 -48L0 ${tilt?-59:-48}L48 -48V48H-48Z" stroke-linejoin="round" fill="none" stroke="#91ffe1" stroke-width="2.7"/><g transform="rotate(${Math.atan2(dy,dx)*180/Math.PI})"><circle cx="30" r="11" fill="#14251ed9" stroke="#a8f9db"/><path d="M28 -5L33 0L28 5" stroke="#bcffe9" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/></g>`
}
export function render(svg,g,tilt,animateFrom){
 const portrait=matchMedia('(max-aspect-ratio: 1/1)').matches
 const rot=(g.rotation+Number(portrait))%4,w=rot%2?600:800,h=1400-w,sy=tilt?Math.cos(Math.PI/5):1
 const pos=i=>{const x=i%8,y=Math.floor(i/8);return [[x,y],[5-y,x],[7-x,5-y],[y,7-x]][rot].map(n=>n*100+50)}
 const [gx,gy]=pos(g.gap),legal=neighbors(g.gap),found=g.hidden[g.gap]
 svg.classList.toggle('angled',tilt)
 svg.setAttribute('viewBox',`-36 -35 ${w+72} ${h*sy+(tilt?82:74)}`)
 const order=Array.from({length:48},(_,i)=>i).filter(i=>i!==g.gap).sort((a,b)=>pos(a)[1]-pos(b)[1])
 const pieces=order.map(i=>{
  const [x,y]=pos(i),can=legal.includes(i),dx=gx-x,dy=gy-y
  const action=can?`data-i="${i}" tabindex="0" role="button" class="legal" aria-label="Slide pyramid ${dy?dy>0?'down':'up':dx>0?'right':'left'}"`:''
  const slide=i===animateFrom?`<animateTransform attributeName="transform" type="translate" from="${gx} ${gy}" to="${x} ${y}" dur=".21s"/>`:''
  const variant=g.variants[i]
  return `<g transform="translate(${x} ${y})" ${action}>${slide}<rect x="-45" y="-43" width="97" height="98" rx="4" fill="#100803" opacity=".9" filter="url(#shade)"/><use href="#stone${g.tiles[i]*3+variant}"/>${can?marker(dx,dy,tilt):''}</g>`
 }).join('')
 svg.innerHTML=`${definitions(tilt,sy)}<g transform="scale(1 ${sy})">${frame(w,h,tilt)}${opening(gx,gy,found)}${pieces}</g>`
 svg.setAttribute('aria-label',`Pyramids. Opening: ${names[found]||'empty'}`)
}
