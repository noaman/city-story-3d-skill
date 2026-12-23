// weave.js: the pattern each stop contributes. Used on the vessel, the progress ribbon and the postcard.
const P = {
  waves(c, w, h) { for (let y = h * .2; y < h; y += h * .3) { c.beginPath(); for (let x = 0; x <= w; x += 4) c.lineTo(x, y + Math.sin(x / h * 5) * h * .08); c.stroke(); } },
  towers(c, w, h) { const s = h * .9; for (let x = 0; x < w; x += s) { c.fillRect(x + s * .3, h * .15, s * .4, h * .7); c.clearRect; c.save(); c.globalCompositeOperation = 'destination-out'; c.restore(); c.fillRect(x + s * .1, h * .78, s * .8, h * .08); } },
  frames(c, w, h) { const s = h * .95; for (let x = s * .15; x < w; x += s) c.strokeRect(x, h * .2, s * .55, h * .6); },
  script(c, w, h) { for (let x = 0; x < w; x += h * .8) { c.beginPath(); c.moveTo(x, h * .7); c.bezierCurveTo(x + h * .2, h * .1, x + h * .45, h * 1.1, x + h * .75, h * .3); c.stroke(); c.beginPath(); c.arc(x + h * .4, h * .22, h * .05, 0, 7); c.fill(); } },
  sails(c, w, h) { for (let x = 0; x < w; x += h * .75) { c.beginPath(); c.moveTo(x + h * .15, h * .85); c.lineTo(x + h * .15, h * .12); c.quadraticCurveTo(x + h * .7, h * .45, x + h * .6, h * .85); c.fill(); } },
  fronds(c, w, h) { for (let x = h * .3; x < w; x += h * .7) { c.beginPath(); c.moveTo(x, h * .9); c.lineTo(x, h * .15); for (let k = 0; k < 4; k++) { const y = h * (.25 + k * .16); c.moveTo(x - h * .25, y - h * .1); c.lineTo(x, y + h * .04); c.lineTo(x + h * .25, y - h * .1); } c.stroke(); } },
  dunes(c, w, h) { for (let x = -h; x < w; x += h * 1.1) { c.beginPath(); c.moveTo(x, h * .85); c.quadraticCurveTo(x + h * .6, h * .1, x + h * 1.3, h * .85); c.stroke(); c.beginPath(); c.moveTo(x + h * .2, h * .95); c.quadraticCurveTo(x + h * .7, h * .4, x + h * 1.2, h * .95); c.stroke(); } },
  bursts(c, w, h) { for (let x = h * .45; x < w; x += h * .9) for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; c.beginPath(); c.moveTo(x + Math.cos(a) * h * .1, h / 2 + Math.sin(a) * h * .1); c.lineTo(x + Math.cos(a) * h * .36, h / 2 + Math.sin(a) * h * .36); c.stroke(); } },
  diamonds(c, w, h) { for (let x = h * .4; x < w; x += h * .8) { c.beginPath(); c.moveTo(x, h * .12); c.lineTo(x + h * .3, h / 2); c.lineTo(x, h * .88); c.lineTo(x - h * .3, h / 2); c.closePath(); c.stroke(); c.beginPath(); c.arc(x, h / 2, h * .07, 0, 7); c.fill(); } },
  scales(c, w, h) { for (let j = 0; j < 3; j++) for (let x = (j % 2) * h * .25; x < w + h; x += h * .5) { c.beginPath(); c.arc(x, h * (.35 + j * .32), h * .25, Math.PI, 0); c.stroke(); } },
  steps(c, w, h) { for (let x = 0; x < w; x += h) { c.beginPath(); [[0, .85], [.2, .85], [.2, .55], [.4, .55], [.4, .22], [.6, .22], [.6, .55], [.8, .55], [.8, .85], [1, .85]].forEach(p => c.lineTo(x + p[0] * h, p[1] * h)); c.stroke(); } },
  dots(c, w, h) { for (let x = h * .3; x < w; x += h * .6) { c.beginPath(); c.arc(x, h * .32, h * .1, 0, 7); c.arc(x + h * .3, h * .7, h * .1, 0, 7); c.fill(); } },
  petals(c, w, h) { for (let x = h * .5; x < w; x += h) for (let k = 0; k < 5; k++) { const a = k * 1.2566 - 1.57; c.beginPath(); c.ellipse(x + Math.cos(a) * h * .19, h / 2 + Math.sin(a) * h * .19, h * .16, h * .1, a, 0, 7); c.fill(); } },
};
export const patterns = Object.keys(P);
/** thread: {color, ink, pattern}. pattern: a name above, or your own (ctx,w,h)=>{} drawing with the current stroke and fill. */
export function weave(ctx, thread, x, y, w, h) {
  ctx.save(); ctx.translate(x, y); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
  ctx.fillStyle = thread.color; ctx.fillRect(0, 0, w, h); ctx.fillStyle = ctx.strokeStyle = thread.ink || '#fff'; ctx.lineWidth = Math.max(1, h * .055); ctx.lineCap = ctx.lineJoin = 'round';
  (typeof thread.pattern === 'function' ? thread.pattern : P[thread.pattern] || P.diamonds)(ctx, w, h); ctx.restore();
}
