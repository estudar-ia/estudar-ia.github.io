/* 🗒 Quadro de post-its em tempo real dos projetos da Pesquisa (Firestore). Usa esc() e api() da página. Classes e ids começam com qdr.
   A entrada vem do servidor (pesqQuadro) e vale só para um projeto, por poucas horas. O app do Firebase tem nome próprio ('quadro'):
   não se mistura com o dos avisos no celular. Nada é apagado de verdade: post-it apagado vai para a lixeira, com quem e quando. */
var Quadro = (function(){
  var MODELOS = {
    livre: {nome: 'Em branco', icone: '⬜', para: 'Colem o que quiserem, sem divisões.', areas: [['Quadro', 'O que vocês querem anotar?', 0, 0, 1, 1]]},
    ideias: {nome: 'Chuva de ideias', icone: '💡', para: 'Juntar muitas ideias, sem criticar nenhuma ainda.', areas: [['Ideias', 'Uma ideia por post-it. Quanto mais, melhor.', 0, 0, .66, 1], ['Combinações', 'O que dá para juntar em uma ideia só?', .66, 0, .34, .5], ['Favoritas', 'As 3 que o grupo mais gostou.', .66, .5, .34, .5]]},
    impacto: {nome: 'Impacto × esforço', icone: '🎯', para: 'Escolher qual ideia vale a pena.', areas: [['Fazer já', 'Muito impacto, pouco esforço.', 0, 0, .5, .5], ['Planejar', 'Muito impacto, muito esforço.', .5, 0, .5, .5], ['Se sobrar tempo', 'Pouco impacto, pouco esforço.', 0, .5, .5, .5], ['Deixar de lado', 'Pouco impacto, muito esforço.', .5, .5, .5, .5]]},
    empatia: {nome: 'Mapa de empatia', icone: '❤️', para: 'Entender o que o consumidor sente e precisa.', areas: [['Fala', 'Que frases ele disse na entrevista?', 0, 0, .5, .4], ['Pensa e sente', 'O que preocupa? O que deseja?', .5, 0, .5, .4], ['Faz', 'Como ele compra e consome hoje?', 0, .4, .5, .3], ['Vê e ouve', 'O que os amigos, a família e as redes dizem?', .5, .4, .5, .3], ['Dores', 'O que incomoda nos produtos de hoje?', 0, .7, .5, .3], ['Ganhos', 'O que deixaria ele feliz?', .5, .7, .5, .3]]},
    persona: {nome: 'Persona', icone: '🧑', para: 'Descrever uma pessoa inventada que representa o consumidor.', areas: [['Quem é', 'Idade, trabalho, cidade, família.', 0, 0, .33, .5], ['Rotina', 'Onde e quando come? Onde compra?', .33, 0, .34, .5], ['Objetivos', 'O que ela quer da alimentação?', .67, 0, .33, .5], ['Problemas', 'O que atrapalha?', 0, .5, .5, .5], ['Como decide', 'Preço, sabor, rótulo, marca, indicação?', .5, .5, .5, .5]]},
    jornada: {nome: 'Jornada do consumidor', icone: '🛒', para: 'Ver o caminho da pessoa, da vontade até comprar de novo.', areas: [['Percebe a vontade', 'Quando surge a fome ou o desejo?', 0, 0, .2, 1], ['Procura', 'Onde procura? O que compara?', .2, 0, .2, 1], ['Compra', 'O que faz pegar da prateleira?', .4, 0, .2, 1], ['Consome', 'Onde, com quem, como guarda?', .6, 0, .2, 1], ['Volta ou conta', 'Compraria de novo? Indicaria?', .8, 0, .2, 1]]},
    swot: {nome: 'SWOT (FOFA)', icone: '🧭', para: 'Pesar os pontos fortes e fracos da ideia.', areas: [['Forças', 'O que o produto tem de melhor?', 0, 0, .5, .5], ['Fraquezas', 'O que falta ou é difícil?', .5, 0, .5, .5], ['Oportunidades', 'O que no mercado ajuda?', 0, .5, .5, .5], ['Ameaças', 'O que no mercado atrapalha?', .5, .5, .5, .5]]},
    valor: {nome: 'Proposta de valor', icone: '🎁', para: 'Ligar o que o consumidor precisa ao que o produto entrega.', areas: [['O que a pessoa quer resolver', 'Que tarefa ou vontade?', 0, 0, .33, .5], ['Dores dela', 'O que incomoda hoje?', .33, 0, .34, .5], ['Ganhos que ela espera', 'O que seria ótimo?', .67, 0, .33, .5], ['O produto', 'O que é, em poucas palavras?', 0, .5, .33, .5], ['Como tira a dor', 'Qual característica resolve?', .33, .5, .34, .5], ['Como cria o ganho', 'Qual característica encanta?', .67, .5, .33, .5]]}
  };
  var CORES = [['amarelo', '#FFF3A3'], ['azul', '#CFE8FB'], ['verde', '#D3F2CF'], ['rosa', '#FBD5E3'], ['laranja', '#FFDDB8']], W = 1200, H = 720, SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  var C = null, el = null, op = null, corte = [], corteNotas = null, telas = null, notas = [], chat = [], telaAtual = '', cor = 'amarelo', vez = 0, arrasta = null, lixeira = false, pendente = false, rascChat = '';
  function $q(s){ return el ? el.querySelector(s) : null; }
  function modelo(){ var t = tela(); return MODELOS[t && t.modelo] || MODELOS.livre; }
  function tela(){ return (telas || []).filter(function(t){ return t.id === telaAtual; })[0]; }
  function corDe(n){ var c = CORES.filter(function(x){ return x[0] === n; })[0]; return (c || CORES[0])[1]; }
  function quando(d){ if(!d) return ''; var h = new Date(), p = function(n){ return ('0' + n).slice(-2); }; return (d.toDateString() === h.toDateString() ? '' : p(d.getDate()) + '/' + p(d.getMonth() + 1) + ' ') + p(d.getHours()) + ':' + p(d.getMinutes()); }
  function areaEm(x, y){ var a = modelo().areas.filter(function(q){ return x / W >= q[2] && x / W < q[2] + q[4] && y / H >= q[3] && y / H < q[3] + q[5]; })[0]; return (a || modelo().areas[0])[0]; }
  function vivas(){ return notas.filter(function(n){ return !n.apagada; }); }
  function estilo(){
    if(document.getElementById('qdrEstilo')) return;
    var s = document.createElement('style'); s.id = 'qdrEstilo';
    s.textContent = '.qdrAj{font-size:13.5px;color:#4A5C54}.qdrErro{color:#B00020;font-size:14.5px}.qdrBts{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}' +
      '.qdrModelos{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px;margin-top:10px}.qdrModelos button{background:#fff;color:inherit;border:1.5px solid #C9D6CE;border-radius:10px;padding:12px;text-align:left;font-weight:normal;font-size:14px;box-shadow:none}.qdrModelos b{display:block;font-size:15.5px;margin-bottom:3px}.qdrModelos .qdrSug{border:2px solid #F5C518;background:#FFFBEA}' +
      '.qdrRola{overflow-x:auto;border:1.5px solid #C9D6CE;border-radius:10px;background:#FBFCFB}.qdrTela{position:relative;min-width:860px;aspect-ratio:1200/720}.qdrArea{position:absolute;box-sizing:border-box;border:1px dashed #B9C9BF;padding:8px 10px;font-size:13px;color:#4A5C54;cursor:copy}.qdrArea b{display:block;color:#12324A;font-size:14.5px}' +
      '.qdrNota{position:absolute;width:13%;min-height:74px;box-sizing:border-box;border:0;border-radius:3px;box-shadow:1px 3px 6px rgba(0,0,0,.22);padding:8px 9px;font:13.5px/1.3 inherit;font-size:13.5px;text-align:left;color:#1C2B22;cursor:grab;touch-action:none;overflow-wrap:anywhere;font-weight:normal;user-select:none}.qdrNota small,.qdrCartao small{display:block;margin-top:5px;font-size:11px;color:#4A5C54}.qdrNota:focus-visible{outline:3px solid #1A73E8}.qdrMexe{cursor:grabbing;z-index:5;opacity:.9}' +
      '.qdrGrupo{border:1.5px solid #C9D6CE;border-radius:10px;padding:10px;margin-bottom:10px;background:#FBFCFB}.qdrGrupo h4{margin:0}.qdrCartao{display:block;width:100%;border:0;border-radius:5px;padding:10px;margin-top:8px;text-align:left;font-size:15px;font-weight:normal;color:#1C2B22;box-shadow:0 1px 3px rgba(0,0,0,.2);overflow-wrap:anywhere}' +
      '.qdrCor{width:30px;height:30px;min-width:30px;border-radius:50%;border:2px solid #9AA;padding:0;box-shadow:none}.qdrCor[aria-pressed=true]{border:3px solid #111}' +
      '.qdrFundo{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9000;display:flex;align-items:center;justify-content:center;padding:14px}.qdrJanela{background:#fff;border-radius:14px;padding:18px;width:100%;max-width:440px;max-height:92vh;overflow:auto;box-sizing:border-box}.qdrJanela textarea,.qdrJanela select,.qdrChatTxt{width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:9px;border:1.5px solid #AEBFB5;border-radius:8px}' +
      '.qdrConversa{max-height:340px;overflow-y:auto;border:1.5px solid #C9D6CE;border-radius:10px;padding:10px;background:#FBFCFB;margin:8px 0}.qdrMsg{margin:0 0 10px;overflow-wrap:anywhere;font-size:14.5px}.qdrMsgIa{background:#EEF6FC;border-radius:8px;padding:8px 10px}.qdrSugestao{border:1.5px dashed #8A9;border-radius:6px;background:#FFFDF0;padding:7px 9px;margin-top:6px;display:flex;gap:8px;align-items:center}.qdrSugestao span{flex:1}' +
      '@media(max-width:760px){.qdrConversa{max-height:300px}}';
    document.head.appendChild(s);
  }
  function fb(){ return window.EXEMPLO ? EXEMPLO.firebase : window.firebase; }   // no projeto de exemplo os post-its ficam só no navegador
  function carrega(src){ return new Promise(function(ok, ruim){ var s = document.createElement('script'); s.src = SDK + src; s.onload = ok; s.onerror = function(){ ruim(new Error('Não deu para carregar o quadro. Verifique a internet e tente de novo.')); }; document.head.appendChild(s); }); }
  function sdk(){
    var p = fb() && fb().initializeApp ? Promise.resolve() : carrega('firebase-app-compat.js');
    return p.then(function(){ return fb().auth ? 0 : carrega('firebase-auth-compat.js'); }).then(function(){ return fb().firestore ? 0 : carrega('firebase-firestore-compat.js'); });
  }
  function conectar(pid){
    if(C && C.pid === pid && C.ate - Date.now() > 600000) return Promise.resolve();
    return Promise.all([api('pesqQuadro', {projetoId: pid}), sdk()]).then(function(r){
      var c = r[0], ap = fb().apps.filter(function(a){ return a.name === 'quadro'; })[0] || fb().initializeApp(c.config, 'quadro'), au = ap.auth();
      return au.setPersistence(fb().auth.Auth.Persistence.NONE).then(function(){ return au.signInWithCustomToken(c.entrada); }).then(function(){ C = {pid: pid, db: ap.firestore(), uid: c.uid, nome: c.nome, ate: c.ate}; });
    });
  }
  function col(n){ return C.db.collection('quadros').doc(C.pid).collection(n); }
  function assina(o){ o.uid = C.uid; o.nome = C.nome; o.em = fb().firestore.FieldValue.serverTimestamp(); return o; }
  function msgErro(e){ var t = String(e && (e.code || e.message) || e); return /permission|unauth/i.test(t) ? 'A sua entrada no quadro venceu. Recarregue a página.' : /exhausted|quota/i.test(t) ? 'O quadro chegou ao limite gratuito de hoje. Volta a funcionar amanhã; nada se perdeu.' : /unavailable|network/i.test(t) ? 'Sem conexão. O que você fez será enviado quando a internet voltar.' : String(e && e.message || e); }
  function falha(e){ var m = $q('#qdrMsg'); if(m) m.textContent = msgErro(e); }
  function limpaErro(){ var m = $q('#qdrMsg'); if(m) m.textContent = ''; }
  function dados(d){ var x = d.data({serverTimestamps: 'estimate'}); x.id = d.id; x.em = x.em && x.em.toDate ? x.em.toDate() : null; return x; }
  function parar(){ vez++; corte.forEach(function(f){ f(); }); corte = []; if(corteNotas) corteNotas(); corteNotas = null; telas = null; notas = []; chat = []; arrasta = null; el = null; var j = document.getElementById('qdrJanela'); if(j) j.remove(); }
  function montar(alvo, opcoes){
    parar(); estilo(); el = alvo; op = opcoes || {}; var minha = vez; lixeira = false;
    if(!C || C.pid !== op.projetoId){ telaAtual = ''; rascChat = ''; }
    el.innerHTML = '<div class="caixa"><h2>🗒 Quadro do grupo</h2><p class="qdrAj">Abrindo o quadro…</p></div>';
    conectar(op.projetoId).then(function(){
      if(minha !== vez) return;
      var ruim = function(e){ if(minha === vez) falha(e); };
      corte.push(col('telas').onSnapshot(function(s){
        telas = s.docs.map(dados).filter(function(t){ return !t.apagada; }).sort(function(a, b){ return a.titulo.localeCompare(b.titulo, 'pt-BR'); });
        if(op.modelo){ var m = op.modelo; op.modelo = ''; var ja = telas.filter(function(t){ return t.modelo === m; })[0]; if(ja) telaAtual = ja.id; else if(MODELOS[m]){ novaTela(m); return; } }
        if(!tela()) telaAtual = telas.length ? telas[0].id : '';
        ouvirNotas(); desenhar();
      }, ruim));
      corte.push(col('chat').orderBy('em', 'desc').limit(60).onSnapshot(function(s){ chat = s.docs.map(dados).reverse(); desenharChat(); }, ruim));
    }).catch(function(e){ if(minha === vez) el.innerHTML = '<div class="caixa"><h2>🗒 Quadro do grupo</h2><p class="qdrErro">Não deu para abrir: ' + esc(msgErro(e)) + '</p></div>'; });
  }
  var telaOuvida = '';
  function ouvirNotas(){
    if(corteNotas && telaOuvida === telaAtual) return;
    if(corteNotas) corteNotas(); corteNotas = null; notas = []; telaOuvida = telaAtual; if(!telaAtual) return;
    var minha = vez; corteNotas = col('notas').where('tela', '==', telaAtual).limit(400).onSnapshot(function(s){ if(minha !== vez) return; notas = s.docs.map(dados); if(arrasta) pendente = true; else desenharNotas(); desenharChat(); }, falha);
  }
  function novaTela(m){
    var iguais = (telas || []).filter(function(t){ return t.modelo === m; }).length, r = col('telas').doc();
    telaAtual = r.id; r.set(assina({titulo: MODELOS[m].nome + (iguais ? ' ' + (iguais + 1) : ''), modelo: m, apagada: false})).catch(falha);
  }
  function cartoesModelo(){ return '<div class="qdrModelos">' + Object.keys(MODELOS).map(function(k){ var m = MODELOS[k]; return '<button type="button" data-qdr-modelo="' + k + '"' + (op.sugeridos && op.sugeridos.indexOf(k) !== -1 ? ' class="qdrSug"' : '') + '><b>' + m.icone + ' ' + esc(m.nome) + (op.sugeridos && op.sugeridos.indexOf(k) !== -1 ? ' · bom para esta etapa' : '') + '</b>' + esc(m.para) + '</button>'; }).join('') + '</div>'; }
  function celular(){ return window.innerWidth <= 760; }
  function desenhar(){
    if(!el) return; var t = tela(), m = modelo();
    el.innerHTML = '<div class="caixa"><h2>🗒 Quadro do grupo</h2><p class="qdrAj">Todos do projeto mexem ao mesmo tempo. Cada post-it guarda quem escreveu.</p>' +
      (telas.length ? '<div class="qdrBts"><label class="qdrAj">Quadro: <select id="qdrSel">' + telas.map(function(q){ return '<option value="' + q.id + '"' + (q.id === telaAtual ? ' selected' : '') + '>' + esc((MODELOS[q.modelo] || MODELOS.livre).icone + ' ' + q.titulo) + '</option>'; }).join('') + '</select></label><button type="button" class="mini secundario" id="qdrNovo" aria-expanded="false">+ Outro quadro</button></div><div id="qdrEscolha" hidden>' + cartoesModelo() + '</div>'
        : '<p><b>Escolham um modelo para começar:</b></p>' + cartoesModelo()) +
      '<p class="qdrErro" id="qdrMsg" role="alert"></p>' +
      (t ? '<p class="qdrAj">' + m.icone + ' ' + esc(m.para) + ' ' + (celular() ? 'Toque em um post-it para editar.' : 'Clique em uma área para colar um post-it, arraste para mudar de lugar e clique nele para editar.') + '</p><div id="qdrNotas"></div>' +
        '<div class="qdrBts"><button type="button" class="link" id="qdrLixo">🗑 Apagados</button><button type="button" class="link" id="qdrRenomear">✏️ Mudar o nome deste quadro</button></div><div id="qdrLista"></div>' : '') + '</div>' +
      (t ? '<div class="caixa"><h2>💬 Conversa do grupo</h2><p class="qdrAj">Todos do projeto veem. A IA só responde quando alguém pergunta a ela.</p><div class="qdrConversa" id="qdrConversa" aria-live="polite"></div><textarea class="qdrChatTxt" id="qdrTxt" rows="2" maxlength="1500" aria-label="Mensagem para o grupo" placeholder="Escreva para o grupo ou pergunte à IA…"></textarea><div class="qdrBts"><button type="button" class="mini" id="qdrEnviar">Enviar ao grupo</button><button type="button" class="mini secundario" id="qdrIA">🤖 Perguntar à IA sobre o quadro</button><span class="qdrAj" id="qdrPensa"></span></div></div>' : '');
    el.querySelectorAll('[data-qdr-modelo]').forEach(function(b){ b.onclick = function(){ novaTela(b.getAttribute('data-qdr-modelo')); }; });
    if(!t) return;
    $q('#qdrSel').onchange = function(){ telaAtual = this.value; lixeira = false; ouvirNotas(); desenhar(); };
    $q('#qdrNovo').onclick = function(){ var x = $q('#qdrEscolha'); x.hidden = !x.hidden; this.setAttribute('aria-expanded', String(!x.hidden)); };
    $q('#qdrLixo').onclick = function(){ lixeira = !lixeira; desenharNotas(); };
    $q('#qdrRenomear').onclick = function(){ var n = prompt('Nome do quadro:', t.titulo); if(n && n.trim() && n.trim() !== t.titulo) col('telas').doc(t.id).update(assina({titulo: n.trim().slice(0, 80)})).catch(falha); };
    var tx = $q('#qdrTxt'); tx.value = rascChat; tx.oninput = function(){ rascChat = tx.value; };
    $q('#qdrEnviar').onclick = function(){ var v = tx.value.trim(); if(!v) return; tx.value = rascChat = ''; limpaErro(); falar(v, false, []); };
    $q('#qdrIA').onclick = perguntarIA;
    desenharNotas(); desenharChat();
  }
  function falar(texto, ia, sug){ return col('chat').add(assina({tela: telaAtual, texto: String(texto).slice(0, 2500), ia: ia, sugestoes: sug})).catch(falha); }
  function perguntarIA(){
    var b = $q('#qdrIA'), tx = $q('#qdrTxt'), v = tx.value.trim(), m = modelo(), t = tela(), pid = C.pid, minha = vez; tx.value = rascChat = ''; limpaErro(); b.disabled = true; $q('#qdrPensa').textContent = 'A IA está lendo o quadro…';
    if(v) falar(v, false, []);
    api('pesqQuadroIA', {projetoId: pid, pergunta: v, quadro: t.titulo + ' (' + m.nome + '): ' + m.para, areas: m.areas.map(function(a){ return a[0] + ': ' + a[1]; }), notas: vivas().map(function(n){ return {area: n.area, texto: n.texto, nome: n.criadorNome}; }), conversa: chat.slice(-12).map(function(c){ return {nome: c.ia ? 'IA' : c.nome, texto: c.texto}; })})
      .then(function(r){ if(minha !== vez) return; return falar(r.resposta, true, r.sugestoes || []); }).catch(function(e){ if(minha === vez){ falha(e); var q = $q('#qdrTxt'); if(q && !q.value) q.value = rascChat = v; } })
      .then(function(){ var x = $q('#qdrIA'), p = $q('#qdrPensa'); if(x) x.disabled = false; if(p) p.textContent = ''; });
  }
  function rodape(n){ return '<small>' + esc(String(n.criadorNome || '').split(' ')[0]) + '</small>'; }
  function dica(n){ return 'Escrito por ' + n.criadorNome + (n.uid !== n.criador ? ' · mexido por ' + n.nome : '') + ' · ' + quando(n.em); }
  function desenharNotas(){
    var d = $q('#qdrNotas'); if(!d) return; var m = modelo(), v = vivas();
    if(celular()){
      d.innerHTML = m.areas.map(function(a, i){ var l = v.filter(function(n){ return n.area === a[0]; }); return '<div class="qdrGrupo"><h4>' + esc(a[0]) + ' <span class="qdrAj">(' + l.length + ')</span></h4><div class="qdrAj">' + esc(a[1]) + '</div>' + l.map(function(n){ return '<button type="button" class="qdrCartao" data-qdr-nota="' + n.id + '" style="background:' + corDe(n.cor) + '">' + esc(n.texto).replace(/\n/g, '<br>') + rodape(n) + '</button>'; }).join('') + '<div class="qdrBts"><button type="button" class="mini secundario" data-qdr-mais="' + i + '">+ post-it</button></div></div>'; }).join('');
      d.querySelectorAll('[data-qdr-mais]').forEach(function(b){ b.onclick = function(){ editar(null, m.areas[+b.getAttribute('data-qdr-mais')][0]); }; });
      d.querySelectorAll('[data-qdr-nota]').forEach(function(b){ b.onclick = function(){ editar(b.getAttribute('data-qdr-nota')); }; });
    } else {
      var rola = d.querySelector('.qdrRola'), sx = rola ? rola.scrollLeft : 0;
      d.innerHTML = '<div class="qdrRola"><div class="qdrTela" id="qdrTela">' + m.areas.map(function(a, i){ return '<div class="qdrArea" data-qdr-area="' + i + '" style="left:' + a[2] * 100 + '%;top:' + a[3] * 100 + '%;width:' + a[4] * 100 + '%;height:' + a[5] * 100 + '%"><b>' + esc(a[0]) + '</b>' + esc(a[1]) + '</div>'; }).join('') +
        v.map(function(n){ return '<button type="button" class="qdrNota" data-qdr-nota="' + n.id + '" title="' + esc(dica(n)) + '" style="left:' + n.x / W * 100 + '%;top:' + n.y / H * 100 + '%;background:' + corDe(n.cor) + '">' + esc(n.texto).replace(/\n/g, '<br>') + rodape(n) + '</button>'; }).join('') + '</div></div><div class="qdrBts"><button type="button" class="mini secundario" id="qdrMais">+ post-it</button></div>';
      d.querySelector('.qdrRola').scrollLeft = sx;
      d.querySelectorAll('[data-qdr-area]').forEach(function(a){ a.onclick = function(e){ var r = $q('#qdrTela').getBoundingClientRect(); editar(null, m.areas[+a.getAttribute('data-qdr-area')][0], prende((e.clientX - r.left) / r.width * W - 78, (e.clientY - r.top) / r.height * H - 20)); }; });
      $q('#qdrMais').onclick = function(){ editar(null, m.areas[0][0]); };
      d.querySelectorAll('[data-qdr-nota]').forEach(ligarArrasto);
    }
    var li = $q('#qdrLista'), ap = notas.filter(function(n){ return n.apagada; });
    $q('#qdrLixo').textContent = '🗑 Apagados (' + ap.length + ')';
    li.innerHTML = lixeira ? (ap.length ? ap.map(function(n){ return '<div class="qdrSugestao"><span>' + esc(n.texto) + '<br><span class="qdrAj">apagado por ' + esc(n.nome) + ' · ' + quando(n.em) + '</span></span><button type="button" class="mini secundario" data-qdr-volta="' + n.id + '">Trazer de volta</button></div>'; }).join('') : '<p class="qdrAj">Nenhum post-it apagado neste quadro.</p>') : '';
    li.querySelectorAll('[data-qdr-volta]').forEach(function(b){ b.onclick = function(){ col('notas').doc(b.getAttribute('data-qdr-volta')).update(assina({apagada: false})).catch(falha); }; });
  }
  function prende(x, y){ return {x: Math.round(Math.max(0, Math.min(W - 160, x))), y: Math.round(Math.max(0, Math.min(H - 90, y)))}; }
  function ligarArrasto(b){
    var id = b.getAttribute('data-qdr-nota');
    b.onclick = function(e){ if(e.detail === 0) editar(id); };   // teclado
    b.onpointerdown = function(e){ if(e.button) return; var r = $q('#qdrTela').getBoundingClientRect(), n = notas.filter(function(q){ return q.id === id; })[0]; if(!n) return; arrasta = {id: id, sx: e.clientX, sy: e.clientY, x: n.x, y: n.y, k: W / r.width, mexeu: false}; try{ b.setPointerCapture(e.pointerId); }catch(x){} };
    b.onpointermove = function(e){ var a = arrasta; if(!a || a.id !== id) return; var dx = e.clientX - a.sx, dy = e.clientY - a.sy; if(!a.mexeu && Math.abs(dx) + Math.abs(dy) < 6) return; a.mexeu = true; b.classList.add('qdrMexe'); a.fim = prende(a.x + dx * a.k, a.y + dy * a.k); b.style.left = a.fim.x / W * 100 + '%'; b.style.top = a.fim.y / H * 100 + '%'; };
    b.onpointerup = function(){ var a = arrasta; if(!a || a.id !== id) return; arrasta = null; b.classList.remove('qdrMexe');
      if(a.mexeu) col('notas').doc(id).update(assina({x: a.fim.x, y: a.fim.y, area: areaEm(a.fim.x + 78, a.fim.y + 35)})).catch(falha); else editar(id);
      if(pendente){ pendente = false; desenharNotas(); } };
    b.onpointercancel = function(){ arrasta = null; pendente = false; desenharNotas(); };
  }
  function lugar(area, m, lista){
    m = m || modelo(); lista = lista || vivas();
    var a = m.areas.filter(function(q){ return q[0] === area; })[0] || m.areas[0], n = lista.filter(function(q){ return q.area === a[0]; }).length, cols = Math.max(1, Math.floor((a[4] * W - 10) / 166)), lin = Math.max(1, Math.floor((a[5] * H - 78) / 100)), i = n % (cols * lin), z = Math.floor(n / (cols * lin)) * 12;
    return prende(a[2] * W + 8 + (i % cols) * 166 + z, a[3] * H + 74 + Math.floor(i / cols) * 100 + z);
  }
  function criar(texto, area, pos){ var p = pos || lugar(area); return col('notas').add(assina({tela: telaAtual, texto: String(texto).slice(0, 300), cor: cor, area: area.slice(0, 60), x: p.x, y: p.y, apagada: false, criador: C.uid, criadorNome: C.nome})).catch(falha); }
  // cola vários post-its sem abrir o quadro (entrevistas); cria o quadro do modelo se ainda não existe
  function colar(pid, m, itens){
    return conectar(pid).then(function(){ return col('telas').where('modelo', '==', m).get(); }).then(function(s){
      var t = s.docs.map(dados).filter(function(q){ return !q.apagada; }).sort(function(a, b){ return a.titulo.localeCompare(b.titulo, 'pt-BR'); })[0], lote = C.db.batch(), tid = t && t.id;
      if(!tid){ var r = col('telas').doc(); tid = r.id; lote.set(r, assina({titulo: MODELOS[m].nome, modelo: m, apagada: false})); }
      return (t ? col('notas').where('tela', '==', tid).limit(400).get() : Promise.resolve({docs: []})).then(function(n){
        var lista = n.docs.map(dados).filter(function(q){ return !q.apagada; });
        itens.forEach(function(i){
          if(lista.some(function(q){ return q.texto === i.texto; })) return; var p = lugar(i.area, MODELOS[m], lista), x = {tela: tid, texto: String(i.texto).slice(0, 300), cor: i.cor || 'azul', area: i.area.slice(0, 60), x: p.x, y: p.y, apagada: false, criador: C.uid, criadorNome: C.nome};
          lista.push(x); lote.set(col('notas').doc(), assina(Object.assign({}, x)));
        });
        return lote.commit();
      });
    }).catch(function(e){ throw new Error(msgErro(e)); });
  }
  function editar(id, area, pos){
    var n = id ? notas.filter(function(q){ return q.id === id; })[0] : null, antes = n ? n.texto : '', corN = n ? n.cor : cor, arN = n ? n.area : area, j = document.createElement('div'), volta = document.activeElement; if(id && !n) return;
    var velho = document.getElementById('qdrJanela'); if(velho) velho.remove();
    j.id = 'qdrJanela'; j.className = 'qdrFundo';
    j.innerHTML = '<div class="qdrJanela" role="dialog" aria-modal="true" aria-label="Post-it"><textarea rows="4" maxlength="300" aria-label="Texto do post-it" placeholder="Uma ideia por post-it">' + esc(antes) + '</textarea><div class="qdrBts">' + CORES.map(function(c){ return '<button type="button" class="qdrCor" data-c="' + c[0] + '" aria-label="' + c[0] + '" aria-pressed="' + (c[0] === corN) + '" style="background:' + c[1] + '"></button>'; }).join('') + '</div>' +
      '<label class="qdrAj">Área <select>' + modelo().areas.map(function(a){ return '<option' + (a[0] === arN ? ' selected' : '') + '>' + esc(a[0]) + '</option>'; }).join('') + '</select></label>' + (n ? '<p class="qdrAj">' + esc(dica(n)) + '</p>' : '') + '<p class="qdrErro" role="alert"></p>' +
      '<div class="qdrBts"><button type="button" data-a="ok">' + (n ? 'Salvar' : 'Colar') + '</button><button type="button" class="secundario" data-a="nao">Cancelar</button>' + (n ? '<button type="button" class="link" data-a="del">Apagar</button>' : '') + '</div></div>';
    document.body.appendChild(j);
    var t = j.querySelector('textarea'), s = j.querySelector('select'), fecha = function(){ j.remove(); try{ volta.focus(); }catch(e){} }; t.focus();
    j.querySelectorAll('[data-c]').forEach(function(b){ b.onclick = function(){ corN = b.getAttribute('data-c'); j.querySelectorAll('[data-c]').forEach(function(q){ q.setAttribute('aria-pressed', String(q === b)); }); }; });
    j.querySelector('[data-a=nao]').onclick = fecha; j.onkeydown = function(e){ if(e.key === 'Escape') fecha(); };
    var del = j.querySelector('[data-a=del]'); if(del) del.onclick = function(){ col('notas').doc(id).update(assina({apagada: true})).catch(falha); fecha(); };
    j.querySelector('[data-a=ok]').onclick = function(){
      var v = t.value.trim(); if(!v){ j.querySelector('.qdrErro').textContent = 'Escreva alguma coisa no post-it.'; return; }
      limpaErro(); cor = corN;
      if(!n){ criar(v, s.value, s.value === area ? pos : null); fecha(); return; }
      var ag = notas.filter(function(q){ return q.id === id; })[0] || n;
      if(ag.texto !== antes && ag.texto !== v){ j.querySelector('.qdrErro').textContent = ag.nome + ' mudou este post-it enquanto você escrevia. Está assim: "' + ag.texto + '". Junte os dois textos e salve de novo.'; antes = ag.texto; return; }
      var m = {texto: v, cor: corN}; if(s.value !== ag.area){ var p = lugar(s.value); m.area = s.value; m.x = p.x; m.y = p.y; }
      col('notas').doc(id).update(assina(m)).catch(falha); fecha();
    };
  }
  function desenharChat(){
    var d = $q('#qdrConversa'); if(!d) return; var fim = d.scrollHeight - d.scrollTop - d.clientHeight < 60 || !d.childNodes.length;
    d.innerHTML = chat.length ? chat.map(function(c, i){ return '<div class="qdrMsg' + (c.ia ? ' qdrMsgIa' : '') + '"><b>' + (c.ia ? '🤖 IA' : esc(c.nome)) + '</b> <span class="qdrAj">' + (c.ia ? 'a pedido de ' + esc(c.nome) + ' · ' : '') + quando(c.em) + '</span><br>' + esc(c.texto).replace(/\n/g, '<br>') +
      (c.ia && c.tela === telaAtual ? (c.sugestoes || []).map(function(s, k){ var ja = vivas().some(function(n){ return n.texto === s.texto; }); return '<div class="qdrSugestao"><span>' + esc(s.texto) + '<br><span class="qdrAj">' + esc(s.area) + '</span></span>' + (ja ? '<span class="qdrAj" style="flex:none">✓ colado</span>' : '<button type="button" class="mini secundario" data-qdr-cola="' + i + '|' + k + '">+ colar</button>') + '</div>'; }).join('') : '') + '</div>'; }).join('') : '<p class="qdrAj">Ninguém escreveu ainda.</p>';
    d.querySelectorAll('[data-qdr-cola]').forEach(function(b){ b.onclick = function(){ var p = b.getAttribute('data-qdr-cola').split('|'), s = chat[+p[0]].sugestoes[+p[1]], ar = modelo().areas.some(function(a){ return a[0] === s.area; }) ? s.area : modelo().areas[0][0]; b.disabled = true; b.textContent = '✓ colado'; criar(s.texto, ar); }; });
    if(fim) d.scrollTop = d.scrollHeight;
  }
  var larg = 0; window.addEventListener('resize', function(){ var c = celular(); if(el && telas && larg !== c){ larg = c; desenhar(); } });
  return {montar: montar, parar: parar, colar: colar, MODELOS: MODELOS};
})();
