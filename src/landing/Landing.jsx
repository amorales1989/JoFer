import { useEffect, useState } from 'react';
import { api } from '../api.js';
import Videos from './Videos.jsx';
import CalentandoBancas from './CalentandoBancas.jsx';
import Tienda from './Tienda.jsx';
import Noticias from './Noticias.jsx';
import Texto from './Texto.jsx';
import Carrito from './Carrito.jsx';
import { useCarrito } from './carrito.js';
import Footer from './Footer.jsx';
import MiniPlayer from './MiniPlayer.jsx';

const EP = [
  ['Hijo Pródigo', 'p8O-6OxmE3w'],
  ['Esas Canciones', 'vDdQh7wpBfQ'],
  ['Sediento de Ti', 'ivHxVwIGa0w'],
  ['Esperanza Infinita', 'yVM2s-71WZU'],
  ['Alma Perdida', 'U9dfUYujiws'],
  ['Gracia Sublime Es (Bonus Track)', '8lfaEywK-K4'],
];
const TRACKS = EP.map(([t]) => t);

const REDES = [
  ['https://www.youtube.com/@JoFer.', 'YouTube'],
  ['https://www.instagram.com/jofer.jf/', 'Instagram'],
];

const VACIO = { secciones: [], categorias: [], productos: [], videos: [], noticias: [], promos: [], ajustes: {} };

function useDatos() {
  const [datos, setDatos] = useState({ ...VACIO, cargando: true });
  useEffect(() => {
    api.sitio()
      .then((s) => setDatos({ ...VACIO, ...s, cargando: false }))
      .catch(() => setDatos((d) => ({ ...d, cargando: false })));
  }, []);
  return datos;
}

export default function Landing() {
  const { secciones, categorias, productos, videos, noticias, promos, ajustes, cargando } = useDatos();
  const carrito = useCarrito();
  const links = secciones.filter((s) => s.en_menu).map((s) => [`#${s.ancla}`, s.titulo]);
  const podcast = secciones.find((s) => s.tipo === 'podcast');
  const hayVideos = secciones.find((s) => s.tipo === 'videos');
  const [menu, setMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [enCurso, setEnCurso] = useState(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Con el menú abierto no se scrollea la página de fondo
  useEffect(() => {
    document.body.style.overflow = menu ? 'hidden' : '';
  }, [menu]);

  return (
    <>
      <header className={`nav ${scrolled ? 'nav--solid' : ''} ${menu ? 'nav--open' : ''}`}>
        <a href="#top" className="nav__logo" onClick={() => setMenu(false)}>JOFER</a>
        <button className="nav__toggle" onClick={() => setMenu(!menu)} aria-label="Menú" aria-expanded={menu}>
          <span /><span />
        </button>
        <nav className="nav__links">
          {links.map(([href, label]) => (
            <a key={href} href={href} onClick={() => setMenu(false)}>{label}</a>
          ))}
        </nav>
      </header>

      <main id="top">
        <section className="hero">
          <div className="hero__bg" aria-hidden="true">
            <span className="blob blob--1" />
            <span className="blob blob--2" />
            <span className="blob blob--3" />
            <span className="blob blob--4" />
            <span className="hero__sky" />
            <span className="hero__grain" />
          </div>

          <div className="wrap hero__grid">
            <div className="hero__text">
              <p className="eyebrow">Nuevo EP · Ya disponible</p>
              <h1 className="hero__title">Vínculos</h1>
              <p className="hero__lead">
                El primer EP de <strong>JoFer</strong>. Seis canciones sobre los vínculos que nos sostienen.
              </p>
              <div className="hero__ctas">
                <a href="#vinculos" className="btn btn--light">▶ Escuchar el EP</a>
                {podcast && <a href={`#${podcast.ancla}`} className="btn btn--ghost">{podcast.titulo}</a>}
              </div>
            </div>

            <figure className="hero__cover">
              <img src="/img/jofer-hero.jpg" alt="Portada JoFer · Vínculos" />
              <figcaption>
                <span>JOFER</span>
                <span>Vínculos · EP · 2026</span>
              </figcaption>
            </figure>
          </div>

          <div className="hero__marquee" aria-hidden="true">
            <div className="hero__track">
              {[...TRACKS, ...TRACKS].map((t, i) => <span key={i}>{t}</span>)}
            </div>
          </div>
        </section>

        <section id="vinculos" className="vinculos">
          <div className="wrap vinculos__grid">
            <div>
              <p className="eyebrow eyebrow--coral">Nuestro primer EP</p>
              <h2 className="vinculos__statement">
                Seis canciones sobre los vínculos que nos sostienen: con Dios, con la familia y con los amigos.
              </h2>
              <p className="vinculos__text">
                JoFer es un dúo musical nacido de una amistad: compañeros de banco desde los 6 años en la escuelita
                bíblica, hoy llevamos un mensaje de fe, esperanza y amor fuera de las estructuras tradicionales.
              </p>
            </div>
            <div>
              <figure className="vinculos__fig">
                <img src="/img/vinculos-banner.jpg" alt="Arte del EP Vínculos" loading="lazy" />
              </figure>
              <ol className="tracklist">
                {EP.map(([t, id], i) => {
                  const sonando = enCurso?.id === id;
                  return (
                    <li key={id}>
                      <button
                        className={`tracklist__btn${sonando ? ' is-playing' : ''}`}
                        onClick={() => setEnCurso(sonando ? null : { id, titulo: t })}
                        aria-label={sonando ? `Detener ${t}` : `Escuchar ${t}`}
                      >
                        <span>{String(i + 1).padStart(2, '0')}</span>
                        <strong>{t}</strong>
                        <i className="tracklist__play" aria-hidden="true">
                          {sonando ? (
                            <svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor" /></svg>
                          ) : (
                            <svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></svg>
                          )}
                        </i>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
          <ul className="paleta" aria-hidden="true">
            {['#FBFAF1', '#F1DEE6', '#FCA65E', '#FF7983', '#041282', '#080808'].map((c) => (
              <li key={c} style={{ background: c }} />
            ))}
          </ul>
        </section>

        {secciones.map((s) => {
          const propios = videos.filter((v) => v.seccion_id === s.id);
          if (s.tipo === 'videos') return <Videos key={s.id} seccion={s} videos={propios} cargando={cargando} />;
          if (s.tipo === 'podcast') return <CalentandoBancas key={s.id} seccion={s} videos={propios} cargando={cargando} />;
          if (s.tipo === 'tienda') return <Tienda key={s.id} seccion={s} {...{ productos, categorias, promos, carrito, cargando }} />;
          if (s.tipo === 'noticias') return <Noticias key={s.id} seccion={s} noticias={noticias} cargando={cargando} />;
          return <Texto key={s.id} seccion={s} />;
        })}
      </main>

      <Footer links={links} tracks={TRACKS} anclaTracks={hayVideos ? `#${hayVideos.ancla}` : '#vinculos'} redes={REDES} />
      {secciones.some((s) => s.tipo === 'tienda') && !enCurso && (
        <Carrito {...{ carrito, productos, promos, cargando }} whatsapp={ajustes.whatsapp} />
      )}
      {enCurso && <MiniPlayer {...enCurso} onClose={() => setEnCurso(null)} />}
    </>
  );
}
