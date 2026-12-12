import re, sys

path = "main.js"
with open(path, "r", encoding="utf-8") as f:
    content = f.read()

def replace_once(old, new, label):
    global content
    n = content.count(old)
    if n != 1:
        print(f"FAIL [{label}]: found {n} occurrences (expected 1)")
        sys.exit(1)
    content = content.replace(old, new, 1)
    print(f"OK   [{label}]")

# ---------------------------------------------------------------------------
# 1) copySculptIfAny: clonar la geometria completa en vez de copiar solo
#    posiciones con chequeo de largo (que ahora puede no coincidir si la
#    fuente se subdividio dinamicamente al esculpir).
# ---------------------------------------------------------------------------
old1 = """function copySculptIfAny(srcEntry, destNode) {
  if (!srcEntry.sculpted || !srcEntry.mesh.geometry || !destNode.geometry) return false;
  const srcPos = srcEntry.mesh.geometry.attributes.position;
  const destPos = destNode.geometry.attributes.position;
  if (!srcPos || !destPos || srcPos.array.length !== destPos.array.length) return false;
  destPos.array.set(srcPos.array);
  destPos.needsUpdate = true;
  destNode.geometry.computeVertexNormals();
  destNode.geometry.computeBoundingSphere();
  return true;
}"""
new1 = """function copySculptIfAny(srcEntry, destNode) {
  if (!srcEntry.sculpted || !srcEntry.mesh.geometry || !destNode.geometry) return false;
  // Antes copiaba solo el arreglo de posiciones, y solo si el largo
  // coincidia con el de una figura recien construida sin esculpir. Desde
  // la Subdivision Dinamica del Esculpir (dyntopoSubdivideNearBrush, ver
  // mas abajo) una figura esculpida puede tener MAS vertices/triangulos
  // que la version "de fabrica" de su kind -- clonar la geometria entera
  // (posiciones + UV + indice) es lo unico que sigue siendo correcto sin
  // importar cuanto haya crecido la malla.
  const cloned = srcEntry.mesh.geometry.clone();
  destNode.geometry.dispose();
  destNode.geometry = cloned;
  return true;
}"""
replace_once(old1, new1, "copySculptIfAny")

# ---------------------------------------------------------------------------
# 2) remirrorSymmetry: extraer el clonado+espejado+winding a una funcion
#    reusable (buildMirroredGeometry), para poder compartirla con
#    syncSymmetryMirrorsFor() cuando la topologia de la fuente cambio.
# ---------------------------------------------------------------------------
old2 = """function remirrorSymmetry(symEntry) {
  const srcId = symEntry.symmetrySourceId;
  const src = sceneObjects.get(srcId);
  if (!src) return;
  if (isCustomGeomKind(src.kind)) return; // el pelo/curva/revolucion no tienen una formula fija -- no se pueden re-espejar sin repetir el trazo/generador
  let mirrorEntry = null;
  sceneObjects.forEach(e => { if (e.parentId === symEntry.id && e.isMirrorOf === srcId) mirrorEntry = e; });
  if (!mirrorEntry || !mirrorEntry.mesh.geometry || !src.mesh.geometry) return;

  const ax = symAxisIndex(symEntry.symAxis);
  const geo = src.mesh.geometry.clone();
  const posAttr = geo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    if (ax === 0) posAttr.setX(i, -posAttr.getX(i));
    else if (ax === 1) posAttr.setY(i, -posAttr.getY(i));
    else posAttr.setZ(i, -posAttr.getZ(i));
  }
  // Invertir el orden de vertices en los triangulos (winding) para que las
  // normales sigan apuntando hacia afuera -- espejar sobre CUALQUIER eje
  // invierte la orientacion (handedness) del mismo modo, asi que el arreglo
  // es el mismo sin importar cual eje se haya elegido.
  if (geo.index) {
    const idxArr = geo.index.array;
    for (let i = 0; i < idxArr.length; i += 3) {
      const tmp = idxArr[i + 1];
      idxArr[i + 1] = idxArr[i + 2];
      idxArr[i + 2] = tmp;
    }
    geo.index.needsUpdate = true;
  }
  posAttr.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  mirrorEntry.mesh.geometry.dispose();
  mirrorEntry.mesh.geometry = geo;
  mirrorEntry.sculpted = !!src.sculpted;
}"""
new2 = """// Clona una geometria y la espeja sobre el eje indicado (0=X,1=Y,2=Z),
// invirtiendo tambien el orden de vertices (winding) para que las normales
// sigan apuntando hacia afuera -- espejar sobre CUALQUIER eje invierte la
// orientacion del mismo modo, asi que el arreglo es igual sin importar el
// eje. Compartida por remirrorSymmetry() (cambio de eje desde Atributos) y
// por syncSymmetryMirrorsFor() (sincronizacion en vivo, cuando la fuente
// cambio de TOPOLOGIA -- por ejemplo por la Subdivision Dinamica del
// Esculpir, ver dyntopoSubdivideNearBrush mas abajo -- y ya no alcanza con
// copiar posiciones por indice porque la cantidad de vertices no coincide).
function buildMirroredGeometry(srcGeo, ax) {
  const geo = srcGeo.clone();
  const posAttr = geo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    if (ax === 0) posAttr.setX(i, -posAttr.getX(i));
    else if (ax === 1) posAttr.setY(i, -posAttr.getY(i));
    else posAttr.setZ(i, -posAttr.getZ(i));
  }
  if (geo.index) {
    const idxArr = geo.index.array;
    for (let i = 0; i < idxArr.length; i += 3) {
      const tmp = idxArr[i + 1];
      idxArr[i + 1] = idxArr[i + 2];
      idxArr[i + 2] = tmp;
    }
    geo.index.needsUpdate = true;
  }
  posAttr.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function remirrorSymmetry(symEntry) {
  const srcId = symEntry.symmetrySourceId;
  const src = sceneObjects.get(srcId);
  if (!src) return;
  if (isCustomGeomKind(src.kind)) return; // el pelo/curva/revolucion no tienen una formula fija -- no se pueden re-espejar sin repetir el trazo/generador
  let mirrorEntry = null;
  sceneObjects.forEach(e => { if (e.parentId === symEntry.id && e.isMirrorOf === srcId) mirrorEntry = e; });
  if (!mirrorEntry || !mirrorEntry.mesh.geometry || !src.mesh.geometry) return;

  const ax = symAxisIndex(symEntry.symAxis);
  const geo = buildMirroredGeometry(src.mesh.geometry, ax);
  mirrorEntry.mesh.geometry.dispose();
  mirrorEntry.mesh.geometry = geo;
  mirrorEntry.sculpted = !!src.sculpted;
}"""
replace_once(old2, new2, "remirrorSymmetry + buildMirroredGeometry")

# ---------------------------------------------------------------------------
# 3) syncSymmetryMirrorsFor: si la cantidad de vertices ya no coincide (la
#    fuente crecio por Subdivision Dinamica), usar buildMirroredGeometry en
#    vez del copiado rapido por indice.
# ---------------------------------------------------------------------------
old3 = """      const srcPos = srcEntry.mesh.geometry.attributes.position;
      const dstPos = e.mesh.geometry.attributes.position;
      if (srcPos && dstPos && srcPos.count === dstPos.count) {
        for (let i = 0; i < srcPos.count; i++) {
          const vx = srcPos.getX(i), vy = srcPos.getY(i), vz = srcPos.getZ(i);
          dstPos.setXYZ(i, ax === 0 ? -vx : vx, ax === 1 ? -vy : vy, ax === 2 ? -vz : vz);
        }
        dstPos.needsUpdate = true;
        e.mesh.geometry.computeVertexNormals();
        e.mesh.geometry.computeBoundingSphere();
        e.sculpted = true;
      }
    }
  });
}"""
new3 = """      const srcPos = srcEntry.mesh.geometry.attributes.position;
      const dstPos = e.mesh.geometry.attributes.position;
      if (srcPos && dstPos && srcPos.count === dstPos.count) {
        // Camino rapido de siempre: misma cantidad de vertices (la
        // topologia no cambio desde la ultima sincronizacion), alcanza con
        // copiar posiciones espejadas por indice.
        for (let i = 0; i < srcPos.count; i++) {
          const vx = srcPos.getX(i), vy = srcPos.getY(i), vz = srcPos.getZ(i);
          dstPos.setXYZ(i, ax === 0 ? -vx : vx, ax === 1 ? -vy : vy, ax === 2 ? -vz : vz);
        }
        dstPos.needsUpdate = true;
        e.mesh.geometry.computeVertexNormals();
        e.mesh.geometry.computeBoundingSphere();
        e.sculpted = true;
      } else if (srcPos) {
        // La cantidad de vertices ya NO coincide -- la fuente se
        // subdividio dinamicamente (Subdivision Dinamica del Esculpir, ver
        // dyntopoSubdivideNearBrush mas abajo) desde la ultima vez que se
        // sincronizo este espejo. Copiar por indice ya no tiene sentido
        // con topologias distintas -- se clona la geometria ACTUAL de la
        // fuente entera y se la vuelve a espejar de cero, mismo mecanismo
        // que remirrorSymmetry() usa al cambiar de eje.
        const geo = buildMirroredGeometry(srcEntry.mesh.geometry, ax);
        e.mesh.geometry.dispose();
        e.mesh.geometry = geo;
        e.sculpted = true;
      }
    }
  });
}"""
replace_once(old3, new3, "syncSymmetryMirrorsFor")

# ---------------------------------------------------------------------------
# 4) snapshotEntry: ademas de sculptPositions, guardar el indice y el UV
#    cuando existan -- necesarios para reconstruir una topologia que crecio
#    por Subdivision Dinamica (antes solo se guardaban posiciones, bien
#    porque la cantidad de vertices nunca cambiaba).
# ---------------------------------------------------------------------------
old4 = """      s.sculptPositions = Array.from(e.mesh.geometry.attributes.position.array);
    }
    return s;
}"""
new4 = """      s.sculptPositions = Array.from(e.mesh.geometry.attributes.position.array);
      // Subdivision Dinamica (ver dyntopoSubdivideNearBrush mas abajo)
      // puede haber cambiado la TOPOLOGIA (mas vertices/triangulos que la
      // version "de fabrica" del kind) -- sin guardar tambien el indice
      // (y el UV, si tiene) no habria forma de reconstruir esos triangulos
      // nuevos al deshacer/rehacer o al guardar/abrir el diseño.
      if (e.mesh.geometry.index) {
        s.sculptIndex = Array.from(e.mesh.geometry.index.array);
      }
      if (e.mesh.geometry.attributes.uv) {
        s.sculptUv = Array.from(e.mesh.geometry.attributes.uv.array);
      }
    }
    return s;
}"""
replace_once(old4, new4, "snapshotEntry sculptPositions")

# ---------------------------------------------------------------------------
# 5) buildEntryFromSnapshot: si el snapshot trae sculptIndex (topologia
#    creciente por Subdivision Dinamica), reconstruir la geometria entera
#    en vez de solo pisar el arreglo de posiciones existente.
# ---------------------------------------------------------------------------
old5 = """  let sculpted = false;
  if (!isCustomGeomKind(s.kind) && s.sculptPositions && built.node.geometry && built.node.geometry.attributes.position &&
      built.node.geometry.attributes.position.array.length === s.sculptPositions.length) {
    built.node.geometry.attributes.position.array.set(s.sculptPositions);
    built.node.geometry.attributes.position.needsUpdate = true;
    built.node.geometry.computeVertexNormals();
    built.node.geometry.computeBoundingSphere();
    sculpted = true;
  }"""
new5 = """  let sculpted = false;
  if (!isCustomGeomKind(s.kind) && s.sculptPositions && built.node.geometry && built.node.geometry.attributes.position) {
    const geo = built.node.geometry;
    if (s.sculptIndex) {
      // La topologia pudo haber crecido (Subdivision Dinamica del
      // Esculpir) -- en vez de pisar solo las posiciones de la geometria
      // "de fabrica" recien construida (que ya no tiene la cantidad
      // correcta de vertices/triangulos), se reemplazan posicion+UV+indice
      // enteros por los que quedaron guardados.
      geo.setAttribute('position', new THREE.Float32BufferAttribute(s.sculptPositions, 3));
      if (s.sculptUv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(s.sculptUv, 2));
      geo.setIndex(s.sculptIndex);
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      sculpted = true;
    } else if (geo.attributes.position.array.length === s.sculptPositions.length) {
      // Dato guardado antes de que existiera Subdivision Dinamica (sin
      // sculptIndex) -- misma cantidad de vertices de siempre, alcanza con
      // pisar el arreglo de posiciones tal cual se hacia antes.
      geo.attributes.position.array.set(s.sculptPositions);
      geo.attributes.position.needsUpdate = true;
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      sculpted = true;
    }
  }"""
replace_once(old5, new5, "buildEntryFromSnapshot sculptPositions restore")

# ---------------------------------------------------------------------------
# 6) applySculptStroke: agregar la llamada a la Subdivision Dinamica antes
#    de recalcular normales, solo para los pinceles que ESTIRAN la malla.
# ---------------------------------------------------------------------------
old6 = """  posAttr.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  entry.sculpted = true;

  syncSymmetryMirrorsFor(entry.id);
}"""
new6 = """  // Subdivision Dinamica (Dyntopo-lite, ver dyntopoSubdivideNearBrush mas
  // arriba): solo tiene sentido para los pinceles que ESTIRAN la malla
  // (Empujar/Hundir/Pellizcar) -- Suavizar/Aplanar no alargan ninguna
  // arista, asi que revisarlos en cada trazo seria trabajo de mas sin
  // ningun efecto.
  if (brush !== 'smooth' && brush !== 'flatten') {
    dyntopoSubdivideNearBrush(entry, geo, centers, radius);
  }

  geo.attributes.position.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  entry.sculpted = true;

  syncSymmetryMirrorsFor(entry.id);
}"""
replace_once(old6, new6, "applySculptStroke epilogue")

# ---------------------------------------------------------------------------
# 7) Insertar las funciones nuevas de Subdivision Dinamica justo antes de
#    applySculptStroke.
# ---------------------------------------------------------------------------
anchor7 = "function applySculptStroke(entry, localPoint, brush, size, strength) {"
n7 = content.count(anchor7)
if n7 != 1:
    print(f"FAIL [insert dyntopo functions]: found {n7} occurrences of anchor")
    sys.exit(1)

dyntopo_block = '''// --- Subdivision Dinamica del Esculpir (Dyntopo-lite, sept. 2026) ---
// Andres mando capturas de Nomad Sculpt (una app de esculpir en iPad) y
// pidio que la superficie se mantenga lisa/densa sin importar cuanto se
// estire, en vez de dejar "aletas" finitas como pasaba antes (ver seccion
// "Esculpir se rompia..." mas arriba, que solo mitigaba el problema con un
// relajado automatico, sin agregar malla nueva de verdad). Nomad logra esto
// con "voxel remeshing"; ac\\u00e1 se implement\\u00f3 la variante mucho m\\u00e1s liviana
// que usan los editores de terreno/FEM ("subdivision adaptativa por
// arista"): mientras se esculpe, cualquier arista que quede mas ESTIRADA
// que un largo objetivo (proporcional al tama\\u00f1o del pincel) se corta al
// medio, agregando triangulos nuevos justo donde hacen falta -- sin volver
// a mallar toda la figura de cero en cada trazo.
const DYNTOPO_MAX_TRIS = 50000; // limite de seguridad por figura (evita crecer sin fin)
const DYNTOPO_DETAIL_DIVISOR = 5; // largo de arista objetivo = radio del pincel / esto

function dynEdgeKey(a, b) { return a < b ? (a + '_' + b) : (b + '_' + a); }

// Revisa las aristas de los triangulos cerca de cualquiera de los
// `centers` (mismo arreglo {pt, signX} que ya arma applySculptStroke para
// la Simetria X en vivo mientras se esculpe) y divide al medio las que
// superen el largo objetivo para este `radius` de pincel. Divide por
// ARISTA (no por triangulo) usando un mapa arista->vertice-nuevo, para que
// los 1 o 2 triangulos que comparten esa arista usen SIEMPRE el mismo
// vertice nuevo -- eso es lo que evita que aparezcan grietas/T-junctions
// en el borde de la zona subdividida.
function dyntopoSubdivideNearBrush(entry, geo, centers, radius) {
  const posAttr = geo.attributes.position;
  const uvAttr = geo.attributes.uv;
  const index = geo.index;
  if (!index) return false; // geometria no indexada (no deberia pasar con los kinds esculpibles)
  const triCount = index.count / 3;
  if (triCount >= DYNTOPO_MAX_TRIS) {
    if (!entry._dyntopoCapWarned) {
      entry._dyntopoCapWarned = true;
      showToast('Esta figura llegó al límite de detalle del Esculpir', 'info');
    }
    return false;
  }

  const targetEdge = Math.max(radius / DYNTOPO_DETAIL_DIVISOR, 0.6);
  const targetEdgeSq = targetEdge * targetEdge;
  // Un poco mas alla del radio del pincel, para que el borde de la zona
  // tocada tambien quede refinado (si no, se nota una costura entre lo
  // subdividido y lo que no).
  const searchRadiusSq = (radius * 1.4) * (radius * 1.4);

  const posArr = posAttr.array;
  const idxArr = index.array;

  function nearAnyCenter(i) {
    const x = posArr[i * 3], y = posArr[i * 3 + 1], z = posArr[i * 3 + 2];
    for (let c = 0; c < centers.length; c++) {
      const cp = centers[c].pt;
      const dx = x - cp.x, dy = y - cp.y, dz = z - cp.z;
      if (dx * dx + dy * dy + dz * dz <= searchRadiusSq) return true;
    }
    return false;
  }
  function edgeLenSq(p, q) {
    const dx = posArr[p * 3] - posArr[q * 3], dy = posArr[p * 3 + 1] - posArr[q * 3 + 1], dz = posArr[p * 3 + 2] - posArr[q * 3 + 2];
    return dx * dx + dy * dy + dz * dz;
  }

  // Paso rapido, todo sobre los TypedArray originales (sin convertir nada
  // a arreglos comunes todavia): si ningun triangulo cerca del pincel
  // tiene una arista mas larga que el objetivo, no hay nada para hacer y
  // se corta aca -- la inmensa mayoria de los cuadros de un trazo comun
  // caen en este caso, asi que conviene no pagar el costo de reconstruir
  // la geometria si no hace falta.
  const edgeMidVertex = new Map(); // "a_b" -> indice del vertice nuevo (se completa mas abajo)
  let remainingBudget = DYNTOPO_MAX_TRIS - triCount;
  for (let t = 0; t < triCount && remainingBudget > 0; t++) {
    const a = idxArr[t * 3], b = idxArr[t * 3 + 1], c = idxArr[t * 3 + 2];
    if (!nearAnyCenter(a) && !nearAnyCenter(b) && !nearAnyCenter(c)) continue;
    const pairs = [[a, b], [b, c], [c, a]];
    for (let k = 0; k < 3; k++) {
      const p = pairs[k][0], q = pairs[k][1];
      if (edgeLenSq(p, q) <= targetEdgeSq) continue;
      const key = dynEdgeKey(p, q);
      if (edgeMidVertex.has(key)) continue;
      edgeMidVertex.set(key, -1); // se asigna el indice real recien abajo
      remainingBudget--;
    }
  }
  if (edgeMidVertex.size === 0) return false;

  // Reci\\u00e9n ac\\u00e1 conviene pasar a arreglos comunes -- position/uv van a
  // CRECER (un vertice nuevo por arista dividida).
  const px = Array.from(posArr);
  const uv = uvAttr ? Array.from(uvAttr.array) : null;
  edgeMidVertex.forEach((_, key) => {
    const sep = key.indexOf('_');
    const p = +key.slice(0, sep), q = +key.slice(sep + 1);
    const mIdx = px.length / 3;
    px.push((posArr[p * 3] + posArr[q * 3]) / 2, (posArr[p * 3 + 1] + posArr[q * 3 + 1]) / 2, (posArr[p * 3 + 2] + posArr[q * 3 + 2]) / 2);
    if (uv) uv.push((uvAttr.array[p * 2] + uvAttr.array[q * 2]) / 2, (uvAttr.array[p * 2 + 1] + uvAttr.array[q * 2 + 1]) / 2);
    edgeMidVertex.set(key, mIdx);
  });

  // Reconstruir la lista de triangulos: cada triangulo original se
  // reemplaza por 1, 2, 3 o 4 triangulos segun cuantas de sus 3 aristas
  // tengan un vertice medio asignado (casos estandar de "subdivision
  // adaptativa por arista" / refinamiento red-green, igual que usan los
  // editores de terreno y las mallas de elementos finitos para evitar
  // T-junctions).
  const newIdx = [];
  for (let t = 0; t < triCount; t++) {
    const a = idxArr[t * 3], b = idxArr[t * 3 + 1], c = idxArr[t * 3 + 2];
    const mAB = edgeMidVertex.get(dynEdgeKey(a, b));
    const mBC = edgeMidVertex.get(dynEdgeKey(b, c));
    const mCA = edgeMidVertex.get(dynEdgeKey(c, a));
    const splitCount = (mAB != null ? 1 : 0) + (mBC != null ? 1 : 0) + (mCA != null ? 1 : 0);
    if (splitCount === 0) {
      newIdx.push(a, b, c);
    } else if (splitCount === 3) {
      // 1 triangulo -> 4 (subdivision completa, el caso clasico)
      newIdx.push(a, mAB, mCA);
      newIdx.push(mAB, b, mBC);
      newIdx.push(mCA, mBC, c);
      newIdx.push(mAB, mBC, mCA);
    } else if (splitCount === 1) {
      // 1 -> 2, cortando por la unica arista dividida (se abanica desde el
      // vertice opuesto a esa arista, que no se mueve)
      if (mAB != null) { newIdx.push(a, mAB, c); newIdx.push(mAB, b, c); }
      else if (mBC != null) { newIdx.push(a, b, mBC); newIdx.push(a, mBC, c); }
      else { newIdx.push(a, b, mCA); newIdx.push(mCA, b, c); }
    } else {
      // 1 -> 3, dos de las tres aristas divididas -- se abanica desde el
      // vertice que las dos aristas divididas comparten (el mas "central"
      // del pentagono resultante), para una triangulacion sin cruces.
      if (mAB != null && mBC != null) {
        newIdx.push(b, mBC, c); newIdx.push(b, c, a); newIdx.push(b, a, mAB);
      } else if (mBC != null && mCA != null) {
        newIdx.push(c, mCA, a); newIdx.push(c, a, b); newIdx.push(c, b, mBC);
      } else {
        newIdx.push(a, mAB, b); newIdx.push(a, b, c); newIdx.push(a, c, mCA);
      }
    }
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(px, 3));
  if (uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(newIdx);
  adjacencyCache.delete(geo.uuid); // la topologia cambio -- la adyacencia vieja (para el pincel Suavizar) ya no sirve
  return true;
}

'''

content = content.replace(anchor7, dyntopo_block + anchor7, 1)
print("OK   [insert dyntopo functions]")

with open(path, "w", encoding="utf-8") as f:
    f.write(content)
print("DONE")
