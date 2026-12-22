import { Component } from 'react';
import { medirPiezas, movimientoReducido, reacomodar } from '../lib/reacomodo.js';

// Va suelto junto a una lista y no dibuja nada: cuando cambia `clave` (qué
// filas hay y en qué orden), las piezas de `raiz` se deslizan a su nuevo
// lugar. `raiz` es una referencia o un selector. Es una clase porque getSnapshotBeforeUpdate es la única ocasión que
// da React de medir justo antes de que la pantalla cambie.
const elementoDe = (raiz) => (typeof raiz === 'string' ? document.querySelector(raiz) : raiz.current);

export default class Reacomodo extends Component {
  getSnapshotBeforeUpdate(previas) {
    if (previas.clave === this.props.clave || movimientoReducido()) return null;
    return medirPiezas(elementoDe(this.props.raiz), this.props.piezas);
  }

  componentDidUpdate(_previas, _estado, antes) {
    if (antes) reacomodar(elementoDe(this.props.raiz), this.props.piezas, antes);
  }

  render() { return null; }
}
