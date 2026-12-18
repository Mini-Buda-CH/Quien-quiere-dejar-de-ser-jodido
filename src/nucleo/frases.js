// Frases del conductor. El juego rota entre las de cada momento.
var FRASES = {
  bienvenida: [
    'Pásenle, a ver quién deja de ser pobre.',
    'Llegó la hora de averiguar quién aquí sí tiene dos neuronas.',
    'Siéntense, pinches muertos de hambre, que esto va a doler.',
    'Quién diría que esta bola de buenos para nada iba a jugar por dinero.',
  ],
  acierto: [
    'Eso, no te me achicopales.',
    'Mira nada más, la ciega también da con el hueso.',
    'Bien, cabrón, no se te vaya a subir.',
    'Le atinaste, pero no te creas la divina garza.',
  ],
  fallo: [
    'Adiós dinero, gracias a ti.',
    'Qué pendejada acabas de contestar.',
    'Le pusiste cara de inteligente y todo para esta chingadera.',
    'Ni al tanteo le das, qué pinche talento.',
  ],
  tiempo: [
    'Ni pedo, se acabó el tiempo.',
    'Te quedaste dormido como el guardia de un banco.',
    'El reloj corrió y tú pensando en la nada.',
    'Tanta jeta y ni contestar a tiempo sabes.',
  ],
  eliminados: [
    'Los demás, a la banqueta.',
    'Se van a su casa a llorarle a su mamá.',
    'Fuera, bola de arrimados, déjennos a los que sí servimos.',
    'Chao, perdedores, el bote no se lo llevan ustedes.',
  ],
  todosSalvados: [
    'Todos se salvaron, qué aburrido.',
    'Nadie acertó, así que nadie se muere. Pinches inútiles parejos.',
    'Cero aciertos, cero eliminados, cero dignidad. Otra vez.',
    'Qué bola de ineptos, se les perdona por pura lástima.',
  ],
  aLaSilla: [
    'A la silla, valiente.',
    'Quedaste solito, ahora sí a sudar en la silla.',
    'Sobreviviste a los demás, a ver si no te cagas aquí.',
    'Siéntate, que de aquí sólo sales rico o llorando.',
  ],
  retiro: [
    'Te retiras con lo que traes, cobarde.',
    'Te rajaste, pero con lana. Qué gallina tan práctica.',
    'Más vale pájaro en mano, ¿verdad, miedoso?',
    'Te fuiste a lo seguro, ya no te hagas el valiente.',
  ],
  millon: [
    'Un millón, ya no eres pobre.',
    'Ahora sí, a presumirle a todos tus parientes, hijo de tu madre.',
    'Se pudo, cabrón, millonario y todo. Que no se te suba.',
    'Dejaste de ser pobre, felicidades, ahora a no gastarlo en pendejadas.',
  ],
  pierdeSilla: [
    'Te vas con lo que alcanzaste.',
    'Era tu momento y la regaste, qué chinga.',
    'Le fallaste en la silla, ahora te llevas migajas.',
    'Qué lástima, tan cerca y tan pendejo.',
  ],
  desempate: [
    'Empate, a desempatar.',
    'Dos hocicones empatados, a ver quién es más rápido.',
    'Nadie gana todavía, así que a sacar los dedos a volar.',
    'Se les acabaron las preguntas y no los pleitos, a desempatar.',
  ],
  ganadorBote: [
    'El bote es tuyo.',
    'Te llevas todo el bote, ojalá no lo gastes en cheves.',
    'Ganaste y los demás se quedaron viendo, qué rico.',
    'Todo el dinero para ti, no te lo bebas de una vez.',
  ],
};
if (typeof module !== 'undefined' && module.exports) module.exports = FRASES;
