import crypto from 'node:crypto';
import { db } from './db.js';

const PASSWORD = process.env.ADMIN_PASSWORD || '';
const SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const DURACION_MS = 7 * 24 * 60 * 60 * 1000;

if (!PASSWORD) {
  console.warn('⚠  ADMIN_PASSWORD no está definido en .env: el panel /admin queda bloqueado.');
}

const igualSeguro = (a, b) => {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
};

// Contraseña elegida desde el panel. "base" es el hash del ADMIN_PASSWORD con el que se cambió:
// si después se cambia esa variable en el servidor, vuelve a mandar la variable (sirve para recuperar el acceso).
db.exec('CREATE TABLE IF NOT EXISTS credencial (id INTEGER PRIMARY KEY CHECK (id = 1), hash TEXT NOT NULL, base TEXT NOT NULL)');

const hashear = (clave, sal = crypto.randomBytes(16).toString('hex')) => `${sal}:${crypto.scryptSync(clave, sal, 32).toString('hex')}`;
const coincide = (clave, hash) => igualSeguro(hashear(clave, hash.split(':')[0]), hash);

let propia = db.prepare('SELECT hash, base FROM credencial WHERE id = 1').get() || null;
if (propia && !coincide(PASSWORD, propia.base)) {
  db.exec('DELETE FROM credencial');
  propia = null;
}

const valida = (clave) =>
  !!PASSWORD && typeof clave === 'string' && clave.length <= 200 && (propia ? coincide(clave, propia.hash) : igualSeguro(clave, PASSWORD));

// La contraseña es parte de la firma: al cambiarla se cierran las sesiones abiertas
const firmar = (valor) => crypto.createHmac('sha256', `${SECRET}:${propia?.hash || PASSWORD}`).update(valor).digest('hex');

const emitirToken = () => {
  const vence = String(Date.now() + DURACION_MS);
  return `${vence}.${firmar(vence)}`;
};

export const login = (clave) => (valida(clave) ? emitirToken() : null);

// Devuelve un token nuevo para que quien la cambió siga adentro
export function cambiarPassword(actual, nueva) {
  if (!valida(actual)) return { error: 'La contraseña actual no es correcta' };
  if (typeof nueva !== 'string' || nueva.length < 10 || nueva.length > 200) return { error: 'La contraseña nueva tiene que tener al menos 10 caracteres' };
  if (nueva.trim() !== nueva) return { error: 'La contraseña no puede empezar ni terminar con espacios' };
  if (nueva === actual) return { error: 'La contraseña nueva tiene que ser distinta de la actual' };
  const fila = { hash: hashear(nueva), base: hashear(PASSWORD) };
  db.prepare('INSERT OR REPLACE INTO credencial (id, hash, base) VALUES (1, @hash, @base)').run(fila);
  propia = fila;
  return { token: emitirToken() };
}

export function requiereAdmin(req, res, next) {
  const token = (req.get('authorization') || '').replace(/^Bearer /, '');
  const [vence, firma] = token.split('.');
  if (vence && firma && igualSeguro(firma, firmar(vence)) && Number(vence) > Date.now()) return next();
  res.status(401).json({ error: 'No autorizado' });
}

// Límite simple de pedidos por IP, en memoria
export function limitar(max, ventanaMs) {
  const visto = new Map();
  setInterval(() => {
    for (const [ip, v] of visto) if (v.vence < Date.now()) visto.delete(ip);
  }, ventanaMs).unref();
  return (req, res, next) => {
    let v = visto.get(req.ip);
    if (!v || v.vence < Date.now()) visto.set(req.ip, (v = { n: 0, vence: Date.now() + ventanaMs }));
    if (++v.n > max) return res.status(429).json({ error: 'Demasiados intentos. Probá de nuevo en unos minutos.' });
    next();
  };
}
