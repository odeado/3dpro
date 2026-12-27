// Entrada con contraseña para 3DPro. La contraseña NO está en el código:
// es el secreto CLAVE del Worker en Cloudflare (mínimo 12 caracteres).
// Cambiarla cierra la sesión en todos los equipos.
const COOKIE = '__Host-3dpro';
const DIAS = 90;
const enc = new TextEncoder();

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // También se acepta el nombre escrito con otras mayúsculas o con espacios ("Clave ", "clave")
    const nombre = Object.keys(env).find(k => k.trim().toUpperCase() === 'CLAVE');
    const clave = String((nombre && env[nombre]) || '');
    // Sin contraseña configurada no se muestra nada. El aviso dice cuál es el problema, sin revelar nada de ella.
    if (!clave) return pagina('No llega ningún secreto llamado CLAVE a esta página.', 503, false);
    if (clave.length < 12) return pagina('El secreto CLAVE llega, pero tiene menos de 12 caracteres.', 503, false);

    if (url.pathname === '/entrar' && request.method === 'POST') {
      const ip = request.headers.get('CF-Connecting-IP') || '?';
      if (env.LIMITE && !(await env.LIMITE.limit({ key: ip })).success) {
        return pagina('Demasiados intentos. Espera un minuto.', 429);
      }
      let dada = '';
      try { dada = String((await request.formData()).get('clave') || ''); } catch { /* formulario vacío */ }
      // Se comparan firmas y no los textos, para no dar pistas por el tiempo de respuesta
      if (!(await verificar(clave, 'clave', await firmar(dada, 'clave')))) {
        await new Promise(r => setTimeout(r, 1000));
        return pagina('Contraseña incorrecta.', 401);
      }
      const vence = String(Date.now() + DIAS * 86400000);
      return redirigir(`${COOKIE}=${vence}.${await firmar(clave, vence)}; Max-Age=${DIAS * 86400}`);
    }

    if (url.pathname === '/salir') return redirigir(`${COOKIE}=; Max-Age=0`);

    if (!(await sesionValida(request, clave))) return pagina('', 401);

    const res = await env.ASSETS.fetch(request);
    const copia = new Response(res.body, res);
    copia.headers.set('X-Robots-Tag', 'noindex');
    copia.headers.set('X-Frame-Options', 'DENY');
    return copia;
  }
};

async function llave(secreto, uso) {
  return crypto.subtle.importKey('raw', enc.encode(secreto || '\0'), { name: 'HMAC', hash: 'SHA-256' }, false, [uso]);
}
async function firmar(secreto, texto) {
  const firma = await crypto.subtle.sign('HMAC', await llave(secreto, 'sign'), enc.encode(texto));
  return [...new Uint8Array(firma)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function verificar(secreto, texto, hex) {
  if (!/^[0-9a-f]{64}$/.test(hex)) return false;
  const firma = Uint8Array.from(hex.match(/../g), h => parseInt(h, 16));
  return crypto.subtle.verify('HMAC', await llave(secreto, 'verify'), firma, enc.encode(texto));
}
async function sesionValida(request, clave) {
  const m = (request.headers.get('Cookie') || '').match(/(?:^|;\s*)__Host-3dpro=(\d+)\.([0-9a-f]{64})/);
  return !!m && Number(m[1]) > Date.now() && verificar(clave, m[1], m[2]);
}
function redirigir(cookie) {
  return new Response(null, { status: 303, headers: {
    Location: '/', 'Set-Cookie': `${cookie}; Path=/; HttpOnly; Secure; SameSite=Lax`, 'Cache-Control': 'no-store'
  } });
}
function pagina(aviso, status, conFormulario = true) {
  const formulario = `<form method="post" action="/entrar">
<input type="password" name="clave" placeholder="Contraseña" autocomplete="current-password" required autofocus>
<button>Entrar</button></form>`;
  return new Response(`<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>3DPro</title><style>
body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:#1d1d1d;color:#e6e6e6;font-family:system-ui,sans-serif}
form{display:flex;flex-direction:column;gap:10px;width:min(280px,80vw)}
input,button{font-size:18px;padding:12px;border-radius:6px;border:1px solid #3a3a3a;background:#2b2b2b;color:#e6e6e6}
button{background:#4772b3;border:0}p{color:#e8944a;text-align:center;padding:0 16px}
</style></head><body><h1>3DPro</h1><p>${aviso}</p>${conFormulario ? formulario : ''}</body></html>`, {
    status, headers: { 'Content-Type': 'text/html; charset=UTF-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'X-Frame-Options': 'DENY' }
  });
}
