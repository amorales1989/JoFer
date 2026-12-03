export default function Texto({ seccion }) {
  const externo = /^https?:/.test(seccion.boton_link);
  return (
    <section id={seccion.ancla} className="texto">
      <div className={`wrap ${seccion.imagen ? 'texto__grid' : ''}`}>
        <div>
          <h2 className="section-title">{seccion.titulo}</h2>
          {seccion.texto && seccion.texto.split(/\n{2,}/).map((p, i) => <p key={i} className="texto__p">{p}</p>)}
          {seccion.boton_texto && seccion.boton_link && (
            <a className="btn btn--dark" href={seccion.boton_link} {...(externo && { target: '_blank', rel: 'noopener noreferrer' })}>{seccion.boton_texto}</a>
          )}
        </div>
        {seccion.imagen && <img src={seccion.imagen} alt="" loading="lazy" />}
      </div>
    </section>
  );
}
