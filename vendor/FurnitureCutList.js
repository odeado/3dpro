/**
 * FurnitureCutList.js — Integración de modo Muebles (estilo Moblo 3D) y
 * exportación/cálculo de corte con el motor guillotina de EditorPlancha.
 */

export const BOARD_PRESETS = {
  'board-lateral': { label: 'Lateral (18mm)',      w: 18,  h: 720, d: 400, color: 0xd9b382 },
  'board-shelf':   { label: 'Repisa (18mm)',       w: 600, h: 18,  d: 400, color: 0xd9b382 },
  'board-top':     { label: 'Tapa / Base (18mm)',  w: 800, h: 18,  d: 450, color: 0xcfa46e },
  'board-door':    { label: 'Puerta (18mm)',       w: 395, h: 715, d: 18,  color: 0xe6d4bc },
  'board-back':    { label: 'Fondo (3mm)',         w: 796, h: 716, d: 3,   color: 0x9b8b7a },
  'board-plinth':  { label: 'Zócalo (18mm)',       w: 764, h: 80,  d: 18,  color: 0xb88f60 }
};

export const SHEET_PRESETS = [
  { id: 'melamina18', label: 'Melamina 18mm (183 × 250 cm)', largo: 183, ancho: 250, material: 'Melamina 18mm' },
  { id: 'melamina15', label: 'Melamina 15mm (183 × 250 cm)', largo: 183, ancho: 250, material: 'Melamina 15mm' },
  { id: 'cholguan',   label: 'Cholguán / Fondo 3mm (244 × 172 cm)', largo: 244, ancho: 172, material: 'Cholguan' },
  { id: 'durolac',    label: 'Durolac / MDF (152 × 224 cm)', largo: 152, ancho: 224, material: 'Durolac' },
  { id: 'custom',     label: 'Medida personalizada (cm)', largo: 183, ancho: 250, material: 'Tablero' }
];

const HUES = [207, 4, 45, 130, 262, 15, 172, 322, 95, 235, 55, 190];

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

export function fmtDim(mmVal, unit = 'mm') {
  if (!Number.isFinite(mmVal)) return '0';
  if (unit === 'cm') {
    const cm = Math.round((mmVal / 10) * 10) / 10;
    return cm % 1 === 0 ? String(cm) : cm.toFixed(1);
  }
  const r = Math.round(mmVal * 10) / 10;
  return r % 1 === 0 ? String(r) : r.toFixed(1);
}

/**
 * Convierte las figuras sólidas visibles de la escena en filas agrupadas por
 * (nombre, largo, ancho, espesor) y devuelve el formato exacto `panels` de
 * EditorPlancha (en centímetros).
 */
export function extractGroupedPanels(rawItems) {
  const groups = new Map();
  let nextId = 1;

  for (const item of rawItems) {
    // Ordena las 3 dimensiones de mayor a menor para obtener Largo × Ancho × Espesor
    const sorted = [item.w, item.h, item.d].sort((a, b) => b - a);
    const largoMm = Math.round(sorted[0] * 10) / 10;
    const anchoMm = Math.round(sorted[1] * 10) / 10;
    const espesorMm = Math.round(sorted[2] * 10) / 10;
    const cleanName = String(item.name || 'Pieza').replace(/\s*\(copia\)\s*$/i, '').trim() || 'Pieza';
    const key = `${cleanName.toLowerCase()}|${Math.round(largoMm)}|${Math.round(anchoMm)}|${Math.round(espesorMm)}`;

    let g = groups.get(key);
    if (!g) {
      g = {
        id: nextId++,
        etiqueta: cleanName,
        material: `${Math.round(espesorMm)}mm`,
        largoMm,
        anchoMm,
        espesorMm,
        largo: Math.round((largoMm / 10) * 10) / 10, // cm para EditorPlancha
        ancho: Math.round((anchoMm / 10) * 10) / 10, // cm para EditorPlancha
        cantidad: 0,
        activo: true
      };
      groups.set(key, g);
    }
    g.cantidad += 1;
  }

  return Array.from(groups.values());
}

/**
 * Construye el JSON compatible con `C:\Scripts\EditorPlancha` (botón Importar).
 */
export function buildEditorPlanchaJSON(groupedPanels, sheetDef, options = {}) {
  const sheets = [
    {
      id: 1,
      largo: Number(sheetDef.largo) || 183,
      ancho: Number(sheetDef.ancho) || 250,
      cantidad: 50,
      etiqueta: sheetDef.label || 'Plancha',
      material: sheetDef.material || 'Melamina',
      activo: true
    }
  ];
  const panels = groupedPanels.map((p, i) => ({
    id: i + 1,
    largo: p.largo,
    ancho: p.ancho,
    cantidad: p.cantidad,
    etiqueta: p.etiqueta,
    material: '',
    activo: true
  }));
  return {
    panels,
    sheets,
    options: {
      kerf: Number(options.kerf) || 0,
      mostrarEtiquetas: true,
      usarSoloUnaHoja: false,
      considerarMaterial: false,
      franjaBorde: false,
      considerarGrano: !!options.considerarGrano,
      prioridad: 'desperdicio'
    }
  };
}

/**
 * Renderiza el SVG de una hoja calculada por CuttingEngine (EditorPlancha).
 */
export function renderCutSheetSVG(sheet, options = {}) {
  const pad = Math.max(14, Math.round(Math.max(sheet.w, sheet.h) * 0.045));
  const totalW = sheet.w + pad * 2;
  const totalH = sheet.h + pad * 2 + pad * 0.5;
  const fs = Math.max(5.5, Math.min(sheet.w, sheet.h) * 0.036);

  const out = [];
  out.push(`<svg viewBox="0 0 ${totalW} ${totalH}" style="width:100%; height:auto; max-height:64vh; display:block; background:#1c2026; border-radius:6px;" xmlns="http://www.w3.org/2000/svg" font-family="system-ui, Arial, sans-serif">`);
  out.push(`<rect x="${pad}" y="${pad}" width="${sheet.w}" height="${sheet.h}" fill="#f8f9fa" stroke="#6c757d" stroke-width="1"/>`);

  // Sobrantes
  (sheet.freeRects || []).forEach(r => {
    out.push(`<rect x="${pad + r.x}" y="${pad + r.y}" width="${r.w}" height="${r.h}" fill="#dfe4ea" stroke="#9aa4ab" stroke-width="0.6" stroke-dasharray="3,2"/>`);
    if (r.w > sheet.w * 0.14 && r.h > sheet.h * 0.08) {
      out.push(`<text x="${pad + r.x + r.w / 2}" y="${pad + r.y + r.h / 2}" font-size="${(fs * 0.72).toFixed(1)}" fill="#6c757d" text-anchor="middle" dominant-baseline="middle">${r.w.toFixed(1)}×${r.h.toFixed(1)}</text>`);
    }
  });

  // Piezas colocadas
  (sheet.placements || []).forEach(p => {
    const hue = HUES[((p.panelId || 1) - 1) % HUES.length];
    const fill = `hsl(${hue} 65% 80%)`;
    const stroke = `hsl(${hue} 52% 38%)`;
    const cx = pad + p.x;
    const cy = pad + p.y;
    out.push(`<rect x="${cx}" y="${cy}" width="${p.w}" height="${p.h}" fill="${fill}" stroke="${stroke}" stroke-width="0.9"/>`);
    if (p.w > fs * 2.2 && p.h > fs * 2.2) {
      const lfs = Math.max(4.5, Math.min(fs, Math.min(p.w, p.h) * 0.18));
      out.push(`<text x="${cx + p.w / 2}" y="${cy + p.h / 2 - lfs * 0.45}" font-size="${lfs.toFixed(1)}" font-weight="600" fill="#1c2a33" text-anchor="middle" dominant-baseline="middle">${esc(p.label)}</text>`);
      out.push(`<text x="${cx + p.w / 2}" y="${cy + p.h / 2 + lfs * 0.75}" font-size="${(lfs * 0.85).toFixed(1)}" fill="#2f434f" text-anchor="middle" dominant-baseline="middle">${p.w.toFixed(1)}×${p.h.toFixed(1)}</text>`);
    }
  });

  // Cotas externas
  const cTop = `${Math.round(sheet.w * 10) / 10} cm`;
  const cSide = `${Math.round(sheet.h * 10) / 10} cm`;
  out.push(`<text x="${pad + sheet.w / 2}" y="${pad * 0.52}" font-size="${fs.toFixed(1)}" fill="#ff9f68" text-anchor="middle" dominant-baseline="middle">${cTop}</text>`);
  out.push(`<text x="${pad * 0.45}" y="${pad + sheet.h / 2}" font-size="${fs.toFixed(1)}" fill="#ff9f68" text-anchor="middle" dominant-baseline="middle" transform="rotate(-90 ${pad * 0.45} ${pad + sheet.h / 2})">${cSide}</text>`);
  if (options.considerarGrano) {
    out.push(`<text x="${pad + sheet.w - 4}" y="${pad + fs + 2}" font-size="${(fs * 0.8).toFixed(1)}" fill="#495057" text-anchor="end">↕ veta</text>`);
  }

  out.push('</svg>');
  return out.join('');
}
