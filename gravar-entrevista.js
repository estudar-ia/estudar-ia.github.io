/* 🎙 Entrevistas gravadas no celular (Pesquisa e DNP). Usa esc() e api() da página e Quadro.colar. Classes e ids começam com etv.
   A gravação vive fora de #corpo (faixa no alto): dá para navegar pelas abas do projeto enquanto grava. O som é guardado no aparelho a cada
   10 segundos (IndexedDB) e só sai de lá depois que o servidor confirma. A IA só ouve e transcreve; não fala nada. */
var EntrevistaCampo = (function(){
  var TRECHO = 300, MODELO = 'empatia';
  var R = null, el = null, op = {}, conta = '', dados = {}, db = null, memoria = {}, enviando = false, travaTela = null, relogio = null, transc = {}, tentou = {}, organizando = {};
  var tela = '', rot = {}, aberto = {}, edita = null, titulo = '', pessoas = 1, msg = '', statusEnvio = '', fila = 0, reenvio = null;
  function id$(i){ return document.getElementById(i); }
  function br(t){ return esc(t).replace(/\n/g, '<br>'); }
  function mmss(s){ s = Math.max(0, Math.floor(s)); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return (h ? h + ':' + ('0' + m).slice(-2) : m) + ':' + ('0' + s % 60).slice(-2); }
  /* ---------- guarda no aparelho ---------- */
  function abre(){
    if(db) return Promise.resolve(db);
    return new Promise(function(ok, ruim){ var r = indexedDB.open('entrevistasAulaPorIA', 1); r.onupgradeneeded = function(){ r.result.createObjectStore('partes', {keyPath: 'k'}); }; r.onsuccess = function(){ db = r.result; ok(db); }; r.onerror = function(){ ruim(r.error); }; });
  }
  function opera(modo, f){ return abre().then(function(b){ return new Promise(function(ok, ruim){ var t = b.transaction('partes', modo), o = f(t.objectStore('partes')); t.oncomplete = function(){ ok(o && o.result); }; t.onerror = t.onabort = function(){ ruim(t.error); }; }); }); }
  function guarda(it){ return opera('readwrite', function(s){ return s.put(it); }).then(function(){ delete memoria[it.k]; }).catch(function(){ memoria[it.k] = it; }); }
  function tira(k){ delete memoria[k]; return opera('readwrite', function(s){ return s.delete(k); }).catch(function(){}); }
  function todos(){ return opera('readonly', function(s){ return s.getAll(); }).catch(function(){ return []; }).then(function(l){ l = (l || []).filter(function(x){ return !memoria[x.k]; }); Object.keys(memoria).forEach(function(k){ l.push(memoria[k]); }); return l.filter(function(x){ return x.conta === conta; }); }); }
  /* ---------- tela acesa ---------- */
  // a trava impede o celular de apagar a tela por inatividade; se ele a solta (economia de bateria, troca de app), pede de novo a cada 5 s
  var pedindo = false, semTrava = false;
  function acende(){
    if(!R || travaTela || pedindo || document.hidden) return; if(!navigator.wakeLock){ semTrava = true; telaAviso(); return; } pedindo = true;
    navigator.wakeLock.request('screen').then(function(l){ pedindo = false; if(!R || travaTela){ l.release(); return; } travaTela = l; semTrava = false; telaAviso(); l.addEventListener('release', function(){ if(travaTela === l) travaTela = null; telaAviso(); setTimeout(acende, 1000); }); })
      .catch(function(){ pedindo = false; semTrava = true; telaAviso(); });
  }
  function telaAviso(){
    var t = id$('etvTela'); if(!t) return;
    t.textContent = travaTela ? '☀️ A tela não vai apagar sozinha. Só não aperte o botão de bloquear.' : semTrava ? '⚠️ Este aparelho não deixou manter a tela acesa. Desligue a economia de bateria ou aumente o tempo de tela nas configurações, e toque na tela de vez em quando.' : '';
    t.className = travaTela ? 'etvPeq' : 'etvSem';
  }
  function apagaTela(){ if(travaTela){ try{ travaTela.release(); }catch(e){} travaTela = null; } }
  /* ---------- gravação ---------- */
  function mime(){ var c = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4']; for(var i = 0; i < c.length; i++) if(MediaRecorder.isTypeSupported(c[i])) return c[i]; return ''; }
  function microfone(){ return navigator.mediaDevices.getUserMedia({audio: {echoCancellation: false, noiseSuppression: true, autoGainControl: true, channelCount: 1}}); }
  function seg(){ return R ? (R.acum + (R.desde ? Date.now() - R.desde : 0)) / 1000 : 0; }
  function novoId(){ var b = new Uint8Array(8); crypto.getRandomValues(b); return 'EN' + [].map.call(b, function(x){ return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function medidor(s){ try{ var X = window.AudioContext || window.webkitAudioContext, c = new X(), a = c.createAnalyser(); a.fftSize = 512; c.createMediaStreamSource(s).connect(a); if(c.state === 'suspended') c.resume().catch(function(){}); return {c: c, a: a, b: new Uint8Array(a.fftSize)}; }catch(e){ return null; } }
  function nivel(){ var m = R && R.med; if(!m) return 0; m.a.getByteTimeDomainData(m.b); var p = 0; for(var i = 0; i < m.b.length; i++) p = Math.max(p, Math.abs(m.b[i] - 128)); return Math.min(100, Math.round(p / 128 * 220)); }
  function ligaMic(s){
    R.stream = s; R.med = medidor(s); R.caiu = false; R.somEm = Date.now(); var f = s.getAudioTracks()[0];
    if(f) f.addEventListener('ended', function(){ if(R && R.stream === s) caiu(); });
  }
  function soltaMic(){ if(R.med) try{ R.med.c.close(); }catch(e){} R.med = null; if(R.stream) R.stream.getTracks().forEach(function(t){ t.stop(); }); }
  function comecar(tit){
    if(R) return; if(window.EXEMPLO){ avisa('No exemplo a gravação fica desligada. No projeto de verdade, ela começa aqui.'); return; }
    if(!window.MediaRecorder || !navigator.mediaDevices){ avisa('Este navegador não grava áudio. Use o Chrome (Android) ou o Safari (iPhone).'); return; }
    var pid = op.projetoId; avisa('Ligando o microfone…');
    microfone().then(function(s){
      if(R){ s.getTracks().forEach(function(t){ t.stop(); }); return; }
      R = {id: novoId(), pid: pid, titulo: tit, pessoas: pessoas, ordem: 0, ultimo: 0, acum: 0, desde: Date.now(), pausado: false, comecou: Date.now()};
      ligaMic(s); grava(); faixa(); acende(); batida(); clearInterval(relogio); relogio = setInterval(tique, 500); tela = ''; titulo = ''; avisa(''); desenha();
    }).catch(function(e){
      avisa(e && e.name === 'NotAllowedError' ? 'O microfone está bloqueado. Toque no cadeado ao lado do endereço, permita o microfone e tente de novo.' : e && e.name === 'NotFoundError' ? 'Nenhum microfone foi encontrado neste aparelho.' : 'Não deu para ligar o microfone: ' + (e && e.message || e)); });
  }
  function grava(){
    var o = {audioBitsPerSecond: 32000}, m = mime(), ini = seg(), partes = [], cur = R; if(m) o.mimeType = m;
    R.ordem++; var it = {k: R.id + '|' + ('0' + R.ordem).slice(-2), conta: conta, pid: R.pid, eid: R.id, titulo: R.titulo, pessoas: R.pessoas, comecou: R.comecou, ordem: R.ordem, inicio: ini, seg: 0, mime: m, pronto: false};
    var r = new MediaRecorder(R.stream, o);
    var junta = function(){ it.mime = r.mimeType || m || 'audio/webm'; it.blob = new Blob(partes, {type: it.mime}); };
    r.ondataavailable = function(e){ if(!e.data || !e.data.size) return; partes.push(e.data); if(r.state === 'inactive') return; it.seg = seg() - ini; junta(); guarda(it); };
    r.onstop = function(){
      it.seg = (r._fim == null ? seg() : r._fim) - ini; junta();
      var vale = it.blob.size && (it.seg >= 3 || it.ordem === 1 && it.seg >= 1); if(vale) cur.ultimo = Math.max(cur.ultimo, it.ordem); it.pronto = true;
      (vale ? guarda(it) : tira(it.k)).then(function(){ if(r._depois) r._depois(); enviar(); });
    };
    r.start(10000); R.rec = r; R.ini = ini;
  }
  function para(r, depois){ if(r.state === 'inactive'){ if(depois) depois(); return; } r._fim = seg(); r._depois = depois; r.stop(); }
  function vira(){ var v = R.rec; grava(); para(v); }
  function caiu(){ if(!R || R.caiu) return; if(R.desde){ R.acum += Date.now() - R.desde; R.desde = 0; } R.caiu = true; R.pausado = true; para(R.rec); faixa(); }
  function pausa(){
    if(!R) return;
    if(!R.pausado){ try{ R.rec.pause(); }catch(e){} R.acum += Date.now() - R.desde; R.desde = 0; R.pausado = true; faixa(); return; }
    if(R.caiu || R.rec.state === 'inactive'){   // ligação, outro app ou tela bloqueada derrubou o microfone: religa e segue num trecho novo
      var cur = R; microfone().then(function(s){ if(R !== cur){ s.getTracks().forEach(function(t){ t.stop(); }); return; } soltaMic(); ligaMic(s); R.desde = Date.now(); R.pausado = false; grava(); acende(); faixa(); }).catch(function(){ var a = id$('etvAviso'); if(a) a.textContent = 'O microfone não voltou. Feche outros apps que usam o microfone e toque em Continuar. O que já foi gravado está guardado.'; });
      return;
    }
    R.rec.resume(); R.desde = Date.now(); R.pausado = false; R.somEm = Date.now(); acende(); faixa();
  }
  function terminar(){
    if(!R || !confirm('Terminar a entrevista? A IA começa a transcrever.')) return;
    if(R.desde){ R.acum += Date.now() - R.desde; R.desde = 0; } var cur = R;
    para(cur.rec, function(){
      soltaMic(); clearInterval(relogio); R = null; apagaTela(); try{ localStorage.removeItem('etv_vivo'); }catch(e){} faixa(); aberto[cur.id] = true;
      if(!cur.ultimo){ avisa('A gravação foi curta demais e não foi guardada.'); desenha(); return; }
      guarda({k: cur.id + '|fim', conta: conta, pid: cur.pid, eid: cur.id, titulo: cur.titulo, fim: true, total: cur.ultimo, pronto: true}).then(function(){ desenha(); enviar(); });
    });
  }
  function batida(){ try{ localStorage.setItem('etv_vivo', R.id + '|' + Date.now()); }catch(e){} }
  var conta10 = 0;
  function tique(){
    if(!R) return; if(++conta10 % 10 === 0){ batida(); acende(); }
    if(!R.caiu && (!R.stream.active || R.rec.state === 'inactive')) { caiu(); return; }
    if(!R.pausado && seg() - R.ini >= TRECHO) vira();
    var n = R.pausado ? 0 : nivel(); if(n > 6 || R.pausado) R.somEm = Date.now();
    var t = id$('etvTempo'), b = id$('etvNivel'), a = id$('etvAviso'); if(t) t.textContent = mmss(seg()); if(b) b.style.width = n + '%';
    if(a && !R.caiu) a.textContent = !R.pausado && R.med && Date.now() - R.somEm > 15000 ? '⚠️ Não estou ouvindo nada. Aproxime o celular de quem fala.' : '';
  }
  function faixa(){
    var f = id$('etvFaixa'); if(!R){ if(f) f.remove(); return; } estilo();
    if(!f){ f = document.createElement('div'); f.id = 'etvFaixa'; f.setAttribute('role', 'region'); f.setAttribute('aria-label', 'Gravação da entrevista'); document.body.insertBefore(f, document.body.firstChild); }
    f.innerHTML = '<div class="etvLinha"><span class="etvPonto' + (R.pausado ? ' etvParado' : '') + '"></span><b id="etvTempo">' + mmss(seg()) + '</b><span class="etvMedida" aria-hidden="true"><i id="etvNivel"></i></span><button type="button" id="etvPausa">' + (R.pausado ? '▶ Continuar' : '⏸ Pausar') + '</button><button type="button" id="etvFim">⏹ Terminar</button></div>' +
      '<div class="etvPeq">' + (R.caiu ? '' : R.pausado ? 'Pausada. ' : 'Gravando. ') + 'Pode abrir as outras abas do projeto; só não feche esta página.</div><div id="etvTela" class="etvPeq"></div><div id="etvAviso" role="alert">' + (R.caiu ? '⚠️ O microfone parou (ligação ou outro app). O que foi gravado está guardado. Toque em Continuar.' : '') + '</div>';
    id$('etvPausa').onclick = pausa; id$('etvFim').onclick = terminar; telaAviso();
  }
  /* ---------- envio e transcrição ---------- */
  function chama(o, pid){ o.projetoId = pid; return api('pesqEntrev', o).then(function(r){ dados[pid] = r; if(/Sem conexão/.test(msg)) msg = ''; return r; }); }
  function b64(b){ return new Promise(function(ok, ruim){ var f = new FileReader(); f.onload = function(){ ok(String(f.result).split(',')[1] || ''); }; f.onerror = ruim; f.readAsDataURL(b); }); }
  function enviar(){
    if(enviando || !conta) return Promise.resolve(); enviando = true; clearTimeout(reenvio);
    var pulou = {}, falhou = null;
    var rodada = function(){
      return todos().then(function(l){
        l = l.filter(function(x){ return x.pronto; }).sort(function(a, b){ return a.k < b.k ? -1 : 1; }); fila = l.filter(function(x){ return !x.fim; }).length; var it = l.filter(function(x){ return !pulou[x.eid]; })[0]; if(!it){ if(falhou) throw falhou; statusEnvio = ''; return; }   // "|fim" vem depois dos números
        statusEnvio = it.fim ? '' : 'Enviando o áudio… não feche a página.'; pinta();
        return (it.fim ? chama({op: 'terminar', entId: it.eid, total: it.total}, it.pid) : b64(it.blob).then(function(d){ return chama({op: 'trecho', entId: it.eid, titulo: it.titulo, pessoas: it.pessoas, comecou: it.comecou, ordem: it.ordem, inicio: it.inicio, seg: it.seg, mime: it.mime, dados: d}, it.pid); }))
          .catch(function(e){ if(/ENTREVISTA_APAGADA/.test(e.message)) return; throw e; })
          .then(function(){ return tira(it.k).then(function(){ desenha(); transcrever(it.pid); }); }, function(e){ if(/Sem conexão/.test(e.message)) throw e; pulou[it.eid] = 1; falhou = e; })   // uma entrevista com problema não segura as outras
          .then(rodada);
      });
    };
    return rodada().catch(function(e){ statusEnvio = '⚠️ ' + (/Sem conexão/.test(e.message) ? 'Sem internet.' : 'O envio falhou: ' + e.message) + ' O áudio está guardado neste aparelho e será enviado sozinho quando der. Não limpe os dados do navegador.'; reenvio = setTimeout(enviar, 45000); })
      .then(function(){ enviando = false; pinta(); });
  }
  // um trecho por vez, na ordem; no fim, a IA organiza sozinha (uma vez)
  function transcrever(pid){
    var d = dados[pid]; if(!d || transc[pid]) return; var alvo = null;
    d.entrevistas.slice().reverse().some(function(e){ return e.trechos.some(function(t){ var k = e.id + '|' + t.ordem; if(t.st === 'feito' || t.st === 'processando' && tentou[k] || (tentou[k] || 0) >= 2 || t.tentativas >= 4 && !tentou['s' + e.id]) return false; alvo = {e: e, t: t, k: k}; return true; }); });
    if(alvo){
      tentou[alvo.k] = (tentou[alvo.k] || 0) + 1; transc[pid] = alvo.k; pinta();
      chama({op: 'transcrever', entId: alvo.e.id, ordem: alvo.t.ordem}, pid).catch(function(e){ avisa(e.message); }).then(function(){ delete transc[pid]; desenha(); transcrever(pid); }); return;
    }
    var pr = d.entrevistas.filter(function(e){ return completa(e) && !e.analise && !organizando[e.id] && e.trechos.some(function(t){ return t.texto; }); })[0];
    if(pr) organizar(pid, pr.id);
  }
  function chegou(e){ return e.total && e.trechos.some(function(t){ return t.ordem >= e.total; }); }
  function completa(e){ return chegou(e) && e.trechos.every(function(t){ return t.st === 'feito'; }); }
  function organizar(pid, id){ organizando[id] = 1; pinta(); return chama({op: 'organizar', entId: id}, pid).then(function(){ organizando[id] = 2; desenha(); transcrever(pid); }).catch(function(e){ organizando[id] = 2; avisa(e.message); desenha(); }); }
  /* ---------- tela ---------- */
  function estilo(){
    if(id$('etvEstilo')) return; var s = document.createElement('style'); s.id = 'etvEstilo';
    s.textContent = '#etvFaixa{position:sticky;top:0;z-index:8000;background:#3B0D0D;color:#fff;border-radius:10px;padding:9px 12px;margin-bottom:12px;font-size:15px;box-shadow:0 3px 10px rgba(0,0,0,.3)}.etvLinha{display:flex;align-items:center;gap:8px}#etvTempo{font-size:19px;font-variant-numeric:tabular-nums}#etvFaixa button{min-height:40px;padding:6px 10px;font-size:14px;background:#fff;color:#3B0D0D;border:0;box-shadow:none;white-space:nowrap}' +
      '.etvPonto{width:13px;height:13px;flex:none;border-radius:50%;background:#FF4D4D;animation:etvPisca 1.2s infinite}.etvParado{background:#C9A9A9;animation:none}@keyframes etvPisca{50%{opacity:.3}}@media(prefers-reduced-motion:reduce){.etvPonto{animation:none}}.etvMedida{flex:1;min-width:20px;height:8px;background:#6B2B2B;border-radius:4px;overflow:hidden}.etvMedida i{display:block;height:100%;width:0;background:#7BE0A0}.etvPeq{font-size:12.5px;margin-top:4px;color:#F1D9D9}#etvAviso,.etvSem{font-size:14px;font-weight:bold;color:#FFD98A}' +
      '.etvAj{font-size:13.5px;color:#4A5C54}.etvBts{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px}.etvGrande{width:100%;font-size:17px;padding:14px}.etvErro{color:#B00020;font-size:14.5px}.etvCampo{width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:9px 10px;border:1.5px solid #B9CDBF;border-radius:8px}' +
      '.etvFala{background:#FFF8DC;border-left:4px solid #F5C518;padding:10px 12px;border-radius:6px;margin:8px 0;font-size:16px}.etvItem{border:1.5px solid #C9D6CE;border-radius:12px;padding:12px;margin-top:10px;overflow-wrap:anywhere}.etvItem>summary{cursor:pointer}.etvPost{display:flex;gap:10px;align-items:center;justify-content:space-between;background:#FFF3A3;border-radius:6px;padding:8px 10px;margin-top:6px;font-size:14.5px}.etvPost button{flex:none}.etvTexto p{margin:0 0 8px}.etvTexto .etvPerg{color:#4A5C54}';
    document.head.appendChild(s);
  }
  function avisa(m){ msg = m || ''; var e = id$('etvMsg'); if(e){ e.textContent = msg; if(msg) e.scrollIntoView({block: 'nearest'}); } }
  function pinta(){ var e = id$('etvEnvio'); if(e) e.textContent = statusEnvio; document.querySelectorAll('[data-etv-sit]').forEach(function(x){ var d = dados[op.projetoId], n = d && d.entrevistas.filter(function(q){ return q.id === x.getAttribute('data-etv-sit'); })[0]; if(n) x.textContent = situacao(n); }); }
  function situacao(e){
    var f = e.trechos.filter(function(t){ return t.st === 'feito'; }).length, n = e.trechos.length;
    if(R && R.id === e.id) return '🔴 gravando agora';
    if(organizando[e.id] === 1) return '🤖 a IA está organizando…';
    if(completa(e)) return e.analise ? '✓ pronta' : '✓ transcrita';
    if(transc[op.projetoId] && transc[op.projetoId].indexOf(e.id) === 0) return '🤖 a IA está ouvindo… (' + f + ' de ' + n + ' partes)';
    return chegou(e) ? 'falta transcrever ' + (n - f) + ' de ' + n + ' partes' : 'o resto do áudio ainda está no celular de ' + e.porNome.split(' ')[0] + ' (abra a Pesquisa nele, com internet)';
  }
  function htmlTexto(t){ return t.split('\n').map(function(l){ var m = /^(Entrevistador|Entrevistado(?: \d)?): ?/.exec(l); return m ? '<p' + (m[1] === 'Entrevistador' ? ' class="etvPerg"' : '') + '><b>' + m[1] + ':</b> ' + esc(l.slice(m[0].length)) + '</p>' : '<p>' + esc(l) + '</p>'; }).join(''); }
  function htmlEntrev(e){
    var dur = e.trechos.reduce(function(s, t){ return s + t.seg; }, 0), a = e.analise, falta = e.trechos.filter(function(t){ return t.st !== 'feito'; }), erro = (falta.filter(function(t){ return t.erro; })[0] || {}).erro, soltos = a ? a.postits.filter(function(p){ return !p.colado; }).length : 0, agora = transc[op.projetoId] && transc[op.projetoId].indexOf(e.id) === 0;
    return '<details class="etvItem" data-etv-item="' + e.id + '"' + (aberto[e.id] ? ' open' : '') + '><summary><b>' + esc(e.titulo) + '</b> <span class="etvAj">· ' + mmss(dur) + ' · ' + (e.pessoas > 1 ? e.pessoas + ' pessoas · ' : '') + esc(e.em) + ' · ' + esc(e.porNome) + '</span><br><span class="etvAj" data-etv-sit="' + e.id + '">' + esc(situacao(e)) + '</span></summary>' +
      (a ? '<p style="margin:10px 0 4px">' + br(a.resumo) + '</p>' + (a.postits.length ? '<b>🗒 Post-its sugeridos</b> <span class="etvAj">Vão para o Mapa de empatia do quadro.</span><p class="etvAj" style="margin:4px 0">⚠️ A IA pode ouvir errado (até perder um “não”). Confiram as frases entre aspas com o áudio antes de colar.</p>' +
        a.postits.map(function(p, i){ return '<div class="etvPost"><span>' + esc(p.texto) + '<br><span class="etvAj">' + esc(p.area) + '</span></span>' + (p.colado ? '<span class="etvAj">✓ no quadro</span>' : '<button type="button" class="mini" data-etv-cola="' + e.id + '|' + i + '">+ colar</button>') + '</div>'; }).join('') +
        '<div class="etvBts">' + (soltos > 1 ? '<button type="button" class="mini" data-etv-cola="' + e.id + '|todos">+ Colar os ' + soltos + '</button>' : '') + '<button type="button" class="mini secundario" data-etv-quadro="1">Abrir o quadro →</button></div>' : '') : '') +
      (erro && !agora ? '<p class="etvErro">' + esc(erro) + '</p>' : '') +
      (falta.length && !agora && !(R && R.id === e.id) ? '<div class="etvBts"><button type="button" class="mini" data-etv-tenta="' + e.id + '">🔁 Transcrever o que falta</button></div>' : '') +
      (e.trechos.some(function(t){ return t.st === 'feito'; }) ? '<details data-etv-item="T' + e.id + '"' + (aberto['T' + e.id] ? ' open' : '') + ' style="margin-top:10px"><summary><b>📄 Ler a transcrição</b></summary><p class="etvAj">A IA pode ouvir errado: confiram com o áudio e corrijam.</p>' + e.trechos.filter(function(t){ return t.st === 'feito'; }).map(function(t){
        var ed = edita && edita.id === e.id && edita.ordem === t.ordem;
        return '<div class="etvAj">A partir de ' + mmss(t.inicio) + (t.corrigido ? ' · corrigida por ' + esc(t.corrigido) : '') + (ed ? '' : ' · <button type="button" class="link" data-etv-corrige="' + e.id + '|' + t.ordem + '">✏️ corrigir</button>') + '</div>' +
          (ed ? '<textarea class="etvCampo" id="etvCor" rows="10" aria-label="Transcrição">' + esc(edita.texto) + '</textarea><div class="etvBts"><button type="button" class="mini" id="etvCorOk">Salvar</button><button type="button" class="mini secundario" id="etvCorNao">Cancelar</button></div>' : '<div class="etvTexto">' + (t.texto ? htmlTexto(t.texto) : '<p class="etvAj">(nenhuma fala nesta parte)</p>') + '</div>'); }).join('') + '</details>' : '') +
      '<div class="etvBts">' + (completa(e) && e.trechos.some(function(t){ return t.texto; }) && organizando[e.id] !== 1 ? '<button type="button" class="link" data-etv-organiza="' + e.id + '">🤖 ' + (a ? 'Refazer o resumo e os post-its' : 'Resumir e sugerir post-its') + '</button>' : '') + (e.podeApagar && !(R && R.id === e.id) ? '<button type="button" class="link" data-etv-apaga="' + e.id + '">🗑 Apagar a entrevista</button>' : '') + '</div></details>';
  }
  function rotSim(){ return pessoas > 1 ? '✓ Todas autorizaram. 🔴 Gravar' : '✓ A pessoa autorizou. 🔴 Gravar'; }
  function desenha(){
    if(!el || !document.body.contains(el)) return;
    var d = dados[op.projetoId], pid = op.projetoId, foco = document.activeElement, fi = foco && el.contains(foco) && foco.id, sel = fi && 'selectionStart' in foco ? [foco.selectionStart, foco.selectionEnd] : null;
    if(!d){ el.innerHTML = '<div class="caixa"><h2>🎙 Entrevistas</h2><p>Carregando…</p><p class="etvErro" id="etvMsg">' + esc(msg) + '</p></div>'; return; }
    var r = d.roteiro || {}, rt = rot[pid], grav = R && R.pid === pid;
    el.innerHTML = '<div class="caixa"><h2>🎙 Entrevistas</h2>' +
      (tela === 'aut' && !R ? '<label for="etvTit"><b>Como chamar esta entrevista?</b></label><input class="etvCampo" id="etvTit" maxlength="80" value="' + esc(titulo) + '" placeholder="Ex.: Entrevista 3, cantina"><p class="etvAj" style="margin-top:4px">Não usem o nome da pessoa.</p>' +
          '<label for="etvPess"><b>Quantas pessoas vão responder?</b></label><select class="etvCampo" id="etvPess" style="margin-bottom:10px">' + [1, 2, 3, 4, 5, 6].map(function(n){ return '<option value="' + n + '"' + (n === pessoas ? ' selected' : '') + '>' + n + (n > 1 ? ' pessoas' : ' pessoa') + '</option>'; }).join('') + '</select>' +
          '<p class="etvAj" id="etvGrupo"' + (pessoas > 1 ? '' : ' hidden') + '>Peçam para falar uma de cada vez. Todas precisam autorizar. A IA separa pela voz e pode trocar quem é quem: confiram na transcrição.</p>' +
          '<p style="margin-bottom:0"><b>Leiam em voz alta antes de gravar:</b></p><div class="etvFala">“Posso gravar a nossa conversa? É para um trabalho da faculdade. Uma inteligência artificial vai transcrever o áudio. Só a nossa equipe e os professores vão ouvir, o seu nome não vai aparecer e você pode parar quando quiser.”</div>' +
          '<p class="etvAj">Entrevistem só maiores de 18 anos.' + (op.dnp ? '' : ' Em IC, TCC e extensão, perguntem antes ao orientador se a pesquisa precisa do Comitê de Ética.') + '</p>' +
          '<div class="etvBts"><button type="button" class="etvGrande" id="etvSim">' + rotSim() + '</button><button type="button" class="link" id="etvNao">Cancelar</button></div>'
        : R ? '<p><b>🔴 ' + (grav ? 'Gravando “' + esc(R.titulo) + '”.' : 'Há uma entrevista sendo gravada em outro projeto.') + '</b> Deixe o celular perto de quem fala.</p>'
        : '<p>O celular grava a conversa; a IA só ouve e transcreve. Depois ela sugere post-its para o quadro.</p><button type="button" class="etvGrande" id="etvNova">🎙 Gravar entrevista</button>') +
      '<p class="etvErro" id="etvMsg" role="alert">' + esc(msg) + '</p><p class="etvAj" id="etvEnvio" role="status">' + esc(statusEnvio) + '</p>' +
      '<details data-etv-item="R' + pid + '"' + (aberto['R' + pid] !== undefined ? (aberto['R' + pid] ? ' open' : '') : grav || rt || !r.texto ? ' open' : '') + '><summary><b>📋 Perguntas da entrevista</b></summary><textarea class="etvCampo" id="etvRot" rows="7" maxlength="3000" aria-label="Perguntas da entrevista" placeholder="Uma pergunta por linha. Ex.: Conte como foi a última vez que você comprou sorvete.">' + esc(rt ? rt.texto : r.texto || '') + '</textarea>' +
        '<div class="etvBts"><button type="button" class="mini" id="etvRotOk"' + (rt ? '' : ' style="display:none"') + '>Salvar perguntas</button><button type="button" class="link" id="etvIA">🤖 Pedir ideias de perguntas à IA</button>' + (r.por ? '<span class="etvAj">' + esc(r.por) + ' · ' + esc(r.em) + '</span>' : '') + '</div></details>' +
      (d.entrevistas.length ? '<h4>Entrevistas gravadas (' + d.entrevistas.length + ')</h4>' + d.entrevistas.map(htmlEntrev).join('') + (d.pasta ? '<p class="etvAj" style="margin-top:10px">Os áudios ficam na <a class="link" href="' + esc(d.pasta) + '" target="_blank" rel="noopener">📁 pasta do projeto</a>.</p>' : '') : '') + '</div>';
    liga(d, pid, r);
    if(fi && id$(fi)){ id$(fi).focus({preventScroll: true}); if(sel) try{ id$(fi).setSelectionRange(sel[0], sel[1]); }catch(e){} }
  }
  function liga(d, pid, r){
    var um = function(i, f){ var b = id$(i); if(b) b.onclick = f; }, cada = function(at, f){ el.querySelectorAll('[' + at + ']').forEach(function(b){ b.onclick = function(){ f(b, b.getAttribute(at)); }; }); };
    var manda = function(b, o, depois){ b.disabled = true; avisa(''); return chama(o, pid).then(function(){ if(depois) depois(); desenha(); }).catch(function(e){ b.disabled = false; avisa(e.message); }); }, qual = function(id){ return d.entrevistas.filter(function(e){ return e.id === id; })[0]; };
    el.querySelectorAll('[data-etv-item]').forEach(function(q){ q.addEventListener('toggle', function(){ aberto[q.getAttribute('data-etv-item')] = q.open; }); });
    um('etvNova', function(){ tela = 'aut'; pessoas = 1; msg = ''; titulo = 'Entrevista ' + (d.entrevistas.length + 1); desenha(); });
    um('etvNao', function(){ tela = ''; desenha(); }); um('etvSim', function(){ comecar((id$('etvTit').value.trim() || titulo || 'Entrevista').slice(0, 80)); });
    var pe = id$('etvPess'); if(pe) pe.onchange = function(){ pessoas = +pe.value; id$('etvGrupo').hidden = pessoas < 2; id$('etvSim').textContent = rotSim(); };
    var ti = id$('etvTit'); if(ti) ti.oninput = function(){ titulo = ti.value; };
    var t = id$('etvRot'); t.oninput = function(){ if(t.value === (r.texto || '')) delete rot[pid]; else rot[pid] = {texto: t.value, antes: rot[pid] ? rot[pid].antes : r.texto || ''}; id$('etvRotOk').style.display = rot[pid] ? '' : 'none'; };
    um('etvRotOk', function(){ var v = rot[pid]; if(v) manda(this, {op: 'roteiro', texto: v.texto, antes: v.antes}, function(){ if(rot[pid] && rot[pid].texto === v.texto) delete rot[pid]; }); });
    um('etvIA', function(){ op.chat('Vamos entrevistar consumidores para este projeto. Sugira 6 perguntas abertas, curtas e simples, uma por linha, que não induzam a resposta. Se já temos perguntas, diga o que melhorar.'); });
    cada('data-etv-quadro', function(){ op.quadro(MODELO); });
    cada('data-etv-tenta', function(b, id){ var e = qual(id); e.trechos.forEach(function(q){ delete tentou[id + '|' + q.ordem]; }); tentou['s' + id] = 1; avisa(''); enviar(); transcrever(pid); desenha(); });
    cada('data-etv-organiza', function(b, id){ avisa(''); organizar(pid, id); b.style.display = 'none'; });
    cada('data-etv-apaga', function(b, id){ if(confirm('Apagar esta entrevista? O áudio e a transcrição somem para toda a equipe. Os post-its já colados no quadro continuam lá.')) manda(b, {op: 'apagar', entId: id}); });
    cada('data-etv-corrige', function(b, v){ v = v.split('|'); var q = qual(v[0]).trechos.filter(function(y){ return y.ordem === +v[1]; })[0]; edita = {id: v[0], ordem: q.ordem, texto: q.texto, antes: q.texto}; desenha(); id$('etvCor').focus(); });
    var c = id$('etvCor'); if(c) c.oninput = function(){ edita.texto = c.value; };
    um('etvCorNao', function(){ edita = null; desenha(); }); um('etvCorOk', function(){ var v = edita; manda(this, {op: 'corrigir', entId: v.id, ordem: v.ordem, texto: v.texto, antes: v.antes}, function(){ edita = null; }); });
    cada('data-etv-cola', function(b, v){
      v = v.split('|'); var l = qual(v[0]).analise.postits.filter(function(p, i){ return !p.colado && (v[1] === 'todos' || i === +v[1]); }); if(!l.length) return;
      el.querySelectorAll('[data-etv-cola]').forEach(function(q){ q.disabled = true; }); b.textContent = 'colando…'; avisa('');
      Quadro.colar(pid, MODELO, l).then(function(){ return chama({op: 'colado', entId: v[0], textos: l.map(function(p){ return p.texto; })}, pid); }).then(desenha, function(e){ desenha(); avisa('Não deu para colar: ' + e.message); });
    });
  }
  function montar(alvo, opcoes){
    var outro = op.projetoId !== opcoes.projetoId; estilo(); el = alvo; op = opcoes; msg = ''; if(outro){ tela = ''; edita = null; } desenha(); var pid = op.projetoId;
    chama({op: 'lista'}, pid).then(function(){ if(op.projetoId !== pid) return; desenha(); transcrever(pid); }).catch(function(e){ if(op.projetoId === pid) avisa(e.message); });
  }
  // ao abrir a página: o que ficou no aparelho (página fechada no meio, sem internet) é recuperado e enviado
  function iniciar(quem){
    if(conta) return; conta = String(quem || '-');
    recuperar();
  }
  function recuperar(){
    var v = ''; try{ v = localStorage.getItem('etv_vivo') || ''; }catch(e){} var vivo = v && Date.now() - Number(v.split('|')[1]) < 150000 ? v.split('|')[0] : '';   // outra aba pode estar gravando agora
    return todos().then(function(l){
      var orf = l.filter(function(x){ return !x.pronto && x.eid !== vivo && !(R && R.id === x.eid); }), feito = {}, pr = Promise.resolve();
      orf.forEach(function(x){ x.pronto = true; pr = pr.then(function(){ return guarda(x); }); feito[x.eid] = x; });
      l.forEach(function(x){ if(feito[x.eid] && x.ordem > feito[x.eid].ordem) feito[x.eid] = x; });
      Object.keys(feito).forEach(function(k){ var x = feito[k]; if(!l.some(function(y){ return y.eid === k && y.fim; })) pr = pr.then(function(){ return guarda({k: k + '|fim', conta: conta, pid: x.pid, eid: k, titulo: x.titulo, fim: true, total: x.ordem, pronto: true}); }); });
      if(vivo && !R && l.some(function(x){ return x.eid === vivo; })) setTimeout(recuperar, 160000);
      return pr;
    }).then(enviar);
  }
  if(window.addEventListener){
    window.addEventListener('online', function(){ enviar(); });
    window.addEventListener('beforeunload', function(e){ if(R || fila && enviando){ e.preventDefault(); e.returnValue = ''; } });
  }
  if(typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', function(){ if(document.hidden || !R) return; acende(); if(R.med && R.med.c.state !== 'running') try{ R.med.c.resume().catch(function(){}); }catch(e){} });
  return {montar: montar, iniciar: iniciar, gravando: function(){ return !!R; }, MODELO: MODELO};
})();
