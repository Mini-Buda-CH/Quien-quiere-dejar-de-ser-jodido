// Pantalla del celular del jugador
// Manda al panel lo que hace el jugador y dibuja la vista que el panel le responde
const CLAVE = 'qdp-jugador';
const LETRAS = ['A', 'B', 'C', 'D'];
const $ = sel => document.querySelector(sel);
const esc = P.esc;
const dinero = P.dinero;

function leer() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE)) || {};
  } catch {
    return {};
  }
}

function guardar(d) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(d));
  } catch {
    // Sin almacenamiento no hay reconexión automática
  }
}

const nuevoToken = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(
    '',
  );

const params = new URLSearchParams(location.search);
let datos = leer();
const salaUrl = (params.get('sala') || '').toUpperCase().slice(0, 4);
if (salaUrl && salaUrl !== datos.sala)
  datos = { sala: salaUrl, nombre: datos.nombre || '', token: nuevoToken(), nuevo: true };

let cliente = null;
let dentro = false;
let miId = null;
let eraMiTurno = false;

// Última vista y lo que el jugador va tocando antes de mandarlo
let ultima = null;
let firmaPrev = '';
let contexto = '';
let esperando = false;
let local = {};

function mostrarFormulario(error) {
  dentro = false;
  $('#entrar').hidden = false;
  $('#vista').innerHTML = '';
  $('#sala').value = datos.sala || '';
  $('#nombre').value = datos.nombre || '';
  $('#error').textContent = error || '';
}

function conectar() {
  cliente = Red.cliente(datos.sala, unirse, alMensaje, estado => {
    const txt = {
      conectando: 'Conectando…',
      conectado: 'Conectado',
      'sin-sala': 'No encuentro la sala',
      error: 'Problema de red',
    };
    $('#estado').textContent = txt[estado] || estado;
    $('#estado').className =
      'pill ' + (estado === 'conectado' ? 'bien' : estado === 'conectando' ? 'espera' : 'mal');
  });
}

// Al conectar manda su clave para recuperar su lugar
function unirse() {
  if (datos.nombre && !datos.nuevo)
    cliente.enviar({ tipo: 'unirse', nombre: datos.nombre, token: datos.token });
}

function alMensaje(m) {
  if (!m || typeof m !== 'object') return;
  if (m.tipo === 'bienvenida') {
    dentro = true;
    miId = m.id;
    $('#entrar').hidden = true;
  } else if (m.tipo === 'error') {
    // Sin nombre ni clave no vuelve a entrar solo al reconectar
    datos = { sala: datos.sala };
    localStorage.removeItem(CLAVE);
    mostrarFormulario(m.texto);
  } else if (m.tipo === 'vista' && dentro) {
    recibir(m.v);
  }
}

$('#entrar').addEventListener('submit', e => {
  e.preventDefault();
  const sala = $('#sala').value.trim().toUpperCase();
  const nombre = $('#nombre').value.trim();
  if (!/^[A-Z]{4}$/.test(sala)) {
    $('#error').textContent = 'El código son 4 letras.';
    return;
  }
  if (!nombre) {
    $('#error').textContent = 'Escribe tu nombre.';
    return;
  }
  if (cliente && sala !== datos.sala) {
    guardar({ sala, nombre, token: nuevoToken() });
    const u = new URL(location.href);
    u.searchParams.set('sala', sala);
    location.replace(u.href);
    return;
  }
  datos = { sala, nombre, token: datos.token || nuevoToken() };
  guardar(datos);
  $('#error').textContent = 'Entrando…';
  if (!cliente) conectar();
  else unirse();
});

// Vistas
const reloj = v =>
  v.restante == null
    ? ''
    : `<p id="reloj" class="reloj num ${v.restante <= 5000 ? 'urgente' : ''}" aria-hidden="true">00:${String(Math.ceil(v.restante / 1000)).padStart(2, '0')}</p>`;

const boton = (acc, texto, extra = '', activo = true) =>
  `<button data-acc="${acc}" ${extra} ${activo ? '' : 'disabled'}>${texto}</button>`;

// Botones A, B, C y D con la marca de fijada, correcta o incorrecta
function opciones(v, acc, activas) {
  const opcion = (texto, i) => {
    let clase = 'opcion';
    let marca = LETRAS[i];
    if (local.sel === i || v.fijada === i) clase += ' fijada';
    if (v.correcta === i) {
      clase += ' bien';
      marca = '✓';
    } else if (v.correcta != null && v.fijada === i) {
      clase += ' mal';
      marca = '✕';
    }
    const quitada = (v.quitadas || []).includes(i);
    if (quitada) clase += ' quitada';
    return boton(
      acc,
      `<span class="letra">${marca}</span> ${esc(texto)}`,
      `class="${clase}" data-letra="${i}"`,
      activas && !quitada,
    );
  };
  return `
    <p class="pregunta">${esc(v.pregunta)}</p>
    <div class="opciones">
      ${v.opciones.map(opcion).join('')}
    </div>`;
}

const nombreDe = (v, id) => esc((v.jugadores.find(j => j.id === id) || {}).nombre || '');

function vistaOrden(v) {
  if (!v.orden) {
    return `
      <p class="titular">Orden enviado</p>
      <p class="sub">A ver quién es más rápido. Espera a los demás.</p>`;
  }
  const m = v.orden.mostrados;
  const elegido = local.orden.map((i, k) => `<li>${k + 1}. ${esc(m[i])}</li>`).join('');
  const elemento = (e, i) =>
    boton('elemento', esc(e), `class="opcion" data-i="${i}"`, !local.orden.includes(i));
  return `
    <p class="etiqueta">Mente más rápida</p>
    <p class="pregunta">${esc(v.orden.pregunta)}</p>
    <p class="sub">Toca los cuatro en orden.</p>
    <ol class="elegidos">${elegido}</ol>
    <div class="opciones">
      ${m.map(elemento).join('')}
    </div>
    <div class="fila">
      ${boton('borrar', 'Borrar', '', local.orden.length > 0)}
      ${boton('listo', 'Listo', 'class="primario"', local.orden.length === m.length)}
    </div>`;
}

// Resultados de los comodines que ya llegaron
function ayudas(v) {
  let h = '';
  const t = v.turno || {};
  if (t.publico) {
    const barra = (p, i) => `
      <li>
        <span>${LETRAS[i]}</span>
        <span class="barra"><span style="width: ${p}%"></span></span>
        <span>${p}%</span>
      </li>`;
    h += `<ul class="publico" aria-label="Ayuda del público">${t.publico.map(barra).join('')}</ul>`;
  }
  if (t.llamada) {
    const quien = nombreDe(v, t.llamada.amigo);
    h +=
      t.llamada.letra == null
        ? `<p class="sub">${quien} no contestó.</p>`
        : `<p class="sub">${quien} dice: <strong>${LETRAS[t.llamada.letra]}</strong></p>`;
  }
  if (v.comodin === 'publico') h += '<p class="aviso">El público está votando…</p>';
  if (v.comodin === 'llamada') h += '<p class="aviso">Esperando a tu amigo…</p>';
  return h;
}

function comodines(v, libre) {
  const c = v.yo.comodines;
  if (local.amigo) {
    const amigo = j => boton('amigo', esc(j.nombre), `class="opcion" data-id="${j.id}"`);
    return `
      <p class="sub">¿A quién llamas?</p>
      <div class="opciones">
        ${v.jugadores
          .filter(j => j.id !== miId)
          .map(amigo)
          .join('')}
      </div>
      ${boton('no-llamada', 'Cancelar')}`;
  }
  const uno = (acc, texto) =>
    boton(
      acc,
      c[acc] ? `<s>${texto}</s>` : texto,
      `class="comodin" aria-label="${texto}${c[acc] ? ', usado' : ''}"`,
      libre && !c[acc],
    );
  return `
    <div class="comodines">
      ${uno('cincuenta', '50:50')}
      ${uno('publico', 'Público')}
      ${uno('llamada', 'Llamada')}
    </div>`;
}

function vistaMiTurno(v) {
  const resuelto = v.correcta != null;
  const libre = v.fijada == null && !resuelto && !v.comodin;
  let h = opciones(v, 'elegir', libre && local.sel == null);
  if (resuelto) {
    h +=
      v.correcta === v.fijada
        ? '<p class="titular verde">✓ Le atinaste</p>'
        : '<p class="titular rojo">✕ La regaste</p>';
  } else if (v.fijada != null) {
    h += `<p class="sub">Respuesta final: <strong>${LETRAS[v.fijada]}</strong>.</p>`;
    if (v.fase === 'silla') h += '<p class="sub">Espera a que el conductor la revele.</p>';
  } else if (local.sel != null) {
    h += `
      <p class="titular">¿Es tu respuesta final?</p>
      <div class="fila confirmar">
        ${boton('confirmar', `Sí, la ${LETRAS[local.sel]}`, 'class="primario"')}
        ${boton('cancelar', 'No')}
      </div>`;
  }
  h += ayudas(v);
  if (!resuelto && v.fijada == null) h += comodines(v, libre && local.sel == null);

  // La silla
  if (v.fase === 'silla' && !resuelto) {
    const d = v.silla;
    h += `
      <ul class="dinero">
        <li>Si aciertas: <strong>${dinero(d.siAcierta)}</strong></li>
        <li>Si te retiras: <strong>${dinero(d.siRetira)}</strong></li>
        <li>Si fallas: <strong>${dinero(d.siFalla)}</strong></li>
      </ul>`;
    h += local.retiro
      ? `
        <p class="titular">¿Te retiras con ${dinero(d.siRetira)}?</p>
        <div class="fila confirmar">
          ${boton('retiro-si', 'Sí, me retiro', 'class="peligro"')}
          ${boton('no-retiro', 'No')}
        </div>`
      : boton('retiro', 'Me retiro', 'class="peligro retiro"', libre && local.sel == null);
  }
  return h;
}

function vistaFin(v) {
  const r = v.resultado;
  if (r.ganador !== v.yo.nombre) {
    return `
      <p class="titular">Ganó ${esc(r.ganador)} con ${dinero(r.premio)}</p>
      <p class="titular gigante rojo">Te vas sin nada</p>`;
  }
  if (!r.retirado) {
    return r.premio
      ? `<p class="titular">Te llevas</p><p class="titular gigante verde">${dinero(r.premio)}</p>`
      : '<p class="titular gigante rojo">Te vas sin nada</p>';
  }
  let h = `
    <p class="titular">Te retiras con</p>
    <p class="titular gigante verde">${dinero(r.premio)}</p>`;
  if (r.habria == null) {
    h += `
      <p class="sub">¿Cuál hubieras elegido?</p>
      ${opciones(v, 'habria', true)}`;
  } else {
    h += r.habriaBien
      ? `<p class="titular verde">✓ Habrías acertado con la ${LETRAS[r.habria]}</p>`
      : `<p class="titular rojo">✕ Habrías fallado con la ${LETRAS[r.habria]}</p>`;
  }
  return h;
}

function contenido(v) {
  switch (v.fase) {
    case 'sala':
      return `
        <p class="titular">Ya estás dentro, ${esc(v.yo.nombre)}</p>
        <p class="sub">Espera a que el conductor empiece.</p>
        <ul class="chips">
          ${v.jugadores.map(j => `<li>${esc(j.nombre)}</li>`).join('')}
        </ul>`;

    case 'orden':
    case 'desempate':
      return vistaOrden(v);

    case 'fin':
      return vistaFin(v);
  }

  // Rondas y silla
  if (v.esMiTurno) return vistaMiTurno(v);
  if (v.puedeVotar) {
    return `
      <p class="titular">Ayuda del público</p>
      <p class="sub">${esc(v.enTurno)} pide tu voto.</p>
      ${opciones(v, 'voto', true)}`;
  }
  if (v.esAmigo) {
    return `
      <p class="titular">${esc(v.enTurno)} te llama</p>
      ${opciones(v, 'contestar', true)}`;
  }
  const estado = v.yo.vivo
    ? '<p class="sub">Sigues vivo. Ve pensando la tuya.</p>'
    : '<p class="sub">✕ Eliminado. Sigues como público: si piden ayuda, votas.</p>';
  return `
    <p class="titular">Turno de ${esc(v.enTurno)}</p>
    ${estado}`;
}

function pintar() {
  const v = ultima;
  const valor = v.valor == null ? '' : ` · ${dinero(v.valor)}`;
  const donde =
    v.fase === 'silla' ? `La silla${valor}` : v.fase === 'rondas' ? `Ronda ${v.ronda}${valor}` : '';
  $('#vista').innerHTML = `
    <section class="pantalla ${v.yo.vivo ? '' : 'fuera'}">
      <p id="yo" class="etiqueta">${esc(v.yo.nombre.toUpperCase())} · ${v.yo.vivo ? 'VIVO' : 'ELIMINADO'}</p>
      <p class="sub">${donde}${v.fase === 'rondas' || v.fase === 'silla' ? ` · Bote ${dinero(v.bote)}` : ''}</p>
      ${reloj(v)}
      ${contenido(v)}
    </section>`;
}

// Al cambiar de pregunta o de momento se olvida lo que se iba tocando
function recibir(v) {
  if (v.error) {
    mostrarFormulario(v.error);
    return;
  }
  const ctx = [
    v.fase,
    v.ronda,
    v.pregunta,
    v.esMiTurno,
    v.puedeVotar,
    v.esAmigo,
    v.orden && v.orden.mostrados.join('|'),
  ].join('/');
  if (ctx !== contexto) {
    contexto = ctx;
    local = { sel: null, amigo: false, retiro: false, orden: [], desde: performance.now() };
  }
  ultima = v;

  // Si sólo cambió el reloj no se vuelve a dibujar
  const firma = JSON.stringify({ ...v, restante: null });
  if (firma === firmaPrev && !esperando && $('#reloj')) {
    $('#reloj').outerHTML = reloj(v);
    return;
  }
  firmaPrev = firma;
  if (esperando) {
    local.amigo = false;
    local.retiro = false;
  }
  esperando = false;
  pintar();
  const toca = v.esMiTurno && v.fijada == null && v.fase !== 'fin';
  if (toca && !eraMiTurno && navigator.vibrate) navigator.vibrate(200);
  eraMiTurno = toca;
}

$('#vista').addEventListener('click', e => {
  const b = e.target.closest('button[data-acc]');
  if (!b || b.disabled) return;
  const acc = b.dataset.acc;
  const letra = Number(b.dataset.letra);

  // Lo que sólo cambia la pantalla
  const locales = {
    elegir: () => (local.sel = letra),
    cancelar: () => (local.sel = null),
    llamada: () => (local.amigo = true),
    'no-llamada': () => (local.amigo = false),
    retiro: () => (local.retiro = true),
    'no-retiro': () => (local.retiro = false),
    elemento: () => local.orden.push(Number(b.dataset.i)),
    borrar: () => (local.orden = []),
  };
  if (locales[acc]) {
    locales[acc]();
    pintar();
    return;
  }

  // Lo que va al panel
  const mensajes = {
    confirmar: { tipo: 'respuesta', letra: local.sel },
    cincuenta: { tipo: 'comodin', cual: 'cincuenta' },
    publico: { tipo: 'comodin', cual: 'publico' },
    amigo: { tipo: 'llamada', amigo: Number(b.dataset.id) },
    voto: { tipo: 'voto-publico', letra },
    contestar: { tipo: 'respuesta-llamada', letra },
    'retiro-si': { tipo: 'retiro' },
    habria: { tipo: 'habria-elegido', letra },
  };
  const m =
    acc === 'listo'
      ? {
          tipo: 'orden',
          elementos: local.orden.map(i => ultima.orden.mostrados[i]),
          ms: Math.round(performance.now() - local.desde),
        }
      : mensajes[acc];
  if (!m) return;
  if (!cliente.enviar(m)) {
    $('#estado').textContent = 'Sin conexión, reintenta';
    return;
  }

  // Evita dobles toques hasta que llegue la vista nueva
  esperando = true;
  $('#vista')
    .querySelectorAll('button')
    .forEach(x => {
      x.disabled = true;
    });
  b.classList.add('enviado');
});

// Entra solo si ya tiene nombre para esta sala
if (datos.sala && datos.nombre && !datos.nuevo) conectar();
else {
  mostrarFormulario();
  if (datos.sala) conectar();
}
