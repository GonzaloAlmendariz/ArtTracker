---
name: verify
description: Comprueba un cambio de ArtTracker antes del commit, con las pruebas de lo que cambió y la pantalla en Mac, iPad e iPhone, en Chrome y en el motor de Safari, en una sola lámina. Usar también para ver la app, para reproducir una captura del dueño y para mostrar el antes y el después.
---

# Comprobar un cambio

1. **El código.** Las pruebas de lo que tocaste, una vez. Antes del PR, y solo entonces,
   `herramientas/comprobar.sh` completo: tarda cerca de un minuto.
2. **La pantalla,** si el cambio se ve:

```bash
cd app && npm run ver -- /panorama/hoy
```

Compila la demo, la abre en los tres tamaños y en los dos motores, y deja las capturas y
una lámina en `/tmp/arttracker-ver/`. Tarda medio minuto con una pantalla.

| Para | Agrega |
| --- | --- |
| Poner al lado lo publicado | `--comparar` (o `--comparar <commit>`) |
| Un solo tamaño | `--en iphone` (`mac`, `ipad`, `iphone`, separados por coma) |
| Tema oscuro | `--tema dark` |
| Lo que ve el equipo | `--demo equipo` |
| Una reunión reciente | `--demo reunion` |
| Abrir un menú o un diálogo antes de la captura | `--pulsar "Nuevo evento"` |

Si dice que falta el motor de Safari:
`apt-get update && apt-get install -y --no-install-recommends webkit2gtk-driver xvfb`.

## Qué mirar

Abre la lámina con `Read`. Que el comando salga bien solo dice que la pantalla abrió, que
no se desborda a lo ancho y que no hubo errores. Lo demás se ve:

1. Compara las dos columnas. Si Safari difiere de Chrome, el fallo es real: filas
   encimadas, un bloque estirado, algo pegado que no se pinta.
2. En iPad e iPhone, busca textos cortados, botones encima de un dato y huecos grandes.
3. Lee los textos con las reglas de `AGENTS.md`: palabras simples, nada repetido, sin ceros.
4. Lo que cambió, ábrelo y ciérralo una vez.

El teclado del iPhone, las zonas seguras y el desenfoque solo se comprueban en su
teléfono. Si el cambio depende de eso, dile qué abrir y qué mirar.
