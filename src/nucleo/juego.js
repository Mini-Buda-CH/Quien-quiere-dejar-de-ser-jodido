// Reglas del juego. No usa la página, así también corre en las pruebas.
(function (raiz) {
  const MIN_JUG = 2;
  const MAX_JUG = 10;
  const MAX_NOMBRE = 20;
  const T_TURNO = 30000;
  const T_PUBLICO = 15000;
  const T_LLAMADA = 30000;
  const T_REVELAR = 2500;

  const P = typeof module !== 'undefined' && module.exports ? require('./preguntas.js') : raiz.P;
  const FRASES =
    typeof module !== 'undefined' && module.exports ? require('./frases.js') : raiz.FRASES;
  const frase = (tipo, n) => {
    const l = FRASES[tipo] || [''];
    return l[Math.abs(n | 0) % l.length];
  };

  function nuevaSala(codigo) {
    return {
      codigo,
      fase: 'sala',
      conductorJuega: false,
      siguienteId: 0,
      jugadores: [],
      mazos: {},
      avisos: [],
      orden: null,
      turnos: [],
      ronda: 0,
      cola: [],
      aciertos: [],
      fallos: [],
      bote: 0,
      turno: null,
      comodin: null,
      silla: null,
      resultado: null,
      evento: null,
    };
  }

  const jug = (s, id) => s.jugadores.find(j => j.id === id);
  const vivos = s => s.jugadores.filter(j => j.vivo);

  // Agrega un jugador o lo recupera por su token
  function agregarJugador(s, nombreCrudo, token) {
    if (token) {
      const ya = s.jugadores.find(j => j.token === token);
      if (ya) return { jugador: ya };
    }
    const n = String(nombreCrudo == null ? '' : nombreCrudo)
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, MAX_NOMBRE)
      .trim();
    if (s.fase !== 'sala') return { error: 'La partida ya empezó' };
    if (!n) return { error: 'Escribe tu nombre' };
    if (s.jugadores.length >= MAX_JUG) return { error: 'La sala está llena' };
    if (s.jugadores.some(j => j.nombre.toLowerCase() === n.toLowerCase()))
      return { error: 'Ese nombre ya está tomado' };
    // El id nunca se reutiliza, aunque se quite a alguien
    s.siguienteId = (s.siguienteId || 0) + 1;
    const jugador = {
      id: s.siguienteId,
      nombre: n,
      token: token || null,
      vivo: true,
      comodines: { cincuenta: false, publico: false, llamada: false },
    };
    s.jugadores.push(jugador);
    return { jugador };
  }

  function quitarJugador(s, id) {
    if (s.fase !== 'sala') return false;
    const antes = s.jugadores.length;
    s.jugadores = s.jugadores.filter(j => j.id !== id);
    return s.jugadores.length < antes;
  }

  function ponerConductorJuega(s, valor) {
    if (s.fase !== 'sala') return false;
    s.conductorJuega = !!valor;
    return true;
  }

  function iniciarOrden(s, banco, participantes, rng) {
    const pregunta = P.sacar(s, banco, 'orden', rng);
    const correcto = banco.ordenes[pregunta].elementos;
    let m = P.barajar(correcto, rng);
    // Si salió ya ordenado se rota, no se rebaraja: con un rng constante no terminaría
    if (m.every((e, i) => e === correcto[i])) m = m.slice(1).concat(m[0]);
    s.orden = { pregunta, participantes: participantes.slice(), mostrados: m, envios: {} };
  }

  function empezar(s, banco, rng) {
    if (s.fase !== 'sala') return false;
    if (s.jugadores.length < MIN_JUG || s.jugadores.length > MAX_JUG) return false;
    if (P.faltantes(banco).length) return false;
    ['Fácil', 'Media', 'Difícil', 'orden'].forEach(t => {
      if (!s.mazos[t] || !s.mazos[t].length) s.mazos[t] = P.mazoNuevo(banco, t, rng);
    });
    s.fase = 'orden';
    iniciarOrden(
      s,
      banco,
      s.jugadores.map(j => j.id),
      rng,
    );
    return true;
  }

  function enviarOrden(s, id, elementos, ms) {
    const o = s.orden;
    if (!o || (s.fase !== 'orden' && s.fase !== 'desempate')) return false;
    if (!o.participantes.includes(id) || o.envios[id]) return false;
    if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0) return false;
    if (!Array.isArray(elementos) || elementos.length !== o.mostrados.length) return false;
    const resto = o.mostrados.slice();
    for (const e of elementos) {
      const i = resto.indexOf(e);
      if (i < 0) return false;
      resto.splice(i, 1);
    }
    o.envios[id] = { elementos: elementos.slice(), ms };
    return true;
  }

  function darTurno(s, banco, id, ahora, rng, escalon) {
    s.turno = {
      id,
      pregunta: P.sacar(s, banco, P.nivelDe(escalon || s.ronda), rng),
      quitadas: [],
      fijada: null,
      resultado: null,
      finEn: escalon ? null : ahora + T_TURNO,
      restante: null,
      resueltoEn: null,
      publico: null,
      llamada: null,
    };
  }

  function iniciarRonda(s, banco, ahora, rng) {
    s.cola = s.turnos.filter(id => (jug(s, id) || {}).vivo);
    s.aciertos = [];
    s.fallos = [];
    darTurno(s, banco, s.cola.shift(), ahora, rng);
  }

  function cerrarOrden(s, banco, ahora, rng) {
    const o = s.orden;
    if (!o || (s.fase !== 'orden' && s.fase !== 'desempate')) return false;
    const bien = o.participantes
      .filter(id => {
        const e = o.envios[id];
        return e && e.elementos.join('\n') === banco.ordenes[o.pregunta].elementos.join('\n');
      })
      .sort((a, b) => o.envios[a].ms - o.envios[b].ms);
    if (s.fase === 'orden') {
      const resto = P.barajar(
        o.participantes.filter(id => !bien.includes(id)),
        rng,
      );
      s.turnos = bien.concat(resto);
      s.fase = 'rondas';
      s.ronda = 1;
      iniciarRonda(s, banco, ahora, rng);
      return true;
    }
    if (bien.length && (bien.length === 1 || o.envios[bien[0]].ms !== o.envios[bien[1]].ms)) {
      s.fase = 'fin';
      s.resultado = {
        ganador: bien[0],
        premio: s.bote,
        retirado: false,
        habria: null,
        habriaBien: null,
      };
      evento(s, 'ganadorBote', ahora);
      return true;
    }
    iniciarOrden(s, banco, o.participantes, rng);
    return true;
  }

  const evento = (s, tipo, ahora, ids) =>
    (s.evento = ids ? { tipo, en: ahora, ids } : { tipo, en: ahora });

  const enTurno = s => s.fase === 'rondas' && s.turno;

  function restanteMs(s, ahora) {
    if (!enTurno(s)) return null;
    const t = s.turno;
    return t.finEn == null ? t.restante : Math.max(0, t.finEn - ahora);
  }

  function pausar(s, ahora) {
    if (!enTurno(s) || s.turno.resultado || s.turno.finEn == null) return false;
    s.turno.restante = restanteMs(s, ahora);
    s.turno.finEn = null;
    return true;
  }

  function reanudar(s, ahora) {
    if (!enTurno(s) || s.turno.resultado || s.turno.finEn != null || s.comodin) return false;
    s.turno.finEn = ahora + s.turno.restante;
    s.turno.restante = null;
    return true;
  }

  // Ojo: lleva banco (la firma del plan no lo trae) porque califica al momento
  function responder(s, banco, id, letra, ahora) {
    const t = s.turno;
    if (s.fase !== 'rondas' && s.fase !== 'silla') return false;
    if (!t || t.id !== id || t.fijada != null || t.resultado || s.comodin) return false;
    if (!letraOk(letra) || t.quitadas.includes(letra)) return false;
    if (s.fase === 'rondas') {
      if (t.finEn == null || t.finEn - ahora <= 0) return false;
      const ok = banco.preguntas[t.pregunta].correcta === letra;
      t.resultado = ok ? 'bien' : 'mal';
      t.resueltoEn = ahora;
      if (ok) s.bote += P.PIRAMIDE[s.ronda - 1];
      (ok ? s.aciertos : s.fallos).push(id);
      evento(s, ok ? 'acierto' : 'fallo', ahora);
    }
    t.fijada = letra;
    return true;
  }

  function avanzar(s, banco, ahora, rng) {
    if (s.cola.length) {
      darTurno(s, banco, s.cola.shift(), ahora, rng);
      return;
    }
    if (!s.aciertos.length) {
      evento(s, 'todosSalvados', ahora);
      iniciarRonda(s, banco, ahora, rng);
      return;
    }
    s.fallos.forEach(id => (jug(s, id).vivo = false));
    if (s.fallos.length) evento(s, 'eliminados', ahora, s.fallos.slice());
    const v = vivos(s);
    if (v.length === 1 && s.ronda < 15) {
      s.fase = 'silla';
      s.silla = { escalon: s.ronda + 1, ultimo: s.ronda };
      darTurno(s, banco, v[0].id, ahora, rng, s.silla.escalon);
      evento(s, 'aLaSilla', ahora, s.fallos.slice());
    } else if (v.length === 1) {
      s.fase = 'fin';
      s.turno = null;
      s.resultado = {
        ganador: v[0].id,
        premio: s.bote,
        retirado: false,
        habria: null,
        habriaBien: null,
      };
      evento(s, 'ganadorBote', ahora, s.fallos.slice());
    } else if (s.ronda === 15) {
      s.fase = 'desempate';
      s.turno = null;
      iniciarOrden(
        s,
        banco,
        v.map(j => j.id),
        rng,
      );
      evento(s, 'desempate', ahora, s.fallos.slice());
    } else {
      s.ronda++;
      iniciarRonda(s, banco, ahora, rng);
    }
  }

  const letraOk = l => Number.isInteger(l) && l >= 0 && l <= 3;

  // Comodín usable: jugador en turno, sin respuesta, sin otro comodín abierto y sin gastar
  function puedeComodin(s, id, tipo) {
    const t = s.turno;
    const j = jug(s, id);
    if (s.fase !== 'rondas' && s.fase !== 'silla') return false;
    return !!(
      t &&
      j &&
      t.id === id &&
      t.fijada == null &&
      !t.resultado &&
      !s.comodin &&
      !j.comodines[tipo]
    );
  }

  // En rondas el reloj se detiene mientras dura el comodín; en la silla no hay reloj
  function abrirComodin(s, id, tipo, comodin, ahora) {
    const t = s.turno;
    if (s.fase === 'rondas' && t.finEn != null) {
      if (t.finEn <= ahora) return false;
      t.restante = t.finEn - ahora;
      t.finEn = null;
      comodin.pausoReloj = true;
    }
    jug(s, id).comodines[tipo] = true;
    s.comodin = comodin;
    return true;
  }

  function cerrarComodin(s, ahora) {
    const t = s.turno;
    if (s.comodin.pausoReloj && t && t.finEn == null) {
      t.finEn = ahora + t.restante;
      t.restante = null;
    }
    s.comodin = null;
  }

  function usarCincuenta(s, banco, id, rng) {
    if (!puedeComodin(s, id, 'cincuenta')) return false;
    const t = s.turno;
    const malas = P.barajar(
      [0, 1, 2, 3].filter(
        l => l !== banco.preguntas[t.pregunta].correcta && !t.quitadas.includes(l),
      ),
      rng,
    );
    if (malas.length < 2) return false;
    t.quitadas.push(malas[0], malas[1]);
    jug(s, id).comodines.cincuenta = true;
    return true;
  }

  function pedirPublico(s, id, ahora) {
    if (!puedeComodin(s, id, 'publico')) return false;
    return abrirComodin(
      s,
      id,
      'publico',
      { tipo: 'publico', votos: {}, finEn: ahora + T_PUBLICO },
      ahora,
    );
  }

  function cerrarPublico(s, ahora) {
    if (!s.comodin || s.comodin.tipo !== 'publico') return false;
    const v = Object.values(s.comodin.votos);
    const cuentas = [0, 1, 2, 3].map(l => v.filter(x => x === l).length);
    let pct = [0, 0, 0, 0];
    if (v.length) {
      // Mayor residuo: suma exactamente 100
      pct = cuentas.map(c => Math.floor((c * 100) / v.length));
      const resto = cuentas
        .map((c, i) => ({ i, r: (c * 100) % v.length }))
        .sort((a, b) => b.r - a.r || a.i - b.i);
      let k = 100 - pct.reduce((a, b) => a + b, 0);
      let n = 0;
      for (; k > 0; k--, n++) pct[resto[n].i]++;
    }
    s.turno.publico = pct;
    cerrarComodin(s, ahora);
    return true;
  }

  function votarPublico(s, id, letra, ahora) {
    const c = s.comodin;
    if (!c || c.tipo !== 'publico' || !letraOk(letra) || ahora >= c.finEn) return false;
    if (!jug(s, id) || id === s.turno.id || id in c.votos) return false;
    c.votos[id] = letra;
    if (Object.keys(c.votos).length >= s.jugadores.length - 1) cerrarPublico(s, ahora);
    return true;
  }

  function pedirLlamada(s, id, amigo, ahora) {
    if (!jug(s, amigo) || amigo === id || !puedeComodin(s, id, 'llamada')) return false;
    return abrirComodin(
      s,
      id,
      'llamada',
      { tipo: 'llamada', amigo, finEn: ahora + T_LLAMADA },
      ahora,
    );
  }

  function responderLlamada(s, amigo, letra, ahora) {
    const c = s.comodin;
    if (!c || c.tipo !== 'llamada' || c.amigo !== amigo || !letraOk(letra) || ahora >= c.finEn)
      return false;
    s.turno.llamada = { amigo, letra };
    cerrarComodin(s, ahora);
    return true;
  }

  function cerrarLlamada(s, ahora) {
    const c = s.comodin;
    if (!c || c.tipo !== 'llamada') return false;
    s.turno.llamada = { amigo: c.amigo, letra: null };
    cerrarComodin(s, ahora);
    return true;
  }

  // Valor del mayor seguro alcanzado en el escalón `ultimo`, o 0
  function seguro(ultimo) {
    const alcanzados = P.SEGUROS.filter(e => e <= ultimo);
    return alcanzados.length ? P.PIRAMIDE[Math.max(...alcanzados) - 1] : 0;
  }

  const cierraSilla = (s, premio, tipo, ahora) => {
    s.fase = 'fin';
    s.resultado = { ganador: s.turno.id, premio, retirado: false, habria: null, habriaBien: null };
    evento(s, tipo, ahora);
  };

  // El conductor da Revelar; el turno se queda para que las vistas muestren la correcta
  function revelar(s, banco, ahora, rng) {
    const t = s.turno;
    if (s.fase !== 'silla' || !t || t.fijada == null || t.resultado || s.comodin) return false;
    const ok = banco.preguntas[t.pregunta].correcta === t.fijada;
    t.resultado = ok ? 'bien' : 'mal';
    t.resueltoEn = ahora;
    if (!ok) cierraSilla(s, s.bote + seguro(s.silla.ultimo), 'pierdeSilla', ahora);
    else if (s.silla.escalon === 15) cierraSilla(s, s.bote + P.PIRAMIDE[14], 'millon', ahora);
    else {
      s.silla.ultimo = s.silla.escalon;
      evento(s, 'acierto', ahora);
    }
    return true;
  }

  function retirarse(s, id, ahora) {
    const t = s.turno;
    if (s.fase !== 'silla' || !t || t.id !== id || t.fijada != null || t.resultado || s.comodin)
      return false;
    cierraSilla(s, s.bote + P.PIRAMIDE[s.silla.ultimo - 1], 'retiro', ahora);
    s.resultado.retirado = true;
    return true;
  }

  function habriaElegido(s, banco, id, letra) {
    const r = s.resultado;
    if (
      s.fase !== 'fin' ||
      !r ||
      !r.retirado ||
      r.ganador !== id ||
      r.habria != null ||
      !letraOk(letra)
    )
      return false;
    r.habria = letra;
    r.habriaBien = banco.preguntas[s.turno.pregunta].correcta === letra;
    return true;
  }

  function tick(s, banco, ahora, rng) {
    let cambio = false;
    if (s.comodin && ahora >= s.comodin.finEn) {
      cambio = s.comodin.tipo === 'publico' ? cerrarPublico(s, ahora) : cerrarLlamada(s, ahora);
    }
    // Sin reloj en la silla: sólo avanza la pausa tras un acierto revelado
    if (s.fase === 'silla') {
      const t = s.turno;
      if (t.resultado !== 'bien' || t.resueltoEn + T_REVELAR > ahora) return cambio;
      s.silla.escalon++;
      darTurno(s, banco, t.id, ahora, rng, s.silla.escalon);
      return true;
    }
    if (!enTurno(s)) return cambio;
    const t = s.turno;
    if (!t.resultado && t.finEn != null && t.finEn <= ahora) {
      t.resultado = 'mal';
      t.resueltoEn = ahora;
      s.fallos.push(t.id);
      evento(s, 'tiempo', ahora);
      return true;
    }
    if (t.resultado && t.resueltoEn + T_REVELAR <= ahora) {
      avanzar(s, banco, ahora, rng);
      return true;
    }
    return cambio;
  }

  const nombre = (s, id) => (jug(s, id) || {}).nombre || null;

  function fraseActual(s) {
    return s.evento ? frase(s.evento.tipo, Math.floor(s.evento.en / 1000)) : frase('bienvenida', 0);
  }

  // Dinero de la silla en pesos para las dos vistas
  function dineroSilla(s) {
    const { escalon, ultimo } = s.silla;
    return {
      escalon,
      ultimo,
      siAcierta: s.bote + P.PIRAMIDE[escalon - 1],
      siRetira: s.bote + P.PIRAMIDE[ultimo - 1],
      siFalla: s.bote + seguro(ultimo),
    };
  }

  // Campos comunes; la correcta sólo existe tras la revelación
  function vistaBase(s, banco, ahora) {
    const t = s.turno;
    const r = s.resultado;
    const q = t && banco.preguntas[t.pregunta];
    const v = {
      fase: s.fase,
      enTurno: t ? nombre(s, t.id) : null,
      ronda: s.ronda,
      valor:
        s.fase === 'silla'
          ? P.PIRAMIDE[s.silla.escalon - 1]
          : s.fase === 'rondas'
            ? P.PIRAMIDE[s.ronda - 1]
            : null,
      bote: s.bote,
      restante: restanteMs(s, ahora),
      frase: fraseActual(s),
      silla: s.silla ? dineroSilla(s) : null,
      resultado: r && { ...r, ganador: nombre(s, r.ganador) },
    };
    if (t) {
      v.fijada = t.fijada;
      v.quitadas = t.quitadas.slice();
      if (t.resultado != null || (r && r.retirado && r.habria != null)) v.correcta = q.correcta;
    }
    return v;
  }

  const conPregunta = (v, s, banco) => {
    const q = banco.preguntas[s.turno.pregunta];
    v.pregunta = q.pregunta;
    v.opciones = q.opciones.slice();
    v.quitadas = s.turno.quitadas.slice();
  };

  function vistaJugador(s, banco, id, ahora) {
    const j = jug(s, id);
    if (!j) return { fase: s.fase, error: 'No estás en esta sala' };
    const v = vistaBase(s, banco, ahora);
    const t = s.turno;
    const c = s.comodin;
    const miTurno =
      !!t && t.id === id && (s.fase === 'rondas' || s.fase === 'silla' || s.fase === 'fin');
    v.yo = { nombre: j.nombre, vivo: j.vivo, comodines: { ...j.comodines } };
    v.esMiTurno = miTurno;
    v.puedeVotar = !!(c && c.tipo === 'publico' && t && t.id !== id && !(id in c.votos));
    v.esAmigo = !!(c && c.tipo === 'llamada' && c.amigo === id);
    v.jugadores = s.jugadores.map(x => ({ id: x.id, nombre: x.nombre, vivo: x.vivo }));
    if (t && (miTurno || v.puedeVotar || v.esAmigo)) conPregunta(v, s, banco);
    else delete v.quitadas;
    if (t && !miTurno && !v.puedeVotar && !v.esAmigo) delete v.fijada;
    if (miTurno && (t.publico || t.llamada)) {
      v.turno = {};
      if (t.publico) v.turno.publico = t.publico.slice();
      if (t.llamada) v.turno.llamada = { ...t.llamada };
    }
    const o = s.orden;
    if (
      o &&
      (s.fase === 'orden' || s.fase === 'desempate') &&
      o.participantes.includes(id) &&
      !o.envios[id]
    )
      v.orden = { pregunta: banco.ordenes[o.pregunta].pregunta, mostrados: o.mostrados.slice() };
    return v;
  }

  function vistaTablero(s, banco, ahora) {
    const v = vistaBase(s, banco, ahora);
    const t = s.turno;
    v.codigo = s.codigo;
    v.evento = s.evento;
    v.jugadores = s.jugadores.map(j => ({ id: j.id, nombre: j.nombre, vivo: j.vivo }));
    v.vivos = vivos(s).map(j => j.nombre);
    v.eliminados = s.jugadores.filter(j => !j.vivo).map(j => j.nombre);
    v.avisos = s.avisos.slice();
    v.piramide = {
      valores: P.PIRAMIDE,
      seguros: P.SEGUROS,
      escalonActual: s.fase === 'rondas' ? s.ronda : s.fase === 'silla' ? s.silla.escalon : null,
    };
    if (t) {
      conPregunta(v, s, banco);
      if (t.publico) v.turno = { publico: t.publico.slice() };
    }
    if (s.comodin && s.comodin.tipo === 'llamada') v.llamadaA = nombre(s, s.comodin.amigo);
    const o = s.orden;
    if (o && (s.fase === 'orden' || s.fase === 'desempate'))
      v.orden = { pregunta: banco.ordenes[o.pregunta].pregunta, mostrados: o.mostrados.slice() };
    return v;
  }

  const J = {
    MIN_JUG,
    MAX_JUG,
    MAX_NOMBRE,
    T_TURNO,
    T_PUBLICO,
    T_LLAMADA,
    T_REVELAR,
    nuevaSala,
    agregarJugador,
    quitarJugador,
    ponerConductorJuega,
    empezar,
    iniciarOrden,
    enviarOrden,
    cerrarOrden,
    iniciarRonda,
    restanteMs,
    pausar,
    reanudar,
    responder,
    seguro,
    revelar,
    retirarse,
    habriaElegido,
    usarCincuenta,
    pedirPublico,
    votarPublico,
    cerrarPublico,
    pedirLlamada,
    responderLlamada,
    cerrarLlamada,
    tick,
    fraseActual,
    vistaJugador,
    vistaTablero,
    jug,
    vivos,
    frase,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = J;
  else raiz.J = J;
})(this);
