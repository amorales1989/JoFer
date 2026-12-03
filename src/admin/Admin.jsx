import { useEffect, useState } from 'react';
import { hoyArgentina, pesos, vigente, leerEntero } from '../../shared/precios.js';
import { api, DEMO, getToken, setToken, ytThumb, formatearFecha } from '../api.js';

const TIPOS_SECCION = [['texto', 'Texto con imagen y botón'], ['videos', 'Videos'], ['podcast', 'Episodios (estilo Calentando Bancas)'], ['tienda', 'Tienda'], ['noticias', 'Noticias']];
const TIPOS_PROMO = [['porcentaje', 'Porcentaje de descuento'], ['precio', 'Precio rebajado'], ['nxm', '2x1, 3x2, etc.'], ['combo', 'Combo a precio fijo']];
const fechas = [
  { name: 'desde', label: 'Desde (opcional)', type: 'date' },
  { name: 'hasta', label: 'Hasta (opcional, inclusive)', type: 'date' },
];
const periodo = (p) => [p.desde && `desde ${formatearFecha(p.desde)}`, p.hasta && `hasta ${formatearFecha(p.hasta)}`].filter(Boolean).join(' ');
const nombreDe = (lista, id) => lista?.find((x) => x.id === id);

const RECURSOS = {
  productos: {
    label: 'Productos', singular: 'producto', activo: 'visible',
    vacio: { nombre: '', descripcion: '', precio: '', talles: '', imagen: '', categoria_id: '', visible: 1 },
    campos: [
      { name: 'nombre', label: 'Nombre', required: true },
      { name: 'precio', label: 'Precio en pesos', type: 'number', placeholder: '25000', ayuda: 'Podés escribir 25000 o 25.000. Vacío o 0 muestra "Precio a consultar".' },
      { name: 'categoria_id', label: 'Categoría', type: 'select', options: (r) => [['', 'Sin categoría'], ...r.categorias.map((c) => [c.id, c.nombre])] },
      { name: 'talles', label: 'Talles (separados por coma)', placeholder: 'S, M, L, XL' },
      { name: 'descripcion', label: 'Descripción', type: 'textarea' },
      { name: 'imagen', label: 'Imagen', type: 'image' },
      { name: 'visible', label: 'Mostrar en la tienda', type: 'check' },
    ],
    resumen: (p, r) => [p.nombre, [p.precio ? pesos(p.precio) : 'A consultar', nombreDe(r.categorias, p.categoria_id)?.nombre].filter(Boolean).join(' · ')],
    thumb: (p) => p.imagen,
  },
  categorias: {
    label: 'Categorías', singular: 'categoría', aviso: 'Los productos quedan sin categoría y las promos de esta categoría dejan de aplicarse.',
    vacio: { nombre: '', orden: 0 },
    campos: [
      { name: 'nombre', label: 'Nombre', required: true },
      { name: 'orden', label: 'Orden (menor primero)', type: 'number' },
    ],
    resumen: (c, r) => [c.nombre, `${r.productos.filter((p) => p.categoria_id === c.id).length} productos`],
  },
  promos: {
    label: 'Promos', singular: 'promo', activo: 'activa',
    vacio: { nombre: '', tipo: 'porcentaje', valor: '', lleva: 2, paga: 1, alcance: 'productos', categoria_id: '', producto_ids: [], desde: '', hasta: '', activa: 1 },
    campos: [
      { name: 'nombre', label: 'Nombre (lo ve el cliente)', required: true, placeholder: 'Promo de verano' },
      { name: 'tipo', label: 'Tipo', type: 'select', options: TIPOS_PROMO },
      { name: 'valor', label: (f) => ({ porcentaje: 'Porcentaje', precio: 'Precio rebajado', combo: 'Precio del combo' })[f.tipo], type: 'number', required: true, si: (f) => f.tipo !== 'nxm' },
      { name: 'lleva', label: 'Lleva', type: 'number', required: true, si: (f) => f.tipo === 'nxm' },
      { name: 'paga', label: 'Paga', type: 'number', required: true, si: (f) => f.tipo === 'nxm', ayuda: 'Se bonifican los más baratos.' },
      { name: 'alcance', label: 'Se aplica a', type: 'select', options: [['productos', 'Productos elegidos'], ['categoria', 'Una categoría'], ['todos', 'Toda la tienda']], si: (f) => f.tipo !== 'combo' },
      { name: 'categoria_id', label: 'Categoría', type: 'select', options: (r) => [['', 'Elegí una'], ...r.categorias.map((c) => [c.id, c.nombre])], si: (f) => f.tipo !== 'combo' && f.alcance === 'categoria' },
      { name: 'producto_ids', label: 'Productos', type: 'multi', options: (r) => r.productos.map((p) => [p.id, p.nombre]), si: (f) => f.tipo === 'combo' || f.alcance === 'productos' },
      ...fechas,
      { name: 'activa', label: 'Promo activa', type: 'check' },
    ],
    antes: (d) => (d.tipo === 'combo' ? { ...d, alcance: 'productos' } : d),
    resumen: (p, r) => {
      const que = { porcentaje: `${p.valor}% off`, precio: `A ${pesos(p.valor)}`, nxm: `${p.lleva}x${p.paga}`, combo: `Combo a ${pesos(p.valor)}` }[p.tipo];
      const donde = { todos: 'toda la tienda', categoria: nombreDe(r.categorias, p.categoria_id)?.nombre || 'categoría eliminada', productos: `${p.producto_ids.length} productos` }[p.alcance];
      return [p.nombre, [que, donde, periodo(p)].filter(Boolean).join(' · ')];
    },
  },
  cupones: {
    label: 'Cupones', singular: 'cupón', activo: 'activa',
    vacio: { codigo: '', tipo: 'porcentaje', valor: '', minimo: '', desde: '', hasta: '', activa: 1 },
    campos: [
      { name: 'codigo', label: 'Código', required: true, placeholder: 'VERANO10' },
      { name: 'tipo', label: 'Tipo', type: 'select', options: [['porcentaje', 'Porcentaje'], ['fijo', 'Monto fijo en pesos']] },
      { name: 'valor', label: (f) => (f.tipo === 'fijo' ? 'Monto' : 'Porcentaje'), type: 'number', required: true },
      { name: 'minimo', label: 'Compra mínima (opcional)', type: 'number' },
      ...fechas,
      { name: 'activa', label: 'Cupón activo', type: 'check' },
    ],
    resumen: (c) => [c.codigo, [c.tipo === 'fijo' ? `${pesos(c.valor)} off` : `${c.valor}% off`, c.minimo > 0 && `desde ${pesos(c.minimo)}`, periodo(c)].filter(Boolean).join(' · ')],
  },
  secciones: {
    label: 'Secciones', singular: 'sección', activo: 'visible', ordenable: true,
    aviso: 'Los videos de esta sección no se borran, pero dejan de mostrarse. Si solo querés sacarla por un tiempo, usá Ocultar.',
    vacio: { tipo: 'texto', titulo: '', texto: '', imagen: '', boton_texto: '', boton_link: '', visible: 1, en_menu: 1 },
    campos: [
      { name: 'tipo', label: 'Tipo', type: 'select', options: TIPOS_SECCION },
      { name: 'titulo', label: 'Título', required: true },
      { name: 'texto', label: 'Texto', type: 'textarea', rows: 5, si: (f) => f.tipo !== 'noticias' },
      { name: 'imagen', label: 'Imagen', type: 'image', si: (f) => ['texto', 'podcast'].includes(f.tipo) },
      { name: 'boton_texto', label: 'Texto del botón (opcional)', si: (f) => f.tipo === 'texto' },
      { name: 'boton_link', label: 'Link del botón', placeholder: 'https://…', si: (f) => f.tipo === 'texto' },
      { name: 'en_menu', label: 'Mostrar en el menú', type: 'check' },
      { name: 'visible', label: 'Mostrar en la página', type: 'check' },
    ],
    resumen: (s) => [s.titulo, TIPOS_SECCION.find(([t]) => t === s.tipo)[1]],
    thumb: (s) => s.imagen,
  },
  videos: {
    label: 'Videos', singular: 'video', activo: 'visible',
    vacio: (r) => ({ titulo: '', youtube_id: '', descripcion: '', seccion_id: r.secciones.find((s) => s.tipo === 'videos')?.id ?? '', visible: 1 }),
    campos: [
      { name: 'youtube_id', label: 'Link de YouTube', required: true, placeholder: 'https://www.youtube.com/watch?v=…' },
      { name: 'titulo', label: 'Título', required: true },
      { name: 'seccion_id', label: 'Sección', type: 'select', options: (r) => [['', 'Sin sección (no se muestra)'], ...r.secciones.filter((s) => ['videos', 'podcast'].includes(s.tipo)).map((s) => [s.id, s.titulo])] },
      { name: 'descripcion', label: 'Descripción', type: 'textarea' },
      { name: 'visible', label: 'Mostrar en la página', type: 'check' },
    ],
    resumen: (v, r) => [v.titulo, nombreDe(r.secciones, v.seccion_id)?.titulo || 'Sin sección: no se muestra'],
    thumb: (v) => ytThumb(v.youtube_id),
    aFormulario: (v) => ({ ...v, youtube_id: `https://www.youtube.com/watch?v=${v.youtube_id}` }),
  },
  noticias: {
    label: 'Noticias', singular: 'noticia',
    vacio: () => ({ titulo: '', resumen: '', cuerpo: '', imagen: '', fecha: hoyArgentina() }),
    campos: [
      { name: 'titulo', label: 'Título', required: true },
      { name: 'fecha', label: 'Fecha', type: 'date', required: true },
      { name: 'resumen', label: 'Resumen (se ve en la tarjeta)', type: 'textarea', rows: 2 },
      { name: 'cuerpo', label: 'Texto completo (separá párrafos con una línea en blanco)', type: 'textarea', rows: 8 },
      { name: 'imagen', label: 'Imagen', type: 'image' },
    ],
    resumen: (n) => [n.titulo, formatearFecha(n.fecha)],
    thumb: (n) => n.imagen,
  },
};

export default function Admin() {
  const [estado, setEstado] = useState(!DEMO && getToken() ? 'verificando' : 'login');

  useEffect(() => {
    if (estado !== 'verificando') return;
    api.sesion()
      .then(() => setEstado('ok'))
      .catch(() => { setToken(null); setEstado('login'); });
  }, [estado]);

  if (DEMO) return <div className="admin admin--center"><p>El panel funciona en el servidor del sitio, no en esta versión. <a href="/">Volver</a></p></div>;
  if (estado === 'verificando') return <div className="admin admin--center"><p>Verificando sesión…</p></div>;
  if (estado === 'login') return <Login onOk={() => setEstado('ok')} />;
  return <Panel onLogout={() => { setToken(null); setEstado('login'); }} />;
}

function InputPassword(props) {
  const [ver, setVer] = useState(false);
  return (
    <div className="pass">
      <input {...props} type={ver ? 'text' : 'password'} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
      <button type="button" onClick={() => setVer(!ver)} aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
          <circle cx="12" cy="12" r="3" />
          {ver && <path d="M4 4l16 16" />}
        </svg>
      </button>
    </div>
  );
}

function Login({ onOk }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setEnviando(true);
    setError('');
    try {
      const { token } = await api.login(password);
      setToken(token);
      onOk();
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="admin admin--center admin--sky">
      <form className="login" onSubmit={submit}>
        <p className="login__logo">JOFER</p>
        <h1>Panel de contenido</h1>
        <div className="field">
          <span>Contraseña</span>
          <InputPassword aria-label="Contraseña" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" autoFocus required />
        </div>
        {error && <p className="form-error">{error}</p>}
        <button className="btn btn--dark" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
        <a href="/" className="login__back">← Volver a la landing</a>
      </form>
    </div>
  );
}

function Panel({ onLogout }) {
  const [tab, setTab] = useState('productos');

  return (
    <div className="admin">
      <header className="admin__bar">
        <a href="/" className="admin__logo">JOFER <small>panel</small></a>
        <nav className="admin__tabs">
          {Object.entries(RECURSOS).map(([key, r]) => (
            <button key={key} className={tab === key ? 'is-active' : ''} onClick={() => setTab(key)}>{r.label}</button>
          ))}
          <button className={tab === 'ajustes' ? 'is-active' : ''} onClick={() => setTab('ajustes')}>Ajustes</button>
        </nav>
        <div className="admin__actions">
          <a href="/" target="_blank" rel="noreferrer">Ver landing ↗</a>
          <button onClick={onLogout}>Salir</button>
        </div>
      </header>
      {tab === 'ajustes'
        ? <Ajustes onAuthError={onLogout} />
        : <Recurso key={tab} recurso={tab} cfg={RECURSOS[tab]} onAuthError={onLogout} />}
    </div>
  );
}

function Ajustes({ onAuthError }) {
  const [whatsapp, setWhatsapp] = useState('');
  const [msg, setMsg] = useState(null);
  const fallo = (e) => (e.status === 401 ? onAuthError() : setMsg({ error: e.message }));
  useEffect(() => { api.list('ajustes').then((a) => setWhatsapp(a.whatsapp || '')).catch(fallo); }, []);

  const guardar = async (e) => {
    e.preventDefault();
    try {
      const a = await api.guardarAjustes({ whatsapp });
      setWhatsapp(a.whatsapp);
      setMsg({ ok: 'Cambios guardados' });
    } catch (err) { fallo(err); }
  };

  return (
    <div className="admin__body">
      <form className="admin__form" onSubmit={guardar}>
        <h2>Ajustes</h2>
        <label className="field">
          <span>WhatsApp que recibe los pedidos</span>
          <input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} inputMode="tel" placeholder="5491122334455" />
          <small className="field__ayuda">Con código de país: 549 + área + número. Si queda vacío, los pedidos van a Instagram.</small>
        </label>
        {msg?.error && <p className="form-error">{msg.error}</p>}
        <div className="admin__formbtns"><button className="btn btn--dark">Guardar cambios</button></div>
        {msg?.ok && <p className="form-ok">{msg.ok}</p>}
      </form>
      <CambiarPassword onAuthError={onAuthError} />
    </div>
  );
}

function CambiarPassword({ onAuthError }) {
  const vacio = { actual: '', nueva: '', repetir: '' };
  const [f, setF] = useState(vacio);
  const [msg, setMsg] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const campo = (name, label, autoComplete) => (
    <div className="field">
      <span>{label}</span>
      <InputPassword aria-label={label} value={f[name]} onChange={(e) => setF({ ...f, [name]: e.target.value })} autoComplete={autoComplete} minLength={name === 'actual' ? undefined : 10} required />
    </div>
  );

  const guardar = async (e) => {
    e.preventDefault();
    if (f.nueva !== f.repetir) return setMsg({ error: 'Las contraseñas nuevas no coinciden' });
    setGuardando(true);
    try {
      const { token } = await api.cambiarPassword({ actual: f.actual, nueva: f.nueva });
      setToken(token);
      setF(vacio);
      setMsg({ ok: 'Contraseña cambiada. Se cerraron las sesiones en otros dispositivos.' });
    } catch (err) {
      if (err.status === 401) return onAuthError();
      setMsg({ error: err.message });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form className="admin__form" onSubmit={guardar}>
      <h2>Cambiar contraseña</h2>
      {campo('actual', 'Contraseña actual', 'current-password')}
      {campo('nueva', 'Contraseña nueva (10 caracteres o más)', 'new-password')}
      {campo('repetir', 'Repetir contraseña nueva', 'new-password')}
      {msg?.error && <p className="form-error" role="alert">{msg.error}</p>}
      <div className="admin__formbtns"><button className="btn btn--dark" disabled={guardando}>{guardando ? 'Guardando…' : 'Cambiar contraseña'}</button></div>
      {msg?.ok && <p className="form-ok" role="status">{msg.ok}</p>}
    </form>
  );
}

const RELACIONES = ['categorias', 'productos', 'secciones'];

function Recurso({ recurso, cfg, onAuthError }) {
  const [rel, setRel] = useState({ categorias: [], productos: [], secciones: [] });
  const nuevo = (r = rel) => (typeof cfg.vacio === 'function' ? cfg.vacio(r) : { ...cfg.vacio });
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(() => nuevo());
  const [editandoId, setEditandoId] = useState(null);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [guardando, setGuardando] = useState(false);

  const manejarError = (err) => {
    if (err.status === 401) return onAuthError();
    setError(err.message);
  };

  const cargar = async () => {
    try {
      const [lista, ...rels] = await Promise.all([recurso, ...RELACIONES].map((r) => api.list(r)));
      const r = Object.fromEntries(RELACIONES.map((n, i) => [n, rels[i]]));
      setItems(lista);
      setRel(r);
      return r;
    } catch (err) { manejarError(err); }
  };
  useEffect(() => { cargar().then((r) => r && typeof cfg.vacio === 'function' && setForm(nuevo(r))); }, []);

  const reset = () => { setForm(nuevo()); setEditandoId(null); setError(''); };

  const editar = (item) => {
    setForm(cfg.aFormulario ? cfg.aFormulario(item) : { ...item });
    setEditandoId(item.id);
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const guardar = async (e) => {
    e.preventDefault();
    setGuardando(true);
    setError('');
    try {
      const crudos = Object.fromEntries(cfg.campos.map((c) => [c.name, form[c.name] ?? '']));
      const datos = cfg.antes ? cfg.antes(crudos) : crudos;
      if (editandoId) await api.update(recurso, editandoId, datos);
      else await api.create(recurso, datos);
      setAviso(editandoId ? 'Cambios guardados' : 'Guardado');
      setTimeout(() => setAviso(''), 2500);
      reset();
      cargar();
    } catch (err) {
      manejarError(err);
    } finally {
      setGuardando(false);
    }
  };

  const accion = async (fn) => {
    setError('');
    try { await fn(); await cargar(); } catch (err) { manejarError(err); }
  };

  const borrar = (item) => {
    if (!confirm(`¿Borrar "${cfg.resumen(item, rel)[0]}"? No se puede deshacer.${cfg.aviso ? `\n\n${cfg.aviso}` : ''}`)) return;
    accion(async () => {
      await api.remove(recurso, item.id);
      if (editandoId === item.id) reset();
    });
  };

  const alternar = (item) => accion(async () => {
    const valor = item[cfg.activo] ? 0 : 1;
    await api.update(recurso, item.id, { [cfg.activo]: valor });
    if (editandoId === item.id) set(cfg.activo, valor);
  });

  const mover = (i, d) => accion(() => {
    const ids = items.map((x) => x.id);
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    return api.ordenarSecciones(ids);
  });

  const set = (name, value) => setForm((f) => ({ ...f, [name]: value }));
  const previewYt = recurso === 'videos' && extraerId(form.youtube_id);
  const textoActivo = cfg.activo === 'visible' ? ['Ocultar', 'Mostrar', 'Oculto'] : ['Pausar', 'Activar', 'Pausado'];

  return (
    <div className="admin__body">
      <form className="admin__form" onSubmit={guardar}>
        <h2>{editandoId ? 'Editar' : 'Agregar'} {cfg.singular}</h2>
        {cfg.campos.filter((c) => !c.si || c.si(form)).map((c) => (
          <Campo
            key={c.name}
            c={{
              ...c,
              label: typeof c.label === 'function' ? c.label(form) : c.label,
              options: typeof c.options === 'function' ? c.options(rel) : c.options,
            }}
            value={form[c.name] ?? ''}
            onChange={(v) => set(c.name, v)}
            onError={manejarError}
          />
        ))}
        {previewYt && (
          <div className="admin__ytpreview">
            <img src={ytThumb(previewYt)} alt="Vista previa del video" />
          </div>
        )}
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="admin__formbtns">
          <button className="btn btn--dark" disabled={guardando}>
            {guardando ? 'Guardando…' : editandoId ? 'Guardar cambios' : 'Agregar'}
          </button>
          {editandoId && <button type="button" className="btn btn--outline" onClick={reset}>Cancelar</button>}
        </div>
        {aviso && <p className="form-ok">{aviso}</p>}
      </form>

      <section className="admin__list">
        <h2>{cfg.label} <small>{items.length}</small></h2>
        {!items.length && <p className="empty">Todavía no hay {cfg.label.toLowerCase()}.</p>}
        <ul>
          {items.map((item, i) => {
            const [titulo, sub] = cfg.resumen(item, rel);
            const thumb = cfg.thumb?.(item);
            const apagado = cfg.activo && !item[cfg.activo];
            const vencida = cfg.activo === 'activa' && !apagado && !vigente(item);
            return (
              <li key={item.id} className={`${editandoId === item.id ? 'is-editing' : ''} ${apagado || vencida ? 'is-off' : ''}`}>
                <div className="admin__thumb">{thumb ? <img src={thumb} alt="" /> : null}</div>
                <div className="admin__info">
                  <strong>{titulo}</strong>
                  <span>{[apagado && textoActivo[2], vencida && 'Fuera de fecha', sub].filter(Boolean).join(' · ')}</span>
                </div>
                <div className="admin__btns">
                  {cfg.ordenable && (
                    <>
                      <button onClick={() => mover(i, -1)} disabled={i === 0} aria-label={`Subir ${titulo}`}>↑</button>
                      <button onClick={() => mover(i, 1)} disabled={i === items.length - 1} aria-label={`Bajar ${titulo}`}>↓</button>
                    </>
                  )}
                  {cfg.activo && <button onClick={() => alternar(item)}>{apagado ? textoActivo[1] : textoActivo[0]}</button>}
                  <button onClick={() => editar(item)}>Editar</button>
                  <button className="danger" onClick={() => borrar(item)}>Borrar</button>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

function Campo({ c, value, onChange, onError }) {
  const [subiendo, setSubiendo] = useState(false);

  if (c.type === 'image') {
    const subir = async (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      setSubiendo(true);
      try {
        const { url } = await api.upload(file);
        onChange(url);
      } catch (err) {
        onError(err);
      } finally {
        setSubiendo(false);
      }
    };
    return (
      <div className="field">
        <span>{c.label}</span>
        <div className="uploader">
          {value ? <img src={value} alt="" /> : <div className="uploader__empty">Sin imagen</div>}
          <div className="uploader__btns">
            <label className="btn btn--outline btn--sm">
              {subiendo ? 'Subiendo…' : value ? 'Cambiar' : 'Subir imagen'}
              <input type="file" accept="image/*" onChange={subir} hidden disabled={subiendo} />
            </label>
            {value && <button type="button" className="btn btn--outline btn--sm" onClick={() => onChange('')}>Quitar</button>}
          </div>
        </div>
      </div>
    );
  }

  if (c.type === 'check') {
    return (
      <label className="field--check">
        <input type="checkbox" checked={!!Number(value)} onChange={(e) => onChange(e.target.checked ? 1 : 0)} />
        <span>{c.label}</span>
      </label>
    );
  }

  if (c.type === 'multi') {
    const elegidos = Array.isArray(value) ? value : [];
    return (
      <div className="field" role="group" aria-label={c.label}>
        <span>{c.label}</span>
        <div className="opciones">
          {c.options.map(([id, l]) => (
            <label key={id}>
              <input type="checkbox" checked={elegidos.includes(id)} onChange={(e) => onChange(e.target.checked ? [...elegidos, id] : elegidos.filter((x) => x !== id))} />
              {l}
            </label>
          ))}
        </div>
      </div>
    );
  }

  const props = {
    value,
    onChange: (e) => onChange(e.target.value),
    required: c.required,
    placeholder: c.placeholder,
  };

  return (
    <label className="field">
      <span>{c.label}{c.required && ' *'}</span>
      {c.type === 'textarea' ? (
        <textarea rows={c.rows || 3} {...props} />
      ) : c.type === 'select' ? (
        <select {...props}>{c.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      ) : (
        <input type={c.type === 'number' ? 'text' : c.type || 'text'} {...(c.type === 'number' && { inputMode: 'decimal', autoComplete: 'off' })} {...props} />
      )}
      {c.name === 'precio' && leerEntero(value) > 0 && <small className="field__ayuda">Se va a mostrar: <strong>{pesos(leerEntero(value))}</strong></small>}
      {c.ayuda && <small className="field__ayuda">{c.ayuda}</small>}
    </label>
  );
}

function extraerId(url = '') {
  const s = String(url).trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = s.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : null;
}
