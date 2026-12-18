// Pantalla de público
// Sólo lee la vista que guarda el panel
const CLAVE = 'qdp-tablero';
const LETRAS = ['A', 'B', 'C', 'D'];
const AVISO_MS = 8000;
const $ = sel => document.querySelector(sel);
const esc = P.esc;
const dinero = P.dinero;
let v = null;
let leido = false;
let ultimoHtml = '';
let ultimoEvento = null;
let ultimaFijada = null;
let ultimoSeg = null;
let qrDe = '';
let qrSvg = '';

// Sonido de cada evento
const SONIDOS = {
  acierto: 'bien',
  fallo: 'mal',
  tiempo: 'mal',
  pierdeSilla: 'mal',
  eliminados: 'eliminado',
  retiro: 'premio',
  millon: 'premio',
  ganadorBote: 'premio',
};

// Eventos con aviso grande
const AVISOS = [
  'eliminados',
  'todosSalvados',
  'aLaSilla',
  'desempate',
  'retiro',
  'millon',
  'pierdeSilla',
  'ganadorBote',
];

function leer() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE));
  } catch {
    return null;
  }
}

const fmtReloj = ms => {
  const t = Math.ceil(ms / 1000);
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

function urlJugador() {
  const u = new URL('jugador.html', location.href);
  u.search = '';
  u.searchParams.set('sala', v.codigo);
  const srv = new URLSearchParams(location.search).get('servidor');
  if (srv) u.searchParams.set('servidor', srv);
  return u.href;
}

function sala() {
  const url = urlJugador();
  if (qrDe !== url) {
    const q = qrcode(0, 'M');
    q.addData(url);
    q.make();
    qrDe = url;
    qrSvg = q.createSvgTag({ cellSize: 8, margin: 2, scalable: true });
  }
  const nombres = v.jugadores.map(j => `<li>${esc(j.nombre)}</li>`).join('');
  return `
    <section class="sala">
      <div class="qr">${qrSvg}</div>
      <div>
        <p class="etiqueta">${esc(url.split('?')[0])}</p>
        <p class="codigo-sala">${esc(v.codigo)}</p>
        <p class="frase-grande">${esc(v.frase)}</p>
        <ul class="chips">
          ${nombres}
        </ul>
      </div>
    </section>`;
}

function piramide() {
  const { valores, seguros, escalonActual } = v.piramide;
  const fila = (valor, i) => {
    const n = i + 1;
    const clases = [
      n === escalonActual ? 'actual' : '',
      seguros.includes(n) ? 'seguro' : '',
      escalonActual && n < escalonActual ? 'subido' : '',
    ];
    const candado = seguros.includes(n) ? '<span role="img" aria-label="seguro">🔒</span>' : '';
    return `
      <li class="${clases.join(' ')}" data-escalon="${n}">
        <span class="n">${n}</span>
        ${candado}
        ${dinero(valor)}
      </li>`;
  };
  return `
    <ol class="piramide" aria-label="Pirámide de premios">
      ${valores.map(fila).reverse().join('')}
    </ol>`;
}

function opcion(texto, i) {
  const revelada = v.correcta != null;
  // Tras un retiro la elegida es lo que habría contestado
  const elegida = v.fijada != null ? v.fijada : v.resultado && v.resultado.habria;
  const pct = v.turno && v.turno.publico ? v.turno.publico[i] : null;
  let clase = '';
  let marca = '';
  if (v.quitadas.includes(i)) clase = 'quitada';
  else if (revelada && i === v.correcta) [clase, marca] = ['bien', '✓'];
  else if (revelada && i === elegida) [clase, marca] = ['mal', '✗'];
  else if (i === v.fijada) clase = 'fijada';
  const barra =
    pct == null
      ? ''
      : `
        <span class="barra"><i style="transform: scaleX(${pct / 100})"></i></span>
        <span class="pct">${pct}%</span>`;
  return `
    <li class="opcion ${clase}">
      <span class="letra">${LETRAS[i]}</span>
      <span class="texto">${esc(texto)}</span>
      <span class="marca" aria-hidden="true">${marca}</span>
      ${barra}
    </li>`;
}

function turno() {
  const reloj = v.restante == null || v.correcta != null ? '' : fmtReloj(v.restante);
  const titulo = v.fase === 'silla' ? 'En la silla' : `Ronda ${v.ronda}`;
  return `
    <section class="escena">
      ${piramide()}
      <div class="centro">
        <div class="cabecera">
          <p class="etiqueta">${titulo} · Turno de ${esc(v.enTurno)}</p>
          <p class="reloj num" aria-hidden="true">${reloj}</p>
        </div>
        <p class="pregunta">${esc(v.pregunta)}</p>
        <ol class="opciones">
          ${v.opciones.map(opcion).join('')}
        </ol>
        <p class="pie">
          <span>Bote <strong>${dinero(v.bote)}</strong></span>
          <span>Vivos: ${v.vivos.map(esc).join(', ')}</span>
        </p>
      </div>
    </section>`;
}

function orden() {
  const o = v.orden;
  const elementos = o ? o.mostrados.map(e => `<li>${esc(e)}</li>`).join('') : '';
  return `
    <section class="mensaje">
      <p class="etiqueta">${v.fase === 'desempate' ? 'Desempate' : 'Mente más rápida'}</p>
      <p class="pregunta">${o ? esc(o.pregunta) : ''}</p>
      <ul class="elementos">
        ${elementos}
      </ul>
    </section>`;
}

function fin() {
  const r = v.resultado;
  // Última pregunta de la silla, con la revelación
  const revelacion = v.pregunta
    ? `
      <p class="pregunta">${esc(v.pregunta)}</p>
      <ol class="opciones">
        ${v.opciones.map(opcion).join('')}
      </ol>`
    : '';
  return `
    <section class="mensaje fin">
      ${revelacion}
      <p class="titular gigante">${r ? esc(r.ganador) : ''}</p>
      <p class="titular verde">${r ? dinero(r.premio) : ''}</p>
      <p class="frase-grande">${esc(v.frase)}</p>
    </section>`;
}

function vista() {
  if (v.fase === 'sala') return sala();
  if (v.fase === 'orden' || v.fase === 'desempate') return orden();
  if (v.fase === 'fin') return fin();
  return v.pregunta ? turno() : '';
}

// Aviso grande abajo, unos segundos tras el evento
function aviso() {
  const ev = v.evento;
  // El fin ya muestra la frase
  if (v.fase === 'fin' || !ev || !AVISOS.includes(ev.tipo) || Date.now() - ev.en > AVISO_MS)
    return '';
  const nombres = (ev.ids || []).map(id => (v.jugadores.find(j => j.id === id) || {}).nombre);
  return `
    <div class="aviso-grande" role="alert">
      ${nombres.length ? `<p class="titular">${nombres.map(esc).join(', ')}</p>` : ''}
      <p>${esc(v.frase)}</p>
    </div>`;
}

// Sonidos una sola vez por evento o cambio; la primera lectura no suena
function sonar() {
  const en = v.evento ? v.evento.en : null;
  const fijada = v.fijada == null ? null : v.fijada;
  const seg = v.restante == null ? null : Math.ceil(v.restante / 1000);
  if (leido) {
    if (en !== ultimoEvento && v.evento && SONIDOS[v.evento.tipo]) Sonido[SONIDOS[v.evento.tipo]]();
    if (fijada !== null && ultimaFijada === null && v.correcta == null) Sonido.fijada();
    if (seg != null && seg > 0 && seg <= 5 && seg !== ultimoSeg && v.correcta == null) Sonido.tic();
  }
  ultimoEvento = en;
  ultimaFijada = fijada;
  ultimoSeg = seg;
  leido = true;
}

function pintar() {
  v = leer();
  if (!v) {
    $('#vista').innerHTML =
      '<section class="mensaje"><p class="titular">Abre el panel del conductor.</p></section>';
    return;
  }
  sonar();
  const html = vista() + aviso();
  if (html === ultimoHtml) return;
  $('#vista').innerHTML = html;
  ultimoHtml = html;
}

const velo = $('#velo');
function activar() {
  Sonido.activar();
  if (document.documentElement.requestFullscreen)
    document.documentElement.requestFullscreen().catch(() => {});
  velo.hidden = true;
}
velo.addEventListener('click', activar);
velo.addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    activar();
  }
});

window.addEventListener('storage', e => {
  if (e.key === CLAVE) pintar();
});
setInterval(pintar, 500);
pintar();
