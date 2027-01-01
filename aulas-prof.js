/* AULAS-PROF.JS (31/12/2026): as telas do PROFESSOR do Aula por IA (Dar aula, Questões, Notas, Histórico, Disciplinas,
   Configurações…). Saíram do aulas.html para o aluno não baixar no celular o que não usa. É a mesma página: os dois arquivos
   dividem as variáveis e funções (aqui pode usar api, esc, $, resumo, DISC, G… do aulas.html). O aulas.html só entra aqui pelas
   portas abrirProf, abrirAba e carregarResumo (veja carregarProf lá). Função usada também pelo aluno fica no aulas.html. */
var BLOCO_SEG = 600;          // 10 min por bloco de áudio
function hms(seg){ seg = Math.max(0, Math.floor(seg)); var h = Math.floor(seg / 3600), m = Math.floor(seg % 3600 / 60), s = seg % 60;
  return [h, m, s].map(function(v){ return (v < 10 ? '0' : '') + v; }).join(':'); }
/* ---- "Mais funções" (28/11/2026): lista que abre no cabeçalho, com as outras partes da plataforma ---- */
function menuMaisHTML(prof){
  var it = prof ? [
    ['provas.html', '📝 Prova por IA'], ['pesquisa.html', '🔬 Pesquisa e Projetos'], ['progressao.html', '📊 Progressão / PT'], ['index.html', '🎙️ Estudar com IA (Avaliador)'],
    ['#diario', '📋 Preencher o diário automaticamente'], ['curriculo.html', '📄 Currículo e certificados']
  ] : [
    ['curriculo.html', '📎 Carregar certificados'], ['index.html', '🎙️ Estudar com IA (Avaliador)'], ['extensao.html', '⏱️ Carga horária de extensão'], ['entrevista.html', '💼 Treino de entrevista'],
    ['curriculo.html', '📄 Currículo (empresa e Lattes)'], ['pesquisa.html', '🔬 Pesquisa e Projetos']
  ];
  return '<details class="maisFuncoes" id="maisFuncoes"><summary>☰ Mais funções</summary><div class="maisLista">' + it.map(function(x){
    return x[0] ? '<a href="' + x[0] + '"' + (x[0] === '#diario' ? ' id="linkDiarioAuto"' : x[0] === '#certificados' ? ' data-cert="1"' : '') + '>' + x[1] + '</a>' : '<span class="emBreve">' + x[1] + '</span>';
  }).join('') + '</div></details>';
}
function ligarMenuMais(){
  var m = $('maisFuncoes'); if(!m) return;
  document.addEventListener('click', function(e){ if(m.open && !m.contains(e.target)) m.open = false; });
  // Carregar certificados (base do currículo): a tela vem junto com o currículo; por enquanto avisa
  document.querySelectorAll('[data-cert]').forEach(function(a){ a.addEventListener('click', function(e){
    e.preventDefault(); m.open = false;
    var v = document.createElement('div'); v.className = 'janelaDiario';
    v.innerHTML = '<div class="caixa"><h2 style="margin-top:0">📎 Carregar certificados</h2><p>Em breve você vai poder enviar aqui os seus certificados (cursos, eventos, extensão, monitoria…). Eles vão servir para montar o seu currículo para empresas e o Lattes.</p><button type="button" class="sec">Entendi</button></div>';
    v.addEventListener('click', function(ev){ if(ev.target === v || ev.target.tagName === 'BUTTON') v.remove(); });
    document.body.appendChild(v);
  }); });
  var d = $('linkDiarioAuto'); if(!d) return;
  d.addEventListener('click', function(e){
    e.preventDefault(); m.open = false;
    // o portal abre numa aba nova (o professor faz o login lá); aqui vai para o Histórico com o Diário e as instruções abertos
    window.open('https://professor.cefet-rj.br/professor/', '_blank', 'noopener');
    if(VISAO !== 'prof') trocarVisao('prof');
    DIARIO.abrirAjuda = true;
    abrirAba('hist');
    var n = 0, t = setInterval(function(){
      var dd = $('histDiario');
      if(dd){ clearInterval(t); if(!dd.open){ dd.open = true; if(!dd.dataset.carregado) carregarDiario(); } dd.scrollIntoView({behavior: 'smooth', block: 'start'}); }
      else if(++n > 40) clearInterval(t);
    }, 250);
    janelaDiarioAuto();
  });
}
function lerPref(){ try{ return localStorage.getItem('aulas_visao'); }catch(e){ return null; } }

// Cartinha ✉️: só para quem NÃO recebe avisos neste aparelho. Mostra as mensagens do professor e quantas são novas;
// ao abrir, marca como lidas (o professor vê quantos leram).
function recebeAvisos(){ return avisosSuportados() && Notification.permission === 'granted' && !!lerLS('avisos_token'); }
function ddmm(ms){ var d = new Date(ms); return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2); }
function carregarMsgsProf(){
  var el = areaMsgs();
  el.innerHTML = '<div class="caixa"><p class="carregando">Carregando mensagens…</p></div>';
  api('mensagensProfessor', {}).then(function(r){ MSGS.r = r; desenharMsgsProf(MSGS.pre); MSGS.pre = ''; })
    .catch(function(e){ el.innerHTML = cabMsgs() + '<div class="caixa"><p class="erro">' + esc(e.message) + '</p></div>'; ligarFecharMsgs(); });
}

// ---- professor: escrever, filtrar, prolongar, expirar, apagar ----
var EMOJIS_MSG = ['🚨','📣','⚠️','❗','🥳','🎉','🔬','🧪','📅','⏰','❌','✅','📚','📝','💡','🎓'];
// a mensagem da revisão da madrugada mostra o que importa e deixa aprovar/recusar ali mesmo (as Configurações ficam como histórico)
// sugestão avaliada pela revisão: "👍 Pode fazer" (com comentário) → o Claude programa na hora e a proposta volta para aprovar
// o "👍 Pode fazer" só aparece quando a sugestão é mudança no programa; "✋ Dispensar" (com motivo) aparece em toda sugestão/apontamento
// tipo (06/12/2026): a própria revisão diz se o item é 'programa', 'voce' ou 'info'; sem tipo (relatórios antigos), a regra antiga pelo texto
function ehDoPrograma(it){ if(it.tipo) return it.tipo === 'programa' && !!it.sugestao; return !!it.sugestao && !/(apagar ou ligar|ligar (a|à|em) (uma )?aula|na área Estudar|é só mudar|na tela da disciplina|você (mesmo )?(decide|resolve|muda))/i.test(it.sugestao || '') && !/nada (a mudar|para mudar) no (programa|c[oó]digo|sistema)|n[aã]o [eé] (um )?(erro|problema|defeito) (do|no) (programa|c[oó]digo|sistema)|nada a programar|(programa|c[oó]digo|sistema) n[aã]o precisa (mudar|de mudan[cç]a)|configura[cç][aã]o (de rede|do ambiente)|ambiente do Claude/i.test((it.sugestao || '') + ' ' + (it.feito || '')); }
// situação de uma proposta que não espera decisão (Mensagens e Auditor usam a mesma)
function prSituacaoTxt(it){
  return {publicada: '✅ Já publicada (por outro caminho). Não precisa fazer nada.', no_ar: '✅ Já está no ar: a mudança já existia no site. Não precisa fazer nada.',
    refazendo: '🔄 O código mudou desde esta proposta. Ela está sendo refeita e volta para você aprovar.',
    refeita: '🔄 Refeita em cima do código atual: aprove a proposta nova' + (it.prNova ? ' (nº ' + Number(it.prNova) + ')' : '') + ', que chegou em Mensagens → Para você.'}[it.prSituacao] || '✖ Fechada sem publicar.';
}
function pedidoHTML(rid, it){
  var dc = it.decisao;
  if(dc && dc.decisao === 'dispensada') return '<p class="aviso" style="margin:6px 0 0">✋ Dispensada em ' + esc(dc.em) + (dc.nota ? ': ' + esc(dc.nota) : '') + '</p>';
  if(dc && dc.decisao === 'discordo') return '<p class="aviso" style="margin:6px 0 0">👎 Você discordou desta correção em ' + esc(dc.em) + (dc.nota ? ': ' + esc(dc.nota) : '') + '. Ela não se repete; outros problemas continuam aparecendo.' + (it.feito ? ' Para desfazer o que já foi feito: Configurações → 🔎 Auditor da madrugada.' : '') + '</p>';
  var pd = it.pedido;
  if(pd){
    var txt = {liberado: '⏳ Pedido enviado em ' + esc(pd.em) + ': o Claude vai começar em instantes.', andamento: '🛠 O Claude está fazendo agora (pedido de ' + esc(pd.em) + ').',
      pronto: '✅ Pronto: a proposta chegou em Mensagens para você aprovar.', publicado: '✅ Feito e publicado.', refazer: '🔄 O código mudou desde a proposta. Ela está sendo refeita e volta para você aprovar.', no_ar: '✅ Já está no ar: a mudança já existia no site.', falhou: '⚠ Não deu para fazer: ' + esc(pd.nota || 'sem detalhes') + '.'}[pd.estado] || esc(pd.estado);
    return '<p class="aviso" style="margin:6px 0 0">' + txt + '</p>';
  }
  var prog = ehDoPrograma(it);
  var oque = prog ? '<div style="margin:8px 0 4px;padding:8px 10px;background:#fff7d6;border:1.5px solid #e0a800;border-radius:8px;font-size:14px"><b>👍 Se clicar em "Pode fazer", o Claude vai programar:</b> ' + esc(it.sugestao) + '<br><span class="aviso">A mudança volta em Mensagens para você aprovar antes de valer. O que está em "já feito" não muda com estes botões.</span></div>'
    : (it.sugestao && it.tipo !== 'info' ? '<div style="margin:8px 0 4px;padding:8px 10px;background:#eef3fc;border:1.5px solid #2E62C6;border-radius:8px;font-size:14px"><b>👉 Isto é com você</b> (não é mudança no programa): quem decide e faz é você, como descrito na sugestão. "Dispensar" só avisa as próximas revisões que você não quer.</div>' : '');
  return oque + '<div style="margin-top:6px"><textarea data-pedcom="' + esc(rid + '|' + it._i) + '" rows="2" placeholder="' + (prog ? 'Comentário (opcional): como você quer, o que não pode mudar… ou, se for dispensar, o porquê' : 'Se discordar, diga o porquê (opcional): as próximas revisões levam em conta') + '" style="width:100%;font-size:14px"></textarea>' +
    '<div class="botoes" style="margin-top:4px">' + (prog ? '<button type="button" class="mini" data-pedir="' + esc(rid + '|' + it._i) + '">👍 Pode fazer</button>' : '') + '<button type="button" class="mini secundario" data-discordo="' + esc(rid + '|' + it._i) + '" title="Discordo SÓ desta correção: ela não se repete; outros problemas continuam aparecendo">👎 Discordo</button><button type="button" class="mini secundario" data-dispensar="' + esc(rid + '|' + it._i) + '">✋ Dispensar</button>' + ajuda('<b>👍 Pode fazer</b>: o Claude programa a sugestão (volta para você aprovar).<br><b>👎 Discordo</b>: você acha que <b>esta</b> correção está errada. Só ela não se repete; qualquer outro problema, mesmo no mesmo assunto, continua aparecendo. Escreva o porquê no comentário.<br><b>✋ Dispensar</b>: não quer esta sugestão agora; as próximas revisões evitam apontar a mesma coisa.') + '</div></div>';
}
function ligarPedidos(el, depois){
  el.querySelectorAll('[data-dispensar],[data-discordo]').forEach(function(b){ b.addEventListener('click', function(){
    var disc = !!b.dataset.discordo, chave = disc ? b.dataset.discordo : b.dataset.dispensar, p = chave.split('|'), com = el.querySelector('[data-pedcom="' + chave + '"]'), txt = b.textContent;
    if(disc && com && !com.value.trim()){ com.focus(); com.placeholder = 'Escreva por que discorda desta correção (é com isso que a revisão aprende)'; return; }
    b.disabled = true; b.textContent = 'Enviando…';
    api('auditorDispensar', {relatorioId: p[0], indice: Number(p[1]), motivo: com ? com.value : '', tipo: disc ? 'discordo' : ''}).then(function(){ depois(); })
      .catch(function(e){ b.disabled = false; b.textContent = txt; erroGeral(e.message); });
  }); });
  el.querySelectorAll('[data-pedir]').forEach(function(b){ b.addEventListener('click', function(){
    var p = b.dataset.pedir.split('|'), com = el.querySelector('[data-pedcom="' + b.dataset.pedir + '"]');
    b.disabled = true; b.textContent = 'Enviando…';
    api('auditorPedir', {relatorioId: p[0], indice: Number(p[1]), comentario: com ? com.value : ''}).then(function(r){
      var d = r && r.pedido && r.pedido.disparo;
      if(d && d !== 'ok') erroGeral(d === 'sem_disparo' ? 'Pedido guardado, mas os "Pedidos na hora" ainda não estão ligados: ligue em Configurações → Auditor da madrugada e ele começa na mesma hora.' : 'Pedido guardado, mas não consegui chamar o Claude agora (' + d + '). Confira os "Pedidos na hora" em Configurações → Auditor da madrugada; ao salvar de novo, ele começa.');
      depois();
    }).catch(function(e){ b.disabled = false; b.textContent = '👍 Pode fazer'; erroGeral(e.message); });
  }); });
}
function preencherAuditorMsgs(el){
  var caixas = el.querySelectorAll('[data-audrel]'); if(!caixas.length) return;
  api('auditorListar').then(function(res){
    caixas.forEach(function(cx){
      var r = (res.relatorios || []).filter(function(x){ return x.id === cx.dataset.audrel; })[0];
      if(!r){ cx.innerHTML = '<p class="aviso">Relatório antigo: veja o histórico em Configurações → 🔎 Auditor da madrugada.</p>'; return; }
      var itens = r.itens.map(function(it, i){ it._i = i; it._pr = /github\.com\/[^\s]+\/pull\/\d+/.test(it.sugestao || ''); return it; }).filter(function(it){ return it._pr || it.gravidade !== 'baixa'; });
      // três partes (06/12/2026): o que precisa do professor, as mudanças no programa (aprovar / Pode fazer) e o que é só para saber
      var grupoDe = function(it){ if(it._pr || ehDoPrograma(it)) return 'prog'; if(it.tipo) return it.tipo === 'info' ? 'info' : 'voce'; return it.sugestao ? 'voce' : 'info'; };
      var partes = [['voce', '🙋 Precisa de você'], ['prog', '🛠 Mudanças no programa (você aprova)'], ['info', 'ℹ️ Só para saber']];
      cx.innerHTML = partes.map(function(p){
        var doGrupo = itens.filter(function(it){ return grupoDe(it) === p[0]; });
        return doGrupo.length ? '<p style="margin:10px 0 0;font-weight:bold">' + p[1] + '</p>' + doGrupo.map(itemMsgAuditor).join('') : '';
      }).join('') + '<p class="aviso" style="margin:4px 0 0">Histórico completo e "voltar à versão anterior": Configurações → 🔎 Auditor da madrugada.</p>';
      function itemMsgAuditor(it){
        var dec = it.decisao;
        return '<div style="border-left:3px solid ' + (it.gravidade === 'alta' ? 'var(--erro,#c62828)' : '#e0a800') + ';padding:4px 0 4px 10px;margin:8px 0">' +
          '<b>' + esc(it.titulo) + '</b> <span class="aviso">· ' + esc(it.area) + '</span><br><span style="font-size:14px">' + esc(it.explicacao) + '</span>' +
          (it.feito ? '<br><span class="aviso">✓ já feito: ' + esc(it.feito) + '</span>' : '') +
          (!it._pr && it.sugestao ? '<br><span class="aviso">sugestão: ' + esc(it.sugestao) + '</span>' : '') +
          (!it._pr ? pedidoHTML(r.id, it) : '') +
          (it._pr ? (dec ? '<p class="aviso" style="margin:6px 0 0">' + (dec.decisao === 'aprovada' ? '✅ aprovada' : '❌ recusada') + ' em ' + esc(dec.em) + esc(dec.nota || '') + '</p>'
            : it.prSituacao ? '<p class="aviso" style="margin:6px 0 0">' + prSituacaoTxt(it) + '</p>'
            : '<div class="botoes" style="margin-top:6px"><button type="button" class="mini" data-msgdec="' + esc(r.id + '|' + it._i + '|aprovada') + '">✅ Aprovar e publicar</button><button type="button" class="mini secundario" data-msgdec="' + esc(r.id + '|' + it._i + '|recusada') + '">❌ Recusar</button></div>') : '') +
          '</div>';
      }
    });
    ligarPedidos(el, function(){ preencherAuditorMsgs(el); });
    el.querySelectorAll('[data-msgdec]').forEach(function(b){ b.addEventListener('click', function(){
      var p = b.dataset.msgdec.split('|');
      if(!confirm(p[2] === 'aprovada' ? 'Aprovar e publicar esta correção? O robô do GitHub roda os testes, publica e, se o servidor não responder, volta sozinho à versão anterior.' : 'Recusar esta proposta? Ela é descartada.')) return;
      b.disabled = true; b.textContent = 'Enviando…';
      api('auditorDecidir', {relatorioId: p[0], indice: Number(p[1]), decisao: p[2]}).then(function(){ preencherAuditorMsgs(el); })
        .catch(function(e){ b.disabled = false; b.textContent = 'Tentar de novo'; erroGeral(e.message); });
    }); });
  }).catch(function(e){ caixas.forEach(function(cx){ cx.innerHTML = '<p class="aviso">' + esc(e.message) + '</p>'; }); });
}
// aviso de aluno nas Mensagens do professor: o que ele mandou, onde estava, e "resolvido (com resposta) / descartar"
function preencherAvisosMsgs(el){
  el.querySelectorAll('[data-avisoid]').forEach(function(cx){
    api('avisoVer', {id: cx.dataset.avisoid}).then(function(a){
      var c = a.contexto || {}, onde = [a.materia, c.tela, c.aula ? 'aula "' + c.aula.titulo + '" passo ' + c.aula.passo : '', c.questao ? 'questão: ' + c.questao.enunciado : '', c.celular ? 'celular' : 'computador'].filter(Boolean).join(' · ');
      cx.innerHTML = '<div style="border-left:3px solid #17389C;padding:4px 0 4px 10px;font-size:14px"><b>' + esc(a.aluno) + '</b> escreveu: “' + esc(a.texto) + '”' +
        '<br><span class="aviso">onde: ' + esc(onde) + (c.ultimoErro ? ' · último erro: ' + esc(c.ultimoErro.msg) : '') + '</span>' +
        (a.estado === 'novo' ? '<div class="botoes" style="margin-top:6px"><button type="button" class="mini" data-avres="resolvido">✅ Resolvido (responder ao aluno)</button><button type="button" class="mini secundario" data-avres="descartado">Descartar</button></div>'
          : '<p class="aviso" style="margin:6px 0 0">' + (a.estado === 'resolvido' ? '✅ resolvido' : a.estado === 'descartado' ? 'descartado' : 'investigado pela madrugada') + (a.resolvidoPor ? ' por ' + esc(a.resolvidoPor) : '') + (a.resposta ? ' · resposta ao aluno: “' + esc(a.resposta) + '”' : '') + '</p>') + '</div>';
      cx.querySelectorAll('[data-avres]').forEach(function(b){ b.addEventListener('click', function(){
        var est = b.dataset.avres, resp = '';
        if(est === 'resolvido'){ resp = window.prompt('Resposta para o aluno (aparece em "Meus avisos" dele). Deixe em branco para não responder.', 'Obrigado pelo aviso! Já corrigimos.'); if(resp === null) return; }
        b.disabled = true;
        api('avisoResolver', {id: a.id, estado: est, resposta: resp}).then(function(){ preencherAvisosMsgs(el); }).catch(function(e){ b.disabled = false; alert(e.message); });
      }); });
    }).catch(function(e){ cx.innerHTML = '<p class="aviso">' + esc(e.message) + '</p>'; });
  });
}
function desenharMsgsProf(discPre){
  var r = MSGS.r, el = areaMsgs(), agora = Date.now();
  var discs = r.disciplinas;
  var lista = r.recados.filter(function(x){ return (!MSGS.filtro || x.discId === MSGS.filtro) && (MSGS.aba === 'ativas' ? x.ativa : !x.ativa); });
  var nAt = r.recados.filter(function(x){ return (!MSGS.filtro || x.discId === MSGS.filtro) && x.ativa; }).length;
  var nEx = r.recados.filter(function(x){ return (!MSGS.filtro || x.discId === MSGS.filtro) && !x.ativa; }).length;
  var todosAv = r.avisos || [], arqAv = todosAv.filter(function(a){ return a.arquivado; });
  var av = MSGS.avArq ? arqAv : todosAv.filter(function(a){ return !a.arquivado; }), novosAv = av.filter(function(a){ return !a.lido && !a.arquivado; }).length;
  var h = cabMsgs() + (av.length || arqAv.length ? '<div class="caixa"><h2 style="margin-top:0">🔔 Para você' + (novosAv ? ' <span class="tag t-err">' + novosAv + ' novo(s)</span>' : '') + '</h2>' +
      av.slice(0, 10).map(function(a){
        return '<div class="msgItem' + (a.lido ? '' : ' nova') + '"><span class="aviso">' + esc(a.em) + '</span><br>' + esc(a.texto) +
          (/^auditor:/.test(a.link) ? '<div data-audrel="' + esc(a.link.slice(8)) + '" style="margin-top:6px"><p class="aviso">Carregando a revisão…</p></div>' : '') +
          (/^aviso:/.test(a.link) ? '<div data-avisoid="' + esc(a.link.slice(6)) + '" style="margin-top:6px"><p class="aviso">Carregando o aviso…</p></div>' : '') +
          '<div class="botoes" style="margin-top:6px">' + (a.link && !/^(auditor|aviso):/.test(a.link) ? '<a class="botaoLink" href="' + esc(a.link) + '">' + (a.tipo === 'sistema' ? 'Abrir' : a.tipo === 'cadastros' ? 'Abrir o controle de cadastros' : 'Abrir a correção') + '</a>' : '') +
          '<button type="button" class="link" style="font-size:12.5px" data-avapagar="' + esc(a.id) + '">apagar</button></div></div>';
      }).join('') + (av.length ? '' : '<p class="aviso">' + (MSGS.avArq ? 'Nenhum aviso arquivado.' : 'Nenhum aviso recente.') + '</p>') + '<p class="aviso" style="margin-top:8px">' + (av.length > 10 ? 'Mostrando os 10 mais recentes. ' : '') + (MSGS.avArq ? 'Arquivados: avisos com mais de 7 dias (ficam aqui por 90 dias). ' : 'Depois de 7 dias cada aviso vai para os arquivados. ') +
        '<button type="button" class="link" style="font-size:12.5px" data-avarq="1">' + (MSGS.avArq ? 'voltar aos avisos recentes' : 'ver arquivados (' + arqAv.length + ')') + '</button>' +
        (av.length ? ' · <button type="button" class="link" style="font-size:12.5px" data-avapagar="todos">apagar ' + (MSGS.avArq ? 'os arquivados' : 'todos') + '</button>' : '') + '</p></div>' : '') +
    '<div class="caixa"><h2 style="margin-top:0">✉️ Escrever mensagem</h2>' +
    '<p class="aviso" style="margin:0 0 6px">' + (r.ligado ? 'Vai para os celulares com avisos ligados e fica no app até expirar.' : 'Os avisos no celular ainda não estão configurados: a mensagem fica no app até expirar.') + '</p>' +
    '<label class="rot">Para</label><div style="display:flex;flex-wrap:wrap;gap:6px 16px">' + discs.map(function(d){
      return '<label style="display:flex;gap:6px;align-items:center;font-size:14px;cursor:pointer"><input type="checkbox" data-msgdisc="' + esc(d.id) + '"' + ((discPre ? d.id === discPre : discs.length === 1) ? ' checked' : '') + ' style="width:17px;height:17px"> ' + esc(d.nome) + ' <span class="aviso">(' + d.alunos + ' alunos · ' + d.comCelular + ' com avisos)</span></label>';
    }).join('') + '</div>' +
    '<button type="button" class="secundario mini" id="msgEmojiBt" style="margin:10px 0 6px">😀 Emojis ▾</button>' +
    '<div id="msgEmojis" style="display:none;flex-wrap:wrap;gap:4px;margin:0 0 6px">' + EMOJIS_MSG.map(function(em){ return '<button type="button" class="secundario mini" data-msgemoji="' + em + '" style="font-size:18px;padding:2px 8px;line-height:1.3">' + em + '</button>'; }).join('') + '</div>' +
    '<textarea id="msgTexto" style="min-height:120px" placeholder="ex.: Amanhã a aula será prática no laboratório 3. Tragam jaleco."></textarea>' +
    '<label style="display:flex;gap:8px;align-items:center;margin:8px 0 2px;cursor:pointer;font-size:14.5px"><input type="checkbox" id="msgEnq" style="width:17px;height:17px"> 📊 <b>Criar enquete</b> <span class="aviso">(o texto acima vira a pergunta; os alunos votam e veem o resultado)</span></label>' +
    '<div id="msgEnqBox" class="oculto" style="border:1px solid var(--linha);border-radius:10px;padding:10px 12px;margin:4px 0 8px"></div>' +
    '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:8px 0"><label class="rot" for="msgExpira" style="margin:0">Some da tela dos alunos</label>' +
      '<select id="msgExpira" style="width:auto">' + [[1, 'em 1 dia'], [3, 'em 3 dias'], [7, 'em 7 dias'], [15, 'em 15 dias (padrão)'], [30, 'em 30 dias'], ['data', 'numa data que eu escolher']].map(function(o){ return '<option value="' + o[0] + '"' + (o[0] === 15 ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
      '<input type="date" id="msgData" class="oculto" style="width:auto"></div>' +
''+
    '<div class="botoes" style="margin-top:4px"><button type="button" id="msgEnviar">Enviar</button></div><div id="msgEnvMsg"></div></div>';
  // lista
  h += '<div class="caixa"><h2 style="margin-top:0">Enviadas</h2>' +
    '<div class="chips" style="margin-bottom:8px"><button type="button" class="chip" data-msgfiltro="" aria-pressed="' + (!MSGS.filtro) + '">Todas</button>' +
      discs.map(function(d){ return '<button type="button" class="chip" data-msgfiltro="' + esc(d.id) + '" aria-pressed="' + (MSGS.filtro === d.id) + '">' + esc(d.nome) + '</button>'; }).join('') + '</div>' +
    '<div class="chips"><button type="button" class="chip" data-msgaba="ativas" aria-pressed="' + (MSGS.aba === 'ativas') + '">Ativas (' + nAt + ')</button><button type="button" class="chip" data-msgaba="expiradas" aria-pressed="' + (MSGS.aba === 'expiradas') + '">Expiradas (' + nEx + ')</button></div>' +
    (lista.length ? lista.map(function(x){
      var dias = Math.ceil((x.expiraMs - agora) / 86400000);
      return '<div class="msgItem' + (x.ativa ? '' : ' expirada') + '"><span class="tag t-azul">' + esc(x.disc) + '</span> ' + (x.automatica ? '<span class="tag t-cinza" title="registrada pelo sistema">🤖 automática</span> ' : '') + '<span class="aviso">enviada ' + esc(x.em) + ' · ' +
          (x.ativa ? 'some em <b>' + ddmm(x.expiraMs) + '</b> (' + (dias <= 1 ? 'amanhã' : 'em ' + dias + ' dias') + ')' : 'expirou em ' + ddmm(x.expiraMs)) + '</span>' +
        '<p style="margin:6px 0">' + (x.enquete ? '📊 <b>Enquete' + (x.enquete.paraAlguns ? ' (para alguns alunos)' : '') + ':</b> ' : '') + esc(x.texto).replace(/\n/g, '<br>') + '</p>' +
        (x.enquete ? resultadoEnquete(x.enquete.opcoes, x.enquete.contagem, null, x.enquete.porOpcao) +
          ((x.enquete.alunos || []).length ? '<details style="font-size:13px;margin:2px 0 4px"><summary class="link">➕ registrar o voto de um aluno (ex.: ele respondeu em sala)</summary><div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px">' +
            '<select data-vpal="' + esc(x.id) + '" style="width:auto">' + x.enquete.alunos.map(function(a){ return '<option value="' + esc(a.id) + '">' + esc(a.nome) + (a.voto !== null ? ' · já votou' : '') + '</option>'; }).join('') + '</select>' +
            '<select data-vpop="' + esc(x.id) + '" style="width:auto">' + x.enquete.opcoes.map(function(o, i){ return '<option value="' + i + '">' + esc(o) + '</option>'; }).join('') + '</select>' +
            '<button type="button" class="mini" data-vpbt="' + esc(x.id) + '">Registrar voto</button></div><p class="aviso" style="margin:4px 0 0">Fica marcado "(pelo professor)". Se o aluno votar depois no app, vale o voto dele.</p></details>' : '') : '') +
        (x.tipo === 'notas'
          ? '<span style="font-size:12.5px">📱 aviso para ' + x.celulares + ' aluno(s) · 👁 abriu a correção: <b>' + x.lidos + ' de ' + x.total + '</b></span>' +
            ((x.leram || []).length ? '<details style="font-size:12.5px"><summary class="link">quem abriu (' + x.leram.length + ')</summary>' + x.leram.map(esc).join(', ') + '</details>' : '') +
            (x.naoLeram.length ? '<details style="font-size:12.5px"><summary class="link">quem ainda não abriu (' + x.naoLeram.length + ')</summary>' + x.naoLeram.map(esc).join(', ') + '</details>' : (x.total ? ' <span style="color:#1a7a3c;font-size:12.5px">· todos abriram</span>' : ''))
          : '<span style="font-size:12.5px">' + (x.celulares ? '<span style="color:#1a7a3c">✓ chegou em ' + x.celulares + ' celular(es)</span>' : '<span class="aviso">nenhum celular com avisos</span>') +
          (x.falhas ? ' · <span style="color:#c62828">⚠ ' + x.falhas + ' falhou(aram)' + (x.erro ? ': ' + esc(x.erro) : '') + '</span>' : '') + (x.email ? ' · ✉️ e-mail' : '') +
          (x.enquete ? ' · 🗳 votaram <b>' : ' · 👁 lido por <b>') + x.lidos + ' de ' + x.total + '</b></span>' +
          ((x.leram || []).length && !x.enquete ? '<details style="font-size:12.5px"><summary class="link">quem leu (' + x.leram.length + ')</summary>' + x.leram.map(esc).join(', ') + '</details>' : '') +
          (x.naoLeram.length && (x.naoLeram.length < x.total || x.enquete) ? '<details style="font-size:12.5px"><summary class="link">quem ainda não ' + (x.enquete ? 'votou' : 'leu') + ' (' + x.naoLeram.length + ')</summary>' + x.naoLeram.map(esc).join(', ') + '</details>' : '')) +
        '<div class="botoes" style="margin-top:6px">' + (x.ativa
          ? '<button type="button" class="secundario mini" data-msgmais="' + esc(x.id) + '" data-exp="' + x.expiraMs + '">+7 dias</button><button type="button" class="secundario mini" data-msgdata="' + esc(x.id) + '">mudar data</button><button type="button" class="secundario mini" data-msgexpirar="' + esc(x.id) + '">expirar agora</button>'
          : '<button type="button" class="secundario mini" data-msgreativar="' + esc(x.id) + '">mostrar de novo por 15 dias</button>') +
          '<button type="button" class="link" data-msgapagar="' + esc(x.id) + '" style="font-size:12.5px">apagar</button></div></div>';
    }).join('') : '<p class="aviso">' + (MSGS.aba === 'ativas' ? 'Nenhuma mensagem ativa.' : 'Nenhuma mensagem expirada.') + '</p>') + '</div>';
  el.innerHTML = h;
  ligarFecharMsgs();
  preencherAuditorMsgs(el);
  preencherAvisosMsgs(el);
  el.querySelectorAll('[data-avarq]').forEach(function(b){ b.addEventListener('click', function(){ MSGS.avArq = !MSGS.avArq; desenharMsgsProf(); }); });
  el.querySelectorAll('[data-avapagar]').forEach(function(b){ b.addEventListener('click', function(){
    var todos = b.dataset.avapagar === 'todos', alvo = todos ? av.map(function(a){ return a.id; }) : [b.dataset.avapagar];
    if(todos && b.dataset.conf !== '1'){ b.dataset.conf = '1'; b.textContent = 'confirmar: apagar todos os avisos'; return; }
    b.disabled = true;
    api('apagarAvisoProf', {ids: alvo}).then(function(){
      r.avisos = (r.avisos || []).filter(function(a){ return alvo.indexOf(a.id) === -1; });
      desenharMsgsProf();
    }).catch(function(e){ b.disabled = false; erroGeral(e.message); });
  }); });
  if(novosAv) api('marcarAvisosProfLidos', {}).then(function(){ av.forEach(function(a){ a.lido = true; }); AVISOS_PROF = 0; atualizarSeloMsgs(); }).catch(function(){});
  // escrever
  var eg = $('msgEmojis');
  $('msgEmojiBt').addEventListener('click', function(){ var abrir = eg.style.display === 'none'; eg.style.display = abrir ? 'flex' : 'none'; this.textContent = abrir ? '😀 Emojis ▴' : '😀 Emojis ▾'; });
  el.querySelectorAll('[data-msgemoji]').forEach(function(b){ b.addEventListener('click', function(){
    var ta = $('msgTexto'), i = typeof ta.selectionStart === 'number' ? ta.selectionStart : ta.value.length, f = typeof ta.selectionEnd === 'number' ? ta.selectionEnd : i;
    ta.value = ta.value.slice(0, i) + b.dataset.msgemoji + ' ' + ta.value.slice(f); ta.focus(); ta.selectionStart = ta.selectionEnd = i + b.dataset.msgemoji.length + 1;
  }); });
  $('msgExpira').addEventListener('change', function(){ $('msgData').classList.toggle('oculto', this.value !== 'data'); });
  // enquete: opções e quem recebe (turma toda ou alunos escolhidos de UMA disciplina)
  var ENQ = {opcoes: ['', ''], quem: 'todos', alunos: []};
  var discsMarcadas = function(){ return Array.prototype.filter.call(el.querySelectorAll('[data-msgdisc]'), function(c){ return c.checked; }).map(function(c){ return c.dataset.msgdisc; }); };
  var desenharEnq = function(){
    var box = $('msgEnqBox'); if(!box || box.classList.contains('oculto')) return;
    var dsel = discsMarcadas(), uma = dsel.length === 1 ? discs.filter(function(d){ return d.id === dsel[0]; })[0] : null;
    box.innerHTML = '<label class="rot" style="margin-top:0">Opções</label>' + ENQ.opcoes.map(function(o, i){ return '<div style="display:flex;gap:6px;margin:4px 0"><input type="text" data-enqop="' + i + '" value="' + esc(o) + '" maxlength="120" placeholder="opção ' + (i + 1) + '" style="flex:1">' + (ENQ.opcoes.length > 2 ? '<button type="button" class="secundario mini" data-enqtira="' + i + '" aria-label="tirar opção">✕</button>' : '') + '</div>'; }).join('') +
      (ENQ.opcoes.length < 8 ? '<button type="button" class="secundario mini" id="enqMais">+ opção</button>' : '') +
      '<label class="rot">Quem recebe</label><label style="display:flex;gap:8px;align-items:center;font-size:14px;cursor:pointer;margin:2px 0"><input type="radio" name="enqQuem" value="todos"' + (ENQ.quem === 'todos' ? ' checked' : '') + ' style="width:17px;height:17px"> a turma toda</label>' +
      '<label style="display:flex;gap:8px;align-items:center;font-size:14px;cursor:pointer;margin:2px 0"><input type="radio" name="enqQuem" value="alguns"' + (ENQ.quem === 'alguns' ? ' checked' : '') + ' style="width:17px;height:17px"> só os alunos que eu escolher</label>' +
      (ENQ.quem === 'alguns' ? (uma ? '<div style="margin:4px 0 0 24px">' + ((uma.lista || []).length ? uma.lista.map(function(a){ return '<label style="display:flex;gap:8px;align-items:center;font-size:14px;cursor:pointer;margin:2px 0"><input type="checkbox" data-enqal="' + esc(a.id) + '"' + (ENQ.alunos.indexOf(a.id) !== -1 ? ' checked' : '') + ' style="width:17px;height:17px"> ' + esc(a.nome) + '</label>'; }).join('') : '<p class="aviso">Nenhum aluno com conta nesta disciplina.</p>') + '</div>'
        : '<p class="aviso" style="margin:4px 0 0 24px">Para escolher os alunos, marque <b>uma</b> disciplina só em "Para".</p>') : '') +
      '<p class="aviso" style="margin:8px 0 0">Os alunos votam tocando numa opção (podem mudar o voto enquanto a enquete estiver na tela) e veem o resultado, sem nomes. Você vê quem votou em quê.</p>';
    box.querySelectorAll('[data-enqop]').forEach(function(x){ x.addEventListener('input', function(){ ENQ.opcoes[Number(x.dataset.enqop)] = x.value; }); });
    box.querySelectorAll('[data-enqtira]').forEach(function(b){ b.addEventListener('click', function(){ ENQ.opcoes.splice(Number(b.dataset.enqtira), 1); desenharEnq(); }); });
    if($('enqMais')) $('enqMais').addEventListener('click', function(){ ENQ.opcoes.push(''); desenharEnq(); var l = box.querySelectorAll('[data-enqop]'); if(l.length) l[l.length - 1].focus(); });
    box.querySelectorAll('[name="enqQuem"]').forEach(function(r){ r.addEventListener('change', function(){ ENQ.quem = r.value; desenharEnq(); }); });
    box.querySelectorAll('[data-enqal]').forEach(function(c){ c.addEventListener('change', function(){ var i = ENQ.alunos.indexOf(c.dataset.enqal); if(c.checked && i === -1) ENQ.alunos.push(c.dataset.enqal); else if(!c.checked && i !== -1) ENQ.alunos.splice(i, 1); bt.dataset.conf = ''; bt.textContent = 'Enviar enquete'; }); });
  };
  $('msgEnq').addEventListener('change', function(){
    $('msgEnqBox').classList.toggle('oculto', !this.checked);
    $('msgTexto').placeholder = this.checked ? 'Pergunta da enquete, ex.: Qual o melhor dia para a aula de reposição?' : 'ex.: Amanhã a aula será prática no laboratório 3. Tragam jaleco.';
    bt.dataset.conf = ''; bt.textContent = this.checked ? 'Enviar enquete' : 'Enviar';
    desenharEnq();
  });
  el.querySelectorAll('[data-msgdisc]').forEach(function(c){ c.addEventListener('change', function(){ ENQ.alunos = []; desenharEnq(); }); });
  var bt = $('msgEnviar');
  bt.addEventListener('click', function(){
    var t = $('msgTexto').value.trim(), ids = Array.prototype.filter.call(el.querySelectorAll('[data-msgdisc]'), function(c){ return c.checked; }).map(function(c){ return c.dataset.msgdisc; });
    var msg = $('msgEnvMsg');
    if(!ids.length){ msg.innerHTML = '<div class="erro">Escolha pelo menos uma disciplina.</div>'; return; }
    if(t.length < 3){ msg.innerHTML = '<div class="erro">Escreva a mensagem.</div>'; return; }
    var op = $('msgExpira').value, expira;
    if(op === 'data'){
      if(!$('msgData').value){ msg.innerHTML = '<div class="erro">Escolha a data.</div>'; return; }
      expira = new Date($('msgData').value + 'T23:59:00').getTime();
      if(expira <= Date.now()){ msg.innerHTML = '<div class="erro">Escolha uma data futura.</div>'; return; }
    } else expira = Date.now() + Number(op) * 86400000;
    var alunos = discs.filter(function(d){ return ids.indexOf(d.id) !== -1; }).reduce(function(a, d){ return a + d.alunos; }, 0);
    if($('msgEnq').checked){
      var ops = ENQ.opcoes.map(function(o){ return String(o || '').trim(); }).filter(Boolean);
      if(ops.length < 2){ msg.innerHTML = '<div class="erro">Escreva pelo menos 2 opções.</div>'; return; }
      if(ENQ.quem === 'alguns' && ids.length !== 1){ msg.innerHTML = '<div class="erro">Para escolher os alunos, marque uma disciplina só.</div>'; return; }
      if(ENQ.quem === 'alguns' && !ENQ.alunos.length){ msg.innerHTML = '<div class="erro">Marque os alunos que vão receber a enquete.</div>'; return; }
      var nDest = ENQ.quem === 'alguns' ? ENQ.alunos.length : alunos;
      if(bt.dataset.conf !== '1'){ bt.dataset.conf = '1'; bt.textContent = 'Confirmar: enviar a enquete para ' + nDest + ' aluno(s)'; return; }
      bt.disabled = true; bt.textContent = 'Enviando…';
      api('enviarEnquete', {disciplinaIds: ids, pergunta: t, opcoes: ops, alunos: ENQ.quem === 'alguns' ? ENQ.alunos : [], expira: expira}).then(function(n){
        MSGS.r = n; MSGS.aba = 'ativas'; desenharMsgsProf();
        var e = n.enviado;
        $('msgEnvMsg').innerHTML = (e.alunos ? '<div class="ok">📊 Enquete enviada a ' + e.alunos + ' aluno(s): chegou em ' + e.celulares + ' celular(es). Fica na tela dos alunos até ' + ddmm(expira) + '.</div>' : '') +
          (e.erros.length ? '<div class="erro">' + esc(e.erros.join(' · ')) + '</div>' : '');
      }).catch(function(x){ bt.disabled = false; bt.dataset.conf = ''; bt.textContent = 'Enviar enquete'; msg.innerHTML = '<div class="erro">' + esc(x.message) + '</div>'; });
      return;
    }
    if(bt.dataset.conf !== '1'){ bt.dataset.conf = '1'; bt.textContent = 'Confirmar: enviar para ' + alunos + ' aluno(s)'; return; }
    bt.disabled = true; bt.textContent = 'Enviando…';
    api('enviarMensagem', {disciplinaIds: ids, texto: t, porEmail: false, expira: expira}).then(function(n){
      MSGS.r = n; MSGS.aba = 'ativas'; desenharMsgsProf();
      var e = n.enviado;
      $('msgEnvMsg').innerHTML = '<div class="ok">Enviada a ' + e.alunos + ' aluno(s): chegou em ' + e.celulares + ' celular(es)' + (e.emails ? ' e ' + e.emails + ' e-mail(s)' : '') + '. Some da tela dos alunos em ' + ddmm(expira) + '.</div>' +
        (e.falhas || e.erros.length ? '<div class="erro">' + (e.falhas ? '⚠ ' + e.falhas + ' aviso(s) não chegaram. ' : '') + esc(e.erros.join(' · ')) + '</div>' : '');
    }).catch(function(x){ bt.disabled = false; bt.dataset.conf = ''; bt.textContent = 'Enviar'; msg.innerHTML = '<div class="erro">' + esc(x.message) + '</div>'; });
  });
  // filtros
  el.querySelectorAll('[data-msgfiltro]').forEach(function(b){ b.addEventListener('click', function(){ MSGS.filtro = b.dataset.msgfiltro; desenharMsgsProf(); }); });
  el.querySelectorAll('[data-msgaba]').forEach(function(b){ b.addEventListener('click', function(){ MSGS.aba = b.dataset.msgaba; desenharMsgsProf(); }); });
  // ações
  var mudar = function(id, expira){ api('alterarExpiracao', {id: id, expira: expira}).then(function(n){ MSGS.r = n; desenharMsgsProf(); }).catch(function(e){ erroGeral(e.message); }); };
  el.querySelectorAll('[data-msgmais]').forEach(function(b){ b.addEventListener('click', function(){ b.disabled = true; mudar(b.dataset.msgmais, Number(b.dataset.exp) + 7 * 86400000); }); });
  el.querySelectorAll('[data-msgdata]').forEach(function(b){ b.addEventListener('click', function(){
    var v = window.prompt('Até quando a mensagem fica na tela dos alunos? (dd/mm/aaaa)', ''); if(!v) return;
    var m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if(!m){ erroGeral('Use o formato dd/mm/aaaa.'); return; }
    var t = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), 23, 59).getTime();
    if(t <= Date.now()){ erroGeral('Escolha uma data futura.'); return; }
    mudar(b.dataset.msgdata, t);
  }); });
  el.querySelectorAll('[data-msgexpirar]').forEach(function(b){ b.addEventListener('click', function(){ if(window.confirm('Tirar esta mensagem da tela dos alunos agora?')) mudar(b.dataset.msgexpirar, -1); }); });
  el.querySelectorAll('[data-msgreativar]').forEach(function(b){ b.addEventListener('click', function(){ mudar(b.dataset.msgreativar, Date.now() + 15 * 86400000); }); });
  el.querySelectorAll('[data-vpbt]').forEach(function(b){ b.addEventListener('click', function(){
    var id = b.dataset.vpbt, al = el.querySelector('[data-vpal="' + id + '"]'), op = el.querySelector('[data-vpop="' + id + '"]');
    b.disabled = true; b.textContent = 'Registrando…';
    api('votarEnqueteProf', {recadoId: id, alunoId: al.value, opcao: Number(op.value)}).then(function(n){ (MSGS.r.recados || []).forEach(function(x){ if(x.id === id) Object.assign(x, n); }); desenharMsgsProf(); })
      .catch(function(e){ b.disabled = false; b.textContent = 'Registrar voto'; erroGeral(e.message); });
  }); });
  el.querySelectorAll('[data-msgapagar]').forEach(function(b){ b.addEventListener('click', function(){
    if(!window.confirm('Apagar esta mensagem de vez (também da sua lista)?')) return;
    api('apagarMensagem', {id: b.dataset.msgapagar}).then(function(n){ MSGS.r = n; desenharMsgsProf(); }).catch(function(e){ erroGeral(e.message); });
  }); });
}
function htmlRelatorio(r){
  var h = '<div style="display:flex;gap:24px;flex-wrap:wrap;margin:6px 0 10px"><div><span class="aviso">questões feitas</span><div class="numEst">' + r.questoes + '</div></div>' +
    '<div><span class="aviso">média</span><div class="numEst">' + dezEst(r.media) + '</div></div>' +
    (r.primeira !== null && r.respostas >= 2 ? '<div><span class="aviso">1ª → última resposta</span><div class="numEst">' + dezEst(r.primeira) + ' → ' + dezEst(r.ultima) + '</div></div>' : '') + '</div>';
  if(r.porTema.length) h += '<p style="margin:4px 0"><b>Domínio por tema</b></p>' + r.porTema.map(function(t){
    return '<div style="display:flex;gap:10px;align-items:center;font-size:14px"><span style="min-width:200px">' + esc(t.tema) + '</span><span class="barraDom" style="flex:1;max-width:260px;margin:0"><i style="width:' + t.dominio + '%;background:' + corDom(t.dominio) + '"></i></span><b>' + dezEst(t.dominio) + '</b></div>';
  }).join('');
  if(r.ia){
    h += '<div class="eixo" style="border-color:#1a7a3c;margin-top:12px"><b>Pontos fortes</b>' + r.ia.fortes.map(function(x){ return '<br>• ' + esc(x); }).join('') + '</div>' +
      '<div class="eixo" style="border-color:#c62828"><b>Pontos a melhorar</b>' + r.ia.fracos.map(function(x){ return '<br>• ' + esc(x); }).join('') + '</div>' +
      '<div class="eixo" style="border-color:#2E62C6"><b>Como você responde</b><br>' + esc(r.ia.como_responde) + '</div>' +
      '<div class="eixo" style="border-color:#8a6100"><b>Plano de estudo</b>' + r.ia.plano.map(function(x, i){ return '<br>' + (i + 1) + ') ' + esc(x); }).join('') + '</div>' +
      (r.atualizado ? '<p class="aviso">Atualizado em ' + esc(r.atualizado) + ' · renova a cada 5 respostas novas.</p>' : '');
  } else if(r.aviso) h += '<p class="aviso" style="margin-top:10px">' + esc(r.aviso) + '</p>';
  return h;
}
function abrirRelatorioEstudo(){
  var m = EST.m, el = $('alunoDetalhe');
  el.innerHTML = cabEstudo(m) + '<div class="caixa"><p class="carregando">Preparando o seu relatório… (pode levar uns 15 s)</p></div>';
  el.querySelector('[data-voltar]').addEventListener('click', function(){ voltarEstudo(m); });
  api('estudoRelatorio', {professorId: m.professorId, disciplinaId: m.disciplinaId}).then(function(r){
    el.innerHTML = cabEstudo(m) + '<div class="caixa"><h2>📈 Meu relatório · ' + esc(m.nome) + '</h2>' + htmlRelatorio(r) + '</div>';
    el.querySelector('[data-voltar]').addEventListener('click', function(){ voltarEstudo(m); });
  }).catch(function(e){ el.innerHTML = cabEstudo(m) + '<div class="caixa"><p class="erro">' + esc(e.message) + '</p></div>'; el.querySelector('[data-voltar]').addEventListener('click', function(){ voltarEstudo(m); }); });
}

/* ---- QR code em tela cheia (datashow) ---- */
function baseSite(){ return location.href.split('#')[0].split('?')[0].replace(/[^/]*$/, ''); }
function mostrarQR(url, titulo, instrucao){
  var ov = document.createElement('div');
  ov.className = 'qrTela'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'QR code');
  ov.innerHTML = '<div class="qrCaixa"><h2>' + esc(titulo) + '</h2><div class="qrDesenho"></div><p class="qrUrl">' + esc(url) + '</p><p class="qrInstr">' + esc(instrucao) + '</p>' +
    '<div class="botoes" style="justify-content:center"><button type="button" class="secundario">Fechar (Esc)</button></div></div>';
  document.body.appendChild(ov);
  var lado = Math.floor(Math.max(220, Math.min(window.innerHeight * 0.58, window.innerWidth * 0.8, 620)));
  var alvo = ov.querySelector('.qrDesenho');
  if(window.QRCode) new QRCode(alvo, {text: url, width: lado, height: lado, correctLevel: QRCode.CorrectLevel.M});
  else alvo.textContent = 'Não deu para gerar o QR code agora. Use o endereço abaixo.';
  function fechar(){ document.removeEventListener('keydown', tecla); try{ if(document.fullscreenElement) document.exitFullscreen(); }catch(e){} ov.remove(); }
  function tecla(e){ if(e.key === 'Escape') fechar(); }
  document.addEventListener('keydown', tecla);
  ov.querySelector('button').addEventListener('click', fechar);
  try{ if(ov.requestFullscreen) ov.requestFullscreen().catch(function(){}); }catch(e){}
}
/* QR code do cadastro (Configurações): tela de login/criar conta que volta ao Aula por IA */
function codSala(){ return sessao && sessao.professor && sessao.professor.sala || ''; }   // quem cria a conta pelo QR entra sem esperar autorização
function urlCadastro(){ return baseSite() + 'index.html?voltar=aulas' + (codSala() ? '&sala=' + codSala() : ''); }
function desenharQRCadastro(){
  var alvo = $('cfgQR'); if(!alvo || alvo.dataset.feito) return;
  $('cfgQRUrl').textContent = urlCadastro();
  if(!window.QRCode){ alvo.textContent = 'Não deu para gerar o QR code agora.'; return; }
  new QRCode(alvo, {text: urlCadastro(), width: 180, height: 180, correctLevel: QRCode.CorrectLevel.M});
  alvo.dataset.feito = '1';
  $('cfgQRTela').onclick = function(){ mostrarQR(urlCadastro(), 'Cadastro · Aula por IA', 'Aponte a câmera do celular, crie sua conta (ou entre) e inscreva-se na disciplina.'); };
  $('cfgQRBaixar').onclick = baixarQRCadastro;
  $('cfgQRTrocar').classList.toggle('oculto', !sessao.admin);
  $('cfgQRTrocar').onclick = function(){
    if(!confirm('Trocar o QR code?\n\nOs QR codes já impressos ou baixados deixam de liberar contas novas: quem usar um antigo vai esperar a sua autorização.')) return;
    var b = this; b.disabled = true;
    api('salaTrocarCodigo', {}).then(function(r){ sessao.professor.sala = r.sala; b.disabled = false; alvo.innerHTML = ''; delete alvo.dataset.feito; desenharQRCadastro(); }).catch(function(e){ b.disabled = false; erroGeral(e.message); });
  };
}
function baixarQRCadastro(){
  if(!window.QRCode){ erroGeral('Não deu para gerar o QR code agora. Tente de novo em alguns segundos.'); return; }
  var d = document.createElement('div');
  new QRCode(d, {text: urlCadastro(), width: 900, height: 900, correctLevel: QRCode.CorrectLevel.M});
  var fonte = d.querySelector('canvas');
  var c = document.createElement('canvas'); c.width = 1000; c.height = 1100;
  var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(fonte, 50, 40, 900, 900);
  g.fillStyle = '#222'; g.textAlign = 'center';
  g.font = 'bold 44px Arial'; g.fillText('Aula por IA · cadastro do aluno', 500, 1010);
  g.font = '26px Arial'; g.fillStyle = '#555'; g.fillText(urlCadastro().split('//').pop().split('?')[0].replace(/[^\/]*$/, '').replace(/\/$/, ''), 500, 1060);
  var a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = 'qrcode-cadastro.png';
  document.body.appendChild(a); a.click(); a.remove();
}
function qrAulas(titulo){ mostrarQR(baseSite() + 'aulas.html' + (codSala() ? '?sala=' + codSala() : ''), titulo, 'Aponte a câmera do celular, entre com sua conta e responda as questões.'); }
function paraCem(v){ var n = Number(String(v).replace(',', '.')); return isNaN(n) ? 0 : Math.round(Math.max(0, Math.min(10, n)) * 10); }
function abrirAba(a){
  if(a !== 'trilha' && window.Trilha) try{ Trilha.parar(); }catch(e){}   // saiu da aula em trilha: para a narração e a conversa
  abaAtual = a;
  marcarHist('prof', a);
  document.querySelectorAll('[data-aba]').forEach(function(b){ b.setAttribute('aria-pressed', String(b.dataset.aba === a)); });
  ['aula', 'quest', 'notas', 'hist', 'estudo', 'disc', 'insc', 'cfg', 'chat', 'msgs', 'trilha', 'agenda'].forEach(function(x){
    $('p' + x.charAt(0).toUpperCase() + x.slice(1)).classList.toggle('oculto', x !== a);
  });
  if(a === 'agenda') abrirAgendaAba();
  if(!resumo) return;
  desenharDiscBarra();
  if(a === 'aula' && G.fase !== 'gravando' && G.fase !== 'encerrada') abrirDarAula();
  if(a === 'quest') abrirQuestoesAba();
  if(a === 'estudo') abrirEstudoProf();
  if(a === 'notas') abrirNotas();
  if(a === 'hist') abrirHistorico();
  if(a === 'insc') carregarInscricoes();
  if(a === 'cfg'){ carregarContaCfg(); carregarChaves(); carregarAudiosGuardados(); desenharQRCadastro(); carregarAvisosAdmin(); carregarCadastrosAdmin(); carregarChavesAlunosAdmin(); carregarMatProfAdmin(); carregarSombraAdmin(); carregarGestaoCfg(); carregarArqExt(); }
  if(a === 'chat') abrirChat($('pChat'));
  if(a === 'trilha') abrirTrilhaAba();
  if(a === 'msgs') carregarMsgsProf();
}

// Aula em trilha (aberta a todos os alunos): o código só é carregado quando a aba abre
// professor: monta as trilhas (aba); aluno: só assiste e interage (caixa na visão de aluno)
function abrirTrilhaAba(){ carregarTrilha($('pTrilha'), 'prof'); }
// 📅 Agenda (agenda.js, carregado só quando a aba abre)
function abrirAgendaAba(){ carregarAgendaJs($('pAgenda')); }
function abrirProf(){
  if(abaAtual === 'agenda') abrirAba('agenda');   // a Agenda não usa a lista de disciplinas: abre sem esperar por ela
  carregarResumo().then(function(){ if(abaAtual === 'agenda'){ if(resumo) desenharDiscBarra(); return; } abrirAba(abaAtual); });
}

function carregarResumo(){
  $('listaDisc').innerHTML = '<p class="carregando">Carregando disciplinas…</p>';
  return api('profResumo').then(function(r){
    resumo = r;
    $('avisoChave').classList.toggle('oculto', r.temChave);
    var b = $('badgeInsc'); b.textContent = r.pendentes; b.classList.toggle('oculto', !r.pendentes);
    if(r.planilhaUrl){ $('linkPlanilha').href = r.planilhaUrl; $('linkPlanilha').classList.remove('oculto'); }
    desenharDisciplinas(); primeirosPassos();
  }).catch(function(e){ soltarTutorial(); $('listaDisc').innerHTML = '<p class="erro">' + esc(e.message) + '</p>'; erroGeral(e.message); });
}
var DISC_GUARDADO = !!DISC;   // ao abrir a página, disciplina encerrada guardada não vale: começa numa ativa (encerradas fechadas)
function discAtual(){
  if(DISC_GUARDADO){ DISC_GUARDADO = false; var dg = discPorId(DISC); if(dg && !dg.ativa && ativas().length) DISC = ''; }
  if(!DISC || !discPorId(DISC)) DISC = (ativas()[0] || resumo.disciplinas[0] || {}).id || '';
  return DISC;
}
function escolherDisc(id){
  DISC = id; notasDisc = id; histDisc = id;
  try{ sessionStorage.setItem('disc_sel', id); }catch(e){}
  if(G.fase === 'inicio' || !G.fase){ var d = discPorId(id); G.disc = d && d.ativa ? id : ''; if(d && d.ativa) G.tempos = d.tempos; }
}
var ABAS_COM_DISC = ['aula', 'quest', 'notas', 'hist', 'estudo'];
function desenharDiscBarra(){
  var el = $('discBarra'); if(!el || !resumo) return;
  var mostra = ABAS_COM_DISC.indexOf(abaAtual) !== -1 && resumo.disciplinas.length;
  el.classList.toggle('oculto', !mostra);
  if(!mostra) return;
  discAtual();
  // durante a gravação a aba Dar aula fica presa na disciplina que está sendo gravada
  el.innerHTML = chipsDisciplinas(DISC, true) + (abaAtual === 'aula' && G.fase === 'gravando' ? '<p class="aviso" style="margin:6px 0 0">Gravando: a aba Dar aula continua na disciplina da aula em andamento.</p>' : '');
  el.querySelectorAll('[data-disc]').forEach(function(b){ b.addEventListener('click', function(){ escolherDisc(b.dataset.disc); abrirAba(abaAtual); }); });
}

/* ---- aba Questões: atalho para as questões de cada aula (abre a mesma tela de acompanhar) ---- */
function abrirQuestoesAba(){
  var el = $('pQuest'), disc = discPorId(discAtual());
  if(!disc){ el.innerHTML = '<div class="caixa"><p>Crie uma disciplina primeiro.</p></div>'; return; }
  el.innerHTML = '<div class="caixa"><h2>Questões · ' + esc(disc.nome) + '</h2><p class="carregando">Carregando…</p></div>';
  api('questoesDisciplina', {disciplinaId: disc.id}).then(function(lista){
    var agora = Date.now();
    var h = '<div class="caixa"><h2>Questões · ' + esc(disc.nome) + '</h2>';
    if(!lista.length) h += '<p class="aviso">Nenhuma questão liberada ainda nesta disciplina.</p>';
    lista.forEach(function(a){
      var aberta = a.abertaAte && a.abertaAte > agora;
      h += '<div class="linha"><span>' + (aberta ? '<span class="tag t-err">● aberta agora</span> ' : '') + '<b>Aula ' + a.numero + ' · ' + esc(String(a.data).split(' ')[0]) + (a.tema ? ' · ' + esc(a.tema) : '') + '</b><br>' +
        '<span class="aviso">' + a.nQuestoes + ' questão(ões) · ' + a.alunosResponderam + ' aluno(s) responderam' + (a.media !== null ? ' · média ' + dez(a.media) : '') +
        (aberta ? ' · fecha em ' + mmss(a.abertaAte - agora) : '') + '</span></span>' +
        '<button type="button" class="' + (aberta ? 'mini' : 'secundario mini') + '" data-qacomp="' + esc(a.id) + '">' + (aberta ? 'Acompanhar' : 'Ver questões e respostas') + '</button></div>';
    });
    h += '<p class="aviso" style="margin-top:8px">Atalho: abre a mesma tela de acompanhar de Dar aula (com a chamada, as respostas e as notas).</p></div>';
    el.innerHTML = h;
    el.querySelectorAll('[data-qacomp]').forEach(function(b){ b.addEventListener('click', function(){
      var a = lista.filter(function(x){ return x.id === b.dataset.qacomp; })[0];
      Q.aula = a; abrirAba('aula'); mostrarAreaQ(); abrirAcompanhamento();
      setTimeout(function(){ var ar = $('areaQ'); if(ar) ar.scrollIntoView({behavior:'smooth', block:'start'}); }, 400);
    }); });
  }).catch(function(e){ el.innerHTML = '<div class="caixa"><p class="erro">' + esc(e.message) + '</p></div>'; });
}

/* ---- aba Estudo dos alunos: turma, banco de questões e configuração ---- */
var EST_PROF = {filtro: 'todas', banco: [], abertos: {}};
function abrirEstudoProf(){
  var el = $('pEstudo'), disc = discPorId(discAtual());
  if(!disc){ el.innerHTML = '<div class="caixa"><p>Crie uma disciplina primeiro.</p></div>'; return; }
  el.innerHTML = '<div id="estTurma" class="caixa"><h2>Estudo dos alunos · ' + esc(disc.nome) + '</h2><p class="carregando">Carregando…</p></div>' +
    '<div id="estRel"></div><div id="estBanco" class="caixa"><h2>Banco de questões do estudo</h2><p class="carregando">Carregando…</p></div><div id="estCfg" class="caixa"></div>';
  api('estudoTurma', {disciplinaId: disc.id}).then(function(r){ desenharEstudoTurma(disc, r); desenharEstudoCfg(disc, r.cfg); })
    .catch(function(e){ $('estTurma').innerHTML = '<p class="erro">' + esc(e.message) + '</p>'; });
  carregarBancoEstudo(disc);
}
// Painel único do estudo da turma: 📝 questões (estudo dirigido) + 📺 aulas em trilha + 🎤 Estudar com IA
function corNivel(v){ return v === null || v === undefined ? ['#eef1f6', '#6b7a90'] : v >= 70 ? ['#dcf2e4', '#1a6b3a'] : v >= 50 ? ['#fff1c9', '#7a5800'] : ['#fde3e0', '#9a2318']; }
function celNivel(v, txt, sub){ var c = corNivel(v); return '<td style="background:' + c[0] + ';color:' + c[1] + ';text-align:center;font-weight:bold;white-space:nowrap">' + (v === null || v === undefined ? '—' : txt) + (sub ? '<div style="font-weight:normal;font-size:11.5px;opacity:.85">' + sub + '</div>' : '') + '</td>'; }
function tempoCurto(sg){ sg = Math.round(sg || 0); var h = Math.floor(sg / 3600), m = Math.round(sg % 3600 / 60); return h ? h + 'h' + (m ? ('0' + m).slice(-2) : '') : m + ' min'; }
/* ---- Painel da turma (29/11/2026): turma toda × só quem usa, retomar, preparo, achavam que sabiam, quem usa × não usa,
   6 semanas, aprendeu e esqueceu, véspera × espalhado, onde param no vídeo, lembrete/reforço, modo projetor ---- */
var EST_ESC = 'todos', EST_PROJ = false;
function nomeTurma(r){ var ord = {}; r.alunos.forEach(function(a, i){ ord[a.id] = i + 1; }); return function(id, nome){ return EST_PROJ ? 'Aluno ' + (ord[id] || '?') : nome; }; }
function botaoAviso(ids, texto, rotulo){ return ids && ids.length ? ' <button type="button" class="link" data-lemb="' + esc(ids.join(',')) + '" data-lembtxt="' + esc(texto) + '">' + (rotulo || '📲 mandar lembrete') + '</button>' : ''; }
function htmlPainelTurma(disc, r){
  var P = r.painel; if(!P) return '';
  var V = P[EST_ESC === 'engajados' ? 'engajados' : 'todos'], nm = nomeTurma(r), prova = P.prova, h = '';
  var pr = prova ? (prova.titulo + (prova.estimada ? ' (data estimada)' : '') + ' · ' + (prova.dias === 0 ? 'hoje' : 'em ' + prova.dias + ' dia' + (prova.dias === 1 ? '' : 's'))) : 'próxima prova';
  // 💡 a plataforma está ajudando?
  var I = P.impacto;
  if(I){
    var caixaN = function(rot, a, b, ra, rb, escala){ var f = function(v){ return v === null || v === undefined ? '—' : escala === 10 ? String(Math.round(v * 10) / 10).replace('.', ',') : dez(v); };
      var dif = a !== null && a !== undefined && b !== null && b !== undefined ? (escala === 10 ? a - b : (a - b) / 10) : null;
      return '<div style="background:#f5f8fe;border-radius:8px;padding:10px"><div class="aviso" style="margin:0 0 4px"><b>' + rot + '</b></div>' +
        '<div style="display:flex;gap:14px;align-items:baseline;flex-wrap:wrap"><span><span class="aviso">' + ra + '</span> <b style="font-size:20px">' + f(a) + '</b></span><span><span class="aviso">' + rb + '</span> <b style="font-size:20px">' + f(b) + '</b></span>' +
        (dif !== null ? '<span style="font-weight:bold;color:' + (dif > 0.2 ? '#1a6b3a' : dif < -0.2 ? '#9a2318' : '#5b6b86') + '">' + (dif > 0 ? '▲ +' : dif < 0 ? '▼ ' : '') + String(Math.round(dif * 10) / 10).replace('.', ',') + '</span>' : '') + '</div></div>'; };
    h += '<div class="caixa" style="margin:0 0 12px;border-left:4px solid #1a7a3c"><h3 style="margin:0">💡 A plataforma está ajudando?</h3><p class="aviso" style="margin:4px 0 8px">Três comparações com os dados da própria turma. Quem usa costuma ser quem já se dedica mais: leia como um sinal, não como prova.</p>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px">' +
      caixaN('Média na matéria (notas oficiais)', I.media.usam, I.media.naoUsam, '🔥 usam (' + I.media.nUsam + ')', 'não usam (' + I.media.nNao + ')', 10) +
      (I.antesDepois.alunos ? caixaN('Questões de sala: antes × depois de começar a usar', I.antesDepois.depois, I.antesDepois.antes, 'depois', 'antes', 100) + '' : '<div style="background:#f5f8fe;border-radius:8px;padding:10px" class="aviso"><b>Questões de sala: antes × depois</b><br>ainda sem dados suficientes</div>') +
      (I.refazer.questoes ? caixaN('Refazer ensina (mesma questão do estudo)', I.refazer.depois, I.refazer.primeira, 'ao refazer', '1ª vez', 100) : '<div style="background:#f5f8fe;border-radius:8px;padding:10px" class="aviso"><b>Refazer ensina</b><br>ninguém refez questões ainda</div>') + '</div>' +
      '<p class="aviso" style="margin:8px 0 0">' + (I.antesDepois.alunos ? 'Antes × depois: ' + I.antesDepois.alunos + ' aluno(s) com questões de sala nos dois períodos. ' : '') + (I.refazer.questoes ? 'Refazer: ' + I.refazer.questoes + ' questão(ões) refeitas.' : '') + '</p></div>';
  }
  // 1 · retomar na próxima aula
  var linhaTema = function(t){ var p = t.com ? Math.round(t.abaixo / t.com * 100) : 0, cor = p >= 50 ? '#E24B4A' : '#EF9F27';
    return '<div style="display:grid;grid-template-columns:minmax(0,1fr) 130px;gap:10px;align-items:center;border-top:1px solid var(--linha);padding:8px 0"><div><b>' + (t.importante ? '⭐ ' : '') + esc(t.nome) + '</b>' +
      '<div class="aviso" style="margin:2px 0 0">' + (t.frentes.length ? 'fraco em ' + esc(t.frentes.join(' e ')) + ' · ' : '') + 'cai na ' + esc(prova ? prova.titulo : 'prova') + (t.aula ? ' · aula: ' + esc(t.aula) : '') + '</div>' +
      (t.erro ? '<div style="font-size:13px;margin:3px 0 0">💬 <b>Erro comum:</b> ' + esc(t.erro) + '</div>' : '') +
      '<div>' + botaoAviso(t.abaixoIds, 'Reforço de ' + t.nome + ': reveja a aula' + (t.aula ? ' "' + t.aula + '"' : '') + ' e faça 2 questões desse assunto em Estudar para a prova.', '📲 mandar reforço a esses ' + t.abaixo) + '</div></div>' +
      '<div><div style="font-size:12px;text-align:right;color:' + (p >= 50 ? '#9a2318' : '#7a5800') + '">' + t.abaixo + ' de ' + t.com + ' aluno(s)</div><div style="height:8px;background:#e3e8f2;border-radius:4px"><i style="display:block;height:8px;border-radius:4px;width:' + p + '%;background:' + cor + '"></i></div></div></div>'; };
  h += '<div class="caixa" style="margin:0 0 12px;border-left:4px solid #E24B4A"><h3 style="margin:0">🎯 Retomar na próxima aula</h3><p class="aviso" style="margin:4px 0 6px">Os temas que mais pesam: quantos alunos estão abaixo de 50 (contando só quem tem dado no tema), ⭐ importância e se cai na ' + esc(pr) + '</p>' +
    (V.retomar.length ? V.retomar.map(linhaTema).join('') + (V.fracos.length > 3 ? '<details style="margin-top:6px"><summary class="link" style="cursor:pointer">ver todos os ' + V.fracos.length + ' temas com alunos abaixo de 50</summary>' + V.fracos.slice(3).map(linhaTema).join('') + '</details>' : '')
      : '<p class="ok" style="margin:6px 0 0">Nenhum tema com alunos abaixo de 50 nesta visão. 👏</p>') + '</div>';
  // 2 · preparo  e  3 · achavam que sabiam
  var pp = V.preparo, tot = pp.prontos.length + pp.caminho.length + pp.risco.length + pp.semDado.length;
  var faixa = function(l, rot, bg, fg){ var n = l.length; return n ? '<div title="' + esc(rot + ': ' + l.map(function(x){ return nm(x.id, x.nome) + (x.preparo !== undefined && x.preparo !== null ? ' (' + x.preparo + '%)' : ''); }).join(', ')) + '" style="flex:' + n + ';background:' + bg + ';color:' + fg + ';display:flex;align-items:center;justify-content:center;white-space:nowrap;padding:0 4px;cursor:help">' + n + ' ' + rot + '</div>' : ''; };
  var cxPrep = '' +
    '<div class="caixa" style="margin:0"><h3 style="margin:0">🏁 Preparo para a ' + esc(prova ? prova.titulo : 'próxima prova') + '</h3><p class="aviso" style="margin:4px 0 8px">' + esc(pr) + ' · preparo de cada aluno nos temas da prova em que ele <b>respondeu</b> questões. Quem só assistiu às aulas fica em "sem dado", não em risco.</p>' +
      (tot ? '<div style="display:flex;height:24px;border-radius:6px;overflow:hidden;font-size:12px">' + faixa(pp.prontos, 'prontos', '#C0DD97', '#27500A') + faixa(pp.caminho, 'a caminho', '#FAC775', '#633806') + faixa(pp.risco, 'em risco', '#F7C1C1', '#791F1F') + faixa(pp.semDado, 'sem dado', '#e3e8f2', '#5b6b86') + '</div><div class="aviso" style="margin:3px 0 0;font-size:11.5px">passe o mouse (ou toque) na faixa para ver os nomes</div>' : '') +
      (pp.risco.length ? '<p style="margin:8px 0 0;font-size:13.5px">⚠ <b>Em risco:</b> ' + pp.risco.map(function(x){ return esc(nm(x.id, x.nome)) + ' <span class="aviso">(' + x.preparo + '% em ' + x.com + ' de ' + x.total + ' temas' + (x.fraco ? ' · mais fraco: ' + esc(x.fraco) : '') + ')</span>'; }).join(' · ') + botaoAviso(pp.risco.map(function(x){ return x.id; }), 'Faltam poucos dias para a ' + (prova ? prova.titulo : 'prova') + '. Abra Estudar para a prova e toque em Começar: o app mostra o que estudar primeiro.', '📲 mandar reforço') + '</p>' : '') +
      (pp.semDado.length ? '<p class="aviso" style="margin:6px 0 0">Sem dado: ' + pp.semDado.length + ' aluno(s) ainda não usaram o estudo.' + botaoAviso(pp.semDado.map(function(x){ return x.id; }), 'O estudo para a ' + (prova ? prova.titulo : 'prova') + ' já está pronto no Aula por IA: abra Estudar para a prova e toque em Começar.', '📲 convidar a usar') + '</p>' : '') + '</div>';
  var cxAch = '<div class="caixa" style="margin:0"><h3 style="margin:0">🤔 Achavam que sabiam</h3><p class="aviso" style="margin:4px 0 8px">marcaram "sei" antes de responder e erraram: sinal de conceito mal entendido</p>' +
      (V.enganos.length ? V.enganos.map(function(x){ return '<div style="display:flex;justify-content:space-between;font-size:14px;margin:3px 0"><span>' + esc(x.tema) + '</span><span style="color:' + (x.alunos >= 3 ? '#9a2318' : '#7a5800') + '">' + x.alunos + ' aluno(s)</span></div>'; }).join('') : '<p class="aviso" style="margin:0">Ninguém por enquanto.</p>') + '</div>';
  // 4 · quem usa × não usa  e  5 · 6 semanas
  var cp = P.comparacao, sem = V.semanas, mx = Math.max.apply(null, sem.map(function(x){ return x.ativos; }).concat([1]));
  var ptsA = sem.map(function(x, i){ return (10 + i * 48) + ',' + (60 - Math.round(x.ativos / mx * 48)); }).join(' ');
  var ptsM = sem.filter(function(x){ return x.media !== null; }).length ? sem.map(function(x, i){ return x.media === null ? null : (10 + i * 48) + ',' + (60 - Math.round(x.media / 100 * 48)); }).filter(Boolean).join(' ') : '';
  var ini = sem[0], fim = sem[sem.length - 1];
  var cxUso = '' +
    '<div class="caixa" style="margin:0"><h3 style="margin:0">📈 Quem usa × quem não usa</h3><p class="aviso" style="margin:4px 0 8px">média nas questões de SALA (todos respondem)</p>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><div style="background:#f5f8fe;border-radius:8px;padding:10px"><div class="aviso">🔥 usam a plataforma</div><b style="font-size:22px;color:#1a6b3a">' + (cp.usam.sala === null ? '—' : dez(cp.usam.sala)) + '</b><div class="aviso">' + cp.usam.n + ' aluno(s)</div></div>' +
      '<div style="background:#f5f8fe;border-radius:8px;padding:10px"><div class="aviso">não usam</div><b style="font-size:22px;color:#9a2318">' + (cp.naoUsam.sala === null ? '—' : dez(cp.naoUsam.sala)) + '</b><div class="aviso">' + cp.naoUsam.n + ' aluno(s)</div></div></div>' +
      '<p class="aviso" style="margin:8px 0 0">Com poucos alunos é um indício, não uma prova estatística.</p></div>';
  var cxSem = '<div class="caixa" style="margin:0"><h3 style="margin:0">📅 Últimas 6 semanas</h3><p class="aviso" style="margin:4px 0 4px">alunos que estudaram · média do estudo</p>' +
      '<svg viewBox="0 0 260 70" style="width:100%;height:80px"><polyline fill="none" stroke="#378ADD" stroke-width="2.5" points="' + ptsA + '"/>' + (ptsM ? '<polyline fill="none" stroke="#1D9E75" stroke-width="2.5" stroke-dasharray="5 3" points="' + ptsM + '"/>' : '') +
      '<text x="10" y="69" font-size="10" fill="#5b6b86">6 semanas atrás</text><text x="222" y="69" font-size="10" fill="#5b6b86">agora</text></svg>' +
      '<div class="aviso"><span style="color:#378ADD">━</span> estudaram ' + ini.ativos + ' → ' + fim.ativos + ' &nbsp; <span style="color:#1D9E75">┅</span> média ' + (ini.media === null ? '—' : dez(ini.media)) + ' → ' + (fim.media === null ? '—' : dez(fim.media)) + '</div></div>';
  h += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px;margin:0 0 12px;align-items:start"><div style="display:grid;gap:12px">' + cxPrep + cxUso + '</div><div style="display:grid;gap:12px">' + cxSem + cxAch + '</div></div>';
  // aprendeu e esqueceu · véspera × espalhado · onde param no vídeo
  var extras = [];
  if(V.esqueceu.length) extras.push('<div class="caixa" style="margin:0"><h3 style="margin:0">🧠 Aprendeu na aula, esqueceu depois</h3><p class="aviso" style="margin:4px 0 8px">bem nas questões de sala (70+), fraco no estudo semanas depois (abaixo de 55): pede revisão espaçada, não explicar de novo</p>' +
    V.esqueceu.map(function(t){ return '<div style="display:flex;justify-content:space-between;font-size:14px;margin:3px 0"><span>' + esc(t.nome) + '</span><span class="aviso">sala ' + dez(t.sala) + ' → estudo ' + dez(t.estudo) + '</span></div>'; }).join('') + '</div>');
  if(V.vespera) { var vv = V.vespera; extras.push('<div class="caixa" style="margin:0"><h3 style="margin:0">🗓 Véspera × espalhado</h3><p class="aviso" style="margin:4px 0 8px">como estudaram nas 2 semanas antes da ' + esc(vv.prova) + '</p>' +
    '<div style="font-size:14px;display:grid;gap:3px"><div>📆 espalhado (3 dias ou mais): <b>' + vv.espalhado + '</b></div><div>⏰ só na véspera (últimos 2 dias): <b>' + vv.vespera + '</b></div><div>🙂 pouco (1 a 2 dias): <b>' + vv.pouco + '</b></div><div class="aviso">não estudou pela plataforma: ' + vv.nada + '</div></div>' +
    '<p class="aviso" style="margin:8px 0 0">Estudo espalhado fixa mais que estudo de véspera: vale comentar com a turma.</p></div>'); }
  if((P.abandono || []).length) extras.push('<div class="caixa" style="margin:0"><h3 style="margin:0">⏸ Onde param de assistir</h3><p class="aviso" style="margin:4px 0 8px">em cada aula em trilha: o trecho em que mais alunos pararam (entre os que começaram)</p>' +
    (function(){ var it = function(a){ return '<div style="font-size:14px;margin:4px 0"><b>' + esc(a.titulo) + '</b><div class="aviso">' + a.terminaram + ' de ' + a.comecaram + ' terminaram' + (a.parada ? ' · ' + a.paradaN + ' pararam em "' + esc(a.parada) + '"' : '') + '</div></div>'; };
      var l = P.abandono.slice().sort(function(a, b){ return (b.comecaram - b.terminaram) - (a.comecaram - a.terminaram); });
      return l.slice(0, 3).map(it).join('') + (l.length > 3 ? '<details><summary class="link" style="cursor:pointer">ver mais (' + (l.length - 3) + ')</summary>' + l.slice(3).map(it).join('') + '</details>' : ''); })() + '</div>');
  if(extras.length) h += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px;margin:0 0 14px">' + extras.join('') + '</div>';
  // 📋 conselho de classe: esforço × desempenho
  var C = P.conselho;
  if(C){
    var grupo = function(tit, cor, l, dica){ return '<div style="border:1px solid var(--linha);border-left:4px solid ' + cor + ';border-radius:0;padding:8px 10px"><b>' + tit + ' (' + l.length + ')</b><div class="aviso" style="margin:2px 0 4px">' + dica + '</div>' +
      (l.length ? l.map(function(x){ return '<div style="font-size:13.5px">' + esc(nm(x.id, x.nome)) + ' <span class="aviso">· média ' + (x.media === null || x.media === undefined ? '—' : String(x.media).replace('.', ',')) + ' · dedicação ' + x.dedicacao + '</span></div>'; }).join('') : '<div class="aviso">ninguém</div>') + '</div>'; };
    h += '<div class="caixa" style="margin:0 0 14px"><div class="linha" style="border:0;padding:0"><h3 style="margin:0">📋 Para o conselho de classe</h3><button type="button" class="link" data-imprconselho>🖨 imprimir</button></div>' +
      '<p class="aviso" style="margin:4px 0 8px">Esforço na plataforma (dedicação 40 ou mais, de 100) × desempenho (média oficial 6 ou mais; sem média, o preparo). Dedicação = dias de estudo, vídeo, questões, refeitas e Estudar com IA — é esforço, não nota.</p>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px">' +
      grupo('💪 Se esforça e vai bem', '#1a7a3c', C.bemComEsforco, 'esforço reconhecido') +
      grupo('🆘 Se esforça, mas ainda tem dificuldade', '#E24B4A', C.esforcoComDificuldade, 'merece apoio: o esforço existe, falta o resultado') +
      grupo('🙂 Vai bem com pouco uso da plataforma', '#378ADD', C.bemPoucoUso, 'estuda de outro jeito ou já domina') +
      grupo('⚠ Pouco esforço e dificuldade', '#e0a800', C.atencao, 'atenção: vale conversar') + '</div>' +
      (C.semDados.length ? '<p class="aviso" style="margin:8px 0 0">Sem nota nem preparo ainda: ' + C.semDados.map(function(x){ return esc(nm(x.id, x.nome)); }).join(', ') + '</p>' : '') + '</div>';
  }
  return h;
}
function abrirFichaAluno(disc, r, id){
  var P = r.painel || {}, F = (P.fichas || {})[id], a = r.alunos.filter(function(x){ return x.id === id; })[0], x = ((r.compilado || {}).porAluno || {})[id] || {}, nm = nomeTurma(r), box = $('estRel');
  if(!a) return;
  var cartao = function(ic, tit, val, sub){ return '<div style="background:#f5f8fe;border:1px solid var(--linha);border-radius:10px;padding:8px 10px;flex:1 1 130px"><div class="aviso">' + ic + ' ' + tit + '</div><div style="font-size:20px;font-weight:bold">' + val + '</div><div class="aviso">' + (sub || '') + '</div></div>'; };
  var nv = function(v){ return v === null || v === undefined ? '—' : dez(v); };
  var h = '<div class="caixa"><div class="linha" style="border:0;padding:0"><h2 style="margin:0">👤 ' + esc(nm(a.id, a.nome)) + (F && F.usa ? ' <span title="usa a plataforma">🔥</span>' : '') + '</h2><button type="button" class="link" id="fecharRel">fechar</button></div>';
  if(!F){ h += '<p class="aviso">Sem dados do painel para este aluno.</p></div>'; box.innerHTML = h; $('fecharRel').addEventListener('click', function(){ box.innerHTML = ''; }); return; }
  h += '<p class="aviso" style="margin:4px 0 10px">' + (F.usa ? '🔥 Usa a plataforma' : 'Ainda usa pouco a plataforma') + ' · estudou em ' + F.dias14 + ' dia(s) nas últimas 2 semanas</p>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">' +
    cartao('📊', 'Média na matéria', F.media === null || F.media === undefined ? '—' : String(F.media).replace('.', ','), 'notas oficiais') +
    cartao('🏁', 'Preparo p/ ' + esc(P.prova ? P.prova.titulo : 'prova'), F.preparo === null ? '—' : F.preparo + '%', F.preparo === null ? 'sem dado (não respondeu questões desses temas)' : (F.preparo >= 70 ? 'pronto' : F.preparo >= 50 ? 'a caminho' : 'em risco') + ' · em ' + F.cobertura.com + ' de ' + F.cobertura.total + ' temas') +
    cartao('💪', 'Dedicação', F.dedicacao.indice + '/100', F.dedicacao.dias28 + ' dia(s) em 4 sem. · ' + F.dedicacao.horas + ' h de vídeo · ' + F.dedicacao.questoes + ' questões · ' + F.dedicacao.refeitas + ' refeitas') +
    cartao('✋', 'Questões de sala', nv(F.sala), F.salaN + ' respondida(s)') +
    cartao('📝', 'Questões do estudo', F.estudoN, F.estudoMedia !== null ? 'média ' + dez(F.estudoMedia) : 'nenhuma') +
    (x.video !== undefined ? cartao('📺', 'Aulas em trilha', x.video === null ? '—' : x.video + '%', x.tempo ? tempoCurto(x.tempo) + ' assistidos' : '') : '') +
    (x.avaliacoes !== undefined ? cartao('🎤', 'Estudar com IA', x.avaliacoes || 0, x.mediaAv !== null && x.mediaAv !== undefined ? 'índice médio ' + x.mediaAv : '') : '') + '</div>';
  // dificuldades
  h += '<h3 style="margin:8px 0 4px">🔴 Dificuldades</h3>' + (F.fracos.length ? '<div class="tabelaBox"><table><thead><tr><th>Tema</th><th>Domínio</th><th>Estudo</th><th>Sala</th><th>Aula</th></tr></thead><tbody>' +
      F.fracos.map(function(t){ return '<tr><td>' + (t.imp ? '⭐ ' : '') + esc(t.nome) + '</td>' + celNivel(t.est, t.est + '%') + celNivel(t.dom, nv(t.dom)) + celNivel(t.sala, nv(t.sala)) + '<td class="aviso">' + esc(t.aula || '—') + '</td></tr>'; }).join('') + '</tbody></table></div>'
      : '<p class="aviso" style="margin:0">Nenhum tema abaixo de 50' + (F.semDado ? ' entre os que têm dado (' + F.semDado + ' de ' + F.totalTemas + ' temas da prova ainda sem dado)' : '') + '.</p>') +
    (F.enganos.length ? '<p style="margin:8px 0 0">🤔 <b>Achava que sabia e errou:</b> ' + F.enganos.map(esc).join(', ') + ' <span class="aviso">(conceito mal entendido)</span></p>' : '') +
    (F.esqueceu.length ? '<p style="margin:6px 0 0">🧠 <b>Foi bem na aula, caiu no estudo depois:</b> ' + F.esqueceu.map(function(t){ return esc(t.nome) + ' <span class="aviso">(sala ' + dez(t.sala) + ' → estudo ' + dez(t.dom) + ')</span>'; }).join(', ') + '</p>' : '') +
    (F.fortes.length ? '<p style="margin:8px 0 0">🟢 <b>Pontos fortes:</b> ' + F.fortes.map(function(t){ return esc(t.nome) + ' <span class="aviso">(' + t.est + '%)</span>'; }).join(', ') + '</p>' : '');
  // evolução
  var sm = F.semanas, mxQ = Math.max.apply(null, sm.map(function(w){ return w.questoes; }).concat([1]));
  h += '<h3 style="margin:14px 0 4px">📈 Evolução</h3><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px">' +
    '<div><div class="aviso" style="margin:0 0 4px">Semana a semana (últimas 6): dias de estudo, questões e média</div><div style="display:flex;gap:6px;align-items:flex-end;height:90px">' +
      sm.map(function(w, i){ var hgt = Math.max(4, Math.round(w.questoes / mxQ * 60)); return '<div style="flex:1;text-align:center;font-size:11px"><div class="aviso" style="margin:0">' + (w.media === null ? '' : dez(w.media)) + '</div><div style="height:' + hgt + 'px;background:' + (w.dias ? '#4f86d9' : '#e3e8f2') + ';border-radius:4px 4px 0 0" title="' + w.dias + ' dia(s), ' + w.questoes + ' questão(ões)"></div><div class="aviso" style="margin:0">' + (i === 5 ? 'agora' : '-' + (5 - i) + 's') + '</div></div>'; }).join('') + '</div></div>' +
    '<div><div class="aviso" style="margin:0 0 4px">Questões de sala, aula a aula</div>' + (F.porAula.length ? '<div style="display:flex;gap:3px;align-items:flex-end;height:90px">' +
      F.porAula.map(function(p){ var c = corNivel(p.nota); return '<div style="flex:1;min-width:8px;text-align:center;font-size:10px"><div style="height:' + Math.max(4, Math.round(p.nota * 0.7)) + 'px;background:' + c[1] + ';opacity:.75;border-radius:3px 3px 0 0" title="aula ' + p.aula + ': ' + dez(p.nota) + '"></div><div class="aviso" style="margin:0">' + p.aula + '</div></div>'; }).join('') + '</div>' : '<p class="aviso">Sem questões de sala ainda.</p>') + '</div></div>';
  h += '<div class="botoes" style="margin-top:12px">' + '<button type="button" class="secundario mini" id="btRelCompleto">📄 relatório completo do estudo</button>' + botaoAviso([id], 'Oi! Passando para lembrar do estudo de ' + disc.nome + (F.fracos.length ? ': vale reforçar ' + F.fracos[0].nome : '') + '. Abra Estudar para a prova e toque em Começar.', '📲 mandar mensagem só para este aluno') + '</div><div id="relCompleto"></div></div>';
  box.innerHTML = h; box.scrollIntoView({behavior: 'smooth', block: 'start'});
  $('fecharRel').addEventListener('click', function(){ box.innerHTML = ''; });
  ligarPainelTurma(box, disc, r);
  $('btRelCompleto').addEventListener('click', function(){ var b = this; b.disabled = true; $('relCompleto').innerHTML = '<p class="carregando">Preparando o relatório… (pode levar uns 15 s na primeira vez)</p>';
    api('relatorioAlunoProf', {disciplinaId: disc.id, alunoId: id}).then(function(rel){ $('relCompleto').innerHTML = htmlRelatorio(rel); }).catch(function(e){ b.disabled = false; $('relCompleto').innerHTML = '<p class="erro">' + esc(e.message) + '</p>'; }); });
}
// tabelão: clicar no cabeçalho ordena (1º clique: maior → menor; 2º: menor → maior); sem dado sempre no fim
var TABELAO_ORDEM = null;
function ligarTabelao(el){
  var tb = el.querySelector('[data-tabelao]'); if(!tb) return;
  var ordenar = function(col, desc, tipo){
    var corpo = tb.querySelector('tbody'), ls = Array.prototype.slice.call(corpo.querySelectorAll('tr'));
    ls.sort(function(a, b){ var va = a.children[col].getAttribute('data-v'), vb = b.children[col].getAttribute('data-v');
      if(va === '' && vb === '') return 0; if(va === '') return 1; if(vb === '') return -1;
      var c = tipo === 'num' ? Number(va) - Number(vb) : va.localeCompare(vb, 'pt'); return desc ? -c : c; });
    ls.forEach(function(x){ corpo.appendChild(x); });
    tb.querySelectorAll('[data-seta]').forEach(function(sp){ sp.textContent = ''; });
    var th = tb.querySelector('th[data-col="' + col + '"] [data-seta]'); if(th) th.textContent = desc ? '▼' : '▲';
    TABELAO_ORDEM = {col: col, desc: desc, tipo: tipo};
  };
  tb.querySelectorAll('th[data-col]').forEach(function(th){ th.addEventListener('click', function(){
    var col = Number(th.dataset.col), tipo = th.dataset.tipo, desc = TABELAO_ORDEM && TABELAO_ORDEM.col === col ? !TABELAO_ORDEM.desc : tipo === 'num';
    ordenar(col, desc, tipo); }); });
  if(TABELAO_ORDEM && tb.querySelector('th[data-col="' + TABELAO_ORDEM.col + '"]')) ordenar(TABELAO_ORDEM.col, TABELAO_ORDEM.desc, TABELAO_ORDEM.tipo);
}
function ligarPainelTurma(el, disc, r){
  el.querySelectorAll('[data-escopo]').forEach(function(b){ b.addEventListener('click', function(){ EST_ESC = b.dataset.escopo; desenharEstudoTurma(disc, r); }); });
  var ic = el.querySelector('[data-imprconselho]'); if(ic) ic.addEventListener('click', function(){
    var C = (r.painel || {}).conselho, F = (r.painel || {}).fichas || {}; if(!C) return;
    var linha = function(x){ var f = F[x.id] || {}, d = f.dedicacao || {}; return '<tr><td>' + esc(x.nome) + '</td><td>' + (x.media === null || x.media === undefined ? '—' : String(x.media).replace('.', ',')) + '</td><td>' + (f.preparo === null || f.preparo === undefined ? '—' : f.preparo + '%') + '</td><td>' + (d.indice || 0) + '</td><td>' + (d.dias28 || 0) + '</td><td>' + (d.horas || 0) + ' h</td><td>' + (d.questoes || 0) + '</td><td>' + ((f.fracos || []).slice(0, 3).map(function(t){ return esc(t.nome); }).join(', ') || '—') + '</td></tr>'; };
    var sec = function(t, l){ return '<h3>' + t + ' (' + l.length + ')</h3>' + (l.length ? '<table><tr><th>Aluno</th><th>Média</th><th>Preparo</th><th>Dedicação</th><th>Dias (4 sem.)</th><th>Vídeo</th><th>Questões</th><th>Dificuldades</th></tr>' + l.map(linha).join('') + '</table>' : '<p>ninguém</p>'); };
    var w = window.open('', '_blank'); if(!w) return;
    w.document.write('<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Conselho de classe — ' + esc(disc.nome) + '</title><style>body{font-family:Arial;font-size:12px;margin:18px}table{border-collapse:collapse;width:100%;margin-bottom:10px}td,th{border:1px solid #999;padding:4px 6px;text-align:left}h3{margin:14px 0 4px}</style></head><body>' +
      '<h2>Conselho de classe · ' + esc(disc.nome) + '</h2><p>Esforço na plataforma Aula por IA × desempenho. Dedicação (0–100) mede esforço (dias de estudo, vídeo, questões, refeitas, Estudar com IA), não nota. Gerado em ' + new Date().toLocaleDateString('pt-BR') + '.</p>' +
      sec('Se esforça e vai bem', C.bemComEsforco) + sec('Se esforça, mas ainda tem dificuldade (merece apoio)', C.esforcoComDificuldade) + sec('Vai bem com pouco uso da plataforma', C.bemPoucoUso) + sec('Pouco esforço e dificuldade', C.atencao) +
      '<scr' + 'ipt>setTimeout(function(){ print(); }, 300);</scr' + 'ipt></body></html>'); w.document.close();
  });
  var pj = el.querySelector('[data-proj]'); if(pj) pj.addEventListener('click', function(){ EST_PROJ = !EST_PROJ; desenharEstudoTurma(disc, r); });
  el.querySelectorAll('[data-lemb]').forEach(function(b){ b.addEventListener('click', function(){
    if(b.nextElementSibling && b.nextElementSibling.dataset && b.nextElementSibling.dataset.lembbox) return;
    var ids = b.dataset.lemb.split(','), box = document.createElement('div'); box.dataset.lembbox = '1';
    box.style.cssText = 'background:#f5f8fe;border:1px solid var(--linha);border-radius:8px;padding:8px;margin:6px 0';
    box.innerHTML = '<div class="aviso" style="margin:0 0 4px">Aviso no celular para ' + ids.length + ' aluno(s) (só chega a quem ligou os avisos). Edite se quiser:</div><textarea rows="2" style="width:100%">' + esc(b.dataset.lembtxt) + '</textarea>' +
      '<div class="botoes" style="margin:4px 0 0"><button type="button" class="mini" data-envlemb>Enviar</button><button type="button" class="link" data-canclemb>cancelar</button></div><div data-msglemb class="aviso"></div>';
    b.parentNode.insertBefore(box, b.nextSibling);
    box.querySelector('[data-canclemb]').addEventListener('click', function(){ box.remove(); });
    box.querySelector('[data-envlemb]').addEventListener('click', function(){ var e = this; e.disabled = true;
      api('lembreteAlunos', {disciplinaId: disc.id, alunoIds: ids, texto: box.querySelector('textarea').value}).then(function(x){
        box.querySelector('[data-msglemb]').innerHTML = '<span class="ok">✓ Enviado a ' + x.alunos + ' aluno(s): chegou em ' + x.celulares + ' celular(es).</span>' + (x.celulares < x.alunos ? ' Quem não ligou os avisos no celular não recebe.' : '') + (x.erro ? ' (' + esc(x.erro) + ')' : '');
      }).catch(function(er){ e.disabled = false; box.querySelector('[data-msglemb]').innerHTML = '<span class="erro">' + esc(er.message) + '</span>'; }); });
  }); });
}
// resumo geral de um aluno em todas as matérias (quanto estuda, notas, evolução, assuntos fracos, tutor)
function abrirGeralAluno(alunoId, linha){
  if(!linha) return;
  if(!linha.classList.contains('oculto')){ linha.classList.add('oculto'); return; }
  linha.classList.remove('oculto');
  var td = linha.querySelector('td'); td.innerHTML = '<p class="carregando">Montando o resumo…</p>';
  api('estudoGeralAluno', {alunoId: alunoId}).then(function(g){
    td.innerHTML = '<div class="convite" style="margin:4px 0"><b>' + esc(EST_PROJ ? 'Aluno' : g.nome) + ' · resumo geral</b>' +
      '<p class="aviso" style="margin:4px 0">' + g.questoes + ' questão(ões) em ' + g.materias.length + ' matéria(s) · média ' + dez(g.media) + ' · ' + g.dias + ' dia(s) de estudo · ' + g.semana + ' nos últimos 7 dias · de ' + esc(g.primeira) + ' a ' + esc(g.ultima) + '</p>' +
      '<div class="tabelaBox"><table><tr><th>Matéria</th><th>Questões</th><th>Média</th><th>Evolução</th><th>Dias</th><th>Última</th><th>Assuntos mais fracos</th><th>Tutor</th></tr>' +
      g.materias.map(function(m){
        var ev = m.inicio !== null && m.fim !== null ? m.fim - m.inicio : null;
        return '<tr><td>' + esc(m.disciplina) + (m.inscrito ? '' : ' <span class="tag t-azul">sem matrícula</span>') + '</td><td>' + m.questoes + '</td><td>' + dez(m.media) + '</td>' +
          '<td>' + (ev === null ? '—' : (ev > 0 ? '↑ ' : ev < 0 ? '↓ ' : '') + dez(Math.abs(ev))) + '</td><td>' + m.dias + '</td><td>' + esc(m.ultima) + '</td>' +
          '<td style="font-size:12.5px">' + (m.fracos.length ? m.fracos.map(function(f){ return esc(f.tema) + ' (' + dez(f.media) + ')'; }).join('; ') : '—') + '</td>' +
          '<td>' + (m.chat ? m.chat.notas + ' nota(s) · ' + String(m.chat.media).replace('.', ',') : '—') + '</td></tr>';
      }).join('') + '</table></div><p class="aviso" style="margin:4px 0 0">Notas de 0 a 10. Evolução = média das 3 últimas questões menos a das 3 primeiras (com 6 ou mais).</p></div>';
  }).catch(function(e){ td.innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
}
function desenharEstudoTurma(disc, r){
  var t = r.turma, c = r.compilado || {temTrilhas: false, temAvaliacoes: false, turma: {}, porAluno: {}, temas: []};
  var pa = c.porAluno || {}, temV = c.temTrilhas, temA = c.temAvaliacoes;
  var h = '<h2>Estudo dos alunos · ' + esc(disc.nome) + ' ' + ajuda('O <b>estudo dirigido</b> é o treino dos alunos para a prova (em "Minhas matérias" → 📚 Estudar). Não conta na nota. As questões são criadas pela IA a partir das aulas, da sua apostila e das suas regras, e ficam num banco reaproveitado por todos. Aqui você acompanha quem está estudando, os temas mais fracos da turma e o relatório de cada aluno.') + '</h2>';
  // quem está no modo revisão para a prova (o aluno marca na aba Estudar para a prova)
  if((r.revisando || []).length) h += '<div class="convite" style="margin:0 0 12px;border-left-color:#1a7a3c"><b>🔁 Revisando para a prova (' + r.revisando.length + ')</b> ' + ajuda('Alunos que marcaram, na aba Estudar para a prova, que já estudaram e entraram no modo revisão: revisão espaçada, simulado, revisão relâmpago e folha de véspera. A nota do simulado é a que eles tirariam se a prova fosse hoje (não vale nota).') +
    '<div class="tabelaBox" style="margin-top:6px"><table><tr><th>Aluno</th><th>Desde</th><th>Simulados</th><th>Último simulado</th></tr>' + r.revisando.map(function(x){ return '<tr><td>' + esc(x.nome) + '</td><td>' + esc(x.desde) + '</td><td>' + x.simulados + '</td><td>' + (x.ultimo === null ? '—' : '<b>' + String(x.ultimo).replace('.', ',') + '</b>') + '</td></tr>'; }).join('') + '</table></div></div>';
  var P = r.painel, VV = P ? P[EST_ESC === 'engajados' ? 'engajados' : 'todos'] : null, nmA = nomeTurma(r);
  if(P) h += '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:4px 0 4px"><div style="display:inline-flex;border:2px solid #17389C;border-radius:10px;overflow:hidden">' +
    '<button type="button" data-escopo="todos" style="border:0;border-radius:0;box-shadow:none;margin:0;padding:7px 12px;font-weight:bold;background:' + (EST_ESC !== 'engajados' ? '#17389C;color:#fff' : '#fff;color:#17389C') + '">👥 Turma toda (' + r.alunos.length + ')</button>' +
    '<button type="button" data-escopo="engajados" style="border:0;border-radius:0;box-shadow:none;margin:0;padding:7px 12px;font-weight:bold;background:' + (EST_ESC === 'engajados' ? '#17389C;color:#fff' : '#fff;color:#17389C') + '">🔥 Só quem usa (' + P.usam.length + ')</button></div>' +
    '<button type="button" class="link" data-proj>' + (EST_PROJ ? '👁 mostrar os nomes' : '📽 modo projetor (esconde os nomes)') + '</button></div>' +
    '<p class="aviso" style="margin:0 0 8px">' + (EST_ESC === 'engajados' ? '🔥 Só quem usa: ' + esc(P.criterio) + '.' : 'Todos os inscritos. Quem ainda não usa a plataforma conta como "sem dado" (não como zero).') + '</p>';
  // 1) a semana em números
  var card = function(ic, tit, val, sub){ return '<div style="background:#f5f8fe;border:1px solid var(--linha);border-radius:10px;padding:10px 12px;flex:1 1 150px;min-width:140px"><div class="aviso">' + ic + ' ' + tit + '</div><div style="font-size:22px;font-weight:bold;color:var(--navy);line-height:1.2">' + val + '</div><div class="aviso">' + (sub || '') + '</div></div>'; };
  var ativos = c.turma && c.turma.ativos7 !== undefined ? c.turma.ativos7 : t.estudaramSemana;
  var K = VV ? VV.cards : {ativos7: ativos, alunos: t.alunos, respostas: t.respostas, media: t.media, horasTrilha: (c.turma || {}).horasTrilha, videoMedio: (c.turma || {}).videoMedio, avaliacoes: (c.turma || {}).avaliacoes, mediaAv: (c.turma || {}).mediaAv};
  h += '<div style="display:flex;gap:10px;flex-wrap:wrap;margin:6px 0 14px">' +
    card('👥', 'Estudaram na semana', K.ativos7 + ' de ' + K.alunos, temV || temA ? 'em qualquer frente' : 'no estudo dirigido') +
    card('📝', 'Questões do estudo', K.respostas, K.media !== null ? 'média ' + dez(K.media) : 'nenhuma ainda') +
    (temV ? card('📺', 'Aulas em trilha', (K.horasTrilha || 0).toString().replace('.', ',') + ' h', 'vídeo assistido: ' + (K.videoMedio === null || K.videoMedio === undefined ? '—' : K.videoMedio + '%') + ' em média' + (VV ? ' (de quem assistiu)' : '')) : '') +
    (temA ? card('🎤', 'Estudar com IA', K.avaliacoes, K.mediaAv !== null && K.mediaAv !== undefined ? 'índice médio ' + K.mediaAv : 'nenhuma avaliação ainda') : '') + '</div>';
  // 2) alertas: quem parou e onde a turma está fraca
  var naVisao = function(a){ return !P || EST_ESC !== 'engajados' || P.usam.indexOf(a.id) !== -1; };
  var parados = r.alunos.filter(naVisao).filter(function(a){ var x = pa[a.id]; return !x || x.diasSem === null || x.diasSem >= 7; });
  var fracos = (c.temas || []).filter(function(tm){ var v = [tm.questoes, tm.video, tm.aval].filter(function(x){ return x !== null && x !== undefined; }); return v.length && v.filter(function(x){ return x < 50; }).length >= Math.min(2, v.length); });
  if(parados.length || (fracos.length && !P) || (t.temasFracos.length && !P)){
    h += '<div class="convite" style="margin-bottom:14px">' +
      (parados.length ? '<div>😴 <b>Sem estudar há 7 dias ou mais:</b> ' + parados.map(function(a){ return esc(nmA(a.id, a.nome)); }).join(', ') + botaoAviso(parados.map(function(a){ return a.id; }), 'Que tal retomar o estudo de ' + disc.nome + '? Abra Estudar para a prova e toque em Começar: leva poucos minutos.') + '</div>' : '') +
      (fracos.length && !P ? '<div style="margin-top:4px">⚠ <b>Temas fracos em mais de uma frente:</b> ' + fracos.map(function(x){ return esc(x.nome); }).join(', ') + ' <span class="aviso">(vale retomar em sala)</span></div>' : '') +
      (!P && !fracos.length && t.temasFracos.length ? '<div style="margin-top:4px"><b>Temas mais fracos nas questões:</b> ' + t.temasFracos.map(function(x){ return esc(x.tema) + ' (' + dez(x.media) + ')'; }).join(' · ') + '</div>' : '') + '</div>';
  }
  h += htmlPainelTurma(disc, r);
  // 3) mapa da turma por tema, na ordem do curso
  var comDado = (c.temas || []).filter(function(tm){ return tm.respostas || tm.temTrilha || tm.avaliacoes; });
  if(comDado.length){
    var grupos = [], porG = {};
    comDado.forEach(function(tm){ if(!porG[tm.grupo]){ porG[tm.grupo] = []; grupos.push(tm.grupo); } porG[tm.grupo].push(tm); });
    var med = function(l){ l = l.filter(function(x){ return x !== null && x !== undefined; }); return l.length ? Math.round(l.reduce(function(a, b){ return a + b; }, 0) / l.length) : null; };
    h += '<p style="margin:4px 0 6px"><b>🗺 Mapa da turma por tema</b> <span class="aviso">clique num grande tema para ver os assuntos · turma toda · na ordem do curso · verde 70+ · amarelo 50–69 · vermelho abaixo de 50 · o vídeo conta quem não assistiu como 0%</span></p>' +
      '<div class="tabelaBox" style="margin-bottom:16px"><table><thead><tr><th>Tema</th>' + (temV ? '<th style="text-align:center">📺 vídeo</th>' : '') + '<th style="text-align:center">📝 questões</th>' + (temA ? '<th style="text-align:center">🎤 Estudar com IA</th>' : '') + '</tr></thead><tbody>' +
      grupos.map(function(g){
        var l = porG[g];
        var gi = grupos.indexOf(g);
        return '<tr style="background:#f5f8fe;cursor:pointer" data-grp="' + gi + '" title="clique para ver os assuntos"><td><b><span data-seta>▸</span> ' + esc(g) + '</b> <span class="aviso">(' + l.length + ')</span></td>' + (temV ? celNivel(med(l.map(function(x){ return x.video; })), med(l.map(function(x){ return x.video; })) + '%') : '') +
          celNivel(med(l.map(function(x){ return x.questoes; })), dez(med(l.map(function(x){ return x.questoes; })))) + (temA ? celNivel(med(l.map(function(x){ return x.aval; })), med(l.map(function(x){ return x.aval; }))) : '') + '</tr>' +
          l.map(function(tm){
            return '<tr data-de="' + gi + '" style="display:none"><td style="padding-left:20px">' + (fracos.indexOf(tm) !== -1 ? '⚠ ' : '') + esc(tm.nome) + '</td>' + (temV ? (tm.temTrilha ? celNivel(tm.video, tm.video + '%') : '<td style="text-align:center" class="aviso">sem aula em trilha</td>') : '') +
              celNivel(tm.questoes, dez(tm.questoes), tm.respostas ? tm.alunosQ + ' aluno(s) · ' + tm.respostas + ' resp.' : '') + (temA ? celNivel(tm.aval, tm.aval, tm.avaliacoes ? tm.avaliacoes + ' aval.' : '') : '') + '</tr>';
          }).join('');
      }).join('') + '</tbody></table></div>';
  }
  // 4) cada aluno: a semana dia a dia + as três frentes
  var semana = function(d){
    var nomes = ['hoje', 'ontem', 'há 2 dias', 'há 3 dias', 'há 4 dias', 'há 5 dias', 'há 6 dias'];
    return '<span style="display:inline-flex;gap:2px">' + [6, 5, 4, 3, 2, 1, 0].map(function(i){
      var b = d ? d[i] : 0, n = (b & 1 ? 1 : 0) + (b & 2 ? 1 : 0) + (b & 4 ? 1 : 0);
      var o = []; if(b & 1) o.push('vídeo'); if(b & 2) o.push('questões'); if(b & 4) o.push('Estudar com IA');
      return '<span title="' + nomes[i] + (o.length ? ': ' + o.join(', ') : ': nada') + '" style="width:11px;height:14px;border-radius:3px;background:' + ['#e3e8f2', '#9fc0ef', '#4f86d9', '#17389C'][n] + '"></span>';
    }).join('') + '</span>';
  };
  // estudo × prova (07/12/2026): destaques (estudo + nota da prova) e quem estudou × quem não estudou
  var EPV = P && P.estudoProva, notaPv = function(n){ return n === null || n === undefined ? '—' : (Math.round(Number(n) * 10) / 10).toFixed(1).replace('.', ','); };
  if(EPV){
    var rsPv = EPV.resumo || {}, eAPv = rsPv.estudaram || {}, eNPv = rsPv.naoEstudaram || {};
    h += '<div class="convite" style="margin:0 0 12px;border-left-color:#c79a00"><b>🌟 Destaques: estudo + nota da prova</b> ' + ajuda('Para cada aluno vale a <b>última prova com nota</b> e o estudo feito <b>para ela</b> (questões do estudo depois da prova anterior e até o dia da prova). Pontos: 60 da nota da prova + 20 dos dias de estudo (até 8) + 20 das questões (até 30). Só entra quem fez ' + EPV.minimo + ' questões ou mais. Nota lançada à mão, sem prova marcada, fica de fora.') +
      (EPV.destaques.length ? '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px">' + EPV.destaques.map(function(dq, i){
        return '<div style="background:#fff;border:1px solid var(--linha);border-radius:10px;padding:8px 12px;flex:1 1 170px;min-width:160px"><div style="font-size:20px">' + (['🥇', '🥈', '🥉'][i] || '🏅') + '</div><b>' + esc(nmA(dq.id, dq.nome)) + '</b>' +
          '<div class="aviso">' + esc(dq.prova) + ': <b>' + notaPv(dq.nota) + '</b> · ' + dq.questoes + ' questões em ' + dq.dias + ' dia(s)' + (dq.media !== null ? ' · estudo ' + dez(dq.media) : '') + '</div></div>'; }).join('') + '</div>'
        : '<p class="aviso" style="margin:6px 0 0">Ninguém fez ' + EPV.minimo + ' questões do estudo ou mais antes da última prova.</p>') +
      '<p class="aviso" style="margin:8px 0 0">Na prova: quem estudou (' + EPV.minimo + '+ questões) tirou <b>' + notaPv(eAPv.media) + '</b> em média (' + (eAPv.n || 0) + ' aluno(s)) · quem não estudou, <b>' + notaPv(eNPv.media) + '</b> (' + (eNPv.n || 0) + ' aluno(s)).' + ((eAPv.n || 0) < 3 || (eNPv.n || 0) < 3 ? ' Poucos alunos num dos grupos: compare com cuidado.' : '') + '</p></div>';
  }
  h += '<p style="margin:4px 0 6px"><b>🏆 Cada aluno · ranking</b> <span class="aviso">clique no nome de uma coluna para ordenar (maior → menor; de novo, menor → maior) · a barrinha é a última semana, dia a dia</span></p>';
  var FI = (P && P.fichas) || {}, lista = r.alunos.filter(naVisao);
  // tabelão: cada célula guarda o valor para ordenar (data-v); sem dado vai sempre para o fim
  var td = function(v, html, extra){ return '<td data-v="' + (v === null || v === undefined || v === '' ? '' : v) + '"' + (extra || '') + '>' + html + '</td>'; };
  var tdNivel = function(v, txt, sub){ var c = corNivel(v); return '<td data-v="' + (v === null || v === undefined ? '' : v) + '" style="background:' + c[0] + ';color:' + c[1] + ';text-align:center;font-weight:bold;white-space:nowrap">' + (v === null || v === undefined ? '—' : txt) + (sub ? '<div style="font-weight:normal;font-size:11px">' + sub + '</div>' : '') + '</td>'; };
  var cols = [['Aluno', 'txt'], ['Média', 'num']].concat(EPV ? [['Estudo × prova', 'num']] : []).concat([['Preparo', 'num'], ['Sala', 'num'], ['Dedicação', 'num'], ['Dias (4 sem.)', 'num']])
    .concat(temV ? [['Vídeo (h)', 'num'], ['Vídeo %', 'num']] : []).concat([['Questões', 'num'], ['Refeitas', 'num']]).concat(temA ? [['Estudar c/ IA', 'num']] : [])
    .concat([['Tutor (0–10)', 'num'], ['Evolução', 'num'], ['Semana', 'nao'], ['Ponto fraco', 'txt'], ['Última atividade', 'num'], ['', 'nao']]);
  h += lista.length ? '<div class="tabelaBox"><table data-tabelao><thead><tr>' + cols.map(function(c, i){ return '<th' + (c[1] !== 'nao' ? ' data-col="' + i + '" data-tipo="' + c[1] + '" style="cursor:pointer;white-space:nowrap" title="clique para ordenar"' : '') + '>' + c[0] + (c[1] !== 'nao' ? ' <span data-seta class="aviso"></span>' : '') + '</th>'; }).join('') + '</tr></thead><tbody>' + lista.map(function(a){
    var x = pa[a.id] || {}, fi = FI[a.id] || null, d = fi ? fi.dedicacao : null;
    var aum = a.inicio !== null && a.inicio !== undefined && a.fim !== null && a.fim !== undefined ? a.fim - a.inicio : null;
    var ultMs = x.diasSem === null || x.diasSem === undefined ? '' : -x.diasSem;
    return '<tr>' + td(nmA(a.id, a.nome).toLowerCase(), '<b>' + esc(nmA(a.id, a.nome)) + '</b>' + (P && P.usam.indexOf(a.id) !== -1 ? ' <span title="usa a plataforma">🔥</span>' : '')) +
      td(fi && fi.media !== null && fi.media !== undefined ? fi.media : '', fi && fi.media !== null && fi.media !== undefined ? String(fi.media).replace('.', ',') : '—') +
      (EPV ? (function(){ var e = EPV.porAluno[a.id];
        if(!e) return td('', '<span class="aviso">sem prova</span>');
        // compara a média do estudo (0–10) com a nota da prova: diferença de 2 pontos ou mais vira alerta
        var dif = e.media === null || e.questoes < EPV.minimo ? null : e.nota - e.media / 10;
        var sinal = dif === null ? '' : dif <= -2 ? ' <span title="foi bem no estudo e pior na prova">⚠ pior na prova</span>' : dif >= 2 ? ' <span title="foi melhor na prova do que no estudo">▲ melhor na prova</span>' : ' <span title="estudo e prova parecidos">✓ parecido</span>';
        return td(e.nota, '<b>' + esc(e.prova) + ' ' + notaPv(e.nota) + '</b>' + (e.provisoria ? ' <span class="aviso">(provisória)</span>' : '') +
          '<div style="font-size:11px;white-space:nowrap">' + (e.questoes ? e.questoes + ' q · ' + e.dias + ' dia(s) · estudo ' + dez(e.media) + sinal : '<span class="aviso">não estudou antes</span>') + '</div>'); })() : '') +
      (fi && fi.preparo !== null ? tdNivel(fi.preparo, fi.preparo + '%', 'em ' + fi.cobertura.com + '/' + fi.cobertura.total) : td('', '<span class="aviso">sem dado</span>')) +
      (fi && fi.sala !== null ? tdNivel(fi.sala, dez(fi.sala)) : td('', '<span class="aviso">—</span>')) +
      td(d ? d.indice : '', d ? '<b>' + d.indice + '</b>' : '—') + td(d ? d.dias28 : '', d ? d.dias28 : '—') +
      (temV ? td(x.tempo ? Math.round(x.tempo / 360) / 10 : 0, x.tempo ? tempoCurto(x.tempo) : '<span class="aviso">0</span>') + td(x.video === null || x.video === undefined ? '' : x.video, x.video ? x.video + '%' : '<span class="aviso">—</span>') : '') +
      td(a.questoes || 0, a.questoes ? a.questoes + ' <span class="aviso">· ' + dez(a.media) + '</span>' : '<span class="aviso">0</span>') + td(d ? d.refeitas : '', d ? d.refeitas : '—') +
      (temA ? td(x.avaliacoes || 0, x.avaliacoes ? x.avaliacoes + ' <span class="aviso">· melhor ' + x.melhorAv + '</span>' : '<span class="aviso">0</span>') : '') +
      (function(){ var ch = a.chat, tem = ch && ch.media !== null && ch.media !== undefined;
        return td(tem ? ch.media : '', ch && (ch.mensagens || (ch.conceitos || []).length) ? (tem ? '<b>' + String(ch.media).replace('.', ',') + '</b>' : '—') + ' <span class="aviso">· ' + (ch.mensagens || 0) + ' msg</span>' : '<span class="aviso">—</span>',
          ch && ch.resumo ? ' title="' + esc(ch.resumo) + '"' : ''); })() +
      td(aum === null ? '' : aum, aum === null ? '<span class="aviso" title="precisa de 4 questões ou mais">—</span>' : '<b style="color:' + (aum > 0 ? '#1a6b3a' : aum < 0 ? '#9a2318' : '#5b6b86') + '">' + (aum > 0 ? '▲ +' : aum < 0 ? '▼ ' : '') + dez(aum) + '</b> <span class="aviso">(' + dez(a.inicio) + ' → ' + dez(a.fim) + ')</span>') +
      '<td>' + semana(x.dias) + '</td>' + td(String(a.temaFraco || '').toLowerCase(), esc(a.temaFraco || '—')) +
      td(ultMs, x.ultima ? esc(x.ultima) + (x.diasSem >= 7 ? ' <span class="tag t-warn">parado</span>' : '') : '<span class="tag t-warn">não estudou</span>') +
      '<td><button type="button" class="link" data-relaluno="' + esc(a.id) + '">👤 ver aluno</button></td></tr>';
  }).join('') + '</tbody></table></div><p class="aviso" style="margin:4px 0 0"><b>Evolução</b> = média das 3 últimas questões do estudo menos a das 3 primeiras (precisa de 4 ou mais). <b>Dedicação</b> = esforço (dias, vídeo, questões, refeitas, Estudar com IA), não nota.' + (EPV ? ' <b>Estudo × prova</b> = nota da última prova e o estudo feito para ela (questões, dias e média do estudo); ⚠ quando a prova ficou 2 pontos ou mais abaixo do estudo.' : '') + '</p>' : '<p class="aviso">Nenhum aluno nesta visão.</p>';
  var comChat = lista.filter(function(a){ return a.chat && (a.chat.mensagens || (a.chat.conceitos || []).length); });
  if(comChat.length) h += '<details class="caixa" style="margin-top:10px"><summary style="cursor:pointer"><b>🎓 Tutor (chat dos alunos)</b> <span class="aviso">' + comChat.length + ' aluno(s) · notas por conceito de 0 a 10 · resumo feito pela IA (de madrugada, pelo Claude)</span></summary>' +
    comChat.map(function(a){ var ch = a.chat;
      return '<div style="border-top:1px solid #e5e7eb;padding:8px 0"><b>' + esc(nmA(a.id, a.nome)) + '</b> <span class="aviso">' + (ch.mensagens || 0) + ' mensagens' + (ch.ultima ? ' · última ' + esc(ch.ultima) : '') +
        (ch.media !== null && ch.media !== undefined ? ' · média ' + String(ch.media).replace('.', ',') : '') + (ch.por ? ' · resumo: ' + esc(ch.por) : '') + '</span>' +
        (ch.resumo ? '<p style="margin:4px 0;font-size:14px">' + esc(ch.resumo) + '</p>' : '') +
        (ch.fortes && ch.fortes.length ? '<p class="aviso" style="margin:2px 0">Fortes: ' + esc(ch.fortes.join('; ')) + '</p>' : '') +
        (ch.fracos && ch.fracos.length ? '<p class="aviso" style="margin:2px 0">Fracos: ' + esc(ch.fracos.join('; ')) + '</p>' : '') +
        (ch.proximo ? '<p class="aviso" style="margin:2px 0">Próximo passo: ' + esc(ch.proximo) + '</p>' : '') +
        ((ch.conceitos || []).length ? '<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px">' + ch.conceitos.map(function(n){ var c = n.nota >= 8 ? ['#e8f5ec', '#1e6b3a'] : n.nota >= 6 ? ['#fff6dc', '#8a6100'] : ['#fdecea', '#b3261e'];
          return '<span style="font-size:12.5px;border-radius:999px;padding:2px 8px;background:' + c[0] + ';color:' + c[1] + '">' + esc(n.conceito) + ' <b>' + String(n.nota).replace('.', ',') + '</b>' + (n.antes !== null && n.antes !== undefined ? (n.nota > n.antes ? ' ↑' : n.nota < n.antes ? ' ↓' : '') : '') + '</span>'; }).join('') + '</div>' : '') + '</div>';
    }).join('') + '</details>';
  var semM = r.semMatricula || [];
  if(semM.length) h += '<details class="caixa" style="margin-top:10px"><summary style="cursor:pointer"><b>📚 Estudando sem matrícula</b> <span class="aviso">' + semM.length + ' aluno(s) · treinam esta matéria pela Biblioteca sem estar inscritos (não entram em notas nem chamada)</span></summary>' +
    '<div class="tabelaBox" style="margin-top:6px"><table><tr><th>Aluno</th><th>Questões</th><th>Média</th><th>Dias</th><th>Última</th><th></th></tr>' +
    semM.map(function(a, i){ return '<tr><td>' + esc(EST_PROJ ? 'Aluno sem matrícula ' + (i + 1) : a.nome) + '</td><td>' + a.questoes + '</td><td>' + dez(a.media) + '</td><td>' + a.dias + '</td><td>' + esc(a.ultima) + '</td>' +
      '<td><button type="button" class="link" data-geral="' + esc(a.id) + '">📊 resumo geral</button></td></tr><tr class="oculto" data-geralbox="' + esc(a.id) + '"><td colspan="6"></td></tr>'; }).join('') +
    '</table></div></details>';
  $('estTurma').innerHTML = h;
  $('estTurma').querySelectorAll('[data-geral]').forEach(function(b){ b.addEventListener('click', function(){ abrirGeralAluno(b.dataset.geral, $('estTurma').querySelector('[data-geralbox="' + b.dataset.geral + '"]')); }); });
  ligarPainelTurma($('estTurma'), disc, r);
  ligarTabelao($('estTurma'));
  $('estTurma').querySelectorAll('[data-grp]').forEach(function(tr){ tr.addEventListener('click', function(){
    var filhos = $('estTurma').querySelectorAll('[data-de="' + tr.dataset.grp + '"]'), abrir = filhos.length && filhos[0].style.display === 'none';
    filhos.forEach(function(f){ f.style.display = abrir ? '' : 'none'; }); var sp = tr.querySelector('[data-seta]'); if(sp) sp.textContent = abrir ? '▾' : '▸'; }); });
  $('estTurma').querySelectorAll('[data-relaluno]').forEach(function(b){ b.addEventListener('click', function(){
    if(r.painel){ abrirFichaAluno(disc, r, b.dataset.relaluno); return; }
    var box = $('estRel'); box.innerHTML = '<div class="caixa"><p class="carregando">Preparando o relatório… (pode levar uns 15 s na primeira vez)</p></div>';
    box.scrollIntoView({behavior:'smooth', block:'start'});
    api('relatorioAlunoProf', {disciplinaId: disc.id, alunoId: b.dataset.relaluno}).then(function(rel){
      box.innerHTML = '<div class="caixa"><div class="linha" style="border:0;padding:0"><h2 style="margin:0">Relatório · ' + esc(rel.aluno) + '</h2><button type="button" class="link" id="fecharRel">fechar</button></div>' + htmlRelatorio(rel) + '</div>';
      $('fecharRel').addEventListener('click', function(){ box.innerHTML = ''; });
    }).catch(function(e){ box.innerHTML = '<div class="caixa"><p class="erro">' + esc(e.message) + '</p></div>'; });
  }); });
}
function carregarBancoEstudo(disc){
  api('bancoEstudo', {disciplinaId: disc.id}).then(function(b){ EST_PROF.banco = b; desenharBancoEstudo(disc); })
    .catch(function(e){ $('estBanco').innerHTML = '<p class="erro">' + esc(e.message) + '</p>'; });
  // 📚 andamento da biblioteca da noite (07/12/2026): chega depois; se falhar, a linha só não aparece
  api('bibliotecaResumo', {disciplinaId: disc.id}).then(function(r){ EST_PROF.biblio = {disc: disc.id, r: r}; if(EST_PROF.banco) desenharBancoEstudo(disc); }).catch(function(){});
}
// linha discreta no topo do banco: quantos assuntos já têm as 8 questões da biblioteca; alerta só se ela parou
function htmlBibliotecaResumo(disc){
  var B = EST_PROF.biblio && EST_PROF.biblio.disc === disc.id ? EST_PROF.biblio.r : null;
  if(!B || !B.total) return '';
  var falta = B.assuntos.filter(function(a){ return a.n < B.meta && !a.cheio; }).sort(function(x, y){ return x.n - y.n; });
  return '<details style="margin:0 0 8px;font-size:13.5px"><summary style="cursor:pointer;color:#5b6b86">📚 Biblioteca da noite: <b>' + B.completos + ' de ' + B.total + '</b> assuntos com as ' + B.meta + ' questões' +
      (B.ultimas24h ? ' · +' + B.ultimas24h + ' nas últimas 24 h' : '') +
      (B.parada ? ' <b style="color:#b3261e">· ⚠ parada há ' + B.diasSem + ' dia(s)</b>' : '') + (!B.ativa ? ' · <b>disciplina inativa: a biblioteca não trabalha nela</b>' : '') + '</summary>' +
    '<p class="aviso" style="margin:6px 0">De madrugada (23h às 2h), o modelo forte escreve até ' + B.meta + ' questões por assunto com a sobra da cota do dia. A revisão das 5h te avisa no celular se algo der errado.' +
      (B.parada ? ' <b>Parada:</b> faltam assuntos e nenhuma questão nova chegou há ' + B.diasSem + ' dia(s); a revisão das 5h investiga a causa.' : '') + '</p>' +
    (falta.length ? '<div style="columns:2 260px;column-gap:18px">' + falta.map(function(a){ return '<div style="break-inside:avoid;padding:1px 0">' + esc(a.nome) + ' <span class="aviso">' + a.n + '/' + B.meta + '</span></div>'; }).join('') + '</div>'
      : '<p class="aviso" style="margin:0">Todos os assuntos já têm as ' + B.meta + ' questões.</p>') + '</details>';
}
function desenharBancoEstudo(disc){
  var b = EST_PROF.banco, f = EST_PROF.filtro;
  var n = {todas: b.length, nova: 0, boa: 0, banida: 0, pausada: 0};
  b.forEach(function(q){ n[q.status] = (n[q.status] || 0) + 1; });
  var lista = b.filter(function(q){ return f === 'todas' ? q.status !== 'banida' && q.status !== 'pausada' : q.status === f; });
  var h = '<h2>Banco de questões do estudo ' + ajuda('Todas as questões já criadas para o estudo desta disciplina. <b>✓ boa</b>: marca como exemplo do que você gosta. <b>🚫 banir</b>: tira do estudo; escreva o motivo, porque é com ele que a IA aprende o seu jeito de cobrar (os motivos viram as "regras" lá embaixo). Quem já respondeu uma questão banida mantém o histórico. O banco vai junto quando a disciplina é copiada para o próximo semestre.') + '</h2>' + htmlBibliotecaResumo(disc) +
    '<div class="chips" style="margin-bottom:8px">' + [['todas', 'em uso'], ['nova', 'não revisadas'], ['boa', 'boas'], ['pausada', 'pausadas pela madrugada'], ['banida', 'banidas']].filter(function(x){ return x[0] !== 'pausada' || n.pausada; }).map(function(x){
      return '<button type="button" class="chip" data-bfiltro="' + x[0] + '" aria-pressed="' + (f === x[0]) + '">' + x[1] + ' (' + (x[0] === 'todas' ? b.length - (n.banida || 0) - (n.pausada || 0) : n[x[0]] || 0) + ')</button>'; }).join('') + '</div>' +
    '<p class="aviso" style="margin:0 0 8px">Nível de cada questão: <b>1</b> básica · <b>2</b> média · <b>3</b> desafio (clique no nível para trocar). Cada aluno recebe as questões do nível que serve para ele: começa no 2, sobe quando vai bem, desce um degrau quando vai mal duas vezes no assunto, e nunca fica só no 1. Respostas de teste não contam. <b>Você não precisa revisar:</b> toda madrugada a IA confere cada questão nova (assunto certo, se dá para responder com a sua aula, nível, repetidas) e marca <b>✓ boa</b> ou <b>🚫 banida</b> com o motivo — o motivo ensina a IA a gerar melhor. Se discordar, é só mudar aqui: a sua decisão vale e a IA não troca o que você marcou.</p>';
  if(!lista.length) h += '<p class="aviso">' + (b.length ? 'Nenhuma questão neste filtro.' : 'Ainda não há questões: elas são criadas quando os alunos começam a estudar.') + '</p>';
  lista.forEach(function(q){
    var aberto = EST_PROF.abertos[q.id];
    h += '<div class="linha" style="align-items:flex-start' + (q.status === 'banida' ? ';background:#fdf2f2' : '') + '"><span style="flex:1;min-width:240px">' +
      '<span class="tag t-azul">' + esc(q.tema) + '</span> ' + '<button type="button" class="tag" style="cursor:pointer;border:0" title="trocar o nível" data-bnivel="' + esc(q.id) + '">nível ' + (q.nivel || '?') + '</button> ' +
      (q.revisada ? '<span class="tag t-ok" title="revisada pela madrugada em ' + esc(q.revisada) + '">🔎 revisada</span> ' : '') +
      (q.origem === 'biblioteca' ? '<span class="tag" title="escrita de madrugada pelo modelo forte (biblioteca da noite)">📚</span> ' : '') +
      (q.status === 'boa' ? '<span class="tag t-ok">boa' + (/^Revisão da madrugada/.test(q.motivo) ? ' (IA)' : '') + '</span> ' : q.status === 'banida' ? '<span class="tag t-err">banida' + (/^Revisão da madrugada/.test(q.motivo) ? ' (IA)' : '') + '</span> ' : q.status === 'pausada' ? '<span class="tag t-err">⏸ pausada</span> ' : '') +
      (q.status === 'banida' ? '<s>' + esc(q.enunciado) + '</s>' : '<b>' + esc(q.enunciado) + '</b>') +
      ((q.modelo || {}).figura ? '<details><summary class="link" style="font-size:13px">📈 ver a figura da questão</summary>' + figEstudoHtml(q.modelo.figura) + '</details>' : '') +
      '<br><span class="aviso">' + (q.alunos ? q.alunos + ' aluno(s) · média ' + dez(q.media) : 'ainda não respondida') + (q.motivo && q.motivo !== 'Revisão da madrugada' ? ' · <b>motivo:</b> ' + esc(q.motivo) : '') + '</span>' +
      (aberto ? '<div class="ajudaEst" style="margin-top:6px"><b>Ajuda (tópicos):</b> ' + q.ajuda.map(esc).join(' · ') + '</div>' + htmlModelo(q.modelo) : '') + '</span>' +
      '<span class="botoes" style="margin:0"><button type="button" class="link" style="font-size:12.5px" data-bver="' + esc(q.id) + '">' + (aberto ? 'esconder' : 'ver resposta comentada') + '</button>' +
      (q.status === 'banida' || q.status === 'pausada' ? '<button type="button" class="secundario mini" data-bacao="desfazer" data-bq="' + esc(q.id) + '">' + (q.status === 'pausada' ? '↩ voltar para o estudo' : 'desfazer') + '</button>'
        : (q.status !== 'boa' ? '<button type="button" class="secundario mini" data-bacao="boa" data-bq="' + esc(q.id) + '">✓ boa</button>' : '') +
          '<button type="button" class="secundario mini" style="color:#c62828" data-bacao="banir" data-bq="' + esc(q.id) + '">🚫 banir</button>') + '</span></div>';
  });
  // fica minimizado (abre ao clicar); dentro, quantas questões cada assunto tem e quantas ninguém respondeu ainda
  var porT = {}; b.forEach(function(q){ var t = porT[q.tema || 'Sem assunto'] = porT[q.tema || 'Sem assunto'] || {uso: 0, nunca: 0, banidas: 0, respondidas: 0};
    if(q.status === 'banida') t.banidas++; else if(q.status !== 'pausada'){ t.uso++; if(q.alunos) t.respondidas++; else t.nunca++; } });
  var nomesT = Object.keys(porT).sort(function(a, c){ return porT[c].uso - porT[a].uso; });
  var sobrando = nomesT.filter(function(k){ return porT[k].nunca >= 5; }).length;
  var resumo = '<details style="margin:0 0 10px"><summary class="link" style="cursor:pointer">📊 Questões por assunto (' + nomesT.length + ' assuntos' + (sobrando ? ' · ' + sobrando + ' com 5 ou mais que ninguém respondeu' : '') + ')</summary>' +
    '<p class="aviso" style="margin:6px 0">A plataforma reaproveita as questões que já existem: cada aluno recebe primeiro as do banco que ele ainda não fez. Só cria novas quando ele já fez todas do assunto, ou quando nenhuma serve para o nível dele.</p>' +
    '<div class="tabelaBox"><table><thead><tr><th>Assunto</th><th>Em uso</th><th>Já respondidas</th><th>Ninguém respondeu</th><th>Banidas</th></tr></thead><tbody>' +
    nomesT.map(function(k){ var t = porT[k]; return '<tr><td>' + esc(k) + '</td><td>' + t.uso + '</td><td>' + t.respondidas + '</td><td' + (t.nunca >= 5 ? ' style="color:#7a5800;font-weight:bold"' : '') + '>' + t.nunca + '</td><td class="aviso">' + t.banidas + '</td></tr>'; }).join('') + '</tbody></table></div></details>';
  h = '<details id="detBanco"' + (EST_PROF.bancoAberto ? ' open' : '') + '><summary style="cursor:pointer;list-style:none"><h2 style="display:inline;margin:0">📚 Banco de questões do estudo</h2> <span class="aviso">' + n.todas + ' no total · ' + (n.nova || 0) + ' não revisada(s) · clique para ' + (EST_PROF.bancoAberto ? 'fechar' : 'abrir') + '</span></summary><div style="margin-top:10px">' + resumo + h.replace(/^<h2>Banco de questões do estudo ([\s\S]*?)<\/h2>/, '<div style="margin:0 0 6px"><b>Como funciona</b> $1</div>') + '</div></details>';
  $('estBanco').innerHTML = h;
  var dbn = $('detBanco'); if(dbn) dbn.addEventListener('toggle', function(){ EST_PROF.bancoAberto = dbn.open; });
  var box = $('estBanco');
  box.querySelectorAll('[data-bfiltro]').forEach(function(c){ c.addEventListener('click', function(){ EST_PROF.filtro = c.dataset.bfiltro; desenharBancoEstudo(disc); }); });
  box.querySelectorAll('[data-bver]').forEach(function(c){ c.addEventListener('click', function(){ EST_PROF.abertos[c.dataset.bver] = !EST_PROF.abertos[c.dataset.bver]; desenharBancoEstudo(disc); }); });
  box.querySelectorAll('[data-bnivel]').forEach(function(c){ c.addEventListener('click', function(){
    var q = EST_PROF.banco.filter(function(x){ return x.id === c.dataset.bnivel; })[0]; if(!q) return;
    var nv = (Number(q.nivel) || 2) % 3 + 1;   // 1 → 2 → 3 → 1
    c.disabled = true;
    api('avaliarQuestaoEstudo', {questaoId: q.id, acao: 'nivel', motivo: String(nv)}).then(function(){ q.nivel = nv; desenharBancoEstudo(disc); }).catch(function(e){ c.disabled = false; alert(e.message); });
  }); });
  box.querySelectorAll('[data-bacao]').forEach(function(c){ c.addEventListener('click', function(){
    var acao = c.dataset.bacao, motivo = '';
    if(acao === 'banir'){ motivo = window.prompt('Por que banir esta questão? (a IA aprende com o motivo)', ''); if(!motivo) return; }
    c.disabled = true;
    api('avaliarQuestaoEstudo', {questaoId: c.dataset.bq, acao: acao, motivo: motivo}).then(function(){
      var q = EST_PROF.banco.filter(function(x){ return x.id === c.dataset.bq; })[0];
      q.status = acao === 'desfazer' ? 'nova' : acao === 'banir' ? 'banida' : 'boa'; q.motivo = acao === 'banir' ? motivo : '';
      desenharBancoEstudo(disc);
      if(acao === 'banir') { var aviso = $('regrasPend'); if(aviso) aviso.classList.remove('oculto'); }
    }).catch(function(e){ c.disabled = false; erroGeral(e.message); });
  }); });
}
function desenharEstudoCfg(disc, cfg){
  var el = $('estCfg');
  el.innerHTML = '<h2>Configuração do estudo dirigido</h2>' +
    '<p class="grupoTitulo" style="margin-top:0">Apostila de referência ' + ajuda('A sua apostila em PDF é a base dos <b>conceitos</b> das questões de estudo, para não depender dos exemplos específicos que você deu em aula. Ela é enviada no formulário da disciplina (Disciplinas → Editar).') + '</p>' +
    '<p style="margin:0 0 6px">' + (cfg.temRef ? '📄 ' + esc(cfg.refNome) + ' <span class="aviso">· lida em ' + esc(cfg.refEm) + '</span>' : '<span class="aviso">Nenhuma apostila enviada.</span>') +
      ' <span class="aviso">· envie ou troque em <b>Disciplinas → Editar</b></span></p>' +
    '<label class="check" style="display:flex;gap:8px;align-items:center;margin:12px 0 4px"><input type="checkbox" id="estUsarAp"' + (cfg.usarApostila ? ' checked' : '') + ' style="width:18px;height:18px"> Também usar o resumo das aulas (gerado pela plataforma)</label>' +
    '<label class="check" style="display:flex;gap:8px;align-items:flex-start;margin:4px 0"><input type="checkbox" id="estEvitar"' + (cfg.evitarCasos ? ' checked' : '') + ' style="width:18px;height:18px;margin-top:2px"> <span>Não cobrar histórias, casos de fábrica e experiências profissionais contadas em sala (só os conceitos)</span></label>' +
    '<div style="display:flex;gap:10px;align-items:center;margin:10px 0"><label class="rot" for="estLimite" style="margin:0">Correções por aluno por dia</label><input type="number" id="estLimite" min="1" max="100" value="' + cfg.limite + '" style="width:90px">' +
      ajuda('Cada resposta corrigida usa 1 chamada das <b>suas</b> chaves do Gemini. O limite evita que a turma esgote a cota que você usa nas aulas. As questões e as respostas comentadas são reaproveitadas do banco e quase não gastam.') + '</div>' +
    '<p class="grupoTitulo">O que a IA aprendeu com você ' + ajuda('Regras que a IA segue ao criar as questões de estudo. Saem dos motivos das questões que você baniu (e das que marcou como boas): toda madrugada, se houve banimentos novos, elas são atualizadas. Você pode editar à mão.') + '</p>' +
    '<p class="aviso' + (cfg.regrasPendente ? '' : ' oculto') + '" id="regrasPend" style="margin:0 0 6px">Há banimentos novos: as regras são atualizadas na madrugada, ou <button type="button" class="link" id="estResumir" style="font-size:12.5px">atualizar agora</button>.</p>' +
    '<textarea id="estRegras" placeholder="ex.: • Não cobrar casos contados em sala; cobrar o conceito por trás.">' + esc(cfg.regras) + '</textarea>' +
    '<div class="botoes"><button type="button" id="estSalvarCfg">Salvar configuração</button><span id="estCfgMsg" class="aviso"></span></div>';
  $('estSalvarCfg').addEventListener('click', function(){
    var b = this; b.disabled = true;
    api('salvarEstudoConfig', {disciplinaId: disc.id, cfg: {usarApostila: $('estUsarAp').checked, evitarCasos: $('estEvitar').checked, limite: $('estLimite').value, regras: $('estRegras').value}})
      .then(function(){ b.disabled = false; $('estCfgMsg').textContent = '✓ salvo'; }).catch(function(e){ b.disabled = false; erroGeral(e.message); });
  });
  var rs = $('estResumir');
  if(rs) rs.addEventListener('click', function(){ rs.disabled = true; rs.textContent = 'atualizando…';
    api('resumirRegras', {disciplinaId: disc.id}).then(function(c){ desenharEstudoCfg(disc, c); }).catch(function(e){ rs.disabled = false; rs.textContent = 'atualizar agora'; erroGeral(e.message); }); });
}

function chipsDisciplinas(sel, todas){
  var chip = function(d){ return '<button type="button" class="chip" data-disc="' + esc(d.id) + '" aria-pressed="' + (sel === d.id) + '">' + esc(d.nome) + ' · ' + esc(d.semestre) + '</button>'; };
  var h = '<div class="chips">' + ativas().map(chip).join('') + '</div>';
  if(!todas) return h;
  var enc = resumo.disciplinas.filter(function(d){ return !d.ativa; });
  if(!enc.length) return h;
  var atual = discPorId(sel), abrir = atual && !atual.ativa;
  h += '<details class="encerradas"' + (abrir ? ' open' : '') + '><summary>📦 Disciplinas encerradas (' + enc.length + ')</summary><div class="chips" style="margin-top:8px">' + enc.map(chip).join('') + '</div></details>';
  if(abrir) h += '<p class="aviso" style="margin:8px 0 0">📦 <b>Disciplina encerrada</b>' + (atual.arquivada ? ': os dados vêm do arquivo do semestre ' + esc(atual.semestre) + '.' : '.') + '</p>';
  return h;
}
var IDB = null;

function abrirIDB(){
  if(IDB) return Promise.resolve(IDB);
  return new Promise(function(res, rej){
    var r = indexedDB.open('aulaPorIA', 1);
    r.onupgradeneeded = function(){ r.result.createObjectStore('blocos', {keyPath:'k'}); };
    r.onsuccess = function(){ IDB = r.result; res(IDB); };
    r.onerror = function(){ rej(r.error); };
  });
}
function idbOp(modo, fn){
  return abrirIDB().then(function(db){ return new Promise(function(res, rej){
    var tx = db.transaction('blocos', modo), st = tx.objectStore('blocos'), out = fn(st);
    tx.oncomplete = function(){ res(out && out.result !== undefined ? out.result : undefined); };
    tx.onerror = function(){ rej(tx.error); };
  }); });
}
function idbTodos(){ return idbOp('readonly', function(st){ return st.getAll(); }).catch(function(){ return []; }); }
function idbPut(v){ return idbOp('readwrite', function(st){ st.put(v); }); }
function idbDel(k){ return idbOp('readwrite', function(st){ st.delete(k); }); }
function blobBase64(b){ return new Promise(function(res, rej){ var f = new FileReader(); f.onload = function(){ res(String(f.result).split(',')[1] || ''); }; f.onerror = rej; f.readAsDataURL(b); }); }

/* ---- áudios guardados neste computador: salvar em pen drive e carregar em outro computador ----
   Um arquivo por aula, com todos os trechos que não chegaram ao servidor. No outro computador,
   os trechos entram na mesma fila de envio da gravação (mesmo caminho, nada muda no servidor). */
function nomesDasAulas(ids){
  var faltam = {}, nomes = {};
  ids.forEach(function(id){ faltam[id] = true; });
  var discs = resumo ? resumo.disciplinas : [];
  var cadeia = Promise.resolve();
  discs.forEach(function(d){
    cadeia = cadeia.then(function(){
      if(!Object.keys(faltam).length) return;
      return api('aulasDaDisciplina', {disciplinaId: d.id}).then(function(aulas){
        aulas.forEach(function(a){
          if(!faltam[a.id]) return;
          nomes[a.id] = {titulo: d.nome + ' · aula ' + a.numero + ' · ' + a.data, curto: d.nome + ' aula ' + a.numero + ' ' + String(a.data).replace(/\//g, '-')};
          delete faltam[a.id];
        });
      }).catch(function(){});
    });
  });
  return cadeia.then(function(){ return nomes; });
}

function carregarAudiosGuardados(){
  var el = $('cfgAudios'); if(!el) return;
  idbTodos().then(function(lista){
    lista = lista.concat(G.memoria || []);
    var porAula = {};
    lista.forEach(function(it){ (porAula[it.aulaId] = porAula[it.aulaId] || []).push(it); });
    var ids = Object.keys(porAula);
    var importar = '<p class="grupoTitulo" style="margin-top:14px">Carregar áudios de um arquivo</p>' +
      '<p class="aviso" style="margin:0 0 8px">Trouxe um arquivo de áudios de outro computador (pen drive)? Escolha aqui: os trechos são enviados e a aula é transcrita normalmente. Entre com a mesma conta de quem deu a aula.</p>' +
      '<input type="file" id="audArq" accept=".json,application/json" multiple><div id="audMsg"></div>';
    if(!ids.length){
      el.style.borderColor = '';
      el.innerHTML = '<h2>Áudios guardados neste computador</h2><p class="aviso" style="margin:0">Nenhum. Todos os trechos gravados aqui já chegaram ao servidor.</p>' + importar;
      ligarImportarAudios(); return;
    }
    el.style.borderColor = '#c62828';
    el.innerHTML = '<h2 style="color:#c62828">⚠ Áudios que não chegaram ao servidor</h2><p class="carregando">Identificando as aulas…</p>';
    // pergunta ao servidor quais trechos já chegaram (ex.: enviados de outro computador pelo pen drive)
    Promise.all([nomesDasAulas(ids), Promise.all(ids.map(function(id){ return api('estadoAula', {aulaId: id}).catch(function(){ return null; }); }))]).then(function(res){
      var nomes = res[0], estados = {};
      ids.forEach(function(id, i){ estados[id] = res[1][i]; });
      // as aulas da conta aberta (com nome) primeiro; as de outra conta por último
      ids.sort(function(a, b){ return (nomes[a] ? 0 : 1) - (nomes[b] ? 0 : 1); });
      var quando = function(trechos){
        var t = trechos.map(function(x){ return x.gravado; }).filter(Boolean).sort()[0];
        if(!t) return '';
        var d = new Date(t), dd = function(n){ return (n < 10 ? '0' : '') + n; };
        return ' · gravada em ' + dd(d.getDate()) + '/' + dd(d.getMonth() + 1) + ' às ' + dd(d.getHours()) + ':' + dd(d.getMinutes());
      };
      var pendentesIds = ids.filter(function(id){
        var est = estados[id], noServidor = est && est.ordens ? est.ordens : [];
        return !porAula[id].every(function(t){ return noServidor.indexOf(t.ordem) !== -1; });
      });
      el.innerHTML = '<h2 style="color:#c62828">⚠ Áudios que não chegaram ao servidor</h2>' +
        '<p style="margin:0 0 10px">Estes trechos foram gravados <b>neste computador</b> e ainda não foram enviados. Não limpe os dados do navegador até resolver. ' +
        'Tente enviar; se não for (rede ou computador bloqueando), salve no pen drive e carregue em outro computador.</p>' +
        (pendentesIds.length > 1 ? '<div class="botoes" style="margin:0 0 10px"><button type="button" id="audSalvarTodas">💾 Salvar todas no pen drive (' + pendentesIds.length + ' aulas)</button>' +
          '<span class="aviso">um arquivo por aula; se o Chrome perguntar, permita baixar vários arquivos</span></div>' : '') +
        ids.map(function(id){
          var n = nomes[id], trechos = porAula[id].sort(function(a, b){ return a.ordem - b.ordem; });
          var mb = trechos.reduce(function(t, x){ return t + (x.blob ? x.blob.size : 0); }, 0) / 1048576;
          var est = estados[id], noServidor = est && est.ordens ? est.ordens : [];
          var chegaram = trechos.length > 0 && trechos.every(function(t){ return noServidor.indexOf(t.ordem) !== -1; });
          if(chegaram) return '<div class="ok" style="margin:0 0 10px"><b>' + esc(n ? n.titulo : 'Aula ' + id) + '</b><br>' +
            '✓ Estes ' + trechos.length + ' trecho(s) <b>já chegaram ao servidor</b> (provavelmente enviados de outro computador). A cópia deste computador não é mais necessária.' +
            '<div class="botoes" style="margin-top:8px"><button type="button" class="mini" data-audapagar="' + esc(id) + '" data-seguro="1">🗑 Apagar deste computador</button></div></div>';
          return '<div class="erro" style="margin:0 0 10px"><b>' + esc(n ? n.titulo : 'Aula ' + id + ' (de outra conta ou já excluída)') + '</b>' + esc(quando(trechos)) + '<br>' +
            (n ? '' : '<span style="font-size:13px">Não é uma aula da conta aberta agora: para enviá-la, entre com a conta de quem deu a aula.</span><br>') +
            trechos.length + ' trecho(s) · ' + mb.toFixed(1).replace('.', ',') + ' MB · trechos ' + trechos.map(function(t){ return t.ordem; }).join(', ') +
            '<div class="botoes" style="margin-top:8px"><button type="button" class="mini" data-audenviar="' + esc(id) + '">Tentar enviar agora</button>' +
            '<button type="button" class="secundario mini" data-audsalvar="' + esc(id) + '" data-nome="' + esc(n ? n.curto : id) + '">💾 Salvar no pen drive</button>' +
            '<button type="button" class="link" style="font-size:12.5px" data-audapagar="' + esc(id) + '">apagar deste computador</button></div></div>';
        }).join('') + '<div id="audMsgEnvio"></div>' + importar;
      el.querySelectorAll('[data-audenviar]').forEach(function(b){ b.addEventListener('click', function(){
        b.disabled = true; $('audMsgEnvio').innerHTML = '<p class="carregando">Enviando…</p>';
        enviarPendentes().then(function(){ return idbTodos(); }).then(function(p){
          $('audMsgEnvio').innerHTML = p.length ? '<div class="erro">Ainda não foi: ' + esc(G.statusEnvio || 'o envio falhou') + '. Use "Salvar no pen drive".</div>' : '<div class="ok">Tudo enviado! A transcrição já começou.</div>';
          if(!p.length) setTimeout(carregarAudiosGuardados, 2500); else b.disabled = false;
        });
      }); });
      el.querySelectorAll('[data-audsalvar]').forEach(function(b){ b.addEventListener('click', function(){ salvarAudiosDaAula(b.dataset.audsalvar, b.dataset.nome, porAula[b.dataset.audsalvar], b); }); });
      // salvar todas: um arquivo por aula, um depois do outro (o navegador baixa em sequência)
      var bt = $('audSalvarTodas');
      if(bt) bt.addEventListener('click', function(){
        bt.disabled = true;
        var cadeia = Promise.resolve();
        pendentesIds.forEach(function(id){
          cadeia = cadeia.then(function(){
            var b = el.querySelector('[data-audsalvar="' + id + '"]');
            if(b) salvarAudiosDaAula(id, b.dataset.nome, porAula[id], b);
            return new Promise(function(res){ setTimeout(res, 1500); });
          });
        });
        cadeia.then(function(){ bt.disabled = false; bt.textContent = '✓ ' + pendentesIds.length + ' arquivos gerados'; });
      });
      // apagar a cópia deste computador: sem confirmação extra quando o servidor já tem tudo; com aviso forte quando não tem
      el.querySelectorAll('[data-audapagar]').forEach(function(b){ b.addEventListener('click', function(){
        var id = b.dataset.audapagar;
        if(!b.dataset.seguro && !window.confirm('ATENÇÃO: estes trechos ainda NÃO chegaram ao servidor. Só apague se você já salvou no pen drive e enviou por outro computador, ou se não precisa desta aula. Apagar mesmo?')) return;
        b.disabled = true;
        Promise.all(porAula[id].map(function(t){ G.memoria = (G.memoria || []).filter(function(x){ return x.k !== t.k; }); return idbDel(t.k).catch(function(){}); }))
          .then(function(){ carregarAudiosGuardados(); });
      }); });
      ligarImportarAudios();
    });
  });
}

// Um arquivo por aula, com todos os trechos (o navegador pergunta onde salvar: escolha o pen drive)
function salvarAudiosDaAula(aulaId, nome, trechos, b){
  b.disabled = true; var txt = b.textContent; b.textContent = 'Preparando o arquivo…';
  var ordenados = trechos.slice().sort(function(a, x){ return a.ordem - x.ordem; });
  Promise.all(ordenados.map(function(t){ return blobBase64(t.blob); })).then(function(b64){
    var pacote = {formato: 'aula-por-ia-audios', versao: 1, aulaId: aulaId, nome: nome, salvo_em: new Date().toISOString(),
      trechos: ordenados.map(function(t, i){ return {ordem: t.ordem, inicio: t.inicio, mime: t.mime, dados: b64[i]}; })};
    var arq = new Blob([JSON.stringify(pacote)], {type: 'application/json'});
    var a = document.createElement('a');
    a.href = URL.createObjectURL(arq);
    a.download = 'Audios ' + String(nome).replace(/[\\/:*?"<>|]/g, '-') + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function(){ URL.revokeObjectURL(a.href); }, 60000);
    b.textContent = '✓ Arquivo salvo: ' + a.download; b.disabled = false;
    $('audMsgEnvio').innerHTML = '<div class="ok">Arquivo gerado. Confira se ele foi para o pen drive (se o Chrome salvou em Downloads, copie de lá). Os trechos <b>continuam guardados neste computador</b> até chegarem ao servidor.</div>';
  }).catch(function(e){ b.disabled = false; b.textContent = txt; erroGeral('Não deu para gerar o arquivo: ' + (e.message || e)); });
}

// Carrega arquivos de áudio de um pen drive e põe os trechos na fila de envio
function ligarImportarAudios(){
  var inp = $('audArq'); if(!inp) return;
  inp.addEventListener('change', function(){
    var arqs = Array.prototype.slice.call(inp.files || []); if(!arqs.length) return;
    var msg = $('audMsg'); msg.innerHTML = '<p class="carregando">Lendo o arquivo…</p>';
    var total = 0;
    var cadeia = Promise.resolve();
    arqs.forEach(function(f){
      cadeia = cadeia.then(function(){ return f.text(); }).then(function(t){
        var pac; try{ pac = JSON.parse(t); }catch(e){ throw new Error(f.name + ' não é um arquivo de áudios do Aula por IA.'); }
        if(!pac || pac.formato !== 'aula-por-ia-audios' || !pac.aulaId || !(pac.trechos || []).length) throw new Error(f.name + ' não é um arquivo de áudios do Aula por IA.');
        return Promise.all(pac.trechos.map(function(tr){
          var bin = atob(tr.dados), bytes = new Uint8Array(bin.length);
          for(var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          total++;
          return idbPut({k: pac.aulaId + '|' + tr.ordem, aulaId: pac.aulaId, ordem: Number(tr.ordem), inicio: Number(tr.inicio) || 0,
            mime: tr.mime || 'audio/webm', blob: new Blob([bytes], {type: tr.mime || 'audio/webm'})});
        }));
      });
    });
    cadeia.then(function(){
      msg.innerHTML = '<p class="carregando">' + total + ' trecho(s) carregado(s). Enviando para o servidor…</p>';
      return enviarPendentes().then(function(){ return idbTodos(); });
    }).then(function(p){
      inp.value = '';
      msg.innerHTML = p.length ? '<div class="erro">Carregados, mas o envio ainda não foi: ' + esc(G.statusEnvio || 'falha no envio') + '. Eles ficaram guardados neste computador; tente de novo em "Tentar enviar agora".</div>'
        : '<div class="ok">Pronto: ' + total + ' trecho(s) enviados. A transcrição e a ata saem sozinhas; acompanhe no Histórico.</div>';
      setTimeout(carregarAudiosGuardados, p.length ? 0 : 4000);
    }).catch(function(e){ inp.value = ''; msg.innerHTML = '<div class="erro">' + esc(e.message || String(e)) + '</div>'; });
  });
}
function abrirDarAula(){
  // a área de questões não é apagada: as questões abertas continuam guardadas (aparecem na disciplina delas)
  $('aulaTopo').innerHTML = '<div class="caixa"><p class="carregando">Verificando aula em andamento…</p></div>';
  // 20/12/2026: a lista de aulas já é pedida junto (antes só depois da verificação: uns 7 s a mais)
  var dPre = DISC && discPorId(DISC) && discPorId(DISC).ativa ? DISC : '';
  G.preAulas = dPre ? {disc: dPre, t: Date.now(), p: api('aulasDaDisciplina', {disciplinaId: dPre})} : null; if(G.preAulas) G.preAulas.p.catch(function(){});
  Promise.all([api('aulaAtual'), idbTodos()]).then(function(r){
    var pac = r[0], pend = r[1];
    if(pac){ desenharRetomar(pac, pend); return; }
    desenharInicioAula(pend);
  }).catch(function(e){ $('aulaTopo').innerHTML = '<div class="caixa"><p class="erro">' + esc(e.message) + '</p></div>'; });
}

// ===== Projeto Final I e II: disciplina sem aulas. Em "Dar aula" ficam os grupos dos alunos inscritos, os documentos
// assinados (a IA lê e você confere), a nota da PF I e, na PF II, a banca e a defesa (que vai pré-preenchida para o formulário da ata).
function etapaPF(nome){ var m = String(nome || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').match(/(?:projeto final|tcc)\s*(ii|2|i|1)\b/); return !m ? 0 : (m[1] === 'ii' || m[1] === '2') ? 2 : 1; }
var PFV = {d: null, r: null, lido: null};
var DOCS_PF = {A: 'A · proposta', C: 'C · termo de responsabilidade', F: 'F · termo de ciência', J: 'J · formação de banca', B: 'B · ata de defesa', PN: 'PN · planilha de notas assinada', outro: 'outro documento'};
function abrirProjetoFinal(d){
  PFV.d = d; $('aulaLista').innerHTML = '';
  $('aulaTopo').innerHTML = '<div class="caixa"><p class="carregando">Carregando os projetos…</p></div>';
  api('pfListar', {disciplinaId: d.id}).then(function(r){ PFV.r = r; desenharPF(); })
    .catch(function(e){ $('aulaTopo').innerHTML = '<div class="caixa"><p class="erro">' + esc(e.message) + '</p></div>'; });
}
function numPF(rot, n){ return '<div><span class="aviso">' + rot + '</span><div class="numEst">' + n + '</div></div>'; }
// campos do grupo (para conferir o que a IA leu e para editar)
function camposPF(c, tipoSel){
  c = c || {}; var al = (c.alunos || []).slice(0, 3); while(al.length < 3) al.push({nome: '', matricula: ''});
  var h = '<div class="pfCampos">' + al.map(function(a, i){
    return '<div><label>Aluno ' + (i + 1) + (i ? ' (se houver)' : '') + '</label><input data-pfc="nome' + i + '" value="' + esc(a.nome || '') + '" placeholder="Nome completo"></div>' +
      '<div><label>Matrícula do aluno ' + (i + 1) + '</label><input data-pfc="mat' + i + '" value="' + esc(a.matricula || '') + '" placeholder="GEAL214504"></div>'; }).join('') + '</div>' +
    '<div class="pfCampos"><div><label>Orientador(a)</label><input data-pfc="orientador" value="' + esc(c.orientador || '') + '"></div>' +
    '<div><label>Coorientador(es) · separe com vírgula</label><input data-pfc="coor" value="' + esc((c.coorientadores || []).join(', ')) + '"></div></div>' +
    '<div class="pfCampos" style="grid-template-columns:1fr"><div><label>Título do projeto</label><textarea data-pfc="titulo" rows="2">' + esc(c.titulo || '') + '</textarea></div></div>' +
    '<div class="pfCampos"><div><label>Banca (sem o orientador) · separe com vírgula</label><input data-pfc="banca" value="' + esc((c.banca || []).join(', ')) + '"></div>' +
    (tipoSel !== undefined ? '<div><label>Nota lida (0 a 10)</label><input data-pfc="nota" type="number" min="0" max="10" step="0.1" value="' + (c.nota === null || c.nota === undefined ? '' : c.nota) + '"></div>' : '') + '</div>';
  // 18/12/2026: ata de defesa com nota diferente para cada aluno — cada nota vai para a aba Notas do aluno; a do grupo vira a média
  if(tipoSel !== undefined) h += '<div data-pfnotasal style="display:' + (tipoSel === 'B' || tipoSel === 'PN' ? 'block' : 'none') + '"><p class="aviso" style="margin:4px 0 0">Nota de cada aluno, como está na ata ou na PN (deixe em branco quando todos tiverem a mesma nota):</p><div class="pfCampos">' + al.map(function(a, i){
    return '<div><label>Nota do aluno ' + (i + 1) + '</label><input data-pfc="notaA' + i + '" type="number" min="0" max="10" step="0.1" value="' + (a.nota === null || a.nota === undefined ? '' : a.nota) + '"></div>'; }).join('') + '</div></div>';
  return h;
}
function lerCamposPF(box){
  var v = function(k){ var x = box.querySelector('[data-pfc="' + k + '"]'); return x ? x.value.trim() : ''; };
  var lista = function(t){ return t.split(',').map(function(x){ return x.trim(); }).filter(Boolean); };
  var alunos = [0, 1, 2].map(function(i){ return {nome: v('nome' + i), matricula: v('mat' + i), nota: v('notaA' + i)}; }).filter(function(a){ return a.nome; });
  return {alunos: alunos, orientador: v('orientador'), coorientadores: lista(v('coor')), titulo: v('titulo'), banca: lista(v('banca')), nota: v('nota')};
}
// prazos do regulamento do TCC (art. 17): 3 vias à banca 25 dias antes da defesa; apresentação de 20 a 40 min + arguição
function textoPrazosPF(r){ var p = r.prazos || {};
  return '📅 Projeto Final II · ' + (p.semestre || r.semestre) + '\n\n' +
    '• Versão escrita do TCC: entregar 3 vias à banca com no mínimo 25 dias de antecedência da defesa (art. 17, §1º).' + (p.entregaLimite ? ' Para defender até o fim do semestre (' + p.fim + '), a entrega precisa ser até ' + p.entregaLimite + '.' : '') + '\n' +
    (p.grupos && p.grupos.length ? p.grupos.map(function(g){ return '   – ' + g.rotulo + ': defesa em ' + g.defesa + ' → entregar até ' + g.entrega; }).join('\n') + '\n' : '') +
    '• Apresentação oral: mínimo de 20 e máximo de 40 minutos, seguida de arguição (art. 17, §2º).' + (p.provaFinal ? '\n• Semana de prova final: ' + p.provaFinal + '.' : ''); }
function htmlPrazosPF(r){
  var p = r.prazos; if(!p) return '';
  var h = '<div class="caixa"><h2>📅 Prazos do regulamento</h2>';
  if(!p.temCalendario) h += '<p class="aviso" style="margin-top:0">Ainda não tenho o calendário de ' + esc(p.semestre) + '. Ele é baixado sozinho do site do curso uma vez por semana, ou pode ser enviado na página da Progressão (📅 Calendário acadêmico).</p>';
  else h += '<p style="margin:0 0 6px">Semestre ' + esc(p.semestre) + ': ' + esc(p.inicio) + ' a <b>' + esc(p.fim) + '</b>' + (p.semanas ? ' · ' + p.semanas + ' semanas' : '') + (p.provaFinal ? ' · prova final ' + esc(p.provaFinal) : '') + '</p>';
  h += '<div style="display:flex;gap:18px;flex-wrap:wrap;margin:6px 0">' +
    '<div><div class="aviso">entrega das 3 vias à banca</div><div style="font-size:18px;font-weight:bold">' + (p.entregaLimite ? 'até ' + esc(p.entregaLimite) : '25 dias antes') + '</div><div class="aviso">para defender até ' + esc(p.fim || 'o fim do semestre') + '</div></div>' +
    '<div><div class="aviso">apresentação oral</div><div style="font-size:18px;font-weight:bold">20 a 40 min</div><div class="aviso">+ arguição da banca</div></div></div>';
  if(p.grupos && p.grupos.length) h += '<div class="tbox"><table><tr><th>Grupo</th><th>Defesa</th><th>Entregar à banca até</th></tr>' + p.grupos.map(function(g){ return '<tr><td>' + esc(g.rotulo) + '</td><td>' + esc(g.defesa) + '</td><td><b>' + esc(g.entrega) + '</b></td></tr>'; }).join('') + '</table></div>';
  h += '<details style="margin-top:8px"><summary style="cursor:pointer"><b>📣 Avisar a turma</b> <span class="aviso">(recado na plataforma e no celular dos alunos)</span></summary><textarea id="pfPrazoTxt" rows="8" style="margin-top:6px">' + esc(textoPrazosPF(r)) + '</textarea>' +
    '<div class="botoes"><button type="button" class="mini" id="pfPrazoEnviar">📣 Enviar recado à turma</button></div><div id="pfPrazoMsg" class="aviso"></div></details></div>';
  return h;
}
function htmlPeriodoPF(r){
  var p = r.periodo || {}, aberto = p.falta || PFV.editPeriodo;
  if(!aberto) return '<p class="aviso" style="margin:0 0 8px">📅 Período do TCC na ata: <b>' + esc(p.texto) + '</b> <button type="button" class="link" id="pfPerEdit" style="font-size:13px">alterar</button></p>';
  return '<div class="' + (p.falta ? 'alerta' : 'convite') + '" style="margin:0 0 10px"><b>📅 ' + (p.falta ? 'Informe o período do TCC desta turma' : 'Alterar o período do TCC') + '</b>' +
    '<p class="aviso" style="margin:4px 0 6px">Aparece na ata gerada pelo formulário: "desenvolvido no período de <i>início</i> a <i>fim</i>". Vale para as próximas atas.' + (p.falta && p.noForm ? ' Hoje o formulário está usando: <b>' + esc(p.noForm) + '</b>.' : '') + '</p>' +
    '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end"><label class="aviso">início<br><input type="date" id="pfPerIni" value="' + esc(p.ini || '') + '"></label>' +
    '<label class="aviso">fim<br><input type="date" id="pfPerFim" value="' + esc(p.fim || '') + '"></label>' +
    '<button type="button" class="mini" id="pfPerSalvar">Salvar</button>' + (p.falta ? '' : '<button type="button" class="mini secundario" id="pfPerCanc">Cancelar</button>') + '</div><div id="pfPerMsg" class="aviso"></div></div>';
}
function ligarPeriodoPF(){
  var ed = $('pfPerEdit'); if(ed) ed.addEventListener('click', function(){ PFV.editPeriodo = true; desenharPF(); });
  var cc = $('pfPerCanc'); if(cc) cc.addEventListener('click', function(){ PFV.editPeriodo = false; desenharPF(); });
  var sv = $('pfPerSalvar'); if(!sv) return;
  sv.addEventListener('click', function(){
    var ini = $('pfPerIni').value, fim = $('pfPerFim').value, msg = $('pfPerMsg');
    if(!ini || !fim){ msg.innerHTML = '<span class="t-err">Preencha as duas datas.</span>'; return; }
    if(ini >= fim){ msg.innerHTML = '<span class="t-err">O início tem que ser antes do fim.</span>'; return; }
    sv.disabled = true; msg.textContent = 'Salvando…';
    api('pfPeriodoSalvar', {disciplinaId: PFV.d.id, ini: ini, fim: fim}).then(function(x){ PFV.r = x; PFV.editPeriodo = false; desenharPF(); $('pfMsg').textContent = '✓ Período salvo: as próximas atas saem com "' + x.periodo.texto + '".'; })
      .catch(function(e){ sv.disabled = false; msg.innerHTML = '<span class="t-err">' + esc(e.message) + '</span>'; });
  });
}
function desenharPF(){
  var r = PFV.r, e2 = r.etapa === 2, el = $('aulaTopo');
  var conta = function(f){ return r.grupos.filter(f).length; };
  var h = '<div class="caixa"><h2>🎓 ' + esc(r.disciplina) + ' · ' + esc(r.semestre) + '</h2>' +
    '<p class="aviso" style="margin-top:0">Disciplina sem aulas: aqui ficam os grupos dos alunos inscritos e os documentos assinados' + (e2 ? ', a banca e a defesa. Os grupos com banca já aparecem prontos no formulário online da ata (só faltam data, horário e sala).' : ' e a nota (de 0 a 10; ' + r.aprova + ' ou mais aprova, e o grupo passa para Projeto Final II).') + '</p>' +
    '<div style="display:flex;gap:18px;flex-wrap:wrap;margin:6px 0 10px">' + numPF('inscritos', r.inscritos) + numPF('grupos', r.grupos.length) +
    (e2 ? numPF('com banca', conta(function(g){ return g.banca.length; })) + numPF('defenderam', conta(function(g){ return g.cor === 'ok'; }))
        : numPF('com nota', conta(function(g){ return g.nota !== null; })) + numPF('aprovados', conta(function(g){ return g.nota !== null && g.nota >= r.aprova; }))) + '</div>' +
    (e2 ? htmlPeriodoPF(r) : '') +
    '<div class="botoes" style="margin:0">' + (r.pastaUrl ? '<a class="botaoLink" href="' + esc(r.pastaUrl) + '" target="_blank" rel="noopener">📁 Documentos de ' + esc(r.semestre) + '</a>' : '') +
    '<button type="button" class="mini secundario" id="pfSync">↻ Atualizar planilha de controle' + (e2 ? ' e formulário' : '') + '</button>' +
    (e2 ? '<button type="button" class="mini secundario" id="pfLerPNs" title="Lê as planilhas de notas assinadas já guardadas nas pastas dos grupos com aluno sem nota e lança na aba Notas">📄 Ler notas das PNs guardadas</button>' : '') +
    (e2 && r.podeEnviar ? '<button type="button" class="mini" id="pfConvite">✉ Convite das defesas</button>' : '') + '</div><div id="pfMsg" class="aviso"></div><div id="pfConviteBox"></div></div>' + (e2 ? htmlPrazosPF(r) : '');
  h += '<div class="caixa"><h2>📎 Enviar documento assinado</h2><p class="aviso" style="margin-top:0">PDF, foto, Word ou Excel. A ata entra sozinha como B e a planilha de notas como PN (pelo nome e tipo do arquivo); nos outros, a IA descobre qual apêndice é (A proposta, C, F, J banca) e lê alunos, orientador, coorientador, título' + (e2 ? ' e banca' : ' e nota') + '. Você confere antes de salvar' + (e2 ? ' (a PN em PDF ou foto lida sem dúvida é salva sozinha e as notas vão para a aba Notas, com ↩ Desfazer)' : '') + '; o arquivo vai para Defesas documentos / ' + esc(r.semestre) + ' / pasta do grupo.</p>' +
    '<input type="file" id="pfArq" accept="application/pdf,image/*,.docx,.doc,.xlsx,.xls,.ods"><div id="pfLido"></div></div>';
  h += '<div class="caixa"><h2>Grupos</h2><p class="aviso" style="margin:0 0 4px">Documentos: A proposta · C termo de responsabilidade · F termo de ciência · J banca · B ata assinada · PN planilha de notas assinada (fica só na pasta do grupo; não vai no e-mail da banca). Toque numa letra verde para abrir o PDF.</p>';
  if(!r.grupos.length) h += '<p class="aviso">Nenhum grupo ainda. Envie a proposta (Apêndice A) de cada grupo.</p>';
  h += r.grupos.map(function(g){
    var docs = (e2 ? ['A', 'C', 'F', 'J', 'B', 'PN'] : ['A', 'C', 'F', 'J', 'B']).map(function(k){ var x = g.docs[k]; return x ? '<a class="tag t-ok" style="text-decoration:none;margin:0 3px 3px 0" href="' + esc(x.url) + '" target="_blank" rel="noopener" title="' + esc(x.nome + ' · ' + x.em) + '">' + k + ' ✓</a>' : '<span class="tag t-cinza" style="margin:0 3px 3px 0">' + k + '</span>'; }).join('');
    return '<div class="pfLinha"><div><b>' + g.alunos.map(function(a){ return esc(a.nome) + (a.matricula ? ' <span class="aviso">' + esc(a.matricula) + '</span>' : '') + (e2 && a.nota !== null && a.nota !== undefined ? ' <span class="tag t-azul">nota ' + esc(String(a.nota).replace('.', ',')) + '</span>' : '') + (a.inscrito ? '' : ' <span class="tag t-cinza">não inscrito</span>'); }).join('<br>') + '</b>' +
      '<div class="aviso">Orient.: ' + esc(g.orientador || '—') + (g.coorientadores.length ? ' · coorient.: ' + esc(g.coorientadores.join(', ')) : '') + '</div>' +
      (g.titulo ? '<div class="aviso" style="font-style:italic">' + esc(g.titulo) + '</div>' : '<div class="aviso t-warn">sem título</div>') +
      (e2 && g.banca.length ? '<div class="aviso">Banca: ' + esc(g.banca.join(' · ')) + '</div>' : '') +
      (e2 && g.defesa ? '<div style="font-size:14px;margin-top:2px"><b>📅 Defesa:</b> ' + esc(g.defesa.data || 'data a definir') + (g.defesa.hora ? ' às ' + esc(g.defesa.hora) : '') + ' · Local: ' + (g.defesa.local ? esc(g.defesa.local) : 'não informado') + ' <button type="button" class="link" data-pflocal="' + esc(g.id) + '">✏ editar local</button></div>' : '') +
      (e2 && g.ata ? '<div class="aviso" style="margin-top:4px">📄 Ata gerada pelo formulário em ' + esc(g.ata.em) + ' · ' +
        (g.ata.ataUrl ? '<a href="' + esc(g.ata.ataUrl) + '" target="_blank" rel="noopener">ata</a>' : '') + (g.ata.planilhaUrl ? ' · <a href="' + esc(g.ata.planilhaUrl) + '" target="_blank" rel="noopener">planilha</a>' : '') + (g.ata.pastaUrl ? ' · <a href="' + esc(g.ata.pastaUrl) + '" target="_blank" rel="noopener">pasta</a>' : '') + '</div>' : '') +
      (e2 && r.podeEnviar && ((g.ata && !g.docs.B) || g.docs.B) ? '<div class="botoes" style="margin:6px 0 0">' +
        (g.ata && !g.docs.B ? '<button type="button" class="mini' + (g.envios.banca.length ? ' secundario' : '') + '" data-pfmail="' + esc(g.id) + ':banca">✉ Enviar ata para a banca</button>' + (g.envios.banca.length ? '<span class="aviso">enviada em ' + esc(g.envios.banca[g.envios.banca.length - 1]) + '</span>' : '') : '') +
        (g.docs.B ? '<button type="button" class="mini' + (g.envios.comprovante.length ? ' secundario' : '') + '" data-pfmail="' + esc(g.id) + ':comprovante">✉ Enviar comprovante (ata assinada)</button>' + (g.envios.comprovante.length ? '<span class="aviso">enviado em ' + esc(g.envios.comprovante[g.envios.comprovante.length - 1]) + '</span>' : '') : '') + '</div>' : '') + '</div>' +
      '<div style="max-width:230px">' + docs + '<div style="margin-top:4px"><span class="tag t-' + g.cor + '">' + esc(g.situacao) + '</span></div></div>' +
      '<div style="display:flex;flex-direction:column;gap:6px;align-items:flex-start">' +
      (!e2 ? '<label class="aviso" style="display:flex;gap:6px;align-items:center">nota <input type="number" min="0" max="10" step="0.1" data-pfnota="' + esc(g.id) + '" value="' + (g.nota === null ? '' : g.nota) + '" style="width:76px"></label>' : '') +
      '<button type="button" class="link" data-pfedit="' + esc(g.id) + '">editar</button>' + (g.semDefesa ? '<button type="button" class="link" data-pfvoltadef="' + esc(g.id) + '">vai defender sim</button>' : '') + '</div>' +
      '<div data-pfeditbox="' + esc(g.id) + '" style="flex-basis:100%"></div></div>';
  }).join('');
  if(r.semProjeto.length) h += '<div class="convite" style="margin-top:10px"><b>Inscritos sem projeto</b> <span class="aviso">(envie a proposta assinada, ou crie o grupo à mão)</span>' + r.semProjeto.map(function(n){ return '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;margin-top:6px"><span>' + esc(n) + '</span><button type="button" class="mini secundario" data-pfnovo="' + esc(n) + '">Criar o grupo</button></div>'; }).join('') + '</div>';
  if(r.foraDaTurma && r.foraDaTurma.length) h += '<p class="aviso" style="margin-top:10px">Aprovados em Projeto Final I que ainda não estão inscritos aqui: ' + r.foraDaTurma.map(esc).join(' · ') + '. Inscreva-os em <b>Inscrições</b> para aparecerem na tabela.</p>';
  h += '</div>';
  el.innerHTML = h;
  // eventos
  if($('pfPrazoEnviar')) $('pfPrazoEnviar').addEventListener('click', function(){ var b = this, t = $('pfPrazoTxt').value.trim(); if(!t) return;
    if(!confirm('Enviar este recado a todos os alunos inscritos (na plataforma e no celular)?')) return;
    b.disabled = true; $('pfPrazoMsg').textContent = 'Enviando…';
    api('enviarRecado', {disciplinaId: PFV.d.id, texto: t, porEmail: false}).then(function(){ $('pfPrazoMsg').innerHTML = '<span class="ok">✓ Recado enviado à turma.</span>'; }).catch(function(e){ b.disabled = false; $('pfPrazoMsg').textContent = e.message; }); });
  ligarPeriodoPF();
  $('pfMsg').addEventListener('click', function(ev){ var b = ev.target.closest('[data-pfdesfazer]'); if(!b) return; b.disabled = true;
    api('pfDesfazerNotaPF', {disciplinaId: PFV.d.id, chave: b.dataset.pfdesfazer}).then(function(x){ PFV.r = x; desenharPF(); $('pfMsg').innerHTML = '<span class="ok">↩ Desfeito: ' + x.desfeitas + ' nota(s) voltaram ao que eram antes na aba Notas.</span>'; })
      .catch(function(e){ b.disabled = false; alert(e.message); }); });
  if($('pfLerPNs')) $('pfLerPNs').addEventListener('click', function(){ var b = this; b.disabled = true; $('pfMsg').textContent = 'Lendo as PNs guardadas com a IA… (uns 20 segundos por grupo)';
    api('pfLerPNs', {disciplinaId: PFV.d.id}).then(function(x){ PFV.r = x; desenharPF(); $('pfMsg').innerHTML = msgLeituraPNPF(x.leituraPN); })
      .catch(function(e){ b.disabled = false; $('pfMsg').innerHTML = '<span class="t-err">' + esc(e.message) + '</span>'; }); });
  $('pfSync').addEventListener('click', function(){ var b = this; b.disabled = true; $('pfMsg').textContent = 'Atualizando…';
    api('pfSincronizar', {disciplinaId: PFV.d.id}).then(function(x){ b.disabled = false; $('pfMsg').textContent = 'Planilha de controle: ' + x.controle + ' célula(s) atualizada(s)' + (e2 ? ' · formulário da ata: ' + x.form + ' projeto(s) com banca' : '') + (x.erros.length ? ' · ' + x.erros.join('; ') : '') + '.'; })
      .catch(function(e){ b.disabled = false; $('pfMsg').textContent = e.message; }); });
  $('pfArq').addEventListener('change', function(){
    var f = this.files[0]; this.value = ''; if(!f) return;
    if(f.size > 10 * 1024 * 1024){ $('pfLido').innerHTML = '<div class="erro">Arquivo grande demais (máximo de 10 MB).</div>'; return; }
    $('pfLido').innerHTML = '<p class="carregando">Lendo "' + esc(f.name) + '" com a IA… (uns 20 segundos)</p>';
    var fr = new FileReader();
    fr.onload = function(){ api('pfAnalisar', {disciplinaId: PFV.d.id, nome: f.name, dados: String(fr.result), mime: f.type || 'application/pdf'})
      .then(function(l){ PFV.lido = l; if(l.automatico) salvarPNAutoPF(l); else desenharLidoPF(); }).catch(function(e){ $('pfLido').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; }); };
    fr.readAsDataURL(f);
  });
  el.querySelectorAll('[data-pflocal]').forEach(function(b){ b.addEventListener('click', function(){
    var g = r.grupos.filter(function(x){ return x.id === b.dataset.pflocal; })[0];
    var novo = window.prompt('Local da defesa (ex.: Sala 301, Laboratório de Alimentos, on-line pelo Google Meet). Vai para a tela, o convite da banca e a ata/planilha geradas depois:', (g && g.defesa && g.defesa.local) || '');
    if(novo === null) return; b.disabled = true;
    api('pfDefesaLocal', {disciplinaId: PFV.d.id, grupoId: b.dataset.pflocal, local: novo}).then(function(x){ PFV.r = x; desenharPF(); $('pfMsg').innerHTML = '<span class="ok">✓ Local salvo. Se a ata já tinha sido gerada, gere de novo pelo formulário para sair com o local novo.</span>'; })
      .catch(function(e){ b.disabled = false; alert(e.message); }); }); });
  el.querySelectorAll('[data-pfnota]').forEach(function(inp){ inp.addEventListener('change', function(){ inp.disabled = true;
    api('pfNota', {disciplinaId: PFV.d.id, grupoId: inp.dataset.pfnota, nota: inp.value}).then(function(x){ PFV.r = x; desenharPF(); var m = msgNotaTurmaPF(x.notaTurma); if(m && $('pfMsg')) $('pfMsg').innerHTML = m.replace(/^<br>/, ''); }).catch(function(e){ inp.disabled = false; alert(e.message); }); }); });
  el.querySelectorAll('[data-pfedit]').forEach(function(b){ b.addEventListener('click', function(){
    var g = r.grupos.filter(function(x){ return x.id === b.dataset.pfedit; })[0], box = el.querySelector('[data-pfeditbox="' + g.id + '"]');
    if(box.innerHTML){ box.innerHTML = ''; return; }
    box.innerHTML = '<div class="convite">' + camposPF(g) + '<div class="botoes" style="margin:0"><button type="button" class="mini" data-pfok>Salvar</button><button type="button" class="mini secundario" data-pfnao>Cancelar</button><button type="button" class="link" style="color:#c62828;margin-left:auto" data-pfapagar>Apagar este grupo</button></div></div>';
    box.querySelector('[data-pfnao]').addEventListener('click', function(){ box.innerHTML = ''; });
    box.querySelector('[data-pfapagar]').addEventListener('click', function(){
      var nd = Object.keys(g.docs).length;
      if(!confirm('Apagar o grupo "' + g.alunos.map(function(a){ return a.nome; }).join(', ') + '" da tabela?' + (nd ? ' Os ' + nd + ' documento(s) dele continuam no Drive, mas saem da tabela.' : '') + ' Não dá para desfazer.')) return;
      api('pfApagar', {disciplinaId: PFV.d.id, grupoId: g.id}).then(function(x){ PFV.r = x; desenharPF(); }).catch(function(e){ alert(e.message); }); });
    box.querySelector('[data-pfok]').addEventListener('click', function(){ var bt = this; bt.disabled = true; var c = lerCamposPF(box); delete c.nota;
      api('pfEditar', {disciplinaId: PFV.d.id, grupoId: g.id, campos: c}).then(function(x){ PFV.r = x; desenharPF(); }).catch(function(e){ bt.disabled = false; alert(e.message); }); });
  }); });
  if($('pfConvite')) $('pfConvite').addEventListener('click', function(){
    var abertas = r.grupos.filter(function(g){ return !g.docs.B && g.cor !== 'ok' && !g.semDefesa; });
    var pend = abertas.filter(function(g){ return !(g.defesa && g.defesa.data); }), box = $('pfConviteBox');
    if(!pend.length){ conviteDefesasPF(null); return; }
    box.innerHTML = '<div class="convite" style="margin-top:10px"><b>' + (pend.length === 1 ? 'Este grupo ainda não preencheu' : 'Estes ' + pend.length + ' grupos ainda não preencheram') + ' a ficha de defesa online.</b><p class="aviso" style="margin:2px 0 8px">Vai defender neste semestre? Quem vai defender fica fora deste convite (entra num próximo, quando preencher).</p>' +
      pend.map(function(g){ return '<div style="border-top:1px dashed var(--linha);padding:6px 0"><b>' + esc(g.rotulo) + '</b> <span class="aviso">· orient. ' + esc(g.orientador || '—') + '</span><div style="display:flex;gap:16px;flex-wrap:wrap;margin-top:4px">' +
        '<label style="display:flex;gap:6px;align-items:center"><input type="radio" name="pfvai_' + esc(g.id) + '" value="nao" data-pfvai="' + esc(g.id) + '"> não vai defender</label>' +
        '<label style="display:flex;gap:6px;align-items:center"><input type="radio" name="pfvai_' + esc(g.id) + '" value="sim" data-pfvai="' + esc(g.id) + '"> vai defender (fica fora deste convite)</label></div></div>'; }).join('') +
      '<div class="botoes" style="margin:8px 0 0"><button type="button" class="mini" id="pfVaiOk">Continuar</button><button type="button" class="mini secundario" id="pfVaiCanc">Cancelar</button></div><div id="pfVaiMsg" class="aviso"></div></div>';
    $('pfVaiCanc').addEventListener('click', function(){ box.innerHTML = ''; });
    $('pfVaiOk').addEventListener('click', function(){
      var bt = this, nao = [], falta = 0;
      pend.forEach(function(g){ var x = box.querySelector('input[name="pfvai_' + g.id + '"]:checked'); if(!x) falta++; else if(x.value === 'nao') nao.push(g.id); });
      if(falta){ $('pfVaiMsg').innerHTML = '<span class="t-err">Responda para cada grupo.</span>'; return; }
      if(abertas.length === pend.length && nao.length === pend.length){ $('pfVaiMsg').innerHTML = '<span class="t-err">Nenhum grupo preencheu a ficha de defesa ainda: não há defesa para convidar.</span>'; return; }
      if(abertas.length === pend.length){ $('pfVaiMsg').innerHTML = '<span class="t-err">Ainda não há defesa com a ficha preenchida para convidar.</span>'; return; }
      bt.disabled = true; $('pfVaiMsg').textContent = nao.length ? 'Marcando quem não vai defender…' : '';
      var seq = Promise.resolve();
      nao.forEach(function(id){ seq = seq.then(function(){ return api('pfSemDefesa', {disciplinaId: PFV.d.id, grupoId: id, valor: true}).then(function(x){ PFV.r = x; }); }); });
      seq.then(function(){ conviteDefesasPF(null); }).catch(function(e){ bt.disabled = false; $('pfVaiMsg').innerHTML = '<span class="t-err">' + esc(e.message) + '</span>'; });
    });
  });
  el.querySelectorAll('[data-pfsemdef],[data-pfvoltadef]').forEach(function(b){ b.addEventListener('click', function(){
    var sim = !!b.dataset.pfsemdef, id = b.dataset.pfsemdef || b.dataset.pfvoltadef;
    if(sim && !confirm('Marcar que este grupo não vai defender neste semestre? Ele sai da contagem das defesas e do convite (dá para desfazer).')) return;
    b.disabled = true; api('pfSemDefesa', {disciplinaId: PFV.d.id, grupoId: id, valor: sim}).then(function(x){ PFV.r = x; desenharPF(); }).catch(function(e){ b.disabled = false; alert(e.message); }); }); });
  el.querySelectorAll('[data-pfmail]').forEach(function(b){ b.addEventListener('click', function(){
    var k = b.dataset.pfmail.split(':'), box = el.querySelector('[data-pfeditbox="' + k[0] + '"]');
    box.innerHTML = '<p class="carregando">Montando o e-mail…</p>';
    api('pfEmailPrevia', {disciplinaId: PFV.d.id, grupoId: k[0], tipo: k[1]}).then(function(m){ previaEmailPF(box, k[0], m); })
      .catch(function(e){ box.innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
  }); });
  el.querySelectorAll('[data-pfnovo]').forEach(function(b){ b.addEventListener('click', function(){ b.disabled = true;
    api('pfEditar', {disciplinaId: PFV.d.id, grupoId: '', campos: {alunos: [{nome: b.dataset.pfnovo}]}}).then(function(x){ PFV.r = x; desenharPF(); }).catch(function(e){ b.disabled = false; alert(e.message); }); }); });
  if(PFV.lido) desenharLidoPF();
}
// convite das defesas: escolhe quais defesas entram (padrão: as ainda não convidadas), vê o e-mail e envia a todos os docentes
function conviteDefesasPF(ids){
  var box = $('pfConviteBox'); box.innerHTML = '<p class="carregando">Montando o convite…</p>';
  api('pfConvitePrevia', {disciplinaId: PFV.d.id, ids: ids}).then(function(m){
    box.innerHTML = '<div class="convite" style="margin-top:10px"><p style="margin:0 0 4px"><span class="aviso">Defesas no convite</span></p>' + m.defesas.map(function(d){
        return '<label style="display:flex;gap:8px;align-items:center;margin:3px 0"><input type="checkbox" data-pfconvd="' + esc(d.id) + '"' + (d.escolhida ? ' checked' : '') + '> <span><b>' + esc(d.rotulo) + '</b> <span class="aviso">' + esc(d.quando) + (d.convidado ? ' · convite já enviado em ' + esc(d.convidado) : '') + '</span></span></label>'; }).join('') +
      (m.fora && m.fora.length ? '<p class="aviso" style="margin:6px 0 0">Fora do convite (sem ficha de defesa): ' + m.fora.map(esc).join(' · ') + '</p>' : '') +
      '<p style="margin:8px 0 2px"><span class="aviso">De</span> ' + esc(m.de) + ' · <span class="aviso">Para</span> <b>' + m.destinatarios + ' docentes</b> da aba Dados da banca (em cópia oculta)</p>' +
      '<p style="margin:2px 0"><span class="aviso">Assunto</span> <b>' + esc(m.assunto) + '</b></p>' +
      '<pre style="white-space:pre-wrap;font-family:inherit;font-size:13.5px;background:#fff;border:1px solid var(--linha);border-radius:8px;padding:10px;margin:4px 0;max-height:320px;overflow:auto">' + esc(m.corpo) + '</pre>' +
      '<label style="display:flex;gap:8px;align-items:center;margin:8px 0"><input type="checkbox" data-pfconvok> Conferi as defesas, as datas e o texto.</label>' +
      '<div class="botoes" style="margin:0"><button type="button" class="mini" data-pfconvenv>Enviar para os ' + m.destinatarios + ' docentes</button><button type="button" class="mini secundario" data-pfconvcanc>Cancelar</button></div><div data-pfconvmsg class="aviso"></div></div>';
    var marcados = function(){ return Array.prototype.map.call(box.querySelectorAll('[data-pfconvd]:checked'), function(c){ return c.dataset.pfconvd; }); };
    box.querySelectorAll('[data-pfconvd]').forEach(function(c){ c.addEventListener('change', function(){ conviteDefesasPF(marcados()); }); });
    box.querySelector('[data-pfconvcanc]').addEventListener('click', function(){ desenharPF(); });
    box.querySelector('[data-pfconvenv]').addEventListener('click', function(){
      var bt = this, msg = box.querySelector('[data-pfconvmsg]'), sel = marcados();
      if(!sel.length){ msg.innerHTML = '<span class="t-err">Escolha pelo menos uma defesa.</span>'; return; }
      if(!box.querySelector('[data-pfconvok]').checked){ msg.innerHTML = '<span class="t-err">Marque que conferiu antes de enviar.</span>'; return; }
      var ja = m.defesas.filter(function(d){ return d.convidado && sel.indexOf(d.id) !== -1; });
      if(ja.length && !confirm('O convite de ' + ja.map(function(d){ return d.rotulo; }).join(', ') + ' já foi enviado. Enviar de novo?')) return;
      bt.disabled = true; msg.textContent = 'Enviando…';
      api('pfConviteEnviar', {disciplinaId: PFV.d.id, ids: sel, reenviar: !!ja.length}).then(function(x){ PFV.r = x; desenharPF(); $('pfMsg').textContent = '✉ Convite enviado para ' + m.destinatarios + ' docentes.'; })
        .catch(function(e){ bt.disabled = false; msg.innerHTML = '<span class="t-err">' + esc(e.message) + '</span>'; });
    });
  }).catch(function(e){ box.innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
}
// prévia do e-mail (texto e anexos fixos, montados no servidor): conferir, completar e-mail que faltar, enviar
function previaEmailPF(box, grupoId, m){
  var falta = m.para.filter(function(p){ return !p.email; });
  box.innerHTML = '<div class="convite" style="border-left-color:' + (m.tipo === 'banca' ? '#2E62C6' : '#1a7a3c') + '"><b>✉ ' + esc(m.titulo) + '</b>' + (m.defesa ? ' <span class="aviso">· defesa ' + esc(m.defesa) + '</span>' : '') +
    '<p style="margin:8px 0 2px"><span class="aviso">De</span> ' + esc(m.de) + '</p>' +
    '<p style="margin:2px 0"><span class="aviso">Para</span></p>' + m.para.map(function(p){ return '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:2px 0 2px 10px">' + esc(p.nome) + ' ' +
      (p.email ? '<span class="aviso">&lt;' + esc(p.email) + '&gt;</span>' : '<input type="email" data-pfextra="' + esc(p.nome) + '" placeholder="e-mail que falta" style="max-width:240px"> <span class="t-err aviso">sem e-mail na aba Dados da banca</span>') + '</div>'; }).join('') +
    '<p style="margin:8px 0 2px"><span class="aviso">Assunto</span> <b>' + esc(m.assunto) + '</b></p>' +
    '<pre style="white-space:pre-wrap;font-family:inherit;font-size:13.5px;background:#fff;border:1px solid var(--linha);border-radius:8px;padding:10px;margin:4px 0;max-height:260px;overflow:auto">' + esc(m.corpo) + '</pre>' +
    '<p style="margin:6px 0 2px"><span class="aviso">Anexos</span></p>' + m.anexos.map(function(a){ return '<div style="margin:2px 0 2px 10px">📎 ' + esc(a.nome) + ' <span class="aviso">— ' + esc(a.papel) + '</span>' + (a.erro ? ' <span class="t-err">não encontrado</span>' : '') + '</div>'; }).join('') +
    (m.jaEnviado.length ? '<div class="alerta" style="margin:8px 0"><label style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-pfreenv> Este e-mail já foi enviado em ' + esc(m.jaEnviado.join(', ')) + '. Quero enviar de novo.</label></div>' : '') +
    '<label style="display:flex;gap:8px;align-items:center;margin:8px 0"><input type="checkbox" data-pfconf> Conferi os destinatários, o texto e os anexos.</label>' +
    '<div class="botoes" style="margin:0"><button type="button" class="mini" data-pfenviar>Enviar agora</button><button type="button" class="mini secundario" data-pfcanc>Cancelar</button></div><div data-pfmsg class="aviso"></div></div>';
  box.querySelector('[data-pfcanc]').addEventListener('click', function(){ box.innerHTML = ''; });
  box.querySelector('[data-pfenviar]').addEventListener('click', function(){
    var bt = this, msg = box.querySelector('[data-pfmsg]'), extras = {}, ok = true;
    box.querySelectorAll('[data-pfextra]').forEach(function(i){ var v = i.value.trim(); if(!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(v)) ok = false; extras[i.dataset.pfextra] = v; });
    if(!ok){ msg.innerHTML = '<span class="t-err">Preencha um e-mail válido para cada docente sem e-mail.</span>'; return; }
    if(!box.querySelector('[data-pfconf]').checked){ msg.innerHTML = '<span class="t-err">Marque que conferiu antes de enviar.</span>'; return; }
    var re = box.querySelector('[data-pfreenv]'); if(re && !re.checked){ msg.innerHTML = '<span class="t-err">Marque que quer enviar de novo.</span>'; return; }
    bt.disabled = true; msg.textContent = 'Enviando…';
    api('pfEmailEnviar', {disciplinaId: PFV.d.id, grupoId: grupoId, tipo: m.tipo, extras: extras, reenviar: !!re}).then(function(x){ PFV.r = x; desenharPF(); $('pfMsg').textContent = '✉ E-mail "' + m.assunto + '" enviado para ' + m.para.length + ' docente(s).' + (x.emailsSalvos && x.emailsSalvos.length ? ' E-mail de ' + x.emailsSalvos.join(', ') + ' salvo na aba Dados da banca.' : ''); })
      .catch(function(e){ bt.disabled = false; msg.innerHTML = '<span class="t-err">' + esc(e.message) + '</span>'; });
  });
}
// o que a IA leu do documento: o professor confere, corrige e salva (ou descarta)
function desenharLidoPF(){
  var l = PFV.lido, r = PFV.r, box = $('pfLido'); if(!box) return;
  var grupos = r.grupos.map(function(g){ return {id: g.id, rotulo: g.rotulo}; }).concat(r.outros || []);
  box.innerHTML = '<div class="convite" style="margin-top:10px"><b>A IA leu "' + esc(l.nomeArquivo) + '"</b> <span class="aviso">confira e corrija se precisar' + (l.tipoPor === 'regra' ? ' · tipo reconhecido pelo nome/tipo do arquivo' : '') + '</span>' +
    (l.campos.observacao ? '<div class="alerta" style="margin:6px 0">' + esc(l.campos.observacao) + '</div>' : '') +
    (l.alertasNotas && l.alertasNotas.length ? '<div class="alerta" style="margin:6px 0">⚠ <b>Confira as notas antes de salvar:</b> ' + l.alertasNotas.map(esc).join(' · ') + '</div>' : '') +
    '<div class="pfCampos"><div><label>Documento</label><select data-pft>' + Object.keys(DOCS_PF).map(function(k){ return '<option value="' + k + '"' + (k === l.tipo ? ' selected' : '') + '>' + esc(DOCS_PF[k]) + '</option>'; }).join('') + '</select></div>' +
    '<div><label>Grupo</label><select data-pfg><option value="novo"' + (l.grupoId ? '' : ' selected') + '>novo grupo</option>' + grupos.map(function(g){ return '<option value="' + esc(g.id) + '"' + (g.id === l.grupoId ? ' selected' : '') + '>' + esc(g.rotulo) + '</option>'; }).join('') + '</select></div></div>' +
    camposPF(l.campos, l.tipo) +
    (l.campos.parecer ? '<p class="aviso" style="margin:0 0 6px">Parecer marcado no documento: <b>' + esc(l.campos.parecer) + '</b></p>' : '') +
    (PFV.r && PFV.r.etapa === 2 && PFV.r.podeEnviar ? '<label id="pfAvisarLbl" style="display:' + (l.tipo === 'J' ? 'flex' : 'none') + ';gap:6px;align-items:center;margin:4px 0 8px;font-weight:normal"><input type="checkbox" id="pfAvisarBanca" checked style="width:auto"> ✉ Ao salvar, enviar e-mail formal aos membros da banca (as respostas chegam no seu e-mail e aparecem como aviso aqui)</label>' : '') +
    '<div class="botoes" style="margin:0"><button type="button" class="mini" id="pfSalvar">✓ Confirmar e salvar</button><button type="button" class="mini secundario" id="pfDescartar">Descartar</button></div><div id="pfMsgLido" class="aviso"></div></div>';
  $('pfDescartar').addEventListener('click', function(){ api('pfDescartar', {disciplinaId: PFV.d.id, arquivoId: l.arquivoId}).catch(function(){}); PFV.lido = null; box.innerHTML = ''; });
  var selT = box.querySelector('[data-pft]'); if(selT) selT.addEventListener('change', function(){ if($('pfAvisarLbl')) $('pfAvisarLbl').style.display = selT.value === 'J' ? 'flex' : 'none'; var na = box.querySelector('[data-pfnotasal]'); if(na) na.style.display = selT.value === 'B' || selT.value === 'PN' ? 'block' : 'none'; });
  $('pfSalvar').addEventListener('click', function(){
    var b = this, c = lerCamposPF(box);
    if($('pfAvisarBanca')) c.avisarBanca = box.querySelector('[data-pft]').value === 'J' && $('pfAvisarBanca').checked;
    if(!c.alunos.length){ $('pfMsgLido').innerHTML = '<span class="t-err">Informe pelo menos um aluno.</span>'; return; }
    b.disabled = true; $('pfMsgLido').textContent = 'Salvando e arquivando no Drive…';
    api('pfSalvar', {disciplinaId: PFV.d.id, arquivoId: l.arquivoId, tipo: box.querySelector('[data-pft]').value, tipoAuto: l.tipo, campos: c, grupoId: box.querySelector('[data-pfg]').value})
      .then(function(x){ PFV.lido = null; PFV.r = x; desenharPF(); var a = x.avisoBanca;
        $('pfMsg').innerHTML = 'Documento salvo na pasta do grupo e planilhas atualizadas.' + (a ? (a.erro ? '<br><span class="t-err">E-mail à banca não enviado: ' + esc(a.erro) + '</span>' : (a.enviado.length ? '<br>✉ E-mail formal enviado a: <b>' + a.enviado.map(esc).join(', ') + '</b>.' : '') + (a.ja ? '<br>✉ Esta banca já tinha recebido o e-mail em ' + esc(a.ja) + ' (não enviei de novo).' : '') + (a.semEmail.length ? '<br><span class="t-err">Sem e-mail cadastrado (não recebeu): ' + a.semEmail.map(esc).join(', ') + '. Cadastre na lista de docentes da Progressão ou na aba "Dados da banca".</span>' : '')) : '') + msgNotaTurmaPF(x.notaTurma); })
      .catch(function(e){ b.disabled = false; $('pfMsgLido').innerHTML = '<span class="t-err">' + esc(e.message) + '</span>'; });
  });
}

// 21/12/2026: PN lida sem dúvida (grupo achado, nomes batendo, notas de 0 a 10) é salva e lançada sem a conferência
function salvarPNAutoPF(l){
  $('pfLido').innerHTML = '<p class="carregando">Notas da PN lidas sem dúvida: salvando e lançando na aba Notas…</p>';
  api('pfSalvar', {disciplinaId: PFV.d.id, arquivoId: l.arquivoId, tipo: 'PN', tipoAuto: 'PN', campos: {alunos: l.campos.alunos, nota: l.campos.nota}, grupoId: l.grupoId})
    .then(function(x){ PFV.lido = null; PFV.r = x; desenharPF(); $('pfMsg').innerHTML = 'PN de <b>' + esc(l.grupoRotulo) + '</b> salva na pasta do grupo.' + msgNotaTurmaPF(x.notaTurma); })
    .catch(function(e){ desenharLidoPF(); $('pfMsgLido').innerHTML = '<span class="t-err">' + esc(e.message) + '</span>'; });
}
// resultado do "📄 Ler notas das PNs guardadas": o que foi lançado e o que ficou para conferir à mão
function msgLeituraPNPF(L){
  if(!L || !L.lidos.length) return 'Nenhuma PN para ler: os grupos com PN guardada já têm nota na aba Notas (ou nenhum grupo tem PN).';
  return L.lidos.map(function(g){ return g.alertas ? '<span class="t-err">⚠ <b>' + esc(g.grupo) + '</b>: confira à mão — ' + g.alertas.map(esc).join(' · ') + '</span>' : '<b>' + esc(g.grupo) + '</b>' + msgNotaTurmaPF(g.notaTurma); }).join('<br>') +
    (L.faltam ? '<br>Ainda há ' + L.faltam + ' grupo(s) com PN para ler: clique de novo.' : '') +
    (L.desfazer ? '<br><button type="button" class="link" data-pfdesfazer="' + esc(L.desfazer) + '">↩ Desfazer estes lançamentos</button>' : '');
}
// a nota da ata de defesa (PF II) lançada na aba Notas da turma (17/12/2026)
function msgNotaTurmaPF(n){
  if(!n) return '';
  var desf = n.desfazer ? ' <button type="button" class="link" data-pfdesfazer="' + esc(n.desfazer) + '">↩ Desfazer</button>' : '';
  if(n.erro) return '<br><span class="t-err">A nota não foi para a aba Notas: ' + esc(n.erro) + '.</span>';
  if(n.porAluno && n.porAluno.length) return '<br><span class="ok">✓ Notas lançadas na aba Notas (item "' + esc(n.item) + '"), uma para cada aluno: <b>' + n.porAluno.map(function(p){ return esc(p.nome) + ' ' + esc(String(p.nota).replace('.', ',')); }).join(' · ') + '</b>.</span>' + desf +
    (n.fora.length ? '<br><span class="t-err">Não achei inscrito(s) nesta disciplina: ' + n.fora.map(esc).join(', ') + ' (lance à mão na aba Notas).</span>' : '');
  return (n.lancados.length ? '<br><span class="ok">✓ Nota ' + esc(String(n.nota).replace('.', ',')) + ' lançada na aba Notas (item "' + esc(n.item) + '") para: <b>' + n.lancados.map(esc).join(', ') + '</b>.</span>' + desf : '') +
    (n.fora.length ? '<br><span class="t-err">Não achei inscrito(s) nesta disciplina: ' + n.fora.map(esc).join(', ') + ' (lance à mão na aba Notas).</span>' : '');
}

function bannerPendentes(pend){
  if(!pend.length) return '';
  return '<div class="convite">Há <b>' + pend.length + ' trecho(s) de áudio</b> guardado(s) neste computador esperando envio. <button type="button" class="mini" id="btEnviarPend">Enviar agora</button> <span id="msgPend" class="aviso"></span></div>';
}
function ligarBannerPendentes(){
  var b = $('btEnviarPend');
  if(b) b.addEventListener('click', function(){ b.disabled = true; $('msgPend').textContent = 'Enviando…';
    enviarPendentes().then(function(){ return idbTodos(); }).then(function(p){ $('msgPend').textContent = p.length ? 'Ainda faltam ' + p.length + '. Verifique a internet.' : 'Tudo enviado.'; b.disabled = false; }); });
}

function desenharRetomar(pac, pend){
  var a = pac.aula;
  $('aulaTopo').innerHTML = bannerPendentes(pend) + '<div class="caixa"><h2>Aula em andamento</h2><p><b>' + esc(pac.disciplina.nome) + ' · aula ' + a.numero +
    '</b>, começou em ' + esc(a.data) + '. ' + a.blocosRecebidos + ' trecho(s) recebido(s).</p><p class="aviso">A página foi fechada ou recarregada durante a gravação. Você pode continuar gravando a mesma aula ou encerrá-la.</p>' +
    '<div class="botoes"><button type="button" class="vermelho" id="btRetomar">&#9679; Continuar gravação</button><button type="button" class="escuro" id="btEncerrarVelha">Encerrar esta aula</button></div><div id="msgRetomar"></div></div>';
  ligarBannerPendentes();
  $('btRetomar').addEventListener('click', function(){ comecarGravacao(pac); });
  $('btEncerrarVelha').addEventListener('click', function(){
    var b = this; b.disabled = true;
    enviarPendentes().then(function(){
      return api('encerrarAula', {aulaId: a.id, totalBlocos: Math.max(a.blocosRecebidos, maxOrdem(a.id, a.ordens, pend))});
    }).then(function(){ G.fase = 'inicio'; abrirDarAula(); })
      .catch(function(e){ b.disabled = false; $('msgRetomar').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
  });
}

function maxOrdem(aulaId, ordens, pend){
  var m = 0;
  (ordens || []).forEach(function(o){ m = Math.max(m, o); });
  (pend || []).forEach(function(p){ if(p.aulaId === aulaId) m = Math.max(m, p.ordem); });
  return m;
}

// A área de questões (gerar/acompanhar) só aparece na disciplina dela; nas outras fica guardada
function mostrarAreaQ(){
  var el = $('areaQ'); if(!el) return;
  var visivel = !Q.aula || G.fase === 'gravando' || G.fase === 'encerrada' || Q.aula.disciplinaId === G.disc;
  el.style.display = visivel ? '' : 'none';
}
function desenharInicioAula(pend){
  var ds = ativas();
  // a disciplina vem do quadro de cima (só as em andamento podem gravar)
  G.disc = DISC && discPorId(DISC) && discPorId(DISC).ativa ? DISC : '';
  var d = G.disc ? discPorId(G.disc) : null;
  if(!G.tempos && d) G.tempos = d.tempos;
  if(!ds.length){ $('aulaTopo').innerHTML = '<div class="caixa"><h2>Dar aula</h2><p>Crie uma disciplina em <b>Disciplinas</b> para começar.</p></div>'; $('aulaLista').innerHTML = ''; return; }
  if(d && etapaPF(d.nome)){ abrirProjetoFinal(d); return; }   // Projeto Final I / II: não tem aula
  var sem = !resumo.temChave, pip = 'documentPictureInPicture' in window;
  $('aulaTopo').innerHTML = bannerPendentes(pend) + '<div class="caixa"><h2>Iniciar aula</h2><label class="rot">Disciplina</label>' +
    (d ? '<p style="margin:0;font-size:16px"><b>' + esc(d.nome) + ' · ' + esc(d.semestre) + '</b> <span class="aviso">(troque no quadro de disciplinas acima)</span></p>'
       : '<p class="aviso" style="margin:6px 0 0">Escolha a disciplina desta aula no <b>quadro de disciplinas acima</b> antes de iniciar a gravação.</p>') +
    (d && d.material_url ? '<p style="margin:8px 0 0"><a class="botaoLink" href="' + esc(d.material_url) + '" target="_blank" rel="noopener">📁 Pasta da disciplina no Drive</a></p>' : '') +
    '<label class="rot" style="margin-top:14px">Duração</label><div class="chips">' + [1, 2, 3, 4].map(function(t){
      return '<button type="button" class="chip" data-tempos="' + t + '" aria-pressed="' + (G.tempos === t) + '">' + t + ' tempo' + (t > 1 ? 's' : '') + ' · ' + (t * 50) + ' min</button>'; }).join('') + '</div>' +
    '<div class="convite" style="margin-top:16px">O navegador vai pedir permissão para usar o microfone' + (pip ? ' e abrir a <b>janelinha flutuante</b> no canto da tela.' : '. Este navegador não tem a janelinha flutuante: use o Chrome ou o Edge no computador para tê-la.') +
    ' A aba do app precisa ficar aberta durante a aula (pode ficar minimizada).</div>' +
    '<div class="botoes"><button type="button" class="vermelho" id="btIniciar"' + (sem ? ' disabled' : '') + '>&#9679; Iniciar aula</button>' +
    '<button type="button" class="secundario" id="btTeste"' + (sem ? ' disabled' : '') + '>Testar gravação (30 s)</button>' +
    '<button type="button" class="secundario" id="btNG">Marcar aula não gravada</button></div>' +
    (sem ? '<p class="aviso" style="margin-top:8px">Cadastre sua chave do Gemini em Configurações para gravar.</p>' : '') +
    '<div id="caixaTeste"></div><div id="caixaNG"></div><div id="msgIni"></div></div>' + (d && window.DNP && DNP.ehDisciplina(d.nome) ? '<div id="dnpPainel"></div>' : '');
  if($('dnpPainel')) DNP.painel($('dnpPainel'));   // disciplina de Desenvolvimento de Novos Produtos: projetos dos grupos
  ligarBannerPendentes();
  // questões abertas de outra disciplina: ficam guardadas e voltam ao clicar nela
  if(Q.aula && $('acomp') && Q.aula.disciplinaId !== G.disc && discPorId(Q.aula.disciplinaId)){
    $('aulaTopo').insertAdjacentHTML('afterbegin', '<div class="convite">Questões abertas em <b>' + esc(discPorId(Q.aula.disciplinaId).nome) + '</b> · aula ' + Q.aula.numero +
      '. <button type="button" class="link" id="btVoltarQ">Ver as questões</button></div>');
    $('btVoltarQ').addEventListener('click', function(){ escolherDisc(Q.aula.disciplinaId); desenharDiscBarra(); desenharInicioAula(pend); });
  }
  mostrarAreaQ();

  $('aulaTopo').querySelectorAll('[data-tempos]').forEach(function(b){ b.addEventListener('click', function(){ G.tempos = Number(b.dataset.tempos); desenharInicioAula(pend); }); });
  $('btIniciar').addEventListener('click', function(){
    if(!G.disc){ $('msgIni').innerHTML = '<div class="erro">Selecione a disciplina antes de iniciar a gravação.</div>'; return; }
    comecarGravacao(null);
  });
  $('btTeste').addEventListener('click', testarGravacao);
  $('btNG').addEventListener('click', function(){
    if(!G.disc){ $('msgIni').innerHTML = '<div class="erro">Selecione a disciplina antes de marcar a aula como não gravada.</div>'; return; }
    var hoje = new Date(), hojeTxt = hoje.getFullYear() + '-' + ('0' + (hoje.getMonth() + 1)).slice(-2) + '-' + ('0' + hoje.getDate()).slice(-2);
    $('caixaNG').innerHTML = '<div class="convite" style="margin-top:14px"><p class="carregando" style="margin:0">Carregando a turma…</p></div>';
    api('turmaParaChamada', {disciplinaId: G.disc}).then(function(t){
      $('caixaNG').innerHTML = '<div class="convite" style="margin-top:14px"><b>Aula não gravada</b> <span class="aviso">(vai para o Diário do portal e a extensão preenche o portal com ela)</span>' +
        '<div class="campos" style="margin-top:8px"><div><label class="rot" for="dataNG">Data da aula</label><input type="date" id="dataNG" value="' + hojeTxt + '" max="' + hojeTxt + '"></div>' +
        '<div><label class="rot" for="temposNG">Períodos</label><select id="temposNG">' + [1, 2, 3, 4].map(function(n){ return '<option value="' + n + '"' + (n === t.tempos ? ' selected' : '') + '>' + n + ' (P1' + (n > 1 ? '–P' + n : '') + ')</option>'; }).join('') + '</select></div></div>' +
        '<label class="rot" for="temaNG" style="margin-top:8px">Assunto da aula (conteúdo ministrado)</label><input type="text" id="temaNG" placeholder="ex.: Branqueamento: objetivos, tempo e temperatura">' +
        '<label class="rot" style="margin-top:10px">Chamada <span class="aviso" style="font-weight:normal">(desmarque quem faltou)</span></label>' +
        (t.alunos.length ? '<div style="columns:2 220px;margin:4px 0">' + t.alunos.map(function(a){ return '<label style="display:flex;gap:6px;align-items:center;font-size:14px;cursor:pointer;margin:2px 0;break-inside:avoid"><input type="checkbox" data-presNG="' + esc(a.id) + '" checked style="width:16px;height:16px"> ' + esc(a.nome) + '</label>'; }).join('') + '</div>' +
          '<label style="display:flex;gap:6px;align-items:center;font-size:13px;cursor:pointer"><input type="checkbox" id="semChamadaNG" style="width:15px;height:15px"> Não fiz chamada nesta aula (fica sem frequência)</label>' : '<p class="aviso">Nenhum aluno inscrito ainda.</p>') +
        '<p class="aviso" style="margin:8px 0 0">Sem questões nesta aula. A apostila usa as gravações de semestres anteriores com esse assunto. A chamada vale para a frequência, como numa aula gravada.</p>' +
        '<div class="botoes"><button type="button" class="mini" id="btSalvarNG">Salvar</button><button type="button" class="secundario mini" id="btCancNG">Cancelar</button></div><div id="msgNG"></div></div>';
      $('temaNG').focus();
      $('btCancNG').addEventListener('click', function(){ $('caixaNG').innerHTML = ''; });
      var sc = $('semChamadaNG');
      if(sc) sc.addEventListener('change', function(){ document.querySelectorAll('[data-presNG]').forEach(function(c){ c.disabled = sc.checked; }); });
      $('btSalvarNG').addEventListener('click', function(){
        var b = this, dt = $('dataNG').value;
        if(!dt){ $('msgNG').innerHTML = '<div class="erro">Escolha a data da aula.</div>'; return; }
        var pres = {};
        if(!(sc && sc.checked)) document.querySelectorAll('[data-presNG]').forEach(function(c){ pres[c.getAttribute('data-presNG')] = c.checked; });
        b.disabled = true;
        api('marcarNaoGravada', {disciplinaId: G.disc, tema: $('temaNG').value, data: new Date(dt + 'T00:00:00').getTime(), tempos: Number($('temposNG').value), presencas: pres}).then(function(){
          var f = Object.keys(pres).filter(function(k){ return !pres[k]; }).length;
          if($('caixaNG')) $('caixaNG').innerHTML = '<div class="ok">Aula não gravada registrada em ' + dt.split('-').reverse().join('/') + (Object.keys(pres).length ? ' com chamada (' + f + ' falta' + (f === 1 ? '' : 's') + ')' : ' sem chamada') + '. Ela já aparece no Diário do portal.</div>'; listarAulas();
        }).catch(function(e){ if(!$('msgNG')) return; b.disabled = false; $('msgNG').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
      });
    }).catch(function(e){ $('caixaNG').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
  });
  listarAulas();
}

function statusAula(a){
  if(a.status === 'gravando') return '<span class="tag t-err">gravando</span>';
  if(a.status === 'nao_gravada') return '<span class="tag t-cinza">não gravada</span>';
  if(a.ata) return '<span class="tag t-ok">ata pronta</span>';
  return '<span class="tag t-warn">processando ' + a.blocosFeitos + '/' + Math.max(a.totalBlocos, a.blocosRecebidos) + '</span>';
}

function listarAulas(){
  var el = $('aulaLista');
  if(!G.disc){ el.innerHTML = ''; return; }
  el.innerHTML = '<div class="caixa"><h2>Aulas desta disciplina</h2><p class="carregando">Carregando…</p></div>';
  var pre = G.preAulas && G.preAulas.disc === G.disc && Date.now() - G.preAulas.t < 30000 ? G.preAulas.p : null; G.preAulas = null;   // só a pedida ao abrir, e recente
  (pre || api('aulasDaDisciplina', {disciplinaId: G.disc})).then(function(lista){ conteudoPrincipalOk();
    el.innerHTML = '<div class="caixa"><h2>Aulas desta disciplina</h2>' + (lista.length ? lista.map(function(a){
      return '<div class="linha"><div><b>Aula ' + a.numero + '</b> ' + (a.tema ? '· ' + esc(a.tema) : '') + ' <span class="aviso">' + esc(a.data) + '</span></div><div class="botoes" style="margin:0">' + statusAula(a) +
        (a.status === 'encerrada' ? ' <button type="button" class="secundario mini" data-qaula="' + esc(a.id) + '">Questões</button>' : '') + '</div></div>';
    }).join('') : '<p class="aviso">Nenhuma aula ainda.</p>') + '<p class="aviso" style="margin-top:8px">Atas completas em "Histórico".</p></div>';
    var comRec = lista.filter(function(a){ return a.recomendacoes; })[0];
    if(comRec) el.insertAdjacentHTML('afterbegin', '<div class="convite">Há <b>recomendações para você</b> sobre a aula ' + comRec.numero + (comRec.tema ? ' (' + esc(comRec.tema) + ')' : '') + '. Veja em <button type="button" class="link" id="irRec">Histórico</button>.</div>');
    var ir = $('irRec'); if(ir) ir.addEventListener('click', function(){ escolherDisc(G.disc); abrirAba('hist'); });
    el.querySelectorAll('[data-qaula]').forEach(function(b){ b.addEventListener('click', function(){
      var a = lista.filter(function(x){ return x.id === b.dataset.qaula; })[0];
      Q.aula = a;
      // aula que já tem questões liberadas abre no acompanhamento (onde dá para excluir)
      api('acompanhar', {aulaId: a.id}).then(function(r){
        if(r.questoes.length) abrirAcompanhamento(); else abrirCompositor('inteira');
        $('areaQ').scrollIntoView({behavior:'smooth'});
      }).catch(function(){ abrirCompositor('inteira'); });
    }); });
  }).catch(function(e){ el.innerHTML = '<div class="caixa"><p class="erro">' + esc(e.message) + '</p></div>'; });
}

/* ---- gravação ---- */
function escolherMime(){
  var c = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'];
  for(var i = 0; i < c.length; i++){ if(window.MediaRecorder && MediaRecorder.isTypeSupported(c[i])) return c[i]; }
  return '';
}
// Usa o microfone escolhido na lista (guardado neste computador); se ele sumiu, volta ao padrão.
function micEscolhido(){ try{ return localStorage.getItem('aulas_mic') || ''; }catch(e){ return ''; } }
function pedirMicrofone(){
  var base = {echoCancellation:true, noiseSuppression:true, autoGainControl:true, channelCount:1}, id = micEscolhido();
  if(!id) return navigator.mediaDevices.getUserMedia({audio: base});
  var com = {}; for(var k in base) com[k] = base[k]; com.deviceId = {exact: id};
  return navigator.mediaDevices.getUserMedia({audio: com}).catch(function(e){
    if(e && (e.name === 'OverconstrainedError' || e.name === 'NotFoundError')){
      try{ localStorage.removeItem('aulas_mic'); }catch(x){}
      return navigator.mediaDevices.getUserMedia({audio: base});
    }
    throw e;
  });
}
// Lista das entradas de áudio, para o professor escolher a certa
function preencherMics(sel){
  if(!sel || !navigator.mediaDevices.enumerateDevices) return;
  var atual = G.stream && G.stream.getAudioTracks()[0] ? (G.stream.getAudioTracks()[0].getSettings ? G.stream.getAudioTracks()[0].getSettings().deviceId : '') : '';
  navigator.mediaDevices.enumerateDevices().then(function(lista){
    var mics = lista.filter(function(d){ return d.kind === 'audioinput'; });
    sel.innerHTML = mics.map(function(d, i){
      return '<option value="' + esc(d.deviceId) + '"' + (d.deviceId === atual ? ' selected' : '') + '>' + esc(d.label || ('Microfone ' + (i + 1))) + '</option>';
    }).join('');
  }).catch(function(){});
}
// Troca de microfone no meio da aula: fecha o trecho atual e segue gravando com a entrada nova
function trocarMicrofone(id){
  try{ localStorage.setItem('aulas_mic', id); }catch(e){}
  if(G.fase !== 'gravando') return;
  pedirMicrofone().then(function(s){
    var velho = G.stream;
    try{ if(G.A) G.A.ctx.close(); }catch(e){}
    G.stream = s; G.A = criarAnalisador(s);
    var faixa = s.getAudioTracks()[0];
    G.micNome = faixa && faixa.label ? faixa.label : ''; G.somEm = Date.now(); G.micCaiu = false;
    if(faixa) faixa.addEventListener('ended', function(){ G.micCaiu = true; atualizarPainel(); });
    if(!G.pausado) trocarBloco(); else { var r = G.rec; novoGravador(); try{ G.rec.pause(); r.stop(); }catch(e){} }
    setTimeout(function(){ velho.getTracks().forEach(function(t){ t.stop(); }); }, 2000);
    var nome = $('micNome'); if(nome) nome.textContent = G.micNome;
  }).catch(function(e){ erroGeral('Não deu para usar esse microfone: ' + (e.message || e.name)); });
}
function criarAnalisador(stream){
  try{
    var Ctx = window.AudioContext || window.webkitAudioContext, ctx = new Ctx(), an = ctx.createAnalyser();
    an.fftSize = 1024; ctx.createMediaStreamSource(stream).connect(an);
    // o Chrome pode criar o contexto "suspenso" (fora do clique): o medidor ficaria parado
    if(ctx.state === 'suspended' && ctx.resume) ctx.resume().catch(function(){});
    return {ctx: ctx, an: an, buf: new Float32Array(an.fftSize)};
  }catch(e){ return null; }
}
function nivel(A){
  if(!A) return 0;
  A.an.getFloatTimeDomainData(A.buf);
  var s = 0; for(var i = 0; i < A.buf.length; i++) s += A.buf[i] * A.buf[i];
  var db = 20 * Math.log10(Math.sqrt(s / A.buf.length) || 1e-6);
  return Math.max(0, Math.min(100, (db + 55) * 100 / 50));   // -55 dB → 0, -5 dB → 100
}
function corVuMic(n){ return n > 88 ? '#FF6E61' : n > 65 ? '#E3AE55' : '#4FBF96'; }

function ativoSeg(){ return (G.ativoAcum + (G.ativoDesde ? Date.now() - G.ativoDesde : 0)) / 1000; }

function comecarGravacao(pac){
  erroGeral('');
  if(!window.MediaRecorder){ erroGeral('Este navegador não grava áudio. Use o Chrome ou o Edge.'); return; }
  var tempos = G.tempos || 2, discId = G.disc;
  abrirPip();   // precisa ser chamado direto no clique
  var msg = $('msgIni') || $('msgRetomar');
  if(msg) msg.innerHTML = '<p class="carregando">Ligando o microfone…</p>';
  var stream;
  pedirMicrofone().then(function(s){
    stream = s;
    return pac ? pac : api('iniciarAula', {disciplinaId: discId, tempos: tempos});
  }).then(function(p){
    return idbTodos().then(function(pend){
      G.fase = 'gravando'; G.aula = p.aula; G.discInfo = p.disciplina; G.alunos = p.alunos; G.pres = p.presencas || {};
      G.stream = stream; G.A = criarAnalisador(stream); G.mime = escolherMime();
      // diagnóstico do microfone: nome da entrada e aviso se ficar mudo ou for desligado
      var faixa = stream.getAudioTracks()[0];
      G.micNome = faixa && faixa.label ? faixa.label : ''; G.somEm = Date.now(); G.micCaiu = false;
      if(faixa) faixa.addEventListener('ended', function(){ G.micCaiu = true; atualizarPainel(); });
      G.ordem = maxOrdem(p.aula.id, p.aula.ordens, pend);
      G.ativoAcum = G.ordem * BLOCO_SEG * 1000; G.ativoDesde = Date.now(); G.pausado = false; G.encerrando = false;
      G.estado = p.aula; G.limiteSeg = ((p.aula.tempos || 2) * 50 + 20) * 60;
      // aula nova: a área de questões passa a ser dela (as da aula anterior continuam abertas para os alunos)
      if(Q.aula && Q.aula.id !== p.aula.id){ $('areaQ').innerHTML = ''; if(Q.poll){ clearInterval(Q.poll); Q.poll = null; } }
      Q.aula = p.aula;
      novoGravador();
      pedirWakeLock();
      if(G.relogio) clearInterval(G.relogio);
      G.relogio = setInterval(tique, 500);
      if(G.poll) clearInterval(G.poll);
      G.poll = setInterval(function(){ enviarPendentes(); atualizarEstado(); }, 60000);
      desenharGravando();
      enviarPendentes();
    });
  }).catch(function(e){
    if(stream) stream.getTracks().forEach(function(t){ t.stop(); });
    fecharPip();
    var txt = e && e.name === 'NotAllowedError' ? 'O microfone foi bloqueado. Clique no cadeado ao lado do endereço, libere o microfone e tente de novo.' : (e.message || String(e));
    if(msg) msg.innerHTML = '<div class="erro">' + esc(txt) + '</div>'; else erroGeral(txt);
  });
}

function novoGravador(){
  var partes = [], ini = ativoSeg(), opc = {audioBitsPerSecond: 24000};
  if(G.mime) opc.mimeType = G.mime;
  var r = new MediaRecorder(G.stream, opc);
  r.ondataavailable = function(e){ if(e.data && e.data.size) partes.push(e.data); };
  r.onstop = function(){
    var dur = ativoSeg() - ini;
    var blob = new Blob(partes, {type: r.mimeType || G.mime || 'audio/webm'});
    guardarBloco(blob, ini, dur).then(function(){ if(r._aoParar) r._aoParar(); });
  };
  r.start(5000);
  G.rec = r; G.recIni = ini;
}
function trocarBloco(){ var velho = G.rec; novoGravador(); try{ velho.stop(); }catch(e){} }

function guardarBloco(blob, ini, dur){
  if(dur < 5 && blob.size < 30000) return Promise.resolve();   // pedacinho vazio no fim
  G.ordem++;
  var item = {k: G.aula.id + '|' + G.ordem, aulaId: G.aula.id, ordem: G.ordem, inicio: Math.round(ini), mime: blob.type, blob: blob, gravado: Date.now()};
  return idbPut(item).catch(function(){ G.memoria = (G.memoria || []).concat([item]); })
    .then(function(){ atualizarPainel(); enviarPendentes(); });
}

var enviando = false;
function enviarPendentes(){
  if(enviando) return Promise.resolve();
  enviando = true;
  return idbTodos().then(function(lista){
    lista = lista.concat(G.memoria || []).sort(function(a, b){ return a.aulaId < b.aulaId ? -1 : a.aulaId > b.aulaId ? 1 : a.ordem - b.ordem; });
    var cadeia = Promise.resolve(), parou = false;
    lista.forEach(function(it){
      cadeia = cadeia.then(function(){
        if(parou) return;
        G.statusEnvio = 'enviando trecho ' + it.ordem + '…'; atualizarPainel();
        return blobBase64(it.blob).then(function(b64){
          return api('enviarBloco', {aulaId: it.aulaId, ordem: it.ordem, inicio: it.inicio, mime: it.mime, dados: b64});
        }).then(function(est){
          if(G.aula && est.id === G.aula.id) G.estado = est;
          pedirTranscricao(it.aulaId, [it.ordem].concat(est.pendentes || []));   // sem esperar: segue enviando
          G.memoria = (G.memoria || []).filter(function(x){ return x.k !== it.k; });
          G.statusEnvio = '';
          return idbDel(it.k).catch(function(){});
        }).catch(function(e){
          parou = true;
          G.statusEnvio = e.rede ? 'sem internet: os trechos ficam guardados e são enviados quando a conexão voltar' : 'erro ao enviar: ' + e.message;
        });
      });
    });
    return cadeia;
  }).then(function(){ enviando = false; atualizarPainel(); }, function(){ enviando = false; });
}

function atualizarEstado(){
  if(!G.aula) return;
  api('estadoAula', {aulaId: G.aula.id}).then(function(est){
    G.estado = est; atualizarPainel(); if(G.fase === 'encerrada') desenharEncerrada();
    pedirTranscricao(est.id, est.pendentes || []);
  }).catch(function(){});
}

/* Transcrição em paralelo, separada do envio: cada trecho é pedido logo depois de
   chegar ao servidor, até 3 ao mesmo tempo. O envio dos próximos trechos não espera.
   Cada trecho é pedido no máximo 3 vezes por aqui; o que sobrar fica para a varredura. */
var transcrevendo = {}, pedidosTrecho = {}, pedidoEm = {};
function pedirTranscricao(aulaId, ordens){
  ordens.forEach(function(o){
    var k = aulaId + '|' + o;
    if(transcrevendo[k]) return;
    if((pedidosTrecho[k] || 0) >= 3 && Date.now() - (pedidoEm[k] || 0) < 8 * 60000) return;   // depois de 3 pedidos, tenta de novo a cada 8 min
    pedidoEm[k] = Date.now();
    if(Object.keys(transcrevendo).length >= 3) return;   // entra na próxima rodada
    transcrevendo[k] = true; pedidosTrecho[k] = (pedidosTrecho[k] || 0) + 1;
    api('transcreverBloco', {aulaId: aulaId, ordem: o}).then(function(est){
      api('conferirTrecho', {aulaId: aulaId, ordem: o}).catch(function(){});   /* nos bastidores: não segura a transcrição nem as questões */
      if(G.aula && est.id === G.aula.id){ G.estado = est; atualizarPainel(); if(G.fase === 'encerrada') desenharEncerrada(); }
    }).catch(function(){}).then(function(){
      delete transcrevendo[k];
      if(G.aula && G.aula.id === aulaId && G.estado && G.estado.pendentes) pedirTranscricao(aulaId, G.estado.pendentes);
    });
  });
}

function pedirWakeLock(){
  try{ if(navigator.wakeLock) navigator.wakeLock.request('screen').then(function(l){ G.wake = l; }).catch(function(){}); }catch(e){}
}
document.addEventListener('visibilitychange', function(){ if(document.visibilityState === 'visible' && G.fase === 'gravando') pedirWakeLock(); });
window.addEventListener('beforeunload', function(e){ if(G.fase === 'gravando'){ e.preventDefault(); e.returnValue = ''; } });

function tique(){
  if(G.fase !== 'gravando' || G.encerrando) return;
  var s = ativoSeg();
  if(!G.pausado && G.rec && s - G.recIni >= BLOCO_SEG) trocarBloco();
  if(!G.pausado && s >= G.limiteSeg){ encerrarGravacao(true); return; }
  atualizarPainel();
}

function pausar(){
  if(G.fase !== 'gravando') return;
  if(!G.pausado){ try{ G.rec.pause(); }catch(e){} G.ativoAcum += Date.now() - G.ativoDesde; G.ativoDesde = 0; G.pausado = true; }
  else { try{ G.rec.resume(); }catch(e){} G.ativoDesde = Date.now(); G.pausado = false; }
  atualizarPainel();
}

function desenharGravando(){
  var d = G.discInfo;
  var ch = G.alunos.length ? G.alunos.map(function(a){
    return '<label class="' + (G.pres[a.id] ? 'on' : '') + '"><input type="checkbox" data-pres="' + esc(a.id) + '"' + (G.pres[a.id] ? ' checked' : '') + '>' + esc(a.nome) + '</label>';
  }).join('') : '<p class="aviso">Nenhum aluno inscrito nesta disciplina ainda. A gravação funciona mesmo assim.</p>';
  $('aulaTopo').innerHTML = '<div class="grid2"><div class="caixa" style="margin:0"><h2 id="tituloChamada"></h2><div class="chamada">' + ch + '</div>' +
    '<p class="aviso" style="margin-top:10px">Só quem está marcado consegue responder as questões desta aula. Dá para marcar quem chegar atrasado a qualquer momento.</p><div id="msgChamada"></div></div>' +
    '<div class="caixa" style="margin:0"><h2>' + esc(d.nome) + ' · aula ' + G.aula.numero + '</h2>' +
    '<div class="relogio"><span class="ponto" id="pontoMain"></span><span id="relMain">00:00:00</span></div>' +
    '<div class="vuH" aria-hidden="true"><i id="vuMain"></i></div><div class="trilho" id="trilhoMain"></div><p class="aviso" id="statusMain"></p>' +
    '<div class="erro oculto" id="avisoMic" role="alert"></div>' +
    '<label class="rot" for="selMic" style="margin-top:8px">Microfone <span id="micNome" class="oculto">' + esc(G.micNome || '') + '</span></label><select id="selMic"><option>' + esc(G.micNome || 'carregando…') + '</option></select>' +
    '<p class="aviso" style="margin:4px 0 0">Fale e veja se a barra se mexe. Se não mexer, escolha outra entrada nesta lista.</p>' +
    '<div class="botoes"><button type="button" id="btLiberar">Liberar questões</button><button type="button" class="secundario" id="btPausa">⏸ Pausar (intervalo)</button>' +
    '<button type="button" class="secundario" id="btPip">Abrir janelinha</button><button type="button" class="secundario" id="btQR">QR code para os alunos</button><button type="button" class="escuro" id="btFim">Encerrar aula</button></div></div></div>';
  atualizarChamadaTitulo();
  $('aulaTopo').querySelectorAll('[data-pres]').forEach(function(c){
    c.addEventListener('change', function(){
      var id = c.dataset.pres, v = c.checked;
      G.pres[id] = v; c.parentNode.classList.toggle('on', v); atualizarChamadaTitulo();
      api('marcarPresenca', {aulaId: G.aula.id, alunoId: id, presente: v}).then(function(){ $('msgChamada').innerHTML = ''; })
        .catch(function(e){ G.pres[id] = !v; c.checked = !v; c.parentNode.classList.toggle('on', !v); atualizarChamadaTitulo(); $('msgChamada').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
    });
  });
  $('btLiberar').addEventListener('click', function(){ abrirCompositor(sobreAoVivo()); });
  $('btPausa').addEventListener('click', pausar);
  $('btPip').addEventListener('click', abrirPip);
  preencherMics($('selMic'));
  $('selMic').addEventListener('change', function(){ trocarMicrofone(this.value); });
  $('btQR').addEventListener('click', function(){ qrAulas(G.discInfo.nome + ' · aula ' + G.aula.numero); });
  $('btFim').addEventListener('click', function(){
    var b = this;
    if(b.dataset.conf !== '1'){ b.dataset.conf = '1'; b.textContent = 'Confirmar encerramento'; setTimeout(function(){ if(b.isConnected){ b.dataset.conf = ''; b.textContent = 'Encerrar aula'; } }, 5000); return; }
    encerrarGravacao(false);
  });
  $('aulaLista').innerHTML = '';
  atualizarPainel();
}
function atualizarChamadaTitulo(){
  var n = G.alunos.filter(function(a){ return G.pres[a.id]; }).length;
  var el = $('tituloChamada'); if(el) el.textContent = 'Chamada · ' + n + ' de ' + G.alunos.length + ' presentes';
}

function trilhoHtml(){
  var est = G.estado || {blocosFeitos:0}, total = Math.max((G.aula.tempos || 2) * 5, G.ordem + (G.fase === 'gravando' ? 1 : 0));
  var h = '';
  for(var i = 0; i < total; i++){
    var c = i < est.blocosFeitos ? 'done' : i < G.ordem ? 'sent' : (i === G.ordem && G.fase === 'gravando') ? 'rec' : '';
    h += '<i class="' + c + '"></i>';
  }
  return {html: h, total: total, feitos: est.blocosFeitos || 0};
}

function atualizarPainel(){
  if(!G.aula) return;
  var s = ativoSeg(), n = G.fase === 'gravando' && !G.pausado ? nivel(G.A) : 0, t = trilhoHtml();
  var status = (G.fase === 'gravando' ? (G.pausado ? 'pausado · ' : 'gravando trecho ' + (G.ordem + 1) + ' · ') : '') + t.feitos + ' de ' + Math.max(G.ordem, t.feitos) + ' trecho(s) transcrito(s)' +
    (G.ordem > t.feitos ? ' · ' + (G.ordem - t.feitos) + ' na fila' : '') + (G.statusEnvio ? ' · ' + G.statusEnvio : '');
  // microfone mudo há mais de 20 s, ou desligado: avisa com o nome da entrada que o Chrome está usando
  var avisoMic = '';
  if(G.fase === 'gravando' && !G.pausado){
    if(n > 3 || !G.somEm) G.somEm = Date.now();
    var mudo = Math.round((Date.now() - G.somEm) / 1000);
    if(G.micCaiu) avisoMic = 'O microfone foi desconectado. Encerre e comece de novo depois de ligá-lo.';
    else if(mudo >= 20) avisoMic = 'Nenhum som no microfone há ' + mudo + ' s' + (G.micNome ? ' (entrada: ' + G.micNome + ')' : '') +
      '. Confira se o microfone está ligado e sem mudo, e qual entrada o Chrome usa: cadeado ao lado do endereço → Microfone.';
  }
  var set = function(doc, id, fn){ var el = doc && doc.getElementById(id); if(el) fn(el); };
  set(document, 'avisoMic', function(el){ el.textContent = avisoMic; el.classList.toggle('oculto', !avisoMic); });
  set(document, 'relMain', function(el){ el.textContent = hms(s); });
  set(document, 'vuMain', function(el){ el.style.width = n + '%'; el.style.background = corVuMic(n); });
  set(document, 'trilhoMain', function(el){ el.innerHTML = t.html; });
  set(document, 'statusMain', function(el){ el.textContent = status; });
  set(document, 'pontoMain', function(el){ el.classList.toggle('pausado', !!G.pausado); });
  set(document, 'btPausa', function(el){ el.textContent = G.pausado ? '▶ Continuar' : '⏸ Pausar (intervalo)'; });
  set(document, 'btPip', function(el){ el.classList.toggle('oculto', !!G.pip || !('documentPictureInPicture' in window)); });
  if(G.pip){
    var d = G.pip.document;
    set(d, 'pClk', function(el){ el.textContent = hms(s); });
    set(d, 'pVu', function(el){ el.style.height = Math.max(4, n) + '%'; el.style.background = corVuMic(n); });
    set(d, 'pUp', function(el){ el.textContent = t.feitos + '/' + t.total; el.className = 'up' + (G.ordem > t.feitos || G.statusEnvio ? ' wait' : ''); });
    set(d, 'pTxt', function(el){ el.textContent = G.discInfo.nome.split(' ')[0] + ' · aula ' + G.aula.numero + ' · ' + status; });
    set(d, 'pBlk', function(el){ el.innerHTML = t.html; });
    set(d, 'pDot', function(el){ el.className = 'dot' + (G.pausado ? ' pausado' : ''); });
    set(d, 'pPausa', function(el){ el.textContent = G.pausado ? '▶ Continuar' : '⏸ Pausar'; });
  }
}

/* ---- janelinha flutuante (Document Picture-in-Picture) ---- */
var CSS_PIP = 'body{margin:0;background:#121816;color:#EAF0ED;font:12px Consolas,"Courier New",monospace;overflow:hidden}' +
  '.b1{display:flex;align-items:center;gap:10px;padding:7px 8px 7px 12px;height:42px;box-sizing:border-box}' +
  '.dot{width:9px;height:9px;border-radius:50%;background:#FF4D40;box-shadow:0 0 0 3px rgba(255,77,64,.25);animation:p 1.4s infinite;flex:none}.dot.pausado{background:#93A39C;animation:none;box-shadow:none}' +
  '@keyframes p{50%{opacity:.3}}.clk{font-size:15px;font-variant-numeric:tabular-nums}' +
  '.vu{position:relative;width:8px;height:26px;border-radius:2px;background:#26302C;overflow:hidden;flex:none}.vu b{position:absolute;left:0;right:0;bottom:0;height:4%;background:#4FBF96}' +
  '.up{font-size:12.5px;color:#4FBF96;padding:2px 6px;border-radius:5px;background:#16221E}.up.wait{color:#E3AE55;background:#2A2414}' +
  'button{font:bold 11px Arial,sans-serif;border:none;border-radius:5px;padding:4px 8px;background:#1F2926;color:#EAF0ED;cursor:pointer}' +
  '.tog{width:24px;height:24px;padding:0;color:#93A39C;margin-left:auto}.q{background:#E3AE55;color:#1A1405}' +
  '.more{padding:0 8px 8px;border-top:1px solid #1F2926;display:none}.more.aberto{display:grid;gap:6px}.s{color:#93A39C;font-size:11px;padding-top:7px}' +
  '.blk{display:flex;gap:3px;flex-wrap:wrap}.blk i{width:14px;height:6px;border-radius:2px;background:#26302C}.blk i.done{background:#4FBF96}.blk i.sent{background:#E3AE55}.blk i.rec{background:#FF4D40}.bts{display:flex;gap:5px}';

function abrirPip(){
  if(!('documentPictureInPicture' in window) || G.pip) return;
  try{
    documentPictureInPicture.requestWindow({width: 250, height: 42}).then(function(w){
      G.pip = w;
      var st = w.document.createElement('style'); st.textContent = CSS_PIP; w.document.head.appendChild(st);
      w.document.title = 'Aula por IA';
      w.document.body.innerHTML = '<div class="b1"><span class="dot" id="pDot"></span><span class="clk" id="pClk">00:00:00</span><span class="vu"><b id="pVu"></b></span>' +
        '<span class="up" id="pUp">0/0</span><button class="tog" id="pTog" aria-expanded="false" aria-label="Mostrar controles">&#9650;</button></div>' +
        '<div class="more" id="pMore"><div class="s" id="pTxt"></div><div class="blk" id="pBlk"></div>' +
        '<div class="bts"><button id="pPausa" title="Pausar (intervalo): o intervalo não é gravado">⏸ Pausar</button><button class="q" id="pQ">Liberar questão</button><button id="pFim">Encerrar</button></div></div>';
      var d = w.document;
      d.getElementById('pTog').addEventListener('click', function(){
        var m = d.getElementById('pMore'), abrir = !m.classList.contains('aberto');
        m.classList.toggle('aberto', abrir); this.setAttribute('aria-expanded', String(abrir)); this.innerHTML = abrir ? '&#9660;' : '&#9650;';
        try{ w.resizeTo(abrir ? 290 : 250, abrir ? 125 : 42 + (w.outerHeight - w.innerHeight)); }catch(e){}
      });
      d.getElementById('pPausa').addEventListener('click', pausar);
      d.getElementById('pQ').addEventListener('click', function(){ try{ window.focus(); }catch(e){} abrirAba('aula'); abrirCompositor(sobreAoVivo()); });
      d.getElementById('pFim').addEventListener('click', function(){
        var b = this;
        if(b.dataset.conf !== '1'){ b.dataset.conf = '1'; b.textContent = 'Confirmar?'; setTimeout(function(){ b.dataset.conf = ''; b.textContent = 'Encerrar'; }, 5000); return; }
        encerrarGravacao(false);
      });
      // a janelinha fica visível: o relógio dela não é atrasado pelo navegador
      w.setInterval(tique, 250);
      w.addEventListener('pagehide', function(){ G.pip = null; atualizarPainel(); });
      atualizarPainel();
    }).catch(function(){ G.pip = null; atualizarPainel(); });
  }catch(e){ /* navegador sem suporte */ }
}
function fecharPip(){ try{ if(G.pip) G.pip.close(); }catch(e){} G.pip = null; }

function encerrarGravacao(automatico){
  if(G.encerrando || G.fase !== 'gravando') return;
  G.encerrando = true;
  new Promise(function(res){
    if(G.rec && G.rec.state !== 'inactive'){ G.rec._aoParar = res; if(G.pausado){ G.ativoDesde = Date.now(); G.pausado = false; } try{ G.rec.stop(); }catch(e){ res(); } }
    else res();
  }).then(function(){
    G.ativoAcum = ativoSeg() * 1000; G.ativoDesde = 0;
    if(G.stream) G.stream.getTracks().forEach(function(t){ t.stop(); });
    try{ if(G.A) G.A.ctx.close(); }catch(e){}
    try{ if(G.wake) G.wake.release(); }catch(e){}
    fecharPip();
    clearInterval(G.relogio);
    G.fase = 'encerrada'; G.automatico = automatico;
    desenharEncerrada();
    return enviarPendentes();
  }).then(function(){
    return api('encerrarAula', {aulaId: G.aula.id, totalBlocos: G.ordem});
  }).then(function(est){ G.estado = est; G.encerrou = true; desenharEncerrada(); pedirTranscricao(est.id, est.pendentes || []); })
    .catch(function(e){ G.statusEnvio = 'o encerramento será confirmado quando a internet voltar'; desenharEncerrada(); })
    .then(function(){
      if(G.poll) clearInterval(G.poll);
      var voltasPoll = 0;
      G.poll = setInterval(function(){
        if(G.fase !== 'encerrada' || ++voltasPoll > 60){ clearInterval(G.poll); return; }   // no máximo ~30 min esperando a ata
        if(document.hidden) return;
        enviarPendentes().then(function(){ if(!G.encerrou) return api('encerrarAula', {aulaId: G.aula.id, totalBlocos: G.ordem}).then(function(){ G.encerrou = true; }); })
          .then(atualizarEstado).catch(function(){});
        if(G.estado && G.estado.ata) clearInterval(G.poll);
      }, 30000);
    });
}

function desenharEncerrada(){
  if(abaAtual !== 'aula' && G.fase !== 'encerrada') return;
  var est = G.estado || {}, total = Math.max(G.ordem, est.blocosRecebidos || 0);
  var h = '<div class="caixa"><h2>Aula encerrada · ' + esc(G.discInfo.nome) + ' · aula ' + G.aula.numero + '</h2>' +
    (G.automatico ? '<p class="aviso">Encerrada automaticamente 20 minutos depois do fim previsto.</p>' : '') +
    '<p>Tempo gravado: <b>' + hms(ativoSeg()) + '</b> · ' + (est.blocosFeitos || 0) + ' de ' + total + ' trecho(s) transcrito(s)' + (G.statusEnvio ? ' · ' + esc(G.statusEnvio) : '') + '.</p>' +
    (est.ultimoErro && !est.ata ? '<p class="aviso">Último erro da IA — ' + esc(est.ultimoErro) + '</p>' : '');
  if(est.ata){
    h += '<h3>' + esc(est.tema) + '</h3><p style="white-space:pre-line">' + esc(est.ata) + '</p>' + (est.pendencias ? '<p class="aviso"><b>Pendências:</b> ' + esc(est.pendencias) + '</p>' : '');
  } else {
    h += '<div class="convite">A ata aparece aqui quando todos os trechos forem transcritos. O que ficar pendente é processado sozinho 3 horas depois e na varredura das 2h. Pode fechar a página: nada se perde.</div>';
  }
  h += '<p class="aviso">Recomendações só para você (possíveis erros, o que acrescentar, o que pode ter ficado confuso): use "Gerar recomendações agora" na aula, em "Histórico", ou ligue as automáticas da 1h em Configurações.</p>';
  h += '<div class="botoes"><button type="button" id="btRodada">Liberar rodada final</button><button type="button" class="secundario" id="btQREnc">QR code</button><button type="button" class="secundario" id="btAtual">Atualizar</button><button type="button" class="secundario" id="btNova">Nova aula</button></div></div>';
  $('aulaTopo').innerHTML = h;
  $('btRodada').addEventListener('click', function(){ abrirCompositor('inteira'); });
  $('btAtual').addEventListener('click', atualizarEstado);
  $('btQREnc').addEventListener('click', function(){ qrAulas(G.discInfo.nome + ' · aula ' + G.aula.numero); });
  $('btNova').addEventListener('click', function(){ G = {fase:'inicio', disc: '', tempos: 0}; abrirDarAula(); });   // as questões abertas ficam guardadas
  mostrarAreaQ();
}

/* ---- Testar a calibragem das questões da aula (na edição da disciplina) ---- */
function ligarCalibragem(d){
  var sel = $('calAula');
  api('aulasDaDisciplina', {disciplinaId: d.id}).then(function(l){
    var ok = l.filter(function(a){ return a.blocosFeitos > 0; });
    sel.innerHTML = ok.length ? ok.map(function(a){ return '<option value="' + esc(a.id) + '">Aula ' + a.numero + (a.tema ? ' · ' + esc(a.tema.slice(0, 60)) : '') + '</option>'; }).join('') : '<option value="">nenhuma aula transcrita ainda</option>';
  }).catch(function(){ sel.innerHTML = '<option value="">não deu para carregar as aulas</option>'; });
  $('calTestar').addEventListener('click', function(){
    var bt = this, res = $('calRes'); if(!sel.value) return;
    bt.disabled = true; res.innerHTML = '<p class="carregando">Gerando, simulando respostas e corrigindo… (1 a 3 minutos)</p>';
    api('testarCalibragem', {disciplinaId: d.id, aulaId: sel.value, cfg: {orientacoes: $('fOri').value, orientCorrecao: $('fOriCorr').value, rigor: (function(){ var b = document.querySelector('#fRigor [data-rig][aria-pressed="true"]'); return b ? Number(b.dataset.rig) : ''; })()}}).then(function(r){
      bt.disabled = false;
      var dg = r.diagnostico || {}, cor = function(n){ return n === null ? '' : n >= 80 ? '#1a7a3c' : n >= 50 ? '#b07d00' : '#c62828'; };
      var h = '<div class="' + (dg.coerente ? 'ok' : dg.coerente === false ? 'erro' : 'convite') + '" style="margin-top:10px"><b>' + (dg.coerente ? '✓ Régua coerente' : dg.coerente === false ? '⚠ Precisa de ajuste' : 'Diagnóstico') + '</b> · ' + esc(r.aula) + ' · rigor ' + esc(r.rigor) + '<br>' + esc(dg.resumo || '') +
        ((dg.problemas || []).length ? '<ul style="margin:6px 0 0 18px">' + dg.problemas.map(function(p){ return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' : '') + '</div>';
      h += '<details style="margin-top:8px"><summary class="link">Questões geradas no teste (' + r.questoes.length + ')</summary>' + r.questoes.map(function(q, i){
        return '<p style="margin:6px 0;font-size:14px"><b>' + (i + 1) + ') ' + (q.tipo === 'aberta' ? 'Aberta' : 'Fechada') + ':</b> ' + esc(q.enunciado) +
          (q.tipo === 'fechada' ? '<br>' + q.alternativas.map(function(a, k){ return (k === q.correta ? '✓ ' : '· ') + esc(a); }).join('<br>') : '<br><span class="aviso">esperado: ' + esc(q.esperado) + '</span>') + '</p>';
      }).join('') + '</details>';
      h += r.correcoes.map(function(q){
        return '<div class="detalhe" style="margin-top:8px"><p style="margin:0 0 6px;font-size:14px"><b>' + esc(q.enunciado) + '</b></p><div class="tabelaBox"><table><thead><tr><th>Resposta simulada</th><th>Nota</th><th>Comentário que o aluno receberia</th></tr></thead><tbody>' +
          q.respostas.map(function(x){ return '<tr><td style="font-size:13px"><b>' + esc(x.tipo) + '</b><br>' + esc(x.resposta) + '</td><td><b style="color:' + cor(x.nota) + '">' + (x.nota === null ? '—' : x.nota) + '</b></td><td style="font-size:13px">' + esc(x.comentario) + '</td></tr>'; }).join('') +
          '</tbody></table></div></div>';
      }).join('');
      if(dg.sugestao_geracao || dg.sugestao_correcao) h += '<div class="convite" style="margin-top:8px"><b>Redação sugerida</b>' +
        (dg.sugestao_geracao ? '<p style="margin:6px 0 2px"><b>Para gerar:</b> ' + esc(dg.sugestao_geracao) + '</p><button type="button" class="secundario mini" data-calusar="fOri">usar no campo de gerar</button>' : '') +
        (dg.sugestao_correcao ? '<p style="margin:8px 0 2px"><b>Para corrigir:</b> ' + esc(dg.sugestao_correcao) + '</p><button type="button" class="secundario mini" data-calusar="fOriCorr">usar no campo de corrigir</button>' : '') +
        '<p class="aviso" style="margin:6px 0 0">Usar só preenche o campo. Teste de novo e, se gostar, clique em Salvar a disciplina.</p></div>';
      res.innerHTML = h;
      res.querySelectorAll('[data-calusar]').forEach(function(b){ b.addEventListener('click', function(){
        $(b.dataset.calusar).value = b.dataset.calusar === 'fOri' ? dg.sugestao_geracao : dg.sugestao_correcao;
        b.textContent = '✓ colocado no campo (falta salvar)';
      }); });
    }).catch(function(e){ bt.disabled = false; res.innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
  });
}

/* ---- teste de 30 segundos ---- */
function testarGravacao(){
  var cx = $('caixaTeste'), stream, A, rec, partes = [], t0, timer;
  cx.innerHTML = '<div class="convite" style="margin-top:14px"><p class="carregando">Ligando o microfone…</p></div>';
  pedirMicrofone().then(function(s){
    stream = s; A = criarAnalisador(s);
    var mime = escolherMime(), opc = {audioBitsPerSecond: 24000}; if(mime) opc.mimeType = mime;
    rec = new MediaRecorder(s, opc);
    rec.ondataavailable = function(e){ if(e.data.size) partes.push(e.data); };
    rec.onstop = function(){
      clearInterval(timer); s.getTracks().forEach(function(t){ t.stop(); }); try{ A.ctx.close(); }catch(e){}
      cx.innerHTML = '<div class="convite" style="margin-top:14px"><p class="carregando">Transcrevendo com a IA… (uns 20 segundos)</p></div>';
      var blob = new Blob(partes, {type: rec.mimeType || mime});
      blobBase64(blob).then(function(b64){ return api('testarTranscricao', {mime: blob.type, dados: b64}); }).then(function(r){
        cx.innerHTML = '<div class="ok" style="margin-top:14px"><b>Funcionou.</b> A IA entendeu:<p style="margin:8px 0 0;color:var(--navy)">' + esc(r.transcricao || '(nenhuma fala reconhecida)') + '</p></div>';
      }).catch(function(e){ cx.innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
    };
    rec.start(); t0 = Date.now();
    cx.innerHTML = '<div class="convite" style="margin-top:14px"><p>Fale normalmente, como em aula. Faltam <b id="tRest">30</b> s.</p><div class="vuH"><i id="tVu"></i></div>' +
      '<label class="rot" for="tMic" style="margin-top:8px">Microfone</label><select id="tMic"></select>' +
      '<p class="aviso" style="margin:4px 0 8px">Se a barra não se mexer quando você fala, escolha outra entrada: o teste recomeça com ela.</p>' +
      '<button type="button" class="mini" id="tParar">Parar agora</button></div>';
    var selT = $('tMic'), G0 = G.stream; G.stream = s; preencherMics(selT); G.stream = G0;
    selT.addEventListener('change', function(){
      try{ localStorage.setItem('aulas_mic', this.value); }catch(e){}
      rec.onstop = null; clearInterval(timer); try{ rec.stop(); }catch(e){}
      s.getTracks().forEach(function(t){ t.stop(); }); try{ A.ctx.close(); }catch(e){}
      testarGravacao();
    });
    $('tParar').addEventListener('click', function(){ if(rec.state !== 'inactive') rec.stop(); });
    timer = setInterval(function(){
      var r = 30 - Math.floor((Date.now() - t0) / 1000), n = nivel(A);
      var v = $('tVu'); if(v){ v.style.width = n + '%'; v.style.background = corVuMic(n); }
      var e = $('tRest'); if(e) e.textContent = Math.max(0, r);
      if(r <= 0 && rec.state !== 'inactive') rec.stop();
    }, 150);
  }).catch(function(e){ cx.innerHTML = '<div class="erro">' + esc(e && e.name === 'NotAllowedError' ? 'O microfone foi bloqueado. Libere no cadeado ao lado do endereço.' : e.message) + '</div>'; });
}

/* ================= QUESTÕES ================= */
var Q = {aula:null, cfg:null, propostas:[], poll:null};

// liberar durante a gravação: em aula de 3 ou 4 tempos (várias rodadas), o padrão é "desde a última liberação"
function sobreAoVivo(){ return ((G.aula && G.aula.tempos) || 2) >= 3 ? 'rodada' : 'recente'; }
function abrirCompositor(sobre){
  var a = Q.aula || G.aula;
  if(!a){ return; }
  Q.aula = a;
  if(Q.poll){ clearInterval(Q.poll); Q.poll = null; }
  var d = discPorId(a.disciplinaId) || {qtd_fechadas:2, qtd_abertas:1, prazo_padrao:60, peso_fechadas:50};
  Q.cfg = {fechadas: d.qtd_fechadas, abertas: d.qtd_abertas, prazo: sobre === 'recente' || sobre === 'rodada' ? Math.min(10, d.prazo_padrao) : d.prazo_padrao, peso: d.peso_fechadas, sobre: sobre, orientacao: '',
    tempoF: d.tempo_resposta === undefined ? 5 : Number(d.tempo_resposta) || 0,
    tempoA: d.tempo_aberta === undefined ? 10 : Number(d.tempo_aberta) || 0,
    revF: Math.min(d.rev_fechadas || 0, d.qtd_fechadas), revA: Math.min(d.rev_abertas || 0, d.qtd_abertas), rigor: d.rigor || 3};
  Q.sug = null; Q.sugChave = ''; Q.revSel = [];
  desenharCompositor();
  $('areaQ').scrollIntoView({behavior:'smooth', block:'start'});
  vigiarTrechos();
}

/* Aviso "X trechos prontos, Y sendo transcritos": atualiza sozinho a cada 10 s enquanto
   a tela de liberar questões estiver aberta e faltar algum trecho. Só lê a situação
   (não chama a IA): não gasta cota do Gemini. */
function avisoTrechos(est){
  if(!est) return '';
  var recebidos = Math.max(est.blocosRecebidos || 0, G.aula && G.aula.id === est.id ? (G.ordem || 0) : 0);
  var falta = recebidos - (est.blocosFeitos || 0);
  var noServ = (est.blocos || []).filter(function(b){ return b.status !== 'feito'; }).length;
  var bt = !noServ ? '' : Q.forcando === est.id ? '<div style="margin-top:6px"><button type="button" class="mini" disabled>Transcrevendo… (1 a 2 minutos)</button></div>'
    : '<div style="margin-top:6px"><button type="button" class="mini" data-trforcar="' + esc(est.id) + '">Transcrever agora</button> <span class="aviso">use se algum trecho parecer travado</span></div>';
  return falta > 0 ? '<div class="convite" style="margin-top:8px"><b>' + est.blocosFeitos + ' trecho(s) prontos, ' + falta + ' ainda sendo transcrito(s).</b> Cada um leva por volta de 1 minuto; este aviso se atualiza sozinho. Se gerar agora, as questões usam só os prontos.' + bt + '</div>'
    : (est.blocosFeitos ? '<div class="ok" style="margin-top:8px">Todos os ' + est.blocosFeitos + ' trechos estão transcritos.</div>' : '');
}
// botão "Transcrever agora" do aviso: pede de novo, na hora, os trechos que já chegaram e não ficaram prontos
document.addEventListener('click', function(ev){
  var b = ev.target.closest && ev.target.closest('[data-trforcar]'); if(!b) return;
  var aulaId = b.dataset.trforcar, est = Q.estadoTrechos && Q.estadoTrechos.id === aulaId ? Q.estadoTrechos : G.estado;
  var falta = ((est && est.blocos) || []).filter(function(x){ return x.status !== 'feito'; }).map(function(x){ return x.ordem; });
  if(!falta.length) return;
  Q.forcando = aulaId; b.disabled = true; b.textContent = 'Transcrevendo… (1 a 2 minutos)';
  var fila = falta.slice(), ativos = 0;
  var atualizar = function(){ return api('estadoAula', {aulaId: aulaId}).then(function(e2){ Q.estadoTrechos = e2; if(G.aula && e2.id === G.aula.id) G.estado = e2; var alvo = $('avisoTrechos'); if(alvo) alvo.innerHTML = avisoTrechos(e2); }).catch(function(){}); };
  var proximo = function(){
    if(!fila.length){ if(!ativos){ Q.forcando = null; atualizar(); } return; }
    var o = fila.shift(); ativos++;
    api('transcreverBloco', {aulaId: aulaId, ordem: o, forcar: true}).catch(function(){}).then(function(){ ativos--; proximo(); });
  };
  var nIni = Math.min(3, fila.length); for(var i = 0; i < nIni; i++) proximo();
});
function vigiarTrechos(){
  if(Q.vigia) clearInterval(Q.vigia);
  Q.vigia = setInterval(function(){
    var el = $('avisoTrechos');
    if(!el || !Q.aula){ clearInterval(Q.vigia); Q.vigia = null; return; }
    if(document.hidden) return;
    api('estadoAula', {aulaId: Q.aula.id}).then(function(est){
      if(G.aula && est.id === G.aula.id) G.estado = est;
      Q.estadoTrechos = est;
      var alvo = $('avisoTrechos'); if(alvo) alvo.innerHTML = avisoTrechos(est);
      var falta = Math.max(est.blocosRecebidos || 0, G.aula && G.aula.id === est.id ? (G.ordem || 0) : 0) - (est.blocosFeitos || 0);
      if(falta <= 0 && G.fase !== 'gravando'){ clearInterval(Q.vigia); Q.vigia = null; }
    }).catch(function(){});
  }, 10000);
}

function textoPrazo(min){
  if(min < 60) return min + ' min';
  var h = Math.floor(min / 60), m = min % 60;
  return h + ' h' + (m ? ' ' + m + ' min' : '');
}
function desenharCompositor(){
  var c = Q.cfg, a = Q.aula, n = c.fechadas + c.abertas;
  var linha = function(rot, k, val, passo){ return '<div class="linha"><span>' + rot + '</span><span class="stepper"><button type="button" data-k="' + k + '" data-v="-' + passo + '" aria-label="Menos">−</button><span>' + val + '</span><button type="button" data-k="' + k + '" data-v="' + passo + '" aria-label="Mais">+</button></span></div>'; };
  $('areaQ').innerHTML = '<div class="caixa"><h2>Liberar questões · aula ' + a.numero + '</h2>' +
    linha('Fechadas (múltipla escolha)', 'fechadas', c.fechadas, 1) + linha('Abertas (corrigidas pela IA)', 'abertas', c.abertas, 1) +
    linha('Prazo para abrir as questões', 'prazo', textoPrazo(c.prazo), 5) +
    '<div class="linha" style="border-top:0;padding-top:0"><span class="aviso">atalhos do prazo</span><span class="chips">' + [[30, '30 min'], [60, '1 h'], [120, '2 h'], [360, '6 h'], [720, '12 h'], [1440, '24 h']].map(function(o){ return '<button type="button" class="chip" data-prazoja="' + o[0] + '" aria-pressed="' + (c.prazo === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</span></div>' +
    linha('Tempo para responder cada fechada', 'tempoF', c.tempoF ? c.tempoF + ' min' : 'sem limite', 1) +
    linha('Tempo para responder cada aberta', 'tempoA', c.tempoA ? c.tempoA + ' min' : 'sem limite', 1) +
    linha('Peso fechadas / abertas', 'peso', c.peso + ' / ' + (100 - c.peso), 10) +
    linha('Dessas fechadas, de revisão', 'revF', c.revF, 1) + linha('Dessas abertas, de revisão', 'revA', c.revA, 1) +
    '<div id="qRevisao">' + htmlRevisao() + '</div>' +
    '<div class="linha"><span>Correção das abertas ' + ajuda('Rigor só desta liberação. Fica gravado nas questões: mudar depois não muda notas já dadas.') + '</span><span class="rigorBarra">' +
      [1, 2, 3, 4, 5].map(function(n){ return '<button type="button" data-qrig="' + n + '" aria-pressed="' + (c.rigor === n) + '">' + RIGOR_NOMES[n] + '</button>'; }).join('') + '</span></div>' +
    '<div class="linha"><span>Sobre</span><span class="chips"><button type="button" class="chip" data-sobre="recente" aria-pressed="' + (c.sobre === 'recente') + '">últimos 20 min</button>' +
    '<button type="button" class="chip" data-sobre="rodada" aria-pressed="' + (c.sobre === 'rodada') + '" title="o que foi dito depois das questões liberadas por último (sem rodada antes: a aula inteira)">desde a última liberação</button>' +
    '<button type="button" class="chip" data-sobre="inteira" aria-pressed="' + (c.sobre === 'inteira') + '">aula inteira</button></span></div>' +
    (n === 1 ? '<div class="convite" style="margin-top:10px">Esta liberação terá <b>1 questão</b>. Se for a única da aula, ela vale a nota inteira da aula.</div>' : '') +
    (n === 0 ? '<div class="erro">Escolha pelo menos uma questão.</div>' : '') +
    '<label class="rot" for="qOri" style="margin-top:12px">Orientação (opcional)</label><input type="text" id="qOri" placeholder="ex.: foque no exemplo do doce de leite; nível intermediário" value="' + esc(c.orientacao) + '">' +
    '<p class="aviso" style="margin-top:6px">As questões usam o que já foi transcrito. O trecho que está sendo gravado agora entra quando fechar o bloco de 10 minutos.</p>' +
    '<div id="avisoTrechos">' + avisoTrechos(G.estado && G.aula && G.estado.id === a.id ? G.estado : (Q.estadoTrechos && Q.estadoTrechos.id === a.id ? Q.estadoTrechos : null)) + '</div>' +
    '<div class="botoes"><button type="button" id="qGerar"' + (n ? '' : ' disabled') + '>Gerar questões para revisar</button><button type="button" class="secundario" id="qCanc">Cancelar</button></div><div id="qMsg"></div></div>';
  var box = $('areaQ');
  box.querySelectorAll('[data-k]').forEach(function(b){ b.addEventListener('click', function(){
    var k = b.dataset.k, lim = {fechadas:[0, 10], abertas:[0, 5], prazo:[5, 1440], tempoF:[0, 60], tempoA:[0, 60], peso:[0, 100], revF:[0, c.fechadas], revA:[0, c.abertas]}[k];
    var passo = Number(b.dataset.v);
    if(k === 'prazo'){   // até 24 h: o passo cresce com o prazo (5 min, 15 min, 30 min, 1 h)
      var sobe = passo > 0, base = sobe ? c.prazo : c.prazo - 1;
      var p = base < 60 ? 5 : base < 180 ? 15 : base < 480 ? 30 : 60;
      passo = sobe ? p : -p;
    }
    c.orientacao = $('qOri').value; c[k] = Math.max(lim[0], Math.min(lim[1], c[k] + passo));
    c.revF = Math.min(c.revF, c.fechadas); c.revA = Math.min(c.revA, c.abertas); desenharCompositor();
  }); });
  box.querySelectorAll('[data-prazoja]').forEach(function(b){ b.addEventListener('click', function(){ c.orientacao = $('qOri').value; c.prazo = Number(b.dataset.prazoja); desenharCompositor(); }); });
  box.querySelectorAll('[data-qrig]').forEach(function(b){ b.addEventListener('click', function(){ c.orientacao = $('qOri').value; c.rigor = Number(b.dataset.qrig); desenharCompositor(); }); });
  ligarRevisao(); buscarSugestaoRevisao();
  box.querySelectorAll('[data-sobre]').forEach(function(b){ b.addEventListener('click', function(){ c.orientacao = $('qOri').value; c.sobre = b.dataset.sobre; desenharCompositor(); }); });
  $('qCanc').addEventListener('click', function(){ box.innerHTML = ''; });
  $('qGerar').addEventListener('click', function(){
    c.orientacao = $('qOri').value; this.disabled = true;
    $('qMsg').innerHTML = '<p class="carregando">Gerando questões… (uns 20 a 40 segundos)</p>';
    c.revisao = c.revF + c.revA ? Q.revSel.filter(function(x){ return x.id; }) : [];
    if(c.revF + c.revA && c.revisao.length < c.revF + c.revA){ this.disabled = false; $('qMsg').innerHTML = '<div class="erro">Escolha o tema de cada questão de revisão (ou diminua a quantidade de revisão).</div>'; return; }
    api('gerarQuestoes', {aulaId: a.id, cfg: c}).then(function(r){
      Q.propostas = r.questoes.map(function(q){ q.ok = false; return q; }); Q.avisos = r.avisos || [];
      desenharRevisao(); conferirPropostas(a.id);
    }).catch(function(e){ if(!$('qGerar')) return; $('qGerar').disabled = false; $('qMsg').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });   // cancelou no meio: a caixa já saiu
  });
}

/* revisão de aulas anteriores na tela de liberar */
function htmlRevisao(){
  var c = Q.cfg; if(!c || !(c.revF + c.revA)) return '';
  if(!Q.sug) return '<div class="convite" style="margin-top:8px"><p class="carregando" style="margin:0">Escolhendo temas de revisão…</p></div>';
  if(Q.sug.erro) return '<div class="erro">' + esc(Q.sug.erro) + '</div>';
  var opcoes = function(sel){ return '<option value="">escolha um tema…</option>' + Q.sug.todos.map(function(t){ return '<option value="' + esc(t.id) + '"' + (t.id === sel ? ' selected' : '') + '>' + esc(t.nome) + ' (aula ' + t.aulas.join(', ') + ')</option>'; }).join(''); };
  if(!Q.sug.todos.length) return '<div class="convite" style="margin-top:8px">Ainda não há temas de aulas anteriores para revisão (eles saem das atas, e nenhum pode estar como "não cobrar"). As questões serão todas da aula de hoje se você zerar a revisão.</div>';
  return '<div class="convite" style="margin-top:8px"><b>Questões de revisão</b> ' + ajuda('Sugestão automática: soma importância (⭐), dificuldade da turma no tema e tempo sem aparecer. A questão será nova, sobre o tema, usando a ata das aulas em que ele foi dado. Troque o tema se quiser.') +
    (Q.sug.pendentes ? '<br><span class="aviso">' + Q.sug.pendentes + ' aula(s) anterior(es) ainda sem temas (são catalogadas às 2h). </span><button type="button" class="link" id="btCatalogarJa" style="font-size:12.5px">catalogar agora (uns 20 s)</button>' : '') +
    Q.revSel.map(function(s, i){
      var info = Q.sug.todos.filter(function(t){ return t.id === s.id; })[0];
      return '<div style="margin-top:8px"><span class="tag t-azul">' + (s.tipo === 'fechada' ? 'Fechada' : 'Aberta') + ' de revisão</span> <select data-revsel="' + i + '" style="max-width:360px">' + opcoes(s.id) + '</select>' +
        (info ? '<br><span class="aviso">' + esc(info.motivo) + '</span>' : '') + '</div>';
    }).join('') + '</div>';
}
function ligarRevisao(){
  var bc = $('btCatalogarJa');
  if(bc) bc.addEventListener('click', function(){
    bc.disabled = true; bc.textContent = 'catalogando…';
    api('identificarTemas', {disciplinaId: Q.sug.disciplinaId}).then(function(){ Q.sugChave = ''; Q.sug = null; $('qRevisao').innerHTML = htmlRevisao(); buscarSugestaoRevisao(); })
      .catch(function(e){ bc.disabled = false; bc.textContent = 'catalogar agora'; erroGeral(e.message); });
  });
  document.querySelectorAll('[data-revsel]').forEach(function(s){ s.addEventListener('change', function(){
    Q.revSel[Number(s.dataset.revsel)].id = s.value; $('qRevisao').innerHTML = htmlRevisao(); ligarRevisao();
  }); });
}
function buscarSugestaoRevisao(){
  var c = Q.cfg; if(!c || !(c.revF + c.revA)) return;
  var chave = c.revF + '|' + c.revA;
  if(Q.sugChave === chave && Q.sug) return;
  Q.sugChave = chave;
  if(!Q.sug || Q.sug.erro) Q.sug = null;
  api('sugerirRevisao', {aulaId: Q.aula.id, fechadas: c.revF, abertas: c.revA}).then(function(r){
    if(Q.sugChave !== chave) return;
    Q.sug = r;
    var antigos = Q.revSel || [];
    var novo = r.fechadas.map(function(t){ return {id: t.id, tipo: 'fechada'}; }).concat(r.abertas.map(function(t){ return {id: t.id, tipo: 'aberta'}; }));
    // completa até a quantidade pedida (tema em branco = o professor escolhe)
    while(novo.filter(function(x){ return x.tipo === 'fechada'; }).length < c.revF) novo.push({id: '', tipo: 'fechada'});
    while(novo.filter(function(x){ return x.tipo === 'aberta'; }).length < c.revA) novo.push({id: '', tipo: 'aberta'});
    novo.sort(function(a, b){ return a.tipo === b.tipo ? 0 : a.tipo === 'fechada' ? -1 : 1; });
    // mantém o que o professor já tinha trocado
    novo.forEach(function(x, i){ var v = antigos.filter(function(y){ return y.tipo === x.tipo; })[novo.filter(function(z, j){ return j < i && z.tipo === x.tipo; }).length]; if(v && v.id) x.id = v.id; });
    Q.revSel = novo;
    var box = $('qRevisao'); if(box){ box.innerHTML = htmlRevisao(); ligarRevisao(); }
  }).catch(function(e){ Q.sug = {erro: e.message, todos: []}; var box = $('qRevisao'); if(box) box.innerHTML = htmlRevisao(); });
}

// conferência em segundo plano: o professor já pode revisar; questão com erro técnico ganha um aviso
// com a opção de trocar pela corrigida (nunca troca sozinha)
function conferirPropostas(aulaId){
  Q.conferindo = true; desenharRevisao();
  api('conferirQuestoes', {aulaId: aulaId, ids: Q.propostas.map(function(q){ return q.id; })}).then(function(r){
    var trocas = [];
    r.itens.forEach(function(it){
      var i = -1; Q.propostas.forEach(function(q, k){ if(q.id === it.id) i = k; });
      if(i < 0) return;
      var q = Q.propostas[i];
      if(it.ok){ q.conf = {ok: true}; return; }
      q.conf = {ok: false, problema: it.problema, sub: it.substituta || null};
      // não troca sozinha: só avisa e oferece a corrigida
    });
    var cadeia = Promise.resolve();
    trocas.forEach(function(i){ cadeia = cadeia.then(function(){ return usarSubstituta(i, true); }); });
    return cadeia;
  }).catch(function(){ /* a conferência é um extra: se falhar, segue como antes */ })
    .then(function(){ Q.conferindo = false; if(Q.propostas && !Q.propostas.some(function(q){ return q.editando; })) desenharRevisao(); });   // editando: o aviso aparece ao salvar/cancelar (não apaga o que ele digitou)
}
function usarSubstituta(i, sozinha){
  var q = Q.propostas[i], s = q.conf && q.conf.sub;
  if(!s) return Promise.resolve();
  return api('editarQuestao', {questaoId: q.id, campos: {enunciado: s.enunciado, alternativas: s.alternativas, gabarito: s.gabarito, explicacoes: s.explicacoes}}).then(function(nq){
    nq.ok = false; nq.conf = {ok: false, trocada: true, problema: q.conf.problema, sozinha: sozinha}; Q.propostas[i] = nq;
  });
}
function desenharRevisao(){
  var nOk = Q.propostas.filter(function(q){ return q.ok; }).length;
  var h = '<div class="caixa"><h2>Revisar antes de liberar</h2>' + (Q.conferindo ? '<p class="carregando" style="margin:0 0 10px">Conferindo pergunta e gabarito com o conhecimento técnico atual… pode ir revisando.</p>' : '');
  // pontos da aula que a IA achou imprecisos: não viraram questão; o professor decide se corrige com a turma
  if((Q.avisos || []).length) h += '<div class="convite" style="margin:0 0 12px"><b>⚠️ Pontos da aula que a IA não usou nas questões</b> <span class="aviso">(pareceram imprecisos, desatualizados ou erro de transcrição; confira e, se for o caso, comente com a turma)</span>' +
    Q.avisos.map(function(a){ return '<p style="margin:8px 0 0;font-size:14px"><b>Na aula:</b> ' + esc(a.dito) + '<br><b>O correto:</b> ' + esc(a.correto) + '</p>'; }).join('') + '</div>';
  Q.propostas.forEach(function(q, i){
    h += '<div class="questaoRev' + (q.ok ? ' aprovada' : '') + '" data-i="' + i + '"><span class="tag t-azul">' + (q.tipo === 'fechada' ? 'Fechada' : 'Aberta') + ' ' + (i + 1) + '</span> ' +
      (q.revisao ? '<span class="tag t-warn">revisão' + (q.temaNome ? ': ' + esc(q.temaNome) : '') + '</span> ' : '') + (q.ok ? '<span class="tag t-ok">aprovada</span>' : '') + (q.conf && q.conf.ok ? ' <span class="tag t-ok">✓ conferida</span>' : '');
    if(q.conf && !q.conf.ok) h += q.conf.trocada
      ? '<div class="convite" style="margin:8px 0 0;font-size:14px">🔁 <b>Trocada pela conferência' + (q.conf.sozinha ? '' : ' (a seu pedido)') + ':</b> a versão anterior tinha um problema: ' + esc(q.conf.problema) + '</div>'
      : '<div class="erro" style="margin:8px 0 0;font-size:14px">⚠️ <b>A conferência apontou:</b> ' + esc(q.conf.problema) + (q.conf.sub ? ' <button type="button" class="secundario mini" data-acao="substituta">Trocar pela questão corrigida</button>' : '') + '</div>';
    if(q.editando){
      h += '<label class="rot" style="margin-top:10px">Enunciado</label><textarea data-e="enun">' + esc(q.enunciado) + '</textarea>';
      if(q.tipo === 'fechada'){
        h += '<label class="rot" style="margin-top:10px">Alternativas (marque a correta)</label>' + q.alternativas.map(function(a, k){
          return '<div style="display:flex;gap:8px;align-items:center;margin-bottom:6px"><input type="radio" name="gab' + i + '" value="' + k + '"' + (k === q.gabarito ? ' checked' : '') + ' aria-label="Correta"><input type="text" data-alt="' + k + '" value="' + esc(a) + '"></div>';
        }).join('');
      } else h += '<label class="rot" style="margin-top:10px">O que a resposta deve conter</label><textarea data-e="esp">' + esc(q.gabarito) + '</textarea>';
      h += '<div class="botoes"><button type="button" class="mini" data-acao="salvar">Salvar</button><button type="button" class="secundario mini" data-acao="cancelarEd">Cancelar</button></div>';
    } else {
      h += '<p style="margin:8px 0 0;font-weight:bold">' + esc(q.enunciado) + '</p>';
      h += q.tipo === 'fechada' ? '<ol class="alts" type="A">' + q.alternativas.map(function(a, k){ return '<li' + (k === q.gabarito ? ' class="certa"' : '') + '>' + esc(a) + (k === q.gabarito ? ' ✓' : '') +
          (q.explicacoes && q.explicacoes[k] ? '<span class="expl">' + esc(q.explicacoes[k]) + '</span>' : '') + '</li>'; }).join('') + '</ol>'
        : '<p class="aviso" style="margin:6px 0 0"><b>Resposta esperada:</b> ' + esc(q.gabarito) + '</p>';
      h += '<div class="botoes"><button type="button" class="mini" data-acao="ok">' + (q.ok ? 'Desmarcar' : '✓ Aprovar') + '</button><button type="button" class="secundario mini" data-acao="editar">Editar</button><button type="button" class="secundario mini" data-acao="refazer">Refazer</button></div>';
    }
    h += '<div data-msg></div></div>';
  });
  h += '<label class="rot" for="qRef">Orientação para refazer</label><input type="text" id="qRef" placeholder="ex.: mais difícil; sem cálculo; pergunte sobre o exemplo do queijo">' +
    '<div class="botoes"><button type="button" class="secundario" id="qRefTodas">Refazer todas</button><button type="button" id="qLib"' + (nOk ? '' : ' disabled') + '>Liberar ' + nOk + (nOk === 1 ? ' questão' : ' questões') + ' · ' + 'abrir em até ' + textoPrazo(Q.cfg.prazo) + '</button>' +
    '<button type="button" class="secundario" id="qVoltar">Voltar</button></div><div id="qMsg"></div></div>';
  var box = $('areaQ'); box.innerHTML = h;
  box.querySelectorAll('[data-i]').forEach(function(card){
    var i = Number(card.dataset.i), q = Q.propostas[i], msg = card.querySelector('[data-msg]');
    card.querySelectorAll('[data-acao]').forEach(function(b){ b.addEventListener('click', function(){
      var ac = b.dataset.acao;
      if(ac === 'ok'){ q.ok = !q.ok; desenharRevisao(); }
      else if(ac === 'substituta'){ b.disabled = true; usarSubstituta(i, false).then(desenharRevisao).catch(function(e){ b.disabled = false; msg.innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; }); }
      else if(ac === 'editar'){ q.editando = true; desenharRevisao(); }
      else if(ac === 'cancelarEd'){ q.editando = false; desenharRevisao(); }
      else if(ac === 'salvar'){
        var campos = {enunciado: card.querySelector('[data-e="enun"]').value};
        if(q.tipo === 'fechada'){
          campos.alternativas = Array.prototype.map.call(card.querySelectorAll('[data-alt]'), function(x){ return x.value; });
          var r = card.querySelector('input[type=radio]:checked'); campos.gabarito = r ? Number(r.value) : 0;
        } else campos.gabarito = card.querySelector('[data-e="esp"]').value;
        b.disabled = true;
        api('editarQuestao', {questaoId: q.id, campos: campos}).then(function(nq){ nq.ok = true; Q.propostas[i] = nq; desenharRevisao(); })
          .catch(function(e){ b.disabled = false; msg.innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
      } else if(ac === 'refazer'){
        b.disabled = true; msg.innerHTML = '<p class="carregando">Refazendo…</p>';
        api('refazerQuestao', {questaoId: q.id, orientacao: $('qRef').value}).then(function(nq){ nq.ok = false; Q.propostas[i] = nq; desenharRevisao(); })
          .catch(function(e){ b.disabled = false; msg.innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
      }
    }); });
  });
  $('qVoltar').addEventListener('click', desenharCompositor);
  $('qRefTodas').addEventListener('click', function(){
    var b = this, ori = $('qRef').value; b.disabled = true; $('qMsg').innerHTML = '<p class="carregando">Refazendo todas…</p>';
    var cadeia = Promise.resolve();
    Q.propostas.forEach(function(q, i){ cadeia = cadeia.then(function(){ return api('refazerQuestao', {questaoId: q.id, orientacao: ori}).then(function(nq){ nq.ok = false; Q.propostas[i] = nq; }); }); });
    cadeia.then(desenharRevisao).catch(function(e){ desenharRevisao(); $('qMsg').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
  });
  $('qLib').addEventListener('click', function(){
    var b = this; b.disabled = true;
    var ids = Q.propostas.filter(function(q){ return q.ok; }).map(function(q){ return q.id; });
    // tempo por tipo: fechadas e abertas têm cada uma o seu
    var tempos = {}; Q.propostas.forEach(function(q){ if(q.ok) tempos[q.id] = q.tipo === 'fechada' ? Q.cfg.tempoF : Q.cfg.tempoA; });
    api('liberarQuestoes', {aulaId: Q.aula.id, ids: ids, prazo: Q.cfg.prazo, peso: Q.cfg.peso, tempos: tempos, rigor: Q.cfg.rigor}).then(function(){ abrirAcompanhamento(); })
      .catch(function(e){ b.disabled = false; $('qMsg').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
  });
}

function abrirAcompanhamento(){
  if(Q.poll) clearInterval(Q.poll);
  carregarAcompanhamento();
  Q.poll = setInterval(function(){ if(abaAtual === 'aula' && $('acomp')){ if(!document.hidden) carregarAcompanhamento(); } else { clearInterval(Q.poll); Q.poll = null; } }, 15000);
}

function filaCorrecao(abertas){
  if(Q.corrigindo) return;
  var parada = abertas.filter(function(x){ return x.status !== 'corrigida' && x.idade > 90; }).sort(function(a, b){ return b.idade - a.idade; })[0];
  if(!parada) return;
  Q.corrigindo = true;
  api('corrigirPendente', {questaoId: parada.questaoId, alunoId: parada.alunoId})
    .then(function(){ Q.corrigindo = false; }, function(){ Q.corrigindo = false; });
}
function carregarAcompanhamento(){
  api('acompanhar', {aulaId: Q.aula.id}).then(function(r){
    filaCorrecao(r.abertas || []);
    var desvio = r.agora - Date.now(), fim = Math.max.apply(null, [0].concat(r.questoes.map(function(q){ return q.fechaEm; })));
    var total = r.questoes.length, aberto = fim > r.agora;
    var h = '<div class="caixa" id="acomp"><h2>Questões liberadas · aula ' + Q.aula.numero + '</h2>' +
      '<div style="display:flex;gap:28px;flex-wrap:wrap;align-items:baseline"><div><span class="aviso">' + (aberto ? 'Fecha em' : 'Situação') + '</span><div class="grande" style="color:#c62828">' +
      (aberto ? '<span data-fim="' + fim + '" data-desvio="' + desvio + '">' + mmss(fim - r.agora) + '</span>' : 'fechadas') + '</div></div>' +
      '<div><span class="aviso">Questões</span><div class="grande">' + total + '</div></div></div>';
    h += '<h4>Questões liberadas</h4>' + (r.questoes.length ? r.questoes.map(function(q, i){
      return '<div class="linha"><span><span class="tag t-azul">' + (q.tipo === 'fechada' ? 'Fechada' : 'Aberta') + '</span> ' + (q.tempoResp ? '<span class="tag t-warn">⏱ ' + q.tempoResp + ' min</span> ' : '') + esc(q.enunciado) + '</span>' +
        '<button type="button" class="secundario mini" data-excluirq="' + esc(q.id) + '">Excluir</button></div>';
    }).join('') + '<p class="aviso" style="margin-top:6px">Excluir tira a questão da nota da aula; as notas dos alunos são recalculadas.</p>' : '<p class="aviso">Nenhuma questão liberada.</p>');
    // chamada editável: marque/desmarque a qualquer momento (também depois da aula)
    var nPres = r.alunos.filter(function(a){ return a.presente !== false; }).length;
    h += '<h4>Chamada · ' + nPres + ' de ' + r.alunos.length + ' presentes</h4>' + (r.alunos.length ? '<div class="chamada">' + r.alunos.map(function(a){
      var presente = a.presente !== false, ok = a.respondidas >= total;
      return '<label class="' + (presente ? 'on' : '') + '"><input type="checkbox" data-presaula="' + esc(a.id) + '"' + (presente ? ' checked' : '') + '><span style="flex:1">' + esc(a.nome) + '</span>' +
        (!presente ? '<span class="tag t-cinza">falta</span>' : ok ? '<span class="tag t-ok">respondeu tudo</span>' : a.respondidas ? '<span class="tag t-warn">' + a.respondidas + ' de ' + total + '</span>' : aberto ? '<span class="tag t-cinza">aguardando</span>' : '<span class="tag t-err">não respondeu</span>') + '</label>';
    }).join('') + '</div><p class="aviso" style="margin-top:6px">Todos começam presentes. Desmarque quem faltou; marque de novo se foi engano. Só quem está marcado consegue responder.</p><div id="msgPresAula"></div>'
      : '<p class="aviso">Nenhum aluno inscrito nesta disciplina.</p>');
    if(r.abertas.length){
      h += '<h4>Respostas abertas</h4>' + r.abertas.map(function(x){
        return '<div class="detalhe" style="margin-top:8px"><p style="margin-bottom:4px"><b>' + esc(x.aluno) + '</b> <span class="aviso">' + esc(x.enunciado.slice(0, 80)) + (x.enunciado.length > 80 ? '…' : '') + '</span></p>' +
          alertaSuspeita(x.alertas) + avisoVoz(x.voz) + '<p style="margin-bottom:6px">' + esc(x.resposta) + '</p>' + (x.comentario ? '<p class="aviso" style="margin-bottom:6px">IA: ' + esc(x.comentario) + '</p>' : '') +
          '<div class="botoes" style="margin-top:0">' + (x.status === 'corrigida' ? '' : '<span class="tag t-warn">em correção</span>') +
          '<input type="number" min="0" max="10" step="0.1" style="width:90px" value="' + (x.nota === null ? '' : x.nota / 10) + '" aria-label="Nota de 0 a 10" data-nota="' + esc(x.questaoId) + '|' + esc(x.alunoId) + '"><span class="aviso">de 10</span>' +
          '<button type="button" class="secundario mini" data-salvanota="' + esc(x.questaoId) + '|' + esc(x.alunoId) + '">Salvar nota</button>' + (x.ajustada ? '<span class="tag t-azul">ajustada</span>' : '') + '</div></div>';
      }).join('');
    }
    h += '<div class="botoes"><button type="button" class="secundario mini" data-prazo="estender">Estender +5 min</button><button type="button" class="secundario mini" data-prazo="fechar">Fechar agora</button>' +
      '<button type="button" class="secundario mini" data-prazo="reabrir">Reabrir por 10 min</button><button type="button" class="mini" id="qMais">Liberar mais questões</button><button type="button" class="secundario mini" id="qQR">QR code</button></div><div id="qMsg"></div></div>';
    var foco = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.nota;
    if(foco) return;   // professor digitando uma nota: não redesenha agora
    $('areaQ').innerHTML = h;
    $('areaQ').querySelectorAll('[data-prazo]').forEach(function(b){ b.addEventListener('click', function(){
      b.disabled = true;
      api('ajustarPrazo', {aulaId: Q.aula.id, acao: b.dataset.prazo}).then(carregarAcompanhamento).catch(function(e){ b.disabled = false; $('qMsg').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
    }); });
    $('areaQ').querySelectorAll('[data-salvanota]').forEach(function(b){ b.addEventListener('click', function(){
      var p = b.dataset.salvanota.split('|'), inp = $('areaQ').querySelector('[data-nota="' + b.dataset.salvanota + '"]');
      b.disabled = true;
      api('ajustarNota', {questaoId: p[0], alunoId: p[1], nota: paraCem(inp.value)}).then(carregarAcompanhamento).catch(function(e){ b.disabled = false; $('qMsg').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
    }); });
    $('areaQ').querySelectorAll('[data-presaula]').forEach(function(c){ c.addEventListener('change', function(){
      var id = c.dataset.presaula, v = c.checked;
      c.disabled = true;
      api('marcarPresenca', {aulaId: Q.aula.id, alunoId: id, presente: v}).then(function(){
        // mantém a chamada da gravação (se for a aula em andamento) igual
        if(G.aula && G.aula.id === Q.aula.id && G.pres){ G.pres[id] = v; var cg = document.querySelector('[data-pres="' + id + '"]'); if(cg){ cg.checked = v; cg.parentNode.classList.toggle('on', v); atualizarChamadaTitulo(); } }
        carregarAcompanhamento();
      }).catch(function(e){ c.disabled = false; c.checked = !v; $('msgPresAula').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
    }); });
    $('qMais').addEventListener('click', function(){ abrirCompositor(G.fase === 'gravando' ? sobreAoVivo() : 'inteira'); });
    $('qQR').addEventListener('click', function(){ qrAulas('Aula ' + Q.aula.numero + ' · responda as questões'); });
    $('areaQ').querySelectorAll('[data-excluirq]').forEach(function(b){ b.addEventListener('click', function(){
      if(b.dataset.conf !== '1'){ b.dataset.conf = '1'; b.textContent = 'Confirmar exclusão'; return; }
      b.disabled = true;
      api('excluirQuestao', {questaoId: b.dataset.excluirq}).then(carregarAcompanhamento)
        .catch(function(e){ b.disabled = false; $('qMsg').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
    }); });
  }).catch(function(e){ $('areaQ').innerHTML = '<div class="caixa" id="acomp"><p class="erro">' + esc(e.message) + '</p></div>'; });
}
function abrirNotas(){
  var el = $('pNotas');
  if(!resumo.disciplinas.length){ el.innerHTML = '<div class="caixa"><p>Crie uma disciplina primeiro.</p></div>'; return; }
  notasDisc = discAtual();
  el.innerHTML = (resumo.planilhaUrl ? '<p style="text-align:right;margin:0 0 6px"><a class="link" target="_blank" rel="noopener" href="' + esc(resumo.planilhaUrl) + '">Abrir planilha no Drive</a></p>' : '') +
    '<div id="notasCorpo"><div class="caixa"><p class="carregando">Calculando notas…</p></div></div><div id="notasAulas"></div><div id="notasErradas"></div>';

  var discPedida = notasDisc;
  api('notasDisciplina', {disciplinaId: notasDisc}).then(function(r){
    if(discPedida !== notasDisc) return;   // o professor já trocou de disciplina: esta resposta é da anterior
    var c = $('notasCorpo'), cp = r.composicao;
    if(!r.alunos.length){ c.innerHTML = '<div class="caixa"><p class="aviso">Nenhum aluno inscrito nesta disciplina.</p></div>'; return; }

    // um tópico por etapa, com as notas de 0 a 10 editáveis
    var h = cp.etapas.map(function(et, k){
      var itens = et.itens.map(function(it, j){ return {it: it, j: j}; }).filter(function(x){ return x.it.valor > 0; });
      var t = '<div class="caixa"><h2 style="margin-bottom:4px">' + esc(et.nome) + (cp.etapas.length > 1 && !pesosIguais(cp.etapas) ? ' · peso ' + nota10(et.peso) : '') + '</h2>' +
        '<p class="aviso">' + resumoEtapa(et) + ' = ' + nota10(et.soma) + (Math.abs(et.soma - 10) > 0.01 ? ' <span class="tag t-warn">não soma 10</span>' : '') +
        (et.aulasNumeros.length ? ' · exercícios das aulas ' + esc(et.aulasNumeros.join(', ')) : '') + '</p>';
      if(!itens.length) return t + '<p class="aviso">Nenhum item com valor nesta etapa. Ajuste em Disciplinas → Editar.</p></div>';
      t += '<div class="tabelaBox"><table class="tabNotas"><thead><tr><th>Aluno</th>' + itens.map(function(x){
        return '<th>' + esc(x.it.nome) + '<br><span style="font-weight:normal;text-transform:none">vale ' + nota10(x.it.valor) + ' · pontos de 0 a ' + nota10(x.it.valor) + (x.it.entrega ? '<br>📅 entrega ' + esc(x.it.entrega) : '') + '</span></th>';
      }).join('') + '<th>' + esc(et.nome) + '</th></tr></thead><tbody>' +
        r.alunos.map(function(al){
          var n = cp.porAluno[al.id].etapas[k];
          return '<tr><td>' + esc(al.nome) + '</td>' + itens.map(function(x){
            var v = n.itens[x.j], dica = [];
            if(v.situacao) dica.push(v.situacao);
            if(v.ajustada && v.automatica !== null) dica.push('automática: ' + nota10(v.automatica));
            var pts = function(n){ return n === null || n === undefined ? '' : Math.round(n * x.it.valor / 10 * 100) / 100; };
            return '<td><input type="number" min="0" max="' + x.it.valor + '" step="0.05" class="notaInp" data-et="' + k + '" data-item="' + esc(x.it.id) + '" data-aluno="' + esc(al.id) + '" data-valor="' + x.it.valor + '"' +
              ' data-auto="' + pts(v.automatica) + '" data-orig="' + pts(v.nota) + '" value="' + pts(v.nota) + '"' +
              ' placeholder="—" title="' + esc(dica.join(' · ')) + '" aria-label="' + esc(x.it.nome + ' de ' + al.nome) + '">' +
              (v.provisoria ? '<span class="tag t-warn" title="provisória">*</span>' : '') + (v.ajustada ? '<span class="tag t-azul" title="nota lançada/ajustada por você">✎</span>' : '') +
              (v.abaixo ? '<span class="tag t-err" title="abaixo da presença mínima">!</span>' : '') + '</td>';
          }).join('') + '<td data-totaletapa="1"><span class="nota n' + classe(n.nota * 10) + '">' + nota10(n.nota) + (n.parcial ? '*' : '') + '</span></td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<div class="botoes"><button type="button" class="mini" data-salvaretapa="' + k + '">Salvar notas da ' + esc(et.nome) + '</button><span class="aviso" data-msgetapa="' + k + '"></span></div>' +
        '<p class="aviso" style="margin-top:8px"><b>Digite os pontos de cada item</b>, de 0 até o valor dele (ex.: num trabalho que vale 5, a nota máxima é 5). A nota da etapa é a <b>soma</b> dos itens. Prova do Prova por IA e exercícios em aula vêm automáticos (já convertidos em pontos); digite para ajustar e apague o campo para voltar ao automático. ' +
        '✎ = lançada por você · * = provisória · ! = abaixo da presença mínima. Passe o mouse para ver detalhes.</p></div>';
      return t;
    }).join('');

    // resumo final: média do semestre, situação (regra da instituição), prova final e média final
    var R = cp.regra || {direta: 7, final: 5};
    h += '<div class="caixa"><h2>Média e situação</h2><div class="tabelaBox"><table><thead><tr><th>Aluno</th>' + cp.etapas.map(function(et){ return '<th>' + esc(et.nome) + '</th>'; }).join('') +
      '<th>Média do semestre</th><th>Situação</th><th>Prova final</th><th>Média final</th></tr></thead><tbody>' + r.alunos.map(function(al, i){
        var f = cp.porAluno[al.id], pf = f.pf || {nota: null, automatica: null};
        var dicaPF = [pf.situacao, pf.ajustada && pf.automatica !== null ? 'automática: ' + nota10(pf.automatica) : '', f.precisaFinal && !andamentoNota(cp, f) ? 'precisa de ' + nota10(f.precisaNaFinal) + ' para passar' : ''].filter(Boolean).join(' · ');
        return '<tr class="linhaAluno" data-al="' + i + '"><td>' + esc(al.nome) + '</td>' + f.etapas.map(function(n){
          return '<td><span class="cel c' + classe(n.nota * 10) + '">' + nota10(n.nota) + (n.parcial ? '*' : '') + '</span></td>';
        }).join('') + '<td><span class="nota n' + classe(f.final * 10) + '">' + nota10(f.final) + (f.parcial ? '*' : '') + '</span></td>' +
          '<td>' + tagSituacao(f, cp) + '</td>' +
          '<td>' + (f.precisaFinal || pf.nota !== null ? '<input type="number" min="0" max="10" step="0.1" class="notaInp notaPF" data-item="PF" data-aluno="' + esc(al.id) + '" data-auto="' + (pf.automatica === null || pf.automatica === undefined ? '' : pf.automatica) + '" data-orig="' + (pf.nota === null ? '' : pf.nota) + '" value="' + (pf.nota === null ? '' : pf.nota) + '" placeholder="—" title="' + esc(dicaPF) + '" aria-label="' + esc('Prova final de ' + al.nome) + '">' +
            (pf.provisoria ? '<span class="tag t-warn" title="provisória">*</span>' : '') + (pf.ajustada ? '<span class="tag t-azul" title="nota lançada/ajustada por você">✎</span>' : '') : '<span class="aviso">—</span>') + '</td>' +
          '<td>' + (f.mediaFinal !== null && f.mediaFinal !== undefined ? '<span class="nota n' + classe(f.mediaFinal * 10) + '">' + nota10(f.mediaFinal) + (f.parcial || pf.provisoria ? '*' : '') + '</span>' : '<span class="aviso">—</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<div class="botoes"><button type="button" class="mini" id="btSalvarPF">Salvar notas da prova final</button><span class="aviso" id="msgPF"></span></div>' +
      '<p class="aviso" style="margin-top:8px">Média do semestre = ' + (pesosIguais(cp.etapas) ? '(' + cp.etapas.map(function(e){ return esc(e.nome); }).join(' + ') + ') ÷ ' + cp.etapas.length : 'média ponderada pelos pesos das etapas') +
      '. <b>Aprovado</b> com média ≥ ' + nota10(R.direta) + '. Abaixo disso, <b>prova final</b>: média final = (média do semestre + prova final) ÷ 2, precisa de ' + nota10(R.final) + ' para passar. ' +
      'A nota da final pode ser digitada aqui ou vir de uma prova do Prova por IA cadastrada como "Prova final". * parcial: ainda falta alguma nota ou há nota provisória. Clique num aluno para ver o cálculo e as respostas das aulas.</p><div id="detAl"></div></div>';
    c.innerHTML = h;

    c.querySelectorAll('.notaInp').forEach(function(inp){ inp.addEventListener('input', function(){
      var mudou = String(inp.value) !== String(inp.dataset.orig);
      inp.classList.toggle('mudou', mudou);
      // a nota da etapa soma na hora (sem salvar): pontos digitados; campo vazio = volta ao automático
      var trL = inp.closest('tr'), cel = trL && trL.querySelector('[data-totaletapa]');
      if(cel && inp.dataset.et !== undefined){
        var soma = 0, falta = false;
        trL.querySelectorAll('.notaInp[data-et]').forEach(function(x){ var v = String(x.value).replace(',', '.'); if(v === '') v = x.dataset.auto; if(v === '' || v === undefined) falta = true; else soma += Number(v) || 0; });
        soma = Math.round(soma * 100) / 100;
        var algumMudou = Array.prototype.some.call(trL.querySelectorAll('.notaInp[data-et]'), function(x){ return String(x.value) !== String(x.dataset.orig); });
        cel.innerHTML = '<span class="nota n' + classe(soma * 10) + '">' + nota10(soma) + (falta ? '*' : '') + '</span>' + (algumMudou ? '<div class="aviso" style="font-size:11px">não salva</div>' : '');
      }
    }); });
    c.querySelectorAll('[data-salvaretapa]').forEach(function(b){ b.addEventListener('click', function(){
      var k = b.dataset.salvaretapa, msg = c.querySelector('[data-msgetapa="' + k + '"]');
      var notas = Array.prototype.filter.call(c.querySelectorAll('.notaInp[data-et="' + k + '"]'), function(inp){ return String(inp.value) !== String(inp.dataset.orig); })
        .map(function(inp){
          var v = String(inp.value).replace(',', '.'), val = Number(inp.dataset.valor) || 10;
          // igual ao automático: não precisa guardar ajuste
          if(v !== '' && inp.dataset.auto !== '' && Math.abs(Number(v) - Number(inp.dataset.auto)) < 0.005) v = '';
          if(v !== '' && Number(v) > val + 1e-9) return {erro: 'Nota acima do valor do item (máximo ' + nota10(val) + ').'};
          // pontos → escala de 0 a 10 (é como fica guardado)
          return {itemId: inp.dataset.item, alunoId: inp.dataset.aluno, nota: v === '' ? '' : String(Math.round(Number(v) * 10 / val * 10000) / 10000)};
        });
      var errNota = notas.filter(function(n){ return n.erro; })[0];
      if(errNota){ msg.textContent = errNota.erro; return; }
      if(!notas.length){ msg.textContent = 'Nenhuma nota alterada.'; return; }
      b.disabled = true; msg.textContent = 'Salvando…';
      api('salvarNotasItens', {disciplinaId: notasDisc, notas: notas}).then(abrirNotas)
        .catch(function(e){ b.disabled = false; msg.textContent = e.message; });
    }); });
    c.querySelectorAll('[data-al]').forEach(function(tr){ tr.addEventListener('click', function(ev){ if(ev.target.closest('input')) return; detalheAluno(r, r.alunos[Number(tr.dataset.al)]); }); });
    $('btSalvarPF').addEventListener('click', function(){
      var b = this, msg = $('msgPF');
      var notas = Array.prototype.filter.call(c.querySelectorAll('.notaPF'), function(inp){ return String(inp.value) !== String(inp.dataset.orig); }).map(function(inp){
        var v = String(inp.value).replace(',', '.');
        if(v !== '' && inp.dataset.auto !== '' && Number(v) === Number(inp.dataset.auto)) v = '';
        return {itemId: 'PF', alunoId: inp.dataset.aluno, nota: v};
      });
      if(!notas.length){ msg.textContent = 'Nenhuma nota alterada.'; return; }
      b.disabled = true; msg.textContent = 'Salvando…';
      api('salvarNotasItens', {disciplinaId: notasDisc, notas: notas}).then(abrirNotas).catch(function(e){ b.disabled = false; msg.textContent = e.message; });
    });

    // exercícios em aula, aula por aula
    $('notasAulas').innerHTML = '<div class="caixa"><details><summary class="link">Exercícios em aula, aula por aula (notas de 0 a 10)</summary>' +
      '<div class="tabelaBox" style="margin-top:10px"><table><thead><tr><th>Aluno</th>' + r.aulas.map(function(a){ return '<th title="' + esc(a.tema) + '">A' + a.numero + '</th>'; }).join('') + '</tr></thead><tbody>' +
      r.alunos.map(function(al){
        return '<tr><td>' + esc(al.nome) + '</td>' + al.porAula.map(function(x){
          return '<td>' + (x.tipo === 'x' ? '<span class="cel cX">–</span>' : x.tipo === 'falta' ? '<span class="cel cF">F</span>' : '<span class="cel c' + classe(x.nota) + '">' + dez(x.nota) + (x.provisoria ? '*' : '') + '</span>') + '</td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody></table></div><p class="aviso" style="margin-top:8px">F = falta · – = aula sem questões · a presença mínima (' + r.disciplina.presencaMin + '%) vale dentro de cada etapa.</p>' +
      regrasPontuacao(r.disciplina) + '</details></div>';

    $('notasErradas').innerHTML = r.erradas.length ? '<div class="caixa"><h2>Questões que a turma mais errou</h2>' + r.erradas.map(function(e){
      return '<div class="linha"><span><span class="nota n' + classe(e.acerto) + '">' + e.acerto + '%</span> &nbsp;Aula ' + e.aula + ' · ' + esc(e.enunciado) + '</span><span class="aviso">' + e.respostas + ' respostas</span></div>';
    }).join('') + '<p class="aviso" style="margin-top:8px">Bom ponto para retomar no início da próxima aula.</p></div>' : '';
  }).catch(function(e){ if(discPedida === notasDisc) $('notasCorpo').innerHTML = '<div class="caixa"><p class="erro">' + esc(e.message) + '</p></div>'; });
}

function detalheAluno(r, al){
  var cp = r.composicao, f = cp.porAluno[al.id];
  $('detAl').innerHTML = '<div class="detalhe"><h3>' + esc(al.nome) + '</h3>' + cp.etapas.map(function(et, k){ return linhasEtapa(et, f.etapas[k]); }).join('') +
    '<div class="calc" style="margin-top:10px">Média do semestre = ' + formulaFinal(cp, f) + '</div>' + linhaSituacao(cp, f, false) +
    '<div class="botoes"><button type="button" class="mini" id="btRespostas">Ver respostas das aulas e revisar notas</button></div><div id="respAluno"></div></div>';
  $('btRespostas').addEventListener('click', function(){ abrirRespostasAluno(al); });
  $('detAl').scrollIntoView({behavior:'smooth', block:'nearest'});
}

// Uma etapa: cada item com nota de 0 a 10 e quanto ela rende na etapa
function linhasEtapa(et, n){
  var linhas = [];
  et.itens.forEach(function(it, j){
    if(!(it.valor > 0)) return;
    var v = n.itens[j];
    linhas.push('<span>' + esc(it.nome) + ' <span class="aviso">(vale ' + nota10(it.valor) + (it.tipo === 'aulas' && v.situacao ? ' · ' + esc(v.situacao) : '') + ')</span>' +
      (v.abaixo ? ' <span class="tag t-err">abaixo da presença mínima</span>' : '') + (v.comentario ? '<br><span class="aviso">' + esc(v.comentario) + '</span>' : '') + '</span><span>' +
      (v.nota === null ? esc(it.tipo === 'aulas' ? '—' : (v.situacao && v.situacao !== 'nota lançada pelo professor' ? v.situacao : 'sem nota ainda')) : 'nota ' + nota10(v.nota) + ' → ' + nota10(v.nota * it.valor / 10) + (v.provisoria ? '*' : '')) + '</span>');
  });
  return '<h4 style="margin-bottom:4px">' + esc(et.nome) + ' · <span class="nota n' + classe(n.nota * 10) + '">' + nota10(n.nota) + '</span> <span class="aviso">de 10' + (n.parcial ? ' · parcial' : '') + '</span></h4>' +
    '<div class="cfg" style="max-width:640px">' + (linhas.join('') || '<span class="aviso">sem itens com valor</span><span></span>') + '</div>';
}

function avisoVoz(v){ return v ? '<div class="aviso" style="margin:2px 0 4px">🎤 Respondeu usando o microfone do teclado (ditado).</div>' : ''; }
function alertaSuspeita(m){
  if(!m || !m.length) return '';
  return '<div class="suspeita" title="Sinais registrados enquanto o aluno escrevia. Não mudam a nota: é só para você avaliar.">⚠ Possível resposta de IA: ' + esc(m.join(' · ')) + '</div>';
}

/* ---- respostas de um aluno, com revisão de nota ---- */
function abrirRespostasAluno(al){
  var el = $('respAluno');
  el.innerHTML = '<p class="carregando">Carregando respostas…</p>';
  api('respostasDoAluno', {disciplinaId: notasDisc, alunoId: al.id}).then(function(aulas){
    if(!aulas.length){ el.innerHTML = '<p class="aviso">Nenhuma aula com questões ainda.</p>'; return; }
    el.innerHTML = aulas.slice().reverse().map(function(a){
      var h = '<h4>Aula ' + a.numero + (a.tema ? ' · ' + esc(a.tema) : '') + (a.presente ? '' : ' <span class="tag t-err">falta</span>') + '</h4>';
      if(!a.presente) return h + '<p class="aviso">Ausente na chamada: esta aula conta como falta, não como nota.</p>';
      return h + a.questoes.map(function(q){
        var chave = q.id + '|' + al.id;
        return '<div class="caixa" style="margin:8px 0;padding:12px 14px;box-shadow:none;border-width:2px"><p style="margin-bottom:6px"><span class="tag t-azul">' + q.tipo + '</span> <b>' + esc(q.enunciado) + '</b></p>' +
          alertaSuspeita(q.alertas) + avisoVoz(q.voz) + '<p style="margin-bottom:6px"><span class="aviso">Resposta do aluno:</span><br>' + (q.resposta === null ? '<i>não respondeu</i>' : esc(q.resposta) || '<i>em branco</i>') + '</p>' +
          '<p class="aviso" style="margin-bottom:6px"><b>' + (q.tipo === 'fechada' ? 'Correta:' : 'Esperado:') + '</b> ' + esc(q.esperado) + '</p>' +
          (q.status === 'pendente' ? '<p class="aviso" style="margin-bottom:6px"><span class="tag t-warn">em correção pela IA</span></p>' : '') +
          '<label class="rot" style="margin-top:8px">Comentário para o aluno</label><textarea data-com="' + esc(chave) + '" style="min-height:54px">' + esc(q.comentario) + '</textarea>' +
          '<div class="botoes" style="margin-top:8px"><label class="rot" style="margin:0">Nota</label><input type="number" min="0" max="10" step="0.1" style="width:90px" data-nt="' + esc(chave) + '" value="' + (q.nota === null ? '' : q.nota / 10) + '"><span class="aviso">de 10</span>' +
          '<button type="button" class="mini" data-salvar="' + esc(chave) + '">Salvar</button>' + (q.ajustada ? '<span class="tag t-azul">revisada por você</span>' : '') + '<span data-ok="' + esc(chave) + '" class="aviso"></span></div></div>';
      }).join('');
    }).join('');
    el.querySelectorAll('[data-salvar]').forEach(function(b){ b.addEventListener('click', function(){
      var k = b.dataset.salvar, p = k.split('|');
      var nota = el.querySelector('[data-nt="' + k + '"]').value, com = el.querySelector('[data-com="' + k + '"]').value;
      if(nota === ''){ el.querySelector('[data-ok="' + k + '"]').textContent = 'Informe a nota.'; return; }
      b.disabled = true;
      api('ajustarNota', {questaoId: p[0], alunoId: p[1], nota: paraCem(nota), comentario: com}).then(function(){
        b.disabled = false; el.querySelector('[data-ok="' + k + '"]').textContent = 'Salvo. A média é recalculada ao atualizar a tabela.';
      }).catch(function(e){ b.disabled = false; el.querySelector('[data-ok="' + k + '"]').textContent = e.message; });
    }); });
    el.insertAdjacentHTML('beforeend', '<div class="botoes"><button type="button" class="secundario mini" id="btAtualNotas">Atualizar tabela de notas</button></div>');
    $('btAtualNotas').addEventListener('click', abrirNotas);
  }).catch(function(e){ el.innerHTML = '<p class="erro">' + esc(e.message) + '</p>'; });
}
function abrirHistorico(){
  var el = $('pHist');
  if(!resumo.disciplinas.length){ el.innerHTML = '<div class="caixa"><p>Crie uma disciplina primeiro.</p></div>'; return; }
  histDisc = discAtual();
  // ordem: linha do tempo → revisão do semestre → apostila (a leitura dos capítulos abre logo abaixo da apostila)
  el.innerHTML = '' +
    '<details class="caixa diario" id="histDiario"><summary><b>📋 Diário do portal</b> <span class="aviso">tudo para lançar no sistema da universidade, numa página só</span></summary><div id="diarioCorpo"><p class="carregando">Carregando…</p></div></details>' +
    '<div id="histLinha"><div class="caixa"><p class="carregando">Carregando aulas…</p></div></div><div id="histRevisao"></div><div id="histApostila"></div><div id="histLeitura"></div>';

  carregarLinhaTempo();
  carregarPainelApostila();
  carregarRevisao(false);
  // o Diário do portal sempre começa fechado; carrega quando o professor abre
  var dd = $('histDiario');
  dd.addEventListener('toggle', function(){
    if(dd.open && !dd.dataset.carregado) carregarDiario();
  });
}

// Aula encerrada sem ata: mostra trecho por trecho o que falta e por quê
function situacaoTrechos(a){
  var blocos = a.blocos || [], tem = {}, total = Math.max(a.totalBlocos || 0, blocos.length);
  blocos.forEach(function(b){ tem[b.ordem] = b; });
  var naoChegaram = [];
  for(var i = 1; i <= total; i++) if(!tem[i]) naoChegaram.push(i);
  var comErro = blocos.filter(function(b){ return b.status !== 'feito'; });
  var nomes = {pendente: 'na fila', processando: 'sendo transcrito agora', falhou: 'falhou 10 vezes'};
  var h = '<details style="margin-top:6px" open><summary class="link">Por que ainda não terminou?</summary><div class="detalhe" style="margin-top:8px">';
  h += '<p style="margin:0 0 6px"><b>' + a.blocosFeitos + ' de ' + total + '</b> trechos transcritos.</p>';
  if(naoChegaram.length){
    h += '<p style="margin:0 0 6px"><b>Trecho(s) ' + naoChegaram.join(', ') + ': não chegaram ao servidor.</b> Ficaram guardados no navegador do computador onde a aula foi gravada ' +
      '(a página foi fechada antes de terminar de enviar). Abra o Aula por IA naquele computador, com a sua conta, que eles são enviados sozinhos. ' +
      'Se não for possível, use "Fazer a ata com o que já tem".</p>';
  }
  if(comErro.length){
    h += comErro.map(function(b){
      return '<p style="margin:0 0 4px">• Trecho ' + b.ordem + ': ' + esc(nomes[b.status] || b.status) + (b.erro ? ' — <span class="aviso">' + esc(b.erro) + '</span>' : '') + '</p>';
    }).join('');
  }
  h += '<div class="botoes" style="margin-top:6px">' +
    (comErro.length ? '<button type="button" class="mini" data-transcrever="' + esc(a.id) + '"' + (resumo.temChave ? '' : ' disabled') + '>Transcrever agora</button>' : '') +
    (a.blocosFeitos ? '<button type="button" class="secundario mini" data-fecharata="' + esc(a.id) + '"' + (resumo.temChave ? '' : ' disabled') + '>Fazer a ata com o que já tem</button>' : '') +
    '</div></div></details>';
  return h;
}

// diagnóstico da transcrição (só o administrador vê, em Configurações): quando cada trecho chegou,
// quando ficou pronto e o que aconteceu em cada tentativa
function carregarRegistroTrans(){
  var box = $('cfgRegTrans'); if(!box) return;
  api('registroTranscricao').then(function(aulas){
    box.innerHTML = aulas.length ? '<details style="margin-top:14px"><summary class="link">Registro da transcrição (diagnóstico, só você vê)</summary>' +
      aulas.map(function(a){ return '<details style="margin:8px 0 0 10px"><summary class="link">' + esc(a.nome) + ' · ' + esc(a.data) + '</summary>' + htmlRegistroTrechos(a.blocos) + '</details>'; }).join('') + '</details>' : '';
  }).catch(function(){ box.innerHTML = ''; });
}
function htmlRegistroTrechos(blocos){
  var bs = blocos || [];
  if(!bs.length) return '';
  return '<div><div class="tabelaBox" style="margin-top:6px"><table><thead><tr><th>Trecho</th><th>Chegou</th><th>Pronto</th><th>Demora</th><th>Modelo</th><th>Tentativas</th></tr></thead><tbody>' +
    bs.map(function(b){
      var tent = (b.historico || []).map(function(t){ return esc(t.h) + ' (' + t.s + ' s) ' + (t.ok ? '✓' : '✗ ' + esc(t.erro || '')); }).join('<br>');
      return '<tr><td>' + b.ordem + '</td><td>' + esc(b.chegou || '—') + '</td><td>' + esc(b.pronto || (b.status === 'feito' ? '?' : '—')) + '</td><td' + (b.min >= 5 ? ' style="color:#c62828;font-weight:bold"' : '') + '>' + (b.min === null ? '—' : b.min + ' min') + '</td><td>' + esc(b.modelo || '—') + '</td><td style="font-size:12.5px">' + (tent || '—') + '</td></tr>';
    }).join('') + '</tbody></table></div><p class="aviso" style="margin:4px 0 0">Em vermelho: trechos que levaram 5 min ou mais para ficar prontos.</p></div>';
}
function carregarLinhaTempo(){
  return api('aulasDaDisciplina', {disciplinaId: histDisc}).then(function(lista){
    var d = discPorId(histDisc);
    var outras = resumo.disciplinas.filter(function(x){ return x.id !== histDisc; });
    $('histLinha').innerHTML = '<div class="caixa"><h2>Linha do tempo · ' + esc(d.nome) + ' ' + esc(d.semestre) + '</h2>' +
      (lista.length > 1 ? '<div class="botoes" style="margin:0 0 8px"><button type="button" class="secundario mini" id="btOrdenarData">📅 Numerar as aulas pela data</button><span class="aviso" id="msgOrdenar">Aula 1 = a mais antiga. A apostila acompanha.</span></div>' : '') + (lista.length ? '<ol class="timeline">' + lista.slice().reverse().map(function(a){
      return '<li><span class="d">Aula ' + a.numero + '<br>' + esc(a.data.split(' ')[0]) + '</span><div><b>' + esc(a.tema || (a.status === 'gravando' ? 'em gravação' : 'aguardando ata')) + '</b> ' + statusAula(a) +
        (a.ata ? '<details style="margin-top:6px"><summary class="link">Ver ata</summary><p style="white-space:pre-line;margin-top:6px">' + esc(a.ata) + '</p></details>' : '') +
        (a.pendencias ? '<p class="aviso" style="margin:4px 0 0"><b>Pendências:</b> ' + esc(a.pendencias) + '</p>' : '') +
        (a.status === 'nao_gravada' ? '<p class="aviso" style="margin:4px 0 0">Aula não gravada: a apostila usa semestres anteriores com esse tema.</p>' : '') +
        (a.status === 'encerrada' && !a.ata && a.gravada ? situacaoTrechos(a) : '') +
        (a.recomendacoes ? '<details style="margin-top:6px"><summary class="link">Recomendações para você</summary><div class="detalhe leitura" style="margin-top:8px"><p class="aviso">Só você vê isto · ' + esc(a.recomendacoesEm) + '</p>' + textoCapitulo(a.recomendacoes) + '</div></details>'
          : (a.ata && a.gravada ? '<div class="botoes" style="margin-top:6px"><button type="button" class="secundario mini" data-rec="' + esc(a.id) + '"' + (resumo.temChave ? '' : ' disabled') + '>Gerar recomendações agora</button><span class="aviso">' +
            (resumo.recomendacoesAuto ? 'ou espere a revisão automática da 1h' : 'as automáticas estão desligadas (Configurações)') + '</span></div>' : '')) +
        (a.status !== 'gravando' ? '<div class="botoes" style="margin-top:6px">' + (outras.length ? '<button type="button" class="link" style="font-size:13px" data-moveraula="' + esc(a.id) + '">↪ Mudar de disciplina</button>' : '') + '<button type="button" class="link" style="color:#8a1c1c;font-size:13px" data-excluiraula="' + esc(a.id) + '" data-num="' + a.numero + '">Excluir aula</button></div>' +
          '<div class="oculto" data-moverbox="' + esc(a.id) + '" style="margin-top:6px;padding:8px;border:1px solid var(--linha);border-radius:8px;background:#fbfcfe"><p class="aviso" style="margin:0 0 6px">A aula vai com transcrição, ata, questões e capítulo da apostila. As duas disciplinas são renumeradas pela data. Na chamada, os alunos da outra disciplina entram como <b>presentes</b>: confira e desmarque quem faltou.</p>' +
            '<select data-moverpara>' + outras.map(function(x){ return '<option value="' + esc(x.id) + '">' + esc(x.nome + ' ' + (x.semestre || '')) + '</option>'; }).join('') + '</select> <button type="button" class="mini" data-moverok="' + esc(a.id) + '">Mudar</button> <button type="button" class="secundario mini" data-movercanc>Cancelar</button><div data-movermsg></div></div>' : '') +
        '</div></li>';
    }).join('') + '</ol>' : '<p class="aviso">Nenhuma aula ainda.</p>') + '</div>';
    var bo = $('btOrdenarData'); if(bo) bo.addEventListener('click', function(){
      bo.disabled = true; $('msgOrdenar').textContent = 'Numerando…';
      api('ordenarAulasPorData', {disciplinaId: histDisc}).then(function(r){ try{ carregarPainelApostila(); }catch(x){} return carregarLinhaTempo().then(function(){ var m = $('msgOrdenar'); if(m) m.textContent = r.mudou ? '✓ Aulas numeradas pela data.' : '✓ Já estavam na ordem da data.'; }); })
        .catch(function(e){ bo.disabled = false; $('msgOrdenar').textContent = ''; erroGeral(e.message); });
    });
    $('histLinha').querySelectorAll('[data-moveraula]').forEach(function(b){ b.addEventListener('click', function(){ var x = $('histLinha').querySelector('[data-moverbox="' + b.dataset.moveraula + '"]'); if(x) x.classList.toggle('oculto'); }); });
    $('histLinha').querySelectorAll('[data-movercanc]').forEach(function(b){ b.addEventListener('click', function(){ b.closest('[data-moverbox]').classList.add('oculto'); }); });
    $('histLinha').querySelectorAll('[data-moverok]').forEach(function(b){ b.addEventListener('click', function(){
      var box = b.closest('[data-moverbox]'), sel = box.querySelector('[data-moverpara]'), msg = box.querySelector('[data-movermsg]');
      b.disabled = true; msg.innerHTML = '<p class="carregando">Mudando de disciplina…</p>';
      api('moverAula', {aulaId: b.dataset.moverok, disciplinaId: sel.value}).then(function(r){
        try{ carregarPainelApostila(); }catch(x){}
        carregarLinhaTempo().then(function(){ var c = $('histLinha'); if(c) c.insertAdjacentHTML('afterbegin', '<div class="ok">✓ A aula foi para <b>' + esc(r.disciplina) + '</b> como aula ' + r.numero + '. Confira a chamada dela lá.</div>'); });
      }).catch(function(e){ b.disabled = false; msg.innerHTML = '<p class="erro">' + esc(e.message) + '</p>'; });
    }); });
    $('histLinha').querySelectorAll('[data-excluiraula]').forEach(function(b){ b.addEventListener('click', function(){
      if(b.dataset.conf !== '1'){
        b.dataset.conf = '1';
        b.textContent = 'Confirmar: apagar a aula ' + b.dataset.num + ' com chamada, transcrição, questões, respostas e capítulo da apostila';
        return;
      }
      b.disabled = true; b.textContent = 'Excluindo…';
      api('excluirAula', {aulaId: b.dataset.excluiraula}).then(function(){ carregarLinhaTempo(); carregarPainelApostila(); })
        .catch(function(e){ b.disabled = false; b.textContent = 'Excluir aula'; b.dataset.conf = ''; erroGeral(e.message); });
    }); });
    $('histLinha').querySelectorAll('[data-transcrever]').forEach(function(b){ b.addEventListener('click', function(){
      var a = lista.filter(function(x){ return x.id === b.dataset.transcrever; })[0];
      var falta = (a.blocos || []).filter(function(x){ return x.status !== 'feito'; }).map(function(x){ return x.ordem; });
      b.disabled = true; b.textContent = 'Transcrevendo ' + falta.length + ' trecho(s)… (1 a 2 minutos)';
      // até 3 ao mesmo tempo; no fim recarrega a linha do tempo para mostrar o resultado
      var fila = falta.slice(), ativos = 0;
      function proximo(){
        if(!fila.length){ if(!ativos) carregarLinhaTempo(); return; }
        var o = fila.shift(); ativos++;
        api('transcreverBloco', {aulaId: a.id, ordem: o, forcar: true}).catch(function(){}).then(function(){ ativos--; proximo(); });
      }
      for(var i = 0; i < 3; i++) proximo();
    }); });
    $('histLinha').querySelectorAll('[data-fecharata]').forEach(function(b){ b.addEventListener('click', function(){
      if(b.dataset.conf !== '1'){ b.dataset.conf = '1'; b.textContent = 'Confirmar: fazer a ata sem os trechos que faltam'; return; }
      b.disabled = true; b.textContent = 'Escrevendo a ata…';
      api('fecharAta', {aulaId: b.dataset.fecharata}).then(function(){ carregarLinhaTempo(); carregarPainelApostila(); })
        .catch(function(e){ b.disabled = false; b.dataset.conf = ''; b.textContent = 'Fazer a ata com o que já tem'; erroGeral(e.message); });
    }); });
    $('histLinha').querySelectorAll('[data-rec]').forEach(function(b){ b.addEventListener('click', function(){
      b.disabled = true; b.textContent = 'Revisando a aula… (até 1 minuto)';
      api('gerarRecomendacoes', {aulaId: b.dataset.rec}).then(carregarLinhaTempo).catch(function(e){ b.disabled = false; b.textContent = 'Gerar recomendações agora'; erroGeral(e.message); });
    }); });
  }).catch(function(e){ $('histLinha').innerHTML = '<div class="caixa"><p class="erro">' + esc(e.message) + '</p></div>'; });
}

function carregarRevisao(gerar){
  var el = $('histRevisao');
  if(!gerar) el.innerHTML = '<div class="caixa"><h2>Revisão do semestre</h2><p class="carregando">Carregando…</p></div>';
  api('revisaoSemestre', {disciplinaId: histDisc, gerar: !!gerar}).then(function(r){
    el.innerHTML = '<div class="caixa"><h2>Revisão do semestre</h2><p class="aviso">Só você vê isto. Junta as atas, as recomendações de cada aula e o desempenho da turma em sugestões para o próximo semestre.</p>' +
      (r.texto ? '<details><summary class="link">Ver revisão (' + esc(r.em) + ')</summary><div class="leitura" style="margin-top:8px">' + textoCapitulo(r.texto) + '</div></details>' : '') +
      '<div class="botoes"><button type="button" class="mini" id="btRevisao"' + (resumo.temChave ? '' : ' disabled') + '>' + (r.texto ? 'Refazer revisão do semestre' : 'Gerar revisão do semestre') + '</button><span class="aviso">Use no fim do semestre, ou quando quiser um balanço.</span></div><div id="msgRevisao"></div></div>';
    $('btRevisao').addEventListener('click', function(){
      this.disabled = true; $('msgRevisao').innerHTML = '<p class="carregando">Revisando o semestre… (pode levar 1 a 2 minutos)</p>';
      carregarRevisao(true);
    });
  }).catch(function(e){
    if(gerar && $('msgRevisao')){ $('msgRevisao').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; var b = $('btRevisao'); if(b) b.disabled = false; }
    else el.innerHTML = '<div class="caixa"><p class="erro">' + esc(e.message) + '</p></div>';
  });
}

function carregarPainelApostila(){
  var el = $('histApostila');
  el.innerHTML = '<div class="caixa"><h2>Resumo das aulas (para montar a apostila)</h2><p class="carregando">Carregando…</p></div>';
  api('apostila', {professorId: '', disciplinaId: histDisc}).then(function(r){
    el.innerHTML = '<div class="caixa"><h2>Resumo das aulas (para montar a apostila)</h2>' +
      '<p class="aviso" style="margin:0 0 10px">Este resumo é <b>só para você</b> (os alunos não veem). Ele é a matéria-prima de uma apostila boa: ' +
      'abra no Google Docs (ou em "Ver capítulos"), copie e cole numa <b>IA externa — de preferência o Claude</b> (claude.ai) — junto com os <b>slides</b> das aulas, e peça para ela montar a apostila. ' +
      'Depois entregue o PDF aos alunos em <b>Disciplinas → Editar → Apostila do professor (PDF)</b>.</p>' +
      '<p><b>' + r.capitulos.length + ' capítulo(s)</b>' + (r.pendentes ? ' · ' + r.pendentes + ' aula(s) esperando capítulo' : '') +
      ((discPorId(histDisc) || {}).apostila_auto ? ' · atualizada sozinha no sábado de madrugada.' : ' · resumo automático desligado: os capítulos só são escritos quando você clicar no botão abaixo (dá para ligar em Disciplinas → Editar).') + '</p><div class="botoes" style="margin-top:0"><button type="button" class="mini" id="apGerar"' + (r.pendentes && resumo.temChave ? '' : ' disabled') + '>Escrever capítulos pendentes agora</button>' +
      (r.capitulos.length ? '<button type="button" class="secundario mini" id="apLer">Ver capítulos</button>' : '') +
      (r.docUrl ? '<a class="link" target="_blank" rel="noopener" href="' + esc(r.docUrl) + '">Abrir no Google Docs</a>' : '') + '</div>' +
      (r.capitulos.length ? '<div class="botoes"><button type="button" class="link" style="color:#8a1c1c;font-size:13px" id="apApagar">🗑 Apagar o resumo das aulas</button></div>' : '') +
      (r.capitulos.length ? '<label class="rot" for="apCorr" style="margin-top:16px">Corrigir com IA</label><input type="text" id="apCorr" placeholder="ex.: Na aula 4, a HTST é 72 °C por 15 s, não 75 °C por 50 s.">' +
        '<div class="botoes"><button type="button" class="mini" id="apAplicar"' + (resumo.temChave ? '' : ' disabled') + '>Aplicar correção</button></div>' : '') + '<div id="apMsg"></div></div>';
    var g = $('apGerar');
    if(g) g.addEventListener('click', function(){
      g.disabled = true; $('apMsg').innerHTML = '<p class="carregando">Escrevendo capítulos… (pode levar alguns minutos)</p>';
      api('gerarApostila', {disciplinaId: histDisc}).then(function(x){
        $('apMsg').innerHTML = '<div class="ok">' + x.feitos + ' capítulo(s) escrito(s).' + (x.restantes ? ' Faltam ' + x.restantes + ': clique de novo para continuar.' : '') + '</div>';
        setTimeout(carregarPainelApostila, 2500);
      }).catch(function(e){ g.disabled = false; $('apMsg').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
    });
    var l = $('apLer'); if(l) l.addEventListener('click', function(){ abrirLeitura($('histLeitura'), '', histDisc); });
    // apagar todos os capítulos: o 1º clique pede confirmação, o 2º apaga (aulas, questões e notas ficam)
    var apg = $('apApagar');
    if(apg) apg.addEventListener('click', function(){
      if(!apg.dataset.conf){ apg.dataset.conf = '1'; apg.textContent = 'Confirmar: apagar os ' + r.capitulos.length + ' capítulo(s) (aulas, questões e notas ficam)'; return; }
      apg.disabled = true; $('apMsg').innerHTML = '<p class="carregando">Apagando…</p>';
      api('apagarCapitulos', {disciplinaId: histDisc}).then(function(x){
        $('apMsg').innerHTML = '<div class="ok">' + x.apagados + ' capítulo(s) apagado(s). As aulas continuam lá e podem ganhar capítulo de novo.</div>';
        $('histLeitura').innerHTML = ''; setTimeout(carregarPainelApostila, 2500);
      }).catch(function(e){ apg.disabled = false; $('apMsg').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
    });
    var ap = $('apAplicar');
    if(ap) ap.addEventListener('click', function(){
      ap.disabled = true; $('apMsg').innerHTML = '<p class="carregando">Aplicando a correção…</p>';
      api('corrigirApostila', {disciplinaId: histDisc, pedido: $('apCorr').value}).then(function(x){
        $('apMsg').innerHTML = '<div class="ok">Correção aplicada no capítulo ' + x.capitulo + ' (' + esc(x.titulo) + '), na ata dessa aula e no Google Docs.</div>';
        $('apCorr').value = ''; ap.disabled = false; carregarLinhaTempo();
      }).catch(function(e){ ap.disabled = false; $('apMsg').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
    });
  }).catch(function(e){ el.innerHTML = '<div class="caixa"><p class="erro">' + esc(e.message) + '</p></div>'; });
}

/* ================= TEMAS DA DISCIPLINA ================= */
function carregarAlertasTemas(){
  ESPERA_PRINCIPAL.then(function(){ return api('alertasTemas'); }).then(function(l){
    var el = $('alertasTemas'); if(!el || !l.length) return;
    el.innerHTML = '<div class="erro" style="margin-bottom:14px"><b>⚠ Tema(s) importante(s) com a turma indo mal</b> ' + ajuda('Aparece quando um tema marcado como ⭐ importante tem desempenho da turma abaixo de 50%, com pelo menos 5 respostas corrigidas. Vale retomar em sala; ele também tende a cair nas questões de revisão.') +
      l.map(function(a){ return '<br>• <b>' + esc(a.tema) + '</b> · ' + esc(a.disciplina) + ' · ' + a.nota + '% (' + a.respostas + ' respostas)'; }).join('') + '<br><span style="font-weight:normal">Vale retomar em sala.</span></div>';
  }).catch(function(){});
}
function corDesemp(d){ return d.nota === null ? 'c' : d.nota >= 70 ? 'v' : d.nota >= 50 ? 'a' : 'r'; }
var TEMAS = {disc: '', r: null, abertos: {}};
var NOMES_IMP = {alta: '⭐ importante', normal: 'normal', nao: 'não cobrar'};
function abrirTemas(discId){
  var el = $('painelTemas'); if(!el) return;
  if(TEMAS.disc !== discId) TEMAS.abertos = {};
  TEMAS.disc = discId;
  el.innerHTML = '<div class="caixa"><p class="carregando">Carregando temas…</p></div>';
  el.scrollIntoView({behavior:'smooth', block:'start'});
  api('temasDisciplina', {disciplinaId: discId}).then(function(r){
    if(r.precisaOrganizar){
      // primeira vez com temas soltos: organiza em grandes temas (1 chamada da IA)
      el.innerHTML = '<div class="caixa"><p class="carregando">Organizando os temas em grandes temas… (uma vez só, uns 20 segundos)</p></div>';
      return api('organizarTemas', {disciplinaId: discId}).catch(function(){ return r; });
    }
    return r;
  }).then(function(r){ TEMAS.r = r; desenharTemas(); })
    .catch(function(e){ el.innerHTML = '<div class="caixa"><p class="erro">' + esc(e.message) + '</p></div>'; });
}
function chipDesemp(d){ return '<span class="desemp ' + corDesemp(d) + '" title="' + d.respostas + ' resposta(s) corrigida(s)">' + (d.nota === null ? 'sem respostas' : d.nota + '%') + '</span>'; }
function detalheDesemp(d){
  var det = [];
  if(d.acertoF !== null) det.push('fechadas ' + d.acertoF + '%');
  if(d.mediaA !== null) det.push('abertas ' + (d.mediaA / 10).toFixed(1).replace('.', ','));
  return det.join(' · ');
}
function desenharTemas(){
  if(TEMAS.r && TEMAS.r.mapa) return desenharTemasMapa();
  var el = $('painelTemas'), r = TEMAS.r, discId = TEMAS.disc;
  var grupos = r.grupos, todosSub = r.temas;
  var linhaSub = function(t, g){
    var opcoes = (g ? [['herdar', 'segue o grande tema (' + NOMES_IMP[g.importancia] + ')']] : []).concat([['alta', NOMES_IMP.alta], ['normal', NOMES_IMP.normal], ['nao', NOMES_IMP.nao]]);
    var det = detalheDesemp(t.desempenho);
    return '<div class="temaLinha subtema" data-sub="' + esc(t.id) + '">' + setasTema(t.id) + '<span class="nome">' + esc(t.nome) + (t.prova && g && g.prova && g.prova !== t.prova ? ' <span class="tag t-azul">' + esc(t.prova) + '</span>' : t.prova && !g ? ' <span class="tag t-azul">' + esc(t.prova) + '</span>' : '') + (t.critico ? ' <span class="tag t-err">crítico</span>' : '') +
      (t.relevancia === 'alta' ? ' <span class="tag" style="background:#e6f4ea;color:#1a7a3c;border-color:#1a7a3c">🔑 central</span>' : t.relevancia === 'baixa' ? ' <span class="tag t-warn">📉 pouco cobrado</span>' : '') +
      '<br><span class="aviso" style="font-weight:normal">' + (t.aulas.length ? 'aula' + (t.aulas.length > 1 ? 's ' : ' ') + t.aulas.join(', ') : 'ainda sem aula neste semestre') + (det ? ' · ' + det : '') + '</span>' +
      (t.descricao ? '<br><span class="aviso" style="font-weight:normal;font-style:italic">o que cai: ' + esc(t.descricao) + '</span>' : '') +
      (t.relevMotivo ? '<br><span class="aviso" style="font-weight:normal">relevância (IA): ' + ({alta: 'central', media: 'média', baixa: 'pouco cobrado'}[t.relevancia] || t.relevancia) + ' · ' + esc(t.relevMotivo) + '</span>' : '') + '</span>' +
      chipDesemp(t.desempenho) +
      '<select data-imp="' + esc(t.id) + '" aria-label="Prioridade">' + opcoes.map(function(o){ return '<option value="' + o[0] + '"' + (t.importancia === o[0] || (!g && t.importancia === 'herdar' && o[0] === 'normal') ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
      '<button type="button" class="secundario mini" data-renomear="' + esc(t.id) + '">Renomear</button>' +
      '<select data-mover="' + esc(t.id) + '" aria-label="Mover para"><option value="">mover para…</option>' + grupos.filter(function(x){ return !g || x.id !== g.id; }).map(function(x){ return '<option value="' + esc(x.id) + '">' + esc(x.nome) + '</option>'; }).join('') + '</select>' +
      '<select data-juntar="' + esc(t.id) + '" aria-label="Juntar com"><option value="">juntar com…</option>' + todosSub.filter(function(x){ return x.id !== t.id; }).map(function(x){ return '<option value="' + esc(x.id) + '">' + esc(x.nome) + '</option>'; }).join('') + '</select>' +
      maisSubtema(t) + '</div>';
  };
  var blocoGrupo = function(g){
    var aberto = !!TEMAS.abertos[g.id];
    return '<div class="grupoTema" data-grupo="' + esc(g.id) + '"><div class="temaLinha" style="border-bottom:0">' + setasTema(g.id) +
      '<button type="button" class="link" data-abrir="' + esc(g.id) + '" style="font-size:15px;text-decoration:none" aria-expanded="' + aberto + '">' + (aberto ? '▾' : '▸') + '</button>' +
      '<span class="nome" style="cursor:pointer" data-abrir="' + esc(g.id) + '">' + (g.importancia === 'alta' ? '⭐ ' : '') + esc(g.nome) + (g.prova ? ' <span class="tag t-azul">' + esc(g.prova) + '</span>' : (g.importancia !== 'nao' ? ' <span class="tag t-cinza" title="Marque em Disciplinas → Editar em que prova cai">sem prova</span>' : '')) + (g.critico ? ' <span class="tag t-err">crítico</span>' : '') +
        '<br><span class="aviso" style="font-weight:normal">' + g.subtemas.length + ' subtema(s)' + (g.aulas.length ? ' · aulas ' + g.aulas.join(', ') : '') + '</span></span>' +
      chipDesemp(g.desempenho) +
      '<select data-impg="' + esc(g.id) + '" aria-label="Prioridade do grande tema">' + ['alta', 'normal', 'nao'].map(function(v){ return '<option value="' + v + '"' + (g.importancia === v ? ' selected' : '') + '>' + NOMES_IMP[v] + '</option>'; }).join('') + '</select>' +
      '<button type="button" class="secundario mini" data-renomear="' + esc(g.id) + '">Renomear</button>' +
      '<select data-juntar="' + esc(g.id) + '" aria-label="Juntar com"><option value="">juntar com…</option>' + grupos.filter(function(x){ return x.id !== g.id; }).map(function(x){ return '<option value="' + esc(x.id) + '">' + esc(x.nome) + '</option>'; }).join('') + '</select>' +
      maisGrupo(g, grupos) + '</div>' +
      '<div class="subtemas"' + (aberto ? '' : ' hidden') + '>' + (g.subtemas.length ? g.subtemas.map(function(t){ return linhaSub(t, g); }).join('') : '<p class="aviso" style="margin:6px 0 6px 28px">Nenhum subtema.</p>') + '</div></div>';
  };
  var h = '<div class="caixa"><div class="linha" style="border:0;padding:0"><h2 style="margin:0">Configurar prioridade dos temas · ' + esc(r.disciplina) + ' ' + ajuda('Os assuntos ficam em dois níveis: <b>grandes temas</b> (ex.: "Processos térmicos") e, dentro deles, <b>subtemas</b> (ex.: "Valor D e valor Z"). Clique no ▸ para ver os subtemas.<br><br>' +
    '<b>Prioridade:</b> marque o grande tema como <b>⭐ importante</b>, <b>normal</b> ou <b>não cobrar</b>. Cada subtema vem como <b>"segue o grande tema"</b>, mas você pode mudar só ele (por exemplo, um exemplo específico como "não cobrar"). As questões de revisão são sempre sobre um subtema, e variam os grandes temas quando há assunto suficiente.<br><br>' +
    '<b>Desempenho da turma</b> = acerto nas fechadas e nota média nas abertas (só respostas corrigidas); no grande tema é a soma dos subtemas. Verde: 70% ou mais · amarelo: 50 a 69% · vermelho: abaixo de 50%.<br><br>' +
    '<b>Ordem:</b> as setas ↑↓ põem os grandes temas e os subtemas na sequência do curso (é a ordem que o aluno vê no estudo e nas aulas em trilha).<br><br><b>⋯ mais:</b> "o que cai" (uma linha sua que vai para os prompts das questões do estudo e das aulas em trilha), as aulas que tratam do subtema, mudar de nível e apagar.<br><br>' +
    'As mudanças são salvas na hora; a lista se reorganiza quando o painel for aberto de novo. Ao copiar a disciplina para o próximo semestre, os temas e as prioridades vão junto (sem as notas).') + '</h2>' +
    '<button type="button" class="link" id="fecharTemas">fechar</button></div>';
  if(r.temBiblioteca >= 3) h += '<div class="convite" style="margin-top:10px;border-left-color:#2E62C6"><b>📚 Organizar os assuntos pela Biblioteca de aulas</b><p class="aviso" style="margin:4px 0 8px">A Biblioteca (' + r.temBiblioteca + ' aulas, na sua ordem) vira o mapa da disciplina: cada aula da Biblioteca é um assunto e cada tópico, um grande tema. As aulas gravadas e as questões passam a ser ligadas a ela, e os temas param de bagunçar a cada aula. Primeiro você vê a prévia; nada muda antes de aplicar, e dá para desfazer.</p><button type="button" class="mini" id="btMapaPrev">Ver a prévia</button><div id="mapaPrev"></div></div>';
  if(grupos.length || r.soltos.length) h += '<div class="botoes" style="margin-top:8px"><button type="button" class="secundario mini" id="btRecatalogar">🔄 Recatalogar nomes dos temas</button> ' +
    ajuda('A IA relê as atas, os resumos da gravação e a <b>apostila de referência</b> (se você enviou uma em "Estudo dos alunos") e propõe nomes com os <b>termos que você usa em aula</b> (ex.: "Valor D" em vez de "Tempo de redução decimal"). Também pode sugerir juntar temas repetidos.<br><br>Nada muda antes de você conferir: aparece a lista "antes → depois" para marcar o que aceita. Prioridades, questões, desempenho e o banco do estudo dirigido continuam ligados aos temas. Usa 1 chamada da IA.') +
    '</div><div id="recatalogo"></div>';
  if(r.pendentes.aulas || r.pendentes.questoes){
    h += '<div class="convite" style="margin-top:10px">' + (r.pendentes.aulas ? '<b>' + r.pendentes.aulas + ' aula(s)</b> com ata ainda sem temas identificados. ' : '') + (r.pendentes.questoes ? r.pendentes.questoes + ' questão(ões) sem tema. ' : '') +
      '<button type="button" class="mini" id="btIdentificar">Identificar temas agora</button> <span class="aviso">usa 1 chamada da IA para várias aulas de uma vez · também acontece sozinho quando você libera questões com revisão</span><div id="msgIdent"></div></div>';
  }
  if(!grupos.length && !r.soltos.length) h += '<p class="aviso" style="margin-top:10px">Nenhum tema ainda. Eles aparecem quando as aulas tiverem ata.</p>';
  h += grupos.map(blocoGrupo).join('');
  if(r.soltos.length) h += '<p class="grupoTitulo">Sem grande tema (' + r.soltos.length + ')</p>' + r.soltos.map(function(t){ return linhaSub(t, null); }).join('');
  h += '<div class="botoes" style="margin-top:14px"><input type="text" id="novoTema" placeholder="nome, ex.: Atividade de água" style="max-width:300px">' +
    '<select id="novoComo" style="width:auto;max-width:280px"><option value="grupo">criar como grande tema</option>' + grupos.map(function(g){ return '<option value="' + esc(g.id) + '">criar como subtema de ' + esc(g.nome) + '</option>'; }).join('') + '</select>' +
    '<button type="button" class="secundario mini" id="btNovoTema">+ Criar</button></div><div id="msgTemas"></div></div>';
  el.innerHTML = h;
  ligarPainelTemas();
  ligarExtrasTemas();
  ligarMapaPrevia();
}
// ---- mapa da Biblioteca: prévia e aplicação ----
function ligarMapaPrevia(){
  var b = $('btMapaPrev'); if(!b) return;
  b.addEventListener('click', function(){
    var box = $('mapaPrev'); b.disabled = true;
    box.innerHTML = '<p class="carregando">A IA está ligando cada assunto antigo à aula da Biblioteca correspondente… (até 1 minuto)</p>';
    api('mapaPrevia', {disciplinaId: TEMAS.disc}).then(function(p){
      var topicos = [], porTop = {};
      p.aulas.forEach(function(a){ if(!porTop[a.topico]){ porTop[a.topico] = []; topicos.push(a.topico); } porTop[a.topico].push(a); });
      var opc = topicos.map(function(t){ return '<optgroup label="' + esc(t) + '">' + porTop[t].map(function(a){ return '<option value="' + esc(a.id) + '">' + esc(a.titulo) + '</option>'; }).join('') + '</optgroup>'; }).join('');
      box.innerHTML = '<p style="margin:10px 0 4px"><b>' + p.ligados + ' de ' + p.total + '</b> assuntos antigos ligados a aulas da Biblioteca.</p>' +
        '<details open style="margin:6px 0"><summary class="link">Conferir e corrigir cada ligação</summary><div style="max-height:460px;overflow:auto;border:1px solid var(--linha);border-radius:8px;padding:6px 10px;margin-top:6px">' +
        p.itens.map(function(it){ return '<div style="padding:5px 0;border-bottom:1px dashed var(--linha)"><div style="font-size:13.5px"><b>' + esc(it.nome) + '</b>' + (it.grupo ? ' <span class="aviso">(' + esc(it.grupo) + ')</span>' : '') + '</div>' +
          '<select data-mapaaj="' + esc(it.id) + '" style="width:100%;max-width:520px"><option value="">— fica fora da Biblioteca —</option>' + opc.replace('value="' + esc(it.aula) + '"', 'value="' + esc(it.aula) + '" selected') + '</select></div>'; }).join('') + '</div></details>' +
        '<details open style="margin:6px 0"><summary class="link">Como fica o mapa (' + p.aulas.length + ' aulas)</summary><div style="max-height:420px;overflow:auto;border:1px solid var(--linha);border-radius:8px;padding:6px 10px;margin-top:6px">' +
        topicos.map(function(t){ return '<p style="margin:8px 0 2px"><b>' + esc(t) + '</b></p>' + porTop[t].map(function(a){ return '<div style="font-size:13.5px;padding:2px 0 2px 10px">▶ ' + esc(a.titulo) + (a.assuntos.length ? '<span class="aviso"> ← ' + a.assuntos.map(esc).join('; ') + '</span>' : '') + '</div>'; }).join(''); }).join('') + '</div></details>' +
        (p.fora.length ? '<details style="margin:6px 0"><summary class="link">Ficam "fora da Biblioteca" (' + p.fora.length + ')</summary><div class="aviso" style="padding:6px 10px">' + p.fora.map(function(f){ return esc(f.nome); }).join(' · ') + '<br>Eles continuam valendo (questões e estudo). Você liga cada um a uma aula quando quiser, e quando criar uma aula nova na Biblioteca o sistema tenta ligar sozinho.</div></details>' : '') +
        '<p class="aviso">As questões de sala, o banco do estudo e as respostas dos alunos passam junto para o assunto novo. A importância que você marcou vai junto.</p>' +
        '<div class="botoes"><button type="button" id="btMapaAplicar">Aplicar o mapa</button><button type="button" class="secundario" id="btMapaCancelar">Cancelar</button></div><div id="mapaMsg"></div>';
      $('btMapaCancelar').addEventListener('click', function(){ box.innerHTML = ''; b.disabled = false; });
      $('btMapaAplicar').addEventListener('click', function(){
        var x = $('btMapaAplicar'); x.disabled = true; $('mapaMsg').innerHTML = '<p class="carregando">Aplicando… (até 1 minuto)</p>';
        var aj = {}; box.querySelectorAll('[data-mapaaj]').forEach(function(sel){ aj[sel.dataset.mapaaj] = sel.value; });
        api('mapaAplicar', {disciplinaId: TEMAS.disc, ajustes: aj}).then(function(res){ TEMAS.abertos = {}; return recarregarTemas('✓ Mapa aplicado: ' + res.ligados + ' assuntos ligados às ' + res.aulas + ' aulas da Biblioteca; ' + res.fora + ' ficaram fora da Biblioteca.'); })
          .catch(function(e){ x.disabled = false; $('mapaMsg').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
      });
    }).catch(function(e){ b.disabled = false; box.innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
  });
}
// ---- aba Temas no modo "mapa = Biblioteca": só consulta e prioridade; a estrutura vem da Biblioteca ----
function desenharTemasMapa(){
  var el = $('painelTemas'), r = TEMAS.r, grupos = r.grupos, fora = r.soltos || [];
  var tagRel = function(t){ return t.relevancia === 'alta' ? ' <span class="tag" style="background:#e6f4ea;color:#1a7a3c;border-color:#1a7a3c">🔑 central</span>' : t.relevancia === 'baixa' ? ' <span class="tag t-warn">📉 pouco cobrado</span>' : ''; };
  var selImp = function(t, g){
    var opcoes = (g ? [['herdar', 'segue o tópico (' + NOMES_IMP[g.importancia] + ')']] : []).concat([['alta', NOMES_IMP.alta], ['normal', NOMES_IMP.normal], ['nao', NOMES_IMP.nao]]);
    return '<select data-imp="' + esc(t.id) + '" aria-label="Prioridade">' + opcoes.map(function(o){ return '<option value="' + o[0] + '"' + (t.importancia === o[0] || (!g && t.importancia === 'herdar' && o[0] === 'normal') ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>';
  };
  var info = function(t){
    var det = detalheDesemp(t.desempenho);
    return '<br><span class="aviso" style="font-weight:normal">' + (t.aulas.length ? 'dado na' + (t.aulas.length > 1 ? 's aulas ' : ' aula ') + t.aulas.join(', ') : 'ainda não dado em sala') + (det ? ' · ' + det : '') + '</span>' +
      (t.relevMotivo ? '<br><span class="aviso" style="font-weight:normal">relevância (IA): ' + ({alta: 'central', media: 'média', baixa: 'pouco cobrado'}[t.relevancia] || t.relevancia) + ' · ' + esc(t.relevMotivo) + '</span>' : '');
  };
  var linha = function(t, g){
    return '<div class="temaLinha subtema" data-sub="' + esc(t.id) + '"><span class="nome">▶ ' + esc(t.nome) + (t.prova && (!g || g.prova !== t.prova) ? ' <span class="tag t-azul">' + esc(t.prova) + '</span>' : '') + (t.critico ? ' <span class="tag t-err">crítico</span>' : '') + tagRel(t) + info(t) + '</span>' +
      chipDesemp(t.desempenho) + selImp(t, g) + maisSubtema(t, 'mapa') + '</div>';
  };
  var opcoesAulas = grupos.map(function(g){ return '<optgroup label="' + esc(g.nome) + '">' + g.subtemas.map(function(s){ return '<option value="' + esc(s.id) + '">' + esc(s.nome) + '</option>'; }).join('') + '</optgroup>'; }).join('');
  var linhaFora = function(t){
    return '<div class="temaLinha subtema" data-sub="' + esc(t.id) + '"><span class="nome">' + esc(t.nome) + (t.prova ? ' <span class="tag t-azul">' + esc(t.prova) + '</span>' : '') + tagRel(t) + info(t) + '</span>' + chipDesemp(t.desempenho) + selImp(t, null) +
      '<select data-ligarfora="' + esc(t.id) + '" aria-label="Ligar a uma aula da Biblioteca" style="max-width:260px"><option value="">ligar à aula da Biblioteca…</option>' + opcoesAulas + '</select>' + maisSubtema(t, 'fora') + '</div>';
  };
  var bloco = function(g){
    var aberto = !!TEMAS.abertos[g.id];
    return '<div class="grupoTema" data-grupo="' + esc(g.id) + '"><div class="temaLinha" style="border-bottom:0">' +
      '<button type="button" class="link" data-abrir="' + esc(g.id) + '" style="font-size:15px;text-decoration:none" aria-expanded="' + aberto + '">' + (aberto ? '▾' : '▸') + '</button>' +
      '<span class="nome" style="cursor:pointer" data-abrir="' + esc(g.id) + '">' + (g.importancia === 'alta' ? '⭐ ' : '') + esc(g.nome) + (g.prova ? ' <span class="tag t-azul">' + esc(g.prova) + '</span>' : (g.importancia !== 'nao' ? ' <span class="tag t-cinza" title="Marque em Disciplinas → Editar em que prova cai">sem prova</span>' : '')) +
        '<br><span class="aviso" style="font-weight:normal">' + g.subtemas.length + ' aula(s) da Biblioteca' + (g.aulas.length ? ' · dado nas aulas ' + g.aulas.join(', ') : '') + '</span></span>' +
      chipDesemp(g.desempenho) +
      '<select data-impg="' + esc(g.id) + '" aria-label="Prioridade do tópico">' + ['alta', 'normal', 'nao'].map(function(v){ return '<option value="' + v + '"' + (g.importancia === v ? ' selected' : '') + '>' + NOMES_IMP[v] + '</option>'; }).join('') + '</select></div>' +
      '<div class="subtemas"' + (aberto ? '' : ' hidden') + '>' + g.subtemas.map(function(t){ return linha(t, g); }).join('') + '</div></div>';
  };
  var h = '<div class="caixa"><div class="linha" style="border:0;padding:0"><h2 style="margin:0">Assuntos · ' + esc(r.disciplina) + ' ' + ajuda('Nesta disciplina, o <b>mapa dos assuntos é a Biblioteca de aulas</b>: cada tópico da Biblioteca é um grande tema e cada aula da Biblioteca é um assunto, na sua ordem. Para mudar nomes, ordem ou tópicos, organize a Biblioteca: aqui acompanha sozinho.<br><br><b>Depois de cada aula gravada</b>, a IA só diz quais aulas da Biblioteca você explicou (não inventa assunto). O que você deu e não existe na Biblioteca vai para <b>Fora da Biblioteca</b>.<br><br><b>Aula nova na Biblioteca</b>: de madrugada o sistema classifica a relevância, liga às aulas gravadas que já trataram do assunto e tenta ligar o que estava fora da Biblioteca. O botão "Organizar agora" faz isso na hora.<br><br><b>Prioridade</b> (⭐ importante, normal, não cobrar) vale para tudo: plano de estudo, revisão em aula e prova. A <b>relevância (IA)</b> é a opinião da IA sobre o quanto o assunto é cobrado na profissão; a sua prioridade vale por cima.') + '</h2>' +
    '<button type="button" class="link" id="fecharTemas">fechar</button></div>' +
    '<div class="botoes" style="margin-top:8px"><button type="button" class="secundario mini" id="btMapaOrg">🔄 Organizar agora</button><span class="aviso">liga o que está fora da Biblioteca, encaixa aulas novas e classifica a relevância (1 a 2 chamadas da IA)</span></div><div id="mapaOrgMsg"></div>' +
    '<div class="botoes" style="margin-top:4px"><button type="button" class="secundario mini" id="btMapaRev">🔍 Revisar "dado nas aulas"</button><span class="aviso">a IA relê cada aula gravada inteira e refaz quais aulas da Biblioteca você explicou (1 a 2 chamadas por aula gravada; só tira uma ligação se a conferência confirmar)</span></div><div id="mapaRevMsg"></div>';
  if(r.pendentes.aulas || r.pendentes.questoes){
    h += '<div class="convite" style="margin-top:10px">' + (r.pendentes.aulas ? '<b>' + r.pendentes.aulas + ' aula(s)</b> gravada(s) ainda sem ligar à Biblioteca. ' : '') + (r.pendentes.questoes ? r.pendentes.questoes + ' questão(ões) sem assunto. ' : '') +
      '<button type="button" class="mini" id="btIdentificar">Ligar agora</button> <span class="aviso">também acontece sozinho de madrugada e quando você libera questões com revisão</span><div id="msgIdent"></div></div>';
  }
  h += grupos.map(bloco).join('');
  if(fora.length) h += '<div class="convite" style="margin-top:14px"><b>📦 Fora da Biblioteca (' + fora.length + ')</b><p class="aviso" style="margin:4px 0 6px">Assuntos dados em sala que não estão em nenhuma aula da Biblioteca. Continuam valendo (questões e estudo). Ligue a uma aula, ou deixe até criar a aula na Biblioteca: o sistema tenta ligar sozinho.</p>' + fora.map(linhaFora).join('') + '</div>';
  if(r.podeDesfazerMapa) h += '<p class="aviso" style="margin-top:14px">Mapa pela Biblioteca ligado. <button type="button" class="link" id="btMapaDesfazer" style="font-size:13px">desfazer e voltar aos temas de antes</button></p>';
  h += '<div id="msgTemas"></div></div>';
  el.innerHTML = h;
  ligarPainelTemas();
  ligarExtrasTemas();
  el.querySelectorAll('[data-ligarfora]').forEach(function(s){ s.addEventListener('change', function(){
    if(!s.value) return; var de = s.dataset.ligarfora, alvo = s.options[s.selectedIndex].textContent;
    if(!window.confirm('Ligar este assunto à aula "' + alvo + '"? As questões, as aulas gravadas e as respostas dos alunos passam para ela.')){ s.value = ''; return; }
    s.disabled = true;
    api('ligarForaBiblioteca', {disciplinaId: TEMAS.disc, foraId: de, alvoId: s.value}).then(function(){ return recarregarTemas('✓ Ligado a "' + alvo + '".'); })
      .catch(function(e){ s.disabled = false; s.value = ''; $('msgTemas').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
  }); });
  var bo = $('btMapaOrg');
  if(bo) bo.addEventListener('click', function(){
    bo.disabled = true; $('mapaOrgMsg').innerHTML = '<p class="carregando">Organizando… (até 1 minuto)</p>';
    api('mapaOrganizarAgora', {disciplinaId: TEMAS.disc}).then(function(x){
      return recarregarTemas('✓ Organizado: ' + x.novasNoMapa + ' aula(s) nova(s) no mapa, ' + x.aulasNovasLigadas + ' ligada(s) a aulas gravadas, ' + x.foraLigados + ' assunto(s) de fora ligado(s), ' + x.classificados + ' classificado(s).');
    }).catch(function(e){ bo.disabled = false; $('mapaOrgMsg').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
  });
  var br = $('btMapaRev');
  if(br) br.addEventListener('click', function(){
    br.disabled = true; var msg = $('mapaRevMsg'), porAula = {}, linhas = [];
    msg.innerHTML = '<p class="carregando">Buscando as aulas gravadas…</p>';
    api('mapaRevisarAulas', {disciplinaId: TEMAS.disc}).then(function(x){
      var lista = x.gravadas || [], i = 0;
      if(!lista.length) throw new Error('Nenhuma aula gravada com ata nesta disciplina.');
      var passo = function(){
        if(i >= lista.length) return null;
        var lote = lista.slice(i, i + 1); i += 1;
        msg.innerHTML = '<p class="carregando">Relendo a aula ' + lote[0].numero + ' inteira (' + Math.min(i, lista.length) + ' de ' + lista.length + ')…</p>';
        var dado = function(b){ return b.como === 'explicou' || b.como === 'revisou'; };
        var ler = function(extra, tent){
          return api('mapaRevisarAulas', Object.assign({disciplinaId: TEMAS.disc, aulaIds: [lote[0].id]}, extra)).catch(function(e){ if(tent < 2) return ler(extra, tent + 1); throw e; });
        };
        var tentarLer = function(tent){ return ler({}, 0).then(function(y){ var a = (y.aulas || [])[0]; return a && !a.nova.length && a.atual.length && tent < 1 ? tentarLer(tent + 1) : y; }); };
        return tentarLer(0).then(function(y){
          var a = (y.aulas || [])[0]; if(!a || !a.nova.length) return passo();   // a IA não respondeu nada: a aula fica como está
          var fica = {}; a.nova.filter(dado).forEach(function(b){ fica[b.trilha] = true; });
          var duvida = a.atual.filter(function(b){ return !fica[b.trilha]; }).map(function(b){ return b.trilha; });
          var conf = duvida.length ? ler({conferir: duvida}, 0).then(function(z){ var c = (z.aulas || [])[0]; if(c) c.nova.filter(dado).forEach(function(b){ fica[b.trilha] = true; }); }).catch(function(){ duvida.forEach(function(t){ fica[t] = true; }); }) : Promise.resolve();
          return conf.then(function(){
            porAula[a.id] = Object.keys(fica);
            var antes = {}; a.atual.forEach(function(b){ antes[b.trilha] = b.titulo; });
            var saem = Object.keys(antes).filter(function(t){ return !fica[t]; }).map(function(t){ return antes[t]; });
            var entram = a.nova.filter(function(b){ return dado(b) && !antes[b.trilha]; }).map(function(b){ return b.titulo; });
            if(saem.length || entram.length) linhas.push('<li><b>Aula ' + a.numero + '</b>' + (a.tema ? ' (' + esc(a.tema) + ')' : '') + (saem.length ? '<br>− ' + saem.map(esc).join('; ') : '') + (entram.length ? '<br>+ ' + entram.map(esc).join('; ') : '') + '</li>');
            return passo();
          });
        });
      };
      return passo();
    }).then(function(){
      msg.innerHTML = '<p class="carregando">Gravando…</p>';
      return api('mapaRevisarAplicar', {disciplinaId: TEMAS.disc, porAula: porAula});
    }).then(function(z){
      return recarregarTemas('✓ Revisado: ' + z.assuntos + ' assunto(s) mudaram (' + z.tiradas + ' ligação(ões) tirada(s), ' + z.postas + ' posta(s)).').then(function(){
        if(linhas.length && $('mapaRevMsg')) $('mapaRevMsg').innerHTML = '<details class="aviso" style="margin:6px 0"><summary class="link">ver o que mudou em cada aula gravada</summary><ul style="margin:6px 0;padding-left:18px">' + linhas.join('') + '</ul></details>';
      });
    }).catch(function(e){ br.disabled = false; msg.innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
  });
  var bd = $('btMapaDesfazer');
  if(bd) bd.addEventListener('click', function(){
    if(!window.confirm('Desfazer o mapa pela Biblioteca e voltar aos temas de antes? As questões e respostas voltam para os temas antigos.')) return;
    bd.disabled = true;
    api('mapaDesfazer', {disciplinaId: TEMAS.disc}).then(function(){ TEMAS.abertos = {}; return recarregarTemas('Voltou aos temas de antes.'); }).catch(function(e){ bd.disabled = false; $('msgTemas').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
  });
}
// Recatalogar: mostra a proposta da IA ("antes → depois") e grava só o que o professor marcar
// ---- organização extra: ordem, o que cai, aulas, nível, apagar ----
function setasTema(id){ return '<span style="display:inline-flex;flex-direction:column;gap:2px;margin-right:6px"><button type="button" class="secundario mini" data-ordem="' + esc(id) + '" data-dir="cima" title="subir" aria-label="subir" style="padding:0 7px;line-height:1.3">↑</button><button type="button" class="secundario mini" data-ordem="' + esc(id) + '" data-dir="baixo" title="descer" aria-label="descer" style="padding:0 7px;line-height:1.3">↓</button></span>'; }
function maisSubtema(t, noMapa){
  var aulas = (TEMAS.r.aulasDisc || []);
  return '<details class="maisTema" style="flex-basis:100%;width:100%;margin:6px 0 2px"><summary class="link" style="font-size:13px">⋯ mais</summary><div style="padding:8px 0 4px">' +
    '<label class="rot" for="desc_' + esc(t.id) + '">O que cai neste subtema <span class="aviso" style="font-weight:normal">(vai para os prompts das questões; diga também o que NÃO cobrar)</span></label>' +
    '<textarea id="desc_' + esc(t.id) + '" maxlength="500" style="min-height:52px" placeholder="ex.: leitura do gráfico, regiões I/II/III, histerese; não cobrar a equação do BET">' + esc(t.descricao || '') + '</textarea>' +
    '<div class="botoes" style="margin-top:4px"><button type="button" class="mini" data-desc="' + esc(t.id) + '">Salvar o que cai</button></div>' +
    '<p class="rot" style="margin:10px 0 4px">Aulas que tratam deste subtema</p>' +
    (aulas.length ? '<div style="max-height:180px;overflow:auto;border:1px solid var(--linha);border-radius:8px;padding:4px 8px">' + aulas.map(function(a){ return '<label style="display:flex;gap:6px;align-items:flex-start;font-size:13.5px;margin:3px 0;cursor:pointer"><input type="checkbox" data-aulatema="' + esc(t.id) + '" value="' + esc(a.id) + '"' + ((t.aulaIds || []).indexOf(a.id) !== -1 ? ' checked' : '') + ' style="width:15px;height:15px;margin-top:2px"> Aula ' + a.numero + ' · ' + esc(a.tema || 'sem tema') + '</label>'; }).join('') + '</div>' +
      '<div class="botoes" style="margin-top:4px"><button type="button" class="mini" data-salvaraulas="' + esc(t.id) + '">Salvar as aulas</button><span class="aviso">o estudo dirigido só libera o subtema que tem aula dada ligada</span></div>' : '<p class="aviso">Ainda não há aulas nesta disciplina.</p>') +
    (noMapa ? (noMapa === 'fora' ? '<div class="botoes" style="margin-top:10px"><button type="button" class="secundario mini" data-apagartema="' + esc(t.id) + '">Apagar</button></div>' : '') + '</div></details>' :
    '<div class="botoes" style="margin-top:10px"><button type="button" class="secundario mini" data-promover="' + esc(t.id) + '">⬆ Virar grande tema</button><button type="button" class="secundario mini" data-apagartema="' + esc(t.id) + '">Apagar</button></div></div></details>');
}
function maisGrupo(g, grupos){
  if(g.subtemas.length) return '';
  return '<details class="maisTema" style="flex-basis:100%;width:100%;margin:6px 0 2px"><summary class="link" style="font-size:13px">⋯ mais</summary><div class="botoes" style="padding:6px 0">' +
    '<select data-rebaixar="' + esc(g.id) + '" style="width:auto"><option value="">⬇ virar subtema de…</option>' + grupos.filter(function(x){ return x.id !== g.id; }).map(function(x){ return '<option value="' + esc(x.id) + '">' + esc(x.nome) + '</option>'; }).join('') + '</select>' +
    '<button type="button" class="secundario mini" data-apagartema="' + esc(g.id) + '">Apagar</button></div></details>';
}
// relê os temas sem pular para o topo (mantém os grandes temas abertos)
function recarregarTemas(msg){
  var discId = TEMAS.disc, y = window.scrollY;
  return api('temasDisciplina', {disciplinaId: discId}).then(function(r){ TEMAS.r = r; desenharTemas(); window.scrollTo(0, y); if(msg) $('msgTemas').innerHTML = '<div class="ok">' + msg + '</div>'; });
}
function ligarExtrasTemas(){
  var el = $('painelTemas'), discId = TEMAS.disc;
  var erro = function(e){ $('msgTemas').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; $('msgTemas').scrollIntoView({behavior: 'smooth', block: 'nearest'}); };
  el.querySelectorAll('[data-ordem]').forEach(function(b){ b.addEventListener('click', function(){
    el.querySelectorAll('[data-ordem]').forEach(function(x){ x.disabled = true; });
    api('moverOrdemTema', {disciplinaId: discId, id: b.dataset.ordem, direcao: b.dataset.dir}).then(function(){ return recarregarTemas(); }).catch(function(e){ el.querySelectorAll('[data-ordem]').forEach(function(x){ x.disabled = false; }); erro(e); });
  }); });
  el.querySelectorAll('[data-desc]').forEach(function(b){ b.addEventListener('click', function(){
    var id = b.dataset.desc; b.disabled = true;
    api('salvarTema', {disciplinaId: discId, tema: {id: id, descricao: $('desc_' + id).value}}).then(function(){ return recarregarTemas('✓ "O que cai" salvo.'); }).catch(function(e){ b.disabled = false; erro(e); });
  }); });
  el.querySelectorAll('[data-salvaraulas]').forEach(function(b){ b.addEventListener('click', function(){
    var id = b.dataset.salvaraulas, ids = Array.prototype.map.call(el.querySelectorAll('[data-aulatema="' + id + '"]:checked'), function(c){ return c.value; });
    b.disabled = true;
    api('salvarTema', {disciplinaId: discId, tema: {id: id, aulas: ids}}).then(function(){ return recarregarTemas('✓ Aulas do subtema salvas.'); }).catch(function(e){ b.disabled = false; erro(e); });
  }); });
  el.querySelectorAll('[data-promover]').forEach(function(b){ b.addEventListener('click', function(){
    var x = acharTema(b.dataset.promover);
    if(!confirm('"' + x.t.nome + '" vira um grande tema novo, com ele mesmo como primeiro subtema (as questões, aulas e o estudo continuam ligados). Seguir?')) return;
    b.disabled = true;
    api('nivelTema', {disciplinaId: discId, id: x.t.id, acao: 'promover'}).then(function(){ return recarregarTemas('✓ "' + x.t.nome + '" agora é um grande tema.'); }).catch(function(e){ b.disabled = false; erro(e); });
  }); });
  el.querySelectorAll('[data-rebaixar]').forEach(function(s){ s.addEventListener('change', function(){
    if(!s.value) return; var x = acharTema(s.dataset.rebaixar), d = acharTema(s.value);
    if(!confirm('"' + x.t.nome + '" vira subtema de "' + d.t.nome + '"?')){ s.value = ''; return; }
    s.disabled = true;
    api('nivelTema', {disciplinaId: discId, id: x.t.id, acao: 'rebaixar', alvo: s.value}).then(function(){ TEMAS.abertos[s.value] = true; return recarregarTemas('✓ "' + x.t.nome + '" agora é subtema de "' + d.t.nome + '".'); }).catch(function(e){ s.disabled = false; s.value = ''; erro(e); });
  }); });
  el.querySelectorAll('[data-apagartema]').forEach(function(b){ b.addEventListener('click', function(){
    var x = acharTema(b.dataset.apagartema);
    if(!confirm('Apagar "' + x.t.nome + '"?')) return;
    b.disabled = true;
    api('apagarTema', {disciplinaId: discId, id: x.t.id}).then(function(){ return recarregarTemas('✓ "' + x.t.nome + '" apagado.'); }).catch(function(e){ b.disabled = false; erro(e); });
  }); });
}
function recatalogarTemas(bt){
  var caixa = $('recatalogo'), discId = TEMAS.disc;
  bt.disabled = true;
  caixa.innerHTML = '<p class="carregando">Relendo as aulas' + ' e a apostila… (uns 30 segundos)</p>';
  api('revisarNomesTemas', {disciplinaId: discId}).then(function(p){
    bt.disabled = false;
    if(!p.mudancas.length){ caixa.innerHTML = '<div class="ok">A IA achou os nomes atuais adequados; nada a mudar.</div>'; return; }
    var linha = function(m, i){
      var acao = m.juntarEm ? 'juntar em <b>' + esc(m.juntarEmNome) + '</b>' : '<b>' + esc(m.depois) + '</b>';
      return '<label style="display:flex;gap:8px;align-items:flex-start;padding:6px 0;border-bottom:1px solid var(--linha,#e5e5e5);cursor:pointer;font-size:14px">' +
        '<input type="checkbox" data-rc="' + i + '" checked style="width:17px;height:17px;margin-top:2px;flex:none"><span>' +
        (m.grupo ? '<span class="tag">grande tema</span> ' : '') + esc(m.antes) + ' → ' + acao +
        (m.grupoNome ? ' <span class="aviso">· ' + esc(m.grupoNome) + '</span>' : '') +
        (m.motivo ? '<br><span class="aviso">' + esc(m.motivo) + '</span>' : '') + '</span></label>';
    };
    caixa.innerHTML = '<div class="chamada" style="margin-top:8px"><p style="margin-top:0"><b>' + p.mudancas.length + ' sugestão(ões)</b> a partir de ' + p.aulas + ' aula(s)' + (p.usouApostila ? ' e da apostila' : ' (sem apostila de referência)') + '. Desmarque o que não quiser.</p>' +
      p.mudancas.map(linha).join('') +
      '<div class="botoes"><button type="button" class="mini" id="rcAplicar">Aplicar as marcadas</button><button type="button" class="secundario mini" id="rcCancelar">Cancelar</button></div><div id="rcMsg"></div></div>';
    $('rcCancelar').addEventListener('click', function(){ caixa.innerHTML = ''; });
    $('rcAplicar').addEventListener('click', function(){
      var marcadas = p.mudancas.filter(function(m, i){ return caixa.querySelector('[data-rc="' + i + '"]').checked; });
      if(!marcadas.length){ caixa.innerHTML = ''; return; }
      $('rcAplicar').disabled = true; $('rcMsg').innerHTML = '<p class="carregando">Gravando…</p>';
      api('aplicarNomesTemas', {disciplinaId: discId, mudancas: marcadas}).then(function(x){
        TEMAS.r = x; desenharTemas();
        $('msgTemas').innerHTML = '<div class="ok">' + marcadas.length + ' mudança(s) aplicada(s).</div>';
      }).catch(function(e){ $('rcAplicar').disabled = false; $('rcMsg').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
    });
  }).catch(function(e){ bt.disabled = false; caixa.innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
}
// procura um subtema ou grande tema no modelo local
function acharTema(id){
  var r = TEMAS.r, achado = null;
  r.grupos.forEach(function(g){ if(g.id === id) achado = {tipo: 'grupo', t: g}; g.subtemas.forEach(function(s){ if(s.id === id) achado = {tipo: 'sub', t: s, g: g}; }); });
  r.soltos.forEach(function(s){ if(s.id === id) achado = {tipo: 'sub', t: s, g: null}; });
  return achado;
}
function ligarPainelTemas(){
  var el = $('painelTemas'), discId = TEMAS.disc, r = TEMAS.r;
  var erro = function(e){ $('msgTemas').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; };
  var salvo = function(alvo){ var ok = document.createElement('span'); ok.className = 'aviso'; ok.textContent = ' ✓ salvo'; alvo.after(ok); setTimeout(function(){ ok.remove(); }, 2000); };
  $('fecharTemas').addEventListener('click', function(){ el.innerHTML = ''; });
  el.querySelectorAll('[data-abrir]').forEach(function(b){ b.addEventListener('click', function(){
    var id = b.dataset.abrir, bloco = el.querySelector('[data-grupo="' + id + '"]');
    TEMAS.abertos[id] = !TEMAS.abertos[id];
    bloco.querySelector('.subtemas').hidden = !TEMAS.abertos[id];
    var seta = bloco.querySelector('button[data-abrir]'); seta.textContent = TEMAS.abertos[id] ? '▾' : '▸'; seta.setAttribute('aria-expanded', String(TEMAS.abertos[id]));
  }); });
  var br = $('btRecatalogar');
  if(br) br.addEventListener('click', function(){ recatalogarTemas(br); });
  var bi = $('btIdentificar');
  if(bi) bi.addEventListener('click', function(){ bi.disabled = true; $('msgIdent').innerHTML = '<p class="carregando">Lendo as atas… (uns 20 segundos)</p>';
    api('identificarTemas', {disciplinaId: discId}).then(function(x){ TEMAS.r = x; desenharTemas(); }).catch(function(e){ bi.disabled = false; $('msgIdent').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; }); });
  // prioridade: salva na hora, sem recarregar a lista
  el.querySelectorAll('[data-imp],[data-impg]').forEach(function(s){ s.addEventListener('change', function(){
    var id = s.dataset.imp || s.dataset.impg, x = acharTema(id); s.disabled = true;
    api('salvarTema', {disciplinaId: discId, tema: {id: id, importancia: s.value}}).then(function(){
      s.disabled = false; x.t.importancia = s.value; salvo(s);
      if(x.tipo === 'grupo'){   // atualiza o texto "segue o grande tema (…)" dos subtemas
        el.querySelectorAll('[data-grupo="' + id + '"] [data-imp] option[value="herdar"]').forEach(function(o){ o.textContent = 'segue o grande tema (' + NOMES_IMP[s.value] + ')'; });
      }
    }).catch(function(e){ s.disabled = false; erro(e); });
  }); });
  el.querySelectorAll('[data-renomear]').forEach(function(b){ b.addEventListener('click', function(){
    var x = acharTema(b.dataset.renomear); var n = window.prompt('Novo nome:', x.t.nome); if(!n || n.trim() === x.t.nome) return;
    api('salvarTema', {disciplinaId: discId, tema: {id: x.t.id, nome: n.trim()}}).then(function(){
      x.t.nome = n.trim(); var nm = b.closest('.temaLinha').querySelector('.nome'); nm.firstChild.textContent = (x.tipo === 'grupo' && x.t.importancia === 'alta' ? '⭐ ' : '') + n.trim(); salvo(b);
    }).catch(erro);
  }); });
  el.querySelectorAll('[data-mover]').forEach(function(s){ s.addEventListener('change', function(){
    if(!s.value) return; var x = acharTema(s.dataset.mover), destino = acharTema(s.value).t; s.disabled = true;
    api('salvarTema', {disciplinaId: discId, tema: {id: x.t.id, pai: destino.id}}).then(function(){
      s.closest('.temaLinha').innerHTML = '<span class="aviso">✓ "' + esc(x.t.nome) + '" foi para "' + esc(destino.nome) + '".</span>';
      if(x.g) x.g.subtemas = x.g.subtemas.filter(function(y){ return y.id !== x.t.id; }); else r.soltos = r.soltos.filter(function(y){ return y.id !== x.t.id; });
      x.t.pai = destino.id; destino.subtemas.push(x.t);
    }).catch(function(e){ s.disabled = false; s.value = ''; erro(e); });
  }); });
  el.querySelectorAll('[data-juntar]').forEach(function(s){ s.addEventListener('change', function(){
    if(!s.value) return;
    var x = acharTema(s.dataset.juntar), y = acharTema(s.value);
    if(!window.confirm('Juntar "' + x.t.nome + '" dentro de "' + y.t.nome + '"?' + (x.tipo === 'grupo' ? ' Os subtemas de "' + x.t.nome + '" passam para "' + y.t.nome + '".' : ' As questões e aulas passam para "' + y.t.nome + '".'))){ s.value = ''; return; }
    s.disabled = true;
    api('juntarTemas', {disciplinaId: discId, de: x.t.id, para: y.t.id}).then(function(){
      var alvo = x.tipo === 'grupo' ? s.closest('.grupoTema') : s.closest('.temaLinha');
      alvo.innerHTML = '<span class="aviso">✓ "' + esc(x.t.nome) + '" foi juntado em "' + esc(y.t.nome) + '".</span>';
      el.querySelectorAll('option[value="' + x.t.id + '"]').forEach(function(o){ o.remove(); });
    }).catch(function(e){ s.disabled = false; s.value = ''; erro(e); });
  }); });
  if($('btNovoTema')) $('btNovoTema').addEventListener('click', function(){
    var n = $('novoTema').value.trim(), como = $('novoComo').value; if(!n) return;
    var t = como === 'grupo' ? {nome: n, grupo: true} : {nome: n, pai: como};
    api('salvarTema', {disciplinaId: discId, tema: t}).then(function(x){
      // entra no fim da lista (grande tema) ou no fim do grupo (subtema), sem reorganizar o resto
      var vazio = {respostas: 0, nota: null, acertoF: null, mediaA: null};
      if(como === 'grupo'){
        r.grupos.push({id: x.id, nome: n, importancia: 'normal', desempenho: vazio, critico: false, aulas: [], subtemas: []});
      } else {
        var g = r.grupos.filter(function(y){ return y.id === como; })[0];
        var novo = {id: x.id, nome: n, pai: como, importancia: 'herdar', efetiva: g ? g.importancia : 'normal', aulas: [], desempenho: vazio, critico: false};
        if(g){ g.subtemas.push(novo); TEMAS.abertos[g.id] = true; }
        r.temas.push(novo);
      }
      desenharTemas();
      var alvo = $('painelTemas').querySelector('[data-sub="' + x.id + '"],[data-grupo="' + x.id + '"]');
      if(alvo){ alvo.scrollIntoView({behavior:'smooth', block:'center'}); alvo.style.background = '#fff8dc'; setTimeout(function(){ alvo.style.background = ''; }, 2500); }
      $('msgTemas').innerHTML = '<div class="ok">✓ "' + esc(n) + '" criado ' + (como === 'grupo' ? 'como grande tema' : 'como subtema') + '. Já pode definir a prioridade.</div>';
    }).catch(erro);
  });
}

/* ================= DISCIPLINAS ================= */
function desenharDisciplinas(){
  var el = $('listaDisc'), ds = resumo.disciplinas;
  if(!ds.length){ el.innerHTML = '<div class="caixa"><p>Nenhuma disciplina ainda. Crie a primeira, por exemplo "Conservação de Alimentos".</p></div>'; return; }
  var at = ds.filter(function(d){ return d.ativa; }), arq = ds.filter(function(d){ return !d.ativa; });
  var porSem = {};
  arq.forEach(function(d){ (porSem[d.semestre] = porSem[d.semestre] || []).push(d); });
  var sems = Object.keys(porSem).sort().reverse();
  el.innerHTML = (at.length ? '<div class="listaDiscs">' + at.map(cartaoDisc).join('') + '</div>' : '<div class="caixa"><p>Nenhuma disciplina em andamento. Crie uma nova ou reative uma encerrada.</p></div>') +
    (arq.length ? '<details class="caixa encerradas"><summary>📦 Ver disciplinas encerradas (' + arq.length + ')</summary>' +
      '<p class="aviso" style="margin-top:8px">Ficam guardadas para consulta (notas, histórico e apostila), fora dos cálculos e do carregamento do site.</p>' +
      sems.map(function(sem){ return '<p class="grupoTitulo">' + esc(sem) + '</p>' + porSem[sem].map(cartaoEncerrada).join(''); }).join('') +
      '</details>' : '');
  el.querySelectorAll('[data-editar]').forEach(function(b){ b.addEventListener('click', function(){ abrirForm(discPorId(b.dataset.editar)); }); });
  el.querySelectorAll('[data-copiar]').forEach(function(b){ b.addEventListener('click', function(){
    var d = discPorId(b.dataset.copiar);
    if(b.dataset.conf !== '1'){ b.dataset.conf = '1'; b.textContent = 'Confirmar: criar ' + d.nome + ' no próximo semestre com as mesmas configurações'; return; }
    b.disabled = true;
    api('copiarDisciplina', {id: d.id}).then(function(x){
      return carregarResumo().then(function(){
        $('listaDisc').insertAdjacentHTML('afterbegin', '<div class="ok">Criada <b>' + esc(d.nome) + ' · ' + esc(x.semestre) + '</b> com as mesmas configurações, glossário, composição da nota e pasta de material. Os alunos precisam se inscrever de novo. Se quiser, arquive a do semestre anterior.</div>');
      });
    }).catch(function(e){ b.disabled = false; b.dataset.conf = ''; b.textContent = 'Copiar para o próximo semestre'; erroGeral(e.message); });
  }); });
  // encerrar: move os dados para o arquivo do semestre (pede confirmação)
  el.querySelectorAll('[data-arquivar]').forEach(function(b){ b.addEventListener('click', function(){
    var d = discPorId(b.dataset.arquivar);
    if(b.dataset.conf !== '1'){ b.dataset.conf = '1'; b.textContent = 'Confirmar: encerrar e mover para o Arquivo ' + d.semestre; return; }
    b.disabled = true; b.textContent = 'Movendo para o arquivo… (pode levar até 1 minuto)';
    api('arquivarDisciplina', {id: d.id}).then(function(x){
      return carregarResumo().then(function(){
        $('listaDisc').insertAdjacentHTML('afterbegin', '<div class="ok"><b>' + esc(d.nome) + ' · ' + esc(d.semestre) + '</b> foi para o arquivo (<a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.arquivo) + '</a>). Continua em "Ver disciplinas encerradas" para consulta.</div>');
      });
    }).catch(function(e){ b.disabled = false; b.dataset.conf = ''; b.textContent = b.dataset.rotulo || 'Encerrar e arquivar'; erroGeral(e.message); });
  }); });
  el.querySelectorAll('[data-desarquivar]').forEach(function(b){ b.addEventListener('click', function(){
    var d = discPorId(b.dataset.desarquivar);
    if(b.dataset.conf !== '1'){ b.dataset.conf = '1'; b.textContent = 'Confirmar: trazer de volta para o semestre em curso'; return; }
    b.disabled = true; b.textContent = 'Trazendo de volta… (pode levar até 1 minuto)';
    api('desarquivarDisciplina', {id: d.id}).then(carregarResumo)
      .catch(function(e){ b.disabled = false; b.dataset.conf = ''; b.textContent = 'Reativar'; erroGeral(e.message); });
  }); });
  el.querySelectorAll('[data-vernotas]').forEach(function(b){ b.addEventListener('click', function(){ escolherDisc(b.dataset.vernotas); abrirAba('notas'); }); });
  el.querySelectorAll('[data-verhist]').forEach(function(b){ b.addEventListener('click', function(){ escolherDisc(b.dataset.verhist); abrirAba('hist'); }); });
  el.insertAdjacentHTML('afterbegin', '<div id="alertasTemas"></div><div id="painelTemas"></div>');
  el.querySelectorAll('[data-temas]').forEach(function(b){ b.addEventListener('click', function(){ abrirTemas(b.dataset.temas); }); });
  el.querySelectorAll('[data-recado]').forEach(function(b){ b.addEventListener('click', function(){ abrirMensagens(b.dataset.recado); }); });
  carregarAlertasTemas();
  el.querySelectorAll('[data-ativar]').forEach(function(b){
    b.addEventListener('click', function(){
      b.disabled = true;
      api('ativarDisciplina', {id: b.dataset.ativar, ativa: b.dataset.valor === '1'}).then(carregarResumo).catch(function(e){ b.disabled = false; erroGeral(e.message); });
    });
  });
}

var NOMES_TIPO = {aulas: 'Exercícios em aula', prova: 'Prova', trabalho: 'Trabalho'};
function resumoEtapa(e){
  var itens = (e.itens || []).filter(function(it){ return Number(it.valor) > 0; });
  return esc(e.nome) + ' = ' + (itens.length ? itens.map(function(it){ return esc(it.nome) + ' (' + nota10(it.valor) + ')'; }).join(' + ') : 'sem itens');
}

var RIGOR_NOMES = ['', 'Bem flexível', 'Flexível', 'Padrão', 'Rigoroso', 'Muito rigoroso'];

function cartaoDisc(d){
  var etapas = (d.composicao && d.composicao.etapas) || [];
  var gl = d.glossario || [];
  return '<div class="caixa" style="margin-bottom:18px"><h3>' + esc(d.nome) + '</h3>' +
    '<p class="aviso">' + esc(d.semestre) + ' · ' + d.aprovados + ' aluno(s) inscrito(s)' + (d.pendentes ? ' · <b style="color:#c62828">' + d.pendentes + ' pendente(s)</b>' : '') +
      (d.material_url ? ' · <a class="link" style="font-size:12.5px" href="' + esc(d.material_url) + '" target="_blank" rel="noopener">📁 pasta de material</a>' : ' · sem pasta de material') + '</p>' +
    '<p class="grupoTitulo" style="margin-top:10px">Questões em aula</p>' +
    '<div class="cfg"><span>Aula</span><span>' + d.tempos + ' × 50 min · prazo ' + d.prazo_padrao + ' min</span>' +
    '<span>Por liberação</span><span>' + d.qtd_fechadas + ' fechada(s) + ' + d.qtd_abertas + ' aberta(s) · peso ' + d.peso_fechadas + '/' + (100 - d.peso_fechadas) + '</span>' +
    '<span>Presença mínima</span><span>' + d.presenca_min + '%</span>' +
    '<span>Tempo para responder</span><span>' + (d.tempo_resposta ? 'fechada ' + d.tempo_resposta + ' min' : 'fechada sem limite') + ' · ' + (d.tempo_aberta ? 'aberta ' + d.tempo_aberta + ' min' : 'aberta sem limite') + '</span>' +
    '<span>Piores notas</span><span>' + (d.descartar_piores ? 'descartadas acima do mínimo de presença' : 'não descartadas') + '</span>' +
    '<span>Resumo das aulas</span><span>' + (d.apostila_auto ? 'automática aos sábados' : 'só quando você pedir') + '</span>' +
    '<span>Revisão</span><span>' + (d.rev_fechadas || d.rev_abertas ? (d.rev_fechadas ? d.rev_fechadas + ' fechada(s)' : '') + (d.rev_fechadas && d.rev_abertas ? ' + ' : '') + (d.rev_abertas ? d.rev_abertas + ' aberta(s)' : '') + ' de aulas anteriores' : 'sem questões de revisão') + '</span>' +
    '<span>Correção das abertas</span><span>' + RIGOR_NOMES[d.rigor || 3] + (d.explicar_alts === false ? '' : ' · explica as alternativas') + '</span></div>' +
    '<p class="aviso" style="margin-top:6px">' + (d.orientacoes ? '<span title="' + esc(d.orientacoes) + '">Orientações: definidas</span>' : 'Sem orientações fixas') + ' · ' +
      (gl.length ? 'Glossário: ' + gl.length + ' termo(s)' : 'Sem glossário') + '</p>' +
    '<p class="grupoTitulo" style="margin-top:10px">Composição da nota</p>' +
    '<p style="font-size:13.5px;margin:0">' + etapas.map(resumoEtapa).join('<br>') + '</p>' +
    (etapas.length > 1 ? '<p class="aviso" style="margin-top:4px">Média final: ' + (pesosIguais(etapas) ? 'média simples das etapas' : 'média ponderada (' + etapas.map(function(e){ return esc(e.nome) + ' peso ' + nota10(e.peso); }).join(', ') + ')') + '</p>' : '') +
    '<div class="botoes"><button type="button" class="secundario mini" data-editar="' + esc(d.id) + '">Editar</button>' +
    '<button type="button" class="secundario mini" data-temas="' + esc(d.id) + '">🧩 Configurar prioridade dos temas</button>' +
    '<button type="button" class="secundario mini" data-copiar="' + esc(d.id) + '">Copiar para o próximo semestre</button>' +
    '<button type="button" class="secundario mini" data-recado="' + esc(d.id) + '">📣 Aviso à turma</button>' +
    '<button type="button" class="secundario mini" data-arquivar="' + esc(d.id) + '" data-rotulo="Encerrar e arquivar">Encerrar e arquivar</button></div>' +
    '<div data-recadobox="' + esc(d.id) + '"></div></div>';
}
// Cartão compacto de uma disciplina encerrada
function cartaoEncerrada(d){
  return '<div class="cartao"><div class="l1"><span>' + esc(d.nome) + ' · ' + esc(d.semestre) + '</span>' +
    (d.arquivada ? '<span class="tag t-cinza">no arquivo</span>' : '<span class="tag t-warn">encerrada</span>') + '</div>' +
    '<div class="l2">' + d.aprovados + ' aluno(s)' + (d.arquivada ? '' : ' · os dados ainda estão na planilha principal') + '</div>' +
    '<div class="botoes" style="margin-top:8px">' +
    '<button type="button" class="mini" data-vernotas="' + esc(d.id) + '">Ver notas</button>' +
    '<button type="button" class="secundario mini" data-verhist="' + esc(d.id) + '">Ver histórico</button>' +
    '<button type="button" class="secundario mini" data-temas="' + esc(d.id) + '">🧩 Configurar prioridade dos temas</button>' +
    '<button type="button" class="secundario mini" data-copiar="' + esc(d.id) + '">Copiar para o próximo semestre</button>' +
    (d.arquivada ? '<button type="button" class="secundario mini" data-desarquivar="' + esc(d.id) + '">Reativar</button>'
      : '<button type="button" class="secundario mini" data-arquivar="' + esc(d.id) + '" data-rotulo="Mover para o arquivo">Mover para o arquivo</button>' +
        '<button type="button" class="secundario mini" data-ativar="' + esc(d.id) + '" data-valor="1">Reativar</button>') +
    '</div></div>';
}

$('btNovaDisc').addEventListener('click', function(){ abrirForm(null); });

function itensNovos(n){
  return [{id:'', tipo:'prova', nome:'Prova ' + n, valor:8}, {id:'', tipo:'trabalho', nome:'Trabalho', valor:0}, {id:'', tipo:'aulas', nome:'Exercícios em aula', valor:2}];
}
function lerSemestre(s){
  var m = String(s || '').match(/^\s*([12])\s*-\s*(\d{4})\s*$/);
  if(m) return {n: m[1], ano: m[2]};
  var d = new Date(); return {n: d.getMonth() < 6 ? '1' : '2', ano: String(d.getFullYear())};
}

var etapasEdit = [], GRUPOS_FORM = null;
function abrirForm(d){
  // clique em "+ Nova disciplina" antes de as disciplinas chegarem do servidor: espera chegar e abre
  // (antes dava erro na tela "Cannot read properties of null (reading 'padrao')" e nada abria; registro de 13/12/2026)
  if(!resumo){ carregarResumo().then(function(){ if(resumo) abrirForm(d); }); return; }
  var p = resumo.padrao, v = d || {nome:'', semestre:'', tempos:p.tempos, prazo_padrao:p.prazo_padrao,
    presenca_min:p.presenca_min, tempo_resposta:p.tempo_resposta, tempo_aberta:p.tempo_aberta, descartar_piores:p.descartar_piores !== false, apostila_auto:false,
    rigor:3, rev_fechadas:0, rev_abertas:0, rev_janela:0, explicar_alts:true, qtd_fechadas:p.qtd_fechadas, qtd_abertas:p.qtd_abertas, peso_fechadas:p.peso_fechadas, orientacoes:'', glossario:[],
    composicao:{etapas:[{id:'', nome:'P1', peso:1, fim:'', itens:itensNovos(1)}, {id:'', nome:'P2', peso:1, fim:'', itens:itensNovos(2)}]}};
  etapasEdit = JSON.parse(JSON.stringify((v.composicao && v.composicao.etapas) || []));
  // assuntos (grandes temas) da disciplina, para marcar o que cai em cada prova
  GRUPOS_FORM = null;
  if(d && d.id) api('temasDisciplina', {disciplinaId: d.id}).then(function(r){ if(!$('etapasBox')) return; lerEtapas(); GRUPOS_FORM = (r.grupos || []).map(function(g){ return {id: g.id, nome: g.nome, aulas: g.aulas || []}; }); desenharEtapas(); }).catch(function(){});
  var sem = lerSemestre(v.semestre);
  var f = $('formDisc');
  f.innerHTML = '<h2>' + (d ? 'Editar disciplina' : 'Nova disciplina') + '</h2>' +
    // 1. dados
    '<div class="bloco"><p class="grupoTitulo" style="margin-top:0">1. Dados da disciplina</p><div class="campos">' +
      campo('fNome', 'Nome', 'text', v.nome, 'campoLargo', 'ex.: Conservação de Alimentos') +
      '<div><label class="rot" for="fSemN">Semestre</label><select id="fSemN"><option value="1"' + (sem.n === '1' ? ' selected' : '') + '>1º semestre</option><option value="2"' + (sem.n === '2' ? ' selected' : '') + '>2º semestre</option></select></div>' +
      campo('fSemAno', 'Ano', 'number', sem.ano) +
      campo('fMaterial', 'Pasta de material para os alunos (link do Google Drive, opcional)', 'text', v.material_url || '', 'campoLargo', 'https://drive.google.com/drive/folders/...') + '</div>' +
      '<p class="aviso" style="margin-top:-6px">Os alunos inscritos veem o botão "Material da disciplina". No Drive, compartilhe a pasta como "Qualquer pessoa com o link: leitor" (ou com os e-mails dos alunos).</p>' +
      (d ? '<div id="fApostilaRef" style="margin:4px 0 14px"></div>' : '<p class="aviso" style="margin:4px 0 14px">📄 A apostila do professor (PDF) pode ser enviada depois de criar a disciplina, em "Editar".</p>') +
      (v.semestre && !/^\s*[12]\s*-\s*\d{4}\s*$/.test(v.semestre) ? '<p class="aviso">O semestre estava gravado como "' + esc(v.semestre) + '". Ao salvar, fica no formato "' + sem.n + ' - ' + sem.ano + '".</p>' : '') + '</div>' +
    // 2. questões em aula
    '<div class="bloco"><p class="grupoTitulo" style="margin-top:0">2. Questões em aula</p>' +
      (d ? '' : '<p class="convite" style="margin:0 0 12px;font-size:13.5px">👍 <b>Os valores já preenchidos funcionam bem para começar.</b> Não precisa mexer em nada agora: dá para mudar depois em "Editar" e também antes de cada liberação.</p>') +
      '<div class="campos">' +
      '<div><label class="rot" for="fTempos">Tempos por aula</label><select id="fTempos"><option value="1"' + (v.tempos == 1 ? ' selected' : '') + '>1 tempo · 50 min</option><option value="2"' + (v.tempos == 2 ? ' selected' : '') + '>2 tempos · 100 min</option><option value="3"' + (v.tempos == 3 ? ' selected' : '') + '>3 tempos · 150 min</option><option value="4"' + (v.tempos == 4 ? ' selected' : '') + '>4 tempos · 200 min</option></select><span class="campoDica">Duração de cada aula da disciplina. 3 ou 4 tempos seguidos contam como 1 aula (uma chamada, uma ata, uma nota).</span></div>' +
      campo('fPres', 'Presença mínima (%)', 'number', v.presenca_min, '', '', 'Em quantas aulas (%) o aluno precisa responder. A nota das questões é dividida por esse mínimo.') +
      // prazo padrão com − / + e atalhos (igual à tela de liberar)
      '<div style="grid-column:1/-1"><label class="rot">Prazo padrão para abrir as questões</label>' +
        '<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><span class="stepper"><button type="button" data-fprazo="-1" aria-label="Menos">−</button><span id="fPrazoTxt" style="min-width:70px;text-align:center"></span><button type="button" data-fprazo="1" aria-label="Mais">+</button></span>' +
        '<span class="chips">' + [[30, '30 min'], [60, '1 h'], [120, '2 h'], [360, '6 h'], [720, '12 h'], [1440, '24 h']].map(function(o){ return '<button type="button" class="chip" data-fprazoja="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</span></div>' +
        '<span class="campoDica">Quanto tempo depois de você liberar o aluno ainda pode abrir as questões.</span>' +
        '<input type="hidden" id="fPrazo" value="' + (Number(v.prazo_padrao) || 60) + '"></div>' +
      '</div>' +
      // configuração das questões: aula do dia + revisão = total, com peso e tempo por tipo
      '<p class="grupoTitulo" style="margin-top:4px">Configuração das questões ' + ajuda('Parte das questões de cada liberação pode ser sobre <b>temas de aulas anteriores</b>, como revisão. As quantidades de revisão contam <b>dentro</b> do total: com 2 fechadas e 1 de revisão, cai 1 fechada da aula do dia e 1 de revisão. Se todas forem de revisão, nenhuma é sobre a aula do dia.<br><br>' +
        '<b>Como o tema é escolhido:</b> somando a <b>importância</b> que você marcou (⭐ pesa mais), a <b>dificuldade da turma</b> no tema (quanto menor o acerto, mais ele volta) e o <b>tempo sem aparecer</b> (revisão espaçada). Tema mal na aberta tende a voltar como fechada; tema bem na fechada tende a voltar como aberta, para aprofundar.<br><br>' +
        'A questão de revisão é sempre <b>nova</b> (nunca repete uma já feita) e é igual para a turma toda. Na hora de liberar você vê o tema sugerido e pode trocar. Os temas ficam no botão "Configurar prioridade dos temas" de cada disciplina.') + '</p>' +
      '<div class="campos4">' + campo('fFechAula', 'Fechadas da aula', 'number', Math.max(0, (v.qtd_fechadas || 0) - (v.rev_fechadas || 0)), '', '', 'Múltipla escolha sobre a aula do dia.') +
        campo('fRevF', 'Fechadas de revisão', 'number', v.rev_fechadas || 0, '', '', 'Sobre aulas anteriores. 0 = sem revisão.') +
        '<div><label class="rot" for="fTotF">Total de fechadas</label><input type="number" id="fTotF" readonly tabindex="-1"></div>' +
        campo('fPeso', 'Peso das fechadas (%)', 'number', v.peso_fechadas, '', '', 'O resto do peso vai para as abertas.') + '</div>' +
      '<div class="campos4">' + campo('fTempoResp', 'Tempo para responder cada fechada (min)', 'number', v.tempo_resposta === undefined ? 5 : v.tempo_resposta, '', '', 'Conta a partir de quando o aluno abre a questão. 0 = sem limite.') + '</div>' +
      '<div class="campos4" style="margin-top:6px">' + campo('fAbAula', 'Abertas da aula', 'number', Math.max(0, (v.qtd_abertas || 0) - (v.rev_abertas || 0)), '', '', 'Resposta escrita, corrigida pela IA.') +
        campo('fRevA', 'Abertas de revisão', 'number', v.rev_abertas || 0, '', '', 'Sobre aulas anteriores. 0 = sem revisão.') +
        '<div><label class="rot" for="fTotA">Total de abertas</label><input type="number" id="fTotA" readonly tabindex="-1"></div>' +
        '<div><label class="rot" for="fPesoA">Peso das abertas (%)</label><input type="number" id="fPesoA" readonly tabindex="-1"></div></div>' +
      '<div class="campos4">' + campo('fTempoAb', 'Tempo para responder cada aberta (min)', 'number', v.tempo_aberta === undefined ? 10 : v.tempo_aberta, '', '', 'Conta a partir de quando o aluno abre a questão. 0 = sem limite.') + '</div>' +
      '<div class="campos4" style="margin-top:6px"><div style="grid-column:span 2"><label class="rot" for="fRevJ">Revisão: de quais aulas</label><select id="fRevJ">' + [[0, 'todas as aulas anteriores'], [3, 'só das últimas 3 aulas'], [5, 'só das últimas 5 aulas'], [10, 'só das últimas 10 aulas']].map(function(o){
        return '<option value="' + o[0] + '"' + (Number(v.rev_janela || 0) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select><span class="campoDica">Só vale se houver questões de revisão.</span></div></div>' +
      '<p class="aviso" style="margin-top:-6px">O prazo padrão é o tempo que o aluno tem para <b>abrir</b> as questões, contado da liberação. O tempo para responder começa quando ele abre cada questão. Use 0 para não ter tempo por questão. Todos podem ser mudados antes de cada liberação.</p>' +
      '<label style="display:flex;gap:9px;align-items:flex-start;cursor:pointer;margin:10px 0 4px;font-size:14px"><input type="checkbox" id="fDescartar"' + (v.descartar_piores ? ' checked' : '') + ' style="width:18px;height:18px;margin-top:2px;flex:none">' +
      '<span><b>Descartar as piores notas de quem passar do mínimo de presença</b><br><span class="aviso">Quem vem a mais aulas que o mínimo fica só com as melhores notas; quem falta não ganha nada.</span></span></label>' +
      '<details class="balao"><summary class="link" style="font-size:13px">ⓘ Como funciona</summary><div class="convite" style="margin:8px 0 0;font-size:13.5px;line-height:1.55">' +
      'A nota das questões em sala é sempre dividida pelo <b>número mínimo de aulas</b> (a presença mínima da disciplina). Exemplo com 10 aulas com questões e mínimo de 70% (7 aulas):' +
      '<br>• respondeu em <b>7 aulas</b>: soma das 7 notas ÷ 7;' +
      '<br>• respondeu em <b>5 aulas</b>: soma das 5 notas ÷ 7 (as faltas pesam);' +
      '<br>• respondeu em <b>10 aulas</b>: com esta opção ligada, as <b>3 piores notas são descartadas</b> e fica a soma das 7 melhores ÷ 7.' +
      '<br><br><b>Quem vem sempre é beneficiado:</b> um dia ruim (ou a internet que caiu) pode ser descartado. <b>Quem falta não ganha nada:</b> a média continua dividida pelo mínimo. ' +
      'As notas descartadas continuam aparecendo para o aluno e para você, marcadas como descartadas.</div></details>' +
      '<label style="display:flex;gap:9px;align-items:flex-start;cursor:pointer;margin:14px 0 4px;font-size:14px"><input type="checkbox" id="fApostilaAuto"' + (v.apostila_auto ? ' checked' : '') + ' style="width:18px;height:18px;margin-top:2px;flex:none">' +
      '<span><b>Gerar o resumo das aulas automaticamente aos sábados</b> (base para montar a apostila numa IA externa)<br><span class="aviso">Desligado: o resumo só é escrito quando você clicar em "Escrever capítulos pendentes agora" (em Histórico). Cada capítulo usa a IA com pesquisa na internet, o que gasta mais da cota do Gemini.</span></span></label>' +
      '<p class="aviso" id="fPesoTxt" style="margin-top:-6px"></p>' +
      // revisão de aulas anteriores
            // rigor
      '<p class="grupoTitulo" style="margin-top:6px">Rigor da correção das abertas ' + ajuda('Calibra a IA que corrige as questões <b>abertas</b>. <b>Padrão</b> é o critério atual (conceito, raciocínio e aplicação). Mais <b>flexível</b>: valoriza o que o aluno acertou e desconta menos a falta de detalhe. Mais <b>rigoroso</b>: exige justificativa precisa e desconta imprecisões.<br><br>' +
        '<b>O rigor fica gravado em cada questão no momento em que ela é liberada.</b> Mudar aqui vale só para as próximas liberações: <b>nenhuma nota já dada é corrigida de novo</b>. Na hora de liberar dá para ajustar só daquela vez.') + '</p>' +
      '<div class="rigorBarra" id="fRigor">' + [1, 2, 3, 4, 5].map(function(n){ return '<button type="button" data-rig="' + n + '" aria-pressed="' + (Number(v.rigor || 3) === n) + '">' + RIGOR_NOMES[n] + '</button>'; }).join('') + '</div>' +
      // explicação das alternativas
      '<label style="display:flex;gap:9px;align-items:flex-start;cursor:pointer;margin:14px 0 4px;font-size:14px"><input type="checkbox" id="fExplicar"' + (v.explicar_alts === false ? '' : ' checked') + ' style="width:18px;height:18px;margin-top:2px;flex:none">' +
      '<span><b>Explicar as alternativas para o aluno</b> ' + ajuda('Nas fechadas, a IA escreve uma frase curta para <b>cada alternativa</b> dizendo por que ela está certa ou errada. O aluno vê essas explicações em "Minhas matérias" <b>depois que a questão fecha</b>, junto com a resposta certa. Você também vê na hora de revisar e pode editar a questão.<br><br>' +
        'Sai na mesma chamada da IA que cria a questão: <b>não gasta chamada a mais</b> (só deixa a resposta da IA um pouco maior). Se você editar as alternativas ou o gabarito, as explicações daquela questão são apagadas para não ficarem erradas.') + '</span></label>' +
      '<label class="rot" for="fOri" style="margin-top:8px">Orientações fixas para a IA gerar as questões</label><textarea id="fOri" placeholder="ex.: nível técnico de graduação; sem pegadinhas">' + esc(v.orientacoes) + '</textarea>' +
      '<label class="rot" for="fOriCorr" style="margin-top:8px">Orientações para a IA corrigir as abertas da aula (opcional) ' + ajuda('Entram por cima das regras padrão da correção (o aluno acabou de assistir e responde em 2 a 3 linhas). Ex.: "aceitar resposta de 2 linhas se captou a ideia; não exigir nome científico; descontar se confundir pasteurização com esterilização". Não valem para a prova nem para o estudo dirigido.') + '</label>' +
      '<textarea id="fOriCorr" placeholder="ex.: aceitar resposta curta se captou a ideia; não exigir o nome do microrganismo">' + esc(v.orient_correcao || '') + '</textarea>' +
      (d ? '<details class="convite" style="margin-top:8px"><summary style="cursor:pointer;font-weight:bold">🧪 Testar a calibragem</summary>' +
        '<p class="aviso" style="margin:6px 0">Usa as orientações escritas acima (mesmo sem salvar) e a mesma IA da aula: gera questões de uma aula já gravada, simula 4 respostas de aluno para cada aberta (errada, curta com a ideia principal, parcial e completa), corrige cada uma e mostra se a régua está coerente, os problemas e uma redação sugerida. Nada vai para os alunos. Gasta umas 10 a 12 chamadas do Lite e leva 1 a 3 minutos.</p>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><select id="calAula" style="width:auto;max-width:100%"><option value="">carregando as aulas…</option></select><button type="button" class="mini" id="calTestar">Testar</button></div><div id="calRes"></div></details>' : '') +
      '<details style="margin-top:12px"' + (v.glossario.length ? '' : ' open') + '><summary class="link">Glossário · ' + v.glossario.length + ' termo(s)</summary>' +
      '<textarea id="fGlo" style="margin-top:8px;min-height:120px" placeholder="ex.: atividade de água, HTST, valor F, Maillard">' + esc(v.glossario.join(', ')) + '</textarea>' +
      '<p class="aviso" style="margin:6px 0 0">Termos técnicos separados por vírgula. Ajudam a IA a transcrever a aula corretamente.</p></details></div>' +
    // 3. composição da nota
    '<div class="bloco"><p class="grupoTitulo" style="margin-top:0">3. Composição da nota</p>' +
      '<p class="aviso">Cada atividade é corrigida de 0 a 10. Em cada etapa, os valores dos itens somam 10: a atividade entra como nota × valor ÷ 10. Valor 0 = a atividade não existe nesta etapa. ' +
      'As notas de trabalhos (e de provas feitas fora do sistema) são lançadas na tela Notas.</p>' +
      '<div id="etapasBox"></div><div class="botoes" style="margin-top:0"><button type="button" class="secundario mini" id="fMaisEtapa">+ Etapa</button></div></div>' +
    '<div id="fErro" class="erro oculto"></div>' +
    '<div class="botoes"><button type="button" id="fSalvar">' + (d ? 'Salvar alterações' : 'Criar disciplina') + '</button><button type="button" class="secundario" id="fCancelar">Cancelar</button></div>';
  f.classList.remove('oculto');
  // prazo padrão: − / + com passo que cresce (5 min, 15 min, 30 min, 1 h) e atalhos
  var definirPrazo = function(m){
    m = Math.max(5, Math.min(1440, m)); $('fPrazo').value = m; $('fPrazoTxt').textContent = textoPrazo(m);
    f.querySelectorAll('[data-fprazoja]').forEach(function(c){ c.setAttribute('aria-pressed', String(Number(c.dataset.fprazoja) === m)); });
  };
  definirPrazo(Number($('fPrazo').value) || 60);
  f.querySelectorAll('[data-fprazo]').forEach(function(b){ b.addEventListener('click', function(){
    var atual = Number($('fPrazo').value), sobe = b.dataset.fprazo === '1', base = sobe ? atual : atual - 1;
    var passo = base < 60 ? 5 : base < 180 ? 15 : base < 480 ? 30 : 60;
    definirPrazo(atual + (sobe ? passo : -passo));
  }); });
  f.querySelectorAll('[data-fprazoja]').forEach(function(c){ c.addEventListener('click', function(){ definirPrazo(Number(c.dataset.fprazoja)); }); });
  var rigorForm = Number(v.rigor || 3);
  f.querySelectorAll('[data-rig]').forEach(function(b){ b.addEventListener('click', function(){
    rigorForm = Number(b.dataset.rig); f.querySelectorAll('[data-rig]').forEach(function(x){ x.setAttribute('aria-pressed', String(x === b)); });
  }); });
  desenharEtapas();
  if(d) desenharApostilaRef(d);
  var atualizaPeso = function(){
    var n = Number($('fPeso').value) || 0;
    $('fPesoA').value = Math.max(0, 100 - n);
    $('fTotF').value = (Number($('fFechAula').value) || 0) + (Number($('fRevF').value) || 0);
    $('fTotA').value = (Number($('fAbAula').value) || 0) + (Number($('fRevA').value) || 0);
    $('fPesoTxt').textContent = 'Nota de cada aula = ' + n + '% média das fechadas + ' + (100 - n) + '% média das abertas.';
  };
  ['fPeso', 'fFechAula', 'fRevF', 'fAbAula', 'fRevA'].forEach(function(id){ $(id).addEventListener('input', atualizaPeso); }); atualizaPeso();
  $('fMaisEtapa').addEventListener('click', function(){ lerEtapas(); var n = etapasEdit.length + 1; etapasEdit.push({id:'', nome:'P' + n, peso:1, fim:'', itens:itensNovos(n)}); desenharEtapas(); });
  $('fCancelar').addEventListener('click', function(){ f.classList.add('oculto'); });
  if(d && $('calTestar')) ligarCalibragem(d);
  $('fSalvar').addEventListener('click', function(){
    lerEtapas();
    var bt = $('fSalvar'); bt.disabled = true; $('fErro').classList.add('oculto');
    api('salvarDisciplina', {disciplina:{
      id: d ? d.id : '', nome: $('fNome').value, semestre: $('fSemN').value + ' - ' + $('fSemAno').value, tempos: $('fTempos').value,
      prazo_padrao: $('fPrazo').value, presenca_min: $('fPres').value, qtd_fechadas: (Number($('fFechAula').value) || 0) + (Number($('fRevF').value) || 0),
      qtd_abertas: (Number($('fAbAula').value) || 0) + (Number($('fRevA').value) || 0), peso_fechadas: $('fPeso').value, tempo_resposta: $('fTempoResp').value, tempo_aberta: $('fTempoAb').value,
      descartar_piores: $('fDescartar').checked, apostila_auto: $('fApostilaAuto').checked, orientacoes: $('fOri').value, orient_correcao: $('fOriCorr').value, glossario: $('fGlo').value,
      rigor: rigorForm, rev_fechadas: $('fRevF').value, rev_abertas: $('fRevA').value, rev_janela: $('fRevJ').value, explicar_alts: $('fExplicar').checked,
      composicao: {etapas: etapasEdit}, material_url: $('fMaterial').value
    }}).then(function(){ f.classList.add('oculto'); carregarResumo(); })
      .catch(function(e){ bt.disabled = false; $('fErro').textContent = e.message; $('fErro').classList.remove('oculto'); });
  });
  f.scrollIntoView({behavior:'smooth', block:'start'});
  $('fNome').focus();
}

// Apostila do professor (PDF): base das questões de estudo e dos nomes dos temas; pode aparecer para o aluno em "Apostila"
function desenharApostilaRef(d){
  var el = $('fApostilaRef'); if(!el) return;
  var r = d.ref || {};
  el.innerHTML = '<p class="grupoTitulo" style="margin:0 0 4px">Apostila do professor (PDF) ' + ajuda('Envie a sua apostila em PDF. Ela é lida e resumida <b>uma vez só</b> (1 chamada da IA) e passa a ser a referência dos <b>conceitos</b> nas questões do estudo dirigido e nos <b>nomes dos temas</b>.<br><br>O PDF fica guardado no seu Drive (pasta da disciplina › Apostila). Com a opção marcada, o aluno abre o PDF no botão "Apostila" de Minhas matérias. Para trocar, é só enviar outro.') + '</p>' +
    (r.tem ? '<div class="linha" style="padding:4px 0"><span>📄 ' + esc(r.nome) + ' <span class="aviso">· lida em ' + esc(r.em) + (r.pdf ? '' : ' · enviada antes de o PDF ser guardado: envie de novo para os alunos verem') + '</span></span><button type="button" class="secundario mini" id="fRemRef">remover</button></div>' : '<p class="aviso" style="margin:0 0 6px">Nenhuma apostila enviada.</p>') +
    '<label class="arquivo" style="margin-top:6px"><input type="file" accept="application/pdf" id="fRefArq">' + (r.tem ? 'Trocar a apostila (PDF)' : 'Enviar a apostila (PDF)') + '</label>' +
    '<label style="display:flex;gap:9px;align-items:center;cursor:pointer;margin:8px 0 0;font-size:14px"><input type="checkbox" id="fRefAluno"' + (r.aluno === false ? '' : ' checked') + ' style="width:18px;height:18px;flex:none"> Mostrar o PDF para os alunos (botão "Apostila")</label><div id="fRefMsg"></div>';
  var atualiza = function(c){ d.ref = {nome: c.refNome, em: c.refEm, tem: c.temRef, pdf: c.temPdf, aluno: c.refAluno}; desenharApostilaRef(d); };
  $('fRefAluno').addEventListener('change', function(){
    var cx = this; cx.disabled = true;
    api('salvarEstudoConfig', {disciplinaId: d.id, cfg: {refAluno: cx.checked}}).then(function(c){ atualiza(c); $('fRefMsg').innerHTML = '<p class="aviso" style="margin:4px 0 0">✓ salvo</p>'; })
      .catch(function(e){ cx.disabled = false; $('fRefMsg').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
  });
  var rm = $('fRemRef');
  if(rm) rm.addEventListener('click', function(){ if(!window.confirm('Remover a apostila desta disciplina? O arquivo continua no seu Drive.')) return;
    api('removerApostilaRef', {disciplinaId: d.id}).then(atualiza).catch(function(e){ $('fRefMsg').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; }); });
  $('fRefArq').addEventListener('change', function(){
    var f = this.files[0]; if(!f) return;
    if(f.size > 20 * 1048576){ $('fRefMsg').innerHTML = '<div class="erro">Arquivo muito grande (máximo 20 MB).</div>'; return; }
    $('fRefMsg').innerHTML = '<p class="carregando">Lendo e resumindo a apostila… (pode levar 1 minuto)</p>';
    blobBase64(f).then(function(b64){ return api('enviarApostilaRef', {disciplinaId: d.id, nome: f.name, mime: f.type || 'application/pdf', dados: b64}); })
      .then(function(c){ atualiza(c); $('fRefMsg').innerHTML = '<div class="ok">✓ Apostila lida e guardada.' + (c.refAluno ? ' Os alunos já veem o PDF em "Apostila".' : '') + '</div>'; })
      .catch(function(e){ $('fRefMsg').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
  });
}


// Configurações: matéria das aulas em trilha → professor (as chaves dele vão antes das suas). Só o administrador vê.
function carregarMatProfAdmin(dados){
  var el = $('cfgMatProf'); if(!el) return;
  api('materiasProfAdmin', dados || {}).then(function(r){
    el.classList.remove('oculto');
    if(!r.materias.length){ el.innerHTML = '<h2>🔗 Matérias das aulas em trilha → professor</h2><p class="aviso">Nenhuma aula em trilha ainda.</p>'; return; }
    var opc = function(m){ return '<option value=""' + (!m.manual ? ' selected' : '') + '>automático' + (m.detectadoNome ? ' (' + esc(m.detectadoNome) + ')' : ' (ninguém)') + '</option><option value="-"' + (m.manual === '-' ? ' selected' : '') + '>só as minhas chaves</option>' +
      r.professores.map(function(p){ return '<option value="' + esc(p.id) + '"' + (m.manual === p.id ? ' selected' : '') + '>' + esc(p.nome) + ' (' + p.chaves + ' chave' + (p.chaves === 1 ? '' : 's') + ')</option>'; }).join(''); };
    el.innerHTML = '<h2>🔗 Matérias das aulas em trilha → professor</h2>' +
      '<p class="aviso" style="margin-top:0">Nas aulas em trilha de cada matéria, os alunos usam primeiro as chaves do professor dela (menos a 1ª dele) e, quando acabam, as suas (menos a sua 1ª). O "automático" acha o professor pelo nome da disciplina; se estiver errado, escolha aqui.</p>' +
      '<div class="tabelaBox"><table><tr><th>Matéria</th><th>Aulas</th><th>Professor</th><th>Chaves usadas</th></tr>' + r.materias.map(function(m){
        return '<tr><td>' + esc(m.nome) + '<br><span class="aviso">' + esc(m.semestre) + '</span></td><td>' + m.aulas + '</td><td><select data-matprof="' + esc(m.id) + '">' + opc(m) + '</select></td><td class="aviso">' + esc(m.usa) + '</td></tr>'; }).join('') + '</table></div><div id="msgMatProf" class="aviso"></div>';
    el.querySelectorAll('[data-matprof]').forEach(function(s){ s.addEventListener('change', function(){ s.disabled = true; $('msgMatProf').textContent = 'Salvando…'; carregarMatProfAdmin({disciplinaId: s.dataset.matprof, profId: s.value}); }); });
  }).catch(function(){ el.classList.add('oculto'); });
}
// Configurações: controle de cadastros (só o administrador vê; para os outros professores a caixa nem aparece)
var CAD = { r: null, txt: '', per: 'todos', de: '', ate: '', sit: 'todas', sel: {}, lim: 100 };
function carregarCadastrosAdmin(){
  var el = $('cfgCadastros'); if(!el) return;
  api('cadastrosAdmin', {}).then(function(r){
    var primeira = !CAD.r; CAD.r = r; CAD.sel = {}; el.classList.remove('oculto');
    if(primeira) montarCadastros(); else desenharCadastros();
    // veio pela mensagem (?cadastros=1) ou tem gente esperando a conferência: a caixa já abre
    var pend = r.lista.some(function(p){ return p.estado === 'pendente'; }), esperam = pend || r.lista.some(function(p){ return p.estado === 'congelado' && p.identEm; });
    if(primeira && pend){ CAD.sit = 'pendentes'; $('cadSit').value = 'pendentes'; desenharCadastros(); }
    if(primeira && (esperam || /[?&]cadastros=1/.test(location.search))){ el.classList.remove('recolhida'); el.classList.add('aberta'); }
    if(primeira && /[?&]cadastros=1/.test(location.search)) setTimeout(function(){ el.scrollIntoView({behavior: 'smooth', block: 'start'}); }, 400);
  }).catch(function(){ if(!CAD.r) el.classList.add('oculto'); });
}
function montarCadastros(){
  var el = $('cfgCadastros');
  el.innerHTML = '<h2>👥 Controle de cadastros</h2>' +
    '<p class="aviso" style="margin-top:0">Todas as contas da plataforma. <b>Conta nova criada pelo site não abre nada até você autorizar</b> (quem usa o QR code da sala entra direto): o pedido chega na hora em ✉️ Mensagens e no seu celular (com os avisos ativados nele). <b>🏫 Aula por IA</b> desmarcado: a pessoa usa todo o resto (Estudar com IA, downloads, currículo, entrevista, extensão), menos as aulas e provas. <b>❄️ Congelar</b>: na próxima vez que a pessoa abrir o site, aparece um pedido para ela se identificar (nome, vínculo, matrícula, curso); até você liberar, nada abre. <b>⛔ Bloquear</b>: para quem não é da instituição. Professores nunca são congelados.</p>' +
    '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end;margin:6px 0">' +
      '<label class="rot" style="margin:0;flex:1 1 200px">Nome ou e-mail<input type="text" id="cadTxt" placeholder="buscar…" autocomplete="off" style="width:100%"></label>' +
      '<label class="rot" style="margin:0">Cadastro<select id="cadPer"><option value="todos">qualquer data</option><option value="7">últimos 7 dias</option><option value="mes">último mês</option><option value="sem">este semestre</option><option value="ano">último ano</option><option value="per">período…</option></select></label>' +
      '<span id="cadPerBox" class="oculto"><label class="rot" style="margin:0">de<input type="date" id="cadDe"></label> <label class="rot" style="margin:0">até<input type="date" id="cadAte"></label></span>' +
      '<label class="rot" style="margin:0">Situação<select id="cadSit"><option value="todas">todas</option><option value="pendentes">⏳ esperando a sua autorização</option><option value="semaula">🏫 sem o Aula por IA</option><option value="novas">🆕 novas (desde que você viu)</option><option value="conferir">🪪 se identificaram (conferir)</option><option value="aguardando">❄️ congeladas, sem identificação</option><option value="bloqueadas">⛔ bloqueadas</option><option value="liberadas">✓ alunos liberados</option><option value="semmateria">sem matéria nenhuma</option><option value="professores">professores</option></select></label>' +
    '</div><div id="cadTabela"></div><div id="cadMsg"></div>';
  $('cadTxt').addEventListener('input', function(){ CAD.txt = this.value; CAD.lim = 100; desenharCadastros(); });
  $('cadPer').addEventListener('change', function(){ CAD.per = this.value; CAD.lim = 100; $('cadPerBox').classList.toggle('oculto', this.value !== 'per'); desenharCadastros(); });
  $('cadDe').addEventListener('change', function(){ CAD.de = this.value; desenharCadastros(); });
  $('cadAte').addEventListener('change', function(){ CAD.ate = this.value; desenharCadastros(); });
  $('cadSit').addEventListener('change', function(){ CAD.sit = this.value; CAD.lim = 100; desenharCadastros(); });
  el.addEventListener('click', function(e){
    var au = e.target.closest('[data-cadautorizar]'); if(au){ var mk = au.closest('td').querySelector('[data-cadcomaula]'); mudarAcessoCadastros([au.dataset.cadautorizar], mk && !mk.checked ? 'semaula' : 'liberado'); return; }
    var b = e.target.closest('[data-cadac]'); if(b){ var p = b.dataset.cadac.split('|'); mudarAcessoCadastros([p[1]], p[0]); return; }
    var m = e.target.closest('[data-cadlote]'); if(m){ mudarAcessoCadastros(Object.keys(CAD.sel), m.dataset.cadlote); return; }
    if(e.target.id === 'cadMais'){ CAD.lim += 200; desenharCadastros(); return; }
    if(e.target.id === 'cadVisto'){ e.target.disabled = true; api('cadastrosVisto', {}).then(function(v){ CAD.r.vistoAte = v.vistoAte; desenharCadastros(); }).catch(function(er){ $('cadMsg').innerHTML = '<div class="erro">' + esc(er.message) + '</div>'; }); }
  });
  el.addEventListener('change', function(e){
    var t = e.target;
    if(t.dataset && t.dataset.cadaula){ mudarAcessoCadastros([t.dataset.cadaula], t.checked ? 'liberado' : 'semaula'); return; }
    if(t.dataset && t.dataset.cadsel){ if(t.checked) CAD.sel[t.dataset.cadsel] = 1; else delete CAD.sel[t.dataset.cadsel]; desenharLoteCadastros(); }
    if(t.id === 'cadTodos'){ cadastrosFiltrados().forEach(function(p){ if(!p.professor && !p.admin){ if(t.checked) CAD.sel[p.id] = 1; else delete CAD.sel[p.id]; } }); desenharCadastros(); }
  });
  desenharCadastros();
}
function cadInicioPeriodo(){
  var agora = new Date(), hoje0 = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate()).getTime();
  if(CAD.per === '7') return hoje0 - 6 * 864e5;
  if(CAD.per === 'mes') return agora.getTime() - 30 * 864e5;
  if(CAD.per === 'sem') return new Date(agora.getFullYear(), agora.getMonth() < 6 ? 0 : 6, 1).getTime();   // jan–jun ou jul–dez
  if(CAD.per === 'ano') return agora.getTime() - 365 * 864e5;
  if(CAD.per === 'per' && CAD.de) return new Date(CAD.de + 'T00:00:00').getTime();
  return 0;
}
function cadastrosFiltrados(){
  var ini = cadInicioPeriodo(), fim = CAD.per === 'per' && CAD.ate ? new Date(CAD.ate + 'T23:59:59').getTime() : Infinity;
  var q = String(CAD.txt || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''), visto = CAD.r.vistoAte || 0;
  return CAD.r.lista.filter(function(p){
    if(p.criado < ini || p.criado > fim) return false;
    if(q && (p.nome + ' ' + p.email).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').indexOf(q) === -1) return false;
    var prof = p.professor || p.admin;
    switch(CAD.sit){
      case 'novas': return p.criado > visto;
      case 'pendentes': return p.estado === 'pendente';
      case 'semaula': return p.estado === 'semaula';
      case 'conferir': return p.estado === 'congelado' && !!p.identEm;
      case 'aguardando': return p.estado === 'congelado' && !p.identEm;
      case 'bloqueadas': return p.estado === 'bloqueado';
      case 'liberadas': return !prof && p.estado === 'liberado';
      case 'semmateria': return !prof && !p.materias.length;
      case 'professores': return prof;
    }
    return true;
  });
}
function dataCad(ms){ return ms ? new Date(ms).toLocaleDateString('pt-BR') : '—'; }
function desenharLoteCadastros(){
  var n = Object.keys(CAD.sel).length, box = $('cadLote'); if(!box) return;
  box.innerHTML = n ? '<b>' + n + ' marcada(s):</b> <button type="button" class="mini" data-cadlote="liberado">✓ Autorizar tudo</button> <button type="button" class="mini secundario" data-cadlote="semaula">✓ Autorizar sem o Aula por IA</button> <button type="button" class="mini secundario" data-cadlote="congelado">❄️ Congelar</button> <button type="button" class="mini secundario" data-cadlote="bloqueado">⛔ Bloquear</button>' : '<span class="aviso">Marque as pessoas na tabela para mudar várias de uma vez.</span>';
}
function desenharCadastros(){
  var r = CAD.r, lista = cadastrosFiltrados(), visto = r.vistoAte || 0;
  var conta = function(f){ return r.lista.filter(f).length; };
  var nNovas = conta(function(p){ return p.criado > visto; }), nConf = conta(function(p){ return p.estado === 'congelado' && p.identEm; });
  var nPend = conta(function(p){ return p.estado === 'pendente'; });
  var nCong = conta(function(p){ return p.estado === 'congelado'; }), nBloq = conta(function(p){ return p.estado === 'bloqueado'; });
  var marcaveis = lista.filter(function(p){ return !p.professor && !p.admin; });
  var todosMarcados = marcaveis.length && marcaveis.every(function(p){ return CAD.sel[p.id]; });
  var h = '<p style="margin:4px 0 8px;font-size:14px"><b>' + r.lista.length + '</b> conta(s) · ' +
      (nNovas ? '<span class="tag t-err">🆕 ' + nNovas + ' nova(s)</span> <button type="button" class="link" id="cadVisto" style="font-size:12.5px">marcar como vistas</button> · ' : '') +
      (nPend ? '<b style="color:#b3261e">⏳ ' + nPend + ' esperando a sua autorização</b> · ' : '') +
      (nConf ? '<b style="color:#b3261e">🪪 ' + nConf + ' se identificaram e esperam você</b> · ' : '') +
      nCong + ' congelada(s) · ' + nBloq + ' bloqueada(s) · <b>' + lista.length + '</b> no filtro</p>' +
    '<div id="cadLote" style="margin:0 0 6px"></div>';
  if(!lista.length){ $('cadTabela').innerHTML = h + '<p class="aviso">Ninguém com esse filtro.</p>'; desenharLoteCadastros(); return; }
  h += '<div class="tabelaBox"><table><tr><th><input type="checkbox" id="cadTodos" title="marcar todos do filtro"' + (todosMarcados ? ' checked' : '') + '></th><th>Pessoa</th><th>Cadastro</th><th>Último acesso</th><th>Matérias</th><th>Situação</th><th>Ações</th></tr>' +
    lista.slice(0, CAD.lim).map(function(p){
      var prof = p.professor || p.admin, idt = p.ident;
      var sit = prof ? '👩‍🏫 professor' :
        p.estado === 'bloqueado' ? '<b style="color:#b3261e">⛔ bloqueado</b>' + (p.em ? '<br><span class="aviso">em ' + dataCad(p.em) + '</span>' : '') :
        p.estado === 'congelado' || p.estado === 'pendente' ? (p.estado === 'pendente' ? '<b style="color:#b3261e">⏳ esperando você</b>' : '<b style="color:#1a5fb4">❄️ congelado</b>') + (p.identEm
          ? '<br><b>🪪 se identificou em ' + dataCad(p.identEm) + '</b>' + (idt ? '<br><span style="font-size:13px">' + esc(idt.nome) + ' · ' + esc(idt.vinculo) + (idt.matricula ? ' · matrícula ' + esc(idt.matricula) : '') + (idt.curso ? ' · ' + esc(idt.curso) : '') + (idt.texto ? '<br>“' + esc(idt.texto) + '”' : '') + '</span>' : '')
          : '<br><span class="aviso">ainda não se identificou</span>') :
        p.estado === 'semaula' ? '✓ liberado, <b>sem o Aula por IA</b>' + (p.em ? '<br><span class="aviso">por você em ' + dataCad(p.em) + '</span>' : '') :
        '✓ liberado' + (p.em ? '<br><span class="aviso">' + (/QR Code/.test(p.motivo) ? '📱 entrou pelo QR code da sala em ' : 'por você em ') + dataCad(p.em) + '</span>' : '');
      var caixaAula = '<label style="display:flex;gap:6px;align-items:center;font-size:13.5px;margin:0 0 6px;cursor:pointer;white-space:nowrap"><input type="checkbox" ';
      var ac = prof ? '' : p.estado === 'pendente' ? caixaAula + 'data-cadcomaula="1" checked> 🏫 Aula por IA</label><button type="button" class="mini" data-cadautorizar="' + esc(p.id) + '">✓ Autorizar</button> <button type="button" class="mini secundario" data-cadac="bloqueado|' + esc(p.id) + '">⛔ Bloquear</button>' :
        (p.estado === 'liberado' || p.estado === 'semaula' ? caixaAula + 'data-cadaula="' + esc(p.id) + '"' + (p.estado === 'liberado' ? ' checked' : '') + '> 🏫 Aula por IA</label>' : '') +
        (p.estado !== 'liberado' && p.estado !== 'semaula' ? '<button type="button" class="mini secundario" data-cadac="liberado|' + esc(p.id) + '">✓ Liberar</button> ' : '') +
        (p.estado !== 'congelado' ? '<button type="button" class="mini secundario" data-cadac="congelado|' + esc(p.id) + '">❄️ Congelar</button> ' : '') +
        (p.estado !== 'bloqueado' ? '<button type="button" class="mini secundario" data-cadac="bloqueado|' + esc(p.id) + '">⛔ Bloquear</button>' : '');
      return '<tr' + (p.criado > visto ? ' style="background:#fff8e1"' : '') + '><td>' + (prof ? '' : '<input type="checkbox" data-cadsel="' + esc(p.id) + '"' + (CAD.sel[p.id] ? ' checked' : '') + '>') + '</td>' +
        '<td><b>' + esc(p.nome) + '</b>' + (p.criado > visto ? ' <span class="tag t-err">nova</span>' : '') + '<br><span class="aviso">' + esc(p.email) + (p.metodo === 'google' ? ' · Google' : '') + (p.instituicao ? ' · ' + esc(p.instituicao) : '') + '</span></td>' +
        '<td>' + dataCad(p.criado) + '</td><td>' + dataCad(p.ultimo) + '</td>' +
        '<td style="font-size:13px">' + (p.materias.length ? p.materias.filter(function(m, i, l){ return l.indexOf(m) === i; }).map(esc).join('<br>') : '<span class="aviso">nenhuma</span>') + '</td>' +
        '<td style="font-size:13.5px">' + sit + '</td><td class="cadAcoes">' + ac + '</td></tr>';
    }).join('') + '</table></div>' +
    (lista.length > CAD.lim ? '<div class="botoes"><button type="button" class="secundario mini" id="cadMais">Mostrar mais (' + (lista.length - CAD.lim) + ')</button></div>' : '');
  $('cadTabela').innerHTML = h; desenharLoteCadastros();
}
function mudarAcessoCadastros(ids, estado){
  if(!ids.length) return;
  var nomes = CAD.r.lista.filter(function(p){ return ids.indexOf(p.id) !== -1; }).map(function(p){ return p.nome; });
  var quem = nomes.length === 1 ? nomes[0] : nomes.length + ' pessoas';
  var pergunta = estado === 'congelado' ? 'Congelar o acesso de ' + quem + '?\n\nNa próxima vez que abrir o site, vai precisar se identificar; até você liberar, nada abre.' :
    estado === 'bloqueado' ? 'Bloquear ' + quem + '?\n\nA pessoa não consegue mais usar a plataforma (você pode liberar depois).' :
    estado === 'semaula' ? 'Deixar ' + quem + ' SEM o Aula por IA?\n\nContinua com o resto: Estudar com IA, downloads, currículo, entrevista e extensão.' : 'Autorizar ' + quem + ' a usar tudo, inclusive o Aula por IA?';
  if(!confirm(pergunta)){ desenharCadastros(); return; }
  $('cadMsg').innerHTML = '<p class="carregando">Salvando…</p>';
  api('cadastrosAcesso', {ids: ids, estado: estado}).then(function(x){
    $('cadMsg').innerHTML = '<div class="ok">' + x.alterados + ' conta(s) ' + (estado === 'congelado' ? 'congelada(s)' : estado === 'bloqueado' ? 'bloqueada(s)' : estado === 'semaula' ? 'autorizada(s) sem o Aula por IA' : 'autorizada(s)') + '.' + (x.pulados.length ? ' Professores não foram mexidos: ' + esc(x.pulados.join(', ')) + '.' : '') + '</div>';
    carregarCadastrosAdmin();
  }).catch(function(e){ $('cadMsg').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
}
// Configurações: chaves do Gemini dos alunos (só o administrador vê; para os outros professores a caixa nem aparece)
function carregarChavesAlunosAdmin(congelar){
  var el = $('cfgChavesAlunos'); if(!el) return;
  api('chavesAlunosAdmin', congelar === undefined ? {} : {congelar: congelar}).then(function(c){
    el.classList.remove('oculto');
    el.innerHTML = '<h2>🔒 Chaves do Gemini dos alunos</h2>' +
      '<div class="' + (c.congeladas ? 'alerta' : 'ok') + '" style="margin:0 0 8px"><b>' + (c.congeladas ? '❄️ Congeladas' : '✓ Liberadas') + '</b> · ' + c.cadastradas + ' aluno(s) com chave cadastrada.</div>' +
      (c.congeladas ? '<p style="margin:0 0 8px;font-size:14px"><b>Lembrete:</b> você congelou por medo de algum aluno cadastrar cartão de crédito no Google e acabar tendo cobrança na conta dele.</p>' : '') +
      '<p class="aviso" style="margin:0 0 8px">' + (c.congeladas
        ? 'Congeladas: as chaves já cadastradas ficam guardadas, mas <b>não são usadas</b>; nenhum aluno consegue cadastrar uma nova (aparece que a função está bloqueada) e os avisos de cota não convidam a cadastrar. Os alunos usam só os créditos da plataforma (a sua 1ª chave continua reservada para as suas aulas).'
        : 'Liberadas: quem cadastrou a própria chave (opcional) usa ela primeiro; quando os créditos da plataforma acabam, aparece o convite (opcional) para cadastrar.') + '</p>' +
      '<p class="aviso" style="margin:0 0 8px">Segurança: as chaves ficam só na planilha de login, no seu Drive; nunca voltam para a tela (o aluno vê só os 4 últimos caracteres) e nunca vão para o navegador. Cobrança só existe se o aluno ligar o faturamento (cartão) no projeto <b>dele</b> no Google; aí a cobrança é na conta dele, não na sua.</p>' +
      '<div class="botoes"><button type="button" class="mini' + (c.congeladas ? ' secundario' : '') + '" id="btChAl">' + (c.congeladas ? 'Liberar as chaves dos alunos' : '❄️ Congelar as chaves dos alunos') + '</button></div>';
    $('btChAl').addEventListener('click', function(){
      if(c.congeladas && !confirm('Liberar o uso das chaves dos alunos?')) return;
      this.disabled = true; carregarChavesAlunosAdmin(!c.congeladas);
    });
  }).catch(function(){ el.classList.add('oculto'); });
}
// Configurações: 🧪 alunos simulados (só o administrador; é o único lugar onde eles aparecem)
function carregarSombraAdmin(op, disciplinaId){
  var el = $('cfgSombra'); if(!el) return;
  api('sombraAdmin', {op: op || '', disciplinaId: disciplinaId || ''}).then(function(c){
    el.classList.remove('oculto');
    var r = c.resumo, ini = c.discs.filter(function(d){ return d.id === c.discId; })[0] || c.discs.filter(function(d){ return /bioqu/i.test(d.nome); })[0] || {};
    el.innerHTML = '<h2>🧪 Alunos simulados</h2>' +
      '<p class="aviso" style="margin:0 0 8px">Três alunos virtuais respondem às questões do 📚 Estudar antes da turma: <b>A</b> entende e fala simples, <b>B</b> decora termos, <b>C</b> se esforça e troca conceitos. As respostas ficam numa planilha à parte e não entram em notas, listas, mensagens nem estatísticas.</p>' +
      '<div class="' + (c.ligado ? 'ok' : 'alerta') + '" style="margin:0 0 8px"><b>' + (c.ligado ? '✓ Ligados' : c.acabou ? 'A semana de teste terminou' : 'Desligados') + '</b>' + (c.materia ? ' · ' + esc(c.materia) + (c.ligado ? ' · até ' + esc(c.ate) : '') : '') + '</div>' +
      (r.corrigidas || r.fila ? '<p style="margin:0 0 8px;font-size:14px">' + 'Correções testadas: ' + r.corrigidas + '. Na fila: ' + r.fila + '. Uso: ' + r.usoNoMes + ' neste mês (até ' + c.teto + ' por noite).<br>' +
        'Julgadas: ' + r.julgadas + '. Nota justa: ' + r.justas + '. <b>Nota injusta: ' + r.injustas + '</b>. Sem confirmação: ' + r.naoConfirmadas + '. Alarmes falsos: ' + r.alarmesFalsos + '. Erro na questão ou na explicação: ' + r.comProblema + '.<br>' +
        'O A tirou mais que o B em ' + r.aMaiorQueB + ' de ' + r.paresAB + '. O C melhorou depois de ler a correção em ' + r.cMelhorou + ' de ' + r.cTentou + '.</p>' : '') +
      (c.rodada ? '<div class="ok">Corrigidas agora: ' + c.rodada.feitas + '.' + (c.rodada.aviso ? ' Parou: ' + esc(c.rodada.aviso === 'COTA' ? 'a cota da IA acabou por hoje' : c.rodada.aviso) : '') + '</div>' : '') +
      (c.ligado ? '' : '<label for="sombraDisc">Matéria do teste</label><select id="sombraDisc">' + c.discs.map(function(d){ return '<option value="' + esc(d.id) + '"' + (d.id === ini.id ? ' selected' : '') + '>' + esc(d.nome) + '</option>'; }).join('') + '</select>') +
      '<div class="botoes"><button type="button" class="mini' + (c.ligado ? ' secundario' : '') + '" id="btSombra">' + (c.ligado ? 'Desligar' : 'Ligar por uma semana') + '</button>' + (c.ligado && r.fila ? '<button type="button" class="mini secundario" id="btSombraJa">Corrigir a fila agora</button>' : '') + '</div>' +
      (c.ultimas.length ? '<details style="margin-top:8px"><summary>Últimas respostas</summary>' + c.ultimas.map(function(u){
        return '<p style="margin:8px 0;font-size:14px"><b>' + esc(u.perfil) + (u.tentativa > 1 ? ' (2ª vez)' : '') + '</b> · ' + (u.nota === null ? esc(u.estado) : 'nota ' + u.nota) + ' · justa: ' + u.min + ' a ' + u.max + (u.veredito ? ' · <b>' + esc(u.veredito) + '</b>' : '') + '<br>' + esc(u.questao) + '<br><i>' + esc(u.resposta) + '</i>' + (u.motivo ? '<br>' + esc(u.motivo) : '') + '</p>'; }).join('') + '</details>' : '');
    $('btSombra').addEventListener('click', function(){ this.disabled = true; carregarSombraAdmin(c.ligado ? 'desligar' : 'ligar', c.ligado ? '' : $('sombraDisc').value); });
    if($('btSombraJa')) $('btSombraJa').addEventListener('click', function(){ this.disabled = true; this.textContent = 'Corrigindo…'; carregarSombraAdmin('agora'); });
  }).catch(function(e){ if(op){ el.insertAdjacentHTML('beforeend', '<div class="erro">' + esc(e.message) + '</div>'); [].forEach.call(el.querySelectorAll('button'), function(b){ b.disabled = false; }); } else el.classList.add('oculto'); });
}
// Configurações: avisos no celular (só para o administrador da plataforma)
function carregarAvisosAdmin(){
  var el = $('cfgAvisos'); if(!el) return;
  api('avisosConfigAdmin', {}).then(function(c){ el.classList.remove('oculto'); desenharAvisosAdmin(c); }).catch(function(){ el.classList.add('oculto'); });
}
function desenharAvisosAdmin(c){
  var el = $('cfgAvisos');
  el.innerHTML = '<h2>Avisos no celular</h2>' +
    (c.ligado ? '<div class="ok">Ligados · projeto ' + esc(c.projeto) + ' · ' + c.celulares + ' aparelho(s) cadastrado(s).</div><div class="botoes"><button type="button" class="secundario mini" id="avTeste">Enviar um aviso de teste para mim</button></div><div id="avTesteMsg"></div>' +
      ((c.historico || []).length ? '<details style="margin-top:8px"><summary class="link">Últimos envios (' + c.historico.length + ')</summary><div class="tabelaBox"><table><tr><th>Quando</th><th>Aviso</th><th>Chegou</th><th>Falhou</th></tr>' +
        c.historico.map(function(h){ return '<tr><td>' + esc(h.em) + '</td><td>' + esc(h.titulo) + '</td><td>' + h.ok + ' de ' + h.aparelhos + '</td><td>' + (h.falhas ? '<span style="color:#c62828">' + h.falhas + (h.erro ? ' · ' + esc(h.erro) : '') + '</span>' : '—') + '</td></tr>'; }).join('') + '</table></div></details>' : '') :
      '<p class="aviso" style="margin-top:0">Ainda não configurados. É uma configuração única no Firebase (gratuito, sua conta Google).</p>') +
    '<details' + (c.ligado ? '' : ' open') + ' style="margin-top:8px"><summary class="link">' + (c.ligado ? 'Trocar a configuração' : 'Como configurar (uns 10 minutos)') + '</summary>' +
    '<ol style="font-size:14px;line-height:1.6;padding-left:20px">' +
      '<li>Abra <a href="https://console.firebase.google.com" target="_blank" rel="noopener">console.firebase.google.com</a> → <b>Criar um projeto</b> (ex.: "aula-por-ia"; pode desligar o Google Analytics).</li>' +
      '<li>Na engrenagem ⚙️ → <b>Configurações do projeto</b> → aba <b>Geral</b> → em "Seus apps", clique no ícone <b>&lt;/&gt;</b> (Web), dê o apelido "Aula por IA" e registre. Copie o bloco <b>firebaseConfig</b> e cole no campo 1.</li>' +
      '<li>Aba <b>Cloud Messaging</b> → "Configuração da Web" → <b>Certificados push da Web</b> → <b>Gerar par de chaves</b>. Copie a chave e cole no campo 2.</li>' +
      '<li>Aba <b>Contas de serviço</b> → <b>Gerar nova chave privada</b>. Baixa um arquivo .json: escolha ele no campo 3. Esse arquivo é secreto: depois de salvar aqui, pode apagar do computador.</li></ol>' +
    '<label class="rot">1. Bloco firebaseConfig</label><textarea id="avWeb" style="min-height:90px" placeholder="const firebaseConfig = { apiKey: ..., projectId: ..., ... };"></textarea>' +
    '<label class="rot" style="margin-top:8px">2. Chave do certificado push da Web</label><input type="text" id="avVapid" autocomplete="off">' +
    '<label class="rot" style="margin-top:8px">3. Arquivo da conta de serviço (.json)</label><input type="file" id="avConta" accept=".json,application/json">' +
    '<div class="botoes"><button type="button" id="avSalvar">Salvar e testar</button></div><div id="avMsg"></div></details>' +
    '<p class="aviso" style="margin-top:8px">Os alunos ativam no próprio celular (cartão no topo de "Minhas matérias") e podem desligar quando quiserem. No iPhone, só funciona com o app adicionado à tela de início. Não usa a cota do Gemini.</p>';
  var t = $('avTeste');
  if(t) t.addEventListener('click', function(){ t.disabled = true;
    api('testarAvisos', {}).then(function(r){ t.disabled = false; $('avTesteMsg').innerHTML = r.enviados ? '<div class="ok">Enviado para ' + r.enviados + ' aparelho(s) seu(s).</div>' : '<div class="aviso">Nenhum aparelho seu com avisos ligados. Ative no seu celular em "Minhas matérias" (entrando como aluno) e teste de novo.</div>'; })
      .catch(function(e){ t.disabled = false; $('avTesteMsg').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; }); });
  $('avSalvar').addEventListener('click', function(){
    var b = this, f = $('avConta').files[0];
    if(!f){ $('avMsg').innerHTML = '<div class="erro">Escolha o arquivo da conta de serviço (passo 4).</div>'; return; }
    b.disabled = true; $('avMsg').innerHTML = '<p class="carregando">Salvando e testando o acesso ao Firebase…</p>';
    f.text().then(function(conta){ return api('salvarAvisosConfig', {web: $('avWeb').value, vapid: $('avVapid').value, conta: conta}); })
      .then(function(c2){ desenharAvisosAdmin(c2); })
      .catch(function(e){ b.disabled = false; $('avMsg').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
  });
}

function desenharEtapas(){
  $('etapasBox').innerHTML = etapasEdit.map(function(e, i){
    var soma = e.itens.reduce(function(s, it){ return s + (Number(String(it.valor).replace(',', '.')) || 0); }, 0);
    return '<div class="etapaEd" data-et="' + i + '">' +
      '<div class="etapaCab"><input type="text" data-c="nome" value="' + esc(e.nome) + '" aria-label="Nome da etapa" style="width:90px;font-weight:bold">' +
      '<label>Peso na média <input type="number" min="0" step="0.5" data-c="peso" value="' + esc(e.peso) + '" style="width:70px"></label>' +
      '<label title="vale só para as aulas sem assunto marcado">Exercícios até <input type="date" data-c="fim" value="' + esc(e.fim) + '" style="width:150px"></label>' +
      (etapasEdit.length > 1 ? '<button type="button" class="secundario mini" data-tiraret="' + i + '">Remover etapa</button>' : '') + '</div>' +
      (GRUPOS_FORM === null ? '' : '<div data-tmbox="1" style="margin:6px 0 4px;font-size:14px"><b>Assuntos que caem nesta prova:</b> ' + (GRUPOS_FORM.length ? GRUPOS_FORM.map(function(g){ return '<label style="display:inline-flex;gap:4px;align-items:center;margin:2px 12px 2px 0;font-weight:normal"><input type="checkbox" data-tm="' + esc(g.id) + '"' + ((e.temas || []).indexOf(g.id) !== -1 ? ' checked' : '') + '> ' + esc(g.nome) + '</label>'; }).join('') : '<span class="aviso">ainda não há grandes temas (eles aparecem depois das aulas gravadas).</span>') + '</div>') +
      '<div style="margin:2px 0 6px;font-size:14px"><label>Ou escreva o que cai <span class="aviso">(vale também para os temas que ainda vão surgir)</span><input type="text" data-c="assuntos" value="' + esc(e.assuntos || '') + '" placeholder="ex.: água, pH e acidez, carboidratos" style="width:100%;margin-top:3px"></label></div>' +
      '<table class="itensEd"><tbody>' + e.itens.map(function(it, j){
        return '<tr data-it="' + j + '"><td><select data-t="tipo" aria-label="Tipo">' + ['prova', 'trabalho', 'aulas'].map(function(t){ return '<option value="' + t + '"' + (it.tipo === t ? ' selected' : '') + '>' + NOMES_TIPO[t] + '</option>'; }).join('') + '</select></td>' +
          '<td><input type="text" data-t="nome" value="' + esc(it.nome) + '" aria-label="Título do item" title="título que aparece na tela de notas (ex.: Trabalho de embutidos)" placeholder="título, ex.: Trabalho de embutidos" style="min-width:190px">' +
          (it.tipo === 'trabalho' ? '<div style="margin-top:4px;font-size:14px;width:0;min-width:100%"><label style="font-weight:normal;display:block">📅 Entrega <input type="datetime-local" data-t="entrega" value="' + esc(it.entrega || '') + '" style="max-width:100%;box-sizing:border-box"></label><span class="aviso" style="display:block">(opcional: vai para a agenda sua e dos alunos)</span>' +
            '<textarea data-t="descricao" rows="2" placeholder="Descrição para os alunos: o que fazer, formato, individual ou em grupo…" aria-label="Descrição do trabalho" style="display:block;width:100%;box-sizing:border-box;margin-top:4px">' + esc(it.descricao || '') + '</textarea></div>' : '') + '</td>' +
          '<td style="white-space:nowrap"><input type="number" min="0" max="10" step="0.5" data-t="valor" value="' + esc(it.valor) + '" aria-label="Valor" style="width:70px"> <span class="aviso">pontos</span></td>' +
          '<td><button type="button" class="secundario mini" data-tirarit="' + i + '|' + j + '" aria-label="Remover item">×</button></td></tr>';
      }).join('') + '</tbody></table>' +
      '<p class="aviso" style="margin:4px 0 0">Dê um <b>título</b> a cada item (ex.: "Trabalho de embutidos", "Lista de exercícios 2"): é ele que aparece na tela de notas. A nota da etapa é a soma dos pontos dos itens.</p>' +
      '<div class="linha" style="border:0;padding:6px 0 0"><button type="button" class="secundario mini" data-maisit="' + i + '">+ Item</button>' +
      '<span>Total: <b' + (Math.abs(soma - 10) > 0.01 ? ' style="color:#c62828"' : '') + '>' + nota10(soma) + '</b> de 10' + (Math.abs(soma - 10) > 0.01 ? ' <span class="tag t-warn">precisa somar 10</span>' : '') + '</span></div></div>';
  }).join('') + avisoTemasSemProva() +
  '<p class="aviso" style="margin-top:6px">Média final = ' + (pesosIguais(etapasEdit) ? '(' + etapasEdit.map(function(e){ return esc(e.nome); }).join(' + ') + ') ÷ ' + etapasEdit.length
    : '(' + etapasEdit.map(function(e){ return esc(e.nome) + ' × ' + nota10(e.peso); }).join(' + ') + ') ÷ soma dos pesos') +
  '. <b>É aqui que se define o que cai em cada prova</b> (ex.: P1 = água, pH e acidez, carboidratos; P2 = proteínas e lipídios). A cada aula catalogada, a IA encaixa cada assunto na prova certa pelo conteúdo, não pela data (aula de revisão entra como complemento dos temas que já existem). No Prova por IA, ao escolher a P1 ou a P2, esses assuntos já vêm marcados para você só desmarcar o que não cai; o estudo dos alunos e o gerador de prova usam a mesma lista. Os exercícios em aula também entram na etapa pelo assunto, mesmo que a prova seja adiada. Aulas sem assunto marcado entram pela data: até a data informada ou, se ficar em branco, até a data da prova da etapa cadastrada no Prova por IA.</p>';
  var box = $('etapasBox');
  box.querySelectorAll('[data-tm]').forEach(function(c){ c.addEventListener('change', function(){ lerEtapas(); desenharEtapas(); }); });
  box.querySelectorAll('[data-tiraret]').forEach(function(b){ b.addEventListener('click', function(){ lerEtapas(); etapasEdit.splice(Number(b.dataset.tiraret), 1); desenharEtapas(); }); });
  box.querySelectorAll('[data-maisit]').forEach(function(b){ b.addEventListener('click', function(){ lerEtapas(); etapasEdit[Number(b.dataset.maisit)].itens.push({id:'', tipo:'trabalho', nome:'Trabalho', valor:0}); desenharEtapas(); }); });
  box.querySelectorAll('[data-tirarit]').forEach(function(b){ b.addEventListener('click', function(){
    lerEtapas(); var p = b.dataset.tirarit.split('|'); var e = etapasEdit[Number(p[0])];
    if(e.itens.length > 1) e.itens.splice(Number(p[1]), 1); desenharEtapas();
  }); });
  box.querySelectorAll('input, select').forEach(function(inp){ inp.addEventListener('change', function(){ lerEtapas(); desenharEtapas(); }); });
}
// grandes temas que não caem em nenhuma prova: as aulas deles seguem a data (aviso só quando os assuntos já estão em uso)
function avisoTemasSemProva(){
  if(!GRUPOS_FORM || !GRUPOS_FORM.length) return '';
  var marcados = {}, usa = false;
  etapasEdit.forEach(function(e){ (e.temas || []).forEach(function(id){ marcados[id] = true; usa = true; }); });
  if(!usa) return '<p class="aviso" style="margin:6px 0 0">💡 Marque os assuntos de cada prova para as aulas irem para a prova certa mesmo quando a prova é adiada.</p>';
  var faltam = GRUPOS_FORM.filter(function(g){ return !marcados[g.id]; });
  if(!faltam.length) return '<p class="ok" style="margin:6px 0 0">✓ Todos os grandes temas estão em alguma prova.</p>';
  return '<div class="alerta" style="margin:6px 0 0">' + faltam.map(function(g){ return '⚠ <b>' + esc(g.nome) + '</b>' + (g.aulas && g.aulas.length ? ' (aula' + (g.aulas.length > 1 ? 's ' : ' ') + g.aulas.join(', ') + ')' : '') + ' não está em nenhuma prova'; }).join('<br>') +
    '<br><span class="aviso">As aulas desses assuntos seguem a data ("Exercícios até"). Marque cada um na prova em que cai.</span></div>';
}
function lerEtapas(){
  $('etapasBox').querySelectorAll('[data-et]').forEach(function(box){
    var e = etapasEdit[Number(box.dataset.et)];
    box.querySelectorAll('.etapaCab [data-c]').forEach(function(inp){ e[inp.dataset.c] = inp.dataset.c === 'peso' ? String(inp.value).replace(',', '.') : inp.value; });
    var ass = box.querySelector('[data-c="assuntos"]'); if(ass) e.assuntos = ass.value;
    var tb = box.querySelector('[data-tmbox]'); if(tb) e.temas = Array.prototype.slice.call(tb.querySelectorAll('[data-tm]')).filter(function(c){ return c.checked; }).map(function(c){ return c.dataset.tm; });
    box.querySelectorAll('[data-it]').forEach(function(tr){
      var it = e.itens[Number(tr.dataset.it)];
      var tipoAntes = it.tipo;
      tr.querySelectorAll('[data-t]').forEach(function(inp){ it[inp.dataset.t] = inp.dataset.t === 'valor' ? String(inp.value).replace(',', '.') : inp.value; });
      if(it.tipo !== tipoAntes && (!it.nome || it.nome === NOMES_TIPO[tipoAntes] || /^Prova \d+$/.test(it.nome))) it.nome = NOMES_TIPO[it.tipo];
    });
  });
}
// dica_ (opcional): frase curta de ajuda que aparece embaixo do campo
function campo(id, rotulo, tipo, valor, classe_, ph, dica_){
  return '<div class="' + (classe_ || '') + '"><label class="rot" for="' + id + '">' + rotulo + '</label><input type="' + tipo + '" id="' + id + '" value="' + esc(valor) + '"' +
    (ph ? ' placeholder="' + esc(ph) + '"' : '') + (tipo === 'number' ? ' min="0"' : '') + '>' + (dica_ ? '<span class="campoDica">' + dica_ + '</span>' : '') + '</div>';
}
function semestreAtual(){ var d = new Date(); return d.getFullYear() + '.' + (d.getMonth() < 6 ? 1 : 2); }

/* ================= MINHA CONTA E PRIMEIROS PASSOS (31/12/2026) =================
   Senha e chave ficam dentro de Configurações (antes a senha estava em outra página). Os mesmos dois blocos formam os
   "Primeiros passos" do professor novo: senha → chave do Gemini, e só depois começa o tutorial das abas (ajuda.js espera
   window.INICIO_CONTA = 'ok'). Quem adia continua com o aviso amarelo da chave e com tudo em Configurações. */
var BACKEND_LOGIN = 'https://script.google.com/macros/s/AKfycbxthqK2s3ErBbC8yhUoU9BWIwVnJvB3JBkULK6BGmiisybYnjrSQ_dRHDSEmz0gByoQeg/exec';   // o login é do Estudar com IA
function apiConta(acao, dados){
  return fetch(BACKEND_LOGIN, {method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'}, body: JSON.stringify({acao: acao, dados: Object.assign({token: token}, dados || {})})})
    .then(function(r){ if(!r.ok) throw new Error('O servidor respondeu ' + r.status + '.'); return r.json(); })
    .then(function(j){ if(!j.ok) throw new Error(j.erro || 'Não deu para concluir.'); return j.resultado || {}; });
}
function htmlSenhaConta(s){
  return '<p style="margin-top:0">' + (s.temSenha ? 'Você entra com <b>' + esc(s.email) + '</b> e a sua senha, ou pelo botão do Google. Para trocar a senha:'
      : '<b>Por que criar uma senha?</b> Hoje você entra pelo botão do Google. Com uma senha daqui, você entra no computador da sala com <b>' + esc(s.email) + '</b> e a senha, <b>sem abrir o seu Gmail</b> numa máquina que outras pessoas usam. O botão do Google continua funcionando.') + '</p>' +
    '<form data-senhaconta><input type="text" value="' + esc(s.email) + '" autocomplete="username" hidden>' +
    (s.temSenha ? '<label class="rot">Senha atual<input type="password" name="atual" autocomplete="current-password"></label>' : '') +
    '<label class="rot" style="margin-top:8px">' + (s.temSenha ? 'Nova senha' : 'Crie a senha') + ' (mínimo 8 caracteres)<input type="password" name="nova" autocomplete="new-password"></label>' +
    '<label class="rot" style="margin-top:8px">Repita a senha<input type="password" name="conf" autocomplete="new-password"></label>' +
    (s.temSenha ? '' : '<p class="aviso" style="margin:6px 0 0">Não use a mesma senha do Gmail.</p>') +
    '<div class="botoes"><button type="submit">' + (s.temSenha ? 'Trocar senha' : 'Criar senha') + '</button></div><div data-msg></div></form>';
}
function ligarSenhaConta(cx, pronto){
  var f = cx.querySelector('[data-senhaconta]'), msg = f.querySelector('[data-msg]'), b = f.querySelector('[type=submit]');
  var diz = function(t, ruim){ msg.innerHTML = '<div class="' + (ruim ? 'erro' : 'ok') + '">' + esc(t) + '</div>'; };
  f.addEventListener('submit', function(ev){
    ev.preventDefault(); var nova = f.elements.nova.value;
    if(nova.length < 8) return diz('A senha precisa ter pelo menos 8 caracteres.', true);
    if(nova !== f.elements.conf.value) return diz('As duas senhas não são iguais.', true);
    b.disabled = true; msg.innerHTML = '<p class="carregando">Salvando…</p>';
    apiConta('definirSenha', {senhaAtual: f.elements.atual ? f.elements.atual.value : '', senhaNova: nova}).then(function(){ b.disabled = false; pronto(); })
      .catch(function(e){ b.disabled = false; diz(e.message, true); });
  });
}
function htmlGuiaChave(tem){
  var a = '<a class="link" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">';
  var passos = '<ol style="margin:6px 0 8px 20px;padding:0;line-height:1.55"><li>Abra a ' + a + '<b>página de chaves do Google ↗</b></a> e entre com a sua conta Google.</li>' +
    '<li>Na primeira vez, aceite os termos: o Google costuma criar um projeto e uma chave sozinho. Se não aparecer nenhuma, toque em <b>Criar chave de API</b> (Create API key).</li>' +
    '<li>Copie a chave inteira e cole aqui embaixo.</li></ol>' +
    '<p class="aviso" style="margin:0 0 8px"><b>É de graça: não cadastre cartão de crédito.</b> Se o Google oferecer "Configurar faturamento" (Set up billing), não aceite. Sem faturamento não existe cobrança: quando o limite do dia acaba, a IA só espera o dia seguinte.</p>';
  return (tem ? '<details style="margin-top:10px"><summary>Como criar uma chave</summary>' + passos + '</details>'
      : '<p style="margin:0"><b>Por que a chave?</b> É ela que liga a inteligência artificial do Google às suas aulas: transcrever, criar questões, corrigir e escrever a apostila. Cada professor usa a sua, e a cota de um não atrapalha a do outro.</p>' + passos) +
    '<details style="margin-top:6px"><summary>Quer ter mais de uma chave? (opcional)</summary><p style="margin:6px 0">O limite gratuito é <b>por projeto, não por chave</b>: outra chave no mesmo projeto não acrescenta nada. Na ' + a + 'página de chaves</a>, toque em <b>Criar chave de API</b> e, na escolha do projeto, crie um <b>projeto novo</b> (ex.: "aulas 2"), também sem faturamento. Copie a chave e guarde aqui. Cabem até 5; quando a cota de uma acaba, a plataforma passa para a próxima.</p></details>';
}
function abrirCaixaCfg(id){
  var cx = $(id); if(!cx) return;
  try { var a = JSON.parse(localStorage.getItem('cfgAbertas') || '{}'); a[id] = true; localStorage.setItem('cfgAbertas', JSON.stringify(a)); } catch(e){}   // a página ainda pode redesenhar as caixas
  cx.classList.remove('recolhida'); cx.classList.add('aberta'); cx.scrollIntoView({behavior: 'smooth', block: 'start'});
}
function carregarContaCfg(feito){
  var el = $('cfgContaCorpo');
  apiConta('sessao').then(function(s){
    if(!s.logado) throw new Error('Sua sessão expirou. Entre de novo.');
    el.innerHTML = '<p style="margin-top:0"><b>' + esc(s.nome) + '</b><br><span class="aviso">' + esc(s.email) + '</span></p>' + (feito ? '<div class="ok">✓ ' + esc(feito) + '</div>' : '') +
      (s.temSenha ? '<details><summary>Trocar a senha</summary>' + htmlSenhaConta(s) + '</details>' : htmlSenhaConta(s));
    ligarSenhaConta(el, function(){
      carregarContaCfg(s.temSenha ? 'Senha trocada.' : 'Senha criada. Agora você também entra com e-mail e senha.');
      if(resumo && !resumo.temChave) setTimeout(function(){ abrirCaixaCfg('cfgChave'); }, 1200);   // próximo passo natural
    });
  }).catch(function(e){ el.innerHTML = '<p class="erro">' + esc(e.message) + '</p>'; });
}
$('avisoChaveIr').addEventListener('click', function(){ abrirAba('cfg'); abrirCaixaCfg('cfgChave'); });

var INICIO_VISTO = false;
function soltarTutorial(){ window.INICIO_CONTA = 'ok'; }
function primeirosPassos(){
  if(INICIO_VISTO) return; INICIO_VISTO = true;
  var marca = 'inicio_conta:' + String(sessao && sessao.email || ''), guardado = ''; try{ guardado = localStorage.getItem(marca); }catch(e){}
  if(guardado){ soltarTutorial(); return; }
  var nuncaMais = function(){ try{ localStorage.setItem(marca, '1'); }catch(e){} soltarTutorial(); };
  Promise.all([api('ajudaLer'), apiConta('sessao')]).then(function(r){
    var m = r[0] || {}, s = r[1], l = [];
    if(!s.logado || G.fase === 'gravando') return soltarTutorial();
    if(!s.temSenha) l.push('senha'); if(!resumo.temChave) l.push('chave');
    // já passou por aqui, não falta nada, ou é professor antigo que já usa a plataforma: não interrompe
    if((m.inicioConta && m.inicioConta.visto) || !l.length || (resumo.temChave && m.aulasProf && m.aulasProf.visto)) return nuncaMais();
    janelaInicio(l, s, function(){ nuncaMais(); api('ajudaMarcar', {chave: 'inicioConta', visto: true}).catch(function(){}); });
  }).catch(soltarTutorial);
}
function janelaInicio(l, s, fim){
  var f = document.createElement('div'); f.id = 'inicioConta'; f.setAttribute('role', 'dialog'); f.setAttribute('aria-modal', 'true'); f.setAttribute('aria-label', 'Primeiros passos');
  f.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(10,20,45,.62);overflow:auto;padding:16px 10px';
  document.body.appendChild(f);
  var i = 0, passa = function(){ i++; if(i < l.length) mostra(); else { f.remove(); fim(); } };
  var mostra = function(){
    var senha = l[i] === 'senha', ultimo = i === l.length - 1;
    f.innerHTML = '<div class="caixa" style="max-width:560px;margin:0 auto"><p class="aviso" style="margin:0">Primeiros passos · ' + (i + 1) + ' de ' + l.length + '</p><h2>' + (senha ? '👤 Crie a sua senha' : '🔑 Ligue a inteligência artificial') + '</h2>' +
      (senha ? htmlSenhaConta(s) : htmlGuiaChave(false) + '<label class="rot" style="margin-top:12px">Cole a chave<input type="password" data-ichave autocomplete="off" placeholder="começa com AQ. ou AIza"></label><div class="botoes"><button type="button" data-iguarda>Conferir e guardar</button></div><div data-imsg></div>') +
      '<p style="margin:12px 0 0"><button type="button" class="link" data-idepois>' + (ultimo ? 'Fazer depois' : 'Fazer depois e ir para o próximo') + '</button></p><p class="aviso" style="margin:4px 0 0">Fica tudo em ⚙️ Configurações, para quando você quiser.</p></div>';
    f.scrollTop = 0; f.querySelector('[data-idepois]').addEventListener('click', passa);
    if(senha) return ligarSenhaConta(f, passa);
    var b = f.querySelector('[data-iguarda]'), msg = f.querySelector('[data-imsg]'), inp = f.querySelector('[data-ichave]');
    b.addEventListener('click', function(){
      var v = inp.value.trim(); if(!v){ inp.focus(); return; }
      b.disabled = true; msg.innerHTML = '<p class="carregando">Conferindo a chave com o Google…</p>';
      api('guardarChave', {chave: v, testar: true}).then(function(x){ atualizarAvisoChave(x.length); passa(); if(abaAtual === 'cfg') carregarChaves(); else if(abaAtual === 'aula') abrirAba('aula'); })
        .catch(function(e){ b.disabled = false; msg.innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
    });
  };
  mostra();
}

/* ================= CHAVES ================= */
function desenharChaves(lista){
  $('cfgChaveGuia').innerHTML = htmlGuiaChave(lista.length > 0);
  $('listaChaves').innerHTML = lista.length ? lista.map(function(c, i){
    return '<div class="linha"><span>Chave ' + (i + 1) + ' <span class="mono">' + esc(c) + '</span></span><button type="button" class="secundario mini" data-rem="' + i + '">Remover</button></div>';
  }).join('') : '<p class="aviso">Nenhuma chave guardada.</p>';
  $('listaChaves').querySelectorAll('[data-rem]').forEach(function(b){
    b.addEventListener('click', function(){
      if(b.textContent !== 'Confirmar'){ b.textContent = 'Confirmar'; return; }
      b.disabled = true;
      api('removerChave', {indice: Number(b.dataset.rem)}).then(function(l){ desenharChaves(l); atualizarAvisoChave(l.length); })
        .catch(function(e){ b.disabled = false; msgChave(e.message, true); });
    });
  });
}
function atualizarAvisoChave(n){ $('avisoChave').classList.toggle('oculto', n > 0); if(resumo) resumo.temChave = n > 0; }
function msgChave(t, erro){ $('msgChave').innerHTML = t ? '<div class="' + (erro ? 'erro' : 'ok') + '">' + t + '</div>' : ''; }
function carregarChaves(){
  msgChave(''); $('listaChaves').innerHTML = '<p class="carregando">Carregando…</p>';
  api('chaves').then(desenharChaves).catch(function(e){ msgChave(esc(e.message), true); });
  carregarConfigGeral();
}

/* ---- configurações gerais: rotinas automáticas e consumo ---- */
function carregarConfigGeral(){
  $('cfgApostilas').innerHTML = '<p class="carregando">Carregando…</p>';
  api('configGeral').then(desenharConfigGeral).catch(function(e){ $('cfgApostilas').innerHTML = '<p class="erro">' + esc(e.message) + '</p>'; });
}
function desenharClaude(c){
  var cx = $('cxClaude'); if(!cx) return;
  if(!c.permitido && !c.professores){ cx.hidden = true; return; }
  cx.hidden = false;
  var h = '<h2>Claude nas funções fortes</h2>';
  if(c.permitido){
    h += '<p style="margin-top:0">As tarefas que usam os modelos fortes (gerar e revisar prova, corrigir as provas dos alunos, vista de prova, ler questões de prova) podem usar o <b>Claude da sua assinatura do claude.ai</b>, em vez do Gemini. Consome o uso do seu plano do Claude, não API paga. O Claude demora 1 a 3 minutos a mais para começar cada tarefa. A análise de vídeo continua no Gemini.</p>' +
      '<p style="margin:6px 0 4px"><b>Modelos ligados nas funções fortes</b> <span class="aviso">(o resto do site continua no Gemini comum)</span></p>' +
      '<label style="display:flex;gap:8px;align-items:center;margin:2px 0"><input type="checkbox" id="cfgUsaGem"' + (c.usarGemini ? ' checked' : '') + '> Usar o <b>Gemini</b></label>' +
      '<label style="display:flex;gap:8px;align-items:center;margin:2px 0"><input type="checkbox" id="cfgUsaCl"' + (c.usarClaude ? ' checked' : '') + (c.configurado ? '' : ' disabled') + '> Usar o <b>Claude</b>' + (c.configurado ? '' : ' <span class="aviso">(configure a rotina abaixo)</span>') + '</label>' +
      (c.usarGemini && c.usarClaude ? '<p style="margin:8px 0 4px"><b>Com os dois ligados, usar primeiro</b> <span class="aviso">(o outro entra se o primeiro falhar; dá para trocar no botão 🧠 no canto da tela)</span></p>' +
      '<label style="display:flex;gap:8px;align-items:center;margin:2px 0"><input type="radio" name="cfgPref" value="claude"' + (c.preferir !== 'gemini' ? ' checked' : '') + '> o <b>Claude</b></label>' +
      '<label style="display:flex;gap:8px;align-items:center;margin:2px 0"><input type="radio" name="cfgPref" value="gemini"' + (c.preferir === 'gemini' ? ' checked' : '') + '> o <b>Gemini</b></label>' : '') +
      '<p style="margin:10px 0 4px"><b>Rotina do Claude</b> ' + (c.configurado ? '<span class="tag t-ok">configurada · código termina em …' + esc(c.fim) + '</span>' : '<span class="tag t-warn">ainda não configurada</span>') + '</p>' +
      '<details class="aviso" style="margin:2px 0 8px"><summary class="link">Como criar a rotina (uma vez)</summary><ol style="margin:6px 0;padding-left:20px">' +
      '<li>No claude.ai, abra <b>Code → Routines</b> (claude.ai/code/routines) e abra a rotina <b>"Aula por IA – funções fortes"</b> (ou crie uma com o texto que o administrador passar).</li>' +
      '<li>Na rotina: <b>Add another trigger → API → Generate token</b>. Copie a <b>URL</b> e o <b>código</b> (aparece uma vez só).</li>' +
      '<li>No ambiente da rotina, libere a rede para <b>script.google.com</b> e <b>script.googleusercontent.com</b>.</li>' +
      '<li>Cole os dois abaixo, salve e clique em <b>Testar</b>.</li></ol></details>' +
      '<label class="rot" for="cfgClUrl">URL da rotina</label><input type="text" id="cfgClUrl" placeholder="https://api.anthropic.com/v1/claude_code/routines/trig_…/fire" autocomplete="off">' +
      '<label class="rot" for="cfgClTk">Código da rotina</label><input type="password" id="cfgClTk" placeholder="sk-ant-oat01-…' + (c.configurado ? ' (deixe em branco para manter)' : '') + '" autocomplete="off">' +
      '<div class="botoes"><button type="button" id="cfgClSalvar">Salvar</button><button type="button" class="secundario" id="cfgClTestar"' + (c.configurado ? '' : ' disabled') + '>Testar</button>' + (c.configurado ? '<button type="button" class="link" id="cfgClRemover">tirar a rotina</button>' : '') + '</div><div id="cfgClMsg"></div>';
  }
  if(c.professores){
    h += '<h4 style="margin-top:14px">Quem pode usar o Claude <span class="aviso">(só você vê)</span></h4><div id="cfgClQuem">' +
      c.professores.map(function(p){ return '<label style="display:flex;gap:8px;align-items:center;margin:3px 0"><input type="checkbox" data-clquem="' + esc(p.email) + '"' + (p.permitido ? ' checked' : '') + '> ' + esc(p.nome) + ' <span class="aviso">' + esc(p.email) + '</span></label>'; }).join('') +
      '</div><div class="botoes"><button type="button" class="secundario mini" id="cfgClQuemSalvar">Salvar quem pode usar</button></div><div id="cfgClQuemMsg"></div>';
  }
  cx.innerHTML = h;
  var msg = function(t, erro){ var m = $('cfgClMsg'); if(m) m.innerHTML = '<div class="' + (erro ? 'erro' : 'ok') + '">' + t + '</div>'; };
  var salvar = function(extra){
    var pref = (cx.querySelector('[name=cfgPref]:checked') || {}).value;
    return api('salvarClaudeConfig', {dados: Object.assign({preferir: pref, url: ($('cfgClUrl') || {}).value || '', tokenRotina: ($('cfgClTk') || {}).value || ''}, extra || {})});
  };
  [['cfgUsaGem', 'usarGemini'], ['cfgUsaCl', 'usarClaude']].forEach(function(p){ var x = $(p[0]); if(x) x.addEventListener('change', function(){
    var d = {}; d[p[1]] = x.checked;
    salvar(d).then(function(r){ desenharClaude(r); if(typeof chipIAForte === 'function') chipIAForte(); msg('✓ Salvo.'); }).catch(function(e){ x.checked = !x.checked; msg(esc(e.message), true); });
  }); });
  var bs = $('cfgClSalvar'); if(bs) bs.addEventListener('click', function(){ bs.disabled = true; salvar().then(function(x){ desenharClaude(x); msg('✓ Salvo.'); }).catch(function(e){ bs.disabled = false; msg(esc(e.message), true); }); });
  cx.querySelectorAll('[name=cfgPref]').forEach(function(r){ r.addEventListener('change', function(){ salvar().then(function(x){ desenharClaude(x); if(typeof chipIAForte === 'function') chipIAForte(); msg('✓ Preferência salva.'); }).catch(function(e){ msg(esc(e.message), true); }); }); });
  var br = $('cfgClRemover'); if(br) br.addEventListener('click', function(){ if(!window.confirm('Tirar a rotina do Claude? As funções fortes voltam a usar só o Gemini.')) return; salvar({remover: true}).then(function(x){ desenharClaude(x); msg('Rotina tirada.'); }).catch(function(e){ msg(esc(e.message), true); }); });
  var bt = $('cfgClTestar'); if(bt) bt.addEventListener('click', function(){
    bt.disabled = true; var t0 = Date.now(); var tic = setInterval(function(){ var s2 = Math.round((Date.now() - t0) / 1000); $('cfgClMsg').innerHTML = '<p class="carregando">Mandando um pedido de teste ao Claude… ' + Math.floor(s2 / 60) + ' min ' + (s2 % 60) + ' s (a sessão leva de 1 a 3 minutos para começar)</p>'; }, 1000);
    api('claudeTestar', {}).then(function(r){ clearInterval(tic); bt.disabled = false; msg(r.ok ? '✓ Funcionou: o Claude respondeu em ' + r.segundos + ' s' + (r.modelo ? ' (' + esc(r.modelo) + ')' : '') + '.' : 'O Claude respondeu, mas fora do formato esperado.', !r.ok); })
      .catch(function(e){ clearInterval(tic); bt.disabled = false; msg(esc(e.message), true); });
  });
  var bq = $('cfgClQuemSalvar'); if(bq) bq.addEventListener('click', function(){
    var l = Array.prototype.filter.call(cx.querySelectorAll('[data-clquem]'), function(x){ return x.checked; }).map(function(x){ return x.dataset.clquem; });
    bq.disabled = true; api('claudePermissoes', {emails: l}).then(function(x){ desenharClaude(x); $('cfgClQuemMsg').innerHTML = '<div class="ok">✓ Salvo.</div>'; }).catch(function(e){ bq.disabled = false; $('cfgClQuemMsg').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
  });
}
function desenharLeituras(r){
  var cx = $('cxLeituras'); if(!cx) return; cx.hidden = false;
  var tot = r.dias.reduce(function(a, d){ return {l: a.l + d.lidas, g: a.g + d.grave, v: a.v + d.leve}; }, {l: 0, g: 0, v: 0});
  cx.innerHTML = '<h2>🌙 O que a IA respondeu no dia</h2><p class="aviso" style="margin-top:0">De madrugada o Claude relê as respostas da IA, sem o nome de quem usou. Erro grave vira aviso para a pessoa ou o grupo, com o selo “correção feita por IA”. Se você discordar, retire.</p>' +
    '<p>' + (tot.l ? '<b>' + tot.l + '</b> lidas · <b>' + tot.g + '</b> com erro grave · <b>' + tot.v + '</b> com erro leve' : 'Nenhuma leitura ainda. A primeira sai na próxima madrugada.') + (r.pendentes ? ' · ' + r.pendentes + ' esperando' : '') + '</p>' +
    (r.dias.length ? '<details class="aviso"><summary class="link">por noite</summary>' + r.dias.map(function(d){ return '<div>' + esc(d.dia) + ': ' + d.lidas + ' lidas, ' + d.grave + ' graves, ' + d.leve + ' leves, ' + d.duvida + ' em dúvida</div>'; }).join('') + '</details>' : '') +
    r.correcoes.map(function(c){ return '<div style="margin:10px 0 0;padding-left:8px;border-left:3px solid #17389C;overflow-wrap:anywhere"><span class="aviso">' + esc(c.onde) + ' · ' + esc(c.em) + ' · visto por ' + c.viram + ' de ' + c.pessoas + '</span><div><b>A IA disse:</b> ' + esc(c.antes) + '</div><div><b>O certo é:</b> ' + esc(c.certo) + '</div><div class="aviso">Fonte: ' + esc(c.fonte) + ' · Causa: ' + esc(c.causa) + '</div>' + (c.estado === 'publicada' ? '<button type="button" class="link" data-leret="' + esc(c.id) + '">retirar o aviso</button>' : '<span class="tag t-cinza">retirada</span>') + '</div>'; }).join('');
  cx.querySelectorAll('[data-leret]').forEach(function(b){ b.addEventListener('click', function(){ b.disabled = true; api('leituraRetirar', {id: b.dataset.leret}).then(desenharLeituras).catch(function(e){ b.disabled = false; b.textContent = e.message; }); }); });
}
function desenharAuditor(res){
  var cx = $('cxAuditor'); if(!cx) return; cx.hidden = false;
  var l = Array.isArray(res) ? res : (res.relatorios || []), pub = res.publicacao;
  var vencendo = (res.tokens || []).filter(function(t){ return t.dias <= 30; });
  var l0 = l.filter(function(x){ return x.relevante !== false; })[0];
  var vs = res.versoes && res.versoes.n >= 180 ? res.versoes : null;
  cx.dataset.novidade = (l0 ? l0.id : '') + (pub && pub.estado === 'falhou' ? '|falhou ' + (pub.em || '') : '') + (vencendo.length ? '|token ' + vencendo.map(function(t){ return t.vence; }).join(',') : '') + (vs ? '|versoes ' + vs.n : '');
  var avisoVersoes = vs ? '<div class="erro" style="margin:6px 0">⚠ O servidor já guarda <b>' + vs.n + ' de 200 versões</b> (o Google não aceita mais que isso, e aí as mudanças param de ser publicadas). Apague as antigas: abra o <a href="https://script.google.com/home/projects/1ijCQIZLBGvuBa6Ub8tdoWok6B7-Jh7lU-MPit0csx4Enhq_naO1V45HC/edit" target="_blank" rel="noopener">projeto do servidor</a> → ícone de relógio (Histórico do projeto) → <b>Exclusão em massa de versões</b> → marque todas e exclua (a versão em uso o Google não deixa apagar).</div>' : '';
  var avisoToken = avisoVersoes + vencendo.map(function(t){ return '<div class="erro" style="margin:6px 0">⚠ O <b>' + esc(t.nome) + '</b> ' + (t.dias < 0 ? 'venceu em ' + esc(t.vence) + ': a publicação automática parou.' : 'vence em <b>' + t.dias + ' dia(s)</b> (' + esc(t.vence) + ').') +
    ' Para renovar: no GitHub, Settings → Developer settings → Personal access tokens → <i>Regenerate</i> (1 ano) e ' + esc(t.onde) + '. Se preferir, peça ao Claude Code que ele guia.</div>'; }).join('') +
    (res.tokens || []).filter(function(t){ return t.dias > 30; }).map(function(t){ return '<p class="aviso" style="margin:2px 0">🔑 ' + esc(t.nome) + ': vale até ' + esc(t.vence) + '.</p>'; }).join('');
  var ghBox = '<details class="aviso" style="margin:6px 0 10px"' + (res.github ? '' : ' open') + '><summary class="link">Publicação automática pelo GitHub: ' + (res.github ? '<b>ligada</b> (token …' + esc(res.githubFim) + ')' : '<b>desligada</b>') + '</summary>' +
    '<p style="margin:6px 0">Com o token, <b>✅ Aprovar</b> aceita a correção no repositório e o robô do GitHub confere, testa, publica e, se o servidor não responder, volta sozinho à versão anterior. Sem o token, aprovar só marca (e a publicação é pedida no chat).</p>' +
    '<input type="password" id="audGh" placeholder="github_pat_…' + (res.github ? ' (deixe em branco e salve para desligar)' : '') + '" autocomplete="off" style="max-width:420px"> <button type="button" class="mini secundario" id="audGhSalvar">Salvar token</button></details>' + avisoToken;
  var pc = res.pedidosClaude || {};
  var pedBox = '<details class="aviso" style="margin:6px 0 10px"' + (pc.ligado ? '' : ' open') + '><summary class="link">Pedidos na hora (Claude): ' + (pc.ligado ? '<b>ligados</b> (código …' + esc(pc.fim) + ')' : '<b>desligados</b>') + '</summary>' +
    '<p style="margin:6px 0">Liga o <b>👍 Pode fazer</b> das sugestões e as <b>sugestões que você manda pelo 💬 Avisar</b>: o Claude começa a programar na hora. As suas são publicadas sozinhas; as de outras pessoas voltam para você aprovar. Para ligar: abra a rotina <b>“Aula por IA — pedidos de melhoria (na hora)”</b> em claude.ai/code/routines → <i>Add trigger → API → Generate token</i>, e cole aqui a URL e o código.</p>' +
    '<input type="text" id="pedUrl" placeholder="https://api.anthropic.com/v1/claude_code/routines/trig_…/fire" style="max-width:520px"><br><input type="password" id="pedTk" placeholder="sk-ant-…' + (pc.ligado ? ' (deixe os dois em branco e salve para desligar)' : '') + '" autocomplete="off" style="max-width:420px;margin-top:4px"> <button type="button" class="mini secundario" id="pedSalvar">Salvar</button><div id="pedMsg"></div></details>';
  var pubBox = pub ? '<p style="margin:0 0 10px">Última publicação pelo robô: ' + (pub.estado === 'ok' ? '✅ publicada' : pub.estado === 'falhou' ? '❌ <b>não publicou</b> (nada mudou no ar, ou voltou sozinho)' : pub.estado === 'andamento' ? '⏳ em andamento' : pub.estado === 'nenhuma' ? 'nenhuma ainda' : '⚠ ' + esc(pub.erro || '')) +
    (pub.em ? ' · ' + esc(pub.em) : '') + (pub.url ? ' · <a href="' + esc(pub.url) + '" target="_blank" rel="noopener">detalhes</a>' : '') +
    (pub.estado === 'ok' || pub.estado === 'falhou' ? ' · <button type="button" class="link" id="audVoltar">↩ voltar à versão anterior</button>' : '') + '</p>' : '';
  var cor = {alta: '#c62828', media: '#b07d00', baixa: '#4b5563'};
  cx.innerHTML = '<h2>🔎 Auditor da madrugada</h2><p class="aviso" style="margin-top:0">Todo dia às 5h30 o Claude (sua assinatura) confere o que deu errado nas últimas 36 h, os documentos gerados (como um avaliador do órgão) e as leituras novas da progressão, com as regras do site do CEFET. Corrige sozinho dado da progressão quando relê o documento original e acha o erro (cada correção pode ser desfeita aqui). Erro de programa e desenho novo das aulas em trilha vêm como proposta: <b>✅ Aprovar</b> e o robô do GitHub testa e publica sozinho (dá para voltar à versão anterior aqui); <b>❌ Recusar</b> descarta. Nada muda no código sem a sua aprovação.</p>' +
    ghBox + pedBox + pubBox + (!l.length ? '<p class="aviso">Nenhum relatório ainda. O primeiro sai na próxima manhã.</p>' : l.map(function(r, k){
      return '<details style="margin:8px 0;border:1px solid var(--linha);border-radius:8px;padding:6px 10px"' + (k === 0 ? ' open' : '') + '><summary style="cursor:pointer"><b>' + esc(r.em) + '</b> · ' + esc(r.resumo) + '</summary>' +
        r.itens.map(function(i, ix){ return '<div style="margin:8px 0 0;padding-left:8px;border-left:3px solid ' + (cor[i.gravidade] || '#4b5563') + '"><b>' + esc(i.titulo) + '</b> <span class="aviso">· ' + esc(i.area) + ' · ' + esc(i.gravidade) + '</span>' +
          (i.explicacao ? '<div style="font-size:14px;white-space:pre-line">' + esc(i.explicacao) + '</div>' : '') + (i.feito ? '<div class="aviso">✓ Feito: ' + esc(i.feito) + '</div>' : '') +
          (i.sugestao ? '<details class="aviso"' + (/github\.com/.test(i.sugestao) ? ' open' : '') + '><summary class="link">sugestão de correção</summary><div style="white-space:pre-wrap;font-size:13px">' + esc(i.sugestao).replace(/(https:\/\/github\.com\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>') + '</div></details>' : '') +
          (i.sugestao && !/github\.com|auditor\//.test(i.sugestao) ? pedidoHTML(r.id, Object.assign({_i: ix}, i)) : '') +
          (/github\.com|auditor\//.test(i.sugestao || '') ? (i.decisao ? '<div class="aviso">' + (i.decisao.decisao === 'aprovada' ? '✅ Aprovada' : '❌ Recusada') + ' em ' + esc(i.decisao.em) + esc(i.decisao.nota || '') + (i.decisao.decisao === 'aprovada' && !i.decisao.nota ? ' — peça no chat: "publica as correções aprovadas"' : '') + '</div>'
            : i.prSituacao ? '<div class="aviso">' + prSituacaoTxt(i) + '</div>'
            : '<div class="botoes" style="margin:4px 0"><button type="button" class="mini" data-audec="' + esc(r.id) + '|' + ix + '|aprovada">✅ Aprovar correção</button><button type="button" class="mini secundario" data-audec="' + esc(r.id) + '|' + ix + '|recusada">❌ Recusar</button></div>') : '') + '</div>'; }).join('') +
        (r.correcoes.length ? '<p style="margin:10px 0 2px"><b>Correções feitas na progressão</b></p>' + r.correcoes.map(function(c){
          return '<div style="font-size:13.5px;margin:4px 0">Item ' + esc(c.chave) + ' · <b>' + esc(c.campo) + '</b>: ' + esc(c.antes) + ' → ' + esc(c.depois) + '<br><span class="aviso">' + esc(c.motivo) + '</span> ' +
            (c.desfeito ? '<span class="tag t-cinza">desfeita em ' + esc(c.desfeito) + '</span>' : '<button type="button" class="link" data-audesf="' + esc(c.id) + '">desfazer</button>') + '</div>'; }).join('') : '') +
        '</details>';
    }).join('')) + '<div id="auditorMsg"></div>';
  cx.querySelectorAll('[data-audec]').forEach(function(b){ b.addEventListener('click', function(){
    var p = b.dataset.audec.split('|');
    if(p[2] === 'aprovada' && !window.confirm(res.github ? 'Aprovar e publicar esta correção? O robô do GitHub roda os testes, publica e, se o servidor não responder, volta sozinho à versão anterior.' : 'Aprovar esta correção? Ela fica marcada; a publicação acontece quando você pedir no chat ("publica as correções aprovadas").')) return;
    b.disabled = true; api('auditorDecidir', {relatorioId: p[0], indice: Number(p[1]), decisao: p[2]}).then(desenharAuditor).catch(function(e){ b.disabled = false; $('auditorMsg').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
  }); });
  ligarPedidos(cx, function(){ api('auditorListar').then(desenharAuditor); });
  var ps = $('pedSalvar'); if(ps) ps.addEventListener('click', function(){ ps.disabled = true; api('pedidosClaudeSalvar', {url: $('pedUrl').value, claudeToken: $('pedTk').value}).then(function(){ return api('auditorListar'); }).then(desenharAuditor).catch(function(e){ ps.disabled = false; $('pedMsg').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; }); });
  var gs = $('audGhSalvar'); if(gs) gs.addEventListener('click', function(){ gs.disabled = true; api('auditorGithubSalvar', {githubToken: $('audGh').value}).then(function(){ return api('auditorListar'); }).then(desenharAuditor).catch(function(e){ gs.disabled = false; $('auditorMsg').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; }); });
  var vv = $('audVoltar'); if(vv) vv.addEventListener('click', function(){ if(!window.confirm('Voltar à versão anterior? O robô desfaz a última mudança no código e publica de novo (leva uns 2 minutos).')) return; vv.disabled = true;
    api('auditorDesfazerPublicacao', {}).then(function(){ $('auditorMsg').innerHTML = '<div class="ok">Pedido enviado: em uns 2 minutos a versão anterior volta ao ar. Recarregue esta tela para ver.</div>'; }).catch(function(e){ vv.disabled = false; $('auditorMsg').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; }); });
  cx.querySelectorAll('[data-audesf]').forEach(function(b){ b.addEventListener('click', function(){
    if(!window.confirm('Desfazer esta correção? O valor volta ao que era antes.')) return;
    b.disabled = true; api('auditorDesfazer', {id: b.dataset.audesf}).then(desenharAuditor).catch(function(e){ b.disabled = false; $('auditorMsg').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
  }); });
}
// ---- Configurações: 📊 Gestão do assistente (só o administrador; o mesmo painel do 💡 Posso ajudar?, gestao-assistente.js) ----
function carregarGestaoCfg(){
  var adm = !!(sessao && sessao.admin), cx = $('cfgGestaoAssist'); $('cfgGrupoAdm').classList.toggle('oculto', !adm); if(!cx) return;
  cx.classList.toggle('oculto', !adm); if(!adm || cx.dataset.ligada) return; cx.dataset.ligada = '1';
  var h2 = cx.querySelector('h2'); h2.addEventListener('click', function(){ setTimeout(abrirGestaoCfg, 0); });
  setTimeout(abrirGestaoCfg, 60);   // já estava aberta da última vez
}
function abrirGestaoCfg(){
  var cx = $('cfgGestaoAssist'), corpo = $('cfgGestaoCorpo'); if(!cx || !cx.classList.contains('aberta')) return;
  var ajuda = { chamar: function(a, d){ return api(a, d); }, esc: esc, md: function(s){ return esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>'); }, semVoltar: true };
  if(window.GestaoAssistente){ window.GestaoAssistente.abrir(corpo, function(){}, ajuda); return; }
  if(corpo.dataset.carregando) return; corpo.dataset.carregando = '1'; corpo.innerHTML = '<p class="aviso">Carregando…</p>';
  var s = document.createElement('script'); s.src = 'gestao-assistente.js?v=3';
  s.onload = function(){ delete corpo.dataset.carregando; abrirGestaoCfg(); };
  s.onerror = function(){ delete corpo.dataset.carregando; s.remove(); corpo.innerHTML = '<div class="erro">Não consegui abrir a gestão agora. Confira a internet e abra de novo.</div>'; };
  document.head.appendChild(s);
}
// ---- Configurações: arquivos para imprimir (31/12/2026) ---- cada um só vê a própria pasta; não precisa entrar no Google. O servidor confere de novo
var ARQEXT = {pasta: ''};
function carregarArqExt(){
  var cx = $('cfgArqExt'); if(!cx) return;
  var pode = !!(sessao && (sessao.admin || sessao.arqExt)); cx.classList.toggle('oculto', !pode); if(!pode) return;
  // sempre começa fechada (pedido do Miguel): esta não lembra que estava aberta
  try { var ab = JSON.parse(localStorage.getItem('cfgAbertas') || '{}'); delete ab.cfgArqExt; localStorage.setItem('cfgAbertas', JSON.stringify(ab)); } catch(e){}
  if(cx.classList.contains('aberta')){ cx.classList.remove('aberta'); cx.classList.add('recolhida'); }
  if(cx.dataset.ligada) return; cx.dataset.ligada = '1';
  cx.querySelector('h2').addEventListener('click', function(){ setTimeout(function(){ if(cx.classList.contains('aberta')) listarArqExt(''); }, 0); });
  cx.addEventListener('dragover', function(e){ e.preventDefault(); });
  cx.addEventListener('drop', function(e){ e.preventDefault(); if($('arqExtEnviar') && e.dataTransfer.files.length) enviarArqExt(e.dataTransfer.files); });
}
function listarArqExt(pasta, recado){
  var c = $('cfgArqExtCorpo'); ARQEXT.pasta = pasta; c.innerHTML = '<p class="aviso">Carregando os arquivos…</p>';
  return api('arqExtListar', {pasta: pasta}).then(function(r){
    if(ARQEXT.pasta !== pasta) return;   // já abriu outra pasta
    if(r.criar) return criarArqExt(r);
    var h = pasta ? '<p style="margin-top:0"><button type="button" class="secundario" id="arqExtVoltar">← Voltar</button> <b>📁 ' + esc(r.nome) + '</b></p>'
      : '<p style="margin-top:0">Só você vê estes arquivos. Toque para abrir: PDF e imagem abrem em outra aba, prontos para imprimir; os outros baixam. Não precisa entrar no Google.</p>';
    h += '<div class="botoes" style="margin-top:0"><button type="button" id="arqExtEnviar">📤 Enviar arquivos</button><input type="file" id="arqExtArq" class="oculto" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.txt,.jpg,.jpeg,.png">' + (/^https:\/\/drive\.google\.com\//.test(r.url || '') ? '<a class="link" id="arqExtDrive" target="_blank" rel="noopener" style="align-self:center" href="' + esc(r.url) + '">📂 Abrir no Google Drive</a>' : '') + '</div>' +
      '<div class="aviso" id="arqExtAviso" role="status" style="white-space:pre-line;margin:8px 0">' + esc(recado || '') + '</div>';
    h += r.pastas.map(function(p){ return '<button type="button" class="arqExtItem" data-arqpasta="' + esc(p.id) + '">📁 ' + esc(p.nome) + '</button>'; }).join('') +
      r.arquivos.map(function(a){ return '<div class="arqExtLinha"><button type="button" class="arqExtItem" data-arqid="' + esc(a.id) + '">📄 ' + esc(a.nome) + '<span class="aviso"> · ' + new Date(a.em).toLocaleDateString('pt-BR') + '</span></button>' +
        '<button type="button" class="arqExtTirar" data-arqtirar="' + esc(a.id) + '" aria-label="Excluir ' + esc(a.nome) + '" title="Excluir">🗑</button></div>'; }).join('');
    if(!r.pastas.length && !r.arquivos.length) h += '<p class="aviso">Nenhum arquivo aqui.</p>';
    c.innerHTML = h;
    Array.prototype.forEach.call(c.querySelectorAll('[data-arqpasta]'), function(b){ b.onclick = function(){ listarArqExt(b.dataset.arqpasta); }; });
    Array.prototype.forEach.call(c.querySelectorAll('[data-arqid]'), function(b){ b.onclick = function(){ abrirArqExt(b); }; });
    Array.prototype.forEach.call(c.querySelectorAll('[data-arqtirar]'), function(b){ b.onclick = function(){ tirarArqExt(b); }; });
    if($('arqExtVoltar')) $('arqExtVoltar').onclick = function(){ listarArqExt(''); };
    var arq = $('arqExtArq'); $('arqExtEnviar').onclick = function(){ arq.click(); };
    arq.onchange = function(){ enviarArqExt(arq.files); };
    if(r.trazer) trazerArqExt();
  }).catch(function(e){ if(ARQEXT.pasta !== pasta) return; c.innerHTML = '<div class="erro">' + esc(e.message) + '</div><button type="button" class="secundario" id="arqExtDeNovo">Tentar de novo</button>'; $('arqExtDeNovo').onclick = function(){ listarArqExt(pasta); }; });
}
function enviarArqExt(arquivos){
  var lista = Array.prototype.slice.call(arquivos), pasta = ARQEXT.pasta, bt = $('arqExtEnviar'), ruins = [], fila = Promise.resolve(); if(!lista.length || bt.disabled) return; bt.disabled = true;
  lista.forEach(function(f, i){
    fila = fila.then(function(){
      if($('arqExtAviso')) $('arqExtAviso').textContent = 'Enviando ' + (i + 1) + ' de ' + lista.length + ': ' + f.name + '… não feche esta página.';
      if(f.size > 30 * 1024 * 1024) throw new Error('passa de 30 MB.');
      return new Promise(function(ok, ruim){ var l = new FileReader(); l.onload = function(){ ok(String(l.result).split(',')[1] || ''); }; l.onerror = function(){ ruim(new Error('não consegui ler o arquivo.')); }; l.readAsDataURL(f); })
        .then(function(dados){ return api('arqExtEnviar', {pasta: pasta, nome: f.name, dados: dados}); });
    }).catch(function(e){ ruins.push('✖ ' + f.name + ': ' + e.message); });
  });
  return fila.then(function(){ var bons = lista.length - ruins.length;
    bt.disabled = false; if(ARQEXT.pasta === pasta) return listarArqExt(pasta, (bons ? '✅ ' + (bons === 1 ? 'Arquivo enviado.' : bons + ' arquivos enviados.') + '\n' : '') + ruins.join('\n')); });
}
function tirarArqExt(b){
  var av = $('arqExtAviso'), nome = b.getAttribute('aria-label').replace(/^Excluir /, '');
  if(b.dataset.certo !== '1'){ b.dataset.certo = '1'; b.textContent = 'Excluir?'; setTimeout(function(){ if(!b.disabled){ b.dataset.certo = ''; b.textContent = '🗑'; } }, 5000); return; }
  b.disabled = true; b.textContent = '…';
  api('arqExtExcluir', {id: b.dataset.arqtirar}).then(function(){ b.parentNode.remove(); av.textContent = 'Excluído: ' + nome + '. Fica 30 dias na lixeira do Google Drive.'; })
    .catch(function(e){ b.disabled = false; b.dataset.certo = ''; b.textContent = '🗑'; av.textContent = e.message; });
}
function trazerArqExt(){
  var av = $('arqExtAviso'); if(ARQEXT.trazendo) return; ARQEXT.trazendo = true; av.textContent = 'Trazendo os seus arquivos da pasta antiga… pode levar alguns minutos.';
  var passo = function(){ return api('arqExtTrazer').then(function(x){ if(!x.faltam) return; if($('arqExtAviso')) $('arqExtAviso').textContent = 'Trazendo os seus arquivos da pasta antiga… faltam ' + x.faltam + '.'; return passo(); }); };
  passo().then(function(){ ARQEXT.trazendo = false; if(!ARQEXT.pasta) listarArqExt('', '✅ Seus arquivos antigos já estão aqui.'); }).catch(function(e){ ARQEXT.trazendo = false; if($('arqExtAviso')) $('arqExtAviso').textContent = 'Não terminei de trazer os arquivos antigos: ' + e.message + ' Abra esta caixa de novo para continuar.'; });
}
// a pasta nasce no Drive da própria pessoa (o navegador pede ao Google só os arquivos criados por aqui) e é compartilhada com a conta da plataforma
function criarArqExt(r){
  var c = $('cfgArqExtCorpo');
  c.innerHTML = '<p style="margin-top:0">A sua pasta <b>' + esc(r.nome) + '</b> ainda não existe. Toque no botão e entre no Google com <b>' + esc(r.email) + '</b>: ela é criada no <b>seu</b> Google Drive.</p>' +
    '<p>É só esta vez, de preferência no seu computador. Depois você envia, abre e exclui por aqui, sem entrar no Google na faculdade. Para isso, a pasta fica compartilhada com a conta que faz a plataforma funcionar (a do Prof. Miguel); nesta tela, só você vê os seus arquivos.</p>' +
    '<div class="botoes"><button type="button" id="arqExtCriar">Criar a minha pasta</button></div><p class="aviso" id="arqExtAviso" role="status"></p>';
  $('arqExtCriar').onclick = function(){
    var b = this, av = $('arqExtAviso'), tk = ''; b.disabled = true; av.textContent = 'Abrindo o Google…';
    var g = function(caminho, corpo){ return fetch('https://www.googleapis.com/drive/v3/' + caminho, {method: corpo ? 'POST' : 'GET', headers: Object.assign({Authorization: 'Bearer ' + tk}, corpo ? {'Content-Type': 'application/json'} : {}), body: corpo ? JSON.stringify(corpo) : undefined})
      .then(function(x){ if(!x.ok) throw new Error('O Google Drive respondeu ' + x.status + '. Tente de novo.'); return x.json(); }); };
    tokenArqExt(r.email).then(function(t){ tk = t; av.textContent = 'Criando a pasta…';
      return g('files?fields=files(id)&q=' + encodeURIComponent("name='" + r.nome + "' and mimeType='application/vnd.google-apps.folder' and trashed=false and 'me' in owners")); })
      .then(function(j){ return j.files && j.files.length ? j.files[0] : g('files?fields=id', {name: r.nome, mimeType: 'application/vnd.google-apps.folder'}); })
      .then(function(p){ return g('files/' + p.id + '/permissions?sendNotificationEmail=false', {type: 'user', role: 'writer', emailAddress: r.conta}).then(function(){ return api('arqExtCriarPasta', {id: p.id}); }); })
      .then(function(){ return listarArqExt(''); }).catch(function(e){ b.disabled = false; av.textContent = e.message; });
  };
}
function tokenArqExt(email){
  var pronto = window.google && google.accounts && google.accounts.oauth2 ? Promise.resolve() : new Promise(function(ok, ruim){ var s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = ok; s.onerror = function(){ ruim(new Error('Não deu para falar com o Google.')); }; document.head.appendChild(s); });
  return pronto.then(function(){ return new Promise(function(ok, ruim){
    google.accounts.oauth2.initTokenClient({client_id: '1032500948433-kavbmg0kj85ht9d911nr0iloliru3qk6.apps.googleusercontent.com', scope: 'https://www.googleapis.com/auth/drive.file', login_hint: email,
      callback: function(x){ if(x.error) ruim(new Error('Google Drive: ' + x.error)); else ok(x.access_token); },
      error_callback: function(e){ ruim(new Error(e && e.type === 'popup_closed' ? 'Você fechou a janela do Google antes de autorizar.' : 'O navegador bloqueou a janela do Google: permita pop-ups para este site e tente de novo.')); } }).requestAccessToken({prompt: ''});
  }); });
}
function abrirArqExt(b){
  // a aba nasce no toque (depois da resposta o navegador bloquearia); só PDF e imagem abrem, o resto baixa
  var nome = b.firstChild.textContent, naAba = /\.(pdf|png|jpe?g)$/i.test(nome), aba = naAba ? window.open('', '_blank') : null, av = $('arqExtAviso');
  if(aba) aba.document.write('<p style="font-family:Arial;padding:20px">Abrindo o arquivo…</p>');
  b.disabled = true; av.textContent = 'Abrindo ' + nome.replace('📄 ', '') + '…';
  api('arqExtAbrir', {id: b.dataset.arqid}).then(function(x){
    var bin = atob(x.dados), v = new Uint8Array(bin.length); for(var i = 0; i < bin.length; i++) v[i] = bin.charCodeAt(i);
    var abre = /^(application\/pdf|image\/(png|jpeg))$/.test(x.mime), u = URL.createObjectURL(new Blob([v], {type: abre ? x.mime : 'application/octet-stream'}));
    if(abre && aba && !aba.closed) aba.location.href = u;
    else { if(aba) aba.close(); var a = document.createElement('a'); a.href = u; a.download = x.nome; document.body.appendChild(a); a.click(); a.remove(); }
    setTimeout(function(){ URL.revokeObjectURL(u); }, 600000); av.textContent = abre && aba ? '' : 'Baixado: ' + x.nome;
  }).catch(function(e){ if(aba) aba.close(); av.textContent = e.message; }).then(function(){ b.disabled = false; });
}
// ---- Configurações: caixas recolhidas ----
function recolherCaixasCfg(){
  var pc = $('pCfg'); if(!pc) return;
  var au = $('cfgAudios'); if(au){ var ha = au.querySelector(':scope > h2'); if(ha && /⚠/.test(ha.textContent)) au.dataset.novidade = 'audios ' + (au.textContent.match(/\d+/g) || []).join('-'); else delete au.dataset.novidade; }
  var abertas = {}; try { abertas = JSON.parse(localStorage.getItem('cfgAbertas') || '{}'); } catch(e){}
  Array.prototype.forEach.call(pc.querySelectorAll(':scope > .caixa'), function(cx){
    var h2 = cx.querySelector(':scope > h2'); if(!h2) return;
    var chave = cx.id || h2.textContent.replace(/[^\wÀ-ú ]/g, '').trim().slice(0, 40), alerta = /⚠/.test(h2.textContent);
    if(!h2.classList.contains('cabRec')){
      h2.classList.add('cabRec'); h2.title = 'Clique para abrir ou fechar';
      h2.addEventListener('click', function(ev){
        if(ev.target.closest('details, button, a, input')) return;   // o "?" de ajuda e links dentro do título continuam funcionando
        var abrir = cx.classList.contains('recolhida');
        cx.classList.toggle('recolhida', !abrir); cx.classList.toggle('aberta', abrir);
        if(abrir){ marcarVistoCfg(cx); if(cx.id === 'cxAuditor') window.NOVIDADE_AUDITOR_FORA = false; atualizarBolinhaCfg(); }
        try { var a = JSON.parse(localStorage.getItem('cfgAbertas') || '{}'); a[chave] = abrir; localStorage.setItem('cfgAbertas', JSON.stringify(a)); } catch(e){}
      });
    }
    var padrao = false;   // 13/12/2026: tudo começa fechado (lista curta de títulos); a caixa com ⚠ abre sozinha
    var aberta = alerta || abertas[chave] === true || (abertas[chave] === undefined && padrao);
    cx.classList.toggle('recolhida', !aberta); cx.classList.toggle('aberta', aberta);
    cx.dataset.chaveRec = chave;
    if(aberta) marcarVistoCfg(cx);
    var nov = cx.dataset.novidade || '';
    cx.classList.toggle('novidade', !!nov && vistoCfg()[chave] !== nov);
  });
  atualizarBolinhaCfg();
}
function marcarVistoCfg(cx){
  var nov = cx.dataset.novidade || '', chave = cx.dataset.chaveRec; if(!nov || !chave) return;
  // a caixa do auditor aberta = relatório visto: apaga também a bolinha acesa na entrada (antes só sumia ao recarregar)
  if(cx.id === 'cxAuditor' && window.NOVIDADE_AUDITOR_FORA){ window.NOVIDADE_AUDITOR_FORA = false; atualizarBolinhaCfg(); }
  var v = vistoCfg(); if(v[chave] === nov) return; v[chave] = nov;
  try { localStorage.setItem('cfgVisto', JSON.stringify(v)); } catch(e){}
  if(typeof api === 'function') api('cfgVistoSalvar', {visto: v}).catch(function(e){});   // guarda também na conta: não reaparece em outro aparelho
  cx.classList.remove('novidade'); atualizarBolinhaCfg();
}
(function(){
  var pc = document.getElementById('pCfg'); if(!pc || !window.MutationObserver) return;
  var t = null;
  new MutationObserver(function(){ clearTimeout(t); t = setTimeout(recolherCaixasCfg, 30); }).observe(pc, { childList: true, subtree: true });
})();
function desenharConfigGeral(c){
  setTimeout(recolherCaixasCfg, 0);
  api('claudeConfig').then(desenharClaude).catch(function(){});
  api('auditorListar').then(desenharAuditor).catch(function(){});
  if($('cxAuditor') && sessao && sessao.admin) api('leiturasPainel').then(desenharLeituras).catch(function(){});
  if(sessao && sessao.admin) lerModelosIA(false);
  $('cfgRecAuto').checked = !!c.recomendacoes_auto;
  carregarRegistroTrans();
  $('cfgApostilas').innerHTML = c.disciplinas.length ? c.disciplinas.map(function(d){
    return '<label class="' + (d.apostila_auto ? 'on' : '') + '"><input type="checkbox" data-apauto="' + esc(d.id) + '"' + (d.apostila_auto ? ' checked' : '') + '>' +
      '<span style="flex:1">' + esc(d.nome) + ' · ' + esc(d.semestre) + '</span><span class="aviso">' + (d.apostila_auto ? 'automática' : 'só quando você pedir') + '</span></label>';
  }).join('') : '<p class="aviso">Nenhuma disciplina ativa.</p>';
  $('cfgApostilas').querySelectorAll('[data-apauto]').forEach(function(c){ c.addEventListener('change', function(){ c.parentNode.classList.toggle('on', c.checked); }); });
  if(c.fuso) $('cfgFuso').textContent = c.fuso === 'America/Sao_Paulo' ? 'de Brasília' : c.fuso;
  var u = c.uso;
  if(u) $('cfgUso').textContent = 'Total hoje: ' + u.chamadas + ' chamada(s) · ' + (u.tokens >= 1000 ? Math.round(u.tokens / 1000) + ' mil' : u.tokens) + ' tokens · ' + u.chaves + ' chave(s).';
  desenharUsoModelos(u);
}
// Embaixo do nome do modelo: o que usou ele hoje e, nos modelos de reserva, por que o sistema desceu até ele
var MOTIVO_DESCEU = {minuto: 'limite por minuto do modelo de cima', cota: 'cota do dia do modelo de cima acabou', cortada: 'resposta cortada por tamanho',
  sobrecarga: 'Google sobrecarregado', indisponivel: 'modelo de cima indisponível', erro: 'erro do Google'};
function detalheUso(m){
  var lista = function(o, nomes){ return Object.keys(o || {}).sort(function(a, b){ return o[b] - o[a]; }).map(function(k){ return esc(nomes ? nomes[k] || k : k) + ' ' + o[k]; }).join(' · '); };
  var h = '';
  if(Object.keys(m.tarefas || {}).length) h += '<br><span class="aviso" style="font-size:11.5px">usado por: ' + lista(m.tarefas) + '</span>';
  if(Object.keys(m.desceu || {}).length) h += '<br><span class="aviso" style="font-size:11.5px">veio para cá por: ' + lista(m.desceu, MOTIVO_DESCEU) + '</span>';
  if(Object.keys(m.freouEm || {}).length) h += '<br><span class="aviso" style="font-size:11.5px">freou em: ' + lista(m.freouEm) + '</span>';
  return h;
}
// Tabela no formato do painel do Google (AI Studio): barra + "usado / limite" por modelo, e o total do dia
// 31/12/2026: situação dos modelos do Gemini (só o administrador). O servidor confere todo dia de manhã, sem gastar IA.
function lerModelosIA(agora){
  var el = $('cfgModelosIA'); if(!el) return; if(agora) el.innerHTML = '<p class="carregando">Conferindo com o Google…</p>';
  api('modelosIA', {agora: agora}).then(function(r){
    var cor = {ok: '#1b7a3d', antigo: '#b07d00', data: '#b07d00', perto: '#c62828', saiu: '#c62828', sumiu: '#c62828', morto: '#c62828', parte: '#b07d00'};
    el.innerHTML = '<h4>Situação dos modelos no Google</h4>' + (r.erro ? '<p class="erro">A última conferência não funcionou: ' + esc(r.erro) + '</p>' : '') +
      (r.situacao.length ? '<ul style="margin:4px 0 8px;padding-left:18px;font-size:14px">' + r.situacao.map(function(x){ return '<li style="overflow-wrap:anywhere"><b>' + esc(x.modelo) + '</b> <span class="aviso">· ' + esc(x.uso) + '</span><br><span style="color:' + (cor[x.estado] || '#444') + '">' + esc(x.texto) + '</span></li>'; }).join('') + '</ul>' : '') +
      (r.novos.length ? '<p style="margin:4px 0;font-size:14px"><b>Modelos novos:</b> ' + r.novos.slice().reverse().map(function(n){ return esc(n.m) + (n.gratis ? ' (' + esc(n.gratis) + ')' : '') + ', visto em ' + esc(n.em.split('-').reverse().join('/')); }).join('; ') + '</p>' : '') +
      (r.observado ? '<p style="margin:4px 0;font-size:14px"><b>🔬 Em observação:</b> ' + esc(r.observado.modelo) + ' · ' + r.observado.ok + ' acerto(s) em ' + r.observado.n + ' medida(s)' + (r.observado.ok ? ' · tempo típico ' + Math.round(r.observado.tipico) + ' s, pior ' + Math.round(r.observado.pior) + ' s' : '') +
        ' · ' + ({medindo: 'ainda juntando dados', rapido: 'rápido', fundo: 'bom, mas demora', lento: 'lento demais', congestionado: 'congestionado, segue em teste', erra: 'erra muito', sumiu: 'não existe mais'}[r.observado.estado] || '') + ' <button type="button" class="link" data-modtirar="' + esc(r.observado.modelo) + '">parar o teste</button></p>' : '') +
      (r.auditor && r.auditor.estado !== 'desligado' ? '<p style="margin:4px 0;font-size:14px"><b>🕵 Auditor paralelo:</b> ' + ({novo: 'vai fazer a prova de entrada', ativo: 'trabalhando', reprovado: 'não passou na prova, ficou de fora', parado: 'parado por 30 dias: as suspeitas não se confirmavam'}[r.auditor.estado] || '') +
        (r.auditor.prova ? ' · na prova achou ' + r.auditor.prova.achou + ' de ' + r.auditor.prova.erros + ' erros, com ' + r.auditor.prova.falsos + ' alarme(s) falso(s)' : '') +
        (r.auditor.ultima ? ' · última noite: ' + r.auditor.ultima.suspeitos + ' suspeita(s) em ' + r.auditor.ultima.vistos : '') +
        (r.auditor.conta && r.auditor.conta.s ? ' · o Claude confirmou ' + r.auditor.conta.sErro + ' de ' + r.auditor.conta.s : '') + ' <button type="button" class="link" data-modtirar="' + esc(r.auditor.modelo) + '">desligar</button></p>' : '') +
      (r.implantados || []).map(function(x){ return '<p style="margin:4px 0;font-size:14px"><b>✅ Colocado em uso pela plataforma:</b> ' + esc(x.modelo) + (x.n ? ' · ' + x.ok + ' acerto(s) em ' + (x.ok + x.errou) + ' resposta(s), tempo típico ' + Math.round(x.tipico) + ' s' : '') + ' <button type="button" class="link" data-modtirar="' + esc(x.modelo) + '">tirar de uso</button></p>'; }).join('') +
      '<p class="aviso" style="margin:4px 0 0">Conferido todo dia de manhã' + (r.em ? '; última vez em ' + esc(r.em) : '') + '. A plataforma testa os modelos novos grátis e, se forem bons, coloca em uso e avisa você. Nas provas ela nunca troca sozinha. <button type="button" class="link" data-modagora>Conferir agora</button></p>';
    el.querySelectorAll('[data-modtirar]').forEach(function(b){ b.addEventListener('click', function(){
      if(!confirm('Tirar o ' + b.dataset.modtirar + '? A plataforma não volta a usar nem testar este modelo.')) return;
      b.disabled = true; api('modeloIATirar', {modelo: b.dataset.modtirar}).then(function(){ lerModelosIA(false); }).catch(function(e){ b.disabled = false; alert(e.message); });
    }); });
    el.querySelector('[data-modagora]').addEventListener('click', function(){ lerModelosIA(true); });
  }).catch(function(e){ el.innerHTML = '<p class="erro">' + esc(e.message) + '</p>'; });
}
function desenharUsoModelos(u){
  var box = $('cfgUsoTabela'); if(!box) return;
  try { var cxU = box.closest('.caixa'), esg = (u && u.modelos || []).filter(function(m){ return m.esgotou; }).map(function(m){ return m.modelo; });
    if(cxU){ if(esg.length) cxU.dataset.novidade = 'esgotou ' + new Date().toISOString().slice(0, 10) + ' ' + esg.join(','); else delete cxU.dataset.novidade; setTimeout(recolherCaixasCfg, 0); } } catch(e){}
  if(!u || !u.modelos){ box.innerHTML = ''; return; }
  var nK = Math.max(1, u.chaves), varias = nK > 1;
  var nome = function(m){ return m.replace(/^gemini-/, 'Gemini ').replace(/-flash-lite$/, ' Flash Lite').replace(/-flash$/, ' Flash'); };
  var cel = function(usado, limite, esgotou){
    var pct = limite ? Math.min(100, Math.round(100 * usado / limite)) : 0;
    var cor = esgotou || pct >= 90 ? '#c62828' : pct >= 60 ? '#b07d00' : '#4b5563';
    return '<td style="text-align:left"><span style="display:inline-block;width:64px;height:8px;border-radius:5px;background:#e5e7eb;vertical-align:middle;margin-right:10px;overflow:hidden">' +
      '<i style="display:block;height:100%;width:' + (limite ? pct : (usado ? 100 : 0)) + '%;background:' + cor + '"></i></span>' +
      '<span style="font-variant-numeric:tabular-nums">' + usado + ' / ' + (limite || '?') + '</span>' + (esgotou ? ' <span style="color:#c62828;font-size:11px;font-weight:bold">esgotou</span>' : '') + '</td>';
  };
  var usadoK = [], limK = [], usadoTot = 0, limTot = 0;
  var linhas = u.modelos.filter(function(m){ return m.limite || m.chamadas || (m.esgChave || []).some(Boolean); }).map(function(m){
    var pk = m.porChave.length ? m.porChave : [m.chamadas];
    usadoTot += m.chamadas; limTot += m.limite * nK;
    pk.forEach(function(n, i){ usadoK[i] = (usadoK[i] || 0) + n; limK[i] = (limK[i] || 0) + m.limite; });
    return '<tr><td>' + esc(nome(m.modelo)) + (m.esgotou && varias ? ' <span style="color:#c62828;font-size:11.5px;font-weight:bold">· esgotado em todas as chaves</span>' : '') +
      (m.porMinuto ? ' <span class="aviso" style="font-size:11.5px" title="Muitas chamadas no mesmo minuto (ex.: vários trechos da gravação ao mesmo tempo). Não é a cota do dia: libera sozinho em segundos.">· freou ' + m.porMinuto + '× no limite por minuto</span>' : '') +
      detalheUso(m) + '</td>' +
      (varias ? pk.map(function(n, i){ return cel(n, m.limite, m.esgChave && m.esgChave[i]); }).join('') : cel(m.chamadas, m.limite, m.esgotou)) + '</tr>';
  }).join('');
  var cab = varias ? usadoK.map(function(_, i){ return '<th style="text-align:left">Chave ' + (i + 1) + ' · RPD</th>'; }).join('') : '<th style="text-align:left">RPD (chamadas hoje)</th>';
  var tot = '<tr style="font-weight:bold"><td>Total do dia</td>' +
    (varias ? usadoK.map(function(n, i){ return cel(n, limK[i], false); }).join('') : cel(usadoTot, limTot, false)) + '</tr>';
  box.innerHTML = '<div class="tabelaBox"><table><thead><tr><th>Modelo</th>' + cab + '</tr></thead><tbody>' + linhas + tot + '</tbody></table></div>' +
    '<p class="aviso" style="margin-top:6px"><b>' + usadoTot + ' de ' + limTot + '</b> chamadas grátis do dia usadas' + (varias ? ' (somando as ' + nK + ' chaves; cada chave em projeto separado do Google tem o seu limite)' : '') + '. ' +
    'Conta tudo o que <b>este sistema</b> mandou: gravação e ata, questões, correção das respostas dos alunos, provas, apostila, recomendações, chat e teste de chaves. ' +
    'Se a mesma chave for usada em outro lugar (o Estudar com IA, por exemplo), o painel do Google mostra mais. "Freou no limite por minuto" não é falta de cota: são muitas chamadas no mesmo minuto, e libera sozinho. Quando um modelo esgota, o sistema passa para o próximo da lista. Embaixo de cada modelo aparece <b>quais tarefas</b> o usaram e, nos de reserva, <b>por que</b> o sistema desceu até ele. Tudo zera entre 4h e 5h. ' +
    'As linhas <b>voz ao vivo</b> contam cada conversa de voz aberta (dúvida por voz das aulas, gravação da narração, treino de entrevista), não cada frase; o Google não informa o limite diário da voz (aparece "?"). ' +
    'Confira em <a href="https://aistudio.google.com/rate-limit" target="_blank" rel="noopener">aistudio.google.com/rate-limit</a>.</p>';
}
$('cfgSalvar').addEventListener('click', function(){
  var b = this, ap = {};
  $('cfgApostilas').querySelectorAll('[data-apauto]').forEach(function(c){ ap[c.dataset.apauto] = c.checked; });
  b.disabled = true; $('cfgMsg').innerHTML = '';
  api('salvarConfigGeral', {dados: {recomendacoes_auto: $('cfgRecAuto').checked, apostilas: ap}}).then(function(c){
    b.disabled = false; desenharConfigGeral(c); $('cfgMsg').innerHTML = '<div class="ok">Configurações salvas.</div>';
    carregarResumo();   // a disciplina também mostra a opção da apostila
  }).catch(function(e){ b.disabled = false; $('cfgMsg').innerHTML = '<div class="erro">' + esc(e.message) + '</div>'; });
});
$('btGuardarChave').addEventListener('click', function(){
  var b = this, v = $('novaChave').value.trim();
  if(!v){ $('novaChave').focus(); return; }
  b.disabled = true; $('msgChave').innerHTML = '<p class="carregando">Conferindo a chave com o Google…</p>';
  api('guardarChave', {chave: v, testar: true}).then(function(l){
    b.disabled = false; $('novaChave').value = ''; desenharChaves(l); atualizarAvisoChave(l.length);
    msgChave('✓ Chave conferida e guardada.');
  }).catch(function(e){ b.disabled = false; msgChave(esc(e.message), true); });
});
$('btTestar').addEventListener('click', function(){
  var b = this; b.disabled = true; $('msgChave').innerHTML = '<p class="carregando">Testando…</p>';
  api('testarChaves').then(function(r){
    b.disabled = false;
    var ruim = r.some(function(x){ return x.resultado.indexOf('funcionando') !== 0; });
    msgChave(r.map(function(x){ return esc(x.chave) + ': ' + esc(x.resultado); }).join('<br>'), ruim);
  }).catch(function(e){ b.disabled = false; msgChave(esc(e.message), true); });
});
function guardarChat(){ try{ sessionStorage.setItem('chat_ia', JSON.stringify(CHAT.hist.slice(-30))); }catch(e){} }
function mdChat(t){
  var h = esc(t);
  h = h.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  return h.split('\n').map(function(l){
    if(/^\s*#{1,4}\s+/.test(l)) return '<b>' + l.replace(/^\s*#{1,4}\s+/, '') + '</b>';
    if(/^\s*[-*]\s+/.test(l)) return '&nbsp;&nbsp;• ' + l.replace(/^\s*[-*]\s+/, '');
    return l;
  }).join('<br>');
}
function abrirChat(el){
  if(!el) return;
  if(!el.dataset.montado){
    el.dataset.montado = '1';
    el.innerHTML = '<div class="caixa"><div class="chatCab"><span class="robo" aria-hidden="true">🤖</span><div><h2>Chat com IA</h2>' +
      '<p class="aviso" style="margin:0">Pergunte sobre o uso da plataforma, suas disciplinas, notas, alunos, aulas e provas. Ele só consulta: para mudar algo, ele diz onde fazer. <b>Só responde sobre as suas próprias disciplinas.</b></p></div></div>' +
      '<div class="convite" style="margin:0"><b>Use com moderação.</b> Cada mensagem consome a cota do Gemini das suas chaves — a mesma usada para transcrever as aulas, gerar questões e corrigir respostas. Em dia de aula, prefira perguntas objetivas.</div>' +
      '<div class="chatMsgs" id="chatMsgs" aria-live="polite"></div>' +
      '<div class="chips" id="chatSug" style="margin-bottom:8px"></div>' +
      '<div class="chatEntrada"><textarea id="chatTexto" placeholder="Escreva sua pergunta… (Enter envia, Shift+Enter pula linha)"></textarea><button type="button" id="chatEnviar">Enviar</button></div>' +
      '<div class="chatRodape"><span class="usoIA" id="chatUso">Carregando o uso de hoje…</span><button type="button" class="link" id="chatLimpar" style="font-size:12.5px">Nova conversa</button></div></div>';
    var sug = ['Quais alunos estão com a menor média?', 'Resuma o desempenho da turma na última aula', 'Quem está abaixo da presença mínima?', 'Como faço para liberar questões?'];
    $('chatSug').innerHTML = sug.map(function(s){ return '<button type="button" class="chip" data-sug="' + esc(s) + '">' + esc(s) + '</button>'; }).join('');
    $('chatSug').querySelectorAll('[data-sug]').forEach(function(b){ b.addEventListener('click', function(){ enviarChat(b.dataset.sug); }); });
    $('chatEnviar').addEventListener('click', function(){ enviarChat($('chatTexto').value); });
    $('chatTexto').addEventListener('keydown', function(e){ if(e.key === 'Enter' && !e.shiftKey){ e.preventDefault(); enviarChat($('chatTexto').value); } });
    $('chatLimpar').addEventListener('click', function(){ CHAT.hist = []; guardarChat(); desenharChat(); });
  }
  desenharChat();
  api('usoIA').then(mostrarUsoIA).catch(function(){ var u = $('chatUso'); if(u) u.textContent = ''; });
}
function desenharChat(){
  var box = $('chatMsgs'); if(!box) return;
  box.innerHTML = CHAT.hist.length ? CHAT.hist.map(function(m){
    return '<div class="msg ' + (m.papel === 'ia' ? 'ia' : 'eu') + '">' + (m.papel === 'ia' ? mdChat(m.texto) : esc(m.texto).replace(/\n/g, '<br>')) + '</div>';
  }).join('') + (CHAT.enviando ? '<div class="msg ia pensando">Pensando…</div>' : '')
    : '<p class="aviso" style="margin:auto;text-align:center">Faça uma pergunta ou toque numa sugestão abaixo.</p>';
  $('chatSug').classList.toggle('oculto', CHAT.hist.length > 0);
  box.scrollTop = box.scrollHeight;
}
function mostrarUsoIA(u){
  var el = $('chatUso'); if(!el || !u) return;
  el.textContent = 'Uso da IA hoje nas suas chaves: ' + u.chamadas + ' chamada(s) · ' + (u.tokens >= 1000 ? Math.round(u.tokens / 1000) + ' mil' : u.tokens) + ' tokens · ' + u.chaves + ' chave(s). ' +
    'A cota grátis zera entre 4h e 5h (Brasília); o Google não informa quanto resta.';
}
function enviarChat(texto){
  texto = String(texto || '').trim();
  if(!texto || CHAT.enviando) return;
  CHAT.hist.push({papel: 'eu', texto: texto.slice(0, 2000)});
  CHAT.enviando = true; $('chatTexto').value = ''; $('chatEnviar').disabled = true;
  guardarChat(); desenharChat();
  api('chatIA', {mensagens: CHAT.hist.slice(-10)}).then(function(r){
    CHAT.hist.push({papel: 'ia', texto: r.resposta});
    mostrarUsoIA(r.uso);
  }).catch(function(e){
    CHAT.hist.push({papel: 'ia', texto: '⚠ ' + e.message});
  }).then(function(){
    CHAT.enviando = false; $('chatEnviar').disabled = false; guardarChat(); desenharChat(); $('chatTexto').focus();
  });
}
