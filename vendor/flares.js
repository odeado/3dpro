// Destellos: capa de reflejos de lente (estilo Optical Flares). Todo es f(t, semilla): la vista previa y la exportación
// dibujan exactamente lo mismo. Objetos: Glow, Streak, Iris, Ring, Hoop, Spike Ball, Glint, Multi Iris, Caustic.
(function (g) {
  const TAU = Math.PI * 2;
  const TYPES = {
    glow:   { n: 'Resplandor', size: .35, bright: 1, off: 0 },
    streak: { n: 'Estela anamórfica', size: .9, bright: .9, off: 0, aspect: .03 },
    iris:   { n: 'Iris', size: .12, bright: .35, off: .6, sides: 6 },
    ring:   { n: 'Anillo', size: .25, bright: .5, off: .9, thick: .06 },
    hoop:   { n: 'Aro', size: .45, bright: .6, off: 0, thick: .02 },
    spike:  { n: 'Bola de púas', size: .5, bright: .7, off: 0, count: 60 },
    glint:  { n: 'Destello en cruz', size: .6, bright: .9, off: 0, points: 4 },
    multi:  { n: 'Multi iris', size: .08, bright: .4, off: 0, count: 6, sides: 6 },
    caustic:{ n: 'Cáustica', size: .3, bright: .5, off: .4, count: 90 },
    shimmer:{ n: 'Brillo difuso', size: .5, bright: .5, off: 0, count: 80 },
    sparkle:{ n: 'Chispas', size: .5, bright: .7, off: 0, count: 40 },
    orbs:   { n: 'Orbes de lente', size: .08, bright: .5, off: 0, count: 8 }
  };
  const ORDER = ['glow', 'streak', 'iris', 'ring', 'hoop', 'spike', 'glint', 'multi', 'caustic', 'shimmer', 'sparkle', 'orbs'];
  const GL = [
    ['flGlow', 'Fuerza de la luz', 0, 300, 0], ['flBright', 'Brillo', 0, 300, 100], ['flScale', 'Escala', 10, 300, 100], ['flAb', 'Aberración cromática', 0, 100, 25],
    ['flFlicker', 'Parpadeo', 0, 100, 0], ['flMatteFade', 'Suavidad del borde', 1, 100, 30]
  ];
  const ALL = ['flX', 'flY', 'flBright', 'flScale', 'flAb', 'flFlicker', 'flColor', 'flSeed', 'flMatteFade'];
  const labels = { flX: 'Posición X del destello', flY: 'Posición Y del destello', flBright: 'Brillo del destello', flScale: 'Escala del destello', flAb: 'Aberración cromática', flFlicker: 'Parpadeo del destello', flColor: 'Color del destello', flSeed: 'Semilla del destello', flMatteFade: 'Suavidad del borde (matte box)', flObjs: 'Objetos del destello' };
  const O = (type, o) => Object.assign({ type, on: true, color: '#ffffff', rot: 0 }, Object.fromEntries(Object.entries(TYPES[type]).filter(([k]) => k !== 'n')), o || {});
  const PRESETS = [
    ['Acero azul', () => [O('glow', { color: '#6fb0ff', size: .32 }), O('glint', { color: '#9ccaff', size: .5, bright: .7 }), O('streak', { color: '#4f8dff', size: 1.2 }), O('streak', { color: '#3f7cff', size: .8, aspect: .12, bright: .25, off: .1 }), O('iris', { color: '#6aa8ff' }), O('ring', { color: '#7db7ff' }), O('multi', { color: '#8cc0ff' })]],
    ['Digital azul', () => [O('glow', { color: '#5aa0ff', size: .26 }), O('streak', { color: '#5aa0ff', size: 1.3, aspect: .02 }), O('streak', { color: '#2f6dff', size: 1, aspect: .09, bright: .22 }), O('hoop', { color: '#6aa8ff', size: .4, off: 1 })]],
    ['Anamórfico dorado', () => [O('glow', { color: '#ffb347', size: .32 }), O('streak', { color: '#ffb347', size: 1.2 }), O('streak', { color: '#ff9a2e', size: .9, aspect: .1, bright: .22 }), O('iris', { color: '#ffc46a' }), O('hoop', { color: '#ffcf80' }), O('multi', { color: '#ffd9a0' })]],
    ['Concierto dorado', () => [O('glow', { color: '#ff9a3c', size: .34 }), O('glint', { color: '#ffd08a', size: .9, points: 4, bright: .8 }), O('iris', { color: '#ff7a2a', size: .3, off: 1.2, sides: 9, bright: .25 }), O('ring', { color: '#ffb060', off: .8 })]],
    ['Sol lejano', () => [O('glow', { color: '#ffd9a0', size: .5, bright: 1.1 }), O('spike', { color: '#ffe9a8', size: .75, bright: .5 }), O('iris', { color: '#ffd27a', off: .5 }), O('iris', { color: '#a8d8ff', off: 1.1, size: .09 }), O('ring', { color: '#ffe0a0', off: 1.4 })]],
    ['Estrella', () => [O('glow', { size: .22 }), O('glint', { size: .85, bright: 1 }), O('glint', { size: .4, rot: 45, points: 4, bright: .6 })]],
    ['Chispa de concierto', () => [O('glow', { color: '#ffb27a', size: .26 }), O('glint', { color: '#ff9a5a', size: .7 }), O('hoop', { color: '#ffa060', size: .55, off: .9 }), O('multi', { color: '#ff9a5a', count: 8 })]],
    ['Neón', () => [O('glow', { color: '#ff3df0', size: .3 }), O('hoop', { color: '#3dffea', size: .5, rainbow: .2 }), O('streak', { color: '#ff3df0', size: .9 }), O('ring', { color: '#3dffea', off: 1 })]],
    ['Boda suave', () => [O('glow', { color: '#fff0e0', size: .5, bright: .8 }), O('multi', { color: '#ffe3c8', count: 8 }), O('caustic', { color: '#fff3e6', bright: .35 })]],
    ['Linterna', () => [O('glow', { color: '#ffffff', size: .25 }), O('hoop', { color: '#cfe6ff', size: .35, rainbow: .3 }), O('iris', { color: '#bcdcff', off: .7, sides: 8 })]],
    ['Bahía', () => [O('glow', { color: '#8ec5ff', size: .3 }), O('glint', { color: '#bfe0ff', size: .55, bright: .8 }), O('streak', { color: '#9ccaff', size: .7, aspect: .015 }), O('iris', { color: '#a8d0ff', size: .1, off: .9 })]],
    ['Vengador', () => [O('glow', { color: '#9cc8ff', size: .2, bright: .8 }), O('streak', { color: '#7fb4ff', size: 1.1, aspect: .012 }), O('iris', { color: '#c8c8c8', size: .14, off: .45, sides: 7, bright: .5 }), O('ring', { color: '#9cc8ff', off: 1.2, size: .1 })]]
  ];

  const ext = () => (g.FlarePresets || []);
  const CATS = () => ['Básicos'].concat([...new Set(ext().map(p => p.cat))]);
  const listCat = cat => cat === 'Básicos' ? PRESETS.map(p => ({ name: p[0], make: p[1] })) : ext().filter(p => p.cat === cat).map(p => ({ name: p.name, make: () => p.objs.map(o => Object.assign(O(o.type), o, { on: true })), color: p.color }));
  let curCat = 'Básicos';
  function hash(n) { n = Math.sin(n * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n); }
  function vnoise(x, s) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i + s * 17.3) * (1 - u) + hash(i + 1 + s * 17.3) * u; }
  function rgb(c) { c = String(c || '#fff').replace('#', ''); if (c.length === 3) c = c.split('').map(x => x + x).join(''); const n = parseInt(c, 16) || 0xffffff; return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, a))})`;
  function mix(c, tint) { if (!tint || tint === '#ffffff') return c; const t = rgb(tint); return [c[0] * t[0] / 255, c[1] * t[1] / 255, c[2] * t[2] / 255]; }

  const lerpW = (c, t) => [c[0] + (255 - c[0]) * t, c[1] + (255 - c[1]) * t, c[2] + (255 - c[2]) * t];
  function poly(x, cx, cy, r, sides, rot) { x.beginPath(); for (let i = 0; i < sides; i++) { const a = rot + i / sides * TAU; i ? x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : x.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } x.closePath(); }
  // Degradado radial con caída suave (potencia): núcleo intenso y cola larga, como una fuente de luz real
  function fall(x, cx, cy, R, c, a, pw, inner) {
    if (R <= 0.5 || a <= 0) return;
    const gr = x.createRadialGradient(cx, cy, 0, cx, cy, R), n = 14;
    for (let i = 0; i <= n; i++) { const p = i / n; gr.addColorStop(p, rgba(c, a * Math.pow(1 - p, pw) * (p > (inner || 0) ? 1 : 1) * (1 - p * p * .0))); }
    gr.addColorStop(1, rgba(c, 0)); x.fillStyle = gr; x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.fill();
  }
  const soft = (x, px, fn) => { if (px > .4 && 'filter' in x) { x.save(); x.filter = `blur(${px.toFixed(2)}px)`; fn(); x.restore(); } else fn(); };
  function ray(x, len, w, c, a, pw) {      // rayo fino que se afina hacia la punta
    const gr = x.createLinearGradient(0, 0, len, 0), n = 8;
    for (let i = 0; i <= n; i++) { const p = i / n; gr.addColorStop(p, rgba(c, a * Math.pow(1 - p, pw))); }
    x.fillStyle = gr; x.beginPath(); x.moveTo(0, -w); x.lineTo(len, 0); x.lineTo(0, w); x.closePath(); x.fill();
  }
  const spec = h => { const f = n => { const k = (n + h * 6) % 6; return Math.max(0, Math.min(1, Math.min(k, 4 - k))); }; return [f(5) * 255, f(3) * 255, f(1) * 255]; };

  // Un objeto. (px,py) = posición sobre el eje; (sx,sy) = fuente; u = unidad de tamaño (alto del cuadro × escala)
  function drawObj(x, o, px, py, sx, sy, u, bright, ab, seed, k) {
    const c = o.__c, a = bright * (o.bright ?? 1), sz = (o.size ?? .3) * u, rot = (o.rot || 0) * Math.PI / 180, A = Math.min(1, a);
    switch (o.type) {
      case 'glow': {
        fall(x, px, py, sz * 1.9, c, A * .38, 2.6);                        // halo amplio y tenue
        fall(x, px, py, sz * .7, c, Math.min(1, A * 1.05), 2);             // cuerpo de color
        fall(x, px, py, sz * .16, lerpW(c, .7), Math.min(1, A * 1.1), 1.8); // núcleo caliente
        fall(x, px, py, sz * .05, [255, 255, 255], Math.min(1, a * 1.2), 1.2);
        break;
      }
      case 'streak': {
        const asp = Math.max(.004, o.aspect ?? .03);
        x.save(); x.translate(px, py); x.rotate(rot);
        x.save(); x.scale(1, asp * 5); fall(x, 0, 0, sz, c, A * .22, 2.6); x.restore();            // banda ancha tenue
        x.save(); x.scale(1, asp); fall(x, 0, 0, sz, lerpW(c, .1), A * .85, 2.2); x.restore();      // cuerpo
        x.save(); x.scale(1, asp * .22); fall(x, 0, 0, sz * .75, lerpW(c, .75), A, 1.7); x.restore(); // filo blanco
        x.restore(); break;
      }
      case 'iris': {
        const r = sz, n = Math.max(3, o.sides | 0 || 6), pass = (col, rr, al) => soft(x, rr * .05, () => {
          poly(x, px, py, rr, n, rot); const gr = x.createRadialGradient(px, py, 0, px, py, rr);
          gr.addColorStop(0, rgba(col, a * .05 * al)); gr.addColorStop(.7, rgba(col, a * .14 * al)); gr.addColorStop(.93, rgba(col, a * .5 * al)); gr.addColorStop(1, rgba(col, a * .2 * al));
          x.fillStyle = gr; x.fill(); x.lineWidth = Math.max(1, rr * .035); x.strokeStyle = rgba(col, a * .35 * al); x.stroke();
        });
        if (ab > 0) { pass([c[0], 0, 0], r * (1 + ab), 1); pass([0, c[1], 0], r, 1); pass([0, 0, c[2]], r * (1 - ab), 1); } else pass(c, r, 1); break;
      }
      case 'ring': {
        const th = Math.max(.004, o.thick ?? .06) * sz * 2;
        const pass = (col, rr) => { const gr = x.createRadialGradient(px, py, Math.max(0, rr - th * 1.4), px, py, rr + th * 1.4);
          [[0, 0], [.3, .15], [.5, 1], [.7, .15], [1, 0]].forEach(([p, v]) => gr.addColorStop(p, rgba(col, a * .75 * v))); x.fillStyle = gr; x.beginPath(); x.arc(px, py, rr + th * 1.4, 0, TAU); x.fill(); };
        if (ab > 0) { pass([c[0], 0, 0], sz * (1 + ab)); pass([0, c[1], 0], sz); pass([0, 0, c[2]], sz * (1 - ab)); } else pass(c, sz); break;
      }
      case 'hoop': {
        const th = Math.max(.002, o.thick ?? .02) * sz * 2, segs = 140, rb = o.rainbow ?? .3;
        x.save(); x.lineCap = 'butt'; x.lineWidth = th;
        soft(x, th * .35, () => { for (let i = 0; i < segs; i++) {
          const a0 = i / segs * TAU, v = .25 + .75 * Math.pow(hash(Math.floor(i / 3) + seed * 3.1 + k), 1.6), col = [0, 1, 2].map(j => c[j] * (1 - rb) + spec((i / segs + seed * .1) % 1)[j] * rb);
          x.strokeStyle = rgba(col, a * v * .8); x.beginPath(); x.arc(px, py, sz, a0, a0 + TAU / segs * 1.08); x.stroke(); } });
        x.restore(); break;
      }
      case 'spike': {
        const n = Math.max(8, o.count | 0 || 60); x.save(); x.translate(px, py); x.rotate(rot);
        for (let i = 0; i < n; i++) {
          x.save(); x.rotate(hash(i * 1.7 + seed) * TAU); const len = sz * (.25 + .75 * Math.pow(hash(i * 3.3 + seed + 9), 1.4));
          ray(x, len, Math.max(.4, u * (.0012 + .0025 * hash(i + seed))), lerpW(c, .3), A * (.35 + .65 * hash(i * 2.2 + seed)), 1.6); x.restore();
        }
        x.restore(); fall(x, px, py, sz * .3, c, A * .5, 2.4); break;
      }
      case 'glint': {
        const lines = Math.max(1, Math.ceil((o.points | 0 || 4) / 2)); x.save(); x.translate(px, py); x.rotate(rot);
        for (let i = 0; i < lines; i++) for (let sgn = 0; sgn < 2; sgn++) {
          x.save(); x.rotate(i * Math.PI / lines + sgn * Math.PI); const l = sz * (i % 2 ? .5 : 1);
          ray(x, l, Math.max(.8, u * .006), lerpW(c, .45), A, 1.5); ray(x, l * .35, Math.max(1.4, u * .012), [255, 255, 255], A * .7, 2); x.restore();
        }
        // pelos finos alrededor, como en una estrella real
        for (let i = 0; i < 28; i++) { x.save(); x.rotate(hash(i * 2.3 + seed) * TAU); ray(x, sz * (.15 + .4 * hash(i * 4.7 + seed)), Math.max(.4, u * .0016), c, A * .5, 1.6); x.restore(); }
        x.restore(); fall(x, px, py, sz * .14, lerpW(c, .8), A, 1.6); break;
      }
      case 'multi': {
        const n = Math.max(2, o.count | 0 || 6);
        for (let i = 0; i < n; i++) {
          const t = i / n + hash(i + seed) * .2, ox = sx + (px - sx) * (t * 2.2), oy = sy + (py - sy) * (t * 2.2), r = sz * (.35 + hash(i * 5.1 + seed) * 1.6);
          const hue = spec((hash(i * 1.1 + seed) * .8 + .0) % 1), col = [0, 1, 2].map(j => c[j] * .65 + hue[j] * .35), aa = a * (.2 + .6 * hash(i * 7.7 + seed));
          soft(x, r * .06, () => { poly(x, ox, oy, r, Math.max(3, o.sides | 0 || 6), rot + i); const gr = x.createRadialGradient(ox, oy, 0, ox, oy, r);
            gr.addColorStop(0, rgba(col, aa * .08)); gr.addColorStop(.8, rgba(col, aa * .3)); gr.addColorStop(1, rgba(col, aa * .7)); x.fillStyle = gr; x.fill(); });
        }
        break;
      }
      case 'shimmer': {
        fall(x, px, py, sz * 1.4, c, A * .3, 2.2);
        const n = Math.max(10, o.count | 0 || 80);
        for (let i = 0; i < n; i++) { const ang = hash(i * 1.9 + seed) * TAU, rr = sz * Math.pow(hash(i * 3.7 + seed + 2), .7), tw = .5 + .5 * Math.sin((o.__t || 0) * 6 + i * 7);
          fall(x, px + Math.cos(ang) * rr, py + Math.sin(ang) * rr, Math.max(1.2, u * .006) * (.5 + hash(i + seed)), lerpW(c, .5), A * (.3 + .7 * hash(i * 5.3 + seed)) * (.6 + .4 * tw), 1.5); }
        break;
      }
      case 'sparkle': {
        const n = Math.max(5, o.count | 0 || 40);
        for (let i = 0; i < n; i++) { const ang = hash(i * 2.1 + seed) * TAU, rr = sz * Math.pow(hash(i * 4.3 + seed + 5), .6), cx2 = px + Math.cos(ang) * rr, cy2 = py + Math.sin(ang) * rr, l = u * (.01 + .03 * hash(i * 6.1 + seed)), v = A * (.3 + .7 * hash(i * 7.9 + seed));
          x.save(); x.translate(cx2, cy2); for (let q = 0; q < 2; q++) { x.save(); x.rotate(q * Math.PI / 2 + rot); ray(x, l, Math.max(.4, l * .08), lerpW(c, .5), v, 1.4); x.rotate(Math.PI); ray(x, l, Math.max(.4, l * .08), lerpW(c, .5), v, 1.4); x.restore(); } x.restore();
          fall(x, cx2, cy2, l * .35, [255, 255, 255], v, 1.3); }
        break;
      }
      case 'orbs': {
        const n = Math.max(2, o.count | 0 || 8);
        for (let i = 0; i < n; i++) { const t = (i + hash(i + seed)) / n * 2.4 - .2, ox = sx + (px - sx) * t, oy = sy + (py - sy) * t, r = sz * (.4 + hash(i * 3.3 + seed) * 1.8), aa = a * (.25 + .6 * hash(i * 8.1 + seed));
          const hue = spec(hash(i * 1.7 + seed)), col = [0, 1, 2].map(j => c[j] * .75 + hue[j] * .25);
          soft(x, r * .08, () => { const gr = x.createRadialGradient(ox, oy, 0, ox, oy, r); gr.addColorStop(0, rgba(col, aa * .06)); gr.addColorStop(.8, rgba(col, aa * .22)); gr.addColorStop(.95, rgba(col, aa * .6)); gr.addColorStop(1, rgba(col, 0)); x.fillStyle = gr; x.beginPath(); x.arc(ox, oy, r, 0, TAU); x.fill(); }); }
        break;
      }
      case 'caustic': {
        const n = Math.max(20, o.count | 0 || 90); x.save(); x.translate(px, py); x.rotate(rot);
        for (let i = 0; i < n; i++) {
          const ang = i / n * TAU + hash(i + seed) * .08, r0 = sz * (.8 + hash(i * 1.3 + seed) * .2), len = sz * (.05 + hash(i * 4.1 + seed) * .35), v = .2 + .8 * hash(i * 6.1 + seed);
          x.save(); x.rotate(ang); x.translate(r0, 0); ray(x, len, Math.max(.4, u * .0015), c, A * v * .8, 1.2); x.restore();
        }
        x.restore(); break;
      }
    }
  }

  function objs(L) { return Array.isArray(L.flObjs) ? L.flObjs : (L.flObjs = PRESETS[0][1]()); }

  // «Fuerza de la luz»: resplandor en dos tamaños, fuente al rojo blanco y rayo ancho. En 0 (proyectos ya hechos) no cambia nada.
  function render(x, L, cw, ch, t) {
    const gl = Math.max(0, Math.min(3, +L.flGlow || 0));
    if (!gl || typeof OffscreenCanvas === 'undefined') return base(x, L, cw, ch, t);
    const main = new OffscreenCanvas(cw, ch), m = main.getContext('2d');
    base(m, L, cw, ch, t);
    const fuente = objs(L).find(o => o.on !== false && !o.hide && o.type === 'glow') || objs(L)[0];
    const k = (L.flBright ?? 1);
    if (fuente && k > 0) {   // núcleo caliente y una línea de luz muy fina que cruza la fuente
      const c = mix(rgb(fuente.color), L.flColor), sx = (L.flX ?? .5) * cw, sy = (L.flY ?? .4) * ch, u = ch * (L.flScale ?? 1), a = Math.min(1, .3 * gl * k);
      m.save(); m.globalCompositeOperation = 'lighter';
      fall(m, sx, sy, u * .09, lerpW(c, .8), a, 1.6);
      m.translate(sx, sy);
      for (let i = 0; i < 8; i++) { m.save(); m.rotate(i * Math.PI / 4 + Math.PI / 16); ray(m, u * (i % 2 ? .28 : .5) * (.7 + .3 * gl), Math.max(.8, u * .0035), lerpW(c, .5), a, 1.3); m.restore(); }   // puntas largas y finas
      m.scale(1, .006); fall(m, 0, 0, u * 1.1, lerpW(c, .4), a, 1.8); m.restore();
    }
    const halo = (div, blur) => { const cv = new OffscreenCanvas(Math.max(8, Math.round(cw / div)), Math.max(8, Math.round(ch / div))), h = cv.getContext('2d'); h.filter = `blur(${blur}px)`; h.drawImage(main, 0, 0, cv.width, cv.height); return cv; };
    const near = halo(4, Math.max(2, Math.round(ch / 220))), wide = halo(12, Math.max(2, Math.round(ch / 260)));
    x.save(); x.globalCompositeOperation = L.flBlend === 'screen' ? 'screen' : 'lighter';
    x.drawImage(main, 0, 0);
    for (let n = gl; n > 0; n -= 1) { x.globalAlpha = Math.min(1, n) * .22; x.drawImage(near, 0, 0, cw, ch); x.globalAlpha = Math.min(1, n) * .5; x.drawImage(wide, 0, 0, cw, ch); }
    x.restore();
  }

  function base(x, L, cw, ch, t) {
    const list = objs(L); if (!list.length) return;
    const bright = (L.flBright ?? 1), scale = L.flScale ?? 1, seed = L.flSeed ?? 7, ab = (L.flAb ?? .25) * .2, tint = L.flColor;
    const sx = (L.flX ?? .5) * cw, sy = (L.flY ?? .4) * ch, cx = cw / 2, cy = ch / 2, u = ch * scale;
    const fl = L.flFlicker || 0, fm = fl ? 1 + fl * (vnoise((t || 0) * 14, seed) - .5) * 1.2 : 1;
    // matte box: la intensidad cae cuando la fuente sale del cuadro
    const edge = Math.min(L.flX ?? .5, 1 - (L.flX ?? .5), L.flY ?? .4, 1 - (L.flY ?? .4)), fade = Math.max(.001, (L.flMatteFade ?? .3) * .5);
    const matte = L.flMatte === false ? 1 : Math.max(0, Math.min(1, (edge + fade) / fade));
    if (matte <= 0) return;
    x.save(); x.globalCompositeOperation = L.flBlend === 'screen' ? 'screen' : 'lighter';
    list.forEach((o, i) => {
      if (o.on === false || o.hide) return;
      if (list.some(q => q.solo) && !o.solo) return;
      o.__c = mix(rgb(o.color), tint);
      const off = o.off ?? 0, px = sx + (cx - sx) * off * 2, py = sy + (cy - sy) * off * 2;
      o.__t = t || 0; drawObj(x, o, px, py, sx, sy, u, bright * fm * matte, ab, seed + (o.seed || 0), i);
    });
    x.restore();
  }

  // Sprite reutilizable (partículas u otros efectos): solo los objetos centrados en la fuente, dibujados una vez y cacheados
  const _sp = new Map();
  function names() { return [].concat(...CATS().map(c => listCat(c).map(p => p.name))); }
  function sprite(name, color, px) {
    const key = name + '|' + color + '|' + px; if (_sp.has(key)) return _sp.get(key);
    let pr = null; for (const c of CATS()) { pr = listCat(c).find(p => p.name === name); if (pr) break; }
    if (!pr || typeof document === 'undefined') return null;
    const cv = document.createElement('canvas'); cv.width = cv.height = px;
    const objsC = pr.make().filter(o => Math.abs(o.off || 0) < .05 && ['glow', 'streak', 'glint', 'spike', 'sparkle', 'shimmer'].includes(o.type));
    const L = Object.assign(defaults(), { flObjs: objsC, flX: .5, flY: .5, flScale: .4, flMatte: false, flAb: 0, flGlow: 0, flColor: (color && color !== '#ffffff') ? color : (pr.color || '#ffffff') });
    render(cv.getContext('2d'), L, px, px, 0); _sp.set(key, cv); return cv;
  }

  const sig = L => JSON.stringify([L.flObjs, L.flX, L.flY, L.flBright, L.flScale, L.flAb, L.flFlicker, L.flColor, L.flSeed, L.flMatteFade, L.flMatte, L.flBlend, L.flGlow || 0]);

  function defaults() { return { flX: .5, flY: .4, flBright: 1, flScale: 1, flAb: .25, flFlicker: 0, flColor: '#ffffff', flSeed: 7, flMatteFade: .3, flMatte: true, flBlend: 'add', flGlow: 1.2, flObjs: PRESETS[0][1]() }; }

  // ---- panel ----
  const esc = s => String(s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
  const FIELDS = [['size', 'Tamaño', 2, 200, 100], ['bright', 'Brillo', 0, 200, 100], ['off', 'Posición en el eje', -100, 250, 100], ['rot', 'Giro', -180, 180, 1]];
  function objHTML(o, i) {
    const t = TYPES[o.type]; const fields = FIELDS.map(([k, lb, mn, mx, sc]) => `<label>${lb}<input type="range" min="${mn}" max="${mx}" step="1" data-fo="${i}" data-fp="${k}" data-sc="${sc}" value="${Math.round((o[k] ?? 0) * sc)}"></label>`);
    if (o.type === 'streak') fields.push(`<label>Grosor<input type="range" min="1" max="30" data-fo="${i}" data-fp="aspect" data-sc="1000" value="${Math.round((o.aspect ?? .03) * 1000)}"></label>`);
    if (o.type === 'iris' || o.type === 'multi') fields.push(`<label>Lados<input type="range" min="3" max="12" data-fo="${i}" data-fp="sides" data-sc="1" value="${o.sides || 6}"></label>`);
    if (o.type === 'ring' || o.type === 'hoop') fields.push(`<label>Grosor<input type="range" min="1" max="30" data-fo="${i}" data-fp="thick" data-sc="500" value="${Math.round((o.thick ?? .03) * 500)}"></label>`);
    if (o.type === 'spike' || o.type === 'caustic' || o.type === 'multi') fields.push(`<label>Cantidad<input type="range" min="${o.type === 'multi' ? 2 : 10}" max="${o.type === 'multi' ? 16 : 200}" data-fo="${i}" data-fp="count" data-sc="1" value="${o.count || 60}"></label>`);
    if (o.type === 'glint') fields.push(`<label>Puntas<input type="range" min="2" max="8" data-fo="${i}" data-fp="points" data-sc="1" value="${o.points || 4}"></label>`);
    return `<details class="fl-obj ${o.on === false ? 'off' : ''}"><summary><input type="checkbox" data-fo="${i}" data-fp="on" ${o.on === false ? '' : 'checked'} title="Mostrar / ocultar"> <b>${esc(t.n)}</b>
      <input type="color" data-fo="${i}" data-fp="color" value="${esc(o.color || '#ffffff')}">
      <button type="button" class="chip-btn" data-fa="solo:${i}" title="Solo este">S</button><button type="button" class="chip-btn" data-fa="up:${i}" title="Subir">↑</button><button type="button" class="chip-btn" data-fa="down:${i}" title="Bajar">↓</button><button type="button" class="chip-btn" data-fa="dup:${i}" title="Duplicar">⧉</button><button type="button" class="chip-btn" data-fa="del:${i}" title="Eliminar">✕</button></summary>
      <div class="vl-g">${fields.join('')}</div></details>`;
  }
  function html(L) {
    const list = objs(L);
    return `<div class="fl-panel"><div class="vl-hint">Arrastra el punto de luz sobre el vídeo para ubicar la fuente. Los reflejos se alinean sobre el eje fuente → centro del cuadro.</div>
      <canvas class="fl-prev" width="480" height="270" style="width:100%;background:#05070c;border-radius:6px;display:block;margin:6px 0"></canvas><select data-fcat style="width:100%;margin-bottom:6px">${CATS().map(c => `<option ${c === curCat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select><div class="fl-presets" style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:8px;max-height:260px;overflow:auto">${listCat(curCat).map((p, i) => `<button type="button" data-fpre="${i}" title="${esc(p.name)}" style="padding:0;border:1px solid #3a3f4a;border-radius:5px;background:#000;cursor:pointer;color:#ccc;font-size:10px"><canvas width="144" height="81" data-fthumb="${i}" style="width:100%;display:block;border-radius:4px 4px 0 0"></canvas>${esc(p.name)}</button>`).join('')}</div>
      <div class="vl-g">${GL.map(([k, lb, mn, mx, def]) => `<label>${lb}<input type="range" min="${mn}" max="${mx}" step="1" data-k="${k}" data-sc="100" value="${Math.round((L[k] ?? def / 100) * 100)}"><em data-e="${k}">${Math.round((L[k] ?? def / 100) * 100)}%</em></label>`).join('')}</div>
      <div class="vl-g"><label>Posición X<input type="range" min="-30" max="130" data-k="flX" data-sc="100" value="${Math.round((L.flX ?? .5) * 100)}"></label><label>Posición Y<input type="range" min="-30" max="130" data-k="flY" data-sc="100" value="${Math.round((L.flY ?? .4) * 100)}"></label>
      <label>Tinte global<input type="color" data-k="flColor" value="${L.flColor || '#ffffff'}"></label><label>Semilla<input type="number" min="0" max="99999" data-k="flSeed" value="${L.flSeed ?? 7}"></label></div>
      <label class="vl-ck"><input type="checkbox" data-k="flMatte" ${L.flMatte === false ? '' : 'checked'}> Matte box (se apaga al salir del cuadro)</label>
      <div class="fl-list">${list.map(objHTML).join('')}</div>
      <div class="vl-g"><label>Agregar objeto<select data-fadd>${ORDER.map(k => `<option value="${k}">${esc(TYPES[k].n)}</option>`).join('')}</select></label><button type="button" class="chip-btn" data-fadd-btn>+ Agregar</button></div></div>`;
  }
  function bind(box, L, changed) {
    const list = objs(L), done = (re) => { changed(re); prev(); };
    const prev = () => { const cv = box.querySelector('.fl-prev'); if (!cv) return; const x = cv.getContext('2d'); x.fillStyle = '#05070c'; x.fillRect(0, 0, cv.width, cv.height); try { render(x, Object.assign({}, L, { flX: Math.max(.05, Math.min(.95, L.flX ?? .5)), flY: Math.max(.05, Math.min(.95, L.flY ?? .4)), flMatte: false }), cv.width, cv.height, 0); } catch (e) { } };
    box.querySelectorAll('[data-fthumb]').forEach(cv => { const x = cv.getContext('2d'); x.fillStyle = '#05070c'; x.fillRect(0, 0, cv.width, cv.height); try { const pr = listCat(curCat)[+cv.dataset.fthumb]; render(x, Object.assign(defaults(), { flObjs: pr.make(), flColor: pr.color || '#ffffff', flX: .3, flY: .42, flMatte: false }), cv.width, cv.height, 0); } catch (e) { } });
    prev(); box.addEventListener('input', () => setTimeout(prev, 0));
    box.querySelectorAll('[data-fo]').forEach(inp => {
      const i = +inp.dataset.fo, p = inp.dataset.fp, sc = +inp.dataset.sc || 1, ev = inp.type === 'range' || inp.type === 'color' ? 'input' : 'change';
      inp.addEventListener(ev, e => { const o = list[i]; if (!o) return; o[p] = inp.type === 'checkbox' ? inp.checked : inp.type === 'range' ? +inp.value / sc : inp.value; if (p === 'on') done(true); else done(false); e.stopPropagation(); });
      inp.addEventListener('click', e => e.stopPropagation());
    });
    box.querySelectorAll('[data-fa]').forEach(b => b.addEventListener('click', e => {
      e.preventDefault(); e.stopPropagation(); const [a, s] = b.dataset.fa.split(':'), i = +s;
      if (a === 'del') list.splice(i, 1); else if (a === 'dup') list.splice(i + 1, 0, JSON.parse(JSON.stringify(list[i])));
      else if (a === 'up' && i > 0) [list[i - 1], list[i]] = [list[i], list[i - 1]]; else if (a === 'down' && i < list.length - 1) [list[i + 1], list[i]] = [list[i], list[i + 1]];
      else if (a === 'solo') list[i].solo = !list[i].solo;
      done(true);
    }));
    box.querySelectorAll('[data-fpre]').forEach(b => b.addEventListener('click', () => { const pr = listCat(curCat)[+b.dataset.fpre]; L.flObjs = pr.make(); L.flColor = pr.color || '#ffffff'; done(true); }));
    box.querySelector('[data-fcat]')?.addEventListener('change', e => { curCat = e.target.value; done(true); });
    box.querySelector('[data-fadd-btn]')?.addEventListener('click', () => { const t = box.querySelector('[data-fadd]').value; list.push(O(t)); done(true); });
  }

  // Punto arrastrable sobre el vídeo: ubica la fuente del destello
  function handle(ovl, L, changed) {
    let h = ovl.querySelector('.vt-flare-h');
    if (!L || L.type !== 'flare' || L.vis === false) { h?.remove(); return; }
    if (!h) {
      h = document.createElement('div'); h.className = 'vt-flare-h'; h.title = 'Arrastra para mover el destello';
      h.style.cssText = 'position:absolute;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px #000,0 0 12px #fff;background:rgba(255,255,255,.25);cursor:grab;z-index:30';
      ovl.appendChild(h);
      h.addEventListener('pointerdown', e => {
        e.preventDefault(); e.stopPropagation(); h.setPointerCapture(e.pointerId);
        const mv = ev => { const r = ovl.getBoundingClientRect(), Lc = h._L; Lc.flX = +((ev.clientX - r.left) / r.width).toFixed(4); Lc.flY = +((ev.clientY - r.top) / r.height).toFixed(4); h.style.left = Lc.flX * 100 + '%'; h.style.top = Lc.flY * 100 + '%'; h._cb(); };
        const up = () => { h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); };
        h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up);
      });
    }
    h._L = L; h._cb = changed; h.style.left = (L.flX ?? .5) * 100 + '%'; h.style.top = (L.flY ?? .4) * 100 + '%';
  }

  g.Flares = { names, sprite, render, ALL, labels, html, bind, handle, sig, defaults, PRESETS, TYPES };
  if (typeof module !== 'undefined' && module.exports) module.exports = g.Flares;
})(typeof window !== 'undefined' ? window : globalThis);
