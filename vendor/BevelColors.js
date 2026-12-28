/**
 * BevelColors.js — Color propio para el bisel y para el costado.
 * Sin elegir nada la pieza sigue con un solo material, como siempre.
 * entry.bevelLook / entry.sideLook = { preset, color } o null ("Igual que la pieza").
 * La geometria trae en userData.parts que triangulos son cara (0), bisel (1) y
 * costado (2): [[inicio, cuantos, parte]].
 */
import * as THREE from './three.module.js';
import { MATERIAL_PRESETS } from './MaterialFX.js';

const CHOICES = ['gold', 'chrome', 'silver', 'copper', 'obsidian', 'plastic', 'matte', 'neon_w', 'neon_g'];
const SHORT = { gold: 'Oro', chrome: 'Cromo', silver: 'Plata', copper: 'Cobre', obsidian: 'Negro', plastic: 'Plástico', matte: 'Mate', neon_w: 'Neón blanco', neon_g: 'Neón verde' };
const KEYS = [null, 'bevelLook', 'sideLook'];

export function partsOf(geo) {
  const parts = geo && geo.userData && geo.userData.parts;
  if (!parts || !parts.length) return null;
  const total = geo.index ? geo.index.count : geo.attributes.position.count;
  return parts.reduce((n, p) => n + p[1], 0) === total ? parts : null;
}

function makeMaterial() {
  return new THREE.MeshPhysicalMaterial();
}

function dress(mat, look, base) {
  const p = MATERIAL_PRESETS[look.preset] || {};
  const color = look.preset === 'custom' ? look.color : p.color;
  mat.color.set(color || '#ffffff');
  mat.metalness = p.metalness != null ? p.metalness : base.metalness;
  mat.roughness = p.roughness != null ? p.roughness : base.roughness;
  mat.clearcoat = p.clearcoat || 0;
  mat.clearcoatRoughness = 0.08;
  const glow = p.glow || 0;
  mat.emissive.set(glow ? (p.glowColor || color) : '#000000');
  mat.emissiveIntensity = glow ? glow * glow * 3.5 : 0;
  const see = base.opacity < 1;
  if (mat.transparent !== see) { mat.transparent = see; mat.needsUpdate = true; }
  mat.opacity = base.opacity;
  mat.wireframe = base.wireframe;
  mat.side = base.side;
}

/** Se llama en cada cuadro: deja grupos y materiales como dicen los "looks". */
export function syncBevelLooks(entry) {
  const mesh = entry && entry.mesh;
  if (!mesh || !mesh.isMesh || !mesh.material) return;
  const own = entry._lookMats;
  const wanted = !!(entry.bevelLook || entry.sideLook);
  if (!wanted && !own) return; // lo normal: no se toca nada
  const geo = mesh.geometry;
  const parts = wanted ? partsOf(geo) : null;
  const base = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  if (!parts) {
    if (own) {
      mesh.material = base;
      geo.clearGroups();
      own.forEach(m => m && m.dispose());
      entry._lookMats = null;
    }
    return;
  }
  const mats = entry._lookMats || (entry._lookMats = [null, null, null]);
  const list = [base, base, base];
  [1, 2].forEach(i => {
    const look = entry[KEYS[i]];
    if (!look) return;
    if (!mats[i]) mats[i] = makeMaterial();
    dress(mats[i], look, base);
    list[i] = mats[i];
  });
  const now = mesh.material;
  if (!Array.isArray(now) || now.length !== 3 || list.some((m, i) => now[i] !== m)) mesh.material = list;
  if (geo.groups.length !== parts.length) {
    geo.clearGroups();
    parts.forEach(p => geo.addGroup(p[0], p[1], p[2]));
  }
}

/**
 * Panel "Colores": una fila de muestras para el bisel y otra para el costado.
 * ctx: { button, getEntry, apply(entry, key, look), done() }
 */
export function createBevelColorPanel(ctx) {
  const style = document.createElement('style');
  style.textContent = `
    #bevelColorPanel { position:fixed; z-index:1200; display:none; width:330px; max-width:calc(100vw - 16px); padding:10px 12px; background:#1f2227; border:1px solid #3a3f47; border-radius:10px; box-shadow:0 10px 30px rgba(0,0,0,.45); color:#e6e6e6; font-size:12px; }
    #bevelColorPanel b { display:block; margin:2px 0 6px; }
    #bevelColorPanel .row { display:grid; grid-template-columns:repeat(4,1fr); gap:6px; margin-bottom:10px; }
    #bevelColorPanel button, #bevelColorPanel label { display:flex; flex-direction:column; align-items:center; gap:4px; min-height:52px; padding:5px 2px; background:#2a2e35; border:2px solid transparent; border-radius:8px; color:inherit; font:inherit; font-size:11px; cursor:pointer; text-align:center; }
    #bevelColorPanel .on { border-color:#4a9eff; }
    #bevelColorPanel i { width:24px; height:24px; border-radius:50%; border:1px solid #0006; }
    #bevelColorPanel input { width:30px; height:24px; padding:0; border:0; background:none; }`;
  document.head.appendChild(style);
  const panel = document.createElement('div');
  panel.id = 'bevelColorPanel';
  document.body.appendChild(panel);
  const rows = [['bevelLook', 'Color del bisel'], ['sideLook', 'Color del costado']].map(([key, title]) => {
    const head = document.createElement('b');
    head.textContent = title;
    const row = document.createElement('div');
    row.className = 'row';
    const choose = (look, final) => {
      const e = ctx.getEntry();
      if (!e) return;
      ctx.apply(e, key, look);
      refresh();
      if (final) ctx.done();
    };
    const card = (tag, name, swatch) => {
      const el = document.createElement(tag);
      if (tag === 'button') el.type = 'button';
      el.append(swatch, document.createTextNode(name));
      row.appendChild(el);
      return el;
    };
    const dot = (css) => { const i = document.createElement('i'); i.style.background = css; return i; };
    const same = card('button', 'Igual que la pieza', dot('linear-gradient(135deg,#888 45%,#555 55%)'));
    same.addEventListener('click', () => choose(null, true));
    const input = document.createElement('input');
    input.type = 'color';
    input.value = key === 'bevelLook' ? '#d4af37' : '#c4151c';
    const custom = card('label', 'Color', input);
    input.addEventListener('input', () => choose({ preset: 'custom', color: input.value }, false));
    input.addEventListener('change', () => choose({ preset: 'custom', color: input.value }, true));
    const cards = CHOICES.map(k => {
      const p = MATERIAL_PRESETS[k];
      const css = p.glow ? `radial-gradient(circle,#fff 20%,${p.color})` : p.metalness > 0.5
        ? `linear-gradient(135deg,#fff,${p.color} 40%,#333)` : p.color;
      const el = card('button', SHORT[k], dot(css));
      el.addEventListener('click', () => choose({ preset: k, color: p.color }, true));
      return [k, el];
    });
    panel.append(head, row);
    return { key, same, custom, input, cards };
  });

  function refresh() {
    const e = ctx.getEntry();
    rows.forEach(r => {
      const look = e && e[r.key];
      r.same.classList.toggle('on', !look);
      r.custom.classList.toggle('on', !!look && look.preset === 'custom');
      if (look && look.preset === 'custom') r.input.value = look.color;
      r.cards.forEach(([k, el]) => el.classList.toggle('on', !!look && look.preset === k));
    });
  }
  function close() { panel.style.display = 'none'; }
  ctx.button.addEventListener('click', () => {
    if (panel.style.display === 'block') { close(); return; }
    refresh();
    panel.style.display = 'block';
    const r = ctx.button.getBoundingClientRect();
    panel.style.left = Math.max(8, Math.min(r.left, window.innerWidth - panel.offsetWidth - 8)) + 'px';
    panel.style.top = (r.bottom + 6) + 'px';
    panel.style.maxHeight = (window.innerHeight - r.bottom - 14) + 'px';
    panel.style.overflowY = 'auto';
  });
  return { close, refresh };
}
