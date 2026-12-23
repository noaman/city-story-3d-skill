// sky.js: sky, sun, moon, stars, fog and light for any hour of the day.
import { THREE, U, lerp, clamp, smooth } from './kit.js';
//          hour  zenith    middle    horizon   sun       sunI sky-fill  ground    fillI night fog    water
const KEYS = [
  [4.6, '#0b1236', '#2b2a63', '#8a4f7d', '#ffb08a', .25, '#5b66b0', '#30304a', .55, .8, .0016, '#0b1c38'],
  [6.0, '#2c4a8c', '#a77fa8', '#ffb27d', '#ffb27a', 2.0, '#a9b2e6', '#8a6a58', .85, .35, .0016, '#1b3a55'],
  [7.6, '#3f7cc4', '#a9c8e4', '#ffe0b8', '#ffdcae', 2.7, '#bcd6f5', '#a48a68', .9, .04, .0014, '#1d5a72'],
  [11, '#1c63c4', '#6cb0ea', '#bfdff2', '#fff3da', 3.3, '#c2dcf8', '#b09a78', .85, 0, .0012, '#0d7f9c'],
  [14.5, '#2067c0', '#74b2e6', '#cde4ee', '#ffeccb', 3.3, '#c2dcf8', '#b29a76', .85, 0, .0012, '#0f7a96'],
  [16.6, '#3b6cb4', '#a7bbd8', '#ffdca6', '#ffcf8e', 2.8, '#bccbef', '#b08a64', .85, .06, .0014, '#1c5670'],
  [18.0, '#30407f', '#b8708c', '#ff9a56', '#ff9350', 2.3, '#a493d2', '#a4684a', .8, .42, .0015, '#2a3c60'],
  [19.0, '#141c4c', '#4a3a78', '#d06a5c', '#ff8a68', .7, '#6a68b4', '#4a3850', .65, .85, .0016, '#141f42'],
  [20.4, '#060b26', '#111b4a', '#33386c', '#a9bcff', .55, '#5464a8', '#2a2a44', .6, 1, .0015, '#081228'],
  [23, '#040818', '#0c1436', '#262c56', '#a9bcff', .5, '#4a5a9c', '#24243c', .55, 1, .0015, '#060d20'],
].map(k => k.map((v, i) => typeof v === 'string' ? new THREE.Color(v) : v));

export function createSky(scene, tint) {
  const u = { zen: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) }, uN: U.night, uT: U.time, disc: { value: 1 }, uCloud: { value: 1 } };
  const material = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u,
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;uniform vec3 zen,mid,hor,sunC,sun;uniform float uN,uT,disc,uCloud;
      float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.1+3.7;a*=.5;}return s;}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,mid,smoothstep(0.,.24,y));c=mix(c,zen,smoothstep(.14,.75,y));
        float s=max(dot(v,sun),0.);float low=1.-smoothstep(.0,.6,sun.y);
        c+=sunC*(pow(s,6.)*.22*low+pow(s,40.)*.35+pow(s,350.)*.5)*(1.-uN*.72);
        vec2 q=v.xz/(y+.16);float cl=smoothstep(.48,.85,fbm(q*vec2(.5,1.1)+uT*.006))*smoothstep(.02,.2,y)*uCloud;
        c=mix(c,mix(hor*1.05+sunC*.12*pow(s,3.),mid,.25),cl*.5*(1.-uN*.55));
        float r=mix(.99962,.99935,uN);c+=disc*sunC*smoothstep(r,r+.00012,s)*mix(9.,3.,uN);
        vec3 g=v*170.;vec3 id=floor(g);float st=h(id.xy+id.z*17.3);vec3 f=fract(g)-.5;c+=vec3(.9,.95,1.)*step(.9965,st)*smoothstep(.3,.05,length(f))*smoothstep(.45,1.,uN)*smoothstep(.02,.25,y)*(.6+.4*sin(uT*2.+st*900.))*disc*1.4*(1.-cl);
        gl_FragColor=vec4(c,1.);}` });
  const geo = new THREE.SphereGeometry(100, 40, 24), dome = new THREE.Mesh(geo, material); dome.frustumCulled = false; dome.renderOrder = -10; scene.add(dome);
  const envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(geo, material)); // PMREM source
  const sun = new THREE.DirectionalLight('#fff', 2), hemi = new THREE.HemisphereLight('#fff', '#888', 1); scene.add(sun, sun.target, hemi); scene.fog = new THREE.FogExp2('#fff', .0015);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .6;
  const t = tint && { c: new THREE.Color(tint.color), k: tint.amount ?? .15 }, water = new THREE.Color(), dir = new THREE.Vector3();
  return { sun, hemi, material, water, dir, envScene, u,
    /** az: compass angle of the sun, radians, same convention as view.az */
    set(hour, az) {
      let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] < hour) i++; const a = KEYS[i], b = KEYS[i + 1], k = clamp((hour - a[0]) / (b[0] - a[0])), C = (n, o) => o.copy(a[n]).lerp(b[n], k);
      C(1, u.zen.value); C(2, u.mid.value); C(3, u.hor.value); C(4, u.sunC.value); C(11, water); if (t) [u.zen, u.mid, u.hor].forEach(x => x.value.lerp(t.c, t.k));
      const night = lerp(a[9], b[9], k); U.night.value = night;
      const day = Math.sin((hour - 6) / 12.3 * Math.PI) * 1.02, el = night > .97 ? .5 : Math.max(lerp(day, .5, smooth(18.7, 20.2, hour)), .055);
      dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); u.sun.value.copy(dir);
      sun.color.copy(u.sunC.value); sun.intensity = lerp(a[5], b[5], k); C(6, hemi.color); C(7, hemi.groundColor); hemi.intensity = lerp(a[8], b[8], k); scene.fog.color.copy(u.hor.value).lerp(u.mid.value, .25); scene.fog.density = lerp(a[10], b[10], k);
    } };
}
