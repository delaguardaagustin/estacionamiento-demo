/* Estacionamiento Demo Centro · demostración con datos ficticios.
   Todo vive en el navegador (localStorage). Dos vistas: conductor (#conductor) y operador (#operador).
   Si se abren en dos pestañas, se sincronizan con el evento «storage». */
(function () {
  "use strict";

  var LLAVE_DATOS = "estacionamiento-demo-v1";
  var TARIFA = 25;            // pesos por minuto (tarifa de ejemplo)
  var TOLERANCIA = 30;        // minutos que se guarda una reserva después de la hora de llegada
  var MIN = 60000;
  var SECTORES = ["A", "B"], POR_SECTOR = 12;

  var $ = function (id) { return document.getElementById(id); };
  var ahora = function () { return Date.now(); };
  var pesos = function (n) { return "$" + Math.round(n).toLocaleString("es-CL"); };
  var hora = function (t) {
    var d = new Date(t);
    return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  };
  function poner(el, html) { if (el.__html !== html) { el.innerHTML = html; el.__html = html; } }
  var esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  };
  function duracionTxt(min) {
    if (min < 60) return min + " min";
    var h = Math.floor(min / 60), m = min % 60;
    return h + " h" + (m ? " " + m + " min" : "");
  }
  function minutosCobrables(entrada, salida) {
    return Math.max(1, Math.ceil((salida - entrada) / MIN));
  }

  // ---------- Patentes ----------
  function limpiar(p) { return String(p || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6); }
  function formatear(p) {
    var l = limpiar(p);
    return l.replace(/^(.{2})(.{0,2})(.{0,2})$/, function (_, a, b, c) { return [a, b, c].filter(Boolean).join(" "); });
  }
  function patenteValida(p) {
    var l = limpiar(p);
    return /^[A-Z]{4}\d{2}$/.test(l) || /^[A-Z]{2}\d{4}$/.test(l);
  }

  // ---------- Datos ----------
  var cupos = [];
  SECTORES.forEach(function (s) { for (var i = 1; i <= POR_SECTOR; i++) cupos.push(s + i); });

  function sembrar() {
    var t = ahora();
    var hace = function (m) { return t - m * MIN; };
    // autos dentro ahora (patentes de ejemplo)
    var dentro = [
      ["BC DF 21", "A1", 96], ["GH JK 34", "A2", 41], ["LP RS 56", "A4", 133], ["TV WX 78", "A5", 18],
      ["FG HJ 90", "A8", 64], ["KL MN 34", "A9", 112], ["PR ST 45", "A11", 27], ["DF GH 67", "B2", 152],
      ["JK LP 89", "B3", 9], ["RS TV 12", "B6", 73], ["WX YZ 43", "B9", 38], ["CD FG 65", "B11", 121]
    ];
    // salidas de hoy
    var salieron = [
      ["HJ KL 23", "A3", 250, 190], ["MN PR 54", "B5", 236, 211], ["ST VW 76", "A6", 205, 150],
      ["XY BC 98", "B7", 182, 121], ["ZB CD 31", "A12", 160, 118], ["GJ LM 42", "B12", 140, 101],
      ["NP QR 64", "A7", 95, 67], ["VW XY 85", "B8", 58, 30]
    ];
    var d = { v: 1, creado: t, estadias: [], reservas: [], movs: [], sec: 4800 };
    var id = 1;
    salieron.forEach(function (s) {
      var e = hace(s[2]), sa = hace(s[3]);
      d.estadias.push({ id: id++, patente: s[0], cupo: s[1], entrada: e, salida: sa, cobro: minutosCobrables(e, sa) * TARIFA });
    });
    dentro.forEach(function (s) { d.estadias.push({ id: id++, patente: s[0], cupo: s[1], entrada: hace(s[2]), salida: null, cobro: 0 }); });
    d.reservas.push({ codigo: "EDC-4791", patente: "QW RT 27", cupo: "B10", llegada: t + 20 * MIN, duracion: 60, creada: hace(35), estado: "activa" });
    d.reservas.push({ codigo: "EDC-4796", patente: "YP LK 58", cupo: "A10", llegada: t + 45 * MIN, duracion: 120, creada: hace(12), estado: "activa" });
    d.sig = id;
    d.movs = [
      { t: hace(9), tipo: "entra", txt: "JK LP 89 entró al cupo B3" },
      { t: hace(12), tipo: "reserva", txt: "YP LK 58 reservó el cupo A10" },
      { t: hace(18), tipo: "entra", txt: "TV WX 78 entró al cupo A5" },
      { t: hace(30), tipo: "sale", txt: "VW XY 85 salió del cupo B8 · " + pesos(28 * TARIFA) }
    ];
    return d;
  }

  var D;
  function cargar() {
    try {
      var crudo = localStorage.getItem(LLAVE_DATOS);
      var d = crudo ? JSON.parse(crudo) : null;
      if (d && d.v === 1 && Array.isArray(d.estadias)) return d;
    } catch (e) { /* datos dañados: se vuelve a sembrar */ }
    var nuevo = sembrar();
    guardar(nuevo);
    return nuevo;
  }
  function guardar(d) {
    try { localStorage.setItem(LLAVE_DATOS, JSON.stringify(d || D)); } catch (e) { /* sin almacenamiento: la demo sigue en memoria */ }
  }
  function movimiento(tipo, txt) {
    D.movs.unshift({ t: ahora(), tipo: tipo, txt: txt });
    D.movs = D.movs.slice(0, 30);
  }

  // reservas que pasaron la tolerancia quedan vencidas y liberan el cupo
  function vencer() {
    var t = ahora(), cambio = false;
    D.reservas.forEach(function (r) {
      if (r.estado === "activa" && t > r.llegada + TOLERANCIA * MIN) {
        r.estado = "vencida"; cambio = true;
        movimiento("vence", r.patente + " no llegó: se liberó el cupo " + r.cupo);
      }
    });
    if (cambio) guardar();
  }

  var dentroDe = function (patente) {
    return D.estadias.find(function (e) { return e.salida === null && limpiar(e.patente) === limpiar(patente); });
  };
  var reservaActiva = function (patente) {
    return D.reservas.find(function (r) { return r.estado === "activa" && limpiar(r.patente) === limpiar(patente); });
  };
  function estadoCupo(id) {
    var e = D.estadias.find(function (x) { return x.salida === null && x.cupo === id; });
    if (e) return { estado: "ocupado", estadia: e };
    var r = D.reservas.find(function (x) { return x.estado === "activa" && x.cupo === id; });
    if (r) return { estado: "reservado", reserva: r };
    return { estado: "libre" };
  }
  function primerLibre() {
    return cupos.find(function (c) { return estadoCupo(c).estado === "libre"; }) || null;
  }

  // marca de «recién cambiado» (para resaltar el cupo en el plano)
  var recientes = {};
  function marcar(cupo) { recientes[cupo] = ahora(); }

  // ======================================================================
  // Vista del conductor
  // ======================================================================
  var sel = { llegada: 0, duracion: 60, cupo: null };
  var miReserva = sessionStorage.getItem(LLAVE_DATOS + "-mia");

  function rCond() {
    var libres = cupos.filter(function (c) { return estadoCupo(c).estado === "libre"; });
    $("c-libres").textContent = libres.length;
    $("c-total").textContent = "de " + cupos.length;
    $("c-hora").textContent = hora(ahora());
    if (sel.cupo && estadoCupo(sel.cupo).estado !== "libre") sel.cupo = null;

    poner($("c-mapa"), SECTORES.map(function (s) {
      return '<div class="minimapa__fila"><span class="minimapa__sector">' + s + "</span>" +
        cupos.filter(function (c) { return c[0] === s; }).map(function (c) {
          var st = estadoCupo(c).estado, elegido = sel.cupo === c;
          return '<button type="button" class="mc mc--' + st + (elegido ? " mc--elegido" : "") + '" data-cupo="' + c + '"' +
            (st !== "libre" ? " disabled" : "") + ' aria-label="Cupo ' + c + ", " + st + '" aria-pressed="' + elegido + '">' +
            c.slice(1) + "</button>";
        }).join("") + "</div>";
    }).join(""));

    var llega = ahora() + sel.llegada * MIN;
    $("c-llegada-txt").textContent = (sel.llegada === 0 ? "Llega ahora, " : "Llega cerca de las ") +
      (sel.llegada === 0 ? hora(llega) : hora(llega)) + ". Le guardamos el cupo " + TOLERANCIA + " min.";
    poner($("c-cupo-txt"), sel.cupo
      ? "Cupo elegido: <strong>" + sel.cupo + "</strong> · toque otro en el plano para cambiar"
      : "Cupo: se asigna el primero libre (o toque uno en el plano)");
    $("c-valor").textContent = pesos(sel.duracion * TARIFA);
    $("c-valor-det").textContent = sel.duracion + " min × " + pesos(TARIFA) + " · tarifa de ejemplo. Se cobra el tiempo real.";

    var sinCupos = libres.length === 0;
    $("c-reservar").disabled = sinCupos;
    $("c-reservar").textContent = sinCupos ? "Sin cupos libres" : "Reservar cupo";
    rTicket();
  }

  function rTicket() {
    var r = miReserva && D.reservas.find(function (x) { return x.codigo === miReserva; });
    $("c-ticket").hidden = !r;
    $("f-reserva").hidden = !!r;
    if (!r) return;
    $("t-codigo").textContent = r.codigo;
    if ($("t-qr").dataset.codigo !== r.codigo) {
      poner($("t-qr"), window.qrSvg(r.codigo + " " + r.patente + " " + r.cupo, "#10151b"));
      $("t-qr").dataset.codigo = r.codigo;
    }
    $("t-patente").textContent = r.patente;
    $("t-cupo").textContent = r.cupo;
    $("t-llegada").textContent = hora(r.llegada) + " (hasta " + hora(r.llegada + TOLERANCIA * MIN) + ")";
    $("t-duracion").textContent = duracionTxt(r.duracion);
    $("t-valor").textContent = pesos(r.duracion * TARIFA);
    var est = {
      activa: "Su cupo está guardado.",
      usada: "Ya está dentro. ¡Buen día!",
      vencida: "La reserva venció: pasó la hora de tolerancia.",
      cancelada: "Reserva cancelada."
    }[r.estado];
    if (r.estado === "usada") {
      var e = D.estadias.find(function (x) { return x.reserva === r.codigo; });
      if (e && e.salida) est = "Salió a las " + hora(e.salida) + " · pagó " + pesos(e.cobro) + ".";
    }
    $("t-estado").textContent = est;
    $("t-estado").className = "ticket__estado ticket__estado--" + r.estado;
    $("t-cancelar").hidden = r.estado !== "activa";
  }

  function iniciarConductor() {
    var inp = $("c-patente");
    inp.addEventListener("input", function () {
      var f = formatear(inp.value);
      if (inp.value !== f) inp.value = f;
      $("c-error").hidden = true;
      inp.closest(".placa-input").classList.remove("placa-input--error");
    });
    [["c-llegada", "llegada"], ["c-duracion", "duracion"]].forEach(function (par) {
      $(par[0]).addEventListener("click", function (ev) {
        var b = ev.target.closest("button[data-min]");
        if (!b) return;
        sel[par[1]] = Number(b.dataset.min);
        $(par[0]).querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        rCond();
      });
    });
    $("c-mapa").addEventListener("click", function (ev) {
      var b = ev.target.closest("button[data-cupo]");
      if (!b || b.disabled) return;
      sel.cupo = sel.cupo === b.dataset.cupo ? null : b.dataset.cupo;
      rCond();
    });
    $("f-reserva").addEventListener("submit", function (ev) {
      ev.preventDefault();
      D = cargar(); vencer();
      var error = function (m) {
        $("c-error").textContent = m; $("c-error").hidden = false;
        inp.closest(".placa-input").classList.add("placa-input--error");
      };
      if (!patenteValida(inp.value)) return error("Escriba una patente válida: cuatro letras y dos números (AB CD 12) o dos letras y cuatro números (AB 12 34).");
      var p = formatear(inp.value);
      if (dentroDe(p)) return error(p + " ya está dentro del estacionamiento.");
      var ya = reservaActiva(p);
      if (ya) return error(p + " ya tiene una reserva activa (" + ya.codigo + ", cupo " + ya.cupo + ").");
      var cupo = sel.cupo && estadoCupo(sel.cupo).estado === "libre" ? sel.cupo : primerLibre();
      if (!cupo) return error("No quedan cupos libres en este momento.");
      D.sec = (D.sec || 4800) + 1 + Math.floor(Math.random() * 7);
      var r = {
        codigo: "EDC-" + D.sec, patente: p, cupo: cupo, llegada: ahora() + sel.llegada * MIN,
        duracion: sel.duracion, creada: ahora(), estado: "activa"
      };
      D.reservas.push(r);
      movimiento("reserva", p + " reservó el cupo " + cupo + " para las " + hora(r.llegada));
      marcar(cupo);
      guardar();
      miReserva = r.codigo;
      sessionStorage.setItem(LLAVE_DATOS + "-mia", r.codigo);
      sel.cupo = null;
      inp.value = "";
      rTodo();
      window.scrollTo({ top: 0 });
    });
    $("t-nueva").addEventListener("click", function () {
      miReserva = null; sessionStorage.removeItem(LLAVE_DATOS + "-mia"); rTodo();
    });
    $("t-cancelar").addEventListener("click", function () {
      D = cargar();
      var r = D.reservas.find(function (x) { return x.codigo === miReserva; });
      if (r && r.estado === "activa") {
        r.estado = "cancelada";
        movimiento("vence", r.patente + " canceló su reserva · cupo " + r.cupo + " libre");
        marcar(r.cupo);
        guardar();
      }
      rTodo();
    });
  }

  // ======================================================================
  // Panel del operador
  // ======================================================================
  var detalleCupo = null, cobroPendiente = null;

  function inicioDelDia() { var d = new Date(ahora()); d.setHours(0, 0, 0, 0); return d.getTime(); }

  function celda(c) {
    var e = estadoCupo(c), nuevo = recientes[c] && ahora() - recientes[c] < 2600;
    var dentro = "";
    if (e.estado === "ocupado") {
      dentro = '<svg class="cupo__auto" aria-hidden="true"><use href="#i-auto"/></svg>' +
        '<span class="cupo__placa">' + esc(e.estadia.patente) + "</span>" +
        '<span class="cupo__dato">' + duracionTxt(Math.floor((ahora() - e.estadia.entrada) / MIN)) + "</span>";
    } else if (e.estado === "reservado") {
      dentro = '<span class="cupo__etq">Reserva</span><span class="cupo__placa">' + esc(e.reserva.patente) + "</span>" +
        '<span class="cupo__dato">llega ' + hora(e.reserva.llegada) + "</span>";
    } else {
      dentro = '<span class="cupo__etq">Libre</span>';
    }
    return '<button type="button" class="cupo cupo--' + e.estado + (nuevo ? " cupo--nuevo" : "") + (detalleCupo === c ? " cupo--sel" : "") +
      '" data-cupo="' + c + '" aria-label="Cupo ' + c + ", " + e.estado + '"><span class="cupo__id">' + c + "</span>" + dentro + "</button>";
  }

  function rOperador() {
    var t = ahora(), hoy = inicioDelDia();
    $("o-hora").textContent = hora(t);
    $("o-tarifa").textContent = pesos(TARIFA);
    poner($("o-fila-a"), cupos.filter(function (c) { return c[0] === "A"; }).map(celda).join(""));
    poner($("o-fila-b"), cupos.filter(function (c) { return c[0] === "B"; }).map(celda).join(""));

    var dentro = D.estadias.filter(function (e) { return e.salida === null; });
    var reservas = D.reservas.filter(function (r) { return r.estado === "activa"; });
    var ingresos = D.estadias.filter(function (e) { return e.salida && e.salida >= hoy; }).reduce(function (s, e) { return s + e.cobro; }, 0);
    var usados = dentro.length + reservas.length;
    $("o-ingresos").textContent = pesos(ingresos);
    $("o-ocupacion").textContent = Math.round((usados / cupos.length) * 100) + " %";
    $("o-ocupacion-det").textContent = usados + " de " + cupos.length + " (con reservas)";
    $("o-dentro").textContent = dentro.length;
    $("o-reservas").textContent = reservas.length;

    poner($("o-lista-reservas"), reservas.length ? reservas.sort(function (a, b) { return a.llegada - b.llegada; }).map(function (r) {
      return '<li><span class="placa placa--chica">' + esc(r.patente) + '</span><span>Cupo <b>' + r.cupo + "</b> · llega " + hora(r.llegada) +
        '</span><span class="lista__fin">' + r.codigo + "</span></li>";
    }).join("") : '<li class="vacio">No hay reservas activas.</li>');

    poner($("o-movs"), D.movs.slice(0, 6).map(function (m) {
      return '<li class="mov mov--' + m.tipo + '"><span class="lista__hora">' + hora(m.t) + "</span><span>" + esc(m.txt) + "</span></li>";
    }).join("") || '<li class="vacio">Sin movimientos todavía.</li>');

    rBusqueda();
    rDetalle();
    if (cobroPendiente) rCobro();
  }

  function rDetalle() {
    var caja = $("o-detalle");
    if (!detalleCupo) { caja.hidden = true; return; }
    var e = estadoCupo(detalleCupo), h = "";
    if (e.estado === "ocupado") {
      var min = minutosCobrables(e.estadia.entrada, ahora());
      h = "<p><b>Cupo " + detalleCupo + '</b> · ocupado por <span class="placa placa--chica">' + esc(e.estadia.patente) + "</span></p>" +
        "<p>Entró a las " + hora(e.estadia.entrada) + " · lleva " + duracionTxt(Math.floor((ahora() - e.estadia.entrada) / MIN)) +
        " · va en <b>" + pesos(min * TARIFA) + "</b></p>" +
        '<button type="button" class="boton boton--lleno" data-accion="salida" data-patente="' + esc(e.estadia.patente) + '">Registrar salida</button>';
    } else if (e.estado === "reservado") {
      h = "<p><b>Cupo " + detalleCupo + '</b> · reservado para <span class="placa placa--chica">' + esc(e.reserva.patente) + "</span></p>" +
        "<p>Código " + e.reserva.codigo + " · llega " + hora(e.reserva.llegada) + " · " + duracionTxt(e.reserva.duracion) + "</p>" +
        '<button type="button" class="boton boton--lleno" data-accion="entrada" data-patente="' + esc(e.reserva.patente) + '">Marcar llegada</button>';
    } else {
      h = "<p><b>Cupo " + detalleCupo + "</b> · libre</p><p>Escriba una patente en «Registrar entrada» para ocuparlo.</p>";
    }
    poner(caja, h + '<button type="button" class="detalle__cerrar" aria-label="Cerrar detalle">×</button>');
    caja.hidden = false;
  }

  function avisar(id, tipo, txt) {
    var m = $(id);
    m.className = "aviso aviso--" + tipo;
    m.textContent = txt;
    m.hidden = false;
  }

  function registrarEntrada(valor) {
    D = cargar(); vencer();
    if (!patenteValida(valor)) return avisar("o-entrada-msg", "error", "Patente no válida. Ejemplos: AB CD 12 o AB 12 34.");
    var p = formatear(valor);
    var ya = dentroDe(p);
    if (ya) return avisar("o-entrada-msg", "error", p + " ya está dentro, en el cupo " + ya.cupo + ".");
    var r = reservaActiva(p), cupo;
    if (r) { cupo = r.cupo; r.estado = "usada"; }
    else {
      cupo = primerLibre();
      if (!cupo) return avisar("o-entrada-msg", "error", "No quedan cupos libres.");
    }
    D.estadias.push({ id: D.sig++, patente: p, cupo: cupo, entrada: ahora(), salida: null, cobro: 0, reserva: r ? r.codigo : null });
    movimiento("entra", p + " entró al cupo " + cupo + (r ? " (con reserva)" : ""));
    marcar(cupo);
    guardar();
    $("o-entrada").value = "";
    avisar("o-entrada-msg", "ok", r ? "Entrada con reserva " + r.codigo + " · cupo " + cupo + " ocupado." : "Entrada registrada · cupo " + cupo + " ocupado.");
    detalleCupo = null;
    rTodo();
  }

  function calcularSalida(valor) {
    D = cargar();
    if (!patenteValida(valor)) return avisar("o-salida-msg", "error", "Patente no válida. Ejemplos: AB CD 12 o AB 12 34.");
    var p = formatear(valor), e = dentroDe(p);
    if (!e) return avisar("o-salida-msg", "error", p + " no está dentro del estacionamiento.");
    $("o-salida-msg").hidden = true;
    cobroPendiente = e.id;
    $("o-salida").value = p;
    rCobro();
  }

  function rCobro() {
    var e = D.estadias.find(function (x) { return x.id === cobroPendiente && x.salida === null; });
    var caja = $("o-cobro");
    if (!e) { cobroPendiente = null; caja.hidden = true; return; }
    var t = ahora(), min = minutosCobrables(e.entrada, t);
    poner(caja,
      '<div class="cobro__cab"><span class="placa">' + esc(e.patente) + "</span><span>Cupo " + e.cupo + "</span></div>" +
      "<dl>" +
      "<div><dt>Entrada</dt><dd>" + hora(e.entrada) + "</dd></div>" +
      "<div><dt>Salida</dt><dd>" + hora(t) + "</dd></div>" +
      "<div><dt>Tiempo</dt><dd>" + duracionTxt(min) + "</dd></div>" +
      "<div><dt>Cálculo</dt><dd>" + min + " min × " + pesos(TARIFA) + "</dd></div>" +
      "</dl>" +
      '<p class="cobro__total"><span>Total a cobrar</span><strong>' + pesos(min * TARIFA) + "</strong></p>" +
      '<div class="cobro__acciones"><button type="button" class="boton" data-accion="cancelar-cobro">Cancelar</button>' +
      '<button type="button" class="boton boton--lleno" data-accion="cobrar" id="o-cobrar">Cobrar y liberar cupo</button></div>');
    caja.hidden = false;
  }

  function cobrar() {
    D = cargar();
    var e = D.estadias.find(function (x) { return x.id === cobroPendiente && x.salida === null; });
    if (!e) { cobroPendiente = null; rTodo(); return; }
    e.salida = ahora();
    e.cobro = minutosCobrables(e.entrada, e.salida) * TARIFA;
    movimiento("sale", e.patente + " salió del cupo " + e.cupo + " · " + pesos(e.cobro));
    marcar(e.cupo);
    guardar();
    cobroPendiente = null;
    $("o-cobro").hidden = true;
    $("o-salida").value = "";
    avisar("o-salida-msg", "ok", "Cobrado " + pesos(e.cobro) + " · cupo " + e.cupo + " libre.");
    rTodo();
  }

  function rBusqueda() {
    var q = limpiar($("o-buscar").value), ul = $("o-resultados");
    if (!q) { poner(ul, ""); return; }
    var filas = [];
    D.estadias.forEach(function (e) {
      if (limpiar(e.patente).indexOf(q) === -1) return;
      filas.push({
        t: e.entrada,
        h: '<li><span class="placa placa--chica">' + esc(e.patente) + "</span><span>" +
          (e.salida ? "Salió " + hora(e.salida) + " · cupo " + e.cupo + " · " + pesos(e.cobro) : "<b>Dentro</b> · cupo " + e.cupo + " desde " + hora(e.entrada)) +
          "</span></li>"
      });
    });
    D.reservas.forEach(function (r) {
      if (limpiar(r.patente).indexOf(q) === -1 || r.estado === "usada") return;
      filas.push({
        t: r.creada,
        h: '<li><span class="placa placa--chica">' + esc(r.patente) + "</span><span>Reserva " + r.codigo + " · cupo " + r.cupo + " · " + r.estado + "</span></li>"
      });
    });
    filas.sort(function (a, b) { return b.t - a.t; });
    poner(ul, filas.length ? filas.slice(0, 8).map(function (f) { return f.h; }).join("") : '<li class="vacio">Sin resultados para «' + esc(formatear(q)) + "».</li>");
  }

  function iniciarOperador() {
    ["o-entrada", "o-salida"].forEach(function (id) {
      var inp = $(id);
      inp.addEventListener("input", function () {
        var f = formatear(inp.value);
        if (inp.value !== f) inp.value = f;
      });
    });
    $("f-entrada").addEventListener("submit", function (ev) { ev.preventDefault(); registrarEntrada($("o-entrada").value); });
    $("f-salida").addEventListener("submit", function (ev) { ev.preventDefault(); calcularSalida($("o-salida").value); });
    $("o-buscar").addEventListener("input", rBusqueda);
    document.querySelector(".lote").addEventListener("click", function (ev) {
      var b = ev.target.closest("button[data-cupo]");
      if (!b) return;
      detalleCupo = detalleCupo === b.dataset.cupo ? null : b.dataset.cupo;
      rOperador();
    });
    document.querySelector(".operador").addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-accion], .detalle__cerrar");
      if (!b) return;
      if (b.classList.contains("detalle__cerrar")) { detalleCupo = null; rOperador(); return; }
      var a = b.dataset.accion;
      if (a === "salida") { detalleCupo = null; calcularSalida(b.dataset.patente); rOperador(); $("o-cobrar") && $("o-cobrar").focus(); }
      else if (a === "entrada") registrarEntrada(b.dataset.patente);
      else if (a === "cobrar") cobrar();
      else if (a === "cancelar-cobro") { cobroPendiente = null; $("o-cobro").hidden = true; }
    });
  }

  // ======================================================================
  // General
  // ======================================================================
  function vistaActual() { return location.hash === "#operador" ? "operador" : "conductor"; }
  function rTodo() {
    vencer();
    var v = vistaActual();
    $("v-conductor").hidden = v !== "conductor";
    $("v-operador").hidden = v !== "operador";
    document.querySelectorAll(".vistas a").forEach(function (a) {
      if (a.dataset.vista === v) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    document.title = (v === "operador" ? "Panel del operador" : "Reservar estacionamiento") + " · Estacionamiento Demo Centro (demo)";
    rCond();
    rOperador();
  }

  D = cargar();
  iniciarConductor();
  iniciarOperador();
  window.addEventListener("hashchange", rTodo);
  window.addEventListener("storage", function (ev) {
    if (ev.key !== LLAVE_DATOS && ev.key !== null) return;
    var antes = {};
    cupos.forEach(function (c) { antes[c] = estadoCupo(c).estado; });
    D = cargar();
    cupos.forEach(function (c) { if (estadoCupo(c).estado !== antes[c]) marcar(c); });
    rTodo();
  });
  $("reiniciar").addEventListener("click", function () {
    D = sembrar();
    guardar();
    miReserva = null; sessionStorage.removeItem(LLAVE_DATOS + "-mia");
    detalleCupo = null; cobroPendiente = null;
    ["o-entrada-msg", "o-salida-msg"].forEach(function (id) { $(id).hidden = true; });
    $("o-cobro").hidden = true;
    rTodo();
  });
  // reloj, minutos transcurridos y vencimientos
  var ultimoMinuto = -1;
  setInterval(function () {
    var m = Math.floor(ahora() / MIN);
    var resaltando = Object.keys(recientes).some(function (c) { return ahora() - recientes[c] < 3000; });
    if (m !== ultimoMinuto || resaltando) { ultimoMinuto = m; rTodo(); }
  }, 1000);
  rTodo();
})();
