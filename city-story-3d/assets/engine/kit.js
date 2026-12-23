// kit.js: building blocks a city file uses to model its places.
// Everything shares the uniforms in `U`, so lamps, windows and glows follow the time of day by themselves.
import * as THREE from 'three';
export { THREE };

export const U = {
  time: { value: 0 },        // seconds
  night: { value: 0 },       // 0 day .. 1 night, set by the sky
  px: { value: 800 },        // drawing-buffer height, for point sizes
};

// ---------- small helpers ----------
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const ease = t => (t = clamp(t), t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export function rng(seed = 1) { let s = seed * 9301 + 49297; return () => { s = (s * 16807 + 11) % 2147483647; return (s & 0xffffff) / 0x1000000; }; }
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const col = c => new THREE.Color(c);
export function noise2(x, y) {
  const h = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v);
}
export const group = (...kids) => { const g = new THREE.Group(); kids.forEach(k => k && g.add(k)); return g; };
export function mesh(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m;
}

// ---------- materials ----------
export const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? .85, metalness: o.metal ?? 0, emissive: o.glow ?? 0, emissiveIntensity: o.glowI ?? 1, map: o.map ?? null, emissiveMap: o.glowMap ?? null, side: o.double ? THREE.DoubleSide : THREE.FrontSide, flatShading: !!o.flat, transparent: o.alpha != null, opacity: o.alpha ?? 1 });

/** Facade with a real grid of windows that light up at night. No textures; works on any upright shape.
 *  w,h: window cell size in world units. lit: share of windows lit. polar: for round plans (centred on its own origin).
 *  Returned material has .boost (uniform): 0..1 lights extra windows, and .show (uniform): 0..1 runs a light show up the tower. */
export function windows({ wall = '#cfc6b8', glass = '#2c4257', light = '#ffd9a0', w = 2, h = 2.4, lit = .45, rough = .55, metal = .1, fill = .68, polar = false, showColors = ['#ffffff', '#58c8ff'] } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: wall, roughness: rough, metalness: metal });
  const u = { uT: U.time, uN: U.night, uGlass: { value: col(glass) }, uLight: { value: col(light) }, uCell: { value: new THREE.Vector4(w, h, lit, fill) }, uBoost: { value: 0 }, uShow: { value: 0 }, uA: { value: col(showColors[0]) }, uB: { value: col(showColors[1]) } };
  m.boost = u.uBoost; m.show = u.uShow;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vKW; varying vec3 vKN; varying vec3 vKL;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 kw = vec4(transformed,1.); vec3 kn = objectNormal;
        #ifdef USE_INSTANCING
          kw = instanceMatrix*kw; kn = mat3(instanceMatrix)*kn;
        #endif
        vKL = kw.xyz; vKW = (modelMatrix*kw).xyz; vKN = normalize(kn);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vKW; varying vec3 vKN; varying vec3 vKL; uniform float uT,uN,uBoost,uShow; uniform vec3 uGlass,uLight,uA,uB; uniform vec4 uCell;
        float kh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
        float kMask=0.,kLit=0.; `)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 an=abs(vKN); float side=1.-smoothstep(.55,.75,an.y);
          float kx=${polar ? 'atan(vKL.z,vKL.x)*max(4.,length(vKL.xz))' : '(an.x>an.z?vKL.z:vKL.x)'};
          vec2 p=vec2(kx/uCell.x, vKL.y/uCell.y); vec2 id=floor(p), f=fract(p);
          float aa=max(fwidth(vKL.y)/uCell.y, length(fwidth(vKL.xz))/uCell.x);
          float e=(1.-uCell.w)*.5, s=clamp(aa,.02,.4);
          float k=smoothstep(e-s,e+s,f.x)*smoothstep(e-s,e+s,1.-f.x)*smoothstep(e-s,e+s,f.y)*smoothstep(e-s,e+s,1.-f.y);
          float far=smoothstep(.35,1.1,aa); k=mix(k,uCell.w*uCell.w,far);
          float share=clamp(uCell.z+uBoost*.4,0.,1.); float r=kh(id+floor(vKW.xz*0.)+vec2(3.1,7.7));
          kLit=mix(step(1.-share,r)*(.55+.45*kh(id.yx+9.)),share*.75,far); kMask=k*side;
          diffuseColor.rgb=mix(diffuseColor.rgb,uGlass,kMask*.85); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.16,kMask);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.55,kMask);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += uLight*kMask*kLit*uN*1.05;
        if(uShow>.001){ float b=.5+.5*sin(vKL.y*.16-uT*2.6); float q=pow(.5+.5*sin(vKL.y*.42+uT*1.7+atan(vKL.z,vKL.x)*2.),6.);
          totalEmissiveRadiance += mix(uB,uA,b)*(.05+.2*b*b+.75*q)*uShow*(.35+.65*uN)*(1.-smoothstep(.7,.9,abs(vKN.y))); }`);
  };
  m.customProgramCacheKey = () => 'kw' + polar;
  return m;
}

export function canvasTexture(w, h, draw, { repeat, color = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (color) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); } return t;
}

// ---------- shapes ----------
export const box = (w, h, d, m, x = 0, y = 0, z = 0) => mesh(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), m, x, y, z);
export const cyl = (r0, r1, h, m, x = 0, y = 0, z = 0, seg = 24) => mesh(new THREE.CylinderGeometry(r1, r0, h, seg).translate(0, h / 2, 0), m, x, y, z);
export const ball = (r, m, x = 0, y = 0, z = 0) => mesh(new THREE.SphereGeometry(r, 28, 18), m, x, y, z);
export const lathe = (pts, m, x = 0, y = 0, z = 0, seg = 40) => mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg), m, x, y, z);
export function extrude(points, depth, m, { holes = [], bevel = 0, x = 0, y = 0, z = 0 } = {}) {
  const s = new THREE.Shape(points.map(p => new THREE.Vector2(...p)));
  holes.forEach(h => s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(...p)))));
  return mesh(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 24 }).translate(0, 0, -depth / 2), m, x, y, z);
}
export const tube = (pts, r, m, seg = 64) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : V(...p))), seg, r, 8), m);
/** Any surface from f(u,v) -> [x,y,z], u and v in 0..1. The way to model shells, sails, twisted towers, domes. */
export function surface(f, nu, nv, m) {
  const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const q = f(uv.getX(i), uv.getY(i)); p.setXYZ(i, q[0], q[1], q[2]); }
  g.computeVertexNormals(); return mesh(g, m);
}
/** Many copies in one draw call. items: {x,y,z,sx,sy,sz,r (turn about y),color} */
export function copies(geo, material, items) {
  const m = new THREE.InstancedMesh(geo, material, items.length), o = new THREE.Object3D(), c = new THREE.Color();
  items.forEach((t, i) => { o.position.set(t.x || 0, t.y || 0, t.z || 0); o.rotation.set(t.rx || 0, t.r || 0, t.rz || 0); o.scale.set(t.sx ?? t.s ?? 1, t.sy ?? t.s ?? 1, t.sz ?? t.s ?? 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (t.color) m.setColorAt(i, c.set(t.color)); });
  m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m;
}
const unitBox = () => new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0);
export const boxes = (items, material) => copies(unitBox(), material, items);

// ---------- land ----------
/** Low island with an irregular shore. r: radius, or [rx, rz]. */
export function island(r, { color = '#d9bf94', wet = '#9c8560', h = 1.6, rough = .1, seed = 1, seg = 96 } = {}) {
  const [rx, rz] = Array.isArray(r) ? r : [r, r], rings = 14, g = new THREE.BufferGeometry(), P = [], C = [], I = [], a = col(color), b = col(wet), c = new THREE.Color();
  for (let j = 0; j <= rings; j++) for (let i = 0; i < seg; i++) {
    const t = i / seg * Math.PI * 2, e = 1 + (noise2(Math.cos(t) * 3 + seed * 7, Math.sin(t) * 3) - .5) * rough * 2, k = j / rings;
    P.push(Math.cos(t) * rx * k * e, h - Math.pow(k, 7) * (h + 1.4), Math.sin(t) * rz * k * e);
    c.copy(a).lerp(b, smooth(.88, .99, k)).multiplyScalar(.94 + .12 * noise2(P.at(-3) * .3, P.at(-1) * .3)); C.push(c.r, c.g, c.b);
    if (j < rings) { const n = (i + 1) % seg, p = j * seg; I.push(p + i, p + n, p + seg + i, p + n, p + seg + n, p + seg + i); }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
  const m = mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: THREE.DoubleSide })); m.castShadow = false; return m;
}
/** Rolling land from height(x,z). Good for dunes, hills, a mountain. size: full width. */
export function terrain(size, seg, height, { color = '#d9964f', high = null, range = 20, rough = .95 } = {}) {
  const g = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2), p = g.attributes.position, C = [], a = col(color), b = col(high || color), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const y = height(p.getX(i), p.getZ(i)); p.setY(i, y); c.copy(a).lerp(b, clamp(y / range)); C.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals();
  return mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough }));
}

// ---------- city filler ----------
/** Background towers on an arc or in a box, in one draw call. arc: [from,to] radians, r: [near,far]. 0 rad = +x, PI/2 = +z. */
export function skyline({ n = 60, r = [90, 150], arc = [-Math.PI, 0], h = [10, 50], w = [6, 12], seed = 1, y = 0, tall = 2, ...win } = {}) {
  const q = rng(seed), it = []; const tones = ['#ffffff', '#e9e4da', '#d5dbe2', '#f3e8d6'];
  for (let i = 0; i < n; i++) { const a = lerp(arc[0], arc[1], q()), d = lerp(r[0], r[1], q()), s = lerp(w[0], w[1], q()), H = lerp(h[0], h[1], Math.pow(q(), tall));
    it.push({ x: Math.cos(a) * d, y, z: Math.sin(a) * d, sx: s, sz: s * lerp(.7, 1.3, q()), sy: H, r: q() * .6, color: tones[i % 4] });
    if (q() > .5) it.push({ x: it.at(-1).x, y: y + H, z: it.at(-1).z, sx: s * .6, sz: s * .6, sy: H * .16, r: it.at(-1).r, color: tones[i % 4] }); }
  return boxes(it, windows({ wall: '#d3d6d8', glass: '#7f99ae', w: 1.35, h: 1.7, lit: .3, fill: .74, ...win }));
}
/** Date palms (or any crown tree with your own colours). at: [[x,z,scale?],...] */
export function palms(at, { y = 1.4, trunk = '#8a6a48', leaf = '#4f7a3a' } = {}) {
  const t = new THREE.CylinderGeometry(.16, .3, 6, 7).translate(0, 3, 0), P = [], I = [];
  for (let k = 0; k < 13; k++) { const a = k / 13 * Math.PI * 2 + (k % 2) * .2, up = k % 3 === 0 ? 1.3 : .5, L = 3.4; let base = P.length / 3;
    for (let j = 0; j <= 6; j++) { const u = j / 6, r = L * u, yy = 6 + up * Math.sin(u * 2) - 2.3 * u * u, wd = .42 * Math.sin(Math.PI * Math.min(1, u * .85 + .15)); const cx = Math.cos(a) * r, cz = Math.sin(a) * r, nx = -Math.sin(a) * wd, nz = Math.cos(a) * wd;
      P.push(cx + nx, yy - .22, cz + nz, cx, yy, cz, cx - nx, yy - .22, cz - nz); if (j < 6) for (const o of [0, 1]) { const b = base + j * 3 + o; I.push(b, b + 1, b + 3, b + 1, b + 4, b + 3); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const it = at.map(([x, z, s = 1], i) => ({ x, y, z, s, r: i * 1.7 }));
  return group(copies(t, mat(trunk), it), copies(g, mat(leaf, { double: true, rough: .7 }), it));
}
/** Round-crowned trees. */
export function trees(at, { y = 1.4, trunk = '#5b4636', leaf = '#57803f', s = 1 } = {}) {
  const it = at.map(([x, z, k = 1], i) => ({ x, y, z, s: k * s, r: i })); const q = rng(4);
  const crown = it.flatMap(t => [0, 1, 2, 3].map(() => ({ x: t.x + (q() - .5) * 1.8 * t.s, y: y + (3.2 + q() * 1.2) * t.s, z: t.z + (q() - .5) * 1.8 * t.s, s: t.s * (1 + q() * .6) })));
  return group(copies(new THREE.CylinderGeometry(.18, .28, 3, 6).translate(0, 1.5, 0), mat(trunk), it), copies(new THREE.IcosahedronGeometry(1, 1), mat(leaf, { flat: true }), crown));
}

// ---------- light and particles (all animate on the GPU) ----------
function points(attrs, n, vs, fs, uniforms) {
  const g = new THREE.BufferGeometry(); for (const k in attrs) g.setAttribute(k, new THREE.Float32BufferAttribute(attrs[k], attrs[k].length / n));
  if (!attrs.position) g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uT: U.time, uN: U.night, uPx: U.px, ...uniforms }, vertexShader: 'uniform float uT,uN,uPx;varying vec4 vC;\n' + vs, fragmentShader: 'varying vec4 vC;\n' + (fs || 'void main(){float d=length(gl_PointCoord-.5)*2.;float a=pow(max(0.,1.-d),2.2)+smoothstep(.34,.1,d)*.9;gl_FragColor=vec4(vC.rgb*a*vC.a,1.);}'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.frustumCulled = false; return m;
}
const TAIL = 'vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;float dz=-mv.z;float haze=exp(-dz*.0016)*smoothstep(12.,60.,dz);';
/** Glowing lamps. at: [[x,y,z],...]. .on (uniform) 0..1; day: how visible they are before dark. */
export function lamps(at, { color = '#ffb35c', size = 1.6, day = .0, on = 1, flicker = .15 } = {}) {
  const c = col(color), k = { value: on }, n = at.length, seed = at.map((_, i) => (i * .618) % 1);
  const m = points({ position: at.flat(), aS: seed }, n, `attribute float aS;uniform float uK,uSize,uDay,uF;uniform vec3 uC;void main(){vec3 p=position;${TAIL}
    float on=smoothstep(aS*.6,aS*.6+.4,uK)*mix(uDay,1.,uN)*(1.-uF+uF*sin(uT*(3.+aS*5.)+aS*40.));vC=vec4(uC,on*haze*1.3);gl_PointSize=min(uPx*.05,uSize*uPx/dz*1.6);}`, null, { uK: k, uC: { value: c }, uSize: { value: size }, uDay: { value: day }, uF: { value: flicker } });
  m.on = k; return m;
}
/** Things that drift upward: sky lanterns, embers, petals (fall: true). .on 0..1 */
export function drift({ n = 80, r = 40, h = 70, color = '#ffb35c', size = 1.8, speed = .03, fall = false, day = .35, seed = 3 } = {}) {
  const q = rng(seed), A = [], k = { value: 0 }; for (let i = 0; i < n; i++) { const a = q() * 6.283, d = Math.sqrt(q()) * r; A.push(Math.cos(a) * d, q(), Math.sin(a) * d, q()); }
  const m = points({ aP: A }, n, `attribute vec4 aP;uniform float uK,uH,uSp,uSize,uDay;uniform vec3 uC;void main(){float t=fract(aP.y+uT*uSp*(.6+aP.w*.8));float y=${fall ? '1.-t' : 't'};
    vec3 p=vec3(aP.x+sin(uT*.4+aP.w*30.)*3.,y*uH,aP.z+cos(uT*.33+aP.w*20.)*3.);${TAIL}vC=vec4(uC,uK*smoothstep(0.,.08,t)*smoothstep(1.,.75,t)*mix(uDay,1.,uN)*haze*1.2);gl_PointSize=min(uPx*.045,uSize*(.6+aP.w*.8)*uPx/dz*1.6);}`, null, { uK: k, uH: { value: h }, uSp: { value: speed }, uSize: { value: size }, uDay: { value: day }, uC: { value: col(color) } });
  m.on = k; return m;
}
/** Water jets. jets: [[x,z,height],...]. .on 0..1 */
export function fountain(jets, { per = 60, color = '#dff1ff', size = .7, spread = .06 } = {}) {
  const q = rng(8), A = [], B = [], k = { value: 0 }; jets.forEach(([x, z, h], j) => { for (let i = 0; i < per; i++) { A.push(x, z, h, j / jets.length); const a = q() * 6.283, s = Math.sqrt(q()) * spread; B.push(q(), Math.cos(a) * s, Math.sin(a) * s, .8 + q() * .2); } });
  const m = points({ aA: A, aB: B }, A.length / 4, `attribute vec4 aA,aB;uniform float uK,uSize;uniform vec3 uC;void main(){float t=fract(aB.x+uT*.5);float pulse=.45+.55*pow(.5+.5*sin(uT*1.1+aA.w*12.566),2.);float H=aA.z*uK*pulse*aB.w;
    float y=4.*H*t*(1.-t);vec3 p=vec3(aA.x+aB.y*H*t,y+.3,aA.y+aB.z*H*t);${TAIL}vC=vec4(uC,uK*(.2+.16*uN)*haze*(1.-.5*t));gl_PointSize=min(60.,uSize*(1.+t)*uPx/dz*1.6);}`, null, { uK: k, uSize: { value: size }, uC: { value: col(color) } });
  m.on = k; return m;
}
/** Fireworks above (0,0,0). .on 0..1 */
export function fireworks({ shells = 9, per = 110, r = 26, h = [90, 150], spread = 90, colors = ['#ffd27a', '#ff6f91', '#7ad7ff', '#ffffff', '#b58cff'], size = 1.7 } = {}) {
  const q = rng(21), A = [], B = [], C = [], k = { value: 0 };
  for (let s = 0; s < shells; s++) { const x = (q() - .5) * 2 * spread, y = lerp(h[0], h[1], q()), z = (q() - .5) * spread * .6, c = col(colors[s % colors.length]), R = r * (.7 + q() * .6);
    for (let i = 0; i < per; i++) { const u = q() * 2 - 1, a = q() * 6.283, w = Math.sqrt(1 - u * u); A.push(x, y, z, s / shells); B.push(Math.cos(a) * w * R, u * R, Math.sin(a) * w * R, .85 + q() * .15); C.push(c.r, c.g, c.b); } }
  const m = points({ aA: A, aB: B, aC: C }, C.length / 3, `attribute vec4 aA,aB;attribute vec3 aC;uniform float uK,uSize;void main(){float t=fract(uT*.27+aA.w);float up=smoothstep(0.,.22,t),b=clamp((t-.22)/.78,0.,1.);float e=1.-pow(1.-b,3.);
    vec3 p=vec3(aA.x,aA.y*up,aA.z)+aB.xyz*e*aB.w;p.y-=b*b*14.;${TAIL}float a=t<.22?.006:smoothstep(0.,.1,b)*pow(1.-b,1.6)*(.7+.3*sin(uT*30.+aB.x*9.));vC=vec4(mix(vec3(1.),aC,smoothstep(0.,.12,b)),a*uK*1.7*haze);gl_PointSize=min(uPx*.03,uSize*(1.2-.6*b)*uPx/dz*1.6);}`, null, { uK: k, uSize: { value: size } });
  m.on = k; return m;
}
/** Ribbons of moving light along paths: wind, traffic, metro lines. paths: arrays of [x,y,z]. .on 0..1 */
export function streams(paths, { color = '#ffffff', width = .22, speed = .25, dash = 2, day = .7, seg = 80 } = {}) {
  const k = { value: 0 }, c = { value: col(color) }, g = new THREE.Group();
  const m = new THREE.ShaderMaterial({ uniforms: { uT: U.time, uN: U.night, uK: k, uC: c, uP: { value: new THREE.Vector3(speed, dash, day) } }, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 vU;uniform float uT,uN,uK;uniform vec3 uC,uP;void main(){float d=fract(vU.x*uP.y-uT*uP.x);float a=pow(d,3.)*smoothstep(1.,.94,d)*smoothstep(0.,.08,vU.x)*smoothstep(1.,.92,vU.x);gl_FragColor=vec4(uC*a*uK*mix(uP.z,1.3,uN),1.);}', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  paths.forEach(p => { const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q => V(...q))), seg, width, 5), m); g.add(t); }); g.on = k; g.color = c; return g;
}
/** A loose flock circling (0,h,0). */
export function birds({ n = 14, r = 40, h = 40, color = '#ffffff', s = 1, speed = .18 } = {}) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .5, 0, 0, -.5, 1.6, .25, -.3, 0, 0, .5, -1.6, .25, -.3, 0, 0, -.5], 3)); g.computeVertexNormals();
  const m = copies(g, mat(color, { double: true }), Array.from({ length: n }, () => ({}))), o = new THREE.Object3D(); m.castShadow = false;
  m.tick = t => { for (let i = 0; i < n; i++) { const a = t * speed + i * .13 + Math.sin(i * 5.1) * .5, R = r * (1 + .25 * Math.sin(i * 2.3)); o.position.set(Math.cos(a) * R, h + Math.sin(t * .5 + i) * 3 + (i % 5) * 1.6, Math.sin(a) * R); o.rotation.set(0, -a, Math.sin(t * .3 + i) * .2); const f = .35 + .65 * Math.abs(Math.sin(t * 4 + i * 1.9)); o.scale.set(s * f, s * (1.5 - f), s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.instanceMatrix.needsUpdate = true; };
  return m;
}
