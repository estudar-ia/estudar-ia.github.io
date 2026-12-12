/* =====================================================================
   "📚 Cuidar das minhas turmas" — etapa 5 do assistente que faz pelo professor (12/12/2026).
   No Aula por IA e na Prova por IA, dentro da janela do 💡 Posso ajudar? (quem abre e fecha é o ajudar.js).
   O servidor (turmasGuia) calcula o que está pendente em cada turma; aqui aparece UMA pendência de cada vez.
   Não tem caminho próprio: grava pelas mesmas ações das páginas, só depois do clique em "Autorizar".
   Nota, presença e "não fez a prova" nunca são supostas: quem informa é o professor.
   Nunca cria nem muda questões de prova: para isso abre a tela de sempre.
   ===================================================================== */
(function () {
  var D = null, caixa = null, sairGuia = null, disc = '', espera = '', erroG = '', recado = '', desfaz = null, modo = '', faltou = {}, pontos = {}, conf = null, parar = false, tocando = '', foco = '', lista = false;
  var PARTES = [['aulas', 'Aulas'], ['provas', 'Provas'], ['notas', 'Notas']], NAPROVA = /provas\.html$/.test(location.pathname);
  var dep = {}; try { dep = JSON.parse(sessionStorage.getItem('ft_depois') || '{}'); } catch (e) { /* segue */ }   // "deixar para depois": vale até fechar o navegador

  function el(id) { return document.getElementById(id); }
  function n1(n, um, varios) { return n + ' ' + (n === 1 ? um : varios); }
  function bol(h) { return '<div class="aj-msg aj-ia aj-larga">' + h + '</div>'; }
  function bt(a, t, c, k) { return '<button type="button" class="' + (c || 'aj-b1') + '" data-g="' + a + '"' + (k !== undefined ? ' data-gk="' + esc(k) + '"' : '') + '>' + t + '</button>'; }
  function bts() { return '<div class="aj-bts">' + [].slice.call(arguments).join('') + '</div>'; }
  function cinza(t) { return '<span class="aj-cinza">' + t + '</span>'; }
  function nt(n) { return n === null || n === undefined ? '—' : String(Math.round(Number(n) * 100) / 100).replace('.', ','); }
  function primeiro(l) { return l.length > 2 ? l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1] : l.join(' e '); }
  function erroDe(e) { var m = e && e.message || String(e), s = m.match(/^SEGUNDA:(\d+):(\d+)/); if (s) return Number(s[1]) ? 'As duas IAs discordaram em ' + n1(Number(s[1]), 'questão', 'questões') + '. Decida antes, abrindo a correção, e depois libere.' : 'A segunda opinião da IA ainda não terminou. Espere alguns minutos.'; return /Failed to fetch|NetworkError|Load failed/i.test(m) ? 'Sem internet agora. Confira e tente de novo.' : /OCUPADO/.test(m) ? 'O sistema está ocupado. Tente de novo em um minuto.' : m; }
  function falha(e) { espera = ''; erroG = erroDe(e); desenhar(); if (window.PossoAjudar) window.PossoAjudar.anotar('turmas', 'erro', (atual() || {}).tipo || '', erroG); }
  function gravando() { return !NAPROVA && typeof G !== 'undefined' && G.fase === 'gravando'; }

  // ---------- qual é a próxima pergunta ----------
  function turma() { return D && D.turmas.filter(function (t) { return t.id === disc; })[0] || null; }
  function ordenar(itens, adiados, pf) {   // a ordem vem do servidor; a parte escolhida pelo professor vem antes; o que ficou para depois sai
    var l = itens.filter(function (i) { return !adiados[i.k]; }); return pf ? l.filter(function (i) { return i.parte === pf; }).concat(l.filter(function (i) { return i.parte !== pf; })) : l;
  }
  function fila(t) { return ordenar(t.itens, dep, foco); }
  function atual() { var t = turma(); return t ? fila(t)[0] || null : null; }
  function paginaDe(i) { return i.parte === 'provas' ? 'provas' : i.tipo === 'final' && NAPROVA ? 'provas' : 'aulas'; }
  function aqui(i) { return paginaDe(i) === (NAPROVA ? 'provas' : 'aulas'); }

  function receber(x) { D = x; var tm = turma(); if (tm && !tm.itens.length && x.disc === disc) api('turmasGuia', { estado: { disc: '' } }).catch(function () {});   // acabou: não fica como "parou no meio"
    modo = ''; conf = null; faltou = {}; pontos = {}; lista = false; }
  function ler(estado) { return api('turmasGuia', estado ? { estado: estado } : {}).then(function (x) { receber(x); return x; }); }
  // grava pela ação da página, relê o que falta e mostra a mudança na tela ao lado
  // reg = { titulo, volta }: entra na lista ✓ Feito. Com o registro, o Desfazer é feito pelo servidor, que confere se nada mudou depois
  function faz(txt, fn, msg, volta, reg) {
    espera = txt; erroG = ''; recado = ''; desfaz = null; desenhar();
    return fn().then(function (r) { var m = typeof msg === 'function' ? msg(r) : msg, v = volta; return Promise.all([ler(), reg && window.PossoAjudar ? window.PossoAjudar.feito('turmas', reg.titulo, reg.volta, NAPROVA ? 'provas.html' : 'aulas.html') : '']).then(function (x) { var id = x[1]; espera = ''; recado = m || ''; desfaz = !v ? null : id ? function () { return api('assistenteDesfazer', { id: id }); } : v; if (m) pagina(true); desenhar(); }); }).catch(falha);
  }
  var DISPENSA = { cham: function (i) { return 'Aula ' + i.numero + ' fica sem chamada'; }, ata: function (i) { return 'Aula ' + i.numero + ' fica sem ata'; }, diario: function () { return 'Diário já lançado no portal'; }, pub: function (i) { return i.titulo + ' fica como rascunho'; }, fotos: function (i) { return 'Não fizeram ' + i.titulo + ': ' + i.alunos.join(', '); }, fecho: function () { return 'Resultado da turma conferido'; } };
  function nome() { return ' · ' + (turma() || {}).nome; }
  function nao(ks, msg) { var d = disc, i = atual(), tt = ks.length > 1 ? ks.length + ' aulas ficam sem chamada' : i && DISPENSA[i.tipo] ? DISPENSA[i.tipo](i) : 'Pendência dispensada'; return faz('Guardando…', function () { return api('turmasGuia', { estado: { nao: ks } }); }, msg, function () { return api('turmasGuia', { estado: { disc: d, sim: ks } }); }, { titulo: tt + nome(), volta: { tipo: 'nao', ks: ks } }); }
  function depois(ks) { ks.forEach(function (k) { dep[k] = 1; }); try { sessionStorage.setItem('ft_depois', JSON.stringify(dep)); } catch (e) { /* segue */ } recado = ''; erroG = ''; desfaz = null; modo = ''; conf = null; pontos = {}; faltou = {}; pagina(); desenhar(); }

  // ---------- a página ao lado ----------
  var vista = '';
  function pagina(forca) {   // mostra na página a parte de que a conversa está falando (no celular a janela cobre a página: só quando o professor pede)
    var i = atual(), t = turma(); if (!t || gravando() || (document.documentElement.clientWidth < 900 && forca !== 'mesmo')) return Promise.resolve();
    if (NAPROVA) {
      var q = 'p|' + disc; if (typeof discSel === 'undefined' || (!forca && vista === q)) return Promise.resolve(); vista = q; return abrirDiscProva();
    }
    var aba = !i ? '' : i.tipo === 'insc' ? 'insc' : i.parte === 'notas' ? 'notas' : i.parte === 'aulas' ? 'hist' : ''; if (!aba) return Promise.resolve();
    var v = aba + '|' + disc; if (!forca && vista === v) return Promise.resolve(); vista = v;
    try { escolherDisc(disc); abrirAba(aba); } catch (e) { /* a conversa segue sem a página */ } return Promise.resolve();
  }
  function abrirDiscProva() {
    discSel = disc; document.querySelectorAll('#profTopo [data-disc]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.disc === disc)); });
    return Promise.resolve(listarProvas());
  }
  function mostrar(x) { x = typeof x === 'string' ? document.querySelector(x) : x; if (!x) return; if (document.documentElement.clientWidth < 900 && window.PossoAjudar) window.PossoAjudar.fechar(); x.scrollIntoView({ behavior: 'smooth', block: 'start' }); x.style.outline = '3px solid #F5C518'; setTimeout(function () { x.style.outline = ''; }, 5000); }
  function mudarPagina(p, extra) {
    if (gravando()) return falha(new Error('Há uma aula sendo gravada. Encerre a aula antes de sair desta página.'));
    try { sessionStorage.setItem('aj_guia', 'turmas'); sessionStorage.setItem('aj_aberto', '1'); sessionStorage.setItem('ft_disc', disc); if (extra) sessionStorage.setItem('ft_acao', extra); if (foco) sessionStorage.setItem('ft_foco', foco); } catch (e) { /* segue */ }
    location.href = p + '.html';
  }
  function abrirNaPagina(a, i) {   // abre a tela de sempre da Prova por IA, com a conversa aberta ao lado
    espera = 'Abrindo…'; erroG = ''; recado = ''; desfaz = null; desenhar();
    abrirDiscProva().then(function () {
      if (!dadosDisc || dadosDisc.disciplina.id !== disc) throw new Error('A página não carregou. Tente de novo.');
      vista = 'p|' + disc;
      if (a === 'novafinal') { formProva(null); var s = el('pItem'); if (s) { s.value = 'PF'; s.dispatchEvent(new Event('change')); } return; }
      if (a === 'prova') { var p = dadosDisc.provas.filter(function (x) { return x.id === i.prova; })[0]; if (!p) throw new Error('Esta prova não existe mais.'); formProva(p); return; }
      return Promise.resolve(abrirEntregas(i.prova)).then(function () { return a === 'entregas' ? null : abrirEntrega(a); });
    }).then(function () { espera = ''; modo = 'aberto'; desenhar(); mostrar(a !== 'novafinal' && a !== 'prova' && a !== 'entregas' && el('areaEntrega') ? '#areaEntrega' : '#areaProva'); }).catch(falha);
  }

  // ---------- telas ----------
  function pilulas(t) {
    var i = atual(); return '<div class="aj-passos">' + PARTES.map(function (p) { var n = t.itens.filter(function (x) { return x.parte === p[0]; }).length; return '<span class="' + (i && i.parte === p[0] ? 'aj-ativo' : n ? '' : 'aj-ok') + '"' + (n ? ' data-g="foco" data-gk="' + p[0] + '" role="button" tabindex="0" style="cursor:pointer"' : '') + '>' + (n ? p[1] + ' (' + n + ')' : '✓ ' + p[1]) + '</span>'; }).join('') + '</div>';
  }
  function htmlEscolha() {
    if (!D.turmas.length) return bol('<b>Você não tem disciplina em andamento.</b> Crie uma em Aula por IA → Disciplinas.');
    var com = D.turmas.filter(function (t) { return t.itens.length; }), sem = D.turmas.filter(function (t) { return !t.itens.length; });
    if (!com.length) return bol('<b>✓ Nada pendente nas suas turmas.</b> Conferi inscrições, chamada, atas, diário, provas, vistas e notas de ' + primeiro(sem.map(function (t) { return esc(t.nome); })) + '.');
    return bol('<b>Vou resolver com você o que está pendente nas suas turmas:</b> aulas, provas e notas, uma coisa de cada vez. Nada é gravado nem liberado sem você autorizar.<br><b>Por qual começamos?</b>') +
      '<div class="aj-ops">' + com.map(function (t) { return bt('disc', esc(t.nome) + ' ' + cinza(n1(t.itens.length, 'pendência', 'pendências')), 'aj-b2', t.id); }).join('') + '</div>' + (sem.length ? '<div class="aj-cinza">✓ Nada pendente em ' + primeiro(sem.map(function (t) { return esc(t.nome); })) + '.</div>' : '');
  }
  function htmlFim(t) {
    var ad = t.itens.length, outras = D.turmas.filter(function (x) { return x.id !== t.id && x.itens.length; });
    return bol(ad ? '<b>Por agora é só em ' + esc(t.nome) + '.</b> Você deixou ' + n1(ad, 'pendência', 'pendências') + ' para depois.' : '<b>✓ Nada pendente em ' + esc(t.nome) + '.</b>') +
      bts(outras.length ? bt('disc', 'Ir para ' + esc(outras[0].nome) + ' (' + outras[0].itens.length + ')', '', outras[0].id) : '', ad ? bt('voltardep', 'Ver o que deixei', 'aj-b2') : '', bt('sair', 'Concluir', outras.length ? 'aj-b2' : 'aj-b1'));
  }
  function aulaTxt(i) { return 'aula ' + i.numero + ', de ' + esc(i.data) + (i.tema ? ' (' + esc(i.tema) + ')' : ''); }
  function provaTxt(i) { return '<b>' + esc(i.titulo) + '</b>, de ' + esc(i.data); }
  function iguais(tipo) { return fila(turma()).filter(function (x) { return x.tipo === tipo; }); }
  function tabNotas(l, abre) { return '<table class="aj-tab">' + l.map(function (a) { return '<tr><td>' + esc(a.nome) + '</td><td style="text-align:right"><b>' + nt(a.nota) + '</b></td>' + (abre ? '<td style="text-align:right">' + bt('abrir', 'ver', 'aj-lk', a.entrega) + '</td>' : '') + '</tr>'; }).join('') + '</table>'; }
  function feito(t) { return modo === 'aberto' ? bt('reler', t || 'Pronto, confira') : ''; }   // depois de abrir a tela da página, quem diz que acabou é o professor

  var TELA = {
    insc: function (i) {
      return bol('<b>' + esc(i.aluno) + ' pediu para entrar na turma.</b><br>' + cinza(esc(i.email)) + (i.semConta ? '<br>⚠ Parece ser o aluno sem conta <b>' + esc(i.semConta) + '</b>, que já está na turma. Nesse caso, use o botão <b>Vincular</b> na página: as notas dele passam para a conta.' : '') + '<br><b>É aluno seu?</b>') +
        bts(feito('Já vinculei'), i.semConta ? bt('paginsc', 'Abrir Inscrições', modo === 'aberto' ? 'aj-b2' : '') : '', bt('aprovar', i.semConta ? 'É outra pessoa, aceitar' : 'Sim, aceitar', i.semConta ? 'aj-b2' : ''), bt('recusar', 'Não, recusar', 'aj-b2'), bt('depois', 'Depois', 'aj-b2'));
    },
    cham: function (i) {
      var n = i.alunos.filter(function (a) { return faltou[a.id]; }).length, t = i.alunos.length, varias = iguais('cham').length;
      return bol('<b>Falta a chamada ' + (i.prova ? 'do dia de prova: ' : 'da ') + aulaTxt(i) + '.</b>' + (i.questoes ? '<br>⚠ Esta aula teve questões: sem a chamada, elas contam como falta e as respostas não valem nota.' : '') + '<br><b>Quem faltou?</b> Marque só os ausentes.' + (i.prova ? '<br>' + cinza('Já está presente quem teve as fotos da prova enviadas.') : '')) +
        '<div>' + i.alunos.map(function (a) { return '<label style="display:flex;gap:10px;padding:9px 0;font-size:15px;border-top:1px solid #e5e7eb;align-items:center"><input type="checkbox" data-gfalta="' + esc(a.id) + '"' + (faltou[a.id] ? ' checked' : '') + ' style="width:20px;height:20px;flex:none"><span>' + esc(a.nome) + (a.presente ? ' ' + cinza('presente') : '') + '</span></label>'; }).join('') + '</div>' +
        bts(bt('chamada', '✓ Autorizar: ' + (n ? n1(t - n, 'presente', 'presentes') + ', ' + n1(n, 'falta', 'faltas') : t === 1 ? '1 presente' : 'todos os ' + t + ' presentes')), bt('semchamada', 'Não fiz chamada', 'aj-b2'), bt('depois', 'Depois', 'aj-b2')) + (varias > 2 ? '<div>' + bt('semnenhuma', 'Não fiz chamada em nenhuma das ' + varias, 'aj-lk') + '</div>' : '');
    },
    ata: function (i) {
      if (!D.temChave) return bol('<b>A ' + aulaTxt(i) + ' está sem a ata.</b> Para a IA escrever, falta cadastrar a sua chave do Gemini.') + bts(bt('cfg', 'Abrir Configurações'), bt('depois', 'Depois', 'aj-b2'));
      var f = i.blocos - i.feitos;
      return f ? bol('<b>A ' + aulaTxt(i) + ' está sem a ata.</b> ' + (f === 1 ? '1 trecho da gravação não foi transcrito' : f + ' trechos da gravação não foram transcritos') + ', de ' + i.blocos + '.<br><b>Posso tentar de novo?</b> ' + cinza('Cerca de 1 minuto por trecho.')) + bts(bt('transcrever', '✓ Pode tentar'), i.feitos ? bt('ata', 'Fazer a ata com o que já tem', 'aj-b2') : '', bt('naok', 'Deixar sem ata', 'aj-b2'), bt('depois', 'Depois', 'aj-b2'))
        : bol('<b>A ' + aulaTxt(i) + ' já foi transcrita, mas está sem a ata.</b><br><b>Posso escrever?</b> ' + cinza('Cerca de 1 minuto.')) + bts(bt('ata', '✓ Pode escrever'), bt('naok', 'Deixar sem ata', 'aj-b2'), bt('depois', 'Depois', 'aj-b2'));
    },
    diario: function (i) { return bol('<b>' + n1(i.n, 'aula ainda não foi marcada como lançada', 'aulas ainda não foram marcadas como lançadas') + ' no diário do portal</b>' + (i.n > 1 ? ', de ' + esc(i.de) + ' a ' + esc(i.ate) : ' (' + esc(i.de) + ')') + '.<br>Abro o passo a passo: a extensão do Chrome preenche a frequência e o conteúdo por você.') + bts(bt('diario', 'Abrir o diário'), bt('naok', 'Já lancei no portal', 'aj-b2'), bt('depois', 'Depois', 'aj-b2')); },
    pub: function (i) { return bol(provaTxt(i) + ', <b>ainda não foi publicada</b>. ' + (i.passou ? 'A data já passou, e ela não entra nas notas.' : 'Os alunos ainda não a veem.') + '<br><b>Quer conferir e publicar?</b> ' + cinza('Na tela da prova, marque que ela está publicada e salve.')) + bts(feito('Já publiquei'), bt('prova', 'Abrir a prova', modo === 'aberto' ? 'aj-b2' : ''), bt('naok', 'Deixar como rascunho', 'aj-b2'), bt('depois', 'Depois', 'aj-b2')); },
    fotos: function (i) { return bol('Em ' + provaTxt(i) + ', <b>faltam as fotos de ' + n1(i.alunos.length, 'aluno', 'alunos') + '</b>, de ' + i.total + ':<br>' + i.alunos.map(esc).join('<br>') + '<br><b>' + (i.alunos.length === 1 ? 'Essa pessoa fez' : 'Eles fizeram') + ' a prova?</b>') + bts(feito('Já enviei as fotos'), bt('entregas', 'Sim, enviar as fotos', modo === 'aberto' ? 'aj-b2' : ''), bt('naofez', i.alunos.length === 1 ? 'Não fez' : 'Não fizeram', 'aj-b2'), bt('depois', 'Depois', 'aj-b2')) + cinza('Só alguns faltaram? Envie primeiro as fotos de quem fez.'); },
    erro: function (i) { return bol('<b>A prova de ' + esc(i.aluno) + ' não foi corrigida</b> (' + esc(i.titulo) + '). ' + (i.ilegivel ? 'A IA não conseguiu ler as fotos: envie fotos mais nítidas.' : 'Houve uma falha na correção: abra e peça para corrigir de novo.')) + bts(feito('Já resolvi'), bt('abrir', 'Abrir', modo === 'aberto' ? 'aj-b2' : '', i.ilegivel ? 'entregas' : i.entrega), bt('depois', 'Depois', 'aj-b2')); },
    seg: function (i) { return bol('<b>As duas IAs discordaram em ' + n1(i.n, 'questão', 'questões') + '</b> da prova de ' + esc(i.aluno) + ' (' + esc(i.titulo) + '). Você decide qual pontuação vale.') + bts(feito('Já decidi'), bt('abrir', 'Abrir a correção', modo === 'aberto' ? 'aj-b2' : '', i.entrega), bt('depois', 'Depois', 'aj-b2')); },
    vista: function (i) { return bol('<b>' + esc(i.aluno) + ' pediu vista</b> em ' + esc(i.titulo) + (i.dias > 0 ? ', há ' + n1(i.dias, 'dia', 'dias') : '') + '. Nota agora: <b>' + nt(i.nota) + '</b>.<br>Abra a correção, veja o que foi contestado, ajuste os pontos se for o caso e clique em <b>Liberar nota definitiva</b>.') + bts(feito('Já respondi'), bt('abrir', 'Abrir a correção', modo === 'aberto' ? 'aj-b2' : '', i.entrega), bt('depois', 'Depois', 'aj-b2')); },
    lib: function (i) { return bol('<b>' + n1(i.alunos.length, 'correção espera', 'correções esperam') + ' a sua conferência.</b><br>' + provaTxt(i) + '.' + (i.corrigindo ? ' ' + cinza(n1(i.corrigindo, 'prova ainda está', 'provas ainda estão') + ' em correção.') : '') + tabNotas(i.alunos, true)) + bol('<b>Posso liberar como nota provisória?</b> Os alunos desta prova veem a correção, recebem um aviso no celular e têm 7 dias para pedir vista.') + bts(bt('liberar', '✓ Autorizar e liberar'), bt('depois', 'Depois', 'aj-b2')); },
    def: function (i) { return bol('<b>O prazo de vista terminou.</b><br>' + provaTxt(i) + '.' + tabNotas(i.alunos, true)) + bol('<b>Posso fechar ' + (i.alunos.length === 1 ? 'esta nota' : 'estas ' + i.alunos.length + ' notas') + ' como definitiva' + (i.alunos.length === 1 ? '' : 's') + '?</b> ' + (i.alunos.length === 1 ? 'O aluno recebe' : 'Os alunos recebem') + ' um aviso no celular.') + bts(bt('definitiva', '✓ Autorizar e fechar'), bt('depois', 'Depois', 'aj-b2')); },
    nota: function (i) { return conf ? htmlConf(i) : htmlLancar(i); },
    final: function (i) {
      if (conf) return htmlConf(i); if (modo === 'lancar') return htmlLancar(i);
      return bol('<b>' + n1(i.alunos.length, 'aluno ficou', 'alunos ficaram') + ' de prova final</b> (média abaixo de 7):<table class="aj-tab">' + i.alunos.map(function (a) { return '<tr><td>' + esc(a.nome) + '</td><td style="text-align:right">média <b>' + nt(a.media) + '</b><br>' + cinza('precisa de ' + nt(a.precisa)) + '</td></tr>'; }).join('') + '</table>') +
        bts(feito('Já cadastrei'), i.temProva ? '' : bt('novafinal', 'Cadastrar a prova final', modo === 'aberto' ? 'aj-b2' : ''), bt('lancar', i.temProva ? 'Lançar as notas' : 'Já apliquei, lançar as notas', i.temProva ? 'aj-b1' : 'aj-b2'), bt('depois', 'Depois', 'aj-b2'));
    },
    fecho: function (i) { return bol('<b>Todas as notas estão lançadas.</b> Confira o resultado da turma:<table class="aj-tab">' + i.alunos.map(function (a) { return '<tr><td>' + esc(a.nome) + '</td><td style="text-align:right"><b>' + nt(a.final) + '</b><br>' + cinza(esc(a.situacao) + (a.pf !== null ? ' · média ' + nt(a.media) + ', final ' + nt(a.pf) : '')) + '</td></tr>'; }).join('') + '</table>') + bol('<b>Está certo?</b> ' + cinza('Depois de lançar tudo no portal, você pode encerrar a disciplina em Disciplinas → Encerrar e arquivar.')) + bts(bt('fecho', '✓ Está certo'), bt('pagnotas', 'Corrigir na página', 'aj-b2'), bt('depois', 'Depois', 'aj-b2')); }
  };
  function htmlLancar(i) {
    var dica = i.forma === 'aulas' ? 'Nenhuma aula de ' + esc(i.etapa) + ' teve questões. Lance os pontos ou, se essa atividade não existe, mude a composição da nota em Disciplinas.' : i.forma === 'prova' ? 'Vai fazer segunda chamada? Deixe em branco.' : i.forma === 'final' ? '' : 'Quem não entregou: escreva 0. Se ainda não sabe, deixe em branco.';
    return bol('<b>' + (i.alunos.length === i.total && i.total > 1 ? 'Faltam as notas de ' : n1(i.alunos.length, 'aluno está sem a nota de ', 'alunos estão sem a nota de ')) + esc(i.nome) + '</b>' + (i.etapa ? ' (' + esc(i.etapa) + ')' : '') + '.<br>Vale <b>' + n1Pts(i.valor) + '</b>: escreva de 0 a ' + nt(i.valor) + '.' + (dica ? '<br>' + cinza(dica) : '')) +
      '<div>' + i.alunos.map(function (a) { return '<label style="display:flex;gap:10px;padding:6px 0;font-size:15px;border-top:1px solid #e5e7eb;align-items:center;justify-content:space-between"><span>' + esc(a.nome) + '</span><input data-gponto="' + esc(a.id) + '" inputmode="decimal" autocomplete="off" maxlength="5" aria-label="Pontos de ' + esc(a.nome) + '" value="' + esc(pontos[a.id] || '') + '" style="width:76px;flex:none;font-size:16px;padding:7px;text-align:center;border:1px solid #b9c2d3;border-radius:8px"></label>'; }).join('') + '</div>' +
      bts(bt('conferir', 'Continuar'), i.forma === 'aulas' ? bt('composicao', 'Mudar a composição', 'aj-b2') : '', bt('depois', 'Depois', 'aj-b2'));
  }
  function n1Pts(v) { return nt(v) + (Number(v) === 1 ? ' ponto' : ' pontos'); }
  function htmlConf(i) {
    var br = i.alunos.filter(function (a) { return !conf.some(function (c) { return c.id === a.id; }); });
    return bol('<b>Vou gravar em ' + esc(i.nome) + (i.etapa ? ' (' + esc(i.etapa) + ')' : '') + ':</b><table class="aj-tab">' + conf.map(function (c) { return '<tr><td>' + esc(c.nome) + '</td><td style="text-align:right"><b>' + nt(c.p) + '</b> de ' + nt(i.valor) + '</td></tr>'; }).join('') + '</table>' + (br.length ? 'Ficam em branco: ' + primeiro(br.map(function (a) { return esc(a.nome); })) + '.' : '')) + bts(bt('gravar', '✓ Autorizar e gravar'), bt('corrigir', 'Corrigir', 'aj-b2'));
  }
  // lê o que foi escrito; texto vazio = não lança. Devolve {erro} ou {l: [{id, nome, p}]}
  function lerPontos(alunos, escrito, valor) {
    var l = [], erro = ''; alunos.forEach(function (a) { var t = String(escrito[a.id] || '').trim().replace(',', '.'); if (!t || erro) return; if (!/^\d+(\.\d+)?$/.test(t)) { erro = 'Confira a nota de ' + a.nome + ': use só números.'; return; } if (Number(t) > valor + 1e-9) { erro = 'A nota de ' + a.nome + ' passa de ' + nt(valor) + '.'; return; } l.push({ id: a.id, nome: a.nome, p: Number(t) }); });
    return erro ? { erro: erro } : !l.length ? { erro: 'Escreva pelo menos uma nota, ou toque em Depois.' } : { l: l };
  }
  function nota10De(p, valor) { return String(Math.round(p * 10 / valor * 10000) / 10000); }   // pontos → escala de 0 a 10, como a aba Notas grava

  function desenhar() {
    if (!caixa) return; var t = turma(), i = atual(), tela = disc + '|' + (i ? i.k : '') + '|' + modo + (conf ? 'c' : ''), y = caixa.scrollTop, mesma = caixa.dataset.gtela === tela, h = '<button type="button" class="aj-lk aj-volta" data-g="sair">← voltar à conversa</button>';
    if (!D) h += '<p class="aj-pensando">' + (erroG ? '' : 'Conferindo as suas turmas…') + '</p>' + (erroG ? '<div class="aj-erro">' + esc(erroG) + '</div>' + bts(bt('tentar', 'Tentar de novo')) : '');
    else {
      h += (t ? '<div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline"><b>' + esc(t.nome) + '</b>' + (D.turmas.length > 1 ? bt('trocar', 'outra turma', 'aj-lk') : '') + '</div>' + pilulas(t) : '') + (recado ? bol(recado + (desfaz ? ' ' + bt('desfazer', 'Desfazer', 'aj-lk') : '')) : '');
      if (tocando) h += bol('<b>' + esc(espera) + '</b><br>' + cinza(parar ? 'Parando depois deste…' : 'Deixe esta aba aberta.')) + (parar ? '' : bts(bt('parar', '⏸ Parar', 'aj-b2')));
      else h += !t ? htmlEscolha() : !i ? htmlFim(t) : aqui(i) ? TELA[i.tipo](i) : htmlMudar(t, i);
      h += '<div class="aj-erro" id="ftErro">' + esc(erroG) + '</div>' + (espera && !tocando ? '<p class="aj-pensando">' + esc(espera) + '</p>' : '');
    }
    caixa.innerHTML = h; caixa.dataset.gtela = tela; caixa.scrollTop = mesma ? y : 0;
    if (erroG && el('ftErro') && el('ftErro').scrollIntoView) el('ftErro').scrollIntoView({ block: 'nearest' });
    if (espera) { caixa.querySelectorAll('button,input').forEach(function (b) { if (b.dataset.g !== 'sair' && b.dataset.g !== 'parar') b.disabled = true; }); var p = caixa.querySelector('.aj-pensando'); if (p) p.scrollIntoView({ block: 'nearest' }); }
    caixa.querySelectorAll('[data-gfalta]').forEach(function (c) { c.addEventListener('change', function () { if (c.checked) faltou[c.dataset.gfalta] = 1; else delete faltou[c.dataset.gfalta]; desenhar(); }); });
    caixa.querySelectorAll('[data-gponto]').forEach(function (c) { c.addEventListener('input', function () { pontos[c.dataset.gponto] = c.value; }); });
  }
  function htmlMudar(t, i) {
    var n = fila(t).filter(function (x) { return paginaDe(x) === paginaDe(i); }).length;
    return NAPROVA ? bol('<b>Nas provas, por agora é só.</b> ' + (n === 1 ? 'Falta 1 coisa' : 'Faltam ' + n + ' coisas') + ' no Aula por IA.') + bts(bt('mudar', 'Continuar no Aula por IA', '', 'aulas')) : bol('<b>Agora, as provas: ' + n1(n, 'pendência', 'pendências') + '.</b> Isso fica na Prova por IA. Vou junto com você.') + bts(bt('mudar', 'Continuar na Prova por IA', '', 'provas'), bt('depprovas', 'Depois', 'aj-b2'));
  }

  // ---------- ações ----------
  function transcrever(i) {
    var l = i.ordens.slice(), n = 0, ruim = ''; tocando = i.k; parar = false; erroG = ''; recado = ''; desfaz = null;
    var um = function () { if (n >= l.length || parar) return Promise.resolve(); var o = l[n++]; espera = 'Transcrevendo o trecho ' + n + ' de ' + l.length + '…'; desenhar(); return api('transcreverBloco', { aulaId: i.id, ordem: o, forcar: true }).catch(function (e) { ruim = erroDe(e); }).then(um); };
    um().then(function () { espera = 'Conferindo…'; desenhar(); return ler(); }).then(function () { var a = (turma() || { itens: [] }).itens.filter(function (x) { return x.k === i.k; })[0]; espera = ''; tocando = ''; parar = false; recado = !a ? '✓ A ata da aula ' + i.numero + ' ficou pronta.' : a.feitos > i.feitos ? 'Transcrevi ' + n1(a.feitos - i.feitos, 'trecho', 'trechos') + '.' : ''; if (a && ruim) erroG = ruim; pagina(true); desenhar(); }).catch(function (e) { tocando = ''; parar = false; falha(e); });
  }
  function clique(ev) {
    var t = ev.target.closest ? ev.target.closest('[data-g]') : null; if (!t || t.disabled) return; var a = t.dataset.g, k = t.dataset.gk, i = atual(), d = disc;
    if (a === 'sair') return sair();
    if (a === 'parar') { parar = true; return desenhar(); }
    if (espera) return;
    if (a === 'tentar') return carregar();
    if (a === 'trocar') { disc = ''; foco = ''; recado = ''; erroG = ''; desfaz = null; modo = ''; conf = null; return desenhar(); }
    if (a === 'disc') { disc = k; foco = ''; recado = ''; erroG = ''; desfaz = null; modo = ''; conf = null; pontos = {}; faltou = {}; pagina(); desenhar(); return api('turmasGuia', { estado: { disc: k } }).catch(function () {}); }
    if (a === 'foco') { foco = k; turma().itens.forEach(function (x) { if (x.parte === k) delete dep[x.k]; }); return depois([]); }
    if (a === 'voltardep') { turma().itens.forEach(function (x) { delete dep[x.k]; }); return depois([]); }
    if (a === 'desfazer') { var v = desfaz; return faz('Desfazendo…', v, 'Desfeito.'); }
    if (a === 'mudar') return mudarPagina(k);
    if (a === 'depprovas') return depois(fila(turma()).filter(function (x) { return x.parte === 'provas'; }).map(function (x) { return x.k; }));
    if (!i) return;
    if (a === 'depois') return depois([i.k]);
    if (a === 'naok') return nao([i.k], '✓ Certo, não pergunto mais.');
    if (a === 'reler') return faz('Conferindo…', function () { return Promise.resolve(); }, '').then(function () { if (atual() && atual().k === i.k && !erroG) { modo = 'aberto'; erroG = 'Ainda aparece como pendente. Confira se você salvou na página.'; desenhar(); } else if (!erroG) { recado = '✓ Resolvido.'; desenhar(); } });
    // aulas
    if (a === 'aprovar' || a === 'recusar') { if (a === 'recusar' && !window.confirm('Recusar o pedido de ' + i.aluno + '?')) return; return faz('Guardando…', function () { return api('decidirInscricao', { id: i.id, decisao: a === 'aprovar' ? 'aprovada' : 'recusada' }); }, '✓ ' + esc(i.aluno) + (a === 'aprovar' ? ' entrou na turma.' : ': pedido recusado.'), null, { titulo: (a === 'aprovar' ? 'Aceitei ' + i.aluno : 'Recusei o pedido de ' + i.aluno) + nome() }); }
    if (a === 'paginsc') { modo = 'aberto'; pagina('mesmo'); desenhar(); return mostrar('#pInsc'); }
    if (a === 'chamada') { var p = {}, antes = {}; i.alunos.forEach(function (x) { p[x.id] = !faltou[x.id]; antes[x.id] = x.presente; }); var f = Object.keys(faltou).length; return faz('Gravando a chamada…', function () { return api('turmasChamada', { aulaId: i.id, presencas: p }); }, '✓ Chamada da aula ' + i.numero + ' gravada: ' + n1(i.alunos.length - f, 'presente', 'presentes') + ', ' + n1(f, 'falta', 'faltas') + '.', function () { return api('turmasChamada', { aulaId: i.id, presencas: antes }); }, { titulo: 'Chamada da aula ' + i.numero + ' (' + i.data + '): ' + n1(i.alunos.length - f, 'presente', 'presentes') + ', ' + n1(f, 'falta', 'faltas') + nome(), volta: { tipo: 'chamada', aula: i.id, antes: antes, depois: p } }); }
    if (a === 'semchamada') return nao([i.k], '✓ A aula ' + i.numero + ' fica sem chamada.');
    if (a === 'semnenhuma') { var ks = iguais('cham').map(function (x) { return x.k; }); return nao(ks, '✓ As ' + ks.length + ' aulas ficam sem chamada.'); }
    if (a === 'transcrever') return transcrever(i);
    if (a === 'ata') { if (i.feitos < i.blocos && !window.confirm('Fazer a ata sem ' + n1(i.blocos - i.feitos, 'trecho', 'trechos') + ' da gravação?')) return; return faz('A IA está escrevendo a ata. Cerca de 1 minuto…', function () { return api('fecharAta', { aulaId: i.id }); }, '✓ A ata da aula ' + i.numero + ' ficou pronta.', null, { titulo: 'Escrevi a ata da aula ' + i.numero + nome() }); }
    if (a === 'cfg') { abrirAba('cfg'); return mostrar('#pCfg'); }
    if (a === 'diario') { escolherDisc(disc); abrirDiarioAuto(false); if (document.documentElement.clientWidth < 900) window.PossoAjudar.fechar(); return; }
    // provas
    if (a === 'prova' || a === 'entregas') return abrirNaPagina(a, i);
    if (a === 'abrir') return abrirNaPagina(k, i);
    if (a === 'novafinal') return NAPROVA ? abrirNaPagina(a, i) : mudarPagina('provas', 'novafinal');
    if (a === 'naofez') return nao([i.k], '✓ Anotei: ' + (i.alunos.length === 1 ? 'não fez' : 'não fizeram') + ' a prova.');
    if (a === 'liberar') { if (!window.confirm('Liberar agora a nota provisória de ' + i.titulo + ' para ' + n1(i.alunos.length, 'aluno', 'alunos') + '? Eles recebem um aviso no celular.')) return; return faz('Liberando e avisando os alunos…', function () { return api('liberarResultados', { provaId: i.prova, liberar: true }); }, function (r) { return '✓ Correção liberada: ' + n1((r && r.avisados) || 0, 'aluno avisado', 'alunos avisados') + '. ' + (i.jaLib ? '' : cinza('Desfazer esconde a correção, mas o aviso já foi.')); }, i.jaLib ? null : function () { return api('liberarResultados', { provaId: i.prova, liberar: false }); }, { titulo: 'Liberei a nota provisória de ' + i.titulo + ' para ' + n1(i.alunos.length, 'aluno', 'alunos') + nome(), volta: i.jaLib ? null : { tipo: 'liberar', prova: i.prova } }); }
    if (a === 'definitiva') { var ids = i.alunos.map(function (x) { return x.entrega; }); if (!window.confirm('Fechar como definitivas as notas de ' + i.alunos.map(function (x) { return x.nome; }).join(', ') + '? Eles recebem um aviso no celular.')) return;
      return faz('Fechando as notas e avisando os alunos…', function () { return api('liberarNotasLote', { provaId: i.prova, ids: ids, tipo: 'definitiva' }); }, function (r) { return '✓ ' + n1((r && r.definitivas) || 0, 'nota definitiva', 'notas definitivas') + '.'; }, function () { return ids.reduce(function (q, id) { return q.then(function () { return api('voltarParaProvisoria', { entregaId: id }); }); }, Promise.resolve()); }, { titulo: 'Fechei como definitivas as notas de ' + i.titulo + ': ' + i.alunos.map(function (x) { return x.nome; }).join(', ') + nome(), volta: { tipo: 'definitiva', entregas: ids } }); }
    // notas
    if (a === 'lancar') { modo = 'lancar'; erroG = ''; recado = ''; return desenhar(); }
    if (a === 'conferir') { var r = lerPontos(i.alunos, pontos, i.valor); if (r.erro) { el('ftErro').textContent = r.erro; el('ftErro').scrollIntoView({ block: 'nearest' }); return; } conf = r.l; erroG = ''; recado = ''; return desenhar(); }
    if (a === 'corrigir') { conf = null; erroG = ''; return desenhar(); }
    if (a === 'gravar') { var l = conf, dp = {}; l.forEach(function (c) { dp[c.id] = Number(nota10De(c.p, i.valor)); }); var linhas = function (vazio) { return { disciplinaId: d, notas: l.map(function (c) { return { itemId: i.item, alunoId: c.id, nota: vazio ? '' : nota10De(c.p, i.valor) }; }) }; }; return faz('Gravando as notas…', function () { return api('salvarNotasItens', linhas(false)); }, '✓ ' + n1(l.length, 'nota gravada', 'notas gravadas') + ' em ' + esc(i.nome) + '.', function () { return api('salvarNotasItens', linhas(true)); }, { titulo: 'Gravei ' + n1(l.length, 'nota', 'notas') + ' em ' + i.nome + ': ' + l.map(function (c) { return c.nome + ' ' + nt(c.p); }).join(', ') + nome(), volta: { tipo: 'notas', disc: d, item: i.item, depois: dp } }); }
    if (a === 'composicao') { abrirAba('disc'); return mostrar('#pDisc'); }
    if (a === 'pagnotas') { pagina('mesmo'); return mostrar('#pNotas'); }
    if (a === 'fecho') return nao([i.k], '✓ Resultado de ' + esc(turma().nome) + ' conferido.');
  }
  // sair sem nada pendente apaga a marca de "parou no meio"
  function sair() { var t = turma(); if (!t || !fila(t).length) api('turmasGuia', { estado: { disc: '' } }).catch(function () {}); try { ['ft_disc', 'ft_acao', 'ft_foco'].forEach(function (k) { sessionStorage.removeItem(k); }); } catch (e) { /* segue */ } return sairGuia && sairGuia(); }
  function prender(b) { caixa = b; b.addEventListener('click', clique); }
  function soltar() { if (caixa) { caixa.removeEventListener('click', clique); caixa = null; } }
  function carregar() {
    erroG = ''; D = null; desenhar(); var t = 0, g = function (k) { try { var v = sessionStorage.getItem(k) || ''; sessionStorage.removeItem(k); return v; } catch (e) { return ''; } };
    (function esperar() {   // a página ainda pode estar abrindo
      if (!resumo && t++ < 60) return setTimeout(esperar, 500); if (!resumo) return falha(new Error('A página não carregou. Recarregue e tente de novo.'));
      ler().then(function (x) { var acao = g('ft_acao'), i; disc = g('ft_disc') || x.disc || ''; foco = g('ft_foco'); if (!turma() || !turma().itens.length) disc = ''; i = atual(); if (acao === 'novafinal' && NAPROVA && turma()) { foco = 'notas'; i = atual(); if (i && i.tipo === 'final') return abrirNaPagina('novafinal', i); } pagina(); desenhar(); }).catch(falha);
    })();
  }

  window.FazerTurmas = {
    abrir: function (box, s) { sairGuia = s; if (caixa !== box) { soltar(); prender(box); } recado = ''; desfaz = null; vista = ''; carregar(); },
    fechar: function () { parar = true; soltar(); },
    _ordenar: ordenar, _lerPontos: lerPontos, _nota10: nota10De, _telas: TELA
  };
})();
