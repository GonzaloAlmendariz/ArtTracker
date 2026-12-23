// Límite de error de una sección: si la sección activa falla al cargar su
// código o al dibujarse, en vez de dejar la pantalla en blanco muestra un aviso
// tranquilo con «Volver a intentar». Va dentro de <main>: la navegación, la
// barra superior y la inferior siguen a mano para ir a otra sección.
//
// - Se reinicia solo al cambiar de sección (prop `seccion`), sin remontar la
//   sección cuando no hubo error.
// - «Volver a intentar» remonta la sección. Si lo que falló fue descargar su
//   código (suele pasar tras publicar una versión nueva), recarga la página:
//   React.lazy recuerda el fallo y remontar no volvería a pedirlo.
// - Si el error no dice nada de descargas pero el servidor ya publicó otra
//   versión (pestaña abierta durante una publicación), recarga sola una vez:
//   las piezas de dos versiones mezcladas fallan de formas variadas.
import { Component, Fragment } from 'react';
import { EmptyState } from './ui.jsx';
import { IconAlerta } from '../lib/icons.js';
import { esErrorDeCargaDeModulo, hayVersionNueva } from '../lib/version-app.js';
import './limite-de-seccion.css';

const recargarPagina = () => globalThis.location?.reload?.();

// Una sola recarga automática por minuto: si la versión nueva también falla,
// se queda el aviso con «Volver a intentar» en vez de recargar en bucle.
const CLAVE_RECARGA = 'arttracker-recarga-por-version';
function recargaAutomaticaPermitida(ahora = Date.now()) {
  try {
    const previa = Number(globalThis.sessionStorage?.getItem(CLAVE_RECARGA) ?? 0);
    if (ahora - previa < 60_000) return false;
    globalThis.sessionStorage?.setItem(CLAVE_RECARGA, String(ahora));
    return true;
  } catch {
    return false;
  }
}

export default class LimiteDeSeccion extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null, intento: 0, seccion: props.seccion, versionNueva: false };
    this.reintentar = this.reintentar.bind(this);
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  // Otra sección: se olvida el error (la nueva puede abrir bien).
  static getDerivedStateFromProps(props, state) {
    if (props.seccion === state.seccion) return null;
    return { seccion: props.seccion, error: null, versionNueva: false };
  }

  componentDidCatch(error, info) {
    console.error(`La sección "${this.props.seccion ?? 'actual'}" no se pudo abrir:`, error, info?.componentStack ?? '');
    if (esErrorDeCargaDeModulo(error)) return;
    const comprobar = this.props.comprobarVersion ?? hayVersionNueva;
    void comprobar().then((nueva) => {
      if (!nueva || this.state.error !== error) return;
      this.setState({ versionNueva: true });
      if (recargaAutomaticaPermitida()) (this.props.alRecargar ?? recargarPagina)();
    });
  }

  reintentar() {
    if (this.state.versionNueva || esErrorDeCargaDeModulo(this.state.error)) {
      (this.props.alRecargar ?? recargarPagina)();
      return;
    }
    this.setState((s) => ({ error: null, intento: s.intento + 1 }));
  }

  render() {
    const { error, intento } = this.state;
    if (!error) return <Fragment key={intento}>{this.props.children}</Fragment>;
    const deCarga = this.state.versionNueva || esErrorDeCargaDeModulo(error);
    return (
      <div className="seccion-con-error" role="alert">
        <div className="panel seccion-con-error-tarjeta">
          <EmptyState
            variant="compact"
            Icon={IconAlerta}
            title="Esta sección no se pudo abrir"
            description={deCarga
              ? 'No se pudo cargar. Es posible que haya una versión nueva de ArtTracker. Tus datos no se tocaron. Vuelve a intentar para recargar la página, o elige otra sección.'
              : 'Algo falló al mostrarla. Tus datos no se tocaron. Vuelve a intentar o elige otra sección en el menú.'}
            actions={<button type="button" className="btn-cta" onClick={this.reintentar}>Volver a intentar</button>}
          />
        </div>
      </div>
    );
  }
}
