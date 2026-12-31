/* Ajuda do Aula por IA (29/11/2026): tutorial de primeira vez (destaca partes da tela e explica) e bolinhas "?" nas partes
   que costumam gerar dúvida. Tudo num arquivo só: os textos de cada página estão em TOURS e DICAS, lá embaixo.
   - Tutorial: aparece na primeira vez que a pessoa abre aquela parte (neste aparelho). Na Progressão e no Plano/Relatório
     aparece de novo se ficou mais de 11 meses sem entrar. O botão "🎓 Tutorial" (ao lado do título) mostra quando quiser.
   - "?": é colocado sozinho ao lado dos títulos/etiquetas cujo texto está em DICAS (não precisa mexer no código das telas). */
(function () {
  'use strict';
  var pagina = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  var DIA = 86400000;
  function norm(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim(); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  // a conta (e-mail do cabeçalho): o "já viu o tutorial" vale por pessoa, e não muda quando ela entra de novo
  // páginas sem o cabeçalho único (Estudar com IA, Sistema de Extensão): vale por aparelho, depois de entrar na conta
  function quem() {
    var m = document.querySelector('.cabU .cabMail'); if (m) return norm(m.textContent.split('·')[0]);
    if (SEM_CAB.indexOf(pagina) === -1) return '';
    try { return localStorage.getItem('ip_token') || sessionStorage.getItem('ip_token') || localStorage.getItem('ext_token') || sessionStorage.getItem('ext_token') ? 'aparelho' : ''; } catch (e) { return ''; }
  }
  var SEM_CAB = ['index.html', 'extensao.html', ''];
  var BACKEND = 'https://script.google.com/macros/s/AKfycbyK-YXssnq1iBhqVAPMl4BlccH7eI1-0U9EqqOKV7vgK0qJSe9rgo51XZKxK45V2gOj/exec';
  function tokenConta() { try { return localStorage.getItem('ip_token') || sessionStorage.getItem('ip_token') || ''; } catch (e) { return ''; } }
  function chamar(acao, dados) {
    dados = dados || {}; dados.token = tokenConta();
    return fetch(BACKEND, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ acao: acao, dados: dados }) })
      .then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.ok) throw new Error((j && j.erro) || 'falhou'); return j.resultado; });
  }
  // "já viu" fica na CONTA (servidor): em qualquer computador da faculdade o tutorial não toca de novo.
  // Enquanto a conta não responde, não decide nada (até 10 s; depois disso usa o que está neste aparelho).
  var REMOTO = null, inicioRemoto = Date.now(), pedindo = false;
  function carregarRemoto() {
    if (REMOTO || pedindo || !tokenConta()) return; pedindo = true;
    chamar('ajudaLer').then(function (m) { REMOTO = m || {}; }).catch(function () { REMOTO = {}; }).then(function () { pedindo = false; });
  }
  function marcarConta(chave, visto) { if (!tokenConta()) return; chamar('ajudaMarcar', { chave: chave, visto: !!visto }).then(function (m) { if (m) REMOTO = m; }).catch(function () { /* fica o deste aparelho */ }); }
  function ler(k) { try { return JSON.parse(localStorage.getItem('ajuda:' + k) || 'null'); } catch (e) { return null; } }
  function gravar(k, v) { try { localStorage.setItem('ajuda:' + k, JSON.stringify(v)); } catch (e) { /* segue */ } }

  var css = document.createElement('style');
  css.textContent =
    '.ajQ::after{content:"";position:absolute;inset:-8px}' +   // área de toque maior no celular, mesma aparência
    '.ajQ{position:relative;display:inline-flex;align-items:center;justify-content:center;width:19px;height:19px;min-width:19px;border-radius:50%;border:1.5px solid #2E62C6;background:#fff;color:#2E62C6;font:bold 12px/1 Arial,sans-serif;cursor:pointer;margin-left:6px;padding:0;vertical-align:middle;box-shadow:none;text-transform:none;letter-spacing:0}' +
    '.ajQ:hover{background:#2E62C6;color:#fff;transform:none}' +
    '.ajPop{position:absolute;z-index:9000;background:#fff;color:#0E2A5C;border:1.5px solid #2E62C6;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.2);padding:10px 12px;font:14px/1.45 Arial,sans-serif;max-width:min(330px,92vw);text-align:left;text-transform:none;letter-spacing:0;font-weight:normal}' +
    '.ajPop b{color:#17389C}.ajPop .ajFechar{float:right;border:0;background:none;color:#5b6b86;cursor:pointer;font-size:16px;margin:-4px -4px 0 6px;box-shadow:none;padding:0 4px}' +
    '.ajFoco{position:fixed;z-index:9999;border-radius:10px;box-shadow:0 0 0 9999px rgba(10,20,45,.62);outline:3px solid #F5C518;pointer-events:none;transition:all .25s}' +
    '.ajCard{position:fixed;z-index:9999;background:#fff;color:#0E2A5C;border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.35);padding:14px 16px;width:min(360px,92vw);font:14.5px/1.5 Arial,sans-serif}' +
    '.ajCard h4{margin:0 0 6px;font-size:16px;color:#17389C}.ajCard .ajPassos{font-size:12px;color:#5b6b86;margin-top:8px}' +
    '.ajCard .ajBts{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:10px}' +
    '.ajCard button{border-radius:6px;padding:7px 14px;font-weight:bold;cursor:pointer;border:1.5px solid #17389C;background:#fff;color:#17389C;box-shadow:none}' +
    '.ajCard button.ajProx{background:#17389C;color:#fff}.ajCard button.ajPular{border:0;color:#5b6b86;font-weight:normal;margin-right:auto;padding-left:0}' +
    '.ajTutBt{background:#fff;color:#17389C;border:1.5px solid #17389C;border-radius:14px;padding:3px 10px;font-size:12.5px;font-weight:bold;cursor:pointer;box-shadow:none;margin:6px 0 0;vertical-align:middle}';
  document.head.appendChild(css);

  /* ---------------- bolinhas "?" ---------------- */
  var pop = null;
  function fecharPop() { if (pop) { pop.remove(); pop = null; } }
  function abrirPop(bt, texto) {
    fecharPop();
    pop = document.createElement('div'); pop.className = 'ajPop';
    pop.innerHTML = '<button type="button" class="ajFechar" aria-label="Fechar">×</button>' + texto;
    document.body.appendChild(pop);
    var r = bt.getBoundingClientRect(), w = pop.offsetWidth, x = Math.min(Math.max(8, r.left + window.scrollX - 20), window.scrollX + document.documentElement.clientWidth - w - 8);
    pop.style.left = x + 'px'; pop.style.top = (r.bottom + window.scrollY + 6) + 'px';
    pop.querySelector('.ajFechar').addEventListener('click', fecharPop);
  }
  document.addEventListener('click', function (e) {
    var q = e.target && e.target.closest ? e.target.closest('.ajQ') : null;
    if (q) { e.preventDefault(); e.stopPropagation(); if (pop && pop._de === q) { fecharPop(); return; } abrirPop(q, q.getAttribute('data-texto')); pop._de = q; return; }
    if (pop && !pop.contains(e.target)) fecharPop();
  }, true);
  window.addEventListener('resize', fecharPop);

  var DIC = [];
  function marcarDicas() {
    if (!DIC.length) return;
    var els = document.querySelectorAll('h2, h3, h4, summary, label, .chip, .tag, .rot, .abas button, .aba, .hubLinks button, button.mini, button.link, .grupoTitulo');
    for (var i = 0; i < els.length; i++) {
      var el = els[i]; if (el.getAttribute('data-aj')) continue;
      if (el.closest('.ajCard') || el.closest('[data-semajuda]') || el.closest('.ajPop') || el.closest('.cabU') || el.closest('details.ajuda') || el.closest('.hubModos') || el.closest('.hubFaixa') || (pagina === 'aulas.html' && el.closest('.abas'))) continue;   // no Aula por IA as abas (muitas, no celular) não ganham "?": o título da seção ganha
      // já tem a ajuda antiga ("?" do Aula por IA) colada: não duplica
      if (el.querySelector('details.ajuda') || (el.nextElementSibling && el.nextElementSibling.matches && el.nextElementSibling.matches('details.ajuda'))) { el.setAttribute('data-aj', '1'); continue; }
      var t = norm(el.textContent); if (!t || /^[←<]/.test(el.textContent.trim())) continue;
      for (var j = 0; j < DIC.length; j++) {
        if (t.indexOf(DIC[j].k) === -1) continue;
        el.setAttribute('data-aj', '1');
        var b = document.createElement('button'); b.type = 'button'; b.className = 'ajQ'; b.textContent = '?'; b.title = 'O que é isto?'; b.setAttribute('data-texto', DIC[j].t);
        // dentro de botão/link/etiqueta clicável: o "?" vai do lado (senão o clique faria a ação do botão)
        var dentroClicavel = el.tagName === 'BUTTON' || el.closest('button') || el.closest('a');
        if (dentroClicavel) { var alvo = el.closest('button') || el.closest('a') || el; if (!(alvo.nextSibling && alvo.nextSibling.className === 'ajQ')) alvo.parentNode.insertBefore(b, alvo.nextSibling); }
        else el.appendChild(b);
        break;
      }
    }
  }
  var agendado = null;
  new MutationObserver(function () { if (agendado) return; agendado = setTimeout(function () { agendado = null; marcarDicas(); }, 250); })
    .observe(document.documentElement, { childList: true, subtree: true });

  /* ---------------- tutorial ---------------- */
  var ativo = null;
  function acharAlvo(sel) {
    if (!sel) return null;
    if (sel.indexOf('h2:') === 0 || sel.indexOf('txt:') === 0) {   // pelo texto do título: destaca a caixa inteira
      var alvoT = norm(sel.replace(/^(h2|txt):/, '')), hs = document.querySelectorAll(sel.indexOf('h2:') === 0 ? 'h2, h3, h4' : 'h2, h3, h4, summary, label, button, a, p, span');
      for (var i = 0; i < hs.length; i++) if (norm(hs[i].textContent).indexOf(alvoT) !== -1 && hs[i].offsetParent !== null) return sel.indexOf('h2:') === 0 ? (hs[i].closest('.caixa, details.caixa') || hs[i]) : hs[i];
      return null;
    }
    var e = document.querySelector(sel); return e && e.offsetParent !== null ? e : null;
  }
  function fecharTour(concluiu) {
    if (!ativo) return;
    ativo.foco.remove(); ativo.card.remove(); window.removeEventListener('resize', ativo.pos); window.removeEventListener('scroll', ativo.pos, true);
    var t = ativo.tour; ativo = null;
    var s = ler(t.chave + ':' + quem()) || {}; s.visto = Date.now(); s.ultima = Date.now(); gravar(t.chave + ':' + quem(), s);
    if (REMOTO) REMOTO[t.chave] = { visto: s.visto, ultima: s.ultima };
    marcarConta(t.chave, true);
  }
  function iniciarTour(tour) {
    if (ativo) return;
    var passos = tour.passos.filter(function (p) { return !p.alvo || acharAlvo(p.alvo); });
    if (!passos.length) return;
    var foco = document.createElement('div'); foco.className = 'ajFoco';
    var card = document.createElement('div'); card.className = 'ajCard';
    document.body.appendChild(foco); document.body.appendChild(card);
    ativo = { tour: tour, foco: foco, card: card, i: 0, pos: null };
    var mostrar = function () {
      var p = passos[ativo.i], el = p.alvo ? acharAlvo(p.alvo) : null;
      card.innerHTML = '<h4>' + esc(p.titulo) + '</h4><div>' + p.texto + '</div><div class="ajPassos">' + (ativo.i + 1) + ' de ' + passos.length + '</div>' +
        '<div class="ajBts"><button type="button" class="ajPular">' + (ativo.i === passos.length - 1 ? '' : 'Pular o tutorial') + '</button>' +
        (ativo.i ? '<button type="button" class="ajVolta">Voltar</button>' : '') + '<button type="button" class="ajProx">' + (ativo.i === passos.length - 1 ? 'Entendi' : 'Próximo') + '</button></div>';
      card.querySelector('.ajProx').addEventListener('click', function () { if (ativo.i < passos.length - 1) { ativo.i++; mostrar(); } else fecharTour(true); });
      var v = card.querySelector('.ajVolta'); if (v) v.addEventListener('click', function () { ativo.i--; mostrar(); });
      card.querySelector('.ajPular').addEventListener('click', function () { gravar('pulou:' + quem(), Date.now()); fecharTour(false); });
      if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      ativo.pos = function () {
        if (!ativo) return;
        var vw = document.documentElement.clientWidth, vh = window.innerHeight;
        if (!el) { foco.style.cssText = 'left:50%;top:40%;width:0;height:0'; card.style.left = Math.max(8, (vw - card.offsetWidth) / 2) + 'px'; card.style.top = Math.max(8, (vh - card.offsetHeight) / 2) + 'px'; return; }
        var r = el.getBoundingClientRect(), pad = 6, h = Math.min(r.height + pad * 2, vh * 0.6);
        foco.style.left = (r.left - pad) + 'px'; foco.style.top = (r.top - pad) + 'px'; foco.style.width = (r.width + pad * 2) + 'px'; foco.style.height = h + 'px';
        var cw = card.offsetWidth, ch = card.offsetHeight, x = Math.min(Math.max(8, r.left), vw - cw - 8);
        var y = r.top - pad + h + 10; if (y + ch > vh - 8) y = r.top - pad - ch - 10; if (y < 8) y = Math.max(8, vh - ch - 8);
        card.style.left = x + 'px'; card.style.top = y + 'px';
      };
      setTimeout(ativo.pos, 350); ativo.pos();
    };
    window.addEventListener('resize', function () { if (ativo && ativo.pos) ativo.pos(); });
    window.addEventListener('scroll', function () { if (ativo && ativo.pos) ativo.pos(); }, true);
    mostrar();
  }
  // quem tocou em "Pular o tutorial" não é interrompido nas outras telas por 7 dias (o botão 🎓 continua lá)
  function pulouHaPouco() { var p = ler('pulou:' + quem()); return !!p && Date.now() - p < 7 * DIA; }
  // decide se mostra sozinho: nunca viu, ou (com reDias) ficou mais que isso sem entrar nesta parte
  function deveMostrar(tour) {
    var s = (REMOTO && REMOTO[tour.chave]) || ler(tour.chave + ':' + quem());
    if (!s || !s.visto) return true;
    return !!(tour.reDias && s.ultima && Date.now() - s.ultima > tour.reDias * DIA);
  }
  function anotarVisita(tour) {
    var s = ler(tour.chave + ':' + quem()); if (s && s.visto) { s.ultima = Date.now(); gravar(tour.chave + ':' + quem(), s); }
    // na conta, só para os que voltam depois de meses (Progressão/Relatório), e no máximo 1 vez por dia
    var r = REMOTO && REMOTO[tour.chave];
    if (tour.reDias && r && r.visto && Date.now() - (r.ultima || 0) > DIA) { r.ultima = Date.now(); marcarConta(tour.chave, false); }
  }

  var TS = [], atual = null, prontoDesde = 0;
  function tourDaTela() { for (var i = 0; i < TS.length; i++) { try { if (TS[i].quando()) return TS[i]; } catch (e) { /* segue */ } } return null; }
  function botaoTutorial() {
    var h1 = document.querySelector('h1'); if (!h1 || document.querySelector('.ajTutBt')) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'ajTutBt'; b.textContent = '🎓 Tutorial desta tela'; b.title = 'Mostra de novo o passo a passo desta parte';
    b.addEventListener('click', function () { var t = tourDaTela(); if (t) iniciarTour(t); else alert('Abra uma das partes da página (ela termina de carregar) e clique de novo.'); });
    h1.parentNode.insertBefore(b, h1.nextSibling);
  }
  setInterval(function () {
    if (!quem() || !TS.length) return;
    botaoTutorial();
    carregarRemoto();
    if (!REMOTO && tokenConta() && Date.now() - inicioRemoto < 10000) return;   // espera a conta dizer o que já foi visto
    var t = tourDaTela();
    if (t !== atual) { atual = t; prontoDesde = Date.now(); return; }   // espera a tela parar de mudar
    if (!t || ativo || Date.now() - prontoDesde < 1200) return;
    if (t._decidido) return; t._decidido = true;
    if (deveMostrar(t)) { if (!pulouHaPouco()) iniciarTour(t); } else anotarVisita(t);
  }, 500);

  window.Ajuda = { tour: function (chave) { var t = TS.filter(function (x) { return x.chave === chave; })[0]; if (t) iniciarTour(t); }, esquecer: function () { TS.forEach(function (t) { gravar(t.chave + ':' + quem(), null); t._decidido = false; }); } };

  /* =====================================================================================
     TEXTOS. alvo: seletor CSS, ou "h2:<começo do título>" (destaca a caixa) ou "txt:<texto>" (o elemento).
     ===================================================================================== */
  var ONZE_MESES = 335;
  var g = function (n) { return typeof window[n] !== 'undefined' ? window[n] : undefined; };
  var TOURS = {
    'progressao.html': [
      { chave: 'meusCertificados', quando: function () { return g('MODO_CERT') && document.querySelector('#mcBox .item, #mcBox p.aviso') && !document.querySelector('#mcBox .carregando'); }, passos: [
        { titulo: '📂 Meus certificados', texto: 'Aqui entra <b>todo</b> documento seu, uma vez só. Depois disso ele vale para a <b>Progressão</b>, para o <b>Relatório</b> do ano e para o <b>Lattes</b>.' },
        { alvo: 'txt:Chave do Gemini', titulo: 'Chave e pasta', texto: 'A IA lê os documentos com a sua <b>chave do Gemini</b> (cadastrada em Configurações) e guarda os arquivos na sua <b>pasta do Drive</b>. Quando está tudo pronto, esta parte fica minimizada.' },
        { alvo: 'h2:Carregar certificados', titulo: 'Carregar', texto: 'Escolha um ou vários PDFs ou fotos (ou cole o link de uma pasta do Drive). A IA lê, diz em que item da RAD cada um entra e com que data; você confere e salva.' },
        { alvo: '#btVarredura', titulo: 'Documentos de colegas', texto: 'Certificados que outro docente enviou e que têm o seu nome (banca, comissão, artigo em grupo). Traga para você sem precisar carregar de novo.' },
        { alvo: '[data-filtromc]', titulo: 'Buscar e filtrar', texto: 'Ache um documento pelo nome, aluno, evento ou ano, ou filtre: o que falta lançar no Lattes, o que está no ciclo atual…' },
        { alvo: 'h2:Seus certificados', titulo: 'Seus certificados', texto: 'Cada documento mostra onde ele vale (📊 ciclo da Progressão, 📋 Relatório do ano, 🎓 Lattes). Abra "item(ns) da RAD" para <b>✏️ corrigir</b> o que a IA leu errado, ou <b>⚖️ contestar</b> quando discordar da regra.' }
      ] },
      { chave: 'progressao', reDias: ONZE_MESES, quando: function () { return !g('MODO_CERT') && g('ABA') === 'prog' && document.querySelector('#listaItensBox'); }, passos: [
        { titulo: '📈 Progressão', texto: 'Aqui a plataforma monta a sua <b>RAD</b> do ciclo, confere os pontos e prepara o pacote para a CCO.' },
        { alvo: '.abas', titulo: 'Três partes', texto: '<b>Progressão</b> (o ciclo de 2 anos), <b>Plano de trabalho / relatório</b> (o do ano, para a chefia) e <b>Sou membro de CCO</b> (quando você avalia um colega).' },
        { alvo: '#placar', titulo: 'Seus pontos', texto: 'Quanto você já tem no ciclo e quanto falta, inclusive fora da docência.' },
        { alvo: 'h2:Comprovantes', titulo: 'Comprovantes', texto: 'Os documentos entram por <b>📂 Meus certificados</b>: os que têm data dentro do ciclo aparecem aqui sozinhos.' },
        { alvo: 'h2:O que já está na sua RAD', titulo: 'A sua RAD', texto: 'Tudo o que já conta, item por item, com os pontos. Dá para corrigir ou tirar.' },
        { alvo: '#pacoteBox', titulo: 'Pacote para a CCO', texto: 'No fim, a plataforma gera a planilha RAD, o PDF e os documentos do processo, e confere tudo como um avaliador rigoroso antes de você enviar.' }
      ] },
      { chave: 'relatorioAnual', reDias: ONZE_MESES, quando: function () { return g('ABA') === 'ppa' && !!acharAlvo('h2:Relatório de atividades'); }, passos: [
        { titulo: '📋 Plano de trabalho / relatório', texto: 'O que a chefia pede todo ano: o <b>relatório</b> do ano que passou e o <b>plano</b> do próximo.' },
        { alvo: 'h2:Relatório de atividades', titulo: '1 · Relatório', texto: 'Montado com os seus documentos (pela data) e as aulas da plataforma. Confira e complete.' },
        { alvo: 'h2:Plano de trabalho', titulo: '2 · Plano', texto: 'A IA sugere o plano a partir do que você costuma fazer; você ajusta.' },
        { alvo: 'h2:Conferir antes de mandar', titulo: 'Conferir', texto: 'Uma conferência rigorosa pelas regras da DIREN antes de enviar.' },
        { alvo: 'h2:E-mail para a chefia', titulo: 'Enviar', texto: 'O e-mail para a coordenação já vem escrito, com os arquivos.' }
      ] },
      { chave: 'ccoAvaliacao', quando: function () { return g('ABA') === 'cco' && !!acharAlvo('h2:Documentos do processo'); }, passos: [
        { titulo: '🧑‍⚖️ Avaliação de CCO', texto: 'Você avalia a progressão de um colega. A IA faz o trabalho pesado; a decisão é da comissão.' },
        { alvo: 'h2:Documentos do processo', titulo: '1 · Documentos', texto: 'Envie tudo o que o docente mandou (PDF, fotos, planilha) ou cole o link da pasta.' },
        { alvo: 'h2:Avaliação por IA', titulo: '2 · Avaliação', texto: 'A IA confere cada linha da RAD com o comprovante e recalcula. Discorda de uma linha? Use <b>⚖️ contestar</b>.' },
        { alvo: 'h2:Parecer e ata', titulo: '3 · Parecer e ata', texto: 'O parecer vem escrito (pode editar) e a ata sai no modelo oficial.' }
      ] },
      { chave: 'cco', quando: function () { return g('ABA') === 'cco' && !!acharAlvo('h2:Minhas avaliações'); }, passos: [
        { titulo: '🧑‍⚖️ Sou membro de CCO', texto: 'Quando você for da comissão que avalia a progressão de um colega, comece aqui uma avaliação nova. As suas ficam guardadas em "Minhas avaliações".' }
      ] }
    ],
    'curriculo.html': [
      { chave: 'meusCertificadosAluno', quando: function () { return g('MODO_DOCS') && document.querySelector('#cxCarregar'); }, passos: [
        { titulo: '📂 Meus certificados', texto: 'Aqui entram os seus certificados, uma vez só. Eles servem para o <b>currículo</b>, para o <b>Lattes</b> e para as <b>horas de extensão</b>.' },
        { alvo: 'h2:Sua chave do Gemini', titulo: '1 · Chave do Gemini', texto: 'É gratuita e é com ela que a IA lê os seus certificados. Cadastre uma vez.' },
        { alvo: 'h2:Seu Google Drive', titulo: '2 · Seu Drive', texto: 'Os arquivos ficam no <b>seu</b> Google Drive, numa pasta que a plataforma cria. Ela não vê o resto do seu Drive.' },
        { alvo: '#cxCarregar', titulo: 'Carregar', texto: 'Envie PDF ou foto (vários de uma vez). A IA lê e preenche; você confere e salva.' },
        { alvo: '#cxListaMC', titulo: 'Seus certificados', texto: 'A lista, por tipo, com busca. As etiquetas mostram o que já está no Lattes e o que conta como horas de extensão.' }
      ] },
      { chave: 'curriculoEmpresa', quando: function () { return !g('MODO_DOCS') && !!acharAlvo('h2:Currículo para empresas'); }, passos: [
        { titulo: '📄 Currículo e Lattes', texto: 'Aqui você monta um currículo <b>para cada vaga</b> e preenche o Lattes com os seus certificados.' },
        { alvo: 'h2:Meus certificados', titulo: 'Seus certificados', texto: 'Os certificados entram por <b>📂 Meus certificados</b>; aqui aparece o resumo.' },
        { alvo: 'h2:Currículo para empresas', titulo: 'Currículo para a vaga', texto: 'Preencha os seus dados uma vez, cole o anúncio da vaga e clique em <b>Gerar</b>. A IA escolhe e escreve o que combina com a vaga, <b>sem inventar nada</b>, e mostra o que é forte e o que falta.' },
        { alvo: 'txt:Currículos gerados', titulo: 'Histórico', texto: 'Cada currículo gerado fica guardado com o nome da empresa, para abrir de novo, fazer a carta de apresentação ou treinar a entrevista.' },
        { alvo: 'h2:Preencher o Currículo Lattes', titulo: 'Lattes', texto: 'Com a extensão do Chrome, o Lattes é preenchido com os seus certificados; você confere e clica em Salvar no site do CNPq.' }
      ] }
    ],
    // ---- resto da plataforma: só no primeiro acesso (sem reDias) ----
    'aulas.html': [
      { chave: 'estudoTurmaPainel', quando: function () { return g('VISAO') === 'prof' && !!acharAlvo('#estTurma [data-escopo]'); }, passos: [
        { titulo: '📊 Estudo dos alunos', texto: 'Aqui você acompanha o estudo da turma fora da aula: vídeo das aulas em trilha, questões do estudo, questões de sala e Estudar com IA.' },
        { alvo: '#estTurma [data-escopo]', titulo: 'Duas visões', texto: '<b>👥 Turma toda</b> ou <b>🔥 Só quem usa</b> (quem estudou em pelo menos 2 dias das últimas 2 semanas). Todos os números da tela mudam com a chave. Quem não usa entra como "sem dado", não como zero.' },
        { alvo: 'h2:A plataforma está ajudando', titulo: '💡 A plataforma está ajudando?', texto: 'Média na matéria de quem usa × quem não usa, a nota em sala antes × depois de começar a usar, e quanto a nota sobe ao refazer uma questão.' },
        { alvo: '#estTurma [data-relaluno]', titulo: '👤 Cada aluno', texto: 'Na tabela, clique em <b>ver aluno</b> para abrir a ficha completa: dificuldades, evolução, pontos fortes e o relatório do estudo.' },
        { alvo: '#estTurma [data-proj]', titulo: 'Modo projetor', texto: 'Esconde os nomes (vira Aluno 1, Aluno 2…) para mostrar os gráficos em sala sem expor ninguém.' },
        { alvo: 'h2:Retomar na próxima aula', titulo: '🎯 O que retomar', texto: 'Os temas que mais pesam: quantos alunos estão abaixo de 50, ⭐ importância e se cai na próxima prova. Quando a revisão da madrugada já resumiu, aparece o <b>erro comum</b> da turma. O botão manda um reforço só para quem está abaixo.' },
        { alvo: 'h2:Preparo para a', titulo: '🏁 Preparo para a prova', texto: 'Prontos, a caminho, em risco e sem dado: o mesmo preparo que cada aluno vê na tela dele. Dá para mandar um reforço para quem está em risco ou convidar quem ainda não usa.' },
        { alvo: 'h2:Achavam que sabiam', titulo: '🤔 Conceito mal entendido', texto: 'Temas em que alunos marcaram "sei" e erraram: o sinal mais forte de confusão de conceito.' },
        { alvo: 'h2:Quem usa × quem não usa', titulo: '📈 O estudo faz diferença?', texto: 'Média nas questões de sala de quem usa a plataforma e de quem não usa. Com poucos alunos é um indício, não uma prova.' },
        { alvo: 'h2:Últimas 6 semanas', titulo: '📅 Tendência', texto: 'Se a turma está estudando mais ou menos, e se a média sobe.' },
        { alvo: 'h2:Onde param de assistir', titulo: '⏸ Aulas em trilha', texto: 'Em que trecho de cada aula os alunos param: bom para melhorar a aula.' },
        { alvo: '#estTurma [data-lemb]', titulo: '📲 Lembretes', texto: 'Os botões de lembrete mandam um aviso no celular só para os alunos daquele grupo. Você edita a mensagem antes de enviar.' }
      ] },
      { chave: 'estudoHub', quando: function () { return g('VISAO') === 'aluno' && !!acharAlvo('#hubCorpo'); }, passos: [
        { titulo: '🎯 Estudar para esta prova', texto: 'Esta é a tela de estudo de uma matéria: tudo aqui é para você chegar bem na próxima prova. <b>Nada aqui vale nota.</b>' },
        { alvo: 'txt:Seu preparo nos assuntos', titulo: 'Seu preparo', texto: 'A média do seu domínio nos assuntos que caem nesta prova. Sobe conforme você acerta as questões do estudo (e as de sala).' },
        { alvo: '#hubProx', titulo: 'O jeito mais simples', texto: 'Não sabe por onde começar? Toque em <b>Começar →</b>: o app escolhe o próximo passo (assistir uma aula, responder questões, refazer o que errou) e você só vai seguindo.' },
        { alvo: '.hubModos', titulo: 'Ou escolha o caminho', texto: '<b>🧭 Ver o plano</b>: os passos de hoje e tudo o que falta até a prova. <b>🎯 Escolher o assunto</b>: você escolhe o assunto, na ordem das aulas.' },
        { alvo: '.hubLinks', titulo: 'Treinar e assistir', texto: '<b>📝 Treinar questões misturadas</b> de vários assuntos, como na prova, e <b>▶ as aulas</b> que caem nesta prova.' },
        { alvo: '#hubFaixa', titulo: 'Os assuntos', texto: 'Cada assunto da prova, na ordem das aulas. A <b>cor</b> mostra o seu domínio (vermelho = fraco, verde = bom) e 🔑 = muito cobrado na profissão. Toque num para estudar só ele.' },
        { alvo: 'txt:Já estudei: revisar', titulo: 'Modo revisão', texto: 'Quando já estudou quase tudo, ligue a <b>revisão</b>: os assuntos voltam antes de você esquecer, com simulado, revisão relâmpago e folha de véspera.' },
        { alvo: '#hubDiag', titulo: 'Diagnóstico e respostas', texto: '<b>🔎 Diagnóstico</b>: onde você está forte e fraco, e por quê. <b>📒 Minhas respostas</b>: tudo o que você já respondeu, com a correção.' }
      ] },
      { chave: 'estudarProva', quando: function () { return g('VISAO') === 'aluno' && !!acharAlvo('#caixaDesemp') && !document.querySelector('#desempCorpo .carregando'); }, passos: [
        { alvo: '#caixaDesemp', titulo: '🎯 Estudar para a prova', texto: 'Aqui aparecem as suas matérias, <b>a que pede mais atenção primeiro</b> (prova perto, nota baixa, assuntos fracos). Nada aqui vale nota: é um guia para estudar.' },
        { alvo: '#desempCorpo', titulo: 'Cada matéria', texto: 'Mostra a próxima prova, quantos dias faltam e o seu preparo. Toque em <b>🎯 Estudar</b> para abrir o plano até a prova e os assuntos.' },
        { alvo: '#revisaoBox', titulo: 'Revisão do curso', texto: 'Vai fazer ENADE, seleção de mestrado ou doutorado? Monte uma revisão de várias matérias do curso.' }
      ] },
      { chave: 'aulasAluno', quando: function () { return g('VISAO') === 'aluno' && !!acharAlvo('#tAluno .abas') && !acharAlvo('#hubCorpo') && !acharAlvo('#caixaDesemp'); }, passos: [
        { titulo: '👋 Bem-vindo ao Aula por IA', texto: 'As aulas da sua matéria são gravadas e viram questões, resumos e um plano de estudo. Veja as partes principais.' },
        { alvo: '[data-abaal="mat"]', titulo: 'Minhas matérias', texto: 'As questões que o professor libera nas aulas (essas valem nota), os resumos, a sua chamada e as notas.' },
        { alvo: '[data-abaal="provas"]', titulo: 'Minhas provas', texto: 'As provas: data, nota, a vista da prova e o que você errou.' },
        { alvo: '[data-abaal="desemp"]', titulo: '🎯 Estudar para a prova', texto: 'O seu treino até a prova: plano, questões e revisão. Não vale nota, mas é o que mais ajuda a ir bem.' },
        { alvo: '#abaAlTrilha', titulo: '📚 Biblioteca de aulas', texto: 'Aulas em trilha (vídeo narrado, passo a passo) para assistir quando quiser.' },
        { alvo: '[data-abaal="insc"]', titulo: 'Inscrever-se', texto: 'Para entrar numa matéria: escolha o professor e peça a inscrição.' },
        { alvo: '#quem .cabMais', titulo: '☰ Mais funções', texto: 'Meus certificados, Estudar com IA, horas de extensão, treino de entrevista e currículo.' }
      ] },
      { chave: 'aulasProf', quando: function () { return g('VISAO') === 'prof' && window.INICIO_CONTA === 'ok' && !!acharAlvo('#tProf'); }, passos: [
        { titulo: '👋 Bem-vindo ao Aula por IA', texto: 'Você grava a aula; a IA faz o resto: questões para a turma, chamada, resumo, diário, estudo dos alunos e provas. Veja as partes principais.' },
        { alvo: '[data-aba="aula"]', titulo: 'Dar aula', texto: 'Escolha a disciplina e grave. Durante a aula você libera questões rápidas para a turma responder no celular.' },
        { alvo: '[data-aba="quest"]', titulo: 'Questões', texto: 'As questões de cada aula, as respostas e as correções da IA (você pode revisar).' },
        { alvo: '[data-aba="notas"]', titulo: 'Notas', texto: 'Notas das aulas, provas e trabalhos, com a média e a situação de cada aluno.' },
        { alvo: '[data-aba="hist"]', titulo: 'Histórico', texto: 'Aulas gravadas, chamada, resumos e o <b>diário</b> pronto para o Portal do Professor.' },
        { alvo: '[data-aba="estudo"]', titulo: 'Estudo dos alunos', texto: 'O treino dos alunos fora da aula: quem está estudando, o que a turma mais erra e o banco de questões.' },
        { alvo: '[data-aba="disc"]', titulo: 'Disciplinas', texto: 'Cadastro das suas disciplinas, assuntos, apostila e regras de nota.' },
        { alvo: '[data-aba="insc"]', titulo: 'Inscrições', texto: 'Aceite os alunos que pediram para entrar nas suas disciplinas.' },
        { alvo: '[data-aba="cfg"]', titulo: 'Configurações', texto: 'A sua <b>senha</b>, a <b>chave do Gemini</b>, o QR code do cadastro e as suas preferências.' },
        { alvo: '#visao', titulo: 'Professor / Aluno', texto: 'Troque para <b>Aluno</b> para ver a plataforma como os seus alunos veem.' },
        { alvo: '#quem .cabMais', titulo: '☰ Mais funções', texto: 'Prova por IA, diário automático, Meus certificados, Progressão / Relatório, Currículo e Lattes.' }
      ] }
    ],
    'provas.html': [
      { chave: 'provas', quando: function () { return !!acharAlvo('h2:Provas ·') || !!acharAlvo('h2:Gerar prova com IA'); }, passos: [
        { titulo: '📝 Prova por IA', texto: 'A IA monta a prova com os assuntos das suas aulas (gráficos e cálculos conferidos), gera PDF e Word, e depois ajuda a corrigir e a dar vista.' },
        { alvo: 'h2:Gerar prova com IA', titulo: 'Gerar a prova', texto: 'Escolha a disciplina, a etapa e o tipo de questão. Você revisa e edita tudo antes de imprimir.' },
        { alvo: 'h2:Provas ·', titulo: 'Suas provas', texto: 'As provas da disciplina: notas, fotos das provas corrigidas e a vista de prova dos alunos.' }
      ] }
    ],
    'index.html': [
      { chave: 'estudarIA', quando: function () { return !!acharAlvo('#pCurriculo'); }, passos: [
        { titulo: '🎙️ Estudar com IA', texto: 'Você explica um assunto em voz alta (ou escrevendo), como se fosse para um colega, e a IA faz perguntas de volta e dá uma nota de profundidade, para você saber o que já domina.' },
        { alvo: '#pCurriculo', titulo: 'Seu mapa do curso', texto: 'Os assuntos do curso, com a sua nota e os gargalos de cada um. Escolha um assunto para fazer uma avaliação.' }
      ] },
      { chave: 'estudarIAFala', quando: function () { return !!acharAlvo('#pFala'); }, passos: [
        { alvo: '#passos', titulo: 'As rodadas', texto: 'Primeiro você fala livre sobre o tema; nas rodadas seguintes a IA pede o que faltou. A nota acompanha o que você construir.' },
        { alvo: '#blocoConvite', titulo: 'O que fazer agora', texto: 'Aqui aparece o pedido da rodada. Fale (ou escreva) e envie.' }
      ] }
    ],
    'entrevista.html': [
      { chave: 'entrevista', quando: function () { return !!acharAlvo('#btBriefing'); }, passos: [
        { titulo: '💼 Treino de entrevista', texto: 'A IA pesquisa a empresa e a vaga, depois você conversa por voz com um especialista ou simula a entrevista, e recebe um relatório.' },
        { alvo: 'h2:Nova preparação', titulo: 'A vaga', texto: 'Escreva a empresa e a vaga (e cole o anúncio, se tiver).' },
        { alvo: '#fCv', titulo: 'Seu currículo (opcional)', texto: 'Escolha um currículo que você gerou para a IA perguntar sobre as suas experiências reais. Sem escolher, nada do currículo entra.' },
        { alvo: '#btBriefing', titulo: 'Preparar', texto: 'A IA pesquisa e monta o briefing. Use fone de ouvido na conversa por voz.' }
      ] }
    ],
    'extensao.html': [
      { chave: 'extensao', quando: function () { return !!acharAlvo('#tela-ficha') && !!acharAlvo('#prog-horas'); }, passos: [
        { titulo: '⏱️ Horas de extensão', texto: 'Aqui você junta as <b>150 horas</b> de extensão que o curso exige: envia os comprovantes e acompanha quanto falta.' },
        { alvo: '#prog-horas', titulo: 'Quanto falta', texto: 'As horas já aprovadas e o caminho até as 150.' },
        { alvo: '#ficha-tabela', titulo: 'Sua ficha', texto: 'As atividades por grupo (científica, produtiva, comunitária), com as horas de cada uma.' },
        { titulo: 'Enviar comprovante', texto: 'Em <b>Enviar Comprovante</b>, escolha o tipo de atividade e envie o certificado. Uma cópia vai também para os seus <b>📂 Meus certificados</b> (para conferir), e serve no currículo e no Lattes.' }
      ] }
    ]
  };
  var DICAS = {
    'progressao.html': {
      'pronto para o lattes': 'Ainda <b>não está</b> no seu Lattes. Abra o Lattes no Chrome com a extensão e clique em <b>🎓 Preencher com IA</b>.',
      'no lattes': 'Já está no seu Lattes (marcado pela extensão ou por você).',
      'fora do lattes': 'Não vai para o Lattes: por exemplo, coorientação de TCC/IC/estágio (o Lattes só registra coorientação de mestrado e doutorado), atividade só planejada ou documento sem o nome do aluno.',
      'progressao: ciclo atual': 'A data do documento cai dentro do seu ciclo de progressão: ele conta nos pontos deste ciclo.',
      'progressao: fora do ciclo': 'A data cai fora do ciclo atual: não conta agora, mas fica guardado (vale para o Relatório do ano e para outros ciclos).',
      'relatorio 20': 'Ano(s) do Relatório de atividades em que este documento entra (pela data).',
      'item(ns) da rad': 'Os itens da planilha RAD que a IA achou neste documento. Abra para <b>✏️ corrigir</b> (você mesmo muda) ou <b>⚖️ contestar</b> (a IA confere nas regras e, se você tiver razão, corrige e aprende).',
      'importar da pasta': 'Cole o link de uma pasta do Google Drive com vários comprovantes: a plataforma copia e lê todos.',
      'documentos de outras pessoas': 'Documentos que colegas enviaram com o seu nome (banca, comissão, artigo em grupo). Traga para a sua conta sem carregar de novo.',
      'chave do gemini': 'A chave gratuita do Google que a IA usa para ler os seus documentos. Fica nas Configurações do Aula por IA.',
      'pasta no google drive': 'Onde os arquivos ficam guardados. A plataforma só vê os arquivos que ela mesma criou.',
      'pacote para a cco': 'Tudo o que vai para a comissão: planilha RAD, PDF, comprovantes e a conferência feita pela IA.',
      'o que ja esta na sua rad': 'Os itens que já contam pontos neste ciclo. Os documentos entram por Meus certificados.',
      'comissao (cco) e chefia': 'Os três docentes da comissão de avaliação (CCO) e a sua chefia imediata, que aparecem nos documentos do processo.',
      'avaliacao por ia': 'A IA confere cada linha da RAD com o comprovante, recalcula e aponta o que está errado. A decisão final é da comissão.',
      'parecer e ata': 'O parecer da CCO (você pode editar) e a ata da reunião no modelo oficial.',
      'documentos do processo': 'Tudo o que o docente avaliado entregou à CCO.',
      'conferir antes de mandar': 'Uma conferência rigorosa, pelas regras da DIREN, antes de enviar o relatório e o plano à chefia.',
      'plano de trabalho': 'O plano do próximo ano, que a chefia pede junto com o relatório.',
      'relatorio de atividades': 'O que você fez no ano, montado com os documentos (pela data) e as aulas da plataforma.',
      'corrigido apos contestacao': 'Você contestou, a IA conferiu nas regras e concordou: o item foi corrigido.',
      'mantido pelo docente': 'A IA não concordou com a contestação, mas o docente manteve a decisão dele. Fica marcado para ficar claro na conferência.'
    },
    'curriculo.html': {
      'pronto para o lattes': 'Ainda <b>não está</b> no seu Lattes. No Lattes, com a extensão, clique em <b>🎓 Preencher com IA</b>. Clicar nesta etiqueta só <b>anota</b> que você já lançou.',
      'no lattes': 'Já está no seu Lattes. Clique para desmarcar se não estiver.',
      'fora do lattes': 'Este documento não vai para o Lattes (por exemplo, coorientação de TCC ou estágio).',
      'horas de extensao': 'Horas de extensão (Tabela 12, meta de 150 h). O botão Procurar pede para a IA conferir quais dos seus certificados valem e em que atividade; você confere a atividade e as horas e envia direto para o Sistema de Extensão, onde o professor avalia. A etiqueta horas de extensão num certificado quer dizer que ele veio do Sistema de Extensão.',
      'enviado a extensao': 'Este certificado já foi enviado ao Sistema de Extensão por aqui (o professor avalia lá).',
      'sua chave do gemini': 'Chave gratuita do Google AI Studio. A IA usa a SUA chave para ler os certificados e montar o currículo, sem gastar a cota da turma. Não precisa de cartão.',
      'seu google drive': 'Os arquivos ficam no seu Drive, na pasta "Currículo (Aula por IA)". A plataforma não enxerga o resto do seu Drive.',
      'para conferir': 'Certificados que você enviou em outra parte da plataforma (ex.: Sistema de Extensão). Confira para entrarem na lista.',
      'certificados em que voce aparece': 'Um colega enviou um certificado com o seu nome (trabalho em grupo, por exemplo). Ele fica numa pasta de transição até você trazer para a sua conta.',
      'curriculo para empresas': 'Um currículo para cada vaga: a IA escolhe e escreve o que combina com a vaga, usando só o que está nos seus dados, certificados e Lattes.',
      'voce e a vaga': '<b>Fortes</b>: o que a vaga pede e você comprova (com a origem). <b>Lacunas</b>: o que a vaga pede e não aparece; se você tem, acrescente nos seus dados.',
      'carta de apresentacao': 'Uma carta curta para esta vaga, com os pontos do seu currículo que mais combinam com ela. Revise antes de enviar.',
      'treinar a entrevista': 'Abre o Treino de entrevista com este currículo: a IA faz perguntas sobre as suas experiências reais. Só vai se você clicar.',
      'curriculos gerados': 'Todos os currículos que você gerou, com a empresa e a data.',
      'empregos e estagios': 'Experiências fora dos certificados (carteira de trabalho, por exemplo). Preencha cargo, empresa, período e o que fazia.',
      'meus dados para o curriculo': 'Contato, formação, idiomas e habilidades. Preenche uma vez; a IA avisa se faltar algo importante.',
      'preencher o curriculo lattes': 'A extensão do Chrome preenche os formulários do Lattes com os seus certificados. Você confere e salva no site do CNPq.'
    },
    'entrevista.html': {
      'treinar com um curriculo seu': 'Opcional. Escolhendo um currículo gerado, a IA pergunta sobre as experiências que estão nele. Sem escolher, nada do currículo entra no treino.',
      'suas preparacoes': 'Cada empresa/vaga que você preparou, com as conversas e o relatório. Abra para treinar de novo.',
      'anuncio da vaga': 'Opcional, mas ajuda muito: com o texto do anúncio a IA sabe exatamente o que a vaga pede.'
    },
    'aulas.html': {
      // aluno
      'minhas materias': 'As questões que o professor libera nas aulas (<b>valem nota</b>), os resumos, a sua presença e as notas de cada matéria.',
      'minhas provas': 'As suas provas: data, nota, a vista da prova (pedir revisão) e o que você errou.',
      'estudar para a prova': 'O seu treino até a prova: plano, questões e revisão. <b>Não vale nota</b>; é um guia para estudar. Comece pela matéria que aparece primeiro (a que pede mais atenção).',
      'biblioteca de aulas': 'Aulas em trilha: vídeo narrado, passo a passo, com questões no fim. Assista quando quiser.',
      'inscrever-se': 'Para entrar numa matéria: escolha o professor e peça a inscrição; ele aceita.',
      'treinar questoes misturadas': 'Questões de vários assuntos desta prova, misturadas, como na prova de verdade. Ótimo para depois de estudar os assuntos um a um.',
      'aulas desta prova': 'As aulas em trilha dos assuntos que caem nesta prova.',
      'diagnostico': 'Onde você está forte e fraco em cada assunto, e por quê (o que você costuma errar).',
      'minhas respostas': 'Tudo o que você já respondeu no estudo, com a correção e a resposta comentada. Bom para revisar antes da prova.',
      'todas as materias': 'Volta para a lista das suas matérias em "Estudar para a prova".',
      'simulado': 'Até 5 questões abertas, uma de cada assunto (os mais fracos primeiro), 10 minutos por questão. A IA corrige como o professor e mostra a nota que você tiraria hoje. <b>Não vale nota.</b>',
      'relampago': 'Revisão relâmpago: 3 questões rápidas de assuntos diferentes, para manter tudo fresco.',
      'folha de vespera': 'Um resumo de uma página com o que mais cai e o que você mais erra, para ler na véspera da prova.',
      'explicar para um colega': 'Você explica o assunto em voz alta no Estudar com IA e a IA pergunta de volta. A nota (0 a 10) mostra se você sabe mesmo; <b>não entra na média</b>.',
      'explicar de novo': 'Refaça a resposta com o que a correção apontou: é assim que o assunto fixa.',
      'treinar questoes': 'Questões do estudo dirigido desta matéria, uma de cada vez, corrigidas na hora pela IA. Não vale nota.',
      'meu relatorio': 'O seu desempenho na matéria: notas, presença e evolução nos assuntos.',
      'resposta comentada': 'A resposta que o professor esperaria, explicada, para você comparar com a sua.',
      'forma de pensar': 'Como montar o raciocínio da resposta (o caminho, não só o conteúdo).',
      'estrutura da resposta': 'A ordem que deixa a resposta completa: definição, mecanismo, exemplo, conclusão…',
      'conteudo tecnico': 'Os termos e conceitos técnicos que a resposta precisava ter.',
      // professor · painel do estudo dos alunos
      'a plataforma esta ajudando': 'Três comparações: (1) média oficial na matéria de quem usa × quem não usa; (2) nota nas questões de sala do mesmo aluno ANTES e DEPOIS de começar a estudar pela plataforma; (3) a mesma questão do estudo na 1ª vez × ao refazer. Quem usa costuma ser quem já se dedica mais: é um sinal, não uma prova.',
      'dificuldades': 'Temas da próxima prova em que o aluno está abaixo de 50 (domínio = estudo e questões de sala, como ele vê), do mais fraco ao menos fraco, com a aula do assunto.',
      'evolucao': 'À esquerda: semana a semana, quantas questões fez (barra azul = estudou naquela semana) e a média. À direita: a nota em cada aula nas questões de sala.',
      'ver aluno': 'Abre a ficha do aluno: médias, preparo, dificuldades, conceitos mal entendidos, pontos fortes, evolução e o relatório completo do estudo.',
      'para o conselho de classe': 'Cruza ESFORÇO na plataforma (dedicação 40 ou mais, de 100) com DESEMPENHO (média oficial 6 ou mais; sem média, o preparo). O grupo "Se esforça, mas ainda tem dificuldade" é o que mais merece apoio. O botão imprimir gera uma folha com a lista de cada grupo.',
      'dedicacao': 'Esforço, não nota (0 a 100): dias de estudo nas últimas 4 semanas (até 12 dias = 40), horas de vídeo das aulas em trilha (até 3 h = 20), questões do estudo (até 20 = 20), Estudar com IA (até 4 = 10) e questões refeitas (até 5 = 10). Quem só assiste às aulas também ganha pontos.',
      'mandar reforco': 'Manda um aviso no celular SÓ para os alunos daquele grupo (ex.: os que estão abaixo de 50 naquele tema). A mensagem vem pronta, com a aula do assunto e um convite para fazer 2 questões em Estudar para a prova; você pode editar antes de enviar. Não muda nota, não abre tarefa obrigatória e só chega a quem ligou os avisos no celular (a tela diz em quantos celulares chegou).',
      'mandar lembrete': 'Manda um aviso no celular para os alunos que estão sem estudar há 7 dias ou mais, convidando a voltar. Você edita a mensagem antes; só chega a quem ligou os avisos.',
      'convidar a usar': 'Manda um aviso no celular para os alunos que ainda não usaram o estudo da matéria, dizendo que o estudo para a prova está pronto. Você edita antes de enviar.',
      'modo projetor': 'Troca os nomes por Aluno 1, Aluno 2… em toda a tela, para mostrar os gráficos em sala sem expor ninguém. Clique de novo para ver os nomes.',
      'retomar na proxima aula': 'Os temas em que mais alunos estão abaixo de 50 (contando só quem tem dado no tema), com ⭐ importância e se caem na próxima prova. O "erro comum" é resumido pela revisão da madrugada a partir das respostas corrigidas.',
      'preparo para a': 'O preparo de cada aluno nos assuntos da próxima prova, calculado igual ao que o aluno vê em Estudar para a prova: questões do estudo (pesam mais) e de sala. Prontos = 70+, a caminho = 50 a 69, em risco = abaixo de 50.',
      'achavam que sabiam': 'Antes de responder uma questão do estudo, o aluno marca se acha que sabe. Aqui entram os temas em que ele marcou "sei" e tirou menos de 6: confusão de conceito, ótimo para retomar em sala.',
      'quem usa × quem nao usa': 'Compara a média nas questões de SALA (que todos respondem) entre quem usa a plataforma e quem não usa. "Usa" = estudou em pelo menos 2 dias das últimas 2 semanas. Com poucos alunos é só um indício.',
      'ultimas 6 semanas': 'Linha azul: quantos alunos estudaram em cada semana. Linha verde tracejada: a média das questões do estudo na semana.',
      'aprendeu na aula, esqueceu depois': 'Tema com média 70+ nas questões de sala e abaixo de 55 no estudo feito depois: a turma entendeu na hora, mas esqueceu. Pede revisão espaçada, não uma nova explicação.',
      'vespera × espalhado': 'Como cada aluno estudou nas 2 semanas antes da última prova: espalhado (3 dias ou mais), só na véspera (últimos 2 dias) ou pouco. Estudo espalhado fixa mais.',
      'onde param de assistir': 'Em cada aula em trilha, entre os alunos que começaram: quantos terminaram e o trecho em que mais alunos pararam.',
      'dar aula': 'Escolha a disciplina e grave a aula. Durante a gravação você libera questões rápidas para a turma responder no celular.',
      'estudo dos alunos': 'O treino dos alunos fora da aula (estudo dirigido): quem está estudando, o que a turma mais erra, o banco de questões e as regras que a IA segue.',
      'questoes que a turma mais errou': 'As questões com mais erros da turma: um bom ponto para retomar em sala.',
      'pedidos pendentes': 'Alunos que pediram para entrar nas suas disciplinas e esperam você aceitar.'
    },
    'provas.html': {
      'gerar prova com ia': 'A IA monta a prova com os assuntos das suas aulas. Gráficos e cálculos são feitos por código (conferidos), e você revisa tudo antes de imprimir.',
      'entregas': 'As provas entregues pelos alunos (fotos ou arquivos) e a correção.'
    },
    'extensao.html': {
      'minha ficha de pontuacao': 'As suas atividades de extensão por grupo, com as horas aprovadas de cada uma. O curso exige 150 horas.',
      'enviar comprovante': 'Escolha o tipo da atividade e envie o certificado. Uma cópia vai também para os seus Meus certificados (para conferir), e serve no currículo e no Lattes.',
      'historico de envios': 'Tudo o que você enviou e a situação de cada um.',
      'documentos pendentes': 'Comprovantes que faltam ou precisam de correção.'
    }
  };
  (TOURS[pagina] || []).forEach(function (t) { TS.push(t); });
  var d = DICAS[pagina] || {}; Object.keys(d).forEach(function (k) { DIC.push({ k: norm(k), t: d[k] }); });
  DIC.sort(function (a, b) { return b.k.length - a.k.length; });   // a mais específica primeiro ("fora do lattes" antes de "no lattes")
})();
