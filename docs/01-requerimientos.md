# 01. Requerimientos

## Objetivo

Un juego de fiesta inspirado en el formato de concurso de 15 preguntas de opción múltiple,
adaptado para que juegue todo el grupo a la vez.
Nombre, textos y diseño son propios. No se usan el nombre, el logo ni la música del programa.

## Pantallas

| Pantalla            | Archivo        | Quién la usa                |
| ------------------- | -------------- | --------------------------- |
| Panel del conductor | `index.html`   | El conductor, en su compu   |
| Pantalla de público | `tablero.html` | El público, en el proyector |
| Celular del jugador | `jugador.html` | Cada jugador, en su celular |

## Decisiones de la entrevista

- Se juega en fiestas y reuniones.
- Tono sarcástico y con groserías, como El rival más pendejo. Las frases van en `src/nucleo/frases.js`.
- El diseño sigue la guía tipo Discord (`DESIGN.md` del usuario), la misma de El rival más pendejo.
- El logo del usuario es su **firma de creador**: va chiquito en una esquina de las tres pantallas y como favicon.
  El título principal es el nombre del juego en texto.
- De 2 a 10 jugadores. Un celular es un solo jugador y nadie entra a media partida.
- Los celulares se conectan por P2P con PeerJS. Se entra con QR o con un código de 4 letras.
- Cada jugador contesta en su celular y el panel califica solo.
- El conductor puede jugar o no. Hay un interruptor en el panel.
  Si juega, entra con su celular como uno más y el panel oculta la respuesta correcta.
- La partida se guarda sola y los celulares se reconectan solos.
- El código de sala sólo cambia con el botón **Sala nueva**.
- Se publica con GitHub Pages, sin GitHub Actions.
- Este repo es privado. Dentro va un `.zip` con todo lo necesario para montar el repo público.
- Al terminar las pantallas se audita el diseño con las skills ui-ux-pro-max, impeccable, taste-skill y hallmark.
- Código con una variable, propiedad o sentencia por línea. Comentarios cortos y sencillos, sólo donde hacen falta.

## Reglas

La partida tiene tres fases: mente más rápida, rondas de muerte súbita y la silla.

### Pirámide

| Escalón |      Valor |
| ------: | ---------: |
|       1 |     $1,000 |
|       2 |     $2,000 |
|       3 |     $3,000 |
|       4 |     $5,000 |
|    5 🔒 |    $10,000 |
|       6 |    $20,000 |
|       7 |    $30,000 |
|       8 |    $50,000 |
|       9 |    $80,000 |
|   10 🔒 |   $150,000 |
|      11 |   $200,000 |
|      12 |   $300,000 |
|      13 |   $400,000 |
|      14 |   $500,000 |
|      15 | $1,000,000 |

Los escalones 5 y 10 son seguros.

### Fase 1. Mente más rápida

- Todos contestan a la vez en su celular una pregunta de ordenar 4 elementos.
- Define el orden de turnos de toda la partida.
- Primero van los que acertaron, del más rápido al más lento. Después los que fallaron, en orden al azar.

### Fase 2. Rondas de muerte súbita

- La ronda 1 vale el escalón 1, la ronda 2 el escalón 2, y así hasta la 15.
- En cada ronda, por turnos, cada jugador vivo recibe una pregunta distinta del nivel de esa ronda.
- El jugador elige A, B, C o D en su celular y confirma con "¿Es tu respuesta final?".
- Cada turno tiene 30 segundos. El reloj se pausa mientras corre un comodín.
- Si se acaba el tiempo, cuenta como fallo.
- Si acierta, sigue vivo y el valor del escalón se suma al **bote común**.
- Si falla, queda eliminado. Sigue jugando como público.
- Si fallan todos los vivos de una ronda, se salvan todos y la ronda se repite con preguntas nuevas.
- En las rondas no hay retiro.
- Cuando queda un solo jugador, pasa a la silla.
- Si después de la ronda 15 siguen vivos dos o más, juegan mente más rápida entre ellos.
  Gana el más rápido que acierte y se lleva el bote, sin silla.
  Si nadie acierta o hay empate exacto, se repite con otra pregunta.

### Comodines

- Cada jugador tiene los tres desde la ronda 1. Cada uno se usa una vez por partida.
- Se pueden usar varios en la misma pregunta. Un comodín usado no se recupera.
- **50:50:** quita dos respuestas incorrectas al azar.
- **Ayuda del público:** votan todos los demás desde su celular, vivos y eliminados, durante 15 segundos.
  Los porcentajes salen en el proyector y en el celular del jugador.
  Los vivos pueden mentir para eliminarlo. Es parte del juego.
- **Llamada a un amigo:** el jugador elige a cualquier otro jugador.
  A esa persona le llega la pregunta al celular y tiene 30 segundos para marcar una letra.
  La respuesta sólo la ve quien llamó. También puede mentir.

### Fase 3. La silla

- El último sobreviviente sigue solo desde el escalón siguiente a la ronda en que quedó solo.
- Conserva los comodines que no haya usado.
- Si quedó solo en la ronda 15, gana el bote directo.
- En la silla no hay reloj. Después de la respuesta final, el conductor da **Revelar**.
- El bote está asegurado: pase lo que pase, es suyo.
- El dinero de la silla se cuenta como en la tele: vale el último escalón acertado, no la suma.
- Las rondas cuentan como escalones subidos, así que un seguro alcanzado en las rondas ya cuenta.

| Situación     | Se lleva                                       |
| ------------- | ---------------------------------------------- |
| Acierta la 15 | Bote + $1,000,000                              |
| Se retira     | Bote + valor del último escalón acertado       |
| Falla         | Bote + último seguro alcanzado, o sólo el bote |

- Al retirarse, el celular le pregunta qué letra habría elegido y se revela si habría acertado.

**Ejemplo.** El bote es $200,000 y el jugador quedó solo en la ronda 7. En la silla acierta la 8, la 9 y la 10.

- Se retira en la 11: $200,000 + $150,000 = $350,000.
- Falla la 11: $200,000 + $150,000 del seguro de la 10 = $350,000.
- Si hubiera fallado la 9: $200,000 + $10,000 del seguro de la 5 = $210,000.

## Hoja de preguntas

- Archivo `.xlsx` con dos hojas.
- Hoja **Preguntas**, con encabezados `Pregunta`, `A`, `B`, `C`, `D`, `Correcta`, `Nivel` y `Categoría`.
  - `Correcta` es la letra A, B, C o D.
  - `Nivel` es `Fácil` (escalones 1 a 5), `Media` (6 a 10) o `Difícil` (11 a 15).
  - La categoría es opcional.
- Hoja **Orden**, con encabezados `Pregunta`, `1`, `2`, `3` y `4`.
  Los elementos van en el orden correcto y el juego los baraja.
- Las preguntas salen al azar y sin repetirse.
- Si se acaban las de un nivel, se vuelven a barajar y el panel avisa.
- Las filas con errores se reportan con su número de fila y no se cargan.
- El botón **Descargar plantilla** baja el formato con ejemplos.
