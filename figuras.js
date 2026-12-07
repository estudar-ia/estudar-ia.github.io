/* figuras.js — figuras (gráfico calculado, tabela, diagrama) das questões do ESTUDO (07/12/2026).
   O miolo é uma CÓPIA do desenhador do provas.html (de nFig até svgFluxo), para o provas.html ficar intocado.
   Tudo fica dentro desta função: o único nome global é window.FigEstudo. Para atualizar a cópia, rode de novo o montador. */
(function(){
var esc = function(s){ return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); };
function nFig(v, p){ if(v === '' || v == null) return p; var n = Number(String(v).replace(',', '.')); return isFinite(n) ? n : p; }
function fmtBR(v, d){
  if(!isFinite(v)) return '?';
  if(d === undefined){ var a = Math.abs(v); d = a === 0 || a >= 10 ? 0 : a >= 1 ? 1 : a >= 0.1 ? 2 : 3; }
  var t = (Math.round(v * Math.pow(10, d)) / Math.pow(10, d)).toFixed(d);
  if(/^-0(\.0+)?$/.test(t)) t = t.slice(1);
  return t.replace('.', ',');
}
// mesmas contas do servidor (CodigoAulas.gs → MODELOS_CURVA)
var MODELOS_CURVA = {
  henderson: {p:['pKa','ionizada'], f:function(x,a){ var ha = 100 / (1 + Math.pow(10, x - a.pKa)); return a.ionizada ? 100 - ha : ha; }},
  gab: {p:['Xm','C','K'], f:function(x,a){ var k = a.K * x, d = (1 - k) * (1 - k + a.C * k); return d > 0 ? a.Xm * a.C * k / d : NaN; }},
  bet: {p:['Xm','C'], f:function(x,a){ var d = (1 - x) * (1 + (a.C - 1) * x); return d > 0 ? a.Xm * a.C * x / d : NaN; }},
  gordon_taylor: {p:['Tg_solido','k','Tg_agua'], f:function(x,a){ var w2 = x / 100, w1 = 1 - w2, d = w1 + a.k * w2; return d ? (w1 * a.Tg_solido + a.k * w2 * a.Tg_agua) / d : NaN; }},
  primeira_ordem: {p:['C0','k'], f:function(x,a){ return a.C0 * Math.exp(-a.k * x); }},
  ordem_zero: {p:['C0','k'], f:function(x,a){ return Math.max(0, a.C0 - a.k * x); }},
  arrhenius: {p:['k_ref','T_ref','Ea'], f:function(x,a){ return a.k_ref * Math.exp(-a.Ea / 8.314e-3 * (1 / (x + 273.15) - 1 / (a.T_ref + 273.15))); }},
  michaelis: {p:['Vmax','Km'], f:function(x,a){ return a.Km + x > 0 ? a.Vmax * x / (a.Km + x) : NaN; }},
  sino: {p:['altura','centro','largura','base'], f:function(x,a){ return a.base + a.altura * Math.exp(-Math.pow((x - a.centro) / (a.largura || 1), 2) / 2); }},
  sigmoide: {p:['minimo','maximo','centro','inclinacao'], f:function(x,a){ return a.minimo + (a.maximo - a.minimo) / (1 + Math.exp(-a.inclinacao * (x - a.centro))); }},
  limiar: {p:['inicio','coef','expoente'], f:function(x,a){ return x <= a.inicio ? 0 : a.coef * Math.pow(x - a.inicio, a.expoente); }},
  linear: {p:['a','b'], f:function(x,a){ return a.a + a.b * x; }},
  exponencial: {p:['a','b'], f:function(x,a){ return a.a * Math.exp(a.b * x); }}
};
var OPCIONAIS_CURVA = {ionizada:0, Tg_agua:-135, base:0, expoente:1, inclinacao:1};
function interpoladorFig(pts){
  var n = pts.length, xs = pts.map(function(p){ return p[0]; }), ys = pts.map(function(p){ return p[1]; });
  if(n < 2) return function(){ return NaN; };
  var d = [], m = [], i;
  for(i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / ((xs[i + 1] - xs[i]) || 1e-9));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for(i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for(i = 0; i < n - 1; i++){
    if(d[i] === 0){ m[i] = 0; m[i + 1] = 0; continue; }
    var a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if(s > 9){ var t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  return function(x){
    if(x < xs[0] || x > xs[n - 1]) return NaN;
    var k = 0; while(k < n - 2 && x > xs[k + 1]) k++;
    var h = xs[k + 1] - xs[k] || 1e-9, t = (x - xs[k]) / h, t2 = t * t, t3 = t2 * t;
    return (2*t3 - 3*t2 + 1) * ys[k] + (t3 - 2*t2 + t) * h * m[k] + (-2*t3 + 3*t2) * ys[k + 1] + (t3 - t2) * h * m[k + 1];
  };
}
function funcaoDaSerieFig(s){
  if(s.modelo === 'pontos') return interpoladorFig(s.pontos);
  var md = MODELOS_CURVA[s.modelo]; if(!md) return null;
  var a = {}, ok = true;
  md.p.forEach(function(k){ var v = nFig(s.parametros[k], OPCIONAIS_CURVA[k]); if(v === undefined || !isFinite(v)) ok = false; a[k] = v; });
  return ok ? function(x){ return md.f(x, a); } : null;
}
// Pontos de uma curva em qualquer formato que a IA costuma usar: [[x,y]], [{x,y}], [{aw:..,v:..}], ["0,1; 20"],
// {"x":[…],"y":[…]}, "pontos":"(0.1, 20) (0.2, 35)" ou x/y soltos na série
function lerPontosFig(s){
  var b = s.pontos != null ? s.pontos : s.dados != null ? s.dados : s.valores != null ? s.valores : null;
  var prm = s.parametros && typeof s.parametros === 'object' && !Array.isArray(s.parametros) ? s.parametros : {};
  if(b == null) b = prm.pontos != null ? prm.pontos : prm.dados != null ? prm.dados : prm.valores != null ? prm.valores : null;   // às vezes vem dentro de "parametros"
  if(b == null && Array.isArray(s.x) && Array.isArray(s.y)) b = s.x.map(function(x, k){ return [x, s.y[k]]; });
  if(b && !Array.isArray(b) && typeof b === 'object'){
    if(Array.isArray(b.x) && Array.isArray(b.y)){ var bx = b.x, by = b.y; b = bx.map(function(x, k){ return [x, by[k]]; }); }
    else b = Object.keys(b).map(function(k){ return [k, b[k]]; });
  }
  if(typeof b === 'string'){
    var ns = b.match(/-?\d+(?:\.\d+)?/g) || [], par = [];
    for(var i = 0; i + 1 < ns.length; i += 2) par.push([ns[i], ns[i + 1]]);
    b = par;
  }
  if(!Array.isArray(b)) return [];
  return b.map(function(p){
    if(Array.isArray(p)) return [nFig(p[0], NaN), nFig(p[1], NaN)];
    if(p && typeof p === 'object'){
      if('x' in p || 'y' in p) return [nFig(p.x, NaN), nFig(p.y, NaN)];
      var v = Object.keys(p).map(function(k){ return nFig(p[k], NaN); }).filter(function(n){ return isFinite(n); });
      return [v[0], v[1]];
    }
    if(typeof p === 'string'){ var m = p.match(/-?\d+(?:[.,]\d+)?/g) || []; return [nFig(m[0], NaN), nFig(m[1], NaN)]; }
    return [NaN, NaN];
  }).filter(function(p){ return isFinite(p[0]) && isFinite(p[1]); }).sort(function(a, b){ return a[0] - b[0]; });
}
// mesmas funções no servidor (CodigoAulas.gs): pontos de cada curva e conferência das escalas
function amostrarSeriesFig(o){
  o.series.forEach(function(s){
    s.pts = []; s.marcadores = [];
    if(!s.fn) return;
    var de = Math.max(o.eixo_x.min, isFinite(s.de) ? s.de : (s.modelo === 'pontos' && s.pontos.length ? s.pontos[0][0] : o.eixo_x.min));
    var ate = Math.min(o.eixo_x.max, isFinite(s.ate) ? s.ate : (s.modelo === 'pontos' && s.pontos.length ? s.pontos[s.pontos.length - 1][0] : o.eixo_x.max));
    if(!(ate > de)){ de = o.eixo_x.min; ate = o.eixo_x.max; if(s.modelo === 'pontos' && s.pontos.length){ de = Math.max(de, s.pontos[0][0]); ate = Math.min(ate, s.pontos[s.pontos.length - 1][0]); } }
    if(!(ate > de)) return;
    for(var k = 0; k <= 200; k++){ var x = de + (ate - de) * k / 200, y = s.fn(x); s.pts.push(isFinite(y) ? [x, y] : null); }
    if(s.mostrar_pontos) s.marcadores = s.modelo === 'pontos' ? s.pontos.slice() : [0.1, 0.25, 0.4, 0.55, 0.7, 0.85].map(function(t){ var x = de + (ate - de) * t; return [x, s.fn(x)]; });
  });
}
// Curvas fora dos eixos (a IA às vezes erra a unidade, ex.: valores de 0 a 1 num eixo de 0 a 100): o sistema
// corrige a escala e anota o aviso, que aparece para o professor e vai para a IA na revisão e nos ajustes.
function conferirEscalasFig(o, fmt){
  var temPts = function(s){ return s.pts.some(function(p){ return p; }); };
  // curva com x em % (0 a 100) num eixo de 0 a 1 (ex.: UR × Aw): converte só aquela curva
  o.series.forEach(function(s){
    if(!s.fn || temPts(s) || s.pontos.length < 2) return;
    var mx = Math.max.apply(null, s.pontos.map(function(p){ return p[0]; }));
    if(o.eixo_x.max <= 1.05 && mx > 1.5 && mx <= 100.5){
      s.pontos = s.pontos.map(function(p){ return [p[0] / 100, p[1]]; }); s.fn = funcaoDaSerieFig(s);
      o.avisos.push('A curva "' + s.nome + '" tinha x de 0 a 100 num eixo de 0 a 1; o sistema converteu (÷100).');
    }
  });
  amostrarSeriesFig(o);
  if(o.series.every(function(s){ return !s.fn || (!temPts(s) && s.pontos.length >= 2); })){
    var px = [];
    o.series.forEach(function(s){ s.pontos.forEach(function(p){ px.push(p[0]); }); });
    var mn = Math.min.apply(null, px), mx = Math.max.apply(null, px);
    if(mx > mn){
      o.avisos.push('Os pontos das curvas (x de ' + fmt(mn) + ' a ' + fmt(mx) + ') estavam fora do eixo x (' + fmt(o.eixo_x.min) + ' a ' + fmt(o.eixo_x.max) + '); o sistema ajustou o eixo x.');
      o.eixo_x.min = Math.min(o.eixo_x.min, mn); o.eixo_x.max = Math.max(o.eixo_x.max, mx);
      amostrarSeriesFig(o);
    }
  }
  o.series.forEach(function(s){ if(s.fn && !temPts(s)) o.avisos.push('A curva "' + s.nome + '" não pôde ser desenhada (pontos insuficientes ou fora da faixa do eixo x).'); });
  [[o.eixo_y, false], [o.eixo_y2, true]].forEach(function(par){
    var e = par[0];
    if(!e) return;
    var ys = [];
    o.series.forEach(function(s){ if(s.eixo_direito === par[1]) s.pts.forEach(function(p){ if(p) ys.push(p[1]); }); });
    if(!ys.length) return;
    var dmin = Math.min.apply(null, ys), dmax = Math.max.apply(null, ys), faixa = e.max - e.min;
    if(!(dmax > dmin)) return;
    var dentro = ys.filter(function(y){ return y >= e.min - faixa * 0.02 && y <= e.max + faixa * 0.02; }).length;
    var ocupa = (Math.min(dmax, e.max) - Math.max(dmin, e.min)) / faixa;
    if(dentro < ys.length * 0.5 || ocupa < 0.1){
      var nmin = dmin >= 0 ? 0 : dmin * 1.08, nmax = dmax > 0 ? dmax * 1.08 : dmax + (dmax - dmin) * 0.1;
      o.avisos.push('A escala do eixo y' + (par[1] ? ' da direita' : '') + ' (' + fmt(e.min) + ' a ' + fmt(e.max) + ') não combinava com as curvas (valores de ' + fmt(dmin) + ' a ' + fmt(dmax) + '); o sistema ajustou para ' + fmt(nmin) + ' a ' + fmt(nmax) + '.');
      e.min = nmin; e.max = nmax;
    }
  });
}
// Figura pronta para desenhar (com os pontos calculados); null se não der para usar
function figuraPronta(f){
  if(!f || typeof f !== 'object') return null;
  var tipo = String(f.tipo || '').toLowerCase();
  var o = {tipo: tipo, titulo: String(f.titulo || ''), legenda: String(f.legenda || ''), bruto: f};
  if(tipo === 'tabela'){
    o.cabecalho = (f.cabecalho || []).map(String);
    o.linhas = (f.linhas || []).map(function(l){ return (Array.isArray(l) ? l : (l && l.celulas) || []).map(String); }).filter(function(l){ return l.length; });
    return o.linhas.length ? o : null;
  }
  if(tipo === 'fluxograma'){
    o.etapas = (f.etapas || []).map(function(e){ return typeof e === 'string' ? {texto: e, condicao: ''} : {texto: String(e && e.texto || ''), condicao: String(e && e.condicao || '')}; }).filter(function(e){ return e.texto; }).slice(0, 10);
    if(f.retorno && f.retorno.de){ var de = Math.round(nFig(f.retorno.de, 0)), pa = Math.round(nFig(f.retorno.para, 0)); if(de >= 1 && pa >= 1 && de <= o.etapas.length && pa <= o.etapas.length && de !== pa) o.retorno = {de: de, para: pa, rotulo: String(f.retorno.rotulo || '')}; }
    return o.etapas.length >= 2 ? o : null;
  }
  if(tipo !== 'grafico') return null;
  var ex = f.eixo_x || {}, ey = f.eixo_y || {}, ey2 = f.eixo_y2 && f.eixo_y2.rotulo ? f.eixo_y2 : null;
  o.eixo_x = {rotulo: String(ex.rotulo || ''), min: nFig(ex.min, NaN), max: nFig(ex.max, NaN)};
  o.eixo_y = {rotulo: String(ey.rotulo || ''), min: nFig(ey.min, NaN), max: nFig(ey.max, NaN)};
  o.eixo_y2 = ey2 ? {rotulo: String(ey2.rotulo || ''), min: nFig(ey2.min, NaN), max: nFig(ey2.max, NaN)} : null;
  o.series = (f.series || []).slice(0, 8).map(function(s){
    var prm = {};
    if(Array.isArray(s.parametros)) s.parametros.forEach(function(p){ if(p && p.nome) prm[p.nome] = nFig(p.valor, NaN); });
    else if(s.parametros && typeof s.parametros === 'object') Object.keys(s.parametros).forEach(function(k){ prm[k] = nFig(s.parametros[k], NaN); });
    var pts = lerPontosFig(s);
    return {nome: String(s.nome || ''), estilo: String(s.estilo || ''), eixo_direito: !!s.eixo_direito && !!o.eixo_y2,
      modelo: String(s.modelo || 'pontos').toLowerCase(), parametros: prm, pontos: pts, de: nFig(s.de, NaN), ate: nFig(s.ate, NaN), mostrar_pontos: !!s.mostrar_pontos};
  });
  if(!o.series.length) return null;
  var xsMin = [], xsMax = [];
  o.series.forEach(function(s){
    s.pontos.forEach(function(p){ xsMin.push(p[0]); xsMax.push(p[0]); });
    if(isFinite(s.de)) xsMin.push(s.de);
    if(isFinite(s.ate)) xsMax.push(s.ate);
    else if(s.modelo === 'gab' || s.modelo === 'bet') xsMax.push(1);
    else if(s.modelo === 'henderson') xsMax.push(14);
  });
  if(!isFinite(o.eixo_x.min)) o.eixo_x.min = xsMin.length ? Math.min(0, Math.min.apply(null, xsMin)) : 0;
  if(!isFinite(o.eixo_x.max)) o.eixo_x.max = xsMax.length ? Math.max.apply(null, xsMax) : 1;
  if(o.eixo_x.max <= o.eixo_x.min) o.eixo_x.max = o.eixo_x.min + 1;
  var estilos = ['cheia', 'tracejada', 'traco_ponto', 'pontilhada'];
  o.avisos = [];
  o.series.forEach(function(s, i){ if(estilos.indexOf(s.estilo) === -1) s.estilo = estilos[i % estilos.length]; s.fn = funcaoDaSerieFig(s); });
  o.series = o.series.filter(function(s){ return s.fn; });
  if(!o.series.length) return null;
  amostrarSeriesFig(o);
  function ajustarY(e, dir){
    if(!e) return;
    var ys = [];
    o.series.forEach(function(s){ if(s.eixo_direito === dir) s.pts.forEach(function(p){ if(p) ys.push(p[1]); }); });
    if(!isFinite(e.min)) e.min = ys.length ? Math.min(0, Math.min.apply(null, ys)) : 0;
    if(!isFinite(e.max)) e.max = ys.length ? Math.max.apply(null, ys) * 1.08 : 1;
    if(e.max <= e.min) e.max = e.min + 1;
  }
  ajustarY(o.eixo_y, false); ajustarY(o.eixo_y2, true);
  conferirEscalasFig(o, fmtBR);
  function serieDe(ref){
    var r = String(ref == null ? '' : ref).toLowerCase().trim();
    var s = o.series.filter(function(x){ return x.nome.toLowerCase().trim() === r; })[0];
    if(!s && /^\d+$/.test(r)) s = o.series[Number(r)] || o.series[Number(r) - 1];
    return s || (o.series.length === 1 ? o.series[0] : null);
  }
  o.marcas = (f.marcas || []).slice(0, 12).map(function(m){
    var s = serieDe(m.serie), x = nFig(m.x, NaN), y = s ? s.fn(x) : nFig(m.y, NaN), rot = String(m.rotulo || '');
    return {x: x, y: y, direito: s ? s.eixo_direito : false, texto: rot.replace(/\{y\}/g, fmtBR(y)).replace(/\{x\}/g, fmtBR(x))};
  }).filter(function(m){ return isFinite(m.x) && isFinite(m.y); });
  o.faixas = (f.faixas || []).map(function(a){ return {de: nFig(a.de, NaN), ate: nFig(a.ate, NaN), rotulo: String(a.rotulo || '')}; }).filter(function(a){ return isFinite(a.de) && isFinite(a.ate); });
  o.linhas_v = (f.linhas_v || []).map(function(a){ return {x: nFig(a.x, NaN), rotulo: String(a.rotulo || '')}; }).filter(function(a){ return isFinite(a.x); });
  o.linhas_h = (f.linhas_h || []).map(function(a){ return {y: nFig(a.y, NaN), rotulo: String(a.rotulo || ''), eixo_direito: !!a.eixo_direito}; }).filter(function(a){ return isFinite(a.y); });
  return o;
}

/* ---- desenho (SVG em preto e branco, como numa prova impressa) ---- */
var TRACO_FIG = {cheia: '', tracejada: '9 5', pontilhada: '2 4', traco_ponto: '10 4 2 4'};
function larguraTxt(t, tam){ return String(t).length * tam * 0.56; }
function passoBonito(amp, n){ var b = amp / n, p = Math.pow(10, Math.floor(Math.log10(b))), r = b / p; return (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * p; }
function marcasEixo(min, max, n){
  var p = passoBonito(max - min, n), l = [], v = Math.ceil(min / p - 1e-9) * p;
  for(; v <= max + p * 1e-6; v += p) l.push(Math.round(v / p) * p);
  return {l: l, d: Math.max(0, -Math.floor(Math.log10(p) + 1e-9))};
}
function svgGrafico(f){
  var W = 680, ml = 74, mr = f.eixo_y2 ? 74 : 26, mt = f.titulo ? 36 : 14, hPlot = 250;
  var nomes = f.series.filter(function(s){ return s.nome; }).map(function(s){ return {t: s.nome, s: s}; })
    .concat(f.faixas.filter(function(a){ return a.rotulo; }).map(function(a){ return {t: a.rotulo, faixa: true}; }));
  // a legenda vai embaixo do gráfico: nunca cobre as curvas
  var linhasLeg = [], atual = [], larg = 0;
  nomes.forEach(function(n){ var w = 40 + larguraTxt(n.t, 12) + 22; if(larg + w > W - 40 && atual.length){ linhasLeg.push(atual); atual = []; larg = 0; } atual.push({n: n, w: w}); larg += w; });
  if(atual.length) linhasLeg.push(atual);
  var y0 = mt + hPlot, H = y0 + 52 + linhasLeg.length * 20 + 6, x0 = ml, x1 = W - mr, y1 = mt;
  var ex = f.eixo_x, ey = f.eixo_y, ey2 = f.eixo_y2;
  function sx(x){ return x0 + (x - ex.min) / (ex.max - ex.min) * (x1 - x0); }
  function sy(y, dir){ var e = dir && ey2 ? ey2 : ey; return y0 - (y - e.min) / (e.max - e.min) * (y0 - y1); }
  var id = 'c' + Math.random().toString(36).slice(2, 8);
  var s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" font-family="Arial, Helvetica, sans-serif">' +
    '<rect width="' + W + '" height="' + H + '" fill="#fff"/><defs><clipPath id="' + id + '"><rect x="' + x0 + '" y="' + y1 + '" width="' + (x1 - x0) + '" height="' + (y0 - y1) + '"/></clipPath></defs>';
  if(f.titulo) s += '<text x="' + (W / 2) + '" y="20" text-anchor="middle" font-size="14">' + esc(f.titulo) + '</text>';
  f.faixas.forEach(function(a){ var xa = sx(Math.max(ex.min, a.de)), xb = sx(Math.min(ex.max, a.ate)); s += '<rect x="' + xa + '" y="' + y1 + '" width="' + Math.max(0, xb - xa) + '" height="' + (y0 - y1) + '" fill="#e4e4e4"/>'; });
  var mx = marcasEixo(ex.min, ex.max, 7), my = marcasEixo(ey.min, ey.max, 6);
  mx.l.forEach(function(v){ s += '<line x1="' + sx(v) + '" y1="' + y1 + '" x2="' + sx(v) + '" y2="' + y0 + '" stroke="#ececec"/><line x1="' + sx(v) + '" y1="' + y0 + '" x2="' + sx(v) + '" y2="' + (y0 + 5) + '" stroke="#000"/><text x="' + sx(v) + '" y="' + (y0 + 19) + '" text-anchor="middle" font-size="12">' + fmtBR(v, mx.d) + '</text>'; });
  my.l.forEach(function(v){ s += '<line x1="' + x0 + '" y1="' + sy(v) + '" x2="' + x1 + '" y2="' + sy(v) + '" stroke="#ececec"/><line x1="' + (x0 - 5) + '" y1="' + sy(v) + '" x2="' + x0 + '" y2="' + sy(v) + '" stroke="#000"/><text x="' + (x0 - 8) + '" y="' + (sy(v) + 4) + '" text-anchor="end" font-size="12">' + fmtBR(v, my.d) + '</text>'; });
  if(ey2){ var m2 = marcasEixo(ey2.min, ey2.max, 6); m2.l.forEach(function(v){ s += '<line x1="' + x1 + '" y1="' + sy(v, true) + '" x2="' + (x1 + 5) + '" y2="' + sy(v, true) + '" stroke="#000"/><text x="' + (x1 + 8) + '" y="' + (sy(v, true) + 4) + '" font-size="12">' + fmtBR(v, m2.d) + '</text>'; }); }
  s += '<line x1="' + x0 + '" y1="' + y0 + '" x2="' + x1 + '" y2="' + y0 + '" stroke="#000" stroke-width="1.3"/><line x1="' + x0 + '" y1="' + y1 + '" x2="' + x0 + '" y2="' + y0 + '" stroke="#000" stroke-width="1.3"/>';
  if(ey2) s += '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x1 + '" y2="' + y0 + '" stroke="#000" stroke-width="1.3"/>';
  s += '<text x="' + ((x0 + x1) / 2) + '" y="' + (y0 + 40) + '" text-anchor="middle" font-size="13.5">' + esc(ex.rotulo) + '</text>';
  s += '<text transform="translate(18,' + ((y0 + y1) / 2) + ') rotate(-90)" text-anchor="middle" font-size="13.5">' + esc(ey.rotulo) + '</text>';
  if(ey2) s += '<text transform="translate(' + (W - 14) + ',' + ((y0 + y1) / 2) + ') rotate(90)" text-anchor="middle" font-size="13.5">' + esc(ey2.rotulo) + '</text>';
  s += '<g clip-path="url(#' + id + ')">';
  f.linhas_v.forEach(function(a){ s += '<line x1="' + sx(a.x) + '" y1="' + y1 + '" x2="' + sx(a.x) + '" y2="' + y0 + '" stroke="#555" stroke-dasharray="5 4"/>'; });
  f.linhas_h.forEach(function(a){ s += '<line x1="' + x0 + '" y1="' + sy(a.y, a.eixo_direito) + '" x2="' + x1 + '" y2="' + sy(a.y, a.eixo_direito) + '" stroke="#555" stroke-dasharray="5 4"/>'; });
  f.series.forEach(function(se){
    var seg = [], todos = [];
    se.pts.forEach(function(p){ if(!p){ if(seg.length) todos.push(seg); seg = []; return; } seg.push(sx(p[0]).toFixed(1) + ',' + sy(Math.max(Math.min(p[1], 1e6), -1e6), se.eixo_direito).toFixed(1)); });
    if(seg.length) todos.push(seg);
    todos.forEach(function(sg){ s += '<polyline fill="none" stroke="#000" stroke-width="2.2" stroke-linejoin="round" points="' + sg.join(' ') + '"' + (TRACO_FIG[se.estilo] ? ' stroke-dasharray="' + TRACO_FIG[se.estilo] + '"' : '') + '/>'; });
    se.marcadores.forEach(function(p){ if(isFinite(p[1])) s += '<circle cx="' + sx(p[0]) + '" cy="' + sy(p[1], se.eixo_direito) + '" r="3.2" fill="#000"/>'; });
  });
  s += '</g>';
  f.linhas_v.forEach(function(a){ if(a.rotulo) s += '<text x="' + (sx(a.x) + 4) + '" y="' + (y1 + 13) + '" font-size="11.5" fill="#333">' + esc(a.rotulo) + '</text>'; });
  f.linhas_h.forEach(function(a){ if(a.rotulo) s += '<text x="' + (x1 - 4) + '" y="' + (sy(a.y, a.eixo_direito) - 4) + '" text-anchor="end" font-size="11.5" fill="#333">' + esc(a.rotulo) + '</text>'; });
  // pontos marcados (o número do rótulo foi calculado aqui)
  var usados = [];
  f.marcas.forEach(function(m){
    var cx = sx(m.x), cy = sy(m.y, m.direito);
    if(cx < x0 - 1 || cx > x1 + 1 || cy < y1 - 1 || cy > y0 + 1) return;
    s += '<circle cx="' + cx + '" cy="' + cy + '" r="4.6" fill="#000"/>';
    if(!m.texto) return;
    var w = larguraTxt(m.texto, 11.5) + 10, h = 18, bx = cx - w / 2, by = cy - 30;
    if(by < y1 + 2) by = cy + 10;
    usados.forEach(function(u){ if(Math.abs(u.x - bx) < w && Math.abs(u.y - by) < h) by = by < cy ? by - h - 2 : by + h + 2; });
    bx = Math.max(x0 + 2, Math.min(x1 - w - 2, bx));
    usados.push({x: bx, y: by});
    s += '<rect x="' + bx + '" y="' + by + '" width="' + w + '" height="' + h + '" rx="3" fill="#fff" stroke="#888"/><text x="' + (bx + w / 2) + '" y="' + (by + 13) + '" text-anchor="middle" font-size="11.5">' + esc(m.texto) + '</text>';
  });
  linhasLeg.forEach(function(lin, li){
    var tot = lin.reduce(function(t, x){ return t + x.w; }, 0), x = (W - tot) / 2, y = y0 + 58 + li * 20;
    lin.forEach(function(it){
      if(it.n.faixa) s += '<rect x="' + x + '" y="' + (y - 9) + '" width="30" height="11" fill="#e4e4e4" stroke="#bbb"/>';
      else s += '<line x1="' + x + '" y1="' + (y - 4) + '" x2="' + (x + 30) + '" y2="' + (y - 4) + '" stroke="#000" stroke-width="2.2"' + (TRACO_FIG[it.n.s.estilo] ? ' stroke-dasharray="' + TRACO_FIG[it.n.s.estilo] + '"' : '') + '/>';
      s += '<text x="' + (x + 38) + '" y="' + y + '" font-size="12">' + esc(it.n.t) + '</text>';
      x += it.w;
    });
  });
  return {svg: s + '</svg>', w: W, h: H};
}
function quebrarTxt(t, n){
  var l = [], a = '';
  String(t).split(/\s+/).forEach(function(p){ if((a + ' ' + p).trim().length > n && a){ l.push(a); a = p; } else a = (a + ' ' + p).trim(); });
  if(a) l.push(a);
  return l;
}
function svgFluxo(f){
  var W = 680, n = f.etapas.length, porLinha = n <= 5 ? n : Math.ceil(n / 2), gap = 34, bw = (W - 20 - gap * (porLinha - 1)) / porLinha, bh = 62;
  var linhas = Math.ceil(n / porLinha), topo = f.titulo ? 70 : 44, passoL = bh + 74;
  var H = topo + (linhas - 1) * passoL + bh + (f.retorno ? 70 : 16);
  var s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" font-family="Arial, Helvetica, sans-serif">' +
    '<rect width="' + W + '" height="' + H + '" fill="#fff"/><defs><marker id="seta" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#000"/></marker></defs>';
  if(f.titulo) s += '<text x="' + (W / 2) + '" y="20" text-anchor="middle" font-size="14">' + esc(f.titulo) + '</text>';
  var cx = [], cy = [], i;
  f.etapas.forEach(function(e, i){
    var x = 10 + (i % porLinha) * (bw + gap), y = topo + Math.floor(i / porLinha) * passoL;
    cx.push(x); cy.push(y);
    s += '<rect x="' + x + '" y="' + y + '" width="' + bw + '" height="' + bh + '" rx="6" fill="#e9e9e9" stroke="#000" stroke-width="1.6"/>';
    var ls = quebrarTxt(e.texto, Math.max(8, Math.floor(bw / 8.2))).slice(0, 3);
    ls.forEach(function(t, k){ s += '<text x="' + (x + bw / 2) + '" y="' + (y + bh / 2 + 5 + (k - (ls.length - 1) / 2) * 16) + '" text-anchor="middle" font-size="13.5">' + esc(t) + '</text>'; });
  });
  for(i = 1; i < n; i++){
    var e = f.etapas[i], cond = e.condicao ? quebrarTxt(e.condicao, 16).slice(0, 2) : [];
    if(Math.floor(i / porLinha) === Math.floor((i - 1) / porLinha)){
      var xa = cx[i - 1] + bw, xb = cx[i], ym = cy[i] + bh / 2;
      s += '<line x1="' + (xa + 2) + '" y1="' + ym + '" x2="' + (xb - 2) + '" y2="' + ym + '" stroke="#000" stroke-width="1.8" marker-end="url(#seta)"/>';
      cond.forEach(function(t, k){ s += '<text x="' + ((xa + xb) / 2) + '" y="' + (cy[i] - 8 - (cond.length - 1 - k) * 13) + '" text-anchor="middle" font-size="11.5" fill="#333">' + esc(t) + '</text>'; });
    } else {
      var xs = cx[i - 1] + bw / 2, ys = cy[i - 1] + bh, xe = cx[i] + bw / 2, ye = cy[i], ymid = ys + 30;
      s += '<path d="M' + xs + ',' + ys + ' V' + ymid + ' H' + xe + ' V' + (ye - 2) + '" fill="none" stroke="#000" stroke-width="1.8" marker-end="url(#seta)"/>';
      cond.forEach(function(t, k){ s += '<text x="' + ((xs + xe) / 2) + '" y="' + (ymid - 6 - (cond.length - 1 - k) * 13) + '" text-anchor="middle" font-size="11.5" fill="#333">' + esc(t) + '</text>'; });
    }
  }
  if(f.retorno){
    var a = f.retorno.de - 1, b = f.retorno.para - 1, ya = cy[a] + bh, yb = cy[b] + bh, base = Math.max(ya, yb) + 46, xa2 = cx[a] + bw / 2, xb2 = cx[b] + bw / 2;
    s += '<path d="M' + xa2 + ',' + ya + ' C' + xa2 + ',' + base + ' ' + xb2 + ',' + base + ' ' + xb2 + ',' + (yb + 2) + '" fill="none" stroke="#000" stroke-width="1.6" stroke-dasharray="6 4" marker-end="url(#seta)"/>';
    if(f.retorno.rotulo) s += '<text x="' + ((xa2 + xb2) / 2) + '" y="' + (base + 2) + '" text-anchor="middle" font-size="12" font-style="italic">' + esc(f.retorno.rotulo) + '</text>';
  }
  return {svg: s + '</svg>', w: W, h: H};
}
// figura pronta para a tela do aluno: tabela em HTML, gráfico/diagrama em SVG; vazio se não der para desenhar
function htmlFigEstudo(f){
  var fp; try { fp = figuraPronta(f); } catch(e){ fp = null; }
  if(!fp) return '';
  var leg = '<div class="figEstLeg">' + esc(fp.legenda || fp.titulo) + '</div>';
  if(fp.tipo === 'tabela') return '<div class="figEst">' + leg + '<div class="figEstRolar"><table class="figEstTab">' + (fp.cabecalho.length ? '<tr>' + fp.cabecalho.map(function(c){ return '<th>' + esc(c) + '</th>'; }).join('') + '</tr>' : '') +
    fp.linhas.map(function(l){ return '<tr>' + l.map(function(c){ return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table></div></div>';
  var d; try { d = fp.tipo === 'grafico' ? svgGrafico(fp) : svgFluxo(fp); } catch(e){ return ''; }
  return '<div class="figEst"><div class="figEstSvg">' + d.svg + '</div><div class="figEstDica">↔ arraste o gráfico para o lado</div>' + leg + '</div>';
}
if(!document.getElementById('figEstCss')) document.head.insertAdjacentHTML('beforeend', '<style id="figEstCss">' +
  '.figEst{margin:10px 0;background:#fff;border:1px solid #d9e1ee;border-radius:10px;padding:8px}' +
  '.figEstSvg{overflow-x:auto}.figEstSvg svg{display:block;width:100%;min-width:480px;height:auto;max-width:620px;margin:0 auto}' +
  '.figEstDica{display:none;font-size:12px;color:#5b6b86;text-align:center}@media (max-width:520px){.figEstDica{display:block}}' +
  '.figEstLeg{font-size:13px;color:#33415c;text-align:center;margin-top:4px}' +
  '.figEstRolar{overflow-x:auto}.figEstTab{border-collapse:collapse;margin:4px auto;font-size:14px}' +
  '.figEstTab th,.figEstTab td{border:1px solid #9aa7bd;padding:3px 9px;text-align:center}.figEstTab th{background:#eef2f9}' + '</style>');
window.FigEstudo = { html: htmlFigEstudo };
})();
