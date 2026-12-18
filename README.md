# ¿Quién dejará de ser pobre?

Juego de fiesta de 15 preguntas de opción múltiple en el que todo el grupo juega a la vez.
Rondas de muerte súbita con un bote común, y el último que queda pasa a la silla
a decidir si arriesga o se retira.

Hay tres pantallas: el panel del conductor, la pantalla de público para el proyector
y el celular de cada jugador. Los celulares se conectan por P2P.

## Propósito

Jugar en grupo un concurso de preguntas con pirámide de premios, comodines y retiro,
sin instalar nada y sin servidor propio.
Sólo hace falta una compu, un proyector o pantalla y los celulares.

## Tecnologías

- HTML, CSS y JavaScript sin frameworks ni compilación.
- [PeerJS](https://peerjs.com/) para la conexión P2P con WebRTC.
- [SheetJS](https://sheetjs.com/) para leer la hoja de preguntas en Excel.
- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) para el QR de la sala.
- Web Audio para los sonidos.
- Publicación con GitHub Pages, sin GitHub Actions.

## Estructura

```
index.html            panel del conductor
tablero.html          pantalla de público
jugador.html          celular del jugador
src/
  nucleo/             reglas, lectura de preguntas y frases
  red/                conexión P2P
  panel/              lógica y estilos del panel
  tablero/            lógica, sonidos y estilos de la pantalla de público
  jugador/            lógica y estilos del celular
  comun/              estilos compartidos
assets/               fuentes e imágenes
vendor/               librerías de terceros
docs/                 requerimientos
```

## Licencia

Código del juego bajo la licencia del archivo `LICENSE`.
