/* =====================================================================
   "🎓 Tutor" — o chat do aluno (01/12/2026). O mesmo botão nas páginas do aluno (Aulas e Estudar com IA).
   Uma conversa CONTÍNUA por matéria, guardada no servidor: a IA responde com base no que está na plataforma, sabe em
   que tela o aluno está (e por onde ele andou com o chat aberto), dá NOTAS POR CONCEITO (0 a 10, etiquetas pequenas),
   pode abrir uma questão da plataforma aqui mesmo (correção do Estudo) ou sugerir uma aula da trilha.
   Também por VOZ (Gemini ao vivo): a transcrição entra na conversa e as notas saem dela.
   Trocar de página com o chat aberto: ele reabre sozinho na página nova, na mesma conversa.
   Cada página pode dizer onde o aluno está com window.contextoAvisoPagina() e se o chat aparece com window.chatPermitido().
   ===================================================================== */
(function () {
  if (window.top !== window) return;   // dentro de outra página (ex.: o Estudar com IA embutido na trilha): sem chat
  var BACKEND = 'https://script.google.com/macros/s/AKfycbyK-YXssnq1iBhqVAPMl4BlccH7eI1-0U9EqqOKV7vgK0qJSe9rgo51XZKxK45V2gOj/exec';
  function tokenAtual() { try { return localStorage.getItem('ip_token') || sessionStorage.getItem('ip_token') || ''; } catch (e) { return ''; } }
  function chamar(acao, dados) {
    dados = dados || {}; dados.token = tokenAtual();
    return fetch(BACKEND, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ acao: acao, dados: dados }) })
      .then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) throw new Error(j.erro === 'SESSAO' ? 'Sua sessão expirou. Entre de novo.' : (j.erro || 'Não deu certo agora.')); return j.resultado; });
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function md(s) {   // negrito, listas curtas e quebras de linha (o resto vai como texto)
    return esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').split('\n').map(function (l) { return /^\s*[-•*]\s+/.test(l) ? '• ' + l.replace(/^\s*[-•*]\s+/, '') : l; }).join('<br>');
  }
  function $(id) { return document.getElementById(id); }
  function nota10(n) { return (Math.round(Number(n) * 10) / 10).toFixed(1).replace('.', ','); }
  function corNota(n) { return n >= 8 ? '#1e6b3a' : n >= 6 ? '#8a6100' : '#b3261e'; }
  function fundoNota(n) { return n >= 8 ? '#e8f5ec' : n >= 6 ? '#fff6dc' : '#fdecea'; }
  function lerJ(k, padrao, s) { try { var v = (s ? sessionStorage : localStorage).getItem(k); return v ? JSON.parse(v) : padrao; } catch (e) { return padrao; } }
  function gravarJ(k, v, s) { try { (s ? sessionStorage : localStorage).setItem(k, JSON.stringify(v)); } catch (e) {} }
  var celular = function () { return (document.documentElement.clientWidth || window.innerWidth) < 640; };

  var S = { mat: lerJ('chat_mat', null), msgs: [], notas: [], aberto: false, enviando: false, nav: [], ultimoLugar: '', voz: null, restantes: null, carregado: '' };

  // ---------- onde o aluno está (a página informa) ----------
  function pagina() {
    var c = { pagina: location.pathname.split('/').pop() || 'index.html' };
    try { var fnCtx = typeof window.contextoChatPagina === 'function' ? window.contextoChatPagina : window.contextoAvisoPagina; if (typeof fnCtx === 'function') { var x = fnCtx() || {}; c.tela = x.tela || document.title; c.materia = x.materia || ''; c.profId = x.profId; c.discId = x.discId;
      if (x.aula) c.aula = { id: x.aula.id, titulo: x.aula.titulo, bloco: x.aula.bloco, passo: x.aula.passo };
      if (x.questao) c.questao = { id: x.questao.id, tema: x.questao.tema, temaId: x.questao.temaId, enunciado: x.questao.enunciado }; } else c.tela = document.title; } catch (e) { c.tela = document.title; }
    return c;
  }
  function lugarTexto(p) {
    if (p.aula && p.aula.titulo) return 'abriu a aula em trilha "' + p.aula.titulo + '"' + (p.aula.bloco ? ' (' + p.aula.bloco + ')' : '');
    if (p.questao && p.questao.enunciado) return 'está numa questão do Estudo sobre ' + (p.questao.tema || 'um assunto');
    return 'está na tela ' + (p.tela || p.pagina);
  }
  setInterval(function () {   // por onde ele anda com o chat aberto (vai junto na próxima mensagem)
    if (!S.aberto || !S.mat) return;
    var l = lugarTexto(pagina());
    if (l !== S.ultimoLugar) { if (S.ultimoLugar) { S.nav.push(l); S.nav = S.nav.slice(-4); } S.ultimoLugar = l; }
  }, 2500);

  // ---------- estilo ----------
  function estilo() {
    if ($('ttEstilo')) return;
    var st = document.createElement('style'); st.id = 'ttEstilo';
    st.textContent = '#ttBotao{position:fixed;right:12px;bottom:12px;z-index:9997;border:0;border-radius:999px;padding:10px 15px;font-size:14.5px;font-weight:bold;background:#17389C;color:#fff;box-shadow:0 3px 10px rgba(0,0,0,.25);cursor:pointer;font-family:inherit}' +
      '#ttPainel{position:fixed;right:12px;bottom:12px;z-index:10001;width:min(410px,calc(100vw - 24px));height:min(640px,calc(100vh - 90px));background:#fff;color:#1f2a44;border-radius:16px;box-shadow:0 8px 30px rgba(0,0,0,.28);display:flex;flex-direction:column;overflow:hidden;font-family:inherit;font-size:15px;line-height:1.45}' +
      '@media(max-width:639px){#ttPainel{right:0;left:0;bottom:0;width:100%;height:88vh;height:88dvh;border-radius:16px 16px 0 0}}' +
      '#ttPainel button{font-family:inherit}' +
      '.tt-topo{display:flex;align-items:center;gap:6px;padding:10px 12px;background:#17389C;color:#fff}' +
      '.tt-topo b{font-size:15.5px}.tt-mat{flex:1;min-width:0;border:0;background:rgba(255,255,255,.14);color:#fff;border-radius:8px;padding:4px 8px;font-size:13px;text-align:left;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.tt-ico{border:0;background:none;color:#fff;font-size:18px;cursor:pointer;padding:2px 6px;line-height:1}' +
      '.tt-notas{display:flex;gap:6px;overflow-x:auto;padding:7px 10px;border-bottom:1px solid #e5e7eb;background:#f8fafc;min-height:20px;flex-shrink:0}' +
      '.tt-chip{flex-shrink:0;border:1px solid transparent;border-radius:999px;padding:3px 9px;font-size:12.5px;cursor:pointer;white-space:nowrap}' +
      '.tt-lista{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:9px;-webkit-overflow-scrolling:touch}' +
      '.tt-m{max-width:88%;padding:8px 11px;border-radius:14px;word-wrap:break-word}' +
      '.tt-eu{align-self:flex-end;background:#e8eefc;border-bottom-right-radius:4px}.tt-ia{align-self:flex-start;background:#f3f4f6;border-bottom-left-radius:4px}' +
      '.tt-ev{align-self:center;font-size:12.5px;color:#6b7280;text-align:center;max-width:92%}' +
      '.tt-voz{font-size:11.5px;color:#6b7280;margin-bottom:2px}' +
      '.tt-acoes{display:flex;flex-wrap:wrap;gap:6px;margin-top:7px}' +
      '.tt-bt{border:1px solid #17389C;color:#17389C;background:#fff;border-radius:999px;padding:5px 11px;font-size:13.5px;cursor:pointer}' +
      '.tt-bt.cheio{background:#17389C;color:#fff}.tt-bt:disabled{opacity:.5;cursor:default}' +
      '.tt-card{align-self:stretch;border:1px solid #c9d3e3;border-radius:12px;padding:10px 12px;background:#fff}' +
      '.tt-card textarea{width:100%;box-sizing:border-box;min-height:110px;margin-top:8px;font-family:inherit;font-size:15px;padding:8px;border:1px solid #c9d3e3;border-radius:8px}' +
      '.tt-res{margin-top:8px;padding:8px 10px;border-radius:10px;font-size:14px}' +
      '.tt-base{border-top:1px solid #e5e7eb;padding:8px;display:flex;gap:6px;align-items:flex-end;background:#fff;flex-shrink:0}' +
      '.tt-base textarea{flex:1;resize:none;min-height:40px;max-height:120px;font-family:inherit;font-size:15px;padding:9px 10px;border:1px solid #c9d3e3;border-radius:12px;box-sizing:border-box}' +
      '.tt-env{border:0;border-radius:12px;background:#17389C;color:#fff;padding:10px 13px;font-size:15px;cursor:pointer}.tt-env:disabled{opacity:.5}' +
      '.tt-mic{border:1px solid #c9d3e3;border-radius:12px;background:#fff;padding:9px 11px;font-size:16px;cursor:pointer}' +
      '.tt-digitando{align-self:flex-start;color:#6b7280;font-size:13px;font-style:italic}' +
      '.tt-vozBox{border-top:1px solid #e5e7eb;padding:10px 12px;background:#f8fafc;flex-shrink:0}' +
      '.tt-nivel{height:6px;background:#e5e7eb;border-radius:3px;overflow:hidden;margin:6px 0}.tt-nivel div{height:100%;width:0;background:#1e6b3a;transition:width .1s}' +
      '.tt-fundoNotas{position:absolute;inset:0;background:#fff;z-index:2;display:flex;flex-direction:column}' +
      '.tt-erro{align-self:stretch;background:#fdecea;color:#b3261e;border-radius:10px;padding:8px 10px;font-size:13.5px}';
    document.head.appendChild(st);
  }

  // ---------- botão ----------
  function criarBotao() {
    if ($('ttBotao')) return;
    estilo();
    var b = document.createElement('button'); b.type = 'button'; b.id = 'ttBotao'; b.textContent = '🎓 Tutor';
    b.title = 'Conversar com o tutor da matéria (escrito ou por voz)';
    document.body.appendChild(b);
    b.addEventListener('click', function () { abrir(); });
    posicionar();
  }
  function posicionar() {   // o administrador tem o chip "IA forte" no mesmo canto: o botão sobe
    var b = $('ttBotao'), chip = $('chipIAForte');
    if (b) b.style.bottom = chip && chip.getClientRects().length && getComputedStyle(chip).display !== 'none' ? '58px' : '12px';   // (o chip é fixo: offsetParent é sempre null)
  }
  function visivel(sim) {
    var b = $('ttBotao'), p = $('ttPainel');
    if (b) b.style.display = sim && !S.aberto ? '' : 'none';
    if (p) p.style.display = sim && S.aberto ? 'flex' : 'none';
  }

  // ---------- painel ----------
  function painel() {
    var p = $('ttPainel'); if (p) return p;
    p = document.createElement('div'); p.id = 'ttPainel'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Tutor da matéria');
    p.innerHTML = '<div class="tt-topo"><b>🎓 Tutor</b><button type="button" class="tt-mat" id="ttMat" title="Trocar de matéria">…</button>' +
      '<button type="button" class="tt-ico" id="ttVerNotas" title="Minhas notas por conceito">📊</button>' +
      '<button type="button" class="tt-ico" id="ttAjuda" title="Como funciona o tutor" aria-label="Como funciona o tutor" style="font-size:15px;font-weight:bold">?</button>' +
      '<button type="button" class="tt-ico" id="ttMin" title="Minimizar (a conversa continua)" aria-label="Minimizar">—</button></div>' +
      '<div class="tt-notas" id="ttNotas"></div>' +
      '<div class="tt-lista" id="ttLista" aria-live="polite"></div>' +
      '<div id="ttVoz"></div>' +
      '<div class="tt-base" id="ttBase"><button type="button" class="tt-mic" id="ttMic" title="Conversar por voz" aria-label="Conversar por voz">🎙</button>' +
      '<textarea id="ttTexto" rows="1" maxlength="3000" placeholder="Escreva sua pergunta ou o que quer estudar…"></textarea>' +
      '<button type="button" class="tt-env" id="ttEnviar" aria-label="Enviar">➤</button></div>';
    document.body.appendChild(p);
    $('ttMin').addEventListener('click', function () { fechar(); });
    $('ttMat').addEventListener('click', escolherMateria);
    $('ttVerNotas').addEventListener('click', verNotas);
    $('ttEnviar').addEventListener('click', function () { enviar(); });
    $('ttMic').addEventListener('click', function () { abrirVoz(); });
    var tx = $('ttTexto');
    $('ttLista').addEventListener('input', function (ev) { var i = String(ev.target.id || ''); if (i.indexOf('ttResp_') === 0) rascQ(i.slice(7), ev.target.value); });
    tx.addEventListener('input', function () { tx.style.height = 'auto'; tx.style.height = Math.min(120, tx.scrollHeight) + 'px'; });
    // Enter pula linha (como no celular); Ctrl+Enter (ou ⌘+Enter) envia
    tx.addEventListener('keydown', function (e) { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); enviar(); } });
    if (!celular()) tx.placeholder = 'Escreva sua pergunta ou o que quer estudar… (Ctrl+Enter envia)';
    $('ttAjuda').addEventListener('click', function () { apresentacao(); });
    p.addEventListener('pointerdown', mexeuTutor); p.addEventListener('keydown', mexeuTutor); p.addEventListener('scroll', mexeuTutor, true);
    return p;
  }
  // Tela acesa com o tutor aberto (como num vídeo): o celular não apaga no meio da conversa, por texto ou por voz.
  // Sem nenhum toque, tecla ou conversa por voz por 15 min, solta a trava e o celular volta ao normal.
  var TELA_TT = { lock: null, ultimo: 0, vigia: null };
  function mexeuTutor() { TELA_TT.ultimo = Date.now(); if (S.aberto && !TELA_TT.lock) telaTutor(true); }
  function telaTutor(on) {
    if (!on) { clearInterval(TELA_TT.vigia); TELA_TT.vigia = null; if (TELA_TT.lock) { try { TELA_TT.lock.release(); } catch (e) {} TELA_TT.lock = null; } return; }
    TELA_TT.ultimo = TELA_TT.ultimo || Date.now();
    if (!TELA_TT.vigia) TELA_TT.vigia = setInterval(function () {
      if (!S.voz && Date.now() - TELA_TT.ultimo > 15 * 60000 && TELA_TT.lock) { try { TELA_TT.lock.release(); } catch (e) {} TELA_TT.lock = null; }
    }, 60000);
    if (TELA_TT.lock || !navigator.wakeLock || document.hidden) return;
    try {
      navigator.wakeLock.request('screen').then(function (l) {
        if (!S.aberto) { try { l.release(); } catch (e) {} return; }
        TELA_TT.lock = l; l.addEventListener('release', function () { if (TELA_TT.lock === l) TELA_TT.lock = null; });
      }).catch(function () {});
    } catch (e) { /* navegador sem suporte: segue normal */ }
  }
  // o celular solta a trava quando a aba sai da tela; ao voltar, pede de novo
  document.addEventListener('visibilitychange', function () { if (!document.hidden && S.aberto) { TELA_TT.ultimo = Date.now(); telaTutor(true); } });
  function abrir() {
    S.aberto = true; gravarJ('chat_aberto', 1, true);
    TELA_TT.ultimo = Date.now(); telaTutor(true);
    painel(); visivel(true);
    var pg = pagina();
    // a matéria da tela tem preferência (se o aluno está estudando uma matéria, a conversa é dela)
    if (pg.profId && pg.discId && (!S.mat || S.mat.disciplinaId !== pg.discId)) { S.mat = { professorId: pg.profId, disciplinaId: pg.discId, nome: pg.materia || '' }; gravarJ('chat_mat', S.mat); }
    S.ultimoLugar = lugarTexto(pg);
    if (!lerJ('tutor_intro_v1', 0)) apresentacao();   // a 1ª vez: apresentação de como funciona (fica guardado que já viu)
    if (!S.mat) { escolherMateria(); return; }
    carregar();
    if (!celular()) setTimeout(function () { var t = $('ttTexto'); if (t) t.focus(); }, 50);
  }
  // apresentação para o aluno (aparece uma vez; o "?" no topo abre de novo)
  var SLIDES = [
    ['🎓', 'Seu tutor da matéria', 'Converse sobre a matéria como num chat: pergunte, peça para explicar de outro jeito, tire dúvidas antes da prova. Ele responde com base nas aulas da plataforma e sabe em que tela você está (a aula ou a questão que está aberta).'],
    ['📊', 'Nota por conceito', 'Quando você explica algo com as suas palavras, o tutor dá uma nota de 0 a 10 para aquele conceito (ex.: <b>Ponto isoelétrico 6,0</b>). As notas ficam nas etiquetas lá em cima e mostram a sua evolução (↑). Toque numa etiqueta para saber o porquê e o que falta para o 10.<br><br><b>Perguntar não vale nota:</b> pode perguntar à vontade, você nunca perde ponto por isso.'],
    ['📝', 'Questões e aulas', 'Escreva "quero treinar uma questão": ela abre aqui mesmo, com a mesma correção do Estudo, e a nota conta. O tutor também pode sugerir uma aula da trilha com um botão para assistir. Se não quiser agora, é só dizer: a conversa continua.'],
    ['🎙', 'Por voz e sempre de onde parou', 'Toque no 🎙 para conversar falando. Ao encerrar, a conversa entra no chat e as notas saem dela.<br><br>A conversa fica guardada: pode fechar, trocar de página ou voltar outro dia que o tutor lembra do que vocês estudaram.' + (celular() ? '' : '<br><br><b>No computador:</b> Enter pula linha; <b>Ctrl+Enter</b> (ou o botão ➤) envia.')]
  ];
  function apresentacao() {
    var p = painel(), velho = p.querySelector('.tt-intro'); if (velho) velho.remove();
    var f = document.createElement('div'); f.className = 'tt-fundoNotas tt-intro'; p.appendChild(f);
    var i = 0;
    var desenharSlide = function () {
      var s = SLIDES[i], ult = i === SLIDES.length - 1;
      f.innerHTML = '<div class="tt-topo"><b>Como funciona o tutor</b><span style="flex:1"></span><button type="button" class="tt-ico" id="ttIntroPular" style="font-size:13px">pular</button></div>' +
        '<div style="flex:1;overflow-y:auto;padding:22px 20px;display:flex;flex-direction:column;align-items:center;text-align:center">' +
        '<div style="font-size:46px;line-height:1">' + s[0] + '</div><h3 style="margin:12px 0 8px;font-size:19px;color:#17389C">' + s[1] + '</h3>' +
        '<p style="margin:0;font-size:15px;line-height:1.55;color:#1f2a44;max-width:340px">' + s[2] + '</p></div>' +
        '<div style="display:flex;justify-content:center;gap:6px;padding:4px 0">' + SLIDES.map(function (x, k) { return '<span style="width:8px;height:8px;border-radius:50%;background:' + (k === i ? '#17389C' : '#c9d3e3') + '"></span>'; }).join('') + '</div>' +
        '<div style="display:flex;gap:8px;padding:10px 14px 14px">' + (i ? '<button type="button" class="tt-bt" id="ttIntroVoltar" style="flex:1;padding:9px">← Voltar</button>' : '') +
        '<button type="button" class="tt-bt cheio" id="ttIntroProx" style="flex:2;padding:9px;font-weight:bold">' + (ult ? 'Começar a conversar' : 'Próximo →') + '</button></div>';
      var fim = function () { gravarJ('tutor_intro_v1', 1); f.remove(); var t = $('ttTexto'); if (t && !celular()) t.focus(); };
      $('ttIntroPular').addEventListener('click', fim);
      $('ttIntroProx').addEventListener('click', function () { if (ult) fim(); else { i++; desenharSlide(); } });
      if ($('ttIntroVoltar')) $('ttIntroVoltar').addEventListener('click', function () { i--; desenharSlide(); });
    };
    desenharSlide();
  }
  function fechar() {
    if (S.voz) { if (!window.confirm('Encerrar a conversa por voz?')) return; encerrarVoz(); }
    S.aberto = false; gravarJ('chat_aberto', 0, true); visivel(true); posicionar();
    telaTutor(false);
  }
  function escolherMateria() {
    var l = $('ttLista'); if (!l) return;
    l.innerHTML = '<div class="tt-ev">Carregando as suas matérias…</div>';
    chamar('chatAlunoMaterias', {}).then(function (ms) {
      if (!ms.length) { l.innerHTML = '<div class="tt-ev">Você ainda não tem matéria com inscrição aprovada. Peça a inscrição na tela de Aulas.</div>'; return; }
      if (ms.length === 1 && !S.mat) { S.mat = ms[0]; gravarJ('chat_mat', S.mat); carregar(); return; }
      l.innerHTML = '<div class="tt-ev">Sobre qual matéria você quer conversar?</div>' + ms.map(function (m, i) { return '<button type="button" class="tt-bt" style="align-self:stretch;text-align:left;border-radius:12px;padding:9px 12px" data-ttm="' + i + '"><b>' + esc(m.nome) + '</b><br><span style="font-size:12.5px;color:#4b5563">' + esc(m.professor || '') + '</span></button>'; }).join('');
      l.querySelectorAll('[data-ttm]').forEach(function (b) { b.addEventListener('click', function () { S.mat = ms[Number(b.dataset.ttm)]; gravarJ('chat_mat', S.mat); S.carregado = ''; carregar(); }); });
    }).catch(function (e) { l.innerHTML = '<div class="tt-erro">' + esc(e.message) + '</div>'; });
  }
  function chaveCache() { return 'chat_msgs_' + (S.mat ? S.mat.disciplinaId : ''); }
  function carregar() {
    var m = S.mat; if (!m) return;
    $('ttMat').textContent = (m.nome || 'Matéria') + ' ▾';
    var guardadas = lerJ(chaveCache(), null, true);
    if (guardadas && S.carregado !== m.disciplinaId && !S.bloq) { S.msgs = guardadas.msgs || []; S.notas = guardadas.notas || []; desenhar(); }
    if (S.carregado === m.disciplinaId) { desenhar(); return; }
    if (!guardadas) $('ttLista').innerHTML = '<div class="tt-ev">Abrindo a conversa…</div>';
    chamar('chatAlunoAbrir', { professorId: m.professorId, disciplinaId: m.disciplinaId }).then(function (r) {
      if (!S.mat || S.mat.disciplinaId !== m.disciplinaId) return;
      if (r.bloqueio) { S.carregado = ''; mostrarBloqueio(r.bloqueio, r.disciplina || m.nome); return; }
      liberarBase();
      S.carregado = m.disciplinaId; S.msgs = r.mensagens || []; S.notas = r.notas || []; S.restantes = r.restantes; S.aluno = r.aluno;
      if (r.disciplina && r.disciplina !== m.nome) { m.nome = r.disciplina; gravarJ('chat_mat', m); $('ttMat').textContent = m.nome + ' ▾'; }
      guardar(); desenhar();
    }).catch(function (e) { $('ttLista').insertAdjacentHTML('beforeend', '<div class="tt-erro">' + esc(e.message) + '</div>'); });
  }
  // questão de aula aberta nesta matéria: o tutor dela fica fechado até o aluno responder (as outras matérias seguem livres)
  function mostrarBloqueio(b, nome) {
    S.bloq = b;
    var l = $('ttLista'); if (!l) return;
    if ($('ttNotas')) $('ttNotas').innerHTML = '';
    var base = $('ttBase'); if (base) base.style.display = 'none';
    l.innerHTML = '<div class="tt-card" style="text-align:center;padding:16px 14px"><div style="font-size:34px">🔒</div>' +
      '<p style="margin:8px 0 6px;font-size:15.5px"><b>Você tem ' + (b.questoes > 1 ? b.questoes + ' questões' : 'uma questão') + ' de aula aberta' + (b.questoes > 1 ? 's' : '') + ' em ' + esc(nome || 'esta matéria') + '</b>' +
      (b.aulas && b.aulas.length ? ' (aula ' + b.aulas.join(', ') + ')' : '') + '.</p>' +
      '<p style="margin:0 0 10px;font-size:14px;color:#4b5563">Responda primeiro: o tutor desta matéria volta a funcionar assim que você responder' + (b.ate ? ' (o prazo vai até ' + esc(b.ate) + ')' : '') + '. O tutor das outras matérias continua liberado.</p>' +
      '<div class="tt-acoes" style="justify-content:center"><button type="button" class="tt-bt cheio" id="ttIrQuestoes">✍ Responder agora</button><button type="button" class="tt-bt" id="ttOutraMat">Outra matéria</button></div></div>';
    $('ttIrQuestoes').addEventListener('click', irParaQuestoes);
    $('ttOutraMat').addEventListener('click', function () { liberarBase(); escolherMateria(); });
  }
  function liberarBase() { S.bloq = null; var base = $('ttBase'); if (base && !S.voz) base.style.display = ''; }
  function irParaQuestoes() {
    if (typeof window.irParaQuestoesAbertas === 'function' && $('qAbertas')) { try { window.irParaQuestoesAbertas(); } catch (e) {} if (celular()) fechar(); return; }
    gravarJ('chat_aberto', 0, true); location.href = 'aulas.html';
  }
  function bloqueioDoErro(e) {   // o servidor recusou porque há questão de aula aberta: mostra a tela do bloqueio
    var m = /^\[QUESTAO_AULA\] (.*)$/.exec(e && e.message || ''); if (!m) return false;
    var b = {}; try { b = JSON.parse(m[1]); } catch (x) {}
    S.carregado = ''; mostrarBloqueio(b, S.mat ? S.mat.nome : ''); return true;
  }
  function guardar() { gravarJ(chaveCache(), { msgs: S.msgs.slice(-40), notas: S.notas.slice(0, 40) }, true); }

  // ---------- desenhar a conversa ----------
  function chipNota(n, pequeno) {
    var seta = n.antes !== null && n.antes !== undefined ? (n.nota > n.antes ? ' ↑' : n.nota < n.antes ? ' ↓' : '') : '';
    return '<button type="button" class="tt-chip" data-ttnota="' + esc(n.conceito) + '" data-ttval="' + n.nota + '" title="' + esc(n.porque || 'Toque para perguntar o porquê') + '" style="background:' + fundoNota(n.nota) + ';color:' + corNota(n.nota) + ';border-color:' + corNota(n.nota) + '33' + (pequeno ? ';font-size:12px;padding:2px 8px' : '') + '">' + esc(n.conceito) + ' <b>' + nota10(n.nota) + '</b>' + seta + '</button>';
  }
  function respondida(qid) { return S.msgs.filter(function (m) { return m.extra && m.extra.resultado && m.extra.resultado.questaoId === qid; })[0]; }
  function htmlMsg(m, i, ultima) {
    var e = m.extra || {};
    if (m.papel === 'aluno') {
      if (e.respostaDe) return '<div class="tt-m tt-eu"><div class="tt-voz">✍ sua resposta à questão</div>' + md(m.texto) + '</div>';
      return '<div class="tt-m tt-eu">' + (e.voz ? '<div class="tt-voz">🎙 falado</div>' : '') + md(m.texto) + '</div>';
    }
    if (m.papel === 'ia') {
      var h = '<div class="tt-m tt-ia">' + (e.voz ? '<div class="tt-voz">🎙 falado</div>' : '') + md(m.texto);
      if (e.notas && e.notas.length) h += '<div class="tt-acoes">' + e.notas.map(function (n) { return chipNota(n, true); }).join('') + '</div>';
      var a = e.acao;
      if (a && ultima) {
        if (a.tipo === 'questao') h += '<div class="tt-acoes"><button type="button" class="tt-bt cheio" data-ttq="' + esc(a.temaId) + '">📝 Responder uma questão' + (a.rotulo ? ' sobre ' + esc(a.rotulo) : '') + '</button></div>';
        if (a.tipo === 'aula') h += '<div class="tt-acoes"><button type="button" class="tt-bt cheio" data-ttaula="' + esc(a.aulaId) + '">▶ Assistir: ' + esc(a.rotulo || 'a aula') + '</button><button type="button" class="tt-bt" data-ttdiz="Agora não, prefiro continuar conversando.">Agora não</button></div>';
        if (a.tipo === 'opcoes') h += '<div class="tt-acoes">' + (a.opcoes || []).map(function (o) { return '<button type="button" class="tt-bt" data-ttdiz="' + esc(o) + '">' + esc(o) + '</button>'; }).join('') + '</div>';
      }
      return h + '</div>';
    }
    // eventos: questão aberta, resultado, voz, navegação
    if (e.questao) {
      var q = e.questao, res = respondida(q.id);
      if (res && res.extra.resultado.deixou) return '<div class="tt-ev">📝 Questão sobre ' + esc(q.tema) + ' (deixada para depois)</div>';
      var h2 = '<div class="tt-card"><div style="font-size:12.5px;color:#4b5563">📝 Questão · ' + esc(q.tema) + '</div><div style="margin-top:4px">' + md(q.enunciado) + '</div>';
      if (!res) h2 += (q.ajuda && q.ajuda.length ? '<details style="margin-top:6px;font-size:13.5px"><summary style="cursor:pointer;color:#17389C">💡 O que a resposta deve abordar</summary>' + q.ajuda.map(function (x) { return '• ' + esc(x); }).join('<br>') + '</details>' : '') +
        '<textarea id="ttResp_' + esc(q.id) + '" placeholder="Escreva como numa prova: explique o porquê, ligue causa e efeito.">' + esc(rascQ(q.id)) + '</textarea>' +
        '<div class="tt-acoes"><button type="button" class="tt-bt cheio" data-ttresp="' + esc(q.id) + '">Enviar resposta</button><button type="button" class="tt-bt" data-ttdeixar="' + esc(q.id) + '">Deixar para depois</button></div><div id="ttRespMsg_' + esc(q.id) + '"></div>';
      return h2 + '</div>';
    }
    if (e.resultado && !e.resultado.deixou) {
      var r = e.resultado, f = r.feedback || {};
      return '<div class="tt-card"><div class="tt-res" style="background:' + fundoNota(r.nota / 10) + ';color:' + corNota(r.nota / 10) + '"><b>Nota ' + r.nota + '/100</b>' + (r.tentativa > 1 ? ' · tentativa ' + r.tentativa : '') + '</div>' +
        (f.acertos ? '<p style="margin:8px 0 0"><b>✔ Acertos:</b> ' + esc(f.acertos) + '</p>' : '') + (f.conteudo ? '<p style="margin:6px 0 0"><b>✎ Conteúdo:</b> ' + esc(f.conteudo) + '</p>' : '') +
        (f.estrutura ? '<p style="margin:6px 0 0"><b>☰ Estrutura:</b> ' + esc(f.estrutura) + '</p>' : '') +
        (r.modelo && r.modelo.passos && r.modelo.passos.length ? '<details style="margin-top:6px;font-size:13.5px"><summary style="cursor:pointer;color:#17389C">Ver a resposta comentada</summary>' + r.modelo.passos.map(function (p) { return '<p style="margin:5px 0"><b>' + esc(p.titulo) + ':</b> ' + esc(p.texto) + '</p>'; }).join('') + (r.modelo.conclusao ? '<p style="margin:5px 0"><b>Conclusão:</b> ' + esc(r.modelo.conclusao) + '</p>' : '') + '</details>' : '') +
        (ultima ? '<div class="tt-acoes"><button type="button" class="tt-bt" data-ttdiz="Me explica o que faltou na minha resposta.">💬 Me explica o que faltou</button><button type="button" class="tt-bt" data-ttdiz="Quero tentar outra questão.">Outra questão</button></div>' : '') + '</div>';
    }
    if (e.resultado && e.resultado.deixou) return '';   // o card da questão já diz que ficou para depois
    if (e.vozFim) return '<div class="tt-ev">' + esc(m.texto) + (e.notas && e.notas.length ? '<div class="tt-acoes" style="justify-content:center">' + e.notas.map(function (n) { return chipNota(n, true); }).join('') + '</div>' : '') + '</div>';
    if (e.nav) return '';   // por onde ele andou: só para a IA
    return '<div class="tt-ev">' + esc(m.texto) + '</div>';
  }
  function desenhar(rolar) {
    var l = $('ttLista'); if (!l) return;
    var ult = -1; for (var i = S.msgs.length - 1; i >= 0; i--) { if (S.msgs[i].papel === 'ia' || (S.msgs[i].extra || {}).resultado) { ult = i; break; } }
    var h = S.msgs.map(function (m, i) { return htmlMsg(m, i, i === ult && S.msgs.slice(i + 1).every(function (x) { return (x.extra || {}).nav; })); }).join('');   // os botões só valem na última mensagem
    if (!S.msgs.filter(function (m) { return !(m.extra || {}).nav; }).length) {
      var pg = pagina();
      h = '<div class="tt-m tt-ia">Oi' + (S.aluno ? ', ' + esc(S.aluno) : '') + '! 👋 Sou o tutor de <b>' + esc(S.mat ? S.mat.nome : 'sua matéria') + '</b>. Pode me perguntar qualquer coisa da matéria, pedir para explicar de outro jeito, treinar questões ou me explicar algo com as suas palavras (eu dou uma nota por conceito, que fica guardada aqui em cima).' +
        '<div class="tt-acoes"><button type="button" class="tt-bt" data-ttdiz="Me ajuda a estudar para a próxima prova.">📅 Estudar para a prova</button>' +
        (pg.aula || pg.questao ? '<button type="button" class="tt-bt" data-ttdiz="Tenho uma dúvida sobre o que estou vendo agora.">❓ Dúvida sobre esta tela</button>' : '') +
        '<button type="button" class="tt-bt" data-ttdiz="Quero treinar uma questão.">📝 Treinar uma questão</button><button type="button" class="tt-bt" data-ttdiz="Quero explicar um assunto com as minhas palavras.">🗣 Explicar com minhas palavras</button></div></div>';
    }
    var pu = S.msgs.filter(function (m) { return m.papel === 'aluno'; }).pop();
    if (pu && !S.enviando && window.ApagarConta) h += window.ApagarConta.cartao(pu.texto);   // o botão só existe aqui, quando ele pede
    if (S.enviando) h += '<div class="tt-digitando">o tutor está escrevendo…</div>';
    l.innerHTML = h;
    desenharNotas();
    ligar(l);
    if (rolar !== false) l.scrollTop = l.scrollHeight;
  }
  function desenharNotas() {
    var b = $('ttNotas'); if (!b) return;
    b.innerHTML = S.notas.length ? S.notas.slice(0, 12).map(function (n) { return chipNota(n); }).join('') : '<span style="font-size:12.5px;color:#6b7280">Suas notas por conceito aparecem aqui quando você mostrar o que sabe.</span>';
    ligar(b);
  }
  function ligar(el) {
    el.querySelectorAll('[data-ttdiz]').forEach(function (b) { b.addEventListener('click', function () { enviar(b.getAttribute('data-ttdiz')); }); });
    el.querySelectorAll('[data-ttnota]').forEach(function (b) { b.addEventListener('click', function () { enviar('Por que tirei ' + nota10(b.getAttribute('data-ttval')) + ' em "' + b.getAttribute('data-ttnota') + '"? O que falta para o 10?'); }); });
    el.querySelectorAll('[data-ttq]').forEach(function (b) { b.addEventListener('click', function () { pedirQuestao(b.getAttribute('data-ttq'), b); }); });
    el.querySelectorAll('[data-ttaula]').forEach(function (b) { b.addEventListener('click', function () { abrirAula(b.getAttribute('data-ttaula')); }); });
    el.querySelectorAll('[data-ttresp]').forEach(function (b) { b.addEventListener('click', function () { responder(b.getAttribute('data-ttresp'), b); }); });
    el.querySelectorAll('[data-ttdeixar]').forEach(function (b) { b.addEventListener('click', function () { deixar(b.getAttribute('data-ttdeixar'), b); }); });
  }

  // ---------- conversar ----------
  function juntar(novas, notas) {
    S.msgs = S.msgs.concat(novas || []).slice(-80);
    if (notas) S.notas = notas;
    guardar();
  }
  function erroNaLista(msg) { var l = $('ttLista'); if (l) { l.insertAdjacentHTML('beforeend', '<div class="tt-erro">' + esc(msg) + '</div>'); l.scrollTop = l.scrollHeight; } }
  function enviar(txt) {
    if (S.enviando || !S.mat) return;
    mexeuTutor();
    var tx = $('ttTexto'), t = String(txt || (tx ? tx.value : '')).trim();
    if (!t) return;
    if (!txt && tx) { tx.value = ''; tx.style.height = 'auto'; }
    var temp = { id: 'tmp', papel: 'aluno', texto: t, extra: {}, em: Date.now() };
    S.msgs.push(temp); S.enviando = true; $('ttEnviar').disabled = true; desenhar();
    var nav = S.nav.slice(); S.nav = [];
    chamar('chatAlunoEnviar', { professorId: S.mat.professorId, disciplinaId: S.mat.disciplinaId, texto: t, pagina: pagina(), navegacao: nav }).then(function (r) {
      S.msgs = S.msgs.filter(function (m) { return m !== temp; });
      juntar(r.mensagens, r.notas); S.restantes = r.restantes;
      // ele pediu uma questão e o tutor ofereceu: já abre (sem precisar de mais um toque)
      var ia = (r.mensagens || []).filter(function (m) { return m.papel === 'ia'; })[0];
      if (ia && ia.extra && ia.extra.acao && ia.extra.acao.tipo === 'questao' && /quest|treinar|exerc/i.test(t)) setTimeout(function () { pedirQuestao(ia.extra.acao.temaId, document.querySelector('[data-ttq]')); }, 50);
    }).catch(function (e) {
      S.msgs = S.msgs.filter(function (m) { return m !== temp; });
      if (tx && !tx.value) tx.value = t;   // devolve o texto para não perder
      S.enviando = false; if (bloqueioDoErro(e)) return 'erro'; desenhar(); erroNaLista(e.message);
      return 'erro';
    }).then(function (x) { S.enviando = false; $('ttEnviar').disabled = false; if (x !== 'erro') desenhar(); });
  }
  function pedirQuestao(temaId, b) {
    if (b) { b.disabled = true; b.textContent = 'Preparando a questão…'; }
    chamar('chatAlunoQuestao', { professorId: S.mat.professorId, disciplinaId: S.mat.disciplinaId, temaId: temaId }).then(function (r) { juntar(r.mensagens); desenhar(); })
      .catch(function (e) { if (bloqueioDoErro(e)) return; if (b) { b.disabled = false; b.textContent = '📝 Tentar de novo'; } erroNaLista(e.message); });
  }
  // resposta pela metade: a conversa se redesenha a cada mensagem (e o celular descarta a página); o texto fica guardado até corrigir (30/12/2026)
  function rascQ(qid, v) { var r = lerJ('tt_rasc', {}, true) || {}; if (v === undefined) return r[qid] || ''; if (v) r[qid] = v; else delete r[qid]; gravarJ('tt_rasc', r, true); }
  function responder(qid, b) {
    var ta = $('ttResp_' + qid), t = ta ? ta.value.trim() : '';
    var msg = $('ttRespMsg_' + qid);
    if (t.length < 15) { if (msg) msg.innerHTML = '<div class="tt-erro" style="margin-top:6px">Escreva a sua resposta (pelo menos uma ou duas frases).</div>'; return; }
    b.disabled = true; b.textContent = 'Corrigindo…'; if (msg) msg.innerHTML = '<div class="tt-ev" style="margin-top:6px">A correção leva uns segundos.</div>';
    chamar('chatAlunoResponder', { professorId: S.mat.professorId, disciplinaId: S.mat.disciplinaId, questaoId: qid, resposta: t }).then(function (r) { rascQ(qid, ''); juntar(r.mensagens); desenhar(); })
      .catch(function (e) { if (bloqueioDoErro(e)) return; b.disabled = false; b.textContent = 'Enviar resposta'; if (msg) msg.innerHTML = '<div class="tt-erro" style="margin-top:6px">' + esc(e.message) + '</div>'; });
  }
  function deixar(qid, b) {
    b.disabled = true;
    chamar('chatAlunoDeixarQuestao', { professorId: S.mat.professorId, disciplinaId: S.mat.disciplinaId, questaoId: qid }).then(function (r) { juntar(r.mensagens); desenhar(); })
      .catch(function (e) { b.disabled = false; erroNaLista(e.message); });
  }
  function abrirAula(id) {
    // na tela de Aulas (visão do aluno) abre direto; em outra página, vai para a tela de Aulas já com a aula
    if (typeof window.abrirAulaTrilha === 'function' && $('caixaTrilhaAluno')) {
      try { window.abrirAulaTrilha(id); } catch (e) { location.href = 'aulas.html?trilha=' + encodeURIComponent(id); return; }
      if (celular()) fechar();
      return;
    }
    gravarJ('chat_aberto', celular() ? 0 : 1, true);
    location.href = 'aulas.html?trilha=' + encodeURIComponent(id);
  }
  function verNotas() {
    var p = painel(), f = document.createElement('div'); f.className = 'tt-fundoNotas';
    f.innerHTML = '<div class="tt-topo"><b>📊 Minhas notas por conceito</b><span style="flex:1"></span><button type="button" class="tt-ico" id="ttNotasFechar" aria-label="Voltar">✕</button></div><div class="tt-lista" id="ttNotasLista"><div class="tt-ev">Carregando…</div></div>';
    p.appendChild(f);
    $('ttNotasFechar').addEventListener('click', function () { f.remove(); });
    chamar('chatAlunoNotas', { professorId: S.mat.professorId, disciplinaId: S.mat.disciplinaId }).then(function (r) {
      var l = $('ttNotasLista'); if (!l) return;
      if (!r.porConceito.length) { l.innerHTML = '<div class="tt-ev">Ainda não há notas. Elas aparecem quando você explica um assunto, responde a uma provocação do tutor ou conversa por voz mostrando o que sabe.</div>'; return; }
      var media = r.porConceito.reduce(function (s, n) { return s + n.nota; }, 0) / r.porConceito.length;
      l.innerHTML = '<div class="tt-ev">' + r.porConceito.length + ' conceitos · média <b>' + nota10(media) + '</b> · toque num conceito para perguntar ao tutor o porquê</div>' +
        r.porConceito.map(function (n) {
          return '<div class="tt-card" style="padding:8px 10px"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><b>' + esc(n.conceito) + '</b><span style="color:' + corNota(n.nota) + ';font-weight:bold;white-space:nowrap">' + nota10(n.nota) +
            (n.antes !== null ? ' <span style="font-size:12px;color:#6b7280;font-weight:normal">(antes ' + nota10(n.antes) + ')</span>' : '') + '</span></div><div style="font-size:13.5px;color:#4b5563;margin-top:3px">' + esc(n.porque) + '</div>' +
            '<div class="tt-acoes"><button type="button" class="tt-bt" data-ttnota="' + esc(n.conceito) + '" data-ttval="' + n.nota + '">Por que essa nota?</button></div></div>';
        }).join('') +
        '<details class="tt-card"><summary style="cursor:pointer;color:#17389C">Histórico (' + r.historico.length + ')</summary>' + r.historico.map(function (n) { return '<div style="font-size:13px;padding:4px 0;border-top:1px solid #eee"><span style="color:#6b7280">' + esc(n.em) + '</span> · ' + esc(n.conceito) + ' <b style="color:' + corNota(n.nota) + '">' + nota10(n.nota) + '</b>' + (n.tipo === 'voz' ? ' 🎙' : n.tipo === 'explicacao' ? ' 🗣' : '') + '</div>'; }).join('') + '</details>';
      l.querySelectorAll('[data-ttnota]').forEach(function (b) { b.addEventListener('click', function () { f.remove(); enviar('Por que tirei ' + nota10(b.getAttribute('data-ttval')) + ' em "' + b.getAttribute('data-ttnota') + '"? O que falta para o 10?'); }); });
    }).catch(function (e) { var l = $('ttNotasLista'); if (l) l.innerHTML = '<div class="tt-erro">' + esc(e.message) + '</div>'; });
  }

  // ---------- voz (Gemini ao vivo, token temporário do servidor) ----------
  var WORKLET = 'class Captura extends AudioWorkletProcessor{process(e){var c=e[0][0];if(c)this.port.postMessage(c.slice(0));return true;}}registerProcessor("captura",Captura);';
  function paraPCM16(f32, de, para) {
    var razao = de / para, n = Math.floor(f32.length / razao), out = new Int16Array(n);
    for (var i = 0; i < n; i++) { var a = Math.floor(i * razao), z = Math.min(f32.length, Math.max(a + 1, Math.floor((i + 1) * razao))), s = 0; for (var k = a; k < z; k++) s += f32[k]; var v = Math.max(-1, Math.min(1, s / (z - a))); out[i] = v < 0 ? v * 0x8000 : v * 0x7FFF; }
    return out;
  }
  function b64DeBytes(u8) { var s = '', k = 0x8000; for (var i = 0; i < u8.length; i += k) s += String.fromCharCode.apply(null, u8.subarray(i, i + k)); return btoa(s); }
  function bytesDeB64(b) { var s = atob(b), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  function estadoVoz(t) { var e = $('ttVozEstado'); if (e) e.textContent = t; }
  function abrirVoz() {
    if (S.voz || !S.mat) return;
    var V = S.voz = { falas: [], ultima: null, t0: 0, tocarAte: 0, tocando: [], ws: null, fim: false };
    $('ttBase').style.display = 'none';
    $('ttVoz').innerHTML = '<div class="tt-vozBox"><div style="display:flex;justify-content:space-between;align-items:center"><b>🎙 Conversa por voz</b><button type="button" class="tt-bt cheio" id="ttVozFim">Encerrar</button></div>' +
      '<div id="ttVozEstado" style="font-size:13.5px;color:#4b5563;margin-top:4px">preparando o microfone…</div><div class="tt-nivel"><div id="ttVozNivel"></div></div>' +
      '<div style="font-size:12px;color:#6b7280">Fale normalmente; pode interromper. A legenda aparece na conversa com atraso. As notas por conceito saem quando você encerrar.</div></div>';
    $('ttVozFim').addEventListener('click', function () { encerrarVoz(); });
    try { V.ctxSom = new AudioContext({ sampleRate: 24000 }); } catch (e) { V.ctxSom = new AudioContext(); }
    try { V.ctxMic = new AudioContext({ sampleRate: 16000 }); } catch (e) { V.ctxMic = new AudioContext(); }
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } }).then(function (s) {
      V.stream = s; estadoVoz('abrindo a conversa… (leva uns 10 segundos)');
      return chamar('chatAlunoVozToken', { professorId: S.mat.professorId, disciplinaId: S.mat.disciplinaId, pagina: pagina() });
    }).then(function (t) {
      if (S.voz !== V) return;
      V.tok = t; try { V.ctxSom.resume(); V.ctxMic.resume(); } catch (e) {}
      conectar(V, 0);
    }).catch(function (e) {
      var m = /Permission|NotAllowed/i.test(e.name || e.message) ? 'O navegador não liberou o microfone. Permita o microfone para este site e tente de novo.' : e.message;
      desligarVoz(V); if (bloqueioDoErro(e)) return; erroNaLista(m);
    });
  }
  function conectar(V, tentativa) {
    var t = V.tok, c = t.config;
    var ws = new WebSocket('wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=' + encodeURIComponent(t.token));
    V.ws = ws;
    var vigia = setTimeout(function () {
      if (V.t0 || S.voz !== V) return;
      ws.onclose = null; try { ws.close(1000); } catch (e) {}
      if (tentativa < 1) { estadoVoz('o Google não respondeu; tentando de novo…'); chamar('chatAlunoVozToken', { professorId: S.mat.professorId, disciplinaId: S.mat.disciplinaId, pagina: pagina() }).then(function (t2) { if (S.voz !== V) return; V.tok = t2; conectar(V, tentativa + 1); }).catch(function (e) { desligarVoz(V); erroNaLista(e.message); }); }
      else { desligarVoz(V); erroNaLista('A conversa por voz não conectou agora (o Google não respondeu). Tente de novo em alguns minutos; o chat escrito continua funcionando.'); }
    }, 12000);
    ws.onopen = function () {
      ws.send(JSON.stringify({ setup: { model: t.modelo, generationConfig: { responseModalities: c.responseModalities, speechConfig: c.speechConfig }, systemInstruction: c.systemInstruction,
        inputAudioTranscription: {}, outputAudioTranscription: {}, contextWindowCompression: c.contextWindowCompression || { slidingWindow: {} } } }));
    };
    ws.onmessage = function (ev) {
      (typeof ev.data === 'string' ? Promise.resolve(ev.data) : ev.data.text()).then(function (txt) {
        var m; try { m = JSON.parse(txt); } catch (e) { return; }
        if (m.setupComplete) {
          clearTimeout(vigia); V.t0 = Date.now(); ligarMic(V); estadoVoz('ouvindo você… pode falar');
          V.relogio = setInterval(function () { if (V.t0 && Date.now() - V.t0 > V.tok.duracaoMin * 60000) { erroNaLista('A conversa por voz chegou ao tempo máximo (' + V.tok.duracaoMin + ' min).'); encerrarVoz(); } }, 5000);
          ws.send(JSON.stringify({ clientContent: { turns: [{ role: 'user', parts: [{ text: 'Olá, abri a conversa por voz.' }] }], turnComplete: true } }));
          return;
        }
        var sc = m.serverContent;
        if (sc) {
          if (sc.interrupted) pararFala(V);
          if (sc.inputTranscription && sc.inputTranscription.text) legenda(V, 'eu', sc.inputTranscription.text);
          if (sc.outputTranscription && sc.outputTranscription.text) legenda(V, 'ia', sc.outputTranscription.text);
          (sc.modelTurn && sc.modelTurn.parts || []).forEach(function (p) { if (p.inlineData && /audio/.test(p.inlineData.mimeType || '')) tocar(V, p.inlineData.data); });
        }
      });
    };
    ws.onclose = function (ev) {
      if (S.voz !== V || V.fim) return;
      if (ev.code !== 1000 && ev.code !== 1005) { if (window.reportarErroTela) window.reportarErroTela('voz: chat do aluno', ev.reason || 'código ' + ev.code, { modelo: t.modelo }); erroNaLista('A conversa por voz foi encerrada pelo Google' + (ev.reason ? ' (' + ev.reason + ')' : '') + '.'); }
      encerrarVoz();
    };
  }
  function ligarMic(V) {
    var url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
    var no = function () {
      if (!V.fonte || V.fonte.context !== V.ctxMic) V.fonte = V.ctxMic.createMediaStreamSource(V.stream);
      V.no = new AudioWorkletNode(V.ctxMic, 'captura');
      var acum = [], tam = 0, alvo = Math.round(V.ctxMic.sampleRate * 0.1);
      V.no.port.onmessage = function (e) {
        var f = e.data; acum.push(f); tam += f.length;
        var pico = 0; for (var i = 0; i < f.length; i += 16) pico = Math.max(pico, Math.abs(f[i]));
        var bar = $('ttVozNivel'); if (bar) bar.style.width = Math.min(100, pico * 300) + '%';
        if (tam < alvo || !V.ws || V.ws.readyState !== 1) return;
        var junto = new Float32Array(tam), o = 0; acum.forEach(function (a) { junto.set(a, o); o += a.length; }); acum = []; tam = 0;
        V.ws.send(JSON.stringify({ realtimeInput: { audio: { data: b64DeBytes(new Uint8Array(paraPCM16(junto, V.ctxMic.sampleRate, 16000).buffer)), mimeType: 'audio/pcm;rate=16000' } } }));
      };
      V.fonte.connect(V.no);
    };
    V.ctxMic.audioWorklet.addModule(url).then(function () {
      try { V.fonte = V.ctxMic.createMediaStreamSource(V.stream); no(); }
      catch (e) { try { V.ctxMic.close(); } catch (x) {} V.ctxMic = new AudioContext(); try { V.ctxMic.resume(); } catch (x) {} V.ctxMic.audioWorklet.addModule(url).then(no); }
    });
  }
  function tocar(V, b64) {
    if (!V.ctxSom) return;
    var u = bytesDeB64(b64), n = u.length / 2, dv = new DataView(u.buffer), buf = V.ctxSom.createBuffer(1, n, 24000), ch = buf.getChannelData(0);
    for (var i = 0; i < n; i++) ch[i] = dv.getInt16(i * 2, true) / 32768;
    var src = V.ctxSom.createBufferSource(); src.buffer = buf; src.connect(V.ctxSom.destination);
    var ini = Math.max(V.ctxSom.currentTime, V.tocarAte); src.start(ini); V.tocarAte = ini + buf.duration;
    V.tocando.push(src); src.onended = function () { V.tocando = V.tocando.filter(function (x) { return x !== src; }); if (!V.tocando.length && V.ws) estadoVoz('ouvindo você…'); };
    estadoVoz('o tutor está falando…');
  }
  function pararFala(V) { V.tocando.forEach(function (s) { try { s.stop(); } catch (e) {} }); V.tocando = []; V.tocarAte = 0; }
  function legenda(V, quem, texto) {
    var f = V.ultima && V.ultima.quem === quem ? V.ultima : null;
    if (!f) { f = { quem: quem, texto: '' }; V.falas.push(f); V.ultima = f; }
    f.texto += texto;
    var l = $('ttLista'); if (!l) return;
    var id = 'ttFala' + V.falas.indexOf(f), el = $(id);
    if (!el) { l.insertAdjacentHTML('beforeend', '<div id="' + id + '" class="tt-m ' + (quem === 'eu' ? 'tt-eu' : 'tt-ia') + '"><div class="tt-voz">🎙 ' + (quem === 'eu' ? 'você (legenda)' : 'tutor') + '</div><span></span></div>'); el = $(id); }
    el.querySelector('span').textContent = f.texto;
    l.scrollTop = l.scrollHeight;
  }
  function desligarVoz(V) {
    V.fim = true; clearInterval(V.relogio);
    try { if (V.ws) { V.ws.onclose = null; V.ws.close(1000); } } catch (e) {}
    pararFala(V);
    try { V.no && V.no.disconnect(); V.fonte && V.fonte.disconnect(); } catch (e) {}
    try { V.stream && V.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
    try { V.ctxMic && V.ctxMic.close(); V.ctxSom && V.ctxSom.close(); } catch (e) {}
    if (S.voz === V) S.voz = null;
    if ($('ttVoz')) $('ttVoz').innerHTML = ''; if ($('ttBase')) $('ttBase').style.display = '';
  }
  function encerrarVoz() {
    var V = S.voz; if (!V) return;
    var seg = V.t0 ? Math.round((Date.now() - V.t0) / 1000) : 0;
    var falas = V.falas.map(function (f) { return { quem: f.quem, texto: f.texto }; }).filter(function (f) { return f.texto.trim(); });
    desligarVoz(V);
    if (!falas.length) { desenhar(); return; }
    var l = $('ttLista'); if (l) { l.insertAdjacentHTML('beforeend', '<div class="tt-ev" id="ttVozSalvando">Guardando a conversa e preparando as notas…</div>'); l.scrollTop = l.scrollHeight; }
    chamar('chatAlunoVozFim', { professorId: S.mat.professorId, disciplinaId: S.mat.disciplinaId, falas: falas, segundos: seg }).then(function (r) { juntar(r.mensagens, r.notas); desenhar(); })
      .catch(function (e) { desenhar(); erroNaLista('Não deu para guardar a conversa por voz: ' + e.message); });
  }
  window.addEventListener('beforeunload', function () { if (S.voz) { try { var V = S.voz; var falas = V.falas.map(function (f) { return { quem: f.quem, texto: f.texto }; }); navigator.sendBeacon && navigator.sendBeacon(BACKEND, new Blob([JSON.stringify({ acao: 'chatAlunoVozFim', dados: { token: tokenAtual(), professorId: S.mat.professorId, disciplinaId: S.mat.disciplinaId, falas: falas, segundos: V.t0 ? Math.round((Date.now() - V.t0) / 1000) : 0 } })], { type: 'text/plain;charset=utf-8' })); } catch (e) {} } });

  // ---------- iniciar ----------
  var tentativas = 0, liberado = false;
  function permitido() { try { return typeof window.chatPermitido === 'function' ? !!window.chatPermitido() : true; } catch (e) { return false; } }
  function iniciar() {
    if (!document.body) { setTimeout(iniciar, 300); return; }
    if (!tokenAtual()) { if (++tentativas < 40) setTimeout(iniciar, 1500); return; }
    chamar('sessao', {}).then(function (s) {
      if (!s || s.logado === false || s.acesso) return;   // sem autorização para o Aula por IA: sem tutor
      liberado = true; criarBotao();
      setInterval(function () { var ok = liberado && permitido(); visivel(ok); if (ok) posicionar(); }, 1200);
      visivel(permitido());
      if (lerJ('chat_aberto', 0, true) && permitido()) abrir();   // estava aberto na página anterior: continua aberto
    }).catch(function () {});
  }
  window.TutorChat = { comoFunciona: function () { estilo(); apresentacao(); }, abrir: function () { if (liberado) abrir(); }, perguntar: function (t) { if (!liberado) return; abrir(); setTimeout(function () { enviar(t); }, 300); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
