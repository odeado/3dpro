// Service worker: red primero con revalidación para HTML/JS (evita que quede
// mezclada una versión vieja en caché de navegador tras un push a GitHub Pages)
// y respaldo offline seguro (nunca guarda respuestas 404/error en caché).
const CACHE_NAME = 'editor3d-v212';
const ASSETS = [
  './', './main.js', './main.js?v=76',
  './vendor/three.module.js', './vendor/three.core.js',
  './vendor/FBXExporter.js', './vendor/GLBExporter.js', './vendor/CSG.js', './vendor/Solid.js', './vendor/manifold/manifold.js', './vendor/manifold/manifold.wasm', './vendor/Generators.js', './vendor/PolygonClipping.js',
  './vendor/MaterialFX.js', './vendor/NeonTunnelDemo.js', './vendor/SceneAtmosphereFX.js', './vendor/Looks.js', './vendor/LightBounce.js', './vendor/Layers.js', './vendor/RealRender.js', './vendor/CleanRender.js', './vendor/BlenderLink.js', './vendor/PathTracer.bundle.js', './vendor/SplinePresets.js', './vendor/SmoothNav.js', './vendor/PartFX.js', './vendor/VolumeLight.js', './vendor/Hologram.js', './vendor/Particles.js', './vendor/Softbody.js', './vendor/Drop.js', './vendor/flares.js', './vendor/flares-presets.js', './vendor/VideoOut.js', './vendor/Fur.js', './vendor/Gather.js', './vendor/three-addons/Reflector.js', './vendor/Walk.js', './vendor/SplinePath.js', './vendor/PenGuides.js', './vendor/WallSweep.js', './vendor/Openings.js', './vendor/EditMode.js', './vendor/EditTools.js', './vendor/RigMode.js', './vendor/Sculpt.js', './vendor/Trim.js', './vendor/Paint.js', './vendor/Remesh.js',
  './vendor/cutting.js', './vendor/MenuGroups.js', './vendor/Registro.js', './vendor/RegistroWorker.js', './vendor/RoundedBoard.js', './vendor/Bevel.js', './vendor/BevelColors.js', './vendor/Miter.js', './vendor/CornerCloner.js', './vendor/Assembly.js', './vendor/Animate.js', './vendor/PickPaint.js', './vendor/CameraTour.js', './vendor/Cameras.js', './vendor/Hardware.js', './vendor/Thread.js', './vendor/Screw.js', './vendor/Gears.js', './vendor/Push.js', './vendor/rapier/rapier.mjs', './vendor/ValueStepper.js', './vendor/FurnitureCutList.js',
  './vendor/ModelImport.js', './vendor/MyPack.js', './vendor/three-addons/loaders/OBJLoader.js', './vendor/FileViewer.js', './vendor/file-picker.css', './vendor/ExplorerPicker.js', './vendor/three-addons/loaders/GLTFLoader.js', './vendor/three-addons/loaders/FBXLoader.js', './vendor/three-addons/loaders/DRACOLoader.js', './vendor/three-addons/libs/meshopt_decoder.module.js', './vendor/three-addons/libs/fflate.module.js', './vendor/three-addons/curves/NURBSCurve.js', './vendor/three-addons/curves/NURBSUtils.js', './vendor/three-addons/utils/BufferGeometryUtils.js', './vendor/three-addons/utils/SkeletonUtils.js', './vendor/three-addons/libs/draco/draco_wasm_wrapper.js', './vendor/three-addons/libs/draco/draco_decoder.wasm', './vendor/Stickers.js', './vendor/SmartGuides.js', './vendor/DesignPng.js', './vendor/SnapFaces.js', './vendor/three-addons/geometries/DecalGeometry.js',
  './vendor/three-addons/OrbitControls.js', './vendor/three-addons/TransformControls.js',
  './vendor/three-addons/loaders/FontLoader.js', './vendor/three-addons/loaders/HDRLoader.js',
  './vendor/three-addons/geometries/TextGeometry.js',
  './vendor/fonts/helvetiker_regular.typeface.json', './vendor/fonts/helvetiker_bold.typeface.json',
  './vendor/fonts/optimer_regular.typeface.json', './vendor/fonts/gentilis_regular.typeface.json',
  './vendor/fonts/droid_sans_regular.typeface.json',
  './manifest.json',
  './icons/icon-32.png', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/cdn-cgi/')) return; // ingreso de Cloudflare Access

  const isCodeOrHtml =
    e.request.mode === 'navigate' ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('/');

  const fetchOpts = isCodeOrHtml ? { cache: 'no-cache' } : {};

  e.respondWith(
    fetch(e.request, fetchOpts)
      .then(res => {
        if (res && res.ok && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: false }).then(m => m || caches.match(e.request, { ignoreSearch: true })))
  );
});
