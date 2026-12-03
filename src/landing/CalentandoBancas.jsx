import YouTube from './YouTube.jsx';

// Episodios en orden cronológico: el más viejo primero, los nuevos se suman al final
const cronologico = (a, b) => `${a.creado_en}|${String(a.id).padStart(9, '0')}`.localeCompare(`${b.creado_en}|${String(b.id).padStart(9, '0')}`);

export default function CalentandoBancas({ seccion, videos, cargando }) {
  const palabras = seccion.titulo.split(' ');
  const ultima = palabras.pop();
  const inicio = palabras.join(' ');
  const episodios = [...videos].sort(cronologico);
  return (
    <section id={seccion.ancla} className="cb">
      <div className="wrap">
        <div className={`cb__intro ${seccion.imagen ? '' : 'cb__intro--sola'}`}>
          {seccion.imagen && <img className="cb__logo" src={seccion.imagen} alt={seccion.titulo} loading="lazy" />}
          <div>
            {seccion.ancla === 'calentando-bancas' && <p className="cb__eyebrow">Asado y podcast</p>}
            <h2 className="cb__title">{inicio} <span>{ultima}</span></h2>
            {seccion.texto && <p className="cb__text">{seccion.texto}</p>}
          </div>
        </div>

        {episodios.length ? (
          <div className="cb__grid">
            {episodios.map((v) => (
              <article key={v.id} className="cb__card">
                <YouTube id={v.youtube_id} titulo={v.titulo} />
                <h3>{v.titulo}</h3>
                {v.descripcion && <p>{v.descripcion}</p>}
              </article>
            ))}
          </div>
        ) : (
          <p className="empty empty--cb">{cargando ? 'Cargando…' : 'Los episodios se vienen pronto.'}</p>
        )}
      </div>
    </section>
  );
}
