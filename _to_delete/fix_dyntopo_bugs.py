import sys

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
# FIX 1: el caso de 2 aristas cortadas abanicaba desde el vertice
# COMPARTIDO por esas 2 aristas -- eso genera una diagonal que conecta los
# otros dos vertices originales, que son justo los extremos de UNA de las
# aristas que se querian partir (quedaba reconstruida sin querer, ahora
# compartida por 4 triangulos en vez de 2 -- confirmado con Playwright:
# aparecian "T-junctions"). El abanico tiene que salir de uno de los DOS
# PUNTOS MEDIOS nuevos en su lugar.
# ---------------------------------------------------------------------------
old1 = """    } else {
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
    }"""
new1 = """    } else {
      // 1 -> 3, dos de las tres aristas divididas. IMPORTANTE: el abanico
      // tiene que salir de uno de los dos PUNTOS MEDIOS nuevos, NUNCA del
      // vertice que las dos aristas divididas comparten -- abanicar desde
      // el vertice compartido genera una diagonal que conecta los otros
      // dos vertices originales, y esos dos vertices son justo los
      // extremos de una de las aristas que se querian partir (quedaba
      // reconstruida sin querer, como una arista de mas compartida por 4
      // triangulos en vez de 2 -- el bug real que aparecia como
      // "T-junctions" en las pruebas). Abanicando desde un punto medio se
      // evita el problema: ningun triangulo nuevo vuelve a conectar
      // directamente los dos extremos de una arista partida.
      if (mAB != null && mBC != null) {
        newIdx.push(mAB, b, mBC); newIdx.push(mAB, mBC, c); newIdx.push(mAB, c, a);
      } else if (mBC != null && mCA != null) {
        newIdx.push(mBC, c, mCA); newIdx.push(mBC, mCA, a); newIdx.push(mBC, a, b);
      } else {
        newIdx.push(mCA, a, mAB); newIdx.push(mCA, mAB, b); newIdx.push(mCA, b, c);
      }
    }"""
replace_once(old1, new1, "fix winding caso 2 aristas divididas")

# ---------------------------------------------------------------------------
# FIX 2: red de seguridad final -- sacar triangulos de area practicamente
# cero (pueden salir si Pellizcar insiste mucho sobre el mismo punto en una
# malla ya densa). Se detecta tambien cuando NO hay ninguna arista para
# subdividir (para no dejar pasar un triangulo que ya vino degenerado del
# relajado automatico sin llegar nunca al filtro).
# ---------------------------------------------------------------------------
old2 = """  function edgeLenSq(p, q) {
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
  if (edgeMidVertex.size === 0) return false;"""
new2 = """  function edgeLenSq(p, q) {
    const dx = posArr[p * 3] - posArr[q * 3], dy = posArr[p * 3 + 1] - posArr[q * 3 + 1], dz = posArr[p * 3 + 2] - posArr[q * 3 + 2];
    return dx * dx + dy * dy + dz * dz;
  }
  function triAreaSq(a, b, c) {
    const abx = posArr[b*3]-posArr[a*3], aby = posArr[b*3+1]-posArr[a*3+1], abz = posArr[b*3+2]-posArr[a*3+2];
    const acx = posArr[c*3]-posArr[a*3], acy = posArr[c*3+1]-posArr[a*3+1], acz = posArr[c*3+2]-posArr[a*3+2];
    const crx = aby*acz-abz*acy, cry = abz*acx-abx*acz, crz = abx*acy-aby*acx;
    return crx*crx + cry*cry + crz*crz;
  }

  // Paso rapido, todo sobre los TypedArray originales (sin convertir nada
  // a arreglos comunes todavia): si ningun triangulo cerca del pincel
  // tiene una arista mas larga que el objetivo, no hay nada para hacer y
  // se corta aca -- la inmensa mayoria de los cuadros de un trazo comun
  // caen en este caso, asi que conviene no pagar el costo de reconstruir
  // la geometria si no hace falta. De paso, se aprovecha este mismo
  // recorrido para notar si algun triangulo YA quedo con area
  // practicamente cero (por ejemplo por el relajado automatico de
  // Empujar/Hundir/Pellizcar, que mueve vertices por su cuenta) -- si es
  // asi, igual conviene seguir hasta abajo para que el filtro de limpieza
  // lo saque, aunque no haya ninguna arista para subdividir.
  const edgeMidVertex = new Map(); // "a_b" -> indice del vertice nuevo (se completa mas abajo)
  let remainingBudget = DYNTOPO_MAX_TRIS - triCount;
  let foundDegenerateNear = false;
  for (let t = 0; t < triCount && remainingBudget > 0; t++) {
    const a = idxArr[t * 3], b = idxArr[t * 3 + 1], c = idxArr[t * 3 + 2];
    if (!nearAnyCenter(a) && !nearAnyCenter(b) && !nearAnyCenter(c)) continue;
    if (!foundDegenerateNear && (a === b || b === c || c === a || triAreaSq(a, b, c) < 1e-9)) foundDegenerateNear = true;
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
  if (edgeMidVertex.size === 0 && !foundDegenerateNear) return false;"""
replace_once(old2, new2, "deteccion temprana de triangulos ya degenerados")

old3 = """  geo.setAttribute('position', new THREE.Float32BufferAttribute(px, 3));
  if (uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(newIdx);
  adjacencyCache.delete(geo.uuid); // la topologia cambio -- la adyacencia vieja (para el pincel Suavizar) ya no sirve
  return true;"""
new3 = """  // Red de seguridad final: insistir MUCHO con Pellizcar sobre el mismo
  // punto (muchas pasadas, fuerza alta, sobre una malla ya densa) puede
  // juntar 2 o 3 vertices casi en el mismo lugar -- si eso pasa justo
  // donde se acaba de agregar un vertice nuevo, puede salir un triangulo
  // de area practicamente cero. Sacarlos aca no deja agujeros visibles (un
  // triangulo de area cero no ocupaba espacio para empezar) y evita que se
  // acumulen triangulos "basura" en la figura.
  const cleanIdx = [];
  for (let t = 0; t < newIdx.length; t += 3) {
    const a = newIdx[t], b = newIdx[t + 1], c = newIdx[t + 2];
    if (a === b || b === c || c === a) continue;
    const abx = px[b * 3] - px[a * 3], aby = px[b * 3 + 1] - px[a * 3 + 1], abz = px[b * 3 + 2] - px[a * 3 + 2];
    const acx = px[c * 3] - px[a * 3], acy = px[c * 3 + 1] - px[a * 3 + 1], acz = px[c * 3 + 2] - px[a * 3 + 2];
    const crx = aby * acz - abz * acy, cry = abz * acx - abx * acz, crz = abx * acy - aby * acx;
    if (crx * crx + cry * cry + crz * crz < 1e-9) continue; // area practicamente cero
    cleanIdx.push(a, b, c);
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(px, 3));
  if (uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(cleanIdx);
  adjacencyCache.delete(geo.uuid); // la topologia cambio -- la adyacencia vieja (para el pincel Suavizar) ya no sirve
  return true;"""
replace_once(old3, new3, "filtro final de triangulos degenerados")

with open(path, "w", encoding="utf-8") as f:
    f.write(content)
print("DONE")
