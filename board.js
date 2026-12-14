import {repeat,icon,names} from './art.js'
import {neighbors} from './game.js'
import grain from './grain.png?inline'
const palettes=[['#ffb17a','#e23d21','#ad2018','#7c120d','#ff6243','#470e0c'],['#fff5a2','#f1b437','#c68924','#935318','#ffda64','#693507'],['#93ceff','#2066d9','#1343a8','#0a286d','#4896ff','#051849']]
const polygon=(p,fill,attr='')=>`<polygon points="${p.join(' ')}" fill="${fill}" ${attr}/>`
const grad=(id,a,b,dir='x2="0" y2="1"')=>`<linearGradient id="${id}" ${dir}><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`
function pyramid(k,tilt){
  const p=palettes[k], tip=[0,tilt?-58:0], a=[-46,-46],b=[46,-46],c=[46,46],d=[-46,46]
  return `<g id="p${k}"><defs>${grad('light'+k,p[0],p[1],'x2=".5" y2="1"')}${grad('mid'+k,p[4],p[2],'x2=".85" y2="1"')}${grad('shade'+k,p[2],p[3],'x2=".5" y2="1"')}${grad('sun'+k,p[4],p[1])}</defs>
  <rect x="-45" y="-41" width="96" height="96" rx="8" fill="#260f01" opacity=".55" filter="url(#soft)"/><rect x="-48" y="-47" width="96" height="98" rx="5" fill="${p[5]}"/><rect x="-48" y="-48" width="96" height="97" rx="5" fill="${p[3]}"/><rect x="-48" y="-49" width="96" height="96" rx="4" fill="${p[4]}"/>
  ${polygon([a,b,c,d],p[1])}${tilt?'':polygon([a,b,tip],`url(#light${k})`)}${polygon([b,c,tip],`url(#shade${k})`)}${polygon([c,d,tip],`url(#mid${k})`)}${polygon([d,a,tip],`url(#sun${k})`)}
  <path d="M-46 -46L${tip}L-46 46M${tip}L46 -46" fill="none" stroke="${p[0]}" stroke-opacity=".57" stroke-width="1.7"/><path d="M-45 44H45L${tip}" fill="none" stroke="${p[5]}" opacity=".34"/><path d="M-46 -46V45H46" fill="none" stroke="${p[0]}" stroke-opacity=".48" stroke-width="2"/><rect x="-46" y="-46" width="92" height="92" fill="url(#grain)" opacity=".09"/><circle cx="${tip[0]}" cy="${tip[1]}" r="1.8" fill="${p[0]}"/></g>`
}
function frame(w,h,t){
 const rect=(pad,fill,y=0,attr='')=>`<rect x="${-pad}" y="${y-pad}" width="${w+2*pad}" height="${h+2*pad}" rx="${pad*.38+3}" fill="${fill}" ${attr}/>`
 const rim=len=>`<path d="M0 -21H${len}M0 -10H${len}" fill="none" stroke="#714213" stroke-width="1.5"/>${repeat(len/25,i=>`<path transform="translate(${25*i} -20)" d="M1 0H24L12 9ZM5 0L12 5L19 0" fill="${i%4?'#9b5521':'#116267'}" stroke="#ffdf88"/>`)}`
 return `${rect(30,'#341d10',t?18:5)}${rect(30,'url(#edge)',t?14:3)}${rect(30,'#472515')}${rect(28,'url(#rim)',0,'stroke="#ffe3a2" stroke-width="2"')}${rect(24,'none',0,'stroke="#985120" stroke-width="2"')}${rim(w)}<g transform="translate(${w} ${h}) rotate(180)">${rim(w)}</g><g transform="translate(0 ${h}) rotate(-90)">${rim(h)}</g><g transform="translate(${w} 0) rotate(90)">${rim(h)}</g>${[[0,0],[w+30,0],[0,h+30],[w+30,h+30]].map(([x,y])=>`<g transform="translate(${x-15} ${y-15}) rotate(45)"><rect x="-7" y="-7" width="14" height="14" fill="#075757" stroke="#663615" stroke-width="3"/><rect x="-3" y="-3" width="6" height="6" fill="#ffda74"/></g>`).join('')}${rect(6,'#65320e',0,'stroke="#ffe08a" stroke-width="2"')}${rect(2,'#bc7a31')}${rect(27,'url(#grain)',0,'opacity=".3"')}`
}
export function render(svg,g,tilt,animateFrom){
 const rot=g.rotation,w=rot%2?600:800,h=1400-w,sy=tilt?.94:1
 const pos=i=>{const x=i%8,y=Math.floor(i/8);return [[x,y],[5-y,x],[7-x,5-y],[y,7-x]][rot]}
 const [gx,gy]=pos(g.gap),legal=neighbors(g.gap),found=g.hidden[g.gap]
 svg.classList.toggle('angled',tilt)
 svg.setAttribute('viewBox',`-38 ${-42-(tilt?30:0)} ${w+76} ${h*sy+(tilt?126:84)}`)
 svg.innerHTML=`<defs><filter id="soft"><feGaussianBlur stdDeviation="3"/></filter><pattern id="grain" width="150" height="150" patternUnits="userSpaceOnUse"><image href="${grain}" width="150" height="150"/></pattern>${grad('edge','#aa6e2d','#643413')}${grad('rim','#fff1a8','#d08c36','x2=".3" y2="1"')}${grad('hole','#180f16','#433239')}${repeat(3,i=>pyramid(i,tilt))}</defs><g transform="scale(1 ${sy})">${frame(w,h,tilt)}
 <g transform="translate(${gx*100+50} ${gy*100+50})"><rect x="-49" y="-49" width="98" height="98" fill="url(#rim)"/><circle r="40" cy="3" fill="#ffe290"/><circle r="40" fill="url(#hole)" stroke="#8a4c18" stroke-width="3"/><g transform="scale(.46)">${found===null?'<path d="M0 -32L32 0L0 32L-32 0ZM0 -16L16 0L0 16L-16 0Z" fill="#b3946777"/>':icon(found)}</g></g>
 ${repeat(48,i=>{
 if(i===g.gap)return ''
 const [x,y]=pos(i),can=legal.includes(i),dx=gx-x,dy=gy-y
 return `<g transform="translate(${x*100+50} ${y*100+50})" ${can?`data-i="${i}" tabindex="0" role="button" class="legal" aria-label="Slide pyramid ${dy?dy>0?'down':'up':dx>0?'right':'left'}"`:''}>${i===animateFrom?`<animateTransform attributeName="transform" type="translate" from="${gx*100+50} ${gy*100+50}" to="${x*100+50} ${y*100+50}" dur=".21s"/>`:''}<use href="#p${g.tiles[i]}"/>${can?`<path d="M-47 -47L0 ${tilt?-58:-47}L47 -47V47H-47Z" stroke-linejoin="round" fill="none" stroke="#55ffe4" stroke-width="4"/><g transform="rotate(${Math.atan2(dy,dx)*180/Math.PI})"><path d="M23 -11L34 0L23 11" stroke="#082e36" stroke-opacity=".6" stroke-width="9" fill="none"/><path d="M23 -11L34 0L23 11" stroke="#d7fff8" stroke-width="5" fill="none"/></g>`:''}</g>`
 })}</g>`
 svg.setAttribute('aria-label',`Pyramids. Opening: ${names[found]||'empty'}`)
}
