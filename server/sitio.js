// Contenido público de la landing (también lo usa export-demo)
import { db } from './db.js';
import { vigente } from '../shared/precios.js';

export const leerPromo = (p) => ({ ...p, producto_ids: JSON.parse(p.producto_ids) });
export const promosVigentes = () => db.prepare('SELECT * FROM promos ORDER BY id').all().map(leerPromo).filter((p) => vigente(p));
export const ajustes = () => Object.fromEntries(db.prepare('SELECT clave, valor FROM ajustes').all().map((a) => [a.clave, a.valor]));

export const sitio = () => ({
  secciones: db.prepare('SELECT * FROM secciones WHERE visible = 1 ORDER BY orden, id').all(),
  categorias: db.prepare('SELECT * FROM categorias ORDER BY orden, id').all(),
  productos: db.prepare('SELECT * FROM productos WHERE visible = 1 ORDER BY creado_en DESC, id DESC').all(),
  videos: db.prepare('SELECT * FROM videos WHERE visible = 1 ORDER BY creado_en DESC, id DESC').all(),
  noticias: db.prepare('SELECT * FROM noticias ORDER BY fecha DESC, id DESC').all(),
  promos: promosVigentes(),
  ajustes: { whatsapp: ajustes().whatsapp || '' },
});
