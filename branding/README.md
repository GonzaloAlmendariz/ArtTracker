# branding/ — identidad ArtTracker

Identidad **ArtTracker v1.2.0 frozen** ·
hash `sha256:b90b0d7d02a1e7b89e0e270f8a8f8b0bcb471fea797b71a0083f94434e0a3366`.
Gate humano aprobado el 2026-07-18; los derivados se recompilan desde esta
fuente canónica.

## Índice por audiencia

**Si diseñas** →
[direccion-creativa.md](direccion-creativa.md) (dirección de marca) ·
[harmony-contract.md](harmony-contract.md) (geometría compositiva vinculante) ·
[manual-identidad.html](manual-identidad.html) (manual interactivo humano; se
actualiza cuando cambian normas) ·
[logo/contact-sheet.html](logo/contact-sheet.html) (suite de marca).

**Si desarrollas** →
[identity/tokens.css](identity/tokens.css) (tokens generados; la app los
espeja en `app/src/app/tokens.css`) ·
[identity/identity-reference.md](identity/identity-reference.md) (referencia
compilada) · patrones maestros del ecosistema en
`~/.claude/skills/build-branded-react-app/references/master-patterns.md` ·
convenciones Astryx en `app/.claude/CLAUDE.md`.

**Si gestionas** →
[identity.json](identity.json) (manifiesto canónico: brief, decisiones d1–d19,
gobernanza, excepciones) · [programa-identidad.md](programa-identidad.md)
(evidencia del programa 2026-07-16) · [plan-evolucion.md](plan-evolucion.md)
(handoff ejecutable).

## Mapa

```text
branding/
├── README.md               ← este índice
├── direccion-creativa.md   ← EL CONTRATO (gemelo humano de identity.json)
├── manual-identidad.html   ← manual interactivo (espejo del Artifact)
├── identity.json           ← manifiesto FROZEN (v1.2.0, decisiones d1–d19)
├── harmony-contract.md     ← contrato de grid, spacing y composición
├── compile-identity.mjs    ← compilador determinista (v1.2.1)
├── validate-identity.mjs   ← validador de contrastes específico de ArtTracker
├── identity/               ← derivados compilados + generation-manifest.json
│   └── brand/              ← SVG que consume la app (espejo en app/public/brand)
├── logo/                   ← 10 SVG de producción + contact-sheet.html
├── tokens/                 ← espejo generado para piezas externas (PDF, embeds)
├── programa-identidad.md   ← evidencia del programa (gates, QA, auditoría)
└── plan-evolucion.md       ← HANDOFF ejecutable
```

## Reglas de oro

1. `identity.json` es la única fuente canónica; todo lo demás se deriva o lo
   espeja. Nada generado se edita a mano.
2. Recompilar: `node branding/compile-identity.mjs` (doble corrida debe ser
   byte-idéntica). Validar primero con el validador canónico de App Identity OS
   y luego con `node branding/validate-identity.mjs branding/identity.json`
   para los contrastes específicos de ArtTracker.
3. Cambios de significado reabren el freeze (versión, hash, aprobación humana).
4. Astryx entra tematizado bajo ArtTracker (D6); los patrones-firma no se
   sustituyen.
