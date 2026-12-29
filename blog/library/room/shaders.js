/* shaders.js: how light falls on things in the 3D library.

   The hollow is that of the still pictures: the view never changes, so the colour of the wood can be looked up pixel by pixel.
   Blender has taken those pictures apart (soft light, direct sun or moon, colour of the wood and the way it faces), and here
   they are put together again with the shadows, the soft shade, the glow and the mirror images of everything that moves.
   Books and objects are lit live: straight from the forest by a formula, from the walls around by a grid of probes (or a
   light map, for books that stand in their row), sun or moon with shadows, the lamps inside the objects at night.
   Everything that differs between day and night comes in from room.js; uNight is 0 or 1, never in between.
   At night the glowing globe, dove and figurine throw no shadows, as in the pictures.
   Units: metres, x to the right, y into the tree, z up; the light has the same units as in Blender. */

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2DShadow; precision highp sampler2DArray; precision highp samplerCube;
`;

export const VERTEX = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aUV; layout(location=3) in vec2 aUV2; layout(location=4) in vec2 aLM; layout(location=5) in vec4 aM;
uniform mat4 uVP, uM; invariant gl_Position;
out vec3 vP, vN, vL; centroid out vec2 vUV, vUV2, vLM; out vec2 vStep; out vec4 vM;
void main(){ vec4 w=uM*vec4(aP,1.); vP=w.xyz; vL=aP; vN=mat3(uM)*aN; vUV=vStep=aUV; vUV2=aUV2; vLM=aLM; vM=aM; gl_Position=uVP*w; }`;

/* depth only: seen from the sun, for the shadows, and from the eye, to find out what is hidden. The sand is the inside of the glass pressed down to its level in either bulb, hollow or heaped */
export const SHADOW_VERTEX = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP;
uniform mat4 uVP, uM; uniform vec3 uPress; uniform vec4 uSand; invariant gl_Position;
void main(){ vec3 p=aP; if(dot(uPress,uPress)>0.){ vec2 k=p.z>0.?uSand.xy:uSand.zw; float r=length(p.xy); if(k.x<-.5) p=vec3(0.); else p-=uPress*max(0.,dot(p,uPress)-k.x+(k.y>0.?k.y*sqrt(r*r+9e-6):k.y*min(r,.017))); } gl_Position=uVP*(uM*vec4(p,1.)); }`;
export const SHADOW_FRAGMENT = `#version 300 es
precision mediump float; void main(){}`;

const LIGHT = `
in vec3 vP, vN, vL; centroid in vec2 vUV, vUV2, vLM; in vec2 vStep; in vec4 vM;          // centroid: at an edge, look up inside the shape, not beyond it
out vec4 oC;
uniform vec3 uEye, uSun, uSunLight; uniform float uNight;       // eye, direction and light of the sun or the moon
uniform vec3 uSky[5], uTone; uniform vec4 uRim; uniform float uLip;       // brightness of the forest, see sky(), and its colour now | rim of the hollow: half width, ground, ceiling, how far in front; the edges of the shelves
uniform float uLight, uMirror;             // scale of the light maps, of the reflections
uniform vec4 uLeafX, uLeafY;               // where a point is on the picture of the shade of the leaves
uniform vec3 uRoom0, uRoom1, uProbeAt;     // where reflections end: the back of the hollow, and far away in front; the place they were taken from
uniform vec4 uCase;                        // half width, inner height, board thickness, number of shelves
uniform vec3 uFloors;
uniform sampler2D uLM, uLeaves, uGlow, uShare; uniform float uRows;       // light of the books, shade of the leaves, second-hand light of the lamps, share of the forest in the soft light
uniform sampler2DShadow uShadow, uShadowG, uShadowW; uniform mat4 uSunVP; uniform vec2 uSoft;      // seen from the sun: things that can move, those that glow at night, wood
uniform samplerCube uEnv; uniform sampler3D uProbe; uniform vec4 uProbeX, uProbeZ;
uniform vec4 uLampP[7], uLampC[7], uLampG[7]; uniform int uLamps;        // place + size, light + owner, how bright it looks in a reflection + watts
uniform float uSelf, uDark;                                                // this object throws no soft shade on itself (0 globe, 1 figurine, 2 hourglass, 3 dove, 9 the globe's block); its own lamps do not light it
uniform vec4 uFoot[4], uHems, uCard[32], uCardB[4], uCardY; uniform vec2 uCardQ[32];      // the objects, roughly: feet; 8 slices each (x0 x1 z0 z1 | half depth, how full); all slices together; distance y
uniform vec4 uBall, uBlock, uHour, uAxis;                                  // globe: middle, radius | its block: x y, top, half size | hourglass: middle, radius of the caps | axis, half the distance between them
uniform vec4 uRow[3];                                                      // rows of books: x from, x to, floor, height
const float PI=3.14159265;
vec3 sq(vec3 a){ return a*a; }
vec3 unit(vec3 a){ return a/max(length(a),1e-9); }
float sat(float x){ return clamp(x,0.,1.); }
float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
vec3 lin(vec3 c){ return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c)); }
vec4 packed(vec3 c,float wood){ c=max(c,0.); return vec4(c/(.25+c),wood); }        // squeezed much like the film does it later, so that the edges of bright things are smooth; alpha: 1 = woodwork, 0 = things that can move
float hash(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return (noise(p)*.5+noise(p*2.03+7.1)*.25+noise(p*4.1+3.7)*.125+noise(p*8.2+1.3)*.0625)/.9375; }
vec3 ramp3(float x,float a,vec3 A,float b,vec3 B){ return mix(A,B,sat((x-a)/(b-a))); }

/* which shelf: 0 top .. , -1 none. (the hollow is carved: its walls, ceiling and floor are not quite straight) */
int cell(vec3 p){ if(abs(p.x)>uCase.x+.04||p.z>uFloors[0]+uCase.y+.05) return -1; for(int i=0;i<int(uCase.w);i++) if(p.z>uFloors[i]-uCase.z*.5||(i==int(uCase.w)-1&&p.z>uFloors[i]-.05)) return i; return -1; }

/* sun and moon come through the leaves */
float leaves(vec3 p){ return texture(uLeaves,vec2(dot(vec4(p,1.),uLeafX),dot(vec4(p,1.),uLeafY))).r; }
const vec2 DISC[12]=vec2[12](vec2(-.326,-.406),vec2(-.840,-.074),vec2(-.696,.457),vec2(-.203,.621),vec2(.962,-.195),vec2(.473,-.480),vec2(.519,.767),vec2(.185,-.893),vec2(.507,.064),vec2(.896,.412),vec2(-.322,-.933),vec2(-.792,-.598));
float shade(sampler2DShadow m,vec3 p){
  vec3 q=(uSunVP*vec4(p,1.)).xyz*.5+.5; vec2 e=min(q.xy,1.-q.xy); if(min(e.x,e.y)<.004||q.z>1.) return 1.;
  float s=0.; for(int i=0;i<12;i++) s+=textureLod(m,vec3(q.xy+DISC[i]*uSoft,q.z),0.); return s/12.;
}
float shades(vec3 p){ float s=shade(uShadow,p); if(uNight<1.&&s>.001) s*=mix(shade(uShadowG,p),1.,uNight); return s; }       // shadows of everything that moves
float own=1.;        // the shadows that figurine and dove throw on themselves, see F.paint
/* sun or moon on something that moves. It is in the shadow map itself, so look a little above its surface, more so where the light grazes it */
vec3 sunAt(vec3 p,vec3 n){ float w=leaves(p); if(w<=.001) return vec3(0); w*=shade(uShadowW,p); if(w<=.001) return vec3(0); float c=dot(n,uSun); return uSunLight*w*min(own,shades(p+n*(.0005+.0027*sqrt(max(0.,1.-c*c)))-uSun*.0005)); }

/* how bright the forest is in the direction d: dark below, brighter and brighter upwards, most of all on the right (window.py) */
vec3 sky(vec3 d){ float u=max(d.z,0.), q=u*u; return max(uSky[0]+uSky[1]*q+uSky[2]*q*q+d.x*u*(uSky[3]+uSky[4]*q),0.); }
/* what of it can be seen from p: a rectangle, cut out by the rim of the hollow, by the shelves and by the books beside it.
   All in slopes, sideways (x, z) and upwards (y, w) per metre outwards */
vec4 pane(vec3 p){
  float a=1./max(p.y-uRim.w,1e-4), b=1./max(p.y-uLip,1e-4); vec2 l=(vec2(-uRim.x,uRim.y)-p.xz)*a, h=(vec2(uRim.x,uRim.z)-p.xz)*a; int c=0; for(int i=1;i<int(uCase.w);i++) if(p.z<uFloors[i-1]-uCase.z*.5) c=i; float z0=uFloors[c];
  if(c<int(uCase.w)-1) l.y=max(l.y,(z0-p.z)*b); if(c>0) h.y=min(h.y,(z0+uCase.y-p.z)*b);
  if(p.y>.035) for(int i=0;i<3;i++){ vec4 r=uRow[i]; if(r.w>0.&&abs(r.z-z0)<.05){ if(r.y<=p.x+.004) l.x=max(l.x,(r.y-p.x)/(p.y-.03)); if(r.x>=p.x-.004) h.x=min(h.x,(r.x-p.x)/(p.y-.03)); } }
  l=clamp(l,-40.,40.); h=clamp(h,-40.,40.); return vec4(l,max(h,l));
}
/* a rectangle in slopes: its middle on the sky, and how large it is there */
float patch_(vec2 x,vec2 y,out vec3 d){ vec2 a=atan(x); float m=(a.x+a.y)*.5, c=cos(m); vec2 t=y*c, b=t*inversesqrt(1.+t*t); float z=(b.x+b.y)*.5, q=sqrt(1.-z*z); d=vec3(sin(m)*q,-c*q,z); return max(a.y-a.x,0.)*max(b.y-b.x,0.); }
/* light from there on a surface: summed over 12 directions (agrees with Cycles to about 8 %, see window.py) */
vec3 seen(vec3 n,vec4 w){
  vec2 a=atan(w.xz); float da=(a.y-a.x)/3.; vec3 s=vec3(0); if(da<=0.) return s;
  for(int i=0;i<3;i++){ float m=a.x+da*(float(i)+.5), c=cos(m), k=sin(m); vec2 t=w.yw*c, b=t*inversesqrt(1.+t*t); float db=(b.y-b.x)*.25; for(int j=0;j<4;j++){ float z=b.x+db*(float(j)+.5), q=sqrt(1.-z*z); vec3 d=vec3(k*q,-c*q,z); s+=sky(d)*max(dot(n,d),0.)*db; } }
  return s*da/PI;
}
/* the share of that light which the objects keep away; all: how much it is */
uniform int uThings, uSlices, uStrips;       // 4, 8 and 6: numbers the compiler does not know, or else it writes these loops out and takes a minute
float hides(vec2 x,vec2 y,vec3 n){ vec3 d; float a=patch_(x,y,d); return a>0.?a*lum(sky(d))*max(dot(n,d),0.):0.; }
float blocked(vec3 p,vec3 n,vec4 w,float all){
  if(all<=1e-4) return 0.; float s=0., glow=1.-uNight;
  if(uSelf!=0.&&glow>0.){       // the ball: cut into 6 strips, each as wide as the line of sight stays inside
    vec3 c=uBall.xyz-p; float t=-c.y, R=uBall.w, k=dot(c,c)-R*R, d2=t*t+c.z*c.z-R*R;
    if(t>-R*.5&&k>1e-5){ float v0=w.y, v1=w.w; if(d2>0.){ float q=sqrt(d2), a=t*q+c.z*R, b=t*q-c.z*R; if(a>0.) v0=max(v0,(c.z*q-t*R)/a); if(b>0.) v1=min(v1,(c.z*q+t*R)/b); }
      if(v1>v0){ float dv=(v1-v0)/6., A=min(c.x*c.x-k,-1e-5); for(int i=0;i<uStrips;i++){ float v=v0+(float(i)+.5)*dv, m=t+c.z*v, D=c.x*c.x*m*m-A*(m*m-k*(1.+v*v)); if(D<=0.) continue; float q=sqrt(D); s+=hides(vec2(max((-c.x*m+q)/A,w.x),min((-c.x*m-q)/A,w.z)),vec2(v-.5*dv,v+.5*dv),n); } } } }
  for(int o=0;o<uThings;o++){ float f=o==1||o==3?glow:1., t=p.y-uCardY[o]; if(f<=0.||float(o)==uSelf||(o==0&&uSelf==9.)) continue; vec4 b=uCardB[o]; int m=o==0?1:uSlices;
    vec2 e=vec2(max(t-.12,.004),t+.12); if(e.y<.004||max((b.y-p.x)/e.x,(b.y-p.x)/e.y)<w.x||min((b.x-p.x)/e.x,(b.x-p.x)/e.y)>w.z) continue;
    for(int i=o*8;i<o*8+m;i++){ vec4 k=uCard[i]; vec2 q=uCardQ[i]; float t1=max(t-q.x,.003), t2=t+q.x, tm=max(t,.003); if(t2<=.003||q.y<=0.) continue; vec4 a=k-p.xxzz;
      vec2 x=vec2(max(min(a.x/t1,a.x/t2),w.x),min(max(a.y/t1,a.y/t2),w.z)), y=vec2(max(a.z/tm,w.y),min(a.w/tm,w.w)); if(x.y>x.x&&y.y>y.x) s+=hides(x,y,n)*q.y*f*smoothstep(.003,.06,t2); } }
  return sat(s/(all*PI));
}

/* light of the baked grid on something that can move */
vec3 probe(sampler3D s,vec3 p,vec3 n){
  float f=0.; for(int i=1;i<int(uCase.w);i++) if(p.z<uFloors[i-1]-uCase.z*.5) f=float(i);
  float zf=uFloors[int(f)]; vec3 N=vec3(textureSize(s,0)); float nz=uProbeZ.z;
  float u=(clamp((p.x-uProbeX.x)/(uProbeX.y-uProbeX.x),0.,1.)*(N.x-1.)+.5)/N.x, v=(clamp((p.y-uProbeX.z)/(uProbeX.w-uProbeX.z),0.,1.)*(N.y-1.)+.5)/N.y, h=clamp((p.z-zf-uProbeZ.x)/(uProbeZ.y-uProbeZ.x),0.,1.)*(nz-1.)+.5;
  vec3 n2=n*n, r=vec3(0); for(int a=0;a<3;a++){ float d=float(2*a)+(n[a]>0.?1.:0.); r+=n2[a]*textureLod(s,vec3(u,v,((f*6.+d)*nz+h)/N.z),0.).rgb; }
  return r;
}
/* how much of the walls around the ball hides (by night it glows itself) */
float ball(vec3 p,vec3 n){ vec3 d=uBall.xyz-p; float r2=dot(d,d), k=min(uBall.w*uBall.w/r2,1.); return uSelf==0.?0.:k*sat((dot(n,d)/sqrt(r2)+k*.5)/(1.+k*.5))*(1.-uNight); }
/* soft light on something that moves: straight from the forest, and what the walls send back */
vec3 around(vec3 p,vec3 n){ vec4 w=pane(p); vec3 s=seen(n,w); float b=blocked(p,n,w,lum(s)); return s*uTone*(1.-b)+probe(uProbe,p,n)*(1.-.3*b)*(1.-.85*ball(p,n)); }
vec3 baked(vec2 uv){ uv.y*=uRows; return sq(texture(uLM,uv).rgb)*uLight; }

/* lamplight from the wood around, on things that move */
vec3 strayed(vec3 p){ vec3 o=vec3(0); if(uNight>0.) for(int i=0;i<uLamps;i++){ vec3 d=uLampP[i].xyz-p; o+=uLampC[i].rgb*vec3(.055,.011,.002)/(dot(d,d)+.05); } return o*uNight; }
float tight=0.;       // on a tight curve much of the forest shrinks into one pixel: as much is blurred
void curve(vec3 r){ tight=log2(max(length(fwidth(r))*110.,1.)); }
/* what a surface sees in its shine */
vec3 mirror(vec3 p,vec3 r,float rough){
  vec3 a=(uRoom1-p)/r, b=(uRoom0-p)/r, m=max(a,b); float t=min(m.x,min(m.y,m.z)); vec3 d=p+r*t-uProbeAt; float l=max(rough/.95*5.,min(tight,4.));
  return sq(textureLod(uEnv,d,l).rgb)*uMirror;
}
/* inside the hollow most of the forest is hidden */
float opening(vec3 p,vec3 r,float rough){
  int c=cell(p); if(p.y<=-.04||c<0) return 1.;
  if(r.y>-.02){ float t=(uRoom1.y-p.y)/max(r.y,.02); vec3 q=p+r*t; float z0=uFloors[c]; return mix(.35,1.,smoothstep(-.02,.02,uCase.x-abs(q.x))*smoothstep(-.02,.02,q.z-z0)*smoothstep(-.02,.02,z0+uCase.y-q.z)); }      // the back of the hollow
  float t=(p.y+.045)/-r.y; vec3 q=p+r*t; float w=.012+t*rough*.7, z0=uFloors[c];
  float v=smoothstep(-w,w,q.x+uCase.x)*smoothstep(-w,w,uCase.x-q.x)*smoothstep(-w,w,q.z-z0)*smoothstep(-w,w,z0+uCase.y-q.z); return mix(.16,1.,v);
}
#ifdef PICTURE
/* a ray that goes on into the shelf: the globe and the outlines of the other things. What it meets there is looked up in the last frame.
   wide = how far the rays spread per metre; end = where the ray would end in the empty shelf; side = brightness of the things as seen from here;
   left = the share of the light that comes from the wall behind them, see wall() */
uniform sampler2D uPic; uniform vec4 uScreen; uniform mat4 uVP;            // the last frame, small: left everything, right only the woodwork; screen size, pixels per metre of uPic and of the wood layers
vec2 onScreen(vec3 q){ vec4 c=uVP*vec4(q,1.); return c.xy/c.w*.5+.5; }
vec3 pic(vec3 q,float size){ vec2 s=clamp(onScreen(q),.004,.996); s.x*=.5; return textureLod(uPic,s,log2(max(size*uScreen.z,1.))).rgb; }
vec3 wall(vec3 q,float size){          // where something stands in front of the woodwork: the nearest woodwork beside it
  vec2 s=clamp(onScreen(q),.004,.996); s.x=s.x*.5+.5; float l=log2(max(size*uScreen.z,1.)); vec4 c=textureLod(uPic,s,l); if(c.a<.9) c+=(1.-c.a)*textureLod(uPic,s,max(l+1.5,2.5)); if(c.a<.9) c+=(1.-c.a)*textureLod(uPic,s,max(l+3.,4.)); return c.rgb/max(c.a,.02); }
float overlap(float q,float w,float e,float a,float b){ return clamp((min(q+w+e,b)-max(q-w-e,a))/(2.*w),0.,1.); }        // e: how far the ray moves sideways (or up) while it passes through the thing
vec3 ahead(vec3 p,vec3 r,float wide,float side,out vec3 end,out float dist,out float left){
  vec3 a=p.y<0.?p-r*(p.y/r.y):p; int c=cell(a); float t=(uRoom1.y-p.y)/r.y;
  if(c<0) t=max(-p.y/r.y,.002); else { float z0=uFloors[c]; vec2 far=vec2(((r.x>0.?uCase.x:-uCase.x)-p.x)/(abs(r.x)<1e-4?1e-4:r.x),(r.z>0.?z0+uCase.y-p.z:z0-p.z)/(abs(r.z)<1e-4?1e-4:r.z)); if(far.x>0.) t=min(t,far.x); if(far.y>.002) t=min(t,far.y); }
  end=p+r*t; dist=t; vec3 o=vec3(0); float dim=1.; left=1.; if(c>=0){ float lo=uFloors[c], hi=lo+uCase.y, k=1.-end.y/uEye.y, w=.002+wide*t*.7; if(hi<uEye.z){ if(end.z>hi-.004) dim=.35; end.z=min(end.z,uEye.z+(hi-uEye.z)*k-w); } if(lo>uEye.z) end.z=max(end.z,uEye.z+(lo-uEye.z)*k+w); }        // what the front edge of a board hides from the eye (its underside, its top, the wall next to it): the nearest place that can be seen, for undersides darker
  if(uSelf!=0.){ vec3 m=uBall.xyz-p; float b=dot(m,r), d=length(m-r*b), w=wide*b+.001; if(b>0.&&d<uBall.w+w){ float k=smoothstep(w,-w,d-uBall.w); float h=sqrt(max(uBall.w*uBall.w-d*d,0.)); o+=k*side*pic(p+r*(b-h),w)*mix(1.,mix(.40,1.,h/uBall.w),uNight); left-=k; } }        // seen at a flat angle the ball glows less
  for(int i=0;i<4;i++){ float ti=(uCardY[i]-p.y)/r.y; if(float(i)==uSelf||(i==0&&uSelf==9.)||ti<=.004||left<.02) continue; vec3 q=p+r*ti; float w=wide*ti+.002, k=0.; vec4 b=uCardB[i]; if(q.x<b.x-w||q.x>b.y+w||q.z<b.z-w||q.z>b.w+w) continue;
    for(int j=i*8;j<i*8+(i==0?1:8);j++){ vec4 s=uCard[j]; vec2 e=i==0?vec2(0):abs(r.xz/r.y)*uCardQ[j].x; k+=overlap(q.x,w,e.x,s.x,s.y)*overlap(q.z,w,e.y,s.z,s.w)*uCardQ[j].y; }
    k=min(k,1.)*left; o+=k*side*pic(q,w)*(i==0?1.:1.-uNight*.9*smoothstep(.003,.0005,q.z-b.z+abs(r.z/r.y)*uFoot[i].w)); left-=k; }        // the lowest rim of a thing that glows is dark
  left*=dim; return o;
}
#endif
/* what is mirrored in the surface itself (o) and in its varnish (top): rough ones mirror three spots, and seen at a flat angle these lie further away
   from the surface. All in one loop: written out twice it takes twice as long to compile. simple: one spot is enough */
struct Mirror{ vec3 r; float rough; };
void shine(vec3 p,vec3 g,float nv,Mirror a,bool simple,Mirror b,bool varnish,out vec3 o,out vec3 top){
  o=vec3(0); top=vec3(0);
#ifdef PICTURE
  int n=a.rough>.12&&!simple?3:1, m=varnish?(b.rough>.12?3:1):0;
  for(int i=0;i<n+m;i++){ bool v=i>=n; int j=v?i-n:i; Mirror q=b; if(!v) q=a; float w=q.rough*q.rough; vec3 d=j==0?q.r:normalize(q.r+g*w*(1.-nv)*(j==1?1.6:6.5)); float k=smoothstep(.02,.16,d.y); vec3 e=vec3(0);
    if(k<1.) e+=(1.-k)*mirror(p,d,q.rough)*opening(p,d,q.rough); if(k>0.){ vec3 end; float t, left; vec3 a=ahead(p,d,.010+w*1.25,1.,end,t,left); e+=k*(a+left*wall(end,(.010+w*1.25)*t)); } e*=(v?m:n)==1?1.:j==0?.45:j==1?.38:.17; if(v) top+=e; else o+=e; }
#else
  o=mirror(p,a.r,a.rough)*opening(p,a.r,a.rough); if(varnish) top=mirror(p,b.r,b.rough)*opening(p,b.r,b.rough); vec3 w=strayed(p); o+=w*smoothstep(0.,.3,a.r.y); top+=w*smoothstep(0.,.3,b.r.y);        // a book has no texture left for the picture of the shelf: at night just a warm shine of the wood
#endif
}
/* the share of the light a surface mirrors (GGX; fitted to exact sums, agrees to about 2 %), with what bounces more than once, as in Blender */
vec3 split(vec3 f0,float r,float m){ float e=1.-r*r*r*(4.4713-(5.0196+.3498*m)*m+r*(-9.7589+(17.5904-3.2117*m)*m+r*(5.4757-(11.6399-3.1178*m)*m))), b=pow(max(1.-m,1e-4),5.3521-(7.1893-4.6451*r)*r)*exp2(-r*(.7547+(10.9654-6.9885*r)*r+1.5199*m)); return (f0*(e-b)+b)*(1.+f0*(1.-e)/max(e,.1)); }
float ggx(float nh,float a){ float a2=a*a, d=nh*nh*(a2-1.)+1.; return a2/(PI*d*d); }
float gleam(vec3 n,vec3 v,vec3 l,float rough){ vec3 h=normalize(v+l); float a=max(rough*rough,.004), nl=sat(dot(n,l)), nv=sat(dot(n,v))+1e-3; float k=a*.5; return min(ggx(sat(dot(n,h)),a)/(4.*mix(nl,1.,k)*mix(nv,1.,k)),60.)*nl; }

float flat5(vec3 v,vec3 l){ return pow(1.-sat(dot(v,normalize(v+l))),5.); }       // mirrors reflect more the flatter the light comes in
float lobe(float rough,vec3 v,vec3 l){ float a=max(rough*rough,.004); return 38.*a*a*max(dot(v,normalize(v+l)),.05); }       // the part of the sky that a surface of this roughness mirrors
/* where a thing touches the shelf: soft light hardly gets there. The globe's block has feet 5 mm high: light gets in from the side, and further under it is black.
   At night figurine and dove shine themselves; footLamp: what is left of the light of the lamps right at their feet */
float footLamp=1.;
float under(vec3 p,vec3 n){       // uFoot = x, y, floor z, half size (minus = round) | uHems: the figurine stands on the hems of two dresses, two circles: their middles
  float o=1.; footLamp=1.; if(n.z<.7) return 1.;
  for(int i=0;i<4;i++){ vec4 f=uFoot[i]; float h=f.z-p.z; if(h<-.002||h>.05||f.w==0.) continue; h=max(h-.006,0.); vec2 d=p.xy-f.xy; float s;
    if(i==1) s=min(length(d-uHems.xy)-.0330,length(d-uHems.zw)-.0305); else if(f.w<0.) s=length(d)+f.w; else { float a=.4189; d=mat2(cos(a),-sin(a),sin(a),cos(a))*d; vec2 q=abs(d)-f.w; s=length(max(q,0.))+min(max(q.x,q.y),0.); }
    vec4 k=i==0?vec4(.25,.007,.20,.04):vec4(.75,.004,.04,.04); float a=max(s,0.), air=exp(-h*60.); bool lit=i==1||i==3;        // k: how dark, over how many metres, twice; fitted to the pictures (compare.py)
    o*=1.-(k.x*exp(-a/(k.y+h))+k.z*exp(-a/k.w))*air*(lit?1.-.5*uNight:1.); if(i==0) o*=exp(min(s,0.)/.006); if(lit) footLamp*=(1.-.9*exp(-a/(.006+h))*air)*(i==3?1.-.5*exp(-a/.05)*air:1.); }
  return o;
}
/* do the rows of books leave the way to a lamp free? z0: floor of its shelf */
float pastBooks(vec3 p,vec3 l,float rad,float z0){
  float v=1.; for(int i=0;i<3;i++){ vec4 r=uRow[i]; if(r.w<=0.||abs(r.z-z0)>.05) continue; float e=l.x>r.y?r.y:r.x, d=abs(p.x-e); if((p.x-e)*(l.x-e)>=0.) continue; float t=(e-l.x)/(p.x-l.x); vec3 q=mix(l,p,t); float w=.006+rad*(1.-t)*.6, o=max(smoothstep(-w,w,q.z-z0-r.w),smoothstep(-w,w,q.y-.205));
#ifdef PICTURE
    if(d>=.007) v*=max(o,smoothstep(w*1.6,-w*1.6,q.y-.028));        // (light also passes in front of the books)
#else
    float plate=smoothstep(w,-w,q.z-z0-.232)*smoothstep(-.005,.005,q.y-.031)*smoothstep(w,-w,q.y-.161);        // a row ends with a bookend; what lies behind the outermost book is hidden by it as well. A book that is tipped out comes into the light little by little
    v*=(1.-plate)*(1.-smoothstep(.007,.013,d)*(1.-max(o,smoothstep(.005,-.005,q.y-.042))));
#endif
  } return v;
}
const vec2 POST[3]=vec2[3](vec2(-.0310,-.0321),vec2(.0433,-.0108),vec2(-.0123,.0429));        // of the hourglass, from its middle (objects.py)
/* glow of the objects at night: boards, rows of books, the globe's block and the caps of the hourglass stand in its way */
float lampSeen(vec3 p,vec3 l,float rad,float owner){
  const float LIP=-.03; bool li=l.y>LIP, pi=p.y>LIP; int c=cell(li?l:p); float v=1.;        // LIP: where the shelves end in front. Their edges are round: what turns away from the lamp there gets dark by itself
  if(owner==2.){ vec3 a=p-uHour.xyz, b=l-uHour.xyz; float h=dot(a,uAxis.xyz); if(abs(h)>uAxis.w+.0025){ float e=h>0.?uAxis.w:-uAxis.w, g=dot(b,uAxis.xyz), t=(e-g)/(h-g), w=.003+rad*(1.-t); v=smoothstep(-w,w,length(mix(b,a,t)-uAxis.xyz*e)-uHour.w); }
    vec2 to=a.xy-b.xy; float far=max(length(to),1e-4); to/=far; for(int i=0;i<3;i++){ vec2 k=POST[i]*vec2(uAxis.z>0.?1.:-1.,1.)-b.xy; float along=dot(k,to); if(along>0.&&along<far) v*=1.-.45*smoothstep(.021,.006,length(k-to*along)); } }       // its three posts
  if(owner!=2.&&uSelf!=2.){ vec2 a=l.xy-uHour.xy, b=p.xy-l.xy; float t=clamp(-dot(a,b)/dot(b,b),0.,1.), w=.004+rad*(1.-t)*.7, z=mix(l.z,p.z,t)-uHour.z; v*=1.-.6*smoothstep(w,-w,length(a+b*t)-.036)*smoothstep(w,-w,abs(z)-uAxis.w-.012); }       // the hourglass stands in the way of the other lamps
  if(uSelf!=9.&&p.z<uBlock.z-.0005&&p.z>uBlock.z-.06&&l.z>uBlock.z){ float t=(uBlock.z-p.z)/(l.z-p.z), a=.4189, w=.002+rad*t; vec2 q=mix(p.xy,l.xy,t)-uBlock.xy; q=abs(mat2(cos(a),-sin(a),sin(a),cos(a))*q)-uBlock.w; v*=smoothstep(-w,w,length(max(q,0.))+min(max(q.x,q.y),0.)); }
  if(v<=0.||(!li&&!pi)) return v;
  if(li&&pi) return cell(p)!=c?0.:v*pastBooks(p,l,rad,uFloors[c]);
  float t=(l.y-LIP)/(l.y-p.y); vec3 q=mix(l,p,t); if(c<0) return 0.; float w=.008+rad*(li?1.-t:t)*.9, z0=uFloors[c];
  if(li) v*=pastBooks(p,l,rad,z0);
  return v*smoothstep(-w,w,q.x+uCase.x+.03)*smoothstep(-w,w,uCase.x+.03-q.x)*smoothstep(-w,w,q.z-z0+.02)*smoothstep(-w,w,z0+uCase.y+.03-q.z);
}
/* a lamp is a disc that faces the surface, as in Cycles: close by it no longer grows with 1/distance2, and it sets softly behind the horizon.
   In the still pictures part of the light of figurine and dove is missing: Cycles gets it half from rays aimed at the lamp, which pass the body
   around it, and half from random rays, which do not. LOST is a fit to that, by direction: it gives the look of the pictures (library_source/README.md, The light).
   spec, spec2: the glowing things mirrored in the surface and in its varnish */
const vec3 LOST[4]=vec3[4](vec3(0),vec3(.07,.30,0.),vec3(1),vec3(.15,.38,.15)); const vec4 OWN=vec4(1,.75,1.05,.75), SKIN=vec4(-.01,.10,.36,.17);        // on the thing itself; light of the glowing surface on top of its lamps
void lamps(vec3 p,vec3 n,vec3 v,vec3 f0,float rough,float rough2,out vec3 diff,out vec3 spec,out vec3 spec2){
  diff=vec3(0); spec=vec3(0); spec2=vec3(0); if(uNight<=0.) return; vec3 rd=reflect(-v,n); float all=213.; for(int i=0;i<uLamps;i++){ vec3 d=uLampP[i].xyz-p; float r2=dot(d,d); all+=2.915*uLampG[i].w*max(dot(n,d),0.)/(r2*sqrt(r2)); }
  for(int i=0;i<uLamps;i++){ vec4 L=uLampP[i], C=uLampC[i]; if(C.w==uDark) continue; vec3 d=L.xyz-p; float r2=dot(d,d), r=sqrt(r2), c=dot(n,d)/r, z=sqrt(max(1.-c*c,1e-4)), a=c*r/(L.w*z), nl=a>=1.?c:a<=-1.?0.:L.w*z/r*pow((a+1.)*.5,2.24); if(nl<=0.) continue;
    float s=lampSeen(p,L.xyz,L.w,C.w); if(s<=0.) continue; float x=L.w*L.w*all/max(uLampG[i].w,1e-5), k0=C.w==uSelf?OWN[int(C.w)]:max(0.,1.-dot(LOST[int(C.w)],d*d)/r2*(1.-1./(1.+x*x)))+SKIN[int(C.w)]; diff+=C.rgb*s*k0*nl/(r2+L.w*L.w); if(rough<=0.||(C.w==uSelf&&uSelf!=2.)) continue;
    float R=C.w==2.&&uSelf==2.?.027:L.w; vec3 k=rd*dot(d,rd)-d, l=normalize(d+k*sat(R/max(length(k),1e-5))), e=uLampG[i].rgb*s/(L.w*L.w); float big=PI*R*R/r2, x1=min(big,lobe(rough,v,l))*gleam(n,v,l,rough), fr=flat5(v,l); spec+=e*x1/(1.+x1)*(f0+(1.-f0)*fr);        // small lamp: grows with its size; large one: its mirror image, never brighter than the lamp itself
    if(rough2>0.){ float x2=min(big,lobe(rough2,v,l))*gleam(n,v,l,rough2); spec2+=e*x2/(1.+x2)*(.04+.96*fr); } }
  diff*=uNight; spec*=uNight; spec2*=uNight;
}

/* everything together. amb = soft light arriving, ao = how open the place is */
float sunny=1., thin=0.;        // sunny = 0: no direct sun here. thin: 1 = a narrow wall that is seen from the side: gets the average light of its surroundings
vec3 outer=vec3(0);             // which way the varnish faces, if not like the surface
float bright=0.;                // how much of the window a place sees that is hidden from most of the room: it is mirrored there all the same
struct Stuff{ vec3 c; float rough, metal, coat, coatRough, spec; };
vec3 finish(Stuff s,vec3 p,vec3 n,vec3 g,vec3 v,vec3 amb,float ao){
  vec3 cn=outer==vec3(0)?g:outer;
  float nv=sat(dot(n,v)); nv=min(1.,nv+.5*fwidth(nv)); vec3 f0=mix(vec3(.08*s.spec),s.c,s.metal), r=reflect(-v,n); if(dot(r,g)<0.) r=normalize(r-g*dot(r,g)*1.02); curve(r);
  float nl=mix(sat(dot(n,-uSun))*smoothstep(-.02,.06,dot(g,-uSun)),.5,thin); vec3 sun=vec3(0); if(max(nl,dot(g,-uSun))>0.) sun=sunAt(p,g)*sunny; vec3 ld,ls,l2; lamps(p,n,v,f0,s.rough,s.coat>0.?s.coatRough:0.,ld,ls,l2); float fs=flat5(v,-uSun);
  float cf=s.coat*(.04+.96*pow(1.-nv,5.)); vec3 kd=s.c*(1.-s.metal)*(1.-split(vec3(f0.g),s.rough,nv));
  vec3 o=kd*(amb+sun*nl+ld*ao);
  vec3 sp=split(f0,s.rough,nv), m1, m2; shine(p,g,nv,Mirror(r,s.rough),s.coat>0.&&s.metal<.5,Mirror(reflect(-v,cn),s.coatRough),s.coat>0.,m1,m2); o+=m1*sp*max(ao,bright)+sun*gleam(n,v,-uSun,s.rough)*PI*(f0+(1.-f0)*fs)+ls;
  if(s.coat>0.) o=o*(1.-cf)+m2*split(vec3(.04),s.coatRough,sat(dot(cn,v)))*s.coat*max(ao,bright)+(sun*gleam(cn,v,-uSun,max(s.coatRough,.07))*PI*(.04+.96*fs)+l2)*s.coat;
  return o;
}
/* fine bumps far away glitter; make them rougher instead */
float calmer(vec3 n,float rough){ vec3 a=dFdx(n), b=dFdy(n); float r=rough*rough; return sqrt(sqrt(sat(r*r+min(.9*(dot(a,a)+dot(b,b)),.34)))); }
/* bumps: turn a slope in texture space into a normal */
vec3 bent(vec3 n,vec3 p,vec2 uv,vec2 slope){
  vec3 dx=dFdx(p), dy=dFdy(p); vec2 ux=dFdx(uv), uy=dFdy(uv); vec3 a=cross(dy,n), b=cross(n,dx); vec3 t=a*ux.x+b*uy.x, q=a*ux.y+b*uy.y; float m=max(dot(t,t),dot(q,q)); if(m<=1e-20) return n; float k=inversesqrt(m);
  return normalize(n+k*(t*slope.x+q*slope.y));
}
vec3 facing(float nv){ float f=1.-nv; vec3 a=vec3(1), b=vec3(.93,.90,.86), c=vec3(.60,.49,.39), d=vec3(.30,.19,.12), e=vec3(.13,.0715,.0364);
  return f<.30?mix(a,b,f/.30):f<.62?mix(b,c,(f-.30)/.32):f<.85?mix(c,d,(f-.62)/.23):mix(d,e,(f-.85)/.15); }
`;

/* scanned veneer; dark pores lie deeper, which gives the relief */
const WOOD = `
uniform sampler2D uTex; uniform vec3 uTint; uniform vec4 uWood; uniform vec4 uWood2;    // gamma, colour strength, rough from, rough to | coat, bump, scale, -
void wood(vec2 uv,vec3 p,vec3 n,out Stuff s,out vec3 nn){
  uv*=uWood2.z; vec2 t=vec2(uv.x,1.-uv.y); vec3 a=texture(uTex,t).rgb, c=pow(lin(a),vec3(uWood.x)); float m=max(c.r,max(c.g,c.b)); c=max(m-(m-c)*uWood.y,0.)*uTint;
  c*=mix(1.,.75+.5*noise(vec3(uv*2.2,1.7)),.8); float h=a.g, e=1./1400.;
  vec2 d=vec2(texture(uTex,t+vec2(e,0)).g-h,-(texture(uTex,t+vec2(0,e)).g-h)); nn=bent(n,p,uv,-d*uWood2.y*2.2);
  s=Stuff(c,mix(uWood.z,uWood.w,sat(.95-h*1.1)),0.,uWood2.x,.16,.45);
}`;

const F = {};
/* the hollow and the bookends: straight from the layers of the picture */
F.wood = `
uniform sampler2D uWoodD, uWoodS, uPaint, uFaces; uniform vec4 uView, uStill, uBlockAt; uniform vec2 uAt; uniform int uSpots;     // uAt: corner of the tile being drawn | uView: pixels -> picture | scales of the layers: soft light, sun, colour | where the wood is on uShare and uGlow
/* the layer with the sun knows no shadows, those are thrown live. This is the one of the books in their rows, on the wall behind them */
float rowShade(vec3 p){
  float v=1.; vec2 s=uSun.xz/uSun.y; for(int i=0;i<3;i++){ vec4 k=uRow[i]; if(k.w<=0.) continue; vec2 x=(p.x-k.xy)/(abs(s.x)<1e-3?1e-3:s.x); float u0=max(p.y-.205,min(x.x,x.y)), u1=min(min(p.y-.03,max(x.x,x.y)),(k.z+k.w-p.z)/max(-s.y,1e-3)); if(p.z>k.z-.02) v*=1.-smoothstep(-.004,.016,u1-u0); }
  return v;
}
vec3 calmLight(vec2 st,float l,float sunny){ return sq(textureLod(uWoodS,st,l).rgb)*uStill.y*sunny+sq(textureLod(uWoodD,st,l).rgb)*uStill.x; }
/* smooth wood mirrors a little what stands on it. The layers know the reflections of a shelf with books only, so just the difference is added.
   brass: at night the layers do not know what metal mirrors, not even the books beside it */
vec3 mirrored(vec3 p,vec3 r,float wide,vec3 lift,float side,float brass){
  r=normalize(r+lift); vec3 end; float t, free=1.; int c=cell(p);
  for(int i=0;i<3;i++){ vec4 k=uRow[i]; if(k.w<=0.||c<0||abs(k.z-uFloors[c])>.05) continue; bool in_row=p.x>k.x-(r.x>0.?.002:-.002)&&p.x<k.y+(r.x<0.?.002:-.002); if(in_row&&p.y>.02&&p.z<k.z+k.w) return vec3(0); float in_=in_row?(.03-p.y)/r.y:((r.x>0.?k.x:k.y)-p.x)/(abs(r.x)<1e-4?1e-4:r.x); vec3 q=p+r*in_; if(in_>0.&&q.y>.029&&q.y<.2&&q.z<k.z+k.w&&q.x>k.x-.001&&q.x<k.y+.001) return brass>0.?pic(q,wide*in_+.002)*brass:vec3(0);
    if(r.z<0.&&p.z>k.z+k.w){ float t=(k.z+k.w-p.z)/r.z, w=.012+wide*t*1.4; q=p+r*t; free=min(free,1.-smoothstep(-w,w,q.y-.029)*smoothstep(-w,w,.205-q.y)*smoothstep(-w,w,q.x-k.x)*smoothstep(-w,w,k.y-q.x)); if(free<.01) return vec3(0); } }      // a row of books, from the front or from above: that is in the layers
  float left, shown=1.; vec3 o=ahead(p,r,wide,side,end,t,left), calm=calmLight(onScreen(end)*uScreen.xy*uView.xy+uView.zw,log2(max(wide*t*uScreen.w,1.)),rowShade(end)), h=mix(uEye,end,(.03-uEye.y)/(end.y-uEye.y));
  for(int i=0;i<3;i++){ vec4 k=uRow[i]; if(k.w>0.&&h.z>k.z&&h.z<k.z+k.w) { float w=.02+wide*t*1.6; shown=min(shown,smoothstep(-w*.5,w,max(k.x-h.x,h.x-k.y))); } }        // the wall behind the books cannot be looked up: there only the things count
  return (o+left*wall(end,wide*t)*shown-calm*(1.-left*(1.-shown)))*free;
}
const vec3 BRASS=vec3(.66,.43,.18);       // the bookends: metal is black in the layer with the colours of the wood, that is how they are found. At night the lamps shine in them
const vec3 SPREAD[4]=vec3[4](vec3(.11,.03,.4),vec3(.15,.14,.3),vec3(.18,.30,.2),vec3(.24,.50,.1));        // mirrored in four spots: how wide, how far up, how much. uSpots = 4: a number the compiler does not know, or else it writes the loop out and takes much longer
void main(){
  vec3 g=unit(vN), v=normalize(uEye-vP); if(dot(g,v)<0.) g=-g; vec2 st=(gl_FragCoord.xy+uAt)*uView.xy+uView.zw;
  vec2 at=st*uBlockAt.xy+uBlockAt.zw; vec4 w=pane(vP); float sh=texture(uShare,at).r, b=blocked(vP,g,w,lum(seen(g,w))), un=under(vP,g), nv=sat(dot(g,v)), brass=0.;
  vec3 soft=sq(texture(uWoodD,st,-.5).rgb)*uStill.x, sun=sq(texture(uWoodS,st,-.5).rgb)*uStill.y;
  soft*=(1.-sh*b)*(1.-(1.-sh)*min(b*.3+ball(vP,g),.9))*un; if(sun.r>.0004) sun*=shades(vP); vec3 o=soft+sun;
  if(uNight>0.){ vec3 c=sq(texture(uPaint,st,-.5).rgb)*uStill.z, d, s, s2, n; brass=1.-smoothstep(.001,.004,c.r); n.xz=vec2(texture(uFaces,st*vec2(.5,1.)).r,texture(uFaces,st*vec2(.5,1.)+vec2(.5,0.)).r)*2.-1.; n.y=sqrt(max(1.-dot(n.xz,n.xz),0.))*(g.y>.2?1.:-1.); n=brass>.01||dot(n,g)<.3?g:normalize(n);
    float z1=uFloors[0]+uCase.y+.008, z0=uFloors[int(uCase.w)-1]-.008; vec2 q=abs(vP.xz-vec2(0.,(z1+z0)*.5))-vec2(uCase.x,(z1-z0)*.5)+.05; float bark=smoothstep(.014,.034,length(max(q,0.))+min(max(q.x,q.y),0.)-.05);        // on the bark there is no lamplight
    if(bark<1.) lamps(vP,n,v,vec3(.52,.62,.28),brass>.01?.34:0.,0.,d,s,s2); else d=s=vec3(0); d*=1.-bark; o+=c*(d*footLamp+texture(uGlow,at).rgb*mix(1.,un,.5))+brass*s; }
  vec3 r=reflect(-v,g); float fades=smoothstep(.08,.22,r.y)*smoothstep(-.03,.03,vP.y); if(fades>0.&&vP.y<.27){ float flat_=step(.5,g.z), side=mix(mix(.38,.36,uNight),1.,flat_); vec3 base=mix(vec3(split(vec3(.027),.55,nv).g),BRASS,brass);
    vec3 m=vec3(0); for(int i=0;i<uSpots;i++){ vec3 q=SPREAD[i]; m+=base*q.z*mirrored(vP,r,q.x,g*q.y,side,brass); } o=max(o+m*fades,o*.4); }
  oC=packed(o,1.); }`;
/* wood and metal of things that can be moved */
F.loose = `${WOOD}
uniform vec4 uMetal;                       // colour, roughness; used when uWood.x is 0
uniform float uLow;                        // height at which the thing touches the shelf
void main(){ vec3 g=unit(vN), v=normalize(uEye-vP), n=g; if(dot(g,v)<0.) g=-g; Stuff s;
  if(uWood.x>0.) wood(vUV,vP,g,s,n); else { float k=noise(vP*vec3(40.,900.,40.)), w=fbm(vP*26.); s=Stuff(uMetal.rgb*mix(.62,1.12,w),uMetal.a+(k-.5)*.05,step(.05,uMetal.r),0.,.2,.5); }
  float ao=mix(.6,1.,smoothstep(0.,.006,vP.z-uLow)); s.rough=calmer(n,s.rough); float shut=1.; if(uSelf==2.){ vec2 h=vP.xy-uHour.xy; shut=mix(1.,.5,smoothstep(0.,.015,h.y)*smoothstep(.036,.024,abs(h.x))); }        // the column behind the glass gets less light
  oC=packed(finish(s,vP,n,g,v,around(vP,n)*ao+strayed(vP),ao)*shut,0.); }`;

/* the books. vM: 0 spine, 1 cover, 2 pages, 3 headband */
F.book = `
uniform sampler2D uSpine, uFoil, uSpineGlow, uDates, uSkin;
uniform vec4 uCell, uCellFoil, uDate; uniform vec4 uDateBox;          // places on the pictures; uDateBox: v from, v to, 1 / that; half the width of the page block in mm
uniform vec3 uBase, uDateCol; uniform vec4 uBook;                    // kind (0 leather 1 cloth 2 paper), number, tilt 0..1, front of the row
uniform vec4 uLMat; uniform vec3 uGold; uniform vec2 uSkinAt;                                // uLMat: where this book is on the light map
/* the edges of the pages, at (across, along) in mm: streaks of every width, sewn sections of about 4 mm, never quite straight. fine: mm per pixel. Seen as flat as in the row (t=0) they blur into one colour */
vec3 paper(vec2 q,float fine,float t,out float shut){
  shut=mix(.55,1.,smoothstep(0.,6.,uDateBox.w-abs(q.x)));             // between the covers it gets darker
  float x=q.x+(noise(vec3(q.x*.16,q.y*.018,uBook.y))-.5)*.7, k=.5, sec=x/4.1+.35*noise(vec3(floor(x/4.1),2.,uBook.y)), gap=(.5-abs(fract(sec)-.5))*4.1;
  k+=(noise(vec3(x*2.7,q.y*.012,uBook.y))-.5)*sat(1.7-fine*2.7)*.60+(noise(vec3(x*1.15,q.y*.009,uBook.y+3.))-.5)*sat(1.7-fine*1.15)*.42+(noise(vec3(x*.42,q.y*.006,uBook.y+7.))-.5)*.16+(noise(vec3(floor(sec),5.,uBook.y))-.5)*.20;
  return mix(vec3(.479,.347,.188),vec3(.863,.759,.565),smoothstep(.1,.9,.5+(k-.5)*t))*(1.-.17*t*smoothstep(.30+fine*.6,.05,gap));
}
/* The spine is made of triangles hardly higher than a pixel. Looked up inside each of them (centroid) thin lines are frayed; so the spine is looked up in the middle of the pixel (vStep). gx, gy: from one pixel to the next */
void main(){
  vec3 g=unit(vN), v=normalize(uEye-vP), n=g; if(dot(g,v)<0.){ g=-g; n=g; } float id=floor(vM.x+.5), kind=uBook.x; vec2 mv=vUV2+uBook.y*vec2(.137,.211); vec3 glow=vec3(0); Stuff s;
  vec2 uv=clamp(id<.5?vec2(vStep.x,1.-vStep.y):vec2(vUV.x,1.-vUV.y),0.,1.), fuv=uCellFoil.xy+uv*uCellFoil.zw, gx=dFdx(vStep)*vec2(1.,-1.), gy=dFdy(vStep)*vec2(1.,-1.), fx=gx*uCellFoil.zw, fy=gy*uCellFoil.zw, e=.9/vec2(textureSize(uFoil,0)); float foil0=0., dv=(uv.y-uDateBox.x)*uDateBox.z, date0=texture(uDates,uDate.xy+vec2(uv.x,clamp(dv,.01,.99))*uDate.zw,-.4).r*step(0.,dv)*step(dv,1.), mm=vUV2.x*1000., fine=fwidth(mm), shut=1., t=smoothstep(0.,.3,uBook.z); vec2 slope0=vec2(0);
  if(kind<1.5){ foil0=textureGrad(uFoil,fuv,fx,fy).r; slope0=vec2(textureGrad(uFoil,fuv+vec2(e.x,0),fx,fy).r-foil0,-(textureGrad(uFoil,fuv+vec2(0,e.y),fx,fy).r-foil0)); } foil0=pow(foil0,1.5); date0=pow(date0,kind<.5?mix(2.4,1.6,uNight):mix(3.2,2.4,uNight));        // in the pictures thin bright lines are thinner: there the browser averages them as colours, here they are averaged as light
  vec3 print=lin(textureGrad(uSpine,uCell.xy+uv*uCell.zw,gx*uCell.zw,gy*uCell.zw).rgb), lit=lin(textureGrad(uSpineGlow,uCell.xy+uv*uCell.zw,gx*uCell.zw,gy*uCell.zw).rgb), skin=texture(uSkin,(vUV2/(kind<.5?.34:.17)+uSkinAt)*vec2(1.,-1.)).rgb;       // the scan lies exactly as in Blender (pictures are upside down here, hence the minus): it leans a little to one side, and that moves the shine
  if(id>2.5) s=Stuff(kind<1.5?mix(vec3(.686,.456,.102),vec3(.36,.05,.04),mix(.5,step(.5,fract(mm*.33)),sat(1.6-fine*2.6))):vec3(.9),.85,0.,0.,.2,.3);        // the band at head and tail
  else if(id>1.5) s=Stuff(paper(vec2(mm,vUV2.y*1000.),fine,t,shut),.85,0.,0.,.2,.3);
  else {
    float spine=step(id,.5), foil=foil0*spine, date=date0*spine; vec2 slope=slope0*spine;
    float n1=fbm(vec3(mv*38.,2.));
    if(kind<.5){ vec3 a=skin; vec3 c=mix(uBase*.72,min(vec3(1),uBase*1.42+.004),smoothstep(.30,.72,.5+(n1-.5)*.6)); foil=max(foil,date); n=bent(g,vP,vUV2,(a.rg*2.-1.)*2.6*(1.-foil*.85)); s=Stuff(c,mix(.30,.52,sat((a.b-.25)/.55)),0.,.22,.28,.42); }
    else if(kind<1.5){ vec3 a=skin; vec3 c=id<.5?print:uBase; c*=mix(1.,mix(.55,1.06,sat((a.b-.35)/.6)),.85); n=bent(g,vP,vUV2,a.rg*2.-1.); s=Stuff(mix(c,uDateCol,date),.74,0.,0.,.28,.42); }
    else { vec3 c=id<.5?print:uBase; s=Stuff(mix(c,uDateCol,date),.34,0.,.25,.28,.42); }
    if(foil>0.&&kind<1.5){ float pale=max(date,.5*t); vec3 gc=uGold*mix(vec3(.80,.76,.68),vec3(1),smoothstep(.25,.7,fbm(vec3(mv*9.,5.)))), dc=vec3(1.35,.86,.36)*mix(vec3(1),vec3(.88,.72,.40),uNight*(1.-t)); n=normalize(mix(n,bent(g,vP,vUV,slope*.09*sat(1.5-.5*length(gx)*328.)),.6)); s.c=mix(s.c,mix(gc,dc,pale),foil); s.metal=.86*foil*(1.-.75*pale); s.rough=mix(s.rough,n1*.16+.34,foil); s.coat*=1.-foil; }
    if(uNight>0.&&id<.5){ glow=kind<.5?foil*vec3(1.,.694,.254)*vec3(1.,.74,.40):lit*(kind<1.5?vec3(1.,.88,.70):vec3(1.,.93,.84)*.92); if(kind>.5) glow=mix(glow,uDateCol*(kind<1.5?vec3(1.,.88,.70):vec3(1.,.93,.84)*.92),date); glow*=1.15*uNight; }
  }
  /* standing in the row the light is baked; pulled out it is read from the grid, with the neighbours still close */
  float side=abs(g.x), gap=mix(1.,smoothstep(.055,-.02,vP.y-uBook.w),side*side), top=mix(.5,1.,smoothstep(.2,.0,vP.y));
  vec2 lm=vLM*uLMat.zw+uLMat.xy; vec3 amb=baked(lm)+texture(uGlow,lm).rgb*uNight; vec4 w=pane(vP); vec3 open_=seen(n,w); float shut_=blocked(vP,n,w,lum(open_)); if(id>.5) amb.g=min(amb.g,max(amb.r,amb.b)); if(t>0.) amb=mix(amb,(open_*uTone*(1.-shut_)+probe(uProbe,vP,n)*(1.-.3*shut_))*gap*shut*mix(1.,top,step(.5,g.z)),t); if(t<1.) amb*=1.-(1.-t)*texture(uShare,lm).r*shut_; float ao=mix(1.,gap,t);
  if(id>1.5) sunny=mix(smoothstep(.125,.105,vP.y),1.,t);        // in the row the sun reaches the pages only at the front
  oC=packed(finish(s,vP,n,g,v,amb,mix(sat(lum(amb)*mix(3.,40.,uNight)+.15),1.,t)*ao)+glow,0.);
}`;

/* figurine and dove. vM: roughness, coat, metal, strands (hair: the varnish follows every strand, or else it would shine like a bald head) */
F.paint = `
uniform sampler2D uPaint, uGlowTex, uRelief, uLightA, uLightB; uniform mat4 uM; uniform vec4 uGlowK; uniform float uLow, uFine;   // uRelief: which way the surface faces (in the thing's own space) | uGlowK: strength, how dark the paint is at night | uFine: how many looks at each pixel are averaged
uniform vec4 uTurnA, uTurnB, uHome; uniform vec3 uTurn, uFrom;       // the light of the forest in every fold: seven pictures, added up in other shares for every position of the thing (uTurnA, uTurnB.xyz, uTurn.x); the eighth: how open the place is | uFrom: where the thing stands; uHome, uTurn.y: the opening of the shelf where that was worked out, seen from there
uniform sampler2DShadow uClose; uniform mat4 uCloseVP; uniform float uCloseSoft;        // a shadow map just for this thing: folds and feathers
float folds(vec3 p,vec3 n){ float c=dot(n,uSun); vec3 q=(uCloseVP*vec4(p+n*(.00025+.0006*sqrt(max(0.,1.-c*c)))-uSun*.0001,1.)).xyz*.5+.5; float s=0.; for(int i=0;i<12;i++) s+=textureLod(uClose,vec3(q.xy+DISC[i]*uCloseSoft,q.z),0.); return s/12.; }
void main(){
  vec3 g=unit(vN), v=normalize(uEye-vP); bool gap=!gl_FrontFacing; if(gap) g=v; float to=dot(g,v); if(to<.03) g=normalize(g+v*(.03-to)); vec2 uv=vec2(vUV.x,1.-vUV.y); float lod=-.6-.3*log2(uFine); vec3 a=texture(uRelief,uv,lod).xyz; vec4 l1=texture(uLightA,uv,lod), l2=texture(uLightB,uv,lod); vec3 n=mat3(uM)*(a*2.-1.); float even=length(n); n=gap||even<.05?g:n/even; if(dot(n,v)<.02) n=normalize(n+v*(.03-dot(n,v)));        // even: where directions differ within one pixel, their mean is shorter than 1
  vec3 c=lin(texture(uPaint,uv,lod).rgb); vec3 mt=vM.xyz/255.; float ao=l2.a*mix(.8,1.,smoothstep(0.,.01,vP.z-uLow));
  Stuff s=Stuff(c*mix(vec3(1),uGlowK.yzw,uNight),mt.x,mt.z,mt.y,uGlowK.x>.89?.22:.06,.45); { vec3 a=dFdx(n), b=dFdy(n); float q=s.rough*s.rough; s.rough=sqrt(sqrt(sat(q*q+min(1.8/uFine*(dot(a,a)+dot(b,b)),.6)+2.*max(0.,.975-even)))); if(vM.w>0.){ outer=n; q=s.coatRough*s.coatRough; s.coatRough=sqrt(sqrt(sat(q*q+2.*max(0.,.995-even)))); } } vec3 pale=max(vec3(ao),((ao*(2.0404*s.c-.3324)-4.7951*s.c+.6417)*ao+2.7552*s.c+.6903)*ao); float slit=gap?1.:0.; thin=slit*.8;        // slit: narrow gaps, seen from the side, look like what is around them; pale: light goes back and forth in the folds of pale paint (Jimenez 2016)
  vec4 w=pane(vP); vec3 full=seen(n,w), walls=probe(uProbe,vP,n), q=vP-uFrom, d0, d1; float all=lum(full), b=blocked(vP,n,w,all); walls*=1.-.3*b;
  vec4 h=(uHome-q.xzxz)/max(q.y-uTurn.y,.01); float here=patch_(w.xz,w.yw,d0)*lum(sky(d0)), home=patch_(h.xz,h.yw,d1)*lum(sky(d1)), fall=max(dot(l1,uTurnA)+dot(l2.xyz,uTurnB.xyz)+uTurn.x,0.)*min(here/max(home,1e-3),3.);
  vec3 hue=full*uTone*(1.-b)/max(all,1e-4), amb=hue*fall+walls*ao+(hue*all+walls)*(pale-ao)+strayed(vP)*ao; bright=sat(fall/max(all,1e-4))*smoothstep(0.,.02,all);
  float rim=max(dot(normalize(n+g),v),0.); rim=mix(rim+.6*fwidth(rim),.8,slit);        // a pixel at the edge covers more than the edge itself
  vec3 e=sq(texture(uGlowTex,uv,lod).rgb)*facing(sat(rim))*uGlowK.x*uNight;
  if(uNight<1.) own=mix(folds(vP,g),1.,uNight);
  oC=packed(finish(s,vP,n,g,v,amb,ao)+e,0.);
}`;

F.globe = `
uniform sampler2D uEarth, uLit; uniform mat4 uM; uniform vec4 uFill;      // light thrown back by the ground, only for the globe (trunk.py: reflected): place, strength
void main(){
  vec3 g=unit(vN), v=normalize(uEye-vP), d=normalize(vL); vec2 uv=vec2(atan(d.y,d.x)/(2.*PI)+.5,.5-asin(clamp(d.z,-1.,1.))/PI);
  float u2=fract(uv.x+.5)-.5;             // the same map, cut on the other side: hides the seam at the date line
  vec2 gx=vec2(abs(dFdx(uv.x))<=abs(dFdx(u2))+1e-6?dFdx(uv.x):dFdx(u2),dFdx(uv.y)), gy=vec2(abs(dFdy(uv.x))<=abs(dFdy(u2))+1e-6?dFdy(uv.x):dFdy(u2),dFdy(uv.y));
  vec3 c=lin(textureGrad(uEarth,uv,gx*.55,gy*.55).rgb); vec2 lh=textureGrad(uLit,uv,gx,gy).rg, e=1.2/vec2(2048.,1024.);
  vec2 slope=vec2(textureGrad(uLit,uv+vec2(e.x,0),gx,gy).g,textureGrad(uLit,uv-vec2(0,e.y),gx,gy).g)-lh.g; vec3 east=normalize(vec3(-d.y,d.x,1e-5)), north=cross(d,east);
  float nt=uNight; vec3 n=normalize(g-mat3(uM)*(east*slope.x/max(.15,length(d.xy))+north*slope.y)*mix(1.,3.8,nt)); float w1=fwidth(d.z), seam=1.-smoothstep(mix(.0030,.0019,nt)-w1*.4,mix(.0036,.0024,nt)+w1*.9,abs(d.z));
  Stuff s=Stuff(mix(mix(c,vec3(.52,.56,.59),seam*.85),vec3(.16,.12,.085),nt),mix(.36,.55,nt),0.,.55*(1.-nt),.045,mix(.4,.5,nt));
  float x=lh.r; vec3 em=x<.35?mix(vec3(.075,.026,.008),vec3(.30,.145,.062),x/.35):x<.62?mix(vec3(.30,.145,.062),vec3(.62,.375,.195),(x-.35)/.27):mix(vec3(.62,.375,.195),vec3(1.,.715,.405),(x-.62)/.38);
  float f=1.-pow(sat(dot(n,v)),.64); em*=f<.62?mix(vec3(1),vec3(.86,.84,.80),f/.62):mix(vec3(.86,.84,.80),vec3(.42,.34,.27),(f-.62)/.38); em*=1.-.75*seam;
  vec3 l=uFill.xyz-vP; float l2=dot(l,l); vec3 back=vec3(1.,.93,.82)*uFill.w*max(dot(n,l),0.)*sat(dot(l,normalize(vec3(-.15,-1.05,.50)))/sqrt(l2))/(l2*sqrt(l2));
  float low=1.-.7*smoothstep(.0,-.85,n.z)*(1.-nt);       // below it is its own block, and that lies in its shade
  oC=packed(finish(s,vP,n,g,v,around(vP,n)*low+back,low)+em*1.12*nt,0.);
}`;

/* ── THE HOURGLASS ── drawn on the inside of the glass: follow the line of sight until it meets sand */
export const GLASS = { half: .085, wide: .0315, thick: .0011 };
export const bulb = u => { if (u < .06) return .0021 + .0006 * (u / .06) ** 2; const v = (u - .06) / .94, R = GLASS.wide; return v < .6 ? .0027 + (R - .0027) * Math.sin(Math.min(1, v / .6) * Math.PI / 2) ** 1.55 : .01 + (R - .01) * Math.sqrt(Math.max(0, 1 - ((v - .6) / .405) ** 2.35)); };
const SANDY = `
uniform vec3 uEyeL, uUp; uniform vec4 uSand; uniform mat4 uM;    // eye and up in the hourglass's own space; level and slope in the upper (z>0) and the lower bulb
float inside(float z){ float u=min(abs(z)/.085,1.); float v=(u-.06)/.94; return u<.06?.0010+.0006*(u/.06)*(u/.06):v<.6?.0016+.0288*pow(sin(v/.6*PI*.5),1.55):.0089+.0215*sqrt(max(0.,1.-pow((v-.6)/.405,2.35))); }
float over(vec3 p){ vec2 k=p.z>0.?uSand.xy:uSand.zw; float r=length(p.xy); return dot(p,uUp)-k.x+(k.y>0.?k.y*sqrt(r*r+9e-6):k.y*min(r,.017)); }
const vec3 PALE=vec3(.888,.759,.539), DEEP=vec3(.584,.392,.188), GLOWS=vec3(.90,.465,.15)*2.3*.93, THROUGH=vec3(.862,.926,.917);        // colours of the grains, their glow at night, what the glass lets through
`;
F.sand = `${SANDY}
uniform float uTime; uniform vec4 uFall;         // uFall: for the thread of sand between the bulbs (gaps, length); length 0: the sand in the bulbs
void main(){
  vec3 v=normalize(uEye-vP), wp=vP, wn, e, through; Stuff s; float px=max(length(dFdx(vL)),length(dFdy(vL)))+1e-6, open_=.9, cover=0.;
  if(uFall.y>0.){
    float k=noise(vec3(vL.xy*2500.,vL.z*uFall.y*520.+uTime*61.)); if(k<uFall.x) discard; wn=normalize(vN); s=Stuff(mix(DEEP,PALE,k),.95,0.,0.,.2,.2); open_=1.; through=vec3(.80,.86,.85); e=mix(vec3(.80,.33,.075),vec3(1.,.60,.225),k)*2.14*uNight;
  } else {
    vec3 d=normalize(vL-uEyeL), p=vL+d*.0002; bool hit=false; vec3 n; float near=1.; vec3 pn=p;        // near: how closely a ray passes over the sand
    if(over(p)<0.){ hit=true; float h=.0006, r=length(vL.xy)+1e-6; n=normalize(vec3(vL.xy/r,-(inside(vL.z+h)-inside(vL.z-h))/(2.*h))); }
    else { float st=.0014, t=0.; vec3 q=p; for(int i=0;i<52;i++){ q=p+d*(t+st); if(abs(q.z)>.0845||length(q.xy)>inside(q.z)+.0004) break; float o=over(q); if(o<near){ near=o; pn=q; } if(o<0.){ float a=t,b=t+st; for(int k=0;k<6;k++){ float m=(a+b)*.5; if(over(p+d*m)<0.) b=m; else a=m; } q=p+d*b; hit=true; break; } t+=st; }
      if(!hit){ float edge=1.-near*uScreen.z*3.4; if(edge<=0.) discard; near=edge; q=pn; } else near=1.; p=q;
      { float k=(p.z>0.?uSand.y:uSand.w), r=length(p.xy); vec2 rd=p.xy/max(r,1e-4); n=normalize(uUp+vec3(rd*(k>0.?k*r/sqrt(r*r+9e-6):k*step(r,.017)),0.)); } }
    float fine=sat(.00036/px-.9), a=noise(p*2600.), b=noise(p*1500.+9.); vec3 gr=vec3(noise(p*1500.),noise(p*1500.+31.),b)-.5; n=normalize(n+gr*.75*fine);        // grains only where the screen is fine enough for them
    wn=normalize(mat3(uM)*n); wp=(uM*vec4(p,1.)).xyz; float f=mix(.5,smoothstep(.3,.7,a),fine);
    s=Stuff(mix(DEEP,PALE,f)*mix(1.,1.2,step(1e-4,p.z>0.?uSand.y:uSand.w)*smoothstep(0.,.0012,over(vL)))*1.05,.95,0.,0.,.2,.2); through=THROUGH*.93; e=mix(vec3(.80,.33,.075),vec3(1.,.60,.225),f)*vec3(1.27,1.17,1.05)*2.3*.93*uNight; cover=hit?1.:near;
  }
  oC=packed(finish(s,wp,wn,wn,v,around(wp,wn),open_)*through+e,cover);        // alpha: how much of the pixel is covered
}`;
/* mostly reflection; the rim looks darker because one looks through more of it. The far wall mirrors the sand */
F.glass = `${SANDY}
uniform float uBack;
void main(){ vec3 g=unit(vN), v=normalize(uEye-vP); if(dot(g,v)<0.) g=-g; float nv=sat(dot(g,v)), f=.037+.963*pow(1.-nv,5.); vec3 r=reflect(-v,g), c, no; curve(r); shine(vP,g,nv,Mirror(r,.03),true,Mirror(r,.03),false,c,no); c=c*f*mix(1.,.45,uBack)+sunAt(vP,g)*gleam(g,v,-uSun,.06)*PI*f;
  float edge=pow(1.-nv,2.6);
  if(uBack>.5){ vec3 d=normalize(r*mat3(uM)), p=vL*.965; float low=1.; if(over(p)>0.) for(int i=0;i<22&&low>0.;i++){ vec3 q=p+d*.0028; if(abs(q.z)>.0845||length(q.xy)>inside(q.z)){ float f0=0., f1=.0028; for(int k=0;k<5;k++){ float m=(f0+f1)*.5; q=p+d*m; if(abs(q.z)>.0845||length(q.xy)>inside(q.z)) f1=m; else f0=m; } low=min(low,over(p+d*f0)); break; } p=q; low=min(low,over(p)); }
    c+=smoothstep(.0007,-.0002,low)*min(f*1.9,.6)*(GLOWS*vec3(.82,1.,1.15)*uNight+.72*around(vP,-v)*mix(DEEP,PALE,.5)); }
  c+=around(vP,g)*edge*.10; oC=packed(c,sat(.02+edge*.42)*mix(1.,.6,uBack)); }`;

export const FRAGMENT = name => HEAD + (name === 'book' ? '' : '#define PICTURE\n') + LIGHT + F[name];        // a book already needs all 16 textures a phone allows

/* ── PICTURE FRAMES AFTERWARDS ── */
export const SCREEN = `#version 300 es
out vec2 vT; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); vT=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;
const PASS = HEAD + 'in vec2 vT; out vec4 oC; uniform sampler2D uT;\nvec3 open(vec3 c){ return min(.25*c/max(1.-c,1e-3),vec3(40.)); }        // back from packed()\n';
export const POST = {
  /* one piece of a picture (see gl.js) */
  copy: HEAD + 'out vec4 oC; uniform sampler2D uT; uniform vec2 uAt; uniform float uGrey; void main(){ vec4 c=texelFetch(uT,ivec2(gl_FragCoord.xy+uAt),0); oC=uGrey>.5?vec4(c.r):c; }',
  /* second-hand glow of the objects, put together from the baked lamp places */
  glow: PASS.replace('uniform sampler2D uT;', 'uniform sampler2DArray uL; uniform float uW[12]; uniform int uN; uniform vec3 uTint; uniform float uScale;') + 'void main(){ float s=0.; for(int i=0;i<uN;i++) if(uW[i]>0.){ float a=texture(uL,vec3(vT,float(i))).r; s+=a*a*uW[i]; } oC=vec4(uTint*s*uScale,1.); }',
  /* what is bright enough to glow, pixel by pixel, before anything is averaged. The fine lines on the books are thinner than a pixel, so they are not as bright here as they are in the pictures: they begin to glow earlier. uRows: the rows of books, in pixels */
  bright: PASS + `uniform vec4 uRows[3];
void main(){ ivec2 p=ivec2(gl_FragCoord.xy)*2, m=textureSize(uT,0)-1; vec2 q=vec2(p)+1.; float thr=.25; for(int i=0;i<3;i++) if(all(greaterThan(q,uRows[i].xy))&&all(lessThan(q,uRows[i].zw))) thr=.0625;
  vec3 o=vec3(0); for(int i=0;i<4;i++){ vec3 a=min(open(texelFetch(uT,min(p+ivec2(i%2,i/2),m),0).rgb),vec3(12.)); float l=max(a.r,max(a.g,a.b)); o+=min(a*clamp((l-thr)/max(l,1e-6),0.,1.),vec3(6.)); } oC=vec4(o*.25,1.); }`,
  /* small copy for the mirror images: left the whole picture, right only the woodwork (its alpha is 1) */
  quarter: PASS + 'void main(){ vec2 e=1./vec2(textureSize(uT,0)), t=vec2(fract(vT.x*2.),vT.y); vec4 s=vec4(0); for(int i=0;i<4;i++){ vec4 c=texture(uT,t+e*vec2(i%2==0?-1.:1.,i<2?-1.:1.)); c.rgb=min(open(c.rgb),vec3(20.)); s+=vT.x<.5?vec4(c.rgb,1.):vec4(c.rgb*c.a,c.a); } oC=s*.25; }',
  half: PASS + 'void main(){ vec2 e=.5/vec2(textureSize(uT,0)); oC=vec4((texture(uT,vT+e*vec2(-1,-1)).rgb+texture(uT,vT+e*vec2(1,-1)).rgb+texture(uT,vT+e*vec2(-1,1)).rgb+texture(uT,vT+e).rgb)*.25,1.); }',
  blur: PASS + 'uniform vec2 uD; uniform float uS; void main(){ vec3 s=texture(uT,vT).rgb; float w=1.; for(int i=1;i<9;i++){ float k=exp(-.5*float(i*i)/(uS*uS)); w+=2.*k; s+=k*(texture(uT,vT+uD*float(i)).rgb+texture(uT,vT-uD*float(i)).rgb); } oC=vec4(s/w,1.); }',
  /* a freshly drawn region goes into the picture, with a soft border. The things that rest (uRest) only get their share, because there several pictures are averaged; the wood around them (alpha 1) does not */
  lay: PASS + 'uniform vec4 uBox, uRest[4], uShare; uniform float uSoft; void main(){ vec2 p=gl_FragCoord.xy, d=max(uBox.xy-p,p-uBox.zw); float s=1.; for(int i=0;i<4;i++) if(all(greaterThan(p,uRest[i].xy))&&all(lessThan(p,uRest[i].zw))) s=min(s,uShare[i]); if(s<1.){ float w=1.; for(int i=0;i<9;i++) w=min(w,texelFetch(uT,clamp(ivec2(p)+ivec2(i%3-1,i/3-1),ivec2(0),textureSize(uT,0)-1),0).a); if(w>.999) s=1.; } oC=vec4(texelFetch(uT,ivec2(p),0).rgb,s*(1.-smoothstep(0.,1.,max(d.x,d.y)/uSoft))); }',
  /* halo, colour strength and the film look of the original pictures */
  film: PASS + `uniform sampler2D uB0,uB1,uB2,uB3,uBefore; uniform float uFade; uniform sampler3D uFilm; uniform float uNight,uSeed; uniform vec4 uHalo, uMask; uniform vec2 uEdge;      // uMask: middle and half size of the live part in pixels; uEdge: radius of its corners, width of the soft border

float rnd(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+uSeed)*43758.5453); }
void main(){ vec3 c=open(texture(uT,vT).rgb); if(uNight>0.){ vec3 t=vec3(1.,.80,.58); c+=uNight*.42*(texture(uB0,vT).rgb*uHalo.x+t*(texture(uB1,vT).rgb*uHalo.y+texture(uB2,vT).rgb*uHalo.z+texture(uB3,vT).rgb*uHalo.w)); }
  float l=dot(c,vec3(.2126,.7152,.0722)); c=max(vec3(l)+(c-l)*mix(1.04,1.22,uNight),0.)*exp2(mix(-.35,0.,uNight));
  vec3 q=clamp(log2(1.+c*128.)/log2(1.+24.*128.),0.,1.); q=(q*31.+.5)/32.; vec3 o=texture(uFilm,q).rgb; if(uFade<1.) o=mix(texture(uBefore,vT).rgb,o,uFade); o+=(rnd(gl_FragCoord.xy)-.5)/255.*1.5; vec2 k=abs(gl_FragCoord.xy-uMask.xy)-uMask.zw+uEdge.x; float a=1.-smoothstep(0.,uEdge.y,length(max(k,0.))+min(max(k.x,k.y),0.)-uEdge.x); oC=vec4(max(o,0.)*a,a); }`,
};
