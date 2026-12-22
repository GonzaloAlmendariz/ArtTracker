# Lectura de notas: cómo se evalúa

La app lee lo que se escribe en Notas y propone cambios en el plan
(`app/src/lib/notas-plan/`). Son reglas, sin IA ni red. Para saber qué tan bien
lee, se compara con lo que entendería una persona del equipo.

```bash
cd app
npm run evaluar:notas                  # todo
npm run evaluar:notas -- reserva       # solo las notas que no se usan para corregir
npm run evaluar:notas -- dev --ver     # las que se leen mal, para corregir
npm run evaluar:notas -- --notas otras.jsonl --planes otra-cartera.js
```

## Qué se mide

- **Completas y bien**: la nota se leyó entera y sin errores.
- **A medias**: faltó algo; lo que falta queda como texto y el plan no cambia.
- **Moverían algo no dicho**: al guardar, el plan quedaría distinto de lo que dice
  la nota. Es el error que importa.

Y por dimensión: si se da cuenta, qué actividad es, qué pasó, para cuándo, quién,
en qué otro proyecto y si inventa algo.

## Las notas de prueba

`pruebas/notas-de-evaluacion.jsonl` tiene 172 notas de dos estudios inventados, en
16 situaciones (atrasos, encargos, dudas, correcciones, nada que cambiar…) y 6 formas
de escribir (rápida, viñetas, corta, cuidada, dictada, coloquial). Las escribió
alguien que no conocía las reglas. Un conjunto mayor, de 480 notas y seis planes,
queda fuera del repositorio porque se parece a planes reales.

La mitad `dev` se mira para corregir. La `reserva` no se mira: dice cómo le irá con
una nota nueva. Si se corrige con ella, hay que escribir otra.

## Resultado del 22 dic 2026 (480 notas)

| | Antes | Después de corregir | Un modelo de lenguaje pequeño |
|---|---|---|---|
| Notas vistas al corregir: completas y bien | 39 % | 85 % | |
| Notas nuevas: completas y bien | 34 % | 44 % | 94 % |
| Notas nuevas: moverían algo no dicho | 22 % | 17 % | 3 % |

Corregir regla por regla arregla lo visto y ayuda poco con lo nuevo. Cuando las
reglas y el modelo coinciden en qué cambia (128 de 233 notas), ninguna movió algo
que no se dijo. Sumar un modelo es decisión del dueño (C13 en
`docs/producto/decisiones.md`).
