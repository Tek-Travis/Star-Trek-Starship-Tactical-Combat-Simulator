
(function(){
const E=window.Engine,SD=window.SHIP_DATA;
const $=id=>document.getElementById(id);
const TILT=35*Math.PI/180,YS=Math.sin(TILT),HS=1;
const SHN={1:'1 Port-Fwd',2:'2 Fwd',3:'3 Stbd-Fwd',4:'4 Stbd-Aft',5:'5 Aft',6:'6 Port-Aft'};
const SIDE_COL=['#ff5c5c','#5cb8ff','#7dff7a','#ffd04d','#d58bff','#ff9a3c'];
/* ---------- sound (synth, 1980s style) ---------- */
const Snd={ctx:null,mute:false,files:{},names:['ui_click','power_set','move','phaser','disruptor','torpedo','shield_hit','hull_hit','explosion','turn_start','red_alert','victory','miss'],
 init(){if(this.ctx)return;try{this.ctx=new(window.AudioContext||window.webkitAudioContext)();}catch(e){}
  this.names.forEach(n=>{const tryLoad=ext=>{const a=new Audio('assets/sounds/'+n+'.'+ext);a.addEventListener('canplaythrough',()=>{this.files[n]=a;},{once:true});a.addEventListener('error',()=>{if(ext==='mp3')tryLoad('wav');},{once:true});a.load();};tryLoad('mp3');});},
 tone(f0,f1,d,type,v,delay){const c=this.ctx;if(!c)return;const t=c.currentTime+(delay||0);const o=c.createOscillator(),g=c.createGain();o.type=type||'square';o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+d);g.gain.setValueAtTime(v||0.15,t);g.gain.exponentialRampToValueAtTime(0.001,t+d);o.connect(g).connect(c.destination);o.start(t);o.stop(t+d+0.02);},
 noise(d,f,v,delay){const c=this.ctx;if(!c)return;const t=c.currentTime+(delay||0);const n=Math.floor(c.sampleRate*d),b=c.createBuffer(1,n,c.sampleRate),a=b.getChannelData(0);for(let i=0;i<n;i++)a[i]=Math.random()*2-1;const s=c.createBufferSource();s.buffer=b;const fl=c.createBiquadFilter();fl.type='lowpass';fl.frequency.value=f;const g=c.createGain();g.gain.setValueAtTime(v||0.2,t);g.gain.exponentialRampToValueAtTime(0.001,t+d);s.connect(fl).connect(g).connect(c.destination);s.start(t);},
 play(n){if(this.mute)return;if(this.files[n]){try{const a=this.files[n].cloneNode();a.play();return;}catch(e){}}if(!this.ctx)return;const T=this;
  ({ui_click(){T.tone(1200,1000,.03,'square',.08);},power_set(){T.tone(660,990,.08,'square',.1);},move(){T.tone(240,330,.1,'triangle',.1);},
   phaser(){T.tone(2000,250,.4,'square',.12);},disruptor(){T.tone(180,900,.45,'sawtooth',.12);T.noise(.3,2500,.08);},torpedo(){T.tone(90,45,.7,'sine',.3);T.noise(.5,1500,.1,.1);},
   shield_hit(){T.noise(.3,1800,.2);T.tone(700,200,.25,'triangle',.1);},hull_hit(){T.noise(.35,500,.3);T.tone(110,40,.35,'sawtooth',.15);},
   explosion(){T.noise(1.3,400,.5);T.tone(90,25,1.2,'sawtooth',.2);},turn_start(){T.tone(520,520,.1,'square',.08);T.tone(780,780,.12,'square',.08,.13);},
   red_alert(){for(let i=0;i<4;i++)T.tone(i%2?600:900,i%2?600:900,.18,'square',.1,i*.2);},victory(){[523,659,784,1047].forEach((f,i)=>T.tone(f,f,.2,'square',.1,i*.15));},miss(){T.noise(.15,3000,.06);}}[n]||(()=>{}))();}};
/* ---------- state ---------- */
let mode='menu',isHost=false,peer=null,roomId='',myConn=null,conns={},lobby={gm:false,seats:[]},myLobbyIdx=-1,G=null,fullG=null,mySeat=-1,acting=-1,gmView=false,anims=[],hover=null,preview=null,billboard=true,sel=null,draft=null,draftKey='',panelKey='';
const cam={x:0,y:0,z:22};
const imgs={};function img(key){if(imgs[key])return imgs[key];const i=new Image();i.src='assets/ships/'+(SD.ships[key]?SD.ships[key].img:'default.png');i.onerror=()=>{if(!i._d){i._d=1;i.src='assets/ships/default.png';}else i._bad=1;};imgs[key]=i;return i;}
/* ---------- host core ---------- */
function lobbyPublic(){return {gm:lobby.gm,seats:lobby.seats.map(s=>({name:s.name,shipKey:s.shipKey,side:s.side,host:!!s.host,local:!!s.local}))};}
function sendLobby(){Object.keys(conns).forEach(k=>{try{conns[k].send({t:'lobby',lobby:lobbyPublic(),you:+k});}catch(e){}});renderAll();}
function addSeat(name,opts){const n=lobby.seats.length;lobby.seats.push(Object.assign({name,shipKey:Object.keys(SD.ships)[n%Object.keys(SD.ships).length],side:n+1},opts||{}));return n;}
function hostStart(name){isHost=true;mode='lobby';addSeat(name||'Host',{host:true});myLobbyIdx=0;
  peer=new Peer();peer.on('open',id=>{roomId=id;renderAll();});peer.on('error',e=>{alert('PeerJS: '+e.type);});
  peer.on('connection',c=>{c.on('data',m=>hostRecv(c,m));c.on('close',()=>{const k=c._seat;if(k!==undefined&&mode==='lobby'){lobby.seats.splice(k,1);rebuildConns();sendLobby();}});});renderAll();}
function rebuildConns(){const nc={};Object.keys(conns).forEach(k=>{const c=conns[k];const idx=lobby.seats.findIndex(s=>s.conn===c);if(idx>=0){c._seat=idx;nc[idx]=c;}});conns=nc;}
function hostRecv(c,m){if(m.t==='hello'){if(mode!=='lobby'||lobby.seats.length>=7){c.send({t:'full'});return;}const idx=addSeat(m.name||'Captain');lobby.seats[idx].conn=c;c._seat=idx;conns[idx]=c;sendLobby();return;}
  const idx=c._seat;const seat=lobby.seats[idx];if(!seat)return;
  if(m.t==='setship'&&SD.ships[m.key]){seat.shipKey=m.key;sendLobby();}
  else if(m.t==='setside'){seat.side=Math.max(1,Math.min(6,+m.side||1));sendLobby();}
  else if(m.t==='act'){dispatch(seat.game,m.a,false);}}
function startGame(){const ps=lobby.seats.filter(s=>!(s.host&&lobby.gm));if(ps.length<2||ps.length>6){alert('Need 2 to 6 captains (you have '+ps.length+').');return;}
  ps.forEach((s,i)=>s.game=i);fullG=E.newGame(ps.map(s=>({name:s.name,side:s.side,shipKey:s.shipKey})));mode='game';
  lobby.seats.forEach((s,i)=>{if(s.conn)s.conn.send({t:'start',seat:s.game===undefined?-1:s.game});});
  const hs=lobby.seats.find(s=>s.host);mySeat=lobby.gm?-1:hs.game;acting=mySeat;gmView=lobby.gm;broadcast();}
function localSeats(){return lobby.seats.filter(s=>(s.host&&!lobby.gm)||s.local).map(s=>s.game);}
function dispatch(seat,a,fromHost){const g=fullG;if(!g)return;let r={ok:1};
  if(fromHost&&a.gm){if(!lobby.gm)return;
    if(a.type==='gm_skip')E.gmSkip(g);else if(a.type==='gm_msg')E.log(g,'GM RULING: '+a.text);
    else if(a.type==='gm_set'){const p=g.players[a.seat];if(p&&['ss','tpu'].includes(a.field)){p.ship[a.field]=Math.max(0,+a.val||0);E.log(g,'GM set '+p.name+' '+a.field+' = '+p.ship[a.field]);}}}
  else if(seat===undefined||seat<0||!g.players[seat])return;
  else if(a.type==='alloc')r=E.submitAlloc(g,seat,a.alloc);else if(a.type==='abandon')r=E.abandon(g,seat);else if(a.type==='move')r=E.doMove(g,seat,a.id);
  else if(a.type==='fire')r=E.setFire(g,seat,a.v);else if(a.type==='decl')r=E.declare(g,seat,a.list);
  if(r&&r.err){if(fromHost)toast(r.err);else{const s=lobby.seats.find(s=>s.game===seat);if(s&&s.conn)s.conn.send({t:'err',msg:r.err});}}
  broadcast();}
function broadcast(){const ev=fullG.evq.slice();fullG.evq=[];
  lobby.seats.forEach(s=>{if(s.conn&&s.game!==undefined)try{s.conn.send({t:'state',G:E.view(fullG,s.game,false),ev});}catch(e){}});
  lobby.seats.forEach(s=>{if(s.conn&&s.game===undefined)try{s.conn.send({t:'state',G:E.view(fullG,-1,false),ev});}catch(e){}});
  autoActing();G=E.view(fullG,acting,gmView);handleEvents(ev);renderAll();}
function autoActing(){if(!isHost||lobby.gm)return;const L=localSeats();if(L.length<2){acting=L[0];return;}const g=fullG;let want=null;
  if(g.phase==='alloc')want=L.find(s=>!g.players[s].submitted&&E.active(g.players[s].ship));else if(g.phase==='move'){const m=E.currentMover(g);if(L.includes(m))want=m;}
  else if(g.phase==='fire'){if(g.fire.stage==='choose')want=L.find(s=>!(s in g.fire.flags));else{const d=E.currentDeclarer(g);if(L.includes(d))want=d;}}
  if(want!==null&&want!==undefined)acting=want;}
/* ---------- client ---------- */
function joinGame(id,name){peer=new Peer();peer.on('error',e=>alert('PeerJS: '+e.type));peer.on('open',()=>{myConn=peer.connect(id,{reliable:true});
  myConn.on('open',()=>{myConn.send({t:'hello',name});mode='lobby';renderAll();});myConn.on('data',clientRecv);myConn.on('close',()=>{toast('Disconnected from host');});});}
function clientRecv(m){if(m.t==='lobby'){lobby=m.lobby;myLobbyIdx=m.you;renderAll();}else if(m.t==='start'){mode='game';mySeat=m.seat;acting=mySeat;}
  else if(m.t==='state'){G=m.G;handleEvents(m.ev||[]);renderAll();}else if(m.t==='err')toast(m.msg);else if(m.t==='full'){alert('Room is full or already started.');}}
function send(a){Snd.init();if(isHost)dispatch(acting,a,true);else if(myConn)myConn.send({t:'act',a});}
/* ---------- events ---------- */
function handleEvents(ev){ev.forEach(e=>{if(e.k==='sound')Snd.play(e.name);else if(e.k==='shot'){anims.push({t0:performance.now(),from:e.from,to:e.to,hit:e.hit,kind:e.kind,snd:e.snd});if(!e.hit)setTimeout(()=>Snd.play('miss'),300);}});}
function toast(t){const d=$('toast');d.textContent=t;d.style.opacity=1;clearTimeout(toast._t);toast._t=setTimeout(()=>d.style.opacity=0,3500);}
/* ---------- projection ---------- */
const cv=$('cv'),ctx=cv.getContext('2d');let W=0,H=0;
function resize(){W=cv.width=cv.clientWidth;H=cv.height=cv.clientHeight;}window.addEventListener('resize',resize);
function proj(x,y){return [(x-cam.x)*cam.z+W/2,(y-cam.y)*cam.z*YS+H/2];}
function unproj(sx,sy){return [(sx-W/2)/cam.z+cam.x,(sy-H/2)/(cam.z*YS)+cam.y];}
function pixToHex(x,y){const q=(Math.sqrt(3)/3*x-1/3*y),r=2/3*y;let rq=Math.round(q),rr=Math.round(r),rs=Math.round(-q-r);const dq=Math.abs(rq-q),dr=Math.abs(rr-r),ds=Math.abs(rs+q+r);if(dq>dr&&dq>ds)rq=-rr-rs;else if(dr>ds)rr=-rq-rs;return [rq,rr];}
function centerCam(){const c=E.toPix(...(function(){const o=[Math.floor(E.COLS/2),Math.floor(E.ROWS/2)];return [o[0]-((o[1]-(o[1]&1))>>1),o[1]];})());cam.x=c[0];cam.y=c[1];}
let stars=[];for(let i=0;i<300;i++)stars.push([Math.random(),Math.random(),Math.random()]);
function draw(){requestAnimationFrame(draw);if(!W)resize();ctx.fillStyle='#04060d';ctx.fillRect(0,0,W,H);stars.forEach(s=>{ctx.fillStyle='rgba(255,255,255,'+(0.2+s[2]*0.6)+')';ctx.fillRect(s[0]*W,s[1]*H,1+s[2],1+s[2]);});
  if(mode!=='game'||!G)return;
  const ms=G.players.map(p=>p.ship);
  for(let row=0;row<E.ROWS;row++)for(let col=0;col<E.COLS;col++){const q=col-((row-(row&1))>>1),r=row;const c=E.toPix(q,r);hexPath(c[0],c[1]);ctx.fillStyle=((col+row)%2)?'rgba(30,50,90,.28)':'rgba(20,35,70,.28)';ctx.fill();ctx.strokeStyle='rgba(120,160,230,.35)';ctx.lineWidth=1;ctx.stroke();}
  const mover=E.currentMover(G);
  if(preview){preview.forEach(m=>{const c=E.toPix(m.q,m.r);hexPath(c[0],c[1]);ctx.fillStyle=m.hot?'rgba(255,230,80,.55)':'rgba(80,255,160,.28)';ctx.fill();});}
  if(hover){const c=E.toPix(hover[0],hover[1]);hexPath(c[0],c[1]);ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke();}
  const order=G.players.slice().sort((a,b)=>E.toPix(a.ship.q,a.ship.r)[1]-E.toPix(b.ship.q,b.ship.r)[1]);
  order.forEach(p=>drawShip(p));
  const now=performance.now();anims=anims.filter(a=>now-a.t0<800);
  anims.forEach(a=>{const f=G.players[a.from].ship,t=G.players[a.to].ship;const A=proj(...E.toPix(f.q,f.r)),B=proj(...E.toPix(t.q,t.r));const k=Math.min(1,(now-a.t0)/500);
    ctx.save();if(a.kind==='missile'){ctx.fillStyle='#8cf';ctx.beginPath();ctx.arc(A[0]+(B[0]-A[0])*k,A[1]+(B[1]-A[1])*k-18,5,0,7);ctx.fill();}
    else{ctx.strokeStyle=a.snd==='phaser'?'#ffb347':'#6dff6d';ctx.lineWidth=3;ctx.globalAlpha=1-Math.max(0,(now-a.t0-400)/400);ctx.beginPath();ctx.moveTo(A[0],A[1]-18);ctx.lineTo(A[0]+(B[0]-A[0])*k,A[1]+(B[1]-A[1])*k-18);ctx.stroke();}
    ctx.restore();if(k>=1&&a.hit&&!a.flashed){a.flashed=1;}
    if(k>=1&&a.hit){ctx.strokeStyle='rgba(255,255,255,'+(1-(now-a.t0-500)/300)+')';ctx.beginPath();ctx.arc(B[0],B[1]-18,14,0,7);ctx.stroke();}});}
function hexPath(cx,cy){ctx.beginPath();for(let k=0;k<6;k++){const a=(60*k+30)*Math.PI/180;const p=proj(cx+Math.cos(a),cy+Math.sin(a));k?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]);}ctx.closePath();}
function drawShip(p){const s=p.ship;const c=E.toPix(s.q,s.r);const P=proj(c[0],c[1]);const dead=s.ss<=0||s.gone,dis=s.tpu<=0;const col=SIDE_COL[(p.side-1)%6];
  ctx.save();ctx.globalAlpha=dead?0.25:1;
  ctx.strokeStyle=col;ctx.lineWidth=p.seat===acting?3:2;hexPath(c[0],c[1]);ctx.stroke();
  const own=gmView||p.seat===acting;if(own&&!dead){const d=SD.ships[s.key];for(let k=0;k<6;k++){const shn=[2,3,4,5,6,1][k];const dir=(s.h+k)%6;const v=s.shCur[shn]/d.maxShield;const a0=(60*dir-30)*Math.PI/180,a1=(60*dir+30)*Math.PI/180;const p0=proj(c[0]+Math.cos(a0),c[1]+Math.sin(a0)),p1=proj(c[0]+Math.cos(a1),c[1]+Math.sin(a1));
      ctx.strokeStyle=s.sgDmg[shn]?'#555':'rgba(80,200,255,'+(0.15+0.85*Math.min(1,v))+')';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(p0[0],p0[1]);ctx.lineTo(p1[0],p1[1]);ctx.stroke();}}
  const hd=E.step(0,0,s.h);const tip=proj(c[0]+hd[0]*0.0+Math.cos(s.h*Math.PI/3)*0.95,c[1]+Math.sin(s.h*Math.PI/3)*0.95);const b1=proj(c[0]+Math.cos(s.h*Math.PI/3+0.45)*0.45,c[1]+Math.sin(s.h*Math.PI/3+0.45)*0.45),b2=proj(c[0]+Math.cos(s.h*Math.PI/3-0.45)*0.45,c[1]+Math.sin(s.h*Math.PI/3-0.45)*0.45);
  ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(tip[0],tip[1]);ctx.lineTo(b1[0],b1[1]);ctx.lineTo(b2[0],b2[1]);ctx.fill();
  const im=img(s.key);const size=cam.z*2.6;
  if(billboard){if(im.complete&&!im._bad&&im.naturalWidth)ctx.drawImage(im,P[0]-size/2,P[1]-size*0.8,size,size);else{ctx.fillStyle=col;ctx.beginPath();ctx.arc(P[0],P[1]-size*0.35,size*0.3,0,7);ctx.fill();}}
  else{ctx.save();ctx.translate(P[0],P[1]);ctx.scale(1,YS);ctx.rotate(s.h*Math.PI/3);if(im.complete&&!im._bad&&im.naturalWidth)ctx.drawImage(im,-size/2,-size/2,size,size);else{ctx.fillStyle=col;ctx.beginPath();ctx.arc(0,0,size*0.3,0,7);ctx.fill();}ctx.restore();}
  ctx.globalAlpha=1;ctx.fillStyle='#fff';ctx.font='11px sans-serif';ctx.textAlign='center';ctx.fillText(p.name+' ('+SD.ships[s.key].name.split(' ')[0]+')'+(dead?' [DESTROYED]':dis?' [NO POWER]':''),P[0],P[1]+size*0.35+8);
  if(own&&!dead){ctx.fillStyle='#222';ctx.fillRect(P[0]-20,P[1]+size*0.35+12,40,4);ctx.fillStyle='#4f4';ctx.fillRect(P[0]-20,P[1]+size*0.35+12,40*Math.max(0,s.ss/s.ssMax),4);}
  ctx.restore();}
/* ---------- input ---------- */
let drag=null;cv.addEventListener('mousedown',e=>{Snd.init();drag={x:e.clientX,y:e.clientY,cx:cam.x,cy:cam.y,moved:false};});
window.addEventListener('mouseup',e=>{if(drag&&!drag.moved&&mode==='game'&&G)clickMap(e);drag=null;});
window.addEventListener('mousemove',e=>{if(drag){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>4)drag.moved=true;if(drag.moved){cam.x=drag.cx-dx/cam.z;cam.y=drag.cy-dy/(cam.z*YS);}}
  if(mode==='game'&&e.target===cv){const r=cv.getBoundingClientRect();const u=unproj(e.clientX-r.left,e.clientY-r.top);hover=pixToHex(u[0],u[1]);}});
cv.addEventListener('wheel',e=>{e.preventDefault();cam.z=Math.max(8,Math.min(60,cam.z*(e.deltaY<0?1.1:0.9)));},{passive:false});
function clickMap(e){const r=cv.getBoundingClientRect();if(e.target!==cv)return;const u=unproj(e.clientX-r.left,e.clientY-r.top);const h=pixToHex(u[0],u[1]);
  if(G.phase==='move'&&E.currentMover(G)===acting){const l=E.legalMoves(G,acting).filter(m=>m.q===h[0]&&m.r===h[1]);if(l.length){send({type:'move',id:l[0].id});Snd.play('ui_click');return;}}
  const p=G.players.find(p=>p.ship.q===h[0]&&p.ship.r===h[1]);sel=p?p.seat:null;panelKey='';renderAll();}
window.addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'||e.target.tagName==='SELECT')return;if(e.key==='b'){billboard=!billboard;}if(e.key==='m'){Snd.mute=!Snd.mute;toast('Sound '+(Snd.mute?'off':'on'));}if(e.key==='+')cam.z=Math.min(60,cam.z*1.1);if(e.key==='-')cam.z=Math.max(8,cam.z*0.9);});
/* ---------- panels ---------- */
function phaseText(){if(!G)return '';if(G.phase==='over')return 'GAME OVER';const t='Turn '+G.turn+' - ';
  if(G.phase==='alloc')return t+'Power Allocation ('+G.players.filter(p=>p.submitted).length+'/'+G.players.length+' ready)';
  if(G.phase==='move'){const m=E.currentMover(G);return t+'Movement Phase '+G.mphase+(m!==null?' - '+G.players[m].name+' ('+G.left+' MP left)':'');}
  if(G.phase==='fire'){if(G.fire.stage==='choose')return t+'Firing Phase '+G.mphase+' - place Fire / No Fire counters';const d=E.currentDeclarer(G);return t+'Firing Phase '+G.mphase+' - '+(d!==null?G.players[d].name+' declares targets':'resolving');}return '';}
function key(){return JSON.stringify([mode,G&&G.phase,G&&G.turn,G&&G.mphase,G&&G.oi,G&&G.left,G&&G.fire.stage,G&&G.fire.idx,acting,sel,G&&G.players.map(p=>p.submitted),G&&Object.keys(G.fire.flags).length,lobby.seats.length,JSON.stringify(lobby.seats.map(s=>[s.shipKey,s.side])),roomId,G&&G.over,gmView]);}
function renderAll(){$('phase').textContent=mode==='game'?phaseText():'';const k=key();if(k!==panelKey){panelKey=k;renderPanel();}renderLog();}
function renderLog(){if(!G){$('log').innerHTML='';return;}const l=$('log');const t=G.log.slice(-60).map(x=>'<div>'+x.replace(/</g,'&lt;')+'</div>').join('');if(l._h!==t){l._h=t;l.innerHTML=t;l.scrollTop=l.scrollHeight;}}
function shipOpts(sel,fn){return Object.keys(SD.ships).map(k=>'<option value="'+k+'"'+(k===sel?' selected':'')+'>'+SD.ships[k].name+'</option>').join('');}
function renderPanel(){const el=$('panel');
  if(mode==='menu'){el.innerHTML=`<h3>Starship Tactical Combat Simulator</h3><p>Based on FASA's 1986 rulebook (Basic Course rules).</p>
   <label>Your name <input id="nm" value="Captain"></label><hr>
   <button id="bHost">Host a game (you play)</button><br><button id="bHostGM">Host as Gamemaster (non-playing referee)</button><hr>
   <label>Room ID <input id="rid" placeholder="paste host's Room ID"></label><button id="bJoin">Join game</button>
   <p class="warn">${SD.placeholderCharts?'⚠ Firing-chart numbers in data/ships.js are PLACEHOLDERS - replace them from the book before trusting results.':''}</p>`;
   $('bHost').onclick=()=>{Snd.init();hostStart($('nm').value);};$('bHostGM').onclick=()=>{Snd.init();lobby.gm=true;hostStart($('nm').value);};$('bJoin').onclick=()=>{Snd.init();joinGame($('rid').value.trim(),$('nm').value);};return;}
  if(mode==='lobby'){const seats=lobby.seats;let h='<h3>Lobby</h3>';if(isHost)h+='<p>Room ID (share this): <b class="id">'+(roomId||'connecting...')+'</b> <button id="cp">Copy</button></p>'+(lobby.gm?'<p>You are the <b>Gamemaster</b> (referee).</p>':'');
   h+='<table class="t"><tr><th>Captain</th><th>Ship</th><th>Side</th></tr>';
   seats.forEach((s,i)=>{const can=isHost||i===myLobbyIdx;const gmSeat=s.host&&lobby.gm;h+='<tr><td>'+s.name.replace(/</g,'')+(s.host?' (host)':'')+(gmSeat?' [GM]':'')+'</td><td>'+(gmSeat?'-':'<select data-ship="'+i+'" '+(can?'':'disabled')+'>'+shipOpts(s.shipKey)+'</select>')+'</td><td>'+(gmSeat?'-':'<select data-side="'+i+'" '+(can?'':'disabled')+'>'+[1,2,3,4,5,6].map(n=>'<option'+(n===s.side?' selected':'')+'>'+n+'</option>').join('')+'</select>')+'</td></tr>';});
   h+='</table>';if(isHost){h+='<button id="addLocal">+ Add hot-seat captain (same screen)</button><br><button id="start" class="go">START GAME (2-6 captains)</button>';}else h+='<p>Waiting for the host to start...</p>';
   h+='<p>Ships on different Sides fight each other; give allies the same Side number.</p>';el.innerHTML=h;
   if(isHost){const cp=$('cp');if(cp)cp.onclick=()=>navigator.clipboard&&navigator.clipboard.writeText(roomId);$('addLocal').onclick=()=>{if(lobby.seats.length<7){addSeat('Hot-seat '+lobby.seats.length,{local:true});sendLobby();}};$('start').onclick=startGame;}
   el.querySelectorAll('[data-ship]').forEach(x=>x.onchange=()=>{const i=+x.dataset.ship;if(isHost){lobby.seats[i].shipKey=x.value;sendLobby();}else myConn.send({t:'setship',key:x.value});});
   el.querySelectorAll('[data-side]').forEach(x=>x.onchange=()=>{const i=+x.dataset.side;if(isHost){lobby.seats[i].side=+x.value;sendLobby();}else myConn.send({t:'setside',side:+x.value});});return;}
  if(!G){el.innerHTML='Waiting...';return;}
  let h='';if(isHost&&!lobby.gm&&localSeats().length>1)h+='<p>Acting as: <select id="actsel">'+localSeats().map(s=>'<option value="'+s+'"'+(s===acting?' selected':'')+'>'+G.players[s].name+'</option>').join('')+'</select></p>';
  if(G.phase==='over')h+='<h3>'+(G.over.winner?'Side '+G.over.winner+' wins!':'Draw')+'</h3>';
  const me=G.players[acting];
  if(me&&G.phase!=='over')h+=actionPanel(me);
  if(lobby.gm&&isHost)h+=gmPanel();
  h+=statusTable();el.innerHTML=h;wirePanel();}
function statusTable(){let h='<h4>Ships</h4><table class="t"><tr><th>Captain</th><th>Ship</th><th>Status</th></tr>';G.players.forEach(p=>{const s=p.ship;const full=gmView||p.seat===acting;
  h+='<tr style="color:'+SIDE_COL[(p.side-1)%6]+'"><td>'+p.name+' [S'+p.side+']</td><td>'+SD.ships[s.key].name+'</td><td>'+(s.ss<=0||s.gone?'DESTROYED':s.tpu<=0?'NO POWER':(full?'SS '+s.ss+'/'+s.ssMax+' PWR '+s.tpu+'/'+s.tpuMax:'active'))+(G.phase==='alloc'&&p.submitted?' ✔':'')+'</td></tr>';});return h+'</table>';}
function actionPanel(me){const s=me.ship,d=SD.ships[s.key];let h='<h3>'+me.name+' - '+d.name+'</h3>';
  if(!E.active(s))return h+'<p>Your ship is out of the fight.</p>';
  if(G.phase==='alloc'){if(me.submitted)return h+'<p>Allocation locked. Waiting for others...</p>';
    const dk=G.turn+'-'+acting;if(draftKey!==dk){draftKey=dk;draft={mp:0,sh:[0,0,0,0,0,0],w:s.weapons.map(()=>0)};}
    h+='<p>Power available: <b>'+s.tpu+'</b> | Move ratio '+d.mpr[0]+'/'+d.mpr[1]+' | Shield ratio '+d.spr[0]+'/'+d.spr[1]+' (max '+d.maxShield+'/shield)</p>';
    h+='<label>Movement points <input type="number" min="0" id="a_mp" value="'+draft.mp+'"></label><div class="grid">';
    for(let i=1;i<=6;i++)h+='<label>Shield '+SHN[i]+'<input type="number" min="0" max="'+d.maxShield+'" id="a_s'+i+'" value="'+draft.sh[i-1]+'" '+(s.sgDmg[i]?'disabled':'')+'></label>';h+='</div><h4>Weapons</h4>';
    s.weapons.forEach((w,i)=>{h+='<label>'+(i+1)+'. '+(w.kind==='beam'?d.beam.type+' beam':d.missile.type+' missile')+' ['+w.arcs+(w.bank?', bank '+w.bank:'')+']'+(w.damaged?' DAMAGED':'')+(w.kind==='beam'?' power 0-'+d.beam.max+'<input type="number" min="0" max="'+d.beam.max+'" id="a_w'+i+'" value="'+draft.w[i]+'" '+(w.damaged?'disabled':'')+'>':' arm ('+d.missile.arm+' pwr) <input type="checkbox" id="a_w'+i+'" '+(draft.w[i]?'checked':'')+' '+(w.damaged?'disabled':'')+'>')+'</label>';});
    h+='<p>Power used: <b id="cost">0</b> / '+s.tpu+'</p><button id="sub" class="go">Lock in allocation</button> <button id="aband" class="bad">Abandon field</button>';return h;}
  if(G.phase==='move'){const m=E.currentMover(G);if(m!==acting)return h+'<p>Waiting for '+(m!==null?G.players[m].name:'...')+' to move.</p>';
    h+='<p>Movement points left this phase: <b>'+G.left+'</b></p>';E.legalMoves(G,acting).forEach(x=>{h+='<button class="mv" data-mv="'+x.id+'">'+x.label+'</button> ';});return h;}
  if(G.phase==='fire'){if(G.fire.stage==='choose'){if(acting in G.fire.flags&&G.fire.flags[acting]!==null&&acting in G.fire.flags)return h+'<p>Counter placed. Waiting...</p>';
      const can=E.armedWeapons(s).length>0&&s.sensorOut<=0;return h+'<p>Place a counter face-down:</p>'+(can?'<button class="go" data-fire="1">FIRE</button> ':'')+'<button data-fire="0">NO FIRE</button>';}
    const dcl=E.currentDeclarer(G);if(dcl!==acting)return h+'<p>Waiting for '+(dcl!==null?G.players[dcl].name:'...')+' to declare targets.</p>';
    h+='<p>Declare targets (cannot change afterwards). Banked weapons must share a target.</p>';const arm=E.armedWeapons(s);
    arm.forEach(x=>{h+='<label>'+(x.i+1)+'. '+(x.w.kind==='beam'?d.beam.type+' power '+x.w.power:d.missile.type)+' ['+x.w.arcs+(x.w.bank?', bank '+x.w.bank:'')+'] <select data-decl="'+x.i+'"><option value="">- hold -</option>';
      G.players.forEach(t=>{if(t.seat===acting)return;const inf=E.shotInfo(G,acting,x.i,t.seat);if(!inf.err)h+='<option value="'+t.seat+'">'+t.name+' (range '+inf.range+', hit on 1-'+inf.tohit+')</option>';});h+='</select></label>';});
    return h+'<button id="decl" class="go">Confirm declarations</button>';}
  return h;}
function gmPanel(){return '<div class="gm"><h4>Gamemaster</h4><button id="gmSkip">Force-advance stalled step</button> <button id="gmMsg">Post ruling</button> <button id="gmSet">Edit ship value</button></div>';}
function wirePanel(){const el=$('panel');const a=$('actsel');if(a)a.onchange=()=>{acting=+a.value;G=E.view(fullG,acting,gmView);panelKey='';renderAll();};
  const upd=()=>{if(!draft||!$('a_mp'))return;const me=G.players[acting],s=me.ship,d=SD.ships[s.key];draft.mp=+$('a_mp').value||0;let S=0;for(let i=1;i<=6;i++){draft.sh[i-1]=+$('a_s'+i).value||0;S+=draft.sh[i-1];}let wc=0;s.weapons.forEach((w,i)=>{const e=$('a_w'+i);draft.w[i]=w.kind==='beam'?(+e.value||0):(e.checked?d.missile.arm:0);wc+=draft.w[i];});
    const tot=Math.ceil(draft.mp*d.mpr[0]/d.mpr[1])+Math.ceil(S*d.spr[0]/d.spr[1])+wc;$('cost').textContent=tot;$('cost').style.color=tot>s.tpu?'#f55':'#7f7';};
  el.querySelectorAll('input').forEach(i=>i.oninput=upd);el.querySelectorAll('input[type=checkbox]').forEach(i=>i.onchange=upd);if($('a_mp'))upd();
  const sub=$('sub');if(sub)sub.onclick=()=>{upd();send({type:'alloc',alloc:{mp:draft.mp,shields:draft.sh.slice(),weapons:draft.w.slice()}});};
  const ab=$('aband');if(ab)ab.onclick=()=>{if(confirm('Leaving the field forfeits the game. Continue?'))send({type:'abandon'});};
  el.querySelectorAll('.mv').forEach(b=>{b.onclick=()=>send({type:'move',id:b.dataset.mv});b.onmouseenter=()=>{const m=E.legalMoves(G,acting).find(x=>x.id===b.dataset.mv);preview=[{q:m.q,r:m.r,hot:true}];};b.onmouseleave=()=>setPrev();});setPrev();
  el.querySelectorAll('[data-fire]').forEach(b=>b.onclick=()=>send({type:'fire',v:b.dataset.fire==='1'}));
  const dc=$('decl');if(dc)dc.onclick=()=>{const list=[];el.querySelectorAll('[data-decl]').forEach(s=>{if(s.value!=='')list.push({w:+s.dataset.decl,target:+s.value});});send({type:'decl',list});};
  if($('gmSkip'))$('gmSkip').onclick=()=>send({gm:1,type:'gm_skip'});if($('gmMsg'))$('gmMsg').onclick=()=>{const t=prompt('Ruling to post to all captains:');if(t)send({gm:1,type:'gm_msg',text:t});};
  if($('gmSet'))$('gmSet').onclick=()=>{const s=+prompt('Captain seat number (0-'+(G.players.length-1)+'):');const f=prompt('Field: ss or tpu');const v=prompt('New value:');send({gm:1,type:'gm_set',seat:s,field:f,val:v});};}
function setPrev(){preview=null;if(G&&G.phase==='move'&&E.currentMover(G)===acting)preview=E.legalMoves(G,acting).map(m=>({q:m.q,r:m.r}));}
$('tb').onclick=()=>{billboard=!billboard;};$('tm').onclick=()=>{Snd.init();Snd.mute=!Snd.mute;$('tm').textContent=Snd.mute?'Sound: off':'Sound: on';};$('tc').onclick=()=>{centerCam();cam.z=22;};
centerCam();resize();draw();renderAll();
})();
