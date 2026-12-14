/* 📅 Agenda do professor (14/12/2026): as datas da plataforma num calendário do mês, com a lista do dia ou do mês,
 * a configuração do que aparece (aqui e no Google Agenda) e a assinatura no Google Agenda (endereço secreto .ics).
 * Carregado pelo aulas.html só quando a aba abre. Nomes globais: só window.AgendaProf; classes com o prefixo agd-. */
(function () {
  var C = null, el = null, D = null, mes = null, sel = '', cfgAberta = false, ocupado = false, recado = '', tSalvar = null;
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  function esc(s) { return C.esc(s).replace(/'/g, '&#39;'); }
  function dois(n) { return (n < 10 ? '0' : '') + n; }
  function chaveDia(d) { return d.getFullYear() + '-' + dois(d.getMonth() + 1) + '-' + dois(d.getDate()); }
  function grupo(k) { return (D.grupos.filter(function (g) { return g.chave === k; })[0]) || { chave: k, nome: k, cor: '#6b7280' }; }
  function visiveis() { return D.eventos.filter(function (e) { return D.cfg.aqui[e.grupo] !== false; }); }
  function doDia(k) { return visiveis().filter(function (e) { return chaveDia(new Date(e.ini)) === k; }); }
  function estilo() {
    if (document.getElementById('agdEstilo')) return;
    var s = document.createElement('style'); s.id = 'agdEstilo';
    s.textContent = '.agd-topo{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px}.agd-topo b{font-size:18px;min-width:150px;text-align:center}' +
      '.agd-nav{min-width:40px}.agd-dir{margin-left:auto;display:flex;gap:6px}' +
      '.agd-grade{display:grid;grid-template-columns:repeat(7,1fr);gap:3px}.agd-sem{font-size:12px;color:var(--cinza,#6b7280);text-align:center;text-transform:uppercase;padding:2px 0}' +
      '.agd-dia{min-height:64px;border:1px solid #e5e7eb;border-radius:8px;padding:4px;background:#fff;cursor:pointer;text-align:left;font:inherit;color:inherit;display:flex;flex-direction:column;gap:2px;overflow:hidden}' +
      '.agd-dia:hover{border-color:#94a3b8}.agd-fora{opacity:.45}.agd-hoje .agd-n{background:#17389C;color:#fff;border-radius:10px;padding:0 6px}.agd-sel{outline:2px solid #17389C}' +
      '.agd-n{font-size:13px;font-weight:bold;align-self:flex-start}.agd-mini{font-size:11px;line-height:1.25;border-left:3px solid;padding-left:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.agd-pts{display:none;gap:3px;flex-wrap:wrap}.agd-pt{width:8px;height:8px;border-radius:50%}.agd-mais{font-size:11px;color:var(--cinza,#6b7280)}' +
      '@media (max-width:600px){.agd-dia{min-height:46px}.agd-mini,.agd-mais{display:none}.agd-pts{display:flex}.agd-topo b{min-width:0;font-size:16px}}' +
      '.agd-lista{margin-top:14px}.agd-lista h3{margin:0 0 8px;font-size:16px}.agd-ev{border:1px solid #e5e7eb;border-left:5px solid;border-radius:10px;padding:8px 11px;margin:0 0 8px;background:#fff}' +
      '.agd-q{font-size:13px;color:var(--cinza,#6b7280)}.agd-tp{font-size:12px;margin-left:6px}.agd-tx{font-size:14px;margin-top:2px}.agd-bts{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}' +
      '.agd-cfg{border:1px solid #cbd5e1;border-radius:10px;padding:10px 12px;margin:0 0 12px;background:#f8fafc}.agd-cfg h3{margin:4px 0 8px;font-size:15px}' +
      '.agd-tab{width:100%;border-collapse:collapse;font-size:14px}.agd-tab td,.agd-tab th{padding:5px 4px;border-bottom:1px solid #e5e7eb;text-align:left}.agd-tab th{font-size:12px;color:var(--cinza,#6b7280)}' +
      '.agd-tab{table-layout:fixed}.agd-tab th{white-space:normal}.agd-tab td.agd-c,.agd-tab th.agd-c{text-align:center;width:72px}@media (max-width:600px){.agd-tab td.agd-c,.agd-tab th.agd-c{width:54px}.agd-tab{font-size:13px}}.agd-tab input{width:18px;height:18px}.agd-cor{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px}' +
      '.agd-url{width:100%;font-size:12px;font-family:Consolas,monospace;padding:6px;box-sizing:border-box}.agd-ok{color:#2e7d32;font-size:13px;margin-left:6px}.agd-passos{margin:6px 0;padding-left:20px;font-size:14px}';
    document.head.appendChild(s);
  }
  function quando(e) {
    var d = new Date(e.ini), t = SEM[d.getDay()] + ', ' + dois(d.getDate()) + '/' + dois(d.getMonth() + 1);
    return e.diaTodo ? t : t + ' · ' + dois(d.getHours()) + ':' + dois(d.getMinutes()) + (e.fim ? '–' + dois(new Date(e.fim).getHours()) + ':' + dois(new Date(e.fim).getMinutes()) : '');
  }
  function linkGoogle(e) {
    var f = function (t) { return new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z'); };
    var dd = function (t) { var x = new Date(t); return x.getFullYear() + dois(x.getMonth() + 1) + dois(x.getDate()); };
    var datas = e.diaTodo ? dd(e.ini) + '/' + dd(e.ini + 25 * 3600000) : f(e.ini) + '/' + f(e.fim || e.ini + 3600000);
    var det = [e.texto, e.link ? 'https://estudar-ia.github.io/' + e.link : ''].filter(Boolean).join('\n');
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(e.titulo) + '&dates=' + datas + '&details=' + encodeURIComponent(det);
  }
  function htmlEv(e) {
    var g = grupo(e.grupo);
    return '<div class="agd-ev" style="border-left-color:' + g.cor + '"><div class="agd-q">' + esc(quando(e)) + '<span class="agd-tp" style="color:' + g.cor + '">' + esc(g.nome) + '</span></div>' +
      '<b>' + esc(e.titulo) + '</b>' + (e.texto ? '<div class="agd-tx">' + esc(e.texto) + '</div>' : '') +
      '<div class="agd-bts">' + (e.link ? '<a class="link" href="' + esc(e.link) + '">Abrir</a>' : '') +
      '<a class="link" target="_blank" rel="noopener" href="' + esc(linkGoogle(e)) + '">➕ Google Agenda</a></div></div>';
  }
  function htmlGrade() {
    var ini = new Date(mes.getFullYear(), mes.getMonth(), 1), d = new Date(ini.getTime()); d.setDate(1 - ini.getDay());
    var hoje = chaveDia(new Date()), h = SEM.map(function (s) { return '<div class="agd-sem">' + s + '</div>'; }).join('');
    for (var i = 0; i < 42; i++) {
      var k = chaveDia(d), evs = doDia(k), fora = d.getMonth() !== mes.getMonth();
      if (i === 35 && fora) break;   // 5 semanas bastam
      h += '<button type="button" class="agd-dia' + (fora ? ' agd-fora' : '') + (k === hoje ? ' agd-hoje' : '') + (k === sel ? ' agd-sel' : '') + '" data-agdia="' + k + '" aria-label="' + d.getDate() + ' de ' + MESES[d.getMonth()] + ', ' + evs.length + ' compromisso(s)">' +
        '<span class="agd-n">' + d.getDate() + '</span>' +
        evs.slice(0, 2).map(function (e) { return '<span class="agd-mini" style="border-left-color:' + grupo(e.grupo).cor + '">' + esc(e.titulo) + '</span>'; }).join('') +
        '<span class="agd-pts">' + evs.slice(0, 4).map(function (e) { return '<span class="agd-pt" style="background:' + grupo(e.grupo).cor + '"></span>'; }).join('') + '</span>' +
        (evs.length > 2 ? '<span class="agd-mais">+' + (evs.length - 2) + '</span>' : '') + '</button>';
      d.setDate(d.getDate() + 1);
    }
    return '<div class="agd-grade">' + h + '</div>';
  }
  function htmlLista() {
    var l, tit;
    if (sel) { var p = sel.split('-'); l = doDia(sel); tit = Number(p[2]) + ' de ' + MESES[Number(p[1]) - 1]; }
    else { l = visiveis().filter(function (e) { var x = new Date(e.ini); return x.getFullYear() === mes.getFullYear() && x.getMonth() === mes.getMonth(); }); tit = 'Em ' + MESES[mes.getMonth()]; }
    return '<div class="agd-lista"><h3>' + esc(tit) + (sel ? ' <button type="button" class="link" data-ag="mes" style="font-size:13px">ver o mês todo</button>' : '') + '</h3>' +
      (l.length ? l.map(htmlEv).join('') : '<p class="aviso">Nada marcado' + (sel ? ' neste dia' : ' neste mês') + '.</p>') + '</div>';
  }
  function urlAssinatura() { return C.backend + '?agenda=' + D.segredo; }
  function htmlCfg() {
    var h = '<div class="agd-cfg"><h3>O que aparece</h3><table class="agd-tab"><tr><th>Tipo</th><th class="agd-c">Aqui</th><th class="agd-c">Google Agenda</th></tr>' +
      D.grupos.map(function (g) {
        return '<tr><td><span class="agd-cor" style="background:' + g.cor + '"></span>' + esc(g.nome) + '</td>' +
          '<td class="agd-c"><input type="checkbox" data-agc="aqui|' + g.chave + '"' + (D.cfg.aqui[g.chave] ? ' checked' : '') + ' aria-label="Mostrar aqui: ' + esc(g.nome) + '"></td>' +
          '<td class="agd-c"><input type="checkbox" data-agc="google|' + g.chave + '"' + (D.cfg.google[g.chave] ? ' checked' : '') + ' aria-label="Enviar ao Google Agenda: ' + esc(g.nome) + '"></td></tr>';
      }).join('') + '</table><p class="aviso" style="margin:6px 0 0">Muda na hora; o Google Agenda segue a coluna dele na próxima atualização.' + (recado ? '<span class="agd-ok">' + esc(recado) + '</span>' : '') + '</p>' +
      '<h3 style="margin-top:14px">Sincronizar com o Google Agenda</h3>';
    if (!D.segredo) return h + '<p style="margin:0 0 8px;font-size:14px">As datas marcadas na coluna "No Google Agenda" aparecem sozinhas no seu Google Agenda (celular e computador). Você recebe um endereço só seu e cola uma vez no Google.</p>' +
      '<button type="button" data-ag="ligar"' + (ocupado ? ' disabled' : '') + '>🔗 Ligar a sincronização</button></div>';
    return h + '<input class="agd-url" id="agdUrl" readonly value="' + esc(urlAssinatura()) + '"><div class="agd-bts"><button type="button" class="mini" data-ag="copiar">📋 Copiar o endereço</button></div>' +
      '<ol class="agd-passos"><li>No computador, abra o <a class="link" href="https://calendar.google.com/calendar/u/0/r/settings/addbyurl" target="_blank" rel="noopener">Google Agenda → Adicionar agenda → Do URL</a>.</li>' +
      '<li>Cole o endereço e clique em <b>Adicionar agenda</b>.</li><li>A agenda <b>Aula por IA</b> aparece em "Outras agendas", também no celular. Para receber notificação, escolha nas configurações dessa agenda no Google.</li></ol>' +
      '<p class="aviso" style="margin:4px 0 8px">O Google atualiza sozinho, mas pode levar algumas horas (às vezes um dia). O endereço é só seu: quem tiver ele vê as suas datas. Se ele vazar, troque.</p>' +
      '<div class="agd-bts"><button type="button" class="mini secundario" data-ag="trocar"' + (ocupado ? ' disabled' : '') + '>Trocar o endereço</button><button type="button" class="mini secundario" data-ag="desligar"' + (ocupado ? ' disabled' : '') + '>Desligar a sincronização</button></div></div>';
  }
  function desenhar() {
    if (!el) return;
    if (!D) return;
    el.innerHTML = '<div class="caixa"><div class="agd-topo"><button type="button" class="secundario mini agd-nav" data-ag="ant" aria-label="Mês anterior">◀</button><b>' + MESES[mes.getMonth()].charAt(0).toUpperCase() + MESES[mes.getMonth()].slice(1) + ' de ' + mes.getFullYear() + '</b>' +
      '<button type="button" class="secundario mini agd-nav" data-ag="prox" aria-label="Próximo mês">▶</button><span class="agd-dir"><button type="button" class="secundario mini" data-ag="hoje">Hoje</button>' +
      '<button type="button" class="secundario mini" data-ag="cfg" aria-expanded="' + cfgAberta + '">⚙ Configurar</button></span></div>' +
      (cfgAberta ? htmlCfg() : '') + htmlGrade() + htmlLista() + '</div>';
  }
  function erro(m) { el.innerHTML = '<div class="caixa"><div class="erro">' + C.esc(m) + '</div><button type="button" data-ag="recarregar">Tentar de novo</button></div>'; }
  function carregar() {
    el.innerHTML = '<div class="caixa"><p class="carregando">Juntando as datas…</p></div>';
    C.api('agendaAbrir', {}).then(function (r) { D = r; desenhar(); }).catch(function (e) { erro(e.message); });
  }
  function salvarCfg() {
    clearTimeout(tSalvar); recado = 'Salvando…'; desenhar();
    tSalvar = setTimeout(function () {
      C.api('agendaSalvar', { cfg: D.cfg }).then(function (r) { D.cfg = r.cfg; recado = '✓ Salvo'; desenhar(); })
        .catch(function (e) { recado = ''; desenhar(); window.alert(e.message); });
    }, 500);
  }
  function sync(acao) {
    ocupado = true; desenhar();
    C.api('agendaSync', { acao: acao }).then(function (r) { ocupado = false; D.segredo = r.segredo; desenhar(); })
      .catch(function (e) { ocupado = false; desenhar(); window.alert(e.message); });
  }
  function clique(ev) {
    var c = ev.target.closest ? ev.target.closest('[data-agc]') : null;
    if (c) { var p = c.dataset.agc.split('|'); D.cfg[p[0]][p[1]] = c.checked; salvarCfg(); return; }
    var dia = ev.target.closest ? ev.target.closest('[data-agdia]') : null;
    if (dia) { var k = dia.dataset.agdia; sel = sel === k ? '' : k; var q = k.split('-'); if (Number(q[1]) - 1 !== mes.getMonth()) mes = new Date(Number(q[0]), Number(q[1]) - 1, 1); desenhar(); return; }
    var b = ev.target.closest ? ev.target.closest('[data-ag]') : null; if (!b || b.disabled) return; var a = b.dataset.ag;
    if (a === 'ant' || a === 'prox') { mes = new Date(mes.getFullYear(), mes.getMonth() + (a === 'ant' ? -1 : 1), 1); sel = ''; desenhar(); }
    else if (a === 'hoje') { var h = new Date(); mes = new Date(h.getFullYear(), h.getMonth(), 1); sel = chaveDia(h); desenhar(); }
    else if (a === 'mes') { sel = ''; desenhar(); }
    else if (a === 'cfg') { cfgAberta = !cfgAberta; recado = ''; desenhar(); }
    else if (a === 'recarregar') carregar();
    else if (a === 'ligar') sync('ligar');
    else if (a === 'trocar') { if (window.confirm('Trocar o endereço? O antigo para de funcionar, e você precisa colar o novo no Google Agenda (e apagar a agenda antiga de lá).')) sync('trocar'); }
    else if (a === 'desligar') { if (window.confirm('Desligar a sincronização? O Google Agenda para de receber as datas (a agenda "Aula por IA" fica vazia; apague-a lá).')) sync('desligar'); }
    else if (a === 'copiar') {
      var u = document.getElementById('agdUrl'), ok = function () { b.textContent = '✓ Copiado'; };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u.value).then(ok, function () { u.select(); }); else { u.select(); try { document.execCommand('copy'); ok(); } catch (x) {} }
    }
  }
  window.AgendaProf = {
    abrir: function (caixa, ctx) {
      C = ctx; estilo();
      if (el !== caixa) { el = caixa; caixa.addEventListener('click', clique); }
      if (!mes) { var h = new Date(); mes = new Date(h.getFullYear(), h.getMonth(), 1); }
      carregar();
    }
  };
})();
