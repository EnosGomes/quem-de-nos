/* SOM: tudo feito na hora, sem arquivo. Efeitos e música em canais separados. */
var SOM = (function () {
  var CHAVE = 'quem-de-nos-sons', sons = { efeitos: 80, musica: 50, comEfeitos: true, comMusica: true }, LIGA = { efeitos: 'comEfeitos', musica: 'comMusica' }, canal = {}, ac = null, clima = 'sala', prox = 0, passo = 0;
  try { var g = JSON.parse(localStorage.getItem(CHAVE)) || {}; ['efeitos', 'musica'].forEach(function (k) { if (g[k] >= 0 && g[k] <= 100) sons[k] = g[k]; if (typeof g[LIGA[k]] === 'boolean') sons[LIGA[k]] = g[LIGA[k]]; }); } catch (e) {}
  function volume(q) { return sons[LIGA[q]] ? Math.pow(sons[q] / 100, 1.5) : 0; }
  function liga() {
    if (ac) { if (!document.hidden && ac.state !== 'running') ac.resume(); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)(); var fim = ac.createDynamicsCompressor(); fim.connect(ac.destination);
      for (var q in LIGA) { canal[q] = ac.createGain(); canal[q].gain.value = volume(q); canal[q].connect(fim); }
      document.addEventListener('visibilitychange', function () { document.hidden ? ac.suspend() : ac.resume(); });
      prox = ac.currentTime + .1; setInterval(toca, 60);
    } catch (e) { ac = null; }
  }
  function muda(m) { for (var k in m) sons[k] = m[k]; try { localStorage.setItem(CHAVE, JSON.stringify(sons)); } catch (e) {} if (ac) for (var q in LIGA) canal[q].gain.setTargetAtTime(volume(q), ac.currentTime, .03); }
  function nota(f0, f1, dur, vol, tipo, em, onde) {
    if (!ac) return; var t = typeof em === 'number' && onde ? em : ac.currentTime + (em || 0), o = ac.createOscillator(), a = ac.createGain();
    o.type = tipo || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    a.gain.setValueAtTime(.0001, t); a.gain.linearRampToValueAtTime(vol, t + .012); a.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(a); a.connect(canal[onde || 'efeitos']); o.start(t); o.stop(t + dur + .02);
  }
  /* música original: um baixo que anda na ponta dos pés, como quem guarda segredo */
  var BAIXO = [45, 0, 0, 52, 0, 51, 50, 0, 45, 0, 0, 48, 0, 47, 0, 0, 41, 0, 0, 48, 0, 47, 46, 0, 40, 0, 44, 0, 47, 0, 44, 0];
  var CIMA = [0, 0, 69, 0, 72, 0, 0, 0, 0, 0, 71, 0, 69, 0, 0, 0, 0, 0, 69, 0, 65, 0, 0, 0, 0, 0, 68, 0, 71, 0, 0, 0];
  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function toca() {
    if (!ac || ac.state !== 'running') return;
    if (prox < ac.currentTime - .5) prox = ac.currentTime + .05;
    var dur = clima === 'pressa' ? .15 : clima === 'fim' ? .17 : .195;
    while (prox < ac.currentTime + .18) {
      if (clima !== 'silencio' && volume('musica') > 0) {
        var i = passo % 32, b = BAIXO[i], c = CIMA[i];
        if (b) nota(hz(b), hz(b), dur * 1.7, .34, 'triangle', prox, 'musica');
        if (c && (clima !== 'sala' || passo % 64 > 31)) nota(hz(c), hz(c), dur * .8, .09, 'square', prox, 'musica');
        if (i % 4 === 2) nota(2400, 1500, .03, .05, 'square', prox, 'musica');
        if (clima === 'fim' && i % 4 === 0) nota(120, 45, .12, .3, 'sine', prox, 'musica');
      }
      passo++; prox += dur;
    }
  }
  var fx = {
    entra: function () { nota(330, 660, .12, .22, 'triangle'); nota(880, 990, .14, .16, 'triangle', .09); },
    voto: function () { nota(520, 180, .1, .22, 'triangle'); nota(140, 90, .08, .25, 'sine', .08); },
    pergunta: function () { nota(294, 294, .14, .2, 'triangle'); nota(392, 392, .14, .2, 'triangle', .12); nota(587, 587, .3, .2, 'triangle', .24); },
    tique: function () { nota(900, 700, .05, .16, 'square'); },
    rolo: function () { nota(260, 200, .05, .16, 'triangle'); },
    revela: function () { [262, 330, 392, 523].forEach(function (f, i) { nota(f, f, .5, .18, 'triangle', i * .05); }); nota(110, 40, .5, .5, 'sine'); nota(784, 1046, .5, .14, 'triangle', .28); },
    nada: function () { nota(330, 311, .25, .2, 'triangle'); nota(262, 196, .5, .2, 'triangle', .24); },
    fim: function () { [392, 392, 392, 523, 659, 784].forEach(function (f, i) { nota(f, f, i > 2 ? .4 : .1, .2, 'triangle', [0, .12, .24, .36, .54, .72][i]); }); },
    anda: function () { nota(600, 640, .04, .08, 'triangle'); }
  };
  return { sons: sons, liga: liga, muda: muda, fx: fx, clima: function (c) { clima = c; }, tocando: function () { return !!ac && ac.state === 'running'; } };
})();
