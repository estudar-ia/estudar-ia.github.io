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
      '.aj-conv{background:#e8eefc;color:#0E2A5C;font-size:14px;padding:10px 12px;border-bottom:1px solid #c9d6f5}.aj-adm{font-size:12.5px;color:#6b7280;padding:5px 12px;border-bottom:1px solid #e5e7eb}' +
      '#ajPainel .aj-b1,#ajPainel .aj-b2{display:inline-block;box-sizing:border-box;margin:0;border-radius:10px;padding:10px 14px;font-size:14.5px;font-weight:bold;cursor:pointer;text-decoration:none;text-align:center;line-height:1.3}' +
      '#ajPainel .aj-b1{border:1.5px solid #17389C;background:#17389C;color:#fff}#ajPainel .aj-b2{border:1.5px solid #17389C;background:#fff;color:#17389C}#ajPainel .aj-sel{background:#e8eefc}#ajPainel button:disabled{opacity:.55}' +
      '#ajPainel .aj-lk{border:0;background:none;color:#17389C;font-size:inherit;text-decoration:underline;cursor:pointer;padding:3px 0;margin:0}.aj-volta{align-self:flex-start;font-size:13.5px}' +
      '.aj-bts{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.aj-ops{display:flex;gap:8px;flex-wrap:wrap}.aj-larga{max-width:100%;align-self:stretch}.aj-cinza{color:#5b6472;font-size:13px}' +
      '.aj-ol{margin:8px 0 10px 20px;padding:0}.aj-ol li{margin-bottom:4px}.aj-campo label{display:block;font-size:13px;font-weight:bold;margin:0 0 4px}.aj-campo input{width:100%;box-sizing:border-box;border:1.5px solid #94a3b8;border-radius:10px;padding:10px 12px;font:inherit;font-size:16px}' +
      '.aj-erro{color:#b3261e;font-size:13.5px}.aj-erro:empty{display:none}.aj-neutro{color:#4b5563;font-style:italic}.aj-teste{background:#fff6dc;color:#6b4e00;border-radius:8px;padding:6px 10px;font-size:13px}' +
      '.aj-passos{display:flex;gap:6px;flex-wrap:wrap}.aj-passos span{font-size:12.5px;border:1px solid #cbd5e1;border-radius:999px;padding:3px 9px;color:#5b6472}.aj-passos .aj-ativo{border-color:#17389C;color:#17389C;font-weight:bold}.aj-passos .aj-ok{border-color:#15803d;color:#15803d}' +
      '.aj-tab{width:100%;border-collapse:collapse;margin-top:6px;font-size:13.5px}.aj-tab td{padding:5px 4px;border-top:1px solid #dfe3ea;text-align:left;vertical-align:top}.aj-quem label{display:block;padding:7px 0;font-size:14.5px}' +
      '#ajAbas{display:none;gap:4px;padding:8px 10px 0;border-bottom:1px solid #c9d6f5;background:#f8fafc}#ajAbas button{flex:1 1 auto;border:0;border-bottom:3px solid transparent;background:none;color:#4b5563;font-size:13px;padding:6px 4px 7px;cursor:pointer}#ajAbas button[aria-pressed="true"]{color:#17389C;border-bottom-color:#17389C;font-weight:bold}' +
      '.aj-ptopo{display:flex;flex-wrap:wrap;gap:2px 10px;align-items:baseline;font-size:14px;border-bottom:1px solid #e5e7eb;padding-bottom:6px}.aj-ptopo b{flex:1 1 100%}.aj-ptopo .aj-lk{margin-left:auto;font-size:13px}' +
      '.aj-cartao{border:1.5px solid #17389C;border-radius:12px;padding:10px 12px;font-size:14px;background:#fff}.aj-cartao .aj-passos{margin-bottom:8px}' +
      '#ajPainel .aj-item{display:block;width:100%;text-align:left;border:1px solid #cbd5e1;border-radius:12px;background:#fff;color:#1f2a44;padding:10px 12px;font-size:14px;cursor:pointer}.aj-item b,.aj-item span{display:block}';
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
    chamar('ajudaAbrir', {}).then(function (r) { S.conv = r.conversa || []; S.implantadas = r.implantadas || []; S.admin = !!r.admin; if (!S.admin) S.modo = 'perguntar'; desenhar(); if (S.admin && S.retomar) { var rt = S.retomar; S.retomar = ''; abrirProj(rt); } })
      .catch(function (e) { S.conv = []; desenhar(); erro(e.message); });
  }
  function desenhar() {
    if (desenharPrep()) return;
    var box = $('ajIdeias');
    if (box) box.innerHTML = htmlConvite() + S.implantadas.map(function (i) { return '<div class="aj-ideia"><span>💡 <b>Sua ideia foi implantada:</b> ' + esc(i.texto) + '</span><button type="button" data-ajvista="' + esc(i.id) + '" title="ok, entendi">✕</button></div>'; }).join('');
    if (box) box.querySelectorAll('[data-ajvista]').forEach(function (x) { x.addEventListener('click', function () {
      var id = x.dataset.ajvista; S.implantadas = S.implantadas.filter(function (i) { return i.id !== id; }); desenhar(); chamar('ajudaIdeiaVista', { id: id }).catch(function () {});
    }); });
    var l = $('ajLista'); if (!l || !S.conv) return;
    if (desenharModo()) return;
    var h = '<div class="aj-intro">Pergunte o que quiser: <b>como fazer algo na plataforma</b>, <b>notas e desempenho dos alunos</b>, provas, documentos, <b>progressão e regras da CPPD</b>. ' +
      'A conversa fica guardada por 2 meses e a administração da plataforma pode ler para corrigir erros. Use 👍/👎 nas respostas: as erradas e as boas ideias viram melhorias da plataforma. <span style="color:#6b7280">(Enter muda de linha; Ctrl+Enter envia)</span></div>';
    S.conv.forEach(function (m) {
      h += '<div class="aj-msg aj-eu">' + md(m.pergunta) + '</div>' +
        '<div class="aj-msg aj-ia">' + md(m.resposta) + '<div class="aj-em">' + esc(m.em || '') +
        (m.id ? ' <button type="button" class="aj-voto' + (m.voto === 'up' ? ' aj-on' : '') + '" data-ajvoto="up" data-id="' + esc(m.id) + '" title="ajudou">👍</button><button type="button" class="aj-voto' + (m.voto === 'down' ? ' aj-on' : '') + '" data-ajvoto="down" data-id="' + esc(m.id) + '" title="errada ou não ajudou">👎</button>' : '') +
        (S.admin && m.id && !m.projeto ? ' <button type="button" class="aj-lk" data-ajlevar="' + esc(m.id) + '">🛠 levar ao Claude</button>' : '') + '</div></div>' +
        (S.admin && m.projeto ? '<div class="aj-bts" style="margin-top:0"><button type="button" class="aj-b1" data-ajlevar="' + esc(m.id) + '">🛠 Criar com o Claude</button><button type="button" class="aj-b2" data-ajguardar="' + esc(m.id) + '">💾 Guardar a ideia</button></div>' : '');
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
    if (S.admin && S.modo === 'claude') { if (txt && !S.pensando) { t.value = ''; t.style.height = 'auto'; falar(txt); } return; }
    if (!txt || S.enviando) return;
    S.enviando = txt; t.value = ''; t.style.height = 'auto'; $('ajEnviar').disabled = true; desenhar();
    chamar('ajudaEnviar', { texto: txt, pagina: pagina() }).then(function (r) {
      (S.conv = S.conv || []).push({ id: r.id, em: r.em, pergunta: txt, resposta: r.resposta, projeto: !!r.projeto, voto: '' });
      S.enviando = false; $('ajEnviar').disabled = false; desenhar();
    }).catch(function (e) { S.enviando = false; $('ajEnviar').disabled = false; t.value = txt; desenhar(); erro(e.message); });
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
  function nFaltam() { return EST_PREP && EST_PREP.liberado ? EST_PREP.faltam.length : 0; }
  function selo() {   // número vermelho no botão, como o de Mensagens
    var b = $('ajBotao'); if (!b) return; var n = adiado() ? 0 : nFaltam(), s = $('ajSelo');
    if (!n) { if (s) s.remove(); return; }
    if (!s) { s = document.createElement('span'); s.id = 'ajSelo'; b.appendChild(s); }
    s.textContent = n; s.title = 'Faltam ' + n + ' coisa(s) para preparar a sua conta';
  }
  function htmlConvite() {
    var e = EST_PREP; if (!e || !e.liberado) return '';
    var h = '', n = e.faltam.length;
    if (n) {
      h += '<div class="aj-conv">' + (adiado() ? '<button type="button" class="aj-lk" data-ajp="comecar">🧰 Preparar minha conta (falta ' + n + ')</button>' :
        '<b>👋 ' + (n === 1 ? 'Falta 1 coisa' : 'Faltam ' + n + ' coisas') + ' para eu trabalhar por você:</b> ' + e.faltam.map(function (f) { return NOMES_PASSO[f].toLowerCase().replace('gemini', 'Gemini').replace('google drive', 'Google Drive'); }).join(', ') + '. Leva uns 5 minutos.' +
        '<div class="aj-bts"><button type="button" class="aj-b1" data-ajp="comecar">Vamos lá</button><button type="button" class="aj-b2" data-ajp="depois">Depois</button></div>') + '</div>';
    }
    if (e.admin) h += '<div class="aj-adm">Só você vê: <button type="button" class="aj-lk" data-ajp="testar">🧪 testar "Preparar minha conta"</button> · <button type="button" class="aj-lk" data-ajp="quem">quem pode usar</button></div>';
    return h;
  }
  function passos() { var e = EST_PREP, l = ['chave']; if (e.prog) l.push('drive', 'perfil'); return l; }
  function pronto(p) { return P.teste ? !!P.feito[p] : EST_PREP.faltam.indexOf(p) === -1; }
  function comecar(teste) {
    P = { teste: !!teste, feito: {}, pular: {}, resp: {}, rad: false, corrigir: '', msg: '' };
    avancar();
  }
  function avancar() {   // próximo passo que falta e não foi pulado
    var l = passos().filter(function (p) { return !pronto(p) && !P.pular[p]; });
    P.passo = l[0] || 'fim'; P.msg = P.msg || ''; guardarP(); desenhar();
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
    return bolha(t) + '<div class="aj-bts"><button type="button" class="aj-b1" data-ajp="sair">Concluir</button></div>';
  }
  function htmlQuem() {
    var e = EST_PREP, todos = (e.liberados || []).indexOf('todos') !== -1;
    return bolha('<b>Quem pode usar o "Preparar minha conta"</b><br><span class="aj-cinza">Você sempre pode. Marque os professores que vão testar e depois libere para todos.</span>') +
      '<div class="aj-quem"><label><input type="checkbox" data-ajlib="todos"' + (todos ? ' checked' : '') + '> <b>Todos os professores</b></label>' +
      (e.professores || []).map(function (p) { return '<label><input type="checkbox" data-ajlib="' + esc(p.id) + '"' + (todos || e.liberados.indexOf(p.id) !== -1 ? ' checked' : '') + '> ' + esc(p.nome) + '</label>'; }).join('') + '</div>' +
      '<div class="aj-erro" id="ajpErro"></div><div class="aj-bts"><button type="button" class="aj-b1" data-ajp="liberar">Salvar</button></div>';
  }
  function desenharPrep() {
    var b = $('ajPrep'), on = !!(P && EST_PREP);
    if (!b) return false;
    b.style.display = on ? 'flex' : 'none';
    ['ajLista', 'ajPe', 'ajIdeias', 'ajAbas'].forEach(function (i) { $(i).style.display = on || (i === 'ajAbas' && !S.admin) ? 'none' : i === 'ajAbas' ? 'flex' : ''; });
    if (!on) return false;
    b.innerHTML = '<button type="button" class="aj-lk aj-volta" data-ajp="sair">← voltar à conversa</button>' + (P.passo === 'quem' ? htmlQuem() : htmlPrep());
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
  function falhou(e) { ocupado(''); erroP(e && e.message || String(e || 'Não deu certo agora.')); }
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
    if (a === 'comecar') return comecar(false);
    if (a === 'testar') return comecar(true);
    if (a === 'quem') { P = { passo: 'quem', feito: {}, pular: {}, resp: {} }; desenhar(); return; }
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
    if (a === 'liberar') {
      var ids = []; document.querySelectorAll('[data-ajlib]').forEach(function (x) { if (x.checked) ids.push(x.dataset.ajlib); });
      ocupado('Salvando…');
      return chamar('assistenteLiberar', { ids: ids }).then(function (r) { EST_PREP.liberados = r.liberados; sairPrep(); }).catch(falhou);
    }
  }
  function cliquePrep(ev) {
    var t = ev.target.closest ? ev.target.closest('[data-ajp],[data-ajop],[data-ajcorr]') : null; if (!t || t.disabled) return;
    if (t.dataset.ajop !== undefined) return responder(t.dataset.ajop);
    if (t.dataset.ajcorr) { P.corrigir = t.dataset.ajcorr; desenhar(); return; }
    acaoPrep(t.dataset.ajp);
  }
  function retomarPrep() { try { var x = JSON.parse(lerS('aj_prep') || 'null'); if (x && x.passo && x.passo !== 'quem') P = x; } catch (e) { P = null; } }

  // ==================== "🛠 Criar com o Claude" (12/12/2026, só o administrador) ====================
  // Um chat só: 💡 Perguntar (Gemini) · 🛠 Criar com o Claude · 📋 Ideias. A conversa fica no servidor: começa num aparelho e continua em outro.
  var ETAPAS = { ideia: '💾 Ideia guardada', conversa: '💬 Em conversa', fila: '⏳ Na fila', programando: '🛠 Programando', aprovar: '🙋 Espera o seu OK', publicando: '🚀 Publicando', no_ar: '✅ No ar', falhou: '⚠ Não deu para programar', falhou_publicar: '⚠ Publicação falhou', desfeito: '↩ Desfeita' };
  var CAMINHO = ['fila', 'programando', 'publicando', 'no_ar'], relogio = null;
  function mudarModo(m) { S.modo = m; S.avisoProj = ''; guardarProj(); desenhar(); if (m === 'ideias') listarProj(); }
  function guardarProj() { gravarS('aj_proj', S.modo === 'claude' ? JSON.stringify({ id: S.proj ? S.proj.id : '' }) : null); }
  function htmlAbas() {
    if (!S.admin) return '';
    return [['perguntar', '💡 Perguntar'], ['claude', '🛠 Criar com o Claude'], ['ideias', '📋 Ideias']].map(function (a) { return '<button type="button" data-ajm="' + a[0] + '" aria-pressed="' + (S.modo === a[0]) + '">' + a[1] + '</button>'; }).join('');
  }
  function desenharModo() {   // true = a área da conversa já foi desenhada aqui
    var ab = $('ajAbas'), adm = !!S.admin; ab.style.display = adm ? 'flex' : 'none'; ab.innerHTML = htmlAbas();
    var claude = adm && S.modo === 'claude', ideias = adm && S.modo === 'ideias';
    $('ajIdeias').style.display = claude || ideias ? 'none' : '';
    $('ajPe').style.display = ideias || (claude && S.proj && ['ideia', 'conversa', 'falhou'].indexOf(S.proj.etapa) === -1) ? 'none' : '';
    $('ajTexto').placeholder = claude ? (S.proj ? 'Responda ao Claude…' : 'Conte o que você quer criar ou mudar na plataforma…') : 'Pergunte sobre a plataforma, alunos, notas, documentos, progressão…';
    $('ajEnviar').disabled = claude ? !!S.pensando : !!S.enviando;
    if (claude) { $('ajLista').innerHTML = htmlProj(); rolar(); return true; }
    if (ideias) { $('ajLista').innerHTML = htmlIdeias(); return true; }
    return false;
  }
  function rolar() { var l = $('ajLista'); l.scrollTop = l.scrollHeight; }
  function htmlProj() {
    var p = S.proj, h = '';
    if (!p && !S.falando) return '<div class="aj-intro"><b>Aqui você fala com o Claude, o programador da plataforma.</b><br>Conte a ideia. Ele responde com a proposta, vocês combinam os detalhes e, quando estiver bom, você clica em <b>✅ Implementar</b>: ele programa, testa e publica.' +
      '<br><span class="aj-cinza">Cada resposta leva de meio minuto a alguns minutos e usa a franquia da sua assinatura do Claude.</span></div>' + avisoHtml();
    if (p) {
      h += '<div class="aj-ptopo"><b>' + esc(p.titulo) + '</b><span class="aj-cinza">' + esc(ETAPAS[p.etapa] || p.etapa) + '</span><button type="button" class="aj-lk" data-ajx="nova">+ nova conversa</button></div>';
      (p.mensagens || []).forEach(function (m) { h += m.papel === 'ia' ? '<div class="aj-msg aj-ia"><span class="aj-cinza">' + (m.ia === 'Gemini' ? 'Gemini (o Claude não respondeu)' : 'Claude') + '</span><br>' + md(m.texto) + '</div>' : '<div class="aj-msg aj-eu">' + md(m.texto) + '</div>'; });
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
    if (p.etapa === 'ideia') return '<div class="aj-bts">' + bx('buscar', '🛠 Discutir com o Claude') + bx('tirar', 'Tirar da lista', 'aj-b2') + '</div>';
    if (p.etapa === 'conversa') {
      if (ult.papel !== 'ia') return '<div class="aj-bts">' + bx('buscar', 'Buscar a resposta do Claude') + '</div>';
      if (r && r.n === p.mensagens.length) return '<div class="aj-cartao"><b>É isto que vou programar:</b><br><b>' + esc(r.titulo) + '</b><br>' + md(r.texto || '(o que foi combinado na conversa)') +
        (r.delicado ? '<div class="aj-teste" style="margin-top:8px">🔒 Mexe em algo delicado ("' + esc(r.delicado) + '"). Vou programar e testar, mas <b>só publico com o seu segundo OK</b>.</div>' : '<br><span class="aj-cinza">Quando os testes passarem, publica sozinho. Você pode desfazer depois.</span>') +
        '<div class="aj-bts">' + bx('autorizar', '✓ Autorizar e programar') + bx('voltar', 'Ainda não', 'aj-b2') + '</div></div>';
      return '<div class="aj-bts">' + bx('resumir', '✅ Implementar') + bx('tirar', 'Desistir', 'aj-b2') + '</div>';
    }
    var i = CAMINHO.indexOf(p.etapa === 'aprovar' ? 'publicando' : p.etapa), linha = i === -1 ? '' : '<div class="aj-passos">' + ['Na fila', 'Programando', p.etapa === 'aprovar' ? 'Seu OK' : 'Publicando', 'No ar'].map(function (t, k) { return '<span class="' + (k < i || p.etapa === 'no_ar' ? 'aj-ok' : k === i ? 'aj-ativo' : '') + '">' + (k < i || p.etapa === 'no_ar' ? '✓ ' : '') + t + '</span>'; }).join('') + '</div>';
    var pr = p.pr ? ' <a class="aj-cinza" href="https://github.com/miguelmeirelles-oss/aula-por-ia-codigo/pull/' + p.pr + '" target="_blank" rel="noopener">ver a mudança (nº ' + p.pr + ')</a>' : '', t = '', b = '';
    if (p.etapa === 'fila') { t = 'O Claude foi chamado e começa em instantes. Costuma levar de 10 a 30 minutos. Pode fechar a janela: você recebe uma mensagem quando terminar.'; b = bx('rechamar', 'Chamar de novo', 'aj-b2'); }
    if (p.etapa === 'programando') t = 'O Claude está programando e testando. Pode fechar a janela: você recebe uma mensagem quando terminar.';
    if (p.etapa === 'aprovar') { t = '<b>Está pronto e espera o seu OK.</b>' + (p.nota ? '<br>' + md(p.nota) : ''); b = bx('publicar', '✅ Publicar agora'); }
    if (p.etapa === 'publicando') t = 'Os testes finais estão rodando e a mudança vai ao ar em uns 2 minutos.';
    if (p.etapa === 'no_ar') { t = '<b>Já está no ar.</b> Recarregue a página para ver.' + (p.nota ? '<br>' + md(p.nota) : ''); b = bx('desfazer', '↩ Desfazer esta mudança', 'aj-b2') + bx('tirar', 'Tirar da lista', 'aj-b2'); }
    if (p.etapa === 'falhou') t = '<b>Não deu para programar.</b>' + (p.nota ? '<br>' + md(p.nota) : '') + '<br>Responda abaixo para ajustar o pedido e tentar de novo.';
    if (p.etapa === 'falhou_publicar') { t = '<b>A publicação não passou nos testes finais.</b> A versão anterior continua funcionando. A revisão da madrugada olha o que houve.'; b = bx('desfazer', '↩ Desfazer esta mudança', 'aj-b2'); }
    if (p.etapa === 'desfeito') { t = 'A mudança foi desfeita. A versão sem ela volta ao ar em uns 2 minutos.'; b = bx('tirar', 'Tirar da lista', 'aj-b2'); }
    return '<div class="aj-cartao">' + linha + t + pr + (b ? '<div class="aj-bts">' + b + '</div>' : '') + '</div>';
  }
  function htmlIdeias() {
    var l = S.projs; if (!l) return '<p class="aj-pensando">Carregando…</p>' + avisoHtml();
    if (!l.length) return '<div class="aj-intro">Nenhuma ideia ainda. Elas aparecem aqui quando você guarda uma ideia ou conversa com o Claude.</div>';
    return l.map(function (p) { return '<button type="button" class="aj-item" data-ajproj="' + esc(p.id) + '"><b>' + esc(p.titulo) + '</b><span class="aj-cinza">' + esc(ETAPAS[p.etapa] || p.etapa) + ' · ' + esc(p.em) + '</span></button>'; }).join('') + avisoHtml();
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
    var id = S.proj ? S.proj.id : '', ctx = pagina(), tent = 0; S.modo = 'claude'; S.falando = txt || ''; S.pensando = 'O Claude está lendo…'; S.avisoProj = ''; desenhar();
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
    if (a === 'resumir') { if ($('ajTexto').value.trim()) return avisar('Você escreveu uma mensagem que ainda não foi enviada. Envie ou apague antes de implementar.'); return faz('projetoResumir', 'Escrevendo o que será programado…'); }
    if (a === 'voltar') { p.resumo = null; desenhar(); return; }
    if (a === 'autorizar') return faz('projetoImplementar', 'Chamando o Claude para programar…');
    if (a === 'rechamar') return faz('projetoRechamar', 'Chamando…');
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
    chamar('sessao', {}).then(function (s) {
      if (!s) { deNovo(); return; }
      if (s.logado === false || !s.professor || ehProf) return;
      ehProf = true; criarBotao();
      setInterval(function () { var ok = permitido(); visivel(ok); if (ok) posicionar(); }, 1200);
      visivel(permitido());
      retomarPrep(); retomarProj();
      if (lerS('aj_prep_ok') !== '1') carregarEst().catch(function () {});   // o número vermelho no botão
      if (lerS('aj_aberto') === '1' && permitido()) abrir();   // estava aberto na página anterior: continua aberto
    }).catch(deNovo);
  }
  window.PossoAjudar = { abrir: function () { if (ehProf) abrir(); },
    // o "🛠 Implementar agora" do 💬 Avisar abre aqui (um chat só); false = esta página não tem o chat do professor agora
    claude: function () { if (!permitido()) return false; P = null; guardarP(); S.modo = 'claude'; abrir(); desenhar(); return true; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
