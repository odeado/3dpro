# Clon de Cinema 4D para tablet + stylus — Arquitectura y plan de migración

> **Contexto de esta decisión**: este documento responde al pedido de diseñar un clon funcional de Cinema 4D para tablet/stylus, con la decisión explícita de Andres de **migrar el "Editor 3D" actual** (vanilla JS, un solo `main.js`, tres.js sin build) hacia el stack moderno pedido (React + TypeScript + Vite + Zustand), en lugar de empezar un proyecto aislado de cero o simplemente comparar ambos. Por eso, además de las 8 secciones pedidas, cada parte indica **qué se reaprovecha del motor actual y cómo**.

## Resumen ejecutivo

El Editor 3D actual (`C:\Scripts\3DPro`) ya resuelve, en vanilla JS, una porción no trivial de lo que pide este prompt: un grafo de escena con jerarquía padre/hijo (`sceneObjects: Map<id, entry>`), grupos (`kind: 'null'`), un modificador de Simetría en vivo (`symmetrySourceId` / `isMirrorOf`), un Clonador de matriz (`clonerChildIds`), splines/lathe/tube/extrude/texto, undo/redo por snapshots, y persistencia. Eso es una ventaja real: no partimos de cero conceptualmente, partimos de cero en *tooling* (no hay build, no hay tipos, no hay componentes). La estrategia elegida es **Strangler Fig** (higuera estranguladora): se construye el cascarón nuevo (Vite + React + TS) alrededor del motor viejo, y se reemplaza módulo por módulo sin dejar nunca la app en un estado no funcional para tu hija.

---

## 1. Arquitectura

### 1.1 Diagrama de módulos

```
┌─────────────────────────────────────────────────────────────────────┐
│                              ui/ (React)                            │
│  App.tsx · Toolbar · PanelJerarquia · PanelPropiedades · PanelMat.  │
│  (lee/escribe estado vía hooks de Zustand; nunca toca three.js)     │
└───────────────────────────────┬───────────────────────────────────┘
                                 │ store (Zustand, inmutable)
┌───────────────────────────────▼───────────────────────────────────┐
│                          state/ (Zustand)                          │
│  store.ts · comandos (Command pattern) · historial undo/redo       │
└──────┬───────────────┬────────────────┬──────────────┬────────────┘
       │               │                │              │
┌──────▼──────┐ ┌──────▼───────┐ ┌──────▼───────┐ ┌────▼─────────┐
│   core/     │ │   input/     │ │   render/    │ │  storage/    │
│ Scene.ts    │ │ PointerMgr   │ │ Viewport.tsx │ │ db.ts (idb)  │
│ Mesh.ts     │ │ Tools.ts     │ │ SceneSync.ts │ │ serializer   │
│ Primitives  │ │ Gestures.ts  │ │ (three.js)   │ │ ts.ts        │
│ Modifiers   │ │              │ │              │ │              │
└──────┬──────┘ └──────────────┘ └──────┬───────┘ └──────────────┘
       │                                │
       │           legacy/ (puente temporal, se va vaciando)
       │      ┌─────────────────────────▼──────────────────────┐
       └─────►│  legacyEngineBridge.ts → envuelve funciones     │
               │  puntuales de main.js (cloneObject, mirror...) │
               │  hasta que cada una se reescriba en core/       │
               └──────────────────────────────────────────────────┘
```

Reglas de dependencia (para que no se vuelva espagueti otra vez):

- `ui/` solo puede importar de `state/`. Nunca de `core/` ni de `render/` directamente.
- `render/` lee el estado (`state/`) y lo traduce a objetos `three.js`; nunca escribe estado directamente (excepto resultado de raycasting → despacha una acción al store).
- `core/` no sabe que existe React ni three.js: son funciones puras sobre datos (`SceneObject[]` in, `SceneObject[]` out). Esto es lo que hace testeable el modelado sin abrir un navegador.
- `input/` traduce eventos de `PointerEvent` en **comandos** (`{type: 'MOVE_VERTEX', ...}`), nunca manipula el DOM de three.js directamente.
- `legacy/` es el único módulo con permiso de importar código copiado/adaptado de `main.js` tal cual, y su meta es llegar a 0 líneas.

### 1.2 Estructura de carpetas concreta

```
c4d-clone/
├── index.html
├── vite.config.ts
├── tsconfig.json
├── package.json
├── public/
│   ├── manifest.json
│   └── icons/
├── src/
│   ├── core/                    # lógica pura, sin DOM ni three.js
│   │   ├── Scene.ts             # grafo de escena: add/remove/reparent/query
│   │   ├── Mesh.ts              # tipos y utilidades de malla (half-edge simplificado)
│   │   ├── Primitives.ts        # generadores paramétricos (cubo, esfera, ...)
│   │   ├── Modifiers.ts         # Simetría, Subdivisión (Fase 1); Cloner (Fase 2)
│   │   └── commands/
│   │       ├── Command.ts       # interfaz Command (do/undo)
│   │       └── history.ts       # pila de comandos (undo/redo)
│   ├── input/
│   │   ├── PointerManager.ts    # normaliza PointerEvent (pen/touch/mouse)
│   │   ├── Tools.ts             # sistema de herramientas activas
│   │   └── GestureRecognizer.ts # 1 dedo/2 dedos/pinch/long-press
│   ├── render/
│   │   ├── Viewport.tsx         # <canvas> + bucle de render three.js
│   │   ├── SceneSync.ts         # SceneObject[] (estado) → Object3D (three.js)
│   │   └── materials.ts         # fábricas de materiales/luces three.js
│   ├── ui/
│   │   ├── App.tsx              # layout general
│   │   ├── Toolbar.tsx
│   │   ├── PanelJerarquia.tsx
│   │   ├── PanelPropiedades.tsx
│   │   └── PanelMateriales.tsx
│   ├── state/
│   │   ├── store.ts             # Zustand: sceneObjects, selección, historial
│   │   └── selectors.ts
│   ├── storage/
│   │   ├── db.ts                # apertura IndexedDB (idb)
│   │   └── serializer.ts        # SceneObject[] ↔ JSON persistible
│   ├── legacy/
│   │   └── legacyEngineBridge.ts# puente temporal a funciones de main.js
│   └── types/
│       └── scene.ts             # todos los tipos del modelo de datos (sección 2)
├── tests/
│   ├── unit/                    # Vitest: core/, input/
│   └── e2e/                     # Playwright: flujos completos en el viewport
└── sw.ts                        # service worker (vite-plugin-pwa)
```

### 1.3 Patrón de estado: inmutable + basado en comandos

Se usa **Zustand** (no Redux) porque: (a) cero boilerplate de reducers/acciones separadas, (b) selectors granulares evitan re-renders del viewport en cada cambio de panel, (c) es ~1&nbsp;KB y no impone un patrón rígido — encaja con "evita dependencias pesadas".

El store nunca muta objetos existentes; cada cambio de escena pasa por un **Command**:

```ts
// src/core/commands/Command.ts
export interface Command {
  /** Nombre legible, para depuración e historial visible */
  readonly label: string;
  /** Aplica el comando sobre el estado y devuelve el nuevo estado */
  do(state: SceneState): SceneState;
  /** Revierte el comando; recibe el estado ANTES de do() para poder
   *  restaurar valores exactos sin recalcular nada */
  undo(prevState: SceneState): SceneState;
}
```

Por qué Command y no "snapshot completo" (que es lo que hace hoy `main.js` con `pushHistory()`/serialización total de la escena): un snapshot completo es simple pero no escala — con miles de vértices, cada `Ctrl+Z` serializa/clona toda la escena. El patrón Command guarda solo el delta. **Migración incremental real**: la Fase 1 puede convivir con ambos — se envuelve el snapshot completo de `main.js` en un único `Command` genérico (`LegacySnapshotCommand`) mientras el motor viejo sigue vivo, y cada modificador que se reescribe en `core/` gana su propio Command fino (`MoveVertexCommand`, `AddPrimitiveCommand`, `ApplySymmetryCommand`...).

### 1.4 Modelado de la escena (estilo C4D)

Igual que hoy en `main.js` (`sceneObjects: Map<id, entry>` con `parentId`), pero tipado y sin mezclar datos con objetos de three.js:

```
SceneObject
 ├── id, name, parentId, childIds[]      (jerarquía, igual que hoy)
 ├── transform (posición/rotación/escala)
 ├── tags: Tag[]                          (NUEVO respecto a hoy: hoy son campos sueltos
 │                                          como symmetrySourceId; se normalizan a tags)
 ├── modifiers: Modifier[]                (Simetría/Subdivisión como modifier, no como
 │                                          flags ad-hoc en el entry)
 └── data: PrimitiveData | MeshData | GroupData | LightData | CameraData
```

Un **grupo** (hoy `kind:'null'`) pasa a ser un `SceneObject` con `data: { type: 'group' }` y cero geometría propia — mismo concepto, nombre más claro. Un **modificador** (Simetría, Subdivisión, y en Fase 2 Cloner) es un tag especial adjunto a cualquier objeto o grupo, resolviendo exactamente el bug que motivó el fix anterior (que Simetría/Clonador funcionen igual sobre grupos): al modelarlo como "modifier adjunto a un nodo cualquiera del árbol", un grupo y una malla son intercambiables desde el punto de vista del modificador, no hace falta un caso especial por `kind==='null'`.

---

## 2. Modelo de datos

### 2.1 Tipos TypeScript centrales

```ts
// src/types/scene.ts
// Todos los tipos del modelo de datos. Comentarios en español por convención del proyecto.

/** Identificador de cualquier nodo de la escena. Se usa string (uuid) y no number
 *  correlativo como hoy en main.js, para poder generar ids en cliente sin colisión
 *  al fusionar escenas (copiar/pegar entre pestañas, futuro multi-doc). */
export type NodeId = string;

/** Vector 3D simple; se evita traer una lib de matemáticas propia en core/ para no
 *  acoplar la lógica pura a three.js — la conversión a THREE.Vector3 pasa por
 *  render/SceneSync.ts. */
export interface Vec3 { x: number; y: number; z: number; }

export interface Transform {
  position: Vec3;
  /** Rotación en Euler XYZ, en radianes. Se documenta el orden porque C4D usa HPB
   *  (Heading/Pitch/Bank) y es una fuente clásica de bugs al portar herramientas. */
  rotation: Vec3;
  scale: Vec3;
}

// ---------- Malla: vértices, aristas, caras ----------

export interface Vertex {
  id: NodeId;
  position: Vec3;
  /** Normal cacheada; se recalcula al editar, no se persiste (se puede derivar). */
  normal?: Vec3;
}

/** Arista como par ORDENADO de índices de vértice. Se guarda como tupla y no como
 *  objeto con id propio para simplificar (igual de expresivo para selección/edición
 *  de bajo poligonaje, que es lo que pide el MVP; una half-edge estructura completa
 *  se pospone a cuando haga falta topología más compleja — ver Riesgos). */
export type Edge = readonly [Vertex['id'], Vertex['id']];

/** Cara como lista de índices de vértice en orden (permite N-gons, no solo triángulos,
 *  igual que C4D). La triangulación para el renderer ocurre en render/, no aquí. */
export interface Face {
  id: NodeId;
  vertexIds: NodeId[];
  materialSlot?: number;
}

export interface MeshData {
  type: 'mesh';
  vertices: Vertex[];
  edges: Edge[];
  faces: Face[];
}

// ---------- Primitivas paramétricas ----------

/** Unión discriminada: cada primitiva regenera su MeshData al cambiar `params`.
 *  Esto es clave para el requisito de "primitivas que se regeneran": el objeto NO
 *  guarda su malla final como fuente de verdad si sigue siendo paramétrico — la
 *  malla se deriva (ver PrimitiveGenerator en Primitives.ts) y solo se "vuelve"
 *  MeshData editable cuando el usuario aplica "Hacer editable" (como en C4D). */
export type PrimitiveParams =
  | { kind: 'cube'; width: number; height: number; depth: number; segments: number }
  | { kind: 'sphere'; radius: number; widthSegments: number; heightSegments: number }
  | { kind: 'cylinder'; radiusTop: number; radiusBottom: number; height: number; segments: number }
  | { kind: 'cone'; radius: number; height: number; segments: number }
  | { kind: 'torus'; radius: number; tube: number; radialSegments: number; tubularSegments: number }
  | { kind: 'plane'; width: number; height: number; widthSegments: number; heightSegments: number };

export interface PrimitiveData {
  type: 'primitive';
  params: PrimitiveParams;
}

export interface GroupData {
  /** Equivalente al Nulo (`kind:'null'`) del motor actual. Sin geometría propia;
   *  existe para agrupar y para servir de "ancla" de modificadores (Simetría,
   *  Cloner) que deben afectar a todo su subárbol. */
  type: 'group';
}

// ---------- Materiales ----------

export interface Material {
  id: NodeId;
  name: string;
  color: string;        // hex, ej. '#ffaa00'
  roughness: number;    // 0..1
  metalness: number;    // 0..1
  /** Fase 2+: mapas de textura. Se deja el campo tipado desde ya para no romper
   *  el esquema de persistencia cuando se agregue. */
  textures?: Partial<Record<'map' | 'normalMap' | 'roughnessMap', string>>;
}

// ---------- Luces y cámaras ----------

export type LightData =
  | { type: 'light'; kind: 'directional'; color: string; intensity: number }
  | { type: 'light'; kind: 'point'; color: string; intensity: number; distance: number; decay: number }
  | { type: 'light'; kind: 'spot'; color: string; intensity: number; angle: number; penumbra: number }
  | { type: 'light'; kind: 'hdri'; url: string; intensity: number };

export interface CameraData {
  type: 'camera';
  fov: number;
  near: number;
  far: number;
  /** Si es la cámara activa de escena (renderizable/exportable) vs. la orbital
   *  de trabajo, que NUNCA se serializa como SceneObject (vive solo en el viewport). */
  isSceneCamera: true;
}

// ---------- Tags (equivalente a los "Tags" de C4D) ----------

/** Un Tag es metadata adjunta a un nodo que no es geometría: hoy en main.js esto son
 *  campos sueltos en el entry (symmetrySourceId, isMirrorOf, textSplineTargetId...).
 *  Se normalizan aquí para que cualquier nodo pueda llevar cualquier combinación. */
export type Tag =
  | { type: 'phong'; smoothingAngle: number }
  | { type: 'material-ref'; materialId: NodeId; slot?: number }
  | { type: 'mirror-of'; sourceId: NodeId }; // marca un hijo generado por Simetría

// ---------- Modificadores ----------

/** Union discriminada de modificadores. `enabled` permite desactivar sin borrar
 *  (como el ojito de C4D). El MVP solo implementa 'symmetry' y 'subdivision';
 *  'cloner' queda tipado para Fase 2 pero no se activa en el MVP. */
export type Modifier =
  | { type: 'symmetry'; enabled: boolean; axis: 'x' | 'y' | 'z' }
  | { type: 'subdivision'; enabled: boolean; iterations: number }
  | { type: 'cloner'; enabled: boolean; mode: 'linear' | 'radial' | 'grid'; count: number; params: Record<string, number> };

// ---------- El nodo de escena ----------

export interface SceneObject {
  id: NodeId;
  name: string;
  parentId: NodeId | null;
  childIds: NodeId[];
  visible: boolean;
  /** Bloqueo de edición (útil en tablet para no mover algo sin querer con el dedo). */
  locked: boolean;
  transform: Transform;
  tags: Tag[];
  modifiers: Modifier[];
  data: PrimitiveData | MeshData | GroupData | LightData | CameraData;
}

/** El estado completo de una escena, lo que persiste IndexedDB y viaja por el
 *  historial de comandos. Es un solo objeto inmutable: cada Command produce uno
 *  nuevo (structural sharing vía spread, no mutación). */
export interface SceneState {
  objects: Record<NodeId, SceneObject>;
  rootIds: NodeId[];
  selectedIds: NodeId[];
  materials: Record<NodeId, Material>;
}
```

### 2.2 Primitivas paramétricas: cómo se regeneran

```ts
// src/core/Primitives.ts (fragmento conceptual — ver archivo completo en el código inicial)

import type { PrimitiveParams, MeshData } from '../types/scene';

/** Cada generador es una función pura: params → malla. No toca three.js ni el store;
 *  eso permite testear la geometría con Vitest sin levantar un canvas. */
export type PrimitiveGenerator = (params: PrimitiveParams) => MeshData;

/** Un objeto SIGUE siendo paramétrico mientras nadie edite sus vértices a mano.
 *  El patrón es: al cambiar `params` en el store, se despacha un comando que
 *  vuelve a llamar al generador y reemplaza `data` con la nueva MeshData —
 *  igual espíritu que rebuildTextGeometry()/lo que hoy hace main.js con splines,
 *  pero generalizado a todas las primitivas, no solo texto/lathe/tube/extrude. */
export function regenerateIfParametric(obj: SceneObject): SceneObject {
  if (obj.data.type !== 'primitive') return obj; // ya es editable, no se regenera
  const mesh = generatePrimitiveMesh(obj.data.params);
  return { ...obj, data: { ...obj.data, _cachedMesh: mesh } as any };
}
```

La distinción clave frente al motor actual: en `main.js`, "aplicar" un lathe/tube/extrude convierte la entrada en malla y ahí termina — no hay vuelta atrás editando el parámetro original. Aquí se preserva `PrimitiveData` como fuente de verdad hasta que el usuario pulsa explícitamente "Hacer editable" (acción que congela la malla actual como `MeshData` y descarta `params`), igual que el flujo estándar de C4D.

---

## 3. Input de stylus + táctil

### 3.1 Principio general

Un único `PointerManager` escucha `pointerdown/move/up/cancel` en el `<canvas>` del viewport y **clasifica cada puntero por `event.pointerType`** antes de decidir qué hacer. La regla de oro, para resolver el conflicto "gestos táctiles vs. edición con stylus" sin ambigüedad:

> **Si hay un stylus (`pointerType === 'pen'`) activo sobre el canvas, todo `pointerType === 'touch'` que llegue mientras tanto se ignora (palm rejection).** El único input de navegación con dedos válido es el que ocurre cuando NO hay ningún `pen` activo.

Esto imita lo que hacen las apps nativas de dibujo (Procreate, Concepts): la mano que sostiene la tablet mientras se dibuja no debe orbitar la cámara por accidente.

```ts
// src/input/PointerManager.ts
// Normaliza los PointerEvent del navegador en un modelo interno consistente,
// y aplica palm rejection: mientras haya un puntero tipo "pen" activo, se
// descartan los "touch" que aparezcan (apoyo de la palma).

export type NormalizedPointerType = 'pen' | 'touch' | 'mouse';

export interface NormalizedPointer {
  id: number;
  type: NormalizedPointerType;
  x: number;
  y: number;
  /** 0..1. Para mouse/touch sin soporte de presión, se asume 0.5 (fuerza "media"),
   *  nunca 0 ni 1, para que las herramientas que multiplican por presión no
   *  produzcan movimiento nulo o extremo con un dedo o un mouse. */
  pressure: number;
  tiltX: number; // -90..90, grados. 0 si el dispositivo no lo reporta.
  tiltY: number;
  twist: number; // rotación del lápiz sobre su eje, en grados (S Pen/Pencil Pro)
  /** true si el evento vino de un botón lateral del stylus (buttons & 32 en la
   *  spec de Pointer Events para el "barrel button"). */
  barrelButtonDown: boolean;
}

export class PointerManager {
  private active = new Map<number, NormalizedPointer>();
  private penActiveId: number | null = null;

  constructor(private target: HTMLElement, private callbacks: {
    onPenDown?(p: NormalizedPointer): void;
    onPenMove?(p: NormalizedPointer): void;
    onPenUp?(p: NormalizedPointer): void;
    onPenHover?(p: NormalizedPointer): void; // hover SIN presionar (Apple Pencil/S Pen)
    onTouchGesture?(pointers: NormalizedPointer[]): void; // 1..N dedos, sin pen activo
  }) {
    // touch-action:none es OBLIGATORIO en el canvas — si no, iOS/Android
    // interceptan el gesto para scroll/zoom del documento ANTES de que
    // preventDefault() tenga efecto.
    target.style.touchAction = 'none';
    target.addEventListener('pointerdown', this.onDown);
    target.addEventListener('pointermove', this.onMove);
    target.addEventListener('pointerup', this.onUp);
    target.addEventListener('pointercancel', this.onUp);
    // 'pointerrawupdate' (Chrome/Android) da más resolución de presión/tilt
    // que 'pointermove'; se usa si existe, con fallback silencioso.
  }

  private normalize(e: PointerEvent): NormalizedPointer {
    const rect = this.target.getBoundingClientRect();
    return {
      id: e.pointerId,
      type: (e.pointerType as NormalizedPointerType) || 'mouse',
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      pressure: e.pointerType === 'pen' ? (e.pressure || 0.5) : 0.5,
      tiltX: e.tiltX ?? 0,
      tiltY: e.tiltY ?? 0,
      twist: (e as any).twist ?? 0,
      barrelButtonDown: (e.buttons & 32) !== 0,
    };
  }

  private onDown = (e: PointerEvent) => {
    const p = this.normalize(e);
    if (p.type === 'pen') {
      this.penActiveId = p.id;
      this.active.set(p.id, p);
      this.callbacks.onPenDown?.(p);
      e.preventDefault();
      return;
    }
    if (p.type === 'touch' && this.penActiveId !== null) {
      // Palm rejection: hay un lápiz activo, este touch se descarta por completo.
      return;
    }
    this.active.set(p.id, p);
    e.preventDefault();
  };

  private onMove = (e: PointerEvent) => {
    const p = this.normalize(e);
    // Hover: pointerType pen, sin ningún botón/presión — evento previo al toque,
    // disponible en iPadOS (Apple Pencil 2/Pro) y en la mayoría de S Pen.
    if (p.type === 'pen' && e.pressure === 0 && this.penActiveId === null) {
      this.callbacks.onPenHover?.(p);
      return;
    }
    if (!this.active.has(p.id)) return;
    this.active.set(p.id, p);
    if (p.type === 'pen') {
      this.callbacks.onPenMove?.(p);
    } else if (this.penActiveId === null) {
      // Solo se agrega a la lista de gesto si NO hay un stylus activo.
      const touches = [...this.active.values()].filter(pt => pt.type === 'touch');
      this.callbacks.onTouchGesture?.(touches);
    }
  };

  private onUp = (e: PointerEvent) => {
    const p = this.normalize(e);
    this.active.delete(p.id);
    if (p.type === 'pen') {
      this.penActiveId = null;
      this.callbacks.onPenUp?.(p);
    }
  };
}
```

### 3.2 Sistema de herramientas basado en `pointerType`

```ts
// src/input/Tools.ts
// Cada herramienta implementa la misma interfaz; el input le llega ya normalizado
// (NormalizedPointer), así que ninguna herramienta necesita saber de PointerEvent.

export interface Tool {
  id: string;
  /** Etiqueta corta para el ícono de la paleta (paleta grande, dedos gordos, sec. 5). */
  label: string;
  onPenDown?(p: NormalizedPointer, ctx: ToolContext): void;
  onPenMove?(p: NormalizedPointer, ctx: ToolContext): void;
  onPenUp?(p: NormalizedPointer, ctx: ToolContext): void;
}

export interface ToolContext {
  raycast(x: number, y: number): { objectId: string; vertexId?: string } | null;
  dispatch(command: Command): void;
}

/** Herramienta "Mover vértice": la presión del stylus controla la VELOCIDAD del
 *  arrastre, no la distancia directa — pedido explícito del prompt ("presión
 *  afecta velocidad de movimiento"). Con más presión, el vértice viaja más rápido
 *  por unidad de arrastre; con presión ligera, el movimiento es fino/preciso
 *  (útil para ajustes de precisión, como un aerógrafo de baja presión). */
export const moveVertexTool: Tool = {
  id: 'move-vertex',
  label: 'Mover vértice',
  onPenDown(p, ctx) {
    const hit = ctx.raycast(p.x, p.y);
    if (hit?.vertexId) startDrag(hit, p);
  },
  onPenMove(p, ctx) {
    const drag = getActiveDrag();
    if (!drag) return;
    // Factor de velocidad: 0.2x (presión mínima) a 3x (presión máxima), no lineal
    // (curva cuadrática) para que la zona baja de presión dé más control fino,
    // igual que el comportamiento esperado de un pincel de dibujo.
    const speedFactor = 0.2 + Math.pow(p.pressure, 2) * 2.8;
    const dx = (p.x - drag.lastX) * speedFactor;
    const dy = (p.y - drag.lastY) * speedFactor;
    ctx.dispatch(new MoveVertexCommand(drag.vertexId, dx, dy));
    drag.lastX = p.x;
    drag.lastY = p.y;
  },
  onPenUp() { endDrag(); },
};
```

### 3.3 Gestos táctiles (navegación) sin conflicto con edición

`GestureRecognizer` solo recibe pointers cuando `PointerManager` determinó que no hay un `pen` activo (ver 3.1). Mapea cantidad de dedos → acción de cámara, nunca a edición de geometría:

| Gesto | Acción |
|---|---|
| 1 dedo, arrastre | Orbit (rotar cámara alrededor del objetivo) |
| 2 dedos, arrastre paralelo | Pan (desplazar el objetivo de la cámara) |
| 2 dedos, pellizco (pinch) | Zoom (dolly de la cámara) |
| Doble tap (1 dedo) | Focus en la selección (encuadra el objeto seleccionado) |
| Long-press (1 dedo, ~500&nbsp;ms sin mover) | Menú contextual en esa posición |

El long-press y el doble-tap se implementan con temporizadores simples (`setTimeout` + umbral de movimiento de ~8px para cancelar si el dedo se desliza), sin librería de gestos: la superficie de gestos pedida es chica y una dependencia de gestos completa (Hammer.js, etc.) sería peso sin beneficio real — coherente con "evita dependencias pesadas".

### 3.4 Botón lateral del stylus (barrel button)

`barrelButtonDown` (sección 3.1) se expone como un modificador transitorio, igual que "Shift" en desktop: por ejemplo, mantenerlo presionado mientras se usa la herramienta de extrusión invierte la dirección (extruir hacia adentro en vez de hacia afuera), tal como Alt/Ctrl modifican herramientas en la versión de escritorio de C4D.

### 3.5 Qué se reaprovecha del motor actual

El `main.js` actual ya usa eventos de mouse/touch/click de forma directa sobre `document`/`renderer.domElement` — no hay normalización de pointer ni concepto de "pen" en absoluto (es una app pensada para mouse). No hay código para portar aquí: `PointerManager`/`Tools.ts` son nuevos por completo. Lo que sí se reaprovecha es la lógica de **selección por raycasting** (`raycaster.intersectObjects` sobre `pickMesh`), que ya existe y funciona — se envuelve tal cual detrás de `ToolContext.raycast()` en la Fase 1, y se re-implementa en `core/` solo si hace falta (p. ej. para seleccionar aristas/caras individuales, que hoy no está soportado a nivel de sub-objeto).

---

## 4. Render en tiempo real

### 4.1 Pipeline con `Three.js WebGLRenderer`

```
SceneState (Zustand)
     │  (selector: objectsVersion cambia solo si algo relevante cambió)
     ▼
render/SceneSync.ts ── crea/actualiza/destruye Object3D por cada SceneObject
     │                  (reconciliación simple por id, no un vdom completo:
     │                   con cientos de objetos —no decenas de miles— alcanza)
     ▼
THREE.Scene (persistente entre frames)
     │
render/Viewport.tsx ── bucle: renderer.setAnimationLoop(() => {
     │                    controls.update();
     │                    renderer.render(scene, camera);
     │                  })
     ▼
<canvas> (WebGLRenderer, antialias, alpha:false)
```

Configuración base del renderer, pensada para tablet desde el día 1:

```ts
// src/render/Viewport.tsx (fragmento del setup del renderer)
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance',
});
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap; // sombras suaves, más caras;
  // se puede degradar a THREE.BasicShadowMap si el FPS cae en tablets de gama media
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
```

### 4.2 Sombras, tone mapping y environment maps

- **Sombras**: solo la luz "principal" (Directional o la primera Spot) proyecta sombra por defecto en el MVP; permitir sombra en todas las luces a la vez es un interruptor avanzado (cada luz con sombra cuesta un render pass extra — caro en tablet).
- **Tone mapping**: `ACESFilmicToneMapping` da resultados "de estudio" sin tener que ajustar exposición manualmente por escena — importante para una app que una niña va a usar sin entender de fotometría.
- **Environment maps (HDRI)**: se cargan con `RGBELoader` + `PMREMGenerator` (ambos ya parte de three.js/examples, sin dependencia nueva) y se asignan a `scene.environment` para iluminación basada en imagen; el HDRI en sí es un asset que el usuario importa (no se embebe ninguno con licencia dudosa — ver Riesgos, sección 8).

### 4.3 Optimizaciones para tablet

| Técnica | Por qué en tablet específicamente |
|---|---|
| **Pixel ratio dinámico** (`renderer.setPixelRatio(clamp(devicePixelRatio, 1, 2))`, bajando a 1 si el FPS cae de 30 durante 2s seguidos) | Un iPad Pro reporta `devicePixelRatio` de hasta 2–3; renderizar a resolución nativa completa en cada frame puede cuadruplicar el costo de fragment shader sin beneficio visual perceptible en una pantalla de 11". |
| **LOD (`THREE.LOD`)** en mallas de alto poligonaje (esferas/toros con muchos segmentos, resultado de Subdivisión) | La GPU integrada de un iPad/tablet Android gama media no sostiene 30fps con decenas de miles de triángulos sombreados con PBR completo. |
| **Instancing (`THREE.InstancedMesh`)** reservado para cuando se active MoGraph/Cloner en Fase 2 | No aplica al MVP (Cloner está fuera de alcance), pero se deja el pipeline preparado: `SceneSync.ts` ya distingue "un Object3D por SceneObject" de "un InstancedMesh por grupo clonado" en su diseño, para no tener que reescribir la sincronización cuando llegue Fase 2. |
| **Frustum culling** (activado por defecto en three.js) + `object.matrixAutoUpdate = false` en objetos estáticos no seleccionados | Evita recomputar matrices de transformación de objetos que el usuario no está tocando. |
| **`renderer.setAnimationLoop` en vez de `requestAnimationFrame` manual** | Se pausa automáticamente en WebXR/background y es la API recomendada actual de three.js; en tablets ayuda a que Safari no siga renderizando a máxima frecuencia con la pestaña en segundo plano. |

### 4.4 Integrar WebGPU a futuro sin reescribir todo

La clave es que **nada fuera de `render/` sabe que existe three.js**, y dentro de `render/`, todo el acceso al renderer pasa por una interfaz mínima:

```ts
// src/render/RendererBackend.ts
export interface RendererBackend {
  render(scene: THREE.Scene, camera: THREE.Camera): void;
  setSize(w: number, h: number): void;
  dispose(): void;
}
// Hoy: WebGLRendererBackend envuelve THREE.WebGLRenderer.
// Fase futura: WebGPURendererBackend envuelve THREE.WebGPURenderer (three.js ya
// expone ambos backends detrás de la misma API pública de Scene/Camera/Object3D
// desde la unificación de su pipeline de nodos — el costo de migrar es
// principalmente en materiales que usan shaders custom, no en la escena).
```

`Viewport.tsx` elige el backend una sola vez, en el montaje, con una detección de soporte (`navigator.gpu` presente) + flag manual para forzar WebGL en QA. Migrar no debería tocar `core/`, `state/` ni `ui/` en absoluto — es, por diseño, un cambio contenido a `render/`.

### 4.5 Tabla comparativa: WebGL vs. WebGPU en tablet (estado 2026)

| | WebGL2 (`WebGLRenderer`) | WebGPU (`WebGPURenderer`) |
|---|---|---|
| Soporte iPadOS/Safari | Completo y estable desde hace años | Soporte experimental/parcial en Safari — no apto para producción todavía |
| Soporte Android/Chrome | Completo | Disponible en Chrome reciente para Android; variable según GPU/driver del fabricante |
| Rendimiento con muchos objetos | Bueno hasta cientos/pocos miles de draw calls | Mejor en teoría (menos overhead de CPU por draw call, compute shaders), pero la ventaja se nota más con miles de objetos, no en el MVP |
| Shaders de nodos de three.js (TSL) | Soportado | Soportado, y es el camino recomendado por three.js a futuro para ambos backends |
| Riesgo de mantenimiento | Bajo, API estable | Medio-alto aún: spec y soporte de navegador siguen moviéndose |
| Recomendación para este proyecto | **Usar ahora** | Reevaluar cuando Safari lo soporte de forma estable — no bloquear el MVP por esto |

### 4.6 Qué se reaprovecha del motor actual

Esto es lo que MÁS se reaprovecha de todo el proyecto: `main.js` ya usa exactamente `THREE.WebGLRenderer` + `OrbitControls` + `TransformControls` (se ve en `sw.js`, que cachea `vendor/three-addons/OrbitControls.js` y `TransformControls.js`), con materiales `MeshStandardMaterial` (PBR, compatible 1:1 con `roughness`/`metalness` del modelo de datos nuevo) y ya construye luces (aunque probablemente sin HDRI todavía). La migración de `render/` es, en gran parte, **mover el código existente de configuración de luces/materiales/cámara casi tal cual**, envuelto ahora en `SceneSync.ts` en vez de estar entrelazado con el DOM de paneles HTML como está hoy. El mayor trabajo nuevo no es "aprender three.js de nuevo", es separar limpiamente "estado" de "objetos three.js vivos", que hoy en `main.js` son la misma cosa (`entry.mesh` es directamente el `Object3D`).

---

## 5. UI/UX stylus-first

### 5.1 Wireframe textual — 13" horizontal (layout de referencia)

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ ☰  Editor 3D          [Mover][Rotar][Escalar][Vértice][Arista][Cara]   💾 ⤓ │ ← Toolbar, 48px alto
├───────────────┬───────────────────────────────────────────────┬─────────────┤
│  JERARQUÍA    │                                                 │ PROPIEDADES │
│               │                                                 │             │
│ ▸ 📦 Cubo      │                                                 │ Posición    │
│ ▸ 🔵 Esfera    │                                                 │  X [___]    │
│ ▸ 🗂 Grupo 1   │                    VIEWPORT 3D                  │  Y [___]    │
│    ▸ 🔺 Cono   │              (orbit / pan / zoom con gestos)    │  Z [___]    │
│ ▸ 💡 Luz       │                                                 │             │
│               │                                                 │ Material    │
│ (colapsable,  │                                                 │  Color ■    │
│  se oculta con│                                                 │  Rough [__] │
│  el botón ☰)  │                                                 │  Metal [__] │
│               │                                                 │ (colapsable)│
├───────────────┴───────────────────────────────────────────────┴─────────────┤
│  [Timeline futura — oculta en Fase 1, reservado el espacio en el layout]     │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 5.2 Comportamiento en 11" vs. 13" horizontal

| | 11" (ej. iPad Pro 11", Android ~11") | 13" (ej. iPad Pro 13") |
|---|---|---|
| Panel Jerarquía | Colapsado por defecto (icono ☰ lo despliega como overlay flotante sobre el viewport) | Visible fijo, ~200px de ancho |
| Panel Propiedades | Colapsado por defecto, se abre solo al seleccionar un objeto (overlay) | Visible fijo, ~240px de ancho |
| Toolbar | Íconos sin etiqueta de texto (solo ícono, 48×48px) | Íconos con etiqueta corta debajo |
| Viewport | Ocupa ~100% del ancho cuando los paneles están colapsados | Ocupa el espacio restante entre los dos paneles fijos |
| Orientación vertical (portrait) | Se muestra un aviso sugiriendo horizontal (no se bloquea, pero el layout se apila: paneles arriba/abajo del viewport, priorizando el viewport) | Igual criterio, aunque con más espacio el portrait es algo más usable |

Todos los objetivos táctiles (botones de toolbar, filas de la jerarquía, handles de gizmo) respetan el mínimo de 44×44px (referencia Apple HIG) y se redondea hacia arriba a 48×48px donde no choca con la referencia de Material — un solo tamaño (`--tap-target: 48px` en Tailwind config) evita mantener dos escalas.

### 5.3 Paleta de herramientas y cambio rápido con el lápiz

- La toolbar superior siempre muestra las 6 herramientas de edición más usadas (Mover/Rotar/Escalar/Vértice/Arista/Cara) para cambio en un solo toque.
- **Atajo específico de stylus**: mantener presionado el botón lateral del stylus mientras se toca un objeto activa temporalmente la última herramienta usada antes de la actual ("alternar herramienta"), igual que el atajo de barra espaciadora en Blender pero adaptado a un dispositivo sin teclado.
- El menú contextual (long-press, sección 3.3) muestra un "pie menu" radial centrado en el punto de contacto — un radial es más rápido de operar con lápiz que una lista vertical, porque no requiere apuntar con precisión a un ítem pequeño, solo elegir una dirección.

### 5.4 Qué se reaprovecha del motor actual

La estructura visual (panel de capas a la izquierda, panel de propiedades a la derecha, viewport al centro) ya existe conceptualmente en `main.js`/`index.html` de hoy — el "layer-row"/"is-group" que aparece en el código actual es exactamente el panel de Jerarquía. Lo que NO se reaprovecha es el HTML/CSS en sí (está escrito a mano, sin componentes, sin sistema de diseño): se reconstruye como componentes React + Tailwind, pero **la información que muestra cada panel y su jerarquía de secciones se mantiene igual**, así la niña que ya usa la app no tiene que reaprender dónde está cada cosa.

---

## 6. Roadmap

### 6.1 Fase 1 (MVP) — orden de implementación sugerido

| # | Feature | Esfuerzo relativo | Depende de |
|---|---|---|---|
| 1 | Scaffold Vite+React+TS, store Zustand vacío, `Viewport.tsx` con un cubo estático | S | — |
| 2 | `PointerManager` + orbit/pan/zoom por gestos (sin edición todavía) | S | 1 |
| 3 | Modelo de datos completo (`types/scene.ts`) + `Scene.ts` (grafo) | S | 1 |
| 4 | Primitivas paramétricas (cubo, esfera, cilindro, cono, toro, plano) + panel de propiedades para params | M | 3 |
| 5 | Selección (raycasting) + gizmos de mover/rotar/escalar (reaprovechando `TransformControls`) | M | 2, 4 |
| 6 | Edición de vértices/aristas/caras con stylus (`Tools.ts`, presión→velocidad) | L | 5 |
| 7 | Materiales básicos (color/roughness/metalness) + panel de materiales | S | 4 |
| 8 | Luces (Directional/Point/Spot) + HDRI | M | 1 |
| 9 | Subdivisión de superficie | M | 3, 4 |
| 10 | Undo/redo con Command pattern (reemplazando snapshots legacy progresivamente) | M | 3 |
| 11 | Persistencia IndexedDB (guardar/cargar escena) | S | 3 |
| 12 | Exportación PNG | S | 1 |
| 13 | PWA instalable + offline completo | S | 11 |
| 14 | Migración de Simetría (modifier) desde `main.js` | M | 3, 10 |

*(S = pequeño, M = mediano, L = grande — esfuerzo relativo, no tiempo absoluto, según lo pedido.)*

### 6.2 Fase 2 — MoGraph, animación, materiales avanzados

- Cloner (lineal/radial/grid) como `Modifier` + `InstancedMesh` en `render/` — migración directa del `clonerChildIds` actual, ya con la lección aprendida del fix reciente (debe funcionar igual sobre grupos anidados).
- Effector básico (Random, Plain) actuando sobre clones.
- Animación por keyframes: pista de tiempo, interpolación, integración con la Timeline reservada en el layout (sección 5.1).
- Materiales con mapas de textura (`map`, `normalMap`, `roughnessMap`), ya contemplados como campo opcional en `Material` desde la Fase 1.

### 6.3 Fase 3 — nodos, simulaciones, exportación

- Editor de nodos tipo XPresso (React Flow o LiteGraph, a decidir cuando llegue esta fase — ver tabla de riesgos/licencias, sección 8).
- Simulaciones (rígidos/blandos/pelo) — probablemente la fase de mayor riesgo técnico, candidata a motor físico externo (Rapier/Ammo compilado a WASM).
- Exportación OBJ/FBX/glTF (three.js ya trae exporters de glTF y OBJ en `examples/jsm/exporters`, sin dependencia nueva; FBX es solo lectura en three.js — exportar FBX requeriría librería de terceros a evaluar).

---

## 7. Código inicial

El proyecto Vite+React+TS+Three.js con los 8 archivos pedidos (`Scene.ts`, `Mesh.ts`, `Primitives.ts`, `PointerManager.ts`, `Tools.ts`, `Viewport.tsx`, `App.tsx`, `store.ts`) y una demo funcional (cubo orbitable + vértices movibles con stylus, presión afectando velocidad) se entrega como proyecto separado (`c4d-clone.zip`) junto a este documento, ya que es código ejecutable y no un extracto — ver mensaje de entrega para el detalle de cómo correrlo (`npm install && npm run dev`).

---

## 8. Riesgos y mitigaciones

| Riesgo | Impacto | Mitigación |
|---|---|---|
| **Rendimiento WebGL en iPad Safari** con escenas de varios miles de triángulos + sombras + PBR | Frame rate cae, la app se siente "pesada" para una niña que espera respuesta inmediata al tocar | Pixel ratio dinámico y degradación de sombras automática (sección 4.3); presupuesto de triángulos visible en un HUD de depuración desde el día 1 para detectar el problema temprano, no al final |
| **Precisión del stylus en navegador vs. app nativa** — la Pointer Events API en Safari históricamente reporta presión con menos fidelidad que la API nativa de PencilKit | Herramientas sensibles a presión (extrusión, tamaño) se sienten menos naturales que en Procreate/Nomad Sculpt | Curva de respuesta ajustable (la potencia cuadrática de la sección 3.2 es un parámetro, no una constante mágica); fallback a presión fija de 0.5 si `PointerEvent.pressure` siempre reporta 0 o 1 (indicio de que el navegador no soporta presión real en ese dispositivo) |
| **Conflictos de gestos táctiles** (ej. usuario apoya la mano mientras dibuja y la app interpreta eso como pan de 2 dedos) | Frustración, movimiento de cámara no deseado durante edición | Palm rejection estricta cuando hay un `pen` activo (sección 3.1) — ya diseñado para bloquear esto por completo, no solo mitigarlo |
| **Persistencia y límites de IndexedDB** — cuotas de almacenamiento varían por navegador/dispositivo y pueden ser bajas en modo privado o con poco espacio libre | Falla el guardado de una escena grande, o Safari purga el storage sin aviso bajo presión de espacio | Guardar en formato compacto (arrays tipados para vértices en vez de JSON de objetos `{x,y,z}` cuando la malla crece); manejar el error de cuota explícitamente y avisar al usuario (no fallar en silencio); exportar/importar como archivo `.json` como respaldo manual fuera de IndexedDB |
| **Limitaciones de WebGPU en Safari/iPadOS** | Bloquearía el roadmap si se apostara a WebGPU ahora | Ya resuelto por diseño: WebGL2 es el backend por defecto (sección 4.5), WebGPU queda detrás de la interfaz `RendererBackend` para adoptarlo cuando el soporte madure, sin urgencia |
| **Licencias de librerías** | Un componente con licencia restrictiva (GPL, "no comercial") podría bloquear cualquier uso futuro fuera de un proyecto personal | Todas las librerías propuestas en el stack (three.js: MIT: React: MIT; Zustand: MIT; Tailwind: MIT; idb: ISC; Vite: MIT) son permisivas. Si en Fase 3 se evalúa React Flow (MIT) o LiteGraph (MIT), o un motor físico WASM (Rapier: Apache-2.0/MIT), se debe verificar la licencia vigente en ese momento antes de agregarlo, ya que puede cambiar entre versiones mayores |
| **Deriva de la migración** (el puente `legacy/` nunca llega a 0 líneas porque siempre hay algo "más urgente") | El proyecto queda para siempre con dos motores mezclados, el peor de ambos mundos | Cada feature de la tabla 6.1 que reemplaza algo de `main.js` debe borrar el código legacy equivalente en el mismo cambio, no dejarlo "por si acaso" — el `legacyEngineBridge.ts` se trata como deuda técnica visible, no como arquitectura permanente |

---

## Siguientes pasos concretos

1. **Correr el proyecto entregado** (`c4d-clone.zip`): `npm install && npm run dev`, abrirlo en una tablet real (no solo en el navegador de escritorio) y confirmar que el cubo se orbita con gestos y que un stylus real (Apple Pencil o S Pen) permite arrastrar un vértice con la presión afectando la velocidad — esto valida el input, que es el riesgo más específico de este proyecto.
2. **Decidir el criterio de "listo para reemplazar main.js"** feature por feature: por ejemplo, cuándo se considera que la Simetría nueva (ítem 14 del roadmap) puede reemplazar a la actual — probablemente "cuando pase el mismo `test_group_clone_symmetry.js` (portado a Vitest) contra el nuevo motor".
3. **Elegir, antes del ítem 8 del roadmap (Luces/HDRI), un HDRI de origen legal** para probar environment maps (ej. Poly Haven, CC0) — evita dejarlo para el final y descubrir un problema de licencia tarde.
4. **Probar la app en al menos un dispositivo Android con S Pen** (no solo iPad) antes de cerrar la Fase 1, dado que se pidió paridad entre ambas plataformas — el soporte de `tiltX/tiltY`/hover varía más entre fabricantes Android que entre versiones de iPadOS.
5. **Revisar con calma el modelo de datos (sección 2)** antes de avanzar mucho en código: es la pieza más cara de cambiar después (todo — persistencia, comandos, render — depende de sus tipos), así que vale la pena confirmar ahora si algo del prompt original (por ejemplo, cómo se quiere que se comporten las N-gons, o si hace falta soporte de multi-selección desde la Fase 1) necesita ajustarse antes de construir encima.
