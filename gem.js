var l={default:{sigma:[.95,7.6,6.9],core:[.92,.04,.05],rim:[.85,.14,.12],ior:1.77},frost:{sigma:[6.8,1.45,.72],core:[.06,.48,.95],rim:[.32,.78,1],ior:1.72},storm:{sigma:[1.18,1.04,.72],core:[.84,.92,1.18],rim:[.92,.88,.74],ior:1.92},astral:{sigma:[2.25,6.8,.88],core:[.52,.14,.96],rim:[.66,.42,1],ior:1.79},ember:{sigma:[.68,2.75,8.2],core:[1.15,.28,.04],rim:[.96,.42,.12],ior:1.84}};function f(e,r,o){let t=e.createShader(r);if(!t)return null;if(e.shaderSource(t,o),e.compileShader(t),!e.getShaderParameter(t,e.COMPILE_STATUS))return e.deleteShader(t),null;return t}function v(e){let r=f(e,e.VERTEX_SHADER,`#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
void main() {
  gl_Position = vec4(POS[gl_VertexID], 0.0, 1.0);
}`),o=f(e,e.FRAGMENT_SHADER,`#version 300 es
precision highp float;
out vec4 fragColor;

uniform vec2 u_res;
uniform float u_time;
uniform vec2 u_cursor;
uniform float u_hover;
uniform float u_press;
uniform float u_strike;
uniform float u_heat;
uniform vec3 u_sigma;
uniform vec3 u_coreCol;
uniform vec3 u_rimCol;
uniform float u_ior;

/* Lozenge radii inside the 11.2% x 54% padded canvas over crest_divider.webp (900x231). */
const float RX = 0.526;
const float RY = 0.569;
const float TABLE_Z = 0.30;
const float PAV_Z = -0.96;

struct CrownHit {
  float z;
  vec3 n;
};

CrownHit evalCrown(vec2 q) {
  float ax = abs(q.x);
  float ay = abs(q.y);
  float sx = q.x >= 0.0 ? 1.0 : -1.0;
  float sy = q.y >= 0.0 ? 1.0 : -1.0;

  /* 1. Central diamond-octagonal table */
  float zBest = TABLE_Z;
  vec3 nBest = vec3(0.0, 0.0, 1.0);

  /* 2. Four steep diagonal crown bezels (NE, NW, SE, SW) */
  float z1 = TABLE_Z * (1.0 - (ax + ay)) / 0.52;
  if (z1 < zBest) {
    zBest = z1;
    nBest = normalize(vec3(sx * 0.58 / RX, sy * 0.58 / RY, 1.0));
  }

  /* 3. North & South triangular star facets */
  float z2 = 0.49 * (1.0 - ay) - 0.14 * ax;
  if (z2 < zBest) {
    zBest = z2;
    nBest = normalize(vec3(sx * 0.14 / RX, sy * 0.49 / RY, 1.0));
  }

  /* 4. East & West triangular star facets */
  float z3 = 0.49 * (1.0 - ax) - 0.14 * ay;
  if (z3 < zBest) {
    zBest = z3;
    nBest = normalize(vec3(sx * 0.49 / RX, sy * 0.14 / RY, 1.0));
  }

  return CrownHit(zBest, nBest);
}

void testPlane(
  vec3 ro, vec3 rd, vec3 pn, float pd,
  inout float tBest, inout vec3 nBest
) {
  float denom = dot(rd, pn);
  if (denom > 0.0001) {
    float t = (pd - dot(ro, pn)) / denom;
    if (t > 0.0004 && t < tBest) {
      tBest = t;
      nBest = pn;
    }
  }
}

void intersectCrystal(vec3 ro, vec3 rd, out float tOut, out vec3 nOut) {
  tOut = 10.0;
  nOut = vec3(0.0, 0.0, -1.0);

  testPlane(ro, rd, vec3(0.0, 0.0, 1.0), TABLE_Z, tOut, nOut);

  for (int i = 0; i < 4; i++) {
    float sx = (i == 0 || i == 1) ? 1.0 : -1.0;
    float sy = (i == 0 || i == 2) ? 1.0 : -1.0;

    /* Crown diagonal bezels */
    vec3 nc = normalize(vec3(sx * 0.58 / RX, sy * 0.58 / RY, 1.0));
    testPlane(ro, rd, nc, dot(vec3(sx * RX, 0.0, 0.0), nc), tOut, nOut);

    /* Upper pavilion main mirrors (steep TIR angles) */
    vec3 np = normalize(vec3(sx * 0.96 / RX, sy * 0.96 / RY, -1.0));
    testPlane(ro, rd, np, dot(vec3(sx * RX, 0.0, 0.0), np), tOut, nOut);

    /* Split kite pavilion mirrors for kaleidoscopic internal facet fire */
    vec3 nk1 = normalize(vec3(sx * 1.18 / RX, sy * 0.42 / RY, -1.0));
    testPlane(ro, rd, nk1, dot(vec3(sx * RX * 0.96, 0.0, -0.04), nk1), tOut, nOut);

    vec3 nk2 = normalize(vec3(sx * 0.42 / RX, sy * 1.18 / RY, -1.0));
    testPlane(ro, rd, nk2, dot(vec3(0.0, sy * RY * 0.96, -0.04), nk2), tOut, nOut);

    /* Deep culet facets */
    vec3 nl = normalize(vec3(sx * 0.58 / RX, sy * 0.58 / RY, -1.0));
    testPlane(ro, rd, nl, dot(vec3(0.0, 0.0, PAV_Z), nl), tOut, nOut);
  }
}

/* High-contrast HDR cathedral studio environment: 80% dark obsidian + razor-sharp light strips */
vec3 sampleStudioEnv(vec3 dir, vec3 torchDir, float boost) {
  vec3 keyDir = normalize(vec3(-0.42, 0.66, 0.62));
  vec3 fillDir = normalize(vec3(0.62, -0.48, 0.62));
  vec3 topStrip = normalize(vec3(0.08, 0.86, 0.5));

  float keySharp = pow(max(dot(dir, keyDir), 0.0), 110.0);
  float keyMid = pow(max(dot(dir, keyDir), 0.0), 14.0);
  float torchSharp = pow(max(dot(dir, torchDir), 0.0), 84.0);
  float torchMid = pow(max(dot(dir, torchDir), 0.0), 12.0);
  float fillSharp = pow(max(dot(dir, fillDir), 0.0), 42.0);
  float stripHit = pow(max(dot(dir, topStrip), 0.0), 32.0);

  vec3 col = vec3(0.012, 0.008, 0.009);
  col += vec3(1.0, 0.96, 0.9) * (keySharp * 5.2 + keyMid * 0.55);
  col += vec3(1.0, 0.85, 0.64) * (torchSharp * 6.2 + torchMid * 0.82) * boost;
  col += vec3(0.95, 0.78, 0.65) * (fillSharp * 1.9 + stripHit * 1.4);
  return col;
}

vec3 traceInternal(
  vec3 startPos, vec3 viewIn, vec3 nFront, vec3 torchDir,
  float ior, float breath, float boost
) {
  vec3 rd = refract(viewIn, nFront, 1.0 / ior);
  if (length(rd) < 0.001) return vec3(0.0);
  rd = normalize(rd);

  vec3 ro = startPos;
  float totalDist = 0.0;
  vec3 accum = vec3(0.0);
  float energy = 1.0;

  for (int b = 0; b < 4; b++) {
    float tHit;
    vec3 nHit;
    intersectCrystal(ro, rd, tHit, nHit);
    if (tHit > 4.0) break;

    vec3 nextPos = ro + rd * tHit;
    totalDist += tHit;

    /* Quiet living ember buried deep in the pavilion culet (never washes out dark facets) */
    if (b == 0) {
      vec3 heartPos = vec3(0.0, -0.04, -0.46);
      vec3 seg = nextPos - ro;
      float proj = clamp(dot(heartPos - ro, seg) / max(dot(seg, seg), 0.0001), 0.0, 1.0);
      float dHeart = length((ro + seg * proj) - heartPos);
      float hScale = (0.15 + 0.16 * u_hover + 0.28 * u_heat) * breath;
      float hGlow = exp(-dHeart * dHeart * 22.0) * hScale;
      accum += u_coreCol * hGlow * exp(-u_sigma * (totalDist * 0.45));
    }

    vec3 absorb = exp(-u_sigma * (totalDist * 0.92));
    vec3 refrOut = refract(rd, -nHit, ior);
    if (length(refrOut) > 0.001) {
      float nd = clamp(1.0 - abs(dot(rd, nHit)), 0.0, 1.0);
      float fOut = 0.077 + 0.923 * pow(nd, 5.0);
      vec3 env = sampleStudioEnv(normalize(refrOut), torchDir, boost);
      float rear = smoothstep(0.08, -0.35, nHit.z);
      /* Subtle directional glint off deep pavilion mirrors toward the viewer */
      float backCaustic = pow(max(dot(-nHit, torchDir), 0.0), 8.0) * (1.25 + 0.5 * u_hover);
      vec3 backLight = u_coreCol * (0.28 + backCaustic * 1.45) + env * 0.55;
      vec3 exitLight = mix(env * 1.95, backLight, rear);
      accum += exitLight * absorb * energy * (1.0 - fOut);
      energy *= fOut;
    }

    ro = nextPos - nHit * 0.0012;
    rd = normalize(reflect(rd, -nHit));
    if (energy < 0.03) break;
  }

  vec3 finalAbs = exp(-u_sigma * max(totalDist * 0.85, 0.2));
  accum += sampleStudioEnv(rd, torchDir, boost) * finalAbs * energy * 1.5;
  return accum;
}

/* Sharp angular crystal cleavage fractures (zero sine squiggles) */
float crystalFracture(vec2 q, float heat) {
  if (heat <= 0.01) return 0.0;
  float k1 = abs(q.x * 1.15 - q.y * 0.72 + 0.04 * sign(q.y));
  float k2 = abs(q.x * 0.58 + q.y * 1.24 - 0.11);
  float k3 = abs(q.x * 1.45 + q.y * 0.25 + 0.08);
  float mask1 = smoothstep(0.95, 0.15, abs(q.y - 0.1));
  float mask2 = smoothstep(0.85, 0.1, abs(q.x + 0.12));
  float vein = min(min(k1 / max(mask1, 0.05), k2 / max(mask2, 0.05)), k3 * 1.2);
  return (1.0 - smoothstep(0.006, 0.028, vein)) * smoothstep(0.0, 1.0, heat);
}

vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main() {
  vec2 uv = (gl_FragCoord.xy / max(u_res, vec2(1.0))) * 2.0 - 1.0;
  float pressScale = 1.0 - u_press * 0.045;
  vec2 p = uv / pressScale;
  vec2 q = vec2(p.x / RX, p.y / RY);
  float diamond = abs(q.x) + abs(q.y);

  float aa = max(fwidth(diamond), 0.016);
  float breath = 1.0 + 0.07 * sin(u_time * 1.75) + 0.035 * sin(u_time * 2.95 + 0.8);
  vec3 torchDir = normalize(
    vec3(u_cursor.x * 0.88 - 0.16, -u_cursor.y * 0.86 + 0.26, 0.72)
  );
  float boost = 1.0 + 0.28 * u_hover + 0.85 * u_strike;

  /* Whisper-soft ruby caustic rim kissing only the inner bronze lip */
  if (diamond >= 1.0 + aa) {
    float rimDist = max(0.0, diamond - 1.0);
    float rimAmp = (0.09 + 0.12 * u_hover + 0.16 * u_heat + 0.28 * u_strike) * breath;
    float bleed = exp(-rimDist * 7.8) * rimAmp;
    fragColor = vec4(u_rimCol * bleed, clamp(bleed * 1.1, 0.0, 0.36));
    return;
  }

  /* Perspective eye ray with physical 3D parallax following cursor across the page */
  vec3 viewDir = normalize(
    vec3(p.x * 0.38 - u_cursor.x * 0.30, p.y * 0.38 + u_cursor.y * 0.30, -1.0)
  );
  CrownHit hit = evalCrown(q);
  vec3 startPos = vec3(p.x, p.y, max(hit.z, 0.0));

  /* Crisp optically-polished glass reflection (Corundum F0 = 0.077, tight specular highlight) */
  float ndv = max(dot(hit.n, -viewDir), 0.001);
  float F0 = pow((u_ior - 1.0) / (u_ior + 1.0), 2.0);
  float fresnel = F0 + (1.0 - F0) * pow(clamp(1.0 - ndv, 0.0, 1.0), 5.0);
  vec3 reflDir = reflect(viewDir, hit.n);
  vec3 frontSpec = sampleStudioEnv(reflDir, torchDir, boost);

  /* RGB Cauchy chromatic dispersion across 4 internal pavilion reflections */
  float cR = traceInternal(startPos, viewDir, hit.n, torchDir, u_ior - 0.024, breath, boost).r;
  float cG = traceInternal(startPos, viewDir, hit.n, torchDir, u_ior, breath, boost).g;
  float cB = traceInternal(startPos, viewDir, hit.n, torchDir, u_ior + 0.032, breath, boost).b;
  vec3 bodyCol = vec3(cR, cG, cB);

  /* Internal molten crystal cleavage veins during 3-strike Soulstone heat */
  float cracks = crystalFracture(q, u_heat * 0.35 + u_strike * 0.65);
  vec3 fissureGlow = mix(u_coreCol * 1.4, vec3(1.0, 0.78, 0.36), 0.65) * cracks * 2.2;

  vec3 col = bodyCol * (1.0 - fresnel * 0.85) + frontSpec * (fresnel * 1.35);
  col += fissureGlow + mix(u_coreCol * 1.3, vec3(1.0, 0.86, 0.58), 0.72) * (u_strike * 1.05);

  /* Deep recessed bronze bezel shadow seating the gem physically beneath the iron rim */
  float bezelAo = smoothstep(1.0, 0.78, diamond);
  col *= mix(0.16, 1.0, bezelAo);

  col = aces(col * 1.22);
  col = pow(max(col, vec3(0.0)), vec3(1.0 / 2.2));
  float alpha = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, diamond);
  fragColor = vec4(col * alpha, alpha);
}`);if(!r||!o){if(r)e.deleteShader(r);if(o)e.deleteShader(o);return null}let t=e.createProgram();if(!t)return null;if(e.attachShader(t,r),e.attachShader(t,o),e.linkProgram(t),e.deleteShader(r),e.deleteShader(o),!e.getProgramParameter(t,e.LINK_STATUS))return e.deleteProgram(t),null;return t}function h(e,r){return{res:e.getUniformLocation(r,"u_res"),time:e.getUniformLocation(r,"u_time"),cursor:e.getUniformLocation(r,"u_cursor"),hover:e.getUniformLocation(r,"u_hover"),press:e.getUniformLocation(r,"u_press"),strike:e.getUniformLocation(r,"u_strike"),heat:e.getUniformLocation(r,"u_heat"),sigma:e.getUniformLocation(r,"u_sigma"),coreCol:e.getUniformLocation(r,"u_coreCol"),rimCol:e.getUniformLocation(r,"u_rimCol"),ior:e.getUniformLocation(r,"u_ior")}}function m(e){let r=e.host.canvas.getBoundingClientRect();if(r.width<=1||r.height<=1)return;let o=Math.min(window.devicePixelRatio||1,2),t=Math.max(2,Math.round(r.width*o)),n=Math.max(2,Math.round(r.height*o));if(e.cx=r.left+r.width*.5,e.cy=r.top+r.height*.5,e.rectDirty=!1,e.host.canvas.width!==t||e.host.canvas.height!==n)e.host.canvas.width=t,e.host.canvas.height=n,e.width=t,e.height=n,e.gl.viewport(0,0,t,n)}function u(e,r,o){let t=!1;for(let n=0;n<3;n+=1){let i=r[n]??0,a=e[n]??0;if(Math.abs(i-a)>.002)t=!0;e[n]=a+(i-a)*o}return t}function p(e){if(e==="frost")return l.frost;if(e==="storm")return l.storm;if(e==="astral")return l.astral;if(e==="ember")return l.ember;return l.default}function L(e,r,o,t){let n=p(o.getMode()),i=performance.now();return{gl:e,locs:r,host:o,reducedMotion:t,contextLost:!1,width:2,height:2,cx:window.innerWidth*.5,cy:64,rectDirty:!0,targetX:-.28,targetY:-.36,curX:t?-.28:-.92,curY:t?-.36:-.62,hover:0,targetHover:0,press:0,targetPress:0,strike:0,heat:o.getHeat(),preview:null,sigma:[n.sigma[0],n.sigma[1],n.sigma[2]],core:[n.core[0],n.core[1],n.core[2]],rim:[n.rim[0],n.rim[1],n.rim[2]],ior:n.ior,rafId:0,lastMs:0,lastActiveMs:i,startMs:i,introDone:t}}function d(e,r){if(e.contextLost||e.gl.isContextLost())return;if(e.rectDirty)m(e);let{gl:o,locs:t}=e,n=e.reducedMotion?0:(r-e.startMs)*.001;o.clearColor(0,0,0,0),o.clear(o.COLOR_BUFFER_BIT),o.uniform2f(t.res,e.width,e.height),o.uniform1f(t.time,n),o.uniform2f(t.cursor,e.curX,e.curY),o.uniform1f(t.hover,e.hover),o.uniform1f(t.press,e.press),o.uniform1f(t.strike,e.strike),o.uniform1f(t.heat,e.heat),o.uniform3f(t.sigma,e.sigma[0],e.sigma[1],e.sigma[2]),o.uniform3f(t.coreCol,e.core[0],e.core[1],e.core[2]),o.uniform3f(t.rimCol,e.rim[0],e.rim[1],e.rim[2]),o.uniform1f(t.ior,e.ior),o.drawArrays(o.TRIANGLES,0,3)}function _(e,r){if(e.introDone)return;let o=(r-e.startMs)/1650;if(o>=1){e.introDone=!0,e.targetX=-.28,e.targetY=-.36;return}let t=o*o*(3-2*o);e.targetX=-.92+Math.sin(t*Math.PI)*1.15+t*.64,e.targetY=-.62+Math.sin(t*Math.PI)*.56+t*.26}function M(e,r){let o=e.lastMs?Math.min(.05,Math.max(.001,(r-e.lastMs)*.001)):.016;e.lastMs=r,_(e,r);let t=1-Math.exp(-o*11),n=1-Math.exp(-o*14),i=1-Math.exp(-o*6.5);if(e.curX+=(e.targetX-e.curX)*t,e.curY+=(e.targetY-e.curY)*t,e.hover+=(e.targetHover-e.hover)*n,e.press+=(e.targetPress-e.press)*n,e.strike*=Math.exp(-o*5.8),e.strike<.004)e.strike=0;let a=e.host.isPerfect()?2.4:e.host.getHeat();e.heat+=(a-e.heat)*n;let s=e.preview??e.host.getMode(),c=p(s),b=u(e.sigma,c.sigma,i),g=u(e.core,c.core,i),y=u(e.rim,c.rim,i);e.ior+=(c.ior-e.ior)*i,d(e,r);let x=Math.abs(e.targetX-e.curX)>.003||Math.abs(e.targetY-e.curY)>.003||Math.abs(e.targetHover-e.hover)>.004||Math.abs(e.targetPress-e.press)>.004||Math.abs(a-e.heat)>.01||e.strike>.004||b||g||y,w=!e.reducedMotion&&r-e.lastActiveMs<5200;return x||w}function S(e,r){let{buttonEl:o}=e.host;if(window.addEventListener("pointermove",(n)=>{if(e.rectDirty)m(e);let i=Math.max(-1,Math.min(1,(n.clientX-e.cx)/360)),a=Math.max(-1,Math.min(1,(n.clientY-e.cy)/300));e.introDone=!0,e.targetX=i,e.targetY=a,e.lastActiveMs=performance.now(),r()},{passive:!0}),o)o.addEventListener("pointerenter",()=>{e.targetHover=1,e.lastActiveMs=performance.now(),r()}),o.addEventListener("pointerleave",()=>{e.targetHover=0,e.targetPress=0,e.lastActiveMs=performance.now(),r()}),o.addEventListener("pointerdown",()=>{e.targetPress=1,e.lastActiveMs=performance.now(),r()});window.addEventListener("pointerup",()=>{if(e.targetPress>0)e.targetPress=0,e.lastActiveMs=performance.now(),r()});let t=()=>{e.rectDirty=!0,r()};if(window.addEventListener("resize",t,{passive:!0}),window.addEventListener("scroll",t,{passive:!0}),document.addEventListener("visibilitychange",()=>{if(!document.hidden)r()}),e.host.crestWrap){let n=e.host.crestWrap;new MutationObserver(()=>{e.lastActiveMs=performance.now(),r()}).observe(n,{attributes:!0,attributeFilter:["data-heat","data-gem"]})}}function G(e,r){let{canvas:o,crestWrap:t}=e.host;o.addEventListener("webglcontextlost",(n)=>{if(n.preventDefault(),e.contextLost=!0,e.rafId)window.cancelAnimationFrame(e.rafId),e.rafId=0;o.classList.remove("is-ready"),t?.classList.remove("has-gem-shader")}),o.addEventListener("webglcontextrestored",()=>{let n=v(e.gl);if(!n)return;e.gl.useProgram(n),e.locs=h(e.gl,n),e.contextLost=!1,e.rectDirty=!0,m(e),d(e,performance.now()),o.classList.add("is-ready"),t?.classList.add("has-gem-shader"),e.lastActiveMs=performance.now(),r()})}function P(e){let r=e.canvas.getContext("webgl2",{alpha:!0,premultipliedAlpha:!0,antialias:!1,depth:!1,stencil:!1});if(!r)return null;let o=v(r);if(!o)return null;r.useProgram(o);let t=h(r,o),n=window.matchMedia("(prefers-reduced-motion: reduce)").matches,i=L(r,t,e,n),a=(c)=>{if(i.rafId=0,document.hidden||i.contextLost||i.gl.isContextLost()){i.lastMs=0;return}if(M(i,c))i.rafId=window.requestAnimationFrame(a);else i.lastMs=0},s=()=>{if(!i.rafId&&!document.hidden&&!i.contextLost)i.rafId=window.requestAnimationFrame(a)};if(m(i),d(i,performance.now()),e.canvas.classList.add("is-ready"),e.crestWrap)e.crestWrap.classList.add("has-gem-shader");if(G(i,s),S(i,s),!n)s();return{pulseStrike(c){i.strike=c?1.35:.92,i.lastActiveMs=performance.now(),s()},previewMode(c){i.preview=c,i.lastActiveMs=performance.now(),s()},syncState(){i.lastActiveMs=performance.now(),s()}}}export{P as mountSoulstoneGem};
