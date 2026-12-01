/* Aula por IA · avisos no celular
   Recebe os avisos do Firebase mesmo com o app fechado e mostra a notificação.
   Ao tocar na notificação, abre (ou traz para a frente) a página certa. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener('push', function (e) {
  var d = {};
  try { var j = e.data ? e.data.json() : {}; d = j.data || j; } catch (x) { d = { corpo: e.data ? e.data.text() : '' }; }
  var titulo = d.titulo || 'Aula por IA';
  var opcoes = {
    body: d.corpo || '',
    icon: 'icone-192.png',
    badge: 'icone-192.png',
    data: { url: d.url || 'aulas.html' }
  };
  if (d.tag) { opcoes.tag = d.tag; opcoes.renotify = true; }
  // enquete: até 2 opções viram botões no próprio aviso (Android); com mais, um botão "Votar" abre a enquete
  if (d.enq) {
    try {
      var q = JSON.parse(d.enq); opcoes.data.enq = q;
      opcoes.actions = (q.o && q.o.length) ? q.o.map(function (o, i) { return { action: 'v' + i, title: o }; }) : [{ action: 'abrir', title: '🗳 Votar' }];
      opcoes.requireInteraction = true;
    } catch (x) { /* aviso comum */ }
  }
  e.waitUntil(self.registration.showNotification(titulo, opcoes));
});

var BACKEND = 'https://script.google.com/macros/s/AKfycbyK-YXssnq1iBhqVAPMl4BlccH7eI1-0U9EqqOKV7vgK0qJSe9rgo51XZKxK45V2gOj/exec';
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var q = e.notification.data && e.notification.data.enq;
  if (q && /^v\d+$/.test(e.action || '')) {   // votou no botão do aviso: registra sem abrir o app e confirma com outro aviso
    var i = Number(e.action.slice(1));
    e.waitUntil(fetch(BACKEND, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ acao: 'votarEnqueteAviso', dados: { r: q.r, p: q.p, a: q.a, k: q.k, opcao: i } }) })
      .then(function (r) { return r.json(); })
      .then(function (j) { return self.registration.showNotification(j.ok ? '✓ Voto registrado' : 'Não deu para votar', { body: j.ok ? 'Você votou em: ' + ((j.resultado && j.resultado.opcao) || (q.o || [])[i] || '') + '. Toque para ver o resultado.' : (j.erro || 'Abra o app para votar.'), icon: 'icone-192.png', badge: 'icone-192.png', tag: 'voto-' + q.r, data: { url: e.notification.data.url } }); })
      .catch(function () { return self.registration.showNotification('Não deu para votar agora', { body: 'Sem conexão. Toque para abrir a enquete no app.', icon: 'icone-192.png', tag: 'voto-' + q.r, data: { url: e.notification.data.url } }); }));
    return;
  }
  var alvo = new URL((e.notification.data && e.notification.data.url) || 'aulas.html', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (janelas) {
    for (var i = 0; i < janelas.length; i++) {
      // o app já está aberto: traz para a frente e, se o aviso leva para algo específico (ex.: uma enquete), vai até lá
      if (janelas[i].url.split('#')[0].split('?')[0] === alvo.split('?')[0] && 'focus' in janelas[i]) {
        var jan = janelas[i];
        return jan.focus().then(function (c) { c = c || jan; return alvo.indexOf('?') !== -1 && c.navigate ? c.navigate(alvo) : c; }).catch(function () { return self.clients.openWindow(alvo); });
      }
    }
    return self.clients.openWindow(alvo);
  }));
});
