/* =====================================================================
   "💡 Posso ajudar?" — o assistente do professor (05/12/2026). Substitui o antigo "Chat com IA".
   Um botão flutuante em todas as páginas do professor; a conversa é CONTÍNUA e fica guardada no servidor por 6 meses.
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
      .then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) throw Object.assign(new Error(j.erro === 'SESSAO' ? 'Sua sessão expirou. Entre de novo.' : (j.erro || 'Não deu certo agora.')), { servidor: true }); return j.resultado; });
  }
  // registro leve do uso para a tela de gestão do administrador (função, passo e erro; nunca o que foi escrito). Se falhar, nada muda
  function anotar(funcao, evento, passo, texto) {
    if (/sessão expirou|Sem internet|Failed to fetch|NetworkError|Load failed|desligada por enquanto/i.test(texto || '')) return;
    chamar('assistenteAnotar', { funcao: funcao, evento: evento, passo: passo || '', texto: String(texto || '').slice(0, 300) }).catch(function () {});
  }
  // guarda na lista ✓ Feito o que o professor autorizou; devolve o id (ou '' se não deu: nada do que ele fez se perde)
  function feito(funcao, titulo, volta, link, t) {
    return chamar('assistenteFeito', { funcao: funcao, titulo: titulo, volta: volta || null, link: link || '' }).then(function (r) { S.feitos = null; return r && r.id || ''; })
      .catch(function (e) { return !t && /OCUPADO/.test(e.message) ? new Promise(function (ok) { setTimeout(ok, 3000); }).then(function () { return feito(funcao, titulo, volta, link, 1); }) : ''; });
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function md(s) {
    return esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').split('\n').map(function (l) { return /^\s*[-•*]\s+/.test(l) ? '• ' + l.replace(/^\s*[-•*]\s+/, '') : l; }).join('<br>');
  }
  function $(id) { return document.getElementById(id); }
  function lerS(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function gravarS(k, v) { try { if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) {} }

  var S = { conv: null, implantadas: [], aberto: false, enviando: false, admin: false, modo: 'perguntar', proj: null, projs: null };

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
      '.aj-pensando{align-self:flex-start;font-size:13px;color:#6b7280;font-style:italic}' +
      '#ajSelo{display:inline-block;min-width:19px;height:19px;line-height:19px;margin-left:7px;padding:0 5px;border-radius:999px;background:#d92d20;color:#fff;font-size:12px;text-align:center;box-sizing:border-box}' +
      '#ajPrep{flex:1;overflow-y:auto;padding:12px;flex-direction:column;gap:10px;display:none}' +
      '.aj-conv{background:#e8eefc;color:#0E2A5C;font-size:14px;padding:10px 12px;border-bottom:1px solid #c9d6f5}.aj-fazer>summary{cursor:pointer;list-style:none;position:relative;padding-right:30px}.aj-fazer>summary::-webkit-details-marker{display:none}.aj-fazer .aj-seta{position:absolute;right:0;top:50%;transform:translateY(-50%);font-size:30px;line-height:1;color:#17389C;transition:transform .2s}.aj-fazer[open] .aj-seta{transform:translateY(-50%) rotate(180deg)}.aj-fz-t{font-size:13px}#ajIdeias .aj-fazer:not([open]),#ajIdeias .aj-mini{font-size:12.5px;padding:6px 12px;line-height:1.35}#ajIdeias .aj-fazer:not([open]) .aj-fz-t{font-size:11.5px;color:#3b4a6b}.aj-fz-n{display:inline-block;background:#17389C;color:#fff;border-radius:10px;font-size:12px;padding:0 8px;margin-left:4px}.aj-fazer .aj-conv{background:#fff;border:1px solid #c9d6f5;border-radius:8px;margin-top:8px;padding:8px 10px}.aj-fazer .aj-adm{border:0;padding:8px 0 0}.aj-adm{font-size:12.5px;color:#6b7280;padding:5px 12px;border-bottom:1px solid #e5e7eb}' +
      '#ajPainel .aj-b1,#ajPainel .aj-b2{display:inline-block;box-sizing:border-box;margin:0;border-radius:10px;padding:10px 14px;font-size:14.5px;font-weight:bold;cursor:pointer;text-decoration:none;text-align:center;line-height:1.3}' +
      '#ajPainel .aj-b1{border:1.5px solid #17389C;background:#17389C;color:#fff}#ajPainel .aj-b2{border:1.5px solid #17389C;background:#fff;color:#17389C}#ajPainel .aj-sel{background:#e8eefc}#ajPainel button:disabled{opacity:.55}' +
      '#ajPainel .aj-lk{border:0;background:none;color:#17389C;font-size:inherit;text-decoration:underline;cursor:pointer;padding:3px 0;margin:0}.aj-volta{align-self:flex-start;font-size:13.5px}' +
      '.aj-bts{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.aj-ops{display:flex;gap:8px;flex-wrap:wrap}.aj-larga{max-width:100%;align-self:stretch}.aj-cinza{color:#5b6472;font-size:13px}' +
      '.aj-ol{margin:8px 0 10px 20px;padding:0}.aj-ol li{margin-bottom:4px}.aj-campo label{display:block;font-size:13px;font-weight:bold;margin:0 0 4px}.aj-campo input{width:100%;box-sizing:border-box;border:1.5px solid #94a3b8;border-radius:10px;padding:10px 12px;font:inherit;font-size:16px}' +
      '.aj-erro{color:#b3261e;font-size:13.5px}.aj-erro:empty{display:none}.aj-neutro{color:#4b5563;font-style:italic}.aj-teste{background:#fff6dc;color:#6b4e00;border-radius:8px;padding:6px 10px;font-size:13px}' +
      '.aj-passos{display:flex;gap:6px;flex-wrap:wrap}.aj-passos span{font-size:12.5px;border:1px solid #cbd5e1;border-radius:999px;padding:3px 9px;color:#5b6472}.aj-passos .aj-ativo{border-color:#17389C;color:#17389C;font-weight:bold}.aj-passos .aj-ok{border-color:#15803d;color:#15803d}' +
      '.aj-tab{width:100%;border-collapse:collapse;margin-top:6px;font-size:13.5px}.aj-tab td{padding:5px 4px;border-top:1px solid #dfe3ea;text-align:left;vertical-align:top}#ajPainel .aj-tab td{white-space:normal;background:none;position:static;min-width:0}.aj-quem label{display:block;padding:7px 0;font-size:14.5px}' +
      '#ajAbas{display:none;gap:4px;padding:8px 10px 0;border-bottom:1px solid #c9d6f5;background:#f8fafc}#ajAbas button{flex:1 1 auto;border:0;border-bottom:3px solid transparent;background:none;color:#4b5563;font-size:13px;padding:6px 4px 7px;cursor:pointer}#ajAbas button[aria-pressed="true"]{color:#17389C;border-bottom-color:#17389C;font-weight:bold}' +
      '.aj-ptopo{display:flex;flex-wrap:wrap;gap:2px 10px;align-items:baseline;font-size:14px;border-bottom:1px solid #e5e7eb;padding-bottom:6px}.aj-ptopo b{flex:1 1 100%}.aj-ptopo .aj-lk{margin-left:auto;font-size:13px}' +
      '.aj-cartao{border:1.5px solid #17389C;border-radius:12px;padding:10px 12px;font-size:14px;background:#fff}.aj-cartao .aj-passos{margin-bottom:8px}' +
      '#ajPainel .aj-item{display:block;width:100%;text-align:left;border:1px solid #cbd5e1;border-radius:12px;background:#fff;color:#1f2a44;padding:10px 12px;font-size:14px;cursor:pointer}.aj-item b,.aj-item span{display:block}' +
      '.aj-av{border:1px solid #cbd5e1;border-left:5px solid #94a3b8;border-radius:10px;padding:9px 11px;font-size:14px;background:#fff}.aj-av1{border-left-color:#17389C}.aj-av2{border-left-color:#c77700}.aj-av3{border-left-color:#d92d20}.aj-avq{font-weight:bold;color:#17389C}.aj-av2 .aj-avq{color:#8a5200}.aj-av3 .aj-avq{color:#b3261e}' +
      '#ajPainel .aj-av .aj-b1,#ajPainel .aj-av .aj-b2{padding:7px 11px;font-size:13.5px}#ajPainel .aj-av .aj-bts{align-items:center}' +
      '.aj-sec{border-top:1px solid #e5e7eb;padding-top:8px;font-size:14px}.aj-sec>summary{cursor:pointer;font-weight:bold;padding:3px 0}.aj-sec>.aj-av{margin-top:8px}.aj-linha{display:flex;gap:8px;justify-content:space-between;align-items:flex-start;padding:7px 0;border-bottom:1px solid #eef1f5}.aj-linha summary{cursor:pointer}' +
      '.aj-lida{display:flex;gap:8px;align-items:flex-start;padding:8px 0;border-top:1px solid #e5e7eb;margin-top:6px}.aj-ab{display:inline-block;min-width:17px;padding:0 4px;margin-left:4px;border-radius:999px;background:#d92d20;color:#fff;font-size:11.5px;line-height:17px;font-weight:normal;box-sizing:border-box}';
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
        '<div id="ajAbas"></div><div id="ajIdeias"></div><div class="aj-lista" id="ajLista"></div>' +
        '<div id="ajPrep"></div><div class="aj-pe" id="ajPe"><textarea id="ajTexto" rows="1" placeholder="Pergunte sobre a plataforma, alunos, notas, documentos, progressão…"></textarea><button type="button" id="ajEnviar">Enviar</button></div>';
      document.body.appendChild(p);
      $('ajFechar').addEventListener('click', fechar);
      p.addEventListener('click', cliquePrep);
      p.addEventListener('click', cliqueProj);
      p.addEventListener('click', cliqueAvs);
      p.addEventListener('click', cliqueFeito);
      p.addEventListener('click', cliquePed);
      $('ajEnviar').addEventListener('click', function () { enviar(); });
      // Enter muda de linha; Ctrl+Enter (ou o botão) envia — igual ao tutor dos alunos
      $('ajTexto').addEventListener('keydown', function (e) { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); enviar(); } });
      $('ajTexto').addEventListener('input', function () { this.style.height = 'auto'; this.style.height = Math.min(120, this.scrollHeight) + 'px'; });
    }
    p.style.display = 'flex';
    desenhar();
    if (!S.conv) carregar();
    if (!EST_PREP) carregarEst().catch(function (e) { if (P) { P = null; desenhar(); erro(e.message); } });
    setTimeout(function () { var t = $('ajTexto'); if (t && document.documentElement.clientWidth >= 640) t.focus(); }, 50);
  }
  function fechar() {
    S.aberto = false; gravarS('aj_aberto', null);
    var p = $('ajPainel'); if (p) p.style.display = 'none';
    var b = $('ajBotao'); if (b) b.style.display = '';
  }
  function carregar() {
    var l = $('ajLista'); if (l && !S.conv) l.innerHTML = '<p class="aj-pensando">Carregando a conversa…</p>';
    chamar('ajudaAbrir', {}).then(function (r) { S.conv = r.conversa || []; S.implantadas = r.implantadas || []; S.admin = !!r.admin; S.area = !!r.area && /^pesquisa/.test(pagina().pagina); if (!S.admin && !S.area && S.modo !== 'avisos' && S.modo !== 'feito') S.modo = 'perguntar'; desenhar(); if ((S.admin || S.area) && S.retomar) { var rt = S.retomar; S.retomar = ''; abrirProj(rt); } })
      .catch(function (e) { S.conv = []; desenhar(); erro(e.message); });
  }
  function desenhar() {
    if (desenharPrep()) return;
    var box = $('ajIdeias');
    if (box) box.innerHTML = htmlConvite() + htmlFaixaAvs() + S.implantadas.map(function (i) { return '<div class="aj-ideia"><span>💡 <b>Sua ideia foi implantada:</b> ' + esc(i.texto) + '</span><button type="button" data-ajvista="' + esc(i.id) + '" title="ok, entendi">✕</button></div>'; }).join('');
    if (box) box.querySelectorAll('[data-ajvista]').forEach(function (x) { x.addEventListener('click', function () {
      var id = x.dataset.ajvista; S.implantadas = S.implantadas.filter(function (i) { return i.id !== id; }); desenhar(); chamar('ajudaIdeiaVista', { id: id }).catch(function () {});
    }); });
    var l = $('ajLista'); if (!l || !S.conv) return;
    if (desenharModo()) return;
    var h = '<div class="aj-intro">Pergunte o que quiser: <b>como fazer algo na plataforma</b>, <b>notas e desempenho dos alunos</b>, provas, documentos, <b>progressão e regras da CPPD</b>. ' +
      'A conversa fica guardada por 6 meses e a administração da plataforma pode ler para corrigir erros. Use 👍/👎 nas respostas: as erradas e as boas ideias viram melhorias da plataforma. <span style="color:#6b7280">(Enter muda de linha; Ctrl+Enter envia)</span></div>';
    S.conv.forEach(function (m) {
      h += '<div class="aj-msg aj-eu">' + md(m.pergunta) + '</div>' +
        '<div class="aj-msg aj-ia">' + md(m.resposta) + '<div class="aj-em">' + esc(m.em || '') +
        (m.id ? ' <button type="button" class="aj-voto' + (m.voto === 'up' ? ' aj-on' : '') + '" data-ajvoto="up" data-id="' + esc(m.id) + '" title="ajudou">👍</button><button type="button" class="aj-voto' + (m.voto === 'down' ? ' aj-on' : '') + '" data-ajvoto="down" data-id="' + esc(m.id) + '" title="errada ou não ajudou">👎</button>' : '') +
        (S.admin && m.id && !m.projeto ? ' <button type="button" class="aj-lk" data-ajlevar="' + esc(m.id) + '">🛠 levar ao Claude</button>' : '') + '</div></div>' +
        (S.admin && m.projeto ? '<div class="aj-bts" style="margin-top:0"><button type="button" class="aj-b1" data-ajlevar="' + esc(m.id) + '">🛠 Criar com o Claude</button><button type="button" class="aj-b2" data-ajguardar="' + esc(m.id) + '">💾 Guardar a ideia</button></div>' : '') + htmlLembChat(m) + (m === S.conv[S.conv.length - 1] && window.ApagarConta ? window.ApagarConta.cartao(m.pergunta) : '');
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
    if (GUIA && PEDIDO_EM[GUIA]) return pedirGuia();
    if (S.modo === 'avisos' || S.modo === 'feito') return;
    var t = $('ajTexto'), txt = String(t && t.value || '').trim();
    if (S.modo === 'claude') { if (txt && !S.pensando) { t.value = ''; t.style.height = 'auto'; falar(txt); } return; }
    if (!txt || S.enviando) return;
    S.enviando = txt; t.value = ''; t.style.height = 'auto'; $('ajEnviar').disabled = true; desenhar();
    chamar('ajudaEnviar', { texto: txt, pagina: pagina() }).then(function (r) {
      (S.conv = S.conv || []).push({ id: r.id, em: r.em, pergunta: txt, resposta: r.resposta, projeto: !!r.projeto, lembrete: r.lembrete || null, voto: '' });
      S.enviando = false; $('ajEnviar').disabled = false; desenhar();
    }).catch(function (e) { S.enviando = false; $('ajEnviar').disabled = false; t.value = txt; desenhar(); erro(e.message); anotar('perguntar', 'erro', '', e.message); });
  }

  // ==================== pedido escrito dentro de um assistente (13/12/2026; começa pelo plano e relatório) ====================
  // Junta os botões e campos que estão na tela do passo, manda com o pedido; a IA escolhe um deles e a tela pergunta antes de fazer.
  var PEDIDO_EM = { anual: 1, turmas: 1 }, PED = null;
  function naTelaPed(x) { return !!(x.offsetWidth || x.offsetHeight || x.getClientRects().length); }
  function rotuloDe(x) {
    var l = x.id && document.querySelector('label[for="' + x.id + '"]'), t = l ? l.textContent : x.closest('label') ? x.closest('label').textContent : '';
    if (!t && x.closest('.aj-campo') && x.closest('.aj-campo').querySelector('label')) t = x.closest('.aj-campo').querySelector('label').textContent;
    t = t || x.getAttribute('aria-label') || x.placeholder || ''; var bl = x.closest('.aj-av'), b = bl && bl.querySelector('b');
    return ((b && b.textContent && b.textContent !== t ? b.textContent + ' → ' : '') + t).replace(/\s+/g, ' ').trim();
  }
  function telaDoGuia() {
    var cx = $('ajPrep'), bts = [], cps = [], els = [];
    [].forEach.call(cx.querySelectorAll('button,[role=button],label,input,select,textarea'), function (x) {
      if (x.closest('#ajPed') || !naTelaPed(x) && !(x.type === 'file')) return;
      if (x.matches('button,[role=button]')) { if (x.disabled || x.dataset.g === 'sair') return; bts.push((x.matches('.aj-passos *') ? 'ir para o passo: ' : '') + x.textContent.replace(/\s+/g, ' ').trim()); els.push({ b: bts.length - 1, el: x }); return; }
      if (x.matches('label')) { var f = x.querySelector('input[type=file]'); if (f) { bts.push('escolher arquivo: ' + x.textContent.replace(/\s+/g, ' ').trim()); els.push({ b: bts.length - 1, el: x, arq: true }); } return; }
      if (x.type === 'file' || x.type === 'hidden' || x.disabled) return;
      var ref = 'c' + cps.length, c = { ref: ref, rotulo: rotuloDe(x), tipo: x.matches('select') ? 'escolha' : x.type === 'checkbox' ? 'marcar' : 'texto' };
      c.valor = c.tipo === 'marcar' ? (x.checked ? 'sim' : 'não') : x.value; if (c.tipo === 'escolha') c.opcoes = [].map.call(x.options, function (o) { return o.textContent.trim(); });
      cps.push(c); els.push({ ref: ref, el: x });
    });
    var cl = cx.cloneNode(true); [].forEach.call(cl.querySelectorAll('#ajPed,button,select,textarea,input,script,style'), function (x) { x.remove(); });
    return { tela: (cl.innerText || cl.textContent || '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, 4000), botoes: bts, campos: cps, els: els };
  }
  function cartaoPed() {
    var cx = $('ajPrep'), c = $('ajPed'); if (!cx) return; if (!c) { c = document.createElement('div'); c.id = 'ajPed'; c.className = 'aj-cartao'; } cx.appendChild(c);
    var p = PED, b = function (a, t, k) { return '<button type="button" class="' + k + '" data-ajped="' + a + '">' + t + '</button>'; }, h = '<div class="aj-cinza">✍ Você pediu: “' + esc(p.pedido) + '”</div>';
    if (p.indo) h += '<p class="aj-pensando">Entendendo o seu pedido…</p>';
    else if (p.erro) h += '<div class="aj-erro">' + esc(p.erro) + '</div>';
    else {
      var r = p.r, alvo = r.botao >= 0 && p.t.els.filter(function (e) { return e.b === r.botao; })[0];
      h += '<div style="margin-top:4px">' + md(r.mensagem || '') + '</div>';
      if (r.acao === 'campos') h += '<ul class="aj-ol" style="margin:6px 0 0 18px">' + r.campos.map(function (c) { var x = p.t.campos.filter(function (y) { return y.ref === c.ref; })[0]; return (x && x.tipo === 'marcar' ? '<li>' + (c.valor === 'sim' ? '☑ marcar ' : '☐ desmarcar ') + '<b>' + esc(x.rotulo) + '</b></li>' : '<li><b>' + esc(x ? x.rotulo : c.ref) + ':</b> ' + esc(c.valor.length > 160 ? c.valor.slice(0, 160) + '…' : c.valor) + '</li>'); }).join('') + '</ul>';
      if (alvo && alvo.arq) h += '<div class="aj-bts">' + b('nao', 'Entendi', 'aj-b2') + '</div>';
      else if (r.acao === 'botao' || r.acao === 'campos') h += (alvo ? '<div class="aj-cinza" style="margin-top:4px">Botão: “' + esc(p.t.botoes[r.botao]) + '”</div>' : '') + '<div class="aj-bts">' + b('sim', '✓ Pode fazer', 'aj-b1') + b('nao', 'Não é isso', 'aj-b2') + '</div>';
      else h += '<div class="aj-bts">' + b('ok', 'Ok', 'aj-b2') + '</div>';
    }
    c.innerHTML = h; c.scrollIntoView({ block: 'nearest' });
  }
  function pedirGuia() {
    var t = $('ajTexto'), txt = String(t && t.value || '').trim(); if (!txt || (PED && PED.indo)) return;
    var cx = $('ajPrep'), passo = String(cx.dataset.gtela || '').split('|').pop(), tela = telaDoGuia(); t.value = ''; t.style.height = 'auto';   // passo: nas turmas, só o tipo de tela (sem disciplina nem aluno)
    PED = { pedido: txt, passo: passo, t: tela, indo: true }; cartaoPed(); $('ajEnviar').disabled = true; var eu = PED;
    chamar('guiaEntender', { funcao: GUIA, passo: passo, pedido: txt, tela: tela.tela, botoes: tela.botoes, campos: tela.campos.map(function (c) { return { ref: c.ref, rotulo: c.rotulo, tipo: c.tipo, valor: c.valor, opcoes: c.opcoes }; }) })
      .then(function (r) { if (PED !== eu) return; if (!r || !r.acao) throw new Error('Não consegui entender agora. Tente de novo ou use os botões.'); PED.indo = false; PED.r = r; $('ajEnviar').disabled = false; cartaoPed(); })
      .catch(function (e) { if (PED !== eu) return; PED.indo = false; PED.erro = /Failed to fetch|NetworkError|Load failed/i.test(e.message) ? 'Sem internet agora. Tente de novo ou use os botões.' : e.message; $('ajEnviar').disabled = false; t.value = txt; cartaoPed(); });
  }
  function cliquePed(ev) {
    var t = ev.target.closest ? ev.target.closest('[data-ajped]') : null; if (!t || !PED || PED.indo) return; var a = t.dataset.ajped, p = PED;
    if (a === 'nao' && p.r && (p.r.acao === 'botao' || p.r.acao === 'campos') && !(p.t.els.filter(function (e) { return e.b === p.r.botao && e.arq; })[0])) anotar(GUIA, 'pedido', p.passo, 'recusou');
    var tirar = function () { PED = null; if ($('ajPed')) $('ajPed').remove(); };
    if (a !== 'sim') return tirar();
    var r = p.r, vivo = function (x) { return x && document.body.contains(x.el); }, alvo = r.botao >= 0 && p.t.els.filter(function (e) { return e.b === r.botao; })[0];
    var cs = (r.campos || []).map(function (c) { return { c: c, e: p.t.els.filter(function (e) { return e.ref === c.ref; })[0] }; });
    if ((alvo && !vivo(alvo)) || cs.some(function (x) { return !vivo(x.e); })) { p.erro = 'A tela mudou depois do seu pedido. Escreva de novo, por favor.'; p.r = null; return cartaoPed(); }
    tirar();
    cs.forEach(function (x) { var el = x.e.el;
      if (el.type === 'checkbox') { var q = x.c.valor === 'sim'; if (el.checked !== q) { el.checked = q; el.dispatchEvent(new Event('change', { bubbles: true })); } return; }
      if (el.matches('select')) { var o = [].filter.call(el.options, function (o) { return o.textContent.trim() === x.c.valor; })[0]; if (o) el.value = o.value; } else el.value = x.c.valor;
      el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); });
    if (alvo) alvo.el.click(); else if (cs.length && cs[0].e.el.focus) cs[0].e.el.focus();
  }

  // ==================== "🧰 Preparar minha conta" (12/12/2026) ====================
  // Etapa 1 do assistente que faz pelo professor: chave do Gemini, Google Drive e perfil da progressão, uma pergunta por vez.
  // Passo a passo fixo (não usa IA). Nada é gravado sem o clique do professor. O ponto em que parou fica na aba do navegador
  // (muda de página e continua). teste = o administrador percorre tudo sem gravar nada.
  var P = null, EST_PREP = null;
  var CAMPOS = {
    nome: { r: 'Nome completo', p: 'Qual é o seu nome completo, como está nos documentos da instituição?' },
    siape: { r: 'SIAPE', p: 'Qual é a sua matrícula SIAPE?', d: 'Só os números. Ela está no seu contracheque.', num: true },
    admissao: { r: 'Data de admissão', p: 'Quando você foi admitido na instituição?', d: 'Dia, mês e ano, assim: 05/03/2012. É ela que define quando você pode pedir a progressão.', num: true },
    campus: { r: 'Unidade', p: 'Em qual unidade você trabalha?', o: [['VA', 'Valença'], ['MA', 'Maracanã'], ['MG', 'Maria da Graça'], ['NI', 'Nova Iguaçu'], ['NF', 'Nova Friburgo'], ['PE', 'Petrópolis'], ['IT', 'Itaguaí'], ['AR', 'Angra dos Reis']] },
    regime: { r: 'Regime', p: 'Qual é o seu regime de trabalho?', o: [['40h / DE', '40h com dedicação exclusiva'], ['40h', '40h'], ['20h', '20h']] },
    carreira: { r: 'Carreira', p: 'Qual é a sua carreira?', o: [['EBTT', 'EBTT (básico, técnico e tecnológico)'], ['MS', 'Magistério Superior']] },
    nivelAtual: { r: 'Nível atual', p: 'Em que nível você está hoje?', d: 'Entre parênteses, o nome antigo. Está na sua última portaria de progressão.',
      o: [['Classe A – Nível 1', 'A (D II)'], ['Classe B – Nível 1', 'B1 (D III 1)'], ['Classe B – Nível 2', 'B2 (D III 2)'], ['Classe B – Nível 3', 'B3 (D III 3)'], ['Classe B – Nível 4', 'B4 (D III 4)'], ['Classe C – Nível 1', 'C1 (D IV 1)'], ['Classe C – Nível 2', 'C2 (D IV 2)'], ['Classe C – Nível 3', 'C3 (D IV 3)'], ['Classe C – Nível 4', 'C4 (D IV 4)'], ['Titular', 'Titular']] },
    colegiado: { r: 'Colegiado / lotação', p: 'Qual é o seu colegiado ou lotação?', d: 'Por exemplo: CCEAL-VA.' },
    titulacao: { r: 'Titulação', p: 'Qual é a sua maior titulação?', o: [['Doutor', 'Doutor'], ['Doutora', 'Doutora'], ['Mestre', 'Mestre'], ['Mestra', 'Mestra'], ['Especialista', 'Especialista'], ['Graduado', 'Graduado'], ['Graduada', 'Graduada']] }
  };
  var ORDEM = ['nome', 'siape', 'admissao', 'campus', 'regime', 'carreira', 'nivelAtual', 'colegiado', 'titulacao'];
  var NOMES_PASSO = { chave: 'Chave do Gemini', drive: 'Google Drive', perfil: 'Perfil' };
  function naProgressao() { return /progressao\.html$/.test(location.pathname) && !/[?&]docs=1/.test(location.search) && !!window.preparoPagina; }
  function guardarP() { gravarS('aj_prep', P ? JSON.stringify(P) : null); }
  function carregarEst() {
    return chamar('prepararEstado', {}).then(function (e) { EST_PREP = e; gravarS('aj_prep_ok', e.faltam && !e.faltam.length ? '1' : null); selo(); if (S.aberto) desenhar(); return e; });
  }
  function adiado() { try { return Date.now() - Number(localStorage.getItem('aj_prep_depois') || 0) < 3 * 86400000; } catch (e) { return false; } }
  function off(f) { return !!EST_PREP && (EST_PREP.desligadas || []).indexOf(f) !== -1; }   // desligada pelo administrador (para ele continua ligada)
  function nFaltam() { return EST_PREP && EST_PREP.liberado && !off('preparar') ? EST_PREP.faltam.length : 0; }
  function selo() {   // número vermelho no botão, como o de Mensagens
    var b = $('ajBotao'); if (!b) return; var f = adiado() ? 0 : nFaltam(), v = nAvisos(), n = f + v, s = $('ajSelo');
    if (!n) { if (s) s.remove(); return; }
    if (!s) { s = document.createElement('span'); s.id = 'ajSelo'; b.appendChild(s); }
    s.textContent = n; s.title = [v ? v + ' aviso(s) ou prazo(s)' : '', f ? 'faltam ' + f + ' coisa(s) para preparar a sua conta' : ''].filter(Boolean).join(' · ');
  }
  function htmlConvite() {
    var e = EST_PREP; if (!e || !e.liberado) return '';
    var h = '', n = nFaltam();
    if (n) {
      h += '<div class="aj-conv">' + (adiado() ? '<button type="button" class="aj-lk" data-ajp="comecar">🧰 Preparar minha conta (falta ' + n + ')</button>' :
        '<b>👋 ' + (n === 1 ? 'Falta 1 coisa' : 'Faltam ' + n + ' coisas') + ' para eu trabalhar por você:</b> ' + e.faltam.map(function (f) { return NOMES_PASSO[f].toLowerCase().replace('gemini', 'Gemini').replace('google drive', 'Google Drive'); }).join(', ') + '. Leva uns 5 minutos.' +
        '<div class="aj-bts"><button type="button" class="aj-b1" data-ajp="comecar">Vamos lá</button><button type="button" class="aj-b2" data-ajp="depois">Depois</button></div>') + '</div>';
    }
    var adm = e.admin ? '<div class="aj-adm">Só você vê: <button type="button" class="aj-lk" data-ajp="testar">🧪 testar "Preparar minha conta"</button> · <button type="button" class="aj-lk" data-ajp="gestao">📊 gestão do assistente</button></div>' : '', gh = htmlGuia('aj-conv', '', adm);
    h += gh || adm;
    return h;
  }
  // ---------- "📊 Fazer minha progressão" (etapa 3) e "📋 Fazer plano e relatório" (etapa 4): as telas ficam em fazer-progressao.js
  // e fazer-anual.js, só na página da Progressão. "📚 Cuidar das minhas turmas" (etapa 5): fazer-turmas.js, no Aula por IA e na Prova por IA.
  // GUIA = '' | 'prog' | 'anual' | 'turmas' | 'gestao' (tela do administrador, gestao-assistente.js, carregada só quando ele abre) ----------
  var PASSOS_ANUAL = { relatorio: 'no relatório', plano: 'no plano', textos: 'nos textos', pecas: 'nos documentos', envio: 'no envio à chefia' };
  var GUIA = '', PASSOS_GUIA = { periodo: 'no período', docs: 'nos documentos', duvidas: 'nas dúvidas', falta: 'no que falta', pontos: 'nos pontos', pacote: 'no pacote', envio: 'na assinatura' };
  function htmlGuia(classe, so, extra) {   // so = só o que está em andamento (aba Avisos): 'prog', 'anual', 'turmas' ou nada = todos (tudo dentro da linha fechada, com o extra no fim)
    var e = EST_PREP, g, n, m, h = ''; if (!e || !e.liberado) return ''; g = e.prog && !off('prog') && e.guia; n = e.prog && !off('anual') && e.guiaAnual; m = !off('turmas') && e.guiaTurmas;
    var cartao = function (t, b) { return '<div class="' + classe + '">' + t + '<div class="aj-bts">' + b + '</div></div>'; }, b = function (a, t, c) { return '<button type="button" class="' + c + '" data-ajp="' + a + '">' + t + '</button>'; };
    if (m && (!so || so === 'turmas')) h += cartao('<b>📚 ' + esc(m.nome) + ':</b> você parou no meio das pendências.', b('guiaTurmas', 'Continuar', 'aj-b1'));
    if (g && (!so || so === 'prog')) h += cartao('<b>📊 A sua progressão parou ' + (PASSOS_GUIA[g.passo] || 'no meio') + '.</b>' + (g.esperam ? ' ' + (g.esperam === 1 ? '1 documento espera' : g.esperam + ' documentos esperam') + ' a sua resposta.' : ''), b('guia', 'Continuar', 'aj-b1'));
    if (n && (!so || so === 'anual')) h += cartao('<b>📋 O relatório ' + esc(n.ano) + ' e o plano ' + (Number(n.ano) + 1) + ' pararam ' + (PASSOS_ANUAL[n.passo] || 'no meio') + '.</b>', b('guiaAnual', 'Continuar', 'aj-b1'));
    var novo = (m || off('turmas') ? '' : b('guiaTurmas', '📚 Cuidar das minhas turmas', 'aj-b2')) + (!e.prog || g || off('prog') ? '' : b('guia', '📊 Fazer minha progressão', 'aj-b2')) + (!e.prog || n || off('anual') ? '' : b('guiaAnual', '📋 Fazer plano e relatório', 'aj-b2'));
    // 13/12/2026: fechado numa linha (com a seta) para não apertar a conversa; continua aberto se a tela for redesenhada
    if (so) return h;
    var ab = $('ajFazer'), anda = (m ? 1 : 0) + (g ? 1 : 0) + (n ? 1 : 0); if (!novo && !h) return '';
    return '<details id="ajFazer" class="' + classe + ' aj-fazer"' + (ab && ab.open ? ' open' : '') + '><summary><b>Quer que eu faça por você?</b>' + (anda ? ' <span class="aj-fz-n">' + (anda === 1 ? '1 em andamento' : anda + ' em andamento') + '</span>' : '') + ' <span class="aj-seta" aria-hidden="true">▾</span><br><span class="aj-fz-t">Você responde uma pergunta por vez e autoriza; eu preencho e monto os documentos.</span></summary>' +
      h + (novo ? '<div class="aj-bts">' + novo + '</div>' : '') + (extra || '') + '</details>';
    return h;
  }
  function telaGuia(q) { return q === 'gestao' ? window.GestaoAssistente : q === 'turmas' ? window.FazerTurmas : q === 'anual' ? window.FazerAnual : window.FazerProgressao; }
  function naTela(q) { return q === 'turmas' ? !!window.FazerTurmas : naProgressao(); }   // a página aberta é a da conversa?
  function abrirGuia(q) {
    q = q === 'anual' || q === 'turmas' ? q : 'prog';
    if (off(q)) { gravarS('aj_guia', null); P = null; guardarP(); desenhar(); return erro('Esta função está desligada por enquanto, para conserto. O que você já fez está guardado.'); }
    if (q !== 'turmas' && off('preparar') && EST_PREP.faltam.length) return erro('Antes, complete o que falta: ' + EST_PREP.faltam.map(function (f) { return NOMES_PASSO[f]; }).join(', ') + '. A ajuda para isso está desligada por enquanto; use as Configurações e o perfil da Progressão.');
    if (q !== 'turmas' && EST_PREP && EST_PREP.faltam.length) { P = { teste: false, feito: {}, pular: {}, resp: {}, rad: false, corrigir: '', msg: '<b>Antes, falta preparar a sua conta.</b> Depois começo ' + (q === 'anual' ? 'o plano e o relatório.' : 'a progressão.'), guia: q }; return avancar(); }
    if (!naTela(q) || !telaGuia(q)) { gravarS('aj_guia', q); gravarS('aj_aberto', '1'); location.href = q === 'turmas' ? 'aulas.html' : 'progressao.html'; return; }
    P = null; guardarP(); GUIA = q; gravarS('aj_guia', q); desenhar(); telaGuia(q).abrir($('ajPrep'), fecharGuia); anotar(q, 'abriu');
  }
  function abrirGestao() {
    if (window.GestaoAssistente) { P = null; guardarP(); GUIA = 'gestao'; desenhar(); window.GestaoAssistente.abrir($('ajPrep'), fecharGuia, { chamar: chamar, esc: esc, md: md }); return; }
    var s = document.createElement('script'); s.src = 'gestao-assistente.js?v=3'; s.onload = function () { if (window.GestaoAssistente) abrirGestao(); }; s.onerror = function () { s.remove(); erro('Não consegui abrir a tela de gestão. Confira a internet e tente de novo.'); }; document.head.appendChild(s);
  }
  function fecharGuia() { var q = GUIA; GUIA = ''; PED = null; gravarS('aj_guia', null); telaGuia(q).fechar(); desenhar(); carregarEst().catch(function () {}); }
  function passos() { var e = EST_PREP, l = ['chave']; if (e.prog) l.push('drive', 'perfil'); return l; }
  function pronto(p) { return P.teste ? !!P.feito[p] : EST_PREP.faltam.indexOf(p) === -1; }
  function comecar(teste) {
    P = { teste: !!teste, feito: {}, pular: {}, resp: {}, rad: false, corrigir: '', msg: '' }; if (!teste) anotar('preparar', 'abriu');
    avancar();
  }
  function avancar() {   // próximo passo que falta e não foi pulado
    var l = passos().filter(function (p) { return !pronto(p) && !P.pular[p]; });
    P.passo = l[0] || 'fim'; P.msg = P.msg || ''; guardarP(); desenhar();
    if (!P.teste) { if (l[0] || EST_PREP.faltam.length) anotar('preparar', 'passo', l[0] || EST_PREP.faltam[0]); else anotar('preparar', 'terminou'); }
  }
  function sairPrep() { P = null; guardarP(); desenhar(); selo(); }
  function faltaPerfil() {
    var l = P.teste ? ORDEM : EST_PREP.faltaPerfil;
    return l.filter(function (k) { return P.resp[k] === undefined; });
  }
  function bolha(h) { return '<div class="aj-msg aj-ia aj-larga">' + h + '</div>'; }
  function erroCampo(k, v) {   // a mesma conferência é refeita no servidor
    v = String(v || '').trim();
    if (!v) return 'Escreva a resposta para continuar.';
    if (k === 'siape' && !/^\d{6,8}$/.test(v)) return 'O SIAPE tem só números (normalmente 7).';
    if (k === 'nome' && !/\S+\s+\S+/.test(v)) return 'Escreva o nome completo.';
    if (k === 'admissao') {
      var m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if (!m) return 'Escreva a data completa, assim: 05/03/2012.';
      var d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), 12);
      if (d.getDate() !== Number(m[1]) || d.getMonth() !== Number(m[2]) - 1) return 'Essa data não existe no calendário.';
      if (Number(m[3]) < 1960 || d.getTime() > Date.now()) return 'Confira o ano da admissão.';
    }
    return '';
  }
  function rotuloValor(k, v) { var o = (CAMPOS[k].o || []).filter(function (x) { return x[0] === v; })[0]; return o ? (k === 'campus' ? o[1] : k === 'nivelAtual' ? v : o[1]) : v; }
  function htmlPrep() {
    var l = passos(), h = P.teste ? '<div class="aj-teste">🧪 Teste: nada será gravado.</div>' : '';
    h += '<div class="aj-passos">' + l.map(function (p) { var ok = pronto(p); return '<span class="' + (ok ? 'aj-ok' : P.passo === p ? 'aj-ativo' : '') + '">' + (ok ? '✓ ' : '') + NOMES_PASSO[p] + '</span>'; }).join('') + '</div>';
    if (P.msg) h += bolha(P.msg);
    if (P.passo === 'chave') {
      h += bolha('<b>Vou precisar de uma chave do Gemini.</b> É com ela que a inteligência artificial trabalha para você. É <b>gratuita</b>, não pede cartão, e só o Google pode entregar.' +
        '<ol class="aj-ol"><li>Abra a página do Google e entre com a sua conta.</li><li>Clique em <b>Create API key</b> (Criar chave de API).</li><li>Copie a chave, volte aqui e cole abaixo.</li></ol>' +
        '<a class="aj-b2" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">1. Abrir a página do Google ↗</a>') +
        '<div class="aj-campo"><label for="ajpV">Cole a chave aqui</label><input id="ajpV" autocomplete="off" spellcheck="false" placeholder="AIza…"></div><div class="aj-erro" id="ajpErro"></div>' +
        '<div class="aj-bts"><button type="button" class="aj-b1" data-ajp="chave">' + (P.teste ? 'Testar a chave' : 'Testar e guardar') + '</button><button type="button" class="aj-b2" data-ajp="pular">Pular por enquanto</button></div>';
    } else if ((P.passo === 'drive' || P.passo === 'perfil') && !naProgressao()) {
      h += bolha('O próximo passo é na página da <b>Progressão</b>. Eu abro e continuo com você lá.') +
        '<div class="aj-bts"><button type="button" class="aj-b1" data-ajp="irprog">Abrir e continuar</button><button type="button" class="aj-b2" data-ajp="pular">Pular por enquanto</button></div>';
    } else if (P.passo === 'drive') {
      h += bolha('<b>Agora, um lugar para os seus documentos.</b> Vou criar a pasta "Progressão (Aula por IA)" no <b>seu</b> Google Drive. O Google abre uma janela: escolha a sua conta e clique em <b>Permitir</b>.<br><span class="aj-cinza">Eu só enxergo os arquivos que eu mesma criar. O resto do seu Drive continua invisível.</span>') +
        '<div class="aj-erro" id="ajpErro"></div><div class="aj-bts"><button type="button" class="aj-b1" data-ajp="drive">' + (P.teste ? 'Continuar (no teste não conecta)' : '☁ Conectar meu Drive') + '</button><button type="button" class="aj-b2" data-ajp="pular">Pular por enquanto</button></div>';
    } else if (P.passo === 'perfil') h += htmlPerfil();
    else h += htmlFim();
    return h;
  }
  function htmlPerfil() {
    if (!P.rad && faltaPerfil().length > 2) {
      return bolha('<b>Falta conhecer você.</b> Tem a planilha RAD da sua última progressão, em Excel? Com ela eu preencho quase tudo.') + '<div class="aj-erro" id="ajpErro"></div>' +
        '<div class="aj-bts">' + (P.teste ? '' : '<label class="aj-b1">📥 Enviar a RAD<input type="file" id="ajpRad" accept=".xlsx" style="display:none"></label>') + '<button type="button" class="aj-b2" data-ajp="semrad">Não tenho, vou responder</button></div>';
    }
    var f = faltaPerfil(), k = P.corrigir || f[0];
    if (k) {
      var c = CAMPOS[k], v = P.resp[k] !== undefined ? P.resp[k] : (EST_PREP.perfil || {})[k] || '', resta = P.corrigir ? '' : '<span class="aj-cinza"> · ' + (f.length === 1 ? 'última pergunta' : 'faltam ' + f.length + ' perguntas') + '</span>';
      return bolha('<b>' + c.p + '</b>' + resta + (c.d ? '<br><span class="aj-cinza">' + c.d + '</span>' : '')) + (c.o && !(k === 'nivelAtual' && carreiraAtual() === 'MS')
        ? '<div class="aj-ops">' + c.o.map(function (o) { return '<button type="button" class="aj-b2' + (o[0] === v ? ' aj-sel' : '') + '" data-ajop="' + esc(o[0]) + '">' + esc(o[1]) + '</button>'; }).join('') + '</div>'
        : '<div class="aj-campo"><input id="ajpV" aria-label="' + esc(c.r) + '" value="' + esc(v) + '"' + (c.num ? ' inputmode="' + (k === 'siape' ? 'numeric' : 'text') + '"' : '') + '></div><div class="aj-erro" id="ajpErro"></div><div class="aj-bts"><button type="button" class="aj-b1" data-ajp="responder">Continuar</button></div>');
    }
    return bolha('<b>Confira antes de eu gravar:</b><table class="aj-tab">' + Object.keys(P.resp).map(function (x) { return '<tr><td>' + CAMPOS[x].r + '</td><td><b>' + esc(rotuloValor(x, P.resp[x])) + '</b></td><td><button type="button" class="aj-lk" data-ajcorr="' + x + '">corrigir</button></td></tr>'; }).join('') + '</table>') +
      '<div class="aj-erro" id="ajpErro"></div><div class="aj-bts"><button type="button" class="aj-b1" data-ajp="salvar">✓ Autorizar e salvar</button></div>';
  }
  function carreiraAtual() { return P.resp.carreira || (EST_PREP.perfil || {}).carreira || ''; }
  function htmlFim() {
    var falta = passos().filter(function (p) { return !pronto(p); }), per = EST_PREP.periodo, t;
    if (P.teste) t = '<b>Fim do teste.</b> É isto que o professor novo vai ver. Nada foi gravado.';
    else if (falta.length) t = 'Por enquanto é isso. Ainda falta: <b>' + falta.map(function (p) { return NOMES_PASSO[p]; }).join(', ') + '</b>.' +
      (falta.indexOf('chave') !== -1 ? '<br>Sem a chave, a IA não lê os seus documentos nem corrige provas.' : '') + (falta.indexOf('drive') !== -1 ? '<br>Sem o Drive, os comprovantes da progressão não têm onde ficar.' : '') + '<br>É só abrir esta janela quando quiser continuar.';
    else t = '<b>🎉 Tudo pronto!</b> A sua conta está preparada.' + (per ? '<br>O seu período vai de <b>' + esc(per.inicio) + '</b> a <b>' + esc(per.solicitacao) + '</b>' + (per.diasFaltam > 0 ? ': você pode pedir a progressão em <b>' + per.diasFaltam + ' dias</b>.' : '. Você <b>já pode pedir</b> a progressão.') : '');
    if (!P.teste && !EST_PREP.prog) t += '<br><span class="aj-cinza">A parte da progressão ainda não foi liberada para você. Peça ao administrador.</span>';
    var gp = !P.teste && !falta.length && EST_PREP.prog;
    return bolha(t) + '<div class="aj-bts">' + (gp ? P.guia === 'anual' ? '<button type="button" class="aj-b1" data-ajp="guiaAnual">📋 Fazer plano e relatório</button>' : '<button type="button" class="aj-b1" data-ajp="guia">📊 Fazer minha progressão</button>' : '') + '<button type="button" class="' + (gp ? 'aj-b2' : 'aj-b1') + '" data-ajp="sair">Concluir</button></div>';
  }
  function desenharPrep() {
    var b = $('ajPrep'), on = GUIA || !!(P && EST_PREP);
    if (!b) return false;
    b.style.display = on ? 'flex' : 'none';
    var ped = !!(GUIA && PEDIDO_EM[GUIA]);   // no assistente com pedido escrito, a caixa de baixo continua, para ele escrever o que quer
    ['ajLista', 'ajPe', 'ajIdeias', 'ajAbas'].forEach(function (i) { $(i).style.display = on && !(ped && i === 'ajPe') ? 'none' : i === 'ajAbas' ? 'flex' : ''; });
    $('ajTexto').placeholder = ped ? 'Ou escreva o que você precisa…' : 'Pergunte sobre a plataforma, alunos, notas, documentos, progressão…';
    if (!on) return false;
    if (GUIA) return true;   // o conteúdo é do fazer-turmas.js, do fazer-progressao.js, do fazer-anual.js ou do gestao-assistente.js
    b.innerHTML = '<button type="button" class="aj-lk aj-volta" data-ajp="sair">← voltar à conversa</button>' + htmlPrep();
    b.scrollTop = 0;
    var v = $('ajpV'); if (v && document.documentElement.clientWidth >= 640) v.focus();
    if (v) v.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); acaoPrep(P.passo === 'chave' ? 'chave' : 'responder'); } });
    var r = $('ajpRad'); if (r) r.addEventListener('change', function () { if (r.files[0]) enviarRad(r.files[0]); });
    if (naProgressao()) {
      if (P.passo === 'drive') window.preparoPagina.carregarGoogle();   // deixa o login do Google carregado: a janela abre no clique
      if (P.passo === 'perfil' && (P.rad || faltaPerfil().length <= 2)) { var k = P.corrigir || faltaPerfil()[0]; if (k) window.preparoPagina.mostrar(k); }
    }
    return true;
  }
  function erroP(t) { var e = $('ajpErro'); if (e) e.textContent = t || ''; }
  function ocupado(t) { document.querySelectorAll('#ajPrep button, #ajPrep input').forEach(function (b) { b.disabled = !!t; }); var e = $('ajpErro'); if (e) { e.textContent = t || ''; e.classList.toggle('aj-neutro', !!t); } }
  function falhou(e) { if (P && !P.teste) anotar('preparar', 'erro', P.passo, e && e.message || e); ocupado(''); erroP(e && e.message || String(e || 'Não deu certo agora.')); }
  function responder(valor) {
    var k = P.corrigir || faltaPerfil()[0]; if (!k) return;
    valor = String(valor || '').trim(); var e = erroCampo(k, valor); if (e) { erroP(e); return; }
    P.resp[k] = valor; P.corrigir = ''; P.msg = '';
    if (naProgressao() && !P.teste) window.preparoPagina.mostrar(k, valor);   // o professor vê o campo sendo preenchido na página
    guardarP(); setTimeout(desenhar, naProgressao() ? 350 : 0);
  }
  function enviarRad(f) {
    ocupado('Lendo a planilha…');
    window.preparoPagina.importarRad(f).then(function (er) {
      if (er) throw new Error(er);
      return carregarEst();
    }).then(function () { P.rad = true; P.msg = EST_PREP.faltaPerfil.length ? '✓ Li a sua RAD e completei o perfil. Só falta o que ela não tinha.' : '✓ Li a sua RAD e completei todo o perfil.'; avancar(); }).catch(falhou);
  }
  function acaoPrep(a) {
    if (a === 'guia') return abrirGuia('prog');
    if (a === 'guiaAnual') return abrirGuia('anual');
    if (a === 'guiaTurmas') return abrirGuia('turmas');
    if (a === 'comecar') return comecar(false);
    if (a === 'testar') return comecar(true);
    if (a === 'gestao') return abrirGestao();
    if (a === 'depois') { try { localStorage.setItem('aj_prep_depois', String(Date.now())); } catch (e) {} selo(); desenhar(); return; }
    if (a === 'sair') return sairPrep();
    if (a === 'pular') { P.pular[P.passo] = 1; P.msg = ''; return avancar(); }
    if (a === 'irprog') { guardarP(); gravarS('aj_aberto', '1'); location.href = 'progressao.html'; return; }
    if (a === 'semrad') { P.rad = true; guardarP(); desenhar(); return; }
    if (a === 'responder') return responder($('ajpV') && $('ajpV').value);
    if (a === 'chave') {
      var v = String($('ajpV').value || '').trim(); if (!v) return erroP('Cole a chave no campo acima.');
      ocupado('Testando a chave com o Google…');
      return chamar('prepararChave', { chave: v, teste: P.teste }).then(function (r) {
        P.feito.chave = 1; P.msg = '✓ <b>A chave funciona</b>' + (r.guardada ? ' e está guardada (termina em ' + esc(String(r.final).slice(-4)) + ').' : '. (Teste: não foi guardada.)') + (/cota/.test(r.resultado) ? ' A cota de hoje já acabou; ela volta amanhã.' : '');
        return P.teste ? null : carregarEst();
      }).then(avancar).catch(falhou);
    }
    if (a === 'drive') {
      if (P.teste) { P.feito.drive = 1; P.msg = ''; return avancar(); }
      ocupado('Esperando você permitir na janela do Google…');
      return window.preparoPagina.conectarDrive().then(function (er) { if (er) throw new Error(er); return carregarEst(); }).then(function () { P.msg = '✓ <b>Drive conectado.</b> A pasta já está lá.'; avancar(); }).catch(falhou);
    }
    if (a === 'salvar') {
      if (P.teste) { P.feito.perfil = 1; P.msg = ''; return avancar(); }
      ocupado('Salvando…');
      return chamar('prepararPerfil', { perfil: P.resp }).then(function (e) { EST_PREP = e; gravarS('aj_prep_ok', e.faltam.length ? null : '1'); P.resp = {}; P.msg = '✓ <b>Perfil salvo.</b>'; selo(); if (naProgressao()) window.preparoPagina.atualizar(); avancar(); }).catch(falhou);
    }
  }
  function cliquePrep(ev) {
    var t = ev.target.closest ? ev.target.closest('[data-ajp],[data-ajop],[data-ajcorr]') : null; if (!t || t.disabled) return;
    if (t.dataset.ajop !== undefined) return responder(t.dataset.ajop);
    if (t.dataset.ajcorr) { P.corrigir = t.dataset.ajcorr; desenhar(); return; }
    acaoPrep(t.dataset.ajp);
  }
  function retomarPrep() { try { var x = JSON.parse(lerS('aj_prep') || 'null'); if (x && x.passo && x.passo !== 'quem') P = x; } catch (e) { P = null; } }

  // ==================== "🔔 Avisos e prazos" (12/12/2026, todos os professores) ====================
  // Etapa 2 do assistente. O número vermelho soma os avisos acesos e o que falta na conta; só baixa ao resolver ou adiar.
  var LEMB = null;   // cartão aberto: { modo: 'novo' | 'lido' | 'busca', ... }
  function nAvisos() { return S.avs ? S.avs.agora.length : 0; }
  function receberAvs(r) { S.avs = r; gravarS('aj_prz', JSON.stringify({ t: Date.now(), r: r })); selo(); if (S.aberto) desenhar(); }
  function carregarAvs(fresco) {
    if (!S.avs) { try { var g = JSON.parse(lerS('aj_prz') || 'null'); if (g && g.r && g.r.agora) { S.avs = g.r; selo(); if (!fresco && Date.now() - g.t < 900000) return Promise.resolve(); } } catch (e) { /* segue */ } }
    return chamar('prazosAbrir', { fresco: !!fresco }).then(receberAvs);
  }
  function htmlFaixaAvs() {
    var n = nAvisos(); if (!n) return '';
    var a = S.avs.agora[0]; return '<div class="aj-conv aj-mini">🔔 <b>' + (n === 1 ? '1 aviso' : n + ' avisos') + ':</b> ' + esc(a.titulo) + (a.quando ? ' (' + esc(a.quando) + ')' : '') + (n > 1 ? ' e mais ' + (n - 1) : '') + '. <button type="button" class="aj-lk" data-ajm="avisos">Ver</button></div>';
  }
  function ba(a, k, t, c) { return '<button type="button" class="' + (c || 'aj-lk') + '" data-aja="' + a + '" data-ajk="' + esc(k) + '">' + t + '</button>'; }
  function htmlAv(i, tipo) {
    var cor = tipo !== 'agora' ? '' : i.dias !== null && i.dias <= 1 ? ' aj-av3' : i.dias === null || i.dias <= 7 ? ' aj-av2' : ' aj-av1', bt = '';
    if (tipo === 'agora' && S.adiar === i.chave && S.adiarData) bt = '<label for="ajAdt" class="aj-cinza">Lembrar de novo no dia:</label> <input id="ajAdt" type="date" min="' + diaISO(1) + '" max="' + diaISO(adiarMax(i)) + '"> ' + ba('addt', i.chave, 'Adiar', 'aj-b1') + ba('adiar', i.chave, 'Voltar', 'aj-lk');
    else if (tipo === 'agora' && S.adiar === i.chave) bt = '<span class="aj-cinza">Lembrar de novo:</span> ' + ba('ad1', i.chave, 'amanhã', 'aj-b2') + ba('ad3', i.chave, 'em 3 dias', 'aj-b2') + ba('ad7', i.chave, 'em 1 semana', 'aj-b2') + ba('adcal', i.chave, '📅 Escolher data', 'aj-b2');
    else {
      if (i.link) bt += '<a class="aj-b1" href="' + esc(i.link) + '">Abrir</a>';
      if (tipo === 'agora') bt += ba('adiar', i.chave, 'Lembrar depois', 'aj-b2');
      if (tipo !== 'futuros' || !i.apagar) bt += ba('resolver', i.chave, '✓ Já resolvi', 'aj-b2');
      if (i.apagar) bt += ba('apagar', i.chave, 'Apagar' + (i.tipo === 'geral' ? ' para todos' : ''));
    }
    return '<div class="aj-av' + cor + '"><b>' + esc(i.titulo) + '</b>' + (i.data ? '<div><span class="aj-avq">' + esc(i.data) + ' · ' + esc(i.quando) + '</span></div>' : '') + (i.texto ? '<div>' + esc(i.texto) + '</div>' : '') +
      '<div class="aj-cinza">' + esc(i.fonte) + '</div>' + (tipo === 'adiados' && i.ate ? '<div class="aj-cinza">Adiado até ' + esc(i.ate.slice(0, 5)) + ' — ' + ba('voltar', i.chave, 'desfazer') + '</div>' : '') + '<div class="aj-bts">' + bt + '</div></div>';
  }
  // 📅 Escolher data: o calendário do aparelho só deixa de amanhã até a véspera do prazo (o servidor confere de novo)
  function diaISO(n) { var d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function adiarMax(i) { return i.dias > 0 ? Math.max(1, i.dias - 1) : 365; }
  function htmlLemb() {
    var L = LEMB; if (!L) return '<div class="aj-bts" style="margin-top:0">' + ba('novo', '', '+ Novo lembrete', 'aj-b1') + '<label class="aj-b2" style="cursor:pointer">📄 Ler datas de um documento<input type="file" id="ajLarq" accept="application/pdf,image/jpeg,image/png,image/webp" style="display:none"></label></div>';
    if (L.espera) return '<p class="aj-pensando">' + esc(L.espera) + '</p>';
    if (L.modo === 'novo') return '<div class="aj-cartao"><b>Novo lembrete</b><div class="aj-campo" style="margin-top:8px"><label for="ajLtxt">Do que você quer ser lembrado?</label><input id="ajLtxt" maxlength="200" value="' + esc(L.texto || '') + '" placeholder="Enviar o relatório para a chefia"></div>' +
      '<div class="aj-campo" style="margin-top:8px"><label for="ajLdt">Data do prazo</label><input id="ajLdt" type="date" value="' + esc(L.data || '') + '"></div>' +
      (S.avs && S.avs.admin ? '<label style="display:block;margin-top:8px"><input type="checkbox" id="ajLtodos"' + (L.todos ? ' checked' : '') + '> Para todos os professores <span class="aj-cinza">(só você vê esta opção)</span></label>' : '') +
      '<div class="aj-cinza" style="margin-top:6px">Aparece aqui 7 dias antes. No celular, avisa 7 dias antes, 1 dia antes e no dia.</div><div class="aj-bts">' + ba('salvar', '', 'Salvar', 'aj-b1') + ba('cancelar', '', 'Cancelar', 'aj-b2') + '</div></div>';
    if (!L.lista.length) return '<div class="aj-cartao">Não encontrei nenhum prazo futuro em <b>' + esc(L.nome) + '</b>.<div class="aj-bts">' + ba('novo', '', 'Escrever o lembrete', 'aj-b1') + ba('cancelar', '', 'Fechar', 'aj-b2') + '</div></div>';
    return '<div class="aj-cartao"><b>Datas que encontrei em ' + esc(L.nome) + '</b><div class="aj-cinza">Confira com o documento e desmarque o que não quiser.</div>' + L.lista.map(function (p, i) {
      return '<label class="aj-lida"><input type="checkbox" data-ajlida="' + i + '" checked><span><b>' + esc(p.data) + '</b> · ' + esc(p.texto) + '<br><span class="aj-cinza">No documento: “' + esc(p.trecho) + '”</span></span></label>'; }).join('') +
      '<div class="aj-bts">' + ba('lidas', '', 'Criar os marcados', 'aj-b1') + ba('cancelar', '', 'Cancelar', 'aj-b2') + '</div></div>';
  }
  function htmlAvisos() {
    var a = S.avs, sec = function (t, l, tipo, aberta) { return l.length ? '<details class="aj-sec"' + (aberta ? ' open' : '') + '><summary>' + t + ' (' + l.length + ')</summary>' + l.map(function (i) { return htmlAv(i, tipo); }).join('') + '</details>' : ''; };
    if (a && a.desligado) return '<div class="aj-intro"><b>Os avisos estão desligados por enquanto, para conserto.</b><br>Os seus lembretes estão guardados.</div>';
    if (!a) return '<p class="aj-pensando">' + (S.avsErro ? '' : 'Conferindo as datas…') + '</p>' + erroAvs();
    var h = erroAvs();
    if (nFaltam()) h += '<div class="aj-av aj-av1"><b>Em andamento: preparar a sua conta</b><div>Falta ' + EST_PREP.faltam.length + ' de ' + passos().length + '.</div><div class="aj-bts"><button type="button" class="aj-b1" data-ajp="comecar">Continuar</button></div></div>';
    [['turmas', 'guia_turmas'], ['prog', 'guia'], ['anual', 'guia_anual']].forEach(function (q) { if (EST_PREP && !a.agora.some(function (i) { return i.tipo === q[1]; })) h += htmlGuia('aj-av aj-av1', q[0]); });
    h += a.agora.length ? a.agora.map(function (i) { return htmlAv(i, 'agora'); }).join('') : '<div class="aj-intro"><b>Nenhum prazo chegando.</b><br>Eu acompanho provas, correções, pedidos de vista, o fim do semestre, as defesas e a progressão. Você também pode criar os seus lembretes.</div>';
    h += htmlLemb() + sec('Mais adiante', a.futuros, 'futuros', !a.agora.length) + sec('Adiados', a.adiados, 'adiados');
    if (a.resolvidos.length) h += '<details class="aj-sec"><summary>Resolvidos (' + a.resolvidos.length + ')</summary>' + a.resolvidos.map(function (r) { return '<div class="aj-linha"><span>✓ ' + esc(r.titulo) + ' <span class="aj-cinza">' + esc(r.em) + '</span></span>' + ba('voltar', r.chave, 'Voltar') + '</div>'; }).join('') + '</details>';
    h += '<details class="aj-sec" id="ajBusca"' + (S.busca ? ' open' : '') + '><summary>🔎 Minhas conversas</summary><div class="aj-campo" style="display:flex;gap:6px"><input id="ajBtxt" aria-label="Procurar nas conversas" placeholder="Procurar uma palavra" value="' + esc(S.busca ? S.busca.q : '') + '">' + ba('buscar', '', 'Procurar', 'aj-b2') + '</div>' +
      (S.busca ? (S.busca.l.length ? S.busca.l.map(function (c) { return '<div class="aj-linha"><details><summary>' + esc(c.pergunta.slice(0, 90)) + ' <span class="aj-cinza">' + esc(c.em) + '</span></summary>' + md(c.resposta) + '</details>' + ba('apconv', c.id, 'Apagar') + '</div>'; }).join('') : '<p class="aj-cinza">Nada encontrado.</p>') : '') +
      '<div class="aj-bts">' + ba('apconv', 'todas', 'Apagar todas as minhas conversas') + '</div></details>';
    return h;
  }
  function erroAvs() { return S.avsErro ? '<div class="aj-erro">' + esc(S.avsErro) + '</div>' : ''; }
  function desenharAvisos() {   // redesenhar não apaga o que está sendo digitado nem perde o lugar
    var l = $('ajLista'), y = l.scrollTop, abertas = [].map.call(l.querySelectorAll('.aj-sec[open]>summary'), function (x) { return x.textContent.split(' (')[0]; });
    lerForm(); l.innerHTML = htmlAvisos(); l.querySelectorAll('.aj-sec>summary').forEach(function (x) { if (abertas.indexOf(x.textContent.split(' (')[0]) !== -1) x.parentNode.open = true; });
    l.scrollTop = y; var f = $('ajLarq'); if (f) f.addEventListener('change', function () { if (f.files[0]) lerDocPrazo(f.files[0]); });
  }
  function lerForm() { if (LEMB && LEMB.modo === 'novo' && $('ajLtxt')) { LEMB.texto = $('ajLtxt').value; LEMB.data = $('ajLdt').value; LEMB.todos = !!($('ajLtodos') && $('ajLtodos').checked); } if (S.busca && $('ajBtxt')) S.busca.q = $('ajBtxt').value; }
  function falhouAvs(e) { if (e.servidor) anotar('avisos', 'erro', '', e.message); if (LEMB) LEMB.espera = ''; S.avsErro = e.message; desenhar(); var l = $('ajLista'); if (l) { var x = l.querySelector('.aj-erro'); if (x && x.scrollIntoView) x.scrollIntoView({ block: 'nearest' }); } }
  function lerDocPrazo(f) {
    if (f.size > 8 * 1048576) return falhouAvs(new Error('O arquivo é grande demais (máximo 8 MB).'));
    LEMB = { modo: 'lido', nome: f.name, lista: [], espera: 'Lendo o documento… (pode levar meio minuto)' }; S.avsErro = ''; desenhar();
    var fr = new FileReader(); fr.onerror = function () { LEMB = null; falhouAvs(new Error('Não consegui abrir o arquivo.')); };
    fr.onload = function () { chamar('prazosLer', { dados: String(fr.result), mime: f.type }).then(function (r) { if (!LEMB || LEMB.modo !== 'lido') return; LEMB.espera = ''; LEMB.lista = r.prazos; desenhar(); }).catch(function (e) { LEMB = null; falhouAvs(e); }); };
    fr.readAsDataURL(f);
  }
  function cliqueAvs(ev) {
    var t = ev.target.closest ? ev.target.closest('[data-aja]') : null; if (!t || t.disabled) return; var a = t.dataset.aja, k = t.dataset.ajk;
    var faz = function (acao, d) { lerForm(); t.disabled = true; S.avsErro = ''; return chamar(acao, d).then(function (r) { S.adiar = ''; receberAvs(r); }).catch(function (e) { t.disabled = false; falhouAvs(e); throw e; }); }, nada = function () {};
    if (a === 'novo') { LEMB = { modo: 'novo' }; S.avsErro = ''; desenhar(); $('ajLtxt').focus(); return; }
    if (a === 'cancelar') { LEMB = null; S.avsErro = ''; desenhar(); return; }
    if (a === 'adiar') { S.adiar = k; S.adiarData = false; desenhar(); return; }
    if (a === 'adcal') { S.adiarData = true; desenhar(); var c = $('ajAdt'); if (c) { c.focus(); try { if (c.showPicker) c.showPicker(); } catch (e) { /* o navegador abre ao tocar */ } } return; }
    if (a === 'addt') { var dt = $('ajAdt') ? $('ajAdt').value : ''; if (!dt) return falhouAvs(new Error('Escolha o dia no calendário.'));
      if (dt < $('ajAdt').min || dt > $('ajAdt').max) return falhouAvs(new Error('Escolha um dia entre amanhã e a véspera do prazo.'));
      return faz('prazoMarcar', { chave: k, marcar: 'adiado', ate: dt }).then(function () { S.adiarData = false; }).catch(nada); }
    if (/^ad\d$/.test(a)) return faz('prazoMarcar', { chave: k, marcar: 'adiado', dias: Number(a.slice(2)) }).catch(nada);
    if (a === 'resolver' || a === 'voltar') return faz('prazoMarcar', { chave: k, marcar: a === 'resolver' ? 'resolvido' : 'voltar' }).catch(nada);
    if (a === 'apagar') { if (window.confirm('Apagar este lembrete?')) faz('prazoApagar', { id: k }).catch(nada); return; }
    if (a === 'salvar') { lerForm(); if (!LEMB.data) return falhouAvs(new Error('Escolha a data.')); return faz('prazoCriar', { lista: [{ data: LEMB.data, texto: LEMB.texto }], paraTodos: LEMB.todos }).then(function () { LEMB = null; desenhar(); }).catch(nada); }
    if (a === 'lidas') { var l = LEMB.lista.filter(function (p, i) { var x = document.querySelector('[data-ajlida="' + i + '"]'); return x && x.checked; }); if (!l.length) return falhouAvs(new Error('Marque pelo menos uma data.'));
      return faz('prazoCriar', { lista: l, fonte: 'Do documento ' + LEMB.nome }).then(function () { LEMB = null; desenhar(); }).catch(nada); }
    if (a === 'buscar') { var q = $('ajBtxt').value; t.disabled = true; chamar('ajudaBuscar', { termo: q }).then(function (r) { S.busca = { q: q, l: r }; S.avsErro = ''; if ($('ajBtxt')) $('ajBtxt').value = q; desenhar(); }).catch(function (e) { t.disabled = false; falhouAvs(e); }); return; }
    if (a === 'apconv') { if (!window.confirm(k === 'todas' ? 'Apagar TODAS as suas conversas com o Posso ajudar? Não dá para recuperar.' : 'Apagar esta conversa? Não dá para recuperar.')) return;
      t.disabled = true; chamar('ajudaApagar', { id: k }).then(function () { S.conv = (S.conv || []).filter(function (c) { return k !== 'todas' && c.id !== k; }); if (S.busca) S.busca.l = S.busca.l.filter(function (c) { return k !== 'todas' && c.id !== k; }); desenhar(); }).catch(function (e) { t.disabled = false; falhouAvs(e); }); return; }
    if (a === 'chat') { var m = (S.conv || []).filter(function (x) { return x.id === k; })[0]; if (!m || !m.lembrete) return;
      var lt = $('ajLt_' + k), ld = $('ajLd_' + k), novo = { texto: lt ? lt.value.trim() : m.lembrete.texto, data: ld ? ld.value : m.lembrete.data };
      if (novo.texto.length < 3) return erro('Escreva do que você quer ser lembrado.'); if (!novo.data) return erro('Escolha a data do lembrete.');
      t.disabled = true; chamar('prazoCriar', { lista: [novo] }).then(function (r) { m.lembrete = { ok: true, data: novo.data.replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$3/$2/$1'), texto: novo.texto }; receberAvs(r); }).catch(function (e) { t.disabled = false; erro(e.message); }); }
  }
  function htmlLembChat(m) {
    var p = m.lembrete; if (!p) return '';
    return '<div class="aj-cartao">' + (p.ok ? '✓ Lembrete criado para <b>' + esc(p.data) + '</b>. Está na aba 🔔 Avisos.' : '<b>Criar este lembrete?</b> <span class="aj-cinza">Confira e corrija se precisar.</span>' +
      '<div class="aj-campo" style="margin-top:6px"><label for="ajLt_' + esc(m.id) + '">Lembrar de</label><input id="ajLt_' + esc(m.id) + '" maxlength="200" value="' + esc(p.texto) + '"></div>' +
      '<div class="aj-campo" style="margin-top:6px"><label for="ajLd_' + esc(m.id) + '">Data</label><input id="ajLd_' + esc(m.id) + '" type="date" value="' + esc(String(p.data || '').replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, '$3-$2-$1')) + '"></div>' +
      '<div class="aj-bts">' + ba('chat', m.id, '✓ Criar lembrete', 'aj-b1') + '</div>') + '</div>';
  }

  // ==================== "✓ Feito" (12/12/2026): o que o assistente já fez, com Desfazer ====================
  // S.feitos = { itens } | null (ler de novo). O servidor confere se nada mudou depois antes de desfazer.
  var ICONE = { preparar: '🧰', turmas: '📚', prog: '📊', anual: '📋' };
  function lerFeitos() { S.feitoErro = ''; return chamar('assistenteFeitos', {}).then(function (r) { S.feitos = r; }).catch(function (e) { S.feitoErro = erroFeito(e); }).then(function () { if (S.modo === 'feito') desenhar(); }); }
  function erroFeito(e) { return /OCUPADO/.test(e.message) ? 'O sistema está ocupado. Tente de novo em um minuto.' : /Failed to fetch|NetworkError|Load failed/i.test(e.message) ? 'Sem internet agora. Abra a lista de novo antes de tentar.' : e.message; }
  function htmlFeito(x) {
    return '<div class="aj-linha"><span>' + (x.rad ? '' : (ICONE[x.funcao] || '') + ' ') + esc(x.titulo) + ' <span class="aj-cinza">' + esc(x.hora) + '</span>' + (x.desfeito ? '<br><span class="aj-cinza">↩ Desfeito</span>' : '') + '</span>' +
      (x.pode ? '<button type="button" class="aj-lk" data-ajfeito="' + esc(x.id) + '"' + (S.desfazendo ? ' disabled' : '') + '>' + (S.desfazendo === x.id ? 'Desfazendo…' : 'Desfazer') + '</button>' : x.link && !x.desfeito && location.pathname.split('/').pop() !== x.link ? '<a class="aj-lk" href="' + esc(x.link) + '">Abrir</a>' : '') + '</div>';
  }
  function htmlFeitos() {
    var l = S.feitos && S.feitos.itens, h = S.feitoMsg ? '<div class="aj-erro aj-neutro" role="status">' + esc(S.feitoMsg) + '</div>' : '', dias = []; if (S.feitoErro) h += '<div class="aj-erro" role="alert">' + esc(S.feitoErro) + '</div>';
    if (!l) return h + (S.feitoErro ? '<div class="aj-bts"><button type="button" class="aj-b2" data-ajfeito="reler">Tentar de novo</button></div>' : '<p class="aj-pensando">Abrindo a lista…</p>');
    if (!l.length) return h + '<div class="aj-intro"><b>Ainda não fiz nada por aqui.</b><br>Tudo o que eu fizer com a sua autorização aparece nesta lista, com a data e, quando for possível, o botão Desfazer.</div>';
    h += '<div class="aj-cinza">O que eu fiz com a sua autorização.</div>';
    l.forEach(function (x) { var d = dias[dias.length - 1]; if (!d || d.dia !== x.dia) dias.push(d = { dia: x.dia, l: [], rad: [] }); (x.rad ? d.rad : d.l).push(x); });
    return h + dias.map(function (d) {   // os documentos lançados na RAD no mesmo dia ficam juntos
      return '<div><b>' + esc(d.dia) + '</b>' + d.l.map(htmlFeito).join('') + (d.rad.length ? '<details class="aj-sec" style="border:0"' + ((S.feitoAb || {})[d.dia] || d.rad.length < 4 ? ' open' : '') + ' data-ajdia="' + esc(d.dia) + '"><summary>📊 Documentos da progressão (' + d.rad.length + ')</summary>' + d.rad.map(htmlFeito).join('') + '</details>' : '') + '</div>';
    }).join('');
  }
  function cliqueFeito(ev) {
    var t = ev.target.closest ? ev.target.closest('[data-ajfeito]') : null; if (!t || t.disabled || S.desfazendo) return; var id = t.dataset.ajfeito;
    S.feitoErro = ''; S.feitoMsg = ''; if (id === 'reler') { S.feitos = null; desenhar(); lerFeitos(); return; }
    var x = S.feitos.itens.filter(function (i) { return i.id === id; })[0]; if (!x || !window.confirm('Desfazer "' + x.titulo + '"?\n\n' + x.aviso)) return;
    S.feitoAb = {}; document.querySelectorAll('[data-ajdia]').forEach(function (d) { S.feitoAb[d.dataset.ajdia] = d.open; });
    S.desfazendo = id; desenhar();
    chamar('assistenteDesfazer', { id: id }).then(function (r) { S.feitos = r; S.feitoMsg = '✓ Desfeito. Se a página ainda mostrar como estava, recarregue.'; carregarEst().catch(function () {}); })
      .catch(function (e) { S.feitoErro = erroFeito(e); })
      .then(function () { S.desfazendo = ''; desenhar(); if (S.modo === 'feito') $('ajLista').scrollTop = 0; });
  }

  // ==================== "🛠 Criar com o Claude" (12/12/2026, só o administrador) ====================
  // Um chat só: 💡 Perguntar (Gemini) · 🛠 Criar com o Claude · 📋 Ideias. A conversa fica no servidor: começa num aparelho e continua em outro.
  var ETAPAS = { ideia: '💾 Ideia guardada', conversa: '💬 Em conversa', fila: '⏳ Na fila', programando: '🛠 Programando', aprovar: '🙋 Espera o seu OK', publicando: '🚀 Publicando', no_ar: '✅ No ar', falhou: '⚠ Não deu para programar', falhou_publicar: '⚠ Publicação falhou', desfeito: '↩ Desfeita', enviada: '📨 Enviada ao administrador', aceita: '👍 Aceita: vai ser programada', recusada: '✋ Não vai ser programada agora', de_colega: '📨 Ideia de colega' };
  var CAMINHO = ['fila', 'programando', 'publicando', 'no_ar'], relogio = null;
  function mudarModo(m) { S.modo = m; S.avisoProj = ''; guardarProj(); desenhar(); if (m === 'ideias') listarProj(); if (m === 'avisos') { S.avsErro = ''; carregarAvs(true).catch(falhouAvs); } if (m === 'feito') lerFeitos(); }
  function guardarProj() { gravarS('aj_proj', S.modo === 'claude' ? JSON.stringify({ id: S.proj ? S.proj.id : '' }) : null); }
  function htmlAbas() {
    var n = nAvisos(), l = [['perguntar', '💡 Perguntar'], ['avisos', '🔔 Avisos' + (n ? '<span class="aj-ab">' + n + '</span>' : '')]];
    l.splice(1, 0, ['claude', '🛠 Criar'], ['ideias', '📋 Ideias']);   // 13/12/2026: colegas também (só para ideias; programar é do administrador)
    if (EST_PREP && EST_PREP.liberado) l.push(['feito', '✓ Feito']);
    return l.map(function (a) { return '<button type="button" data-ajm="' + a[0] + '" aria-pressed="' + (S.modo === a[0]) + '">' + a[1] + '</button>'; }).join('');
  }
  function desenharModo() {   // true = a área da conversa já foi desenhada aqui
    var ab = $('ajAbas'), adm = !!S.admin; ab.style.display = 'flex'; ab.innerHTML = htmlAbas();
    var claude = S.modo === 'claude', ideias = S.modo === 'ideias', avs = S.modo === 'avisos', fei = S.modo === 'feito';
    $('ajIdeias').style.display = claude || ideias || avs || fei ? 'none' : '';
    $('ajPe').style.display = ideias || avs || fei || (claude && S.proj && ['ideia', 'conversa', 'falhou'].indexOf(S.proj.etapa) === -1) ? 'none' : '';
    $('ajTexto').placeholder = claude ? (S.proj ? (adm ? 'Responda ao Claude…' : 'Responda ao assistente…') : 'Conte o que você quer criar ou mudar na plataforma…') : 'Pergunte sobre a plataforma, alunos, notas, documentos, progressão…';
    $('ajEnviar').disabled = claude ? !!S.pensando : !!S.enviando;
    if (claude) { $('ajLista').innerHTML = htmlProj(); rolar(); return true; }
    if (avs) { desenharAvisos(); return true; }
    if (fei) { var lf = $('ajLista'), yf = lf.scrollTop; lf.innerHTML = htmlFeitos(); lf.scrollTop = yf; return true; }
    if (ideias) { $('ajLista').innerHTML = htmlIdeias(); return true; }
    return false;
  }
  function rolar() { var l = $('ajLista'); l.scrollTop = l.scrollHeight; }
  function htmlProj() {
    var p = S.proj, h = '';
    if (!p && !S.falando && S.area) return '<div class="aj-intro"><b>O que você precisa em Pesquisa e Projetos?</b><br>Escreva do seu jeito. Se já existir, eu ensino a usar. Se não existir, mostro a ideia; quando você aprovar, o <b>Claude programa</b>, testa e publica.<br><span class="aj-cinza">Vale só para esta página (Pesquisa e DNP). A programação costuma levar de 10 a 30 minutos, então dá para pedir no começo da aula. Fica igual para todos os grupos e dá para desfazer.</span></div>' + avisoHtml();
    if (!p && !S.falando && !S.admin) return '<div class="aj-intro"><b>Tem uma ideia para melhorar a plataforma?</b><br>Conte aqui. O assistente (Gemini) ajuda a deixar a ideia clara e diz se já existe algo parecido. Quando estiver bom, clique em <b>📨 Enviar ao administrador</b>: ele decide se ela vai ser programada, e você recebe um aviso.</div>' + avisoHtml();
    if (!p && !S.falando) return '<div class="aj-intro"><b>Aqui você fala com o Claude, o programador da plataforma.</b><br>Conte a ideia. Ele responde com a proposta, vocês combinam os detalhes e, quando estiver bom, você clica em <b>✅ Implementar</b>: ele programa, testa e publica.' +
      '<br><span class="aj-cinza">Cada resposta leva de meio minuto a alguns minutos e usa a franquia da sua assinatura do Claude.</span></div>' + avisoHtml();
    if (p) {
      if (p.deColega) h += '<div class="aj-teste">📨 Ideia de <b>' + esc(p.de) + '</b>. Só você decide se ela vai ser programada.</div>';
      h += '<div class="aj-ptopo"><b>' + esc(p.titulo) + '</b><span class="aj-cinza">' + esc(ETAPAS[p.etapa] || p.etapa) + '</span><button type="button" class="aj-lk" data-ajx="nova">+ nova conversa</button></div>';
      (p.mensagens || []).forEach(function (m) { h += m.papel === 'ia' ? '<div class="aj-msg aj-ia"><span class="aj-cinza">' + (m.ia === 'Gemini' ? (p.colega || !S.admin ? 'Assistente (Gemini)' : 'Gemini (o Claude não respondeu)') : 'Claude') + '</span><br>' + md(m.texto) + '</div>' : '<div class="aj-msg aj-eu">' + md(m.texto) + '</div>'; });
    }
    if (S.falando) h += '<div class="aj-msg aj-eu">' + md(S.falando) + '</div>';
    if (S.pensando) h += '<p class="aj-pensando">' + esc(S.pensando) + '</p>';
    if (p && !S.pensando && !S.falando) h += htmlEtapa(p);
    return h + avisoHtml();
  }
  function avisoHtml() { return S.avisoProj ? '<div class="aj-erro' + (S.avisoProj.ok ? ' aj-neutro' : '') + '">' + esc(S.avisoProj.t) + '</div>' : ''; }
  function bx(a, t, c) { return '<button type="button" class="' + (c || 'aj-b1') + '" data-ajx="' + a + '">' + t + '</button>'; }
  function htmlEtapa(p) {
    var ult = (p.mensagens || [])[p.mensagens.length - 1] || {}, r = p.resumo;
    if (p.deColega) return p.etapa === 'enviada' ? '<div class="aj-cartao"><b>' + esc((r && r.titulo) || p.titulo) + '</b><br>' + md((r && r.texto) || '') + '<div class="aj-bts">' + bx('aceitar', '🛠 Levar ao Claude') + bx('recusar', 'Não agora', 'aj-b2') + '</div></div>' : '<div class="aj-cartao">' + esc(ETAPAS[p.etapa] || p.etapa) + '</div>';
    if (p.area && !S.admin && p.etapa === 'conversa') {   // professora da área: já existe → aprende a usar; não existe → aprova a ideia
      if (ult.papel !== 'ia') return '<div class="aj-bts">' + bx('buscar', 'Buscar a resposta') + '</div>';
      if (r && r.n === p.mensagens.length) return '<div class="aj-cartao"><b>💡 A ideia:</b><br><b>' + esc(r.titulo) + '</b><br>' + md(r.texto) +
        (r.delicado ? '<div class="aj-teste" style="margin-top:8px">🔒 Fala de algo delicado ("' + esc(r.delicado) + '"): o Claude programa, mas só vai ao ar com o OK do administrador.</div>' : '<br><span class="aj-cinza">Para mudar algo, escreva abaixo antes de aprovar.</span>') +
        '<div class="aj-bts">' + bx('autorizar', '✓ Aprovar e programar') + bx('tirar', 'Desistir', 'aj-b2') + '</div></div>';
      return ult.jaExiste ? '<div class="aj-bts">' + bx('resolvido', '✓ Era isso') + bx('criar', 'Não é isso: quero criar', 'aj-b2') + '</div>' : '';
    }
    if (!S.admin && !(p.area && p.etapa !== 'ideia')) {   // colega: conversa com o Gemini e envia; não programa
      if (p.etapa === 'ideia') return '<div class="aj-bts">' + bx('buscar', '💬 Detalhar com o assistente') + bx('enviar', '📨 Enviar ao administrador', 'aj-b2') + bx('tirar', 'Tirar da lista', 'aj-b2') + '</div>';
      if (p.etapa === 'conversa') return ult.papel !== 'ia' ? '<div class="aj-bts">' + bx('buscar', 'Buscar a resposta') + '</div>' : '<div class="aj-bts">' + bx('enviar', '📨 Enviar ao administrador') + bx('tirar', 'Desistir', 'aj-b2') + '</div>';
      var tc = { enviada: '<b>📨 Enviada ao administrador.</b> Você recebe um aviso quando ele decidir.', aceita: '<b>👍 O administrador aceitou.</b> A ideia vai para a programação.', no_ar: '<b>✅ A sua ideia já está no ar.</b> Recarregue a página para ver.', recusada: '<b>✋ Não vai ser programada agora.</b>' + (p.nota ? '<br>Motivo: ' + esc(p.nota) : '') }[p.etapa] || esc(ETAPAS[p.etapa] || p.etapa);
      return '<div class="aj-cartao">' + tc + (p.etapa === 'enviada' ? '' : '<div class="aj-bts">' + bx('tirar', 'Tirar da lista', 'aj-b2') + '</div>') + '</div>';
    }
    if (p.etapa === 'ideia') return '<div class="aj-bts">' + bx('buscar', '🛠 Discutir com o Claude') + bx('tirar', 'Tirar da lista', 'aj-b2') + '</div>';
    if (p.etapa === 'conversa') {
      if (ult.papel !== 'ia') return '<div class="aj-bts">' + bx('buscar', 'Buscar a resposta do Claude') + '</div>';
      if (r && r.n === p.mensagens.length) return '<div class="aj-cartao"><b>É isto que vou programar:</b><br><b>' + esc(r.titulo) + '</b><br>' + md(r.texto || '(o que foi combinado na conversa)') +
        (r.delicado ? '<div class="aj-teste" style="margin-top:8px">🔒 Mexe em algo delicado ("' + esc(r.delicado) + '"). Vou programar e testar, mas <b>só publico com o seu segundo OK</b>.</div>' : '<br><span class="aj-cinza">Quando os testes passarem, publica sozinho. Você pode desfazer depois.</span>') +
        '<div class="aj-bts">' + bx('autorizar', '✓ Autorizar e programar') + bx('voltar', 'Ainda não', 'aj-b2') + '</div></div>';
      return '<div class="aj-bts">' + bx('resumir', '✅ Implementar') + bx('tirar', 'Desistir', 'aj-b2') + '</div>';
    }
    var i = CAMINHO.indexOf(p.etapa === 'aprovar' ? 'publicando' : p.etapa), linha = i === -1 ? '' : '<div class="aj-passos">' + ['Na fila', 'Programando', p.etapa === 'aprovar' ? 'Seu OK' : 'Publicando', 'No ar'].map(function (t, k) { return '<span class="' + (k < i || p.etapa === 'no_ar' ? 'aj-ok' : k === i ? 'aj-ativo' : '') + '">' + (k < i || p.etapa === 'no_ar' ? '✓ ' : '') + t + '</span>'; }).join('') + '</div>';
    var pr = p.pr && S.admin ? ' <a class="aj-cinza" href="https://github.com/miguelmeirelles-oss/aula-por-ia-codigo/pull/' + p.pr + '" target="_blank" rel="noopener">ver a mudança (nº ' + p.pr + ')</a>' : '', t = '', b = '';
    if (p.etapa === 'fila') { t = 'O Claude foi chamado e começa em instantes. Costuma levar de 10 a 30 minutos. Pode fechar a janela: você recebe uma mensagem quando terminar.'; b = bx('rechamar', 'Chamar de novo', 'aj-b2'); }
    if (p.etapa === 'programando') t = 'O Claude está programando e testando. Pode fechar a janela: você recebe uma mensagem quando terminar.';
    if (p.etapa === 'aprovar') { t = '<b>Está pronto e espera o seu OK.</b>' + (p.nota ? '<br>' + md(p.nota) : ''); b = bx('publicar', '✅ Publicar agora'); if (p.area && !S.admin) { t = '<b>Está pronto, mas espera o OK do administrador</b>, porque passa do que pode ir ao ar sozinho. Ele já foi avisado.' + (p.nota ? '<br>' + md(p.nota) : ''); b = ''; } }
    if (p.etapa === 'publicando') t = 'Os testes finais estão rodando e a mudança vai ao ar em uns 2 minutos.';
    if (p.etapa === 'no_ar') { t = '<b>Já está no ar.</b> Recarregue a página para ver.' + (p.nota ? '<br>' + md(p.nota) : ''); b = bx('desfazer', '↩ Desfazer esta mudança', 'aj-b2') + bx('tirar', 'Tirar da lista', 'aj-b2'); }
    if (p.etapa === 'falhou') t = '<b>Não deu para programar.</b>' + (p.nota ? '<br>' + md(p.nota) : '') + '<br>Responda abaixo para ajustar o pedido e tentar de novo.';
    if (p.etapa === 'falhou_publicar') { t = '<b>A publicação não passou nos testes finais.</b> A versão anterior continua funcionando. A revisão da madrugada olha o que houve.'; b = bx('desfazer', '↩ Desfazer esta mudança', 'aj-b2'); }
    if (p.etapa === 'desfeito') { t = 'A mudança foi desfeita. A versão sem ela volta ao ar em uns 2 minutos.'; b = bx('tirar', 'Tirar da lista', 'aj-b2'); }
    return '<div class="aj-cartao">' + linha + t + pr + (b ? '<div class="aj-bts">' + b + '</div>' : '') + '</div>';
  }
  function htmlIdeias() {
    var l = S.projs; if (!l) return '<p class="aj-pensando">Carregando…</p>' + avisoHtml();
    if (!l.length) return '<div class="aj-intro">Nenhuma ideia ainda. Elas aparecem aqui quando você ' + (S.admin ? 'guarda uma ideia ou conversa com o Claude' : 'conta uma ideia na aba 🛠 Criar') + '.</div>';
    return l.map(function (p) { return '<button type="button" class="aj-item" data-ajproj="' + esc(p.id) + '"><b>' + esc(p.titulo) + '</b><span class="aj-cinza">' + esc(ETAPAS[p.etapa] || p.etapa) + (p.de ? ' de ' + esc(p.de) : '') + ' · ' + esc(p.em) + '</span></button>'; }).join('') + avisoHtml();
  }
  function avisar(t, ok) { S.avisoProj = t ? { t: t, ok: ok } : ''; desenhar(); }
  function listarProj() { chamar('projetosListar', {}).then(function (l) { S.projs = l; if (S.modo === 'ideias') desenhar(); }).catch(function (e) { S.projs = S.projs || []; avisar(e.message); }); }
  function abrirProj(id) {
    S.modo = 'claude'; S.proj = null; S.pensando = 'Abrindo…'; S.avisoProj = ''; desenhar();
    return chamar('projetoAbrir', { id: id }).then(function (p) { S.pensando = ''; receber(p); }).catch(function (e) { S.pensando = ''; avisar(e.message); });
  }
  function receber(p) { S.proj = p; guardarProj(); avisar(p.aviso || '', true); acompanhar(); }
  // enquanto programa ou publica, confere sozinho a cada 30 s (só com a janela aberta)
  function acompanhar() {
    clearTimeout(relogio); var p = S.proj; if (!p || ['fila', 'programando', 'publicando'].indexOf(p.etapa) === -1) return;
    relogio = setTimeout(function () {
      if (!S.aberto || S.modo !== 'claude' || !S.proj || S.proj.id !== p.id) return;
      chamar('projetoAbrir', { id: p.id }).then(function (x) { if (S.proj && S.proj.id === x.id) receber(x); }).catch(acompanhar);
    }, 30000);
  }
  // manda a mensagem (ou, sem texto, só busca a resposta) e pergunta de novo até o Claude responder: o mesmo pedido não dispara duas vezes
  function falar(txt, novo) {
    if (S.pensando) return; if (novo) S.proj = null;
    var id = S.proj ? S.proj.id : '', ctx = pagina(), tent = 0; S.modo = 'claude'; S.falando = txt || ''; S.pensando = S.admin ? 'O Claude está lendo…' : 'O assistente está lendo…'; S.avisoProj = ''; desenhar();
    var passo = function (t) {
      return chamar('projetoFalar', { id: id, texto: t, contexto: ctx }).then(function (r) {
        id = r.projeto.id; S.proj = r.projeto; S.falando = ''; guardarProj();
        if (!r.aguardando) return;
        if (++tent > 30) throw new Error('O Claude está demorando mais que o normal. A conversa está guardada: clique em "Buscar a resposta" daqui a pouco.');
        S.pensando = 'O Claude está pensando… (' + Math.max(1, Math.round(tent / 2)) + ' min)'; desenhar();
        return new Promise(function (ok) { setTimeout(ok, 3000); }).then(function () { return passo(''); });
      });
    };
    passo(txt || '').then(function () { S.pensando = ''; desenhar(); }).catch(function (e) {
      S.pensando = ''; if (S.falando && $('ajTexto')) $('ajTexto').value = S.falando; S.falando = ''; avisar(e.message); });
  }
  function acaoProj(a) {
    var p = S.proj, faz = function (acao, espera) { S.pensando = espera; S.avisoProj = ''; desenhar(); return chamar(acao, { id: p.id }).then(function (x) { S.pensando = ''; receber(x); }).catch(function (e) { S.pensando = ''; avisar(e.message); }); };
    if (a === 'nova') { S.proj = null; clearTimeout(relogio); guardarProj(); avisar(''); $('ajTexto').focus(); return; }
    if (a === 'buscar') return falar('');
    if (a === 'criar') return falar('Não é isso. Quero criar uma função nova para o que eu pedi.');
    if (a === 'resolvido') { chamar('projetoArquivar', { id: p.id }).then(function (l) { S.projs = l; }).catch(function () {}); S.proj = null; guardarProj(); return avisar('Combinado. Precisando de outra coisa, é só escrever abaixo.', true); }
    if (a === 'autorizar' && p.area && !S.admin && $('ajTexto').value.trim()) return avisar('Você escreveu uma mensagem que ainda não foi enviada. Envie ou apague antes de aprovar.');
    if (a === 'resumir') { if ($('ajTexto').value.trim()) return avisar('Você escreveu uma mensagem que ainda não foi enviada. Envie ou apague antes de implementar.'); return faz('projetoResumir', 'Escrevendo o que será programado…'); }
    if (a === 'voltar') { p.resumo = null; desenhar(); return; }
    if (a === 'autorizar') return faz('projetoImplementar', 'Chamando o Claude para programar…');
    if (a === 'rechamar') return faz('projetoRechamar', 'Chamando…');
    if (a === 'enviar') { if ($('ajTexto').value.trim()) return avisar('Você escreveu uma mensagem que ainda não foi enviada. Envie ou apague antes.'); if (window.confirm('Enviar esta ideia ao administrador? Depois de enviada, ela não muda mais.')) faz('projetoEnviar', 'Resumindo a ideia e enviando…'); return; }
    if (a === 'aceitar') return faz('projetoAceitar', 'Trazendo a ideia para a sua lista…');
    if (a === 'recusar') { var mot = window.prompt('Por que não agora? O colega vê o motivo (pode deixar em branco).', ''); if (mot === null) return; S.pensando = 'Guardando…'; desenhar();
      chamar('projetoRecusar', { id: p.id, motivo: mot }).then(function (l) { S.pensando = ''; S.projs = l; S.proj = null; mudarModo('ideias'); }).catch(function (e) { S.pensando = ''; avisar(e.message); }); return; }
    if (a === 'publicar') { if (window.confirm('Publicar esta mudança agora?')) faz('projetoPublicar', 'Publicando…'); return; }
    if (a === 'desfazer') { if (window.confirm('Desfazer "' + p.titulo + '"? Só esta mudança sai; o resto continua.')) faz('projetoDesfazer', 'Desfazendo…'); return; }
    if (a === 'tirar') { if (!window.confirm('Tirar "' + p.titulo + '" da lista?')) return;
      chamar('projetoArquivar', { id: p.id }).then(function (l) { S.projs = l; S.proj = null; mudarModo('ideias'); }).catch(function (e) { avisar(e.message); }); }
  }
  function cliqueProj(ev) {
    var t = ev.target.closest ? ev.target.closest('[data-ajm],[data-ajx],[data-ajproj],[data-ajlevar],[data-ajguardar]') : null; if (!t || t.disabled) return; var d = t.dataset;
    if (d.ajm) return mudarModo(d.ajm);
    if (d.ajproj) return abrirProj(d.ajproj);
    if (d.ajx) return acaoProj(d.ajx);
    var m = (S.conv || []).filter(function (x) { return x.id === (d.ajlevar || d.ajguardar); })[0]; if (!m) return;
    if (d.ajlevar) return falar(m.pergunta, true);
    t.disabled = true; chamar('projetoGuardar', { texto: m.pergunta, contexto: pagina() }).then(function () { t.textContent = '✓ Guardada em 📋 Ideias'; S.projs = null; }).catch(function (e) { t.disabled = false; erro(e.message); });
  }
  function retomarProj() {
    try { var x = JSON.parse(lerS('aj_proj') || 'null'); if (!x) return; S.modo = 'claude'; S.retomar = x.id || ''; } catch (e) { /* segue */ }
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
    // a página já perguntou quem está logado? aproveita a resposta; se ela falhou, a próxima tentativa pergunta de novo
    var daPagina = window.SessaoPagina; window.SessaoPagina = null;
    (daPagina || chamar('sessao', {})).then(function (s) {
      if (!s) { deNovo(); return; }
      if (s.logado === false || !s.professor || ehProf) return;
      ehProf = true; criarBotao();
      setInterval(function () { var ok = permitido(); visivel(ok); if (ok) posicionar(); if (ok && S.irGuia && EST_PREP) { var qg = S.irGuia; S.irGuia = ''; if (EST_PREP.liberado && (EST_PREP.prog || qg === 'turmas')) { abrir(); abrirGuia(qg); } } if (ok && S.irAvisos) { S.irAvisos = false; if (P) { P = null; guardarP(); } abrir(); mudarModo('avisos'); } }, 1200);
      visivel(permitido());
      retomarPrep(); retomarProj();
      carregarAvs().catch(function () {});   // sem rede, o número vermelho só não aparece
      if (/[?&]ajuda=avisos/.test(location.search)) { S.irAvisos = true; try { history.replaceState(null, '', location.pathname); } catch (e) { /* segue */ } }   // veio do aviso no celular
      var ug = (location.search.match(/[?&]guia=(1|anual|turmas)/) || [])[1], sg = lerS('aj_guia');   // veio do aviso, ou recarregou a página no meio
      if (ug || (sg && lerS('aj_aberto') === '1' && naTela(sg))) { S.irGuia = ug === '1' ? 'prog' : ug || sg; if (ug) try { history.replaceState(null, '', location.pathname); } catch (e) { /* segue */ } }
      if (S.irGuia || lerS('aj_prep_ok') !== '1') carregarEst().catch(function () {});   // o número vermelho no botão
      if (lerS('aj_aberto') === '1' && permitido()) abrir();   // estava aberto na página anterior: continua aberto
    }).catch(deNovo);
  }
  window.PossoAjudar = { anotar: anotar, feito: feito, abrir: function () { if (ehProf) abrir(); }, fechar: fechar,
    // o "🛠 Implementar agora" do 💬 Avisar abre aqui (um chat só); false = esta página não tem o chat do professor agora
    claude: function () { if (!permitido()) return false; P = null; guardarP(); if (GUIA) fecharGuia(); S.modo = 'claude'; abrir(); desenhar(); return true; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
