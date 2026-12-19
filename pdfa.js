// 19/12/2026 · PDF/A-2B no navegador (usa pdf-lib; pdf.js só para páginas com problema).
// Por quê: o SUAP e alguns leitores somem com assinaturas de PDF comum. A ordem certa é: gerar em PDF/A → assinar no gov.br → SUAP.
// Nunca converter um arquivo DEPOIS de assinado para valer: qualquer mudança quebra a assinatura digital.
//   PDFA.converter(bytes, {titulo, rasterizar}) → Promise<{bytes, imagens}>   (imagens = páginas que viraram imagem)
//   PDFA.carimbar(doc)  → desenha as assinaturas (e marca-textos) na própria página; devolve quantas
//   PDFA.situacao(bytes) → {pdfa, assinado}
(function (raiz) {
  var N = function (s) { return raiz.PDFLib.PDFName.of(s); };
  function latin1(b) { var s = '', t = 0x8000; for (var i = 0; i < b.length; i += t) s += String.fromCharCode.apply(null, b.subarray(i, i + t)); return s; }
  function utf8(s) { return new TextEncoder().encode(s); }

  // perfil de cor sRGB mínimo (ICC v2), montado aqui: o PDF/A exige um perfil embutido
  function iccSRGB() {
    var bytes = [], u16 = function (v) { return [v >> 8 & 255, v & 255]; }, u32 = function (v) { return [v >>> 24 & 255, v >>> 16 & 255, v >>> 8 & 255, v & 255]; };
    var asc = function (s) { return s.split('').map(function (c) { return c.charCodeAt(0); }); }, s15 = function (v) { return u32(Math.round(v * 65536) >>> 0); };
    var xyz = function (x, y, z) { return asc('XYZ ').concat(u32(0), s15(x), s15(y), s15(z)); };
    var curva = asc('curv').concat(u32(0), u32(256)); for (var i = 0; i < 256; i++) { var v = i / 255; curva = curva.concat(u16(Math.round((v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)) * 65535))); }
    var nome = 'sRGB', desc = asc('desc').concat(u32(0), u32(nome.length + 1), asc(nome), [0], u32(0), u32(0), u16(0), [0]); for (i = 0; i < 67; i++) desc.push(0);
    var tags = [['desc', desc], ['cprt', asc('text').concat(u32(0), asc('Dominio publico'), [0])], ['wtpt', xyz(0.9642, 1, 0.8249)], ['rXYZ', xyz(0.43607, 0.22249, 0.01392)],
      ['gXYZ', xyz(0.38515, 0.71687, 0.09708)], ['bXYZ', xyz(0.14307, 0.06061, 0.7141)], ['rTRC', curva], ['gTRC', curva], ['bTRC', curva]];
    var pos = 128 + 4 + tags.length * 12, tab = u32(tags.length), corpo = [], ondeCurva = 0;
    tags.forEach(function (t) { var d = t[1], o = pos + corpo.length;
      if (d === curva && ondeCurva) o = ondeCurva; else { if (d === curva) ondeCurva = o; corpo = corpo.concat(d); while (corpo.length % 4) corpo.push(0); }
      tab = tab.concat(asc(t[0]), u32(o), u32(d.length)); });
    var cab = u32(pos + corpo.length).concat(u32(0), u32(0x02100000), asc('mntrRGB XYZ '), u16(2026), u16(1), u16(1), u16(0), u16(0), u16(0), asc('acsp'), u32(0), u32(0), u32(0), u32(0), u32(0), u32(0), u32(0), s15(0.9642), s15(1), s15(0.8249));
    while (cab.length < 128) cab.push(0);
    return new Uint8Array(cab.concat(tab, corpo));
  }

  // desenha na página o que hoje é "campo" por cima dela: ao juntar PDFs o índice dos campos se perde, e vários leitores
  // (e o conversor do SUAP) deixam de mostrar a assinatura, ainda mais com nomes repetidos ("Signature1" em várias atas)
  function carimbar(doc) {
    var L = raiz.PDFLib, ctx = doc.context, total = 0, seq = 0, inicio = ctx.register(ctx.stream('q\n')), fim = ctx.register(ctx.stream('\nQ\n'));
    doc.getPages().forEach(function (pg) {
      var no = pg.node, an = no.Annots(); if (!an) return;
      var ficam = [], ops = '', recursos = null;
      for (var i = 0; i < an.size(); i++) {
        var d = null; try { d = an.lookup(i); } catch (e) { /* segue */ } if (!(d instanceof L.PDFDict)) continue;
        var sub = String(d.lookup(N('Subtype'))), fl = d.lookup(N('F')), f = fl instanceof L.PDFNumber ? fl.asNumber() : 0;
        if (sub === '/Link') { d.set(N('F'), L.PDFNumber.of(4)); d.delete(N('AA')); ficam.push(an.get(i)); continue; }
        if (sub === '/Popup' || (f & 2) || (f & 32) || (sub !== '/Widget' && !(f & 4))) continue;   // escondido na tela ou que não sai na impressão
        var ap = d.lookup(N('AP')), n = ap instanceof L.PDFDict ? ap.get(N('N')) : null, obj = n && ctx.lookup(n);
        if (obj instanceof L.PDFDict) { var as = d.lookup(N('AS')); n = as instanceof L.PDFName ? obj.get(as) : null; obj = n && ctx.lookup(n); }   // caixa de marcar: o estado atual
        var ret = d.lookup(N('Rect')); if (!(obj instanceof L.PDFStream) || !(ret instanceof L.PDFArray) || ret.size() < 4) continue;
        var num = function (a, k, p) { var v = a instanceof L.PDFArray && a.size() > k ? a.lookup(k) : null; return v instanceof L.PDFNumber ? v.asNumber() : p; };
        var r = [0, 1, 2, 3].map(function (k) { return num(ret, k, 0); }), rx = Math.min(r[0], r[2]), ry = Math.min(r[1], r[3]), rw = Math.abs(r[2] - r[0]), rh = Math.abs(r[3] - r[1]);
        if (!rw || !rh) continue;   // assinatura invisível: não há o que desenhar
        var bb = obj.dict.lookup(N('BBox')), b = [0, 0, rw, rh].map(function (p, k) { return num(bb, k, p); }), mt = obj.dict.lookup(N('Matrix')), m = [1, 0, 0, 1, 0, 0].map(function (p, k) { return num(mt, k, p); });
        var xs = [], ys = []; [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]].forEach(function (p) { xs.push(m[0] * p[0] + m[2] * p[1] + m[4]); ys.push(m[1] * p[0] + m[3] * p[1] + m[5]); });
        var x0 = Math.min.apply(null, xs), y0 = Math.min.apply(null, ys), w = Math.max.apply(null, xs) - x0, h = Math.max.apply(null, ys) - y0; if (!w || !h) continue;
        var sx = rw / w, sy = rh / h; obj.dict.set(N('Type'), N('XObject')); obj.dict.set(N('Subtype'), N('Form'));
        if (!recursos) { no.normalize(); recursos = no.normalizedEntries().XObject; }
        var nome = 'CarimboAssin' + (++seq); recursos.set(N(nome), n instanceof L.PDFRef ? n : ctx.register(obj));
        ops += 'q ' + [sx, 0, 0, sy, rx - x0 * sx, ry - y0 * sy].map(function (v) { return Number(v.toFixed(5)); }).join(' ') + ' cm /' + nome + ' Do Q\n'; total++;
      }
      if (ops) { no.wrapContentStreams(inicio, fim); no.addContentStream(ctx.register(ctx.flateStream(ops))); }
      if (ficam.length) no.set(N('Annots'), ctx.obj(ficam)); else no.delete(N('Annots'));
    });
    doc.catalog.delete(N('AcroForm'));
    return total;
  }

  // o que impede a página de ser PDF/A e não dá para consertar sem trocar a página por uma imagem fiel ('' = tudo certo)
  function problemaDaPagina(pg) {
    var L = raiz.PDFLib, ctx = pg.doc.context, vistos = new Set(), motivo = '', fila = [];
    var fonteEmbutida = function (f) { var t = String(f.lookup(N('Subtype'))); if (t === '/Type3') return true;
      if (t === '/Type0') { var ds = f.lookup(N('DescendantFonts')), d = ds instanceof L.PDFArray ? ds.lookup(0) : null; if (!(d instanceof L.PDFDict)) return false;
        if (String(d.lookup(N('Subtype'))) === '/CIDFontType2' && !d.get(N('CIDToGIDMap'))) d.set(N('CIDToGIDMap'), N('Identity')); return fonteEmbutida(d); }
      var fd = f.lookup(N('FontDescriptor')); return fd instanceof L.PDFDict && ['FontFile', 'FontFile2', 'FontFile3'].some(function (k) { return fd.lookup(N(k)) instanceof L.PDFStream; }); };
    var conteudo = function (st) { var t; try { t = latin1(L.decodePDFRawStream(st).decode()); } catch (e) { return; }
      if (/(?:^|\s)(?:[\d.+-]+\s+){4}[kK](?=\s|$)/.test(t)) motivo = motivo || 'cor CMYK'; };
    var res = pg.node.Resources(); if (res) fila.push(res);
    var cs = pg.node.Contents(); if (cs instanceof L.PDFArray) { for (var i = 0; i < cs.size(); i++) { var c = cs.lookup(i); if (c instanceof L.PDFRawStream) conteudo(c); } } else if (cs instanceof L.PDFRawStream) conteudo(cs);
    while (fila.length && !motivo) {
      var o = fila.pop(); if (o instanceof L.PDFRef) { if (vistos.has(o)) continue; vistos.add(o); o = ctx.lookup(o); }
      if (o === N('DeviceCMYK')) { motivo = 'cor CMYK'; break; }
      if (o instanceof L.PDFArray) { o.asArray().forEach(function (x) { fila.push(x); }); continue; }
      var d = o instanceof L.PDFStream ? o.dict : o; if (!(d instanceof L.PDFDict) || vistos.has(d)) continue; vistos.add(d);
      if (o instanceof L.PDFStream) {
        var fi = String(d.lookup(N('Filter')) || ''); if (/LZWDecode|JPXDecode|Crypt/.test(fi)) { motivo = 'compressão não aceita'; break; }
        ['Alternates', 'OPI', 'PS', 'Ref'].forEach(function (k) { d.delete(N(k)); });
        if (d.get(N('Interpolate'))) d.set(N('Interpolate'), L.PDFBool.False);
        if (String(d.lookup(N('Subtype'))) === '/Form' && o instanceof L.PDFRawStream) conteudo(o);
      }
      if (String(d.lookup(N('Type'))) === '/Font' && d.get(N('Subtype'))) { if (!fonteEmbutida(d)) { motivo = 'letra não embutida'; break; } if (String(d.lookup(N('Subtype'))) !== '/Type3') continue; }
      ['TR', 'TR2', 'HTP'].forEach(function (k) { if (d.get(N(k)) && String(d.lookup(N('Type'))) === '/ExtGState') d.delete(N(k)); });
      d.entries().forEach(function (e) { if (String(e[0]) !== '/Parent' && String(e[0]) !== '/StructParent') fila.push(e[1]); });
    }
    return motivo;
  }

  function marcarPdfA(doc, titulo) {
    var L = raiz.PDFLib, ctx = doc.context, agora = new Date(); agora.setMilliseconds(0);
    var iso = agora.toISOString().replace('.000Z', 'Z'), x = function (s) { return String(s).replace(/[<>&]/g, function (c) { return { '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]; }); };
    doc.setTitle(titulo); doc.setProducer('Aula por IA'); doc.setCreator('Aula por IA'); doc.setCreationDate(agora); doc.setModificationDate(agora);
    var xmp = '<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?>\n<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">' +
      '<rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/"><pdfaid:part>2</pdfaid:part><pdfaid:conformance>B</pdfaid:conformance></rdf:Description>' +
      '<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:format>application/pdf</dc:format><dc:title><rdf:Alt><rdf:li xml:lang="x-default">' + x(titulo) + '</rdf:li></rdf:Alt></dc:title></rdf:Description>' +
      '<rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/"><xmp:CreatorTool>Aula por IA</xmp:CreatorTool><xmp:CreateDate>' + iso + '</xmp:CreateDate><xmp:ModifyDate>' + iso + '</xmp:ModifyDate></rdf:Description>' +
      '<rdf:Description rdf:about="" xmlns:pdf="http://ns.adobe.com/pdf/1.3/"><pdf:Producer>Aula por IA</pdf:Producer></rdf:Description></rdf:RDF></x:xmpmeta>\n' + new Array(20).join(' '.repeat(80) + '\n') + '<?xpacket end="w"?>';
    doc.catalog.set(N('Metadata'), ctx.register(ctx.stream(utf8(xmp), { Type: 'Metadata', Subtype: 'XML' })));
    var icc = ctx.register(ctx.flateStream(iccSRGB(), { N: 3 }));
    doc.catalog.set(N('OutputIntents'), ctx.obj([ctx.obj({ Type: 'OutputIntent', S: 'GTS_PDFA1', OutputConditionIdentifier: L.PDFString.of('sRGB'), Info: L.PDFString.of('sRGB'), DestOutputProfile: icc })]));
    var id = '', rnd = new Uint8Array(16); (raiz.crypto || { getRandomValues: function (a) { for (var i = 0; i < a.length; i++) a[i] = Math.random() * 256; } }).getRandomValues(rnd);
    rnd.forEach(function (b) { id += ('0' + b.toString(16)).slice(-2); }); ctx.trailerInfo.ID = ctx.obj([L.PDFHexString.of(id), L.PDFHexString.of(id)]);
  }

  // página → imagem (pdf.js), 150 a 200 pontos por polegada: igual ao original, só deixa de ter texto selecionável
  function rasterizarNavegador(pdf, i, dpi) {
    return pdf.getPage(i + 1).then(function (pg) { var v1 = pg.getViewport({ scale: 1 }), esc = Math.min(dpi / 72, 3200 / Math.max(v1.width, v1.height)), v = pg.getViewport({ scale: esc }), c = document.createElement('canvas');
      c.width = Math.round(v.width); c.height = Math.round(v.height); var cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height);
      return pg.render({ canvasContext: cx, viewport: v, intent: 'print' }).promise.then(function () { var b = atob(c.toDataURL('image/jpeg', 0.9).split(',')[1]), u = new Uint8Array(b.length); for (var k = 0; k < b.length; k++) u[k] = b.charCodeAt(k); c.width = c.height = 0;
        return { jpg: u, w: v1.width, h: v1.height }; }); });
  }

  function converter(bytes, o) {
    o = o || {}; var L = raiz.PDFLib, imagens = 0;
    return Promise.all([L.PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false }), L.PDFDocument.create()]).then(function (d) {
      var de = d[0], para = d[1]; if (de.isEncrypted) throw new Error('O PDF tem senha ou proteção: não dá para converter em PDF/A.');
      carimbar(de);
      var ruins = de.getPages().map(function (p) { return problemaDaPagina(p); }), temRuim = ruins.some(Boolean), abrir = Promise.resolve(null);
      if (temRuim) abrir = de.save().then(function (b) { return o.rasterizar ? b : raiz.carregarPdfJs().then(function () { return raiz.pdfjsLib.getDocument({ data: b }).promise; }); });
      return abrir.then(function (fonte) {
        var bons = de.getPageIndices().filter(function (i) { return !ruins[i]; });
        return para.copyPages(de, bons).then(function (copias) {   // de uma vez: letras e imagens repetidas entram uma vez só
          return ruins.reduce(function (p, ruim, i) { return p.then(function () {
            if (!ruim) { var pg = copias[bons.indexOf(i)]; ['AA', 'StructParents', 'Metadata', 'PieceInfo', 'Thumb'].forEach(function (k) { pg.node.delete(N(k)); }); para.addPage(pg); return; }
            imagens++; return (o.rasterizar || rasterizarNavegador)(fonte, i, ruins.filter(Boolean).length > 25 ? 150 : 200).then(function (im) { return para.embedJpg(im.jpg).then(function (j) { para.addPage([im.w, im.h]).drawImage(j, { x: 0, y: 0, width: im.w, height: im.h }); }); });
          }); }, Promise.resolve()); });
      }).then(function () { marcarPdfA(para, o.titulo || 'Documento'); return para.save({ useObjectStreams: false, addDefaultPage: false }); });
    }).then(function (b) { return { bytes: b, imagens: imagens }; });
  }

  function situacao(bytes) { var t = latin1(bytes);
    return { pdfa: /pdfaid:part(?:>|\s*=\s*["'])\s*[1-4]/.test(t), assinado: /\/ByteRange\s*\[/.test(t) }; }

  raiz.PDFA = { converter: converter, carimbar: carimbar, situacao: situacao, problemaDaPagina: problemaDaPagina };
})(typeof window !== 'undefined' ? window : globalThis);
