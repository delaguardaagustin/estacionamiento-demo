/* Código QR mínimo (modo byte, corrección M, versiones 1 a 6). Sin dependencias.
   qrSvg(texto) devuelve un <svg> como texto. Pensado para textos cortos (hasta 106 caracteres). */
(function () {
  "use strict";
  // [codewords de corrección por bloque, número de bloques, codewords de datos por bloque]
  var TABLA = { 1: [10, 1, 16], 2: [16, 1, 28], 3: [26, 1, 44], 4: [18, 2, 32], 5: [24, 2, 43], 6: [16, 4, 27] };
  var ALINEA = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34] };

  // Aritmética en GF(256) con el polinomio 0x11D
  function mult(x, y) {
    var z = 0;
    for (var i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11d);
      z ^= ((y >>> i) & 1) * x;
    }
    return z & 0xff;
  }
  function divisor(grado) {
    var r = [];
    for (var i = 0; i < grado - 1; i++) r.push(0);
    r.push(1);
    var raiz = 1;
    for (i = 0; i < grado; i++) {
      for (var j = 0; j < r.length; j++) {
        r[j] = mult(r[j], raiz);
        if (j + 1 < r.length) r[j] ^= r[j + 1];
      }
      raiz = mult(raiz, 0x02);
    }
    return r;
  }
  function resto(datos, div) {
    var r = div.map(function () { return 0; });
    datos.forEach(function (b) {
      var f = b ^ r.shift();
      r.push(0);
      div.forEach(function (c, i) { r[i] ^= mult(c, f); });
    });
    return r;
  }

  function codificar(texto) {
    var bytes = Array.from(new TextEncoder().encode(texto));
    var ver = 0;
    for (var v = 1; v <= 6; v++) {
      var cap = TABLA[v][1] * TABLA[v][2];
      if (4 + 8 + bytes.length * 8 <= cap * 8) { ver = v; break; }
    }
    if (!ver) throw new Error("Texto muy largo para el código QR");
    var t = TABLA[ver], capacidad = t[1] * t[2];
    var bits = [];
    function poner(valor, largo) { for (var i = largo - 1; i >= 0; i--) bits.push((valor >>> i) & 1); }
    poner(4, 4);
    poner(bytes.length, 8);
    bytes.forEach(function (b) { poner(b, 8); });
    poner(0, Math.min(4, capacidad * 8 - bits.length));
    while (bits.length % 8) bits.push(0);
    var datos = [];
    for (var i = 0; i < bits.length; i += 8) {
      var b = 0;
      for (var j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      datos.push(b);
    }
    for (var p = 0xec; datos.length < capacidad; p ^= 0xec ^ 0x11) datos.push(p);

    // bloques, corrección e intercalado
    var div = divisor(t[0]), bloques = [], correcciones = [];
    for (i = 0; i < t[1]; i++) {
      var blq = datos.slice(i * t[2], (i + 1) * t[2]);
      bloques.push(blq);
      correcciones.push(resto(blq, div));
    }
    var final = [];
    for (i = 0; i < t[2]; i++) bloques.forEach(function (blq) { final.push(blq[i]); });
    for (i = 0; i < t[0]; i++) correcciones.forEach(function (c) { final.push(c[i]); });

    // matriz
    var n = ver * 4 + 17, mod = [], fun = [];
    for (i = 0; i < n; i++) { mod.push(new Array(n).fill(false)); fun.push(new Array(n).fill(false)); }
    function fijo(x, y, oscuro) { mod[y][x] = oscuro; fun[y][x] = true; }
    function buscador(cx, cy) {
      for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
        var x = cx + dx, y = cy + dy;
        if (x < 0 || y < 0 || x >= n || y >= n) continue;
        var d = Math.max(Math.abs(dx), Math.abs(dy));
        fijo(x, y, d !== 2 && d !== 4);
      }
    }
    for (i = 0; i < n; i++) { fijo(6, i, i % 2 === 0); fijo(i, 6, i % 2 === 0); }
    buscador(3, 3); buscador(n - 4, 3); buscador(3, n - 4);
    var al = ALINEA[ver];
    al.forEach(function (ay, a) {
      al.forEach(function (ax, c) {
        if ((a === 0 && c === 0) || (a === 0 && c === al.length - 1) || (a === al.length - 1 && c === 0)) return;
        for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++)
          fijo(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      });
    });
    var mascara = 0;
    function formato() {
      var d = (0 << 3) | mascara, r = d; // nivel M = 00
      for (var k = 0; k < 10; k++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      var f = ((d << 10) | r) ^ 0x5412;
      function bit(k) { return ((f >>> k) & 1) !== 0; }
      for (k = 0; k <= 5; k++) fijo(8, k, bit(k));
      fijo(8, 7, bit(6)); fijo(8, 8, bit(7)); fijo(7, 8, bit(8));
      for (k = 9; k < 15; k++) fijo(14 - k, 8, bit(k));
      for (k = 0; k < 8; k++) fijo(n - 1 - k, 8, bit(k));
      for (k = 8; k < 15; k++) fijo(8, n - 15 + k, bit(k));
      fijo(8, n - 8, true);
    }
    formato(); // reserva las celdas de formato antes de poner los datos
    var idx = 0;
    for (var der = n - 1; der >= 1; der -= 2) {
      if (der === 6) der = 5;
      for (var vert = 0; vert < n; vert++) {
        for (j = 0; j < 2; j++) {
          var x = der - j, sube = ((der + 1) & 2) === 0, y = sube ? n - 1 - vert : vert;
          if (!fun[y][x] && idx < final.length * 8) {
            mod[y][x] = ((final[idx >>> 3] >>> (7 - (idx & 7))) & 1) !== 0;
            idx++;
          }
        }
      }
    }
    for (y = 0; y < n; y++) for (x = 0; x < n; x++)
      if (!fun[y][x] && (x + y) % 2 === 0) mod[y][x] = !mod[y][x];
    formato();
    return mod;
  }

  window.qrSvg = function (texto, color) {
    var m = codificar(texto), n = m.length, borde = 4, d = "";
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (m[y][x]) d += "M" + (x + borde) + "," + (y + borde) + "h1v1h-1z";
    var lado = n + borde * 2;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + lado + " " + lado +
      '" shape-rendering="crispEdges" role="img" aria-label="Código QR de la reserva"><rect width="100%" height="100%" fill="#fff"/><path d="' +
      d + '" fill="' + (color || "#111") + '"/></svg>';
  };
})();
