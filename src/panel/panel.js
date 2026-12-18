// Panel del conductor
// Es la única fuente de verdad: aplica las reglas, guarda y manda a cada celular sólo lo suyo
const CLAVE = 'qdp-estado';
const CLAVE_PREG = 'qdp-preguntas';
const CLAVE_TABLERO = 'qdp-tablero';
const LETRAS = ['A', 'B', 'C', 'D'];
const $ = sel => document.querySelector(sel);
const esc = P.esc;
const dinero = P.dinero;

function leer(k) {
  try {
    return JSON.parse(localStorage.getItem(k));
  } catch {
    return null;
  }
}

const codigoNuevo = () =>
  Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]).join(
    '',
  );

let s = leer(CLAVE) || J.nuevaSala(codigoNuevo());
let banco = leer(CLAVE_PREG) || { preguntas: [], ordenes: [] };
let ultimoEnvio = 0;

const AVISO_HOJA =
  'La hoja es demasiado grande para guardarse; si recargas habrá que subirla otra vez.';

// Guardar
function guardar() {
  localStorage.setItem(CLAVE, JSON.stringify(s));
  escribirTablero();
}

function escribirTablero() {
  localStorage.setItem(CLAVE_TABLERO, JSON.stringify(J.vistaTablero(s, banco, Date.now())));
}

function guardarPreguntas() {
  try {
    localStorage.setItem(CLAVE_PREG, JSON.stringify(banco));
  } catch {
    $('#config-error').textContent = AVISO_HOJA;
  }
}

// Después de cualquier cambio: guarda, pinta y avisa a todos
function cambio() {
  guardar();
  pintar();
  difundir();
}

// Red
let intentosOcupado = 0;

const red = Red.anfitrion(s.codigo, alMensaje, (estado, detalle) => {
  if (estado === 'abierto') intentosOcupado = 0;
  if (estado === 'ocupado') {
    // Al recargar se reintenta el mismo código
    // Sólo una sala nueva y vacía cambia de código
    intentosOcupado++;
    if (s.fase === 'sala' && !s.jugadores.length && intentosOcupado > 2) {
      s.codigo = codigoNuevo();
      guardar();
      pintar();
      setTimeout(() => red.reabrir(s.codigo), 500);
    } else setTimeout(() => red.reabrir(), 3000);
  }
  pintarRed(estado, detalle);
  if (estado === 'conexiones') {
    pintar();
    difundir();
  }
});

function conectados() {
  const ids = new Set();
  red.conexiones().forEach(c => {
    if (c.jugador) ids.add(c.jugador);
  });
  return ids;
}

// Vista de un celular, con el reloj del comodín para quien vota o contesta la llamada
function vistaDe(id, ahora) {
  const v = J.vistaJugador(s, banco, id, ahora);
  const c = s.comodin;
  v.comodin = c ? c.tipo : null;
  if (c && (v.puedeVotar || v.esAmigo)) v.restante = Math.max(0, c.finEn - ahora);
  return v;
}

function difundir() {
  const ahora = Date.now();
  ultimoEnvio = ahora;
  red.conexiones().forEach(c => {
    if (c.jugador) red.enviar(c, { tipo: 'vista', v: vistaDe(c.jugador, ahora) });
  });
}

// Mensajes de los celulares
// Cada conexión queda ligada al jugador que entró por ella; nunca se usa un id del mensaje
function alMensaje(c, m) {
  if (!m || typeof m !== 'object' || typeof m.tipo !== 'string') return;
  if (m.tipo === 'unirse') {
    unirse(c, m);
    return;
  }
  const id = c.jugador;
  if (!id) return;
  const ahora = Date.now();
  const rng = Math.random;
  const acciones = {
    orden: () => J.enviarOrden(s, id, m.elementos, m.ms),
    respuesta: () => J.responder(s, banco, id, m.letra, ahora),
    comodin: () =>
      m.cual === 'cincuenta'
        ? J.usarCincuenta(s, banco, id, rng)
        : m.cual === 'publico' && J.pedirPublico(s, id, ahora),
    llamada: () => J.pedirLlamada(s, id, m.amigo, ahora),
    'voto-publico': () => J.votarPublico(s, id, m.letra, ahora),
    'respuesta-llamada': () => J.responderLlamada(s, id, m.letra, ahora),
    retiro: () => J.retirarse(s, id, ahora),
    'habria-elegido': () => J.habriaElegido(s, banco, id, m.letra),
  };
  if (!Object.hasOwn(acciones, m.tipo)) return;
  if (acciones[m.tipo]()) {
    cambio();
    return;
  }
  // Si no se aplicó, le regresa su vista para que vuelva a habilitar los botones
  red.enviar(c, { tipo: 'vista', v: vistaDe(id, ahora) });
}

function unirse(c, m) {
  // Un celular es un solo jugador y siempre trae su clave
  if (c.jugador || typeof m.token !== 'string' || !m.token) return;
  const r = J.agregarJugador(s, typeof m.nombre === 'string' ? m.nombre : '', m.token.slice(0, 64));
  if (r.error) {
    red.enviar(c, { tipo: 'error', texto: r.error });
    return;
  }
  c.jugador = r.jugador.id;
  red.enviar(c, { tipo: 'bienvenida', id: r.jugador.id });
  pintarRed('conexiones');
  cambio();
}

function pintarRed(estado, detalle) {
  const el = $('#red-estado');
  const txt = {
    abierto: 'Sala abierta',
    conexiones: 'Sala abierta',
    ocupado: 'Abriendo sala…',
    error: 'Problema de red: ' + (detalle || ''),
  };
  if (txt[estado]) el.textContent = `${txt[estado]}, ${conectados().size} conectados`;
  el.className = 'pill ' + (estado === 'error' ? 'mal' : estado === 'ocupado' ? 'espera' : 'bien');
}

// Sala
function urlJugador() {
  const u = new URL('jugador.html', location.href);
  u.search = '';
  u.searchParams.set('sala', s.codigo);
  const srv = new URLSearchParams(location.search).get('servidor');
  if (srv) u.searchParams.set('servidor', srv);
  return u.href;
}

let qrDe = '';

function pintarSala() {
  const url = urlJugador();
  $('#codigo').textContent = s.codigo;
  $('#enlace').href = url;
  $('#enlace').textContent = url;
  if (qrDe !== url) {
    const q = qrcode(0, 'M');
    q.addData(url);
    q.make();
    $('#qr').innerHTML = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
    qrDe = url;
  }

  // Jugadores
  const on = conectados();
  const filaJugador = j => `
    <li>
      <span class="punto ${on.has(j.id) ? 'on' : 'off'}"></span>
      ${esc(j.nombre)}
      <span class="estado-con">${on.has(j.id) ? 'conectado' : 'desconectado'}</span>
      <button class="mini" data-quitar="${j.id}" aria-label="Quitar a ${esc(j.nombre)}">✕</button>
    </li>`;
  $('#lista-jug').innerHTML =
    s.jugadores.map(filaJugador).join('') || '<li class="vacio">Todavía no entra nadie.</li>';
  $('#conductor-juega').checked = s.conductorJuega;

  // Lo que falta para empezar
  const faltan =
    banco.preguntas.length || banco.ordenes.length
      ? P.faltantes(banco)
      : ['Sube la hoja de preguntas'];
  const resto = J.MIN_JUG - s.jugadores.length;
  if (resto === 1) faltan.push('Falta 1 jugador');
  if (resto > 1) faltan.push(`Faltan ${resto} jugadores`);
  $('#empezar').disabled = faltan.length > 0;
  $('#config-error').textContent = faltan.length ? 'Para empezar: ' + faltan.join(', ') + '.' : '';
  $('#banco-info').textContent = banco.preguntas.length
    ? `${banco.preguntas.length} preguntas y ${banco.ordenes.length} de orden cargadas.`
    : 'Sin preguntas todavía.';
}

// Lee las hojas Preguntas y Orden
async function leerExcel(f) {
  const wb = XLSX.read(await f.arrayBuffer());
  const errores = [];
  const hoja = n => {
    if (wb.Sheets[n]) return XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '' });
    errores.push(`Falta la hoja ${n}`);
    return [];
  };
  const p = P.validarPreguntas(hoja('Preguntas'));
  const o = P.validarOrden(hoja('Orden'));
  p.errores.forEach(e => errores.push('Preguntas, ' + e));
  o.errores.forEach(e => errores.push('Orden, ' + e));
  return { banco: { preguntas: p.preguntas, ordenes: o.ordenes }, errores };
}

$('#subir').addEventListener('click', () => $('#archivo').click());

$('#archivo').addEventListener('change', async e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  let r;
  try {
    r = await leerExcel(f);
  } catch {
    r = { banco: null, errores: ['No se pudo leer el archivo. ¿Es un .xlsx?'] };
  }
  $('#banco-errores').innerHTML = r.errores.map(x => `<li>${esc(x)}</li>`).join('');
  if (r.banco && (r.banco.preguntas.length || r.banco.ordenes.length)) {
    banco = r.banco;
    s.mazos = {};
    guardarPreguntas();
    guardar();
  }
  pintarSala();
});

$('#plantilla').addEventListener('click', () => {
  const t = P.plantilla();
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(t.Preguntas), 'Preguntas');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(t.Orden), 'Orden');
  XLSX.writeFile(wb, 'plantilla-quien-dejara-de-ser-pobre.xlsx');
});

$('#lista-jug').addEventListener('click', e => {
  const id = Number(e.target.dataset.quitar);
  if (!id) return;
  red.conexiones().forEach(c => {
    if (c.jugador === id) {
      red.enviar(c, { tipo: 'error', texto: 'El conductor te sacó de la sala.' });
      c.jugador = null;
    }
  });
  if (J.quitarJugador(s, id)) cambio();
});

$('#conductor-juega').addEventListener('change', e => {
  if (J.ponerConductorJuega(s, e.target.checked)) cambio();
});

// Sala nueva con código y QR nuevos
$('#nueva-sala').addEventListener('click', () => {
  if (
    s.jugadores.length &&
    !confirm(
      '¿Abrir una sala nueva? Se borra la lista de jugadores y tendrán que escanear el código nuevo.',
    )
  )
    return;
  red.conexiones().forEach(c =>
    red.enviar(c, {
      tipo: 'error',
      texto: 'El conductor abrió una sala nueva. Escanea el código nuevo.',
    }),
  );
  s = J.nuevaSala(codigoNuevo());
  guardar();
  // Espera a que salga el aviso antes de cerrar
  setTimeout(() => red.reabrir(s.codigo), 300);
  pintarRed('ocupado');
  pintar();
});

$('#empezar').addEventListener('click', () => {
  if (J.empezar(s, banco, Math.random)) cambio();
});

$('#proyector').addEventListener('click', () =>
  window.open('tablero.html' + location.search, 'tablero', 'popup'),
);

$('#terminar').addEventListener('click', () => {
  if (confirm('¿Terminar la partida? Los jugadores se quedan en la sala para jugar otra.'))
    volverASala();
});

// Mismos jugadores, vivos y con sus comodines
function volverASala() {
  const anterior = s;
  s = J.nuevaSala(anterior.codigo);
  s.siguienteId = anterior.siguienteId;
  // Se conservan los mazos para que no se repitan preguntas
  s.mazos = anterior.mazos;
  s.conductorJuega = anterior.conductorJuega;
  s.jugadores = anterior.jugadores.map(j => ({
    ...j,
    vivo: true,
    comodines: { cincuenta: false, publico: false, llamada: false },
  }));
  cambio();
}

// Juego
const nom = id => esc((J.jug(s, id) || {}).nombre || '');

const boton = (acc, texto, clase = '', activo = true) =>
  `<button data-acc="${acc}" class="${clase}" ${activo ? '' : 'disabled'}>${texto}</button>`;

function relojMs(ahora) {
  if (s.comodin) return Math.max(0, s.comodin.finEn - ahora);
  return J.restanteMs(s, ahora);
}

const fmtReloj = ms => `00:${String(Math.ceil(ms / 1000)).padStart(2, '0')}`;

function vistaOrden() {
  const o = s.orden;
  const q = banco.ordenes[o.pregunta];
  const chip = id =>
    `<li class="${o.envios[id] ? 'listo' : ''}">${o.envios[id] ? '✓ ' : ''}${nom(id)}</li>`;
  const correcto = s.conductorJuega
    ? ''
    : `<p class="respuesta"><span>Orden correcto</span> ${q.elementos.map(esc).join(' · ')}</p>`;
  return `
    <p class="etiqueta">${s.fase === 'orden' ? 'Mente más rápida' : 'Desempate'}</p>
    <p class="pregunta">${esc(q.pregunta)}</p>
    ${correcto}
    <p>Mandaron ${Object.keys(o.envios).length} de ${o.participantes.length}.</p>
    <ul class="chips izquierda">
      ${o.participantes.map(chip).join('')}
    </ul>
    <div class="fila acciones">
      ${boton('cerrar-orden', 'Cerrar orden', 'primario')}
    </div>`;
}

// Comodín en curso y resultados que ya llegaron
function vistaComodin() {
  const c = s.comodin;
  const t = s.turno;
  let h = '';
  if (c && c.tipo === 'publico')
    h += `<p class="aviso">Votando el público: ${Object.keys(c.votos).length} de ${s.jugadores.length - 1}.</p>`;
  if (c && c.tipo === 'llamada') h += `<p class="aviso">Llamando a ${nom(c.amigo)}…</p>`;
  if (t.publico) {
    const barra = (p, i) => `
      <li>
        <span>${LETRAS[i]}</span>
        <span class="barra"><span style="width: ${p}%"></span></span>
        <span>${p}%</span>
      </li>`;
    h += `<ul class="publico">${t.publico.map(barra).join('')}</ul>`;
  }
  // La letra del amigo sólo la ve quien llamó
  if (t.llamada)
    h += `<p class="nota">${nom(t.llamada.amigo)} ${t.llamada.letra == null ? 'no contestó' : 'ya contestó'}.</p>`;
  return h;
}

function vistaTurno() {
  const t = s.turno;
  const q = banco.preguntas[t.pregunta];
  const silla = s.fase === 'silla';
  const encabezado = silla
    ? `La silla · Escalón ${s.silla.escalon} · ${dinero(P.PIRAMIDE[s.silla.escalon - 1])}`
    : `Ronda ${s.ronda} · ${dinero(P.PIRAMIDE[s.ronda - 1])}`;
  const opcion = (texto, i) => {
    let clase = '';
    let marca = LETRAS[i];
    if (t.quitadas.includes(i)) clase = 'quitada';
    if (t.fijada === i) clase = 'fijada';
    if (t.resultado && i === q.correcta) {
      clase = 'bien';
      marca = '✓';
    } else if (t.resultado === 'mal' && t.fijada === i) {
      clase = 'mal';
      marca = '✕';
    }
    return `
      <li class="${clase}">
        <span class="letra">${marca}</span>
        ${esc(texto)}
      </li>`;
  };
  const correcta = s.conductorJuega
    ? ''
    : `<p class="respuesta"><span>Correcta</span> ${LETRAS[q.correcta]}</p>`;
  const fijada =
    t.fijada == null ? '' : `<p>Respuesta final: <strong>${LETRAS[t.fijada]}</strong></p>`;
  let dineroSilla = '';
  if (silla) {
    const ret = s.bote + P.PIRAMIDE[s.silla.ultimo - 1];
    const falla = s.bote + J.seguro(s.silla.ultimo);
    dineroSilla = `<p class="nota">Si se retira: ${dinero(ret)} · Si falla: ${dinero(falla)}</p>`;
  }
  const acciones = silla
    ? boton('revelar', 'Revelar', 'primario', t.fijada != null && !t.resultado && !s.comodin)
    : boton('pausa', t.finEn == null ? '▶ Reanudar' : '⏸ Pausa', '', !t.resultado && !s.comodin);
  return `
    <p class="etiqueta">${encabezado}</p>
    <p class="turno">Turno de <strong>${nom(t.id)}</strong></p>
    ${q.categoria ? `<p class="etiqueta">${esc(q.categoria)}</p>` : ''}
    <p class="pregunta">${esc(q.pregunta)}</p>
    <ol class="opciones-panel">
      ${q.opciones.map(opcion).join('')}
    </ol>
    ${correcta}
    ${fijada}
    ${vistaComodin()}
    ${dineroSilla}
    <div class="fila acciones">
      ${acciones}
    </div>`;
}

function vistaFin() {
  const r = s.resultado;
  const titulo = r.retirado
    ? `${nom(r.ganador)} se retira con ${dinero(r.premio)}`
    : `${nom(r.ganador)} se lleva ${dinero(r.premio)}`;
  const habria =
    r.habria == null
      ? ''
      : `<p>Habría elegido ${LETRAS[r.habria]}: ${r.habriaBien ? '✓ le atinaba' : '✕ la regaba'}.</p>`;
  return `
    <p class="titular">${titulo}</p>
    ${habria}
    <div class="fila acciones">
      ${boton('otra', 'Jugar otra con los mismos', 'primario')}
    </div>`;
}

function vistaPrincipal() {
  if (s.fase === 'orden' || s.fase === 'desempate') return vistaOrden();
  if (s.fase === 'fin') return vistaFin();
  return vistaTurno();
}

function vistaLateral() {
  const ms = relojMs(Date.now());
  const vivos = J.vivos(s);
  const fuera = s.jugadores.filter(j => !j.vivo);
  const chips = l =>
    l.map(j => `<li>${esc(j.nombre)}</li>`).join('') || '<li class="vacio">Nadie</li>';
  const reloj =
    ms == null
      ? ''
      : `<p id="reloj-panel" class="reloj num ${ms <= 5000 ? 'urgente' : ''}" aria-hidden="true">${fmtReloj(ms)}</p>`;
  return `
    ${reloj}
    <p class="etiqueta">Bote</p>
    <p class="bote num">${dinero(s.bote)}</p>
    <p class="etiqueta">Vivos (${vivos.length})</p>
    <ul class="chips izquierda vivos">
      ${chips(vivos)}
    </ul>
    <p class="etiqueta">Eliminados (${fuera.length})</p>
    <ul class="chips izquierda eliminados">
      ${chips(fuera)}
    </ul>
    <p class="frase" aria-live="polite">${esc(J.fraseActual(s))}</p>`;
}

function pintar() {
  const sala = s.fase === 'sala';
  $('#config').hidden = !sala;
  $('#juego').hidden = sala;
  $('#avisos').innerHTML = s.avisos.map(a => `<li>${esc(a)}</li>`).join('');
  if (sala) {
    pintarSala();
    return;
  }
  $('#principal').innerHTML = vistaPrincipal();
  $('#lateral').innerHTML = vistaLateral();
}

$('#principal').addEventListener('click', e => {
  const b = e.target.closest('button[data-acc]');
  if (!b || b.disabled) return;
  const ahora = Date.now();
  const acc = b.dataset.acc;
  if (acc === 'otra') {
    volverASala();
    return;
  }
  const acciones = {
    'cerrar-orden': () => J.cerrarOrden(s, banco, ahora, Math.random),
    pausa: () => J.pausar(s, ahora) || J.reanudar(s, ahora),
    revelar: () => J.revelar(s, banco, ahora, Math.random),
  };
  if (acciones[acc]()) cambio();
});

// Reloj. Sólo el panel decide cuándo se acaba el tiempo
setInterval(() => {
  const ahora = Date.now();
  if (J.tick(s, banco, ahora, Math.random)) {
    cambio();
    return;
  }
  const ms = relojMs(ahora);
  if (ms == null || (!s.comodin && s.turno.finEn == null)) return;
  const r = $('#reloj-panel');
  if (r) {
    r.textContent = fmtReloj(ms);
    r.classList.toggle('urgente', ms <= 5000);
  }
  // Cada segundo los celulares y el proyector reciben el reloj
  if (ahora - ultimoEnvio >= 1000) {
    escribirTablero();
    difundir();
  }
}, 250);

// Al recargar a media partida: sin hoja se vuelve a la sala; si no, el reloj queda en pausa
if (s.fase !== 'sala') {
  if (!banco.preguntas.length && !banco.ordenes.length) {
    volverASala();
    s.avisos.push(AVISO_HOJA);
  } else {
    J.pausar(s, Date.now());
  }
}

// Guarda al abrir para que el proyector vea la sala
guardar();
pintar();
pintarRed('ocupado');
