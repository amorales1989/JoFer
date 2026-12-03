import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.env.DATA_DIR || 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

export const db = new Database(path.join(DATA_DIR, 'jofer.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = OFF'); // durante la migración

const VERSION = 2;
const existe = (t) => !!db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(t);

const ESQUEMA = `
  CREATE TABLE IF NOT EXISTS categorias (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL UNIQUE,
    orden INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS productos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    descripcion TEXT DEFAULT '',
    precio INTEGER NOT NULL DEFAULT 0,
    talles TEXT DEFAULT '',
    imagen TEXT DEFAULT '',
    categoria_id INTEGER REFERENCES categorias(id) ON DELETE SET NULL,
    visible INTEGER NOT NULL DEFAULT 1,
    creado_en TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS secciones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tipo TEXT NOT NULL CHECK (tipo IN ('videos', 'podcast', 'tienda', 'noticias', 'texto')),
    ancla TEXT NOT NULL DEFAULT '',
    titulo TEXT NOT NULL,
    texto TEXT DEFAULT '',
    imagen TEXT DEFAULT '',
    boton_texto TEXT DEFAULT '',
    boton_link TEXT DEFAULT '',
    visible INTEGER NOT NULL DEFAULT 1,
    en_menu INTEGER NOT NULL DEFAULT 1,
    orden INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS videos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    titulo TEXT NOT NULL,
    youtube_id TEXT NOT NULL,
    descripcion TEXT DEFAULT '',
    seccion_id INTEGER REFERENCES secciones(id) ON DELETE SET NULL,
    visible INTEGER NOT NULL DEFAULT 1,
    creado_en TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS noticias (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    titulo TEXT NOT NULL,
    resumen TEXT DEFAULT '',
    cuerpo TEXT DEFAULT '',
    imagen TEXT DEFAULT '',
    fecha TEXT NOT NULL DEFAULT (date('now')),
    creado_en TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS promos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    tipo TEXT NOT NULL CHECK (tipo IN ('porcentaje', 'precio', 'nxm', 'combo')),
    valor INTEGER NOT NULL DEFAULT 0,
    lleva INTEGER NOT NULL DEFAULT 0,
    paga INTEGER NOT NULL DEFAULT 0,
    alcance TEXT NOT NULL DEFAULT 'productos' CHECK (alcance IN ('productos', 'categoria', 'todos')),
    categoria_id INTEGER REFERENCES categorias(id) ON DELETE SET NULL,
    producto_ids TEXT NOT NULL DEFAULT '[]',
    desde TEXT DEFAULT '',
    hasta TEXT DEFAULT '',
    activa INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE IF NOT EXISTS cupones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    codigo TEXT NOT NULL UNIQUE,
    tipo TEXT NOT NULL CHECK (tipo IN ('porcentaje', 'fijo')),
    valor INTEGER NOT NULL,
    minimo INTEGER NOT NULL DEFAULT 0,
    desde TEXT DEFAULT '',
    hasta TEXT DEFAULT '',
    activa INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE IF NOT EXISTS ajustes (clave TEXT PRIMARY KEY, valor TEXT NOT NULL DEFAULT '');
`;

const SECCIONES = [
  ['videos', 'videos', 'Videos', 'El EP Vínculos completo, sesiones en vivo y nuestra historia.', ''],
  ['podcast', 'calentando-bancas', 'Calentando Bancas',
    'Sentarse alrededor de una parrilla es una de las costumbres más nuestras. Acá dejamos de calentar bancas sin hacer nada y charlamos de los temas de todos los días desde nuestra mirada cristiana. ¡Prendé el fuego, armate un mate y sumate a la charla!',
    '/img/cb-logo.png'],
  ['tienda', 'tienda', 'Tienda', '', ''],
  ['noticias', 'noticias', 'Noticias', '', ''],
];

if (db.pragma('user_version', { simple: true }) < VERSION) {
  db.transaction(() => {
    // v1 → v2: precio pasa a número, marca a categoría y la sección de videos a secciones editables
    const vieja = existe('productos');
    if (vieja) db.exec('ALTER TABLE productos RENAME TO productos_v1; ALTER TABLE videos RENAME TO videos_v1;');
    db.exec(ESQUEMA);

    const insCat = db.prepare('INSERT INTO categorias (nombre, orden) VALUES (?, ?)');
    ['JoFer', 'Diseños cristianos'].forEach((n, i) => insCat.run(n, i));
    const insSec = db.prepare('INSERT INTO secciones (tipo, ancla, titulo, texto, imagen, orden) VALUES (?, ?, ?, ?, ?, ?)');
    SECCIONES.forEach((s, i) => insSec.run(...s, i));

    if (vieja) {
      const cat = (n) => db.prepare('SELECT id FROM categorias WHERE nombre = ?').get(n).id;
      const sec = (a) => db.prepare('SELECT id FROM secciones WHERE ancla = ?').get(a).id;
      const insP = db.prepare('INSERT INTO productos (id, nombre, descripcion, precio, imagen, categoria_id, creado_en) VALUES (?, ?, ?, ?, ?, ?, ?)');
      for (const p of db.prepare('SELECT * FROM productos_v1').all()) {
        const precio = Number(String(p.precio).split(',')[0].replace(/\D/g, '')) || 0;
        insP.run(p.id, p.nombre, p.descripcion, precio, p.imagen, cat(p.marca === 'cristiano' ? 'Diseños cristianos' : 'JoFer'), p.creado_en);
      }
      const insV = db.prepare('INSERT INTO videos (id, titulo, youtube_id, descripcion, seccion_id, creado_en) VALUES (?, ?, ?, ?, ?, ?)');
      for (const v of db.prepare('SELECT * FROM videos_v1').all()) {
        insV.run(v.id, v.titulo, v.youtube_id, v.descripcion, sec(v.seccion === 'cb' ? 'calentando-bancas' : 'videos'), v.creado_en);
      }
      db.exec('DROP TABLE productos_v1; DROP TABLE videos_v1;');
    }
    db.pragma(`user_version = ${VERSION}`);
  })();
}
db.pragma('foreign_keys = ON');
