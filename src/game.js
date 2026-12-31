const stops=[
 ['灯市',-10.04,137.84,.15,-.52,.098,false],
 ['长廊',-10.09,121.53,.15,.085,.19,false],
 ['渡口',-4.05,169.31,.312,.147,.028,false],
 ['栈道',-26.83,171.3,.384,.18,.042,false],
 ['月桥',-23.94,206.72,1.32,1.813,.271,false],
 ['御街',0,220,.44,0,.102,false],
 ['绕塔',-12,245,24,-.926,.04,true],
 ['长安夜',4,103,57,-.011,-.12,true],
 ['烟花',0,39,99,0,-.09,true],['画舫',6,180.48,.63,.05,-.084,true],['一叶',-10.4,116.41,4.116,.052,.22,true]];
const keys=new Set(),touch=new Map();
let curr=0,touring=false,music=false,clock=0,ctx,player,analyser,freq,manual=0,ready=false,last=0,report=0,frames=0,sfx,footNoise,timeout;
function message(text){
 clearTimeout(timeout);$('toast').textContent=text;$('toast').style.opacity=1;
 timeout=setTimeout(()=>$('toast').style.opacity=0,2350)
}
function activate(){
 try{if(!sfx){
 sfx=new AudioContext();footNoise=sfx.createBuffer(1,Math.floor(.19*sfx.sampleRate),sfx.sampleRate);
 let a=footNoise.getChannelData(0);
 for(let j=0;j<a.length;j++)a[j]=(2*random()-1)*Math.exp(-5*j/a.length)
 }if(sfx.state==='suspended')sfx.resume()}catch(e){}
}
function soundStep(vol){
 if(!sfx||!$('steps').checked||sfx.state!=='running')return;
 let n=sfx.createBufferSource(),f=sfx.createBiquadFilter(),g=sfx.createGain();
 const wood=feet[2]>164&&feet[2]<203&&Math.abs(feet[0]+17)>8;
 n.buffer=footNoise;n.playbackRate.value=.82+.32*random();f.type='lowpass';f.frequency.value=wood?390:735;g.gain.value=.31*vol;
 n.connect(f).connect(g).connect(sfx.destination);n.start();
 let o=sfx.createOscillator(),v=sfx.createGain(),t=sfx.currentTime;
 o.type='sine';o.frequency.setValueAtTime(wood?151:103,t);o.frequency.exponentialRampToValueAtTime(49,t+.093);
 v.gain.setValueAtTime(.061*vol,t);v.gain.exponentialRampToValueAtTime(.0001,t+.12);o.connect(v).connect(sfx.destination);o.start();o.stop(t+.13)
}
function finishTour(){
 let hold=lens;stopTour();document.body.classList.remove('cinema');moveTo(eye[0],eye[2],eye[1]-height,yaw,pitch,true);zoom=Math.log(hold/1.74);lens=hold;mode()
}
function takeOver(){
 if(touring)finishTour();
 if(curr===6)feet=[eye[0],eye[1]-height,eye[2]];
 if(curr>=0)select(-1)
}
function jump(i){
 stopTour();document.body.classList.remove('cinema');select(i);
 let [name,x,z,y,look,a,air]=stops[i];
 moveTo(x,z,air?y:floorAt(x,z,5),look,a,air);
 if(i===9||i===10){
 camera(i===9?514/24:18/24);feet=[eye[0],eye[1]-height,eye[2]];zoom=Math.log(lens/1.74)
 }
 $('place').textContent=name;manual=T;ship=i===2?1.85:i===9?2.537:0;shipPhase=asin(ship/5.5);shipTime=T;
 festival=0;finaleAt=-100;shells.length=0;if(i===8){camera(1146/24);feet=[eye[0],eye[1]-height,eye[2]];zoom=Math.log(lens/1.74);renderBasis();show()}
 $('read').hidden=true;guide();
}
function guide(){
 let [x,y,z]=feet;
 let area=z<135?'灯廊':z<164?'西市':z<198?x< -23?'水榭':'渡口':z<212&&x< -6?'月桥':z<262?'御街':'宫城';
 if(fly)area=curr===9?'画舫':curr===10?'一叶':y>40?'长安夜':curr===6?'浮屠':'云游';
 if($('place').textContent!==area)$('place').textContent=area;
 const show=$('route').checked&&!fly;
 $('mark').hidden=$('way').hidden=!show;if(!show)return;
 let a,b,name;
 if(z<102||z>325||Math.abs(x)>39)[a,b,name]=[-10,138,'西市'];
 else if(z<135)[a,b,name]=[-10.1,139,'灯市'];
 else if(z<160.9)[a,b,name]=[Math.min(11,Math.max(-11,x)),162,'河岸'];
 else if(z>164.45&&x> -8&&z<174)[a,b,name]=[-4.04,162,'返回西市'];
 else if(z<164.51&&Math.abs(x+26.83)>.64)[a,b,name]=[-26.83,162,'栈道'];
 else if(x< -24.85&&z<206.2)[a,b,name]=[-26.94,207,'月桥'];
 else if(x< -7.85)[a,b,name]=[-7.27,202.72,'桥头'];
 else if(x< -5.28&&Math.abs(z-200)>.49)[a,b,name]=[-7.22,200,'下桥'];
 else if(x< -3.72)[a,b,name]=[0,200,'御街'];
 else if(z<259)[a,b,name]=[0,262,'宫门'];
 else [a,b,name]=[0,323,'宫城'];
 $('mark').style.transform='rotate('+(atan2(a-x,b-z)-yaw)+'rad)';
 let label=name+'  '+Math.round(Math.hypot(x-a,z-b))+' m';if($('way').textContent!==label)$('way').textContent=label;
}
function tour(){
 if(touring){finishTour();return}
 keys.clear();stick=[0,0];select(-1);clock=0;camera(0);touring=true;festival=0;finaleAt=-100;shells.length=0;
 $('tour').classList.add('on');$('tour').querySelector('span').textContent='接管视角';$('read').hidden=true;document.body.classList.add('cinema');player.currentTime=0;song(true)
}
function clean(){document.body.classList.toggle('clean');$('read').hidden=true}
function expand(){if(document.fullscreenElement)document.exitFullscreen();else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>clean());else clean()}
function look(dx,dy,k){takeOver();yaw+=dx*k;pitch=clamp(pitch-dy*k,-1.544,1.544)}
function lantern(){let q=add(eye,F,2.23);q[1]=Math.max(.48,q[1]-.31);lamp(q)}
function rocket(){
 let d=eye[1]<22?40:177;let q=add(eye,F,d);
 q[1]=Math.max(eye[1]+d*.34,q[1]);fire(q,d*.18,-.28)
}
const stills=[334,432,514,776,212,18,887,1008,1146];
let bookmark=-1;
function nextFrame(){
 const i=stills[bookmark=(bookmark+1)%stills.length];
 stopTour();select(-1);document.body.classList.remove('cinema');$('read').hidden=true;
 camera(i/24);let savedLens=lens,tilt=roll;
 moveTo(eye[0],eye[2],eye[1]-height,yaw,pitch,true);roll=tilt;lens=savedLens;zoom=Math.log(lens/1.74);
 manual=T;festival=0;finaleAt=-100;shells.length=0;
 if(i===1146){finaleAt=T-3.75;festival=T+6;next=T+1.85}
 message('原片机位  ·  '+(i/24).toFixed(2)+' s     P 下一处');guide()
}

function controls(){
 $('hint').textContent='点击进入第一人称　 WASD 移动　 空格跳跃　 双击空格飞行　 Esc 释放鼠标';
 for(let [i,[name]] of stops.entries()){
  let b=document.createElement('button');b.textContent=name;b.title=i<10?((i+1)%10)+' · '+name:name;
  b.onclick=()=>{jump(i);b.blur()};document.querySelector('nav').append(b)
 }
 $('tour').onclick=tour;$('music').onclick=()=>song(!music);
 $('help').onclick=()=>{$('read').hidden=!$('read').hidden};
 $('hide').onclick=$('recover').onclick=clean;$('expand').onclick=$('full').onclick=expand;
 $('lights').onclick=()=>{lantern();$('read').hidden=true};$('fest').onclick=()=>jump(8);
 $('toggle').onclick=toggleFly;
 for(let [id,k] of [['leap',' '],['desc','shift'],['boost','control']]){
 let b=$(id);
 b.onpointerdown=e=>{e.preventDefault();takeOver();activate();b.setPointerCapture(e.pointerId);keys.add(k);if(k===' ')jumpKey()};
 b.onlostpointercapture=b.onpointerup=b.onpointercancel=()=>keys.delete(k)
 }
 const pad=$('pad');function analog(e){
 let rect=pad.getBoundingClientRect(),x=(e.clientX-rect.x)/rect.width-.5,z=(e.clientY-rect.y)/rect.height-.5,r=Math.max(.31,Math.hypot(x,z));
 stick=[x/r,z/r];$('knob').style.transform='translate('+stick[0]*34+'px,'+stick[1]*34+'px)'
 }
 pad.onpointerdown=e=>{takeOver();activate();pad.setPointerCapture(e.pointerId);analog(e)};
 pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))analog(e)};
 pad.onlostpointercapture=pad.onpointercancel=()=>{stick=[0,0];$('knob').style.transform='none'};
 onkeydown=e=>{
 let k=e.key.toLowerCase();if(e.target.tagName==='SELECT'||e.metaKey||e.altKey)return;
 if(k==='escape'){$('read').hidden=true;document.body.classList.remove('clean');if(touring)finishTour();return}
 if(e.ctrlKey&&k!=='control')return;
 if(['w','a','s','d','q','e','shift','control',' ','r','c','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){
 e.preventDefault();if(!e.repeat){takeOver();activate();keys.add(k);if(k===' ')jumpKey()}return}
 if(e.repeat)return;
 if(k==='l')lantern();if(k==='g')rocket();if(k==='h')clean();if(k==='f')expand();if(k==='m')song(!music);if(k==='t')tour();
 if(k==='v')toggleFly();if(k==='p')nextFrame();
 if(/^[1-9]$/.test(k))jump(Number(k)-1);if(k==='0')jump(9)
 };
 onkeyup=e=>keys.delete(e.key.toLowerCase());onblur=()=>{keys.clear();touch.clear();stick=[0,0]};
 document.onpointerlockchange=()=>{
 const locked=document.pointerLockElement===canvas;
 document.body.classList.toggle('locked',locked);if(!locked){keys.clear();document.body.classList.remove('clean')}
 if(locked)message('移动鼠标环视  ·  Esc 释放鼠标')
 };
 document.onmousemove=e=>{if(document.pointerLockElement===canvas&&(e.movementX||e.movementY))look(e.movementX,e.movementY,.0021*(1.74/lens))};
 canvas.oncontextmenu=e=>e.preventDefault();
 canvas.onwheel=e=>{e.preventDefault();takeOver();zoom=clamp(zoom-.0012*e.deltaY,-.25,.91)};
 canvas.onpointerdown=e=>{
 $('read').hidden=true;activate();takeOver();
 if(document.pointerLockElement===canvas){if(e.button===0)lantern();if(e.button===2)rocket();return}
 if(e.pointerType==='mouse'&&e.button===2){rocket();return}
 canvas.setPointerCapture(e.pointerId);touch.set(e.pointerId,{x:e.clientX,y:e.clientY,moved:false})
 };
 canvas.onpointermove=e=>{
 let p=touch.get(e.pointerId);if(!p||document.pointerLockElement===canvas)return;
 let dx=e.clientX-p.x,dy=e.clientY-p.y;
 if(Math.abs(dx)+Math.abs(dy)>2||p.moved){p.moved=true;
 if(e.pointerType==='mouse')look(dx,dy,.004);else look(-dx,-dy,1.82/Math.min(innerWidth,innerHeight));p.x=e.clientX;p.y=e.clientY}
 };
 canvas.onpointerup=e=>{
 let p=touch.get(e.pointerId);touch.delete(e.pointerId);
 if(!p||p.moved)return;
 if(e.pointerType!=='mouse'){fireHere(e.clientX,e.clientY);return}
 try{let lock=canvas.requestPointerLock();if(lock)lock.catch(()=>message('拖动环视  ·  键盘移动'))}catch{message('拖动环视  ·  键盘移动')}
 };
 canvas.onpointercancel=canvas.onlostpointercapture=e=>touch.delete(e.pointerId);
 $('quality').onchange=()=>{Q=+$('quality').value;resize();$('quality').blur()};
}
function simulate(dt){
 T+=dt;
 if(music&&analyser){analyser.getByteFrequencyData(freq);let q=0;for(let j=1;j<12;j++)q+=freq[j];beat+=(q/2400-beat)*.45}else beat*=.87;
 if(touring){
 let old=clock;clock=music&&!player.paused?player.currentTime:clock+dt;
 if(clock<old-.5||clock>=49.94){finishTour();festival=0;return}
 camera(clock);if(old<44.55&&clock>=44.55){renderBasis();show()}
 $('clock').textContent='00:'+String(Math.floor(clock)).padStart(2,'0')+' / 00:50';$('progress').style.width=clock*2+'%';
 }else{
 ship=5.5*sin(shipPhase+(T-shipTime)*.105);
 if(curr===6){
 let a=(T-manual)*.147+.63,rad=31+2.5*sin(a*1.67);
 eye=[-39+rad*cos(a),25+8*sin(a*.92-.53),264-rad*sin(a)];
 yaw=a-PI/2;pitch=atan2(26.7-eye[1],rad);roll=-.031*cos(a);lens=1.84
 }else{
 let n=Math.max(1,Math.ceil(dt*110));for(let k=0;k<n;k++)step(dt/n);
 }
 guide()
 }
}
let pendingFrame=null;
function tick(now){
 if(pendingFrame){
  let state=gl.clientWaitSync(pendingFrame,0,0);
  if(state===gl.TIMEOUT_EXPIRED){requestAnimationFrame(tick);return}
  gl.deleteSync(pendingFrame);pendingFrame=null;
 }

 const dt=last?clamp((now-last)*.001,0,.12):0;last=now;
 simulate(dt);render();frames++;
 if(softwareGL){pendingFrame=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush()}
 if(now-report>700){$('stats').textContent='本帧 '+(vis/10000).toFixed(1)+' 万点  ·  '+Math.round(frames*1000/(now-report))+' FPS  ·  '+W+' × '+H;report=now;frames=0}
 if(!ready){ready=true;$('load').style.opacity=0;setTimeout(()=>$('load').hidden=true,500)}
 requestAnimationFrame(tick)
}
