// Agenda dos laboratórios: um calendário só, clica no horário livre e reserva. Dados: servidor-agenda/Codigo.js
// O MESMO arquivo é usado dentro do Aula por IA (site/laboratorio-agenda.js, cópia idêntica): lá window.AGENDA_CONTA traz a conta logada,
// e então nome e e-mail não são pedidos e a reserva vai pelo servidor da plataforma. Mudou aqui? Copie para lá.
(function () {
  var R = document.getElementById('agendaLab'); if (!R) return;
  var URL_S = window.AGENDA_TESTE || 'https://script.google.com/macros/s/AKfycbwPdlk9097Aq3YOPRv2eI4cIxRHwp77JTdROTpFdw3OVQ2pYq65whhe-q4Dhwc2kqFx/exec';
  var CT = window.AGENDA_CONTA || null, projeto = CT && CT.projeto || '';
  var LAB = R.dataset.lab, INI = 420, FIM = 1320, SEMS = 26;
  var DN = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'], MESL = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'], MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var estreita = matchMedia('(max-width:860px)'), sem = 0, dia = new Date().getDay(), sel = [], seq = 0, rep = false, vezes = 4, erros = {}, tela = 'reserva', vista = 'mes', mes = 0, alvo = null, ocupado = false;
  var dados = { nome: '', email: '', fim: '', prof: '', n: '1' }, partes = {}, pedindo = {};
  try { var g0 = JSON.parse(localStorage.getItem('agendaDados') || '{}');['nome', 'email', 'prof'].forEach(function (k) { if (typeof g0[k] === 'string') dados[k] = g0[k]; }); } catch (e) { /* sem memória */ }

  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }
  function bt(c, x, f) { var b = el('button', c, x); b.type = 'button'; b.onclick = f; return b; }
  function p2(n) { return ('0' + n).slice(-2); }
  function hm(m) { return Math.floor(m / 60) + 'h' + (m % 60 ? p2(m % 60) : ''); }
  function dt(s, d) { var x = new Date(); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - x.getDay() + s * 7 + d); return x; }
  // vista do mês: qual mês é (0 = o atual) e em que semana/dia da agenda cai uma data
  function mesI() { var x = new Date(); return new Date(x.getFullYear(), x.getMonth() + mes, 1, 12); }
  function mesDe(x) { var n = new Date(); return Math.max(0, Math.min(6, (x.getFullYear() - n.getFullYear()) * 12 + x.getMonth() - n.getMonth())); }
  function lugar(x) { var n = Math.round((x - dt(0, 0)) / 864e5); return { s: Math.floor(n / 7), d: ((n % 7) + 7) % 7 }; }
  function semanasMes() { var i = mesI(), f = new Date(i.getFullYear(), i.getMonth() + 1, 0, 12), a = lugar(i).s, b = lugar(f).s, l = []; for (; a <= b; a++) l.push(a); return l; }
  function ver(v) { if (v === vista) return; if (v === 'mes') mes = mesDe(dt(sem, dia)); else if (vista === 'mes' && mesDe(dt(sem, dia)) !== mes) { var p = lugar(mesI()); sem = Math.max(0, p.s); dia = p.d; } vista = v; tudo(); }
  function anda(n) { if (vista === 'mes') mes = Math.max(0, Math.min(6, mes + n)); else if (vista === 'dia') { var p = sem * 7 + dia + n; if (p >= 0 && p < (SEMS + 1) * 7) { sem = Math.floor(p / 7); dia = p % 7; } } else sem = Math.max(0, Math.min(SEMS, sem + n)); tudo(); }
  function abreDia(d) { dia = d; if (tela !== 'pronto') tela = 'reserva'; vista = 'dia'; tudo(); }
  function iso(x) { return x.getFullYear() + '-' + p2(x.getMonth() + 1) + '-' + p2(x.getDate()); }
  function extenso(x) { return DN[x.getDay()] + ', ' + x.getDate() + ' de ' + MES[x.getMonth()]; }
  function quando(o) { return iso(dt(o.s, o.d)) + 'T' + p2(Math.floor(o.a / 60)) + ':' + p2(o.a % 60); }
  function minutos(t, d) { return t.slice(0, 10) < d ? 0 : t.slice(0, 10) > d ? 1440 : +t.slice(11, 13) * 60 + +t.slice(14, 16); }

  // a agenda vem em pedaços de 5 semanas
  function parte(s) { return Math.floor(s / 5); }
  function carregar(p, denovo) {
    if (p < -1 || (partes[p] && !denovo) || pedindo[p]) return pedindo[p] || Promise.resolve();
    pedindo[p] = fetch(URL_S + '?lab=' + LAB + '&de=' + iso(dt(p * 5, 0)) + '&n=' + Date.now()).then(function (r) { return r.json(); }).then(function (r) { if (!r.ok) throw new Error(r.erro); partes[p] = r.resultado; aviso(''); })
      .catch(function () { aviso('Não consegui abrir a agenda. Confira a internet e recarregue a página.'); }).then(function () { delete pedindo[p]; tudo(); });
    return pedindo[p];
  }
  function sabe(s) { return !!partes[parte(s)]; }
  function ocup(s, d) {
    var p = partes[parte(s)], k = iso(dt(s, d)); if (!p) return [];
    return p.blocos.filter(function (b) { return b.a.slice(0, 10) <= k && b.b > k + 'T00:00'; }).map(function (b) { return { id: b.id, a: Math.max(INI, minutos(b.a, k)), b: Math.min(FIM, minutos(b.b, k)), t: b.t, f: b.f, aula: b.aula, meu: b.meu, rep: b.rep, dia: k }; }).filter(function (b) { return b.b > b.a; });
  }
  function notas(s, d) { var p = partes[parte(s)], k = iso(dt(s, d)); return p ? p.notas.filter(function (n) { return n.d === k; }).map(function (n) { return n.t; }) : []; }
  function corte(s, d) { var x = iso(dt(s, d)), n = new Date(), h = iso(n); return x < h ? FIM : x > h ? INI : Math.max(INI, Math.min(FIM, Math.ceil((n.getHours() * 60 + n.getMinutes()) / 30) * 30)); }
  function choque(o, s) {
    s = s === undefined ? o.s : s; if (o.a < corte(s, o.d)) return 'já passou';
    var c = ocup(s, o.d).filter(function (b) { return o.a < b.b && o.b > b.a; })[0]; if (c) return 'está ocupado das ' + hm(c.a) + ' às ' + hm(c.b);
    return sel.some(function (q) { return q !== o && q.s === s && q.d === o.d && o.a < q.b && o.b > q.a; }) ? 'repete outra escolha sua' : '';
  }
  function limite(s, d, a, o) { var t = FIM; ocup(s, d).forEach(function (b) { if (b.a >= a) t = Math.min(t, b.a); }); sel.forEach(function (q) { if (q !== o && q.s === s && q.d === d && q.a >= a) t = Math.min(t, q.a); }); return t; }
  function livre(s, d) { var t = 0; for (var m = corte(s, d); m < FIM; m += 30) if (!ocup(s, d).some(function (b) { return m < b.b && m + 30 > b.a; })) t += 30; return Math.floor(t / 60); }
  function novo(s, d, a, b) { if (!sabe(s) || sel.length >= 12) return null; var o = { id: ++seq, s: s, d: d, a: a, b: Math.min(b || a + 120, limite(s, d, a)) }; if (o.b - o.a < 30 || choque(o)) return null; tela = 'reserva'; sel.push(o); return o; }

  // esqueleto
  var topo = el('div', 'ag-topo'), titulo = el('strong'), erroG = el('p', 'ag-aviso'), telaD = el('div', 'ag-tela'), esq = el('section'), fita = el('div', 'ag-fita'), G = el('div', 'ag-grade'), leg = el('div', 'ag-leg'), barra = el('div', 'ag-barra'), barraT = el('span'), P = el('aside', 'ag-painel');
  erroG.setAttribute('aria-live', 'polite'); esq.setAttribute('aria-label', 'Horários'); fita.setAttribute('role', 'group'); fita.setAttribute('aria-label', 'Dia');
  var ant = bt('', '‹', function () { anda(-1); }), prox = bt('', '›', function () { anda(1); });
  var bMes = bt('ag-v', 'Mês', function () { ver('mes'); }), bSem = bt('ag-v', 'Semana', function () { ver('semana'); }), bDia = bt('ag-v', 'Dia', function () { ver('dia'); }), vistas = el('span', 'ag-vistas');[bMes, bSem, bDia].forEach(function (b) { vistas.appendChild(b); });
  [titulo, bt('', 'Hoje', function () { sem = 0; mes = 0; dia = new Date().getDay(); tudo(); }), vistas, ant, prox].forEach(function (x) { topo.appendChild(x); });
  [['#fff;border:1px solid #b9c8dc', 'Livre'], ['#d5e3f7', 'Aula'], ['#e3e7ec', 'Reservado'], ['#1b7a43', 'Sua escolha']].forEach(function (x) { var s = el('span'), i = el('i'); i.style.cssText = 'background:' + x[0]; s.appendChild(i); s.appendChild(document.createTextNode(x[1])); leg.appendChild(s); });
  barra.appendChild(barraT); barra.appendChild(bt('', 'Continuar', irPainel));
  [topo, fita, G, leg, barra].forEach(function (x) { esq.appendChild(x); }); telaD.appendChild(esq); telaD.appendChild(P); R.textContent = ''; R.appendChild(erroG); R.appendChild(telaD);
  function aviso(t) { erroG.textContent = t; }
  function irPainel() { P.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  function pos(e, o) { e.style.top = 'calc(var(--h) * ' + (o.a - INI) / 60 + ')'; e.style.height = 'calc(var(--h) * ' + (o.b - o.a) / 60 + ' - 2px)'; }

  function rotulos() {
    var r = { mes: ['Mês anterior', 'Próximo mês'], semana: ['Semana anterior', 'Próxima semana'], dia: ['Dia anterior', 'Próximo dia'] }[vista]; ant.setAttribute('aria-label', r[0]); prox.setAttribute('aria-label', r[1]); bMes.setAttribute('aria-pressed', vista === 'mes'); bSem.setAttribute('aria-pressed', vista === 'semana'); bDia.setAttribute('aria-pressed', vista === 'dia'); fita.style.display = vista === 'dia' ? '' : 'none';
    var t = sel.reduce(function (t, o) { return t + o.b - o.a; }, 0); barra.className = 'ag-barra' + (sel.length && tela === 'reserva' ? ' on' : ''); barraT.textContent = sel.length + (sel.length === 1 ? ' horário' : ' horários') + ' (' + hm(t) + ')';
  }
  function gradeMes() {
    var i = mesI(), hj = iso(new Date()), ss = semanasMes(), pronto = ss.every(sabe), curto = estreita.matches, cabe = curto ? 3 : 4;
    G.textContent = ''; G.className = 'ag-mes' + (pronto ? '' : ' espera'); titulo.textContent = pronto || erroG.textContent ? MESL[i.getMonth()] + ' de ' + i.getFullYear() : 'Abrindo a agenda…';
    for (var k = 0; k < 7; k++) G.appendChild(el('div', 'ag-sem', DN[k]));
    ss.forEach(function (s) { for (var d = 0; d < 7; d++) (function (d) {
      var x = dt(s, d), k = iso(x), pode = k >= hj && s <= SEMS, fora = x.getMonth() !== i.getMonth(), c = pode ? bt('', undefined, function () { sem = s; dia = d; vista = curto ? 'dia' : 'semana'; if (tela !== 'reserva') tela = 'reserva'; tudo(); }) : el('div');
      c.className = 'ag-cel' + (fora ? ' fora' : '') + (k < hj ? ' foi' : '') + (k === hj ? ' hoje' : ''); c.dataset.k = k; c.appendChild(el('b', '', x.getDate())); notas(s, d).forEach(function (n) { c.appendChild(el('small', '', n)); });
      var l = ocup(s, d).map(function (b) { return { a: b.a, b: b.b, t: b.t, c: b.aula ? ' aula' : '' }; }).concat(sel.filter(function (o) { return o.s === s && o.d === d; }).map(function (o) { return { a: o.a, b: o.b, t: 'Sua escolha', c: ' minha' }; })).sort(function (a, b) { return a.a - b.a; }), n = l.length > cabe ? cabe - 1 : l.length;
      l.slice(0, n).forEach(function (b) { var e = el('span', 'ag-ev' + b.c, curto ? hm(b.a) + '–' + hm(b.b) : hm(b.a) + ' ' + b.t); e.title = b.t + ' (' + hm(b.a) + ' às ' + hm(b.b) + ')'; c.appendChild(e); }); if (l.length > n) c.appendChild(el('span', 'ag-mais', '+' + (l.length - n) + (curto ? '' : ' horários')));
      if (pode) c.setAttribute('aria-label', extenso(x) + (notas(s, d).length ? ', ' + notas(s, d).join(', ') : '') + ', ' + (l.length ? l.length + (l.length === 1 ? ' horário ocupado' : ' horários ocupados') : 'livre') + '. Ver os horários'); G.appendChild(c);
    })(d); });
  }
  function grade() {
    rotulos(); if (vista === 'mes') return gradeMes();
    var um = vista === 'dia', ds = um ? [dia] : [0, 1, 2, 3, 4, 5, 6], a = dt(sem, 0), b = dt(sem, 6), hj = iso(new Date());
    G.textContent = ''; G.style.setProperty('--n', ds.length); G.className = 'ag-grade' + (um ? ' um' : '') + (sabe(sem) ? '' : ' espera');
    titulo.textContent = !sabe(sem) && pedindo[parte(sem)] ? 'Abrindo a agenda…' : um ? extenso(dt(sem, dia)) + ' de ' + dt(sem, dia).getFullYear() : a.getDate() + (a.getMonth() !== b.getMonth() ? ' de ' + MES[a.getMonth()] : '') + ' a ' + b.getDate() + ' de ' + MES[b.getMonth()] + ' de ' + b.getFullYear();
    if (!um) { G.appendChild(el('div', 'ag-dia')); ds.forEach(function (d) { var x = dt(sem, d), c = bt('ag-dia' + (iso(x) === hj ? ' hoje' : ''), DN[x.getDay()], function () { abreDia(d); }); c.setAttribute('aria-label', 'Ver só ' + extenso(x) + (notas(sem, d).length ? ', ' + notas(sem, d).join(', ') : '')); c.appendChild(el('b', '', x.getDate())); notas(sem, d).forEach(function (n) { c.appendChild(el('small', '', n)); }); G.appendChild(c); }); }
    else if (notas(sem, dia).length) { G.appendChild(el('div', 'ag-dia')); var c0 = el('div', 'ag-dia'); notas(sem, dia).forEach(function (n) { c0.appendChild(el('small', '', n)); }); G.appendChild(c0); }
    var h = el('div', 'ag-horas'); h.style.height = 'calc(var(--h) * ' + (FIM - INI) / 60 + ')'; for (var m = INI + 60; m < FIM; m += 60) { var s = el('span', '', hm(m)); s.style.top = 'calc(var(--h) * ' + (m - INI) / 60 + ')'; h.appendChild(s); } G.appendChild(h);
    ds.forEach(function (d) {
      var c = el('div', 'ag-col'), k = corte(sem, d); c.dataset.d = d; if (k > INI) { var z = el('div', 'ag-passou'); z.style.height = 'calc(var(--h) * ' + (k - INI) / 60 + ')'; c.appendChild(z); }
      ocup(sem, d).forEach(function (b) { var pode = b.meu && b.b > corte(sem, d), e = pode ? bt('ag-bl', undefined, function () { alvo = b; tela = 'cancelar'; erros = {}; painel(); if (estreita.matches) irPainel(); }) : el('div', 'ag-bl' + (b.aula ? ' aula' : '')); if (pode && b.aula) e.className += ' aula'; pos(e, b); e.title = b.t + (b.f ? ' — ' + b.f : '') + ' (' + hm(b.a) + ' às ' + hm(b.b) + ')'; e.appendChild(el('b', '', b.t)); if (b.f && b.b - b.a >= 60) e.appendChild(el('span', '', b.f)); c.appendChild(e); });
      sel.filter(function (o) { return o.s === sem && o.d === d; }).forEach(function (o) { var e = el('div', 'ag-bl ag-meu' + (choque(o) ? ' ruim' : '')); e.dataset.id = o.id; pos(e, o); e.appendChild(el('b', '', hm(o.a) + ' às ' + hm(o.b))); e.appendChild(el('div', 'ag-puxa')); c.appendChild(e); });
      if (iso(dt(sem, d)) === hj) { var ag = new Date(), mi = ag.getHours() * 60 + ag.getMinutes(); if (mi > INI && mi < FIM) { var li = el('div', 'ag-agora'); li.style.top = 'calc(var(--h) * ' + (mi - INI) / 60 + ')'; c.appendChild(li); } }
      G.appendChild(c);
    });
    fita.textContent = ''; for (var i = 0; i < 7; i++) (function (i) { var x = dt(sem, i), l = livre(sem, i), q = bt('', DN[x.getDay()], function () { dia = i; tudo(); }); q.setAttribute('aria-pressed', i === dia); q.setAttribute('aria-label', extenso(x) + (sabe(sem) ? ', ' + (l ? l + ' horas livres' : 'sem vaga') : '')); q.appendChild(el('b', '', x.getDate())); q.appendChild(el('small', l ? '' : 'nao', !sabe(sem) ? '…' : l ? l + 'h' : '—')); fita.appendChild(q); })(i);
  }
  function opc(s, de, ate, v, f) { for (var m = de; m <= ate; m += 30) { var o = el('option', '', f + hm(m)); o.value = m; if (m === v) o.selected = true; s.appendChild(o); } }
  function campo(k, r, tipo, ex, ac) {
    var l = el('label', 'ag-c', r), i = el('input'), e = el('span', 'ag-erro', erros[k] || ''); i.type = tipo || 'text'; i.id = 'ag_' + k; i.value = dados[k]; i.maxLength = 120; if (ac) i.autocomplete = ac; if (ex) i.placeholder = ex; if (tipo === 'number') { i.min = 1; i.max = 60; i.inputMode = 'numeric'; }
    e.id = 'agE_' + k; e.setAttribute('aria-live', 'polite'); i.setAttribute('aria-describedby', e.id); i.oninput = function () { dados[k] = i.value; delete erros[k]; e.textContent = ''; }; l.appendChild(i); l.appendChild(e); return l;
  }
  function painel() {
    P.textContent = '';
    if (tela === 'pronto') return pronto(); if (tela === 'cancelar') return telaCancelar();
    P.appendChild(el('h2', '', sel.length ? 'Sua reserva' : vista === 'mes' ? 'Escolha um dia' : 'Escolha um horário'));
    if (!sel.length) {
      P.appendChild(el('p', '', vista === 'mes' ? (estreita.matches ? 'Toque' : 'Clique') + ' no dia para ver os horários livres e reservar.' : estreita.matches ? 'Toque num espaço livre. Dá para escolher mais de um.' : 'Clique num espaço livre ou arraste para marcar o tempo que precisa. Dá para escolher mais de um.')); P.appendChild(bt('ag-lig', 'Escolher por lista', porLista));
      P.appendChild(el('p', 'ag-nota', 'Para cancelar, ' + (vista === 'mes' ? 'abra o dia e ' : '') + 'clique na sua reserva no calendário.')); return;
    }
    sel.forEach(function (o) {
      var c = el('div', 'ag-esc'), l1 = el('div', 'dd'), l2 = el('div'), sd = el('select'), sa = el('select'), sb = el('select'), x = bt('ag-tira', '✕', function () { sel = sel.filter(function (q) { return q !== o; }); tudo(); }); sd.setAttribute('aria-label', 'Dia'); sa.setAttribute('aria-label', 'Início'); sb.setAttribute('aria-label', 'Fim'); x.setAttribute('aria-label', 'Tirar este horário');
      for (var s = Math.min(sem, o.s); s <= Math.min(SEMS, Math.max(sem, o.s) + 1); s++) for (var d = 0; d < 7; d++) { if (corte(s, d) >= FIM) continue; var q = el('option', '', extenso(dt(s, d))); q.value = s + '|' + d; if (s === o.s && d === o.d) q.selected = true; sd.appendChild(q); }
      opc(sa, INI, FIM - 30, o.a, 'das '); opc(sb, o.a + 30, FIM, o.b, 'às ');
      sd.onchange = function () { var v = sd.value.split('|'); o.s = +v[0]; o.d = +v[1]; sem = o.s; dia = o.d; mes = mesDe(dt(sem, dia)); tudo(); }; sa.onchange = function () { var t = o.b - o.a; o.a = +sa.value; o.b = Math.min(FIM, o.a + t); tudo(); }; sb.onchange = function () { o.b = +sb.value; tudo(); };
      l1.appendChild(sd); l1.appendChild(x); l2.appendChild(sa); l2.appendChild(sb); c.appendChild(l1); c.appendChild(l2); var ch = choque(o); c.appendChild(el('p', 'ag-erro', ch ? 'Este horário ' + ch + '.' : '')); P.appendChild(c);
    });
    if (sel.length < 12) P.appendChild(bt('ag-lig', '+ Outro horário', porLista));
    var r = el('label', 'ag-rep'), ck = el('input'); ck.type = 'checkbox'; ck.checked = rep; ck.onchange = function () { rep = ck.checked; painel(); }; r.appendChild(ck); r.appendChild(el('span', '', 'Repetir toda semana')); P.appendChild(r);
    if (rep) {
      var sv = el('select'); sv.setAttribute('aria-label', 'Por quantas semanas'); [2, 3, 4, 5, 6, 7, 8].forEach(function (n) { var o = el('option', '', 'por ' + n + ' semanas'); o.value = n; if (n === vezes) o.selected = true; sv.appendChild(o); }); sv.onchange = function () { vezes = +sv.value; painel(); }; r.appendChild(sv);
      var fora = [], tot = 0, falta = {}; sel.forEach(function (o) { for (var w = 0; w < vezes; w++) { if (!sabe(o.s + w)) falta[parte(o.s + w)] = 1; if (choque(o, o.s + w)) { var y = dt(o.s + w, o.d); fora.push(y.getDate() + '/' + (y.getMonth() + 1)); } else tot++; } }); falta = Object.keys(falta); falta.forEach(function (k) { if (!erroG.textContent) carregar(+k); });
      P.appendChild(el('p', 'ag-nota', falta.length ? 'Conferindo as próximas semanas…' : tot + ' reservas no total.' + (fora.length ? ' Ficam de fora os dias já ocupados: ' + fora.join(', ') + '.' : ' Todas as semanas estão livres.')));
    }
    if (CT) contaP(); else { P.appendChild(campo('nome', 'Seu nome', 'text', '', 'name')); P.appendChild(campo('email', 'Seu e-mail', 'email', '', 'email')); } P.appendChild(campo('fim', 'O que vai fazer', 'text', 'Ex.: ' + (LAB === 'vegetal' ? 'geleia de goiaba' : 'análise de pH em carne'))); var q = el('div', 'ag-par'); q.appendChild(campo('prof', 'Professor responsável')); q.appendChild(campo('n', 'Pessoas', 'number')); P.appendChild(q);
    var mel = el('input', 'ag-mel'); mel.id = 'ag_site2'; mel.tabIndex = -1; mel.autocomplete = 'off'; mel.setAttribute('aria-hidden', 'true'); P.appendChild(mel);
    var b = bt('ag-ok', ocupado ? 'Reservando…' : 'Reservar', enviar); b.disabled = ocupado; P.appendChild(b); var eg = el('p', 'ag-erro', erros.geral || ''); eg.setAttribute('aria-live', 'polite'); P.appendChild(eg);
    var n = el('p', 'ag-nota', 'Você recebe o convite no e-mail e na sua agenda Google. O nome e a atividade aparecem no calendário; o e-mail, não.'); n.style.marginTop = '10px'; P.appendChild(n);
  }
  // com conta: quem reserva e, se quiser, para qual projeto
  function contaP() {
    P.appendChild(el('p', 'ag-nota', CT.nome ? 'Reservando como ' + CT.nome + '.' : 'A reserva sai no nome da sua conta.')); if (!CT.projetos.length) return;
    var l = el('label', 'ag-c', 'É para um projeto?'), s = el('select', 'ag-proj'); s.id = 'ag_projeto'; [{ id: '', titulo: 'Não, é outra atividade' }].concat(CT.projetos).forEach(function (p) { var o = el('option', '', p.titulo); o.value = p.id; if (p.id === projeto) o.selected = true; s.appendChild(o); });
    s.onchange = function () { projeto = s.value; painel(); }; l.appendChild(s); P.appendChild(l); if (projeto) P.appendChild(el('p', 'ag-nota', 'Aparece no projeto e na agenda de toda a equipe.'));
  }
  function mandar(o) { o.lab = LAB; if (CT) return CT.mandar(o); return fetch(URL_S, { method: 'POST', body: JSON.stringify(o) }).then(function (r) { return r.json(); }).then(function (r) { if (!r.ok) throw { aviso: r.erro }; return r.resultado; }); }
  var FALHA = 'A internet falhou no meio do caminho. Veja no calendário se a mudança entrou antes de tentar de novo.';
  function atualizar() { partes = {}; tudo(); }
  var feito = null;
  function enviar() {
    if (ocupado) return; erros = {}; if (!CT && !dados.nome.trim()) erros.nome = 'Escreva o seu nome.'; if (!CT && !/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(dados.email.trim())) erros.email = 'Confira o seu e-mail.'; if (!dados.fim.trim()) erros.fim = 'Diga em poucas palavras.'; if (!dados.prof.trim()) erros.prof = 'Escreva o nome.'; if (!(+dados.n >= 1 && +dados.n <= 60)) erros.n = 'De 1 a 60.'; if (sel.some(function (o) { return choque(o); })) erros.geral = 'Ajuste o horário marcado em vermelho.';
    var mel = document.getElementById('ag_site2').value, k = ['nome', 'email', 'fim', 'prof', 'n'].filter(function (k) { return erros[k]; })[0]; if (k || erros.geral) { painel(); if (k) document.getElementById('ag_' + k).focus(); return; }
    ocupado = true; painel();
    mandar({ acao: 'reservar', nome: dados.nome, email: dados.email, fim: dados.fim, prof: dados.prof, n: +dados.n, vezes: rep ? vezes : 1, projeto: projeto, site2: mel, base: location.href.split(/[?#]/)[0].replace(/[^/]*$/, ''), horarios: sel.map(function (o) { return { a: quando(o), b: quando({ s: o.s, d: o.d, a: o.b }) }; }) }).then(function (r) {
      try { localStorage.setItem('agendaDados', JSON.stringify({ nome: dados.nome, email: dados.email, prof: dados.prof })); } catch (e) { /* sem memória */ }
      feito = { t: 'Reserva confirmada', l: sel.map(function (o) { return extenso(dt(o.s, o.d)) + ', das ' + hm(o.a) + ' às ' + hm(o.b) + (rep ? ', por ' + vezes + ' semanas' : ''); }), p: (r.fora.length ? 'Ficaram de fora, por já estarem ocupados: ' + r.fora.map(function (f) { return +f.slice(8, 10) + '/' + +f.slice(5, 7); }).join(', ') + '. ' : '') + 'O convite foi para ' + (CT ? CT.email || 'o e-mail da sua conta' : dados.email.trim()) + '. Para cancelar, clique na sua reserva no calendário.' };
      sel = []; rep = false; tela = 'pronto'; dados.fim = ''; if (CT) CT.mudou();
    }).catch(function (e) { erros.geral = e && e.aviso || FALHA; }).then(function () { ocupado = false; tudo(); if (tela === 'pronto') irPainel(); return atualizar(); });
  }
  function pronto() { P.appendChild(el('h2', '', feito.t)); feito.l.forEach(function (x) { P.appendChild(el('div', 'ag-esc', x)); }); P.appendChild(el('p', '', feito.p)); P.appendChild(bt('ag-ok', 'Fazer outra reserva', function () { tela = 'reserva'; tudo(); })); }
  function telaCancelar() {
    P.appendChild(el('h2', '', 'Reserva de ' + alvo.t)); P.appendChild(el('p', '', extenso(new Date(alvo.dia + 'T12:00')) + ', das ' + hm(alvo.a) + ' às ' + hm(alvo.b) + (alvo.f ? '. ' + alvo.f : '') + '.')); 
    if (CT && !CT.meus[alvo.id]) { P.appendChild(el('p', 'ag-nota', CT.nome ? 'Esta reserva não está na sua conta: só quem reservou pode cancelar. Usou outro e-mail? Cancele pela página do laboratório no site do curso.' : 'Conferindo as suas reservas…')); P.appendChild(bt('ag-lig', 'Voltar', function () { tela = 'reserva'; tudo(); })); return; }
    P.appendChild(el('p', 'ag-nota', CT ? 'É a sua reserva. Para mudar o horário, cancele e marque outro.' : 'É sua? Para cancelar, confirme o e-mail usado na reserva. Para mudar o horário, cancele e marque outro.')); if (!CT) P.appendChild(campo('email', 'E-mail da reserva', 'email', '', 'email'));
    var erC = el('p', 'ag-erro'); erC.setAttribute('aria-live', 'polite');
    var todas = null; if (alvo.rep) { var r = el('label', 'ag-rep'); todas = el('input'); todas.type = 'checkbox'; r.appendChild(todas); r.appendChild(el('span', '', 'Cancelar todas as semanas')); P.appendChild(r); }
    var b = bt('ag-ok tirar', 'Cancelar esta reserva', function () {
      erC.textContent = ''; if (!CT && !dados.email.trim()) { erC.textContent = 'Escreva o e-mail usado na reserva.'; return; }
      b.disabled = true; b.textContent = 'Cancelando…'; mandar({ acao: 'cancelar', id: alvo.id, email: dados.email, todas: !!(todas && todas.checked) }).then(function () { feito = { t: 'Reserva cancelada', l: [], p: 'O horário voltou a ficar livre.' }; tela = 'pronto'; if (CT) CT.mudou(); tudo(); return atualizar(); }).catch(function (e) { b.disabled = false; b.textContent = 'Cancelar esta reserva'; erC.textContent = e && e.aviso || FALHA; });
    }); P.appendChild(b); P.appendChild(erC); P.appendChild(bt('ag-lig', 'Voltar', function () { tela = 'reserva'; tudo(); }));
  }
  function porLista() { if (vista === 'mes') ver(estreita.matches ? 'dia' : 'semana'); for (var s = sem; s <= Math.min(SEMS, sem + 4); s++) for (var d = (s === sem && vista === 'dia' ? dia : 0); d < 7; d++) for (var a = corte(s, d); a <= FIM - 60; a += 30) { var o = novo(s, d, a); if (o && o.b - o.a >= 60) { sem = s; dia = d; tudo(); return; } if (o) sel.pop(); } }
  function tudo() { grade(); painel(); if (!erroG.textContent) (vista === 'mes' ? semanasMes() : [sem]).forEach(function (s) { if (!sabe(s)) carregar(parte(s)); }); }

  // mouse: clica (2 h) ou arrasta; toque: toca (2 h) e puxa a borda de baixo
  var arr = null, tipo = 'mouse';
  function alt() { return estreita.matches ? 52 : 44; }
  function min(e, c) { return INI + (e.clientY - c.getBoundingClientRect().top) / alt() * 60; }
  G.addEventListener('pointerdown', function (e) {
    tipo = e.pointerType; var c = e.target.closest('.ag-col'); if (!c || ocupado || (tipo === 'mouse' && e.button)) return; var m = e.target.closest('.ag-meu');
    if (m) { var o = sel.filter(function (q) { return q.id === +m.dataset.id; })[0]; if (e.target.className === 'ag-puxa') arr = { o: o, modo: 'fim' }; else if (tipo === 'mouse') arr = { o: o, modo: 'move', dy: min(e, c) - o.a }; else return; e.preventDefault(); return; }
    if (tipo !== 'mouse' || e.target !== c) return; var a = Math.floor(min(e, c) / 30) * 30, n = novo(sem, +c.dataset.d, a, a + 30); if (!n) return; arr = { o: n, modo: 'fim', nasceu: true, y: e.clientY }; e.preventDefault(); grade();
  });
  addEventListener('pointermove', function (e) {
    if (!arr) return; var o = arr.o, c = G.querySelector('.ag-col[data-d="' + o.d + '"]'); if (!c || (arr.nasceu && !arr.mexeu && Math.abs(e.clientY - arr.y) < 6)) return; arr.mexeu = true;
    if (arr.modo === 'fim') o.b = Math.max(o.a + 30, Math.min(limite(o.s, o.d, o.a, o), Math.round(min(e, c) / 30) * 30));
    else { var t = o.b - o.a, x = document.elementFromPoint(e.clientX, e.clientY), k = x && x.closest('.ag-col'), q = { a: o.a, b: o.b, d: o.d }; if (k) o.d = +k.dataset.d; o.a = Math.max(INI, Math.min(FIM - t, Math.round((min(e, c) - arr.dy) / 30) * 30)); o.b = o.a + t; if (choque(o)) { o.a = q.a; o.b = q.b; o.d = q.d; } }
    grade();
  });
  function solta() { if (!arr) return; if (arr.nasceu && !arr.mexeu) arr.o.b = Math.min(arr.o.a + 120, limite(arr.o.s, arr.o.d, arr.o.a, arr.o)); arr = null; tudo(); }
  addEventListener('pointerup', solta); addEventListener('pointercancel', solta);
  G.addEventListener('click', function (e) { if (tipo === 'mouse' || ocupado || !e.target.classList.contains('ag-col')) return; if (novo(sem, +e.target.dataset.d, Math.floor(min(e, e.target) / 30) * 30)) tudo(); });
  if (CT) { CT.chegou = function () { if (!dados.prof && CT.professor) dados.prof = CT.nome; if (!ocupado && !P.contains(document.activeElement)) painel(); }; CT.recarregar = atualizar; }
  estreita.addEventListener('change', tudo); tudo();
})();
