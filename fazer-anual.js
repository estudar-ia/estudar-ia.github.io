/* =====================================================================
   "📋 Fazer plano e relatório" — etapa 4 do assistente que faz pelo professor (12/12/2026).
   Só na página da Progressão, dentro da janela do 💡 Posso ajudar? (quem abre e fecha é o ajudar.js).
   Não tem caminho próprio: usa as MESMAS ações e funções da aba "Plano de trabalho / relatório" (AN, apiAn, gerarFolhaAnual…).
   Uma pergunta de cada vez. Nada é montado sem "Autorizar" e o e-mail só sai com o clique e a confirmação do professor.
   O andamento fica no servidor (progAnualGuia): dá para parar e continuar outro dia.
   Comprovante que falta: abre o "Fazer minha progressão" (o mesmo comprovante vale para os dois) e volta para cá.
   ===================================================================== */
(function () {
  var U = window.FazerProgressao.ui, el = U.el, n1 = U.n1, bol = U.bol, bt = U.bt, bts = U.bts, inp = U.inp, val = U.val, mostrar = U.mostrar;
  var E = null, caixa = null, sairGuia = null, visto = null;
  var espera = '', erroG = '', recado = '', editar = '', lista = false, outroAno = false, montando = null, montado = null, confere = null, parar = false;
  var PASSOS = [['relatorio', 'Relatório'], ['plano', 'Plano'], ['textos', 'Textos'], ['pecas', 'Documentos'], ['envio', 'Envio']];

  function passo() { return E && AN && E.ano === AN.ano && E.passo || 'ano'; }
  function ok(k) { return !!(E.ok || {})[k]; }
  function erroDe(e) { var m = e && e.message || String(e); return /Failed to fetch|NetworkError|Load failed/i.test(m) ? 'Sem internet agora. O que já foi feito está guardado; tente de novo.' : /OCUPADO/.test(m) ? 'O sistema está ocupado. Tente de novo em um minuto.' : m; }
  function falha(e) { espera = ''; erroG = erroDe(e); desenhar(); if (window.PossoAjudar) window.PossoAjudar.anotar('anual', 'erro', passo(), erroG); }
  // guarda o passo e as respostas; se a internet falhar, a resposta vale nesta tela e só não fica para outro dia
  function guardar(d) {
    if (d.passo) E.passo = d.passo; if (d.tx !== undefined) E.tx = d.tx; E.ok = E.ok || {}; E.nao = E.nao || {};
    Object.keys(d.ok || {}).forEach(function (k) { if (d.ok[k]) E.ok[k] = 1; else delete E.ok[k]; }); Object.keys(d.nao || {}).forEach(function (k) { E.nao[k] = 1; });
    return api('progAnualGuia', { ano: AN.ano, estado: d }).catch(function () {});
  }
  function anota(t) { if (window.PossoAjudar && !(R && R.simulando)) window.PossoAjudar.feito('anual', t, null, 'progressao.html'); }   // lista ✓ Feito
  function ir(p, msg) { recado = msg || ''; erroG = ''; editar = ''; lista = false; if (p !== 'pecas') { montado = null; confere = null; } guardar({ passo: p }); desenhar(); }
  function pagina(x) { AN = x; if (ABA === 'ppa') desenharAnual(); return x; }   // a página ao lado mostra a mudança
  // faz uma ação da página (sem repetir sozinho: acrescentar duas vezes duplicaria)
  function faz(txt, acao, d, depois) {
    espera = txt; erroG = ''; recado = ''; desenhar();
    return (typeof acao === 'function' ? acao() : apiAn(acao, Object.assign({ ano: AN.ano }, d || {}))).then(function (x) { if (x && x.ano && x.ra) pagina(x); espera = ''; if (depois) depois(x); desenhar(); }).catch(falha);
  }

  // ---------- contas ----------
  function incluidos(a) { return a.ra.itens.filter(function (i) { return i.incluido; }); }
  function semAno(a, nao) { return a.ra.itens.filter(function (i) { return i.noAno === 'sem' && !i.incluido && !(nao || {})[i.id]; }); }
  function doPlano(q) { return AN.ppa.itens.filter(function (i) { return q === 'outras' ? i.aba !== 'doc' : i.aba === 'doc' && String(i.dados.semestre) === AN.anoPlano + '.' + q.slice(1); }); }
  // muda quando muda o que entra nos textos: serve para avisar que os textos ficaram velhos
  function assinar(a) { return [incluidos(a).length, num(a.ra.resumo.total), a.ppa.itens.length, num(a.ppa.resumo.total)].join('|'); }
  // a próxima pergunta de cada passo (uma por vez)
  function pergunta(p, a, e) {
    var o = e.ok || {}, t = a.textos;
    if (p === 'relatorio') { var s = semAno(a, e.nao); if (s.length) return s.some(function (i) { return i.arquivoId; }) && !o.lidos ? 'lerano' : 'semano'; return incluidos(a).some(function (i) { return i.aba === 'doc'; }) && !discAnexado(a) && !o.disc ? 'disc' : 'conferir'; }
    if (p === 'plano') { if (a.ppa.confirmado) return 'pronto'; if (!a.ppa.itens.length && !a.ppa.sugerido) return 'montar'; return !o.s1 ? 's1' : !o.s2 ? 's2' : !o.outras ? 'outras' : 'falta'; }
    if (p === 'textos') { if (!(t.planoAnterior || []).some(Boolean) && !o.ant) return 'anterior'; if (!t.ra && !o.auto) return 'escrever'; return e.tx && e.tx !== assinar(a) ? 'velhos' : 'conferir'; }
    return '';
  }

  // ---------- telas ----------
  function pilulas() {
    var i = PASSOS.map(function (p) { return p[0]; }).indexOf(passo()), fim = passo() === 'fim';
    return '<div class="aj-passos">' + PASSOS.map(function (p, j) { var f = fim || j < i; return '<span class="' + (j === i ? 'aj-ativo' : f ? 'aj-ok' : '') + '" data-g="ir" data-gk="' + p[0] + '" role="button" tabindex="0" style="cursor:pointer">' + (f ? '✓ ' : '') + p[1] + '</span>'; }).join('') + '</div>';
  }
  function htmlAno() {
    var a = new Date().getFullYear();
    if (outroAno) return bol('<b>De que ano é o relatório?</b> O plano sai para o ano seguinte.') + '<div class="aj-ops">' + [a - 2, a - 1, a].map(function (x) { return bt('ano', String(x), 'aj-b2', x); }).join('') + '</div>';
    return bol('<b>Vou montar com você o relatório e o plano de trabalho que a DIREN pede todo ano.</b> Uso os comprovantes que você já enviou, pergunto o que faltar e só monto depois que você autorizar.') +
      bol('É o <b>relatório de ' + AN.ano + '</b> e o <b>plano de ' + AN.anoPlano + '</b>. Está certo?') + bts(bt('anosim', 'Sim, está certo'), bt('anooutro', 'É de outro ano', 'aj-b2'));
  }
  function linhaItem(it) { return '<div style="margin-top:3px">' + descItem(it) + ' <b>' + num(it.pts) + ' pts</b></div>'; }
  function placar(rs) { return '<b>' + num(rs.total) + ' pontos</b>' + (rs.total >= AN.minimo ? ' (o mínimo é ' + AN.minimo + ').' : ', abaixo do mínimo de ' + AN.minimo + '.'); }
  function anexar(t, g, tipos, c) { return '<label class="' + (c || 'aj-b1') + '">' + t + '<input type="file" data-garq="' + g + '" accept="' + tipos + '" style="display:none"></label>'; }
  function htmlRelatorio() {
    var q = pergunta('relatorio', AN, E), s = semAno(AN, E.nao), inc = incluidos(AN);
    if (q === 'lerano') { var c = s.filter(function (i) { return i.arquivoId; }).length; return bol('<b>' + n1(c, 'comprovante está', 'comprovantes estão') + ' sem data</b>, e não sei se ' + (c === 1 ? 'é' : 'são') + ' de ' + AN.ano + '. Posso abrir ' + (c === 1 ? 'o arquivo' : 'os arquivos') + ' e procurar?<br><span class="aj-cinza">Uns 10 segundos cada.</span>') + bts(bt('lerano', 'Pode procurar'), bt('lidos', 'Eu respondo', 'aj-b2')); }
    if (q === 'semano') {
      var it = s[0], cabe = '<span class="aj-cinza">' + (s.length === 1 ? 'Último item sem data' : s.length + ' itens sem data') + '</span><br>' + descItem(it) + (it.arquivoNome ? ' <span class="aj-cinza">(' + esc(it.arquivoNome) + ')</span>' : '');
      if (it.aba === 'doc' || it.origem === 'plataforma') return bol(cabe + '<br><b>É de ' + AN.ano + '?</b>') + bts(bt('entra', 'Sim, entra', '', it.id), bt('naoentra', 'Não', 'aj-b2', it.id));
      return bol(cabe + '<br><b>De que ano é?</b>') + inp('gaAno', 'Ano', '', String(AN.ano), ' inputmode="numeric" maxlength="4"') + bts(bt('informarano', 'Informar', '', it.id), bt('naoentra', 'Deixar de fora', 'aj-b2', it.id));
    }
    if (q === 'disc') return bol('<b>Você tem o relatório de turmas só de ' + AN.ano + '?</b> Gere no Portal do Professor, em PDF.<br><span class="aj-cinza">Sem ele, uso o relatório que você já enviou e corto as páginas dos outros anos.</span>') + bts(anexar('📎 Enviar o PDF', 'disc', 'application/pdf'), bt('okdisc', 'Não tenho', 'aj-b2'));
    if (!inc.length) return bol('<b>Ainda não encontrei nada de ' + AN.ano + '.</b> Envie os comprovantes: certificados, portarias, declarações e o relatório de turmas.') + bts(bt('comprovantes', '📎 Enviar comprovantes'), AN.ra.itens.length ? bt('lista', 'Escolher da lista', 'aj-b2') : '') + (lista ? htmlLista() : '');
    var l = {}; inc.forEach(function (i) { l[i.linha] = (l[i.linha] || 0) + 1; });
    return bol('<b>O relatório de ' + AN.ano + ' tem ' + n1(inc.length, 'item', 'itens') + ':</b><table class="aj-tab">' + Object.keys(l).sort(function (a, b) { return a - b; }).map(function (k) { return '<tr><td>' + esc(AN.linhasFolha[k][1]) + '</td><td style="text-align:right"><b>' + l[k] + '</b></td></tr>'; }).join('') + '</table>' + placar(AN.ra.resumo) +
      (inc.some(function (i) { return i.aba === 'doc'; }) ? '' : '<br>⚠ Não encontrei nenhuma disciplina de ' + AN.ano + '.') + (AN.ra.resumo.total < AN.minimo ? '<br><span class="aj-cinza">Se não houver mais nada a incluir, justifico nas observações.</span>' : '') + '<br><b>Está certo, ou falta algum comprovante?</b>') +
      bts(bt('ir', 'Está certo', '', 'plano'), bt('comprovantes', '📎 Falta, vou enviar', 'aj-b2'), bt('lista', lista ? 'Esconder a lista' : 'Ver e escolher', 'aj-b2')) + (lista ? htmlLista() : '');
  }
  function htmlLista() { return '<div class="aj-cinza">Desmarque o que não deve entrar.</div>' + AN.ra.itens.map(function (i) { return '<label style="display:flex;gap:8px;padding:6px 0;font-size:14px;align-items:flex-start;border-top:1px solid #e5e7eb"><input type="checkbox" data-gainc="' + esc(i.id) + '"' + (i.incluido ? ' checked' : '') + ' style="width:18px;height:18px;flex:none;margin-top:2px"><span>' + descItem(i) + ' <b>' + num(i.pts) + ' pts</b>' + (i.noAno === 'sem' ? ' <span class="aj-cinza">sem data</span>' : '') + '</span></label>'; }).join(''); }

  function htmlPlano() {
    var q = editar || pergunta('plano', AN, E), ap = AN.anoPlano, rs = AN.ppa.resumo;
    if (q === 'montar') return bol('<b>Posso montar o plano de ' + ap + '?</b> Uso as disciplinas que você cadastrou para ' + ap + ' (o semestre que faltar sai igual ao de ' + AN.ano + ') e o que continua: orientações, NDE, comissões e projetos. Depois você confere.') + bts(bt('sugerir', '✓ Pode montar'));
    if (q === 'pronto') return bol('<b>✓ Você confirmou o plano de ' + ap + '.</b> São ' + n1(AN.ppa.itens.length, 'atividade', 'atividades') + ' e ' + placar(rs)) + bts(bt('ir', 'Continuar', '', 'textos'), bt('rever', 'Rever o plano', 'aj-b2'));
    if (q === 'falta') return bol('<b>O plano tem ' + n1(AN.ppa.itens.length, 'atividade', 'atividades') + '</b> e ' + placar(rs) + '<br><b>Falta alguma coisa que você pretende fazer em ' + ap + '?</b> Orientação, projeto, publicação, banca, evento…') + bts(bt('mais', '+ Acrescentar', rs.total >= AN.minimo ? 'aj-b2' : 'aj-b1', 'outra'), bt('confirmar', 'Não falta nada', rs.total >= AN.minimo ? 'aj-b1' : 'aj-b2'));
    if (q === 'outra') {
      var c = AN.catalogo, op = Object.keys(c.orient).map(function (t) { return ['ori_' + t, 'Orientação: ' + c.orient[t][0]]; }).concat(Object.keys(c.cargos).map(function (k) { return [k, 'Cargo: ' + c.cargos[k][0]]; }), Object.keys(c.itens).map(function (k) { return [k, c.itens[k][1]]; }));
      return bol('<b>O que você pretende fazer?</b>') + '<div class="aj-campo"><label for="gaTipo">Tipo</label><select id="gaTipo" style="max-width:100%">' + op.map(function (o) { return '<option value="' + esc(o[0]) + '">' + esc(o[1]) + '</option>'; }).join('') + '</select></div>' + inp('gaDesc', 'Descrição', '', 'aluno, projeto, revista, evento…') + inp('gaQtd', 'Quantidade', '1', '', ' inputmode="numeric"') + bts(bt('salvaoutra', 'Acrescentar'), bt('cancelar', 'Cancelar', 'aj-b2'));
    }
    if (/^disc/.test(q)) return bol('<b>Nova disciplina em ' + ap + '.' + q.slice(5) + '</b>') + inp('gaDisc', 'Disciplina', '', '') + inp('gaCh', 'Horas-aula por semana', '', '4', ' inputmode="decimal"') + inp('gaAl', 'Alunos previstos', '', '10', ' inputmode="numeric"') + bts(bt('salvadisc', 'Acrescentar', '', q.slice(5)), bt('cancelar', 'Cancelar', 'aj-b2'));
    if (/^ed_/.test(q)) {
      var b = q.slice(3);
      return bol('<b>Corrija o que precisar.</b>') + doPlano(b).map(function (i) { var d = i.dados; return '<div class="aj-av" data-gaed="' + esc(i.id) + '">' + (b === 'outras' ? linhaItem(i) : '<div class="aj-campo"><label>Disciplina</label><input data-c="disciplina" value="' + esc(d.disciplina) + '"></div><div style="display:flex;gap:8px"><div class="aj-campo" style="flex:1"><label>h-a por semana</label><input data-c="ch" inputmode="decimal" value="' + esc(d.ch) + '" style="width:100%"></div><div class="aj-campo" style="flex:1"><label>Alunos</label><input data-c="alunos" inputmode="numeric" value="' + esc(d.alunos) + '" style="width:100%"></div></div>') + bts(bt('tirar', 'Tirar do plano', 'aj-b2', i.id)) + '</div>'; }).join('') + bts(b === 'outras' ? '' : bt('salvaed', 'Salvar', '', b), bt('cancelar', b === 'outras' ? 'Pronto' : 'Cancelar', b === 'outras' ? 'aj-b1' : 'aj-b2'));
    }
    var l = doPlano(q), sem = l.filter(function (i) { return i.aba === 'doc' && !(Number(i.dados.alunos) > 0 && Number(i.dados.ch) > 0); }), nome = q === 'outras' ? 'As outras atividades de ' + ap : 'Disciplinas de ' + ap + '.' + q.slice(1);
    return bol('<b>' + nome + (l.length ? ':' : ': nenhuma.') + '</b>' + l.map(linhaItem).join('') + (sem.length ? '<div style="margin-top:6px">⚠ ' + (sem.length === 1 ? 'Falta o número de alunos ou de horas em 1 disciplina' : 'Falta o número de alunos ou de horas em ' + sem.length + ' disciplinas') + ': sem isso a planilha não dá os pontos.</div>' : '') + '<div style="margin-top:6px"><b>Está certo?</b></div>') +
      bts(bt('okbloco', l.length ? 'Está certo' : 'Está certo, nenhuma', sem.length ? 'aj-b2' : 'aj-b1', q), l.length ? bt('editar', 'Corrigir', sem.length ? 'aj-b1' : 'aj-b2', 'ed_' + q) : '', q === 'outras' ? '' : bt('mais', '+ Disciplina', 'aj-b2', 'disc_' + q.slice(1)));
  }

  function textos() { var t = AN.textos; return { planoAnterior: t.planoAnterior || [], textosRa: t.ra || t.raAuto, textosPpa: t.ppa || t.ppaAuto, obsRa: t.obsRa, obsPpa: t.obsPpa }; }
  function htmlTextos() {
    var q = editar || pergunta('textos', AN, E), t = textos(), quebra = function (x) { return esc(x).replace(/\n/g, '<br>'); };
    if (q === 'anterior') return bol('<b>Você tem a folha de rosto do plano de ' + AN.ano + '?</b> É o Word que você já entregou à DIREN. Com ela, comparo o que você previu com o que fez.') + bts(anexar('📎 Enviar o Word', 'anterior', '.docx'), bt('okant', 'Não tenho', 'aj-b2'));
    if (q === 'escrever' || q === 'velhos') return bol(q === 'velhos' ? '<b>Você mudou o relatório ou o plano depois que os textos foram escritos.</b> Posso escrever de novo?<br><span class="aj-cinza">As suas correções nos textos serão trocadas.</span>' : '<b>Posso escrever os textos das duas folhas de rosto?</b> Uso só o que está no relatório e no plano. Depois você confere e corrige.<br><span class="aj-cinza">Leva cerca de 1 minuto.</span>') +
      bts(bt('escrever', '✓ Pode escrever'), bt(q === 'velhos' ? 'manter' : 'autom', q === 'velhos' ? 'Manter como está' : 'Usar só a lista dos itens', 'aj-b2'));
    var lin = AN.linhasFolha.map(function (l, i) { return { i: i, nome: l[1], a: t.planoAnterior[i] || '', r: t.textosRa[i] || '', p: t.textosPpa[i] || '' }; }).filter(function (l) { return l.a || l.r || l.p; });
    if (q === 'edtx') { var ta = function (id, rot, v) { return '<div class="aj-campo"><label for="' + id + '">' + rot + '</label><textarea id="' + id + '" rows="' + Math.min(7, Math.max(2, String(v || '').split('\n').length + 1)) + '">' + esc(v || '') + '</textarea></div>'; };
      return bol('<b>Corrija o que precisar.</b>') + lin.map(function (l) { return '<div class="aj-av"><b>' + esc(l.nome) + '</b>' + (l.a ? '<div class="aj-cinza">Previsto: ' + quebra(l.a) + '</div>' : '') + ta('gaR' + l.i, 'Realizado em ' + AN.ano, l.r) + ta('gaP' + l.i, 'Plano de ' + AN.anoPlano, l.p) + '</div>'; }).join('') + ta('gaObsR', 'Observações do relatório', t.obsRa) + ta('gaObsP', 'Observações do plano', t.obsPpa) + bts(bt('salvatx', 'Salvar'), bt('cancelar', 'Cancelar', 'aj-b2')); }
    return bol('<b>Confira os textos das folhas de rosto.</b>' + (AN.textos.ra ? ' Quem escreveu foi a IA.' : '')) + lin.map(function (l) { return '<div class="aj-av"><b>' + esc(l.nome) + '</b>' + (l.a ? '<div class="aj-cinza">Previsto: ' + quebra(l.a) + '</div>' : '') + (l.r ? '<div style="margin-top:4px"><span class="aj-cinza">' + AN.ano + ':</span> ' + quebra(l.r) + '</div>' : '') + (l.p ? '<div style="margin-top:4px"><span class="aj-cinza">' + AN.anoPlano + ':</span> ' + quebra(l.p) + '</div>' : '') + '</div>'; }).join('') +
      (t.obsRa || t.obsPpa ? '<div class="aj-av"><b>Observações</b>' + (t.obsRa ? '<div style="margin-top:4px"><span class="aj-cinza">Relatório:</span> ' + quebra(t.obsRa) + '</div>' : '') + (t.obsPpa ? '<div style="margin-top:4px"><span class="aj-cinza">Plano:</span> ' + quebra(t.obsPpa) + '</div>' : '') + '</div>' : '') +
      bts(bt('ir', 'Está certo', '', 'pecas'), bt('editar', 'Corrigir', 'aj-b2', 'edtx'), bt('escrever', AN.textos.ra ? 'Escrever de novo' : 'Escrever com a IA', 'aj-b2'));
  }

  var PECAS = [['folhaRa', /^Folha de Rosto-Relat/], ['radRa', /^RAD relat/], ['comp', /^Comprovantes relat/], ['folhaPpa', /^Folha de Rosto-PPA/], ['radPpa', /^RAD Plano/]];
  function nomePeca(k) { return { folhaRa: 'Folha de rosto do relatório ' + AN.ano, radRa: 'RAD do relatório ' + AN.ano, comp: 'PDF dos comprovantes', folhaPpa: 'Folha de rosto do plano ' + AN.anoPlano, radPpa: 'RAD do plano ' + AN.anoPlano }[k]; }
  function arquivo(re) { return AN.arquivos.filter(function (a) { return re.test(a.nome); })[0]; }
  function temComp() { return incluidos(AN).some(function (i) { return i.arquivoId; }); }
  function emailOk(t) { return /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(String(t || '').trim()); }
  function htmlPecas() {
    if (montando) return bol('<b>' + montando.txt + '</b><div style="height:8px;background:#e5e7eb;border-radius:9px;margin:8px 0;overflow:hidden"><i style="display:block;height:100%;width:' + Math.round(montando.i / montando.n * 100) + '%;background:#17389C"></i></div><span class="aj-cinza">' + (parar ? 'Parando depois deste…' : 'Deixe esta aba aberta.') + '</span>') + (parar ? '' : bts(bt('parar', '⏸ Parar', 'aj-b2')));
    if (montado) return htmlMontado();
    if (!AN.ppa.confirmado) return bol('<b>Falta confirmar o plano de ' + AN.anoPlano + '.</b>') + bts(bt('ir', 'Ver o plano', '', 'plano'));
    if (!emailOk(AN.email.para)) return bol('<b>Qual é o e-mail da sua chefia imediata?</b> É para onde vão os documentos no fim. Nada é enviado agora.') + inp('gaPara', 'E-mail da chefia', AN.email.para, 'nome@cefet-rj.br', ' type="email"') + bts(bt('para', 'Salvar'));
    return (pergunta('textos', AN, E) === 'velhos' ? '<div class="aj-teste">Você mudou o relatório ou o plano depois que os textos foram escritos. ' + bt('ir', 'Ver os textos', 'aj-lk', 'textos') + '</div>' : '') + bol('<b>Posso montar os documentos?</b><br><span class="aj-cinza">Tudo fica na pasta ' + AN.ano + ' do seu plano e relatório, no Drive.</span>') + '<div>' + PECAS.map(function (p) { var a = arquivo(p[1]), off = p[0] === 'comp' && !temComp(); return '<label style="display:flex;gap:8px;padding:6px 0;font-size:14.5px;align-items:flex-start"><input type="checkbox" data-gpeca="' + p[0] + '"' + (off ? ' disabled' : ' checked') + ' style="width:18px;height:18px;flex:none;margin-top:2px"><span>' + nomePeca(p[0]) + (off ? ' <span class="aj-cinza">nenhum comprovante no relatório</span>' : a ? ' <span class="aj-cinza">já existe (' + esc(a.em) + '); será trocado</span>' : '') + '</span></label>'; }).join('') + '</div>' +
      bts(bt('montar', '✓ Autorizar e montar'), PECAS.every(function (p) { return arquivo(p[1]); }) ? bt('ir', 'Já montei', 'aj-b2', 'envio') : '');
  }
  function htmlMontado() {
    var bons = montado.filter(function (x) { return !x.erro; }), h = bol('<b>' + (bons.length === montado.length ? '✓ Documentos montados.' : 'Montei ' + bons.length + ' de ' + montado.length + '.') + '</b>' + montado.map(function (x) { return '<div>' + (x.erro ? '✗ ' : '✓ ') + x.nome + (x.erro ? ': <span class="aj-erro">' + esc(x.erro) + '</span>' : x.aviso ? ' <span class="aj-cinza">' + esc(x.aviso) + '</span>' : '') + '</div>'; }).join('') + '<a href="' + esc(AN.pasta) + '" target="_blank" rel="noopener">Abrir a pasta</a>');
    if (confere === 'indo') return h + bol('Estou conferindo como um coordenador rigoroso: as regras da DIREN, as planilhas, as folhas e cada comprovante. Leva de 1 a 3 minutos. Deixe esta aba aberta.');
    if (confere) {
      var g = (confere.checagens || []).filter(function (c) { return !c.ok && c.grave; }), l = (confere.linhas || []).filter(function (x) { return x.situacao && x.situacao !== 'ok'; }), n = g.length + l.length;
      return h + bol('<b>' + (n ? 'A conferência encontrou ' + n1(n, 'ponto', 'pontos') + ' para você olhar:' : '✓ A conferência não encontrou problema grave.') + '</b>' + (n ? '<ul class="aj-ol" style="list-style:disc">' + g.map(function (c) { return '<li>' + esc(c.txt) + '</li>'; }).join('') + l.map(function (x) { return '<li>' + esc(x.desc) + ': ' + esc(x.obs) + '</li>'; }).join('') + '</ul>' : '') + (confere.semIA ? '<br>' + esc(confere.semIA) : '') + '<br><span class="aj-cinza">O relatório completo está na página, no quadro ✅ Conferir.</span>') +
        bts(bt('ir', 'Ir para o envio', n ? 'aj-b2' : 'aj-b1', 'envio'), bt('refazer', 'Montar de novo', 'aj-b2'));
    }
    return h + bol('<b>Posso conferir tudo antes de ir para a chefia?</b>') + bts(bt('conferir', '✅ Conferir'), bt('ir', 'Pular', 'aj-b2', 'envio'), bt('refazer', 'Montar de novo', 'aj-b2'));
  }
  function anexosEmail() { return AN.arquivos.filter(function (a) { return !/^(Comprovante de disciplinas|Conferência)/.test(a.nome); }); }
  function htmlEnvio() {
    var falta = PECAS.filter(function (p) { return !arquivo(p[1]) && (p[0] !== 'comp' || temComp()); }), e = AN.email, env = AN.envios || [];
    if (!anexosEmail().length) return bol('Os documentos ainda não foram montados.') + bts(bt('ir', 'Montar os documentos', '', 'pecas'));
    if (env.length && editar !== 'reenviar') return bol('<b>✓ Enviado à chefia em ' + esc(env[env.length - 1]) + '.</b><br><b>Quando a chefia responder:</b><ol class="aj-ol"><li>Assine no gov.br (SouGov) ou com certificado digital as duas folhas de rosto e as duas RADs, em PDF. A chefia valida (assina) todos.</li><li>Envie tudo pelo <a href="' + esc((AN.envioDiren && AN.envioDiren.forms) || AN.formulario) + '" target="_blank" rel="noopener">formulário da DIREN</a>, entrando com a sua conta Microsoft institucional' + (AN.envioDiren ? ', até ' + esc(AN.envioDiren.prazo) : '') + '. O passo a passo completo está no fim da aba Plano de trabalho / relatório.</li></ol>') + bts(bt('concluir', '✓ Concluir'), bt('editar', 'Enviar de novo', 'aj-b2', 'reenviar'));
    return bol('<b>O e-mail para a chefia está pronto.</b> Confira e envie. Você recebe uma cópia.') + (falta.length ? '<div class="aj-teste">Ainda falta montar: ' + falta.map(function (p) { return nomePeca(p[0]); }).join(', ') + '.</div>' : '') +
      inp('gaPara', 'Para', e.para, '', ' type="email"') + inp('gaAss', 'Assunto', e.assunto) + '<div class="aj-campo"><label for="gaCorpo">Texto</label><textarea id="gaCorpo" rows="9">' + esc(e.corpo) + '</textarea></div><div class="aj-cinza">Anexos: ' + anexosEmail().map(function (a) { return esc(a.nome); }).join(' · ') + '</div>' +
      (R && R.simulando ? '<div class="aj-teste">Na simulação eu não envio e-mail.</div>' + bts(bt('concluir', '✓ Concluir')) : bts(bt('enviar', '✉ Enviar à chefia', falta.length ? 'aj-b2' : 'aj-b1'), env.length ? bt('cancelar', 'Cancelar', 'aj-b2') : bt('concluir', 'Vou enviar eu mesmo', 'aj-b2')));
  }
  function htmlFim() { return bol('<b>🎉 Relatório de ' + AN.ano + ' e plano de ' + AN.anoPlano + ' prontos.</b> ' + ((AN.envios || []).length ? 'Depois da resposta da chefia, assine e envie pelo formulário da DIREN.' : 'Falta enviar à chefia, assinar e mandar pelo formulário da DIREN.') + '<br><a href="' + esc(AN.pasta) + '" target="_blank" rel="noopener">Abrir a pasta</a> · <a href="' + esc(AN.formulario) + '" target="_blank" rel="noopener">Página da DIREN</a>') + bts(bt('ir', 'Voltar aos documentos', 'aj-b2', 'pecas'), bt('anooutro', 'Fazer de outro ano', 'aj-b2')); }

  function desenhar() {
    if (!caixa) return; var tela = passo() + editar, y = caixa.scrollTop, mesma = caixa.dataset.gtela === tela, h = '<button type="button" class="aj-lk aj-volta" data-g="sair">← voltar à conversa</button>';
    if (!E || !AN) h += '<p class="aj-pensando">' + (erroG ? '' : 'Juntando o que você já tem do ano…') + '</p>' + (erroG ? '<div class="aj-erro">' + esc(erroG) + '</div>' + bts(bt('tentar', 'Tentar de novo')) : '');
    else h += (R && R.simulando ? '<div class="aj-teste">🧪 Simulação: ' + esc(R.simulando) + '. Nada vai para o seu relatório.</div>' : '') + (outroAno || passo() === 'ano' ? '' : pilulas()) + (recado ? bol(recado) : '') +
      (outroAno ? htmlAno() : { ano: htmlAno, relatorio: htmlRelatorio, plano: htmlPlano, textos: htmlTextos, pecas: htmlPecas, envio: htmlEnvio, fim: htmlFim }[passo()]()) + '<div class="aj-erro" id="gaErro">' + esc(erroG) + '</div>' + (espera ? '<p class="aj-pensando">' + esc(espera) + '</p>' : '');
    visto = AN; caixa.innerHTML = h; caixa.dataset.gtela = tela; caixa.scrollTop = mesma ? y : 0;
    if (erroG && el('gaErro') && el('gaErro').scrollIntoView) el('gaErro').scrollIntoView({ block: 'nearest' });
    if (espera) { caixa.querySelectorAll('button,input,select,textarea').forEach(function (b) { if (b.dataset.g !== 'sair') b.disabled = true; }); caixa.querySelectorAll('label.aj-b1,label.aj-b2').forEach(function (b) { b.style.opacity = '.5'; b.style.pointerEvents = 'none'; }); caixa.querySelector('.aj-pensando').scrollIntoView({ block: 'nearest' }); }
    caixa.querySelectorAll('[data-garq]').forEach(function (i) { i.addEventListener('change', function () { var f = i.files[0]; if (f) (i.dataset.garq === 'disc' ? enviarDisc : enviarAnterior)(f); }); });
    caixa.querySelectorAll('[data-gainc]').forEach(function (c) { c.addEventListener('change', function () { faz('Guardando…', 'progAnualIncluir', { id: c.dataset.gainc, incluir: c.checked }); }); });
  }

  // ---------- ações ----------
  function enviarDisc(f) {
    if (!/pdf/i.test(f.type || f.name)) return falha(new Error('Envie um PDF.'));
    faz('Guardando na pasta de ' + AN.ano + '…', function () { return lerArquivo(f).then(function (b) { return apiAn('progAnualSalvarArq', { ano: AN.ano, nome: 'Comprovante de disciplinas ' + AN.ano + '.pdf', dados: b, mime: 'application/pdf' }); }); });
  }
  function enviarAnterior(f) {
    faz('Lendo a folha do plano anterior…', function () {
      return lerPlanoAnterior(f).catch(function () { return []; }).then(function (a) { if (!a.some(Boolean)) throw new Error('Não encontrei os textos nesse arquivo. Envie a folha de rosto do plano em Word (.docx), a mesma que você entregou.'); return apiAn('progAnualSalvar', { ano: AN.ano, dados: { planoAnterior: a } }); });
    }, null, function () { recado = '✓ Li o que você previu para ' + AN.ano + '.'; });
  }
  function numero(t) { t = String(t || '').trim().replace(',', '.'); return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN; }
  function salvarBloco() {
    var muda = [], ruim = false;
    caixa.querySelectorAll('[data-gaed]').forEach(function (x) {
      var it = AN.ppa.itens.filter(function (i) { return i.id === x.dataset.gaed; })[0], v = function (c) { return x.querySelector('[data-c="' + c + '"]').value.trim(); }, ch = numero(v('ch')), al = numero(v('alunos')); if (!it) return;
      if (!v('disciplina') || !(ch > 0) || isNaN(al)) { ruim = true; return; }
      var d = Object.assign({}, it.dados, { disciplina: v('disciplina'), ch: ch, alunos: al }); if (JSON.stringify(d) !== JSON.stringify(it.dados)) muda.push({ id: it.id, aba: 'doc', chave: 'doc', dados: d });
    });
    if (ruim) { el('gaErro').textContent = 'Preencha o nome, as horas-aula e os alunos (só números) de cada disciplina.'; return; }   // sem redesenhar: não apaga o que foi digitado
    if (!muda.length) { editar = ''; return desenhar(); }
    faz('Salvando…', function () { return muda.reduce(function (p, it) { return p.then(function () { return apiAn('progAnualPlanoItem', { ano: AN.ano, item: it }); }); }, Promise.resolve()); }, null, function () { editar = ''; });
  }
  function salvarTextos() {
    var t = textos(), ra = t.textosRa.slice(), pp = t.textosPpa.slice(); for (var i = 0; i < 21; i++) { if (el('gaR' + i)) ra[i] = el('gaR' + i).value.trim(); if (el('gaP' + i)) pp[i] = el('gaP' + i).value.trim(); }
    var d = { textosRa: ra, textosPpa: pp, obsRa: val('gaObsR'), obsPpa: val('gaObsP') }, s = assinar(AN);
    faz('Salvando…', 'progAnualSalvar', { dados: d }, function () { editar = ''; guardar({ tx: s }); });
  }
  function montar() {
    var l = [].filter.call(caixa.querySelectorAll('[data-gpeca]'), function (x) { return x.checked; }).map(function (x) { return x.dataset.gpeca; }), t = textos(), res = [], i = 0;
    if (!l.length) return falha(new Error('Marque pelo menos um documento.'));
    parar = false; erroG = ''; recado = ''; montado = null; confere = null;
    var fz = { folhaRa: function () { return gerarFolhaAnual('ra', t); }, folhaPpa: function () { return gerarFolhaAnual('ppa', t); }, radRa: function () { return apiAn('progAnualRad', { ano: AN.ano, qual: 'ra' }); }, radPpa: function () { return apiAn('progAnualRad', { ano: AN.ano, qual: 'ppa' }); }, comp: function (m) { return comprovantesAnual(m); } };
    var um = function () {
      if (i >= l.length || parar) return Promise.resolve(); var k = l[i++], x = { nome: nomePeca(k) }, txt = 'Documento ' + i + ' de ' + l.length + ': ' + x.nome; montando = { i: i - 1, n: l.length, txt: txt }; desenhar();
      return Promise.resolve().then(function () { return fz[k](function (m) { montando.txt = txt + '<br><span class="aj-cinza">' + m + '</span>'; desenhar(); }); }).then(function (r) { if (r && r.ra && r.ano) AN = r; if (r && r.avisoRad) x.aviso = r.avisoRad; }, function (e) { x.erro = erroDe(e); }).then(function () { res.push(x); return um(); });
    };
    montando = { i: 0, n: l.length, txt: 'Preparando…' }; desenhar();
    // os textos são gravados antes, como a página faz: a conferência compara a folha com o que está guardado
    apiAn('progAnualSalvar', { ano: AN.ano, dados: t }).then(function (x) { AN = x; if (!E.tx) guardar({ tx: assinar(AN) }); return um(); }).then(function () { return apiAn('progAnualAbrir', { ano: AN.ano }); }).then(function (x) { montando = null; parar = false; montado = res; pagina(x); desenhar(); var pr = res.filter(function (x) { return !x.erro; }).map(function (x) { return x.nome; }); if (pr.length) anota('Montei os documentos do relatório ' + AN.ano + ' e do plano ' + AN.anoPlano + ': ' + pr.join(', ')); }).catch(function (e) { montando = null; parar = false; if (res.length) montado = res; falha(e); });
  }
  function conferirTudo() {
    var pr = ABA === 'ppa' ? Promise.resolve(AN) : trocarAba('ppa'); confere = 'indo'; erroG = ''; desenhar();
    pr.then(function (a) { if (!a || !el('anConfBox')) throw new Error('A página não carregou. Tente de novo.'); return conferirAnual(); }).then(function (r) { if (!r) throw new Error('A conferência não terminou. Veja o motivo na página, no quadro ✅ Conferir.'); confere = r; visto = AN; desenhar(); }).catch(function (e) { confere = null; falha(e); });
  }
  function enviar() {
    var d = { para: val('gaPara'), assunto: val('gaAss'), corpo: el('gaCorpo').value }, re = (AN.envios || []).length > 0;
    if (!emailOk(d.para)) { el('gaErro').textContent = 'Confira o e-mail da chefia.'; return; } if (!d.assunto || !d.corpo.trim()) { el('gaErro').textContent = 'Preencha o assunto e o texto.'; return; }
    if (!window.confirm((re ? 'Já foi enviado. Enviar DE NOVO' : 'Enviar agora') + ' para ' + d.para + ' com ' + n1(anexosEmail().length, 'anexo', 'anexos') + '?')) return;
    AN.email.para = d.para; AN.email.assunto = d.assunto; AN.email.corpo = d.corpo;   // se falhar, o que foi escrito continua na tela
    faz('Enviando…', 'progAnualEmail', { dados: d, reenviar: re }, function () { editar = ''; recado = '✓ E-mail enviado.'; anota('Enviei o e-mail à chefia (' + d.para + ')'); });
  }
  function comprovantes() {   // os comprovantes entram pelo mesmo caminho da progressão; na volta, o relatório é relido
    var box = caixa; soltar();
    window.FazerProgressao.abrir(box, function () { window.FazerProgressao.fechar(); prender(box); erroG = ''; recado = ''; var e = E; E = null; desenhar(); trocarAba('ppa').then(function (a) { E = e; if (!a) throw new Error('A página não carregou. Tente de novo.'); desenhar(); }).catch(falha); }, '← voltar ao relatório');
  }

  function clique(ev) {
    var t = ev.target.closest ? ev.target.closest('[data-g]') : null; if (!t || t.disabled) return; var a = t.dataset.g, k = t.dataset.gk;
    if (a === 'sair') return sairGuia && sairGuia();
    if (a === 'parar') { parar = true; return desenhar(); }
    if (espera || montando || confere === 'indo') return;
    if (a === 'tentar') return carregar();
    if (a === 'ir') return ir(k);
    if (a === 'anooutro') { outroAno = true; erroG = ''; recado = ''; return desenhar(); }
    if (a === 'anosim') { outroAno = false; if (E.ano !== AN.ano) E = { ano: AN.ano }; return ir('relatorio'); }
    if (a === 'ano') return faz('Juntando o que você já tem de ' + k + '…', function () { return abrirAnual(Number(k)).then(function (x) { if (!x) throw new Error('Não consegui abrir ' + k + ' agora. Tente de novo.'); return x; }); }, null, function () { outroAno = false; montado = null; confere = null; if (E.ano !== AN.ano) E = { ano: AN.ano }; E.passo = ''; ir('relatorio'); });
    // relatório
    if (a === 'lerano') { var s = semAno(AN, E.nao).filter(function (i) { return i.arquivoId; }).slice(0, 12); return faz('Procurando a data em ' + n1(s.length, 'arquivo', 'arquivos') + '…', function () { return anoPelaIAAnual(s); }, null, function (x) { recado = 'Encontrei o ano de ' + x.anosLidos + ' de ' + x.anosPedidos + '.'; if (x.anosLidos < x.anosPedidos || s.length < 12) guardar({ ok: { lidos: 1 } }); }); }
    if (a === 'lidos') { guardar({ ok: { lidos: 1 } }); return desenhar(); }
    if (a === 'informarano') { var v = val('gaAno'); if (!/^(19|20)\d\d$/.test(v) || Number(v) < 2000) return falha(new Error('Escreva o ano com 4 números.')); return faz('Guardando…', 'progAnualDataItem', { id: k, anoItem: v }, function () { recado = Number(v) === AN.ano ? '✓ Entrou no relatório.' : 'É de ' + v + ': não entra neste relatório.'; }); }
    if (a === 'entra') return faz('Guardando…', 'progAnualIncluir', { id: k, incluir: true });
    if (a === 'naoentra') { var nn = {}; nn[k] = 1; recado = ''; erroG = ''; guardar({ nao: nn }); return desenhar(); }
    if (a === 'okdisc') { recado = ''; guardar({ ok: { disc: 1 } }); return desenhar(); }
    if (a === 'lista') { lista = !lista; return desenhar(); }
    if (a === 'comprovantes') return comprovantes();
    // plano
    if (a === 'sugerir') return faz('Montando o plano…', 'progAnualSugerirPlano', {}, function () { guardar({ ok: { s1: 0, s2: 0, outras: 0 } }); });
    if (a === 'okbloco') { var o = {}; o[k] = 1; recado = ''; erroG = ''; guardar({ ok: o }); return desenhar(); }
    if (a === 'editar' || a === 'mais') { editar = k; erroG = ''; recado = ''; return desenhar(); }
    if (a === 'cancelar') { editar = ''; erroG = ''; return desenhar(); }
    if (a === 'tirar') return faz('Tirando…', 'progAnualPlanoItem', { apagar: k }, function () { if (/^ed_/.test(editar) && !doPlano(editar.slice(3)).length) editar = ''; });
    if (a === 'salvaed') return salvarBloco();
    if (a === 'salvadisc') { var dn = val('gaDisc'), ch = numero(val('gaCh')), al = numero(val('gaAl')); if (!dn || !(ch > 0) || isNaN(al)) { el('gaErro').textContent = 'Preencha a disciplina, as horas-aula e os alunos (só números).'; return; }
      return faz('Acrescentando…', 'progAnualPlanoItem', { item: { aba: 'doc', chave: 'doc', dados: { disciplina: dn, semestre: AN.anoPlano + '.' + k, ch: ch, alunos: al, duracao: '50 min', nivel: 'G', docentes: 1 } } }, function () { editar = ''; }); }
    if (a === 'salvaoutra') { var tp = el('gaTipo').value, ds = val('gaDesc'), q = numero(val('gaQtd')); if (!ds || !(q > 0)) { el('gaErro').textContent = 'Escreva a descrição e a quantidade.'; return; }
      return faz('Acrescentando…', 'progAnualPlanoItem', { item: /^ori_/.test(tp) ? { aba: 'ori', chave: 'ori', dados: { tipo: Number(tp.slice(4)), nome: ds, orientadores: 1, inicio: '01/02/' + AN.anoPlano, fim: '31/12/' + AN.anoPlano } } : { chave: tp, dados: { descricao: ds, quantidade: q } } }, function () { editar = ''; recado = '✓ Acrescentei.'; }); }
    if (a === 'confirmar') return faz('Confirmando…', 'progAnualSalvar', { dados: { planoConfirmado: true } }, function () { anota('Plano de trabalho ' + AN.anoPlano + ' confirmado'); ir('textos', '✓ Plano confirmado.'); });
    if (a === 'rever') { guardar({ ok: { s1: 0, s2: 0, outras: 0 } }); return faz('Abrindo…', 'progAnualSalvar', { dados: { planoConfirmado: false } }); }
    // textos
    if (a === 'okant') { recado = ''; guardar({ ok: { ant: 1 } }); return desenhar(); }
    if (a === 'autom') { recado = ''; guardar({ ok: { auto: 1 } }); return desenhar(); }
    if (a === 'manter') { recado = ''; guardar({ tx: assinar(AN) }); return desenhar(); }
    if (a === 'escrever') { if (pergunta('textos', AN, E) === 'conferir' && AN.textos.ra && !window.confirm('Escrever de novo? As suas correções nos textos serão trocadas.')) return; return faz('A IA está comparando o previsto com o realizado e escrevendo. Cerca de 1 minuto…', 'progAnualTextos', { planoAnterior: AN.textos.planoAnterior || [] }, function () { guardar({ tx: assinar(AN) }); anota('Escrevi os textos do relatório ' + AN.ano + ' e do plano ' + AN.anoPlano); }); }
    if (a === 'salvatx') return salvarTextos();
    // documentos e envio
    if (a === 'para') { var em = val('gaPara'); if (!emailOk(em)) { el('gaErro').textContent = 'Confira o e-mail da chefia.'; return; } return faz('Salvando…', 'progAnualSalvar', { dados: { para: em } }); }
    if (a === 'montar') return montar();
    if (a === 'refazer') { montado = null; confere = null; return desenhar(); }
    if (a === 'conferir') return conferirTudo();
    if (a === 'enviar') return enviar();
    if (a === 'concluir') return ir('fim');
  }
  function prender(box) { caixa = box; box.addEventListener('click', clique); }
  function soltar() { if (caixa) { caixa.removeEventListener('click', clique); caixa = null; } }
  function carregar() {
    erroG = ''; E = null; desenhar(); var t = 0, g = null;
    (function esperar() {   // a página ainda pode estar abrindo
      if (!R && t++ < 60) return setTimeout(esperar, 500); if (!R) return falha(new Error('A página da Progressão não carregou. Recarregue e tente de novo.'));
      if (proprio()) carregarGis().catch(function () {});
      api('progAnualGuia').then(function (x) { g = x || {}; if (g.ano && g.passo !== 'fim') ANO_SEL = g.ano; return trocarAba('ppa'); }).then(function (a) { if (!a) throw new Error('Não consegui abrir o plano e relatório agora. Tente de novo.'); E = g; desenhar(); }).catch(falha);
    })();
  }
  // mudou algo na página ao lado: a conversa acompanha (menos quando o professor está escrevendo aqui)
  setInterval(function () { if (!caixa || !E || !AN || AN === visto || espera || montando || confere === 'indo' || editar || (caixa.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))) return; desenhar(); }, 1500);

  window.FazerAnual = {
    abrir: function (box, sair) { sairGuia = sair; if (caixa !== box) { soltar(); prender(box); } if (E && AN) { if (ABA !== 'ppa') trocarAba('ppa'); desenhar(); } else carregar(); },
    fechar: function () { window.FazerProgressao.fechar(); soltar(); },   // pode estar nos comprovantes, aberto daqui
    _pergunta: pergunta, _assinar: assinar
  };
})();
