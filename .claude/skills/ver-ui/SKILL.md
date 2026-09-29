---
name: ver-ui
description: Abre y verifica rutas profundas de ArtTracker en el navegador integrado con estado real, HMR, capturas y consola. Usar siempre que haya que observar, iterar o validar una vista de proyectos, cronograma, calendario, equipo, bitácora, carga o Puerto.
---

# Ver UI

1. Cargar `browser:control-in-app-browser` y reutilizar el servidor existente
   antes de iniciar otro. La URL de desarrollo habitual es
   `http://localhost:5199/`. Con `?demo` carga la cartera ficticia (nunca los
   datos reales); `?demo=reunion` es la misma con una reunión de estatus
   reciente, para ver «Lo conversado» y los periodos que cuentan desde ella.
   Para QA ordinario no ejecutar `npm run app`, `npm run app:dev`,
   `npm run dev:app`, `ArtTracker-dev.command` ni una copia empaquetada: la
   validación visual se hace en el navegador y no debe abrir procesos de
   Electron.
2. Trabajar en una pestaña de QA separada de la pestaña del usuario. Navegar por
   hash directamente cuando la ruta sea conocida, por ejemplo:
   `#/proyectos/p-epc/cronograma`.
3. Esperar HMR o recargar, confirmar el encabezado/ruta y examinar texto,
   controles, dimensiones y scroll. Capturar evidencia solo cuando ayude a
   comparar o diagnosticar.
4. Revisar errores y advertencias de consola después de la interacción.
5. Para acciones mutantes, preferir abrir el flujo y cancelarlo antes de la
   confirmación. No crear, borrar o reprogramar datos reales solo para probar la
   interfaz.
6. Si se levantó un servidor exclusivamente para la prueba, cerrarlo al
   terminar; no matar procesos que ya pertenecían al usuario.
7. Abrir Electron únicamente cuando la solicitud requiera validar el ciclo de
   vida o una integración de escritorio. Antes de lanzarlo, inspeccionar si ya
   existe una instancia de ArtTracker/Electron y reutilizarla; al terminar, cerrar
   solo la instancia iniciada para esa prueba.

Verificar explícitamente en cronograma: top bar, ventana de fechas, scroll
horizontal, macros/micros, detalle antes de edición y ausencia de superposición.
En calendario: siete días, inspector, edición explícita y estados vacíos. En
matrices: legibilidad, scroll y conservación del contexto de proyecto.
