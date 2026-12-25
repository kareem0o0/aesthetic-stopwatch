// Scenes painted by code. They need no download, so they are also the safety net
// when a video source is down or the laptop is offline.
const HEAD = `precision highp float;uniform vec2 R;uniform float T;uniform float S;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
vec3 hue(float t){return .5+.5*cos(6.2832*(t+vec3(0.,.33,.67)));}
`;
const BODY = {
  aurora: `void main(){vec2 u=gl_FragCoord.xy/R.y;float w=R.x/R.y;float y=u.y;
    vec3 c=mix(vec3(.05,.09,.17),vec3(.012,.02,.06),smoothstep(.1,1.,y));
    vec2 g=floor(gl_FragCoord.xy/2.);float st=step(.9985,h(g));c+=st*(.35+.35*sin(T*.8+h(g+3.)*40.))*smoothstep(.35,.7,y);
    for(int i=0;i<3;i++){float k=float(i);float x=u.x*(.9+k*.35)+k*3.7+S*10.;
      float b=.42+k*.1+.16*(fbm(vec2(x*.8+T*.018,k+T*.012))-.5);
      float ray=.55+.45*fbm(vec2(x*9.+T*.05,T*.05+k*5.));
      float up=smoothstep(b,b+.02,y)*exp(-(y-b)*(4.6-k*.7));
      vec3 col=mix(vec3(.18,.95,.62),vec3(.55,.32,.95),smoothstep(0.,.38,y-b)+.15*sin(S*6.+k));
      c+=col*up*ray*(.5-.1*k)*(.75+.25*sin(T*.12+k*2.));}
    float r1=.2+.1*fbm(vec2(u.x*1.7+3.,1.))+.015*n(vec2(u.x*40.,2.));float r2=.1+.11*fbm(vec2(u.x*2.3+9.,4.))+.02*n(vec2(u.x*60.,3.));
    c=mix(c,vec3(.03,.055,.09),smoothstep(r1+.003,r1-.003,y));c=mix(c,vec3(.012,.022,.04),smoothstep(r2+.003,r2-.003,y));
    gl_FragColor=vec4(c+(h(gl_FragCoord.xy+T)-.5)*.015,1.);}`,
  silk: `void main(){vec2 u=(gl_FragCoord.xy-.5*R)/R.y;float t=T*.035;vec2 q=u*1.3;
    vec2 a=vec2(fbm(q+t),fbm(q+vec2(5.2,1.3)-t));vec2 b=vec2(fbm(q+3.*a+vec2(1.7,9.2)+t*.7),fbm(q+3.*a+vec2(8.3,2.8)-t*.5));
    float f=fbm(q+2.6*b);float k=S;
    vec3 c=mix(vec3(.09,.07,.15),mix(vec3(.42,.27,.47),vec3(.16,.34,.46),k),smoothstep(.2,.75,f));
    c=mix(c,mix(vec3(.93,.62,.5),vec3(.72,.82,.8),k),smoothstep(.45,.95,b.x*b.x*1.6));c*=.75+.5*smoothstep(.3,.7,a.y);
    c*=1.-.35*dot(u,u);gl_FragColor=vec4(c+(h(gl_FragCoord.xy+T)-.5)*.02,1.);}`,
  glass: `vec3 city(vec2 p){vec3 c=mix(vec3(.05,.06,.12),vec3(.1,.09,.18),smoothstep(-.5,.5,-p.y));
      for(int i=0;i<22;i++){float k=float(i);vec2 o=vec2((h(vec2(k,1.+floor(S*9.)))-.5)*2.4,(h(vec2(k,2.))-.62)*.85);float r=.035+.055*h(vec2(k,3.));
        float d=length(p-o);float on=.65+.35*sin(T*(.2+.3*h(vec2(k,5.)))+k);vec3 col=mix(vec3(1.,.66,.32),hue(h(vec2(k,4.))),.35);
        c+=col*on*(.26*smoothstep(r,r*.8,d)+.05*exp(-d*9.));}return c;}
    vec3 drops(vec2 u,float t){vec2 a=vec2(2.,1.);vec2 g=u*a;float col=floor(g.x*6.);g.y+=t*(.12+.1*h(vec2(col,7.)))+h(vec2(col,3.))*9.;
      vec2 id=floor(vec2(g.x*6.,g.y*2.));vec2 f=fract(vec2(g.x*6.,g.y*2.))-.5;float r=h(id);float x=(r-.5)*.6;float tt=fract(t*.13+r*7.);
      float y=.38-.76*smoothstep(0.,.85,tt)*(.6+.4*tt);vec2 d=(f-vec2(x,y))*vec2(1.,1.5);float m=smoothstep(.13,.04,length(d));
      float trail=smoothstep(.06,.0,abs(f.x-x))*smoothstep(y,y+.02,f.y)*smoothstep(.5,y,f.y);return vec3(d*m*3.+vec2(f.x-x,0.)*trail*1.5,trail*.6+m);}
    void main(){vec2 u=(gl_FragCoord.xy-.5*R)/R.y;vec3 d=drops(u,T)+drops(u*1.9+4.,T*1.15)*.7;
      vec2 sg=u*28.;vec2 si=floor(sg);vec2 sf=fract(sg)-.5-(vec2(h(si),h(si+9.))-.5)*.6;float sr=.12*h(si+2.);float sm=smoothstep(sr,sr*.3,length(sf))*step(.35,h(si+5.))*(1.-min(1.,d.z*2.));
      vec2 off=d.xy+sf*sm*1.6;vec3 c=city(u-off*.9);c=mix(c*.82+.035,c*1.25,clamp(d.z+sm,0.,1.));c+=.07*sm*smoothstep(0.,.1,sf.y);
      c*=1.-.3*dot(u,u);gl_FragColor=vec4(c+(h(gl_FragCoord.xy+T)-.5)*.018,1.);}`,
  dusk: `void main(){vec2 u=gl_FragCoord.xy/R;float d=u.y+.05*sin(u.x*2.+T*.05)+.04*(fbm(u*2.+T*.01)-.5);
    vec3 a=mix(vec3(.13,.12,.2),vec3(.1,.15,.2),S),b=mix(vec3(.38,.25,.33),vec3(.24,.33,.38),S),e=mix(vec3(.75,.5,.42),vec3(.6,.6,.52),S);
    vec3 c=mix(e,b,smoothstep(-.1,.4,d));c=mix(c,a,smoothstep(.3,1.,d));gl_FragColor=vec4(c*.8+(h(gl_FragCoord.xy+T)-.5)*.015,1.);}`,
};
// The palette and the layout drift with the date, so these look a little different every day.
const daySeed = () => { const d = new Date(); return ((d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate()) * 0.61803) % 1; };

export function createShader(name, still) {
  const c = document.createElement('canvas');
  c.setAttribute('aria-hidden', 'true');
  const gl = c.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl || !BODY[name]) return null;
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(name, gl.getShaderInfoLog(s)); return s; };
  const p = gl.createProgram();
  gl.attachShader(p, make(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
  gl.attachShader(p, make(gl.FRAGMENT_SHADER, HEAD + BODY[name]));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
  gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(p, 'a'), 2, gl.FLOAT, false, 0, 0);
  const R = gl.getUniformLocation(p, 'R'), T = gl.getUniformLocation(p, 'T'), S = gl.getUniformLocation(p, 'S');
  let raf = 0, last = 0, scale = 0.6, slow = 0, t = 40;
  function size() { const w = Math.max(320, Math.round(innerWidth * scale)), h = Math.max(200, Math.round(innerHeight * scale)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; gl.viewport(0, 0, w, h); } }
  function draw(at) {
    raf = c.isConnected && !still ? requestAnimationFrame(draw) : 0;
    if (at - last < 32) return; // 30 frames a second is plenty for something this slow
    const gap = Math.min(100, at - last); last = at; t += gap / 1000;
    if (gap > 55 && ++slow > 25 && scale > 0.3) { scale -= 0.1; slow = 0; }
    size(); gl.uniform2f(R, c.width, c.height); gl.uniform1f(T, t); gl.uniform1f(S, daySeed()); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  c.start = () => { if (!raf) { last = performance.now() - 40; raf = requestAnimationFrame(draw); } };
  c.stop = () => { cancelAnimationFrame(raf); raf = 0; };
  return c;
}
