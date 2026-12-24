# Servicio del reporte diario del equipo

Es una página web pequeña. Cada persona del equipo abre su propio enlace desde
el celular o la computadora, marca los proyectos en los que trabajó y cuenta
cómo le fue en cada tarea. ArtTracker publica las tareas del día y trae los
reportes a **Gestión del área › Reporte del día**.

Vive en Cloudflare, con una cuenta gratuita. Funciona aunque tu Mac esté
apagada: el equipo puede enviar su reporte en cualquier momento.

## Qué guarda

- Las tareas del día de cada persona, con los nombres de los proyectos activos.
- Lo que cada persona envía. Los reportes se borran solos a los 180 días.

Nadie puede ver los reportes sin la clave del servicio. Cada enlace personal
solo deja ver y llenar el reporte de su dueño.

## Instalar (una sola vez, unos 15 minutos)

Necesitas Node.js, que ya usas para ArtTracker. En la Terminal:

1. Crea una cuenta gratuita en <https://dash.cloudflare.com/sign-up>.
2. Entra a esta carpeta e inicia sesión:

   ```bash
   cd servicios/reporte-equipo
   npx wrangler login
   ```

3. Crea el lugar donde se guardan los reportes:

   ```bash
   npx wrangler kv namespace create REPORTES
   ```

   Copia el `id` que aparece y pégalo en `wrangler.toml`, en lugar de
   `PEGA_AQUI_EL_ID_DEL_KV`.

4. Elige una clave larga (por ejemplo, con `openssl rand -hex 24`) y guárdala:

   ```bash
   npx wrangler secret put CLAVE_DUENO
   ```

   Anótala: la pedirá ArtTracker.

5. Publica el servicio:

   ```bash
   npx wrangler deploy
   ```

   Al terminar muestra una dirección como
   `https://arttracker-reporte.tu-cuenta.workers.dev`.

6. En ArtTracker, abre **Gestión del área › Reporte del día › Reporte del equipo**,
   pega la dirección y la clave, y toca **Conectar**. Enciende **Pedir el
   reporte diario al equipo**, marca quién trabaja los sábados y envía a cada
   persona su mensaje con **Copiar mensaje**.

## El aviso de la hora límite

A la hora del aviso del Reporte del día (5:40 p. m. al estrenarlo), ArtTracker
trae los reportes y te avisa en la Mac quién envió y quién no. Solo funciona
con ArtTracker abierto.

### Aviso también en el celular (opcional)

Para recibirlo en el celular aunque la Mac esté apagada, por ejemplo el
sábado:

1. Instala la app gratuita **ntfy** en tu celular.
2. Suscríbete a un tema con un nombre difícil de adivinar, por ejemplo
   `arttracker-` seguido de letras al azar.
3. Guarda la dirección del tema en el servicio:

   ```bash
   npx wrangler secret put AVISO_NTFY
   ```

   y escribe `https://ntfy.sh/el-nombre-de-tu-tema`.

El servicio revisa cada 10 minutos entre las 4 y las 7 p. m. de lunes a
sábado, y avisa una sola vez por día, después de la hora límite.

## Probar sin Cloudflare

```bash
cd servicios/reporte-equipo
npm run local
```

Levanta el servicio en `http://localhost:8790` con la clave
`clave-local-de-prueba`; guarda lo publicado en `.local-kv.json`. `npm test` corre
las pruebas.
