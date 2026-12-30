/* 🧾 Ponte com o programa "Tabela nutricional (RDC 429/IN 75)" do site: lê o arquivo do botão "Salvar preenchimento" e refaz a conta com as
   MESMAS regras do programa (testes/nutricional.test.js compara com resultados tirados do programa original em 20/12/2026).
   Se o cálculo do programa mudar, mudar aqui e gerar os casos de novo. Não usa nada da página. */
var Nutricional = (function(){
  var CH = ['energia', 'carb', 'acucar', 'acucarAd', 'proteina', 'lipidios', 'sat', 'trans', 'fibra', 'sodio', 'mono', 'poli', 'colesterol', 'alcool', 'vitA', 'vitD', 'vitE', 'vitC', 'tiamina', 'riboflavina', 'niacina', 'vitB6', 'folato', 'vitB12', 'calcio', 'cobre', 'ferro', 'fosforo', 'magnesio', 'manganes', 'potassio', 'selenio', 'zinco'];
  // chave, rótulo, unidade, recuo, obrigatório, valor diário de referência, não significativo
  var LINHAS = [['energia', 'Valor energético', 'kcal', 0, 1, 2000, 4], ['carb', 'Carboidratos', 'g', 0, 1, 300, .5], ['acucar', 'Açúcares totais', 'g', 1, 1, null, .5], ['acucarAd', 'Açúcares adicionados', 'g', 2, 1, 50, 0], ['proteina', 'Proteínas', 'g', 0, 1, 50, .5], ['lipidios', 'Gorduras totais', 'g', 0, 1, 65, .5], ['sat', 'Gorduras saturadas', 'g', 1, 1, 20, .1], ['trans', 'Gorduras trans', 'g', 1, 1, 2, .1],
    ['mono', 'Gorduras monoinsaturadas', 'g', 1, 0, 20], ['poli', 'Gorduras poli-insaturadas', 'g', 1, 0, 20], ['colesterol', 'Colesterol', 'mg', 1, 0, 300, 5], ['fibra', 'Fibras alimentares', 'g', 0, 1, 25, .5], ['sodio', 'Sódio', 'mg', 0, 1, 2000, 5], ['vitA', 'Vitamina A', 'µg', 0, 0, 800], ['vitD', 'Vitamina D', 'µg', 0, 0, 15], ['vitE', 'Vitamina E', 'mg', 0, 0, 15], ['vitC', 'Vitamina C', 'mg', 0, 0, 100], ['tiamina', 'Vitamina B1', 'mg', 0, 0, 1.2], ['riboflavina', 'Vitamina B2', 'mg', 0, 0, 1.2], ['niacina', 'Vitamina B3', 'mg', 0, 0, 15], ['vitB6', 'Vitamina B6', 'mg', 0, 0, 1.3], ['folato', 'Vitamina B9', 'µg', 0, 0, 400], ['vitB12', 'Vitamina B12', 'µg', 0, 0, 2.4],
    ['calcio', 'Cálcio', 'mg', 0, 0, 1000], ['cobre', 'Cobre', 'µg', 0, 0, 900], ['ferro', 'Ferro', 'mg', 0, 0, 14], ['fosforo', 'Fósforo', 'mg', 0, 0, 700], ['magnesio', 'Magnésio', 'mg', 0, 0, 420], ['manganes', 'Manganês', 'mg', 0, 0, 3], ['potassio', 'Potássio', 'mg', 0, 0, 3500], ['selenio', 'Selênio', 'µg', 0, 0, 60], ['zinco', 'Zinco', 'mg', 0, 0, 11]];
  var LIM = {solido: {acucarAd: 15, sat: 6, sodio: 600}, liquido: {acucarAd: 7.5, sat: 3, sodio: 300}}, NSIG = {};
  LINHAS.forEach(function(l){ if(l[6] !== undefined) NSIG[l[0]] = l[6]; });
  function zero(){ var o = {}; CH.forEach(function(k){ o[k] = 0; }); return o; }
  function escalar(o, f){ var r = zero(); CH.forEach(function(k){ r[k] = (o[k] || 0) * f; }); return r; }
  function n0(v){ return +v || 0; }
  var DOCE = /\b(mel|acucar(es)?|sacarose|melado|melaco|rapadura|glicose|glucose|frutose|dextrose|maltodextrinas?|xarope|leite condensado|doce de leite|caldo de cana)\b/;
  function simples(s){ return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function arred(v, un, k){ v = +v || 0; if(k === 'energia') return Math.round(v); var a = Math.abs(v); if(a >= 10) return Math.round(v); if(a >= 1 || un === 'g') return +v.toFixed(1); return +v.toFixed(2); }
  // número como sai na tabela, com vírgula
  function txt(v, un, k){ if(!v) return '0'; var s, a = Math.abs(v); if(k === 'energia' || a >= 10) s = String(Math.round(v)); else if(a >= 1) s = v % 1 === 0 ? String(v) : v.toFixed(1); else if(un === 'g') s = v.toFixed(1); else { s = v.toFixed(2); if(/0$/.test(s)) s = v.toFixed(1); } return s.replace('.', ','); }
  function energia(c, fe, e){
    var pol = e.poliois * fe, pdx = e.polidextrose * fe, fbs = Math.max(0, e.fibraSol * fe - pdx), ac = e.acidos * fe, cb = Math.max(0, arred(c.carb, 'g') - pol);
    return Math.round([[cb, 4], [arred(c.proteina, 'g'), 4], [arred(c.lipidios, 'g'), 9], [pol, e.fatorPoliol], [fbs, 2], [pdx, 1], [arred(c.alcool, 'g'), 7], [ac, 3]].reduce(function(s, x){ return x[0] > 0 ? s + x[0] * x[1] : s; }, 0));
  }
  function insignificante(k, a, b){
    var l = NSIG[k]; if(l === undefined) return false; var p = Math.abs(a[k] || 0) <= l && Math.abs(b[k] || 0) <= l;
    if(k === 'carb') return p && a.acucar <= NSIG.acucar && b.acucar <= NSIG.acucar; if(k === 'acucar') return p && a.acucarAd <= .0001; if(k === 'acucarAd') return (a.acucarAd || 0) <= .0001; if(k === 'lipidios') return p && a.sat <= NSIG.sat && a.trans <= NSIG.trans; return p;
  }
  function ler(texto){
    var d; try{ d = typeof texto === 'string' ? JSON.parse(texto) : texto; }catch(e){ throw new Error('Este não é o arquivo do programa. No programa, clique em “Salvar ou continuar depois” e em “Salvar preenchimento”.'); }
    if(!d || !Array.isArray(d.partes) || !d.campos || !Array.isArray(d.alimentos)) throw new Error('Este arquivo não é um preenchimento da Tabela nutricional.');
    var C = d.campos, M = d.marcas || {}, base = {}, fora = [], semAcucar = [], doces = [], usados = []; d.alimentos.forEach(function(a){ if(a && a.nome && a.comp) base[a.nome] = a.comp; });
    var tem = function(c){ return c.acucarNat !== undefined || c.acucarAd !== undefined; };
    var somar = function(ings){
      var t = zero(), massa = 0; (ings || []).forEach(function(g){
        var q = n0(g.qtd), b = base[g.alimento]; if(q <= 0) return; if(!b){ fora.push(String(g.alimento || 'ingrediente sem nome')); return; } usados.push({nome: String(g.alimento), g: q});
        var c = {}, k; for(k in b) c[k] = b[k]; if(g.override) for(k in g.override) c[k] = n0(g.override[k]);
        massa += q; CH.forEach(function(x){ if(x !== 'acucar' && x !== 'acucarAd' && x !== 'carb') t[x] += (c[x] || 0) * q / 100; }); t.carb += (C.oCarb === 'total' ? (c.carbTotal || c.carb || 0) : (c.carb || 0)) * q / 100;
        // mel, açúcar ou xarope sem a marca de açúcar: a tabela sairia com 0 g de açúcar e sem o selo "alto em" (30/12/2026)
        if((!g.acucar || g.acucar === 'nenhum') && DOCE.test(simples(g.alimento)) && !/(sem|zero) acucar|diet/.test(simples(g.alimento)) && doces.indexOf(g.alimento) < 0) doces.push(String(g.alimento));
        if(g.acucar === 'nenhum') return; var acu, nat = null;
        if(g.acucarG !== '' && g.acucarG !== null && g.acucarG !== undefined && !isNaN(+g.acucarG)) acu = +g.acucarG; else if(tem(c)) acu = n0(c.acucarNat) + n0(c.acucarAd); else if(c.acucar > 0) acu = c.acucar; else { acu = 0; if(semAcucar.indexOf(g.alimento) < 0) semAcucar.push(g.alimento); }
        if(g.acucar === 'adicionado' && tem(c) && n0(c.acucarNat) > 0 && n0(c.acucarAd) > 0) nat = acu * n0(c.acucarNat) / (n0(c.acucarNat) + n0(c.acucarAd));
        var v = acu * q / 100; t.acucar += v; if(g.acucar === 'adicionado') t.acucarAd += v - (nat !== null ? nat * q / 100 : 0);
      }); return {t: t, massa: massa};
    };
    var partes = d.partes.map(function(p){ var r = somar(p.ings), rend = n0(p.rend) || 100; return {peso: n0(p.peso), final: r.massa * rend / 100, comp: r.massa ? escalar(r.t, 100 / r.massa * (100 / rend)) : zero()}; });
    if(!usados.length) throw new Error('O arquivo não tem ingredientes com quantidade. Preencham no programa e salvem de novo.');
    var b100 = zero(), peso = partes.reduce(function(s, p){ return s + p.peso; }, 0), porPeso = d.partes.length > 1 && peso > 0, tot = porPeso ? peso : partes.reduce(function(s, p){ return s + p.final; }, 0);
    if(tot > 0) partes.forEach(function(p){ var f = (porPeso ? p.peso : p.final) / tot; CH.forEach(function(k){ b100[k] += p.comp[k] * f; }); });
    var pronto = M.pPronto !== false, individual = !!M.pIndividual, porcao = n0(C.pPorcao), conteudo = n0(C.pConteudo), estado = C.pEstado === 'liquido' ? 'liquido' : 'solido', c100 = b100, cLupa = b100;
    if(!pronto){ var qp = n0(C.prepProduto), rp = n0(C.prepRend) || 100, r = somar(d.preparo), mt = (qp + r.massa) * rp / 100; if(mt > 0 && qp > 0){ var t = zero(); CH.forEach(function(k){ t[k] = b100[k] * qp / 100 + r.t[k]; }); c100 = escalar(t, 100 / mt); cLupa = escalar(b100, qp / mt); } }
    var ref = individual && conteudo > 0 ? conteudo : porcao, cPor = escalar(b100, ref / 100), e = {fibraSol: n0(C.eFibraSol), poliois: n0(C.ePoliois), fatorPoliol: n0(C.ePoliolTipo), acidos: n0(C.eAcidos), polidextrose: n0(C.ePolidextrose)};
    c100 = escalar(c100, 1); c100.energia = energia(c100, 1, e); cPor.energia = energia(cPor, ref / 100, e);
    var op = d.opcionais || [], linhas = LINHAS.filter(function(l){ return l[4] || op.indexOf(l[0]) !== -1; }).map(function(l){ var k = l[0], ns = insignificante(k, c100, cPor), vp = ns ? 0 : arred(cPor[k] || 0, l[2], k); return {k: k, v100: ns ? 0 : arred(c100[k] || 0, l[2], k), vpor: vp, vd: l[5] && !(k === 'trans' && !M.oVdTrans) ? (ns ? 0 : Math.round(vp * 100 / l[5])) : null}; });
    var n = conteudo / porcao, emb = individual || !(porcao > 0 && conteudo > 0) ? '' : Math.abs(n - Math.round(n)) < .01 && n >= 3 ? String(Math.round(n)) : n > 2 ? 'Cerca de ' + Math.round(n) : String(Math.round(n));
    var lim = LIM[estado], lupas = []; if((cLupa.acucarAd || 0) >= lim.acucarAd) lupas.push('AÇÚCAR ADICIONADO'); if((cLupa.sat || 0) >= lim.sat) lupas.push('GORDURA SATURADA'); if((cLupa.sodio || 0) >= lim.sodio) lupas.push('SÓDIO');
    var isento = n0(C.pAnexoXVI) > 0 && lupas.length > 0; if(n0(C.pAnexoXVI) > 0) lupas = [];
    return {nome: String(C.pNome || ''), estado: estado, porcao: ref, un: d.unPorcao === 'ml' ? 'mL' : 'g', medida: String(C.pMedida || ''), porcoesEmb: emb, individual: individual, pronto: pronto, linhas: linhas, lupas: lupas, isento: isento, ings: usados, fora: fora.filter(function(x, i){ return fora.indexOf(x) === i; }), semAcucar: semAcucar, doces: doces, data: String(d.data || '')};
  }
  // formulação do DNP → arquivo que o programa abre em "Carregar preenchimento" (o grupo só escolhe cada alimento na lista)
  function paraPrograma(f){
    var c = {pNome: String(f.nome || '')}; if(f.unidade) c.pConteudo = String(f.unidade);
    return {programa: 'Tabela nutricional', versao: 1, data: new Date().toISOString(), campos: c, marcas: {}, partes: [{nome: '', peso: 100, rend: Math.max(1, 100 - n0(f.perda)), ings: f.ingredientes.filter(function(i){ return n0(i.g) > 0; }).map(function(i){ return {alimento: String(i.nome), qtd: n0(i.g), acucar: 'nenhum', acucarG: '', override: null, sug: null}; })}], preparo: [], opcionais: [], alimentos: []};
  }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); }
  // tabela no modelo vertical da IN 75; estilos na própria tag para sair igual na tela e na impressão
  function html(d){
    var td = 'padding:3px 6px;border:0;border-top:1px solid #000;font-size:14px;color:#000;', L = {}; LINHAS.forEach(function(l){ L[l[0]] = l; }); var u = d.estado === 'liquido' ? 'mL' : 'g';
    return '<div style="background:#fff;color:#000;border:2px solid #000;max-width:420px;padding:6px;font-family:Arial,sans-serif;font-size:14px"><div style="font-weight:bold;font-size:17px;text-align:center;border-bottom:1px solid #000;padding-bottom:3px">INFORMAÇÃO NUTRICIONAL</div>' + (d.porcoesEmb ? '<div style="padding:3px 6px 0">Porções por embalagem: ' + esc(d.porcoesEmb) + '</div>' : '') + '<div style="padding:0 6px 4px">Porção: ' + esc(txt(d.porcao, 'g')) + ' ' + esc(d.un) + (d.medida ? ' (' + esc(d.medida) + ')' : '') + '</div>' +
      '<table style="width:100%;border-collapse:collapse;border-top:5px solid #000;margin:0"><tr><td style="' + td + '"></td><td style="' + td + 'text-align:right;font-weight:bold;white-space:nowrap">100 ' + u + (d.pronto === false ? '**' : '') + '</td><td style="' + td + 'text-align:right;font-weight:bold;white-space:nowrap">' + esc(txt(d.porcao, 'g')) + ' ' + esc(d.un) + '</td><td style="' + td + 'text-align:right;font-weight:bold;white-space:nowrap">%VD*</td></tr>' +
      d.linhas.filter(function(l){ return L[l.k]; }).map(function(l){ var x = L[l.k]; return '<tr><td style="' + td + 'padding-left:' + (6 + x[3] * 14) + 'px">' + x[1] + ' (' + x[2] + ')</td><td style="' + td + 'text-align:right">' + txt(l.v100, x[2], l.k) + '</td><td style="' + td + 'text-align:right">' + txt(l.vpor, x[2], l.k) + '</td><td style="' + td + 'text-align:right">' + (l.vd == null ? '' : l.vd) + '</td></tr>'; }).join('') +
      '</table><div style="border-top:5px solid #000;padding:4px 6px 0;font-size:12px">*Percentual de valores diários fornecidos pela porção.' + (d.pronto === false ? ' **No alimento pronto para o consumo.' : '') + '</div></div>';
  }
  return {ler: ler, paraPrograma: paraPrograma, html: html, txt: txt, LINHAS: LINHAS};
})();
