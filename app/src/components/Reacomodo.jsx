import { Component } from 'react';
import { plegar } from '../lib/pliegue.js';
import { medirPiezas, movimientoReducido, reacomodar } from '../lib/reacomodo.js';

// Va suelto junto a una lista y no dibuja nada: cuando cambia `clave` (qué
// filas hay y en qué orden), las piezas de `raiz` se deslizan a su nuevo
// lugar. `raiz` es una referencia o un selector. Es una clase porque getSnapshotBeforeUpdate es la única ocasión que
// da React de medir justo antes de que la pantalla cambie. Si lo que cambia es
// `pliegue` (qué está contraído), lo que se guarda se recoge bajo su título.
const elementoDe = (raiz) => (typeof raiz === 'string' ? document.querySelector(raiz) : raiz.current);

export default class Reacomodo extends Component {
  getSnapshotBeforeUpdate(previas) {
    if ((previas.clave === this.props.clave && previas.pliegue === this.props.pliegue) || movimientoReducido()) return null;
    return medirPiezas(elementoDe(this.props.raiz), this.props.piezas);
  }

  componentDidUpdate(previas, _estado, antes) {
    if (antes) (previas.pliegue === this.props.pliegue ? reacomodar : plegar)(elementoDe(this.props.raiz), this.props.piezas, antes);
  }

  render() { return null; }
}
