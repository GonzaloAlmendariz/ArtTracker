import { PULSO_CANONICAL_DATA } from './pulso-reference.generated.js';

// Única puerta de entrada a los datos operativos provenientes de referencias.
// La copia evita que consumidores o pruebas muten el artefacto generado.
export function pulsoReferenceData() {
  return structuredClone(PULSO_CANONICAL_DATA);
}

export function pulsoReferenceManifest() {
  return structuredClone(PULSO_CANONICAL_DATA.fuentes);
}
