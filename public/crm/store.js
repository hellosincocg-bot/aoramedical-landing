/* aoraMedical CRM — datos.
   Orden: 1) Supabase si config.js trae URL y clave; 2) base de datos de Claude; 3) navegador (demostración). */
(function (root) {
  'use strict';
  var COLS = ['users', 'leads', 'payments', 'payouts', 'audit', 'auth'];
  var TABLE = { users: 'crm_users', leads: 'crm_leads', payments: 'crm_payments', payouts: 'crm_payouts', audit: 'crm_audit' };
  var KEY = 'aoraCRM:v1';
  var SEED_USERS = [
    { id: 'pedro', nombre: 'Pedro Santander', rol: 'admin', cargo: 'CEO', activo: true },
    { id: 'carlos', nombre: 'Carlos González', rol: 'admin', cargo: 'CTO', activo: true },
    { id: 'ileimar', nombre: 'Ileimar Rivas', rol: 'admin', cargo: 'CFO', activo: true },
    { id: 'daniel', nombre: 'Daniel Planché', rol: 'vendedor', cargo: 'Vendedor', activo: true },
    { id: 'omarly', nombre: 'Omarly Martínez', rol: 'vendedor', cargo: 'Vendedora', activo: true },
    { id: 'yvana', nombre: 'Yvana Palacios', rol: 'vendedor', cargo: 'Vendedora', activo: true },
    { id: 'jose', nombre: 'José C. Suárez', rol: 'vendedor', cargo: 'Vendedor', activo: true }
  ];

  var cache = { users: [], leads: [], payments: [], payouts: [], audit: [], auth: [] };
  var listeners = [];
  var mode = null, db = null, sb = null, channel = null;
  var cfg = root.CRM_CONFIG || {};

  function emit() { listeners.forEach(function (cb) { try { cb(); } catch (e) { console.error(e); } }); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function withTimeout(p, ms) { return Promise.race([p, new Promise(function (r) { setTimeout(function () { r(null); }, ms); })]); }

  /* ---------- navegador ---------- */
  function loadLocal() {
    var data = null;
    try { data = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { data = null; }
    if (!data) data = {};
    COLS.forEach(function (c) { cache[c] = Array.isArray(data[c]) ? data[c] : []; });
    if (!cache.users.length) { cache.users = clone(SEED_USERS); saveLocal(); }
  }
  function saveLocal() { if (cache.audit.length > 500) cache.audit = cache.audit.slice(-500); try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch (e) { /* sin almacenamiento */ } }

  /* ---------- base de datos de Claude ---------- */
  function initClaude() {
    return new Promise(function (resolve) {
      var pending = COLS.length, done = false;
      var timer = setTimeout(function () { if (!done) { done = true; resolve('slow'); } }, 10000);
      COLS.forEach(function (c) {
        var first = true;
        var q = c === 'audit' ? db.collection(c).orderBy('ts', 'desc').limit(500) : db.collection(c);
        q.onSnapshot(function (snap) {
          cache[c] = snap.docs.map(function (d) { var x = Object.assign({}, d.data()); x.id = d.id; return x; });
          if (first) { first = false; pending--; if (pending === 0 && !done) { done = true; clearTimeout(timer); resolve('ok'); } }
          emit();
        }, function (err) {
          console.warn('db', c, err && err.code);
          if (first) { first = false; pending--; if (pending === 0 && !done) { done = true; clearTimeout(timer); resolve('error'); } }
        });
      });
    });
  }

  /* ---------- Supabase ---------- */
  function sbErr(r) { if (r && r.error) { var e = new Error(r.error.message || 'Error de base de datos'); e.code = r.error.code; throw e; } return r; }
  function fetchCol(c) {
    var q = sb.from(TABLE[c]).select('id,data');
    if (c === 'audit') q = q.order('ts', { ascending: false }).limit(500);
    return q.then(function (r) {
      sbErr(r);
      cache[c] = (r.data || []).map(function (row) { var x = Object.assign({}, row.data); x.id = row.id; return x; });
    });
  }
  var timers = {};
  function refresh(c) { clearTimeout(timers[c]); timers[c] = setTimeout(function () { fetchCol(c).then(emit).catch(function (e) { console.warn(c, e); }); }, 250); }
  function subscribe() {
    if (channel) return;
    channel = sb.channel('crm-cambios');
    Object.keys(TABLE).forEach(function (c) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table: TABLE[c] }, function () { refresh(c); });
    });
    channel.subscribe();
    setInterval(function () { if (document.visibilityState === 'visible') Object.keys(TABLE).forEach(refresh); }, 60000);
  }
  function loadAll() {
    return Promise.all(Object.keys(TABLE).map(fetchCol)).then(function () { subscribe(); emit(); });
  }
  function profile() {
    return sb.auth.getUser().then(function (r) {
      var u = r && r.data && r.data.user; if (!u) return null;
      return sb.from('crm_users').select('id,cambiar_clave').eq('auth_id', u.id).maybeSingle().then(function (p) {
        sbErr(p); return p.data ? { id: p.data.id, cambiarClave: !!p.data.cambiar_clave } : null;
      });
    });
  }

  var Store = {
    mode: function () { return mode; },
    init: function () {
      if (cfg.supabaseUrl && cfg.supabaseAnonKey && root.supabase && root.supabase.createClient) {
        sb = root.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'aoraCRM-auth' } });
        mode = 'supabase';
        return sb.auth.getSession().then(function (r) {
          if (r.data && r.data.session) return loadAll().then(function () { return mode; });
          return mode;
        }).catch(function () { return mode; });
      }
      var c = root.claude;
      var p = (c && typeof c.use === 'function') ? withTimeout(c.use('db'), 8000) : Promise.resolve(null);
      return p.then(function (ns) {
        if (ns) { db = ns; mode = 'claude'; return initClaude().then(function () { return mode; }); }
        mode = 'local'; loadLocal(); return mode;
      }).catch(function () { mode = 'local'; loadLocal(); return mode; });
    },

    /* --- sesión con Supabase --- */
    profile: function () { return mode === 'supabase' ? profile() : Promise.resolve(null); },
    signIn: function (usuario, pass) {
      var email = usuario.indexOf('@') >= 0 ? usuario : usuario + '@' + (cfg.emailDomain || 'crm.aoramedical.com');
      return sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password: pass }).then(function (r) {
        sbErr(r);
        return sb.rpc('crm_vincular').then(function () { return profile(); });
      }).then(function (p) {
        if (!p) { return sb.auth.signOut().then(function () { var e = new Error('sin_perfil'); e.code = 'sin_perfil'; throw e; }); }
        return loadAll().then(function () { return p; });
      });
    },
    changePassword: function (pass) {
      return sb.auth.updateUser({ password: pass }).then(sbErr).then(function () { return sb.rpc('crm_clave_cambiada'); }).then(sbErr);
    },
    signOut: function () {
      if (channel) { try { sb.removeChannel(channel); } catch (e) {} channel = null; }
      Object.keys(TABLE).forEach(function (c) { cache[c] = []; });
      return sb.auth.signOut();
    },

    all: function (col) { return cache[col] || []; },
    get: function (col, id) { return (cache[col] || []).find(function (x) { return x.id === id; }) || null; },
    newId: uid,
    put: function (col, doc) {
      var d = clone(doc);
      if (!d.id) d.id = uid();
      var list = cache[col] || (cache[col] = []);
      var i = list.findIndex(function (x) { return x.id === d.id; });
      var prev = i >= 0 ? list[i] : null;
      if (i >= 0) list[i] = d; else list.push(d);
      var body = clone(d); delete body.id;
      if (mode === 'supabase') {
        emit();
        var row = { id: d.id, data: body };
        if (col === 'users' && body.email) row.email = String(body.email).toLowerCase();
        return sb.from(TABLE[col]).upsert(row).then(sbErr).then(function () { return d; }, function (e) {
          if (prev) list[list.indexOf(d)] = prev; else cache[col] = list.filter(function (x) { return x !== d; });
          emit(); throw e;
        });
      }
      if (mode === 'claude') { emit(); return db.collection(col).doc(d.id).set(body).then(function () { return d; }); }
      saveLocal(); emit();
      return Promise.resolve(d);
    },
    remove: function (col, id) {
      cache[col] = (cache[col] || []).filter(function (x) { return x.id !== id; });
      if (mode === 'supabase') { emit(); return sb.from(TABLE[col]).delete().eq('id', id).then(sbErr); }
      if (mode === 'claude') { emit(); return db.collection(col).doc(id).delete(); }
      saveLocal(); emit(); return Promise.resolve();
    },
    onChange: function (cb) { listeners.push(cb); },
    resetLocal: function () { try { localStorage.removeItem(KEY); } catch (e) {} loadLocal(); emit(); }
  };
  root.Store = Store;
})(this);
