/* REDE: liga cada celular direto na TV (WebRTC, pela biblioteca PeerJS). O servidor público do PeerJS só apresenta os dois lados.
   Veio do Rouba-Bandeira, reescrita sem recursos novos do JavaScript, porque navegador de TV costuma ser antigo.
   Para testar em um computador só: ?canal=1 troca a internet por abas do mesmo navegador. */
var REDE = (function () {
  var PREFIXO = 'quemdenos-', cargas = {};
  function carrega(src) { return cargas[src] || (cargas[src] = new Promise(function (ok, nao) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { delete cargas[src]; nao(new Error('biblioteca')); }; document.head.appendChild(s); })); }
  function prazo(p, ms) { return Promise.race([p, new Promise(function (_, nao) { setTimeout(function () { nao(new Error('tempo')); }, ms); })]); }
  function sorteia() { return String(Math.floor(Math.random() * 90000) + 10000); }
  function local() { return /[?&]canal=/.test(location.search); }
  function abaDono(cod, h) {
    var c = new BroadcastChannel(PREFIXO + cod);
    c.onmessage = function (e) { var d = e.data; if (d.para !== 'dono') return; if (d.tipo === 'oi') { c.postMessage({ para: d.de, tipo: 'ola' }); h.entrou(d.de); } else if (d.tipo === 'tchau') h.saiu(d.de); else h.chegou(d.de, d.m); };
    return { codigo: cod, manda: function (id, m) { c.postMessage({ para: id, m: m }); }, fecha: function () { c.close(); } };
  }
  function abaVisita(cod, h) {
    var c = new BroadcastChannel(PREFIXO + cod), eu = 'v' + Math.random().toString(36).slice(2);
    return new Promise(function (ok, nao) {
      var t = setTimeout(function () { c.close(); nao(new Error('sala')); }, 2500);
      function tchau() { try { c.postMessage({ para: 'dono', de: eu, tipo: 'tchau' }); } catch (e) {} }
      c.onmessage = function (e) { var d = e.data; if (d.para !== eu) return; if (d.tipo === 'ola') { clearTimeout(t); ok({ manda: function (m) { c.postMessage({ para: 'dono', de: eu, m: m }); }, fecha: function () { tchau(); c.close(); } }); } else h.chegou(d.m); };
      c.postMessage({ para: 'dono', de: eu, tipo: 'oi' }); addEventListener('pagehide', tchau);
    });
  }
  function novoPeer(id) { var o = window.__peer; return id ? new Peer(id, o) : new Peer(o); }
  /* h: { entrou(id), chegou(id, msg), saiu(id) } */
  function abreSala(h, cod, vez) {
    cod = cod || sorteia(); vez = vez || 0;
    if (local()) return Promise.resolve(abaDono(cod, h));
    return prazo(carrega('js/lib/peerjs.min.js'), 15000).then(function () {
      var peer = novoPeer(PREFIXO + cod), linhas = {};
      return prazo(new Promise(function (ok, nao) { peer.on('open', ok); peer.on('error', nao); }), 15000).then(function () {
        peer.on('connection', function (c) {
          function cai() { if (linhas[c.peer] === c) { delete linhas[c.peer]; h.saiu(c.peer); } }
          c.on('open', function () { linhas[c.peer] = c; h.entrou(c.peer); });
          c.on('data', function (m) { h.chegou(c.peer, m); }); c.on('close', cai); c.on('error', cai);
          c.on('iceStateChanged', function (s) { if (s === 'failed' || s === 'closed') cai(); });
        });
        peer.on('disconnected', function () { if (!peer.destroyed) setTimeout(function () { try { peer.reconnect(); } catch (e) {} }, 1500); });
        return { codigo: cod, manda: function (id, m) { var c = linhas[id]; if (c && c.open) c.send(m); }, fecha: function () { peer.destroy(); } };
      }, function (e) { peer.destroy(); if (e.type === 'unavailable-id' && vez < 4) return abreSala(h, sorteia(), vez + 1); throw e; });
    });
  }
  /* h: { chegou(msg), caiu() } */
  function entraNaSala(cod, h) {
    if (local()) return abaVisita(cod, h);
    return prazo(carrega('js/lib/peerjs.min.js'), 15000).then(function () {
      var peer = novoPeer(), viva = false, c;
      return prazo(new Promise(function (ok, nao) { peer.on('open', ok); peer.on('error', nao); }), 15000).then(function () {
        c = peer.connect(PREFIXO + cod, { reliable: true, serialization: 'json' });
        return prazo(new Promise(function (ok, nao) { c.on('open', ok); c.on('error', nao); peer.on('error', nao); }), 15000);
      }).then(function () {
        function cai() { if (viva) { viva = false; peer.destroy(); h.caiu(); } }
        viva = true; c.on('data', function (m) { if (viva) h.chegou(m); }); c.on('close', cai); c.on('error', cai); c.on('iceStateChanged', function (s) { if (s === 'failed' || s === 'closed') cai(); });
        return { manda: function (m) { if (c.open) c.send(m); }, fecha: function () { viva = false; peer.destroy(); } };
      }).catch(function (e) { peer.destroy(); throw e; });
    });
  }
  /* a prévia do Claude não deixa ligar aparelhos; um site normal, com https, deixa */
  function podeConectar() { return local() || !!window.RTCPeerConnection && location.protocol !== 'file:' && self.origin !== 'null' && !/(^|\.)(claudeusercontent|claude|claudemcpcontent)\.(com|ai|site)$/.test(location.hostname); }
  function desenhaQR(alvo, texto) {
    return carrega('js/lib/qrcode.js').then(function () {
      var q = qrcode(0, 'M'); q.addData(texto); q.make(); var n = q.getModuleCount(), d = '';
      for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (q.isDark(y, x)) d += 'M' + (x + 3) + ' ' + (y + 3) + 'h1v1h-1z';
      alvo.innerHTML = '<svg viewBox="0 0 ' + (n + 6) + ' ' + (n + 6) + '" role="img" aria-label="QR code para entrar"><path fill="#fff" d="M0 0h' + (n + 6) + 'v' + (n + 6) + 'H0z"/><path fill="#2a0417" shape-rendering="crispEdges" d="' + d + '"/></svg>';
    });
  }
  return { abreSala: abreSala, entraNaSala: entraNaSala, podeConectar: podeConectar, desenhaQR: desenhaQR };
})();
