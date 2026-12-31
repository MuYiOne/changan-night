// All coordinates in metres. Keep Y separate so looking up does not alter walking speed.
const terrain=new Map(),columns=new Map(),height=1.64,radius=.236;
let feet=[0,0,0],vX=0,vZ=0,vY=0,ground=true,fly=false,age=0,bob=0,footstep=0,lastJump=-2000,grace=0,queued=0,dip=0,stick=[0,0],zoom=0,boost=false;
const indexOf=(x,z)=>Math.floor(x/3)*4096+Math.floor(z/3);
function makeGrid(data){
 const end=meshBins.at(-1)[5]+meshBins.at(-1)[6],p=new Float32Array(end*3);
 for(let i=0;i<end;i++){
 p[i*3]=data[i*4]*1180/65535-590;p[i*3+1]=data[i*4+1]*96/65535-4;p[i*3+2]=data[i*4+2]*1100/65535-300;
 }
 for(let i=0;i<end*3;i+=9){
 if(data[4*i/3+3]>=16)continue;
 let x=p[i],y=p[i+1],z=p[i+2],a=p[i+3],b=p[i+4],c=p[i+5],d=p[i+6],e=p[i+7],f=p[i+8];
 let low=Math.min(y,b,e),high=Math.max(y,b,e);
 if(high<.145)continue;
 let dx=a-x,dz=c-z,ex=d-x,ez=f-z,sy=dx*ez-dz*ex,sx=(b-y)*ez-(e-y)*dz,sz=dx*(e-y)-ex*(b-y);
 let xmin=Math.min(x,a,d),xmax=Math.max(x,a,d),zmin=Math.min(z,c,f),zmax=Math.max(z,c,f);
 if(xmax< -335||xmin>335||zmax< -98||zmin>562||xmax-xmin>252||zmax-zmin>130)continue;
 let face=null,dict=null;
 if(Math.abs(sy)>.003&&Math.abs(sy)>.77*Math.hypot(sx,sz)){
  face=[x,z,ez/sy,-ex/sy,-dz/sy,dx/sy,y,b-y,e-y];dict=terrain;
 }else if(high-low>.36&&Math.abs(sy)<.13*Math.hypot(sx,sz)){
  let l=dx*dx+dz*dz,m=ex*ex+ez*ez,n=(a-d)**2+(c-f)**2;
  if(Math.max(l,m,n)<.004)continue;
  if(n>=m&&n>=l){x=a;z=c;dx=d-a;dz=f-c}else if(m>l){dx=ex;dz=ez}
  face=[x,z,dx,dz,1/(dx*dx+dz*dz),low,high];dict=columns;
 }else continue;
 for(let r=Math.floor((xmin-.26)/3);r<=Math.floor((xmax+.26)/3);r++)
 for(let s=Math.floor((zmin-.26)/3);s<=Math.floor((zmax+.26)/3);s++){
  let k=r*4096+s;if(!dict.has(k))dict.set(k,[]);dict.get(k).push(face)
 }
 }
}
function walkSurface(x,z){
 // The boardwalk and the old stone arch overlap at the ends. Their navigable decks match the procedural meshes.
 if(z>163.5&&z<203.86&&Math.abs(x+26.83)<1.1)return .384;
 if(z>164.23&&z<=170.87&&Math.abs(x+4.04)<2.82)return .312;
 if(z>199.15&&z<200.85&&x>=-8.23&&x< -3.83)return .41;
 let u=(x+17)*.97-(z-205)*.24,t=(x+17)*.24+(z-205)*.97;
 if(Math.abs(u)<9.14&&Math.abs(t)<2.34)return .09+.831*(.39+4.27*Math.pow(Math.max(0,1-(u/8.97)**2),1.49));
 for(let s of [-1,1]){
 let dx=x-(s<0?-27.1185:-7.2715),dz=z-(s<0?206.898:202.728);
 if(Math.abs(dx*.97-dz*.24)<1.24&&Math.abs(dx*.24+dz*.97)<3.95)return .42
 }
 if(z>=197.65&&z<199.46&&Math.abs(x)<6.47)return .426;
 if(z>=199.42&&z<262.51&&Math.abs(x)<4.47+.0468*(z-199.43))return .446+1.41*sin(PI*clamp((z-199.43)/62.784,0,1));
 return null
}
function floorAt(x,z,cap){
 const track=walkSurface(x,z),pool=z>164.56&&z<218.31&&Math.abs(x)<78;
 let base=pool?-8:z>88.9&&z<164.6&&Math.abs(x)<113?.15:.129;
 if(track!==null&&cap>track-.02&&cap<7.5)return track;
 if(pool&&cap<6.2&&x>-30&&x<9&&z<216)return -8;
 let faces=terrain.get(indexOf(x,z));if(!faces)return base;
 for(let a of faces){
 let dx=x-a[0],dz=z-a[1],u=a[2]*dx+a[3]*dz;if(u<-.003||u>1.003)continue;
 let w=a[4]*dx+a[5]*dz;if(w<-.003||u+w>1.003)continue;
 let h=a[6]+a[7]*u+a[8]*w;
 if(h>base&&h<=cap)base=h
 }
 return base
}
function blocked(x,y,z){
 if(y<5.2&&walkSurface(x,z)!==null&&z>=163.5)return false;
 if(y<1.58&&z>138.3&&z<159.68&&Math.abs(x)>13.06&&Math.abs(x)<16.58)return true;
 let walls=columns.get(indexOf(x,z));if(!walls)return false;
 for(let a of walls){
 if(a[6]<=y+.33||a[5]>=y+1.78)continue;
 let dx=x-a[0],dz=z-a[1],s=clamp((dx*a[2]+dz*a[3])*a[4],0,1);
 if((dx-a[2]*s)**2+(dz-a[3]*s)**2<radius*radius)return true
 }return false
}
function tryStep(x,z){
 let [,y]=feet;
 if(Math.abs(x)>322||z< -86||z>559)return false;
 if(!fly){
 let h=floorAt(x,z,y+.34);
 if(h< -3||h>y+.34||blocked(x,y,z))return false;
 if(ground&&y-h<.35)feet[1]=h;
 }
 feet[0]=x;feet[2]=z;return true;
}
function mode(){
 $('mode').textContent= touring?'随乐漫游':fly?'飞行中':'步行中';
 $('toggle').textContent=fly?'落地':'飞行';document.body.classList.toggle('air',fly);
}
function moveTo(x,z,h,look,angle,air){
 feet=[x,h,z];fly=air;ground=!air;vX=vY=vZ=age=dip=bob=footstep=queued=grace=zoom=0;lastJump=-2000;
 keys.clear();stick=[0,0];yaw=look;pitch=angle;roll=0;lens=1.74;eye=[x,h+height,z];renderBasis();mode()
}
function toggleFly(){
 takeOver();
 if(fly){
 let h=floorAt(feet[0],feet[2],feet[1]+.33);
 if(h< -3||blocked(feet[0],Math.max(h,feet[1]),feet[2])){
  message('下方是水面或障碍物，请移至空地');return
 }
 fly=false;vY=0;ground=false;message('步行模式')
 }else{
 fly=true;ground=false;vY=2.5;feet[1]+=.17;message('飞行  ·  空格上升  Shift 下降')
 }
 queued=0;lastJump=-2000;mode()
}
function jumpKey(){
 takeOver();let ts=performance.now();
 if(ts-lastJump<320){toggleFly();return}
 lastJump=ts;if(!fly)queued=.14
}
function step(dt){
 const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
 yaw+=axis('arrowright','arrowleft')*dt*1.64;pitch=clamp(pitch+axis('arrowup','arrowdown')*dt*1.39,-1.54,1.54);
 let x=axis('d','a')+stick[0],z=axis('w','s')-stick[1],r=Math.max(1,Math.hypot(x,z));x/=r;z/=r;
 const swift=keys.has('r')||boost||keys.has('control')||!fly&&keys.has('shift');
 const micro=fly&&Math.hypot(feet[0]+10.44,feet[2]-117,feet[1]-4.13)<1.8;
 const speed=fly?(swift?32:micro?.83:9.6):swift?6.5:3.65;
 let accel=1-Math.exp(-dt*(fly?8:ground?18:6.4));
 vX+=((z*sin(yaw)+x*cos(yaw))*speed-vX)*accel;
 vZ+=((z*cos(yaw)-x*sin(yaw))*speed-vZ)*accel;
 if(!tryStep(feet[0]+vX*dt,feet[2]))vX=0;
 if(!tryStep(feet[0],feet[2]+vZ*dt))vZ=0;
 let groundH=floorAt(feet[0],feet[2],feet[1]+.315);
 if(fly){
 let dir=Number(keys.has(' ')||keys.has('e'))-Number(keys.has('shift')||keys.has('q'));
 vY+=(dir*speed*.86-vY)*(1-Math.exp(-dt*10));
 feet[1]=clamp(feet[1]+vY*dt,Math.max(.065,groundH),217);
 }else{
 grace=ground?.09:grace-dt;
 if(queued>0&&grace>0){ground=false;queued=grace=0;vY=6.52}
 queued-=dt;vY=Math.max(-28,vY-dt*17.6);
 let y=feet[1]+vY*dt;
 if(y<=groundH+.003&&vY<=0){
 if(!ground&&vY< -3){dip=Math.min(.092,.007*Math.abs(vY));soundStep(.76)}
 ground=true;y=groundH;vY=0;
 }else ground=false;
 feet[1]=Math.max(.08,y)
 }
 const rate=Math.hypot(vX,vZ);age+=rate*dt*3.64;
 if(!fly&&ground&&rate>1&&Math.floor(age/PI)>footstep){soundStep(.35+rate*.045)}
 footstep=Math.floor(age/PI);
 bob+=((ground&&!fly?Math.min(rate/4,1):0)-bob)*(1-Math.exp(-dt*12));dip*=Math.exp(-dt*14);
 const amount=$('bob').checked?bob:0;
 eye=[feet[0]+cos(age)*amount*.023*cos(yaw),feet[1]+height+amount*.025*sin(2*age)-dip,feet[2]-cos(age)*amount*.023*sin(yaw)];
 roll=fly?roll*Math.exp(-dt*(rate>.05?4:0)):amount*.0031*cos(age);
 let target=(swift&&rate>4?1.58:1.74)*(keys.has('c')?1.86:Math.exp(zoom));
 lens+=(target-lens)*(1-Math.exp(-dt*8))
}
