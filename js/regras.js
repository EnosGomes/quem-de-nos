/* REGRAS, sem nada de tela. O voto nunca é guardado junto de quem votou: há uma lista de quem já votou e,
   separada, a soma de cada pessoa. As duas são apagadas quando a rodada termina. */
var REGRAS = (function () {
  var MINIMO = 4, MAXIMO = 12, VOTOS_MINIMOS = 3, NOME = 12;
  var AJUSTES = [
    { id: 'quantas', grupo: 'regras', nome: 'Perguntas', valores: [6, 10, 15, 20, 30], padrao: 10, texto: String },
    { id: 'tempo', grupo: 'regras', nome: 'Tempo para votar', valores: [15, 30, 45, 60, 0], padrao: 30, texto: function (v) { return v ? v + ' s' : 'Sem tempo'; } },
    { id: 'tipo', grupo: 'regras', nome: 'Tipo de pergunta', valores: ['leves', 'mistura', 'picantes'], padrao: 'leves', texto: function (v) { return { leves: 'Leves', mistura: 'Misturadas', picantes: 'Picantes' }[v]; } },
    { id: 'letras', grupo: 'tela', nome: 'Tamanho de tudo', valores: [60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160], padrao: 100, texto: function (v) { return v + '%'; } },
    { id: 'bordas', grupo: 'tela', nome: 'Espaço nas bordas', valores: [0, 1, 2, 3, 4, 5, 6, 7, 8], padrao: 2, texto: function (v) { return v + '%'; } }
  ];
  function embaralha(l) { l = l.slice(); for (var i = l.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = l[i]; l[i] = l[j]; l[j] = t; } return l; }
  function limpaNome(s) { return String(s == null ? '' : s).replace(/[^\p{L}\p{N} .'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, NOME).trim(); }
  function igual(a, b) { function f(s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); } return f(a) === f(b); }
  /* minhas primeiro; depois as que ainda não saíram neste aparelho */
  function monta(banco, tipo, quantas, usadas) {
    var resto = tipo === 'leves' ? banco.LEVES : tipo === 'picantes' ? banco.PICANTES : banco.LEVES.concat(banco.PICANTES);
    function nova(p) { return usadas.indexOf(p) < 0; }
    function velha(p) { return !nova(p); }
    var fila = embaralha(banco.MINHAS.filter(nova)).concat(embaralha(resto.filter(nova)), embaralha(banco.MINHAS.concat(resto).filter(velha)));
    return embaralha(fila.slice(0, quantas));
  }
  /* cada pessoa é assunto uma vez antes de alguém repetir, e nunca duas vezes seguidas */
  function sorteiaAssunto(saco, ids, ultimo) {
    var vivos = saco.filter(function (i) { return ids.indexOf(i) >= 0; });
    if (!vivos.length) { vivos = embaralha(ids); if (vivos[0] === ultimo && vivos.length > 1) vivos.push(vivos.shift()); }
    return { quem: vivos[0], saco: vivos.slice(1) };
  }
  function apura(soma) {
    var total = 0, maior = 0, k, quem = [];
    for (k in soma) { total += soma[k]; if (soma[k] > maior) maior = soma[k]; }
    if (total < VOTOS_MINIMOS) return { tipo: 'poucos', quem: [] };
    for (k in soma) if (soma[k] === maior) quem.push(+k);
    if (quem.length > 3) return { tipo: 'espalhou', quem: [] };
    return { tipo: quem.length > 1 ? 'empate' : 'venceu', quem: embaralha(quem) };
  }
  /* pessoas: [{ n, nome, vezes }]. Quem empata fica no mesmo lugar */
  function ranking(pessoas) {
    var l = pessoas.slice().sort(function (a, b) { return b.vezes - a.vezes || a.nome.localeCompare(b.nome); }), lugar = 0;
    return l.map(function (p, i) { if (!i || p.vezes !== l[i - 1].vezes) lugar = i + 1; return { n: p.n, nome: p.nome, vezes: p.vezes, lugar: lugar }; });
  }
  return { MINIMO: MINIMO, MAXIMO: MAXIMO, AJUSTES: AJUSTES, NOME: NOME, embaralha: embaralha, limpaNome: limpaNome, igual: igual, monta: monta, sorteiaAssunto: sorteiaAssunto, apura: apura, ranking: ranking };
})();
if (typeof module !== 'undefined') module.exports = REGRAS;
