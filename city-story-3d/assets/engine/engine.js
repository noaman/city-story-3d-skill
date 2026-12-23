// engine.js: flight, camera, story and interface. City-independent: everything specific comes from city.js.
import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import * as base from './kit.js';
import * as urban from './urban.js';
import { createSky } from './sky.js';
import { weave } from './weave.js';
import { liveAudio, renderScore } from './audio.js';
const kit = { ...base, ...urban }, { U, V, lerp, clamp, smooth, ease } = kit, $ = s => document.querySelector(s), PI = Math.PI;

const UI = { loading: 'Building the city', start: 'Begin', film: 'Watch as a film', sound: 'Best with sound', steer: 'Drag to look around', next: 'Fly on', finish: 'See your postcard', name: 'Your name', save: 'Save postcard', hold: 'To keep the postcard, press and hold it, or right-click it.', again: 'Fly again', sources: 'Sources', stop: 'Stop', pause: 'Pause', play: 'Play', mute: 'Mute', unmute: 'Unmute', from: 'From', legal: 'Places are modelled by hand and simplified. Distances are not to scale.', nogl: 'This story needs 3D graphics, which this browser has turned off. Here it is in words.' };

export async function run(city) {
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, manual = !!window.__manual, stops = city.stops, N = stops.length, langs = Object.keys(city.text);
  let lang = langs[0]; const T = k => city.text[lang][k] ?? (lang === langs[0] ? UI[k] : city.text[lang][k] ?? UI[k]), S = (i, k) => stops[i].text[lang]?.[k] ?? stops[i].text[langs[0]][k];
  const canvas = $('#gl'), size = [1, 1]; let renderer, drag = null, ready = false;
  buildInterface();
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: manual }); } catch { return wordsOnly(); }

  // ---------- stage ----------
  const coarse = matchMedia('(pointer:coarse)').matches; let ratio = Math.min(devicePixelRatio || 1, coarse ? 1.5 : 1.75);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = city.exposure ?? 1; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, 1, 6000), sky = createSky(scene, city.tint), pmrem = new THREE.PMREMGenerator(renderer);
  const water = new Water(new THREE.PlaneGeometry(9000, 9000), { textureWidth: coarse ? 384 : 640, textureHeight: coarse ? 384 : 640, waterNormals: waterNormals(), sunDirection: new THREE.Vector3(), sunColor: 0xffffff, waterColor: 0x1a4a60, distortionScale: 2.2, fog: true });
  water.material.fragmentShader = water.material.fragmentShader.replace('rf0 = 0.3', 'rf0 = 0.13'); water.rotation.x = -PI / 2; water.material.uniforms.size.value = 4.5; scene.add(water);
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: coarse ? 2 : 4 }), composer = new EffectComposer(renderer, target), bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .4, .55, .85);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass());

  // ---------- world ----------
  const gap = city.gap ?? 640, vessel = city.vessel(kit, { weave, N }); scene.add(vessel.group);
  const st = stops.map((s, i) => { const v = { az: 0, el: .2, r: 110, y: 22, sway: .22, ...s.view }; const o = V(...(s.at ?? [i * gap, 0, Math.sin(i * 1.9) * 60]));
    const focus = o.clone().add(V(v.x || 0, v.y, v.z || 0)), dirv = V(Math.sin(v.az), 0, Math.cos(v.az)), side = V(Math.cos(v.az), 0, -Math.sin(v.az));
    const p = s.vessel ?? [.16, 0, .5]; // [right, up, toward camera], as shares of view.r
    const hover = focus.clone().addScaledVector(side, p[0] * v.r).addScaledVector(dirv, p[2] * v.r); hover.y = s.vesselY ?? focus.y + p[1] * v.r;
    const head = v.az + (s.heading ?? city.heading ?? -1.38) + PI, hdir = V(Math.sin(head), 0, Math.cos(head)); return { ...s, v, o, focus, hover, hdir, k: 0, woken: false }; });
  const start = { hover: st[0].hover.clone().add(V(-330, 0, 50)), hdir: V(0, 0, -1), focus: V(), v: { ...st[0].v } };
  start.hover.y = city.opening?.y ?? 3; start.o = start.hover.clone(); const ov = { az: .9, el: .06, r: 34, y: 6, sway: .12, ...city.opening?.view }; start.v = ov; start.focus = start.hover.clone().setY(ov.y); { const h = city.opening?.heading ?? 2.5; start.hdir = V(Math.sin(h), 0, Math.cos(h)); }
  const pad = city.opening?.build?.(kit); if (pad) { pad.position.set(start.hover.x, 0, start.hover.z); scene.add(pad); }
  let done = 0; const progress = () => { $('#load').style.setProperty('--p', done / N); };
  const breath = () => manual ? Promise.resolve() : new Promise(r => setTimeout(r, 16));
  sky.set(city.opening?.hour ?? 5.4, sunAz(-1)); vessel.group.position.copy(start.hover);
  resize(); 
  for (const s of st) { await breath(); s.api = s.build(kit) || {}; const g = s.api.group || s.api; s.g = new THREE.Group(); s.g.add(g); s.g.position.copy(s.o); s.g.visible = false; scene.add(s.g); done++; progress(); }
  const world = city.world?.(kit, { stops: st, start }); if (world) scene.add(world);
  const mids = st.map((s, i) => { const g = city.between?.(kit, i); if (!g) return null; const a = i ? st[i - 1].o : start.hover; g.position.copy(a).lerp(s.o, .5).setY(0); g.visible = false; scene.add(g); return g; });

  // ---------- state ----------
  let shot = null, mode = 'open', at = -1, from = -1, f = 0, dur = 1, t = 0, tm = 0, film = false, paused = false, ended = false, yaw = 0, pitch = 0, yv = 0, zoom = 1, slide = V(), shift = [0, 0], envKey = '', frame = 0, stamp = 0, hour = 0, saz = 0, waking = -1;
  const audio = liveAudio(city.music), pose = { p: V(), l: V() }, A = { p: V(), l: V() }, B = { p: V(), l: V() }, vp = V(), vd = V(0, 0, 1), tmp = V(), look = new THREE.Object3D(), cp = [V(), V(), V(), V()];
  function sunAz(i) { const o = i < 0 ? { view: { az: .9 }, hour: 5.4, ...city.opening } : stops[i], az = o.view?.az ?? 0, h = o.hour; return az + (o.sunAz ?? (h < 7.4 || h > 17.2 ? PI - .24 : .95)); }
  const node = i => i < 0 ? start : st[i], hourOf = i => i < 0 ? (city.opening?.hour ?? 5.4) : st[i].hour;
  function orbit(i, out) { const n = node(i), v = n.v, wide = clamp(1.25 / camera.aspect, 1, i < 0 ? 1.5 : 1.9), r = v.r * zoom * (1 + (wide - 1) * (v.fit ?? .62)), az = v.az + yaw + Math.sin(tm * .11) * v.sway, el = clamp(v.el + pitch, .02, 1.45); out.l.copy(n.focus); out.p.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(r).add(n.focus); out.p.y = Math.max(out.p.y, v.floor ?? 2.2); }
  function bez(a, k, out) { const q = 1 - k; out.set(0, 0, 0).addScaledVector(a[0], q * q * q).addScaledVector(a[1], 3 * q * q * k).addScaledVector(a[2], 3 * q * k * k).addScaledVector(a[3], k * k * k); }
  function go(i) { if (i === at && mode !== 'open' || i < 0 || i >= N) return; from = at; at = i; mode = 'fly'; f = 0; ended = false; yaw %= PI * 2; const a = node(from), b = node(i), d = a.hover.distanceTo(b.hover); dur = calm ? .01 : clamp(d / 72, 6.5, 12) * (film ? .8 : 1);
    cp[0].copy(a.hover); cp[1].copy(a.hover).addScaledVector(a.hdir, d * .3); cp[1].y = Math.max(a.hover.y, b.hover.y) + 18 + (from >= 0 ? a.lift || 0 : 0); cp[2].copy(b.hover).addScaledVector(b.hdir, -d * .34); cp[2].y = b.hover.y + 14 + (b.lift || 0); cp[3].copy(b.hover); if (from < 0 && city.opening?.landed) cp[1].copy(a.hover).add(tmp.set(0, d * .16, 0)).addScaledVector(a.hdir, d * .04); if (pad) pad.visible = from < 0;
    for (let j = 0; j < N; j++) st[j].g.visible = j === i || j === from; mids.forEach((g, j) => g && (g.visible = j === i || j === from)); document.body.classList.add('flying'); panel(false); $('#open').classList.remove('on'); $('#open').inert = true; $('#end').classList.remove('on'); $('#end').inert = true; document.body.classList.remove('ended');
    $('#dest b').textContent = S(i, 'place'); $('#dest i').textContent = st[i].local || ''; $('#dest').classList.add('on'); setTimeout(() => $('#dest').classList.remove('on'), 4200); marks(); if (calm) { $('#veil').classList.add('on'); setTimeout(() => $('#veil').classList.remove('on'), 350); } }
  function arrive() { mode = 'stop'; stamp = tm; if (from >= 0 && from !== at) st[from].g.visible = false; document.body.classList.remove('flying'); if (!film) panel(true); else caption(); }
  function wake() { const s = st[at]; if (mode !== 'stop' || s.woken) return; s.woken = true; waking = at; stamp = tm; audio.chime(); vessel.collect?.(at, stops[at].thread); marks(at); if (!film) { $('#panel').classList.add('swap'); setTimeout(() => { fill(); $('#panel').classList.remove('swap'); }, 450); } }
  function end() { mode = 'end'; stamp = tm; shot = null; ended = true; panel(false); $('#cap').classList.remove('on'); film = false; document.body.classList.remove('film'); document.body.classList.add('ended'); marks(); setTimeout(() => { postcard(); $('#end').inert = false; $('#end').classList.add('on'); }, calm ? 50 : 3200); }
  function next() { if (at === N - 1) end(); else go(at + 1); }

  // ---------- the frame ----------
  function tick(dt) {
    if (paused) return; dt = Math.min(dt, .1); tm += dt; U.time.value = tm; frame++;
    if (mode === 'fly') { f = Math.min(1, f + dt / dur); }
    const k = mode === 'fly' ? ease(f) * .55 + f * .45 : 1, speed = mode === 'fly' ? Math.sin(f * PI) : 0;
    for (const s of st) if (s.woken && s.k < 1) s.k = Math.min(1, s.k + dt / (s.wake ?? 4));
    // vessel
    const n = node(at), bob = Math.sin(tm * .9) * .5; let bank = 0;
    if (mode === 'fly') { bez(cp, k, vp); bez(cp, Math.min(1, k + .004), tmp); if (k < .995) { vd.copy(tmp).sub(vp).normalize(); if (city.pitch != null) { vd.y *= city.pitch; vd.addScaledVector(k < .5 ? node(from).hdir : n.hdir, .3 * Math.abs(1 - 2 * k)).normalize(); } } } else { vp.copy(n.hover); vd.lerp(n.hdir, 1 - Math.pow(.05, dt)).normalize(); }
    vessel.group.position.set(vp.x, vp.y + (mode === 'open' ? (city.opening?.landed ? 0 : bob * .25) : bob), vp.z); look.position.copy(vessel.group.position); look.lookAt(tmp.copy(look.position).add(vd)); vessel.group.quaternion.slerp(look.quaternion, dt > .09 ? 1 : 1 - Math.pow(.002, dt));
    bank = clamp(yv * 4, -.35, .35) * speed; vessel.group.rotateZ((mode === 'open' && city.opening?.landed ? 0 : Math.sin(tm * .7) * .03) + bank); vessel.update?.(tm, dt, speed);
    // camera
    if (mode === 'fly') { orbit(from, A); orbit(at, B); const o = k < .5 ? A : B, w = smooth(0, .24, k) * (1 - smooth(.7, .99, k)), c = city.chase ?? {}, back = c.back ?? 42, up = c.up ?? 10, ahead = c.ahead ?? 14; const az = Math.atan2(vd.x, vd.z) + yaw * .8 + (c.side ?? .62), wide = clamp(1.2 / camera.aspect, 1, 1.7);
      tmp.set(vp.x - Math.sin(az) * back * wide, vp.y + up + pitch * 30 + Math.sin(tm * .5), vp.z - Math.cos(az) * back * wide); pose.p.copy(o.p).lerp(tmp, w); tmp.copy(vp).addScaledVector(vd, ahead); tmp.y += 6; pose.l.copy(o.l).lerp(tmp, w); }
    else { orbit(at, pose); if (mode === 'end') { const e = ease((tm - stamp) / (calm ? .01 : 2.6)), v = { az: st[at].v.az - .12, el: .02, r: 46, y: 9, ...city.end }, r = v.r * clamp(1.3 / camera.aspect, 1, 1.5); tmp.copy(n.hover); tmp.y += v.y; B.l.copy(tmp); B.p.set(Math.sin(v.az + yaw) * Math.cos(v.el), Math.sin(v.el), Math.cos(v.az + yaw) * Math.cos(v.el)).multiplyScalar(r).add(tmp); pose.p.lerp(B.p, e); pose.l.lerp(B.l, e); } }
    pose.p.y = Math.max(pose.p.y, 2); camera.position.copy(pose.p); camera.up.set(0, 1, 0); camera.lookAt(pose.l);
    if (!drag) { yaw += yv * dt * 60; yv *= Math.pow(.92, dt * 60); if (mode === 'fly') { yaw *= Math.pow(.6, dt); pitch *= Math.pow(.6, dt); } }
    // leave room for the words
    const wideScreen = camera.aspect > 1, rtl = document.documentElement.dir === 'rtl' ? -1 : 1, words = !film && (mode === 'open' || mode === 'stop'), goal = mode === 'end' ? [0, 0] : words ? (wideScreen ? [(mode === 'open' ? .2 : .13) * rtl, -.02] : [0, mode === 'open' ? .02 : .15]) : [0, 0];
    for (const j of [0, 1]) shift[j] += (goal[j] - shift[j]) * (dt > .09 ? 1 : 1 - Math.pow(.12, dt)); camera.setViewOffset(size[0], size[1], -shift[0] * size[0], shift[1] * size[1], size[0], size[1]);
    // light
    const kk = smooth(.1, .92, k), h = mode === 'fly' ? lerp(hourOf(from), hourOf(at), kk) : hourOf(at); let a0 = mode === 'fly' ? sunAz(from) : sunAz(at), a1 = sunAz(at), da = ((a1 - a0 + PI * 3) % (PI * 2)) - PI; hour = h; saz = a0 + da * kk; sky.set(h, saz);
    const L = sky.sun, R = mode === 'fly' ? 150 : (n.shadow ?? n.v.r * .95), fo = mode === 'fly' ? vp : n.focus; L.target.position.set(fo.x, 0, fo.z); L.position.copy(L.target.position).addScaledVector(sky.dir, 420); const sc = L.shadow.camera; if (sc.right !== R) { sc.left = sc.bottom = -R; sc.right = sc.top = R; sc.near = 20; sc.far = 900; sc.updateProjectionMatrix(); } if (frame % (coarse ? 4 : 2) === 0 || manual) renderer.shadowMap.needsUpdate = true;
    const w = water.material.uniforms; w.time.value = tm * .55; w.sunDirection.value.copy(sky.dir); w.sunColor.value.copy(sky.u.sunC.value).multiplyScalar(lerp(.9, .35, U.night.value)); w.waterColor.value.copy(sky.water).multiplyScalar(lerp(1.7, 1, U.night.value)); water.position.x = camera.position.x; water.position.z = camera.position.z;
    const key = Math.round(h * 2.5) + '/' + Math.round(saz * 4); if (key !== envKey) { envKey = key; sky.u.disc.value = 0; const e = pmrem.fromScene(sky.envScene, .02, 1, 400); sky.u.disc.value = 1; const old = scene.userData.env; scene.environment = e.texture; scene.environmentIntensity = .55; scene.userData.env = e; old?.dispose(); }
    bloom.strength = lerp(.12, .55, U.night.value); bloom.threshold = lerp(1.0, .7, U.night.value);
    // places
    for (const s of st) if (s.g.visible) s.api.update?.(tm, ease(s.k), dt, U.night.value);
    world?.tick?.(tm, camera); water.visible = [at, mode === 'fly' ? from : at].some(i => i < 0 ? city.opening?.water !== false : st[i].water !== false);
    mids.forEach(g => g?.visible && g.userData.tick?.(tm));
    if (window.__draw !== false) composer.render(dt);
    if (mode === 'fly' && f >= 1) arrive();
    if (film && mode === 'stop') { const e = tm - stamp; if (!st[at].woken && e > 2.4) wake(); else if (st[at].woken && e > (st[at].hold ?? 5.4)) next(); }
    audio.tick(mode === 'open' ? .1 : clamp((at + (st[at]?.k || 0)) / N, .12, 1), speed);
  }

  // ---------- input ----------
  
  canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); document.body.classList.add('looked'); });
  canvas.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; drag = [e.clientX, e.clientY]; yv = -dx * .0042; yaw += yv; pitch = clamp(pitch + dy * .003, -.5, .7); });
  for (const e of ['pointerup', 'pointercancel']) canvas.addEventListener(e, () => { drag = null; });
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoom = clamp(zoom * (1 + e.deltaY * .0008), .62, 1.3); }, { passive: false });
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; if (e.key === 'ArrowLeft') yv = -.02; if (e.key === 'ArrowRight') yv = .02; });
  function resize() { const w = innerWidth || 1280, h = innerHeight || 720; size[0] = w; size[1] = h; camera.aspect = w / h; camera.fov = w > h ? 42 : 52; camera.updateProjectionMatrix(); renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); composer.setPixelRatio(ratio); composer.setSize(w, h); U.px.value = h * ratio; }
  addEventListener('resize', resize);
  $('#start').onclick = () => { audio.start(); go(0); }; $('#film').onclick = () => { audio.start(); startFilm(); };
  $('#act').onclick = () => { if (!st[at].woken) wake(); else next(); };
  $('#again').onclick = () => { st.forEach(s => { s.woken = false; s.k = 0; s.api.update?.(tm, 0, 0, 0); }); vessel.reset?.(); at = N - 1; go(0); };
  $('#mute').onclick = e => { const v = e.currentTarget.getAttribute('aria-pressed') !== 'true'; audio.mute(v); e.currentTarget.setAttribute('aria-pressed', v); names(); };
  $('#pause').onclick = () => { paused = !paused; audio.pause(paused); $('#pause').setAttribute('aria-pressed', paused); names(); };
  document.addEventListener('visibilitychange', () => { audio.pause(document.hidden || paused); });
  function startFilm() { film = true; document.body.classList.add('film'); $('#open').classList.remove('on'); go(0); }
  if ($('#lang')) $('#lang').onclick = () => { lang = langs[(langs.indexOf(lang) + 1) % langs.length]; words(); };

  // ---------- words ----------
  function buildInterface() { $('#ribbon').append(...stops.map((s, i) => { const b = document.createElement('button'), c = document.createElement('canvas'); b.type = 'button'; c.width = 320; c.height = 28; const x = c.getContext('2d'); for (let j = 0; j < 1; j++) weave(x, s.thread, 0, 0, 320, 28); b.style.setProperty('--w', `url(${c.toDataURL()})`); b.innerHTML = '<i></i><span></span>'; b.onclick = () => api.jump(i); return b; })); if (langs.length < 2) $('#lang').remove(); words(); }
  function names() { const p = $('#pause'), m = $('#mute'); p.setAttribute('aria-label', T(p.getAttribute('aria-pressed') === 'true' ? 'play' : 'pause')); m.setAttribute('aria-label', T(m.getAttribute('aria-pressed') === 'true' ? 'unmute' : 'mute')); }
  function words() { const rtl = /^(ar|he|fa|ur)/.test(lang), d = document.documentElement; d.lang = lang; d.dir = rtl ? 'rtl' : 'ltr'; document.querySelectorAll('[data-t]').forEach(e => { e.textContent = T(e.dataset.t); }); $('#name').placeholder = T('name'); $('#name').setAttribute('aria-label', T('name')); if ($('#lang') && langs.length > 1) { const o = langs[(langs.indexOf(lang) + 1) % langs.length]; $('#lang').textContent = city.text[o].language; $('#lang').lang = o; }
    $('#srcs').replaceChildren(...city.sources.map(([n, u]) => { const li = document.createElement('li'), a = document.createElement('a'); a.href = u; a.textContent = n; li.append(a); return li; })); names(); [...$('#ribbon').children].forEach((b, i) => { b.lastChild.textContent = S(i, 'place'); }); if (ready) { if (mode === 'stop') fill(); if (mode === 'end') postcard(); } }
  function fill() { const s = st[at], w = s.woken; $('#place').textContent = S(at, 'place'); $('#local').textContent = s.local || ''; if (s.localLang) $('#local').lang = s.localLang; $('#head').textContent = S(at, w ? 'head2' : 'head') || S(at, 'head'); $('#body').textContent = S(at, w ? 'after' : 'body'); $('#act span').textContent = w ? T(at === N - 1 ? 'finish' : 'next') : S(at, 'act'); $('#act').classList.toggle('go2', w); $('#panel').style.setProperty('--c', stops[at].thread.color); }
  function caption() { $('#cap b').textContent = S(at, 'head'); $('#cap i').textContent = S(at, 'place'); $('#cap').classList.add('on'); setTimeout(() => $('#cap').classList.remove('on'), 6200); }
  function panel(v) { if (v) fill(); $('#panel').classList.toggle('on', v); $('#panel').inert = !v; }
  function marks(pop = -1) { $('#ribbon').classList.toggle('on', mode !== 'open'); $('#ribbon').inert = mode === 'open'; [...$('#ribbon').children].forEach((b, i) => { b.className = (st[i].woken ? 'got ' : '') + (i === at ? 'here ' : '') + (i === pop ? 'pop' : ''); b.setAttribute('aria-current', i === at); }); }
  function wordsOnly() { document.body.classList.add('nogl'); const m = $('#words'), add = (t, x) => { const e = document.createElement(t); e.textContent = x; m.append(e); }; add('h1', T('title')); add('p', T('nogl')); stops.forEach((s, i) => { add('h2', S(i, 'place')); add('p', S(i, 'body')); add('p', S(i, 'after')); }); }

  // ---------- postcard ----------
  let cardUrl = '';
  function postcard() { const W = 1500, H = 1050, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), F = getComputedStyle($('#head')).fontFamily, G = getComputedStyle(document.body).fontFamily, rtl = document.documentElement.dir === 'rtl';
    if (!shot) { composer.render(0); shot = document.createElement('canvas'); const s = renderer.domElement, a = W / (H - 150), sw = Math.min(s.width, s.height * a), sh = sw / a; shot.width = W; shot.height = H - 150; shot.getContext('2d').drawImage(s, (s.width - sw) / 2, (s.height - sh) / 2, sw, sh, 0, 0, W, H - 150); }
    x.drawImage(shot, 0, 0); const g = x.createLinearGradient(0, H - 480, 0, H - 150); g.addColorStop(0, 'rgba(5,6,18,0)'); g.addColorStop(1, 'rgba(5,6,18,.72)'); x.fillStyle = g; x.fillRect(0, H - 480, W, 330);
    x.fillStyle = city.paper ?? '#f7efe2'; x.fillRect(0, H - 150, W, 150); const w = (W - 0) / N; stops.forEach((s, i) => weave(x, s.thread, i * w, H - 178, w + 1, 56));
    x.textAlign = rtl ? 'right' : 'left'; x.direction = rtl ? 'rtl' : 'ltr'; const px = rtl ? W - 56 : 56, qx = rtl ? 56 : W - 56; x.fillStyle = '#fff'; x.font = `600 104px ${F}`; x.fillText(T('title'), px, H - 222, W - 112);
    x.fillStyle = city.ink ?? '#2b2018'; x.font = `500 36px ${G}`; const nm = $('#name').value.trim(); x.fillText(nm ? `${T('from')} ${nm}` : T('cardline') || T('sub'), px, H - 52, W * .62); x.textAlign = rtl ? 'left' : 'right'; x.font = `500 30px ${G}`; x.fillText(new Intl.DateTimeFormat(lang, { year: 'numeric', month: 'long', day: 'numeric' }).format(new Date()), qx, H - 52); cardUrl = c.toDataURL('image/jpeg', .92); $('#card').src = cardUrl; $('#card').alt = `${T('title')}. ${T('sub')}`; }
  $('#name').oninput = () => { clearTimeout(postcard.t); postcard.t = setTimeout(postcard, 200); };
  if (window.claude?.use) window.claude.use('downloads').then(d => { if (!d) return; const b = $('#save'); b.hidden = false; $('#keep').hidden = true; b.onclick = async () => { try { await d.save({ filename: `${city.id}-postcard.jpg`, data: await (await fetch(cardUrl)).blob() }); } catch { $('#keep').hidden = false; } }; }).catch(() => {});

  // ---------- helpers ----------
  function waterNormals() { const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), im = x.createImageData(n, n), q = kit.rng(9), W = Array.from({ length: 46 }, () => { const m = 2 + q() * 20, a = q() * 6.283; return [Math.round(Math.cos(a) * m), Math.round(Math.sin(a) * m), q() * 6.283, .5 / Math.pow(m, .85)]; }); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let dx = 0, dy = 0; for (const [a, b, p, s] of W) { const v = Math.cos((a * i + b * j) / n * 6.283 + p) * s; dx += a * v; dy += b * v; } const l = Math.hypot(dx * .16, dy * .16, 1), o = (j * n + i) * 4; im.data[o] = 127.5 + dx * .16 / l * 127; im.data[o + 1] = 127.5 + dy * .16 / l * 127; im.data[o + 2] = 127.5 + 127 / l; im.data[o + 3] = 255; } x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

  // ---------- go ----------
  ready = true; const api = window.story = { tick, go, wake, next, end, resize, film: startFilm, stops: st, vessel, scene, camera, renderer, composer, kit, audio: (sec, cues) => renderScore(city.music, sec, cues),
    jump(i) { if (mode === 'fly' && f < .9) return; go(i); }, get state() { return { mode, at, f, tm, film, hour, info: renderer.info.render }; },
    /** Put stop i on screen at once, asleep (k=0) or awake (k=1). For checking pictures. */
    show(i, k = 1) { from = i - 1; at = i; mode = 'stop'; for (let j = 0; j < N; j++) { st[j].g.visible = j === i; if (j < i) { if (!st[j].woken) vessel.collect?.(j, stops[j].thread); st[j].woken = true; st[j].k = 1; } } if (k && !st[i].woken) vessel.collect?.(i, stops[i].thread); st[i].woken = !!k; st[i].k = k; $('#open').classList.remove('on'); vd.copy(st[i].hdir); panel(true); marks(); document.body.classList.remove('flying'); } };
  await document.fonts?.ready; document.body.classList.add('loaded'); $('#start').disabled = $('#film').disabled = false; progress();
  if (manual) return api;
  let last = performance.now(), slow = 0; renderer.setAnimationLoop(now => { const dt = (now - last) / 1000; last = now; if (document.hidden) return; tick(dt); slow = dt > .028 ? slow + 1 : Math.max(0, slow - .5); if (slow > 50 && ratio > .8) { ratio = Math.max(.8, ratio * .82); slow = 0; resize(); } });
  return api;
}
