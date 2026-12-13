/* =====================================================================
   "📊 Gestão do assistente" (12/12/2026) — tela só do administrador, dentro do 💡 Posso ajudar?.
   O ajudar.js carrega este arquivo só quando o administrador abre a tela. Mostra números (sem nomes), respostas com 👎 sem o nome de
   quem perguntou, erros, ideias e prazos gerais; libera professores e liga ou desliga cada função. O servidor confere tudo de novo.
   ===================================================================== */
(function () {
  var D = null, A = null, caixa = null, sair = null, erroG = '', recado = '', espera = false, abertas = {}, form = { data: '', texto: '' }, marcados = null, vez = 0;
  var NOMES = { preparar: '🧰 Preparar minha conta', turmas: '📚 Cuidar das minhas turmas', prog: '📊 Fazer minha progressão', anual: '📋 Fazer plano e relatório', avisos: '🔔 Avisos e prazos', perguntar: '💡 Perguntar' };

  function esc(t) { return A.esc(t).replace(/'/g, '&#39;'); }
  function n1(n, um, varios) { return n + ' ' + (n === 1 ? um : varios); }
  function bt(a, t, c, k) { return '<button type="button" class="' + (c || 'aj-b1') + '" data-gst="' + a + '"' + (k !== undefined ? ' data-gsk="' + esc(k) + '"' : '') + (espera ? ' disabled' : '') + '>' + t + '</button>'; }
  function sec(id, titulo, n, corpo) { return '<details class="aj-sec" data-gsec="' + id + '"' + (abertas[id] ? ' open' : '') + '><summary>' + titulo + (n === null ? '' : ' (' + n + ')') + '</summary>' + corpo + '</details>'; }
  function nada(t) { return '<p class="aj-cinza">' + t + '</p>'; }

  function htmlFuncao(x) {
    var l = [];
    if (x.f === 'avisos') l.push(x.usam ? n1(x.usam, 'professor usou', 'professores usaram') + ' · ' + n1(x.lembretes, 'lembrete criado', 'lembretes criados') + ' · ' + n1(x.resolvidos, 'aviso resolvido', 'avisos resolvidos') : 'Ninguém criou lembrete nem marcou aviso ainda.');
    else if (!x.usam) l.push('Ninguém usou ainda.');
    else {
      l.push(n1(x.usam, 'professor começou', 'professores começaram') + ' · ' + n1(x.terminaram, 'terminou', 'terminaram') + (x.andando ? ' · ' + x.andando + ' em andamento' : ''));
      if (x.pararam.length) l.push('<b>Onde pararam:</b> ' + x.pararam.map(function (p) { return esc(p.passo) + ' (' + p.n + ')'; }).join(', '));
    }
    if (x.pedidos) l.push('✍ ' + n1(x.pedidos.n - x.pedidos.recusou, 'pedido escrito', 'pedidos escritos') + ' em 30 dias: ' + (x.pedidos.naoEntendeu ? 'não entendeu ' + x.pedidos.naoEntendeu : 'entendeu todos') + (x.pedidos.recusou ? '; o professor disse "não é isso" ' + x.pedidos.recusou + (x.pedidos.recusou === 1 ? ' vez' : ' vezes') : ''));
    if (x.erros) l.push(n1(x.erros, 'erro', 'erros') + ' em 30 dias');
    return '<div class="aj-av ' + (x.desligada ? 'aj-av3' : x.erros ? 'aj-av2' : 'aj-av1') + '"><b>' + NOMES[x.f] + '</b>' + (x.desligada ? ' <span class="aj-avq">desligada</span>' : '') + l.map(function (t) { return '<div>' + t + '</div>'; }).join('') +
      '<div class="aj-bts">' + (x.desligada ? bt('ligar', 'Ligar de novo', 'aj-b1', x.f) : bt('desligar', 'Desligar', 'aj-lk', x.f)) + '</div></div>';
  }
  function htmlQuem() {
    var todos = marcados.indexOf('todos') !== -1;
    return '<div class="aj-cinza" style="margin-top:6px">Vale para Preparar minha conta, Cuidar das minhas turmas, Fazer minha progressão e Fazer plano e relatório. Perguntar e Avisos já são de todos. Você sempre pode.</div>' +
      '<div class="aj-quem"><label><input type="checkbox" data-gslib="todos"' + (todos ? ' checked' : '') + '> <b>Todos os professores</b></label>' +
      D.professores.map(function (p) { return '<label><input type="checkbox" data-gslib="' + esc(p.id) + '"' + (todos || marcados.indexOf(p.id) !== -1 ? ' checked' : '') + (todos ? ' disabled' : '') + '> ' + esc(p.nome) + '</label>'; }).join('') + '</div><div class="aj-bts">' + bt('liberar', 'Salvar quem pode usar') + '</div>';
  }
  function htmlGerais() {
    return (D.gerais.length ? D.gerais.map(function (g) { return '<div class="aj-linha"><span><b>' + esc(g.data) + '</b> · ' + esc(g.texto) + '</span>' + bt('apagar', 'Apagar', 'aj-lk', g.id) + '</div>'; }).join('') : nada('Nenhum prazo geral cadastrado.')) +
      '<div class="aj-campo" style="margin-top:10px"><label for="gsTxt">Novo prazo para todos os professores</label><input id="gsTxt" maxlength="200" placeholder="Entregar os diários na secretaria" value="' + esc(form.texto) + '"></div>' +
      '<div class="aj-campo" style="margin-top:8px"><label for="gsDt">Data</label><input id="gsDt" type="date" value="' + esc(form.data) + '"></div><div class="aj-cinza" style="margin-top:6px">Aparece para todos 30 dias antes.</div><div class="aj-bts">' + bt('criar', 'Criar para todos') + '</div>';
  }
  function htmlTudo() {
    var p = D.perguntas, lib = D.liberados.indexOf('todos') !== -1 ? 'todos os professores' : D.liberados.length ? n1(D.liberados.length, 'professor', 'professores') + ' e você' : 'só você';
    return '<div><b>📊 Gestão do assistente</b> <span class="aj-cinza">· liberado para ' + lib + '</span></div>' +
      '<div class="aj-cinza">Só você vê esta tela. Os números incluem os seus próprios usos. Os usos e erros são contados a partir de 12/12/2026.</div>' +
      (recado ? '<div class="aj-erro aj-neutro" role="status">' + recado + '</div>' : '') + (erroG ? '<div class="aj-erro" role="alert">' + esc(erroG) + '</div>' : '') +
      D.funcoes.map(htmlFuncao).join('') +
      '<div class="aj-av"><b>💡 Perguntar</b><div>' + (p.n ? n1(p.n, 'pergunta', 'perguntas') + ' de ' + n1(p.profs, 'professor', 'professores') + ' em 2 meses · 👍 ' + p.bons + ' · 👎 ' + p.ruins : 'Nenhuma pergunta nos últimos 2 meses.') + '</div></div>' +
      sec('erros', '⚠ Erros dos últimos 30 dias', D.erros.length, D.erros.length ? D.erros.map(function (e) { return '<div class="aj-linha"><span>' + esc(e.texto || 'Erro sem descrição') + '<br><span class="aj-cinza">' + (NOMES[e.f] || esc(e.f)) + ' · ' + n1(e.n, 'vez', 'vezes') + ', ' + n1(e.profs, 'professor', 'professores') + ' · último em ' + esc(e.em) + '</span></span></div>'; }).join('') : nada('Nenhum erro registrado.')) +
      sec('ruins', '👎 Respostas que não ajudaram', D.ruins.length, nada('Sem o nome de quem perguntou. As conversas inteiras não aparecem aqui.') + D.ruins.map(function (r) { return '<div class="aj-linha"><details><summary>' + esc(r.pergunta.slice(0, 110)) + (r.pergunta.length > 110 ? '…' : '') + ' <span class="aj-cinza">' + esc(r.em) + '</span></summary>' + (r.pergunta.length > 110 ? '<p><b>Pergunta:</b> ' + esc(r.pergunta) + '</p>' : '') + '<p><b>Resposta:</b> ' + A.md(r.resposta) + '</p>' + (r.comentario ? '<p><b>O que faltou:</b> ' + esc(r.comentario) + '</p>' : '') + (r.pagina ? '<p class="aj-cinza">' + esc(r.pagina) + '</p>' : '') + '</details></div>'; }).join('')) +
      sec('ideias', '💡 Ideias de melhoria abertas', D.ideias.length, D.ideias.length ? D.ideias.map(function (i) { return '<div class="aj-linha"><span>' + esc(i.ideia) + ' <span class="aj-cinza">' + esc(i.em) + '</span></span></div>'; }).join('') : nada('Nenhuma ideia aberta.')) +
      sec('gerais', '📅 Prazos gerais', D.gerais.length, htmlGerais()) + sec('quem', '👥 Quem pode usar', null, htmlQuem()) +
      '<div class="aj-bts">' + bt('atualizar', 'Atualizar', 'aj-b2') + '</div>';
  }
  function desenhar() {
    if (!caixa) return; var y = caixa.scrollTop;
    caixa.innerHTML = (A.semVoltar ? '' : '<button type="button" class="aj-lk aj-volta" data-gst="sair">← voltar à conversa</button>') + (D ? htmlTudo() : erroG ? '<div class="aj-erro" role="alert">' + esc(erroG) + '</div><div class="aj-bts">' + bt('atualizar', 'Tentar de novo') + '</div>' : '<p class="aj-pensando">Juntando os números…</p>');
    caixa.scrollTop = y;
  }
  function lerTela() {
    if (!caixa) return; caixa.querySelectorAll('[data-gsec]').forEach(function (d) { abertas[d.dataset.gsec] = d.open; });
    var t = document.getElementById('gsTxt'), d = document.getElementById('gsDt'); if (t) form.texto = t.value; if (d) form.data = d.value;
  }
  function receber(x) { D = x; if (!marcados) marcados = x.liberados.slice(); }
  function faz(acao, dados, msg, depois) {
    lerTela(); var minha = ++vez; espera = true; erroG = ''; recado = D ? 'Um momento…' : ''; desenhar();
    return A.chamar(acao, dados || {}).then(function (r) { if (depois) depois(r); return acao === 'assistenteGestao' || acao === 'assistenteDesligar' ? r : A.chamar('assistenteGestao', {}); })
      .then(function (r) { if (minha !== vez) return; receber(r); espera = false; recado = msg || ''; lerTela(); desenhar(); if (msg && caixa) caixa.scrollTop = 0; })
      .catch(function (e) { if (minha !== vez) return; espera = false; recado = ''; erroG = /OCUPADO/.test(e.message) ? 'O sistema está ocupado. Tente de novo em um minuto.' : /Failed to fetch|NetworkError|Load failed/i.test(e.message) ? 'Sem internet agora. Tente de novo.' : e.message; lerTela(); desenhar(); if (caixa) caixa.scrollTop = 0; });
  }
  function clique(ev) {
    var c = ev.target.closest ? ev.target.closest('[data-gslib]') : null;
    if (c) { var id = c.dataset.gslib; marcados = marcados.filter(function (x) { return x !== id; }); if (c.checked) marcados.push(id); if (id === 'todos') { lerTela(); desenhar(); } return; }
    var t = ev.target.closest ? ev.target.closest('[data-gst]') : null; if (!t || t.disabled) return; var a = t.dataset.gst, k = t.dataset.gsk;
    if (a === 'sair') return sair();
    if (a === 'atualizar') return faz('assistenteGestao', {}, '', function (r) { marcados = r.liberados.slice(); });
    if (a === 'desligar') { if (window.confirm('Desligar "' + NOMES[k].replace(/^\S+ /, '') + '" para todos os professores? O que eles já fizeram fica guardado, e você continua podendo usar para testar.')) faz('assistenteDesligar', { funcao: k, desligar: true }, '✓ Desligada para os professores.'); return; }
    if (a === 'ligar') return faz('assistenteDesligar', { funcao: k, desligar: false }, '✓ Ligada de novo.');
    if (a === 'liberar') { if (marcados.indexOf('todos') !== -1 && D.liberados.indexOf('todos') === -1 && !window.confirm('Liberar o assistente para TODOS os professores?')) return; return faz('assistenteLiberar', { ids: marcados }, '✓ Salvo quem pode usar.', function (r) { marcados = r.liberados.slice(); }); }
    if (a === 'apagar') { if (window.confirm('Apagar este prazo para todos os professores?')) faz('prazoApagar', { id: k }, '✓ Prazo apagado.'); return; }
    if (a === 'criar') {
      lerTela(); if (form.texto.trim().length < 3 || !form.data) { erroG = 'Escreva o prazo e escolha a data.'; desenhar(); caixa.scrollTop = 0; return; }
      return faz('prazoCriar', { lista: [{ data: form.data, texto: form.texto }], paraTodos: true }, '✓ Prazo criado para todos.', function () { var x = document.getElementById('gsTxt'), d = document.getElementById('gsDt'); form = { data: '', texto: '' }; if (x) x.value = ''; if (d) d.value = ''; });
    }
  }
  window.GestaoAssistente = {
    abrir: function (box, aoSair, ajuda) { A = ajuda; sair = aoSair; if (caixa !== box) { caixa = box; box.addEventListener('click', clique); } D = null; marcados = null; abertas = {}; erroG = ''; recado = ''; faz('assistenteGestao'); },
    fechar: function () { vez++; if (caixa) { caixa.removeEventListener('click', clique); caixa = null; } }
  };
})();
