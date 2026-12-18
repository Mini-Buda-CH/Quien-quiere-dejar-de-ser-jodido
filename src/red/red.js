// Conexión entre el panel y los celulares con PeerJS
// El servidor de PeerJS sólo los presenta y los datos van directo
// Con el parámetro servidor se usa un servidor PeerJS propio
var Red = (function () {
  const PREFIJO = 'qdp-';

  function opciones() {
    const srv = new URLSearchParams(location.search).get('servidor');
    if (!srv) return {};
    const [host, port] = srv.split(':');
    return { host, port: +port || 9000, path: '/', secure: location.protocol === 'https:' };
  }

  // Anfitrión. Lo usa el panel
  function anfitrion(codigo, alMensaje, alCambio) {
    let peer;
    const conns = new Set();
    function abrir() {
      peer = new Peer(PREFIJO + codigo, opciones());
      peer.on('open', () => alCambio('abierto'));
      peer.on('connection', c => {
        c.on('open', () => {
          conns.add(c);
          alCambio('conexiones');
        });
        c.on('data', d => alMensaje(c, d));
        const fuera = () => {
          conns.delete(c);
          alCambio('conexiones');
        };
        c.on('close', fuera);
        c.on('error', fuera);
      });
      peer.on('disconnected', () =>
        setTimeout(() => {
          if (!peer.destroyed) peer.reconnect();
        }, 1500),
      );
      peer.on('error', e => {
        if (e.type === 'unavailable-id') {
          peer.destroy();
          alCambio('ocupado');
        } else alCambio('error', e.type);
      });
    }
    abrir();
    // Latido para que los celulares noten si el panel se cae
    setInterval(
      () =>
        conns.forEach(c => {
          if (c.open) c.send({ tipo: 'ping' });
        }),
      3000,
    );
    return {
      conexiones: () => conns,
      // Vuelve a abrir la sala con otro código si se pasa uno
      reabrir(nuevo) {
        if (nuevo) codigo = nuevo;
        conns.forEach(c => c.close());
        conns.clear();
        if (!peer.destroyed) peer.destroy();
        abrir();
      },
      enviar(c, m) {
        if (c.open) c.send(m);
      },
    };
  }

  // Cliente. Lo usa cada celular
  function cliente(codigo, alAbrir, alMensaje, alEstado) {
    const peer = new Peer(opciones());
    let conn = null;
    let espera = 1000;
    let timer = null;
    let vigia = null;
    let ultimoDato = 0;
    // Sin latido en 8 segundos se reconecta
    setInterval(() => {
      if (conn && conn.open && Date.now() - ultimoDato > 8000) conn.close();
    }, 2000);

    function conectar() {
      if (conn) conn.close();
      alEstado('conectando');
      conn = peer.connect(PREFIJO + codigo, { reliable: true });
      clearTimeout(vigia);
      // Reintenta si la conexión no abre en 10 segundos
      vigia = setTimeout(() => {
        if (!conn.open) reintentar();
      }, 10000);
      conn.on('open', () => {
        clearTimeout(vigia);
        ultimoDato = Date.now();
        espera = 1000;
        alEstado('conectado');
        alAbrir();
      });
      conn.on('data', d => {
        ultimoDato = Date.now();
        if (!(d && d.tipo === 'ping')) alMensaje(d);
      });
      conn.on('close', () => {
        alEstado('conectando');
        reintentar();
      });
      conn.on('error', reintentar);
    }
    function reintentar() {
      if (timer || peer.destroyed) return;
      timer = setTimeout(() => {
        timer = null;
        // Al reconectar vuelve a llamar a conectar
        if (peer.disconnected) peer.reconnect();
        else conectar();
      }, espera);
      espera = Math.min(espera * 2, 10000);
    }

    peer.on('open', conectar);
    peer.on('disconnected', reintentar);
    peer.on('error', e => {
      alEstado(e.type === 'peer-unavailable' ? 'sin-sala' : 'error', e.type);
      reintentar();
    });
    // Al desbloquear el celular reconecta de inmediato
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && !(conn && conn.open)) {
        espera = 1000;
        clearTimeout(timer);
        timer = null;
        reintentar();
      }
    });

    return {
      enviar(m) {
        if (conn && conn.open) {
          conn.send(m);
          return true;
        }
        return false;
      },
    };
  }

  return { anfitrion, cliente };
})();
