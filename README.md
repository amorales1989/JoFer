# JoFer · Vínculos — landing

Landing de JoFer con sección de **Calentando Bancas**, tienda, videos de YouTube y noticias, más un panel `/admin` para cargar todo.

## Uso

```bash
npm install
cp .env.example .env   # definí ADMIN_PASSWORD y SESSION_SECRET
npm run dev            # front en http://localhost:5173 · API en :3001
```

Producción:

```bash
npm run build
npm start              # sirve landing + API en http://localhost:3001
```

## Panel de contenido

Entrá a `/admin` con la contraseña de `ADMIN_PASSWORD`.

- **Productos y categorías**: precio en pesos, talles, imagen, visibilidad. Las categorías son los filtros de la tienda.
- **Promos**: porcentaje, precio rebajado, 2x1/3x2 o combo, con fechas opcionales. No se acumulan entre sí: cada unidad entra en una sola promo.
- **Cupones**: se aplican sobre el total ya rebajado. No tienen límite de usos.
- **Secciones**: crear, editar, ordenar, ocultar o eliminar bloques de la landing.
- **Videos**: pegá un link de YouTube y elegí en qué sección va.
- **Noticias** y **Ajustes** (WhatsApp de los pedidos y cambio de contraseña).

Si se olvida la contraseña, cambiá `ADMIN_PASSWORD` en el servidor y reiniciá: la nueva variable reemplaza a la elegida en el panel.

El pedido se envía por WhatsApp: no se cobra ni se guarda en el sitio. Pruebas de precios: `npm test`.

## Datos

- Base SQLite en `data/jofer.db` e imágenes subidas en `data/uploads/` (configurable con `DATA_DIR` / `UPLOADS_DIR`). Hacé backup de la carpeta `data/`.
- Paleta JoFer: `#FBFAF1 #F1DEE6 #FCA65E #FF7983 #041282 #080808`. Calentando Bancas: `#D2A950 #F48328 #373F41`.
- Tipografía: Neue Haas Grotesk si está instalada; si no, *Inter Tight* (Google Fonts). Calentando Bancas usa *Montserrat*.

## Servidor (Coolify)

Build Pack **Dockerfile**, puerto **3001**, volumen persistente en **`/app/data`** (base y fotos) y variables `ADMIN_PASSWORD` y `SESSION_SECRET`. Una sola instancia: SQLite no admite réplicas. Copia de seguridad diaria del volumen, fuera del VPS.

## Versión estática (Vercel)

Solo lectura, sin panel ni cupones. `npm run export-demo` genera `public/demo/` desde la base y `npm run build:demo` la compila.
