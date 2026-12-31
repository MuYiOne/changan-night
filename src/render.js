'use strict';
const $=id=>document.getElementById(id),canvas=$('world'),mob=matchMedia('(pointer:coarse)').matches;
const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:false});
// On software WebGL keep the event loop responsive enough to open settings.
const dbg=gl&&gl.getExtension('WEBGL_debug_renderer_info');
const softwareGL=!!(dbg&&/swiftshader|llvmpipe|software rasterizer|softpipe|basic render driver/i.test(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)));
let Q=mob||softwareGL?.28:1;const HDR=gl&&gl.getExtension("EXT_color_buffer_float")&&gl.getExtension("EXT_float_blend"); $('quality').value=String(Q);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],add=(a,b,k=1)=>a.map((x,i)=>x+k*b[i]),cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d],norm=a=>a.map(x=>x/Math.hypot(...a));
const PI=Math.PI,{sin,cos,atan2,asin,random}=Math;
const head='#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n';
const fullVS=`out vec2 uv;void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0.,1.);}`;
function program(v,f){
 let p=gl.createProgram();
 for(let [type,source] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
 let s=gl.createShader(type);gl.shaderSource(s,head+source);gl.compileShader(s);
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));gl.attachShader(p,s);gl.deleteShader(s)}
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 let a={p};for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){let n=gl.getActiveUniform(p,i).name;a[n]=gl.getUniformLocation(p,n)}return a;
}
const project=`
uniform vec3 eye,F,R,U,travel;
uniform float ratio,focal,T,res,beat;
vec4 clip(vec3 v,float bias){
 float d=dot(F,v),z=max(.001,d-min(d*.09,bias));
 return vec4(dot(v,R)*focal/ratio,dot(v,U)*focal,(1.000052-.080002/z)*d,d);
}
`;
const meshVS=project+`
layout(location=0) in uvec4 a;
out vec3 color;out vec3 wp;flat out int mat;
void main(){
 vec3 p=vec3(a.xyz)/65535.*vec3(1180,96,1100)-vec3(590,4,300);
 if(a.w>=16u)p+=travel;
 int k=int(a.w)%16;wp=p;mat=k;
 vec3 c=k==1?vec3(.003,.016,.029):k==2?vec3(.039,.003,.003):k==3?vec3(.003,.009,.016):k==5?vec3(.019,.009,.005):vec3(.005,.011,.019);
 vec3 v=p-eye;
 float d=length(v);color=mix(c*(.84+.27*smoothstep(0.,10.,p.y)),vec3(.012,.024,.05),smoothstep(75.,595.,d));
 gl_Position=clip(v,0.);
}`;
const ptsVS=project+`
layout(location=0) in uvec4 a;
uniform vec4 cell;
uniform int group;
uniform float gain,chapter;
uniform vec2 fadeRange;
out vec3 color;
float att(float d,float z){float b=d/z;return 1./(1.+b*b);}
void main(){
 int k=group;
 vec3 p=cell.xyz+(k==14?vec3(a.xyz)/65535.:vec3(a.xyz&uvec3(32767u))/32767.)*cell.w;
 float seed=fract(float(gl_VertexID%131071)*.61803);
 if(k==91||k==93)p+=travel;
 if(k==50||k==51||k==41||k==31){p.x+=.008*sin(2.*T+.82*p.z+.4*p.x);p.y+=.005*sin(1.5*T+.85*p.x+.52*p.z);}
 if(k==89)p.y+=.009*sin(2.4*T+1.8*p.x);
 if(k==45){p.y+=7.*sin(T*.14+seed*2.);p.x+=2.*sin(T*.4+seed*25.);}
 float d=dot(p-eye,F);
 bool stall=k==53||k==54||k==56;
 gl_Position=clip(p-eye,(stall||k==91?.04:.106)+.00091*d);
 if(d<.047||any(greaterThan(abs(gl_Position.xy),vec2(d*1.04)))||(p.y>.43&&p.y<2.5&&((p.z>163.2&&p.z<164.47&&p.x< -25.79&&p.x> -27.98)||(p.x> -6.75&&p.x< -5.23&&p.z>199.13&&p.z<200.91)))){gl_Position=vec4(2,2,2,1);gl_PointSize=1.;return;}
 float s=.65+.127*float((a.x>>15u)|((a.y>>15u)<<1u)|((a.z>>15u)<<2u));
 vec3 v=vec3(float(a.w>>11u)/31.,float((a.w>>5u)&63u)/63.,float(a.w&31u)/31.);
 vec3 c=k==14?v*v*2.18:6.*pow(v,vec3(1./.361));
 float l=att(d,89.);
 float swell=smoothstep(10.,68.,abs(eye.y)),closeUp=1.-smoothstep(10.,67.,d);
 if(k==14){s=1.;l=.24*att(d,15.);}
 else if(k<20){
 l=clamp(1.14*pow(56./d,1.5),.016,1.59);
 if(k==1){s=min(3.95,s*(1.1+90./d));l=1.33*min(1.2,147./d);}
 else s*=clamp(.8+42./d,.88,2.8)*.72;
 if(k==0&&abs(p.x)>24.)l*=1.+.97*swell;
 if(k==10)l*=1.+3.2*swell;
 if(k==9){float w=(mod(p.z+2000.-26.*T,62.)-31.)/6.;l*=.81+1.31*exp(-w*w);}
 l*=.74*(1.+.72*swell*smoothstep(103.,215.,d));
 if(k==0&&p.y>7.&&p.z>332.)l*=1.-.47*smoothstep(145.,425.,d);
 }else if(stall){s*=1.1;l=(k==53?1.25:k==54?.94:1.29)*att(d,9.)*att(d,21.);}
 else if(k==55){s*=1.04;l=.49*att(d,24.)*att(d,73.);}
 else if(k==66)l=.397*att(d,21.)*att(d,95.);
 else if(k==67)l=.036*att(d,22.);
 else if(k==60){s*=.84;l=.154*att(d,219.);}
 else if(k==61){s*=.893;l=.279*att(d,56.);}
 else if(k==62){s*=.82;l=.045*att(d,337.);}
 else if(k==30){s*=.68;l=.48*att(d,242.);}
 else if(k==31){s*=.86;l=.22*att(d,14.);}
 else if(k==32){s*=1.25;l=1.76*att(d,10.);}
 else if(k==33)l=.8*att(d,36.);
 else if(k==41){s*=1.12;l=.59*att(d,10.);}
 else if(k==44){s*=1.24;l=1.4*att(d,15.);}
 else if(k==45){s*=min(3.2,1.27+68./d);l=1.4*att(d,238.);}
 else if(k==46){s*=1.15;l=.95*att(d,17.);}
 else if(k==58)l=1.19*att(d,252.);
 else if(k==72){s*=1.22;l=1.29*att(d,8.3)*att(d,18.);}
 else if(k==73){s*=1.26;l=.91*att(d,6.5)*att(d,18.);}
 else if(k==50){s*=1.1;l=1.24*att(d,.72);}
 else if(k==51){s*=1.18;l=1.12*att(d,1.86)*att(d,4.8);}
 else if(k==81)l=.075;
 else if(k==82)l=1.02*att(d,7.)*att(d,24.);
 else if(k==83)l=(p.z>298.?.064:p.y>8.?.094:.129)*(.88+1.55*closeUp);
 else if(k==84)l=.79*att(d,26.);
 else if(k==85)l=1.56*att(d,15.);
 else if(k==86)l=1.62*att(d,5.9)*att(d,20.);
 else if(k==87){l=(p.y>3.48?(p.z>234.?.155:.268):.212)*(.95-.57*smoothstep(52.,100.,d));if(p.y>3.&&abs(p.x)<20.)l*=.57;}
 else if(k==88)l=.127;
 else if(k==89)l=.22*att(d,18.);
 else if(k==90)l=.25;
 else if(k==91)l*=.148*min(5.,pow(18./max(2.,d),1.47));
 else if(k==92)l=.78;
 else if(k==93)l*=.204;
 else if(k==95)l=.031*(1.3+.9*(1.-smoothstep(24.,70.,d)));
 else if(k==96||k==97){l=k==97?.057*(.94+16.2*closeUp*closeUp):(p.z>294.?.019:.029)*(1.17+29.*closeUp*closeUp);s*=1.+.31*closeUp;}
 else if(k==98)l=1.36*att(d,8.)*att(d,24.);
 else if(k==99)l=1.12*att(d,10.)*att(d,32.);
 if(k==87||k==95){
 float side=1.-smoothstep(0.,.76,abs(dot(normalize(p-eye),vec3(0,0,1))));
 l*=1.+(3.6*side+.27*smoothstep(37.,82.,d)+.69*swell)*smoothstep(3.,10.,p.y);
 }
 if(k==96||k==97||k==83)l*=1.-swell*.15;
 if(k==0||k==61||k==60||k==62||k==30||k==9||k==10||k==77){
 float lit=chapter-42.55-length(vec2(p.x,(p.z-303.)*.42))*.0163;
 float lvl=smoothstep(-.64,.59,lit),flash=exp(-lit*lit*6.57);
 if(k==77)l=smoothstep(-.19,.29,lit)*(.161+.117*flash)*att(d,219.);
 else{
 if(k==0&&p.y<9.&&abs(p.x)>22.)l*=1.+.49*lvl;
 if(k==30)l*=1.+.45*lvl+2.1*smoothstep(390.,610.,p.z);
 if(k==60||k==61||k==62)l*=1.18+.64*swell;
 l*=1.+.27*swell+.19*lvl+.59*flash;
 }}
 if(stall){c*=vec3(1.07,.99,1.04);if(c.b>c.r)c*=vec3(.7,1.15,1.28);}
 if(k==85||k==86)l*=1.22;
 float leaf=1.-smoothstep(.7,2.5,length(eye-vec3(-10.44,5.76,117.)));
 float focus=mix(clamp(abs(eye.y)*1.8,4.,36.),.6,leaf);
 float coc=min(4.,mix(.26,3.45,leaf)*abs(1.-focus/d));
 l*=mix(1.,.19,leaf*smoothstep(1.4,7.,d));
 float r=max(1.08,s),pixelR=max(1.17,r*(.325+.675*res));
 pixelR=length(vec2(pixelR,coc*res));
 gl_PointSize=2.*pixelR;
 float fade=clamp((fadeRange.x-float(gl_VertexID))*fadeRange.y,0.,1.);
 color=c*(l*gain*fade*pow(r*res/pixelR,2.)*(.965+.105*sin(2.92*T+seed*19.)+beat*.14));
}`;
const dotFS=`in vec3 color;out vec4 col;void main(){vec2 v=2.*gl_PointCoord-1.;float k=max(0.,1.-dot(v,v));col=vec4(color*k*k,1.);}`;
const skyFS=project+`
in vec2 uv;out vec4 col;uniform sampler2D sky,opening,highSky,reflection;uniform float party;uniform float lake;
float g(float x){return exp(-x*x);}
float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float n(vec2 p){vec2 i=floor(p),a=fract(p);a=a*a*(3.-2.*a);return mix(mix(hash(i),hash(i+vec2(1,0)),a.x),mix(hash(i+vec2(0,1)),hash(i+1.),a.x),a.y);}
void main(){
 vec2 w=(uv-.5)*2./focal;
 vec3 ray=F+R*w.x*ratio+U*w.y,dir=normalize(ray);
 float a=atan(dir.x,dir.z),b=asin(dir.y);
 vec2 atlas=vec2(a/6.2831853+.5,(.919-min(b,.919))/1.219);
 float macro=1.-smoothstep(.6,9.,length(eye-vec3(-10.44,5.76,117.)));
 float high=smoothstep(13.,31.,abs(eye.y));
 vec3 c=texture(sky,atlas).rgb;
 if(macro>.001)c=mix(c,texture(opening,atlas).rgb,macro);
 if(high>.001)c=mix(c,texture(highSky,atlas).rgb,high);
 c=4.*pow(c,vec3(1./.392));
 c=mix(c,vec3(.004,.011,.028),smoothstep(.77,.93,b));
 float st=hash(floor(vec2(a,b)*776.));
 c+=vec3(.52,.75,1)*smoothstep(.9984,1.,st)*smoothstep(.64,1.,b)*(.61+.35*sin(T*1.3+st*8e4));
 c*=1.-party*.61;
 if(party>.001&&dir.z>.2&&dir.y>-.028){
 vec2 air=dir.xy/max(.17,dir.z);
 float u=n(air*vec2(6.3,8.6)+vec2(.032*T,1.));
 float v=n(air*vec2(17.,24.)+vec2(.087*T,u*2.6));
 float w=n(air*vec2(39.,51.)+vec2(v*2.3,u*2.8));
 float cloud=pow(.47*u+.31*v+.22*w,2.)*3.18;
 vec3 warmth=mix(vec3(.92,.39,.18),vec3(.98,.14,.22),.7*smoothstep(-.23,.63,air.x));
 float height=air.y-.112+.046*(u-.5);
 float mass=g(height/.189)*(.6+.6*g((air.x+.2)/.17)+.51*g((air.x-.46)/.23));
 c+=party*party*cloud*mass*smoothstep(-.028,.085,dir.y)*warmth*.19;
 }
 if(lake<.5)c*=.22;
 gl_FragDepth=1.;
 if(ray.y<-.0001&&eye.y>0.){
 float z=(.129-eye.y)/ray.y;
 vec3 q=eye+z*ray;
 if(z>0.&&z<1410.){
 bool water=abs(q.x)<78.&&q.z>164.56&&q.z<218.3;
 if(water&&lake>.5){
 vec2 p=q.xz;
 float s=n(p*vec2(.95,1.55)-vec2(T*.65,0))-.5;
 float j=n(p*vec2(4.3,1.55)+vec2(T*.74,5.*s))-.5;
 float wave=sin(35.*p.x+4.*p.y+2.5*T+s*9.);
 vec2 B=(p-vec2(-17,205))/.831;
 float dep=abs(.24*B.x+.97*B.y),span=abs(.97*B.x-.24*B.y);
 float under=(1.-smoothstep(2.12,4.84,dep))*(1.-smoothstep(5.38,6.25,span));
 float bank=g((dep-3.28)/.41)*smoothstep(5.89,6.35,span)*(1.-smoothstep(9.09,10.75,span));
 float r=length(p-vec2(-4.57,186));
 s=s*.53+.53*sin(r*16.-3.3*T)*g((r-1.8)/.88);
 j*=.55;
 float bend=(s*24.+j*14.+2.4*wave)*smoothstep(0.,.22,-ray.y);
 vec2 local=mat2(.941,-.339,.339,.941)*(p-vec2(7.96,188.98)-travel.xz)/.884;
 float xx=local.x,zz=abs(local.y);
 float shore=length(max(vec2(0.),vec2(abs(xx)-5.26,zz-1.17*(1.-pow(min(1.,abs(xx)/5.4),2.82)))));
 float hull=g(shore/.31),wash=g(shore/1.65);
 bend*=1.-.82*hull;bend+=wash*(2.8*sin(14.*zz-3.*xx+1.1*wave)+2.9*s);
 float shadow=.52+.31*s+.12*j+.063*wave;
 c=vec3(.012,.043,.084)*(.93+1.1*s+.63*j);
 vec3 base=vec3(0);
 for(int k=-2;k<=2;k++){
 vec2 tap=uv+vec2((bend*.26+float(k)*2.)/ratio,-bend-1.04*float(k))/720.;
 base+=min(vec3(3.),texture(reflection,tap).rgb)*.2;
 }
 c+=base*vec3(.8,.86,1.02)*(shadow*(.91-.32*smoothstep(.08,.39,-ray.y)));
 float m=length(vec2(dir.x+.001,dir.y+.204+.00078*bend));
 c+=vec3(1.,.81,.47)*(1.15*(1.-smoothstep(.042,.052,m))+.28*g(m/.093)+.31*g(dir.x/.052)*g((dir.y+.27)/.17)*(.67+s+.2*wave))*smoothstep(.5,.96,dir.z);
 c*=1.-.46*hull-.09*wash;
 c+=vec3(.135,.041,.003)*g((xx-.41)/2.1)*g((zz-1.58)/1.02)*(.51+.57*s+.28*wave);
 c=c*(1.-.57*under-.45*bank)+vec3(.27,.119,.026)*bank*(.42+.35*cos(8.27*(span-6.45))+.23*wave);
 c=mix(c,vec3(.009,.016,.03),smoothstep(105.,240.,length(eye-vec3(0,0,191))));
 }else{
 vec3 ground=vec3(.006,.011,.021);
 c=mix(ground,c,smoothstep(345.,880.,z));
 }
 gl_FragDepth=1.000026-.040001/z;
 }}
 col=vec4(c,1.);}`;
const blurFS=`in vec2 uv;out vec4 col;uniform sampler2D tex;uniform vec2 axis;
void main(){
 vec2 d=axis.xy;
 vec3 b=min(texture(tex,uv+d).rgb,vec3(3.))+min(texture(tex,uv-d).rgb,vec3(3.));
 d.x=-d.x;
 b+=min(texture(tex,uv+d).rgb,vec3(3.))+min(texture(tex,uv-d).rgb,vec3(3.));
 col=vec4(.25*b,1.);
}`;
const blendFS=`in vec2 uv;out vec4 col;uniform sampler2D tex,core,glow,haze,veil;
void main(){
 vec3 a=texture(tex,uv).rgb;
 vec3 h=texture(core,uv).rgb*.33+texture(glow,uv).rgb*.238+texture(haze,uv).rgb*.24+texture(veil,uv).rgb*.144;
 vec3 b=(a+min(h,vec3(.67)+.44*h)*vec3(1.,.873,.84))*(1.16-.89*dot(uv-.5,uv-.5));
 b=pow(max(vec3(.0),1.-exp(-1.22*b)),vec3(.876));
 float d=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5;
 col=vec4(b+d/255.,1.);
}`;
const rocketVS=project+`
uniform vec3 origin,c1,c2;
uniform vec4 config,props;
uniform vec2 variation;
out vec3 color;
uint state;
float random1(){
 state=state*1664525u+1013904223u;
 uint k=state;k^=k>>16u;k*=2246822519u;k^=k>>13u;
 return float(k&16777215u)/16777216.;
}
float norm1(){return (random1()+random1()+random1()-1.5)*2.;}
vec3 ball(float z,float a){return vec3(cos(a)*sqrt(max(0.,1.-z*z)),sin(a)*sqrt(max(0.,1.-z*z)),z);}
void main(){
 int steps=int(props.x),id=gl_VertexID/steps;
 int i=gl_VertexID-id*steps;
 float k=config.x,age=config.y,sz=config.z,power=config.w;
 state=uint(id+1)*10973u+uint(variation.x)*9719u;
 float z=random1()*2.-1.,a=6.283*random1();
 if(k==0.||k==2.||k==5.){z=2.*(float(id)+.5)/props.y-1.;a=variation.x+2.399963*float(id)+.057*norm1();}
 vec3 n=ball(z,a);
 float f=1.+props.w*norm1()+.014*sin(5.*a+variation.x)+.012*sin(11.*a+4.*z);
 float sx=random1(),size=props.z*sz*f;
 float intensity=power*(.14+1.82*pow(random1(),2.))*(.82+.18*sin(15.*age+sx*24.));
 float tail=variation.y*(.61+.43*random1())*(1.-.26*smoothstep(1.25,2.32,age));
 float shift=1.11*(.74+.54*sx);
 if(k==3.)shift*=1.58;
 state+=uint(i)*29387u;
 float u=i==0?0.:(float(i)+random1()-.5)/float(steps);
 float h=1.-u*tail,e=h*age;
 vec3 pos=origin+n*(size*(1.-exp(-e*.963))/.69)+vec3(3.8,-10.4,0.)*e*e*shift;
 pos+=vec3(.71*sin(13.*h+sx*23.),.62*cos(14.*h+sx*34.),0.)*h;
 vec3 hue=mix(c2,c1,smoothstep(.031,.44,u));
 float r=i==0?.75+.56*random1():.39+.24*random1();
 if(i==0)intensity*=k==3.?1.13:3.4;
 else{
 float heat=(.097+1.52*pow(random1(),2.))*(1.-u)*(.63+.65*u)*(.68+.32*sin(17.*h+sx*15.));
 intensity*=heat*1.7;
 if(i%3==1){float q=random1();pos+=vec3(norm1(),norm1(),norm1())*(.37+(3.5*q+.46)*u)+vec3(.21+q*q,-(k==3.?18.:6.7)*q*q,0.);hue=mix(hue,vec3(1,.69,.28),.24);}
 }
 if(k==6.){
 state=uint(id/31)*4213u+uint(variation.x);
 vec3 branch=ball(2.*random1()-1.,random1()*6.283);
 float elapsed=age-(.36+.54*random1());
 float t=max(elapsed,0.)*(1.-u);
 pos=origin+sz*branch*(.19+.84*random1())*(1.-exp(-age*.963))/.69+n*sz*(.47+.46*sx)*(1.-exp(-t*2.4))*.41+vec3(0,-55.*t*t,0);
 intensity*=smoothstep(.064,.23,elapsed)*(1.-smoothstep(.82,1.47,elapsed))*.85;
 }
 vec3 rel=pos-eye;gl_Position=clip(rel,.01);
 float rad=r*res*clamp(960./max(1.,dot(F,rel)),.73,1.45);
 float screen=max(1.18,rad);
 gl_PointSize=2.*screen;
 color=hue*intensity*pow(rad/screen,2.);
}`;
const liftVS=project+`
uniform vec3 origin;
uniform vec4 paper;
out vec3 color;
float hash1(float s){return fract(sin(s*.73426)*8459.61);}
void main(){
 int i=gl_VertexID;
 float j=float(i);
 float a=6.283*hash1(j+7.),u=hash1(j+1.3);
 bool rib=i%15==0,edge=i%13==0;
 if(rib)a=round(a*1.27324)*.785398;
 if(edge)u=float(i%2);
 vec2 v=vec2(cos(a),sin(a));
 float w=(.306+.169*sin(2.36*u)-.64*pow(max(0.,u-.82),2.))/pow(dot(v*v,v*v),.25);
 float rot=paper.y;
 vec3 p=vec3(w*cos(a+rot),(u-.5)*1.32,w*sin(a+rot));
 vec3 c=mix(vec3(1.,.29,.037),vec3(.68,.036,.003),smoothstep(.06,.79,u));
 if(rib||edge)c=mix(vec3(1,.85,.54),vec3(1,.28,.032),u);
 float l=(.35+.39*hash1(j+.03)+.54*exp(-pow(abs(u-.2)/.22,2.)))*(rib||edge?1.12:.52);
 if(i%6==1){p=vec3(.099*v.x*(1.-u),u*.32-.639,.088*v.y*(1.-u));c=mix(vec3(1,.89,.6),vec3(1,.56,.11),u);l=.93;}
 float swing=.091*sin(1.79*T+rot);
 p.xy+=vec2(swing*p.y,-swing*p.x);
 vec3 rel=origin+p*paper.x-eye;gl_Position=clip(rel,.024);
 float r=max(1.16,1.18*res);gl_PointSize=2.*r;
 color=c*l*paper.z*pow(res/r,2.);
}`;
let pyro,lift;

const fxVS=project+`
layout(location=0) in vec3 pos;layout(location=1) in vec4 data;out vec3 color;
void main(){vec3 v=pos-eye;gl_Position=clip(v,.03);gl_PointSize=clamp(res*data.w/max(.01,dot(v,F)),1.55,80.);color=data.rgb;}`;
let M,P,B,S,C,G,vao,fxVAO,fxVBO,skyTex,dawnTex,highTex,scene,mirror,levels=[],texBlack,W,H;
function texture(w,h,img){
 let a=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,a);
 for(let v of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,v,gl.CLAMP_TO_EDGE);
 for(let v of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,v,gl.LINEAR);
 if(img)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);else gl.texImage2D(gl.TEXTURE_2D,0,HDR?gl.RGBA16F:gl.RGBA,w,h,0,gl.RGBA,HDR?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,null);
 return a;
}
function target(old,w,h,depth=false){
 if(old){gl.deleteTexture(old.tex);gl.deleteFramebuffer(old.fb);if(old.dp)gl.deleteRenderbuffer(old.dp)}
 w=Math.max(1,w|0);h=Math.max(1,h|0);
 const fb=gl.createFramebuffer(),tex=texture(w,h);let dp;gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
 if(depth){dp=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,dp);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,dp)}
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!=gl.FRAMEBUFFER_COMPLETE)throw Error('显存不足，请关闭其他页面后重试');
 return {w,h,fb,tex,dp}
}
function resize(){
 const d=Math.min(Math.max(devicePixelRatio,Q===1?1.85:1),Q===1?2:1.25,Math.sqrt((Q<.4?(softwareGL?4.1e5:9e5):Q<1?26e5:84e5)/(innerWidth*innerHeight)));
 W=canvas.width=Math.floor(innerWidth*d);H=canvas.height=Math.floor(innerHeight*d);
 scene=target(scene,W,H,true);let m=Q===1?.7:.43;
 mirror=target(mirror,W*m,H*m,true);for(let i=0;i<8;i++)levels[i]=target(levels[i],W/(2<<i),H/(2<<i));
}
function setup(data,img){
 M=program(meshVS,`in vec3 color,wp;flat in int mat;uniform vec3 eye;out vec4 col;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.11369);q+=dot(q,q.yzx+19.39);return fract((q.x+q.z)*q.y);}
void main(){
 // The reflected camera is below y = .129. Clip submerged faces so
 // the underside of the quay cannot hide the bridge in the mirror pass.
 if(eye.y<.129&&wp.y<.129)discard;
 if(wp.y>.43&&wp.y<2.5&&((wp.z>163.2&&wp.z<164.47&&wp.x< -25.79&&wp.x> -27.98)||(wp.x> -6.75&&wp.x< -5.23&&wp.z>199.13&&wp.z<200.91)))discard;
 vec3 c=color;vec3 N=normalize(cross(dFdx(wp),dFdy(wp)));vec2 p=abs(N.y)>.64?wp.xz:vec2(abs(N.x)>.65?wp.z:wp.x,wp.y);
 float close=1.-smoothstep(8.,55.,distance(eye,wp));
 float rib=sin(p.y*125.+sin(p.x*6.1)+.67*cos(p.x*3.1));
 float dust=h(floor(p*81.));
 float lamp=0.;
 if(wp.z<169.&&wp.z>107.){
 float dz=mod(wp.z-141.+.43,.861)-.43;
 lamp=exp(-.265*pow(abs(abs(wp.x)-12.9),2.)-dz*dz*4.)*smoothstep(134.,139.,wp.z);
 lamp+=.42*exp(-.37*pow(abs(abs(wp.x+10.12)-2.),2.)-.61*pow(abs(mod(wp.z-125.28+1.81,3.62)-1.81),2.))*(1.-smoothstep(132.,137.,wp.z));}
 if(abs(N.y)>.88&&wp.y<.21&&wp.z>89.&&wp.z<165.){
 vec2 q=wp.xz*vec2(1.,1.75439);
 q.x+=.5*mod(floor(q.y),2.);vec2 e=abs(fract(q)-.5);
 float joint=smoothstep(.472,.498,max(e.x,e.y));
 c=vec3(.041,.017,.015)*(.67+.38*dust+.36*h(floor(q)));
 c+=vec3(.23,.064,.011)*lamp*(.54+.44*dust+.14*rib);
 c=mix(c,vec3(.005,.009,.013),joint*close*.9);
 c+=vec3(.047,.075,.1)*close*exp(-abs(max(e.x,e.y)-.466)*164.);
 }else{
 c*=.83+.16*abs(dot(N,normalize(vec3(-.4,.85,.3))))+(.18*rib+.35*dust)*close;
 if(mat==2)c+=vec3(.122,.036,.007)*lamp*close;
 if(mat==1)c+=vec3(.001,.006,.008)*(.5+.5*cos(42.*p.x));
 if(mat==5)c+=vec3(.024,.008,.002)*(.75+.25*rib);
 }
 c+=vec3(.06,.039,.016)*smoothstep(.977,1.,dust)*close;
 col=vec4(c,1.);
}`);P=program(ptsVS,dotFS);S=program(fullVS,skyFS);B=program(fullVS,blurFS);C=program(fullVS,blendFS);G=program(fxVS,dotFS);
 pyro=program(rocketVS,dotFS);lift=program(liftVS,dotFS);vao=gl.createVertexArray();gl.bindVertexArray(vao);
 const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
 gl.enableVertexAttribArray(0);gl.vertexAttribIPointer(0,4,gl.UNSIGNED_SHORT,8,0);
 fxVAO=gl.createVertexArray();gl.bindVertexArray(fxVAO);fxVBO=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,fxVBO);
 for(let i=0;i<2;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i?4:3,gl.FLOAT,false,28,i*12)}
 skyTex=texture(0,0,img);texBlack=texture(1,1);
 gl.depthFunc(gl.LEQUAL);gl.blendFunc(gl.ONE,gl.ONE);
 resize();addEventListener('resize',resize);$('quality').onchange=()=>{Q=+$('quality').value;resize()}
}
function bind(a){gl.bindFramebuffer(gl.FRAMEBUFFER,a?a.fb:null);gl.viewport(0,0,a?a.w:W,a?a.h:H)}
function send(u,tex,id=0){gl.activeTexture(gl.TEXTURE0+id);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(u,id)}
function cover(){gl.drawArrays(gl.TRIANGLES,0,3)}
let shipPhase=0,eye=[0,0,0],yaw=0,pitch=0,roll=0,focal=2,lens=2,F,R,U,T=0,beat=0,travel=[0,0,0],ship=0,shipTime=0,vis=0;
const lod=new Float32Array(110).fill(20),limits=new Float32Array(110).fill(130);
Object.assign(lod,{0:240,1:600,9:180,10:200,14:15,30:240,31:22,32:13,41:14,45:600,50:1.5,51:3,53:11,54:11,55:40,56:11,58:300,60:165,61:74,62:131,66:43,67:28,72:12,73:10,77:196,81:45,82:10,83:122,84:32,85:21,86:9,87:76,88:44,89:25,90:47,91:22,92:59,93:25,95:45,96:95,97:92,98:10,99:13});
Object.assign(limits,{0:810,1:830,9:700,10:765,30:740,32:85,45:610,50:12,51:17,53:61,54:61,55:230,56:61,58:540,60:750,61:475,62:705,66:220,67:174,77:370,83:490,84:372,86:65,87:450,88:225,90:169,91:185,95:439,96:508,97:508,98:65,99:83});
let meshBins=bins.filter(b=>b[4]===13),particles=bins.filter(b=>b[4]!==13);
function draw(frame,ref){
 bind(frame);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);
 let flip=a=>[a[0],-a[1],a[2]],e=ref?[eye[0],.258-eye[1],eye[2]]:eye,f=ref?flip(F):F,u=ref?flip(U):U,r=ref?flip(R):R;
 let ratio=W/H,px=Math.min(frame.h,frame.w*1.45)/720;
 function set(p){
 gl.useProgram(p.p);
 gl.uniform3fv(p.eye,e);gl.uniform3fv(p.F,f);gl.uniform3fv(p.R,r);gl.uniform3fv(p.U,u);
 if(p.travel)gl.uniform3fv(p.travel,travel);gl.uniform1f(p.ratio,ratio);gl.uniform1f(p.focal,focal);
 if(p.T)gl.uniform1f(p.T,T);if(p.res)gl.uniform1f(p.res,px);if(p.beat)gl.uniform1f(p.beat,beat)
 }
 gl.bindVertexArray(null);set(S);send(S.sky,skyTex);send(S.opening,dawnTex,2);send(S.highSky,highTex,3);gl.uniform1f(S.party,touring?clamp((clock-45)/2,0,1)*clamp((50-clock)/1.75,0,1):T<festival?.9*clamp((festival-T)/1.6,0,1):0);send(S.reflection,ref?texBlack:mirror.tex,1);gl.uniform1f(S.lake,ref?0:1);cover();
 gl.bindVertexArray(vao);set(M);
 let vx=ratio/focal,vy=1/focal,cx=Math.hypot(vx,1),cy=Math.hypot(vy,1);
 function seen(b,margin){
 let h=b[3]*.5,x=b[0]+h-e[0],y=b[1]+h-e[1],z=b[2]+h-e[2],d=x*f[0]+y*f[1]+z*f[2],rad=h*1.74+margin;
 if(d< -rad||Math.abs(x*r[0]+y*r[1]+z*r[2])>d*vx+rad*cx||Math.abs(x*u[0]+y*u[1]+z*u[2])>d*vy+rad*cy)return -1;
 return Math.max(0,Math.hypot(x,y,z)-rad)
 }
 let start=-1,end;
 for(let b of meshBins){
 let dist=seen(b,28);if(dist<0||dist>(Q<.4?405:616))continue;
 if(start>=0&&end!==b[5]){gl.drawArrays(gl.TRIANGLES,start,end-start);start=-1}
 if(start<0)start=b[5];end=b[5]+b[6]
 }if(start>=0)gl.drawArrays(gl.TRIANGLES,start,end-start);
 gl.depthMask(false);gl.enable(gl.BLEND);set(P);
 gl.uniform1f(P.chapter,touring?clock:curr===8?47.75:42+clamp((eye[1]-42)*.118,-6,7));
 const bank=(1-clamp((Math.abs(e[1])-9)/21,0,1))*clamp((e[2]-85)/28,0,1)*clamp((276-e[2])/52,0,1);
 const quality=Q===1?1.14:Q>.4?.44:softwareGL?.043:.125;
 for(let b of particles){
 let g=b[4];if(g===58&&b[6]===1)continue; if(ref&&(g<81&&g!==14||g===90||g===92||g===93||g===98))continue;
 let d=seen(b,g===91||g===93?6:g===45?10:0);
 if(d<0||d>=limits[g]||g===45&&b[6]<4)continue;
 let dist=Math.hypot(b[0]+b[3]*.5-e[0],b[1]+b[3]*.5-e[1],b[2]+b[3]*.5-e[2]);
 let fade=Math.min(1,(limits[g]-d)/(.21*limits[g]));
 let a=Math.max(0,dist-b[3]*.52)/lod[g];
 let amount=Math.min(1,quality*(ref?.28:1)/(1+a*a)*fade);
 let n=Math.floor(b[6]*amount);if(n<1)continue;
 let light=g<13||g>=55&&g<=67||g===77?1-.77*bank:g>=81&&g!==85&&g!==86&&g!==98?(.92+.08*bank)*(.69+.31*clamp((e[2]-135)/40,0,1)):1;
 if(g===96||g===97||g===83)light*=1.13;
 if(g===87||g===95)light*=1.12;
 if(g===84||g===88)light*=1+4*clamp((Math.abs(e[1])-10)/68,0,1);
 if(g===91)light*=.91;
 if(g===53||g===54||g===56)light*=1.18;
 let amp=Math.pow(1/amount,g<81?.68:.805)*fade*light*(ref?1.37:1);
 let tail=amount>=.999?0:Math.min(n*.073,(1-amount)*b[6]);
 gl.uniform4f(P.cell,b[0],b[1],b[2],b[3]);gl.uniform1i(P.group,g);gl.uniform1f(P.gain,amp);
 gl.uniform2f(P.fadeRange,b[5]+n+2,1/Math.max(tail,1));
 gl.drawArrays(gl.POINTS,b[5],n);if(!ref)vis+=n;
 }
 gl.bindVertexArray(fxVAO);set(G);gl.drawArrays(gl.POINTS,0,fxn/7);gl.bindVertexArray(null);paperLights(set,ref);emitFestival(set,ref);
 gl.bindVertexArray(null);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST)
}
function render(){
 vis=0;focal=lens*Math.min(1,1.44*W/H);
 F=[sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)];
 R=[cos(yaw),0,-sin(yaw)];U=cross(F,R);R=add(R.map(x=>x*cos(roll)),U,sin(roll));U=cross(F,R);
 travel=[-.719*ship,.019*sin(T*2.3),-.259*ship];
 effects();
 const range=Math.hypot(eye[0],eye[1],eye[2]-191);
 const look=[-eye[0],-eye[1],191-eye[2]],ahead=dot(F,look);
 const lake=range<255&&ahead>-85&&Math.abs(dot(look,U))<ahead/focal+Math.hypot(1,1/focal)*85&&Math.abs(dot(look,R))<ahead*W/H/focal+Math.hypot(1,W/H/focal)*85;
 if(lake)draw(mirror,true);
 draw(scene,false);gl.useProgram(B.p);
 let last=scene;
 for(let i=0;i<8;i++){
 let o=levels[i];bind(o);send(B.tex,last.tex);gl.uniform2f(B.axis,.53/last.w,.53/last.h);cover();last=o;
 }
 let p=H>=1580?2:H>=780?1:0;
 bind(null);gl.useProgram(C.p);send(C.tex,scene.tex);send(C.core,levels[p].tex,1);send(C.glow,levels[p+2].tex,2);send(C.haze,levels[p+4].tex,3);send(C.veil,levels[p+5].tex,4);cover()
}
const layoutPlan=[[474,180,922,162,1.205,0,1.06],[964,212,916,121,1.105,1,1.32],[1062,123,1161,115,.95,2,1.17],[5,117,883,161,1.78,3,1.14],[240,234,1086,98,.742,4,.93],[724,146,908,150,1.83,3,1.14],[1294,172,934,145,2.02,3,1.24],[1177,217,1025,100,.672,1,.619],[128,132,1095,94,1.21,1,.94],[792,150,964,84,.805,5,.96],[1272,98,1180,87,1.15,4,.84],[219,107,1370,66,.585,2,.25],[855,80,1247,71,.59,1,.47],[1188,218,1120,116,1.013,6,.86],[75,203,929,138,1.077,6,.88],[709,195,1077,126,1.024,6,.89],[266,92,1147,79,1.06,6,.53],[979,98,1382,107,.922,6,.67],[319,167,865,72,3.57,2,.73],[901,185,900,92,3.08,1,.92],[514,225,1086,61,2.72,4,.86],[202,174,939,76,2.49,3,.91]];
const liftMap=[[5.9,11.7,246,25.6,1.47,1.49,.14,16353],[-7,18.8,285,28,1.68,1.7,-.125,17432],[11.3,24.4,309,30,1.15,1.8,.17,9583],[-24,33,273,31.4,1.06,1.7,.06,6386],[-43,40,259,33.4,1.54,1.27,-.16,8590],[-34,50,294,36.5,1.76,1.54,-.31,9470],[16.3,41.3,284,38.45,1.66,1.68,.24,11800],[-14.1,60.1,304,41.5,1.42,1.81,-.14,7860],[31,51,169,42,1.8,2,.32,14200],[-12.1,82,90,45.35,1.98,1.75,-.16,12430],[12,132,5,49.87,2.16,1.84,.39,17326],[-33,125,55,49,2.41,1.54,-.28,10342]];
const {aurum,hot,ivory,scarlet,cherry,orchid,icy,peacock,azure}={aurum:[1,.445,.089],hot:[1,.693,.279],ivory:[1,.85,.592],scarlet:[1,.018,.023],cherry:[1,.036,.092],orchid:[1,.16,.49],icy:[.31,.65,1],peacock:[.036,.96,.78],azure:[.098,.32,1]};
const profiles=[[[466,1.,aurum,hot,.94,1.15,.032,.94,1.59,0],[181,.997,aurum,cherry,.34,2.28,.025,1.21,1.13,1],[211,.735,aurum,scarlet,.53,2,.032,1.27,1.44,1],[177,.485,azure,icy,.26,1.28,.03,1.04,.88,0],[98,.33,aurum,ivory,.79,1.08,.05,.93,1.21,0]],[[270,1.,aurum,cherry,.80,1.46,.05,1.14,1.37,1],[107,.86,aurum,scarlet,.34,1.34,.052,1.19,.95,1],[99,.55,aurum,ivory,.86,1.06,.079,.99,1.22,0]],[[248,1.06,aurum,hot,.84,1.18,.043,.93,1.46,0],[133,.94,azure,icy,.37,1.5,.034,1.04,.94,0],[63,.42,orchid,ivory,.68,.71,.046,.89,1.12,0]],[[309,.855,aurum,hot,.756,1.09,.077,.86,1.95,3],[85,.745,aurum,aurum,.47,1.02,.11,.83,.89,3]],[[139,1.16,azure,peacock,.5,1.05,.038,1.08,1,0],[58,.85,aurum,ivory,.84,1.2,.053,.84,1.07,1],[43,.51,hot,scarlet,.19,1.28,.03,.97,.78,0]],[[178,1.07,aurum,orchid,.61,1.31,.034,.95,1.04,1],[123,.78,scarlet,cherry,.56,1.19,.041,1.12,.65,1],[69,.45,aurum,ivory,.79,.92,.071,.94,1.02,0]],[[713,.48,aurum,ivory,.38,1,.15,.9,1]]];
const programmed=[];
function planShow(){
 const i=1146*10,base=Array.from(track.slice(i,i+3)),f=Array.from(track.slice(i+3,i+6)),u=Array.from(track.slice(i+6,i+9)),r=cross(u,f),fl=track[i+9];
 for(let [x,y,z,radius,age,type,power] of layoutPlan)programmed.push([add(add(add(base,f,z),r,(x-640)*z/fl),u,(360-y)*z/fl),radius*z/fl,47.75-age,type,power]);
}
planShow();
let finaleAt=-100;
function emitFestival(set,ref){
 let now=touring?clock:44+T-finaleAt;
 if(now<44||now>51||ref)return;
 set(pyro);
 for(let index=0;index<programmed.length;index++){
 let [o,size,born,type,energy]=programmed[index],a=now-born;
 if(a<=0||a>3.7)continue;
 let value=energy*clamp(a/.14,0,1)*clamp((3.3-a)/1.8,0,1)*(.11+.89*clamp(a/.62,0,1));
 if(index>=18)value*=clamp((2.38-a)/1.16,0,1);else if(type!==3)value*=clamp((2.56-a)/1.18,0,1);
 if(value<.001)continue;
 gl.uniform3fv(pyro.origin,o);
 for(let [n,mul,c1,c2,len,power,spread,width,trail] of profiles[type]){
 let steps=clamp(Math.round(size*mul*len*1.78*Q),14,Q===1?176:86);
 let brightness=value*power*width*width*(.72+.29*trail)*clamp(size*mul*len*2.1/steps,1,4.8);
 gl.uniform3fv(pyro.c1,c1);gl.uniform3fv(pyro.c2,c2);
 gl.uniform4f(pyro.config,type,a,size,brightness);gl.uniform4f(pyro.props,steps,n,mul,spread);
 gl.uniform2f(pyro.variation,index*140+n,len);
 gl.drawArrays(gl.POINTS,0,n*steps);vis+=n*steps
 }
 }
}
function paperLights(set,ref){
 set(lift);
 let now=touring?clock:curr===8?47.75+T-manual:32+18*sin(T*.055);
 for(let [i,[x,y,z,birth,r,speed,drift,count]] of liftMap.entries()){
 let t=now-birth,h=y+t*speed,ph=i*1.91;
 if(h<3||h>168)continue;
 let o=[x+t*drift+.52*sin(.89*t+ph),h+.18*sin(1.9*t+ph),z+.18*sin(1.3*t+ph)];
 let d=dot(add(o,eye,-1),F);if(d<.1||d>330)continue;
 let size=Q===1?count:Math.ceil(count*.52);
 let gain=1.16*clamp((h-3)/9,0,1)*clamp((168-h)/26,0,1)*(.91+.147*sin(T*6+ph))/(1+(d/14.3)**2);
 gl.uniform3fv(lift.origin,o);gl.uniform4f(lift.paper,r,ph,gain*count/size,0);gl.drawArrays(gl.POINTS,0,size);if(!ref)vis+=size;
 }
}

const fx=new Float32Array(7*220000);let fxn=0;
function point(x,y,z,r,g,b,d){if(fxn>=fx.length)return;fx[fxn++]=x;fx[fxn++]=y;fx[fxn++]=z;fx[fxn++]=r;fx[fxn++]=g;fx[fxn++]=b;fx[fxn++]=d}
let seed=6734;
function rnd(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
const lanterns=[],shells=[],pal=[[1,.58,.2],[1,.105,.045],[.18,.85,1],[1,.23,.41],[1,.74,.39],[.54,.52,1],[1,.89,.68]];
for(let i=0;i<620;i++)lanterns.push([(rnd()-.5)*625,rnd()*171,40+510*rnd(),.38+1.28*rnd()**2,-1,rnd()*8]);
function lamp(q){lanterns.push([...q,.19,T,random()*7]);if(lanterns.length>670)lanterns.splice(620,1)}
function fire(q,s,age=0,id=-1){
 let v=[],m=Math.floor(204+random()*135),style=id<0?Math.floor(random()*5):id;
 let a=pal[Math.floor(random()*pal.length)],b=pal[Math.floor(random()*pal.length)];
 for(let i=0;i<m;i++){
 let y=2*(i+.5)/m-1,t=i*2.39996+random()*.17,r=Math.sqrt(1-y*y);
 let k=i%5===0?.47:.82+random()*.27;
 if(style===2&&i%3){y=.68*sin(t)+.13*cos(t);r=.9;k=1;}
 v.push([cos(t)*r*k,y*k,sin(t)*r*k,1.2+random()*.95,random()*32,i%5===0?pal[6]:style===3&&y<0?b:a])
 }
 shells.push({q,s,t:T-age,v,style});if(shells.length>15)shells.shift()
}
let festival=0,next=0;
function show(){
 finaleAt=T-(curr===8?3.75:0);festival=T+7.6;next=T+(curr===8?1.44:6.7)
}
function effects(){
 fxn=0;
 if(T<festival&&T>=next){let z=152+160*random();fire(add(add(add(eye,F,z),U,z*(.02+.27*random())),R,z*(random()-.5)*Math.min(1.15,1.55*W/H)),z*(.103+.13*random()));next=T+.166+.27*random()}
 for(let item of lanterns){
 let [x,y,z,s,t,ph]=item,life=t<0?T:T-t;
 if(t<0)y=6+(y+life*(.8+sin(ph)*.37))%175;else {y+=life*(.91+.26*cos(ph));if(life>120)continue}
 x+=s*(2.6*sin(.53*life+ph)-2.6*sin(ph));z+=.21*life*(t<0?0:1)+s*sin(.74*life);
 let d=dot([x-eye[0],y-eye[1],z-eye[2]],F);if(d<=0)continue;
 let k=.77+.22*sin(T*4+ph),f=clamp(390/d,.23,1)*k*(t<0?clamp((d-14)/54,0,1)*(.32+.68*clamp((eye[1]-8)/18,0,1)):1);
 point(x,y,z,1.52*f,.45*f,.086*f,s*1170);point(x,y,z,.153*f,.039*f,.005,s*4850);
 if(d<s*295){
 for(let j=0;j<10;j++)for(let i=0;i<14;i++){
 let h=j/9,r=s*(.57+.14*sin(h*2.6)),a=i*PI/7;
 point(x+r*cos(a),y+s*(1.84*h-.4),z+r*sin(a),f*.59,(j===0?.42:.097)*f,.008,s*258)
 }}
 }
 for(let n=shells.length-1;n>=0;n--){
 let {q:[x,y,z],s,t,v,style}=shells[n],age=T-t;
 if(age>2.45){shells.splice(n,1);continue}
 if(age<0){for(let j=0;j<27;j++){let a=age-j*.006;point(x+sin(a*11)*s*.014,y+a*s*3,z,1-j/28,.64-j/45,.32,s*.15)}continue}
 point(x,y,z,.58*Math.exp(-age*7),.22*Math.exp(-age*7),.08*Math.exp(-age*7),s*1.85);
 for(let [vx,vy,vz,life,ph,c] of v){
 if(age>life)continue;
 let lum=Math.min(1,(life-age)*1.65)*(.73+.27*sin(ph+age*24));
 let count=Q<.4?8:21;
 for(let j=0;j<count;j++){
 let trail=j/count,A=age-(style===1?.64:.38)*trail*(.76+.25*cos(ph)),b=Math.max(0,A);
 if(A<0)break;
 let stretch=1.17*(1-Math.exp(-b*1.75)),bright=lum*(1-trail)**1.6*(j===0?3.7:1.47),l=trail*.86;
 point(x+s*(vx*stretch+.024*b*b),y+s*(vy*stretch-(style===1?.252:.139)*b*b),z+s*vz*stretch,bright*(c[0]*(1-l)+l),bright*(c[1]*(1-l)+.64*l),bright*(c[2]*(1-l)+.26*l),s*(j===0?.257:.186))
 }}}
 gl.bindBuffer(gl.ARRAY_BUFFER,fxVBO);gl.bufferData(gl.ARRAY_BUFFER,fx.subarray(0,fxn),gl.DYNAMIC_DRAW)
}

function camera(t){
 let s=clamp(t*24,0,1199),i=Math.floor(s),k=s-i;
 if(i===179||i===731||i>=1199)k=0;
 let get=j=>track[i*10+j]*(1-k)+track[(i+(k>0?1:0))*10+j]*k;
 eye=[get(0),get(1),get(2)];yaw=atan2(get(3),get(5));pitch=asin(clamp(get(4),-1,1));
 roll=-asin(clamp(get(6)*cos(yaw)-get(8)*sin(yaw),-1,1));lens=get(9)/360;
 ship=clamp(t-18.88,-3.6,5.3);shipTime=T;shipPhase=asin(ship/5.5)
}
function select(i){
 curr=i;document.querySelectorAll('nav button').forEach((v,j)=>{
 v.classList.toggle('on',i===j);
 if(i===j&&v.parentElement.scrollWidth>v.parentElement.clientWidth)v.parentElement.scrollLeft=v.offsetLeft-(v.parentElement.clientWidth-v.clientWidth)/2
 })
}
function stopTour(){
 touring=false;$('tour').classList.remove('on');$('tour').querySelector('span').textContent='观影';$('clock').textContent='';$('progress').style.width='0'
}
function renderBasis(){F=[sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)];R=[cos(yaw),0,-sin(yaw)];U=cross(F,R)}
function song(enable){
 if(enable){
 try{
 if(!ctx){ctx=new AudioContext();analyser=ctx.createAnalyser();analyser.fftSize=256;freq=new Uint8Array(analyser.frequencyBinCount);let src=ctx.createMediaElementSource(player);src.connect(analyser);analyser.connect(ctx.destination)}
 ctx.resume();player.play().catch(()=>song(false))
 }catch(err){player.play().catch(()=>song(false))}
 }else player.pause();
 music=enable;$('music').classList.toggle('on',enable)
}
function fireHere(x,y,force){
 const u=(x/innerWidth-.5)*2*W/H/focal,v=(.5-y/innerHeight)*2/focal;
 if(force||y<innerHeight*.52){let d=eye[1]<16?36:181;let q=add(add(add(eye,F,d),R,d*u),U,d*v);q[1]=Math.max(q[1],eye[1]+.055*d);fire(q,d*.144,-.4)}
 else {let q=add(add(add(eye,F,4),R,u*4),U,v*4);q[1]=Math.max(.63,q[1]);lamp(q)}
}
