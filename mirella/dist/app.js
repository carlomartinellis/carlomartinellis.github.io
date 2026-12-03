'use strict';
const $ = selector => document.querySelector(selector);
const iconPaths = {
  scissors:'<g fill="currentColor"><path d="M2 3h7v2h2v5H9v2H3v-2H1V5h1zm2 3v3h4V6zM3 15h6v2h2v5H9v2H2v-2H0v-5h3zm1 3v3h4v-3z" fill-rule="evenodd"/><path d="M9 9h3v2h3V9h3V7h3V5h3v4h-3v2h-3v2h-3v1h3v2h3v2h3v3h-3v-1h-3v-2h-3v-2h-3v1H9v-3h2v-2H9z"/></g>',
  scan:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5"/><path d="M8 12h8"/>',
  dice:'<path d="m3 7 9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10"/><path d="m11 7 2-1M7 13v1m9 0v1m2-4v1"/>',
  chair:'<path d="M5 10 4 4l10-1 2 7M3 11l3 5h12l3-6h-3l-2 3H8l-2-3zM12 17v4m-5 1h11"/>',
  'turn-left':'<path d="m8 5-5 5 5 5M3 10h10c9 0 9 10 2 10h-3"/>',
  'turn-right':'<path d="m16 5 5 5-5 5m5-5H11c-9 0-9 10-2 10h3"/>',
  left:'<path d="m15 4-8 8 8 8"/>',right:'<path d="m9 4 8 8-8 8"/>',
  levels:'<g fill="currentColor" stroke="none"><path d="M1 11h3v10H1zm5-5h3v15H6zm5-4h3v19h-3zm5 6h3v13h-3zm5 5h3v8h-3z"/></g>',
  hanger:'<path d="M9 6c0-4 7-4 7 0 0 2-4 3-4 6l10 6v2H2v-2l10-6"/>',
  speaker:'<path d="M3 9h4l5-5v16l-5-5H3zM16 8c3 2 3 6 0 8m3-11c5 4 5 10 0 14"/>',
  bubble:'<path d="M3 3h18v14H9l-5 4v-4H3z"/><path d="M7 10h1m3 0h1m3 0h1"/>',
  send:'<path d="m3 4 19 8-19 8 3-8zM6 12h14"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>'
};
function icon(name){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="round" aria-hidden="true">'+iconPaths[name]+'</svg>'}
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
const api=window.MirellaAvatar;
const labels={head:'Testa',accessory:'Accessori',top:'Busto',pants:'Pantaloni',shoes:'Scarpe'};
const fields=Object.keys(labels);
const look=Object.fromEntries(fields.map(key=>[key,0]));
let angle=0,position=2,origin='camerino',route='',seats=[],seatGeometry=null;
try{
  const saved=JSON.parse(localStorage.getItem('mirella-look')||'null');
  for(const key of fields) if(Number.isInteger(saved?.[key]) && api.options[key][saved[key]])look[key]=saved[key];
  const savedSeat=Number(localStorage.getItem('mirella-sedia')??2);
  if(Number.isInteger(savedSeat)&&savedSeat>=0&&savedSeat<8)position=savedSeat;
}catch{}
const nicknameInput=$('#nickname');
try{nicknameInput.value=(localStorage.getItem('mirella-nome')||'').slice(0,20)}catch{}
function nickname(){return nicknameInput.value.trim()||'Ospite'}
function updateName(){
  $('#nametag').textContent=nickname();
  try{localStorage.setItem('mirella-nome',nickname())}catch{}
}
nicknameInput.addEventListener('input',updateName);
updateName();
function save(){try{localStorage.setItem('mirella-look',JSON.stringify(look));localStorage.setItem('mirella-sedia',String(position))}catch{}}
function announce(message){$('#announcement').textContent=message}
const rows={};
function cycle(key,step){const n=api.options[key].length;look[key]=(look[key]+step+n)%n;refresh();announce(labels[key]+', '+api.options[key][look[key]])}
for(const key of fields){
  const row=document.createElement('div');row.className='option';
  row.innerHTML='<div class="swatch"><canvas width="40" height="40" aria-hidden="true"></canvas></div><div><span class="choice-label"></span><span class="choice-value"></span></div><div class="choice-controls"><button type="button"><span>'+icon('left')+'</span></button><button type="button"><span>'+icon('right')+'</span></button></div>';
  row.querySelector('.choice-label').textContent=labels[key].toUpperCase();
  row.querySelectorAll('button').forEach((btn,i)=>{btn.setAttribute('aria-label',labels[key]+(i?' successivo':' precedente'));btn.onclick=()=>cycle(key,i?1:-1)});
  $('#options').append(row);rows[key]=row;
}
function refresh(){
  for(const key of fields){rows[key].querySelector('.choice-value').textContent=api.options[key][look[key]];api.thumbnail(rows[key].querySelector('canvas'),key,look)}
  api.draw($('#avatar'),look,{angle,seated:false});save();if(seats.length)drawSeated();
}
function rotate(dir){angle=(angle+dir*Math.PI/4)%(2*Math.PI);api.draw($('#avatar'),look,{angle,seated:false})}
$('#rotate-left').onclick=()=>rotate(-1);$('#rotate-right').onclick=()=>rotate(1);
$('#randomize').onclick=()=>{for(const key of fields)look[key]=Math.floor(Math.random()*api.options[key].length);refresh();announce('Nuovo look casuale')};
$('#enter').onclick=()=>{save();location.hash='salone'};$('#edit-look').onclick=()=>location.hash='camerino';
const links=['CHI SIAMO','ARCHIVIO','STAFF','TRASMISSIONI','PUNTATE','COLLABORA'];
const slugs=links.map(s=>s.toLowerCase().replaceAll(' ','-'));
links.forEach((s,i)=>{const a=document.createElement('a');a.href='#info/'+slugs[i];a.innerHTML=s+'<span>'+icon('right')+'</span>';$('#info-links').append(a)});
$('#help').onclick=()=>location.hash=route==='info'?origin:'info';
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&route==='info')location.hash=origin});
function navigate(){
  const [page,section]=location.hash.slice(1).split('/');
  const next=page==='info'?'info':page==='salone'?'salone':'camerino';
  if(next==='info'&&route&&route!=='info')origin=route;
  const changed=route!==next;route=next;
  $('#dressing').hidden=route!=='camerino';$('#salon').hidden=route!=='salone';$('#info').hidden=route!=='info';document.body.classList.toggle('info-open',route==='info');document.body.classList.toggle('salon-open',route==='salone');
  $('#help').setAttribute('aria-expanded',String(route==='info'));$('#help').setAttribute('aria-label',route==='info'?'Chiudi informazioni':'Informazioni su Radio Mirella');$('#help').textContent=route==='info'?'×':'?';
  const subIndex=slugs.indexOf(section);$('#info-detail').hidden=subIndex<0;$('#info-detail h2').textContent=links[subIndex]||'';
  document.querySelectorAll('.info-links a').forEach((a,i)=>{if(i===subIndex)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  document.title='Radio Mirella · '+({camerino:'Il camerino',salone:'Il salone',info:'Informazioni'})[route];
  $('#footer-context').innerHTML=route==='camerino'?'CAMERINO <b>/</b> SALONE':route==='salone'?'IL SALONE':'RADIO MIRELLA';
  if(route==='salone'){loadSeats();requestAnimationFrame(()=>{const wrap=$('.room-scroll');if(wrap.scrollWidth>wrap.clientWidth)wrap.scrollLeft=(wrap.scrollWidth-wrap.clientWidth)/2})}
  if(changed){window.scrollTo(0,0);const h=document.querySelector('main section:not([hidden]) h1');if(h){h.tabIndex=-1;h.focus({preventScroll:true})}}
}
window.addEventListener('hashchange',navigate);
function drawStage(){
  const el=$('#stage-art'),rect=el.getBoundingClientRect();if(!rect.width)return;
  const w=Math.round(rect.width/2),h=Math.round(rect.height/2);el.width=w;el.height=h;const c=el.getContext('2d');c.imageSmoothingEnabled=false;
  const cx=w*.5,cy=h*.706,rx=Math.min(w*.297,h*.39),ry=rx*.247;
  function oval(x,y,a,b,color){c.fillStyle=color;c.beginPath();c.ellipse(Math.round(x),Math.round(y),a,b,0,0,Math.PI*2);c.fill()}
  oval(cx+rx*.15,cy+ry*.95,rx*1.04,ry*.88,'#9b8cbf');
  for(let n=13;n>=0;n--)oval(cx,cy+n,rx,ry,n>=12?'#29242c':n>=9?'#51465b':n>=4?'#eb8b7b':n===3?'#3e3644':'#28242d');
  oval(cx,cy,rx-2,ry-1,'#eee8df');
  c.save();c.beginPath();c.ellipse(cx,cy,rx-2,ry-1,0,0,Math.PI*2);c.clip();c.translate(cx,cy);c.scale(1,.247);c.rotate(Math.PI/4);
  const tile=rx*.40;for(let i=-5;i<5;i++)for(let j=-5;j<5;j++)if((i+j)%2===0){c.fillStyle='#48404d';c.fillRect(i*tile,j*tile,tile+.2,tile+.2)}c.restore();
  oval(cx+rx*.05,cy+1,rx*.36,ry*.40,'#48404d77');
  function sparkle(x,y,r){c.fillStyle='#fff7e2';const sx=Math.round(w*x),sy=Math.round(h*y);c.beginPath();[[0,-r],[.18*r,-.23*r],[.7*r,0],[.18*r,.2*r],[0,r],[-.18*r,.2*r],[-.7*r,0],[-.18*r,-.23*r]].forEach(([a,b],i)=>i?c.lineTo(sx+a,sy+b):c.moveTo(sx+a,sy+b));c.closePath();c.fill()}
  sparkle(.235,.39,10);sparkle(.265,.35,4);sparkle(.78,.57,9);sparkle(.805,.535,4);
}
new ResizeObserver(drawStage).observe($('.stage'));
let seatRequest;
async function loadSeats(){
  if(!seatRequest)seatRequest=fetch('assets/sedute.json').then(r=>{if(!r.ok)throw Error('seat layout');return r.json()}).then(initSeats).catch(()=>{seatRequest=null});return seatRequest;
}
function initSeats(data){
  seatGeometry=data;
  seats=data.seats.map(s=>({x:s.seat[0],y:s.seat[1],width:(s.seat[1]-s.head[1])*data.height/113*180/data.width,anchorY:132/208,angle:s.facing==='right'?-1.40:.46,overlay:'braccioli.png'}));position=Math.min(position,seats.length-1);
  $('#seats').replaceChildren();seats.forEach((s,i)=>{const b=document.createElement('button');b.className='seat-hit';b.style.left=s.x*100+'%';b.style.top=s.y*100+'%';b.setAttribute('aria-label','Siediti sulla poltrona '+(i+1));b.onclick=()=>{position=i;drawSeated();save();announce('Poltrona '+(i+1))};$('#seats').append(b)});drawSeated();
}
function drawSeated(){
  const s=seats[position];if(!s)return;const av=$('#seated');
  const tag=document.getElementById("nametag");tag.style.left=s.x*100+'%';tag.style.top=(s.y-s.width*seatGeometry.width/seatGeometry.height*118/180)*100+'%';av.style.left=s.x*100+'%';av.style.top=s.y*100+'%';av.style.width=(s.width||.125)*100+'%';av.style.height='auto';
  av.style.transform='translate(-50%, -'+(s.anchorY||.67)*100+'%)';api.draw(av,look,{angle:s.angle||0,seated:true});$('#chair-front').style.backgroundImage=s.overlay?'url("assets/'+s.overlay+'")':'none';
  document.querySelectorAll('.seat-hit').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===position)));
}
$('#chat-form').onsubmit=e=>{e.preventDefault();const input=$('#chat-input'),value=input.value.trim();if(!value)return;$('.chat-empty')?.remove();const p=document.createElement('p'),b=document.createElement('b');b.textContent=nickname()+': ';p.append(b,document.createTextNode(value));$('#messages').append(p);input.value='';$('#messages').scrollTop=$('#messages').scrollHeight};
[18,38,27,64,43,78,100,67,35,60,87,43,57,79,34,52,22].forEach(v=>{const bar=document.createElement('i');bar.style.height=v+'%';$('.meter').append(bar)});
refresh();navigate();


