import * as THREE from './three.module.js';

// RECORRIDO: una camara camina por una curva dibujada en el piso, a la altura
// de los ojos, y se puede guardar como video. No mueve nada de la escena.
// Cada curva recuerda lo suyo en entry.tour = { height, seconds, reverse }.

const HEIGHT = 1600, WALK = 1000, TURN = 900, VIDEO_W = 1920, VIDEO_H = 1080, FPS = 30;

// Puntos de la curva (mundo) repartidos parejo, con el giro ya suavizado
export function planTour(points, reverse) {
  const list = reverse ? points.slice().reverse() : points;
  const acc = [0];
  for (let i = 1; i < list.length; i++) acc.push(acc[i - 1] + list[i].distanceTo(list[i - 1]));
  const length = acc[acc.length - 1];
  if (!(length > 1)) return null;
  const n = Math.min(3000, Math.max(100, Math.ceil(length / 30)));
  const step = length / n;
  const pos = [];
  for (let i = 0, k = 1; i <= n; i++) {
    const s = i * step;
    while (k < list.length - 1 && acc[k] < s) k++;
    const span = acc[k] - acc[k - 1];
    pos.push(list[k - 1].clone().lerp(list[k], span > 0 ? Math.min(1, (s - acc[k - 1]) / span) : 0));
  }
  const yaw = [], pitch = [];
  for (let i = 0; i <= n; i++) {
    const d = pos[Math.min(n, i + 1)].clone().sub(pos[Math.max(0, i - 1)]);
    const flat = Math.hypot(d.x, d.z);
    let a = flat > 1e-6 ? Math.atan2(d.x, d.z) : (i ? yaw[i - 1] : 0);
    // sin saltos de 360 grados, para poder promediar
    if (i) a -= Math.round((a - yaw[i - 1]) / (2 * Math.PI)) * 2 * Math.PI;
    yaw.push(a);
    pitch.push(Math.atan2(d.y, Math.max(flat, 1e-6)));
  }
  const w = Math.max(1, Math.round(TURN / step));
  const soften = (v) => v.map((_, i) => {
    let sum = 0;
    for (let j = i - w; j <= i + w; j++) sum += v[Math.max(0, Math.min(v.length - 1, j))];
    return sum / (2 * w + 1);
  });
  return { pos, yaw: soften(soften(yaw)), pitch: soften(soften(pitch)), length };
}

// Donde esta y hacia donde mira en el segundo t (parte y frena suave)
export function sampleTour(plan, t, seconds, height) {
  const ramp = Math.min(1, seconds / 4);
  const v = 1 / (seconds - ramp);
  const c = Math.max(0, Math.min(seconds, t));
  const part = c < ramp ? (v * c * c) / (2 * ramp)
    : c > seconds - ramp ? 1 - (v * (seconds - c) * (seconds - c)) / (2 * ramp)
      : v * (c - ramp / 2);
  const n = plan.pos.length - 1;
  const x = Math.max(0, Math.min(n, part * n));
  const i = Math.min(n - 1, Math.floor(x)), f = x - i;
  const position = plan.pos[i].clone().lerp(plan.pos[i + 1], f);
  position.y = height + position.y - plan.pos[0].y;
  return {
    position,
    yaw: plan.yaw[i] + (plan.yaw[i + 1] - plan.yaw[i]) * f,
    pitch: plan.pitch[i] + (plan.pitch[i + 1] - plan.pitch[i]) * f
  };
}

const CSS = `
#tourShield { position:absolute; inset:0; z-index:28; display:none; touch-action:none; }
#tourPanel { position:absolute; left:10px; bottom:10px; z-index:30; display:none;
  width:min(330px, calc(100% - 20px)); box-sizing:border-box; flex-direction:column; gap:7px; padding:9px;
  background:rgba(30,30,30,.92); border:1px solid rgba(255,255,255,.14); border-radius:8px; color:#ddd; font-size:12px; }
#tourPanel .row { display:flex; align-items:center; gap:6px; }
#tourPanel .grow { flex:1; min-width:0; }
#tourPanel button[data-a], #tourPanel select, #tourPanel input[type=number] { min-height:32px; background:#3a3a3a; color:#eee;
  border:1px solid rgba(255,255,255,.14); border-radius:5px; padding:4px 8px; font-size:12px; }
#tourPanel button[data-a] { cursor:pointer; }
#tourPanel button[data-a].on { background:var(--accent); color:#fff; }
#tourPanel input[type=number] { width:76px; }
#tourPanel input[type=range] { width:100%; }
#canvasWrap.touring > *:not(canvas):not(#tourPanel):not(#tourShield) { visibility:hidden !important; }
#canvasWrap.touring > canvas { object-fit:contain; background:#000; }
`;

export function createCameraTour(app) {
  let open = false, playing = false, time = 0, last = 0, plan = null, planKey = '', chosen = null;
  let video = null; // { recorder, chunks, started, hold, cancelled }
  const camera = new THREE.PerspectiveCamera(60, 1, 10, 200000);
  camera.rotation.order = 'YXZ';

  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const shield = document.createElement('div');
  shield.id = 'tourShield';
  const panel = document.createElement('div');
  panel.id = 'tourPanel';
  panel.innerHTML = `
    <div class="row"><strong class="grow">Recorrido de cámara</strong><button data-a="close" title="Cerrar (Esc)">✕</button></div>
    <div data-a="empty">Dibuja en el piso el camino que hará la cámara: cada toque es un punto y con ✓ terminas. Después vuelve a tocar “Recorrido”.</div>
    <div class="row"><select data-a="curve" class="grow" title="Qué curva sigue la cámara"></select><button data-a="draw">✏️ Dibujar camino</button></div>
    <div data-a="controls" style="display:contents">
      <div class="row"><button data-a="play" class="grow">▶ Ver recorrido</button><button data-a="reverse" title="Caminar al revés">⇄ Al revés</button></div>
      <input type="range" data-a="time" data-nobox min="0" max="1000" value="0" title="Adelantar o retroceder">
      <div class="row"><label class="grow">Altura (mm) <input type="number" data-a="height" min="50" step="50"></label>
        <label>Segundos <input type="number" data-a="seconds" min="3" step="1"></label></div>
      <button data-a="video">🎥 Guardar video</button>
      <button data-a="real" title="Con sombras suaves, rebotes y reflejos; tarda mucho más">🎬 Video realista</button>
    </div>`;
  app.wrap.appendChild(shield);
  app.wrap.appendChild(panel);
  const $ = (a) => panel.querySelector(`[data-a="${a}"]`);
  // que tocar aqui no mueva la camara ni elija piezas detras
  [shield, panel].forEach((el) => ['pointerdown', 'pointerup', 'wheel', 'dblclick', 'contextmenu'].forEach((n) =>
    el.addEventListener(n, (e) => e.stopPropagation())));

  const openBtn = document.createElement('button');
  openBtn.className = 'vp-pill-btn';
  openBtn.textContent = 'Recorrido';
  openBtn.title = 'Pasear la cámara por una curva y guardar el video';
  app.bar.appendChild(openBtn);

  const curve = () => app.curves().find((c) => c.id === chosen) || null;
  function settings(c) {
    const s = c.entry.tour || {};
    const p = plan && plan.length;
    return {
      height: s.height > 0 ? s.height : HEIGHT,
      seconds: s.seconds >= 3 ? s.seconds : Math.round(Math.max(5, Math.min(180, (p || 8000) / WALK))),
      reverse: !!s.reverse
    };
  }
  function replan() {
    const c = curve();
    if (!c) { plan = null; planKey = ''; return; }
    const reverse = !!(c.entry.tour && c.entry.tour.reverse);
    const pts = c.points();
    const key = c.id + ':' + reverse + ':' + pts.map((p) => `${p.x | 0},${p.y | 0},${p.z | 0}`).join(';');
    if (key !== planKey) { planKey = key; plan = planTour(pts, reverse); }
  }
  function show() {
    const list = app.curves();
    if (!list.some((c) => c.id === chosen)) chosen = list.length ? list[list.length - 1].id : null;
    const select = $('curve');
    select.replaceChildren(...list.map((c) => new Option(c.name, c.id)));
    select.value = chosen;
    select.style.display = list.length ? '' : 'none';
    replan();
    const c = curve();
    $('empty').style.display = c && plan ? 'none' : '';
    $('controls').style.display = c && plan ? 'contents' : 'none';
    if (c && plan) {
      const s = settings(c);
      $('height').value = s.height;
      $('seconds').value = s.seconds;
      $('reverse').classList.toggle('on', s.reverse);
    }
    buttons();
  }
  function buttons() {
    $('play').textContent = playing ? '⏸ Pausa' : '▶ Ver recorrido';
    $('video').textContent = video ? '⏹ Cancelar la grabación' : '🎥 Guardar video';
    panel.querySelectorAll('select, input, button').forEach((el) => {
      el.disabled = !!video && !['video', 'close'].includes(el.dataset.a);
    });
  }
  function change(values) {
    const c = curve();
    if (!c) return;
    c.entry.tour = { ...(c.entry.tour || {}), ...values };
    app.save();
    show();
  }

  function canvasSize(recording) {
    app.renderer.setPixelRatio(recording ? 1 : Math.min(window.devicePixelRatio, 2));
    if (recording) app.renderer.setSize(VIDEO_W, VIDEO_H, false);
    else app.renderer.setSize(app.wrap.clientWidth, app.wrap.clientHeight);
  }
  function record() {
    const canvas = app.renderer.domElement;
    const type = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']
      .find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t));
    if (!type || !canvas.captureStream) { app.showToast('Este navegador no puede grabar video', 'error'); return; }
    playing = false;
    time = 0;
    canvasSize(true);
    video = { type, chunks: [], recorder: null, frames: 0, hold: 0, cancelled: false };
    buttons();
  }
  function startRecorder() {
    const v = video;
    const stream = app.renderer.domElement.captureStream(FPS);
    v.recorder = new MediaRecorder(stream, { mimeType: v.type, videoBitsPerSecond: 10e6 });
    v.recorder.ondataavailable = (e) => { if (e.data.size) v.chunks.push(e.data); };
    v.recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      if (v.cancelled || !v.chunks.length) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(v.chunks, { type: v.type }));
      a.download = `recorrido-3dpro-${Date.now()}.${v.type.includes('mp4') ? 'mp4' : 'webm'}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      app.showToast('Video guardado en Descargas', 'success');
    };
    v.recorder.start(1000);
    playing = true;
    last = performance.now();
  }
  function stopRecording(cancelled) {
    if (!video) return;
    const v = video;
    video = null;
    v.cancelled = cancelled;
    if (v.recorder && v.recorder.state !== 'inactive') v.recorder.stop();
    playing = false;
    canvasSize(false);
    buttons();
  }

  function setOpen(value) {
    if (value === open) return;
    open = value;
    if (open) {
      const selected = app.selectedCurveId(); // antes de que begin() la suelte
      if (selected != null) chosen = selected;
      app.begin();
      time = 0;
      planKey = '';
    } else {
      stopRecording(true);
      playing = false;
    }
    panel.style.display = open ? 'flex' : 'none';
    shield.style.display = open ? 'block' : 'none';
    openBtn.classList.toggle('active', open);
    if (open) show(); else app.wrap.classList.remove('touring');
  }

  openBtn.addEventListener('click', () => setOpen(true));
  $('close').addEventListener('click', () => setOpen(false));
  $('draw').addEventListener('click', () => { setOpen(false); app.drawPath(); });
  $('curve').addEventListener('change', (e) => { chosen = Number(e.target.value); time = 0; playing = false; show(); });
  $('play').addEventListener('click', () => {
    const c = curve();
    if (!c || !plan) return;
    if (!playing && time >= settings(c).seconds) time = 0;
    playing = !playing;
    last = performance.now();
    buttons();
  });
  $('reverse').addEventListener('click', () => { time = 0; playing = false; change({ reverse: !(curve().entry.tour || {}).reverse }); });
  $('height').addEventListener('change', (e) => { const v = Number(e.target.value); if (v > 0) change({ height: v }); });
  $('seconds').addEventListener('change', (e) => { const v = Number(e.target.value); if (v >= 3) change({ seconds: v }); });
  $('time').addEventListener('input', (e) => {
    const c = curve();
    if (!c) return;
    playing = false;
    time = (e.target.value / 1000) * settings(c).seconds;
    buttons();
  });
  $('video').addEventListener('click', () => {
    if (video) return stopRecording(true);
    const c = curve();
    if (!c || !plan) return;
    if (!window.VideoEncoder || !app.saveVideo) return record(); // navegador antiguo: grabacion en vivo
    playing = false;
    buttons();
    app.saveVideo(shot(c));
  });
  $('real').addEventListener('click', () => {
    const c = curve();
    if (!c || !plan) return;
    playing = false;
    buttons();
    app.realVideo(shot(c));
  });
  // La camara del recorrido, segundo a segundo
  function shot(c) {
    const s = settings(c), path = plan;
    return {
      seconds: s.seconds,
      newCamera: () => {
        const cam = new THREE.PerspectiveCamera(60, 16 / 9, 10, 200000);
        cam.rotation.order = 'YXZ';
        return cam;
      },
      cameraAt(t, cam) {
        const at = sampleTour(path, t, s.seconds, s.height);
        cam.position.copy(at.position);
        cam.rotation.set(at.pitch, at.yaw + Math.PI, 0);
        cam.updateMatrixWorld();
      }
    };
  }
  window.addEventListener('keydown', (e) => { if (open && e.key === 'Escape') setOpen(false); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && video) {
      stopRecording(true);
      app.showToast('Grabación cancelada: deja la app a la vista mientras graba', 'error');
    }
  });

  // Una vez por cuadro: devuelve la camara del recorrido, o null si no hay
  function frame() {
    if (!open) return null;
    const list = app.curves();
    if (list.length !== $('curve').options.length || (chosen != null && !list.some((c) => c.id === chosen))) {
      stopRecording(true);
      show();
    }
    const c = curve();
    if (c && !video) replan();
    if (!c || !plan) { app.wrap.classList.remove('touring'); return null; }
    app.wrap.classList.add('touring');
    const s = settings(c);
    const now = performance.now();
    if (video && app.renderer.domElement.width !== VIDEO_W) canvasSize(true); // cambio la ventana
    if (video && !video.recorder) {
      if (++video.frames > 2) startRecorder();
    } else if (playing) {
      time = Math.min(s.seconds, time + (now - last) / 1000);
    }
    last = now;
    if (playing && time >= s.seconds) {
      if (!video) { playing = false; buttons(); }
      else if (!video.hold) video.hold = now + 800;
      else if (now > video.hold) stopRecording(false);
    }
    $('time').value = Math.round((time / s.seconds) * 1000);
    const at = sampleTour(plan, time, s.seconds, s.height);
    camera.position.copy(at.position);
    camera.rotation.set(at.pitch, at.yaw + Math.PI, 0); // la camara mira hacia -Z
    camera.aspect = video ? VIDEO_W / VIDEO_H : app.wrap.clientWidth / Math.max(1, app.wrap.clientHeight);
    camera.updateProjectionMatrix();
    return camera;
  }

  return { frame, close: () => setOpen(false) };
}
