/* 🧰 Ferramentas do DNP, abertas pela trilha: concorrentes por foto, teste de opinião por QR, formulação com custo, legislação, ficha,
   roteiro da apresentação, ideias anteriores e avaliação entre grupos. Usa esc(), api() e lerArquivo() da página. Classes e ids começam com dnx. */
var DNPX = (function(){
  var FERR = {
    foto: {icone: '📷', nome: 'Comparar com os concorrentes', para: 'Tirem foto do rótulo ou da prateleira. A IA lê e monta a tabela.', etapas: [2]},
    galeria: {icone: '🗂', nome: 'Ideias de semestres anteriores', para: 'Vejam o que já foi feito e se a ideia de vocês é parecida.', etapas: [2, 3]},
    conceito: {icone: '📱', nome: 'Teste de opinião por QR code', para: 'As pessoas respondem no celular delas, sem conta.', etapas: [3, 5]},
    formula: {icone: '🧮', nome: 'Formulação, custo e preço', para: 'Coloquem as quantidades; a plataforma faz as contas.', etapas: [4]},
    lei: {icone: '⚖️', nome: 'Conferir a legislação', para: 'Quais normas valem para o produto e o que olhar em cada uma.', etapas: [4]},
    ficha: {icone: '📄', nome: 'Ficha do produto', para: 'Uma página com tudo, pronta para imprimir.', etapas: [6]},
    roteiro: {icone: '🎤', nome: 'Roteiro da apresentação', para: '5 minutos, com o que vocês já descobriram.', etapas: [6]},
    aval: {icone: '⭐', nome: 'Avaliar os grupos', para: 'No dia da apresentação, quando o docente abrir.', etapas: [6]}
  };
  var D = {}, el = null, op = null, qual = '', E = null, msg = '', lendo = false, novos = [], fSel = '', iguais = null, votos = {};
  function q(s){ return el ? el.querySelector(s) : null; }
  function num(v){ if(typeof v === 'number') return isFinite(v) ? v : null; v = String(v == null ? '' : v).replace(/\s|R\$/g, ''); if(!v) return null; if(v.indexOf(',') !== -1) v = v.replace(/\./g, '').replace(',', '.'); else if(/^[1-9]\d{0,2}(\.\d{3})+$/.test(v)) v = v.replace(/\./g, ''); var n = Number(v); return isFinite(n) && n >= 0 ? n : null; }
  function pt(n, c){ return n == null ? '' : Number(n).toLocaleString('pt-BR', {minimumFractionDigits: 0, maximumFractionDigits: c == null ? 4 : c}); }
  function rs(n){ return n == null || !isFinite(n) ? '—' : 'R$ ' + Number(n).toLocaleString('pt-BR', {minimumFractionDigits: 2, maximumFractionDigits: 2}); }
  function br(t){ return esc(t).replace(/\n/g, '<br>'); }
  function itens(t){ return ((D[op.projetoId] || {}).itens || []).filter(function(i){ return i.tipo === t; }); }
  function copia(x){ return JSON.parse(JSON.stringify(x)); }
  /* ---------- contas ---------- */
  // lucro e taxas são % do PREÇO de venda: preço = custo ÷ (1 − lucro − taxas)
  function calcular(f){
    var r = {total: 0, custoIng: 0, semPreco: [], semPeso: []};
    (f.ingredientes || []).forEach(function(i){ if(!String(i.nome || '').trim()) return; var g = num(i.g), p = num(i.preco), k = num(i.pacote); if(g == null){ r.semPeso.push(i.nome); return; } r.total += g; if(p == null || !k){ if(g > 0) r.semPreco.push(i.nome); return; } r.custoIng += g * p / k; });
    var perda = num(f.perda) || 0, un = num(f.unidade), fora = (num(f.lucro) || 0) + (num(f.taxas) || 0);
    r.massa = r.total * (1 - Math.min(100, perda) / 100); r.lote = r.custoIng + (num(f.outros) || 0);
    r.unidades = un ? Math.floor(r.massa / un + 1e-9) : null;
    r.custoUnidade = r.unidades ? r.lote / r.unidades + (num(f.embalagem) || 0) : null;
    r.preco = r.custoUnidade != null && fora < 100 ? r.custoUnidade / (1 - fora / 100) : null; r.margemRuim = fora >= 100; r.lucroUn = r.preco != null ? r.preco * (num(f.lucro) || 0) / 100 : null;
    return r;
  }
  // a preferência entre os dois cartões pode ser acaso? teste binomial exato, bilateral, p = 0,5
  function pAcaso(a, b){ var n = a + b, k = Math.max(a, b), s = 0, lf = [0], i; if(!n) return 1; for(i = 1; i <= n; i++) lf[i] = lf[i - 1] + Math.log(i); for(i = k; i <= n; i++) s += Math.exp(lf[n] - lf[i] - lf[n - i] - n * Math.LN2); return Math.min(1, 2 * s); }
  /* ---------- servidor ---------- */
  function chama(o, pid){ pid = pid || op.projetoId; o.projetoId = pid; return api('pesqDnpx', o).then(function(r){ if(r.itens) D[pid] = r; return r; }); }
  function avisa(m){ msg = m || ''; var e = q('#dnxMsg'); if(e){ e.textContent = msg; if(msg) e.scrollIntoView({block: 'nearest'}); } }
  function ocupa(b, t){ if(!b) return function(){}; var v = b.textContent; b.disabled = true; if(t) b.textContent = t; return function(){ b.disabled = false; b.textContent = v; }; }
  function manda(b, o, depois, texto){ var volta = ocupa(b, texto || 'Salvando…'), minha = op; avisa(''); return chama(o).then(function(r){ if(minha !== op) return; if(depois) depois(r); desenha(); }).catch(function(e){ volta(); if(minha === op) avisa(e.message); }); }
  // foto pequena, que cabe na planilha (até 47 mil caracteres)
  function fotoPequena(f){
    return new Promise(function(ok, ruim){
      var i = new Image(), u = URL.createObjectURL(f); i.onerror = function(){ ruim(new Error('Não deu para abrir a foto. Tente JPG ou PNG.')); };
      i.onload = function(){ var t, l = [[640, .7], [560, .6], [480, .55], [400, .5], [320, .45]]; for(var n = 0; n < l.length; n++){ var k = Math.min(1, l[n][0] / Math.max(i.width, i.height)), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height); t = c.toDataURL('image/jpeg', l[n][1]); if(t.length <= 47000) break; } URL.revokeObjectURL(u); if(t.length > 47000) ruim(new Error('A foto tem detalhes demais. Tente outra.')); else ok(t); };
      i.src = u;
    });
  }
  /* ---------- na trilha ---------- */
  function caixa(n){
    estilo(); var agora = Object.keys(FERR).filter(function(k){ return FERR[k].etapas.indexOf(n) !== -1; });
    var b = function(k){ return '<button type="button" class="dnxFerr" data-dnx-abre="' + k + '"><b>' + FERR[k].icone + ' ' + esc(FERR[k].nome) + '</b><span>' + esc(FERR[k].para) + '</span></button>'; };
    return (agora.length ? '<div class="dnpPasso"><b>🧰 Ferramentas desta etapa</b><div class="dnxFerrs">' + agora.map(b).join('') + '</div></div>' : '') +
      '<details><summary>🧰 Todas as ferramentas</summary><div class="dnxFerrs">' + Object.keys(FERR).map(b).join('') + '</div></details>';
  }
  function ligarCaixa(raiz, abrir){ raiz.querySelectorAll('[data-dnx-abre]').forEach(function(b){ b.onclick = function(){ abrir(b.getAttribute('data-dnx-abre')); }; }); }
  /* ---------- tela da ferramenta ---------- */
  function montar(alvo, opcoes){
    estilo(); if(!op || op.projetoId !== opcoes.projetoId || qual !== opcoes.ferramenta){ E = null; novos = []; iguais = null; fSel = ''; }
    el = alvo; op = opcoes; qual = op.ferramenta; msg = ''; desenha(); var minha = op;
    chama({op: 'lista'}).then(function(){ if(minha === op) desenha(); }).catch(function(e){ if(minha === op) avisa(e.message); });
    if(qual === 'galeria') chama({op: 'galeria'}).then(function(r){ if(minha === op){ iguais = r; desenha(); } }).catch(function(e){ if(minha === op) avisa(e.message); });
  }
  function desenha(){
    if(!el || !document.body.contains(el)) return; var f = FERR[qual], d = D[op.projetoId], fo = document.activeElement, fi = fo && el.contains(fo) && (fo.getAttribute('data-dnx') || ''), ab = {};
    el.querySelectorAll('details[data-dnx-det]').forEach(function(x){ ab[x.getAttribute('data-dnx-det')] = x.open; });
    el.innerHTML = '<div class="dnpCaixa" id="dnxTela"><button type="button" class="link" id="dnxVolta">← Voltar à trilha</button><h3 style="margin-top:8px">' + f.icone + ' ' + esc(f.nome) + '</h3><p class="dnpAj">' + esc(f.para) + '</p>' + (d ? TELAS[qual](d) : '<p>Carregando…</p>') + '<div class="dnpErro" id="dnxMsg" role="alert">' + esc(msg) + '</div></div>';
    el.querySelectorAll('details[data-dnx-det]').forEach(function(x){ var k = x.getAttribute('data-dnx-det'); if(k in ab) x.open = ab[k]; });
    q('#dnxVolta').onclick = function(){ if(E && E.mudou && !confirm('Sair sem salvar o que você mudou?')) return; E = null; op.voltar(); };
    if(!d) return;
    el.querySelectorAll('[data-dnx]').forEach(function(c){ var h = function(){ poe(E.dados, c.getAttribute('data-dnx').split('.'), c.value); E.mudou = true; if(qual === 'formula') contas(); }; c.oninput = h; if(c.tagName === 'SELECT') c.onchange = h; });
    el.querySelectorAll('[data-dnx-foto]').forEach(function(c){ c.onchange = function(){ var f2 = c.files[0]; if(!f2) return; var e = E; fotoPequena(f2).then(function(t){ if(E !== e) return; E[c.getAttribute('data-dnx-foto')] = t; E.mudou = true; desenha(); }).catch(function(x){ avisa(x.message); }); }; });
    el.querySelectorAll('[data-dnx-tirafoto]').forEach(function(b){ b.onclick = function(){ E[b.getAttribute('data-dnx-tirafoto')] = ''; E.mudou = true; desenha(); }; });
    el.querySelectorAll('[data-dnx-apaga]').forEach(function(b){ b.onclick = function(){ if(confirm('Apagar este item para todo o grupo?')) manda(b, {op: 'apagar', id: b.getAttribute('data-dnx-apaga')}, function(){ E = null; fSel = ''; }, 'Apagando…'); }; });
    el.querySelectorAll('[data-dnx-edita]').forEach(function(b){ b.onclick = function(){ edita(b.getAttribute('data-dnx-edita')); }; });
    var s = q('#dnxSalva'); if(s) s.onclick = function(){ salvar(s); }; var n = q('#dnxNao'); if(n) n.onclick = function(){ E = null; msg = ''; desenha(); };
    LIGA[qual](d); if(fi){ var c = q('[data-dnx="' + fi + '"]'); if(c) c.focus({preventScroll: true}); }
  }
  function poe(o, cam, v){ for(var i = 0; i < cam.length - 1; i++) o = o[cam[i]]; o[cam[cam.length - 1]] = v; }
  function tira(o, cam){ cam.split('.').forEach(function(k){ o = o == null ? o : o[k]; }); return typeof o === 'number' ? pt(o) : o == null ? '' : String(o); }
  function edita(id){ var i = D[op.projetoId].itens.filter(function(x){ return x.id === id; })[0]; E = {tipo: i.tipo, id: i.id, v: i.v, dados: copia(i.dados), img1: i.img1, img2: i.img2, mudou: false}; msg = ''; desenha(); el.scrollIntoView({block: 'start'}); }
  function salvar(b, depois){
    var e = E, dados = copia(e.dados); if(e.tipo === 'formula'){ var c = calcular(dados); dados.calc = {custoUnidade: c.custoUnidade, preco: c.preco, unidades: c.unidades, total: c.total}; }
    ['peso', 'preco', 'kcal', 'acucar', 'gordura', 'sodio', 'proteina', 'perda', 'unidade', 'embalagem', 'outros', 'lucro', 'taxas'].forEach(function(k){ if(k in dados && !(k === 'embalagem' && e.tipo === 'ficha')) dados[k] = num(dados[k]); });
    (dados.ingredientes && dados.ingredientes.forEach && e.tipo === 'formula' ? dados.ingredientes : []).forEach(function(i){ ['g', 'preco', 'pacote'].forEach(function(k){ i[k] = num(i[k]); }); }); (dados.cartoes || []).forEach(function(k){ k.preco = num(k.preco); });
    var o = {op: 'salvar', tipo: e.tipo, id: e.id, v: e.v, dados: dados}; if(e.tipo === 'conceito' || e.tipo === 'ficha'){ o.img1 = e.img1 || ''; o.img2 = e.img2 || ''; }
    return manda(b, o, function(r){ E = null; if(depois) depois(r); });
  }
  function campo(k, rot, o){ o = o || {}; return '<label class="dnxCp">' + esc(rot) + (o.longo ? '<textarea class="dnpCampo" rows="' + o.longo + '" maxlength="' + (o.max || 900) + '" data-dnx="' + k + '" placeholder="' + esc(o.ex || '') + '">' + esc(tira(E.dados, k)) + '</textarea>' : '<input class="dnpCampo" data-dnx="' + k + '" maxlength="' + (o.max || 100) + '"' + (o.num ? ' inputmode="decimal"' : '') + ' value="' + esc(tira(E.dados, k)) + '" placeholder="' + esc(o.ex || '') + '">') + (o.dica ? '<span class="dnpAj">' + esc(o.dica) + '</span>' : '') + '</label>'; }
  function botoes(apaga){ return '<div class="dnpBts"><button type="button" id="dnxSalva">Salvar</button><button type="button" class="secundario" id="dnxNao">Cancelar</button>' + (apaga && E.id ? '<button type="button" class="link" data-dnx-apaga="' + E.id + '">Apagar</button>' : '') + '</div>'; }
  function foto(k, rot){ return '<div class="dnxCp">' + esc(rot) + (E[k] ? '<br><img class="dnxImg" alt="" src="' + E[k] + '"><button type="button" class="link" data-dnx-tirafoto="' + k + '">tirar</button>' : '') + '<input type="file" accept="image/*" data-dnx-foto="' + k + '" aria-label="' + esc(rot) + '"></div>'; }
  function assinado(i){ return '<span class="dnpAj">' + esc(i.por) + ' · ' + esc(i.em) + '</span>'; }
  var LINHAS = [['preco', 'Preço', rs], ['peso', 'Peso (g ou mL)', pt], ['p100', 'Preço por 100 g', rs], ['kcal', 'Calorias (kcal/100 g)', pt], ['acucar', 'Açúcares (g/100 g)', pt], ['gordura', 'Gorduras (g/100 g)', pt], ['sodio', 'Sódio (mg/100 g)', pt], ['proteina', 'Proteínas (g/100 g)', pt], ['alegacoes', 'O que a embalagem promete'], ['ingredientes', 'Ingredientes'], ['falta', '💡 O que falta nele']];
  var TELAS = {
    foto: function(){
      if(E) return '<div class="dnpPasso">' + campo('nome', 'Produto') + '<div class="dnxDois">' + campo('marca', 'Marca') + campo('preco', 'Preço (R$)', {num: 1}) + campo('peso', 'Peso (g ou mL)', {num: 1}) + campo('kcal', 'Calorias (kcal em 100 g)', {num: 1}) + campo('acucar', 'Açúcares (g em 100 g)', {num: 1}) + campo('gordura', 'Gorduras (g em 100 g)', {num: 1}) + campo('sodio', 'Sódio (mg em 100 g)', {num: 1}) + campo('proteina', 'Proteínas (g em 100 g)', {num: 1}) + '</div>' +
        campo('alegacoes', 'O que a embalagem promete', {max: 300}) + campo('ingredientes', 'Ingredientes', {longo: 3}) + campo('falta', '💡 O que falta nele, na opinião de vocês?', {max: 300, ex: 'Ex.: é muito doce; não tem opção sem lactose'}) + botoes(true) + '</div>';
      var l = itens('concorrente');
      return '<div class="dnpBts"><label class="dnxArq' + (lendo ? ' dnxOcupado' : '') + '">' + (lendo ? '🤖 A IA está lendo…' : '📷 Foto do rótulo ou da prateleira') + '<input type="file" accept="image/*" multiple id="dnxFoto"' + (lendo ? ' disabled' : '') + '></label><button type="button" class="link" id="dnxNovo">ou digitar</button></div><p class="dnpAj">Escolham até 3 fotos de uma vez: a frente com o preço, a tabela nutricional e os ingredientes. A IA junta tudo num produto só.</p>' +
        (novos.length ? '<div class="dnpPasso"><b>A IA leu ' + novos.length + (novos.length > 1 ? ' produtos' : ' produto') + '. Confiram antes de guardar:</b>' + novos.map(function(p, i){ return '<div class="dnxLido"><span><b>' + esc(p.nome) + '</b>' + (p.marca ? ' · ' + esc(p.marca) : '') + '<br><span class="dnpAj">' + [p.preco != null ? rs(p.preco) : 'sem preço', p.peso ? pt(p.peso) + ' g' : 'sem peso', p.kcal != null ? pt(p.kcal) + ' kcal/100 g' : ''].filter(Boolean).join(' · ') + '</span></span><button type="button" class="mini" data-dnx-lido="' + i + '">Conferir e guardar</button><button type="button" class="link" data-dnx-descarta="' + i + '">descartar</button></div>'; }).join('') + '</div>' : '') +
        (l.length ? '<div class="dnxRola"><table class="dnpTab dnxTab"><tr><th></th>' + l.map(function(i){ return '<th>' + esc(i.dados.nome) + (i.dados.marca ? '<br><span class="dnpAj">' + esc(i.dados.marca) + '</span>' : '') + '<br><button type="button" class="link" data-dnx-edita="' + i.id + '">✏️ editar</button></th>'; }).join('') + '</tr>' +
          LINHAS.map(function(x){ return '<tr><th>' + x[1] + '</th>' + l.map(function(i){ var d = i.dados, v = x[0] === 'p100' ? (d.preco != null && d.peso ? d.preco / d.peso * 100 : null) : d[x[0]]; return '<td>' + (v == null || v === '' ? '<span class="dnpAj">—</span>' : x[2] ? esc(x[2](v)) : esc(v)) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table></div><div class="dnpBts"><button type="button" class="mini secundario" id="dnxChat">🤖 Perguntar à IA o que falta no mercado</button></div>' : '<p>Nenhum concorrente ainda. Comecem com 3.</p>');
    },
    conceito: function(){
      if(E) return '<div class="dnpPasso"><p class="dnpAj">Mostrem a ideia como se fosse um anúncio curto. Com dois cartões, dá para comparar duas ideias, embalagens ou preços.</p>' + E.dados.cartoes.map(function(c, i){ return '<h4>Cartão ' + (i + 1) + (i ? ' <button type="button" class="link" id="dnxTira2">tirar</button>' : '') + '</h4>' + campo('cartoes.' + i + '.nome', 'Nome do produto', {max: 80, ex: 'Ex.: Gelato de baru com cacau'}) + campo('cartoes.' + i + '.descricao', 'Descrição curta', {longo: 3, max: 400, ex: 'O que é, para quem e por que é bom'}) + campo('cartoes.' + i + '.preco', 'Preço (opcional)', {num: 1, dica: 'Deixe vazio se quiser descobrir quanto pagariam.'}) + foto('img' + (i + 1), 'Foto ou desenho (opcional)'); }).join('') + (E.dados.cartoes.length < 2 ? '<button type="button" class="mini secundario" id="dnxDois2">+ Comparar com outro cartão</button>' : '') + botoes(false) + '</div>';
      var l = itens('conceito').slice().reverse();
      return '<button type="button" class="dnpProx" id="dnxNovo">+ Novo teste de opinião</button>' + l.map(function(i){
        var d = i.dados, t = i.tab, dois = d.cartoes.length > 1, max = Math.max.apply(null, [1].concat(t.cartoes.map(function(c){ return c.prefere; })));
        return '<div class="dnpPasso"><b style="font-size:17px">' + esc(d.cartoes.map(function(c){ return c.nome; }).join(' × ')) + '</b><br><span class="dnpAj">' + (d.aberto ? '🟢 aberto' : '⚪ fechado') + ' · ' + t.n + (t.n === 1 ? ' resposta' : ' respostas') + ' · ' + esc(i.por) + '</span><div class="dnpBts">' +
          '<button type="button" class="mini" data-dnx-aberto="' + i.id + '|' + (d.aberto ? '' : '1') + '">' + (d.aberto ? 'Fechar' : '🟢 Abrir para respostas') + '</button>' + (d.aberto ? '<button type="button" class="mini secundario" data-dnx-qr="' + i.id + '">📱 Mostrar o QR code</button>' : '') + (t.n ? '' : '<button type="button" class="link" data-dnx-edita="' + i.id + '">✏️ editar</button>') + '<button type="button" class="link" data-dnx-apaga="' + i.id + '">Apagar</button></div><div data-dnx-lugarqr="' + i.id + '"></div>' +
          (t.n ? '<div class="dnxRola"><table class="dnpTab"><tr><th></th>' + t.cartoes.map(function(c){ return '<th>' + esc(c.nome) + '</th>'; }).join('') + '</tr><tr><th>Gostou (1 a 5)</th>' + t.cartoes.map(function(c){ return '<td><b>' + pt(c.gostou, 1) + '</b>' + (c.dp != null ? ' ± ' + pt(c.dp, 1) : '') + '</td>'; }).join('') + '</tr><tr><th>Compraria</th>' + t.cartoes.map(function(c){ return '<td><b>' + c.compraria + '%</b><div class="dnxBarra"><i style="width:' + c.compraria + '%"></i></div></td>'; }).join('') + '</tr><tr><th>Pagaria (mediana)</th>' + t.cartoes.map(function(c){ return '<td>' + (c.preco == null ? '—' : rs(c.preco)) + '</td>'; }).join('') + '</tr>' + (dois ? '<tr><th>Preferido por</th>' + t.cartoes.map(function(c){ return '<td><b>' + c.prefere + '</b><div class="dnxBarra"><i style="width:' + c.prefere / max * 100 + '%"></i></div></td>'; }).join('') + '</tr>' : '') + '</table></div>' +
            '<p class="dnpAj">' + (dois ? (pAcaso(t.cartoes[0].prefere, t.cartoes[1].prefere) < .05 ? '✓ A preferência é clara: dificilmente é acaso (p ' + (pAcaso(t.cartoes[0].prefere, t.cartoes[1].prefere) < .001 ? '< 0,001' : '= ' + pt(pAcaso(t.cartoes[0].prefere, t.cartoes[1].prefere), 3)) + ').' : '⚠️ A diferença entre os dois ainda pode ser acaso (p = ' + pt(pAcaso(t.cartoes[0].prefere, t.cartoes[1].prefere), 2) + '). Busquem mais respostas.') + ' ' : '') + (t.n < 30 ? 'Com menos de 30 respostas, usem como pista, não como prova. ' : '') + '“Compraria” conta quem respondeu provavelmente sim ou com certeza.</p>' +
            (t.comentarios.length ? '<details data-dnx-det="c' + i.id + '"><summary>💬 Comentários (' + t.comentarios.length + ')</summary>' + t.comentarios.slice().reverse().map(function(c){ return '<p style="margin:6px 0">“' + esc(c) + '”</p>'; }).join('') + '</details>' : '') : '') + '</div>'; }).join('');
    },
    formula: function(){
      var l = itens('formula'); if(!E){ if(!l.length) return '<button type="button" class="dnpProx" id="dnxNovo">Começar a formulação</button>'; var s = l.filter(function(i){ return i.id === fSel; })[0] || l[l.length - 1]; fSel = s.id; E = {tipo: 'formula', id: s.id, v: s.v, dados: copia(s.dados), mudou: false, por: s.por, em: s.em}; }
      return (l.length ? '<div class="dnpBts"><label class="dnpAj">Versão: <select id="dnxVersao">' + l.map(function(i){ return '<option value="' + i.id + '"' + (E.id === i.id ? ' selected' : '') + '>' + esc(i.dados.nome) + '</option>'; }).join('') + (E.id ? '' : '<option value="" selected>(nova)</option>') + '</select></label>' + (E.id ? '<button type="button" class="mini secundario" id="dnxCopia">+ Novo teste a partir deste</button>' : '') + '</div>' : '') +
        '<div class="dnpPasso">' + campo('nome', 'Nome desta versão', {max: 80}) + '<h4>Ingredientes</h4><p class="dnpAj">Exemplo: uma receita com 200 g de um açúcar que custa R$ 5,00 o pacote de 1000 g.</p>' +
        E.dados.ingredientes.map(function(i, k){ var c = function(n, r){ return '<label class="dnxCp">' + r + '<input class="dnpCampo" inputmode="decimal" data-dnx="ingredientes.' + k + '.' + n + '" value="' + esc(tira(i, n)) + '"></label>'; }; return '<div class="dnxIng"><label class="dnxCp dnxNome">Ingrediente<input class="dnpCampo" maxlength="80" data-dnx="ingredientes.' + k + '.nome" value="' + esc(i.nome || '') + '"></label>' + c('g', 'Usa (g)') + c('preco', 'Pacote (R$)') + c('pacote', 'Pacote (g)') + '<div class="dnxPct"><span data-dnx-pct="' + k + '"></span><button type="button" class="link" aria-label="Tirar ingrediente" data-dnx-tiraing="' + k + '">✕</button></div></div>'; }).join('') + '<button type="button" class="mini secundario" id="dnxMaisIng">+ Ingrediente</button>' +
        '<h4>Rendimento, custo e preço</h4><div class="dnxDois">' + campo('perda', 'Perda no preparo (%)', {num: 1, dica: 'o que evapora ou fica na panela'}) + campo('unidade', 'Peso de uma unidade (g)', {num: 1}) + campo('embalagem', 'Embalagem por unidade (R$)', {num: 1}) + campo('outros', 'Outros custos da receita (R$)', {num: 1, dica: 'gás, energia, mão de obra'}) + campo('lucro', 'Lucro desejado (% do preço)', {num: 1}) + campo('taxas', 'Impostos e taxas (% do preço)', {num: 1}) + '</div>' +
        '<div class="dnxConta" id="dnxConta" aria-live="polite"></div>' + campo('preparo', 'Modo de preparo', {longo: 4, max: 3000}) + campo('obs', 'Como ficou? O que mudar no próximo teste?', {longo: 2, max: 1000}) + '<div class="dnpBts"><button type="button" id="dnxSalva">Salvar</button>' + (E.id ? '<button type="button" class="link" data-dnx-apaga="' + E.id + '">Apagar esta versão</button><span class="dnpAj">' + esc(E.por || '') + ' · ' + esc(E.em || '') + '</span>' : '<button type="button" class="secundario" id="dnxNao">Cancelar</button>') + '</div></div>' +
        (op.nutricional ? '<p><a class="link" href="' + esc(op.nutricional) + '" target="_blank" rel="noopener">🧾 Fazer a tabela nutricional na ferramenta do site ↗</a><br><span class="dnpAj">Depois, coloquem a imagem dela na 📄 Ficha do produto.</span></p>' : '');
    },
    lei: function(d){
      var i = itens('lei')[0], N = {}; d.normas.forEach(function(n){ N[n.id] = n; }); var temF = itens('formula').length;
      return '<p class="dnpAj">⚠️ Isto é um guia de estudo, não um parecer. Os números das normas vêm de uma lista conferida em dezembro de 2026; normas mudam: abram sempre o texto oficial.</p>' +
        '<div class="dnpPasso">' + (temF ? '' : '<label class="dnxCp">O produto em uma frase<input class="dnpCampo" id="dnxDesc" maxlength="600" placeholder="Ex.: sorvete de castanha de baru com cacau, sem lactose"></label>') + '<button type="button" class="' + (i ? 'mini secundario' : '') + '" id="dnxLei">' + (i ? '🤖 Atualizar a lista' : '🤖 Montar a lista para o nosso produto') + '</button>' + (i ? ' <span class="dnpAj">' + esc(i.dados.em) + '. O que vocês já marcaram continua.</span>' : '') + '</div>' +
        (i ? '<p><b>' + i.dados.itens.filter(function(x){ return x.feito; }).length + ' de ' + i.dados.itens.length + ' conferidas</b></p>' + i.dados.itens.map(function(x, k){ var n = N[x.norma]; if(!n) return ''; return '<div class="dnpPasso"><label style="font-weight:normal"><input type="checkbox" data-dnx-lei="' + k + '"' + (x.feito ? ' checked' : '') + '> <b>' + esc(n.n) + '</b></label><div>' + esc(n.sobre) + '</div>' + (x.porque ? '<div class="dnpAj">Por que vale para vocês: ' + esc(x.porque) + '</div>' : '') + (x.conferir.length ? '<ul style="margin:6px 0 0;padding-left:20px">' + x.conferir.map(function(c){ return '<li>' + esc(c) + '</li>'; }).join('') + '</ul>' : '') + '<label class="dnxCp">O que vocês encontraram<input class="dnpCampo" maxlength="400" data-dnx-leiobs="' + k + '" value="' + esc(x.obs || '') + '"></label><a class="link" target="_blank" rel="noopener" href="https://www.google.com/search?q=' + encodeURIComponent(n.n + ' texto oficial gov.br') + '">🔎 procurar o texto oficial</a></div>'; }).join('') + '<div class="dnpBts"><button type="button" id="dnxLeiSalva">Salvar</button></div>' : '');
    },
    ficha: function(){
      var i = itens('ficha')[0]; if(E) return '<div class="dnpPasso">' + campo('nome', 'Nome comercial') + foto('img1', 'Foto do produto') + campo('conservacao', 'Conservação e validade', {max: 300, ex: 'Ex.: −18 °C, 6 meses (em teste)'}) + campo('alergenicos', 'Alergênicos, glúten e lactose', {max: 300}) + campo('embalagem', 'Embalagem', {max: 300}) + foto('img2', 'Imagem da tabela nutricional') + (op.nutricional ? '<a class="link" href="' + esc(op.nutricional) + '" target="_blank" rel="noopener">🧾 Fazer a tabela na ferramenta do site ↗</a>' : '') + botoes(false) + '</div>';
      return '<div class="dnpBts"><button type="button" class="mini" id="dnxFicha">✏️ Completar a ficha</button><button type="button" class="mini secundario" id="dnxImprime">🖨 Imprimir ou salvar em PDF</button></div><div class="dnpPasso dnxFicha">' + fichaHtml(i) + '</div><p class="dnpAj">A ficha se atualiza sozinha com o que vocês escrevem na trilha e nas outras ferramentas.</p>';
    },
    roteiro: function(){
      var i = itens('pitch')[0]; if(!E) E = {tipo: 'pitch', id: i && i.id, v: i && i.v, dados: {texto: i ? i.dados.texto : ''}, mudou: false};
      return '<div class="dnpBts"><button type="button" class="mini' + (E.dados.texto ? ' secundario' : '') + '" id="dnxPitch">🤖 Montar com o que já descobrimos</button></div><textarea class="dnpCampo" rows="18" maxlength="8000" data-dnx="texto" aria-label="Roteiro" placeholder="O problema · O produto · A prova de que funciona · Quanto custa · Para fechar">' + esc(E.dados.texto) + '</textarea><div class="dnpBts"><button type="button" id="dnxSalva">Salvar</button><button type="button" class="mini secundario" id="dnxImprime">🖨 Imprimir</button>' + (i ? assinado(i) : '') + '</div><p class="dnpAj">Onde aparecer “FALTA”, o grupo precisa trazer a informação. Ensaiem com o relógio: 5 minutos.</p>';
    },
    galeria: function(){
      if(!iguais) return '<p>Carregando…</p>'; var g = iguais.galeria, p = {}; (iguais.parecidas || []).forEach(function(x){ p[x.id] = x.porque; });
      if(!g.length) return '<p>Ainda não há projetos de semestres anteriores. Os de vocês serão os primeiros.</p>';
      return '<button type="button" class="mini" id="dnxIguais">🔎 A nossa ideia é parecida com alguma?</button>' + (iguais.parecidas ? '<p>' + (iguais.parecidas.length ? '⚠️ Há ' + iguais.parecidas.length + ' parecida(s), marcadas abaixo. Não é proibido repetir: mostrem o que vocês fazem de diferente.' : '✓ Nenhuma é quase igual à de vocês.') + '</p>' : '') + g.map(function(x){ return '<div class="dnpPasso"' + (p[x.id] ? ' style="border-color:#E0A800;background:#FFFBE6"' : '') + '><b>' + esc(x.titulo) + '</b> <span class="dnpAj">' + esc(x.semestre) + (x.preco ? ' · ' + rs(x.preco) : '') + '</span>' + (x.frase ? '<div>' + br(x.frase) + '</div>' : '') + (p[x.id] ? '<div><b>Parecida:</b> ' + esc(p[x.id]) + '</div>' : '') + '</div>'; }).join('');
    },
    aval: function(d){
      var a = d.aval; if(!a) return '<p>O docente ainda não abriu a avaliação.</p>';
      var r = a.resultado, h = r ? '<div class="dnpPasso"><b>Resultado do seu grupo</b> <span class="dnpAj">(' + r.n + ' avaliações; ninguém vê quem deu a nota)</span>' + (r.n ? '<p style="font-size:22px;margin:6px 0"><b>' + pt(r.geral, 1) + '</b> de 5</p>' + d.criterios.map(function(c, i){ return '<div>' + esc(c) + ': <b>' + pt(r.medias[i], 1) + '</b></div>'; }).join('') + r.comentarios.map(function(c){ return '<p style="margin:6px 0">“' + esc(c) + '”</p>'; }).join('') : '') + '</div>' : '';
      if(d.docente) return h + '<p>Você acompanha as notas em <b>Dar aula</b>.</p>'; if(!a.aberto) return h || '<p>A avaliação está fechada. O resultado aparece aqui quando o docente liberar.</p>';
      return h + '<p>1 = fraco, 5 = ótimo. Só o docente vê quem deu cada nota.</p>' + a.grupos.map(function(g){ var v = votos[g.id] || (votos[g.id] = {n: g.minha ? g.minha.v.slice() : [], c: g.minha ? g.minha.c : ''}); return '<div class="dnpPasso"><b>' + esc(g.titulo) + '</b>' + (g.minha ? ' <span class="dnpOk">✓ enviada</span>' : '') + (g.frase ? '<div class="dnpAj">' + esc(g.frase) + '</div>' : '') + d.criterios.map(function(c, i){ return '<div class="dnxNota" role="group" aria-label="' + esc(c) + '"><span>' + esc(c) + '</span><span>' + [1, 2, 3, 4, 5].map(function(n){ return '<button type="button" aria-pressed="' + (v.n[i] === n) + '" data-dnx-nota="' + g.id + '|' + i + '|' + n + '">' + n + '</button>'; }).join('') + '</span></div>'; }).join('') + '<input class="dnpCampo" maxlength="400" aria-label="Comentário" placeholder="Um elogio ou uma sugestão (opcional)" data-dnx-coment="' + g.id + '" value="' + esc(v.c || '') + '"><div class="dnpBts"><button type="button" class="mini" data-dnx-vota="' + g.id + '">' + (g.minha ? 'Enviar de novo' : 'Enviar') + '</button></div></div>'; }).join('');
    }
  };
  /* ---------- ficha ---------- */
  function fichaHtml(i){
    var d = i ? i.dados : {}, P = op.passos || {}, t = function(k){ return (P[k] || {}).texto || ''; }, f = itens('formula').slice(-1)[0], o = itens('conceito').filter(function(x){ return x.tab.n; }), n = itens('concorrente').length, lei = itens('lei')[0], bl = function(r, v){ return v ? '<h4>' + r + '</h4><div>' + v + '</div>' : ''; };
    var ing = f ? f.dados.ingredientes.slice().sort(function(a, b){ return (b.g || 0) - (a.g || 0); }) : [], c = f ? calcular(f.dados) : null;
    return '<h2 style="border:0;text-transform:none;font-size:24px">' + esc(d.nome || op.titulo) + '</h2>' + (i && i.img1 ? '<img class="dnxImg" alt="Foto do produto" src="' + i.img1 + '">' : '') + bl('O produto em uma frase', br(t('p32'))) + bl('Para quem', br(t('p11'))) + bl('O que o consumidor disse', br(t('p13'))) +
      bl('Ingredientes (do maior para o menor)', ing.length ? ing.map(function(x){ return esc(x.nome) + (x.g && c.total ? ' (' + pt(x.g / c.total * 100, 1) + '%)' : ''); }).join(', ') : '') + bl('Modo de preparo', f ? br(f.dados.preparo) : '') + bl('Alergênicos, glúten e lactose', esc(d.alergenicos || '')) + bl('Conservação e validade', esc(d.conservacao || '')) + bl('Embalagem', esc(d.embalagem || '')) +
      (i && i.img2 ? '<h4>Tabela nutricional</h4><img class="dnxImg" alt="Tabela nutricional" src="' + i.img2 + '">' : '') + (c && c.custoUnidade != null ? bl('Custo e preço', 'Custo por unidade: <b>' + rs(c.custoUnidade) + '</b> · Preço sugerido: <b>' + rs(c.preco) + '</b>' + (c.semPreco.length ? ' <span class="dnpAj">(falta o preço de: ' + esc(c.semPreco.join(', ')) + ')</span>' : '')) : '') +
      bl('Opinião dos consumidores', o.map(function(x){ return x.tab.cartoes.map(function(k){ return esc(k.nome) + ': nota ' + pt(k.gostou, 1) + ' de 5, ' + k.compraria + '% comprariam'; }).join(' · ') + ' (' + x.tab.n + ' respostas)'; }).join('<br>')) + bl('Mercado', n ? n + (n > 1 ? ' concorrentes comparados' : ' concorrente comparado') : '') + bl('Legislação', lei ? lei.dados.itens.filter(function(x){ return x.feito; }).length + ' de ' + lei.dados.itens.length + ' normas conferidas' : '');
  }
  function imprime(titulo, corpo){
    var w = window.open('', '_blank'); if(!w){ avisa('O navegador bloqueou a janela. Permita pop-ups desta página e tente de novo.'); return; }
    w.document.write('<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>' + esc(titulo) + '</title><style>body{font:15px/1.5 Arial,sans-serif;max-width:720px;margin:24px auto;padding:0 16px;color:#12324A}h4{margin:16px 0 2px;color:#1F6F9C}img{max-width:100%;max-height:320px}</style></head><body>' + corpo + '</body></html>'); w.document.close(); setTimeout(function(){ w.focus(); w.print(); }, 400);
  }
  function contas(){
    var c = calcular(E.dados), b = q('#dnxConta'); if(!b) return;
    el.querySelectorAll('[data-dnx-pct]').forEach(function(x){ var g = num(E.dados.ingredientes[+x.getAttribute('data-dnx-pct')].g); x.textContent = g && c.total ? pt(g / c.total * 100, 1) + '%' : ''; });
    b.innerHTML = '<div>Massa total: <b>' + pt(c.total, 1) + ' g</b> · custo da receita: <b>' + rs(c.lote) + '</b></div>' + (c.unidades != null ? '<div>Rende <b>' + c.unidades + '</b> ' + (c.unidades === 1 ? 'unidade' : 'unidades') + ' · custo de cada uma: <b>' + rs(c.custoUnidade) + '</b></div>' : '<div class="dnpAj">Digitem o peso de uma unidade para ver o custo e o preço.</div>') +
      (c.preco != null ? '<div style="font-size:18px">Preço sugerido: <b>' + rs(c.preco) + '</b></div><div class="dnpAj">custo ÷ (1 − lucro − impostos). De cada venda, ' + rs(c.lucroUn) + ' é lucro.</div>' : '') + (c.margemRuim ? '<div class="dnpErro">Lucro e impostos juntos precisam ser menos de 100% do preço.</div>' : '') + (c.semPreco.length ? '<div class="dnpErro">Falta o preço ou o tamanho do pacote de: ' + esc(c.semPreco.join(', ')) + '. O custo está menor do que o real.</div>' : '') + (c.semPeso.length ? '<div class="dnpErro">Falta a quantidade de: ' + esc(c.semPeso.join(', ')) + '.</div>' : '');
  }
  function sai(){ return !(E && E.mudou) || confirm('Sair sem salvar o que você mudou?'); }
  function bt(i, f){ var b = q('#' + i); if(b) b.onclick = function(){ f(b); }; }
  function cada(at, f){ el.querySelectorAll('[' + at + ']').forEach(function(b){ b.onclick = function(){ f(b, b.getAttribute(at)); }; }); }
  var LIGA = {
    foto: function(){
      var f = q('#dnxFoto'); if(f) f.onchange = function(){ var a = [].slice.call(f.files, 0, 3), minha = op, demais = f.files.length > 3; if(!a.length) return; lendo = true; msg = ''; desenha(); Promise.all(a.map(function(x){ return lerArquivo(x, 1600); })).then(function(b){ return chama({op: 'lerRotulo', fotos: b}); }).then(function(r){ lendo = false; if(minha !== op) return; novos = novos.concat(r.produtos); msg = r.produtos.length ? (demais ? 'Li só as 3 primeiras fotos. Enviem as outras em seguida.' : '') : 'A IA não achou nenhum produto legível. Tentem uma foto mais de perto, sem reflexo.'; desenha(); }).catch(function(e){ lendo = false; if(minha !== op) return; msg = e.message; desenha(); }); };
      bt('dnxNovo', function(){ E = {tipo: 'concorrente', dados: {nome: '', ingredientes: ''}, mudou: false}; desenha(); }); cada('data-dnx-lido', function(b, i){ E = {tipo: 'concorrente', dados: novos[+i], mudou: true}; novos.splice(+i, 1); desenha(); }); cada('data-dnx-descarta', function(b, i){ novos.splice(+i, 1); desenha(); });
      bt('dnxChat', function(){ op.chat('Olhe a tabela de concorrentes do grupo. O que falta no mercado? Compare preço por 100 g, açúcar e o que as embalagens prometem, e faça 2 perguntas para a gente pensar.'); });
    },
    conceito: function(){
      bt('dnxNovo', function(){ E = {tipo: 'conceito', dados: {cartoes: [{nome: '', descricao: ''}]}, img1: '', img2: '', mudou: false}; desenha(); }); bt('dnxDois2', function(){ E.dados.cartoes.push({nome: '', descricao: ''}); desenha(); }); bt('dnxTira2', function(){ E.dados.cartoes.pop(); E.img2 = ''; desenha(); });
      cada('data-dnx-aberto', function(b, v){ v = v.split('|'); manda(b, {op: 'abrirTeste', id: v[0], aberto: !!v[1]}, function(){ if(v[1]) setTimeout(function(){ qr(v[0]); }, 50); }, 'Um momento…'); }); cada('data-dnx-qr', function(b, id){ qr(id); });
    },
    formula: function(){
      bt('dnxNovo', function(){ E = {tipo: 'formula', dados: {nome: 'Teste 1', ingredientes: [{nome: ''}, {nome: ''}, {nome: ''}], lucro: 30}, mudou: false}; desenha(); }); if(!E) return; contas();
      var v = q('#dnxVersao'); if(v) v.onchange = function(){ if(!sai()){ v.value = E.id || ''; return; } fSel = v.value; E = null; desenha(); };
      bt('dnxCopia', function(){ if(!sai()) return; var d = copia(E.dados); d.nome = 'Teste ' + (itens('formula').length + 1); d.obs = ''; E = {tipo: 'formula', dados: d, mudou: true}; desenha(); }); bt('dnxMaisIng', function(){ E.dados.ingredientes.push({nome: ''}); desenha(); var c = el.querySelectorAll('.dnxNome input'); c[c.length - 1].focus(); });
      cada('data-dnx-tiraing', function(b, k){ E.dados.ingredientes.splice(+k, 1); E.mudou = true; desenha(); });
      var s = q('#dnxSalva'); s.onclick = function(){ var id = E.id; salvar(s, function(){ fSel = id || itens('formula').slice(-1)[0].id; }); };
    },
    lei: function(){
      var i = itens('lei')[0]; bt('dnxLei', function(b){ var c = q('#dnxDesc'); if(E && E.mudou){ avisa('Salve o que vocês anotaram antes de atualizar a lista.'); return; } manda(b, {op: 'legislacao', descricao: c ? c.value : ''}, null, '🤖 Lendo o projeto… (até 1 minuto)'); });
      var junta = function(){ var d = copia(i.dados); el.querySelectorAll('[data-dnx-lei]').forEach(function(c){ d.itens[+c.getAttribute('data-dnx-lei')].feito = c.checked; }); el.querySelectorAll('[data-dnx-leiobs]').forEach(function(c){ d.itens[+c.getAttribute('data-dnx-leiobs')].obs = c.value; }); return d; };
      bt('dnxLeiSalva', function(b){ manda(b, {op: 'salvar', tipo: 'lei', id: i.id, v: i.v, dados: junta()}, function(){ E = null; }); });
      if(i) el.querySelectorAll('[data-dnx-lei],[data-dnx-leiobs]').forEach(function(c){ c.oninput = function(){ E = {tipo: 'lei', dados: {}, mudou: true}; }; });
    },
    ficha: function(){ var i = itens('ficha')[0]; bt('dnxFicha', function(){ if(i) edita(i.id); else { E = {tipo: 'ficha', dados: {}, img1: '', img2: '', mudou: false}; desenha(); } }); bt('dnxImprime', function(){ imprime(op.titulo, fichaHtml(i)); }); },
    roteiro: function(){
      bt('dnxPitch', function(b){ if(E.dados.texto.trim() && !confirm('Trocar o texto que está aqui pelo da IA? Só vale para o grupo quando você clicar em Salvar.')) return; var volta = ocupa(b, '🤖 Montando… (até 1 minuto)'), minha = op; avisa(''); chama({op: 'roteiro'}).then(function(r){ if(minha !== op) return; E.dados.texto = r.roteiro; E.mudou = true; desenha(); }).catch(function(e){ volta(); if(minha === op) avisa(e.message); }); });
      bt('dnxImprime', function(){ imprime('Roteiro: ' + op.titulo, '<h2>' + esc(op.titulo) + '</h2><div style="font-size:18px">' + br(E.dados.texto) + '</div>'); });
    },
    galeria: function(){ bt('dnxIguais', function(b){ var volta = ocupa(b, '🤖 Comparando…'), minha = op; avisa(''); chama({op: 'galeria', comparar: true}).then(function(r){ if(minha !== op) return; iguais = r; desenha(); }).catch(function(e){ volta(); if(minha === op) avisa(e.message); }); }); },
    aval: function(d){
      cada('data-dnx-nota', function(b, v){ v = v.split('|'); votos[v[0]].n[+v[1]] = +v[2]; b.parentNode.querySelectorAll('button').forEach(function(x){ x.setAttribute('aria-pressed', String(x === b)); }); }); el.querySelectorAll('[data-dnx-coment]').forEach(function(c){ c.oninput = function(){ votos[c.getAttribute('data-dnx-coment')].c = c.value; }; });
      cada('data-dnx-vota', function(b, g){ var v = votos[g]; for(var i = 0; i < d.criterios.length; i++) if(!v.n[i]){ avisa('Falta a nota de “' + d.criterios[i] + '”.'); return; } manda(b, {op: 'votar', sessao: d.aval.id, para: g, notas: v.n, comentario: v.c}, null, 'Enviando…'); });
    }
  };
  function link(i){ return location.origin + location.pathname.replace(/[^\/]*$/, '') + 'opiniao.html?t=' + i.dados.codigo; }
  function qr(id){
    var i = itens('conceito').filter(function(x){ return x.id === id; })[0], l = q('[data-dnx-lugarqr="' + id + '"]'); if(!i || !l) return; if(l.innerHTML){ l.innerHTML = ''; return; } var u = link(i);
    l.innerHTML = '<div class="dnxQr"><div data-dnx-desenho></div><p>Apontem a câmera do celular</p><div class="dnpBts" style="justify-content:center"><button type="button" class="mini secundario" data-dnx-copialink>🔗 Copiar o link</button></div></div>';
    l.querySelector('[data-dnx-copialink]').onclick = function(){ var b = this; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(function(){ b.textContent = '✓ copiado'; }, function(){ prompt('Copie o link:', u); }); };
    var pinta = function(){ new QRCode(l.querySelector('[data-dnx-desenho]'), {text: u, width: 240, height: 240}); }; if(window.QRCode){ pinta(); return; }
    var s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js'; s.onload = pinta; s.onerror = function(){ avisa('Não deu para desenhar o QR code. Use o botão Copiar o link.'); }; document.head.appendChild(s);
  }
  function estilo(){
    if(document.getElementById('dnxEstilo')) return; var s = document.createElement('style'); s.id = 'dnxEstilo';
    s.textContent = '.dnxFerrs{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px;margin-top:8px}.dnxFerr{background:#fff;color:#12324A;border:1.5px solid #6DB6E3;border-radius:10px;padding:11px 12px;text-align:left;font-weight:normal;font-size:14px}.dnxFerr b{display:block;font-size:15px}.dnxFerr span{color:#3F5D72;font-size:13.5px}' +
      '#dnxTela th{font-family:inherit;font-size:13.5px;letter-spacing:0;text-transform:none;color:#12324A;overflow-wrap:break-word}.dnxCp{display:block;font-weight:bold;font-size:14px;margin-top:10px}.dnxCp .dnpAj{display:block}.dnxDois{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 12px}.dnxImg{display:block;max-width:100%;max-height:260px;border-radius:8px;margin:6px 0}.dnxRola{overflow-x:auto;margin-top:12px}.dnxTab{min-width:100%;width:auto;background:#fff}.dnxTab td,.dnxTab th{min-width:130px;max-width:240px;vertical-align:top}.dnxTab th:first-child{position:sticky;left:0;background:#E8F4FC;min-width:118px}' +
      '.dnxArq{display:inline-block;background:#F5C518;border:2px solid #12324A;border-radius:8px;padding:11px 16px;font-weight:bold;cursor:pointer;position:relative}.dnxArq input{position:absolute;opacity:0;width:1px;height:1px}.dnxArq:focus-within{outline:3px solid #2E8BC0}.dnxOcupado{opacity:.6;cursor:default}.dnxLido{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid #D5E9F5}.dnxLido>span{flex:1;min-width:160px}' +
      '.dnxIng{display:grid;grid-template-columns:2fr 1fr 1fr 1fr 74px;gap:0 8px;align-items:end}.dnxPct{display:flex;gap:6px;align-items:center;justify-content:flex-end;font-size:13px;padding-bottom:9px}.dnxConta{background:#FFF8DC;border-left:4px solid #F5C518;border-radius:6px;padding:10px 12px;margin-top:14px;line-height:1.7}.dnxBarra{height:8px;background:#E3F0F8;border-radius:4px;overflow:hidden;min-width:70px}.dnxBarra i{display:block;height:100%;background:#2E8BC0}' +
      '.dnxQr{text-align:center;padding:14px;background:#fff;border:1.5px dashed #6DB6E3;border-radius:10px;margin-top:10px}.dnxQr [data-dnx-desenho]{display:inline-block}.dnxNota{display:flex;flex-wrap:wrap;gap:6px;justify-content:space-between;align-items:center;margin:8px 0}.dnxNota button{min-width:42px;min-height:40px;padding:4px;background:#fff;color:#12324A;border:1.5px solid #9CC9E3;margin-left:4px}.dnxNota button[aria-pressed=true]{background:#2E8BC0;color:#fff}.dnxFicha h4{margin:14px 0 2px}' +
      '@media(max-width:760px){.dnxIng{grid-template-columns:1fr 1fr 1fr;border-bottom:1px solid #D5E9F5;padding-bottom:6px}.dnxNome{grid-column:1/3}.dnxPct{grid-column:3;grid-row:1}}';
    document.head.appendChild(s);
  }
  if(window.addEventListener) window.addEventListener('beforeunload', function(e){ if(E && E.mudou && el && document.body.contains(el)){ e.preventDefault(); e.returnValue = ''; } });
  return {FERR: FERR, caixa: caixa, ligarCaixa: ligarCaixa, montar: montar, calcular: calcular, pAcaso: pAcaso, num: num};
})();
