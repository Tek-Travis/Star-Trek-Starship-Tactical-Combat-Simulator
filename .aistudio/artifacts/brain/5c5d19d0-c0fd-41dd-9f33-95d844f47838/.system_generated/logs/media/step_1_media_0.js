
(function(root){
const DIRS=[[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]];
const COLS=35, ROWS=20;
const mod=(a,n)=>((a%n)+n)%n;
const d10=()=>Math.floor(Math.random()*10)+1;
function step(q,r,d){d=mod(d,6);return [q+DIRS[d][0],r+DIRS[d][1]];}
function dist(a,b){const dq=a.q-b.q,dr=a.r-b.r;return (Math.abs(dq)+Math.abs(dr)+Math.abs(dq+dr))/2;}
function toPix(q,r){return [Math.sqrt(3)*(q+r/2),1.5*r];}
function offset(q,r){return [q+((r-(r&1))>>1),r];}
function fromOffset(c,rw){return [c-((rw-(rw&1))>>1),rw];}
function inBoard(q,r){const o=offset(q,r);return o[0]>=0&&o[0]<COLS&&o[1]>=0&&o[1]<ROWS;}
function relAngle(from,h,to){const a=toPix(from.q,from.r),b=toPix(to.q,to.r);let th=Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI;let rel=th-h*60;return ((rel+540)%360)-180;}
function inArc(arcs,rel){const e=1e-6;return arcs.split('').some(c=>c==='f'?Math.abs(rel)<=60+e:c==='s'?(rel>=30-e&&rel<=150+e):c==='p'?(rel<=-30+e&&rel>=-150-e):c==='a'?Math.abs(rel)>=120-e:false);}
const SHIELD_BY_SECTOR=[2,3,4,5,6,1];
function shieldSides(target,attacker){const rel=relAngle(target,target.h,attacker);const f=rel/60;const k=Math.round(f);const frac=Math.abs(f-Math.trunc(f));
  if(Math.abs(frac-0.5)<1e-6){const lo=Math.floor(f),hi=Math.ceil(f);return [SHIELD_BY_SECTOR[mod(lo,6)],SHIELD_BY_SECTOR[mod(hi,6)]];}
  return [SHIELD_BY_SECTOR[mod(k,6)]];}
const SD=()=>root.SHIP_DATA;
function spawnFor(i){const L=[[1,10,0],[33,10,3],[17,1,1],[17,18,5],[3,4,0],[31,15,3]][i];const p=fromOffset(L[0],L[1]);return {q:p[0],r:p[1],h:L[2]};}
function makeShip(key,i){const d=SD().ships[key],sp=spawnFor(i),w=[];
  d.beamMounts.forEach(m=>w.push({kind:'beam',arcs:m.arcs,bank:m.bank,damaged:false,power:0,fired:false}));
  d.missileMounts.forEach(m=>w.push({kind:'missile',arcs:m.arcs,bank:0,damaged:false,power:0,fired:false}));
  return {key,name:d.name,faction:d.faction,q:sp.q,r:sp.r,h:sp.h,ss:d.ss,ssMax:d.ss,tpu:d.tpu,tpuMax:d.tpu,sgDmg:[0,0,0,0,0,0,0],shAlloc:[0,0,0,0,0,0,0],shCur:[0,0,0,0,0,0,0],weapons:w,mp:0,mpPhase:[0,0,0],sensorOut:0,gone:false,alloc:null};}
function active(s){return !s.gone&&s.ss>0&&s.tpu>0;}
function log(G,t){G.log.push(t);if(G.log.length>200)G.log.shift();}
function snd(G,n,x){G.evq.push(Object.assign({k:'sound',name:n},x||{}));}
function newGame(players){const G={turn:1,phase:'alloc',mphase:0,rank:[],order:[],oi:0,left:0,log:[],evq:[],over:null,pending:[],
  fire:{stage:'choose',flags:{},revealed:false,order:[],idx:0,decls:[]},players:[]};
  players.forEach((p,i)=>G.players.push({seat:i,name:p.name,side:p.side,ship:makeShip(p.shipKey,i),submitted:false}));
  log(G,'Turn 1 - Power Allocation Phase.');snd(G,'turn_start');return G;}
function P(G,seat){return G.players[seat];}
function submitAlloc(G,seat,a){if(G.phase!=='alloc')return {err:'Not the allocation phase'};const p=P(G,seat);if(!p)return {err:'No such seat'};const s=p.ship;const d=SD().ships[s.key];
  if(p.submitted)return {err:'Already submitted'};if(!active(s)){p.submitted=true;return {ok:1};}
  const mp=Math.max(0,Math.floor(+a.mp||0));const moveCost=Math.ceil(mp*d.mpr[0]/d.mpr[1]);
  const sh=[0,0,0,0,0,0,0];let S=0;for(let i=1;i<=6;i++){const v=Math.max(0,Math.floor(+(a.shields||[])[i-1]||0));if(v>d.maxShield)return {err:'Shield '+i+' exceeds max '+d.maxShield};if(v>0&&s.sgDmg[i])return {err:'Shield '+i+' generator is damaged'};sh[i]=v;S+=v;}
  const shCost=Math.ceil(S*d.spr[0]/d.spr[1]);let wCost=0;const wp=[];
  s.weapons.forEach((w,i)=>{let v=Math.max(0,Math.floor(+(a.weapons||[])[i]||0));if(w.damaged)v=0;if(w.kind==='beam'){if(v>d.beam.max)v=d.beam.max;}else{v=v>0?d.missile.arm:0;}wp.push(v);wCost+=v;});
  const total=moveCost+shCost+wCost;if(total>s.tpu)return {err:'Allocated '+total+' power but only '+s.tpu+' available'};
  s.mp=mp;s.shAlloc=sh;s.shCur=sh.slice();s.weapons.forEach((w,i)=>{w.power=wp[i];w.fired=false;});s.alloc={move:moveCost,shield:shCost,weap:wCost,total};p.submitted=true;snd(G,'power_set');advance(G);return {ok:1};}
function abandon(G,seat){const p=P(G,seat);if(!p||G.over)return {err:'n/a'};p.ship.gone=true;log(G,p.name+' abandoned the field and forfeits.');snd(G,'red_alert');advance(G);return {ok:1};}
function split3(n){const k=Math.floor(n/3),r=n%3;return r===0?[k,k,k]:r===1?[k,k+1,k]:[k+1,k,k+1];}
function rollRank(G){const act=G.players.filter(p=>active(p.ship));const key={};act.forEach(p=>key[p.seat]=0);
  const cmp=(a,b)=>b.ship.mp-a.ship.mp;let arr=act.slice();
  function sortGroup(g){if(g.length<2)return g;let rolls;do{rolls=g.map(()=>d10());}while(new Set(rolls).size<g.length&&g.length<=10&&rolls.length>1&&false);
    const z=g.map((p,i)=>({p,r:rolls[i]+Math.random()*0.01}));z.sort((a,b)=>b.r-a.r);return z.map(x=>x.p);}
  arr.sort(cmp);const out=[];let i=0;while(i<arr.length){let j=i;while(j<arr.length&&arr[j].ship.mp===arr[i].ship.mp)j++;out.push(...sortGroup(arr.slice(i,j)));i=j;}
  return out.map(p=>p.seat);}
function advance(G){if(G.over)return;
  if(G.phase==='alloc'){if(G.players.every(p=>p.submitted||!active(p.ship))){G.rank=rollRank(G);G.order=G.rank.slice().reverse();
      log(G,'Tactical Advantage: '+G.rank.map(s=>P(G,s).name+' ('+P(G,s).ship.mp+' MP)').join(' > '));G.mphase=1;startMove(G);}}
  else if(G.phase==='move'){/* handled in doMove */}
  else if(G.phase==='fire'){fireProgress(G);}}
function startMove(G){G.phase='move';G.oi=-1;
  G.order.forEach(s=>{const sh=P(G,s).ship;sh.mpPhase=split3(sh.mp);});
  log(G,'Movement Phase '+G.mphase+'.');nextMover(G);}
function nextMover(G){G.oi++;while(G.oi<G.order.length){const s=P(G,G.order[G.oi]).ship;const n=active(s)?s.mpPhase[G.mphase-1]:0;if(n>0){G.left=n;return;}G.oi++;}
  recenter(G);startFire(G);}
function currentMover(G){return G.phase==='move'&&G.oi<G.order.length?G.order[G.oi]:null;}
function legalMoves(G,seat){if(currentMover(G)!==seat)return [];const s=P(G,seat).ship;const {q,r,h}=s;const f1=step(q,r,h);const o=[];
  o.push({id:'F',label:'Forward',q:f1[0],r:f1[1],h});
  o.push({id:'FL',label:'Forward + turn left',q:f1[0],r:f1[1],h:mod(h-1,6)});
  o.push({id:'FR',label:'Forward + turn right',q:f1[0],r:f1[1],h:mod(h+1,6)});
  const f2=step(f1[0],f1[1],h);o.push({id:'FF',label:'Forward x2 (no extra cost)',q:f2[0],r:f2[1],h});
  o.push({id:'RL',label:'Rotate left in place',q,r,h:mod(h-1,6)});o.push({id:'RR',label:'Rotate right in place',q,r,h:mod(h+1,6)});
  const sl=step(...step(q,r,h-1),h),sr=step(...step(q,r,h+1),h);
  o.push({id:'SL',label:'Sideslip port',q:sl[0],r:sl[1],h});o.push({id:'SR',label:'Sideslip starboard',q:sr[0],r:sr[1],h});
  o.push({id:'H',label:'Hold station',q,r,h});return o;}
function doMove(G,seat,id){if(currentMover(G)!==seat)return {err:'Not your move'};const m=legalMoves(G,seat).find(x=>x.id===id);if(!m)return {err:'Illegal move'};
  const s=P(G,seat).ship;s.q=m.q;s.r=m.r;s.h=m.h;G.left--;snd(G,'move',{seat});
  if(G.left<=0)nextMover(G);return {ok:1};}
function skipMover(G){const s=currentMover(G);if(s===null)return;G.left=0;nextMover(G);}
function recenter(G){const sh=G.players.map(p=>p.ship).filter(s=>!s.gone);if(!sh.length)return;
  const off=sh.some(s=>!inBoard(s.q,s.r));if(!off)return;let cx=0,cy=0;sh.forEach(s=>{const o=offset(s.q,s.r);cx+=o[0];cy+=o[1];});cx/=sh.length;cy/=sh.length;
  const dc=Math.round(COLS/2-cx),dr=Math.round(ROWS/2-cy);sh.forEach(s=>{const o=offset(s.q,s.r);const n=fromOffset(o[0]+dc,o[1]+dr);s.q=n[0];s.r=n[1];});log(G,'A ship left the mapsheet - all counters re-centered.');}
function armedWeapons(s){return s.weapons.map((w,i)=>({w,i})).filter(x=>!x.w.damaged&&x.w.power>0&&!x.w.fired);}
function startFire(G){G.phase='fire';const F=G.fire;F.stage='choose';F.flags={};F.revealed=false;F.order=[];F.idx=0;F.decls=[];
  G.players.forEach(p=>{const s=p.ship;if(!active(s)||s.sensorOut>0||armedWeapons(s).length===0)F.flags[p.seat]=false;});
  log(G,'Firing Phase '+G.mphase+': place Fire / No Fire counters.');fireProgress(G);}
function setFire(G,seat,v){if(G.phase!=='fire'||G.fire.stage!=='choose')return {err:'Not now'};if(seat in G.fire.flags&&G.fire.flags[seat]===false&&(!active(P(G,seat).ship)||P(G,seat).ship.sensorOut>0||armedWeapons(P(G,seat).ship).length===0)&&v)return {err:'You cannot fire'};
  G.fire.flags[seat]=!!v;fireProgress(G);return {ok:1};}
function fireProgress(G){const F=G.fire;if(F.stage==='choose'){if(G.players.every(p=>p.seat in F.flags)){F.revealed=true;
      log(G,'Counters revealed: '+G.players.map(p=>p.name+(F.flags[p.seat]?' FIRE':' no fire')).join(', '));
      F.order=G.order.filter(s=>F.flags[s]);if(!F.order.length){endFire(G);return;}F.stage='declare';F.idx=0;F.decls=[];}}
  else if(F.stage==='declare'&&F.idx>=F.order.length){resolveFire(G);endFire(G);}}
function currentDeclarer(G){const F=G.fire;return G.phase==='fire'&&F.stage==='declare'&&F.idx<F.order.length?F.order[F.idx]:null;}
function shotInfo(G,seat,wi,tseat){const s=P(G,seat).ship,t=P(G,tseat).ship,w=s.weapons[wi];if(!w||w.damaged||w.power<=0||w.fired)return {err:'weapon unavailable'};
  if(!t||!active(t))return {err:'target not valid'};if(P(G,tseat).side===P(G,seat).side)return {err:'friendly target'};
  const d=SD().ships[s.key];const range=dist(s,t);if(range<1)return {err:'same hex'};const rel=relAngle(s,s.h,t);if(!inArc(w.arcs,rel))return {err:'out of arc'};
  const ch=w.kind==='beam'?d.beam.chart:d.missile.chart;const tab=SD().charts[ch]||[];const th=tab[range-1];if(!th)return {err:'out of range'};return {range,tohit:th};}
function declare(G,seat,list){if(currentDeclarer(G)!==seat)return {err:'Not your declaration'};const s=P(G,seat).ship;const used={},bankT={};
  for(const x of list){if(used[x.w])return {err:'weapon twice'};used[x.w]=1;const inf=shotInfo(G,seat,x.w,x.target);if(inf.err)return {err:'W'+(x.w+1)+': '+inf.err};
    const b=s.weapons[x.w].bank;if(b){if(bankT[b]!==undefined&&bankT[b]!==x.target)return {err:'Banked weapons must share a target'};bankT[b]=x.target;}}
  G.fire.decls.push({seat,list});G.fire.idx++;log(G,P(G,seat).name+' declares '+(list.length?list.map(x=>'W'+(x.w+1)+'->'+P(G,x.target).name).join(', '):'no shots')+'.');
  fireProgress(G);return {ok:1};}
function beamMod(d,range){let m=0;(d.beam.mods||[]).forEach(x=>{if(range>=x[0]&&range<=x[1])m=x[2];});return m;}
function resolveFire(G){const shots=[];G.fire.decls.forEach(dc=>dc.list.forEach(x=>shots.push({seat:dc.seat,w:x.w,target:x.target})));
  shots.sort((a,b)=>(P(G,a.seat).ship.weapons[a.w].kind==='beam'?0:1)-(P(G,b.seat).ship.weapons[b.w].kind==='beam'?0:1));
  const groups=[];shots.forEach(sh=>{const w=P(G,sh.seat).ship.weapons[sh.w];if(w.bank){const g=groups.find(g=>g.seat===sh.seat&&g.bank===w.bank&&g.target===sh.target&&g.kind===w.kind);if(g){g.ws.push(sh.w);return;}}
    groups.push({seat:sh.seat,target:sh.target,bank:w.bank,kind:w.kind,ws:[sh.w]});});
  G.pending=[];
  groups.forEach(g=>{const s=P(G,g.seat).ship,t=P(G,g.target).ship,d=SD().ships[s.key];const inf=shotInfo(G,g.seat,g.ws[0],g.target);const roll=d10();const range=dist(s,t);
    const hit=!inf.err&&roll<=inf.tohit;const sname=P(G,g.seat).name,tname=P(G,g.target).name;
    const snm=g.kind==='missile'?'torpedo':(s.faction==='UFP'?'phaser':'disruptor');
    g.ws.forEach(wi=>{s.weapons[wi].fired=true;});
    G.evq.push({k:'shot',from:g.seat,to:g.target,hit,kind:g.kind,snd:snm,count:g.ws.length});snd(G,snm);
    if(!hit){log(G,sname+' fires at '+tname+' (range '+range+', needs ≤'+(inf.tohit||'-')+', rolled '+roll+') - MISS.');return;}
    log(G,sname+' fires at '+tname+' (range '+range+', needs ≤'+inf.tohit+', rolled '+roll+') - HIT.');
    let locRoll=null;let first=true;
    g.ws.forEach(wi=>{const w=s.weapons[wi];let dmg=w.kind==='beam'?w.power+beamMod(d,range):d.missile.dmg;
      const sides=shieldSides(t,s);let side=sides[0];if(sides.length>1){side=t.shCur[sides[0]]>=t.shCur[sides[1]]?sides[0]:sides[1];}
      const absorbed=Math.min(dmg,t.shCur[side]);t.shCur[side]-=absorbed;const pen=dmg-absorbed;
      log(G,'  '+dmg+' damage on '+tname+"'s shield "+side+(pen>0?' - '+pen+' penetrates.':' - absorbed.'));snd(G,pen>0?'hull_hit':'shield_hit');
      if(pen>0){if(locRoll===null)locRoll=d10();G.pending.push({target:g.target,dmg:pen,loc:locRoll,side,second:!first,from:g.seat});}
      first=false;});});}
const LOCS={1:'sg',2:'missile',3:'beam',4:'eng',5:'eng',6:'eng',7:'ss',8:'ss',9:'ss',10:'sensors'};
function hurtSS(G,t,n,name){t.ss=Math.max(0,t.ss-n);}
function applyPending(G){G.pending.forEach(e=>{const p=P(G,e.target),t=p.ship,sh=P(G,e.from).ship;let loc=LOCS[e.loc],dmg=e.dmg;const nm=p.name;
    const half=()=>{const h=Math.ceil(dmg/2);hurtSS(G,t,h);log(G,'  '+nm+': '+h+' to superstructure (halved).');};
    if(loc==='sg'){if(e.second||t.sgDmg[e.side]){half();}else{t.sgDmg[e.side]=1;t.shAlloc[e.side]=0;t.shCur[e.side]=0;log(G,'  '+nm+': shield '+e.side+' generator DAMAGED.');}}
    else if(loc==='beam'||loc==='missile'){if(e.second){half();}else{const rel=relAngle(t,t.h,sh);let c=t.weapons.map((w,i)=>({w,i})).filter(x=>!x.w.damaged&&inArc(x.w.arcs,relAngle(t,t.h,sh)===undefined?0:relAngle(t,t.h,sh)));
        // weapons bear on shooter relative to ship heading
        c=t.weapons.map((w,i)=>({w,i})).filter(x=>!x.w.damaged&&inArc(x.w.arcs,relAngle(t,t.h,sh)));
        let pick=c.filter(x=>x.w.kind===loc);if(!pick.length)pick=c.filter(x=>x.w.kind!==loc);
        if(!pick.length){half();}else{pick.sort((a,b)=>b.w.power-a.w.power);pick[0].w.damaged=true;pick[0].w.power=0;log(G,'  '+nm+': '+pick[0].w.kind+' weapon '+(pick[0].i+1)+' DAMAGED.');}}}
    else if(loc==='eng'){t.tpu=Math.max(0,t.tpu-dmg);log(G,'  '+nm+': engines -'+dmg+' power ('+t.tpu+' left).');}
    else if(loc==='ss'){hurtSS(G,t,dmg);log(G,'  '+nm+': superstructure -'+dmg+' ('+t.ss+' left).');}
    else if(loc==='sensors'){const en=Math.floor(dmg/2);t.tpu=Math.max(0,t.tpu-en);hurtSS(G,t,dmg-en);t.sensorOut=1;log(G,'  '+nm+': sensors hit - engines -'+en+', structure -'+(dmg-en)+'; cannot fire next phase.');}
    if(t.ss<=0&&!t.dead){t.dead=true;log(G,'*** '+nm+"'s ship is DESTROYED. ***");snd(G,'explosion');}
    else if(t.tpu<=0&&!t.dead&&!t.dis){t.dis=true;log(G,'*** '+nm+"'s ship has lost all power. ***");}});G.pending=[];}
function endFire(G){G.players.forEach(p=>{if(p.ship.sensorOut>0&&G.fire.flags[p.seat]===false)p.ship.sensorOut=0;});
  applyPending(G);
  if(G.mphase<3){G.players.forEach(p=>{const s=p.ship;for(let i=1;i<=6;i++)s.shCur[i]=s.sgDmg[i]?0:s.shAlloc[i];});log(G,'Repowering Phase: shields re-energized.');}
  const sides={};G.players.forEach(p=>{if(active(p.ship))sides[p.side]=1;});const alive=Object.keys(sides);
  if(alive.length<=1){G.over={winner:alive.length?alive[0]:null};log(G,alive.length?'Side '+alive[0]+' wins!':'Draw - no ships remain.');snd(G,'victory');G.phase='over';return;}
  if(G.mphase<3){G.mphase++;startMove(G);}
  else{G.turn++;G.phase='alloc';G.mphase=0;G.players.forEach(p=>{p.submitted=false;p.ship.mp=0;p.ship.weapons.forEach(w=>{w.power=0;w.fired=false;});p.ship.alloc=null;});
    log(G,'--- Turn '+G.turn+' - Power Allocation Phase. ---');snd(G,'turn_start');}}
function gmSkip(G){if(G.phase==='alloc'){G.players.forEach(p=>{if(!p.submitted){p.submitted=true;}});advance(G);}
  else if(G.phase==='move')skipMover(G);
  else if(G.phase==='fire'){if(G.fire.stage==='choose'){G.players.forEach(p=>{if(!(p.seat in G.fire.flags))G.fire.flags[p.seat]=false;});fireProgress(G);}else if(G.fire.stage==='declare'){G.fire.decls.push({seat:currentDeclarer(G),list:[]});G.fire.idx++;fireProgress(G);}}}
function view(G,seat,gm){const V=JSON.parse(JSON.stringify(G));V.evq=[];V.pending=[];
  V.players.forEach(p=>{const mine=p.seat===seat;if(gm||mine)return;const s=p.ship;if(G.phase==='alloc'){s.mp=0;s.mpPhase=[0,0,0];}
    s.shAlloc=s.shAlloc.map(()=>0);s.shCur=s.shCur.map(()=>0);s.sgDmg=s.sgDmg.map(()=>0);s.alloc=null;s.weapons.forEach(w=>{w.power=w.power>0?1:0;});});
  if(!G.fire.revealed){Object.keys(V.fire.flags).forEach(k=>{if(!(gm||+k===seat))V.fire.flags[k]=null;});}
  return V;}
root.Engine={COLS,ROWS,DIRS,mod,step,dist,toPix,offset,inBoard,relAngle,inArc,shieldSides,newGame,submitAlloc,abandon,legalMoves,doMove,currentMover,setFire,declare,currentDeclarer,shotInfo,armedWeapons,active,view,gmSkip,advance,log,split3};
})(typeof window!=='undefined'?window:global);
