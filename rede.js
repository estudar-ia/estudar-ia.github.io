/* Resposta que não é do nosso servidor (30/12/2026). Com o Google sobrecarregado, em vez da resposta vem uma página HTML, e a tela
   mostrava "Unexpected token '<'... is not valid JSON". Aqui vira uma frase que a pessoa entende. Só vale para o nosso servidor.
   E o pedido que ficou sem resposta não é feito duas vezes quando a pessoa toca de novo. */
(function () {
  if (!window.Response || !Response.prototype.json) return;
  // cada toque leva um número; o mesmo pedido, sem resposta há pouco, repete o número, e o servidor devolve o que já fez em vez de fazer de novo
  var perdidos = {}, busca = window.fetch;
  function perdeu(p) { if (p.corpo.length < 200000) perdidos[p.corpo] = { pid: p.pid, em: Date.now() }; }
  function numero() { return (Date.now().toString(36) + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2)).slice(0, 30); }
  window.fetch = function (url, o) {
    var corpo = o && o.body, nosso = typeof corpo === 'string' && corpo.charAt(0) === '{' && NOSSO.test(String(url)), p, ant;
    if (!nosso) return busca.apply(window, arguments);
    ant = perdidos[corpo]; p = { corpo: corpo, pid: ant && Date.now() - ant.em < 540000 ? ant.pid : numero() };
    return busca.call(window, url, Object.assign({}, o, { body: corpo.slice(0, -1) + ',"pid":"' + p.pid + '"}' })).then(function (r) { r._pedido = p; if (!r.ok) perdeu(p); return r; }, function (e) { perdeu(p); throw e; });
  };
  var original = Response.prototype.json, NOSSO = /^https:\/\/script\.google(usercontent)?\.com\/|\/api\/(aval|aulas)$/;
  Response.prototype.json = function () {
    var nosso = NOSSO.test(String(this.url || '')), p = this._pedido;
    return original.apply(this, arguments).then(function (v) {
      if (p) { if (v && /ainda está sendo feito|Já ficou gravado/.test(String(v.erro || ''))) perdeu(p); else delete perdidos[p.corpo]; }
      return v;
    }).catch(function (e) {
      if (!nosso || !(e instanceof SyntaxError)) throw e;
      var x = new Error('O servidor demorou e a resposta não chegou (tempo limite). Espere alguns segundos e tente de novo. Se você estava gravando algo, veja antes se já ficou gravado.');
      x.semResposta = true; if (p) perdeu(p); throw x;
    });
  };
})();
