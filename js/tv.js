/* TV: é a dona da sala e guarda o jogo todo. Os celulares só mandam nome, voto e comandos. */
(function () {
  function $(i) { return document.getElementById(i); }
  function todos(s, de) { return Array.prototype.slice.call((de || document).querySelectorAll(s)); }
  function novo(tag, texto, classe) { var e = document.createElement(tag); if (texto != null) e.textContent = texto; if (classe) e.className = classe; return e; }
  function vazio(e) { while (e.firstChild) e.removeChild(e.firstChild); return e; }
  function le(k, d) { try { var v = JSON.parse(localStorage.getItem('quem-de-nos-' + k)); return v == null ? d : v; } catch (e) { return d; } }
  function grava(k, v) { try { localStorage.setItem('quem-de-nos-' + k, JSON.stringify(v)); } catch (e) {} }

  var PORTAL = 'https://enosgomes.github.io/tito-games/', noApp = /; wv\)/.test(navigator.userAgent), calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var ajustes = {}, guardado = le('ajustes', {});
  REGRAS.AJUSTES.forEach(function (a) { ajustes[a.id] = a.valores.indexOf(guardado[a.id]) >= 0 ? guardado[a.id] : a.padrao; });
  /* pessoas: { n, chave, nome, linha, viva, visto, vezes, venceu: [] } na ordem em que entraram */
  var rede = null, pessoas = [], seguinte = 1, fase = 'sala', rodada = 0, fila = [], saco = [], atual = null, resultado = null, falta = 0, relogio = null, painel = [];

  /* ---------- tela e tamanho ---------- */
  var raiz = document.documentElement;
  function base() { return Math.min(innerWidth / 1280, innerHeight / 720) * 18.5; }
  function cabe() {
    var t = $(fase === 'vota' ? 'pergunta' : fase), f = ajustes.letras / 100, m = t.querySelector('.meio');
    t.style.setProperty('--bordas', (ajustes.bordas + 1.5) + 'vh ' + (ajustes.bordas + 1.5) + 'vw');
    t.classList.add('medindo');
    for (var i = 0; i < 40; i++) {
      raiz.style.fontSize = base() * f + 'px';
      var alto = 0, cx = m.getBoundingClientRect(), largo = 0; if (!cx.height) break;
      todos('*', m).forEach(function (e) { if (e.closest('svg') || e.tagName === 'I') return; var r = e.getBoundingClientRect(); if (!r.width) return; alto = Math.max(alto, cx.top - r.top, r.bottom - cx.bottom); largo = Math.max(largo, cx.left - r.left - 30, r.right - cx.right - 30); });
      if (alto < 3 && largo < 1 || f < .4) break;
      f *= .96;
    }
    t.classList.remove('medindo');
  }
  function mostra(qual) { ['sala', 'pergunta', 'revela', 'fim'].forEach(function (t) { $(t).hidden = t !== (qual === 'vota' ? 'pergunta' : qual); }); cabe(); }
  addEventListener('resize', cabe); if (document.fonts && document.fonts.ready) document.fonts.ready.then(cabe);

  function mudaAjuste(id, dir) {
    var a = REGRAS.AJUSTES.filter(function (x) { return x.id === id; })[0]; if (!a) return;
    if (a.grupo === 'regras' && fase !== 'sala' && fase !== 'fim') return;
    var i = a.valores.indexOf(ajustes[id]) + (dir > 0 ? 1 : -1); if (i < 0 || i >= a.valores.length) return;
    ajustes[id] = a.valores[i]; guardaAjustes();
  }
  function guardaAjustes() { grava('ajustes', ajustes); pintaAjustes(); cabe(); avisaTodos(); }
  function pintaAjustes() { REGRAS.AJUSTES.forEach(function (a) { var l = document.querySelector('[data-ajuste=' + a.id + ']'), i = a.valores.indexOf(ajustes[a.id]); l.querySelector('output').textContent = a.texto(ajustes[a.id]); var b = l.querySelectorAll('button'); b[0].setAttribute('aria-disabled', i === 0); b[1].setAttribute('aria-disabled', i === a.valores.length - 1); b[0].style.opacity = i ? 1 : .4; b[1].style.opacity = i < a.valores.length - 1 ? 1 : .4; }); }
  REGRAS.AJUSTES.forEach(function (a) {
    var l = novo('div', null, 'passo'), menos = novo('button', '−'), mais = novo('button', '+'); l.setAttribute('data-ajuste', a.id);
    menos.type = mais.type = 'button'; menos.setAttribute('aria-label', 'Diminuir: ' + a.nome); mais.setAttribute('aria-label', 'Aumentar: ' + a.nome);
    menos.onclick = function () { mudaAjuste(a.id, -1); }; mais.onclick = function () { mudaAjuste(a.id, 1); };
    l.appendChild(novo('span', a.nome)); l.appendChild(menos); l.appendChild(novo('output')); l.appendChild(mais);
    document.querySelector('.passos[data-grupo=' + a.grupo + ']').appendChild(l);
  });
  $('padrao').onclick = function () { ajustes.letras = 100; ajustes.bordas = 2; guardaAjustes(); };

  /* ---------- tema ---------- */
  function escuro() { return raiz.getAttribute('data-tema') === 'escuro'; }
  function pintaTema() { todos('.tema').forEach(function (b) { b.textContent = escuro() ? 'Modo claro' : 'Modo escuro'; }); }
  todos('.tema').forEach(function (b) { b.onclick = function () { raiz.setAttribute('data-tema', escuro() ? 'claro' : 'escuro'); try { localStorage.setItem('quem-de-nos-tema', raiz.getAttribute('data-tema')); } catch (e) {} pintaTema(); }; }); pintaTema();

  /* ---------- painéis ---------- */
  function abre(id) { painel.push({ id: id, foco: document.activeElement }); pintaPainel(); var b = $(id).querySelector('.forte'); if (b) b.focus(); }
  function fecha() { var p = painel.pop(); pintaPainel(); if (p && p.foco && p.foco.focus) p.foco.focus(); }
  function fechaTudo() { painel = []; pintaPainel(); }
  function pintaPainel() { var topo = painel.length ? painel[painel.length - 1].id : null; $('veu').hidden = !topo; todos('.painel').forEach(function (p) { p.hidden = p.id !== topo; }); if (topo) $(topo).scrollTop = 0; $('pula').hidden = fase !== 'vota'; }
  todos('[data-abre]').forEach(function (b) { b.onclick = function () { abre('p-' + b.getAttribute('data-abre')); }; });
  todos('.volta').forEach(function (b) { b.onclick = fecha; });

  /* ---------- Tito Games ---------- */
  todos('[data-tito]').forEach(function (l) { var b = novo('button', null, 'tito'); b.type = 'button'; b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8M6 9v11h12V9M10 20v-6h4v6"/></svg>Tito Games'; l.appendChild(b); });
  todos('.tito').forEach(function (b) { b.hidden = noApp; b.onclick = function () { if (pessoas.length) abre('irTito'); else location.href = PORTAL; }; });
  $('titoVai').onclick = function () { pessoas.forEach(function (p) { manda(p, { t: 'acabou' }); }); setTimeout(function () { if (rede) rede.fecha(); location.href = PORTAL; }, 250); };
  addEventListener('pageshow', function (e) { if (e.persisted) location.reload(); });

  /* ---------- som ---------- */
  function pintaSom() {
    todos('[data-canal]').forEach(function (l) { var q = l.getAttribute('data-canal'), on = SOM.sons[q === 'efeitos' ? 'comEfeitos' : 'comMusica'], b = l.querySelector('button'); l.querySelector('input').value = SOM.sons[q]; l.querySelector('output').textContent = SOM.sons[q] + '%'; b.textContent = on ? 'Ligado' : 'Desligado'; b.setAttribute('aria-pressed', on); });
    $('mudo').textContent = SOM.sons.comEfeitos || SOM.sons.comMusica ? 'Desligar os dois' : 'Ligar os dois';
  }
  todos('[data-canal]').forEach(function (l) {
    var q = l.getAttribute('data-canal'), k = q === 'efeitos' ? 'comEfeitos' : 'comMusica', i = l.querySelector('input');
    i.oninput = function () { var m = {}; m[q] = +i.value; m[k] = true; SOM.muda(m); pintaSom(); }; i.onchange = function () { if (q === 'efeitos') SOM.fx.voto(); };
    l.querySelector('button').onclick = function () { var m = {}; m[k] = !SOM.sons[k]; SOM.muda(m); pintaSom(); };
  });
  $('mudo').onclick = function () { var v = !(SOM.sons.comEfeitos || SOM.sons.comMusica); SOM.muda({ comEfeitos: v, comMusica: v }); pintaSom(); }; pintaSom();
  ['click', 'keydown'].forEach(function (n) { addEventListener(n, function () { SOM.liga(); setTimeout(function () { $('semSom').hidden = SOM.tocando(); }, 200); }, true); });

  /* setas do controle da TV ou do teclado: anda para o botão mais perto naquela direção */
  addEventListener('keydown', function (e) {
    var k = e.key, d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k], a = document.activeElement;
    if (k === 'Escape' || k === 'GoBack' || k === 'BrowserBack' || e.keyCode === 10009 || e.keyCode === 461) { e.preventDefault(); if (painel.length) fecha(); else if (fase === 'vota' || fase === 'revela') abre('p-pausa'); return; }
    if (!d || a && a.type === 'range' && d[0]) return; e.preventDefault();
    var onde = painel.length ? $(painel[painel.length - 1].id) : $(fase === 'vota' ? 'pergunta' : fase), l = todos('button,input', onde).filter(function (b) { return !b.disabled && b.getClientRects().length; });
    if (l.indexOf(a) < 0) { if (l.length) (onde.querySelector('.forte:not(:disabled)') || l[0]).focus(); return; }
    var r = a.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, melhor = null, menor = 1e9;
    l.forEach(function (b) { if (b === a) return; var q = b.getBoundingClientRect(), x = q.left + q.width / 2 - cx, y = q.top + q.height / 2 - cy, reto = x * d[0] + y * d[1], lado = Math.abs(d[0] ? y : x); if (reto < 5 || d[0] && lado > r.height) return; var c = reto + lado * 1.5; if (c < menor) { menor = c; melhor = b; } });
    if (melhor) { melhor.focus(); SOM.fx.anda(); }
  });

  /* ---------- pessoas e celulares ---------- */
  function vivas() { return pessoas.filter(function (p) { return p.viva; }); }
  function chefe() { return vivas()[0] || null; }
  function dona(n) { return pessoas.filter(function (p) { return p.n === n; })[0]; }
  function manda(p, m) { if (rede && p.linha) rede.manda(p.linha, m); }
  function texto(q) { var x = dona(q.quem); return q.pergunta.replace(/\{x\}/g, x ? x.nome : q.nome); }
  function estadoDe(p) {
    var c = chefe(), m = { t: 'estado', fase: fase, nome: p.nome, manda: p === c, chefe: c ? c.nome : '', gente: vivas().length, minimo: REGRAS.MINIMO, rodada: rodada, total: fila.length };
    if (p === c) m.ajustes = REGRAS.AJUSTES.map(function (a) { var i = a.valores.indexOf(ajustes[a.id]); return { id: a.id, grupo: a.grupo, nome: a.nome, valor: a.texto(ajustes[a.id]), menos: i > 0, mais: i < a.valores.length - 1 }; });
    if (fase === 'vota') { m.pergunta = texto(atual); m.votou = !!atual.jaVotou[p.n]; m.dentro = atual.votam.indexOf(p.n) >= 0; m.opcoes = atual.opcoes.map(function (n) { return { n: n, nome: dona(n).nome + (n === p.n ? ' (você)' : '') }; }); }
    if (fase === 'revela') { m.pronto = !!(resultado && resultado.pronto); m.ultima = rodada >= fila.length; }
    return m;
  }
  function avisaTodos() { vivas().forEach(function (p) { manda(p, estadoDe(p)); }); }
  function mudouGente() { pintaSala(); avisaTodos(); if (fase === 'vota') { pintaConta(); confere(); } }

  var gancho = {
    entrou: function () {},
    saiu: function (id) { pessoas.forEach(function (p) { if (p.linha === id) cai(p); }); },
    chegou: function (id, m) {
      if (!m || typeof m !== 'object') return;
      var p = pessoas.filter(function (x) { return x.linha === id; })[0];
      if (m.t === 'oi') return entra(id, m);
      if (!p) return rede.manda(id, { t: 'quem' });
      p.visto = Date.now(); if (!p.viva) { p.viva = true; mudouGente(); }
      if (m.t === 'vivo') return rede.manda(id, { t: 'vivo' });
      if (m.t === 'voto') return vota(p, m.rodada, m.n);
      if (p !== chefe()) return;
      if (m.t === 'comeca' && (fase === 'sala' || fase === 'fim')) comeca();
      else if (m.t === 'proxima' && fase === 'revela') proxima();
      else if (m.t === 'pula' && fase === 'vota' && m.rodada === rodada) pulaRodada();
      else if (m.t === 'sala' && fase === 'fim') paraSala();
      else if (m.t === 'ajuste') mudaAjuste(m.id, m.dir);
    }
  };
  function entra(id, m) {
    var chave = String(m.chave || '').slice(0, 40), nome = REGRAS.limpaNome(m.nome), p = pessoas.filter(function (x) { return x.chave === chave; })[0];
    if (!chave) return;
    if (!nome) return rede.manda(id, { t: 'nome', por: '' });
    if (pessoas.some(function (x) { return x !== p && REGRAS.igual(x.nome, nome); })) return rede.manda(id, { t: 'nome', por: 'Já tem ' + nome + ' na sala. Use um apelido.' });
    if (!p) {
      if (pessoas.length >= REGRAS.MAXIMO) return rede.manda(id, { t: 'nome', por: 'A sala está cheia: o máximo é ' + REGRAS.MAXIMO + ' pessoas.' });
      p = { n: seguinte++, chave: chave, vezes: 0, venceu: [] }; pessoas.push(p); SOM.fx.entra();
    }
    p.nome = nome; p.linha = id; p.viva = true; p.visto = Date.now(); mudouGente();
  }
  function cai(p) { if (!p.viva) return; p.viva = false; if (fase === 'sala') setTimeout(function () { if (!p.viva && fase === 'sala') { pessoas = pessoas.filter(function (x) { return x !== p; }); mudouGente(); } }, 20000); mudouGente(); }
  setInterval(function () { var t = Date.now(); vivas().forEach(function (p) { if (t - p.visto > 12000) cai(p); }); }, 2000);

  /* ---------- sala ---------- */
  function pintaSala() {
    var g = vivas().length, f = REGRAS.MINIMO - g, u = vazio($('nomes'));
    pessoas.forEach(function (p) { var l = novo('li', p.nome, 'bilhete gordo' + (p.viva ? '' : ' fora')); if (p.pintada) l.style.animation = 'none'; p.pintada = true; u.appendChild(l); });
    $('quemEsta').textContent = !g ? 'Esperando a primeira pessoa' : f > 0 ? g + (g > 1 ? ' pessoas' : ' pessoa') + ' na sala. ' + (f > 1 ? 'Faltam ' : 'Falta ') + f : g + ' pessoas na sala. ' + chefe().nome + ' pode começar pelo celular';
    $('comeca').disabled = f > 0; if (fase === 'sala') cabe();
  }
  function abreRede() {
    var q = $('qr');
    if (!REDE.podeConectar()) { vazio(q).appendChild(novo('p', 'O QR code só funciona no site publicado do jogo.')); return; }
    var velho = null; try { velho = sessionStorage.getItem('quem-de-nos-sala'); } catch (e) {}
    vazio(q).appendChild(novo('p', 'Abrindo a sala...'));
    REDE.abreSala(gancho, velho).then(function (r) {
      rede = r; try { sessionStorage.setItem('quem-de-nos-sala', r.codigo); } catch (e) {}
      var u = new URL('celular.html', location.href); $('endereco').textContent = (u.host + u.pathname).replace(/^www\./, ''); u.searchParams.set('sala', r.codigo); if (/canal=/.test(location.search)) u.searchParams.set('canal', '1');
      $('codigo').textContent = r.codigo; $('entrar').hidden = false;
      return REDE.desenhaQR(q, u.href).then(cabe);
    }).catch(function () { var b = novo('button', 'Tentar de novo', 'forte'), p = novo('p', 'Não consegui abrir a sala. Confira a internet da TV.'); b.onclick = abreRede; vazio(q); p.appendChild(novo('br')); p.appendChild(novo('br')); p.appendChild(b); q.appendChild(p); });
  }
  function paraSala() { fechaTudo(); para(); fase = 'sala'; pessoas = pessoas.filter(function (p) { return p.viva; }); atual = resultado = null; SOM.clima('sala'); mostra('sala'); mudouGente(); }

  /* ---------- partida ---------- */
  function para() { clearInterval(relogio); relogio = null; }
  function comeca() {
    if (vivas().length < REGRAS.MINIMO) return; fechaTudo();
    pessoas = pessoas.filter(function (p) { return p.viva; }); pessoas.forEach(function (p) { p.vezes = 0; p.venceu = []; });
    fila = REGRAS.monta(PERGUNTAS, ajustes.tipo, ajustes.quantas, le('usadas', [])); saco = []; rodada = 0; atual = null; proxima();
  }
  function proxima() {
    para(); fechaTudo(); if (rodada >= fila.length) return acaba();
    if (vivas().length < REGRAS.MINIMO - 1) return acaba();
    var s = REGRAS.sorteiaAssunto(saco, vivas().map(function (p) { return p.n; }), atual && atual.quem); saco = s.saco;
    var pergunta = fila[rodada++], usadas = le('usadas', []).filter(function (p) { return p !== pergunta; }); usadas.push(pergunta); grava('usadas', usadas.slice(-80));
    atual = { quem: s.quem, nome: dona(s.quem).nome, pergunta: pergunta, votam: vivas().map(function (p) { return p.n; }), opcoes: REGRAS.embaralha(pessoas.filter(function (p) { return p.n !== s.quem; }).map(function (p) { return p.n; })), jaVotou: {}, soma: {}, votos: 0 };
    fase = 'vota'; resultado = null; falta = ajustes.tempo; todos('.numero').forEach(function (e) { e.textContent = 'Pergunta ' + rodada + ' de ' + fila.length; });
    poePergunta($('pergunta').querySelector('h2')); todos('#urna i').forEach(function (i) { i.parentNode.removeChild(i); }); $('relogio').textContent = falta || ''; $('relogio').className = 'gordo';
    pintaConta(); mostra('vota'); SOM.clima('vota'); SOM.fx.pergunta(); avisaTodos();
    var antes = Date.now();
    relogio = setInterval(function () {
      var t = Date.now(), d = (t - antes) / 1000; antes = t; if (!ajustes.tempo || painel.length || atual.fechou) return;
      var n = Math.ceil(falta); falta -= Math.min(d, 1); var m = Math.max(0, Math.ceil(falta)); if (m === n) return; $('relogio').textContent = m;
      if (m <= 5) { $('relogio').className = 'gordo pouco'; SOM.clima('pressa'); if (m) SOM.fx.tique(); } if (!m) fechaVotos();
    }, 200);
  }
  function poePergunta(h) { vazio(h); var partes = atual.pergunta.split('{x}'); partes.forEach(function (p, i) { h.appendChild(document.createTextNode(p)); if (i < partes.length - 1) h.appendChild(novo('mark', dona(atual.quem).nome)); }); }
  function esperados() { return atual.votam.filter(function (n) { return atual.jaVotou[n] || dona(n).viva; }).length; }
  function pintaConta() { $('conta').textContent = atual.votos ? atual.votos + ' de ' + esperados() + ' já votaram' : 'Vote no celular. Ninguém vai saber.'; }
  function vota(p, r, n) {
    if (fase !== 'vota' || r !== rodada || atual.fechou || atual.jaVotou[p.n] || atual.votam.indexOf(p.n) < 0 || atual.opcoes.indexOf(n) < 0) return;
    atual.jaVotou[p.n] = true; atual.soma[n] = (atual.soma[n] || 0) + 1; atual.votos++; /* daqui em diante ninguém liga o voto à pessoa */
    $('urna').appendChild(novo('i')); SOM.fx.voto(); pintaConta(); manda(p, estadoDe(p)); confere();
  }
  function confere() { if (!atual || atual.fechou) return; if (atual.votos && atual.votos >= esperados()) { atual.fechou = true; var a = atual; setTimeout(function () { if (atual === a && fase === 'vota') fechaVotos(); }, 900); } }
  function pulaRodada() { proxima(); }
  function fechaVotos() {
    para(); fechaTudo(); var r = REGRAS.apura(atual.soma); atual.soma = null; atual.jaVotou = {}; resultado = r; fase = 'revela';
    poePergunta($('revela').querySelector('h2')); vazio($('picado')); $('proxima').style.visibility = 'hidden'; $('proxima').textContent = rodada >= fila.length ? 'Ver o ranking' : 'Próxima pergunta';
    $('rotulo').textContent = 'Abrindo a urna...'; var deu = vazio($('deu')); deu.className = 'rola'; var b = novo('span', '', 'bilhete'), nomes = atual.opcoes.map(function (n) { return dona(n).nome; }), a = atual; deu.appendChild(b);
    /* mede com o nome mais comprido para nada pular de tamanho */
    b.textContent = nomes.slice().sort(function (x, y) { return y.length - x.length; })[0]; SOM.clima('silencio'); mostra('revela'); avisaTodos();
    var i = 0, vezes = calmo ? 3 : 18;
    (function roda() { if (atual !== a || fase !== 'revela') return; if (i >= vezes) return revela(); b.textContent = nomes[i % nomes.length]; SOM.fx.rolo(); setTimeout(roda, 55 + i * i * 1.15); i++; })();
  }
  function revela() {
    var deu = vazio($('deu')), r = resultado; r.pronto = true;
    if (r.quem.length) {
      $('rotulo').textContent = r.tipo === 'empate' ? 'Deu empate' : 'O grupo escolheu'; deu.className = 'caiu' + (r.quem.length > 1 ? ' dois' : '');
      r.quem.forEach(function (n) { var p = dona(n); p.vezes++; p.venceu.push(texto(atual)); deu.appendChild(novo('span', p.nome, 'bilhete')); }); SOM.fx.revela();
      if (!calmo) for (var i = 0; i < 40; i++) { var c = novo('i'); c.style.cssText = 'left:' + Math.random() * 100 + '%;background:var(--' + ['papel', 'marca', 'urna'][i % 3] + ');animation-duration:' + (1.8 + Math.random() * 2) + 's;animation-delay:' + Math.random() * .5 + 's'; $('picado').appendChild(c); }
    } else { $('rotulo').textContent = ''; deu.className = ''; deu.appendChild(novo('p', r.tipo === 'poucos' ? 'Poucos votos. Essa fica em segredo.' : 'Os votos se espalharam. Ninguém levou essa.')); SOM.fx.nada(); }
    $('proxima').style.visibility = ''; cabe(); if (!painel.length) $('proxima').focus(); avisaTodos(); setTimeout(function () { if (fase === 'revela') SOM.clima('sala'); }, 1200);
  }
  function acaba() {
    para(); fechaTudo(); fase = 'fim'; atual = null; var l = REGRAS.ranking(pessoas), c = vazio($('campea')), o = vazio($('lista')), topo = l.filter(function (p) { return p.lugar === 1 && p.vezes; });
    if (topo.length) {
      c.className = topo.length > 2 ? 'varios' : ''; topo.slice(0, 6).forEach(function (p) { c.appendChild(novo('span', p.nome, 'bilhete')); });
      if (topo.length === 1) { c.appendChild(novo('h3', 'O grupo escolheu ' + topo[0].nome + ' em')); var u = novo('ul'); REGRAS.embaralha(dona(topo[0].n).venceu).slice(0, 3).forEach(function (q) { u.appendChild(novo('li', q)); }); c.appendChild(u); }
      else c.appendChild(novo('h3', 'Empate no primeiro lugar'));
    } else c.appendChild(novo('h3', 'Nenhuma foi escolhida desta vez.'));
    o.className = l.length > 7 ? 'muitos' : '';
    l.forEach(function (p) { var i = novo('li'); i.appendChild(novo('span', p.lugar)); i.appendChild(novo('span', p.nome)); i.appendChild(novo('span', p.vezes === 1 ? '1 vez' : p.vezes + ' vezes')); o.appendChild(i); });
    mostra('fim'); SOM.clima('fim'); SOM.fx.fim(); $('denovo').focus(); avisaTodos();
  }
  $('comeca').onclick = $('denovo').onclick = function () { if (vivas().length < REGRAS.MINIMO) return paraSala(); comeca(); }; $('proxima').onclick = proxima; $('voltaSala').onclick = $('sai').onclick = paraSala; $('acaba').onclick = acaba; $('pula').onclick = pulaRodada;

  /* ---------- começo ---------- */
  function acordada() { try { if (navigator.wakeLock && !document.hidden) navigator.wakeLock.request('screen').catch(function () {}); } catch (e) {} } document.addEventListener('visibilitychange', acordada); acordada();
  $('temCodigo').onclick = function () { location.href = 'celular.html'; };
  pintaAjustes(); mostra('sala'); pintaSala(); $('comeca').focus(); abreRede();
  if (/iPhone|iPod|Android.*Mobile/.test(navigator.userAgent) && !/TV|Tizen|Web0S|webOS|BRAVIA|AFT/i.test(navigator.userAgent)) abre('p-celular');
})();
