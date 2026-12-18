// Hojas de preguntas, plantilla y mazos
// No usa la página, así también corre en las pruebas
(function (raiz) {
  const PIRAMIDE = [
    1000, 2000, 3000, 5000, 10000, 20000, 30000, 50000, 80000, 150000, 200000, 300000, 400000,
    500000, 1000000,
  ];
  const SEGUROS = [5, 10];
  const NIVELES = ['Fácil', 'Media', 'Difícil'];
  const ENC_PREGUNTAS = ['Pregunta', 'A', 'B', 'C', 'D', 'Correcta', 'Nivel', 'Categoría'];
  const ENC_ORDEN = ['Pregunta', '1', '2', '3', '4'];
  const LETRAS = ['A', 'B', 'C', 'D'];

  const dinero = n => '$' + Math.round(n).toLocaleString('es-MX');
  const esc = t =>
    String(t == null ? '' : t).replace(
      /[&<>"']/g,
      c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );

  const nivelDe = escalon => NIVELES[Math.floor((escalon - 1) / 5)];

  const celda = (fila, k) => (fila[k] == null ? '' : String(fila[k]).trim());
  const norm = t =>
    t
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

  // Fila N cuenta como en la hoja: el encabezado es la fila 1
  function validarPreguntas(filas) {
    const preguntas = [];
    const errores = [];
    filas.forEach((fila, i) => {
      if (i === 0) return;
      const c = [0, 1, 2, 3, 4, 5, 6, 7].map(k => celda(fila, k));
      if (c.every(v => v === '')) return;
      const err = [];
      if (!c[0]) err.push('falta la pregunta');
      LETRAS.forEach((l, k) => {
        if (!c[k + 1]) err.push(`falta la opción ${l}`);
      });
      const correcta = LETRAS.indexOf(c[5].toUpperCase());
      if (correcta < 0) err.push('la correcta debe ser A, B, C o D');
      const nivel = NIVELES.find(n => norm(n) === norm(c[6]));
      if (!nivel) err.push('el nivel debe ser Fácil, Media o Difícil');
      if (err.length) errores.push(`Fila ${i + 1}: ${err.join('; ')}`);
      else
        preguntas.push({
          pregunta: c[0],
          opciones: c.slice(1, 5),
          correcta,
          nivel,
          categoria: c[7],
        });
    });
    return { preguntas, errores };
  }

  function validarOrden(filas) {
    const ordenes = [];
    const errores = [];
    filas.forEach((fila, i) => {
      if (i === 0) return;
      const c = [0, 1, 2, 3, 4].map(k => celda(fila, k));
      if (c.every(v => v === '')) return;
      if (!c[0]) errores.push(`Fila ${i + 1}: falta la pregunta`);
      else if (c.slice(1).some(v => !v)) errores.push(`Fila ${i + 1}: faltan elementos`);
      else ordenes.push({ pregunta: c[0], elementos: c.slice(1) });
    });
    return { ordenes, errores };
  }

  function faltantes(banco) {
    const m = NIVELES.filter(n => !banco.preguntas.some(p => p.nivel === n)).map(
      n => `Faltan preguntas de nivel ${n}`,
    );
    if (!banco.ordenes.length) m.push('Faltan preguntas de orden');
    return m;
  }

  function plantilla() {
    const ej = {
      Fácil: [['¿Cuántos días tiene una semana?', '5', '6', '7', '8', 'C', 'Cultura']],
      Media: [
        ['¿Cuál es la capital de México?', 'Puebla', 'CDMX', 'Toluca', 'Mérida', 'B', 'Geografía'],
      ],
      Difícil: [
        ['¿En qué año cayó el Muro de Berlín?', '1985', '1987', '1989', '1991', 'C', 'Historia'],
      ],
    };
    const Preguntas = [ENC_PREGUNTAS];
    NIVELES.forEach(n => {
      for (let k = 1; k <= 3; k++) {
        const base = ej[n][0].slice();
        base[0] = `${base[0]} (ejemplo ${k})`;
        base[6] = n;
        Preguntas.push(base);
      }
    });
    const Orden = [
      ENC_ORDEN,
      ['Ordena de menor a mayor', '1', '2', '3', '4'],
      ['Ordena los días de la semana', 'Lunes', 'Martes', 'Miércoles', 'Jueves'],
    ];
    return { Preguntas, Orden };
  }

  function barajar(arr, rng) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // Índices barajados: de banco.ordenes para 'orden', de banco.preguntas con ese nivel
  function mazoNuevo(banco, tipo, rng) {
    const lista = tipo === 'orden' ? banco.ordenes : banco.preguntas;
    const idx = [];
    lista.forEach((p, i) => {
      if (tipo === 'orden' || p.nivel === tipo) idx.push(i);
    });
    return barajar(idx, rng);
  }

  function sacar(s, banco, tipo, rng) {
    if (!s.mazos[tipo] || !s.mazos[tipo].length) {
      s.mazos[tipo] = mazoNuevo(banco, tipo, rng);
      const aviso = `Se acabaron las preguntas de ${tipo}. Se volvieron a barajar.`;
      if (!s.avisos.includes(aviso)) s.avisos.push(aviso);
    }
    return s.mazos[tipo].pop();
  }

  const P = {
    PIRAMIDE,
    SEGUROS,
    NIVELES,
    ENC_PREGUNTAS,
    ENC_ORDEN,
    nivelDe,
    validarPreguntas,
    validarOrden,
    faltantes,
    plantilla,
    barajar,
    mazoNuevo,
    sacar,
    dinero,
    esc,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = P;
  else raiz.P = P;
})(this);
