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

export function getPanelColor(panelId) {
  const hue = HUES[((panelId || 1) - 1) % HUES.length];
  return {
    fill: `hsl(${hue} 65% 80%)`,
    stroke: `hsl(${hue} 52% 38%)`
  };
}

export function esc(s) {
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
export const EDGE_BAND_OPTIONS = [
  { id: 'none', label: 'Sin canto', fn: () => 0 },
  { id: '1L',   label: '1 Largo',   fn: (l) => l },
  { id: '2L',   label: '2 Largos',  fn: (l) => l * 2 },
  { id: '1L1A', label: '1 L + 1 A', fn: (l, a) => l + a },
  { id: '2L1A', label: '2 L + 1 A', fn: (l, a) => l * 2 + a },
  { id: 'all',  label: '4 lados',   fn: (l, a) => (l + a) * 2 }
];

export function computeEdgeBandMeters(panel, edgeMode) {
  const opt = EDGE_BAND_OPTIONS.find(o => o.id === edgeMode) || EDGE_BAND_OPTIONS[0];
  const cmPerPiece = opt.fn(Number(panel.largo) || 0, Number(panel.ancho) || 0);
  return (cmPerPiece * (Number(panel.cantidad) || 0)) / 100; // meters
}

export function getSheetForThickness(espesorMm, mainSheetDef) {
  const t = Math.round(Number(espesorMm) || 0);
  if (t > 0 && t <= 6) {
    return { label: `Fondo ${t}mm — Cholguán (244 × 172 cm)`, material: `Cholguan ${t}mm`, largo: 244, ancho: 172 };
  }
  return {
    label: `${mainSheetDef.label} (${t} mm)`,
    material: `${mainSheetDef.material} ${t}mm`,
    largo: mainSheetDef.largo,
    ancho: mainSheetDef.ancho
  };
}

/** Nombre sin los agregados automaticos: "Lateral (copia) (Espejo X)" -> "Lateral". */
export function baseName(name) {
  return String(name || '').replace(/(\s*\((copia|espejo [xyz])\))+\s*$/i, '').trim();
}

export function extractGroupedPanels(rawItems) {
  const groups = new Map();
  let nextId = 1;

  for (const item of rawItems) {
    // Ordena las 3 dimensiones de mayor a menor para obtener Largo × Ancho × Espesor
    const sorted = [item.w, item.h, item.d].sort((a, b) => b - a);
    const largoMm = Math.round(sorted[0] * 10) / 10;
    const anchoMm = Math.round(sorted[1] * 10) / 10;
    const espesorMm = Math.round(sorted[2] * 10) / 10;
    const cleanName = baseName(item.name) || 'Pieza';
    // El vidrio no se junta con la madera aunque se llame y mida igual
    const key = `${cleanName.toLowerCase()}|${Math.round(largoMm)}|${Math.round(anchoMm)}|${Math.round(espesorMm)}${item.glass ? '|vidrio' : ''}${item.cut ? '|' + item.cut : ''}`;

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
        activo: true,
        glass: !!item.glass,
        cut: item.cut || '',
        bool: false
      };
      groups.set(key, g);
    }
    g.cantidad += 1;
    if (item.bool) g.bool = true;
  }

  return Array.from(groups.values());
}

/**
 * Por qué una fila parte fuera de las planchas ('' = va en plancha). El
 * usuario puede cambiarlo marcando o desmarcando la fila.
 */
export const MAX_BOARD_MM = 36;

export function panelSkipReason(panel) {
  if (panel.glass || /vidrio|cristal/i.test(panel.etiqueta)) return 'vidrio';
  if (Math.round(panel.espesorMm) > MAX_BOARD_MM) return 'no es tabla';
  return '';
}

/**
 * Construye el JSON compatible con `C:\Scripts\EditorPlancha` (botón Importar).
 */
export function buildEditorPlanchaJSON(groupedPanels, sheetDef, options = {}) {
  let largo = Number(sheetDef.largo) || 183;
  let ancho = Number(sheetDef.ancho) || 250;
  // La veta corre por el lado mas largo de la plancha y el largo de cada
  // pieza va en ese mismo sentido, asi que la plancha se pone acostada.
  if (options.considerarGrano && ancho > largo) [largo, ancho] = [ancho, largo];
  const sheets = [
    {
      id: 1,
      largo,
      ancho,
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
  const unit = options.unit === 'mm' ? 'mm' : 'cm';
  const fmtPieceDim = (cmVal) => unit === 'mm' ? String(Math.round(cmVal * 10)) : (Math.round(cmVal * 10) / 10).toFixed(1).replace(/\.0$/, '');
  (sheet.placements || []).forEach(p => {
    const { fill, stroke } = getPanelColor(p.panelId);
    const cx = pad + p.x;
    const cy = pad + p.y;
    out.push(`<g class="plancha-piece" data-panel-id="${p.panelId}" style="cursor:pointer; transition:opacity 0.14s ease;">`);
    out.push(`<rect class="plancha-piece-rect" x="${cx}" y="${cy}" width="${p.w}" height="${p.h}" fill="${fill}" stroke="${stroke}" stroke-width="0.9"/>`);
    // Indicador visual de tapacanto (línea naranja en los bordes canteados)
    const bandMode = options.edgeBandsByPanelId && options.edgeBandsByPanelId[p.panelId];
    if (bandMode && bandMode !== 'none') {
      const m = Math.min(1.6, Math.min(p.w, p.h) * 0.08);
      const isHorizLong = p.w >= p.h;
      const topB = (bandMode === 'all' || (isHorizLong ? (bandMode === '1L' || bandMode === '2L' || bandMode === '1L1A' || bandMode === '2L1A') : (bandMode === '2L1A')));
      const botB = (bandMode === 'all' || (isHorizLong ? (bandMode === '2L' || bandMode === '2L1A') : false));
      const leftB = (bandMode === 'all' || (!isHorizLong ? (bandMode === '1L' || bandMode === '2L' || bandMode === '1L1A' || bandMode === '2L1A') : (bandMode === '1L1A' || bandMode === '2L1A')));
      const rightB = (bandMode === 'all' || (!isHorizLong ? (bandMode === '2L' || bandMode === '2L1A') : false));
      if (topB) out.push(`<line x1="${cx + m}" y1="${cy + m}" x2="${cx + p.w - m}" y2="${cy + m}" stroke="#ff6d00" stroke-width="${(m * 1.1).toFixed(2)}"/>`);
      if (botB) out.push(`<line x1="${cx + m}" y1="${cy + p.h - m}" x2="${cx + p.w - m}" y2="${cy + p.h - m}" stroke="#ff6d00" stroke-width="${(m * 1.1).toFixed(2)}"/>`);
      if (leftB) out.push(`<line x1="${cx + m}" y1="${cy + m}" x2="${cx + m}" y2="${cy + p.h - m}" stroke="#ff6d00" stroke-width="${(m * 1.1).toFixed(2)}"/>`);
      if (rightB) out.push(`<line x1="${cx + p.w - m}" y1="${cy + m}" x2="${cx + p.w - m}" y2="${cy + p.h - m}" stroke="#ff6d00" stroke-width="${(m * 1.1).toFixed(2)}"/>`);
    }
    if (p.w > fs * 2.2 && p.h > fs * 2.2) {
      const lfs = Math.max(4.5, Math.min(fs, Math.min(p.w, p.h) * 0.18));
      out.push(`<text x="${cx + p.w / 2}" y="${cy + p.h / 2 - lfs * 0.45}" font-size="${lfs.toFixed(1)}" font-weight="600" fill="#1c2a33" text-anchor="middle" dominant-baseline="middle">${esc(p.label)}</text>`);
      out.push(`<text x="${cx + p.w / 2}" y="${cy + p.h / 2 + lfs * 0.75}" font-size="${(lfs * 0.85).toFixed(1)}" fill="#2f434f" text-anchor="middle" dominant-baseline="middle">${fmtPieceDim(p.w)}×${fmtPieceDim(p.h)}${unit === 'mm' ? ' mm' : ''}</text>`);
    }
    out.push(`</g>`);
  });

  // Cotas externas
  const cTop = `${fmtPieceDim(sheet.w)} ${unit}`;
  const cSide = `${fmtPieceDim(sheet.h)} ${unit}`;
  out.push(`<text x="${pad + sheet.w / 2}" y="${pad * 0.52}" font-size="${fs.toFixed(1)}" fill="#ff9f68" text-anchor="middle" dominant-baseline="middle">${cTop}</text>`);
  out.push(`<text x="${pad * 0.45}" y="${pad + sheet.h / 2}" font-size="${fs.toFixed(1)}" fill="#ff9f68" text-anchor="middle" dominant-baseline="middle" transform="rotate(-90 ${pad * 0.45} ${pad + sheet.h / 2})">${cSide}</text>`);
  if (options.considerarGrano) {
    out.push(`<text x="${pad + sheet.w - 4}" y="${pad + fs + 2}" font-size="${(fs * 0.8).toFixed(1)}" fill="#495057" text-anchor="end">↔ veta</text>`);
  }

  out.push('</svg>');
  return out.join('');
}
