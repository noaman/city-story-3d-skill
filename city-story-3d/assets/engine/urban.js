// urban.js: a continuous modern city. Ground with streets, highways with traffic, metro, sleek towers.
import { THREE, U, lerp, clamp, rng, group, mesh, mat, windows, copies, boxes, lamps, palms, surface } from './kit.js';
const HASH = 'float uh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}';
export const inside = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [d, e] = poly[j]; if ((b > z) !== (e > z) && x < (d - a) * (z - b) / (e - b) + a) c = !c; } return c; };
/** Rounded water outline for cityGround holes */
export const basin = (x0, x1, z0, z1, r = 40) => { const o = []; r = Math.min(r, (x1 - x0) / 2 - .1, (z1 - z0) / 2 - .1); for (const [cx, cz, a] of [[x1 - r, z1 - r, 0], [x0 + r, z1 - r, 1], [x0 + r, z0 + r, 2], [x1 - r, z0 + r, 3]]) for (let i = 0; i <= 10; i++) { const t = (a + i / 10) * Math.PI / 2; o.push([cx + Math.cos(t) * r, cz + Math.sin(t) * r]); } return o; };

/** Solid land with a street grid, small traffic and street light, all in one draw call.
 *  bounds [x0,x1,z0,z1]; water: outlines cut out of it; zones: [x,z,radius,kind] kind 1 sand, 2 park, 3 plaza (no streets there). */
export function cityGround({ bounds, water = [], zones = [], block = 48, road = 9, y = 1.5, paving = '#b9b4a8', asphalt = '#3b4048' }) {
  const [x0, x1, z0, z1] = bounds, s = new THREE.Shape([[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(p => new THREE.Vector2(p[0], -p[1])));
  water.forEach(w => s.holes.push(new THREE.Path(w.map(p => new THREE.Vector2(p[0], -p[1])))));
  const g = new THREE.ExtrudeGeometry(s, { depth: 5, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y - 5, 0), m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .92 }), Z = Array.from({ length: 12 }, (_, i) => new THREE.Vector4(...(zones[i] || [0, 0, 0, 0])));
  m.onBeforeCompile = o => { Object.assign(o.uniforms, { uT: U.time, uN: U.night, uZ: { value: Z }, uG: { value: new THREE.Vector2(block, road) }, uP: { value: new THREE.Color(paving) }, uA: { value: new THREE.Color(asphalt) } });
    o.vertexShader = o.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;varying vec3 vGn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=(modelMatrix*vec4(transformed,1.)).xyz;vGn=normal;');
    o.fragmentShader = o.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vG;varying vec3 vGn;uniform float uT,uN;uniform vec4 uZ[12];uniform vec2 uG;uniform vec3 uP,uA;vec3 gGlow=vec3(0.);${HASH}
      float ln(float d,float w,float a){return 1.-smoothstep(w-a,w+a,abs(d));}
      void street(float d,float s,float id,float a,inout vec3 c){ // d: across, s: along
        float R=uG.y*.5;float in_=1.-smoothstep(R-a,R+a,abs(d));if(in_<.01)return;vec3 k=uA*(.93+.14*uh(floor(vec2(d,s)*.7)));
        k=mix(k,vec3(.86),ln(d,.09,a)*step(.45,fract(s*.16))*.85);k=mix(k,vec3(.8),ln(abs(d)-R+.5,.07,a)*.7);
        float dir=sign(d),q=s/9.+dir*uT*(.75+.3*uh(vec2(id,dir)))+uh(vec2(id,dir*3.))*50.;float n=floor(q),f=fract(q)-.5,on=step(.55,uh(vec2(n,id+dir)));
        float body=on*(1.-smoothstep(.2,.2+a*.2,abs(f)))*(1.-smoothstep(.78,.78+a,abs(abs(d)-R*.5)));float h=uh(vec2(n,id*2.));vec3 car=h<.5?vec3(.92):h<.7?vec3(.08):h<.85?vec3(.5,.53,.56):h<.93?vec3(.6,.06,.05):vec3(.85,.75,.5);
        k=mix(k,car,body);float fr=-dir*f;gGlow+=in_*on*uN*(vec3(1.,.93,.78)*exp(-pow((fr-.3)*7.,2.))+vec3(1.,.08,.04)*exp(-pow((fr+.25)*12.,2.))*.8)*exp(-pow((abs(d)-R*.5)*1.1,2.))*1.1;
        float lp=exp(-pow((fract(s/16.)-.5)*3.2,2.))*exp(-pow((abs(d)-R)*.32,2.));gGlow+=in_*uN*vec3(1.,.66,.32)*lp*.16;c=mix(c,k,in_);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 w=vG.xz,g=w/uG.x,id=floor(g),f=(fract(g)-.5)*uG.x;vec2 e=uG.x*.5-abs(f);float a=clamp(length(fwidth(w))*.5,.02,3.),far=smoothstep(1.2,4.5,a);
        float h=uh(id+.5);vec3 plot=h<.38?vec3(.30,.41,.20):h<.5?vec3(.70,.60,.45):h<.7?uP:uP*.86;plot*=.94+.12*uh(floor(w*.5));vec2 sl=abs(fract(f/4.875)-.5);plot*=1.-.09*step(.44,h)*(1.-smoothstep(0.,.05+a*.3,.5-max(sl.x,sl.y)))*(1.-far);
        float edge=min(e.x,e.y)-uG.y*.5;vec3 c=mix(vec3(.72,.7,.66),plot,smoothstep(1.7-a,1.7+a,edge));
        vec2 sg=sign(f);vec2 rid=id+max(sg,vec2(0.));vec3 c2=c;if(e.x<e.y+.0)street(-e.x*sg.x,w.y,rid.x*7.+1.,a,c2);else street(e.y*sg.y,w.x,rid.y*7.+4.,a,c2);
        float cross=(1.-smoothstep(uG.y*.5-a,uG.y*.5+a,max(e.x,e.y)));c2=mix(c2,uA,cross);gGlow*=1.-cross;
        for(int i=0;i<12;i++){vec4 z=uZ[i];if(z.z<1.)continue;float d=length(w-z.xy);float k=1.-smoothstep(z.z-7.,z.z,d+5.*sin(atan(w.y-z.y,w.x-z.x)*5.));vec3 zc=z.w<1.5?vec3(.80,.62,.40):z.w<2.5?vec3(.31,.44,.2):vec3(.74,.71,.66);zc*=.93+.1*uh(floor(w*.8));if(z.w>2.5)zc*=1.-.1*step(.94,fract(d*.16));c2=mix(c2,zc,k);gGlow*=1.-k;}
        float up=step(.5,vGn.y);diffuseColor.rgb=mix(vec3(.62,.59,.53),c2,up);gGlow*=up; }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gGlow*1.5;'); };
  const r = mesh(g, m); r.castShadow = false; return r;
}

/** Divided highway through [x,y,z] points, with lanes, median palms, lights, piers where raised, and moving cars.
 *  .near(x,z) distance to it. Call .tick(t, camera) every frame. metro: true adds a rail line beside it. */
export function highway(pts, { lanes = 5, lane = 3.1, cars = 170, metro = true, metroSide = 1, seed = 1, stations = [], taxi = true } = {}) {
  const g = group(), curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal'), L = curve.getLength(), n = Math.round(L / 5), P = curve.getSpacedPoints(n), q = rng(seed), W = lanes * lane + 2.6, T = P.map((p, i) => P[Math.min(n, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize());
  const at = (s, off, up, out) => { const u = clamp(s / L * n, 0, n - 1.001), i = Math.floor(u), f = u - i; out.lerpVectors(P[i], P[i + 1], f); const t = T[i]; out.x -= t.z * off; out.z += t.x * off; out.y += up; return Math.atan2(lerp(t.x, T[i + 1].x, f), lerp(t.z, T[i + 1].z, f)); };
  const ribbon = (half, off, up, thick, m) => { const V = [], N = [], I = [], X = [], v = new THREE.Vector3(); for (let i = 0; i <= n; i++) { const prof = [[-half, -thick], [-half, 0], [half, 0], [half, -thick]]; prof.forEach(([a, b], j) => { at(i / n * L, off + a, up + b, v); V.push(v.x, v.y, v.z); X.push(i / n * L, a); }); if (i < n) for (let j = 0; j < 3; j++) { const b = i * 4 + j; I.push(b, b + 1, b + 4, b + 1, b + 5, b + 4); } } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(X, 2)); o.setIndex(I); const f = o.toNonIndexed(); f.computeVertexNormals(); const r = mesh(f, m); r.frustumCulled = false; return r; };
  const tar = new THREE.MeshStandardMaterial({ color: '#fff', roughness: .7, side: THREE.DoubleSide }); tar.onBeforeCompile = o => { Object.assign(o.uniforms, { uN: U.night, uL: { value: new THREE.Vector3(lanes, lane, W) } }); o.vertexShader = o.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vR;varying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=uv;vUp=abs(normal.y);');
    o.fragmentShader = o.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vR;varying float vUp;uniform float uN;uniform vec3 uL;vec3 hGlow=vec3(0.);`).replace('#include <color_fragment>', `#include <color_fragment>
      { float d=abs(vR.y),a=clamp(fwidth(vR.y)*.7,.02,1.2),l=(d-1.5)/uL.y;vec3 c=vec3(.155,.17,.19);float k=abs(fract(l+.5)-.5)*uL.y;float dash=step(.5,fract(vR.x*.1));float inl=step(.5,l)*step(l,uL.x-.5);
        c=mix(c,vec3(.9),(1.-smoothstep(.09,.09+a,k))*dash*inl*.9);c=mix(c,vec3(.95,.8,.35),1.-smoothstep(.08,.08+a,abs(d-1.5)));c=mix(c,vec3(.92),1.-smoothstep(.09,.09+a,abs(d-1.5-uL.x*uL.y)));c=mix(vec3(.36,.45,.24),c,smoothstep(1.-a,1.+a,d));c=mix(c,vec3(.8,.78,.74),smoothstep(uL.z-.7-a,uL.z-.7+a,d));
        float up=step(.5,vUp);diffuseColor.rgb=mix(vec3(.78,.76,.72),c,up);hGlow=uN*(vec3(1.,.72,.4)*.075*up*smoothstep(uL.z,1.,d)+vec3(.35,.85,1.)*(1.-smoothstep(.1,.16+a,abs(d-uL.z+.35)))*up*.9); }`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=hGlow;'); };
  g.add(ribbon(W, 0, 0, 1.1, tar));
  const v = new THREE.Vector3(), pier = [], pole = [], arm = [], light = [], trees = []; for (let s = 10; s < L - 10; s += 26) { const a = at(s, 0, 0, v); if (v.y > 4) for (const o of [-W * .55, W * .55]) { const w = new THREE.Vector3(); at(s, o, 0, w); pier.push({ x: w.x, y: -3, z: w.z, sx: 2, sz: 2.6, sy: w.y + 2, r: a }); } pole.push({ x: v.x, y: v.y, z: v.z, sx: .16, sz: .16, sy: 8 }); arm.push({ x: v.x, y: v.y + 8, z: v.z, sx: 9, sy: .16, sz: .22, r: a }); for (const o of [-4.4, 4.4]) { const w = new THREE.Vector3(); at(s, o, 7.8, w); light.push([w.x, w.y, w.z]); } if (v.y < 4) for (const o of [9, 17]) { const w = new THREE.Vector3(); at(s + o, 0, 0, w); trees.push([w.x, w.z, .85]); } }
  if (pier.length) g.add(boxes(pier, mat('#cdc8bd'))); g.add(boxes([...pole, ...arm], mat('#dfe3e6', { metal: .4, rough: .4 })), lamps(light, { color: '#ffd9a0', size: 1.7 }), palms(trees, { y: 2 }));
  // cars: one matrix buffer shared by body, glass and lights
  const box3 = (w, h, d, y, z) => new THREE.BoxGeometry(w, h, d).translate(0, y, z), paints = ['#f4f5f6', '#f4f5f6', '#dfe3e6', '#15171b', '#8d959c', '#b3201c', '#24476b', '#f0e4c4'], N = cars, info = Array.from({ length: N }, (_, i) => { const l = i % (lanes * 2), dir = l < lanes ? 1 : -1, big = q() < .06; return { s: q() * 1e4, off: dir * (1.5 + (l % lanes + .5) * lane) * metroSide, dir, v: 25 + (lanes - l % lanes) * 3 + q() * 7, k: big ? 1.7 : .95 + q() * .2, c: big ? '#e9e6df' : paints[Math.floor(q() * paints.length)] }; });
  const body = copies(box3(1.75, .72, 4.3, .62, 0), mat('#fff', { rough: .25, metal: .25 }), info.map(i => ({ color: i.c }))), top = copies(box3(1.5, .56, 2.3, 1.22, -.2), mat('#fff', { rough: .15, metal: .5 }), info.map(i => ({ color: taxi && i.c === '#f0e4c4' ? '#b3201c' : '#1c242c' }))), head = mat('#fff', { glow: '#fff3d8' }), tail = mat('#5a0f0c', { glow: '#ff2418' }), hm = copies(box3(1.5, .2, .1, .68, 2.17), head, info.map(() => ({}))), tm = copies(box3(1.5, .2, .1, .72, -2.17), tail, info.map(() => ({}))); [top, hm, tm].forEach(m => { m.instanceMatrix = body.instanceMatrix; m.castShadow = false; }); g.add(body, top, hm, tm);
  // metro
  const trains = []; const mo = (W + 9) * metroSide, my = 8.5; if (metro) { g.add(ribbon(2.7, mo, my, 1.5, mat('#e6e2d8', { double: true, rough: .6 }))); const pp = []; for (let s = 6; s < L - 6; s += 30) { const a = at(s, mo, 0, v); pp.push({ x: v.x, y: -3, z: v.z, sx: 1.9, sz: 1.9, sy: v.y + my + 1.6, r: a }); } g.add(copies(new THREE.CylinderGeometry(.5, .62, 1, 12).translate(0, .5, 0), mat('#d8d4ca'), pp));
    const cb = mat('#f2f5f7', { rough: .22, metal: .3 }), cg = mat('#17303f', { rough: .1, metal: .6, glow: '#bfe9ff', glowI: .1 }), cs = mat('#2f8fc4', { rough: .3 }); trains.push(cb, cg); for (let k = 0; k < 2; k++) for (let i = 0; i < 5; i++) { const c = group(mesh(box3(2.7, 2.7, 10.6, 1.7, 0), cb), mesh(box3(2.76, 1, 10, 2.05, 0), cg), mesh(box3(2.78, .3, 10.6, .85, 0), cs)); c.userData = { k, i }; g.add(c); trains.push(c); }
    for (const sx of stations) { let bi = 0, bd = 1e9; P.forEach((p, i) => { const d = Math.abs(p.x - sx); if (d < bd) { bd = d; bi = i; } }); const a = at(bi / n * L, mo, my, v), sh = surface((u, w) => { const z = (u * 2 - 1), r = Math.sqrt(Math.max(0, 1 - z * z)) ** .75, t = w * Math.PI; return [Math.cos(t) * 9 * r, Math.sin(t) * 9 * r - 1.5, z * 30]; }, 44, 18, mat('#d9ab52', { metal: .65, rough: .3, double: true, glow: '#ffbe5c', glowI: .06 })); const st = group(sh, mesh(box3(12, 1, 44, -1.4, 0), mat('#e6e2d8'))); st.position.copy(v); st.rotation.y = a; g.add(st); } }
  const o = new THREE.Object3D(); let cs = 0; g.near = (x, z) => { let d = 1e9; for (let i = 0; i < P.length; i += 3) d = Math.min(d, Math.hypot(P[i].x - x, P[i].z - z)); return d; }; g.at = at; g.length2 = L; g.offset = mo;
  g.tick = (t, cam) => { let bd = 1e12; for (let i = 0; i < P.length; i += 4) { const d = (P[i].x - cam.position.x) ** 2 + (P[i].z - cam.position.z) ** 2; if (d < bd) { bd = d; cs = i / n * L; } } const R = 460, wrap = (s, w) => cs - w + ((s - cs + w) % (2 * w) + 2 * w) % (2 * w); info.forEach((c, i) => { const s = wrap(c.s + c.dir * c.v * t, R), ok = s > 8 && s < L - 8, a = at(s, c.off, .02, o.position); o.rotation.set(0, a + (c.dir > 0 ? 0 : Math.PI), 0); o.scale.setScalar(ok ? c.k : .0001); o.updateMatrix(); body.setMatrixAt(i, o.matrix); }); body.instanceMatrix.needsUpdate = true; head.emissiveIntensity = .2 + 3 * U.night.value; tail.emissiveIntensity = .15 + 2.2 * U.night.value;
    for (const c of trains) if (c.isGroup) { const { k, i } = c.userData, s = wrap(k * 520 + (k ? -1 : 1) * t * 30, 520) + i * 11.1; c.visible = s > 8 && s < L - 8; const a = at(s, mo + (k ? 0 : 0), my, c.position); c.rotation.y = a; } else c.emissiveIntensity = c === trains[1] ? .1 + 1.3 * U.night.value : 1; };
  return g;
}

// ---------- towers ----------
const rr = (r, seg) => { const s = new THREE.Shape(), h = .5; s.moveTo(-h + r, -h); s.lineTo(h - r, -h); s.absarc(h - r, -h + r, r, -Math.PI / 2, 0); s.lineTo(h, h - r); s.absarc(h - r, h - r, r, 0, Math.PI / 2); s.lineTo(-h + r, h); s.absarc(-h + r, h - r, r, Math.PI / 2, Math.PI); s.lineTo(-h, -h + r); s.absarc(-h + r, -h + r, r, Math.PI, Math.PI * 1.5); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, steps: seg, curveSegments: 6 }).rotateX(-Math.PI / 2); };
const bend = (g, f) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const r = f(p.getX(i), clamp(p.getY(i)), p.getZ(i)); p.setXYZ(i, ...r); } g.computeVertexNormals(); return g; };
const SHAPES = () => [
  [rr(.2, 1), { wall: '#dfe6ea', glass: '#3f6b88', w: 7, h: 1.75, fill: .84 }],                                                       // rounded, ribbon glass
  [bend(rr(.06, 16), (x, y, z) => { const k = 1 - .42 * y ** 1.6; return [x * k, y, z * k]; }), { wall: '#aebdc8', glass: '#4b7690', w: 1.6, h: 2, fill: .86 }],  // tapering
  [bend(rr(.16, 26), (x, y, z) => { const a = y * 1.35, c = Math.cos(a), s = Math.sin(a); return [x * c - z * s, y, x * s + z * c]; }), { wall: '#eef1f2', glass: '#5b8298', w: 5, h: 1.9, fill: .74 }], // twisting
  [new THREE.CylinderGeometry(.5, .5, 1, 36).translate(0, .5, 0), { wall: '#c8d5dc', glass: '#35607a', w: 1.7, h: 1.9, fill: .86, polar: false }], // round
  [bend(rr(.03, 1), (x, y, z) => [x, y > .5 ? 1 - (x + .5) * .2 : y, z]), { wall: '#9fb3c0', glass: '#2f5a78', w: 1.5, h: 5.2, fill: .88 }], // blade top
  [bend(rr(.3, 22), (x, y, z) => { const k = Math.cos(Math.max(0, y - .3) / .7 * 1.18) ** .6; return [x * k, y, z * k]; }), { wall: '#e6ebee', glass: '#4d7f9b', w: 6, h: 1.7, fill: .8 }], // bullet
];
/** Sleek towers. at: [{x,z,w,d,h,shape 0..5,r}] ; shape: 0 rounded 1 tapering 2 twisting 3 round 4 blade 5 bullet */
export function towers(at, { y = 1.5, lit = .34, light = '#ffe2b4' } = {}) {
  const g = group(), pod = [], tip = [], red = []; SHAPES().forEach(([geo, win], s) => { const it = at.filter(t => (t.shape ?? 0) === s); if (it.length) g.add(copies(geo, windows({ ...win, lit, light, metal: .35, rough: .3 }), it.map(t => ({ x: t.x, y, z: t.z, sx: t.w, sz: t.d ?? t.w, sy: t.h, r: t.r || 0 })))); });
  for (const t of at) { if (t.h > 34) pod.push({ x: t.x, y, z: t.z, sx: t.w + 6, sz: (t.d ?? t.w) + 6, sy: 4.4 }); if (t.h > 84 && t.shape !== 4) { tip.push({ x: t.x, y: y + t.h * .985, z: t.z, sx: .5, sz: .5, sy: t.h * .15 }); red.push([t.x, y + t.h * 1.135, t.z]); } }
  if (pod.length) g.add(boxes(pod, windows({ wall: '#e9e6df', glass: '#4b6f86', w: 4, h: 4.4, lit: .7, fill: .8 }))); if (tip.length) g.add(boxes(tip, mat('#eef2f4', { metal: .5, rough: .3 })), lamps(red, { color: '#ff3b2f', size: 1.3, flicker: .6 })); return g;
}
/** Fills street-grid plots with towers. height(x,z,random) returns a height, or 0 to leave the plot open. block must match cityGround. */
export function cityBlocks({ x: [x0, x1], z: [z0, z1], height, block = 48, seed = 1, ...o }) {
  const q = rng(seed), T = []; for (let i = Math.ceil(x0 / block); i < x1 / block; i++) for (let j = Math.ceil(z0 / block); j < z1 / block; j++) { const cx = (i + .5) * block, cz = (j + .5) * block, h = height(cx, cz, q()); if (!h) continue; if (h > 46 || q() < .3) { const w = clamp(12 + h * .1, 14, 25) * (.9 + q() * .2); T.push({ x: cx + (q() - .5) * 6, z: cz + (q() - .5) * 6, w, d: w * (.8 + q() * .4), h, shape: Math.floor(q() * 6), r: q() < .25 ? q() : 0 }); } else for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) if (q() > .18) T.push({ x: cx + a * 9.4, z: cz + b * 9.4, w: 12 + q() * 3, d: 12 + q() * 3, h: h * (.55 + q() * .6), shape: [0, 0, 4, 3][Math.floor(q() * 4)] }); }
  return towers(T, o);
}
