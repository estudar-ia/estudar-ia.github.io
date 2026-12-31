/* Apagar a conta (31/12/2026, pedido do Miguel): nenhum botão nas telas. Só quando a pessoa pede no chat (💡 Posso ajudar? ou Tutor)
   aparece o botão embaixo da resposta; ele abre uma janela que explica o que some e pede para digitar APAGAR. O servidor confere a palavra. */
(function () {
  'use strict';
  var LOGIN = 'https://script.google.com/macros/s/AKfycbxthqK2s3ErBbC8yhUoU9BWIwVnJvB3JBkULK6BGmiisybYnjrSQ_dRHDSEmz0gByoQeg/exec';
  function token() { try { return localStorage.getItem('ip_token') || sessionStorage.getItem('ip_token') || ''; } catch (e) { return ''; } }
  function pediu(t) {
    t = String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return /\b(apag|exclu|delet|remov|encerr|cancel)[a-z]*\s+(de vez\s+)?((a|o|minha|meu|essa|esta|esse|este|sua|seu|toda|todo)\s+){0,3}(conta|cadastro)\b(?!\s+d[aeo]s?\s+(uma?\s+)?(alun|turm|professor|coleg|outr))/.test(t);
  }
  function cartao(t) {
    return pediu(t) && token() ? '<div style="margin:6px 0;padding:10px 12px;border:1px solid #e3b6b0;border-radius:10px;background:#fff8f7;font-size:13.5px">Quer mesmo apagar a <b>sua</b> conta? Antes de apagar, eu mostro o que some e peço a confirmação.<br>' +
      '<button type="button" data-apagarconta style="margin-top:8px;padding:8px 12px;border:1px solid #b3261e;border-radius:8px;background:#fff;color:#b3261e;font:inherit;font-weight:bold;cursor:pointer">Apagar a minha conta…</button></div>' : '';
  }
  function abrir() {
    if (document.getElementById('apagarContaJan')) return;
    var f = document.createElement('div'); f.id = 'apagarContaJan'; f.setAttribute('role', 'dialog'); f.setAttribute('aria-modal', 'true'); f.setAttribute('aria-label', 'Apagar a conta');
    f.style.cssText = 'position:fixed;inset:0;z-index:10050;background:rgba(10,20,45,.62);overflow:auto;padding:16px 10px;font-family:Arial,Helvetica,sans-serif';
    var bt = 'padding:10px 14px;border-radius:8px;font:inherit;font-weight:bold;cursor:pointer;';
    f.innerHTML = '<div style="max-width:440px;margin:6vh auto 0;background:#fff;color:#222;border-radius:12px;padding:18px;font-size:15px;line-height:1.45"><b style="font-size:17px;color:#b3261e">Apagar a sua conta?</b>' +
      '<p style="margin:10px 0"><b>Some para sempre:</b> o seu login e todo o histórico do Estudar com IA. Não dá para desfazer.</p><p style="margin:10px 0">As notas e presenças das disciplinas continuam com o professor.</p>' +
      '<label style="display:block">Para confirmar, digite <b>APAGAR</b><input type="text" autocomplete="off" autocapitalize="characters" style="display:block;width:100%;box-sizing:border-box;margin-top:6px;padding:10px;border:1px solid #888;border-radius:8px;font:inherit;font-size:16px"></label>' +
      '<p data-m role="status" style="margin:8px 0 0;color:#b3261e;min-height:1.2em"></p><div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px"><button type="button" data-n style="' + bt + 'border:0;background:#17389C;color:#fff">Não, manter a conta</button>' +
      '<button type="button" data-s disabled style="' + bt + 'border:1px solid #b3261e;background:#fff;color:#b3261e;opacity:.45">Apagar para sempre</button></div></div>';
    document.body.appendChild(f);
    var i = f.querySelector('input'), s = f.querySelector('[data-s]'), n = f.querySelector('[data-n]'), m = f.querySelector('[data-m]');
    var certo = function () { return i.value.trim().toUpperCase() === 'APAGAR'; };
    i.addEventListener('input', function () { s.disabled = !certo(); s.style.opacity = s.disabled ? .45 : 1; });
    n.addEventListener('click', function () { f.remove(); }); n.focus();
    s.addEventListener('click', function () {
      if (!certo()) return; s.disabled = n.disabled = i.disabled = true; m.textContent = 'Apagando…';
      fetch(LOGIN, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ acao: 'apagarConta', dados: { token: token(), confirma: 'APAGAR' } }) })
        .then(function (r) { return r.json(); }).then(function (j) {
          if (!j.ok) throw new Error(j.erro || 'Não deu para apagar agora.');
          try { localStorage.clear(); sessionStorage.clear(); } catch (e) { /* segue */ }
          m.style.color = '#1b5e20'; m.textContent = 'Conta apagada.'; setTimeout(function () { location.href = 'index.html'; }, 1500);
        }).catch(function (e) { s.disabled = n.disabled = i.disabled = false; m.textContent = e.message; });
    });
  }
  document.addEventListener('click', function (ev) { if (ev.target.closest && ev.target.closest('[data-apagarconta]')) abrir(); });
  window.ApagarConta = { pediu: pediu, cartao: cartao };
})();
