/* 📅 Agenda do professor (14/12/2026): as datas da plataforma num calendário do mês, com a lista do dia ou do mês,
 * a configuração do que aparece (aqui e no Google Agenda) e a assinatura no Google Agenda (endereço secreto .ics).
 * Carregado pelo aulas.html só quando a aba abre. Nomes globais: só window.AgendaProf; classes com o prefixo agd-. */
(function () {
  var C = null, el = null, D = null, mes = null, sel = '', mesTodo = false, cfgAberta = false, ocupado = false, recado = '', tSalvar = null;
  var AC = { aberto: false, lido: null, msg: '', lendo: false }, AE = null, NT = null;   // NT: ➕ Trabalho neste dia   // AE: data do calendário sendo corrigida (administrador)   // 🏫 calendário acadêmico (só o administrador)
  var TIPOS_AC = { inicio_semestre: 'Início do semestre', fim_semestre: 'Fim do semestre', ferias: 'Férias', feriado: 'Feriado', provas: 'Provas', notas: 'Lançamento de notas', evento: 'Evento', colacao: 'Colação / formatura', matricula: 'Secretaria', reuniao: 'Reunião', outro: 'Outro' };
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  function esc(s) { return C.esc(s).replace(/'/g, '&#39;'); }
  function dois(n) { return (n < 10 ? '0' : '') + n; }
  function chaveDia(d) { return d.getFullYear() + '-' + dois(d.getMonth() + 1) + '-' + dois(d.getDate()); }
  function grupo(k) { return (D.grupos.filter(function (g) { return g.chave === k; })[0]) || { chave: k, nome: k, cor: '#6b7280' }; }
  // 🧪 reservas de laboratório: vêm num pedido à parte (outro programa), para a agenda não esperar por elas
  var LAB = [], labErro = false, velha = false, falhou = false, avisoVelha = '';
  function eventos() { return LAB.length ? D.eventos.concat(LAB).sort(function (a, b) { return a.ini - b.ini; }) : D.eventos; }
  function buscarLab() { C.api('labMinhas', {}).then(function (r) { labErro = false; LAB = r.reservas || []; if (LAB.length && D) desenhar(); }).catch(function () { labErro = true; if (D) desenhar(); }); }
  function visiveis() { var oc = D.cfg.ocultos || []; return eventos().filter(function (e) { return D.cfg.aqui[e.grupo] !== false && oc.indexOf(e.id) === -1; }); }
  function doDia(k) { var p = k.split('-'), a = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2])).getTime(), b = a + 86400000 - 1;
    return visiveis().filter(function (e) { return e.ini <= b && (e.ate || e.ini) >= a; }); }
  function estilo() {
    if (document.getElementById('agdEstilo')) return;
    var s = document.createElement('style'); s.id = 'agdEstilo';
    s.textContent = '.agd-topo{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px}.agd-topo b{font-size:18px;min-width:150px;text-align:center}' +
      '.agd-nav{min-width:40px}.agd-dir{margin-left:auto;display:flex;gap:6px}' +
      '.agd-grade{--agd-fx:18px;display:flex;flex-direction:column;gap:3px}.agd-cab,.agd-semana{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));column-gap:3px}' +
      '.agd-fx{z-index:1;cursor:pointer;margin:1px 4px;border-radius:5px;font-size:11px;line-height:16px;padding:0 6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600}' +
      '.agd-esp{display:block;flex:none}.agd-mini.agd-mac{border-left:0;border-radius:4px;padding:0 4px}.agd-dia.agd-fer{background:#fff4f0}' +
      '.agd-ev.agd-eac{background:#f8fafc}.agd-chip{display:inline-block;font-size:11px;border:1px solid #cbd5e1;border-radius:9px;padding:0 6px;margin-right:6px;color:#475569;background:#fff;vertical-align:1px}' +
      '.agd-sem{font-size:12px;color:var(--cinza,#6b7280);text-align:center;text-transform:uppercase;padding:2px 0}' +
      '.agd-dia{min-height:64px;border:1px solid #e5e7eb;border-radius:8px;padding:4px;background:#fff;cursor:pointer;text-align:left;font:inherit;color:inherit;display:flex;flex-direction:column;gap:2px;overflow:hidden}' +
      '.agd-dia:hover{border-color:#94a3b8}.agd-fora{opacity:.45}.agd-hoje .agd-n{background:#17389C;color:#fff;border-radius:10px;padding:0 6px}.agd-sel{outline:2px solid #17389C}' +
      '.agd-n{font-size:13px;font-weight:bold;align-self:flex-start}.agd-mini{font-size:11px;line-height:1.25;border-left:3px solid;padding-left:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.agd-pts{display:none;gap:3px;flex-wrap:wrap}.agd-pt{width:8px;height:8px;border-radius:50%}.agd-mais{font-size:11px;color:var(--cinza,#6b7280)}' +
      '@media (max-width:600px){.agd-grade{--agd-fx:7px}.agd-fx{font-size:0;padding:0;margin:1px 2px;line-height:5px}.agd-dia{min-height:46px}.agd-mini,.agd-mais{display:none}.agd-pts{display:flex}.agd-topo b{min-width:0;font-size:16px}}' +
      '.agd-lista{margin-top:14px}.agd-lista h3{margin:0 0 8px;font-size:16px}.agd-ev{border:1px solid #e5e7eb;border-left:5px solid;border-radius:10px;padding:8px 11px;margin:0 0 8px;background:#fff}' +
      '.agd-q{font-size:13px;color:var(--cinza,#6b7280)}.agd-tp{font-size:12px;margin-left:6px}.agd-tx{font-size:14px;margin-top:2px}.agd-bts{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}' +
      '.agd-cfg{border:1px solid #cbd5e1;border-radius:10px;padding:10px 12px;margin:0 0 12px;background:#f8fafc}.agd-cfg h3{margin:4px 0 8px;font-size:15px}' +
      '.agd-tab{width:100%;border-collapse:collapse;font-size:14px}.agd-tab td,.agd-tab th{padding:5px 4px;border-bottom:1px solid #e5e7eb;text-align:left}.agd-tab th{font-size:12px;color:var(--cinza,#6b7280)}' +
      '.agd-tab{table-layout:fixed}.agd-tab th,.agd-tab td{white-space:normal}.agd-tab td.agd-c,.agd-tab th.agd-c{text-align:center;width:72px}@media (max-width:600px){.agd-tab td.agd-c,.agd-tab th.agd-c{width:54px}.agd-tab{font-size:13px}}.agd-tab input{width:18px;height:18px}.agd-cor{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px}' +
      '.agd-url{width:100%;font-size:12px;font-family:Consolas,monospace;padding:6px;box-sizing:border-box}.agd-ok{color:#2e7d32;font-size:13px;margin-left:6px}.agd-passos{margin:6px 0;padding-left:20px;font-size:14px}';
    document.head.appendChild(s);
  }
  function quando(e) {
    var d = new Date(e.ini), t = SEM[d.getDay()] + ', ' + dois(d.getDate()) + '/' + dois(d.getMonth() + 1);
    if (e.ate) { var f = new Date(e.ate); return t + ' a ' + SEM[f.getDay()] + ', ' + dois(f.getDate()) + '/' + dois(f.getMonth() + 1); }
    return e.diaTodo ? t : t + ' · ' + dois(d.getHours()) + ':' + dois(d.getMinutes()) + (e.fim ? '–' + dois(new Date(e.fim).getHours()) + ':' + dois(new Date(e.fim).getMinutes()) : '');
  }
  function linkGoogle(e) {
    var f = function (t) { return new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z'); };
    var dd = function (t) { var x = new Date(t); return x.getFullYear() + dois(x.getMonth() + 1) + dois(x.getDate()); };
    var datas = e.diaTodo ? dd(e.ini) + '/' + dd((e.ate || e.ini) + 25 * 3600000) : f(e.ini) + '/' + f(e.fim || e.ini + 3600000);
    var det = [e.texto, e.link ? 'https://estudar-ia.github.io/' + e.link : ''].filter(Boolean).join('\n');
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(e.titulo) + '&dates=' + datas + '&details=' + encodeURIComponent(det);
  }
  function dataTxt(ms) { var x = new Date(ms); return dois(x.getDate()) + '/' + dois(x.getMonth() + 1) + '/' + x.getFullYear(); }
  function htmlCorrigir() {
    var op = function (lista, v) { return lista.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === v ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); };
    return '<div class="agd-cfg" style="margin:8px 0 0"><b>✏️ Corrigir esta data (vale para todos)</b>' +
      '<div style="display:flex;flex-direction:column;gap:6px;margin-top:6px"><input data-aed="titulo" value="' + esc(AE.titulo) + '" aria-label="Título">' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><input data-aed="inicio" value="' + esc(AE.inicio) + '" style="width:110px" aria-label="Início"> a <input data-aed="fim" value="' + esc(AE.fim) + '" placeholder="(um dia)" style="width:110px" aria-label="Fim"></div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap"><select data-aed="nivel" aria-label="Nível">' + op([['G', 'Graduação'], ['T', 'Ensino técnico'], ['todos', 'Todos']], AE.nivel) + '</select>' +
      '<select data-aed="tipo" aria-label="Tipo">' + op(Object.keys(TIPOS_AC).map(function (k) { return [k, TIPOS_AC[k]]; }), AE.tipo) + '</select></div></div>' +
      (AE.msg ? '<div class="erro">' + esc(AE.msg) + '</div>' : '') +
      '<div class="agd-bts"><button type="button" data-ag="acedsalvar"' + (ocupado ? ' disabled' : '') + '>✓ Salvar</button><button type="button" class="secundario" data-ag="acedapagar"' + (ocupado ? ' disabled' : '') + '>🗑 Apagar esta data</button><button type="button" class="secundario" data-ag="acedcancelar">Cancelar</button></div></div>';
  }
  // ficha do evento (clicar no evento): o que dá para mudar ou excluir, e onde muda o que não é daqui
  function htmlFicha(e) {
    var k = e.id.split(':')[0], dis = ocupado ? ' disabled' : '', erro = AE.msg ? '<div class="erro">' + esc(AE.msg) + '</div>' : '';
    var caixa = function (tit, corpo, bts) { return '<div class="agd-cfg" style="margin:8px 0 0"><b>' + tit + '</b>' + corpo + erro + '<div class="agd-bts">' + (bts || '') + '<button type="button" class="secundario" data-ag="acedcancelar">Fechar</button></div></div>'; };
    var nota = function (s) { return '<p style="margin:6px 0 0;font-size:14px">' + s + '</p>'; };
    if (k === 'lab') return caixa('🧪 Reserva de laboratório', nota(e.meu ? 'É a sua reserva: use <b>Abrir</b> para cancelar ou marcar outro horário. Ela também está no seu Google Agenda, pelo convite do e-mail.' : 'Reservado por <b>' + esc(e.quem) + '</b> para o projeto de que você participa. Só quem reservou pode cancelar.'));
    if (k === 'ac') return D.admin && !D.aluno ? htmlCorrigir() : caixa('🗓️ Data do calendário acadêmico', nota('Só o administrador corrige as datas do calendário. Se não quiser vê-la, use 🙈 Esconder esta data.'));
    if (D.aluno) return caixa('ℹ️ Quem muda esta data', nota(k === 'tb' ? 'O trabalho e a data de entrega são do professor da disciplina; a descrição está acima.' : k === 'pv' ? 'A prova é marcada pelo professor da disciplina.' : k === 'vs' ? 'O prazo da vista vem da prova corrigida; quem muda é o professor.' : /^pf/.test(k) ? 'Prazo do projeto final pelas normas do TCC; a defesa é a que o seu grupo marcou no formulário.' : 'Esta data vem da plataforma.'));
    if (e.edita === 'lembrete') return caixa('✏️ Mudar este lembrete', '<div style="display:flex;flex-direction:column;gap:6px;margin-top:6px"><input data-aed="titulo" value="' + esc(AE.titulo) + '" aria-label="Do que lembrar"><input type="date" data-aed="dia" value="' + esc(AE.dia) + '" style="width:170px" aria-label="Data"></div>',
      '<button type="button" data-ag="lbsalvar"' + dis + '>✓ Salvar</button><button type="button" class="secundario" data-ag="lbapagar"' + dis + '>🗑 Excluir</button>');
    if (k === 'tb') return caixa('📎 Trabalho', '<div style="display:flex;flex-direction:column;gap:6px;margin-top:6px"><label style="font-size:14px">Entrega <input type="datetime-local" data-aed="hora" value="' + esc(AE.hora) + '"></label>' +
      '<textarea data-aed="desc" rows="3" placeholder="Descrição para os alunos" aria-label="Descrição do trabalho">' + esc(AE.desc) + '</textarea></div>' +
      nota('Os alunos da disciplina veem a data e a descrição na agenda deles. Para excluir o trabalho ou mudar o título e o valor, vá em <b>Disciplinas › composição da nota</b> (ele vale nota).'),
      '<button type="button" data-ag="tbsalvar"' + dis + '>✓ Salvar</button>');
    if (k === 'pv') return caixa('📝 Prova', (e.mudaData ? '<div style="margin-top:6px"><input type="datetime-local" data-aed="hora" value="' + esc(AE.hora) + '" aria-label="Nova data e hora"></div>' : '') +
      nota((e.mudaData ? 'Aqui muda só a data e a hora; os alunos veem a nova data na hora. ' : 'A data não muda mais por aqui: a prova já começou ou já tem respostas. ') + 'Para excluir a prova ou mudar o resto (questões, duração, valor), use <b>Abrir</b>: ela abre na página de provas.'),
      e.mudaData ? '<button type="button" data-ag="pvsalvar"' + dis + '>✓ Salvar nova data</button>' : '');
    if (k === 'dr') return caixa('📋 Prazo da DIREN', nota('Vem do ofício da DIREN sobre o plano de trabalho e o relatório (e do pedido da coordenação): a plataforma atualiza quando chega o ofício do ano. Para não ver, desmarque <b>Progressão e documentos</b> em ⚙️ O que aparece.'));
    if (/^pf/.test(k)) return caixa('🎤 Prazo do projeto final', nota('Calculado pelas normas do TCC e pelo fim do semestre (calendário acadêmico): não se exclui. Para não ver, desmarque <b>Projeto final</b> em ⚙️ O que aparece.'));
    return caixa('ℹ️ Prazo da plataforma', nota('Vem de ' + esc(e.fonte || 'outra tela da plataforma') + ' e some sozinho quando a tarefa é feita. Para mudar ou excluir, ' + (e.link ? 'use <b>Abrir</b>' : 'vá à tela de origem') + '. No 🔔 Avisos você pode marcar como resolvido ou adiar.'));
  }
  function abrirFicha(id) {
    var e = eventos().filter(function (q) { return q.id === id; })[0]; if (!e) return;
    if (AE && AE.id === id) { AE = null; desenhar(); return; }
    var x = new Date(e.ini), dia = x.getFullYear() + '-' + dois(x.getMonth() + 1) + '-' + dois(x.getDate());
    AE = { id: e.id, titulo: e.titulo, inicio: dataTxt(e.ini), fim: e.ate ? dataTxt(e.ate) : '', nivel: e.nivel || 'todos', tipo: e.tipo || 'outro', desc: e.descricao || '', dia: dia, hora: dia + 'T' + dois(x.getHours()) + ':' + dois(x.getMinutes()), msg: '' };
    desenhar();
  }
  function mandar(acao, dados) {
    ocupado = true; desenhar();
    C.api(acao, dados).then(function (r) { ocupado = false; D = r; AE = null; NT = null; desenhar(); }).catch(function (e) { ocupado = false; if (AE) AE.msg = e.message; else if (NT) NT.msg = e.message; desenhar(); });
  }
  function htmlEv(e) {
    var g = grupo(e.grupo);
    var ac = /^ac:/.test(e.id);
    return '<div class="agd-ev' + (ac ? ' agd-eac' : '') + '" data-agev="' + esc(e.id) + '" style="border-left-color:' + g.cor + '"><div class="agd-q">' + (ac ? '<span class="agd-chip">🗓️ Calendário</span>' : '') + esc(quando(e)) + '<span class="agd-tp" style="color:' + g.cor + '">' + esc(g.nome) + '</span></div>' +
      '<b>' + esc(e.titulo) + '</b>' + (e.texto ? '<div class="agd-tx">' + esc(e.texto) + '</div>' : '') +
      '<div class="agd-bts">' + (e.link ? '<a class="link" href="' + esc(e.link) + '">Abrir</a>' : '') +
      (e.meu ? '' : '<a class="link" target="_blank" rel="noopener" href="' + esc(linkGoogle(e)) + '">➕ Google Agenda</a>') +
      (/^ac:/.test(e.id) ? '<button type="button" class="link" data-ag="ocultar" data-id="' + esc(e.id) + '">🙈 Esconder esta data</button>' : '') +
      '<button type="button" class="link" data-ag="evabrir" data-id="' + esc(e.id) + '">' + (D.aluno || /^lab:/.test(e.id) ? 'ℹ️ Quem muda esta data' : '✏️ Mudar ou excluir') + '</button></div>' + (AE && AE.id === e.id ? htmlFicha(e) : '') + '</div>';
  }
  // períodos (várias datas) viram uma faixa só por semana, como no Google; datas do calendário acadêmico têm fundo claro
  // (pano de fundo) e as da plataforma, listra à esquerda (as suas tarefas). Feriado pinta o dia.
  var FAIXAS = 3;   // no máximo 3 faixas por semana; o que passar aparece como data comum em cada dia
  function acad(e) { return /^ac:/.test(e.id); }
  function claro(cor) { return /^#[0-9a-f]{6}$/i.test(cor) ? cor + '26' : '#eef2f7'; }
  function htmlMini(e, k) { var c = grupo(e.grupo).cor, m = ' data-agmini="' + esc(e.id) + '|' + k + '"';
    return acad(e) ? '<span class="agd-mini agd-mac"' + m + ' style="background:' + claro(c) + ';color:' + c + '">' + esc(e.titulo) + '</span>'
      : '<span class="agd-mini"' + m + ' style="border-left-color:' + c + '">' + esc(e.titulo) + '</span>'; }
  function htmlGrade() {
    var ini = new Date(mes.getFullYear(), mes.getMonth(), 1), d = new Date(ini.getTime()); d.setDate(1 - ini.getDay());
    var hoje = chaveDia(new Date()), vis = visiveis(), h = '<div class="agd-cab">' + SEM.map(function (s) { return '<div class="agd-sem">' + s + '</div>'; }).join('') + '</div>';
    for (var w = 0; w < 6; w++) {
      if (w === 5 && d.getMonth() !== mes.getMonth()) break;   // 5 semanas bastam
      var a = d.getTime(), b = a + 7 * 86400000 - 1, dias = [];
      for (var i = 0; i < 7; i++) { dias.push(new Date(d.getTime())); d.setDate(d.getDate() + 1); }
      // faixas da semana: períodos que tocam a semana, pela ordem de início; cada um na primeira linha livre
      var lin = [], faixas = [], emFaixa = {};
      vis.filter(function (e) { return e.ate && e.ate > e.ini && e.ini <= b && e.ate >= a; }).sort(function (x, y) { return x.ini - y.ini || y.ate - x.ate; }).forEach(function (e) {
        var c0 = Math.max(0, Math.floor((Math.max(e.ini, a) - a) / 86400000 + 0.01)), c1 = Math.min(6, Math.floor((Math.min(e.ate, b) - a) / 86400000 + 0.01));
        for (var L = 0; L < FAIXAS; L++) { if (!lin[L] || lin[L] < c0) { lin[L] = c1; faixas.push({ e: e, L: L, c0: c0, c1: c1 }); emFaixa[e.id] = 1; return; } }
      });
      var nL = lin.length;
      h += '<div class="agd-semana" style="grid-template-rows:22px' + (nL ? ' repeat(' + nL + ',var(--agd-fx))' : '') + ' auto">';
      dias.forEach(function (x, i) {
        var k = chaveDia(x), evs = doDia(k), soltos = evs.filter(function (e) { return !emFaixa[e.id]; }), fora = x.getMonth() !== mes.getMonth();
        var feriado = evs.some(function (e) { return e.grupo === 'feriados'; });
        h += '<button type="button" class="agd-dia' + (fora ? ' agd-fora' : '') + (feriado ? ' agd-fer' : '') + (k === hoje ? ' agd-hoje' : '') + (k === sel ? ' agd-sel' : '') + '" style="grid-column:' + (i + 1) + ';grid-row:1 / span ' + (nL + 2) + '" data-agdia="' + k + '" aria-label="' + x.getDate() + ' de ' + MESES[x.getMonth()] + ', ' + evs.length + ' compromisso(s)">' +
          '<span class="agd-n">' + x.getDate() + '</span>' + (nL ? '<span class="agd-esp" style="height:calc(' + nL + ' * var(--agd-fx))"></span>' : '') +
          soltos.slice(0, 2).map(function (e) { return htmlMini(e, k); }).join('') +
          '<span class="agd-pts">' + soltos.slice(0, 4).map(function (e) { return '<span class="agd-pt" style="background:' + grupo(e.grupo).cor + '"></span>'; }).join('') + '</span>' +
          (soltos.length > 2 ? '<span class="agd-mais">+' + (soltos.length - 2) + '</span>' : '') + '</button>';
      });
      faixas.forEach(function (f) { var c = grupo(f.e.grupo).cor, corta0 = f.e.ini < a, corta1 = f.e.ate > b;
        h += '<span class="agd-fx' + (acad(f.e) ? '' : ' agd-fxp') + '" aria-hidden="true" data-agmini="' + esc(f.e.id) + '|' + chaveDia(dias[f.c0]) + '" style="grid-column:' + (f.c0 + 1) + ' / ' + (f.c1 + 2) + ';grid-row:' + (f.L + 2) + ';background:' + (acad(f.e) ? claro(c) : c) + ';color:' + (acad(f.e) ? c : '#fff') +
          (corta0 ? ';border-top-left-radius:0;border-bottom-left-radius:0;margin-left:0' : '') + (corta1 ? ';border-top-right-radius:0;border-bottom-right-radius:0;margin-right:0' : '') + '">' + esc(f.e.titulo) + '</span>'; });
      h += '</div>';
    }
    return '<div class="agd-grade">' + h + '</div>';
  }
  function htmlNovoTrab() {
    var L = D.trabalhos || [], p = sel.split('-'), dis = ocupado ? ' disabled' : '';
    var h = '<div class="agd-cfg" style="margin:0 0 10px"><b>📎 Entrega de trabalho em ' + Number(p[2]) + '/' + Number(p[1]) + '</b>';
    if (!L.length) return h + '<p style="margin:6px 0 0;font-size:14px">Nenhuma disciplina ativa tem item <b>Trabalho</b> na composição da nota. Crie em <b>Disciplinas › composição da nota</b> (botão + Item) e volte aqui.</p><div class="agd-bts"><button type="button" class="secundario" data-ag="ntfechar">Fechar</button></div></div>';
    var tr = L[NT.i] || L[0];
    return h + '<div style="display:flex;flex-direction:column;gap:6px;margin-top:6px"><select data-agnt="i" aria-label="Qual trabalho">' + L.map(function (x, i) { return '<option value="' + i + '"' + (i === NT.i ? ' selected' : '') + '>' + esc(x.discNome + ' · ' + x.etapa + ' · ' + x.nome + ' (' + String(x.valor).replace('.', ',') + ' pts)' + (x.entrega ? ' · já entrega ' + x.entrega.slice(8, 10) + '/' + x.entrega.slice(5, 7) : '')) + '</option>'; }).join('') + '</select>' +
      '<label style="font-size:14px">Até as <input type="time" data-agnt="hora" value="' + esc(NT.hora) + '"></label>' +
      '<textarea data-agnt="desc" rows="3" placeholder="Descrição para os alunos: o que fazer, formato, individual ou em grupo…" aria-label="Descrição do trabalho">' + esc(NT.desc) + '</textarea></div>' +
      (tr.entrega ? '<p style="margin:6px 0 0;font-size:14px">Este trabalho já tem entrega marcada; salvar muda a data.</p>' : '') +
      '<p style="margin:6px 0 0;font-size:14px">Aparece na sua agenda e na dos alunos da disciplina (com aviso no celular na véspera). Título e valor mudam em Disciplinas › composição da nota.</p>' +
      (NT.msg ? '<div class="erro">' + esc(NT.msg) + '</div>' : '') +
      '<div class="agd-bts"><button type="button" data-ag="ntsalvar"' + dis + '>✓ Salvar</button><button type="button" class="secundario" data-ag="ntfechar">Cancelar</button></div></div>';
  }
  function htmlLista() {
    var l, tit, atual = false, escondidasCal = 0;
    if (sel) { var p = sel.split('-'); l = doDia(sel); tit = Number(p[2]) + ' de ' + MESES[Number(p[1]) - 1]; }
    else { var m0 = new Date(mes.getFullYear(), mes.getMonth(), 1).getTime(), m1 = new Date(mes.getFullYear(), mes.getMonth() + 1, 1).getTime() - 1;
      var h0 = new Date(), hj = new Date(h0.getFullYear(), h0.getMonth(), h0.getDate()).getTime(), atual = hj >= m0 && hj <= m1, corta = atual && !mesTodo;
      var acaoTipos = D.aluno ? ['matricula'] : ['notas', 'fim_semestre', 'inicio_semestre', 'provas', 'reuniao'];   // o que pede ação do docente (lista combinada com o Miguel, 14/12/2026)
      l = visiveis().filter(function (e) { return e.ini <= m1 && (e.ate || e.ini) >= (corta ? hj : m0); });
      var antes = l.length; l = l.filter(function (e) { return !/^ac:/.test(e.id) || acaoTipos.indexOf(e.tipo) !== -1; }); var escondidasCal = antes - l.length; tit = corta ? 'De hoje em diante, em ' + MESES[mes.getMonth()] : 'Em ' + MESES[mes.getMonth()]; }
    var bt = sel ? ' <button type="button" class="link" data-ag="mes" style="font-size:13px">ver o mês todo</button>' + (D.aluno || !D.trabalhos ? '' : ' <button type="button" class="link" data-ag="ntabrir" style="font-size:13px">➕ Trabalho neste dia</button>')
      : atual ? ' <button type="button" class="link" data-ag="mestodo" style="font-size:13px">' + (mesTodo ? 'só de hoje em diante' : 'ver o mês todo (com o que já passou)') + '</button>' : '';
    return '<div class="agd-lista"><h3>' + esc(tit) + bt + '</h3>' + (NT && sel ? htmlNovoTrab() : '') +
      (l.length ? l.map(htmlEv).join('') : '<p class="aviso">Nada marcado' + (sel ? ' neste dia' : ' neste mês') + '.</p>') +
      (escondidasCal ? '<p class="agd-q" style="margin:4px 0 0">🗓️ Do calendário acadêmico, aqui só aparece o que pede ação ' + (D.aluno ? 'sua (matrícula, trancamento…)' : 'do docente (notas, início e fim do semestre, prova final, reuniões)') + '. As outras ' + escondidasCal + ' datas estão no quadro acima: toque no dia para ver.</p>' : '') + '</div>';
  }
  function urlAssinatura() { return C.backend + '?agenda=' + D.segredo; }
  function htmlCfg() {
    var h = '<div class="agd-cfg"><h3>O que aparece</h3><table class="agd-tab"><tr><th>Tipo</th><th class="agd-c">Aqui</th><th class="agd-c">Google Agenda</th></tr>' +
      D.grupos.map(function (g) {
        return '<tr><td><span class="agd-cor" style="background:' + g.cor + '"></span>' + esc(g.nome) + '</td>' +
          '<td class="agd-c"><input type="checkbox" data-agc="aqui|' + g.chave + '"' + (D.cfg.aqui[g.chave] ? ' checked' : '') + ' aria-label="Mostrar aqui: ' + esc(g.nome) + '"></td>' +
          '<td class="agd-c"><input type="checkbox" data-agc="google|' + g.chave + '"' + (D.cfg.google[g.chave] ? ' checked' : '') + ' aria-label="Enviar ao Google Agenda: ' + esc(g.nome) + '"></td></tr>';
      }).join('') + '</table>' + ((D.cfg.ocultos || []).length ? '<p style="margin:6px 0 0;font-size:14px">Você escondeu ' + D.cfg.ocultos.length + ' data(s) do calendário acadêmico. <button type="button" class="link" data-ag="desocultar">Mostrar todas de novo</button></p>' : '') + '<p class="aviso" style="margin:6px 0 0">Muda na hora; o Google Agenda segue a coluna dele na próxima atualização.' + (recado ? '<span class="agd-ok">' + esc(recado) + '</span>' : '') + '</p>' +
      '<h3 style="margin-top:14px">Sincronizar com o Google Agenda</h3>';
    if (!D.segredo) return h + '<p style="margin:0 0 8px;font-size:14px">As datas marcadas na coluna "No Google Agenda" aparecem sozinhas no seu Google Agenda (celular e computador). Você recebe um endereço só seu e cola uma vez no Google.</p>' +
      '<button type="button" data-ag="ligar"' + (ocupado ? ' disabled' : '') + '>🔗 Ligar a sincronização</button></div>';
    return h + '<input class="agd-url" id="agdUrl" readonly value="' + esc(urlAssinatura()) + '"><div class="agd-bts"><button type="button" class="mini" data-ag="copiar">📋 Copiar o endereço</button></div>' +
      '<ol class="agd-passos"><li>No computador, abra o <a class="link" href="https://calendar.google.com/calendar/u/0/r/settings/addbyurl" target="_blank" rel="noopener">Google Agenda → Adicionar agenda → Do URL</a>.</li>' +
      '<li>Cole o endereço e clique em <b>Adicionar agenda</b>.</li><li>A agenda <b>Aula por IA</b> aparece em "Outras agendas", também no celular. Para receber notificação, escolha nas configurações dessa agenda no Google.</li></ol>' +
      '<p class="aviso" style="margin:4px 0 8px">O Google atualiza sozinho, mas pode levar algumas horas (às vezes um dia). O endereço é só seu: quem tiver ele vê as suas datas. Se ele vazar, troque.</p>' +
      '<div class="agd-bts"><button type="button" class="mini secundario" data-ag="trocar"' + (ocupado ? ' disabled' : '') + '>Trocar o endereço</button><button type="button" class="mini secundario" data-ag="desligar"' + (ocupado ? ' disabled' : '') + '>Desligar a sincronização</button></div></div>';
  }
  function htmlAcad() {
    var h = '<div class="agd-cfg"><h3>🗓️ Calendário acadêmico <span class="agd-q">(só você envia; as datas aparecem para todos)</span></h3>';
    if (AC.lendo) return h + '<p class="carregando">' + esc(AC.msg || 'Lendo o calendário…') + '</p></div>';
    if (!AC.lido) {
      h += (D.anosAcad && D.anosAcad.length ? '<p style="margin:0 0 8px;font-size:14px">Na agenda: ' + D.anosAcad.map(function (a) { return '<b>' + a.ano + '</b> (' + a.datas + ' datas) <button type="button" class="link" data-ag="acapagar" data-ano="' + a.ano + '">tirar</button>'; }).join(' · ') + '</p>' : '<p style="margin:0 0 8px;font-size:14px">Nenhum calendário enviado ainda.</p>') +
        '<p class="aviso" style="margin:0 0 8px">Envie o PDF do calendário da instituição. A IA lê início e fim dos semestres, férias, feriados, notas, provas, eventos (SEPEX…) e secretaria; você confere antes de salvar. Os semestres da graduação também passam a valer na progressão, no projeto final e no aviso de fim do semestre.</p>' +
        '<label class="secundario" style="display:inline-block;cursor:pointer;padding:6px 12px;border:1px solid #17389C;border-radius:8px">📥 Enviar o calendário (PDF)<input type="file" id="agdArq" accept="application/pdf,image/png,image/jpeg" hidden></label>' + (AC.msg ? '<div class="erro" style="margin-top:8px">' + esc(AC.msg) + '</div>' : '') + '</div>';
      return h;
    }
    var L = AC.lido;
    h += '<p style="margin:0 0 6px;font-size:14px">Confira o que a IA leu do calendário de <b>' + esc(L.ano) + '</b>. Desmarque o que estiver errado ou sobrando e corrija títulos e datas (dd/mm/aaaa).</p>';
    if ((L.semestres || []).length) h += '<label style="display:flex;gap:8px;align-items:flex-start;margin:4px 0 6px;font-size:14px"><input type="checkbox" data-acsem="1"' + (L.trocarSem ? ' checked' : '') + '> <span>Trocar também os semestres da progressão e do projeto final' + (L.semJa ? ' <span class="agd-q">(' + esc(L.ano) + ' já tem semestres salvos; deixe desmarcado para manter)</span>' : '') + '</span></label>' +
      '<table class="agd-tab"' + (L.trocarSem ? '' : ' style="opacity:.5"') + '><tr><th>Semestre</th><th class="agd-c">Semanas</th><th>Início</th><th>Fim</th></tr>' + L.semestres.map(function (s, i) {
      return '<tr><td>' + s.semestre + 'º ' + (s.nivel === 'T' ? 'técnico' : 'graduação') + '</td><td class="agd-c"><input data-acs="' + i + '|semanas" value="' + esc(s.semanas) + '" style="width:44px"></td><td><input data-acs="' + i + '|inicio" value="' + esc(s.inicio || '') + '" style="width:100%"></td><td><input data-acs="' + i + '|fim" value="' + esc(s.fim || '') + '" style="width:100%"></td></tr>'; }).join('') + '</table>';
    h += '<div style="margin-top:8px">' + L.datas.map(function (x, i) {
      var g = grupo(x.grupo || 'academico');
      return '<div class="agd-ev" style="border-left-color:' + g.cor + ';padding:6px 9px' + (x.fora ? ';opacity:.5' : '') + '"><label style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-acx="' + i + '"' + (x.fora ? '' : ' checked') + '>' +
        '<input data-acd="' + i + '|titulo" value="' + esc(x.titulo) + '" style="flex:1;min-width:0"></label><div class="agd-bts" style="align-items:center"><span class="agd-q">' + esc(TIPOS_AC[x.tipo] || x.tipo) + (x.nivel === 'T' ? ' · técnico' : x.nivel === 'G' ? ' · graduação' : '') + '</span>' +
        '<input data-acd="' + i + '|inicio" value="' + esc(x.inicio) + '" style="width:100px"> a <input data-acd="' + i + '|fim" value="' + esc(x.fim || '') + '" placeholder="(um dia)" style="width:100px"></div></div>'; }).join('') + '</div>';
    return h + (AC.msg ? '<div class="erro">' + esc(AC.msg) + '</div>' : '') + '<div class="agd-bts"><button type="button" data-ag="acsalvar"' + (ocupado ? ' disabled' : '') + '>✓ Salvar para todos (' + L.datas.filter(function (x) { return !x.fora; }).length + ' datas)</button><button type="button" class="secundario" data-ag="accancelar">Cancelar</button></div></div>';
  }
  function grupoAcad(x) { return x.tipo === 'feriado' ? 'feriados' : x.nivel === 'T' ? 'tecnico' : x.tipo === 'matricula' ? 'secretaria' : ['evento', 'colacao', 'outro'].indexOf(x.tipo) !== -1 ? 'eventos' : 'academico'; }
  function lerArquivo(f) {
    if (f.size > 15 * 1024 * 1024) { AC.msg = 'O arquivo passa de 15 MB.'; desenhar(); return; }
    var rd = new FileReader(); rd.onload = function () {
      var tent = 0; AC.lendo = true; AC.msg = 'A IA está lendo o calendário (pode levar 1 ou 2 minutos)…'; desenhar();
      var vai = function () {
        C.api('agendaCalLer', { nome: f.name, dados: rd.result, mime: f.type || 'application/pdf' }).then(function (r) {
          AC.lendo = false; AC.msg = ''; AC.lido = r.lido; var h0 = new Date(), mes0 = new Date(h0.getFullYear(), h0.getMonth(), 1).getTime(); AC.lido.trocarSem = !AC.lido.semJa;
          AC.lido.datas.forEach(function (x) { x.grupo = grupoAcad(x); var u = (x.fim || x.inicio).split('/'), fimX = new Date(Number(u[2]), Number(u[1]) - 1, Number(u[0])).getTime();
            x.fora = x.grupo === 'secretaria' || x.grupo === 'tecnico' || fimX < mes0; }); desenhar();
        }).catch(function (e) {
          if (/Claude ainda está trabalhando/.test(e.message) && ++tent <= 6) { AC.msg = 'O Claude está lendo o calendário… (tentativa ' + tent + ' de 6, a cada minuto)'; desenhar(); setTimeout(vai, 60000); return; }
          AC.lendo = false; AC.msg = e.message; desenhar();
        });
      };
      vai();
    };
    rd.readAsDataURL(f);
  }
  function montarTela() {
    if (!el) return;
    if (!D) return;
    el.innerHTML = '<div class="caixa"><div class="agd-topo"><button type="button" class="secundario mini agd-nav" data-ag="ant" aria-label="Mês anterior">◀</button><b>' + MESES[mes.getMonth()].charAt(0).toUpperCase() + MESES[mes.getMonth()].slice(1) + ' de ' + mes.getFullYear() + '</b>' +
      '<button type="button" class="secundario mini agd-nav" data-ag="prox" aria-label="Próximo mês">▶</button><span class="agd-dir"><button type="button" class="secundario mini" data-ag="hoje">Hoje</button>' +
      (D.admin ? '<button type="button" class="secundario mini" data-ag="acad" aria-expanded="' + AC.aberto + '">🗓️ Calendário acadêmico</button>' : '') +
      '<button type="button" class="secundario mini" data-ag="cfg" aria-expanded="' + cfgAberta + '">⚙ Configurar</button></span></div>' +
      '<p style="margin:0 0 10px"><a class="link" href="laboratorio.html">🧪 Reservar laboratório</a>' + (labErro ? ' <span class="aviso">Não consegui ver as suas reservas agora.</span>' : '') + '</p>' +
      (AC.aberto && D.admin ? htmlAcad() : '') + (cfgAberta ? htmlCfg() : '') +
      ((D.anosAcad || []).some(function (a) { return a.url; }) ? '<p class="aviso" style="margin:0 0 8px">' + D.anosAcad.filter(function (a) { return a.url; }).map(function (a) { return '<a class="link" target="_blank" rel="noopener" href="' + esc(a.url) + '">📄 Calendário acadêmico ' + a.ano + '</a>'; }).join(' · ') + '</p>' : '') + htmlGrade() + htmlLista() + '</div>';
  }
  function erro(m) { el.innerHTML = '<div class="caixa"><div class="erro">' + C.esc(m) + '</div><button type="button" data-ag="recarregar">Tentar de novo</button></div>'; }
  // abertura rápida (tela-guardada.js): mostra na hora a última agenda vista neste aparelho. Dá para trocar de mês e tocar nos dias;
  // o que muda dados (ficha, configurar, trabalho, calendário acadêmico) espera a nova chegar.
  var OLHAR = ['ant', 'prox', 'hoje', 'mes', 'mestodo', 'recarregar'];
  function desenhar() {
    if (!velha) { montarTela(); return; }
    var s = [cfgAberta, AE, NT, AC.aberto]; cfgAberta = false; AE = NT = null; AC.aberto = false;
    try { montarTela(); } finally { cfgAberta = s[0]; AE = s[1]; NT = s[2]; AC.aberto = s[3]; }
    [].forEach.call(el.querySelectorAll('[data-ag]'), function (b) { if (OLHAR.indexOf(b.dataset.ag) === -1) b.disabled = true; });
    var f = document.createElement('p'); f.setAttribute('role', 'status'); f.style.cssText = 'background:#fff7dc;color:#5b4500;border:1px solid #ecd58a;border-radius:8px;padding:8px 12px;margin:0 0 10px;font-size:14px'; f.textContent = avisoVelha; el.insertBefore(f, el.firstChild);
    if (falhou) { var b = document.createElement('button'); b.type = 'button'; b.dataset.ag = 'recarregar'; b.textContent = 'Tentar de novo'; b.style.marginBottom = '10px'; el.insertBefore(b, el.children[1]); }
  }
  function carregar() {
    var T = window.TelaGuardada, tk = C.token ? C.token() : '', nome = C.acoes.abrir, acoes = C.acoes, g = T && tk ? T.ler(nome, tk) : null; velha = falhou = false;
    if (g) try { D = g.d; velha = true; avisoVelha = '⏳ Atualizando… Esta é a última agenda que você viu. Já dá para navegar; para mudar algo, espere alguns segundos.'; desenhar(); } catch (e) { velha = false; }
    if (!velha) el.innerHTML = '<div class="caixa"><p class="carregando">Juntando as datas…</p></div>';
    C.api(acoes.abrir, {}).then(function (r) {
      if (T && tk) T.guardar(nome, tk, Object.assign({}, r, { segredo: '' }));   // o endereço secreto do Google Agenda não fica guardado
      if (C.acoes !== acoes) return; velha = false; D = r; desenhar();
    }).catch(function (e) { if (C.acoes !== acoes) return; if (!velha) return erro(e.message); falhou = true; avisoVelha = '⚠️ Não deu para atualizar (' + e.message + ') Esta é a última agenda que você viu, só para leitura.'; desenhar(); });
    buscarLab();
  }
  function salvarCfg() {
    clearTimeout(tSalvar); recado = 'Salvando…'; desenhar();
    tSalvar = setTimeout(function () {
      C.api(C.acoes.salvar, { cfg: D.cfg }).then(function (r) { D.cfg = r.cfg; recado = '✓ Salvo'; desenhar(); })
        .catch(function (e) { recado = ''; desenhar(); window.alert(e.message); });
    }, 500);
  }
  function sync(acao) {
    ocupado = true; desenhar();
    C.api(C.acoes.sync, { acao: acao }).then(function (r) { ocupado = false; D.segredo = r.segredo; desenhar(); })
      .catch(function (e) { ocupado = false; desenhar(); window.alert(e.message); });
  }
  function clique(ev) {
    var mi = ev.target.closest ? ev.target.closest('[data-agmini]') : null;
    if (mi) { var pm = mi.dataset.agmini.split('|'), q0 = pm[1].split('-'); sel = pm[1]; if (Number(q0[1]) - 1 !== mes.getMonth()) mes = new Date(Number(q0[0]), Number(q0[1]) - 1, 1); AE = null; NT = null; desenhar(); return; }   // no quadro, o evento só escolhe o dia; a ficha abre pelo ✏️ Mudar ou excluir
    var sx = ev.target.closest ? ev.target.closest('[data-acsem]') : null;
    if (sx) { AC.lido.trocarSem = sx.checked; desenhar(); return; }
    var x = ev.target.closest ? ev.target.closest('[data-acx]') : null;
    if (x) { AC.lido.datas[Number(x.dataset.acx)].fora = !x.checked; desenhar(); return; }
    var c = ev.target.closest ? ev.target.closest('[data-agc]') : null;
    if (c) { var p = c.dataset.agc.split('|'); D.cfg[p[0]][p[1]] = c.checked; salvarCfg(); return; }
    var dia = ev.target.closest ? ev.target.closest('[data-agdia]') : null;
    if (dia) { var k = dia.dataset.agdia; sel = sel === k ? '' : k; NT = null; var q = k.split('-'); if (Number(q[1]) - 1 !== mes.getMonth()) mes = new Date(Number(q[0]), Number(q[1]) - 1, 1); desenhar(); return; }
    var b = ev.target.closest ? ev.target.closest('[data-ag]') : null; if (!b || b.disabled) return; var a = b.dataset.ag;
    if (a === 'ant' || a === 'prox') { mes = new Date(mes.getFullYear(), mes.getMonth() + (a === 'ant' ? -1 : 1), 1); sel = ''; desenhar(); }
    else if (a === 'hoje') { var h = new Date(); mes = new Date(h.getFullYear(), h.getMonth(), 1); sel = chaveDia(h); desenhar(); }
    else if (a === 'mes') { sel = ''; desenhar(); }
    else if (a === 'mestodo') { mesTodo = !mesTodo; desenhar(); }
    else if (a === 'cfg') { cfgAberta = !cfgAberta; recado = ''; desenhar(); }
    else if (a === 'acad') { AC.aberto = !AC.aberto; if (!AC.lendo) AC.msg = ''; desenhar(); }
    else if (a === 'evabrir') abrirFicha(b.dataset.id);
    else if (a === 'acedcancelar') { AE = null; desenhar(); }
    else if (a === 'acedsalvar' || a === 'acedapagar') {
      var apagar = a === 'acedapagar';
      if (!window.confirm(apagar ? 'Esta data é do calendário acadêmico. Excluir "' + AE.titulo + '" da agenda de todos os docentes e alunos?' : 'Esta data é do calendário acadêmico: a correção vale para a agenda de todos os docentes e alunos. Salvar?')) return;
      ocupado = true; desenhar();
      C.api('agendaCalEditar', { id: AE.id, apagar: apagar, campos: { titulo: AE.titulo, inicio: AE.inicio, fim: AE.fim, nivel: AE.nivel, tipo: AE.tipo } })
        .then(function (r) { ocupado = false; D = r; AE = null; desenhar(); }).catch(function (e) { ocupado = false; AE.msg = e.message; desenhar(); });
    }
    else if (a === 'tbsalvar') { var et = D.eventos.filter(function (q) { return q.id === AE.id; })[0]; if (et && window.confirm('Salvar a entrega de "' + et.titulo.replace(/^Entrega: /, '') + '"? Os alunos da disciplina veem a mudança.')) mandar('agendaTrabalho', { disc: et.disc, item: et.item, entrega: AE.hora, descricao: AE.desc }); }
    else if (a === 'ntabrir') { var L0 = D.trabalhos || []; NT = { i: 0, hora: '23:59', desc: L0[0] ? L0[0].descricao : '', msg: '' }; AE = null; desenhar(); }
    else if (a === 'ntfechar') { NT = null; desenhar(); }
    else if (a === 'ntsalvar') { var tz = (D.trabalhos || [])[NT.i]; if (!tz) return; if (!/^\d{2}:\d{2}$/.test(NT.hora)) { NT.msg = 'Escolha a hora.'; desenhar(); return; } mandar('agendaTrabalho', { disc: tz.disc, item: tz.item, entrega: sel + 'T' + NT.hora, descricao: NT.desc }); }
    else if (a === 'lbsalvar') mandar('agendaLembrete', { id: AE.id, campos: { texto: AE.titulo, data: AE.dia } });
    else if (a === 'lbapagar') { if (window.confirm('Excluir o lembrete "' + AE.titulo + '"?')) mandar('agendaLembrete', { id: AE.id, apagar: true }); }
    else if (a === 'pvsalvar') { var tp = new Date(AE.hora).getTime(); if (!(tp > 0)) { AE.msg = 'Escolha a data e a hora.'; desenhar(); } else if (window.confirm('Mudar a prova para ' + dataTxt(tp) + ' às ' + AE.hora.slice(11) + '? Os alunos veem a nova data.')) mandar('agendaProvaData', { id: AE.id, inicio: tp }); }
    else if (a === 'ocultar') { D.cfg.ocultos = (D.cfg.ocultos || []).concat([b.dataset.id]); salvarCfg(); }
    else if (a === 'desocultar') { D.cfg.ocultos = []; salvarCfg(); }
    else if (a === 'accancelar') { AC.lido = null; AC.msg = ''; desenhar(); }
    else if (a === 'acapagar') { var an = b.dataset.ano; if (window.confirm('Tirar da agenda de todos as datas do calendário acadêmico de ' + an + '? (Os semestres da progressão continuam.)')) { ocupado = true; C.api('agendaCalApagar', { ano: an }).then(function (r) { ocupado = false; D = r; desenhar(); }).catch(function (e) { ocupado = false; window.alert(e.message); desenhar(); }); } }
    else if (a === 'acsalvar') {
      var L = AC.lido, ds = L.datas.filter(function (q) { return !q.fora; });
      var ruim = ds.filter(function (q) { return !/^\d{2}\/\d{2}\/\d{4}$/.test(q.inicio) || (q.fim && !/^\d{2}\/\d{2}\/\d{4}$/.test(q.fim)); });
      if (ruim.length) { AC.msg = 'Data fora do formato dd/mm/aaaa em: ' + ruim.slice(0, 3).map(function (q) { return q.titulo; }).join('; '); desenhar(); return; }
      if (!window.confirm('Salvar ' + ds.length + ' datas de ' + L.ano + ' para todos? Se já havia um calendário de ' + L.ano + ', ele é trocado por este.')) return;
      ocupado = true; AC.msg = ''; desenhar();
      C.api('agendaCalSalvar', { lido: { ano: L.ano, arquivoId: L.arquivoId, semestres: L.trocarSem ? L.semestres : [], datas: ds.map(function (q) { return { titulo: q.titulo, tipo: q.tipo, inicio: q.inicio, fim: q.fim, nivel: q.nivel }; }) } })
        .then(function (r) { ocupado = false; D = r; AC.lido = null; AC.msg = ''; AC.aberto = false; desenhar(); window.alert('✓ Calendário de ' + L.ano + ' salvo: ' + ds.length + ' datas.'); })
        .catch(function (e) { ocupado = false; AC.msg = e.message; desenhar(); });
    }
    else if (a === 'recarregar') carregar();
    else if (a === 'ligar') sync('ligar');
    else if (a === 'trocar') { if (window.confirm('Trocar o endereço? O antigo para de funcionar, e você precisa colar o novo no Google Agenda (e apagar a agenda antiga de lá).')) sync('trocar'); }
    else if (a === 'desligar') { if (window.confirm('Desligar a sincronização? O Google Agenda para de receber as datas (a agenda "Aula por IA" fica vazia; apague-a lá).')) sync('desligar'); }
    else if (a === 'copiar') {
      var u = document.getElementById('agdUrl'), ok = function () { b.textContent = '✓ Copiado'; };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u.value).then(ok, function () { u.select(); }); else { u.select(); try { document.execCommand('copy'); ok(); } catch (x) {} }
    }
  }
  // campos do painel acadêmico: guardam o que foi digitado (sem redesenhar a cada tecla)
  function digitou(ev) {
    var t = ev.target, d = t.dataset || {};
    if (d.aed && AE) { AE[d.aed] = d.aed === 'desc' ? t.value : t.value.trim(); return; }
    if (d.agnt && NT) { if (d.agnt === 'i') { NT.i = Number(t.value) || 0; NT.desc = ((D.trabalhos || [])[NT.i] || {}).descricao || ''; desenhar(); } else NT[d.agnt] = t.value; return; }
    if (d.acd) { var p = d.acd.split('|'); AC.lido.datas[Number(p[0])][p[1]] = t.value.trim(); }
    else if (d.acs) { var q = d.acs.split('|'); AC.lido.semestres[Number(q[0])][q[1]] = q[1] === 'semanas' ? Number(t.value) || 0 : t.value.trim(); }
  }
  function escolheu(ev) { if (ev.target.id === 'agdArq' && ev.target.files && ev.target.files[0]) lerArquivo(ev.target.files[0]); }
  window.AgendaProf = {
    abrir: function (caixa, ctx) {
      C = ctx; C.acoes = ctx.acoes || { abrir: 'agendaAbrir', salvar: 'agendaSalvar', sync: 'agendaSync' }; estilo();
      if (el !== caixa) { el = caixa; caixa.addEventListener('click', clique); caixa.addEventListener('input', digitou); caixa.addEventListener('change', escolheu); }
      if (!mes) { var h = new Date(); mes = new Date(h.getFullYear(), h.getMonth(), 1); }
      carregar();
    }
  };
})();
