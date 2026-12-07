/* =====================================================================
   "💡 Posso ajudar?" — o assistente do professor (05/12/2026). Substitui o antigo "Chat com IA".
   Um botão flutuante em todas as páginas do professor; a conversa é CONTÍNUA e fica guardada no servidor por 2 meses.
   Responde sobre o uso da plataforma (pelo manual), sobre os dados do professor (notas, alunos, provas, documentos)
   e sobre as regras da CPPD. Cada resposta tem 👍/👎. De madrugada o Claude lê as conversas: ideia boa vira sugestão
   para o administrador; quando ela é implantada, o aviso "💡 Sua ideia foi implantada" aparece no topo desta janela.
   Trocar de página com a janela aberta: ela reabre sozinha na página nova.
   Cada página pode dizer se o botão aparece com window.ajudaPermitido() e onde o professor está com contextoAvisoPagina().
   ===================================================================== */
(function () {
  if (window.top !== window) return;
  var BACKEND = 'https://script.google.com/macros/s/AKfycbyK-YXssnq1iBhqVAPMl4BlccH7eI1-0U9EqqOKV7vgK0qJSe9rgo51XZKxK45V2gOj/exec';
  function tokenAtual() { try { return localStorage.getItem('ip_token') || sessionStorage.getItem('ip_token') || ''; } catch (e) { return ''; } }
  function chamar(acao, dados) {
    dados = dados || {}; dados.token = tokenAtual();
    return fetch(BACKEND, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ acao: acao, dados: dados }) })
      .then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) throw new Error(j.erro === 'SESSAO' ? 'Sua sessão expirou. Entre de novo.' : (j.erro || 'Não deu certo agora.')); return j.resultado; });
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function md(s) {
    return esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').split('\n').map(function (l) { return /^\s*[-•*]\s+/.test(l) ? '• ' + l.replace(/^\s*[-•*]\s+/, '') : l; }).join('<br>');
  }
  function $(id) { return document.getElementById(id); }
  function lerS(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function gravarS(k, v) { try { if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) {} }

  var S = { conv: null, implantadas: [], aberto: false, enviando: false };

  function pagina() {
    var c = { pagina: location.pathname.split('/').pop() || 'index.html', tela: document.title };
    try { if (typeof window.contextoAvisoPagina === 'function') { var x = window.contextoAvisoPagina() || {}; if (x.tela) c.tela = String(x.tela); } } catch (e) {}
    return c;
  }
  function estilo() {
    if ($('ajEstilo')) return;
    var st = document.createElement('style'); st.id = 'ajEstilo';
    st.textContent = '#ajBotao{position:fixed;right:12px;bottom:12px;z-index:9997;border:0;border-radius:999px;padding:10px 15px;font-size:14.5px;font-weight:bold;background:#17389C;color:#fff;box-shadow:0 3px 10px rgba(0,0,0,.25);cursor:pointer;font-family:inherit}' +
      '#ajPainel{position:fixed;right:12px;bottom:12px;z-index:10001;width:min(430px,calc(100vw - 24px));height:min(640px,calc(100vh - 90px));background:#fff;color:#1f2a44;border-radius:16px;box-shadow:0 8px 30px rgba(0,0,0,.28);display:flex;flex-direction:column;overflow:hidden;font-family:inherit;font-size:15px;line-height:1.45}' +
      '@media(max-width:639px){#ajPainel{right:0;left:0;bottom:0;width:100%;height:88vh;height:88dvh;border-radius:16px 16px 0 0}}' +
      '#ajPainel button{font-family:inherit}' +
      '.aj-topo{display:flex;align-items:center;gap:6px;padding:10px 12px;background:#17389C;color:#fff}.aj-topo b{flex:1;font-size:15.5px}' +
      '.aj-ico{border:0;background:none;color:#fff;font-size:18px;cursor:pointer;padding:2px 6px;line-height:1}' +
      '.aj-ideia{background:#fff6dc;color:#6b4e00;font-size:13.5px;padding:8px 12px;border-bottom:1px solid #f0d98a;display:flex;gap:8px;align-items:flex-start}' +
      '.aj-ideia button{border:0;background:none;color:#6b4e00;font-size:16px;cursor:pointer;margin-left:auto}' +
      '.aj-lista{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:8px;background:#fff}' +
      '.aj-msg{max-width:88%;padding:8px 11px;border-radius:14px;font-size:14.5px;white-space:normal;word-wrap:break-word}' +
      '.aj-eu{align-self:flex-end;background:#e8eefc;border-bottom-right-radius:4px}.aj-ia{align-self:flex-start;background:#f3f4f6;border-bottom-left-radius:4px}' +
      '.aj-em{font-size:11px;color:#6b7280;margin-top:3px;display:flex;gap:6px;align-items:center}' +
      '.aj-voto{border:1px solid #d1d5db;background:#fff;border-radius:999px;padding:0 7px;font-size:13px;cursor:pointer;line-height:1.6}.aj-voto.aj-on{background:#17389C;border-color:#17389C;color:#fff}' +
      '.aj-intro{font-size:13.5px;color:#4b5563;background:#f8fafc;border:1px solid #e5e7eb;border-radius:12px;padding:10px 12px}' +
      '.aj-pe{display:flex;gap:6px;padding:8px;border-top:1px solid #e5e7eb;background:#fafafa}' +
      '.aj-pe textarea{flex:1;resize:none;border:1px solid #cbd5e1;border-radius:10px;padding:8px 10px;font:inherit;font-size:15px;min-height:42px;max-height:120px}' +
      '.aj-pe button{border:0;border-radius:10px;background:#17389C;color:#fff;font-weight:bold;padding:0 14px;cursor:pointer}.aj-pe button:disabled{opacity:.5}' +
      '.aj-pensando{align-self:flex-start;font-size:13px;color:#6b7280;font-style:italic}';
    document.head.appendChild(st);
  }
  function criarBotao() {
    estilo();
    if ($('ajBotao')) return;
    var b = document.createElement('button'); b.type = 'button'; b.id = 'ajBotao'; b.textContent = '💡 Posso ajudar?';
    b.title = 'Tire dúvidas sobre a plataforma, seus alunos, notas, documentos e a progressão';
    document.body.appendChild(b);
    b.addEventListener('click', abrir);
    posicionar();
  }
  function posicionar() {   // o chip "IA forte" fica no mesmo canto: o botão sobe
    var b = $('ajBotao'), chip = $('chipIAForte');
    if (b) b.style.bottom = chip && chip.getClientRects().length && getComputedStyle(chip).display !== 'none' ? '58px' : '12px';
  }
  function visivel(ok) { var b = $('ajBotao'); if (b) b.style.display = ok && !S.aberto ? '' : 'none'; if (!ok && S.aberto) fechar(); }

  function abrir() {
    estilo();
    S.aberto = true; gravarS('aj_aberto', '1');
    var b = $('ajBotao'); if (b) b.style.display = 'none';
    var p = $('ajPainel');
    if (!p) {
      p = document.createElement('div'); p.id = 'ajPainel';
      p.innerHTML = '<div class="aj-topo"><b>💡 Posso ajudar?</b><button type="button" class="aj-ico" id="ajFechar" title="fechar">✕</button></div>' +
        '<div id="ajIdeias"></div><div class="aj-lista" id="ajLista"></div>' +
        '<div class="aj-pe"><textarea id="ajTexto" rows="1" placeholder="Pergunte sobre a plataforma, alunos, notas, documentos, progressão…"></textarea><button type="button" id="ajEnviar">Enviar</button></div>';
      document.body.appendChild(p);
      $('ajFechar').addEventListener('click', fechar);
      $('ajEnviar').addEventListener('click', function () { enviar(); });
      // Enter muda de linha; Ctrl+Enter (ou o botão) envia — igual ao tutor dos alunos
      $('ajTexto').addEventListener('keydown', function (e) { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); enviar(); } });
      $('ajTexto').addEventListener('input', function () { this.style.height = 'auto'; this.style.height = Math.min(120, this.scrollHeight) + 'px'; });
    }
    p.style.display = 'flex';
    desenhar();
    if (!S.conv) carregar();
    setTimeout(function () { var t = $('ajTexto'); if (t && document.documentElement.clientWidth >= 640) t.focus(); }, 50);
  }
  function fechar() {
    S.aberto = false; gravarS('aj_aberto', null);
    var p = $('ajPainel'); if (p) p.style.display = 'none';
    var b = $('ajBotao'); if (b) b.style.display = '';
  }
  function carregar() {
    var l = $('ajLista'); if (l && !S.conv) l.innerHTML = '<p class="aj-pensando">Carregando a conversa…</p>';
    chamar('ajudaAbrir', {}).then(function (r) { S.conv = r.conversa || []; S.implantadas = r.implantadas || []; desenhar(); })
      .catch(function (e) { S.conv = []; desenhar(); erro(e.message); });
  }
  function desenhar() {
    var box = $('ajIdeias');
    if (box) box.innerHTML = S.implantadas.map(function (i) { return '<div class="aj-ideia"><span>💡 <b>Sua ideia foi implantada:</b> ' + esc(i.texto) + '</span><button type="button" data-ajvista="' + esc(i.id) + '" title="ok, entendi">✕</button></div>'; }).join('');
    if (box) box.querySelectorAll('[data-ajvista]').forEach(function (x) { x.addEventListener('click', function () {
      var id = x.dataset.ajvista; S.implantadas = S.implantadas.filter(function (i) { return i.id !== id; }); desenhar(); chamar('ajudaIdeiaVista', { id: id }).catch(function () {});
    }); });
    var l = $('ajLista'); if (!l || !S.conv) return;
    var h = '<div class="aj-intro">Pergunte o que quiser: <b>como fazer algo na plataforma</b>, <b>notas e desempenho dos alunos</b>, provas, documentos, <b>progressão e regras da CPPD</b>. ' +
      'A conversa fica guardada por 2 meses. Use 👍/👎 nas respostas: as erradas e as boas ideias viram melhorias da plataforma. <span style="color:#6b7280">(Enter muda de linha; Ctrl+Enter envia)</span></div>';
    S.conv.forEach(function (m) {
      h += '<div class="aj-msg aj-eu">' + md(m.pergunta) + '</div>' +
        '<div class="aj-msg aj-ia">' + md(m.resposta) + '<div class="aj-em">' + esc(m.em || '') +
        (m.id ? ' <button type="button" class="aj-voto' + (m.voto === 'up' ? ' aj-on' : '') + '" data-ajvoto="up" data-id="' + esc(m.id) + '" title="ajudou">👍</button><button type="button" class="aj-voto' + (m.voto === 'down' ? ' aj-on' : '') + '" data-ajvoto="down" data-id="' + esc(m.id) + '" title="errada ou não ajudou">👎</button>' : '') + '</div></div>';
    });
    if (S.enviando) h += '<div class="aj-msg aj-eu">' + md(S.enviando) + '</div><p class="aj-pensando">Procurando a resposta… (pode levar uns 20 segundos)</p>';
    l.innerHTML = h;
    l.querySelectorAll('[data-ajvoto]').forEach(function (x) { x.addEventListener('click', function () { votar(x.dataset.id, x.dataset.ajvoto); }); });
    l.scrollTop = l.scrollHeight;
  }
  function votar(id, voto) {
    var m = (S.conv || []).filter(function (x) { return x.id === id; })[0]; if (!m) return;
    var novo = m.voto === voto ? '' : voto, coment = '';
    if (novo === 'down') coment = window.prompt('O que estava errado ou faltou? (opcional — ajuda a corrigir a plataforma)') || '';
    m.voto = novo; desenhar();
    chamar('ajudaVotar', { id: id, voto: novo, comentario: coment }).catch(function (e) { erro(e.message); });
  }
  function erro(t) { var l = $('ajLista'); if (l) { var p = document.createElement('p'); p.className = 'aj-pensando'; p.style.color = '#b3261e'; p.textContent = t; l.appendChild(p); l.scrollTop = l.scrollHeight; } }
  function enviar() {
    var t = $('ajTexto'), txt = String(t && t.value || '').trim();
    if (!txt || S.enviando) return;
    S.enviando = txt; t.value = ''; t.style.height = 'auto'; $('ajEnviar').disabled = true; desenhar();
    chamar('ajudaEnviar', { texto: txt, pagina: pagina() }).then(function (r) {
      (S.conv = S.conv || []).push({ id: r.id, em: r.em, pergunta: txt, resposta: r.resposta, voto: '' });
      S.enviando = false; $('ajEnviar').disabled = false; desenhar();
    }).catch(function (e) { S.enviando = false; $('ajEnviar').disabled = false; t.value = txt; desenhar(); erro(e.message); });
  }

  // ---------- iniciar: só para professor (fora do "ver como aluno") ----------
  var tentativas = 0, ehProf = false;
  function permitido() {
    if (!ehProf || lerS('ip_como_aluno') === '1') return false;
    try { return typeof window.ajudaPermitido === 'function' ? !!window.ajudaPermitido() : true; } catch (e) { return false; }
  }
  function iniciar() {
    if (!document.body) { setTimeout(iniciar, 300); return; }
    if (!tokenAtual()) { if (++tentativas < 40) setTimeout(iniciar, 1500); return; }
    // 06/12/2026: na Progressão a página faz muitos pedidos ao abrir; se a 'sessao' falhar, tenta de novo (antes o botão não aparecia)
    var deNovo = function () { if (!ehProf && ++tentativas < 40) setTimeout(iniciar, 4000); };
    chamar('sessao', {}).then(function (s) {
      if (!s) { deNovo(); return; }
      if (s.logado === false || !s.professor || ehProf) return;
      ehProf = true; criarBotao();
      setInterval(function () { var ok = permitido(); visivel(ok); if (ok) posicionar(); }, 1200);
      visivel(permitido());
      if (lerS('aj_aberto') === '1' && permitido()) abrir();   // estava aberto na página anterior: continua aberto
    }).catch(deNovo);
  }
  window.PossoAjudar = { abrir: function () { if (ehProf) abrir(); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
