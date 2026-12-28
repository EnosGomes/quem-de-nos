/* CELULAR: escreve o nome, vota e, para quem comanda, passa de pergunta e ajusta a TV. O voto some daqui assim que é enviado. */
(function () {
  var m = document.getElementById('m'), linha = null, sala = (/[?&]sala=(\d{5})/.exec(location.search) || [])[1], nome = '', chave, est = null, escolha = null, ajustando = false, visto = 0, tentando = false, erro = '', assinatura = '', saindo = false;
  function le(k) { try { return localStorage.getItem('quem-de-nos-' + k) || ''; } catch (e) { return ''; } }
  function grava(k, v) { try { localStorage.setItem('quem-de-nos-' + k, v); } catch (e) {} }
  /* uma chave por aba nos testes; no celular ela fica guardada para voltar ao mesmo lugar */
  var aba = /canal=/.test(location.search); chave = aba ? '' : le('chave'); if (!chave) { chave = Math.random().toString(36).slice(2) + Date.now().toString(36); if (!aba) grava('chave', chave); }
  function novo(tag, texto, classe) { var e = document.createElement(tag); if (texto != null) e.textContent = texto; if (classe) e.className = classe; return e; }
  function botao(texto, faz, classe) { var b = novo('button', texto, classe); b.type = 'button'; b.onclick = faz; return b; }
  function manda(o) { if (linha) linha.manda(o); }
  function pagina() { while (m.firstChild) m.removeChild(m.firstChild); assinatura = ''; for (var i = 0; i < arguments.length; i++) if (arguments[i]) m.appendChild(arguments[i]); scrollTo(0, 0); }
  function rodape(l, classe) { var d = novo('div', null, 'fim' + (classe ? ' ' + classe : '')); l.forEach(function (b) { if (b) d.appendChild(b); }); return d; }
  function alto() { var d = novo('div', null, 'alto'); d.appendChild(novo('span', est.nome)); d.appendChild(novo('span', est.fase === 'vota' || est.fase === 'revela' ? est.rodada + ' de ' + est.total : 'Quem de Nós?')); return d; }
  function aviso(titulo, texto, b) { pagina(novo('h1', titulo, 'grande'), novo('p', texto), rodape(b || [])); }

  function pedeCodigo(por) {
    var f = novo('form'), l = novo('label', 'Código que aparece na TV'), i = novo('input'); i.id = 'cod'; l.htmlFor = 'cod'; i.inputMode = 'numeric'; i.maxLength = 5; i.autocomplete = 'off';
    var e = novo('p', por || ''); e.id = 'erro'; e.setAttribute('role', 'alert'); f.appendChild(l); f.appendChild(i); f.appendChild(e); var b = novo('button', 'Continuar', 'forte'); f.appendChild(rodape([b]));
    f.onsubmit = function (v) { v.preventDefault(); if (!/^\d{5}$/.test(i.value.trim())) { e.textContent = 'O código tem 5 números.'; return; } sala = i.value.trim(); pedeNome(); }; pagina(novo('h1', 'Quem de Nós?', 'grande'), f);
  }
  function pedeNome(por) {
    var f = novo('form'), l = novo('label', 'Seu nome'), i = novo('input'); i.id = 'nome'; l.htmlFor = 'nome'; i.maxLength = REGRAS.NOME; i.autocomplete = 'off'; i.value = nome || le('nome');
    var e = novo('p', por || ''); e.id = 'erro'; e.setAttribute('role', 'alert'); f.appendChild(l); f.appendChild(i); f.appendChild(e); f.appendChild(rodape([novo('button', 'Entrar', 'forte')]));
    f.onsubmit = function (v) { v.preventDefault(); nome = REGRAS.limpaNome(i.value); if (!nome) { e.textContent = 'Escreva seu nome.'; return; } grava('nome', nome); i.blur(); if (linha) apresenta(); else conecta(); };
    pagina(novo('h1', 'Quem de Nós?', 'grande'), f);
  }
  function apresenta() { manda({ t: 'oi', chave: chave, nome: nome }); }
  function conecta(calado, vez) {
    if (tentando) return; vez = vez || 0; tentando = true; if (!calado) aviso('Entrando...', 'Procurando a TV.');
    REDE.entraNaSala(sala, { chegou: chegou, caiu: caiu }).then(function (l) { tentando = false; linha = l; visto = Date.now(); apresenta(); }, function () {
      tentando = false; linha = null; if (vez < 2) return setTimeout(function () { conecta(true, vez + 1); }, 1200);
      aviso('Não achei a TV', 'Confira se o jogo continua aberto na TV e se o celular está no mesmo Wi-Fi.', [botao('Tentar de novo', function () { conecta(); }, 'forte'), botao('Digitar outro código', function () { pedeCodigo(); })]);
    });
  }
  function caiu() { if (saindo) return; linha = null; if (tentando) return; aviso('Voltando...', 'A conexão com a TV caiu. Estou ligando de novo.'); setTimeout(function () { conecta(true); }, 400); }
  function chegou(d) {
    visto = Date.now(); if (d.t === 'quem') return apresenta(); if (d.t === 'nome') { est = null; return pedeNome(d.por); }
    if (d.t === 'acabou') { saindo = true; if (linha) linha.fecha(); linha = null; return aviso('Até a próxima', 'A TV fechou a sala.'); }
    if (d.t !== 'estado') return; var antes = est; est = d; if (!antes || antes.rodada !== d.rodada || antes.fase !== d.fase) { escolha = null; ajustando = false; if (d.fase === 'vota' && navigator.vibrate) navigator.vibrate(40); }
    pinta();
  }
  setInterval(function () { if (!linha) return; manda({ t: 'vivo' }); if (Date.now() - visto > 9000 && !document.hidden) { var l = linha; linha = null; l.fecha(); caiu(); } }, 2500);
  document.addEventListener('visibilitychange', function () { if (document.hidden) return; acordado(); if (linha) { visto = Math.max(visto, Date.now() - 5000); manda({ t: 'vivo' }); } });
  function acordado() { try { if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(function () {}); } catch (e) {} }

  function pinta() {
    var agora = JSON.stringify([est, ajustando]); if (agora === assinatura) return;
    var y = scrollY, foco = document.activeElement && document.activeElement.getAttribute('data-f'); desenha(); assinatura = agora;
    if (ajustando || est.fase === 'vota') scrollTo(0, y); if (foco) { var f = m.querySelector('[data-f="' + foco + '"]'); if (f) f.focus(); }
  }
  function ajustar() { return est.manda ? botao('Ajustar a TV', function () { ajustando = true; pinta(); }) : null; }
  function desenha() {
    if (ajustando && est.manda) return ajustes();
    if (est.fase === 'sala') {
      var f = est.minimo - est.gente; if (!est.manda) return pagina(alto(), novo('h1', 'Você entrou', 'grande'), novo('p', 'Olhe para a TV. ' + est.chefe + ' começa a partida.'), rodape([]));
      var b = botao('Começar', function () { manda({ t: 'comeca' }); }, 'forte'); b.disabled = f > 0;
      return pagina(alto(), novo('h1', 'Você comanda', 'grande'), novo('p', f > 0 ? (f > 1 ? 'Faltam ' + f + ' pessoas' : 'Falta 1 pessoa') + ' para começar.' : est.gente + ' pessoas na sala. Comece quando todo mundo entrar.'), rodape([b, botao('Regras e tela da TV', function () { ajustando = true; pinta(); })]));
    }
    if (est.fase === 'vota') {
      if (est.votou) return pagina(alto(), novo('h1', 'Voto na urna', 'grande'), novo('p', 'Ninguém vai saber. Olhe para a TV.'), rodape([est.manda && botao('Pular esta pergunta', pula), ajustar()]));
      if (!est.dentro) return pagina(alto(), novo('h1', 'Quase lá', 'grande'), novo('p', 'Você vota a partir da próxima pergunta.'), rodape([ajustar()]));
      var o = novo('div'), v = botao('Votar', function () { if (escolha == null) return; var n = escolha; escolha = null; v.disabled = true; manda({ t: 'voto', rodada: est.rodada, n: n }); }, 'forte'); o.id = 'opcoes'; if (est.opcoes.length < 5) o.className = 'poucas'; v.disabled = escolha == null;
      est.opcoes.forEach(function (p) { var b = botao(p.nome, function () { escolha = p.n; Array.prototype.forEach.call(o.children, function (x) { x.setAttribute('aria-pressed', x === b); }); v.disabled = false; }); b.setAttribute('aria-pressed', escolha === p.n); o.appendChild(b); });
      return pagina(alto(), novo('h1', est.pergunta), o, rodape([v, est.manda && botao('Pular esta pergunta', pula)], 'gruda'));
    }
    if (est.fase === 'revela') return pagina(alto(), novo('h1', 'Olhe para a TV', 'grande'), novo('p', !est.pronto ? 'A urna está abrindo.' : est.manda ? 'Passe quando o grupo parar de rir.' : est.chefe + ' passa para a próxima.'), rodape([est.manda && est.pronto && botao(est.ultima ? 'Ver o ranking' : 'Próxima pergunta', function () { manda({ t: 'proxima' }); }, 'forte'), est.pronto && ajustar()]));
    pagina(alto(), novo('h1', 'Acabou', 'grande'), novo('p', 'O ranking está na TV.'), rodape(est.manda ? [botao('Jogar de novo', function () { manda({ t: 'comeca' }); }, 'forte'), botao('Voltar para a sala', function () { manda({ t: 'sala' }); }), ajustar()] : []));
  }
  function pula() { manda({ t: 'pula', rodada: est.rodada }); }
  function ajustes() {
    var c = novo('div', null, 'passos'); est.ajustes.forEach(function (a) {
      if (a.grupo === 'regras' && est.fase !== 'sala' && est.fase !== 'fim') return;
      var l = novo('div', null, 'passo'), x = botao('−', function () { manda({ t: 'ajuste', id: a.id, dir: -1 }); }), y = botao('+', function () { manda({ t: 'ajuste', id: a.id, dir: 1 }); });
      x.disabled = !a.menos; y.disabled = !a.mais; x.setAttribute('data-f', a.id + '-'); y.setAttribute('data-f', a.id + '+'); x.setAttribute('aria-label', 'Diminuir: ' + a.nome); y.setAttribute('aria-label', 'Aumentar: ' + a.nome); l.appendChild(novo('span', a.nome)); l.appendChild(x); l.appendChild(novo('output', a.valor)); l.appendChild(y); c.appendChild(l);
    });
    pagina(alto(), novo('h1', 'Ajustar a TV'), c, rodape([botao('Pronto', function () { ajustando = false; pinta(); }, 'forte')]));
  }
  acordado(); if (!REDE.podeConectar()) aviso('Abra pelo site do jogo', 'Aqui o celular não consegue falar com a TV.'); else if (sala) pedeNome(); else pedeCodigo();
})();
