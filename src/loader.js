function fail(e){$('load').hidden=false;$('load').style.opacity=1;$('state').textContent=String(e.message||e).slice(0,370);console.error(e)}
const cache=new Map();
async function getWorld(i) {
 const path='world/'+String(i).padStart(2,'0')+'.js';
 for(let trial=0;trial<3;trial++){
  try{
   const r=await fetch(path);
   if(!r.ok)throw Error('下载中断');
   let s=await r.text();
   if(!s.startsWith('chunk("')||!s.endsWith('")'))throw Error('场景数据不完整');
   return s.slice(7,-2)
  }catch(e){await new Promise(ok=>setTimeout(ok,550*(trial+1)))}
 }
 return null
}
async function unpack(i){
 let text;
 if(location.protocol!=='file:'){
  for(let k=i;k<Math.min(i+5,66);k++)if(!cache.has(k))cache.set(k,getWorld(k));
  text=await cache.get(i);cache.delete(i);
  if(!text)throw Error('网络中断，场景 '+(i+1)+' / 66 加载失败。请刷新重试或下载离线版。')
 }else{
 text=await new Promise((ok,bad)=>{
 const script=document.createElement('script');window.chunk=ok;script.src='world/'+String(i).padStart(2,'0')+'.js';
 script.onload=()=>script.remove();script.onerror=()=>bad(Error('请完整解压文件夹后打开，旁边要保留 world 文件夹。'));document.head.append(script)
 });
 }
 let raw=atob(text),arr=new Uint8Array(raw.length);for(let k=0;k<raw.length;k++)arr[k]=raw.charCodeAt(k);
 const a=new Uint8Array(await new Response(new Blob([arr]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
 let n=a.length/8,out=new Uint16Array(n*4);
 for(let c=0;c<4;c++){let acc=0,off=2*c*n;for(let k=0;k<n;k++)out[k*4+c]=acc=(acc+a[off+k]+(a[off+k+n]<<8))&65535}
 return out
}
async function init(){
 if(!gl||!window.DecompressionStream)throw Error('请使用新版 Chrome 或 Edge，开启硬件加速后再进入。');
 let pic=new Image();pic.src='data:image/jpeg;base64,'+assets[0];player=new Audio('data:audio/mpeg;base64,'+assets[1]);player.loop=true;
 const tail=bins.at(-1),len=tail[5]+tail[6],data=new Uint16Array(len*4);
 for(let i=0,j=0;j<len*4;i++){
 let slice=await unpack(i);data.set(slice,j);j+=slice.length;$('state').textContent='正在点亮长安  '+Math.round(j/(len*4)*100)+'%';
 }
 const extra=await Promise.all([2,3].map(async i=>{let a=new Image();a.src='data:image/jpeg;base64,'+assets[i];await a.decode();return a}));
 await pic.decode();$('state').textContent='布置灯市与河岸';makeGrid(data);
 if(softwareGL){
  $('state').textContent='正在使用软件渲染，已切至流畅档。建议开启硬件加速。';
  await new Promise(ok=>setTimeout(ok,150));
 }
 setup(data,pic);dawnTex=texture(0,0,extra[0]);highTex=texture(0,0,extra[1]);controls();jump(0);renderBasis();
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail('图形设备已重置，请刷新页面重试。')});requestAnimationFrame(tick)
}
init().catch(fail);
