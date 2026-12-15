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
import { Component, Fragment } from 'react';
import { EmptyState } from './ui.jsx';
import { IconAlerta } from '../lib/icons.js';
import { esErrorDeCargaDeModulo } from '../lib/version-app.js';
import './limite-de-seccion.css';

const recargarPagina = () => globalThis.location?.reload?.();

export default class LimiteDeSeccion extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null, intento: 0, seccion: props.seccion };
    this.reintentar = this.reintentar.bind(this);
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  // Otra sección: se olvida el error (la nueva puede abrir bien).
  static getDerivedStateFromProps(props, state) {
    if (props.seccion === state.seccion) return null;
    return { seccion: props.seccion, error: null };
  }

  componentDidCatch(error, info) {
    console.error(`La sección «${this.props.seccion ?? 'actual'}» no se pudo abrir:`, error, info?.componentStack ?? '');
  }

  reintentar() {
    if (esErrorDeCargaDeModulo(this.state.error)) {
      (this.props.alRecargar ?? recargarPagina)();
      return;
    }
    this.setState((s) => ({ error: null, intento: s.intento + 1 }));
  }

  render() {
    const { error, intento } = this.state;
    if (!error) return <Fragment key={intento}>{this.props.children}</Fragment>;
    const deCarga = esErrorDeCargaDeModulo(error);
    return (
      <div className="seccion-con-error" role="alert">
        <div className="panel seccion-con-error-tarjeta">
          <EmptyState
            variant="compact"
            Icon={IconAlerta}
            title="Esta sección no se pudo abrir"
            description={deCarga
              ? 'No llegó a cargarse; quizá hay una versión nueva de ArtTracker. Tus datos no se tocaron. Vuelve a intentar para recargar la página, o elige otra sección.'
              : 'Algo falló al mostrarla. Tus datos no se tocaron. Vuelve a intentar o elige otra sección en el menú.'}
            actions={<button type="button" className="btn-cta" onClick={this.reintentar}>Volver a intentar</button>}
          />
        </div>
      </div>
    );
  }
}
