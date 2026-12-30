/* Abertura rápida (30/12/2026): o servidor gratuito leva uns 4 s só para responder. A página mostra na hora a última versão que ESTA
   pessoa viu NESTE aparelho, só para leitura, e troca pela nova quando ela chega. Assim ninguém edita dado velho.
   Fica junto da sessão: com "manter conectado", no aparelho; sem, some ao fechar a aba. Outra conta não lê, e sair da conta apaga (index.html). */
(function () {
  'use strict';
  var PRE = 'ip_tela_', DIAS = 7, MAX = 900000;
  function loja() { return localStorage.getItem('ip_token') ? localStorage : sessionStorage; }
  function marca(token) { var h = 5381, s = String(token) + '|' + (sessionStorage.getItem('ip_como_aluno') || ''); for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + s.length; }
  function ler(nome, token) {
    try {
      var l = loja(), g = JSON.parse(l.getItem(PRE + nome) || 'null'); if (!g) return null;
      if (!token || g.m !== marca(token) || !(Date.now() - g.em < DIAS * 86400000)) { l.removeItem(PRE + nome); return null; }
      return g;
    } catch (e) { return null; }
  }
  function guardar(nome, token, d) {
    try { var l = loja(), t = JSON.stringify({ m: marca(token), em: Date.now(), d: d }); if (!token || t.length > MAX) l.removeItem(PRE + nome); else l.setItem(PRE + nome, t); }
    catch (e) { try { loja().removeItem(PRE + nome); } catch (x) { /* sem espaço: abre como antes */ } }
  }
  function hora(ms) { var d = new Date(ms), z = function (n) { return ('0' + n).slice(-2); }; return z(d.getDate()) + '/' + z(d.getMonth() + 1) + ' às ' + z(d.getHours()) + ':' + z(d.getMinutes()); }
  function faixa(corpo, texto) {
    var f = document.getElementById('telaGuardadaFaixa'); if (!texto) { if (f) f.remove(); return; }
    if (!f) { f = document.createElement('div'); f.id = 'telaGuardadaFaixa'; f.setAttribute('role', 'status'); f.style.cssText = 'position:sticky;top:0;z-index:40;background:#fff7dc;color:#5b4500;border:1px solid #ecd58a;border-radius:8px;padding:8px 12px;margin:0 0 10px;font-size:14px'; corpo.parentNode.insertBefore(f, corpo); }
    f.textContent = texto;
  }
  // o = {nome, token, corpo, pedir(), velha(d), nova(d), erro(e)}
  function abrir(o) {
    var g = ler(o.nome, o.token), chegou = false, mostrou = false;
    var mostra = function () {
      if (chegou) return;
      try { o.velha(g.d); mostrou = true; [].forEach.call(o.corpo.children, function (c) { c.setAttribute('inert', ''); }); faixa(o.corpo, '⏳ Atualizando… Por enquanto, esta é a versão de ' + hora(g.em) + ', só para leitura.'); }
      catch (e) { mostrou = false; o.corpo.innerHTML = '<p>Carregando…</p>'; }   // guardado de uma versão antiga da página: espera a nova
    };
    if (g) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mostra); else mostra(); }
    return o.pedir().then(function (d) { chegou = true; faixa(o.corpo, ''); guardar(o.nome, o.token, d); o.nova(d); })
      .catch(function (e) { chegou = true; if (mostrou && document.getElementById('telaGuardadaFaixa')) faixa(o.corpo, '⚠️ Não deu para atualizar (' + e.message + ') Esta é a versão de ' + hora(g.em) + ', só para leitura. Recarregue a página para tentar de novo.'); else { faixa(o.corpo, ''); o.erro(e); } });
  }
  window.TelaGuardada = { abrir: abrir, guardar: guardar, ler: ler };
})();
