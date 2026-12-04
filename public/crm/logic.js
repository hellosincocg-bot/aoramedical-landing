/* aoraMedical CRM — reglas de negocio (sin dependencias). */
(function (root) {
  'use strict';

  var PRICES = {
    medico: { mensual: 60, trimestral: 169.99, anual: 649.99 },
    clinica: { mensual: 549.99, trimestral: 1649.97, anual: 4199.88 },
    consultorio: { mensual: 349.99, trimestral: null, anual: null }
  };

  var FIXED = {
    medico: { mensual: [10, 5], trimestral: [19.99, 10], anual: [49.99, 0] },
    clinica: { mensual: [60, 30], trimestral: [150, 75], anual: [400, 0] }
  };

  var TIPOS = { medico: 'Médico independiente', consultorio: 'Consultorio o centro médico', clinica: 'Clínica' };
  var PLANES = { mensual: 'Mensual', trimestral: 'Trimestral', anual: 'Anual' };
  var ETAPAS = [
    ['prospecto', 'Prospecto'], ['demo', 'Demo'], ['cotizacion', 'Cotización'],
    ['cierre', 'Cierre'], ['activo', 'Cliente activo'], ['perdido', 'Perdido']
  ];

  function r2(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }

  function commissionRates(tipo, plan, precio) {
    if (FIXED[tipo] && FIXED[tipo][plan]) {
      var f = FIXED[tipo][plan];
      return { first: f[0], renew: f[1] };
    }
    if (tipo === 'consultorio' && PLANES[plan]) {
      var p = Number(precio) || 0;
      return { first: r2(p * 0.10), renew: plan === 'anual' ? 0 : r2(p * 0.05) };
    }
    return { first: 0, renew: 0 };
  }

  function paymentCommission(lead, payment) {
    if (!payment || !payment.cobrado) return { vendor: 0, kind: null, referralCredit: 0 };
    var rates = commissionRates(lead.tipo, lead.plan, lead.precio);
    var first = Number(payment.numero) === 1;
    var amount = first ? rates.first : rates.renew;
    var referred = lead.origen === 'referido' && !!lead.referidoPor;
    return {
      vendor: referred ? 0 : amount,
      kind: first ? 'primera' : 'renovacion',
      referralCredit: referred && first ? rates.first : 0
    };
  }

  function parse(d) { var p = String(d).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function fmt(dt) {
    var m = dt.getMonth() + 1, d = dt.getDate();
    return dt.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (d < 10 ? '0' : '') + d;
  }
  function today() { return fmt(new Date()); }

  function weekStart(dateStr) {
    var dt = parse(dateStr);
    var dow = (dt.getDay() + 6) % 7; // lunes = 0
    dt.setDate(dt.getDate() - dow);
    return fmt(dt);
  }

  function addDays(dateStr, n) { var dt = parse(dateStr); dt.setDate(dt.getDate() + n); return fmt(dt); }

  function addPeriod(dateStr, plan) {
    var months = plan === 'anual' ? 12 : plan === 'trimestral' ? 3 : 1;
    var dt = parse(dateStr);
    var day = dt.getDate();
    dt.setDate(1);
    dt.setMonth(dt.getMonth() + months);
    var last = new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate();
    dt.setDate(Math.min(day, last));
    return fmt(dt);
  }

  function money(n) {
    var v = r2(n || 0);
    var neg = v < 0; v = Math.abs(v);
    var parts = v.toFixed(2).split('.');
    var ent = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (neg ? '−' : '') + '$' + ent + ',' + parts[1];
  }

  function byId(list) { var m = {}; (list || []).forEach(function (x) { m[x.id] = x; }); return m; }

  function buildCommissions(leads, payments) {
    var L = byId(leads);
    var out = [];
    (payments || []).forEach(function (p) {
      var lead = L[p.leadId];
      if (!lead || !p.cobrado || !p.fechaCobro) return;
      var c = paymentCommission(lead, p);
      if (c.vendor > 0) {
        out.push({ paymentId: p.id, leadId: lead.id, vendedorId: lead.vendedorId, monto: c.vendor, kind: c.kind, semana: weekStart(p.fechaCobro), fechaCobro: p.fechaCobro });
      }
    });
    return out;
  }

  function referralBalance(leads, payments, clienteId) {
    var L = byId(leads);
    var earned = 0, used = 0;
    (payments || []).forEach(function (p) {
      var lead = L[p.leadId];
      if (lead && lead.referidoPor === clienteId) earned += paymentCommission(lead, p).referralCredit;
      if (p.leadId === clienteId && p.creditoAplicado) used += Number(p.creditoAplicado) || 0;
    });
    return r2(earned - used);
  }

  var api = {
    PRICES: PRICES, TIPOS: TIPOS, PLANES: PLANES, ETAPAS: ETAPAS,
    commissionRates: commissionRates, paymentCommission: paymentCommission,
    weekStart: weekStart, addPeriod: addPeriod, addDays: addDays, today: today,
    money: money, buildCommissions: buildCommissions, referralBalance: referralBalance, r2: r2
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Logic = api;
})(this);
