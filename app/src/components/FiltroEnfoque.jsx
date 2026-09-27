// Filtro de enfoque (F5): «Todo / Mi equipo / Yo» y, donde aplica, «Solo
// aprobados». El estado vive en la URL de cada vista (`alcance`, `aprobados`),
// así que cada vista recuerda el suyo y se puede compartir o recargar.
import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ALCANCES_ENFOQUE, ALCANCE_ENFOQUE_LABEL, AVISO_SIN_PERFIL, alcanceEfectivo, miPerfil, normalizarAlcance,
} from '../lib/enfoque.js';
import { AppViewSwitcher } from './ui.jsx';
import './filtro-enfoque.css';

export function useEnfoqueEnUrl() {
  const [sp, setSp] = useSearchParams();
  const cambiar = useCallback((clave, valor) => {
    setSp((actual) => {
      const siguiente = new URLSearchParams(actual);
      if (valor == null || valor === '') siguiente.delete(clave);
      else siguiente.set(clave, valor);
      return siguiente;
    }, { replace: true });
  }, [setSp]);
  return {
    alcance: normalizarAlcance(sp.get('alcance')),
    soloAprobados: sp.get('aprobados') === '1',
    setAlcance: (valor) => cambiar('alcance', valor === 'todo' ? null : valor),
    setSoloAprobados: (valor) => cambiar('aprobados', valor ? '1' : null),
    // Ambos en una sola actualización: dos cambios seguidos a la URL se pisan.
    limpiar: () => setSp((actual) => {
      const siguiente = new URLSearchParams(actual);
      siguiente.delete('alcance');
      siguiente.delete('aprobados');
      return siguiente;
    }, { replace: true }),
  };
}

export default function FiltroEnfoque({
  data, alcance, onAlcance, soloAprobados = false, onSoloAprobados = null, className = '',
}) {
  const perfil = useMemo(() => miPerfil(data), [data]);
  const efectivo = alcanceEfectivo(data, alcance, perfil);
  const sinPerfil = !perfil.disponible.yo && !perfil.disponible['mi-equipo'];
  const ayuda = {
    todo: 'Todo lo de la cartera',
    'mi-equipo': perfil.grupo
      ? `Lo que tiene como responsable a alguien de ${perfil.grupo.nombre}${perfil.yo ? ' o a ti' : ''}`
      : 'Lo que te tiene como responsable',
    yo: perfil.yo ? `Lo que tiene a ${perfil.yo.nombre} como responsable` : AVISO_SIN_PERFIL,
  };
  const opciones = ALCANCES_ENFOQUE.map((id) => ({
    id,
    label: ALCANCE_ENFOQUE_LABEL[id],
    disabled: !perfil.disponible[id],
    title: perfil.disponible[id] ? ayuda[id] : AVISO_SIN_PERFIL,
  }));
  return (
    <span className={`filtro-enfoque ${className}`.trim()} role="group" aria-label="Enfoque">
      <span className="filtro-enfoque-alcance" title={sinPerfil ? AVISO_SIN_PERFIL : undefined}>
        <AppViewSwitcher
          value={efectivo}
          onChange={onAlcance}
          options={opciones}
          label={sinPerfil ? `De quién mostrar. ${AVISO_SIN_PERFIL}` : 'De quién mostrar'}
        />
      </span>
      {onSoloAprobados && (
        <label className={`filtro-enfoque-aprobados ${soloAprobados ? 'is-active' : ''}`.trim()}
          title="Solo proyectos con fecha de aprobación">
          <input type="checkbox" checked={soloAprobados} onChange={(event) => onSoloAprobados(event.target.checked)} />
          Solo aprobados
        </label>
      )}
    </span>
  );
}
