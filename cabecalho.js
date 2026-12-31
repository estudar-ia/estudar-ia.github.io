/* Cabeçalho único do Aula por IA (igual em todas as páginas): Sair no alto à direita, nome/e-mail/papel alinhados à direita,
   atalho (Prova por IA no Aula por IA; Aula por IA nas demais), ☰ Mais funções, Mensagens e Configurações.
   Uso: <div id="cabUnico"></div> no topo da página + <script src="cabecalho.js?v=1"></script>; a página pode chamar
   CabUnico.montar(elemento, sessao) quando já tiver a sessão (senão o próprio arquivo busca). */
(function () {
  'use strict';
  var BACKEND = 'https://script.google.com/macros/s/AKfycbyK-YXssnq1iBhqVAPMl4BlccH7eI1-0U9EqqOKV7vgK0qJSe9rgo51XZKxK45V2gOj/exec';
  var pagina = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  function token() { try { return localStorage.getItem('ip_token') || sessionStorage.getItem('ip_token') || ''; } catch (e) { return ''; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  var css = document.createElement('style');
  css.textContent =
    '.cabU{position:relative;text-align:right;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;padding-top:34px;min-width:200px;margin-left:auto}' +
    '.cabU .cabSair{position:absolute;top:0;right:0;background:#fff;color:#17389C;border:1.5px solid #17389C;border-radius:4px;padding:4px 12px;font-size:12.5px;font-weight:bold;cursor:pointer;box-shadow:none}' +
    '.cabU .cabSair:hover{background:#eef2fa;transform:none;box-shadow:none}' +
    '.cabU .cabNome{display:block;font-weight:bold;font-size:14px}' +
    '.cabU .cabMail{display:block;opacity:.85;word-break:break-all}' +
    '.cabU a{color:inherit}' +
    '.cabU details.cabMais{display:inline-block;position:relative}' +
    '.cabU details.cabMais>summary{display:inline;cursor:pointer;text-decoration:underline;list-style:none}' +
    '.cabU details.cabMais>summary::-webkit-details-marker{display:none}' +
    '.cabU .cabLista{position:absolute;right:0;top:1.7em;z-index:60;background:#fff;color:#0E2A5C;border:1px solid #c9d3e6;border-radius:8px;box-shadow:0 6px 18px rgba(0,0,0,.18);width:max-content;min-width:230px;max-width:calc(100vw - 24px);text-align:left;padding:4px 0}' +
    '.cabU .cabLista a,.cabU .cabLista span{display:block;padding:9px 14px;font-size:14.5px;text-decoration:none;color:#1a3a8f;white-space:normal}' +
    '.cabU .cabLista a:hover{background:#eef2fa}.cabU .cabLista span{color:#888}' +
    '.cabU .cabBts{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:8px}' +
    '.cabU .cabBts a{display:inline-flex;align-items:center;gap:6px;background:#fff;color:#17389C;border:1.5px solid #17389C;border-radius:4px;padding:6px 13px;font-size:13px;font-weight:bold;text-decoration:none}' +
    '.cabUPai{margin-left:auto}' +   // sem espaço ao lado do título, o bloco cai para a linha de baixo e continua à direita
    '@media (max-width:520px){.cabU{width:100%;min-width:0}.cabUPai{width:100%}}';
  document.head.appendChild(css);

  function semAula(s) { return !!(s && s.acesso && s.acesso.estado === 'semaula'); }   // autorizado sem o Aula por IA (Controle de cadastros)
  function itensMais(prof) {
    return prof ? [['aulas.html', '🏫 Aula por IA'], ['provas.html', '📝 Prova por IA'], ['pesquisa.html', '🔬 Pesquisa e Projetos'], ['laboratorio.html', '🧪 Laboratórios'], ['aulas.html?diario=1', '📋 Preencher o diário automaticamente'],
      ['progressao.html?docs=1', '📂 Meus certificados'],
      ['progressao.html', '📊 Progressão / Relatório'], ['curriculo.html', '📄 Currículo e Lattes'], ['index.html', '🎙️ Estudar com IA']]
      : [['curriculo.html?docs=1', '📂 Meus certificados'], ['index.html', '🎙️ Estudar com IA (Avaliador)'], ['extensao.html', '⏱️ Carga horária de extensão'],
        ['entrevista.html', '💼 Treino de entrevista'], ['curriculo.html', '📄 Currículo e Lattes'], ['pesquisa.html', '🔬 Pesquisa e Projetos'], ['laboratorio.html', '🧪 Laboratórios'], ['instalar.html', '📱 Instalar no celular'], ['aulas.html', '🏫 Aula por IA']];
  }
  // 🔄 a revisão da madrugada corrigiu uma resposta da IA: a pessoa (ou o grupo) vê uma vez, no alto da página
  function mostrarCorrecoes(el) {
    if (document.getElementById('cabCorrecoes')) return;
    var pedir = function (acao, d) { return fetch(BACKEND, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ acao: acao, dados: Object.assign({ token: token() }, d || {}) }) }).then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.ok) throw new Error(j && j.erro || 'sem resposta'); return j.resultado; }); };
    pedir('minhasCorrecoesIA').then(function (r) {
      var l = r && r.lista || []; if (!l.length || document.getElementById('cabCorrecoes')) return;
      var cx = document.createElement('section'); cx.id = 'cabCorrecoes'; cx.setAttribute('role', 'status');
      cx.style.cssText = 'box-sizing:border-box;max-width:760px;margin:12px auto;padding:14px 16px;background:#fff;color:#1f2937;border:1px solid #c9d3e6;border-left:5px solid #17389C;border-radius:8px;font:15px/1.5 Arial,Helvetica,sans-serif;text-align:left;overflow-wrap:anywhere';
      var ln = function (r, t) { return t ? '<div style="margin-top:4px"><b>' + r + '</b> ' + esc(t) + '</div>' : ''; };
      cx.innerHTML = '<div style="font-weight:bold;font-size:16px">🔄 ' + (l.length > 1 ? l.length + ' respostas da IA foram corrigidas' : 'Uma resposta da IA foi corrigida') + '</div>' +
        '<div style="font-size:13px;color:#4b5563">Correção feita por IA, na revisão da madrugada. Se discordar, fale com o professor.</div>' +
        l.map(function (x) { return '<div style="margin-top:10px;padding-top:10px;border-top:1px solid #e5e7eb"><div style="font-size:13px;color:#4b5563">' + esc(x.onde) + ' · ' + esc(x.em) + '</div>' + ln('A IA disse:', '“' + x.antes + '”') + ln('O certo é:', x.certo) + ln('Vale rever:', x.rever) + (x.fonte ? '<div style="font-size:13px;color:#4b5563;margin-top:4px">Fonte: ' + esc(x.fonte) + '</div>' : '') + '</div>'; }).join('') +
        '<div style="margin-top:12px;display:flex;flex-wrap:wrap;gap:10px;align-items:center"><button type="button" style="background:#17389C;color:#fff;border:0;border-radius:6px;padding:10px 18px;font:bold 15px Arial,Helvetica,sans-serif;cursor:pointer">Entendi</button><span>Obrigado! Estamos melhorando a plataforma juntos!</span></div>';
      cx.querySelector('button').addEventListener('click', function () { cx.remove(); pedir('correcaoIAVista', { ids: l.map(function (x) { return x.id; }) }).catch(function () { /* volta na próxima abertura */ }); });
      var topo = (el.closest && el.closest('header')) || el; topo.parentNode.insertBefore(cx, topo.nextSibling);
    }).catch(function () { /* o aviso nunca atrapalha a página */ });
  }
  function montar(el, s) {
    if (!el || !s || !s.logado) return;
    if (s.correcoesIA) mostrarCorrecoes(el);
    el.classList.add('cabUPai');   // no celular ocupa a linha toda: nome e Sair encostam à direita
    var comoAluno = false; try { comoAluno = !!s.professor && sessionStorage.getItem('ip_como_aluno') === '1'; } catch (e) { /* segue */ }
    var prof = !!s.professor && !comoAluno;
    var atalho = pagina === 'aulas.html' ? (prof ? '<a href="provas.html">Prova por IA</a> · ' : '<a href="curriculo.html?docs=1">📂 Meus certificados</a> · ') : '<a href="aulas.html">Aula por IA</a> · ';
    if (semAula(s) && pagina !== 'aulas.html') atalho = '';
    var aqui = pagina + location.search; var lista = itensMais(prof).filter(function (x) { return !(semAula(s) && x[0] === 'aulas.html') && x[0] !== aqui && !(x[0] === pagina && !location.search); });
    el.innerHTML = '<div class="cabU"><button type="button" class="cabSair">Sair</button>' +
      '<span class="cabNome">' + esc(s.nome) + '</span>' + (s.email ? '<span class="cabMail">' + esc(s.email) + (prof ? ' · professor' : comoAluno ? ' · <b>👁️ vendo como aluno</b>' : ' · conta de aluno') + '</span>' : '') +
      (comoAluno ? '<button type="button" class="cabVoltarProf" style="display:block;margin:2px 0 4px auto;background:#F5C518;color:#0E2A5C;border:1.5px solid #0E2A5C;border-radius:4px;padding:3px 10px;font-size:12.5px;font-weight:bold;cursor:pointer">↩ Voltar à visão de professor</button>' : '') +
      atalho + '<details class="cabMais"><summary>☰ Mais funções</summary><div class="cabLista">' + lista.map(function (x) { return '<a href="' + x[0] + '">' + x[1] + '</a>'; }).join('') + '</div></details>' +
      (pagina === 'aulas.html' || document.getElementById('btMensagens') ? '' : '<div class="cabBts">' + (semAula(s) ? '' : '<a href="aulas.html?msgs=1">✉️ Mensagens</a>') + '<a href="' + (prof ? 'aulas.html?aba=cfg' : 'index.html?conta=1') + '">⚙️ Configurações</a></div>') + '</div>';
    // a página já tem o seu "Mensagens" (ex.: Prova por IA): Configurações vai ao lado dele
    var bm = document.getElementById('btMensagens');
    if (pagina !== 'aulas.html' && bm && !document.getElementById('cabBtConfig')) {
      var cfg = document.createElement('a'); cfg.id = 'cabBtConfig'; cfg.className = bm.className.replace(/\boculto\b/, '');
      cfg.href = prof ? 'aulas.html?aba=cfg' : 'index.html?conta=1'; cfg.textContent = '⚙️ Configurações'; cfg.style.marginLeft = '8px';
      if (bm.parentNode.classList && !bm.parentNode.classList.contains('btsTopo')) { var w = document.createElement('div'); w.className = 'btsTopo'; w.style.cssText = 'margin-left:auto;display:flex;gap:8px;flex-wrap:wrap'; bm.parentNode.insertBefore(w, bm); w.appendChild(bm); w.appendChild(cfg); bm.style.marginLeft = '0'; cfg.style.marginLeft = '0'; }
      else bm.parentNode.insertBefore(cfg, bm.nextSibling);
    }
    var vp = el.querySelector('.cabVoltarProf');
    if (vp) vp.addEventListener('click', function () {
      try { sessionStorage.removeItem('ip_como_aluno'); localStorage.setItem('aulas_visao', 'prof'); } catch (e) { /* segue */ }
      if (pagina === 'aulas.html' && typeof window.trocarVisao === 'function') window.trocarVisao('prof'); else location.href = 'aulas.html';
    });
    var det = el.querySelector('details.cabMais');
    document.addEventListener('click', function (e) { if (det.open && !det.contains(e.target)) det.open = false; });
    // o menu nunca sai da tela: abre colado no link e, se não couber, encosta na borda direita da tela
    det.addEventListener('toggle', function () {
      var l = det.querySelector('.cabLista'); if (!det.open || !l) return;
      l.style.position = 'absolute'; l.style.left = 'auto'; l.style.right = '0'; l.style.top = '1.7em';
      var rr = l.getBoundingClientRect();
      if (rr.left < 8 || rr.right > window.innerWidth - 8) {
        var s = det.querySelector('summary').getBoundingClientRect();
        l.style.position = 'fixed'; l.style.top = Math.round(s.bottom + 6) + 'px'; l.style.right = '10px'; l.style.left = 'auto';
      }
    });
    window.addEventListener('scroll', function () { if (det.open && det.querySelector('.cabLista').style.position === 'fixed') det.open = false; }, { passive: true });
    el.querySelector('.cabSair').addEventListener('click', function () {
      try { if (typeof window.desligarAvisosAoSair === 'function') window.desligarAvisosAoSair(token()); } catch (e) { /* segue */ }
      try { localStorage.removeItem('ip_token'); sessionStorage.removeItem('ip_token'); localStorage.removeItem('aulas_visao'); sessionStorage.removeItem('ip_como_aluno'); } catch (e) { /* segue */ }
      location.href = 'index.html';
    });
  }
  function buscarEMontar(el) {
    var t = token(); if (!t || !el) return;
    // SessaoPagina: a resposta do login desta página, aproveitada pelo ajudar.js (um pedido a menos ao abrir)
    window.SessaoPagina = fetch(BACKEND, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ acao: 'sessao', dados: { token: t } }) })
      .then(function (r) { return r.json(); }).then(function (j) { return j && j.ok ? j.resultado : null; }).catch(function () { return null; });
    window.SessaoPagina.then(function (r) { if (r) montar(el, r); }).catch(function () {});
  }
  window.CabUnico = { montar: montar, buscarEMontar: buscarEMontar, itensMais: itensMais };
  // páginas com <div id="cabUnico"> montam sozinhas
  var alvo = document.getElementById('cabUnico');
  if (alvo) buscarEMontar(alvo);
})();
