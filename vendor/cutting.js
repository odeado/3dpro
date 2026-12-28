/**
 * cutting.js — motor de empaquetado guillotina 2D (sin dependencias de DOM).
 * Ver DESIGN.md para la explicación del algoritmo.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CuttingEngine = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const EPS = 1e-6;

  function num(v, fallback) {
    const n = Number(v);
    return Number.isFinite(n) ? n : (fallback === undefined ? 0 : fallback);
  }

  function matEq(a, b) {
    return String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  }

  /** Estrategias de orden para probar la pieza más difícil de acomodar primero. */
  const PIECE_ORDERINGS = {
    area: (a, b) => (b.w * b.h) - (a.w * a.h),
    areaAsc: (a, b) => (a.w * a.h) - (b.w * b.h),
    ladoMayor: (a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h),
    ladoMenor: (a, b) => Math.min(b.w, b.h) - Math.min(a.w, a.h),
    perimetro: (a, b) => (b.w + b.h) - (a.w + a.h),
    anchoAlto: (a, b) => (b.w - a.w) || (b.h - a.h),
    altoAncho: (a, b) => (b.h - a.h) || (b.w - a.w),
    anchoAsc: (a, b) => (a.w - b.w) || (b.h - a.h),
    altoAsc: (a, b) => (a.h - b.h) || (b.w - a.w),
  };

  /** Expande los paneles activos en piezas individuales, ordenadas según `orderKey`. */
  function expandPanels(panelDefs, orderKey) {
    const pieces = [];
    (panelDefs || []).filter(p => p.activo).forEach(p => {
      const qty = Math.max(0, Math.round(num(p.cantidad, 0)));
      const w = num(p.largo);
      const h = num(p.ancho);
      if (w <= 0 || h <= 0) return;
      for (let i = 0; i < qty; i++) {
        pieces.push({
          panelId: p.id,
          label: p.etiqueta || '(sin etiqueta)',
          material: p.material || '',
          w, h,
        });
      }
    });
    pieces.sort(PIECE_ORDERINGS[orderKey] || PIECE_ORDERINGS.area);
    return pieces;
  }

  /** Expande las hojas activas en instancias disponibles, en el orden del inventario. */
  function expandSheetQueue(sheetDefs, useOnlyOneSheet) {
    const queue = [];
    (sheetDefs || []).filter(s => s.activo).forEach(s => {
      const w = num(s.largo);
      const h = num(s.ancho);
      if (w <= 0 || h <= 0) return;
      const count = useOnlyOneSheet ? 1 : Math.max(0, Math.round(num(s.cantidad, 0)));
      for (let i = 0; i < count; i++) {
        queue.push({ defId: s.id, label: s.etiqueta || '(sin etiqueta)', material: s.material || '', w, h });
      }
    });
    return queue;
  }

  /**
   * Busca un hueco para la pieza en las hojas ya abiertas.
   * rule: 'area' (el hueco que menos sobra), 'lado' (el que mejor calza por un lado)
   *       o 'orden' (el primero, de arriba a la izquierda).
   * turn: 0 = derecha si calza, 1 = girada si calza.
   */
  function findBestFreeRect(openSheets, piece, allowRotate, considerMaterial, rule, turn) {
    let best = null;
    openSheets.forEach((sheet, sheetIdx) => {
      if (considerMaterial && piece.material && sheet.material && !matEq(sheet.material, piece.material)) return;
      sheet.freeRects.forEach((rect, rectIdx) => {
        const tryFit = (w, h, rotated) => {
          if (rect.w < w - EPS || rect.h < h - EPS) return;
          let score;
          if (rule === 'lado') score = Math.min(rect.w - w, rect.h - h);
          else if (rule === 'orden') score = sheetIdx * 1e12 + rect.y * 1e6 + rect.x;
          else score = rect.w * rect.h - w * h;
          // a igual hueco, manda la orientacion preferida
          const pref = rotated === !!turn ? 0 : 1;
          if (!best || score < best.score - EPS || (score < best.score + EPS && pref < best.pref)) {
            best = { sheetIdx, rectIdx, w, h, rotated, score, pref };
          }
        };
        tryFit(piece.w, piece.h, false);
        if (allowRotate) tryFit(piece.h, piece.w, true);
      });
    });
    return best;
  }

  /**
   * Corta `rect` para extraer una pieza pieceW x pieceH (hasta dos cortes guillotina).
   * Devuelve la pieza colocada, los rectángulos sobrantes y el registro de cortes.
   */
  function splitRect(rect, pieceW, pieceH, kerf, invert) {
    const cuts = [];
    const leftovers = [];
    const hasExtraH = rect.h - pieceH > EPS;
    const hasExtraW = rect.w - pieceW > EPS;
    const placed = { x: rect.x, y: rect.y, w: pieceW, h: pieceH };

    if (!hasExtraH && !hasExtraW) {
      return { placed, leftovers, cuts };
    }

    const leftoverH = () => {
      const h = rect.h - pieceH - kerf;
      return h > EPS ? { x: rect.x, y: rect.y + pieceH + kerf, w: rect.w, h } : null;
    };
    const leftoverW = () => {
      const w = rect.w - pieceW - kerf;
      return w > EPS ? { x: rect.x + pieceW + kerf, y: rect.y, w, h: rect.h } : null;
    };

    if (hasExtraH && !hasExtraW) {
      const lo = leftoverH();
      cuts.push({ rectW: rect.w, rectH: rect.h, axis: 'y', pos: pieceH, resultLabel: null, surplus: lo });
      if (lo) leftovers.push(lo);
      return { placed, leftovers, cuts };
    }

    if (hasExtraW && !hasExtraH) {
      const lo = leftoverW();
      cuts.push({ rectW: rect.w, rectH: rect.h, axis: 'x', pos: pieceW, resultLabel: null, surplus: lo });
      if (lo) leftovers.push(lo);
      return { placed, leftovers, cuts };
    }

    // Ambos ejes tienen sobrante: elegir el orden de corte que deja el rectángulo
    // libre más grande entero (mejor para futuras piezas).
    const loH = leftoverH();
    const loW = leftoverW();
    const areaH = loH ? loH.w * loH.h : 0;
    const areaW = loW ? loW.w * loW.h : 0;

    if ((areaH >= areaW) !== !!invert) {
      cuts.push({ rectW: rect.w, rectH: rect.h, axis: 'y', pos: pieceH, resultLabel: null, surplus: loH });
      if (loH) leftovers.push(loH);
      const stripW = rect.w - pieceW - kerf;
      const lo2 = stripW > EPS ? { x: rect.x + pieceW + kerf, y: rect.y, w: stripW, h: pieceH } : null;
      cuts.push({ rectW: rect.w, rectH: pieceH, axis: 'x', pos: pieceW, resultLabel: null, surplus: lo2 });
      if (lo2) leftovers.push(lo2);
    } else {
      cuts.push({ rectW: rect.w, rectH: rect.h, axis: 'x', pos: pieceW, resultLabel: null, surplus: loW });
      if (loW) leftovers.push(loW);
      const stripH = rect.h - pieceH - kerf;
      const lo2 = stripH > EPS ? { x: rect.x, y: rect.y + pieceH + kerf, w: pieceW, h: stripH } : null;
      cuts.push({ rectW: pieceW, rectH: rect.h, axis: 'y', pos: pieceH, resultLabel: null, surplus: lo2 });
      if (lo2) leftovers.push(lo2);
    }

    return { placed, leftovers, cuts };
  }

  function openNextSheet(sheetQueue, openSheets, piece, allowRotate, considerMaterial) {
    for (let i = 0; i < sheetQueue.length; i++) {
      const s = sheetQueue[i];
      if (considerMaterial && piece.material && s.material && !matEq(s.material, piece.material)) continue;
      const fitsNormal = s.w >= piece.w - EPS && s.h >= piece.h - EPS;
      const fitsRot = allowRotate && s.w >= piece.h - EPS && s.h >= piece.w - EPS;
      if (!fitsNormal && !fitsRot) continue;
      sheetQueue.splice(i, 1);
      openSheets.push({
        defId: s.defId, label: s.label, material: s.material, w: s.w, h: s.h,
        freeRects: [{ x: 0, y: 0, w: s.w, h: s.h }],
        placements: [], cuts: [],
      });
      return true;
    }
    return false;
  }

  /**
   * Empaqueta una lista de piezas YA ORDENADA (no reordena) contra el inventario de hojas.
   * Es el motor reutilizable: computeLayout la llama con un orden heurístico, y la búsqueda
   * de computeBestLayout la llama repetidas veces con distintos órdenes explícitos.
   * @param {Array} pieces - piezas ya expandidas y en el orden en que se intentarán colocar
   * @param {Array} sheetDefs - hojas en inventario
   * @param {Object} options - { kerf, usarSoloUnaHoja, considerarMaterial, considerarGrano, prioridad }
   * @param {Function} [choose] - (indice de pieza) => { rule, turn, invert }; para probar variantes
   */
  function packPieces(pieces, sheetDefs, options, choose) {
    options = options || {};
    const kerf = Math.max(0, num(options.kerf, 0));
    const allowRotate = !options.considerarGrano;
    const considerMaterial = !!options.considerarMaterial;

    const sheetQueue = expandSheetQueue(sheetDefs, !!options.usarSoloUnaHoja);
    const openSheets = [];
    const unplaced = [];

    pieces.forEach((piece, pieceIdx) => {
      const how = choose ? choose(pieceIdx, piece) : {};
      let best = findBestFreeRect(openSheets, piece, allowRotate, considerMaterial, how.rule, how.turn);
      while (!best) {
        const opened = openNextSheet(sheetQueue, openSheets, piece, allowRotate, considerMaterial);
        if (!opened) break;
        best = findBestFreeRect(openSheets, piece, allowRotate, considerMaterial, how.rule, how.turn);
      }
      if (!best) {
        unplaced.push(piece);
        return;
      }
      const sheet = openSheets[best.sheetIdx];
      const rect = sheet.freeRects[best.rectIdx];
      const { placed, leftovers, cuts } = splitRect(rect, best.w, best.h, kerf, how.invert);
      sheet.freeRects.splice(best.rectIdx, 1, ...leftovers);
      if (cuts.length) {
        cuts[cuts.length - 1].resultLabel = piece.label;
      }
      sheet.cuts.push(...cuts);
      sheet.placements.push({
        x: placed.x, y: placed.y, w: placed.w, h: placed.h,
        label: piece.label, rotated: best.rotated, material: piece.material, panelId: piece.panelId,
      });
    });

    const cutLength = c => (c.axis === 'y' ? c.rectW : c.rectH);

    const sheetsOut = openSheets.map(sheet => {
      const areaTotal = sheet.w * sheet.h;
      const areaUsed = sheet.placements.reduce((s, p) => s + p.w * p.h, 0);
      const areaWaste = Math.max(0, areaTotal - areaUsed);
      const cutLen = sheet.cuts.reduce((s, c) => s + cutLength(c), 0);
      return {
        defId: sheet.defId, label: sheet.label, material: sheet.material,
        w: sheet.w, h: sheet.h,
        placements: sheet.placements,
        freeRects: sheet.freeRects,
        cuts: sheet.cuts,
        stats: {
          areaTotal, areaUsed, areaWaste,
          areaUsedPct: areaTotal > 0 ? areaUsed / areaTotal : 0,
          areaWastePct: areaTotal > 0 ? areaWaste / areaTotal : 0,
          cutCount: sheet.cuts.length,
          cutLength: cutLen,
          panelCount: sheet.placements.length,
          scrapCount: sheet.freeRects.length,
        },
      };
    });

    const areaTotalUsed = sheetsOut.reduce((s, sh) => s + sh.stats.areaUsed, 0);
    const areaTotalSheets = sheetsOut.reduce((s, sh) => s + sh.stats.areaTotal, 0);
    const areaTotalWaste = Math.max(0, areaTotalSheets - areaTotalUsed);
    const totalCuts = sheetsOut.reduce((s, sh) => s + sh.stats.cutCount, 0);
    const totalCutLength = sheetsOut.reduce((s, sh) => s + sh.stats.cutLength, 0);

    return {
      sheets: sheetsOut,
      unplaced,
      globalStats: {
        sheetCount: sheetsOut.length,
        areaTotalUsed,
        areaTotalSheets,
        areaTotalWaste,
        areaUsedPct: areaTotalSheets > 0 ? areaTotalUsed / areaTotalSheets : 0,
        areaWastePct: areaTotalSheets > 0 ? areaTotalWaste / areaTotalSheets : 0,
        totalCuts,
        totalCutLength,
        kerf,
        priority: options.prioridad || 'desperdicio',
      },
    };
  }

  /**
   * Calcula el layout de corte completo a partir de las definiciones de paneles,
   * ordenando las piezas según `orderKey` (ver PIECE_ORDERINGS).
   */
  function computeLayout(panelDefs, sheetDefs, options, orderKey) {
    const pieces = expandPanels(panelDefs, orderKey);
    return packPieces(pieces, sheetDefs, options);
  }

  /** Cuanto mas grandes (enteros) los retazos, mayor el puntaje. */
  function scrapScore(result) {
    return result.sheets.reduce((s, sh) => s + sh.freeRects.reduce((t, r) => t + (r.w * r.h) * (r.w * r.h), 0), 0);
  }

  function isBetter(a, b) {
    // a, b: resultados de packPieces. true si `a` es mejor que `b`.
    if (a.unplaced.length !== b.unplaced.length) return a.unplaced.length < b.unplaced.length;
    if (Math.abs(a.globalStats.areaTotalWaste - b.globalStats.areaTotalWaste) > EPS) {
      return a.globalStats.areaTotalWaste < b.globalStats.areaTotalWaste;
    }
    if (a.globalStats.sheetCount !== b.globalStats.sheetCount) return a.globalStats.sheetCount < b.globalStats.sheetCount;
    // Mismas planchas: gana el que deja el sobrante mas aprovechable, y despues menos cortes
    const sa = scrapScore(a), sb = scrapScore(b);
    if (Math.abs(sa - sb) > Math.max(sa, sb) * 1e-9) return sa > sb;
    return a.globalStats.totalCuts < b.globalStats.totalCuts;
  }

  /** Azar repetible: el mismo despiece da siempre el mismo plano. */
  function seededRandom(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * Prueba miles de acomodos: cambia el orden de las piezas, cuales van giradas,
   * en que hueco entra cada una y hacia donde va el primer corte.
   */
  function searchVariants(groups, sheetDefs, options, consider) {
    const rnd = seededRandom(12345);
    const rules = ['area', 'lado', 'orden'];
    const pick = n => Math.floor(rnd() * n);
    const start = Date.now();
    for (let i = 0; i < 12000; i++) {
      if ((i & 63) === 0 && i > 0 && Date.now() - start > 700) break;
      const order = groups.map((_, k) => k);
      if (i % 4 !== 0) {
        for (let k = order.length - 1; k > 0; k--) {
          const j = pick(k + 1);
          [order[k], order[j]] = [order[j], order[k]];
        }
      } else {
        // de mayor a menor, que casi siempre es buen punto de partida
        order.sort((x, y) => groups[y][0].w * groups[y][0].h - groups[x][0].w * groups[x][0].h);
      }
      const pieces = order.reduce((acc, k) => acc.concat(groups[k]), []);
      // Las piezas iguales suelen ir iguales; a veces se deja que cada una vaya por su lado
      const free = i % 3 === 0;
      const byType = new Map();
      const rule = rules[pick(3)];
      consider(packPieces(pieces, sheetDefs, options, (idx, piece) => {
        let how = byType.get(piece.panelId);
        if (!how || free) {
          how = { rule, turn: pick(2), invert: rnd() < 0.5 };
          byType.set(piece.panelId, how);
        }
        return how;
      }));
    }
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function permutations(arr) {
    if (arr.length <= 1) return [arr];
    const out = [];
    arr.forEach((item, i) => {
      const rest = arr.slice(0, i).concat(arr.slice(i + 1));
      permutations(rest).forEach(p => out.push([item].concat(p)));
    });
    return out;
  }

  /**
   * Prueba varias estrategias de orden de piezas y se queda con la mejor: primero la que
   * coloca más piezas, luego la que menos desperdicio genera, luego la que usa menos hojas.
   *
   * Además de los órdenes heurísticos (por área, lado mayor, etc.) prueba distintos órdenes
   * de los TIPOS de panel (agrupando las unidades de cada tipo): con pocos tipos distintos
   * se prueban todas las permutaciones; con muchos, una búsqueda aleatoria acotada. Esto
   * ayuda quiere una pieza "difícil" (p. ej. angosta y larga) quedó bloqueada por el orden
   * puramente geométrico.
   */
  function computeBestLayout(panelDefs, sheetDefs, options) {
    let best = null;
    const consider = result => {
      if (!best || isBetter(result, best)) best = result;
    };

    Object.keys(PIECE_ORDERINGS).forEach(key => {
      consider(computeLayout(panelDefs, sheetDefs, options, key));
    });

    // Agrupar piezas por definición de panel para probar distintos órdenes de "tipo".
    const allPieces = expandPanels(panelDefs, 'area');
    const groups = [];
    const groupIndex = new Map();
    allPieces.forEach(piece => {
      if (!groupIndex.has(piece.panelId)) {
        groupIndex.set(piece.panelId, groups.length);
        groups.push([]);
      }
      groups[groupIndex.get(piece.panelId)].push(piece);
    });

    const buildFromOrder = order => order.reduce((acc, idx) => acc.concat(groups[idx]), []);
    const indices = groups.map((_, i) => i);

    if (groups.length > 1) {
      if (groups.length <= 7) {
        permutations(indices).forEach(order => {
          consider(packPieces(buildFromOrder(order), sheetDefs, options));
        });
      } else {
        const budget = 250;
        for (let i = 0; i < budget; i++) {
          consider(packPieces(buildFromOrder(shuffle(indices)), sheetDefs, options));
        }
      }
    }

    if (allPieces.length) searchVariants(groups, sheetDefs, options, consider);

    return best;
  }

  return {
    computeLayout, computeBestLayout, packPieces,
    expandPanels, expandSheetQueue, splitRect, findBestFreeRect, PIECE_ORDERINGS,
  };
});
