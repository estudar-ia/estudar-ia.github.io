/* 🧭 DNP (Desenvolvimento de Novos Produtos): trilha do grupo (pesquisa.html) e quadro dos grupos no Dar aula (aulas.html).
   Usa esc() e api() da página. As etapas e os passos vêm do servidor (DNP_ETAPAS). Classes e ids começam com dnp. */
var DNP = (function(){
  // modelos do quadro (quadro.js) que combinam com cada etapa da trilha
  var QUADROS = {1: ['empatia', 'persona', 'jornada'], 2: ['ideias'], 3: ['impacto', 'swot', 'valor'], 5: ['empatia'], 6: ['valor']};
  var painelDados = null, painelEl = null, rasc = {};
  try{ rasc = JSON.parse(sessionStorage.getItem('dnp_rasc') || '{}') || {}; }catch(e){}
  function guardaRasc(){ try{ sessionStorage.setItem('dnp_rasc', JSON.stringify(rasc)); }catch(e){} }
  function br(iso){ var p = String(iso || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] : ''; }
  function linhas(t){ return esc(t).replace(/\n/g, '<br>'); }
  function hojeIso(){ var h = new Date(); return h.getFullYear() + '-' + ('0' + (h.getMonth() + 1)).slice(-2) + '-' + ('0' + h.getDate()).slice(-2); }
  function ehDisciplina(nome){ return /desenvolvimento de (novos )?produtos?|\bdnp\b/.test(String(nome || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')); }
  function estilo(){
    if(document.getElementById('dnpEstilo')) return;
    var s = document.createElement('style'); s.id = 'dnpEstilo';
    s.textContent = '.dnpCaixa{border:2px solid #6DB6E3;border-radius:14px;background:#F1F9FE;padding:16px;margin-bottom:16px;color:#12324A;font-size:15px;overflow-wrap:anywhere}.dnpCaixa h3{margin:0 0 4px;font-size:19px}' +
      '.dnpPassos{display:flex;gap:6px;margin:10px 0 14px}.dnpPassos span{flex:1;height:8px;border-radius:4px;background:#CFE6F5}.dnpPassos .dnpFeito{background:#2E8BC0}.dnpPassos .dnpAgora{background:#F5C518}' +
      '.dnpTres{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.dnpTres>div{background:#fff;border:1.5px solid #B9DCF0;border-radius:10px;padding:10px 12px;font-size:14.5px}.dnpTres b{display:block;margin-bottom:3px}' +
      '.dnpPasso{background:#fff;border:1.5px solid #B9DCF0;border-radius:10px;padding:12px;margin-top:10px}.dnpPasso label{font-weight:bold;display:block}.dnpPasso textarea,.dnpCampo{width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:8px 10px;border:1.5px solid #9CC9E3;border-radius:8px;background:#fff}.dnpPasso textarea{margin-top:6px;min-height:76px}' +
      '.dnpAj{font-size:13.5px;color:#3F5D72;font-weight:normal}.dnpBts{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px}.dnpProx{width:100%;margin-top:14px;font-size:17px;padding:13px}.dnpErro{color:#B00020;font-size:14px}' +
      '.dnpCaixa details{margin-top:12px}.dnpCaixa summary{cursor:pointer;font-weight:bold}.dnpItem{display:flex;gap:8px;align-items:flex-start;padding:6px 0;border-bottom:1px solid #D5E9F5}.dnpItem>span{flex:1;min-width:0}.dnpItem input[type=checkbox]{width:20px;height:20px;flex:none;margin-top:1px}.dnpAj input[type=checkbox]{width:auto}.dnpOk{color:#1B7A3D}.dnpAtraso{color:#B00020;font-weight:bold}' +
      '.dnpDuas{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin-top:10px}.dnpDuas h4{margin:0 0 4px}.dnpTab{width:100%;border-collapse:collapse;font-size:14px}.dnpTab td,.dnpTab th{text-align:left;padding:5px 6px;border-bottom:1px solid #D5E9F5}.dnpMeta{display:grid;grid-template-columns:minmax(0,1fr) 150px;gap:8px}' +
      '.dnpMarca{border-color:#6DB6E3!important;background:#E8F4FC!important}@media(max-width:760px){.dnpTres,.dnpDuas{grid-template-columns:minmax(0,1fr)}.dnpMeta{grid-template-columns:minmax(0,1fr)}}';
    document.head.appendChild(s);
  }
  function porData(a, b){ return a.data < b.data ? -1 : 1; }
  function proxima(metas){ return (metas || []).filter(function(m){ return !m.feito; }).sort(porData)[0]; }
  function prazo(m){
    if(m.feito) return '<span class="dnpAj">✓ ' + esc(m.feito.por) + ' · ' + esc(m.feito.em) + '</span>';
    var v = m.data < hojeIso(); return '<span class="' + (v ? 'dnpAtraso' : 'dnpAj') + '">' + (v ? 'venceu em ' : 'até ') + br(m.data) + '</span>';
  }
  function barra(etapas, n){ return '<div class="dnpPassos" role="img" aria-label="Etapa ' + n + ' de ' + etapas.length + '">' + etapas.map(function(e, i){ return '<span title="' + esc(e.nome) + '" class="' + (i + 1 < n ? 'dnpFeito' : i + 1 === n ? 'dnpAgora' : '') + '"></span>'; }).join('') + '</div>'; }
  function listaMetas(x, pid, doc){
    return (x.metas.length ? x.metas.slice().sort(porData).map(function(m){
      return '<div class="dnpItem"><input type="checkbox" aria-label="Meta concluída" data-dnp-feita="' + esc(m.id) + '" data-p="' + esc(pid) + '"' + (m.feito ? ' checked' : '') + '><span>' + esc(m.texto) + '<br>' + prazo(m) + '</span>' + (doc ? '<button type="button" class="link" data-dnp-tirameta="' + esc(m.id) + '" data-p="' + esc(pid) + '">apagar</button>' : '') + '</div>'; }).join('') : '<p class="dnpAj">Nenhuma meta ainda.</p>') +
      (doc ? '<div class="dnpMeta" style="margin-top:8px"><input class="dnpCampo" maxlength="160" aria-label="Nova meta" id="dnpMt_' + pid + '" placeholder="Nova meta (ex.: entrevistar 10 pessoas)"><input class="dnpCampo" type="date" aria-label="Data da meta" id="dnpMd_' + pid + '"></div><div class="dnpBts"><button type="button" class="mini" data-dnp-meta="' + pid + '">+ Criar meta</button><label class="dnpAj"><input type="checkbox" id="dnpMa_' + pid + '" checked> avisar no celular (agora e na véspera)</label></div>' : '');
  }
  function listaRecados(x, pid, doc){
    return (x.recados.length ? x.recados.slice().reverse().map(function(r){ return '<div class="dnpItem"><span>' + linhas(r.texto) + '<br><span class="dnpAj">' + esc(r.por) + ' · ' + esc(r.em) + '</span></span>' + (doc ? '<button type="button" class="link" data-dnp-tirarec="' + esc(r.id) + '" data-p="' + esc(pid) + '">apagar</button>' : '') + '</div>'; }).join('') : '<p class="dnpAj">Nenhum recado ainda.</p>') +
      (doc ? '<textarea class="dnpCampo" rows="2" maxlength="400" aria-label="Recado para o grupo" style="margin-top:8px" id="dnpRc_' + pid + '" placeholder="O que você achou importante? O grupo vê."></textarea><div class="dnpBts"><button type="button" class="mini" data-dnp-recado="' + pid + '">Deixar recado</button><label class="dnpAj"><input type="checkbox" id="dnpRa_' + pid + '" checked> avisar no celular</label></div>' : '');
  }
  function selEtapa(etapas, n, pid){ return '<label class="dnpAj">Etapa do grupo: <select data-dnp-etapa="' + pid + '" data-n="' + n + '">' + etapas.map(function(e, i){ return '<option value="' + (i + 1) + '"' + (i + 1 === n ? ' selected' : '') + '>' + (i + 1) + '. ' + esc(e.nome) + '</option>'; }).join('') + '</select></label>'; }
  function htmlPasso(p, x, pid){
    var r = x.passos[p.id] || {}, rs = rasc[pid + ':' + p.id], atual = String(r.texto || ''), outro = '';
    if(rs && rs.antes !== atual){
      outro = '<div class="dnpErro">' + esc(r.por || 'Alguém do grupo') + ' mudou este texto enquanto você escrevia. Está assim agora: <b>' + linhas(atual || '(vazio)') + '</b><br>O seu texto está no quadro abaixo: junte os dois e salve.</div>';
      rs.antes = atual; guardaRasc();
    }
    return '<div class="dnpPasso"><label for="dnpT_' + p.id + '">' + (atual ? '✓ ' : '') + esc(p.t) + '</label><div class="dnpAj">' + esc(p.dica) + '</div>' + outro +
      '<textarea id="dnpT_' + p.id + '" maxlength="1200" data-dnp-texto="' + p.id + '">' + esc(rs ? rs.texto : atual) + '</textarea><div class="dnpBts"><button type="button" class="mini" data-dnp-passo="' + p.id + '"' + (rs ? '' : ' style="display:none"') + '>Salvar</button><span class="dnpAj">' + (atual ? 'por ' + esc(r.por) + ' · ' + esc(r.em) : '') + '</span></div></div>';
  }
  /* aluno e docente, dentro do projeto: só a etapa de agora aparece; o resto fica minimizado */
  function trilha(p, etapas, doc, ferr){
    estilo();
    var x = p.dados.dnp, n = x.etapa, et = etapas[n - 1], mt = proxima(x.metas), rc = x.recados[x.recados.length - 1], abertas = x.metas.filter(function(m){ return !m.feito; }).length;
    var av = !doc && window.DNPX && {aberta: ['⭐ Avaliar os outros grupos', 'O docente abriu a avaliação.'], liberada: ['⭐ Ver o resultado do nosso grupo', 'O docente liberou a avaliação.']}[p.aval];
    return '<div class="dnpCaixa" id="dnpTrilha">' + (av ? '<div class="dnpPasso" style="border-color:#E0A800;background:#FFFBE6;margin-bottom:12px"><div>' + av[1] + '</div><div class="dnpBts"><button type="button" class="mini" data-dnx-abre="aval">' + av[0] + '</button></div></div>' : '') + '<div class="dnpAj">Etapa ' + n + ' de ' + etapas.length + '</div><h3>' + et.icone + ' ' + esc(et.nome) + '</h3>' + barra(etapas, n) +
      '<div class="dnpTres"><div><b>👉 O que fazer agora</b>' + esc(et.agora) + '</div><div><b>🎯 Próxima meta</b>' + (mt ? esc(mt.texto) + '<br>' + prazo(mt) : 'Nenhuma meta em aberto.') + '</div><div><b>💬 Último recado</b>' + (rc ? linhas(rc.texto) + '<br><span class="dnpAj">' + esc(rc.por) + '</span>' : 'Nenhum recado ainda.') + '</div></div>' +
      et.passos.map(function(q){ return htmlPasso(q, x, p.id); }).join('') +
      (n === 1 || n === 5 ? '<div class="dnpPasso"><b>🎙 Gravem as entrevistas no celular</b><div class="dnpAj">A IA só ouve e transcreve. Depois sugere post-its para o quadro.</div><div class="dnpBts"><button type="button" class="mini" id="dnpEntrev">🎙 Entrevistas</button></div></div>' : '') +
      (window.DNPX ? DNPX.caixa(n) : '') +
      (QUADROS[n] ? '<div class="dnpPasso"><b>🗒 Pensem juntos no quadro</b><div class="dnpAj">Post-its que todos do grupo veem e mexem ao mesmo tempo.</div><div class="dnpBts">' + QUADROS[n].map(function(m){ return '<button type="button" class="mini secundario" data-dnp-quadro="' + m + '">' + Quadro.MODELOS[m].icone + ' ' + esc(Quadro.MODELOS[m].nome) + '</button>'; }).join('') + '</div></div>' : '') +
      '<div class="dnpBts"><button type="button" class="mini secundario" id="dnpIA">🤖 Pedir ajuda da IA nesta etapa</button>' + (n === 4 ? '<button type="button" class="mini secundario" id="dnpRes">📊 Lançar resultados das análises</button>' : '') + '</div>' +
      '<div class="dnpErro" id="dnpMsg" role="alert"></div>' +
      (n < etapas.length ? '<button type="button" class="dnpProx" id="dnpProximo">Próximo passo: ' + esc(etapas[n].nome) + ' →</button>' : '<p class="dnpOk" style="margin-top:14px"><b>🎉 Esta é a última etapa.</b></p>') +
      '<details' + (doc ? ' open' : '') + '><summary>🎯 Metas (' + abertas + ' em aberto)</summary>' + listaMetas(x, p.id, doc) + '</details>' +
      '<details' + (doc ? ' open' : '') + '><summary>💬 Recados do docente (' + x.recados.length + ')</summary>' + listaRecados(x, p.id, doc) + '</details>' +
      (n > 1 ? '<details><summary>✓ O que o grupo já fez (etapa' + (n > 2 ? 's 1 a ' + (n - 1) : ' 1') + ')</summary>' + etapas.slice(0, n - 1).map(function(e){ return '<h4 style="margin:12px 0 0">' + e.icone + ' ' + esc(e.nome) + '</h4>' + e.passos.map(function(q){ return htmlPasso(q, x, p.id); }).join(''); }).join('') + '</details>' : '') +
      (doc ? '<div class="dnpBts">' + selEtapa(etapas, n, p.id) + '</div>' : '') + '</div>';
  }
  /* liga os botões comuns às duas telas; pronto(resposta) redesenha e erro(mensagem, projeto) mostra */
  function ligarComum(raiz, painel, pronto, erro){
    var nada = function(){}, id$ = function(i){ return document.getElementById(i); };
    var manda = function(b, pid, op, dd){
      if(b) b.disabled = true; dd = dd || {}; dd.projetoId = pid; dd.op = op; if(painel) dd.painel = true;
      return api('pesqDnp', dd).then(pronto).catch(function(e){ if(b) b.disabled = false; erro(e.message, pid); throw e; });
    };
    var cada = function(at, f){ raiz.querySelectorAll('[' + at + ']').forEach(function(b){ f(b, b.getAttribute(at)); }); };
    cada('data-dnp-meta', function(b, pid){ b.onclick = function(){
      var t = id$('dnpMt_' + pid), d = id$('dnpMd_' + pid), v = {texto: t.value, data: d.value, avisar: id$('dnpMa_' + pid).checked};
      if(!v.texto.trim() || !v.data){ erro('Escreva a meta e escolha a data.', pid); return; }
      t.value = ''; d.value = ''; manda(b, pid, 'meta', v).catch(function(){ t.value = v.texto; d.value = v.data; }); }; });
    cada('data-dnp-recado', function(b, pid){ b.onclick = function(){
      var t = id$('dnpRc_' + pid), v = t.value; if(!v.trim()){ erro('Escreva o recado.', pid); return; }
      t.value = ''; manda(b, pid, 'recado', {texto: v, avisar: id$('dnpRa_' + pid).checked}).catch(function(){ t.value = v; }); }; });
    cada('data-dnp-feita', function(b, id){ b.onchange = function(){ manda(b, b.getAttribute('data-p'), 'metaFeita', {id: id, feito: b.checked}).catch(function(){ b.checked = !b.checked; }); }; });
    cada('data-dnp-tirameta', function(b, id){ b.onclick = function(){ if(confirm('Apagar esta meta?')) manda(b, b.getAttribute('data-p'), 'apagarMeta', {id: id}).catch(nada); }; });
    cada('data-dnp-tirarec', function(b, id){ b.onclick = function(){ if(confirm('Apagar este recado?')) manda(b, b.getAttribute('data-p'), 'apagarRecado', {id: id}).catch(nada); }; });
    cada('data-dnp-etapa', function(s, pid){ s.onchange = function(){ manda(s, pid, 'etapa', {etapa: Number(s.value)}).catch(function(){ s.value = s.getAttribute('data-n'); }); }; });
    return manda;
  }
  // o que já foi digitado em metas e recados não se perde quando a tela é redesenhada
  function campos(raiz){ var v = {}; raiz.querySelectorAll('.dnpCampo').forEach(function(c){ if(c.id && c.value) v[c.id] = c.value; }); return v; }
  function repor(v){ Object.keys(v).forEach(function(i){ var c = document.getElementById(i); if(c) c.value = v[i]; }); }
  function ligarTrilha(p, etapas, ac){
    var raiz = document.getElementById('dnpTrilha'); if(!raiz) return;
    var passos = p.dados.dnp.passos, n = p.dados.dnp.etapa;
    var erro = function(m){ var e = document.getElementById('dnpMsg'); if(e){ e.textContent = m; e.scrollIntoView({block: 'nearest'}); } };
    var pronto = function(d){
      var ab = [].map.call(raiz.querySelectorAll('details'), function(q){ return q.open; }), v = campos(raiz); ac.receber(d);
      var r = document.getElementById('dnpTrilha'); if(!r) return; repor(v);
      var q = r.querySelectorAll('details'); if(q.length === ab.length) ab.forEach(function(o, i){ q[i].open = o; });
      var novo = d.projetos.filter(function(y){ return y.id === p.id; })[0]; if(novo && novo.dados.dnp.etapa !== n) r.scrollIntoView({block: 'start'});
    };
    var manda = ligarComum(raiz, false, pronto, erro);
    raiz.querySelectorAll('[data-dnp-texto]').forEach(function(t){
      var id = t.getAttribute('data-dnp-texto'), k = p.id + ':' + id, b = raiz.querySelector('[data-dnp-passo="' + id + '"]'), atual = String((passos[id] || {}).texto || '');
      t.oninput = function(){ if(t.value === atual) delete rasc[k]; else rasc[k] = {texto: t.value, antes: atual}; guardaRasc(); b.style.display = rasc[k] ? '' : 'none'; };
      b.onclick = function(){
        var v = t.value; b.disabled = true; b.textContent = 'Salvando…';
        api('pesqDnp', {projetoId: p.id, op: 'passo', passo: id, texto: v, antes: atual}).then(function(d){ if(rasc[k] && rasc[k].texto === v) delete rasc[k]; else if(rasc[k]) rasc[k].antes = v.trim(); guardaRasc(); pronto(d); })
          .catch(function(e){ b.disabled = false; b.textContent = 'Salvar'; if(/mudou este texto/.test(e.message)) api('pesqAbrir').then(pronto).catch(function(x){ erro(x.message); }); else erro(e.message); });
      };
    });
    raiz.querySelectorAll('[data-dnp-quadro]').forEach(function(b){ b.onclick = function(){ ac.quadro(b.getAttribute('data-dnp-quadro')); }; });
    if(window.DNPX) DNPX.ligarCaixa(raiz, ac.ferramenta);
    var en = document.getElementById('dnpEntrev'); if(en) en.onclick = ac.entrevistas;
    var px = document.getElementById('dnpProximo'); if(px) px.onclick = function(){
      var ps = etapas[n - 1].passos, sujo = ps.some(function(q){ return rasc[p.id + ':' + q.id]; }), falta = ps.filter(function(q){ return !(passos[q.id] || {}).texto; });
      if(sujo){ erro('Há um texto que ainda não foi salvo. Clique em Salvar antes de avançar.'); return; }
      if(confirm((falta.length ? 'Ainda falta responder: ' + falta.map(function(q){ return q.t; }).join(' · ') + '\n\n' : '') + 'Passar o grupo todo para a próxima etapa? O que vocês escreveram continua guardado.')) manda(px, p.id, 'etapa', {etapa: n + 1}).catch(function(){});
    };
    var ia = document.getElementById('dnpIA'); if(ia) ia.onclick = function(){ ac.chat('Estamos na etapa "' + etapas[n - 1].nome + '" do desenvolvimento do produto. Leia o que o grupo já escreveu e diga o que está bom, o que falta e 2 perguntas para a gente pensar.'); };
    var rs = document.getElementById('dnpRes'); if(rs) rs.onclick = ac.resultados;
  }
  /* ---------- quadro dos grupos no Dar aula (só o docente) ---------- */
  function fechados(){ try{ return JSON.parse(localStorage.getItem('dnp_fechados') || '{}') || {}; }catch(e){ return {}; } }
  function htmlGrupo(g, etapas, fech){
    var et = etapas[g.etapa - 1], ult = g.respostas.slice(-3).reverse(), resto = g.respostas.slice(0, -3);
    var resp = function(r){ return '<p style="margin:6px 0"><b>' + esc(r.t) + '</b><br>' + linhas(r.texto) + '<br><span class="dnpAj">' + esc(r.por) + ' · ' + esc(r.em) + '</span></p>'; };
    return '<details class="dnpCaixa" data-dnp-grupo="' + g.id + '"' + (fech[g.id] ? '' : ' open') + '><summary><span style="font-size:18px">' + esc(g.titulo) + '</span> <span class="dnpAj">· etapa ' + g.etapa + ': ' + esc(et.nome) + ' (' + g.feitos + ' de ' + et.passos.length + ' respostas)</span></summary>' + barra(etapas, g.etapa) +
      '<div class="dnpAj">' + (g.ultima ? 'Última atividade: ' + esc(g.ultima.por) + ' · ' + esc(g.ultima.em) + ' · ' : '') + '<a class="link" href="pesquisa.html?p=' + g.id + (window.EXEMPLO ? '&exemplo=1' : '') + '" target="_blank" rel="noopener">Abrir o projeto ↗</a></div>' +
      '<div class="dnpPasso"><b>✨ Resumo da IA</b> <span class="dnpAj">(só você vê)</span>' + (g.resumo ? '<p style="margin:6px 0">' + linhas(g.resumo.texto) + '</p><span class="dnpAj">' + esc(g.resumo.em) + (g.resumo.velho ? ' · o grupo já mudou coisas depois disso' : '') + '</span>' : '') +
      (g.respostas.length ? (g.resumo && !g.resumo.velho ? '' : '<div class="dnpBts"><button type="button" class="mini secundario" data-dnp-resumo="' + g.id + '">' + (g.resumo ? 'Atualizar resumo' : 'Resumir o que o grupo fez') + '</button></div>') : '<p class="dnpAj">O grupo ainda não escreveu nada na trilha.</p>') + '</div>' +
      (g.ferramentas && g.ferramentas.length ? '<div class="dnpAj" style="margin-top:8px;font-size:14.5px">' + g.ferramentas.map(esc).join(' · ') + '</div>' : '') +
      '<div class="dnpDuas"><div><h4>📝 Respostas mais avançadas do grupo</h4>' + (ult.length ? ult.map(resp).join('') : '<p class="dnpAj">Nada ainda.</p>') + (resto.length ? '<details><summary>Ver as outras ' + resto.length + '</summary>' + resto.map(resp).join('') + '</details>' : '') + '</div>' +
      '<div><h4>🎯 Metas</h4>' + listaMetas(g, g.id, true) + '</div><div><h4>💬 Recados para o grupo</h4>' + listaRecados(g, g.id, true) + '</div>' +
      '<div><h4>👥 Participação <span class="dnpAj">(só você vê)</span></h4>' + (g.participacao.length ? '<table class="dnpTab"><tr><th>Aluno</th><th>Registros</th><th>Post-its</th><th>Chat com a IA</th><th>Última vez</th></tr>' + g.participacao.map(function(m){ return '<tr><td>' + esc(m.nome) + '</td>' + (m.semConta ? '<td colspan="4" class="dnpAj">sem conta na plataforma</td>' : '<td>' + m.acoes + '</td><td>' + (m.postits == null ? '—' : m.postits) + '</td><td>' + m.perguntas + '</td><td>' + (esc(m.ultima) || '—') + '</td>') + '</tr>'; }).join('') + '</table><p class="dnpAj">Conta o que foi feito dentro da plataforma. Quem trabalha fora dela ou ao lado do colega aparece com menos.</p>' : '<p class="dnpAj">Nenhum aluno na equipe.</p>') + '</div></div>' +
      '<div class="dnpBts">' + selEtapa(etapas, g.etapa, g.id) + '</div><div class="dnpErro" role="alert" data-dnp-erro="' + g.id + '"></div></details>';
  }
  /* ⭐ dia da apresentação: os grupos se avaliam; só o docente vê quem deu cada nota */
  var avalNova = false;
  function nt(v){ return v == null ? '—' : String(v).replace('.', ','); }
  function htmlAval(d){
    if(d.grupos.length < 2 && !d.aval) return ''; var a = d.aval;
    var nova = '<p class="dnpAj">Cada aluno dá de 1 a 5 aos outros grupos, pelo celular, em 4 itens. Ninguém avalia o próprio grupo.</p>' + d.grupos.map(function(g){ return '<label style="display:block;font-weight:normal"><input type="checkbox" class="dnpAvG" value="' + g.id + '" checked> ' + esc(g.titulo) + '</label>'; }).join('') + '<label class="dnpAj" style="display:block;margin-top:6px"><input type="checkbox" id="dnpAvAvisa" checked> avisar os alunos no celular</label><div class="dnpBts"><button type="button" class="mini" data-dnp-aval="criar">⭐ Abrir a avaliação</button>' + (a ? '<button type="button" class="link" id="dnpAvNao">cancelar</button>' : '') + '</div>';
    var h = !a || avalNova ? nova : '<p>' + (a.aberto ? '🟢 <b>Aberta</b>: os alunos estão avaliando.' : '⚪ <b>Fechada</b>.') + (a.liberado ? ' Os grupos já veem o resultado deles (sem saber quem deu).' : ' Os grupos ainda não veem o resultado.') + '</p><div style="overflow-x:auto"><table class="dnpTab"><tr><th>Grupo</th>' + a.criterios.map(function(c){ return '<th>' + esc(c) + '</th>'; }).join('') + '<th>Média</th><th>Avaliações</th></tr>' +
      a.grupos.slice().sort(function(p, q){ return (q.geral || 0) - (p.geral || 0); }).map(function(g){ return '<tr><td>' + esc(g.titulo) + '</td>' + g.medias.map(function(v){ return '<td>' + nt(v) + '</td>'; }).join('') + '<td><b>' + nt(g.geral) + '</b></td><td>' + g.n + '</td></tr>'; }).join('') + '</table></div>' +
      a.grupos.filter(function(g){ return g.n; }).map(function(g){ return '<details><summary>Quem avaliou: ' + esc(g.titulo) + '</summary>' + g.quem.map(function(x){ return '<p style="margin:6px 0"><b>' + esc(x.nome) + '</b> <span class="dnpAj">(' + esc(x.de) + ')</span>: ' + x.v.join(' · ') + (x.c ? ' — “' + esc(x.c) + '”' : '') + '</p>'; }).join('') + '</details>'; }).join('') +
      '<div class="dnpBts"><button type="button" class="mini secundario" data-dnp-aval="' + (a.aberto ? 'fechar' : 'abrir') + '">' + (a.aberto ? 'Fechar' : 'Reabrir') + '</button><button type="button" class="mini" data-dnp-aval="' + (a.liberado ? 'esconder' : 'liberar') + '">' + (a.liberado ? 'Esconder o resultado dos grupos' : 'Fechar e mostrar a cada grupo o resultado dele') + '</button><button type="button" class="link" id="dnpAvNova">Nova avaliação</button></div>';
    return '<details class="dnpCaixa" id="dnpAval"' + (a && a.aberto || avalNova ? ' open' : '') + '><summary>⭐ Dia da apresentação: avaliação entre os grupos</summary>' + h + '<div class="dnpErro" id="dnpAvErro" role="alert"></div></details>';
  }
  function ligarAval(pronto){
    var n = document.getElementById('dnpAvNova'), x = document.getElementById('dnpAvNao'); if(n) n.onclick = function(){ avalNova = true; desenharPainel(); }; if(x) x.onclick = function(){ avalNova = false; desenharPainel(); };
    painelEl.querySelectorAll('[data-dnp-aval]').forEach(function(b){ b.onclick = function(){
      var k = b.getAttribute('data-dnp-aval'), o = k === 'criar' ? {op: 'criar', grupos: [].map.call(painelEl.querySelectorAll('.dnpAvG:checked'), function(c){ return c.value; }), avisar: document.getElementById('dnpAvAvisa').checked} : {op: k === 'abrir' || k === 'fechar' ? 'aberto' : 'liberar', valor: k === 'abrir' || k === 'liberar', id: painelDados.aval.id};
      b.disabled = true; api('pesqDnpAval', o).then(function(r){ avalNova = false; pronto(r); var e = document.getElementById('dnpAval'); if(e) e.open = true; }).catch(function(e){ b.disabled = false; document.getElementById('dnpAvErro').textContent = e.message; }); }; });
  }
  function desenharPainel(){
    if(!painelEl || !document.body.contains(painelEl)) return;
    var v = campos(painelEl), d = painelDados, fech = fechados();
    painelEl.innerHTML = '<div class="caixa"><h2>🧭 Projetos dos grupos (DNP)</h2>' + (d.grupos.length ? d.grupos.map(function(g){ return htmlGrupo(g, d.etapas, fech); }).join('') : '<p>Nenhum grupo ainda. Crie um projeto do tipo DNP para cada grupo, com os alunos na equipe. Depois volte aqui e clique em Atualizar.</p>') +
      htmlAval(d) + '<div class="dnpBts"><a class="botaoLink" href="pesquisa.html?novo=DNP" target="_blank" rel="noopener">+ Novo projeto de grupo</a>' + (window.EXEMPLO ? '' : '<a class="link" href="pesquisa.html?exemplo=1&doc=1&p=PJEXDNP" target="_blank" rel="noopener">📘 Ver um projeto de exemplo pronto</a>') + '<button type="button" class="mini secundario" id="dnpAtualizar">Atualizar</button></div></div>';
    repor(v);
    painelEl.querySelectorAll('[data-dnp-grupo]').forEach(function(q){ q.addEventListener('toggle', function(){ var f = fechados(), id = q.getAttribute('data-dnp-grupo'); if(q.open) delete f[id]; else f[id] = 1; try{ localStorage.setItem('dnp_fechados', JSON.stringify(f)); }catch(x){} }); });
    var pronto = function(r){ painelDados = r; desenharPainel(); }, erro = function(m, pid){ var e = painelEl.querySelector('[data-dnp-erro="' + pid + '"]'); if(e) e.textContent = m; };
    ligarComum(painelEl, true, pronto, erro); ligarAval(pronto);
    painelEl.querySelectorAll('[data-dnp-resumo]').forEach(function(b){ b.onclick = function(){ var pid = b.getAttribute('data-dnp-resumo'); b.disabled = true; b.textContent = 'A IA está lendo…'; api('pesqDnpResumo', {projetoId: pid}).then(pronto).catch(function(e){ b.disabled = false; b.textContent = 'Tentar de novo'; erro(e.message, pid); }); }; });
    document.getElementById('dnpAtualizar').onclick = function(){ this.disabled = true; this.textContent = 'Atualizando…'; buscar(); };
  }
  function buscar(){
    return api('pesqDnpPainel').then(function(r){ painelDados = r; desenharPainel(); }).catch(function(e){
      if(painelDados){ var b = document.getElementById('dnpAtualizar'); if(b){ b.disabled = false; b.textContent = 'Não deu. Tentar de novo'; } return; }
      painelEl.innerHTML = '<div class="caixa"><h2>🧭 Projetos dos grupos (DNP)</h2><div class="dnpErro">Não deu para carregar: ' + esc(e.message) + '</div></div>'; });
  }
  function painel(el){ estilo(); painelEl = el; if(painelDados){ desenharPainel(); return; } el.innerHTML = '<div class="caixa"><p class="carregando">Carregando os grupos…</p></div>'; buscar(); }
  return {trilha: trilha, ligarTrilha: ligarTrilha, painel: painel, ehDisciplina: ehDisciplina, QUADROS: QUADROS, estilo: estilo};
})();
