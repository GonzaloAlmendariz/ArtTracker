// Lo que propone el verbo al cumplir un compromiso (plan de notas, 29 sep):
// un aviso con la acción siguiente («Marcar «Campo» como hecha», «Esperar la
// respuesta», «Anotar la decisión»). Nada se aplica sin el clic, y lo aplicado
// deja su «Deshacer».
import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import { useStore } from '../lib/store.jsx';
import { hoyISO } from '../lib/domain.js';
import { DURACION_AVISO } from '../lib/avisos.js';
import { efectoAlCumplir } from '../lib/efectos-de-verbo.js';
import { cambioDeshacible } from '../lib/deshacer.js';
import { FormularioEntrada } from '../modules/bitacora/FormularioEntrada.jsx';

export function useEfectoAlCumplir() {
  const { data, mutate } = useStore();
  const toast = useToast();
  const [decision, setDecision] = useState(null);

  // Devuelve true si hubo algo que ofrecer (y ya se mostró el aviso).
  const ofrecer = (compromiso) => {
    const efecto = efectoAlCumplir(compromiso, data, { hoy: hoyISO() });
    if (!efecto) return false;
    let cerrar = null;
    cerrar = toast({
      body: `Compromiso cumplido. Siguiente paso: ${efecto.etiqueta.charAt(0).toLocaleLowerCase('es')}${efecto.etiqueta.slice(1)}.`,
      uniqueID: 'efecto-al-cumplir',
      autoHideDuration: DURACION_AVISO,
      endContent: (
        <Button label={efecto.etiqueta} variant="ghost" size="sm" onClick={() => {
          cerrar?.();
          if (efecto.tipo === 'decision') {
            setDecision({ proyectoId: compromiso.proyectoId, texto: efecto.texto });
            return;
          }
          // Deshacer revierte solo lo que este paso tocó (actividades, entregables
          // del proyecto o la nota), sin pisar lo que haya cambiado después.
          const cambio = cambioDeshacible(efecto.aplicar, { colecciones: ['bitacora', 'macros', 'micros', 'proyectos'] });
          mutate(cambio.aplicar);
          let cerrarHecho = null;
          cerrarHecho = toast({
            body: `${efecto.etiqueta}: listo.`,
            uniqueID: 'efecto-al-cumplir',
            autoHideDuration: DURACION_AVISO,
            endContent: <Button label="Deshacer" variant="ghost" size="sm" onClick={() => { mutate(cambio.deshacer); cerrarHecho?.(); }} />,
          });
        }} />
      ),
    });
    return true;
  };

  const dialogo = decision ? (
    <FormularioEntrada
      data={data}
      mutate={mutate}
      proyectoInicial={decision.proyectoId}
      tipoInicial="decision"
      textoInicial={decision.texto}
      onCerrar={() => setDecision(null)}
    />
  ) : null;

  return { ofrecer, dialogo };
}
