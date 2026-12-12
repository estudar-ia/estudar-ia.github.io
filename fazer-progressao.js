/* =====================================================================
   "📊 Fazer minha progressão" — etapa 3 do assistente que faz pelo professor (12/12/2026).
   Só na página da Progressão, dentro da janela do 💡 Posso ajudar? (quem abre e fecha é o ajudar.js).
   Não tem caminho próprio: lê, lança, gera as peças e confere com as MESMAS funções da progressao.html.
   Uma pergunta de cada vez. Nada entra na RAD sem "Autorizar"; tudo o que foi lançado tem "Desfazer".
   O andamento fica no servidor (progGuia…): dá para parar e continuar outro dia, em outro aparelho.
   Os arquivos escolhidos e ainda não lidos ficam neste navegador (IndexedDB) até a leitura.
   ===================================================================== */
(function () {
  var V = null, caixa = null, sairGuia = null, volta = '';
  var lendo = null, lancando = null, montando = null, parar = false, espera = '', erroG = '', recado = '';
  var editar = '', verAntes = false, formPeriodo = false, adiadas = {}, pularPac = {}, montado = null, confere = null, restam = 0, filaErro = {}, assinatura = '';
  var PASSOS = [['periodo', 'Período'], ['docs', 'Documentos'], ['duvidas', 'Dúvidas'], ['falta', 'O que falta'], ['pontos', 'Pontos'], ['pacote', 'Pacote'], ['envio', 'Assinatura']];
  var MAX = 10 * 1024 * 1024;

  function el(id) { return document.getElementById(id); }
  function n1(n, um, varios) { return n + ' ' + (n === 1 ? um : varios); }
  function bol(h) { return '<div class="aj-msg aj-ia aj-larga">' + h + '</div>'; }
  function bt(a, t, c, k) { return '<button type="button" class="' + (c || 'aj-b1') + '" data-g="' + a + '"' + (k !== undefined ? ' data-gk="' + esc(k) + '"' : '') + '>' + t + '</button>'; }
  function bts() { return '<div class="aj-bts">' + [].slice.call(arguments).join('') + '</div>'; }
  function envia(t, c) { return '<label class="' + (c || 'aj-b1') + '">' + t + '<input type="file" data-garq="docs" accept="application/pdf,image/*" multiple style="display:none"></label>'; }
  function inp(id, rot, v, dica, extra) { return '<div class="aj-campo"><label for="' + id + '">' + rot + '</label><input id="' + id + '" value="' + esc(v || '') + '" placeholder="' + esc(dica || '') + '"' + (extra || '') + '></div>'; }
  function val(id) { var x = el(id); return x ? x.value.trim() : ''; }
  // a planilha do servidor às vezes está ocupada por uns segundos: espera e repete (as ações do guia podem repetir sem duplicar)
  function chama(acao, d, t) {
    return api(acao, Object.assign({}, d || {})).catch(function (e) {
      if (/OCUPADO|Failed to fetch|NetworkError|Load failed/i.test(e.message) && (t || 0) < 3) return new Promise(function (ok) { setTimeout(ok, 3000); }).then(function () { return chama(acao, d, (t || 0) + 1); });
      throw new Error(/Failed to fetch|NetworkError|Load failed/i.test(e.message) ? 'Sem internet agora. O que já foi feito está guardado; tente de novo.' : /OCUPADO/.test(e.message) ? 'O sistema está ocupado. Tente de novo em um minuto.' : e.message);
    });
  }
  function passo() { return (V && V.estado.passo) || 'periodo'; }
  function ir(p, msg) { recado = msg || ''; erroG = ''; editar = ''; V.estado.passo = p; desenhar(); chama('progGuiaEstado', { estado: { passo: p } }).catch(function () {}); }
  function falha(e) { espera = ''; erroG = e && e.message || String(e); desenhar(); if (window.PossoAjudar) window.PossoAjudar.anotar('prog', 'erro', passo(), erroG); }
  function faz(txt, pr) { espera = txt; erroG = ''; recado = ''; desenhar(); return pr().then(function (r) { espera = ''; return r; }); }

  // ---------- arquivos que ainda não foram lidos: ficam neste navegador, separados por professor ----------
  var memoria = {};
  function banco(modo, fn) {
    return new Promise(function (ok, nao) {
      var q; try { q = indexedDB.open('aulaia-progressao', 1); } catch (e) { return nao(e); }
      q.onupgradeneeded = function () { q.result.createObjectStore('fila', { keyPath: 'id' }); };
      q.onerror = function () { nao(q.error); };
      q.onsuccess = function () {
        var db = q.result, tx = db.transaction('fila', modo), r = fn(tx.objectStore('fila'));
        tx.oncomplete = function () { db.close(); ok(r && r.result); }; tx.onerror = tx.onabort = function () { db.close(); nao(tx.error); };
      };
    });
  }
  function guardarArq(k, f) { var o = { id: V.quem + '|' + k, quem: V.quem, k: k, nome: f.name, tipo: f.type, f: f }; return banco('readwrite', function (s) { return s.put(o); }).catch(function () { memoria[o.id] = o; }); }
  function tirarArq(k) { var id = V.quem + '|' + k; delete memoria[id]; return banco('readwrite', function (s) { return s.delete(id); }).catch(function () {}); }
  function filaArqs() {
    var mem = Object.keys(memoria).map(function (i) { return memoria[i]; });
    return banco('readonly', function (s) { return s.getAll(); }).catch(function () { return []; }).then(function (l) { return (l || []).concat(mem).filter(function (o) { return o.quem === V.quem; }); });
  }
  function contarFila() { return filaArqs().then(function (l) { restam = l.filter(function (o) { return !filaErro[o.k] && (doc(o.k) || {}).sit !== 'erro'; }).length; return l; }); }
  function impressao(f) { return f.arrayBuffer().then(function (b) { return crypto.subtle.digest('SHA-256', b); }).then(function (h) { return 'd_' + Array.prototype.map.call(new Uint8Array(h), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('').slice(0, 24); }); }

  // ---------- contas sobre os documentos ----------
  function doc(k) { return V.docs.filter(function (d) { return d.k === k; })[0]; }
  function com(s) { return V.docs.filter(function (d) { return d.sit === s; }); }
  function duvidas() { return com('duvida').filter(function (d) { return !adiadas[d.k]; }); }
  function semestre(t) { var m = String(t || '').match(/(\d{4})\D*([12])/); return m ? m[1] + '.' + m[2] : ''; }
  // o que costuma ter e não apareceu: semestres sem disciplina e os tipos que o professor mais envia (as ★ da página)
  function faltas(r, nao) {
    var l = [], per = r.periodo, tem = {}, sems = {}; nao = nao || {}; if (!per) return l;
    (r.itens || []).forEach(function (it) { if (it.aba === 'doc') sems[semestre(it.dados.semestre)] = 1; tem[it.aba === 'doc' ? 'doc' : it.aba === 'ori' ? 'ori_' + it.dados.tipo : it.chave] = 1; });
    var s = (per.semestres || []).filter(function (x) { var m = semestre(x).split('.'); return !sems[semestre(x)] && new Date(Number(m[0]), m[1] === '2' ? 6 : 0, 1) <= new Date(); });   // semestre que ainda não começou não falta
    if (s.length) l.push({ k: 'doc:' + s.join(','), sems: s });
    (r.estrelas || []).forEach(function (k) { if (k !== 'doc' && !tem[k]) l.push({ k: k, tipo: k }); });
    return l.filter(function (x) { return !nao[x.k]; }).slice(0, 7);
  }
  function faltasAgora() { return faltas(R, V.estado.nao); }
  function pendencias() {
    var l = [], rs = R.resumo, min = R.perfil.regime === '20h' ? 20 : 40, rep = Object.keys(repetidosProg()).length, papel = R.itens.filter(function (i) { return i.aba === 'ori' && i.origem !== 'plataforma' && !i.dados.papel && Number(i.dados.orientadores) >= 2; }).length;
    if (rs.total < min) l.push('Faltam <b>' + num(min - rs.total) + ' pontos</b> para os ' + min + ' (nota 3).');
    if (rs.foraDocencia < rs.minFora) l.push('Faltam <b>' + num(rs.minFora - rs.foraDocencia) + ' pontos fora da docência</b> (o mínimo é ' + rs.minFora + ').');
    if (com('duvida').length) l.push(n1(com('duvida').length, 'documento ainda espera', 'documentos ainda esperam') + ' a sua resposta em Dúvidas.');
    if (com('pronto').length) l.push(n1(com('pronto').length, 'documento está pronto e ainda não foi lançado.', 'documentos estão prontos e ainda não foram lançados.'));
    if ((R.faltaCal || []).length) l.push('O calendário acadêmico de ' + R.faltaCal.map(esc).join(', ') + ' não está na plataforma: contei o semestre inteiro.');
    if ((R.semArquivo || []).length) l.push(n1(R.semArquivo.length, 'item está sem o arquivo', 'itens estão sem o arquivo') + ' do comprovante.');
    if (rep) l.push(n1(rep, 'item parece repetido', 'itens parecem repetidos') + ' (marcados em amarelo na página).');
    if (papel) l.push('Em ' + n1(papel, 'orientação', 'orientações') + ' com mais de um orientador, falta dizer na página se você foi orientador ou coorientador.');
    if ((R.apontamentos || []).length) l.push('A revisão da plataforma deixou ' + n1(R.apontamentos.length, 'apontamento', 'apontamentos') + ' no alto da página.');
    return l;
  }

  // ---------- telas ----------
  function pilulas() {
    var i = PASSOS.map(function (p) { return p[0]; }).indexOf(passo());
    return '<div class="aj-passos">' + PASSOS.map(function (p, j) { return '<span class="' + (j === i ? 'aj-ativo' : j < i || passo() === 'fim' ? 'aj-ok' : '') + '" data-g="ir" data-gk="' + p[0] + '" role="button" tabindex="0" style="cursor:pointer">' + (j < i || passo() === 'fim' ? '✓ ' : '') + p[1] + '</span>'; }).join('') + '</div>';
  }
  function barra(i, n, t) { return bol('<b>' + t + '</b><div style="height:8px;background:#e5e7eb;border-radius:9px;margin:8px 0;overflow:hidden"><i style="display:block;height:100%;width:' + Math.round(i / Math.max(1, n) * 100) + '%;background:#17389C"></i></div><span class="aj-cinza">' + (parar ? 'Parando depois deste…' : 'Deixe esta aba aberta. Você pode parar e continuar depois.') + '</span>') + (parar ? '' : bts(bt('parar', '⏸ Parar', 'aj-b2'))); }
  function htmlPeriodo() {
    var p = R.periodo;
    if (formPeriodo || !p) return bol('<b>Quando você foi admitido e em que ano é esta progressão?</b><br><span class="aj-cinza">O período são os 2 anos antes do dia da sua admissão, no ano da progressão.</span>') +
      inp('gpAdm', 'Data de admissão', R.perfil.admissao, 'dd/mm/aaaa') + inp('gpAno', 'Ano desta progressão', R.perfil.anoProgressao || (p ? p.ano : ''), '2027', ' inputmode="numeric"') + bts(bt('periodo', 'Salvar'), p ? bt('voltarper', 'Cancelar', 'aj-b2') : '');
    return bol('<b>Vou montar a sua progressão com você.</b> Você entrega os documentos, eu leio, pergunto o que faltar e lanço só depois que você autorizar.') +
      bol('O seu período vai de <b>' + esc(p.inicio) + '</b> a <b>' + esc(p.solicitacao) + '</b>. Está certo?') + bts(bt('persim', 'Sim, está certo'), bt('corrper', 'Corrigir', 'aj-b2'));
  }
  function linhasDoc(d) { return d.itens.map(function (it) { return '<div style="margin-top:3px">' + descricaoItem(it) + (it.dentro ? ' <b>' + num(it.pts) + ' pts</b>' : ' <span class="aj-cinza">(fora do período: só fica guardado)</span>') + '</div>'; }).join(''); }
  function nomeDoc(d) { return '<b>' + esc(d.documento || d.nome) + '</b>' + (d.url ? ' <a href="' + esc(d.url) + '" target="_blank" rel="noopener">abrir</a>' : ''); }
  function sec(t, l, f) { return l.length ? '<details class="aj-sec"><summary>' + t + ' (' + l.length + ')</summary>' + l.map(function (d) { return '<div class="aj-linha"><span>' + f(d)[0] + '</span><span>' + f(d)[1] + '</span></div>'; }).join('') + '</details>' : ''; }
  function listas() {
    return sec('✓ Lançados', com('lancado'), function (d) { return [esc(d.documento || d.nome) + ' <span class="aj-cinza">' + n1(d.ids.length, 'item', 'itens') + '</span>', bt('desfazer', 'Desfazer', 'aj-lk', d.k)]; }) +
      sec('Desfeitos', com('desfeito'), function (d) { return [esc(d.documento || d.nome), bt('devolver', 'Lançar de novo', 'aj-lk', d.k)]; }) +
      sec('Repetidos, deixados de fora', com('repetido'), function (d) { return [esc(d.nome) + ' <span class="aj-cinza">já estava desde ' + esc((d.jaEm || {}).em) + ' como ' + esc((d.jaEm || {}).nome) + '</span>', (d.jaEm || {}).url ? '<a href="' + esc(d.jaEm.url) + '" target="_blank" rel="noopener">abrir</a>' : '']; }) +
      sec('Não consegui ler', com('erro'), function (d) { return [esc(d.nome) + ' <span class="aj-cinza">' + esc(d.erro) + '</span>', bt('deNovo', 'Tentar de novo', 'aj-lk', d.k) + '<br>' + bt('fora', 'Tirar', 'aj-lk', d.k)]; });
  }
  function htmlDocs() {
    if (lendo) return barra(lendo.i - 1, lendo.n, 'Lendo ' + lendo.i + ' de ' + lendo.n + ': ' + esc(lendo.nome)) + (lendo.aviso ? '<div class="aj-teste">' + esc(lendo.aviso) + '</div>' : '');
    var pr = com('pronto'), du = com('duvida'), er = com('erro').length, re = com('repetido').length, ja = R.itens.length, lidos = pr.length + du.length + er + re, h = '';
    if (restam) h += bol('<b>' + n1(restam, 'arquivo ainda não foi lido.', 'arquivos ainda não foram lidos.') + '</b>') + bts(bt('ler', 'Continuar a leitura'), bt('esquecer', 'Deixar de fora', 'aj-b2'));
    if (pr.length) {
      var fora = pr.filter(function (d) { return d.itens.every(function (i) { return !i.dentro; }); }).length;
      h += bol('Li ' + n1(lidos, 'documento', 'documentos') + ': <b>' + n1(pr.length, 'está pronto', 'estão prontos') + '</b>' + (du.length ? ', ' + n1(du.length, 'tem dúvida', 'têm dúvida') : '') + (re ? ', ' + n1(re, 'é repetido', 'são repetidos') : '') + (er ? ', ' + n1(er, 'não consegui ler', 'não consegui ler') : '') + '.' +
        (fora ? '<br><span class="aj-cinza">' + n1(fora, 'deles é', 'deles são') + ' de fora do período: fica guardado, sem contar pontos agora.</span>' : '') + '<br><b>Posso lançar ' + (pr.length === 1 ? 'este documento' : 'os ' + pr.length) + ' na sua RAD?</b>') +
        bts(bt('lancar', '✓ Autorizar'), bt('ver', verAntes ? 'Esconder a lista' : 'Ver antes', 'aj-b2'));
      if (verAntes) h += pr.map(function (d) { return '<div class="aj-av">' + nomeDoc(d) + linhasDoc(d) + bts(bt('corrigir', 'Corrigir', 'aj-b2', d.k), bt('fora', 'Deixar de fora', 'aj-b2', d.k)) + '</div>'; }).join('');
    } else if (du.length) h += bol('Li os documentos. Antes de lançar, ' + n1(du.length, 'deles precisa', 'deles precisam') + ' de uma resposta sua.') + bts(bt('ir', 'Responder', '', 'duvidas'));
    else if (!restam) h += bol((lidos || ja ? (ja ? 'Você já tem <b>' + n1(ja, 'item lançado', 'itens lançados') + '</b> neste período. ' : '') + '<b>Tem mais algum documento?</b>' : '<b>Coloque aqui tudo o que você tem, em qualquer ordem.</b> Certificados, portarias, declarações, atas, relatório de turmas, artigos.') + '<br><span class="aj-cinza">PDF ou foto, vários de uma vez, até 10 MB cada. Leio um por vez, cerca de meio minuto cada. Pode continuar outro dia.</span>');
    h += editar ? '' : bts(envia('📎 ' + (lidos || restam ? 'Mais documentos' : 'Escolher arquivos'), pr.length || du.length || restam ? 'aj-b2' : 'aj-b1'), !pr.length && !restam && (ja || lidos) ? bt('ir', 'Não tenho mais', 'aj-b2', du.length ? 'duvidas' : 'falta') : '');
    return h + listas();
  }
  function htmlEditor(d) {   // os mesmos campos da página
    var its = d.itens.length ? d.itens : [{ aba: 'comp', chave: 'comp_nde', dados: { descricao: '', quantidade: 1 }, pts: 0 }];
    return bol(nomeDoc(d) + '<br>Corrija o que precisar. Desmarque o que não vale.') + '<div id="gpEd">' + its.map(linhaEditavel).join('') + '</div>' + bts(bt('salvarEd', 'Salvar', '', d.k), bt('cancelaEd', 'Cancelar', 'aj-b2'));
  }
  function htmlDuvidas() {
    var l = duvidas(), d = l[0], pend = com('duvida').length;
    if (!d) return bol(pend ? 'Você deixou ' + n1(pend, 'dúvida', 'dúvidas') + ' para depois.' : '<b>Nenhuma dúvida.</b>') + (com('pronto').length ? bol(n1(com('pronto').length, 'documento está pronto.', 'documentos estão prontos.') + ' <b>Posso lançar?</b>') + bts(bt('lancar', '✓ Autorizar'), bt('ir', 'Ver antes', 'aj-b2', 'docs')) : bts(bt('ir', 'Continuar', '', 'falta'))) + (pend ? bts(bt('rever', 'Responder agora', 'aj-b2')) : '');
    var q = d.duvidas[0], c = '<span class="aj-cinza">' + (l.length === 1 ? 'Última dúvida' : 'Dúvida 1 de ' + l.length) + '</span><br>' + nomeDoc(d), foraB = bt('fora', 'Deixar de fora', 'aj-b2', d.k), corr = bt('corrigir', 'Corrigir', 'aj-b2', d.k), dep = '<div>' + bt('adiar', 'Responder depois', 'aj-lk', d.k) + '</div>';
    if (q === 'vazio') return bol(c + '<br>Não encontrei neste documento nada que conte na planilha RAD.' + (d.resumo ? '<br><span class="aj-cinza">' + esc(d.resumo) + '</span>' : '')) + bts(bt('fora', 'Deixar de fora', '', d.k), bt('corrigir', 'Eu digo o que é', 'aj-b2', d.k)) + dep;
    if (q === 'data') {
      var i = d.itens.map(function (x) { return x.semData; }).indexOf(true), it = d.itens[i];
      return bol(c + '<div style="margin:4px 0">' + descricaoItem(it) + '</div><b>' + (it.aba === 'doc' ? 'De que semestre é esta disciplina?' : 'Este item não tem data. Você lembra quando foi?') + '</b>') +
        (it.aba === 'doc' ? '<div class="aj-ops">' + (R.periodo.semestres || []).map(function (s) { return '<button type="button" class="aj-b2" data-g="sem" data-gk="' + esc(d.k) + '" data-gi="' + i + '" data-gv="' + esc(s) + '">' + esc(s) + '</button>'; }).join('') + '</div>' + bts(corr, foraB)
          : inp('gpIni', 'Começou em (ou só o ano)', '', 'dd/mm/aaaa') + inp('gpFim', 'Terminou em (se tiver)', '', 'dd/mm/aaaa') + '<div class="aj-bts"><button type="button" class="aj-b1" data-g="data" data-gk="' + esc(d.k) + '" data-gi="' + i + '">Informar</button>' + foraB + corr + '</div>') + dep;
    }
    if (q === 'fora') return bol(c + linhasDoc(d) + '<b>É de fora do seu período.</b> Posso guardar em Meus certificados: não conta pontos agora, mas serve para o Lattes e para outros relatórios.') + bts(bt('okfora', 'Guardar', '', d.k), foraB, corr) + dep;
    if (q === 'parecido') {
      var p = d.parecidos[0], it2 = d.itens[p.i] || {}, novos = d.itens.filter(function (_, j) { return !d.parecidos.some(function (q) { return q.i === j; }); }).length;
      if (novos) return bol(c + '<br><b>' + n1(d.itens.length - novos, 'item deste documento parece já estar', 'itens deste documento parecem já estar') + ' na lista:</b>' + d.itens.map(function (x, j) { return d.parecidos.some(function (q) { return q.i === j; }) ? '<div style="margin-top:3px">' + descricaoItem(x) + '</div>' : ''; }).join('') + '<div style="margin-top:6px">' + (novos === 1 ? 'O outro item é novo.' : 'Os outros ' + novos + ' são novos.') + ' <b>Lanço só o que é novo?</b></div>') + bts(bt('sonovos', 'Só o que é novo', '', d.k), bt('okparecido', 'Tudo', 'aj-b2', d.k), foraB) + dep;
      return bol(c + '<div style="margin:4px 0">' + descricaoItem(it2) + '</div><b>Parece com um que já está na lista:</b> ' + esc(p.desc) + ' <span class="aj-cinza">(' + esc(p.documento || p.arquivoNome || (p.origem === 'plataforma' ? 'Projeto Final da plataforma' : 'lançado à mão')) + ')</span>' + (p.url ? ' <a href="' + esc(p.url) + '" target="_blank" rel="noopener">abrir</a>' : '') + '<br>É o mesmo?') +
        bts(bt('fora', 'É o mesmo, deixar de fora', '', d.k), bt('okparecido', 'É outro', 'aj-b2', d.k), p.id && !/^PF?[-:]/.test(p.id) ? '<button type="button" class="aj-b2" data-g="anexar" data-gk="' + esc(d.k) + '" data-gv="' + esc(p.id) + '">Guardar junto, sem somar pontos</button>' : '') + dep;
    }
    return bol(c + linhasDoc(d) + '<div style="margin-top:6px">⚠ ' + esc(d.duvida) + '</div><b>Está certo assim?</b>') + bts(bt('okleitura', 'Está certo', '', d.k), corr, foraB) + dep;
  }
  function htmlFalta() {
    var l = faltasAgora(), f = l[0];
    if (!f) return bol('<b>Não falta nada do que você costuma ter.</b>') + bts(bt('ir', 'Ver os pontos', '', 'pontos'), envia('📎 Mais documentos', 'aj-b2'));
    return bol((l.length > 1 ? '<span class="aj-cinza">Faltam ' + l.length + ' perguntas</span><br>' : '') + (f.sems ? 'Não encontrei as suas disciplinas de <b>' + f.sems.map(esc).join(', ') + '</b>. Você tem o relatório de turmas do Portal do Professor?' : 'Você costuma ter <b>' + esc(rotuloChave(f.tipo)) + '</b>, e não encontrei nenhum neste período. Você tem?')) +
      bts(envia('📎 Enviar'), bt('naotenho', 'Não tenho', 'aj-b2', f.k));
  }
  function htmlPontos() {
    var rs = R.resumo, min = R.perfil.regime === '20h' ? 20 : 40, pd = pendencias(), ok = rs.total >= min && rs.foraDocencia >= rs.minFora;
    return bol('<b>' + (ok ? '✓ Você tem os pontos.' : 'Ainda não dá para pedir a progressão.') + '</b><br>Total: <b>' + num(rs.total) + '</b> (nota ' + rs.nota + '). Fora da docência: <b>' + num(rs.foraDocencia) + '</b>.' +
      '<table class="aj-tab">' + Object.keys(rs.areas).filter(function (k) { return rs.areas[k]; }).map(function (k) { return '<tr><td>' + esc(NOMES_AREA[k] || k) + '</td><td style="text-align:right"><b>' + num(rs.areas[k]) + '</b></td></tr>'; }).join('') + '</table>') +
      (pd.length ? bol('<b>Antes de mandar para a CCO, veja:</b><ul class="aj-ol" style="list-style:disc">' + pd.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>') : bol('Não encontrei nenhuma pendência.')) +
      bts(bt('ir', 'Montar o pacote', ok ? 'aj-b1' : 'aj-b2', 'pacote'), envia('📎 Enviar mais documentos', ok ? 'aj-b2' : 'aj-b1'));
  }
  var PECAS = { 1: 'Folha de protocolo', 3: 'Planilha RAD', 4: 'PDF dos comprovantes', 5: 'Formulário da CCO', 6: 'Ata da reunião da CCO' };
  function membros() { return (PAC.cco || []).filter(function (c) { return c.nome; }).length; }
  function siapeChefia() { return (PAC.chefia || {}).siape || PAC.perfil.chefiaSiape || ''; }
  function htmlSemPac() { if (erroG) return bts(bt('tentarpac', 'Tentar de novo')); if (!espera) carregarPac(); return bol('Abrindo a pasta do seu processo…'); }
  function htmlPacote() {
    if (montando) return barra(montando.i, montando.n, montando.txt);
    if (!PAC) return htmlSemPac();
    if (montado) return htmlMontado();
    var p = PAC.perfil;
    if (!arqDo(2).length && !pularPac.portaria) return bol('<b>Preciso da portaria da sua última progressão.</b><br><span class="aj-cinza">Se esta é a primeira, envie o termo de posse.</span>') + bts('<label class="aj-b1">📎 Enviar<input type="file" data-garq="portaria" accept="application/pdf,image/*" style="display:none"></label>', bt('pularpac', 'Depois', 'aj-b2', 'portaria'));
    if ((membros() < 3 || !PAC.chefia || !PAC.chefia.nome) && !pularPac.cco) {
      var c = p.cco || [];
      return bol('<b>Quem vai compor a sua CCO?</b><br><span class="aj-cinza">Três docentes de classe e titulação iguais ou maiores que as pretendidas: dois do seu colegiado e um de fora.</span>') +
        inp('gpM0', 'Membro 1 (do seu colegiado)', c[0], 'nome completo', ' list="listaDoc"') + inp('gpM1', 'Membro 2 (do seu colegiado)', c[1], 'nome completo', ' list="listaDoc"') + inp('gpM2', 'Membro 3 (de fora)', c[2], 'nome completo', ' list="listaDoc"') + inp('gpCh', 'Sua chefia imediata', p.chefia, 'nome completo', ' list="listaDoc"') +
        bts(bt('cco', 'Salvar'), bt('pularpac', 'Ainda não sei', 'aj-b2', 'cco')) + '<datalist id="gpDatalist"></datalist>';
    }
    var fc = []; if (!p.email) fc.push(inp('gpEmail', 'E-mail institucional', '', 'nome@…', ' type="email"')); if (!p.celular) fc.push(inp('gpCel', 'Celular', '', '(24) 99999-9999', ' inputmode="tel"')); if (membros() === 3 && PAC.chefia && PAC.chefia.nome && !siapeChefia()) fc.push(inp('gpSia', 'SIAPE de ' + esc(PAC.chefia.nome) + ' (chefia)', '', 'só números', ' inputmode="numeric"'));
    if (fc.length && !pularPac.contato) return bol('<b>Falta isto para os formulários saírem completos:</b>') + fc.join('') + bts(bt('contato', 'Salvar'), bt('pularpac', 'Pular', 'aj-b2', 'contato'));
    var tres = membros() === 3, inc = [];
    if (tres) (PAC.cco || []).forEach(function (m) { if (!m.siape || !m.lotacao || !m.titulacao || !m.admissao) inc.push(m.nome); });
    return bol('<b>Posso montar o pacote?</b><br><span class="aj-cinza">Tudo fica na pasta do seu processo, no Drive.</span>') +
      '<div>' + [1, 3, 4, 5, 6].map(function (n) {
        var a = arqDo(n).filter(function (x) { return !/assinad/i.test(x.nome); })[0], ass = arqDo(n).some(function (x) { return /assinad/i.test(x.nome); }), semCco = n > 4 && !tres, semComp = n === 4 && !PAC.comprovantes.length, off = semCco || semComp;
        return '<label style="display:flex;gap:8px;padding:6px 0;font-size:14.5px;align-items:flex-start"><input type="checkbox" data-gpeca="' + n + '"' + (off ? ' disabled' : a && a.fora || ass ? '' : ' checked') + ' style="width:18px;height:18px;flex:none;margin-top:2px"><span>' + PECAS[n] +
          (semCco ? ' <span class="aj-cinza">precisa dos 3 membros da CCO</span>' : semComp ? ' <span class="aj-cinza">nenhum comprovante lançado</span>' : a && a.fora ? ' <span class="aj-erro">você editou este arquivo: refazer apaga a sua edição</span>' : ass ? ' <span class="aj-cinza">já assinado; se refizer, assine de novo</span>' : a ? ' <span class="aj-cinza">já existe; será atualizado</span>' : '') + '</span></label>'; }).join('') + '</div>' +
      (inc.length ? '<div class="aj-teste">Falta SIAPE, lotação, titulação ou admissão de ' + esc(inc.join(', ')) + '. Complete no quadro da Comissão, na página, para o formulário sair inteiro. ' + bt('mostrarcco', 'Mostrar', 'aj-lk') + '</div>' : '') +
      inp('gpCpf', 'Seu CPF, para a folha de protocolo', '', '000.000.000-00', ' inputmode="numeric" autocomplete="off"') + '<div class="aj-cinza">Não fica guardado. Se deixar em branco, o campo sai vazio.</div>' +
      (tres ? inp('gpAta', 'Data da reunião da CCO', '', 'dd/mm/aaaa') + '<div class="aj-cinza">Sem a data, eu não faço a ata.</div>' : '') + bts(bt('montar', '✓ Autorizar e montar'), bt('ir', 'Já montei', 'aj-b2', 'envio'));
  }
  function htmlMontado() {
    var ok = montado.filter(function (x) { return !x.erro; }), h = bol('<b>' + (ok.length === montado.length ? '✓ Pacote montado.' : 'Montei ' + ok.length + ' de ' + montado.length + '.') + '</b>' + montado.map(function (x) { return '<div>' + (x.erro ? '✗ ' : '✓ ') + x.nome + (x.erro ? ': <span class="aj-erro">' + esc(x.erro) + '</span>' : x.aviso ? ' <span class="aj-cinza">' + esc(x.aviso) + '</span>' : '') + '</div>'; }).join('') + (PAC.pasta ? '<a href="' + esc(PAC.pasta) + '" target="_blank" rel="noopener">Abrir a pasta</a>' : ''));
    if (confere === 'indo') return h + bol('Estou conferindo cada linha da RAD com os comprovantes. Leva de 1 a 4 minutos, às vezes mais. Deixe esta aba aberta.');
    if (confere) {
      var g = (confere.checagens || []).filter(function (c) { return !c.ok && c.grave; }), l = (confere.linhas || []).filter(function (x) { return x.situacao && x.situacao !== 'ok'; });
      h += bol('<b>' + (g.length || l.length ? 'A conferência encontrou ' + n1(g.length + l.length, 'ponto', 'pontos') + ' para você olhar:' : '✓ A conferência não encontrou problema grave.') + '</b>' + (g.length || l.length ? '<ul class="aj-ol" style="list-style:disc">' + g.map(function (c) { return '<li>' + esc(c.txt) + '</li>'; }).join('') + l.map(function (x) { return '<li>' + esc(x.desc) + ': ' + esc(x.obs) + '</li>'; }).join('') + '</ul>' : '') + (confere.semIA ? '<br>' + esc(confere.semIA) : '') + '<br><span class="aj-cinza">O relatório completo está na página, no passo 7 do pacote.</span>');
      return h + bts(bt('ir', 'Ir para a assinatura', '', 'envio'), bt('refazer', 'Montar de novo', 'aj-b2'));
    }
    return h + bol('<b>Posso conferir tudo agora?</b> Comparo cada linha da RAD com o comprovante, como a CCO faz.') + bts(bt('conferir', '✅ Conferir'), bt('ir', 'Pular', 'aj-b2', 'envio'), bt('refazer', 'Montar de novo', 'aj-b2'));
  }
  function faltaAssinar() { return [1, 3, 4].filter(function (n) { return pecaParaAssinar(n) && !arqDo(n).some(function (a) { return a.nome === ASSINADOS[n].nome && !assinadoVelho(a); }); }); }
  function htmlEnvio() {
    if (!PAC) return htmlSemPac();
    var f = faltaAssinar(), tem = [1, 3, 4].filter(pecaParaAssinar).length, tres = membros() === 3;
    if (!tem) return bol('O pacote ainda não foi montado.') + bts(bt('ir', 'Montar o pacote', '', 'pacote'));
    return (f.length ? bol('<b>Agora a sua assinatura, que só você pode fazer.</b> Falta assinar: ' + f.map(function (n) { return PECAS_ASS[n]; }).join(', ') + '.<ol class="aj-ol"><li>Baixe os PDFs no quadro <b>✍ Assinar no gov.br</b>.</li><li>Abra o assinador, entre com a sua conta gov.br e assine.</li><li>Envie os assinados no mesmo quadro.</li></ol>') + bts(bt('mostrarass', 'Mostrar o quadro'))
      : bol('<b>✓ Documentos assinados.</b>')) +
      (tres ? bol('<b>O e-mail para a CCO já está escrito, com os anexos.</b> Confira e clique em <b>📧 Enviar para mim</b>: ele chega para você, e você encaminha para a comissão.') + bts(bt('mostrarmail', 'Mostrar o e-mail', f.length ? 'aj-b2' : 'aj-b1')) : bol('Quando souber os 3 membros da CCO, volte ao passo Pacote: faço o formulário, a ata e o e-mail.')) +
      bts(bt('concluir', '✓ Concluir', f.length ? 'aj-b2' : 'aj-b1'));
  }
  function htmlFim() { return bol('<b>🎉 Processo montado.</b> Se a CCO pedir correção, registre no quadro "Andamento com a CCO", na página.') + bts(bt('ir', 'Voltar ao pacote', 'aj-b2', 'pacote'), bt('recomecar', 'Começar outra progressão', 'aj-b2')) + listas(); }

  function desenhar() {
    if (!caixa) return; var y = caixa.scrollTop, mesma = caixa.dataset.gtela === (passo() + editar), h = '<button type="button" class="aj-lk aj-volta" data-g="sair">' + (volta || '← voltar à conversa') + '</button>';
    if (!V || !R) h += '<p class="aj-pensando">' + (erroG ? '' : 'Abrindo a sua progressão…') + '</p>' + (erroG ? '<div class="aj-erro">' + esc(erroG) + '</div>' + bts(bt('tentar', 'Tentar de novo')) : '');
    else {
      h += (R.simulando ? '<div class="aj-teste">🧪 Simulação: ' + esc(R.simulando) + '. Nada vai para a sua progressão.</div>' : '') + pilulas() + (recado ? bol(recado) : '');
      var ocupado = lancando ? barra(lancando.i - 1, lancando.n, 'Lançando ' + lancando.i + ' de ' + lancando.n + ': ' + esc(lancando.nome)) : '', d = editar && doc(editar);
      h += ocupado || (d ? htmlEditor(d) : { periodo: htmlPeriodo, docs: htmlDocs, duvidas: htmlDuvidas, falta: htmlFalta, pontos: htmlPontos, pacote: htmlPacote, envio: htmlEnvio, fim: htmlFim }[passo()]());
      h += '<div class="aj-erro" id="gpErro">' + esc(erroG) + '</div>' + (espera ? '<p class="aj-pensando">' + esc(espera) + '</p>' : '');
    }
    caixa.innerHTML = h; caixa.dataset.gtela = passo() + editar; caixa.scrollTop = mesma ? y : 0;
    if (espera) caixa.querySelectorAll('button,input,select,label.aj-b1,label.aj-b2').forEach(function (b) { if (b.dataset.g !== 'sair') { b.disabled = true; if (b.tagName === 'LABEL') { b.style.opacity = '.5'; b.style.pointerEvents = 'none'; } } });
    caixa.querySelectorAll('[data-garq]').forEach(function (i) { i.addEventListener('change', function () { var fs = [].slice.call(i.files); if (fs.length) (i.dataset.garq === 'docs' ? receber(fs) : portaria(fs[0])); }); });
    var ed = el('gpEd'); if (ed && d) ligarEditor(ed, d);
    if (el('gpDatalist') && !el('listaDoc')) { el('gpDatalist').id = 'listaDoc'; el('listaDoc').innerHTML = R.docentes.map(function (x) { return '<option value="' + esc(x.nome) + '">'; }).join(''); }
  }

  // ---------- leitura ----------
  function receber(fs) {
    var bons = [], ruins = [], ja = 0; espera = 'Guardando os arquivos…'; erroG = ''; desenhar();
    fs.reduce(function (p, f) {
      return p.then(function () {
        if (f.size > MAX) { ruins.push(f.name + ' (passa de 10 MB)'); return; }
        if (!/^image\/|pdf$/.test(f.type) && !/\.pdf$/i.test(f.name)) { ruins.push(f.name + ' (salve em PDF)'); return; }
        return impressao(f).then(function (k) { var d = doc(k); if (d && ['descartado', 'erro'].indexOf(d.sit) === -1) { ja++; return; } delete filaErro[k]; if (d) d.sit = ''; return guardarArq(k, f).then(function () { bons.push(k); }); });
      });
    }, Promise.resolve()).then(contarFila).then(function () {
      espera = ''; V.estado.passo = 'docs'; recado = [ja ? n1(ja, 'arquivo já estava', 'arquivos já estavam') + ' na lista.' : '', ruins.length ? 'Não aceitei: ' + esc(ruins.join(', ')) + '.' : ''].filter(Boolean).join('<br>');
      chama('progGuiaEstado', { estado: { passo: 'docs' } }).catch(function () {});
      if (bons.length) ler(); else desenhar();
    }).catch(falha);
  }
  function ler() {
    if (lendo || lancando || montando) return; parar = false; erroG = ''; lendo = { i: 1, n: restam || 1, nome: '…' }; desenhar();
    var feitos = 0;
    var um = function () {
      return filaArqs().then(function (l) {
        l = l.filter(function (o) { return !filaErro[o.k] && (doc(o.k) || {}).sit !== 'erro'; }); restam = l.length;
        if (!l.length || parar) return; var o = l[0]; lendo = { i: feitos + 1, n: feitos + l.length, nome: o.nome }; desenhar();
        return lerUm(o, 0).then(function () { feitos++; return tirarArq(o.k); }).then(um);
      });
    };
    (proprio() ? tokenDrive() : Promise.resolve()).then(um).then(function () { return ''; }, function (e) { return e.message; }).then(function (er) {
      var parou = parar; lendo = null; parar = false;
      return chama('progGuiaAbrir').then(function (v) { V = v; return contarFila(); }).then(function () {
        if (/cota diária/i.test(er)) { recado = '<b>A cota de hoje da IA acabou.</b> Li ' + feitos + '; ' + (restam === 1 ? 'falta 1' : 'faltam ' + restam) + '. Volte amanhã, neste mesmo navegador, e clique em Continuar a leitura.'; er = ''; } else if (parou && restam) recado = 'Parei. Está tudo guardado.';
        erroG = er; desenhar();
      });
    }).catch(falha);
  }
  function lerUm(o, tent) {
    var f = o.f, b64 = '', tipo = o.tipo || (/\.pdf$/i.test(o.nome) ? 'application/pdf' : 'image/jpeg');
    return lerArquivo(f).then(function (x) { b64 = x; return api('progAnalisar', { nome: o.nome, dados: b64, mime: tipo, todos: true }); }).then(function (l) {
      if (l.duplicado) return { novo: 1, estado: 'repetido', nome: o.nome, jaEm: l.duplicado };
      (l.itens || []).forEach(function (it) { if (it.indexacao && it.indexacao.id) it.dados.indexacaoId = it.indexacao.id; });
      var d = { novo: 1, ok: {}, estado: 'lido', nome: o.nome, arquivoId: l.arquivoId, arquivoNome: l.arquivoNome, url: l.arquivoUrl, documento: l.documento, resumo: l.resumo, duvida: l.duvida, erro: '', itens: l.itens.map(function (it) { return { aba: it.aba, chave: it.chave, dados: it.dados }; }) };
      if (!proprio()) return d;
      return pastaCompDrv().then(function (p) { return drvSalvar(p.id, o.nome, f, tipo, '', true); }).then(function (g) { d.arquivoId = g.id; d.arquivoNome = g.name; d.url = g.webViewLink; return d; });
    }).then(function (d) { return chama('progGuiaDoc', { k: o.k, doc: d, leve: true }); }).catch(function (e) {
      var m = e.message || '';
      if (/mesmo minuto/.test(m) && tent < 4) { lendo.aviso = 'O Google pediu uma pausa de 1 minuto. Continuo sozinho.'; desenhar(); return new Promise(function (ok) { setTimeout(ok, 60000); }).then(function () { lendo.aviso = ''; if (parar) throw new Error('Parei durante a pausa.'); return lerUm(o, tent + 1); }); }
      if (/Failed to fetch|NetworkError|Load failed|OCUPADO/i.test(m) && tent < 2) return new Promise(function (ok) { setTimeout(ok, 5000); }).then(function () { return lerUm(o, tent + 1); });
      if (/cota diária|mesmo minuto|sess[aã]o|chave|Google Drive|internet|Failed to fetch|NetworkError|Load failed|ocupado|Parei/i.test(m)) throw /Failed|Network|Load failed/i.test(m) ? new Error('Sem internet agora. Os arquivos estão guardados: clique em Continuar a leitura.') : e;
      filaErro[o.k] = 1;   // problema deste arquivo só: separa e segue (o arquivo fica para tentar de novo)
      return chama('progGuiaDoc', { k: o.k, doc: { estado: 'erro', nome: o.nome, erro: m.slice(0, 200) }, leve: true }).then(function () { return guardarErro(o); });
    });
  }
  var guardados = {}; function guardarErro(o) { guardados[o.k] = o.f; }

  // ---------- lançar, desfazer, responder ----------
  function atualizarPagina() { return api('progAbrir').then(function (r) { atualizarParcial(r); }); }
  function destacar(ids) {
    var l = ids.map(function (i) { return document.querySelector('[data-itemrow="' + i + '"]'); }).filter(Boolean); if (!l.length) return;
    l[0].scrollIntoView({ behavior: 'smooth', block: 'center' }); l.forEach(function (x) { x.style.outline = '3px solid #F5C518'; setTimeout(function () { x.style.outline = ''; }, 6000); });
  }
  function lancar() {
    var l = com('pronto'), ids = []; if (!l.length || lancando || lendo) return; parar = false; erroG = ''; recado = '';
    var i = 0, um = function () { if (i >= l.length || parar) return Promise.resolve(); var d = l[i++]; lancando = { i: i, n: l.length, nome: d.documento || d.nome }; desenhar(); return chama('progGuiaLancar', { k: d.k }).then(function (r) { ids = ids.concat(r.ids); d.sit = 'lancado'; }).then(um); };
    um().then(function () { return ''; }, function (e) { return e.message; }).then(function (er) {
      var parou = parar && i < l.length; parar = false;
      return Promise.all([chama('progGuiaAbrir'), atualizarPagina()]).then(function (x) {
        V = x[0]; lancando = null; verAntes = false; destacar(ids);
        var n = l.filter(function (d) { return d.sit === 'lancado'; }).length, t = '<b>✓ ' + n1(n, 'documento lançado', 'documentos lançados') + '.</b> Você tem ' + num(R.resumo.total) + ' pontos. Para desfazer, abra "Lançados" em Documentos.';
        if (er || parou) { ir('docs', n ? t : ''); erroG = er; desenhar(); } else ir(restam ? 'docs' : duvidas().length ? 'duvidas' : 'falta', t);
      });
    }).catch(function (e) { lancando = null; falha(e); });
  }
  function responder(k, d) { var f = { ok: d.ok }; if (d.itens) f.itens = d.itens; if (d.estado) f.estado = d.estado; return faz('Guardando…', function () { return chama('progGuiaDoc', { k: k, doc: f }); }).then(function (v) { V = v; editar = ''; desenhar(); }).catch(falha); }
  function cru(d) { return d.itens.map(function (it) { return { aba: it.aba, chave: it.chave, dados: Object.assign({}, it.dados) }; }); }
  function dataOk(t) { var m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if (!m) return false; var x = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), 12); return x.getDate() === Number(m[1]) && x.getMonth() === Number(m[2]) - 1 && Number(m[3]) > 1950; }
  function informarData(k, i) {
    var a = val('gpIni'), b = val('gpFim'), l = cru(doc(k)), d = l[i].dados;
    if (/^(19|20)\d\d$/.test(a) && !b && l[i].aba !== 'ori') d.ano = Number(a);
    else if (!dataOk(a)) return falha(new Error('Escreva a data completa, assim: 05/03/2025' + (l[i].aba === 'ori' ? '.' : ', ou só o ano.')));
    else if (b && !dataOk(b)) return falha(new Error('Confira a data do fim.'));
    else if (b && a.split('/').reverse().map(function (x) { return ('0' + x).slice(-4).padStart(4, '0'); }).join('') > b.split('/').reverse().map(function (x) { return ('0' + x).slice(-4).padStart(4, '0'); }).join('')) return falha(new Error('O fim está antes do começo.'));
    else { d.inicio = a; if (b) d.fim = b; }
    responder(k, { itens: l });
  }
  function ligarEditor(box, d) {
    box.querySelectorAll('[data-ixcola],[data-ixmsg]').forEach(function (x) { x.style.display = 'none'; });   // print de indexação: continua em Meus certificados
    box.querySelectorAll('select').forEach(function (s) { s.style.maxWidth = '100%'; });
    d.itens.concat(d.itens.length ? [] : [{ dados: {} }]).forEach(function (it, i) {
      var re = function () { recalcularLinha(box, i, it); }, s = box.querySelector('[data-chave="' + i + '"]'); if (s) s.addEventListener('change', re);
      box.querySelectorAll('[data-li="' + i + '"]').forEach(function (x) { x.addEventListener('input', re); });
    });
  }
  function salvarEditor(k) {
    var box = el('gpEd'), d = doc(k), base = d.itens.length ? d.itens : [{ dados: {} }];
    var l = base.map(function (it, i) {
      if (!box.querySelector('[data-usar="' + i + '"]').checked) return null;
      var ch = box.querySelector('[data-chave="' + i + '"]').value, dd = Object.assign({}, it.dados);
      box.querySelectorAll('[data-li="' + i + '"]').forEach(function (x) { var v = x.value.trim(); dd[x.dataset.c] = /^-?\d+([.,]\d+)?$/.test(v) ? Number(v.replace(',', '.')) : v; });
      var u = box.querySelector('[data-ixusar="' + i + '"]'); if (u && !u.checked) delete dd.indexacaoId;
      if (ch === 'doc') return { aba: 'doc', chave: 'doc', dados: dd };
      if (/^ori_/.test(ch)) { dd.tipo = Number(ch.slice(4)); return { aba: 'ori', chave: 'ori', dados: dd }; }
      return { aba: (R.catalogo.itens[ch] || ['comp'])[0], chave: ch, dados: dd };
    }).filter(Boolean);
    if (!l.length) return falha(new Error('Marque pelo menos um item, ou use Deixar de fora.'));
    responder(k, { itens: l, ok: { leitura: 1 } });
  }

  // ---------- pacote ----------
  function carregarPac() { espera = 'Carregando…'; Promise.resolve(carregarPacote()).then(function () { espera = ''; if (!PAC) throw new Error('Não consegui abrir o pacote agora. Recarregue a página.'); desenhar(); }).catch(falha); }
  function recarregarPac() { return Promise.resolve(carregarPacote()); }
  function portaria(f) {
    faz('Enviando a portaria…', function () { return (/^image\//.test(f.type) ? imagemParaPdf(f) : lerArquivo(f)).then(function (b) { return salvarGerado({ nome: '2 - Portaria da última progressão.pdf', dados: b, mime: 'application/pdf' }); }).then(recarregarPac); }).then(desenhar).catch(falha);
  }
  function salvarPerfil(p) { return faz('Salvando…', function () { return api('progPerfil', { perfil: p }).then(function (r) { atualizarParcial(r); return recarregarPac(); }); }).then(desenhar).catch(falha); }
  function montar() {
    var l = [].filter.call(caixa.querySelectorAll('[data-gpeca]'), function (x) { return x.checked; }).map(function (x) { return Number(x.dataset.gpeca); }), cpf = val('gpCpf'), ata = val('gpAta');
    if (l.indexOf(6) !== -1 && !ata) l = l.filter(function (n) { return n !== 6; });
    if (!l.length) return falha(new Error('Marque pelo menos uma peça.'));
    if (ata && !dataOk(ata)) return falha(new Error('Confira a data da reunião: dd/mm/aaaa.'));
    if (cpf && cpf.replace(/\D/g, '').length !== 11) return falha(new Error('O CPF tem 11 números.'));
    parar = false; erroG = ''; recado = ''; montado = null; confere = null; var res = [], i = 0;
    var fz = {
      1: function (m) { if (el('protCpf')) el('protCpf').value = cpf; return gerarProtocolo(m).then(function (r) { if (el('protCpf')) el('protCpf').value = ''; return r; }, function (e) { if (el('protCpf')) el('protCpf').value = ''; throw e; }); },
      3: function () { return api('progGerarRad').then(function (r) { return salvarRetornado(r).then(function () { return r && r.aviso; }); }); },
      4: function (m) { return montarComprovantes(m); }, 5: function (m) { return completarPerfilCCO().then(function () { return preencherCCO(m); }); }, 6: function () { return gerarAta(ata); }
    };
    var um = function () {
      if (i >= l.length || parar) return Promise.resolve(); var n = l[i++], x = { nome: PECAS[n] }, t = 'Peça ' + i + ' de ' + l.length + ': ' + PECAS[n]; montando = { i: i - 1, n: l.length, txt: t }; desenhar();
      return Promise.resolve().then(function () { return fz[n](function (m) { montando.txt = t + '<br><span class="aj-cinza">' + m + '</span>'; desenhar(); }); }).then(function (av) { if (typeof av === 'string') x.aviso = av; }, function (e) { x.erro = e.message; }).then(function () { res.push(x); return um(); });
    };
    (proprio() ? tokenDrive() : Promise.resolve()).then(um).then(recarregarPac).then(function () { cpf = ''; montando = null; parar = false; montado = res; desenhar(); var pr = res.filter(function (x) { return !x.erro; }).map(function (x) { return x.nome; }); if (pr.length && window.PossoAjudar && !R.simulando) window.PossoAjudar.feito('prog', 'Montei o pacote da progressão: ' + pr.join(', '), null, 'progressao.html'); }).catch(function (e) { montando = null; falha(e); });
  }
  function mostrar(sel) { var x = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!x) return; if (document.documentElement.clientWidth < 900 && window.PossoAjudar) window.PossoAjudar.fechar(); x.scrollIntoView({ behavior: 'smooth', block: 'start' }); x.style.outline = '3px solid #F5C518'; setTimeout(function () { x.style.outline = ''; }, 5000); }

  function clique(ev) {
    var t = ev.target.closest ? ev.target.closest('[data-g]') : null; if (!t || t.disabled) return; var a = t.dataset.g, k = t.dataset.gk;
    if (a === 'sair') return sairGuia && sairGuia();
    if (a === 'parar') { parar = true; desenhar(); return; }
    if (espera || lendo || lancando || montando || confere === 'indo') return;
    if (a === 'tentar') return carregar();
    if (a === 'ir') { if (passo() === 'periodo' && V.estado.ciclo !== V.ciclo && k !== 'periodo') return falha(new Error('Primeiro confirme o período.')); if (k !== 'pacote' && k !== 'envio') return ir(k); if (k === 'pacote') { montado = null; confere = null; } ir(k); if (!espera) { carregarPac(); desenhar(); } return; }
    if (a === 'tentarpac') { erroG = ''; return desenhar(); }
    if (a === 'persim') return faz('Guardando…', function () { return chama('progGuiaEstado', { estado: { passo: 'docs', ciclo: V.ciclo } }); }).then(function (e) { V.estado = e; desenhar(); }).catch(falha);
    if (a === 'corrper' || a === 'voltarper') { formPeriodo = a === 'corrper'; erroG = ''; return desenhar(); }
    if (a === 'periodo') {
      var ad = val('gpAdm'), an = val('gpAno'); if (!dataOk(ad)) return falha(new Error('Escreva a data de admissão completa, assim: 05/03/2012.')); if (!/^20\d\d$/.test(an)) return falha(new Error('Escreva o ano da progressão com 4 números.'));
      return faz('Salvando…', function () { return api('progPerfil', { perfil: { admissao: ad, anoProgressao: an } }).then(function (r) { R = r; window.desenhar(); return chama('progGuiaAbrir'); }); }).then(function (v) { V = v; formPeriodo = false; desenhar(); }).catch(falha);
    }
    if (a === 'ler') return ler();
    if (a === 'esquecer') { if (!window.confirm('Deixar de fora os arquivos que ainda não foram lidos?')) return; return filaArqs().then(function (l) { return Promise.all(l.map(function (o) { return tirarArq(o.k); })); }).then(contarFila).then(desenhar); }
    if (a === 'deNovo') { filaErro[k] = 0; doc(k).sit = ''; return filaArqs().then(function (l) { if (!l.some(function (o) { return o.k === k; }) && guardados[k]) return guardarArq(k, guardados[k]); if (!l.some(function (o) { return o.k === k; })) throw new Error('O arquivo não está mais neste navegador. Escolha de novo em Mais documentos.'); }).then(contarFila).then(ler).catch(function (e) { doc(k).sit = 'erro'; falha(e); }); }
    if (a === 'ver') { verAntes = !verAntes; return desenhar(); }
    if (a === 'lancar') return lancar();
    if (a === 'desfazer') { var d0 = doc(k); if (!window.confirm('Tirar da sua RAD ' + n1(d0.ids.length, 'item', 'itens') + ' de "' + (d0.documento || d0.nome) + '"? O arquivo continua guardado.')) return; return faz('Desfazendo…', function () { return chama('progGuiaDesfazer', { k: k }).then(function (v) { V = v; return atualizarPagina(); }); }).then(desenhar).catch(falha); }
    if (a === 'devolver') return responder(k, { estado: 'lido' });
    if (a === 'corrigir') { editar = k; erroG = ''; return desenhar(); }
    if (a === 'cancelaEd') { editar = ''; erroG = ''; return desenhar(); }
    if (a === 'salvarEd') return salvarEditor(k);
    if (a === 'fora') { var dd = doc(k); if (proprio() && dd.arquivoId && dd.sit !== 'erro') drvLixeira(dd.arquivoId).catch(function () {}); tirarArq(k); return responder(k, { estado: 'descartado' }); }
    if (a === 'adiar') { adiadas[k] = 1; return desenhar(); }
    if (a === 'rever') { adiadas = {}; return desenhar(); }
    if (a === 'data') return informarData(k, Number(t.dataset.gi));
    if (a === 'sem') { var l = cru(doc(k)); l[Number(t.dataset.gi)].dados.semestre = t.dataset.gv; return responder(k, { itens: l }); }
    if (a === 'okfora' || a === 'okparecido' || a === 'okleitura') { var o = {}; o[a.slice(2)] = 1; return responder(k, { ok: o }); }
    if (a === 'sonovos') { var dn = doc(k); return responder(k, { itens: cru(dn).filter(function (_, j) { return !dn.parecidos.some(function (q) { return q.i === j; }); }), ok: { parecido: 1 } }); }
    if (a === 'anexar') { var x = doc(k); return faz('Guardando junto…', function () { return api('progAnexarComprovante', { itemId: t.dataset.gv, arquivoId: x.arquivoId, arquivoNome: x.arquivoNome, documento: x.documento }).then(function () { return chama('progGuiaDoc', { k: k, doc: { estado: 'anexado' } }); }); }).then(function (v) { V = v; desenhar(); }).catch(falha); }
    if (a === 'naotenho') { V.estado.nao = V.estado.nao || {}; V.estado.nao[k] = 1; recado = ''; desenhar(); return chama('progGuiaEstado', { estado: { nao: V.estado.nao } }).catch(falha); }
    if (a === 'pularpac') { pularPac[k] = 1; erroG = ''; return desenhar(); }
    if (a === 'cco') { var c = [val('gpM0'), val('gpM1'), val('gpM2')], ch = val('gpCh'); if (!c[0] || !c[1] || !c[2] || !ch) return falha(new Error('Preencha os 3 membros e a chefia, ou clique em Ainda não sei.')); if (c[0] === c[1] || c[1] === c[2] || c[0] === c[2]) return falha(new Error('Os 3 membros precisam ser pessoas diferentes.')); return salvarPerfil({ cco: c, chefia: ch, chefiaSiape: (docentePorNome(ch) || {}).siape || '' }); }
    if (a === 'contato') { var p = {}, si = val('gpSia'); if (val('gpEmail')) p.email = val('gpEmail'); if (val('gpCel')) p.celular = val('gpCel'); if (si) { if (!/^\d{5,8}$/.test(si)) return falha(new Error('O SIAPE tem só números.')); p.chefiaSiape = si; } if (!Object.keys(p).length) return falha(new Error('Preencha um campo ou clique em Pular.')); pularPac.contato = 1; return salvarPerfil(p); }
    if (a === 'montar') return montar();
    if (a === 'refazer') { montado = null; confere = null; return desenhar(); }
    if (a === 'conferir') { confere = 'indo'; desenhar(); return Promise.resolve(window.conferir()).then(function (r) { if (!r) throw new Error('A conferência não terminou. Veja o motivo na página, no passo 7 do pacote.'); confere = r; desenhar(); }).catch(function (e) { confere = null; falha(e); }); }
    if (a === 'mostrarcco') { var q = document.querySelector('[data-cco]'); return mostrar(q && q.closest('.caixa')); }
    if (a === 'mostrarass') { var as = el('assVarios'); return mostrar(as && as.parentNode.parentNode.parentNode); }
    if (a === 'mostrarmail') { var m = el('detEmailCCO'); if (m) { m.open = true; for (var pai = m.parentNode; pai && pai !== document.body; pai = pai.parentNode) if (pai.tagName === 'DETAILS') pai.open = true; } return mostrar(m || '#pacoteBox'); }
    if (a === 'concluir') return ir('fim');
    if (a === 'recomecar') { if (!window.confirm('Começar outra progressão? O que já foi lançado continua na sua RAD; só esta lista é limpa.')) return; return faz('Limpando…', function () { return chama('progGuiaRecomecar'); }).then(function (v) { V = v; PASSO0(); desenhar(); }).catch(falha); }
  }
  function PASSO0() { adiadas = {}; pularPac = {}; montado = null; confere = null; verAntes = false; editar = ''; formPeriodo = false; }
  function carregar() {
    erroG = ''; desenhar(); var t = 0;
    (function esperar() {   // a página ainda pode estar carregando os dados da progressão
      if (!R && t++ < 60) return setTimeout(esperar, 500); if (!R) return falha(new Error('A página da Progressão não carregou. Recarregue e tente de novo.'));
      chama('progGuiaAbrir').then(function (v) { V = v; if (V.estado.ciclo !== V.ciclo) V.estado.passo = 'periodo'; else if (volta) V.estado.passo = 'docs'; return contarFila(); }).then(function () { if (proprio()) carregarGis().catch(function () {}); desenhar(); }).catch(falha);
    })();
  }
  // depois de assinar ou enviar na página, o passo Assinatura se atualiza sozinho
  setInterval(function () { if (!caixa || !V || passo() !== 'envio' || !PAC || espera) return; var s = (PAC.arquivos || []).map(function (a) { return a.nome + a.em; }).join('|'); if (s !== assinatura) { assinatura = s; desenhar(); } }, 2000);

  window.FazerProgressao = {
    abrir: function (box, sair, textoVolta) {   // textoVolta: aberto de dentro do plano e relatório, direto nos documentos
      sairGuia = sair; volta = textoVolta || ''; if (caixa !== box) { caixa = box; box.addEventListener('click', clique); }
      if (typeof ABA !== 'undefined' && ABA !== 'prog') trocarAba('prog');
      if (volta && V && V.estado.ciclo === V.ciclo) ir('docs'); else if (V) desenhar(); else carregar();
    },
    fechar: function () { if (caixa) { caixa.removeEventListener('click', clique); caixa = null; } },
    _faltas: faltas,
    ui: { el: el, n1: n1, bol: bol, bt: bt, bts: bts, inp: inp, val: val, mostrar: mostrar }   // as mesmas peças de tela no fazer-anual.js
  };
})();
