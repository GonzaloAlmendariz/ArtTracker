---
name: datos-reales
description: Lee o cambia los datos de la app en uso (planes, fechas, entregas, notas) con la clave de agente. Usar solo cuando el dueño pida cambiar o revisar algo de sus proyectos reales; para probar la interfaz se usa la demo.
---

# Cambiar datos reales

El equipo ve cada cambio al momento, y algunos mandan un aviso o un correo.

1. **Lee antes de escribir.** `GET /api/v1/proyectos/{id}` da el plan con sus ids. Las rutas y
   las operaciones están en `docs/tecnico/api.md`.
2. **Copia.** Guarda la respuesta en `/mnt/project-files/respaldos/`, con fecha y proyecto.
   Nunca dentro del repositorio.
3. **Vista previa.** Con `?vista_previa=1` la operación responde sin guardar. Enséñale qué
   queda distinto: antes y ahora, con fechas y personas. Si él ya dictó el cambio exacto,
   basta con aplicarlo.
4. **Avisos.** No notifiques al equipo ni escribas en el chat salvo que lo pida. Si una
   operación avisa sola, díselo antes de usarla.
5. **Aplica en orden.** Para adelantar una micro que depende de otra: primero la macro, luego
   las micros, y al final se acorta la macro. Varios cambios van juntos en `POST /lote`, que
   guarda todo o nada.
6. **Comprueba** leyendo otra vez, y resume en una línea qué cambió.

La clave está en `ARTTRACKER_CLAVE_AGENTE`. No se escribe en el chat, en un archivo ni en un
commit, y tampoco se imprime en la terminal.

Lo que sale al cliente lo envía el dueño, y las macros y micros las cierra él.
