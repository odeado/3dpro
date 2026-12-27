// Video cuadro a cuadro con lo que se ve en pantalla (efectos incluidos): cada
// cuadro se dibuja con la tarjeta grafica y se comprime con el codificador de
// video del equipo. Si la escena pesa, tarda mas, pero no salta cuadros.

const clockText = s => s < 60 ? `${Math.max(1, Math.round(s))} s` : `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`;

export function initVideoOut(app) {
  const box = document.createElement('div');
  box.id = 'videoOut';
  box.style.cssText = 'position:fixed;inset:0;z-index:200;display:none;align-items:flex-end;justify-content:center;padding:0 12px 30px;background:rgba(0,0,0,.001)';
  box.innerHTML = '<div style="background:rgba(30,32,36,.97);border:1px solid #444;border-radius:10px;padding:12px 16px;width:min(420px,100%);color:#ddd;font-size:13px;display:flex;flex-direction:column;gap:8px">'
    + '<div data-a="text"></div><progress max="1" value="0" style="width:100%"></progress><button class="context-btn" data-a="stop" style="justify-content:center">⏹ Parar y guardar lo que va</button></div>';
  document.body.appendChild(box);
  const text = box.querySelector('[data-a="text"]'), bar = box.querySelector('progress');
  let job = null;
  box.querySelector('[data-a="stop"]').addEventListener('click', () => { if (job) job.stop = true; });

  async function pickVideo(width, height, fps) {
    const bitrate = Math.round(width * height * fps * 0.17);
    for (const hardwareAcceleration of ['prefer-hardware', 'no-preference']) {
      for (const [codec, string] of [['avc', 'avc1.640033'], ['avc', 'avc1.640028'], ['vp9', 'vp09.00.51.08'], ['vp9', 'vp09.00.40.08']]) {
        const config = { codec: string, width, height, bitrate, framerate: fps, hardwareAcceleration };
        const ok = await VideoEncoder.isConfigSupported(config).catch(() => null);
        if (ok && ok.supported) return { codec, config };
      }
    }
    return null;
  }
  async function pickAudio() {
    if (!window.AudioEncoder) return null;
    for (const [codec, string] of [['aac', 'mp4a.40.2'], ['opus', 'opus']]) {
      const config = { codec: string, sampleRate: 48000, numberOfChannels: 2, bitrate: 192000 };
      const ok = await AudioEncoder.isConfigSupported(config).catch(() => null);
      if (ok && ok.supported) return { codec, config };
    }
    return null;
  }
  // La cancion (repetida si es corta) a 48 kHz estereo, del largo del video
  async function soundTrack(buffer, seconds) {
    const off = new OfflineAudioContext(2, Math.ceil(seconds * 48000), 48000);
    const src = off.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.connect(off.destination);
    src.start();
    return off.startRendering();
  }

  // frame(t, dt) dibuja el cuadro del segundo t en el canvas
  async function save({ seconds, width, height, fps = 30, song, frame, name }) {
    if (job) return false;
    if (!window.VideoEncoder) { app.toast('Este navegador no puede armar el video. Usa Chrome o Edge.', 'error'); return false; }
    const task = job = { stop: false };
    let encoder = null, sound = null, done = 0, failure = null, blob = null;
    box.style.display = 'flex';
    text.textContent = 'Preparando el video…';
    bar.value = 0;
    try {
      const { Muxer, ArrayBufferTarget } = await import('./PathTracer.bundle.js');
      const video = await pickVideo(width, height, fps);
      if (!video) throw new Error('el equipo no tiene un codificador de video para este tamaño');
      const audio = song ? await pickAudio() : null;
      const muxer = new Muxer({ target: new ArrayBufferTarget(), fastStart: 'in-memory', video: { codec: video.codec, width, height, frameRate: fps },
        ...(audio ? { audio: { codec: audio.codec, sampleRate: 48000, numberOfChannels: 2 } } : {}) });
      const fail = e => { failure = e; task.stop = true; };
      encoder = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: fail });
      encoder.configure(video.config);
      const total = Math.max(1, Math.round(seconds * fps));
      const started = performance.now();
      app.begin(width, height);
      try {
        while (done < total && !task.stop) {
          frame(done / fps, done ? 1 / fps : 0);
          const picture = new VideoFrame(app.canvas, { timestamp: Math.round(done * 1e6 / fps), duration: Math.round(1e6 / fps) });
          encoder.encode(picture, { keyFrame: done % (fps * 2) === 0 });
          picture.close();
          done++;
          while (encoder.encodeQueueSize > 4) await new Promise(r => setTimeout(r, 5));
          if (done % 3 === 0 || done === total) {
            const spent = (performance.now() - started) / 1000;
            bar.value = done / total;
            text.textContent = `Cuadro ${done} de ${total}. Faltan unos ${clockText(spent / done * (total - done))}.`;
            await new Promise(r => setTimeout(r, 0)); // que se vea el avance y el boton responda
          }
        }
      } finally { app.end(); }
      if (failure) throw failure;
      await encoder.flush();
      if (audio && done) {
        text.textContent = 'Agregando la música…';
        const track = await soundTrack(song, done / fps);
        sound = new AudioEncoder({ output: (c, m) => muxer.addAudioChunk(c, m), error: fail });
        sound.configure(audio.config);
        const left = track.getChannelData(0), right = track.getChannelData(1);
        for (let at = 0; at < track.length; at += 4800) {
          const n = Math.min(4800, track.length - at), data = new Float32Array(n * 2);
          data.set(left.subarray(at, at + n), 0);
          data.set(right.subarray(at, at + n), n);
          const piece = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfChannels: 2, numberOfFrames: n, timestamp: Math.round(at / 48000 * 1e6), data });
          sound.encode(piece);
          piece.close();
        }
        await sound.flush();
        if (failure) throw failure;
      }
      if (done) {
        muxer.finalize();
        blob = new Blob([muxer.target.buffer], { type: 'video/mp4' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `${name}-${Date.now()}.mp4`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 60000);
        app.toast(done === total ? `Video guardado en Descargas (${clockText((performance.now() - started) / 1000)})` : `Guardé los ${(done / fps).toFixed(1)} s que alcanzaron a salir`, 'success');
      }
    } catch (err) {
      console.error(err);
      app.toast(`No se pudo hacer el video: ${err && err.message ? err.message : err}`, 'error');
    }
    for (const e of [encoder, sound]) if (e && e.state !== 'closed') e.close();
    box.style.display = 'none';
    job = null;
    return !!blob;
  }
  return { save, busy: () => !!job };
}
