/* =====================================================================
   "💬 Avisar" — o mesmo botão em todas as páginas (Aulas, Prova por IA, Progressão, Entrevista, Avaliador…)
   Aluno ou professor manda: 🐞 erro, ❌ conteúdo errado ou 💡 sugestão. A tela em que ele estava vai junto.
   O servidor faz a triagem na hora (IA) e avisa o administrador (e, se for conteúdo, o professor da matéria);
   a revisão da madrugada investiga. Quem mandou recebe "recebido" e, se o aviso for aproveitado, a resposta.
   Também anota no servidor os erros que só o navegador vê (ex.: a voz derrubada pelo Google).
   Cada página pode completar o contexto com window.contextoAvisoPagina() (ex.: aula e passo abertos).
   O administrador também usa: os avisos dele vão direto para a revisão da madrugada.
   ===================================================================== */
(function () {
  var BACKEND = 'https://script.google.com/macros/s/AKfycbyK-YXssnq1iBhqVAPMl4BlccH7eI1-0U9EqqOKV7vgK0qJSe9rgo51XZKxK45V2gOj/exec';
  function tokenAtual() { try { return localStorage.getItem('ip_token') || sessionStorage.getItem('ip_token') || ''; } catch (e) { return ''; } }
  function chamar(acao, dados) {
    dados = dados || {}; dados.token = tokenAtual();
    return fetch(BACKEND, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ acao: acao, dados: dados }) })
      .then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) throw new Error(j.erro === 'SESSAO' ? 'Sua sessão expirou. Entre de novo.' : (j.erro || 'Não deu para enviar.')); return j.resultado; });
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // ---------- erros que só o navegador vê ----------
  var enviados = 0;
  window.reportarErroTela = function (onde, msg, ctx) {
    window.ULTIMO_ERRO = { msg: String(onde) + ': ' + String(msg || '').slice(0, 180), em: new Date().toLocaleTimeString() };
    if (!tokenAtual() || enviados >= 8) return;   // no máximo 8 por página aberta
    enviados++;
    chamar('erroCliente', { onde: onde, mensagem: String(msg || ''), contexto: Object.assign({ pagina: location.pathname.split('/').pop() || 'index.html' }, ctx || {}) }).catch(function () {});
  };
  window.addEventListener('error', function (e) { if (e && e.message && !/Script error/i.test(e.message)) window.reportarErroTela('erro de programa na página', e.message + (e.filename ? ' (' + String(e.filename).split('/').pop() + ':' + e.lineno + ')' : '')); });
  // erro dentro de uma resposta do servidor (promessa): o navegador não diz o arquivo nem a linha,
  // então tiramos do "stack" o primeiro lugar do nosso código (ex.: aulas.html:3301) para a revisão achar a causa
  function linhaDoErro(r) {
    var st = r && r.stack ? String(r.stack).split('\n') : [];
    for (var i = 0; i < st.length; i++) { var x = st[i].match(/([^\/\s()@]+\.(?:html|js))(?:\?[^:\s)]*)?:(\d+)/); if (x) return ' (' + x[1] + ':' + x[2] + ')'; }
    return '';
  }
  window.addEventListener('unhandledrejection', function (e) { var m = e && e.reason && (e.reason.message || String(e.reason)); if (m && !/sessão expirou|Failed to fetch|NetworkError|Load failed/i.test(m)) window.reportarErroTela('erro de programa na página', m + linhaDoErro(e.reason)); });
  // a última mensagem de erro que apareceu na tela (as páginas usam a classe "erro") vai junto no aviso
  try {
    new MutationObserver(function (lista) {
      lista.forEach(function (m) { (m.addedNodes || []).forEach(function (n) {
        if (n.nodeType !== 1) return;
        var el = n.classList && n.classList.contains('erro') ? n : (n.querySelector && n.querySelector('.erro'));
        if (el && el.textContent && el.textContent.trim().length > 3 && !el.closest('#avisoFundo')) {
          window.ULTIMO_ERRO = { msg: el.textContent.trim().slice(0, 200), em: new Date().toLocaleTimeString() };
          // erro de programa que a página mostrou em vermelho (não estourou no navegador): também vai para o servidor
          if (/Cannot (read|set) propert|is not a function|is not defined|is not iterable/.test(el.textContent)) window.reportarErroTela('erro de programa na página', el.textContent.trim().slice(0, 200));
        }
      }); });
    }).observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) { /* navegador antigo */ }

  // ---------- contexto: onde a pessoa estava ----------
  function contexto() {
    var c = { pagina: location.pathname.split('/').pop() || 'index.html', titulo: document.title, largura: window.innerWidth, celular: /Mobi|Android|iPhone/i.test(navigator.userAgent) };
    try { var abas = Array.prototype.slice.call(document.querySelectorAll('[aria-pressed="true"]')).map(function (b) { return b.textContent.trim().slice(0, 40); }).filter(Boolean).slice(0, 4); if (abas.length) c.abas = abas; } catch (e) {}
    try { if (typeof window.contextoAvisoPagina === 'function') Object.assign(c, window.contextoAvisoPagina() || {}); } catch (e) {}
    if (window.ULTIMO_ERRO) c.ultimoErro = window.ULTIMO_ERRO;
    return c;
  }

  // ---------- o botão e a janela ----------
  var TIPOS = [['erro', '🐞 Algo deu erro', 'travou, não carregou, a voz não funcionou…'], ['conteudo', '❌ Conteúdo errado', 'questão com gabarito errado, aula ou documento com informação errada…'], ['sugestao', '💡 Sugestão', 'uma ideia para melhorar']];
  var ADMIN = false;   // o administrador tem também "🛠 Implementar agora" (conversa com o Claude e implementa na hora)
  var IMPLEMENTAR = ['implementar', '🛠 Implementar agora', 'conversar com o Claude sobre uma mudança e implementar na hora'];
  function lerConversa() { try { return JSON.parse(localStorage.getItem('av_conversa') || '[]'); } catch (e) { return []; } }
  function gravarConversa(l) { try { localStorage.setItem('av_conversa', JSON.stringify(l.slice(-30))); } catch (e) {} }
  function lerVistos() { try { return JSON.parse(localStorage.getItem('avisos_vistos') || '{}'); } catch (e) { return {}; } }
  function pintarBotao(b, temNovidade) { b.innerHTML = '💬 Avisar' + (temNovidade ? ' <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#c62828;margin-left:3px"></span>' : ''); }
  function criarBotao() {
    if (document.getElementById('btAvisoAluno')) return;
    var b = document.createElement('button'); b.type = 'button'; b.id = 'btAvisoAluno';
    b.title = 'Avisar um erro, um conteúdo errado ou mandar uma sugestão';
    b.style.cssText = 'position:fixed;left:12px;bottom:12px;max-width:calc(100% - 24px);z-index:9998;border:1px solid #c9d3e3;border-radius:999px;padding:8px 13px;font-size:13.5px;background:#fff;color:#1f2a44;box-shadow:0 2px 8px rgba(0,0,0,.18);cursor:pointer;font-family:inherit';
    pintarBotao(b, false);
    document.body.appendChild(b);
    b.addEventListener('click', abrir);
    chamar('meusAvisos', {}).then(function (l) { var v = lerVistos(); pintarBotao(b, (l || []).some(function (a) { return a.resposta && !v[a.id]; })); }).catch(function () {});
  }
  function abrir() {
    if (document.getElementById('avisoFundo')) return;
    var ctx = contexto(), tipo = '';
    var fundo = document.createElement('div'); fundo.id = 'avisoFundo';
    fundo.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:10000;display:flex;align-items:flex-end;justify-content:center;font-family:inherit';
    var onde = [ctx.materia, ctx.aula ? 'aula "' + ctx.aula.titulo + '", passo ' + ctx.aula.passo : '', ctx.questao ? 'questão sobre ' + ctx.questao.tema : ''].filter(Boolean).join(' · ') || ('a tela em que você está (' + ctx.titulo + ')');
    var bt = 'border:1px solid #c9d3e3;border-radius:10px;background:#fff;color:#1f2a44;cursor:pointer;font-family:inherit';
    fundo.innerHTML = '<div style="background:#fff;color:#1f2a44;width:100%;max-width:520px;max-height:92vh;overflow:auto;border-radius:14px 14px 0 0;padding:16px 16px 20px;box-sizing:border-box;font-size:15px">' +
      '<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:16px">💬 Avisar ou sugerir</b><button type="button" id="avFechar" style="border:0;background:none;font-size:20px;cursor:pointer" aria-label="Fechar">✕</button></div>' +
      '<p style="margin:6px 0 10px;color:#4b5563">O que você quer mandar?</p><div style="display:grid;gap:8px">' +
      (ADMIN ? TIPOS.concat([IMPLEMENTAR]) : TIPOS).map(function (t) { return '<button type="button" data-avtipo="' + t[0] + '" style="' + bt + ';text-align:left;padding:10px 12px"><b>' + t[1] + '</b><br><span style="font-size:12.5px;color:#4b5563">' + t[2] + '</span></button>'; }).join('') + '</div>' +
      '<div id="avComum"><textarea id="avTexto" maxlength="1500" style="margin-top:10px;min-height:96px;width:100%;box-sizing:border-box;font-family:inherit;font-size:15px;padding:8px;border:1px solid #c9d3e3;border-radius:8px" placeholder="Conte o que aconteceu ou a sua ideia (uma frase já ajuda)"></textarea>' +
      '<p style="margin:6px 0 0;font-size:12.5px;color:#4b5563">Vai junto, para ajudar a achar o problema: ' + esc(onde) + (ctx.ultimoErro ? ' e o último erro que apareceu' : '') + '.</p></div>' +
      '<div style="display:flex;gap:10px;align-items:center;margin-top:10px"><button type="button" id="avEnviar" disabled style="border:0;border-radius:10px;background:#17389C;color:#fff;padding:9px 18px;font-size:15px;cursor:pointer;font-family:inherit">Enviar</button>' +
      '<button type="button" id="avMeus" style="border:0;background:none;color:#17389C;text-decoration:underline;cursor:pointer;font-size:14px;font-family:inherit">Meus avisos</button></div><div id="avMsg"></div><div id="avLista"></div>' +
      (ADMIN ? '<div id="avChat" style="display:none;margin-top:10px"><div id="avChatLista" style="max-height:46vh;overflow:auto;display:grid;gap:8px"></div>' +
        '<textarea id="avChatTxt" maxlength="3000" style="margin-top:10px;min-height:80px;width:100%;box-sizing:border-box;font-family:inherit;font-size:15px;padding:8px;border:1px solid #c9d3e3;border-radius:8px" placeholder="Diga o que quer mudar (ou responda ao Claude)"></textarea>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px"><button type="button" id="avChatEnviar" style="border:0;border-radius:10px;color:#fff;padding:9px 16px;font-size:15px;cursor:pointer;font-family:inherit;background:#17389C">Enviar</button>' +
        '<button type="button" id="avImplementar" style="border:0;border-radius:10px;color:#fff;padding:9px 16px;font-size:15px;cursor:pointer;font-family:inherit;background:#1e6b3a">✅ Implementar</button>' +
        '<button type="button" id="avNova" style="border:0;background:none;color:#17389C;text-decoration:underline;cursor:pointer;font-size:14px;font-family:inherit">nova conversa</button></div><div id="avChatMsg"></div></div>' : '') + '</div>';
    document.body.appendChild(fundo);
    // a janela usa a largura VISÍVEL da tela (algumas páginas são mais largas que o celular e esticariam a janela)
    try { var vis = document.documentElement.clientWidth || window.innerWidth, card = fundo.firstElementChild, w = Math.min(520, vis);
      fundo.style.justifyContent = 'flex-start'; card.style.maxWidth = w + 'px'; card.style.marginLeft = Math.max(0, (vis - w) / 2) + 'px'; } catch (e) {}
    var $ = function (id) { return document.getElementById(id); };
    // fechar (✕ ou clique fora): se há texto digitado, pergunta antes, para não perder o que foi escrito
    var temTexto = function () { return ['avTexto', 'avChatTxt'].some(function (id) { var t = $(id); return t && t.value.trim(); }); };
    var fechar = function () { if (temTexto() && !window.confirm('Fechar esta janela? O que você escreveu e ainda não enviou será apagado.')) return; fundo.remove(); };
    var apertouFora = false;   // só conta como "clique fora" se o clique começou e terminou fora da janela (arrastar para selecionar texto não fecha)
    fundo.addEventListener('mousedown', function (e) { apertouFora = e.target === fundo; });
    fundo.addEventListener('click', function (e) { if (e.target === fundo && apertouFora) fechar(); apertouFora = false; });
    $('avFechar').addEventListener('click', fechar);
    var pode = function () { $('avEnviar').disabled = !tipo || $('avTexto').value.trim().length < 5; $('avEnviar').style.opacity = $('avEnviar').disabled ? .5 : 1; };
    pode();
    // "🛠 Implementar agora" (só o administrador): conversa de ida e volta com o Claude; no fim, "✅ Implementar" programa e publica na hora
    var desenharChat = function () {
      var l = lerConversa(), box = $('avChatLista'); if (!box) return;
      box.innerHTML = l.length ? l.map(function (m) { var eu = m.papel !== 'ia';
        return '<div style="padding:8px 10px;border-radius:10px;font-size:14.5px;white-space:pre-wrap;' + (eu ? 'background:#e8eefc;margin-left:24px' : 'background:#f3f4f6;margin-right:24px') + '"><b style="font-size:12.5px;color:#4b5563">' + (eu ? 'Você' : 'Claude') + '</b><br>' + esc(m.texto) + '</div>'; }).join('')
        : '<p style="color:#4b5563;font-size:14px;margin:0">Conte a mudança que você quer. O Claude responde com a proposta; vocês conversam até decidir e, quando estiver bom, é só clicar em <b>✅ Implementar</b>: ele programa e publica na hora.</p>';
      box.scrollTop = box.scrollHeight;
      // o botão fica clicável (com o visual de sempre); sem resposta do Claude ainda, o clique explica o que fazer
      var bi = $('avImplementar'); bi.style.opacity = l.some(function (m) { return m.papel === 'ia'; }) ? 1 : .5;
    };
    var modo = function () {
      var chat = tipo === 'implementar', c = $('avChat');
      $('avComum').style.display = chat ? 'none' : ''; $('avEnviar').style.display = chat ? 'none' : ''; if (c) c.style.display = chat ? '' : 'none';
      if (chat) desenharChat();
    };
    var msgChat = function (t, erro) { $('avChatMsg').innerHTML = t ? '<div style="margin-top:8px;padding:8px 10px;border-radius:8px;background:' + (erro ? '#fdecea;color:#b3261e' : '#e8f5ec;color:#1e6b3a') + '">' + esc(t) + '</div>' : ''; };
    if (ADMIN) {
      $('avChatEnviar').addEventListener('click', function () {
        var t = $('avChatTxt').value.trim(), b = this; if (t.length < 3) return;
        var l = lerConversa(); l.push({ papel: 'eu', texto: t }); gravarConversa(l); $('avChatTxt').value = ''; desenharChat();
        b.disabled = true; b.textContent = 'O Claude está pensando…'; msgChat('');
        // o Claude leva de 30 s a alguns minutos: a página pergunta de novo até a resposta chegar (o mesmo pedido não dispara de novo)
        var tent = 0, perguntar = function () {
          return chamar('conversaMudanca', { mensagens: l, contexto: ctx }).then(function (r) {
            if (r && r.aguardando && ++tent <= 30) { b.textContent = 'O Claude está pensando… (' + Math.max(1, Math.round(tent * 0.5)) + ' min)'; return new Promise(function (ok) { setTimeout(ok, 3000); }).then(perguntar); }
            if (r && r.aguardando) throw new Error('O Claude está demorando mais que o normal. Clique em Enviar de novo daqui a pouco: a resposta pronta é aproveitada.');
            var l2 = lerConversa(); l2.push({ papel: 'ia', texto: r.resposta }); gravarConversa(l2); desenharChat();
          });
        };
        perguntar().catch(function (e) { msgChat(e.message, true); }).then(function () { b.disabled = false; b.textContent = 'Enviar'; });
      });
      $('avImplementar').addEventListener('click', function () {
        var l = lerConversa(), b = this;
        if ($('avChatTxt').value.trim()) { msgChat('Você escreveu uma mensagem que ainda não foi enviada. Clique primeiro em "Enviar" e espere a resposta do Claude; depois clique em ✅ Implementar.', true); return; }
        if (!l.some(function (m) { return m.papel === 'ia'; })) { msgChat('Primeiro escreva a mudança que você quer e clique em "Enviar". Quando o Claude responder com a proposta, aí sim clique em ✅ Implementar.', true); return; }
        if (!window.confirm('Implementar agora o que foi combinado nesta conversa? O Claude programa, testa e publica sozinho (o robô volta à versão anterior se o servidor falhar).')) return;
        b.disabled = true; b.textContent = 'Enviando…';
        chamar('conversaImplementar', { mensagens: l, contexto: ctx }).then(function (r) { gravarConversa([]); desenharChat(); msgChat(r.mensagem); })
          .catch(function (e) { msgChat(e.message, true); }).then(function () { b.disabled = false; b.textContent = '✅ Implementar'; desenharChat(); });
      });
      $('avNova').addEventListener('click', function () { if (lerConversa().length && !window.confirm('Apagar esta conversa e começar outra?')) return; gravarConversa([]); desenharChat(); msgChat(''); });
    }
    fundo.querySelectorAll('[data-avtipo]').forEach(function (b) { b.addEventListener('click', function () {
      // um chat só (12/12/2026): onde existe o 💡 Posso ajudar?, a conversa com o Claude é lá; aqui fica para as outras páginas e para uma conversa antiga começada aqui
      if (b.dataset.avtipo === 'implementar' && !lerConversa().length && !temTexto() && window.PossoAjudar && window.PossoAjudar.claude && window.PossoAjudar.claude()) { fundo.remove(); return; }
      tipo = b.dataset.avtipo; modo(); fundo.querySelectorAll('[data-avtipo]').forEach(function (x) { x.style.outline = x === b ? '2px solid #17389C' : 'none'; }); pode(); $('avTexto').focus(); }); });
    $('avTexto').addEventListener('input', pode);
    $('avEnviar').addEventListener('click', function () {
      var b = this; b.disabled = true; b.textContent = 'Enviando…';
      chamar('avisoEnviar', { tipo: tipo, texto: $('avTexto').value, contexto: ctx }).then(function (r) {
        $('avMsg').innerHTML = '<div style="margin-top:8px;padding:8px 10px;border-radius:8px;background:#e8f5ec;color:#1e6b3a">' + esc(r.mensagem) + '</div>';
        $('avTexto').value = ''; b.textContent = 'Enviar'; window.ULTIMO_ERRO = null; pode();
      }).catch(function (e) { b.disabled = false; b.textContent = 'Enviar'; $('avMsg').innerHTML = '<div style="margin-top:8px;padding:8px 10px;border-radius:8px;background:#fdecea;color:#b3261e">' + esc(e.message) + '</div>'; });
    });
    $('avMeus').addEventListener('click', function () {
      var box = $('avLista'); box.innerHTML = '<p style="color:#4b5563">Carregando…</p>';
      chamar('meusAvisos', {}).then(function (l) {
        var v = lerVistos();
        box.innerHTML = l.length ? l.map(function (a) { if (a.resposta) v[a.id] = 1;
          return '<div style="border-top:1px solid #e5e7eb;padding:8px 0;font-size:14px"><span style="color:#6b7280;font-size:12.5px">' + esc(a.em) + '</span><br>' + esc(a.texto) +
            (a.resposta ? '<div style="margin-top:6px;padding:6px 9px;border-radius:8px;background:#e8f5ec;color:#1e6b3a">↩ ' + esc(a.resposta) + '</div>' : '<div style="color:#6b7280;font-size:12.5px">recebido</div>') + '</div>'; }).join('') : '<p style="color:#4b5563">Você ainda não mandou avisos.</p>';
        try { localStorage.setItem('avisos_vistos', JSON.stringify(v)); } catch (e) {}
        var bb = document.getElementById('btAvisoAluno'); if (bb) pintarBotao(bb, false);
      }).catch(function (e) { box.innerHTML = '<p style="color:#b3261e">' + esc(e.message) + '</p>'; });
    });
  }
  // mostra o botão para quem está logado (o administrador também: os avisos dele vão para a revisão da madrugada)
  var tentativas = 0;
  function iniciar() {
    if (!document.body) { setTimeout(iniciar, 300); return; }
    if (!tokenAtual()) { if (++tentativas < 40) setTimeout(iniciar, 1500); return; }   // espera o login da página
    chamar('sessao', { sala: codigoSala(), pedir: true }).then(function (s) {
      try { if (s && s.logado !== false) localStorage.removeItem('ip_sala'); } catch (e) { /* segue */ }
      if (s && s.entrouPelaSala) { location.reload(); return; }   // a conta acabou de ser liberada: a página carrega de novo, já aberta
      if (s && s.logado !== false) { if (s.acesso && (s.acesso.estado !== 'semaula' || /\/(aulas|provas|trilha)\.html$/.test(location.pathname))) { mostrarAcesso(s); return; } ADMIN = !!s.admin; criarBotao(); } }).catch(function () {});
  }
  // código do QR Code da sala (guardado pela página que o QR abriu); vale por um dia
  function codigoSala() { try { var p = (localStorage.getItem('ip_sala') || '').split('|'); return p[0] && Date.now() - Number(p[1]) < 86400000 ? p[0] : ''; } catch (e) { return ''; } }
  // ---------- cadastro congelado ou bloqueado pela gestão (controle de cadastros, 10/12/2026) ----------
  // Cobre a página inteira: congelado pede a identificação; bloqueado só avisa. O servidor também recusa as ações.
  function sairDaConta() {
    try { localStorage.removeItem('ip_token'); sessionStorage.removeItem('ip_token'); localStorage.removeItem('aulas_visao'); sessionStorage.removeItem('ip_como_aluno'); } catch (e) { /* segue */ }
    location.href = 'index.html';
  }
  function mostrarAcesso(s) {
    if (document.getElementById('aczFundo')) return;
    var a = s.acesso, f = document.createElement('div');
    f.id = 'aczFundo'; f.setAttribute('role', 'dialog'); f.setAttribute('aria-modal', 'true');
    f.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(14,42,92,.92);overflow:auto;display:flex;align-items:flex-start;justify-content:center;padding:24px 12px;font-family:Arial,Helvetica,sans-serif';
    var campo = 'display:block;width:100%;box-sizing:border-box;margin:3px 0 10px;padding:9px;font-size:15px;border:1px solid #c9d3e6;border-radius:6px';
    var corpo;
    if (a.estado === 'bloqueado') {
      corpo = '<h2 style="margin:0 0 10px;color:#b3261e">⛔ Acesso bloqueado</h2><p style="font-size:15px;line-height:1.5">A gestão da plataforma não reconheceu este cadastro (' + esc(s.email) + ') como de alguém da instituição, e o acesso foi bloqueado.</p><p style="font-size:15px;line-height:1.5">Se for engano, fale com a coordenação do seu curso.</p>';
    } else if (a.estado === 'semaula') {
      corpo = '<h2 style="margin:0 0 10px;color:#1a5fb4">🏫 Aula por IA não liberado</h2><p style="font-size:15px;line-height:1.5">A sua conta (' + esc(s.email) + ') está autorizada na plataforma, mas sem o Aula por IA e a Prova por IA. Você pode usar:</p>' +
        [['index.html', '🎙️ Estudar com IA'], ['https://www.engalimentos.com.br/programas', '💻 Software e downloads'], ['curriculo.html', '📄 Currículo e Lattes'], ['entrevista.html', '💼 Treino de entrevista'], ['extensao.html', '⏱️ Carga horária de extensão']]
          .map(function (x) { return '<a href="' + x[0] + '" style="display:block;padding:11px 12px;margin:6px 0;border:1px solid #c9d3e6;border-radius:8px;color:#17389C;font-size:15px;font-weight:bold;text-decoration:none">' + x[1] + '</a>'; }).join('') +
        '<p style="font-size:14px;line-height:1.5;color:#4b5563">Se você é aluno de alguma disciplina, fale com o seu professor.</p>';
    } else if (a.estado === 'pendente' && a.identificou) {
      corpo = '<h2 style="margin:0 0 10px;color:#1a5fb4">⏳ Aguardando autorização</h2><p style="font-size:15px;line-height:1.5">Recebemos o seu pedido e a gestão já foi avisada. Assim que ela autorizar, a plataforma abre para você.</p>' +
        '<button type="button" id="aczDeNovo" style="width:100%;padding:12px;font-size:16px;font-weight:bold;background:#17389C;color:#fff;border:0;border-radius:8px;cursor:pointer">Já fui autorizado? Verificar</button>';
    } else if (a.identificou) {
      corpo = '<h2 style="margin:0 0 10px;color:#1a5fb4">🪪 Identificação recebida</h2><p style="font-size:15px;line-height:1.5">Obrigado! A gestão vai conferir o seu cadastro e liberar o acesso. Enquanto isso, o acesso às aulas continua congelado. Volte mais tarde.</p>';
    } else {
      corpo = '<h2 style="margin:0 0 10px;color:#1a5fb4">' + (a.estado === 'pendente' ? '👋 Conta criada! Falta a autorização' : '🔒 Identifique-se para continuar') + '</h2>' +
        (a.estado === 'pendente' ? '<p style="font-size:15px;line-height:1.5;margin:0 0 12px">A gestão já foi avisada do seu cadastro. Diga quem você é para ela autorizar mais rápido. <b>Até lá, a plataforma fica fechada.</b></p><p style="font-size:14px;line-height:1.5;margin:0 0 12px;color:#4b5563">📱 Está em sala? Aponte a câmera para o QR code do professor: a sua conta abre na hora.</p>' : '<p style="font-size:15px;line-height:1.5;margin:0 0 12px">A gestão da plataforma está conferindo os cadastros, para que só pessoas da instituição usem as aulas. Diga quem você é: a gestão vai conferir e liberar o seu acesso. <b>Até lá, o acesso às aulas fica congelado.</b></p>') +
        '<label style="font-size:14px;font-weight:bold">Nome completo<input id="aczNome" type="text" maxlength="120" style="' + campo + '" value="' + esc(s.nome) + '"></label>' +
        '<label style="font-size:14px;font-weight:bold">Vínculo com a instituição<select id="aczVinculo" style="' + campo + '"><option value="">escolha…</option><option>Aluno(a) de graduação</option><option>Aluno(a) de pós-graduação</option><option>Aluno(a) do ensino técnico</option><option>Professor(a) ou servidor(a)</option><option>Ex-aluno(a)</option><option>Outro</option></select></label>' +
        '<label style="font-size:14px;font-weight:bold">Matrícula <span style="font-weight:normal;color:#4b5563">(se tiver)</span><input id="aczMatricula" type="text" maxlength="40" style="' + campo + '"></label>' +
        '<label style="font-size:14px;font-weight:bold">Curso<input id="aczCurso" type="text" maxlength="120" style="' + campo + '" placeholder="ex.: Engenharia de Alimentos"></label>' +
        '<label style="font-size:14px;font-weight:bold">Recado para a gestão <span style="font-weight:normal;color:#4b5563">(opcional)</span><textarea id="aczTexto" maxlength="600" rows="3" style="' + campo + '" placeholder="ex.: sou aluno da disciplina de Química de Alimentos com o professor…"></textarea></label>' +
        '<button type="button" id="aczEnviar" style="width:100%;padding:12px;font-size:16px;font-weight:bold;background:#17389C;color:#fff;border:0;border-radius:8px;cursor:pointer">Enviar identificação</button><div id="aczMsg" style="margin-top:8px;font-size:14px"></div>';
    }
    f.innerHTML = '<div style="background:#fff;color:#0E2A5C;border-radius:12px;max-width:460px;width:100%;padding:20px;box-shadow:0 10px 30px rgba(0,0,0,.35)">' + corpo +
      '<button type="button" id="aczSair" style="margin-top:14px;background:#fff;color:#17389C;border:1.5px solid #17389C;border-radius:6px;padding:8px 14px;font-size:14px;font-weight:bold;cursor:pointer">Sair desta conta</button></div>';
    document.body.appendChild(f);
    try { document.documentElement.style.overflow = 'hidden'; } catch (e) { /* segue */ }
    document.getElementById('aczSair').addEventListener('click', sairDaConta);
    var dn = document.getElementById('aczDeNovo'); if (dn) dn.addEventListener('click', function () { location.reload(); });
    var b = document.getElementById('aczEnviar');
    if (b) b.addEventListener('click', function () {
      var v = function (id) { return document.getElementById(id).value.trim(); }, msg = document.getElementById('aczMsg');
      if (v('aczNome').length < 5) { msg.innerHTML = '<span style="color:#b3261e">Escreva o seu nome completo.</span>'; return; }
      if (!v('aczVinculo')) { msg.innerHTML = '<span style="color:#b3261e">Escolha o seu vínculo com a instituição.</span>'; return; }
      b.disabled = true; msg.textContent = 'Enviando…';
      chamar('acessoIdentificar', { nome: v('aczNome'), vinculo: v('aczVinculo'), matricula: v('aczMatricula'), curso: v('aczCurso'), texto: v('aczTexto') })
        .then(function (r) { f.remove(); s.acesso = { estado: r.estado, identificou: true }; if (r.estado === 'liberado') location.reload(); else mostrarAcesso(s); })
        .catch(function (e) { b.disabled = false; msg.innerHTML = '<span style="color:#b3261e">' + esc(e.message) + '</span>'; });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
