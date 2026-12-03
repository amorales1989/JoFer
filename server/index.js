import express from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { db } from './db.js';
import { login, cambiarPassword, requiereAdmin, limitar } from './auth.js';
import { sitio, promosVigentes, leerPromo, ajustes } from './sitio.js';
import { calcular, vigente, pesos } from '../shared/precios.js';

const PORT = process.env.PORT || 3001;
const UPLOADS_DIR = path.resolve(process.env.UPLOADS_DIR || 'data/uploads');
const DIST_DIR = path.resolve('dist');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif', 'image/avif': '.avif' };

const app = express();
app.set('trust proxy', ['loopback', 'uniquelocal']); // el proxy de Coolify llega por la red interna de Docker
app.use((_req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  next();
});
app.use(express.json({ limit: '1mb' }));
app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '30d' }));

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS_DIR,
    filename: (_req, file, cb) => {
      cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${EXT[file.mimetype]}`);
    },
  }),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, file.mimetype in EXT),
});

// Acepta links de watch, youtu.be, shorts, embed, live o directamente el ID
export function extraerYoutubeId(url = '') {
  const limpio = String(url).trim();
  if (/^[\w-]{11}$/.test(limpio)) return limpio;
  const m = limpio.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : null;
}

const borrarImagen = (ruta) => {
  if (!ruta?.startsWith('/uploads/')) return;
  fs.rm(path.join(UPLOADS_DIR, path.basename(ruta)), { force: true }, () => {});
};

/* ---------- Auth ---------- */
app.post('/api/login', limitar(10, 15 * 60e3), (req, res) => {
  const token = login(req.body?.password);
  if (!token) return res.status(401).json({ error: 'Contraseña incorrecta' });
  res.json({ token });
});

app.post('/api/password', requiereAdmin, limitar(10, 15 * 60e3), (req, res) => {
  const r = cambiarPassword(req.body?.actual, req.body?.nueva);
  res.status(r.error ? 400 : 200).json(r);
});

app.get('/api/sesion', requiereAdmin, (_req, res) => res.json({ ok: true }));

app.post('/api/upload', requiereAdmin, upload.single('imagen'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Subí una imagen JPG, PNG, WEBP, GIF o AVIF (máx. 8 MB)' });
  res.json({ url: `/uploads/${req.file.filename}` });
});

/* ---------- Contenido público ---------- */
app.get('/api/sitio', (_req, res) => res.json(sitio()));

// El total siempre se calcula acá: el navegador solo manda qué productos y cuántos
app.post('/api/pedido', limitar(60, 10 * 60e3), (req, res) => {
  const items = (Array.isArray(req.body?.items) ? req.body.items : [])
    .slice(0, 100)
    .map((i) => ({ id: Number(i?.id), cantidad: Math.min(99, Math.max(1, Math.trunc(Number(i?.cantidad)) || 1)) }));
  const productos = db.prepare('SELECT * FROM productos WHERE visible = 1').all();
  const promos = promosVigentes();
  const codigo = String(req.body?.cupon || '').trim().toUpperCase();
  if (!codigo) return res.json(calcular(items, productos, promos));

  const cupon = db.prepare('SELECT * FROM cupones WHERE codigo = ?').get(codigo);
  if (!cupon || !vigente(cupon)) return res.status(400).json({ error: 'El cupón no existe o no está vigente' });
  const r = calcular(items, productos, promos, cupon);
  if (r.subtotal < cupon.minimo) return res.status(400).json({ error: `Ese cupón vale para compras desde ${pesos(cupon.minimo)}` });
  res.json({ ...r, cupon: cupon.codigo });
});

/* ---------- Campos ---------- */
class ErrorDato extends Error {}
const texto = (v) => String(v ?? '').trim();
const entero = (v) => {
  const n = Number(v || 0);
  if (!Number.isSafeInteger(n) || n < 0) throw new ErrorDato('Los importes y cantidades tienen que ser números enteros, sin puntos ni comas');
  return n;
};
const bool = (v) => (v === true || v === 1 || v === '1' ? 1 : 0);
const fecha = (v) => {
  const s = texto(v);
  if (s && !/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new ErrorDato('La fecha no es válida');
  return s;
};
const link = (v) => {
  const s = texto(v);
  if (s && !/^(https?:\/\/|#|\/(?!\/))/i.test(s)) throw new ErrorDato('El link tiene que empezar con https://, / o #');
  return s;
};
const imagen = (v) => {
  const s = texto(v);
  if (s && !/^(\/(uploads|img)\/|https:\/\/)/.test(s)) throw new ErrorDato('La imagen no es válida');
  return s;
};
const opcion = (...vals) => (v) => {
  if (!vals.includes(v)) throw new ErrorDato('Opción no válida');
  return v;
};
const ref = (tabla) => (v) => {
  if (v === '' || v == null) return null;
  if (!db.prepare(`SELECT 1 FROM ${tabla} WHERE id = ?`).get(Number(v))) throw new ErrorDato('La opción elegida ya no existe');
  return Number(v);
};
const ids = (v) => JSON.stringify((Array.isArray(v) ? v : []).map(Number).filter(Number.isInteger));
const youtube = (v) => {
  const id = extraerYoutubeId(v);
  if (!id) throw new ErrorDato('El link de YouTube no es válido');
  return id;
};
const exigir = (ok, msg) => { if (!ok) throw new ErrorDato(msg); };

/* ---------- CRUD del panel ---------- */
const recursos = {
  categorias: { campos: { nombre: texto, orden: entero }, requeridos: ['nombre'], orden: 'orden, id' },
  productos: {
    campos: { nombre: texto, descripcion: texto, precio: entero, talles: texto, imagen, categoria_id: ref('categorias'), visible: bool },
    requeridos: ['nombre'],
    orden: 'creado_en DESC, id DESC',
  },
  secciones: {
    campos: {
      tipo: opcion('videos', 'podcast', 'tienda', 'noticias', 'texto'), titulo: texto, texto, imagen,
      boton_texto: texto, boton_link: link, visible: bool, en_menu: bool,
    },
    requeridos: ['titulo'],
    orden: 'orden, id',
    validar: (f) => {
      if (!['tienda', 'noticias'].includes(f.tipo)) return;
      const otra = db.prepare('SELECT 1 FROM secciones WHERE tipo = ? AND id <> ?').get(f.tipo, f.id ?? 0);
      exigir(!otra, `Ya hay una sección de ${f.tipo}`);
    },
    alCrear: (id, tipo) => {
      const orden = db.prepare('SELECT COALESCE(MAX(orden), 0) + 1 n FROM secciones').get().n;
      const ancla = ['tienda', 'noticias'].includes(tipo) ? tipo : `seccion-${id}`;
      db.prepare('UPDATE secciones SET orden = ?, ancla = ? WHERE id = ?').run(orden, ancla, id);
    },
  },
  videos: {
    campos: { titulo: texto, youtube_id: youtube, descripcion: texto, seccion_id: ref('secciones'), visible: bool },
    requeridos: ['titulo', 'youtube_id'],
    orden: 'creado_en DESC, id DESC',
  },
  noticias: {
    campos: { titulo: texto, resumen: texto, cuerpo: texto, imagen, fecha },
    requeridos: ['titulo', 'fecha'],
    orden: 'fecha DESC, id DESC',
  },
  promos: {
    campos: {
      nombre: texto, tipo: opcion('porcentaje', 'precio', 'nxm', 'combo'), valor: entero, lleva: entero, paga: entero,
      alcance: opcion('productos', 'categoria', 'todos'), categoria_id: ref('categorias'), producto_ids: ids,
      desde: fecha, hasta: fecha, activa: bool,
    },
    requeridos: ['nombre'],
    orden: 'id DESC',
    leer: leerPromo,
    validar: (f) => {
      const elegidos = JSON.parse(f.producto_ids || '[]');
      if (f.tipo === 'porcentaje') exigir(f.valor >= 1 && f.valor <= 100, 'El porcentaje va de 1 a 100');
      if (f.tipo === 'precio') exigir(f.valor > 0, 'Poné el precio rebajado');
      if (f.tipo === 'nxm') exigir(f.paga >= 1 && f.lleva > f.paga && f.lleva <= 20, 'Lo que lleva tiene que ser más que lo que paga');
      if (f.tipo === 'combo') exigir(new Set(elegidos).size >= 2 && f.valor > 0, 'Un combo necesita al menos 2 productos y un precio');
      if (f.tipo === 'combo') exigir(f.alcance === 'productos', 'Un combo se arma eligiendo productos');
      if (f.alcance === 'productos') exigir(elegidos.length, 'Elegí al menos un producto');
      if (f.alcance === 'categoria') exigir(f.categoria_id, 'Elegí una categoría');
      exigir(!f.desde || !f.hasta || f.desde <= f.hasta, 'La fecha de fin es anterior a la de inicio');
    },
  },
  cupones: {
    campos: {
      codigo: (v) => texto(v).toUpperCase().replace(/\s+/g, ''), tipo: opcion('porcentaje', 'fijo'), valor: entero, minimo: entero,
      desde: fecha, hasta: fecha, activa: bool,
    },
    requeridos: ['codigo'],
    orden: 'id DESC',
    validar: (f) => {
      exigir(f.valor > 0 && (f.tipo !== 'porcentaje' || f.valor <= 100), 'El descuento no es válido');
      exigir(!f.desde || !f.hasta || f.desde <= f.hasta, 'La fecha de fin es anterior a la de inicio');
    },
  },
};

const mensaje = (e) => {
  if (e instanceof ErrorDato) return e.message;
  if (e.code === 'SQLITE_CONSTRAINT_UNIQUE') return 'Ya existe uno con ese nombre o código';
  throw e;
};

app.post('/api/secciones/orden', requiereAdmin, (req, res) => {
  const lista = Array.isArray(req.body?.ids) ? req.body.ids : [];
  const upd = db.prepare('UPDATE secciones SET orden = ? WHERE id = ?');
  db.transaction(() => lista.forEach((id, i) => upd.run(i, Number(id))))();
  res.status(204).end();
});

for (const [nombre, cfg] of Object.entries(recursos)) {
  const base = `/api/${nombre}`;
  const leer = cfg.leer || ((f) => f);
  const buscar = db.prepare(`SELECT * FROM ${nombre} WHERE id = ?`);

  const tomarDatos = (body, anterior) => {
    const datos = {};
    for (const [c, limpiar] of Object.entries(cfg.campos)) if (body?.[c] !== undefined) datos[c] = limpiar(body[c]);
    const final = { ...anterior, ...datos };
    for (const r of cfg.requeridos) if (!final[r]) throw new ErrorDato(`Falta completar: ${r}`);
    cfg.validar?.(final);
    return datos;
  };

  app.get(base, requiereAdmin, (_req, res) => res.json(db.prepare(`SELECT * FROM ${nombre} ORDER BY ${cfg.orden}`).all().map(leer)));

  app.post(base, requiereAdmin, (req, res) => {
    try {
      const datos = tomarDatos(req.body, null);
      const cols = Object.keys(datos);
      const id = db.transaction(() => {
        const info = db
          .prepare(`INSERT INTO ${nombre} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`)
          .run(...Object.values(datos));
        cfg.alCrear?.(info.lastInsertRowid, datos.tipo);
        return info.lastInsertRowid;
      })();
      res.status(201).json(leer(buscar.get(id)));
    } catch (e) {
      res.status(400).json({ error: mensaje(e) });
    }
  });

  app.put(`${base}/:id`, requiereAdmin, (req, res) => {
    try {
      const anterior = buscar.get(req.params.id);
      if (!anterior) return res.status(404).json({ error: 'No encontrado' });
      const datos = tomarDatos(req.body, anterior);
      const cols = Object.keys(datos);
      if (cols.length) {
        db.prepare(`UPDATE ${nombre} SET ${cols.map((c) => `${c} = ?`).join(',')} WHERE id = ?`).run(...Object.values(datos), req.params.id);
      }
      if ('imagen' in datos && anterior.imagen !== datos.imagen) borrarImagen(anterior.imagen);
      res.json(leer(buscar.get(req.params.id)));
    } catch (e) {
      res.status(400).json({ error: mensaje(e) });
    }
  });

  app.delete(`${base}/:id`, requiereAdmin, (req, res) => {
    const fila = buscar.get(req.params.id);
    if (!fila) return res.status(404).json({ error: 'No encontrado' });
    db.prepare(`DELETE FROM ${nombre} WHERE id = ?`).run(req.params.id);
    borrarImagen(fila.imagen);
    res.status(204).end();
  });
}

app.get('/api/ajustes', requiereAdmin, (_req, res) => res.json(ajustes()));
app.put('/api/ajustes', requiereAdmin, (req, res) => {
  const whatsapp = texto(req.body?.whatsapp).replace(/\D/g, '');
  if (whatsapp && (whatsapp.length < 10 || whatsapp.length > 15)) {
    return res.status(400).json({ error: 'Poné el número con código de país, por ejemplo 5491122334455' });
  }
  db.prepare("INSERT INTO ajustes (clave, valor) VALUES ('whatsapp', ?) ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor").run(whatsapp);
  res.json(ajustes());
});

app.use('/api', (_req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));

/* ---------- Front en producción ---------- */
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR, { index: false }));
  app.get(/^\/(?!api|uploads).*/, (_req, res) => res.sendFile(path.join(DIST_DIR, 'index.html')));
}

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 500).json({
    error: err.code === 'LIMIT_FILE_SIZE' ? 'La imagen supera los 8 MB' : 'Error interno',
  });
});

app.listen(PORT, process.env.HOST || undefined, () => console.log(`API lista en http://localhost:${PORT}`));
