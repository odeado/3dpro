// Pintar color sobre la figura con la brocha (dentro de Esculpir). Sin textura,
// el color va en cada vertice; con textura, se pinta sobre la imagen misma.

export function createPaint(THREE) {
  const edge = (d, R) => Math.max(0, Math.min(1, (1 - d / R) / 0.2)); // borde firme, apenas suave

  /** Deja la figura lista para pintar. Devuelve 'vertex', 'texture' o null. */
  function prepare(entry) {
    const m = entry.mesh.material, geo = entry.mesh.geometry;
    if (!m || Array.isArray(m) || !m.color) return null;
    if (m.map || entry.textureDataUrl) {
      if (!m.map?.image || !geo.attributes.uv || !entry.textureDataUrl || entry.texLib) return null;
      if (!m.map.userData.paint) {
        const src = m.map.image, canvas = document.createElement('canvas');
        canvas.width = Math.min(2048, Math.max(1024, src.width));
        canvas.height = Math.max(1, Math.round(canvas.width * src.height / src.width));
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
        const map = new THREE.CanvasTexture(canvas);
        ['colorSpace', 'wrapS', 'wrapT', 'flipY', 'rotation', 'anisotropy'].forEach(k => { map[k] = m.map[k]; });
        map.repeat.copy(m.map.repeat); map.offset.copy(m.map.offset); map.center.copy(m.map.center);
        map.userData.paint = { ctx, img: ctx.getImageData(0, 0, canvas.width, canvas.height) };
        m.map = map; m.needsUpdate = true;
      }
      return 'texture';
    }
    if (!geo.attributes.color || !m.vertexColors) {
      const n = geo.attributes.position.count, data = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) m.color.toArray(data, i * 3);
      geo.setAttribute('color', new THREE.BufferAttribute(data, 3));
      entry.paintBase = m.color.getHex();
      m.color.set(0xffffff); m.vertexColors = true; m.needsUpdate = true;
    }
    return 'vertex';
  }

  /** Un toque sobre la textura. centers en milimetros, s = escala de la figura. */
  function texture(entry, s, centers, R, hex, alpha) {
    const geo = entry.mesh.geometry, P = geo.attributes.position, U = geo.attributes.uv, I = geo.index;
    const map = entry.mesh.material.map, { ctx, img } = map.userData.paint;
    const W = img.width, H = img.height, out = img.data;
    const c = new THREE.Color(hex).convertLinearToSRGB(), rgb = [c.r * 255, c.g * 255, c.b * 255];
    const count = I ? I.count : P.count;
    const p = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], t = [[0, 0], [0, 0], [0, 0]];
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let f = 0; f < count; f += 3) {
      for (let k = 0; k < 3; k++) {
        const v = I ? I.getX(f + k) : f + k;
        p[k][0] = P.getX(v) * s[0]; p[k][1] = P.getY(v) * s[1]; p[k][2] = P.getZ(v) * s[2];
      }
      const near = centers.some(o => [0, 1, 2].reduce((d2, j) => {
        const lo = Math.min(p[0][j], p[1][j], p[2][j]), hi = Math.max(p[0][j], p[1][j], p[2][j]);
        const d = o[j] < lo ? lo - o[j] : (o[j] > hi ? o[j] - hi : 0);
        return d2 + d * d;
      }, 0) < R * R);
      if (!near) continue;
      for (let k = 0; k < 3; k++) {
        const v = I ? I.getX(f + k) : f + k;
        t[k][0] = U.getX(v) * W; t[k][1] = (map.flipY ? 1 - U.getY(v) : U.getY(v)) * H;
      }
      const [[ax, ay], [bx, by], [cx, cy]] = t;
      const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (Math.abs(area) < 1e-9) continue;
      const lx = Math.max(0, Math.floor(Math.min(ax, bx, cx)) - 1), hx = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx)) + 1);
      const ly = Math.max(0, Math.floor(Math.min(ay, by, cy)) - 1), hy = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)) + 1);
      for (let y = ly; y <= hy; y++) for (let x = lx; x <= hx; x++) {
        const px = x + 0.5, py = y + 0.5;
        const u = ((px - ax) * (cy - ay) - (cx - ax) * (py - ay)) / area;
        const v = ((bx - ax) * (py - ay) - (px - ax) * (by - ay)) / area;
        if (u < -0.02 || v < -0.02 || u + v > 1.02) continue;
        let w = 0;
        for (const o of centers) {
          let d2 = 0;
          for (let j = 0; j < 3; j++) { const d = p[0][j] + (p[1][j] - p[0][j]) * u + (p[2][j] - p[0][j]) * v - o[j]; d2 += d * d; }
          if (d2 < R * R) w = Math.max(w, edge(Math.sqrt(d2), R));
        }
        if (!w) continue;
        const at = (y * W + x) * 4, k = w * alpha;
        for (let j = 0; j < 3; j++) out[at + j] += (rgb[j] - out[at + j]) * k;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    if (x1 < 0) return;
    ctx.putImageData(img, 0, 0, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
    map.needsUpdate = true;
  }

  /** Al levantar el lapiz: la imagen pintada queda como textura de la figura. */
  function commitTexture(entry) {
    entry.textureDataUrl = entry.mesh.material.map.userData.paint.ctx.canvas.toDataURL('image/png');
  }

  return { prepare, texture, commitTexture };
}
