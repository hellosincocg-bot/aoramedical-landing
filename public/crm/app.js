/* aoraMedical CRM — interfaz */
{
  const L = window.Logic, S = window.Store;
  const $app = document.getElementById('app');
  const $modal = document.getElementById('modal-root');
  const VIEWS = ['inicio', 'prospectos', 'clientes', 'cobros', 'comisiones', 'equipo', 'auditoria'];
  const ADMIN_VIEWS = ['cobros', 'equipo', 'auditoria'];
  const OPEN_STAGES = ['prospecto', 'demo', 'cotizacion', 'cierre'];
  const state = { login: { step: 'login', usuario: '', err: '', info: '' }, me: null, view: 'inicio', board: true, q: '', tipo: '', vend: '', week: null, loadNote: '', aud: '', accion: '' };

  /* ---------- utilidades ---------- */
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = L.money;
  const fdate = (d) => { if (!d) return '—'; const p = String(d).split('-'); return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : esc(d); };
  const today = L.today;
  const stageName = (k) => (L.ETAPAS.find((e) => e[0] === k) || [k, k])[1];
  const user = (id) => S.get('users', id);
  const uname = (id) => (user(id) || {}).nombre || 'Sin asignar';
  const initials = (n) => String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  const isAdmin = () => state.me && state.me.rol === 'admin';
  const toast = (msg) => { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2400); };
  const remember = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  const recall = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const ICON = {
    inicio: '<path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z"/>',
    prospectos: '<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="11" rx="1.5"/><rect x="17" y="4" width="4" height="7" rx="1.5"/>',
    clientes: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c2 .7 3.2 2.4 3.6 5.2"/>',
    cobros: '<rect x="2.5" y="5.5" width="19" height="13" rx="2"/><path d="M2.5 10h19M6.5 15h4"/>',
    comisiones: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    equipo: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.4 4.2-6.5 8-6.5s7 2.1 8 6.5"/>',
    auditoria: '<path d="M12 3 4 6v6c0 4.6 3.4 8.3 8 9 4.6-.7 8-4.4 8-9V6z"/><path d="m9 12 2 2 4-4"/>'
  };
  const icon = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;
  const NAV = { inicio: 'Inicio', prospectos: 'Prospectos', clientes: 'Clientes', cobros: 'Cobros', comisiones: 'Comisiones', equipo: 'Equipo', auditoria: 'Auditoría' };
  const navName = (v) => v === 'inicio' && isAdmin() ? 'Panel de control' : NAV[v];

  /* ---------- datos con permisos ---------- */
  const allLeads = () => S.all('leads');
  const myLeads = () => isAdmin() ? allLeads() : allLeads().filter((l) => l.vendedorId === state.me.id);
  const leadPays = (id) => S.all('payments').filter((p) => p.leadId === id).sort((a, b) => a.numero - b.numero);
  const myComms = () => {
    const all = L.buildCommissions(allLeads(), S.all('payments'));
    return isAdmin() ? all : all.filter((c) => c.vendedorId === state.me.id);
  };
  const nextPending = (id) => leadPays(id).find((p) => !p.cobrado) || null;
  const vendors = (onlyActive) => S.all('users').filter((u) => u.rol === 'vendedor' && (!onlyActive || u.activo !== false)).sort((a, b) => a.nombre.localeCompare(b.nombre));

  /* ---------- marco ---------- */
  function render() {
    if (!state.me || state.login.step === 'change') return renderLogin();
    if (!VIEWS.includes(state.view) || (ADMIN_VIEWS.includes(state.view) && !isAdmin())) state.view = 'inicio';
    const views = VIEWS.filter((v) => !ADMIN_VIEWS.includes(v) || isAdmin());
    const body = ({ inicio: isAdmin() ? vPanel : vInicio, prospectos: vProspectos, clientes: vClientes, cobros: vCobros, comisiones: vComisiones, equipo: vEquipo, auditoria: vAuditoria })[state.view]();
    $app.innerHTML = `<div class="shell">
      <aside class="side">
        <img class="logo" src="brand/logo-white.svg" alt="aoraMedical">
        <nav class="nav">${views.map((v) => `<a href="#${v}" class="${v === state.view ? 'on' : ''}">${icon(v)}${navName(v)}</a>`).join('')}</nav>
        <div class="me"><b>${esc(state.me.nombre)}</b><span>${esc(state.me.cargo || '')}</span><button type="button" data-act="logout">Cerrar sesión</button></div>
      </aside>
      <main class="main">${state.loadNote ? `<p class="banner">${esc(state.loadNote)}</p>` : ''}${body}</main>
    </div>`;
    afterRender();
  }

  function renderLogin() {
    const lg = state.login, create = lg.step === 'create', change = lg.step === 'change', sbm = S.mode() === 'supabase';
    $app.innerHTML = `<div class="login">
      <section class="art">
        <img class="logo" src="brand/logo-white.svg" alt="aoraMedical">
        <div class="bottom">
          <span class="chip">CRM de ventas</span>
          <h1>Vender es <span class="g">Aora</span><span class="dot">.</span></h1>
          <p class="lead-in">Prospectos, cobros y comisiones en un solo lugar.</p>
        </div>
      </section>
      <section class="pick"><div class="panel">
        <h1>${change ? 'Cambia tu contraseña' : create ? 'Crea tu contraseña' : 'Iniciar sesión'}</h1>
        ${state.loadNote ? `<p class="banner">${esc(state.loadNote)}</p>` : ''}
        <form class="lform" id="lform" novalidate>
          ${change ? `<p class="linfo">Hola, <b>${esc(state.me ? state.me.nombre : '')}</b>. Por seguridad, crea una contraseña nueva de al menos 8 caracteres.</p>` : ''}
          ${create ? `<p class="linfo">Es tu primer ingreso, <b>${esc((findUser(lg.usuario) || {}).nombre || '')}</b>. Crea una contraseña de al menos 6 caracteres.</p>` : ''}
          ${lg.info && !create ? `<p class="linfo">${esc(lg.info)}</p>` : ''}
          ${lg.err ? `<p class="lerr" role="alert">${esc(lg.err)}</p>` : ''}
          ${change ? '' : `<label>Usuario<input id="lu" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="${sbm ? 'Ej.: daniel o tu correo' : 'Ej.: daniel'}" value="${esc(lg.usuario)}" ${create ? 'readonly' : ''}></label>`}
          <label><span class="lrow"><span>${create || change ? 'Nueva contraseña' : 'Contraseña'}</span></span><span class="pw"><input id="lp" type="password" autocomplete="${create || change ? 'new-password' : 'current-password'}"><button type="button" data-eye="lp">Ver</button></span></label>
          ${create || change ? `<label>Repite la contraseña<span class="pw"><input id="lp2" type="password" autocomplete="new-password"><button type="button" data-eye="lp2">Ver</button></span></label>` : ''}
          ${change ? '' : '<label class="keep"><input type="checkbox" id="lk" checked> Mantener sesión iniciada en este equipo</label>'}
          <button class="lbtn" type="submit">${change ? 'Guardar y entrar' : create ? 'Crear contraseña y entrar' : 'Entrar'}</button>
          ${create ? '<button class="btn" type="button" data-act="loginback">Volver</button>' : ''}
        </form>
      </div></section>
    </div>`;
    const f = document.getElementById('lform');
    f.addEventListener('submit', (e) => { e.preventDefault(); doLogin(); });
    const ff = document.getElementById(create || change || lg.usuario ? 'lp' : 'lu'); if (ff) ff.focus();
  }

  const norm = (x) => String(x || '').trim().toLowerCase();
  const findUser = (u) => S.all('users').find((x) => norm(x.usuario || x.id) === norm(u)) || null;
  async function hashPass(salt, pass) {
    const data = new TextEncoder().encode(salt + ':' + pass);
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  async function doLogin() {
    const lg = state.login;
    if (S.mode() === 'supabase') return doLoginSupabase();
    const usuario = document.getElementById('lu').value.trim();
    const pass = document.getElementById('lp').value;
    const keep = document.getElementById('lk').checked;
    lg.usuario = usuario; lg.err = ''; lg.info = '';
    const u = findUser(usuario);
    if (!u || u.activo === false) { lg.err = 'Usuario o contraseña incorrectos.'; lg.step = 'login'; return renderLogin(); }
    const auth = S.get('auth', u.id);
    try {
      if (lg.step === 'create') {
        const p2 = document.getElementById('lp2').value;
        if (pass.length < 6) { lg.err = 'La contraseña debe tener al menos 6 caracteres.'; return renderLogin(); }
        if (pass !== p2) { lg.err = 'Las contraseñas no coinciden.'; return renderLogin(); }
        const salt = S.newId() + S.newId();
        await S.put('auth', { id: u.id, salt, hash: await hashPass(salt, pass), creado: new Date().toISOString() });
        return enter(u, keep, 'Creó su contraseña');
      }
      if (!auth) { lg.step = 'create'; return renderLogin(); }
      if (!pass) { lg.err = 'Escribe tu contraseña.'; return renderLogin(); }
      if ((await hashPass(auth.salt, pass)) !== auth.hash) { lg.err = 'Usuario o contraseña incorrectos.'; return renderLogin(); }
      return enter(u, keep, 'Inició sesión');
    } catch (e) { console.error(e); lg.err = 'No se pudo verificar la contraseña. Intenta de nuevo.'; return renderLogin(); }
  }
  async function doLoginSupabase() {
    const lg = state.login; lg.err = ''; lg.info = '';
    const pass = document.getElementById('lp').value;
    if (lg.step === 'change') {
      const p2 = document.getElementById('lp2').value;
      if (pass.length < 8) { lg.err = 'La contraseña debe tener al menos 8 caracteres.'; return renderLogin(); }
      if (pass !== p2) { lg.err = 'Las contraseñas no coinciden.'; return renderLogin(); }
      try { await S.changePassword(pass); } catch (e) { console.error(e); lg.err = 'No se pudo cambiar la contraseña. Intenta de nuevo.'; return renderLogin(); }
      state.login = { step: 'login', usuario: '', err: '', info: '' }; location.hash = 'inicio'; render(); log('Cambió su contraseña', ''); return;
    }
    const usuario = document.getElementById('lu').value.trim(); lg.usuario = usuario;
    if (!usuario || !pass) { lg.err = 'Escribe tu usuario y tu contraseña.'; return renderLogin(); }
    let p;
    try { p = await S.signIn(usuario, pass); }
    catch (e) { console.error(e); lg.err = e.code === 'sin_perfil' ? 'Tu usuario no tiene acceso al CRM. Pide acceso a la administración.' : 'Usuario o contraseña incorrectos.'; return renderLogin(); }
    const u = user(p.id);
    if (!u || u.activo === false) { await S.signOut(); lg.err = 'Tu usuario está inactivo. Pide acceso a la administración.'; return renderLogin(); }
    state.me = u;
    if (p.cambiarClave) { lg.step = 'change'; return renderLogin(); }
    state.login = { step: 'login', usuario: '', err: '', info: '' }; location.hash = 'inicio'; render(); log('Inició sesión', '');
  }

  function enter(u, keep, accion) {
    state.me = u; state.login = { step: 'login', usuario: '', err: '', info: '' };
    try { (keep ? localStorage : sessionStorage).setItem('aoraCRM:me', u.id); (keep ? sessionStorage : localStorage).removeItem('aoraCRM:me'); } catch (e) {}
    location.hash = 'inicio'; render(); log(accion, '');
  }

  /* ---------- Inicio ---------- */
  function vInicio() {
    const leads = myLeads();
    const open = leads.filter((l) => OPEN_STAGES.includes(l.etapa));
    const activos = leads.filter((l) => l.etapa === 'activo');
    const wk = L.weekStart(today());
    const comms = myComms();
    const weekTotal = comms.filter((c) => c.semana === wk).reduce((s, c) => s + c.monto, 0);
    const month = today().slice(0, 7);
    const ids = new Set(leads.map((l) => l.id));
    const cierresMes = S.all('payments').filter((p) => ids.has(p.leadId) && p.numero === 1 && p.cobrado && String(p.fechaCobro).slice(0, 7) === month).length;
    const max = Math.max(1, ...L.ETAPAS.map((e) => leads.filter((l) => l.etapa === e[0]).length));
    const acciones = open.filter((l) => l.proximaAccion && l.proximaAccion.fecha).sort((a, b) => a.proximaAccion.fecha.localeCompare(b.proximaAccion.fecha)).slice(0, 8);
    const limite = L.addDays(today(), 15);
    const renov = S.all('payments').filter((p) => ids.has(p.leadId) && !p.cobrado && p.fechaVencimiento <= limite).sort((a, b) => a.fechaVencimiento.localeCompare(b.fechaVencimiento)).slice(0, 8);
    return `<div class="head"><div><h1>Hola, ${esc(state.me.nombre.split(' ')[0])}</h1><p class="sub">${isAdmin() ? 'Resumen de toda la fuerza de ventas.' : 'Así va tu cartera hoy.'}</p></div>
      <button class="btn pri" type="button" data-act="new">+ Nuevo prospecto</button></div>
    <section class="kpis">
      <div class="card kpi hero"><span class="l">Comisiones de esta semana</span><span class="v">${money(weekTotal)}</span><span class="l">Semana del ${fdate(wk)}</span></div>
      <div class="card kpi"><span class="l">Prospectos abiertos</span><span class="v">${open.length}</span></div>
      <div class="card kpi"><span class="l">Clientes activos</span><span class="v">${activos.length}</span></div>
      <div class="card kpi"><span class="l">Ventas cobradas este mes</span><span class="v">${cierresMes}</span></div>
    </section>
    <section class="grid2">
      <div class="card"><h2>Embudo de ventas</h2><div class="funnel">${L.ETAPAS.map((e) => { const n = leads.filter((l) => l.etapa === e[0]).length; return `<div class="frow"><span>${e[1]}</span><span class="fbar"><i style="width:${Math.round(n / max * 100)}%;${e[0] === 'perdido' ? 'background:#C9D5D0' : e[0] === 'activo' ? 'background:#09324A' : ''}"></i></span><span class="num">${n}</span></div>`; }).join('')}</div></div>
      <div class="card"><h2>Próximas acciones</h2>${acciones.length ? `<div class="list">${acciones.map((l) => `<div class="item"><div><button class="linkish t" data-open="${esc(l.id)}" type="button">${esc(l.nombre)}</button><p class="hint">${esc(l.proximaAccion.texto || 'Seguimiento')}</p></div><span class="num ${l.proximaAccion.fecha < today() ? 'late' : ''}">${fdate(l.proximaAccion.fecha)}</span></div>`).join('')}</div>` : '<p class="empty">No hay acciones pendientes. Agrega una próxima acción en la ficha de cada prospecto.</p>'}</div>
    </section>
    <section class="card"><h2>Pagos por vencer (15 días)</h2>${renov.length ? `<div class="list">${renov.map((p) => { const l = S.get('leads', p.leadId) || {}; return `<div class="item"><div><button class="linkish t" data-open="${esc(l.id)}" type="button">${esc(l.nombre)}</button><p class="hint">Pago n.º ${p.numero} · ${esc(L.PLANES[l.plan] || '')}</p></div><span class="num ${p.fechaVencimiento < today() ? 'late' : ''}">${money(p.monto)} · ${fdate(p.fechaVencimiento)}</span></div>`; }).join('')}</div>` : '<p class="empty">No hay pagos por vencer en los próximos 15 días.</p>'}</section>`;
  }


  /* ---------- Panel de control (dirección) ---------- */
  const monthly = (l) => l.plan === 'anual' ? l.precio / 12 : l.plan === 'trimestral' ? l.precio / 3 : l.precio;
  function vPanel() {
    const leads = allLeads(), pays = S.all('payments');
    const t = today(), month = t.slice(0, 7), wk = L.weekStart(t);
    const activos = leads.filter((l) => l.etapa === 'activo');
    const mrr = activos.reduce((s, l) => s + (Number(monthly(l)) || 0), 0);
    const cobradoMes = pays.filter((p) => p.cobrado && String(p.fechaCobro).slice(0, 7) === month).reduce((s, p) => s + (Number(p.monto) || 0), 0);
    const vencidos = pays.filter((p) => !p.cobrado && p.fechaVencimiento < t && S.get('leads', p.leadId));
    const comms = L.buildCommissions(leads, pays);
    const porPagar = comms.filter((c) => !((S.get('payouts', `${c.vendedorId}_${c.semana}`) || {}).pagado)).reduce((s, c) => s + c.monto, 0);
    const open = leads.filter((l) => OPEN_STAGES.includes(l.etapa));
    const limite = L.addDays(t, -14);
    const alerts = [];
    vencidos.forEach((p) => { const l = S.get('leads', p.leadId); alerts.push({ lvl: 'bad', t: 'Pago vencido', d: `${l.nombre} · pago n.º ${p.numero} · ${money(p.monto)} · venció ${fdate(p.fechaVencimiento)}`, id: l.id, who: l.vendedorId }); });
    open.filter((l) => l.etapa === 'cierre').forEach((l) => alerts.push({ lvl: 'warn', t: 'Cierre sin cobrar', d: `${l.nombre} · primer pago pendiente`, id: l.id, who: l.vendedorId }));
    open.filter((l) => l.proximaAccion && l.proximaAccion.fecha < t).forEach((l) => alerts.push({ lvl: 'warn', t: 'Acción vencida', d: `${l.nombre} · ${l.proximaAccion.texto || 'seguimiento'} (${fdate(l.proximaAccion.fecha)})`, id: l.id, who: l.vendedorId }));
    open.filter((l) => !l.proximaAccion).forEach((l) => alerts.push({ lvl: '', t: 'Sin próxima acción', d: l.nombre, id: l.id, who: l.vendedorId }));
    open.filter((l) => (l.actualizado || l.creado || t) < limite).forEach((l) => alerts.push({ lvl: '', t: 'Sin movimiento en 14 días', d: `${l.nombre} · ${stageName(l.etapa)}`, id: l.id, who: l.vendedorId }));
    const team = vendors().map((u) => {
      const ls = leads.filter((l) => l.vendedorId === u.id);
      const ids = new Set(ls.map((l) => l.id));
      return { u,
        abiertos: ls.filter((l) => OPEN_STAGES.includes(l.etapa)).length,
        avanzados: ls.filter((l) => l.etapa === 'demo' || l.etapa === 'cotizacion').length,
        activos: ls.filter((l) => l.etapa === 'activo').length,
        cobrado: pays.filter((p) => ids.has(p.leadId) && p.cobrado && String(p.fechaCobro).slice(0, 7) === month).reduce((s, p) => s + (Number(p.monto) || 0), 0),
        comision: comms.filter((c) => c.vendedorId === u.id && c.semana === wk).reduce((s, c) => s + c.monto, 0),
        vencidas: ls.filter((l) => OPEN_STAGES.includes(l.etapa) && l.proximaAccion && l.proximaAccion.fecha < t).length };
    }).filter((r) => r.u.activo !== false || r.abiertos || r.activos);
    const max = Math.max(1, ...L.ETAPAS.map((e) => leads.filter((l) => l.etapa === e[0]).length));
    const act = S.all('audit').slice().sort((a, b) => String(b.ts).localeCompare(String(a.ts))).slice(0, 8);
    const lvl = { bad: 'bad', warn: 'warn', '': '' };
    return `<div class="head"><div><h1>Panel de control</h1><p class="sub">Coordinación, control y auditoría de la fuerza de ventas · ${esc(state.me.nombre)}, ${esc(state.me.cargo || '')}</p></div>
      <button class="btn pri" type="button" data-goto="auditoria">Ver auditoría</button></div>
    <section class="kpis">
      <div class="card kpi hero"><span class="l">Ingreso recurrente mensual</span><span class="v">${money(mrr)}</span><span class="l">${activos.length} clientes activos</span></div>
      <div class="card kpi"><span class="l">Cobrado este mes</span><span class="v">${money(cobradoMes)}</span><span class="l">sin IVA</span></div>
      <div class="card kpi"><span class="l">Pagos vencidos</span><span class="v" style="${vencidos.length ? 'color:#B3261E' : ''}">${vencidos.length}</span><span class="l">${money(vencidos.reduce((s, p) => s + (Number(p.monto) || 0), 0))} por cobrar</span></div>
      <div class="card kpi"><span class="l">Comisiones por pagar</span><span class="v">${money(porPagar)}</span><span class="l">acumulado sin marcar</span></div>
    </section>
    <section class="card scroll"><div class="row-h"><h2>Desempeño del equipo</h2><span class="hint">Mes en curso · comisión de esta semana</span></div>
      <table><thead><tr><th>Vendedor</th><th class="r">Prospectos abiertos</th><th class="r">En demo o cotización</th><th class="r">Clientes activos</th><th class="r">Cobrado del mes</th><th class="r">Comisión semana</th><th class="r">Acciones vencidas</th><th></th></tr></thead>
      <tbody>${team.map((r) => `<tr><td><b>${esc(r.u.nombre)}</b>${r.u.activo === false ? ' <span class="pill bad">Inactivo</span>' : ''}</td><td class="r num">${r.abiertos}</td><td class="r num">${r.avanzados}</td><td class="r num">${r.activos}</td><td class="r num">${money(r.cobrado)}</td><td class="r num">${money(r.comision)}</td><td class="r num ${r.vencidas ? 'late' : ''}">${r.vencidas}</td><td class="r"><button class="btn sm" type="button" data-goto="prospectos" data-vend="${esc(r.u.id)}">Ver cartera</button></td></tr>`).join('')}</tbody></table></section>
    <section class="grid2">
      <div class="card"><div class="row-h"><h2>Alertas de control</h2><span class="pill ${alerts.some((a) => a.lvl === 'bad') ? 'bad' : alerts.length ? 'warn' : 'ok'}">${alerts.length ? alerts.length + ' por revisar' : 'Todo en orden'}</span></div>
        ${alerts.length ? `<div class="list">${alerts.slice(0, 12).map((a) => `<div class="item"><div><span class="pill ${lvl[a.lvl]}">${esc(a.t)}</span><p style="margin-top:4px"><button type="button" class="linkish" data-open="${esc(a.id)}">${esc(a.d)}</button></p></div><span class="hint">${esc(uname(a.who))}</span></div>`).join('')}</div>` : '<p class="empty">No hay pagos vencidos ni prospectos descuidados.</p>'}</div>
      <div class="card"><h2>Embudo general</h2><div class="funnel">${L.ETAPAS.map((e) => { const n = leads.filter((l) => l.etapa === e[0]).length; return `<div class="frow"><span>${e[1]}</span><span class="fbar"><i style="width:${Math.round(n / max * 100)}%;${e[0] === 'perdido' ? 'background:#C9D5D0' : ''}"></i></span><span class="num">${n}</span></div>`; }).join('')}</div></div>
    </section>
    <section class="card"><div class="row-h"><h2>Actividad reciente</h2><button class="btn sm" type="button" data-goto="auditoria">Ver todo</button></div>
      ${act.length ? `<div class="list">${act.map((a) => `<div class="item"><div><b>${esc(uname(a.userId))}</b> · ${esc(a.accion)}<p class="hint">${esc(a.detalle)}</p></div><span class="hint num">${esc(fstamp(a.ts))}</span></div>`).join('')}</div>` : '<p class="empty">Todavía no hay actividad registrada.</p>'}</section>`;
  }

  /* ---------- Auditoría ---------- */
  function fstamp(ts) { const d = new Date(ts); if (isNaN(d)) return ''; const p = (n) => String(n).padStart(2, '0'); return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`; }
  function vAuditoria() {
    const all = S.all('audit').slice().sort((a, b) => String(b.ts).localeCompare(String(a.ts)));
    const acciones = Array.from(new Set(all.map((a) => a.accion))).sort();
    const list = all.filter((a) => (!state.aud || a.userId === state.aud) && (!state.accion || a.accion === state.accion)).slice(0, 300);
    return `<div class="head"><div><h1>Auditoría</h1><p class="sub">Registro de quién hizo qué y cuándo: cambios de etapa, cierres, cobros, comisiones y equipo.</p></div></div>
    <div class="tools">
      <select id="faud" aria-label="Usuario"><option value="">Todos los usuarios</option>${S.all('users').slice().sort((a, b) => a.nombre.localeCompare(b.nombre)).map((u) => `<option value="${esc(u.id)}" ${state.aud === u.id ? 'selected' : ''}>${esc(u.nombre)}</option>`).join('')}</select>
      <select id="faccion" aria-label="Acción"><option value="">Todas las acciones</option>${acciones.map((a) => `<option value="${esc(a)}" ${state.accion === a ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select>
      <span class="hint">${list.length} registros</span>
    </div>
    ${list.length ? `<section class="card scroll"><table><thead><tr><th>Fecha y hora</th><th>Usuario</th><th>Acción</th><th>Detalle</th></tr></thead><tbody>${list.map((a) => `<tr><td class="num">${esc(fstamp(a.ts))}</td><td>${esc(uname(a.userId))}</td><td><span class="pill">${esc(a.accion)}</span></td><td>${esc(a.detalle)}</td></tr>`).join('')}</tbody></table></section>` : '<p class="card empty">No hay registros con estos filtros.</p>'}`;
  }

  /* ---------- Prospectos ---------- */
  function filtered() {
    const q = state.q.trim().toLowerCase();
    return myLeads().filter((l) => (!q || [l.nombre, l.contacto, l.ciudad, l.telefono, l.correo].join(' ').toLowerCase().includes(q))
      && (!state.tipo || l.tipo === state.tipo) && (!state.vend || l.vendedorId === state.vend));
  }
  function vProspectos() {
    const list = filtered();
    const tools = `<div class="tools">
      <input type="search" id="q" placeholder="Buscar nombre, contacto o ciudad" value="${esc(state.q)}" aria-label="Buscar">
      <select id="ftipo" aria-label="Tipo de cliente"><option value="">Todos los tipos</option>${Object.entries(L.TIPOS).map(([k, v]) => `<option value="${k}" ${state.tipo === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
      ${isAdmin() ? `<select id="fvend" aria-label="Vendedor"><option value="">Todos los vendedores</option>${vendors().map((u) => `<option value="${esc(u.id)}" ${state.vend === u.id ? 'selected' : ''}>${esc(u.nombre)}</option>`).join('')}</select>` : ''}
      <span class="seg" role="group" aria-label="Vista"><button type="button" data-board="1" class="${state.board ? 'on' : ''}">Tablero</button><button type="button" data-board="0" class="${state.board ? '' : 'on'}">Lista</button></span>
    </div>`;
    const card = (l) => `<button type="button" class="lead" draggable="true" data-open="${esc(l.id)}" data-drag="${esc(l.id)}">
      <span class="t">${esc(l.nombre)}</span>
      <span class="meta"><span class="pill ${esc(l.tipo)}">${esc(L.TIPOS[l.tipo] || '')}</span>${l.precio ? `<span class="num">${money(l.precio)}</span>` : ''}</span>
      <span class="meta"><span>${isAdmin() ? esc(uname(l.vendedorId)) : esc(l.ciudad || '')}</span>${l.proximaAccion && l.proximaAccion.fecha ? `<span class="${l.proximaAccion.fecha < today() ? 'late' : ''}">${fdate(l.proximaAccion.fecha)}</span>` : ''}</span>
    </button>`;
    const board = `<div class="board">${L.ETAPAS.map(([k, n]) => { const items = list.filter((l) => l.etapa === k); return `<section class="col" data-drop="${k}" aria-label="${n}"><div class="colh"><span>${n}</span><span class="n">${items.length}</span></div>${items.map(card).join('') || '<p class="hint" style="padding:6px">Sin prospectos</p>'}</section>`; }).join('')}</div>
      <p class="hint">Arrastra una ficha a otra columna para cambiar su etapa. Un prospecto pasa a «Cliente activo» cuando se cobra su primer pago.</p>`;
    const table = list.length ? `<div class="card scroll"><table><thead><tr><th>Nombre</th><th>Tipo</th><th>Etapa</th>${isAdmin() ? '<th>Vendedor</th>' : ''}<th>Próxima acción</th><th class="r">Plan</th></tr></thead><tbody>${list.sort((a, b) => a.nombre.localeCompare(b.nombre)).map((l) => `<tr class="click" data-open="${esc(l.id)}"><td><b>${esc(l.nombre)}</b><br><span class="hint">${esc(l.contacto || '')}</span></td><td><span class="pill ${esc(l.tipo)}">${esc(L.TIPOS[l.tipo] || '')}</span></td><td>${esc(stageName(l.etapa))}</td>${isAdmin() ? `<td>${esc(uname(l.vendedorId))}</td>` : ''}<td>${l.proximaAccion && l.proximaAccion.fecha ? `<span class="num ${l.proximaAccion.fecha < today() ? 'late' : ''}">${fdate(l.proximaAccion.fecha)}</span>` : '—'}</td><td class="r">${l.plan ? `${esc(L.PLANES[l.plan])} · <span class="num">${money(l.precio)}</span>` : '—'}</td></tr>`).join('')}</tbody></table></div>` : '<p class="card empty">No hay prospectos con estos filtros.</p>';
    return `<div class="head"><div><h1>Prospectos</h1><p class="sub">${list.length} en total</p></div><button class="btn pri" type="button" data-act="new">+ Nuevo prospecto</button></div>${tools}${state.board ? board : table}`;
  }

  /* ---------- Clientes ---------- */
  function vClientes() {
    const list = myLeads().filter((l) => l.etapa === 'activo').sort((a, b) => a.nombre.localeCompare(b.nombre));
    return `<div class="head"><div><h1>Clientes activos</h1><p class="sub">${list.length} clientes con su primer pago cobrado</p></div></div>
    ${list.length ? `<div class="card scroll"><table><thead><tr><th>Cliente</th><th>Tipo</th><th>Plan</th>${isAdmin() ? '<th>Vendedor</th>' : ''}<th>Próximo pago</th><th class="r">Crédito por referidos</th></tr></thead><tbody>${list.map((l) => { const np = nextPending(l.id); const cr = L.referralBalance(allLeads(), S.all('payments'), l.id); return `<tr class="click" data-open="${esc(l.id)}"><td><b>${esc(l.nombre)}</b><br><span class="hint">${esc(l.contacto || '')}</span></td><td><span class="pill ${esc(l.tipo)}">${esc(L.TIPOS[l.tipo])}</span></td><td>${esc(L.PLANES[l.plan] || '—')} · <span class="num">${money(l.precio)}</span></td>${isAdmin() ? `<td>${esc(uname(l.vendedorId))}</td>` : ''}<td>${np ? `<span class="num ${np.fechaVencimiento < today() ? 'late' : ''}">${fdate(np.fechaVencimiento)}</span>` : '—'}</td><td class="r num">${cr > 0 ? money(cr) : '—'}</td></tr>`; }).join('')}</tbody></table></div>` : '<p class="card empty">Aún no hay clientes activos. Un prospecto se vuelve cliente cuando se cobra su primer pago.</p>'}`;
  }

  /* ---------- Cobros (administración) ---------- */
  function vCobros() {
    const pays = S.all('payments');
    const pend = pays.filter((p) => !p.cobrado && S.get('leads', p.leadId)).sort((a, b) => a.fechaVencimiento.localeCompare(b.fechaVencimiento));
    const done = pays.filter((p) => p.cobrado && S.get('leads', p.leadId)).sort((a, b) => String(b.fechaCobro).localeCompare(String(a.fechaCobro))).slice(0, 30);
    const row = (p, act) => { const l = S.get('leads', p.leadId); const c = L.paymentCommission(l, Object.assign({}, p, { cobrado: true })); return `<tr><td><button type="button" class="linkish t" data-open="${esc(l.id)}">${esc(l.nombre)}</button><br><span class="hint">${esc(uname(l.vendedorId))}</span></td><td>N.º ${p.numero} · ${esc(L.PLANES[l.plan] || '')}</td><td class="num ${!p.cobrado && p.fechaVencimiento < today() ? 'late' : ''}">${fdate(p.cobrado ? p.fechaCobro : p.fechaVencimiento)}</td><td class="r num">${money(p.monto)}</td><td class="r num">${l.origen === 'referido' ? '<span class="hint">Referido</span>' : money(c.vendor)}</td><td class="r">${act}</td></tr>`; };
    return `<div class="head"><div><h1>Cobros</h1><p class="sub">Marca los pagos cobrados: así se calculan las comisiones y se crea el siguiente pago.</p></div></div>
    <section class="card scroll"><h2>Pagos pendientes</h2>${pend.length ? `<table><thead><tr><th>Cliente</th><th>Pago</th><th>Vence</th><th class="r">Monto</th><th class="r">Comisión</th><th></th></tr></thead><tbody>${pend.map((p) => row(p, `<button class="btn sm pri" type="button" data-pay="${esc(p.id)}">Marcar cobrado</button>`)).join('')}</tbody></table>` : '<p class="empty">No hay pagos pendientes. Se crean al pasar un prospecto a «Cierre».</p>'}</section>
    <section class="card scroll"><h2>Últimos cobros</h2>${done.length ? `<table><thead><tr><th>Cliente</th><th>Pago</th><th>Cobrado</th><th class="r">Monto</th><th class="r">Comisión</th><th></th></tr></thead><tbody>${done.map((p) => row(p, `<button class="btn sm" type="button" data-unpay="${esc(p.id)}">Deshacer</button>`)).join('')}</tbody></table>` : '<p class="empty">Todavía no hay cobros registrados.</p>'}</section>`;
  }

  /* ---------- Comisiones ---------- */
  const inRange = (d) => d >= state.range.from && d <= state.range.to;
  const isWeek = () => L.weekStart(state.range.from) === state.range.from && L.addDays(state.range.from, 6) === state.range.to;
  const rangeLabel = () => isWeek() ? `Semana del ${fdate(state.range.from)} al ${fdate(state.range.to)}` : state.range.from === state.range.to ? `${fdate(state.range.from)}` : `Del ${fdate(state.range.from)} al ${fdate(state.range.to)}`;
  function rangeCtl() {
    return `<div class="rangectl" role="group" aria-label="Período">
      <button type="button" class="rbtn" data-shift="-1" aria-label="Período anterior"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg></button>
      <button type="button" class="rmain" data-act="cal"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg><span>${esc(rangeLabel())}</span></button>
      <button type="button" class="rbtn" data-shift="1" aria-label="Período siguiente"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button>
    </div>`;
  }
  function vComisiones() {
    if (!state.range) { const w = L.weekStart(today()); state.range = { from: w, to: L.addDays(w, 6) }; }
    const comms = myComms();
    const inR = comms.filter((c) => inRange(c.fechaCobro));
    const week = isWeek(), wk = state.range.from;
    const detail = (items) => items.length ? `<table><thead><tr><th>Cliente</th><th>Tipo de comisión</th><th>Cobrado</th><th class="r">Comisión</th></tr></thead><tbody>${items.map((c) => { const l = S.get('leads', c.leadId) || {}; return `<tr><td>${esc(l.nombre)}</td><td>${c.kind === 'primera' ? 'Primera venta' : 'Renovación'} · ${esc(L.PLANES[l.plan] || '')}</td><td class="num">${fdate(c.fechaCobro)}</td><td class="r num">${money(c.monto)}</td></tr>`; }).join('')}</tbody><tfoot><tr><td colspan="3">Total</td><td class="r num">${money(items.reduce((s, c) => s + c.monto, 0))}</td></tr></tfoot></table>` : '<p class="empty">Sin comisiones en este período.</p>';
    const payout = (vid, w) => S.get('payouts', `${vid}_${w || wk}`);
    if (!isAdmin()) {
      const total = inR.reduce((s, c) => s + c.monto, 0);
      const po = week ? payout(state.me.id) : null;
      const weeks = Array.from(new Set(comms.map((c) => c.semana))).sort().reverse();
      return `<div class="head"><div><h1>Mis comisiones</h1><p class="sub">Se pagan cada semana, sobre lo efectivamente cobrado.</p></div>${rangeCtl()}</div>
      <section class="kpis"><div class="card kpi hero"><span class="l">${esc(rangeLabel())}</span><span class="v">${money(total)}</span><span class="l">${!week ? `${inR.length} comisiones en el período` : po && po.pagado ? `Pagada el ${fdate(po.fecha)}` : total > 0 ? 'Pendiente de pago' : 'Sin comisiones'}</span></div>
      <div class="card kpi"><span class="l">Acumulado histórico</span><span class="v">${money(comms.reduce((s, c) => s + c.monto, 0))}</span></div></section>
      <section class="card scroll"><h2>Detalle del período</h2>${detail(inR)}</section>
      <section class="card"><h2>Por semana</h2>${weeks.length ? `<div class="list">${weeks.map((w) => { const t = comms.filter((c) => c.semana === w).reduce((s, c) => s + c.monto, 0); const p = payout(state.me.id, w); return `<div class="item"><button type="button" class="linkish" data-setweek="${w}">Semana del ${fdate(w)} al ${fdate(L.addDays(w, 6))}</button><span class="tools"><span class="pill ${p && p.pagado ? 'ok' : 'warn'}">${p && p.pagado ? 'Pagada' : 'Pendiente'}</span><span class="num">${money(t)}</span></span></div>`; }).join('')}</div>` : '<p class="empty">Todavía no hay comisiones.</p>'}</section>`;
    }
    const byV = vendors().map((u) => ({ u, items: inR.filter((c) => c.vendedorId === u.id) })).filter((x) => x.items.length || x.u.activo !== false);
    const total = inR.reduce((s, c) => s + c.monto, 0);
    return `<div class="head"><div><h1>${week ? 'Corte semanal de comisiones' : 'Comisiones del período'}</h1><p class="sub">${esc(rangeLabel())} · sobre pagos cobrados.</p></div>${rangeCtl()}</div>
    ${week ? '' : '<p class="callout">Para marcar comisiones como pagadas, elige una semana completa (de lunes a domingo).</p>'}
    <section class="kpis"><div class="card kpi hero"><span class="l">Total del período</span><span class="v">${money(total)}</span><span class="l">${inR.length} comisiones</span></div>
      ${week ? `<div class="card kpi"><span class="l">Pagadas</span><span class="v">${money(byV.filter((x) => (payout(x.u.id) || {}).pagado).reduce((s, x) => s + x.items.reduce((a, c) => a + c.monto, 0), 0))}</span></div>` : ''}</section>
    <section class="card scroll"><table class="stack"><thead><tr><th>Vendedor</th><th class="r">Comisiones</th><th class="r">Total</th>${week ? '<th>Estado</th>' : ''}<th></th></tr></thead><tbody>${byV.map(({ u, items }) => { const t = items.reduce((s, c) => s + c.monto, 0); const po = payout(u.id); return `<tr><td><b>${esc(u.nombre)}</b></td><td class="r num">${items.length}</td><td class="r num">${money(t)}</td>${week ? `<td>${t <= 0 ? '<span class="pill">Sin comisiones</span>' : po && po.pagado ? `<span class="pill ok">Pagada ${fdate(po.fecha)}</span>` : '<span class="pill warn">Pendiente</span>'}</td>` : ''}<td class="r">${t > 0 ? `<span class="tools" style="justify-content:flex-end"><button class="btn sm" type="button" data-detail="${esc(u.id)}">Ver detalle</button>${week ? (po && po.pagado ? `<button class="btn sm" type="button" data-unpayout="${esc(u.id)}">Desmarcar</button>` : `<button class="btn sm pri" type="button" data-payout="${esc(u.id)}">Marcar pagada</button>`) : ''}</span>` : ''}</td></tr>`; }).join('')}</tbody></table></section>`;
  }

  /* ---------- Calendario ---------- */
  const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  function openCal() {
    const cal = { from: state.range.from, to: state.range.to, view: state.range.from.slice(0, 7) + '-01', picking: false };
    const draw = () => {
      const [y, m] = cal.view.split('-').map(Number);
      const first = `${y}-${String(m).padStart(2, '0')}-01`;
      const start = L.weekStart(first);
      let cells = '';
      for (let i = 0; i < 42; i++) {
        const d = L.addDays(start, i);
        const out = Number(d.slice(5, 7)) !== m;
        if (i === 35 && out) break;
        const sel = cal.to ? d >= cal.from && d <= cal.to : d === cal.from;
        const edge = d === cal.from || d === cal.to;
        cells += `<button type="button" class="cd${out ? ' out' : ''}${sel ? ' in' : ''}${edge ? ' edge' : ''}${d === today() ? ' today' : ''}" data-day="${d}" aria-pressed="${sel}">${Number(d.slice(8))}</button>`;
      }
      const prev = L.addPeriod(first, 'mensual').slice(0, 0) || null;
      $modal.querySelector('#calbody').innerHTML = `
        <div class="calnav"><button type="button" class="rbtn dark" data-cm="-1" aria-label="Mes anterior"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg></button><b>${MESES[m - 1]} ${y}</b><button type="button" class="rbtn dark" data-cm="1" aria-label="Mes siguiente"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button></div>
        <div class="cgrid">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d) => `<span class="cw">${d}</span>`).join('')}${cells}</div>
        <p class="hint" style="text-align:center">${cal.picking ? 'Ahora toca el último día del rango, o «Aplicar» para usar esa semana.' : 'Toca un día para elegir su semana, o dos días para un rango.'}</p>
        <p class="calsel">${cal.to ? `${fdate(cal.from)} — ${fdate(cal.to)}` : `Semana del ${fdate(L.weekStart(cal.from))}`}</p>`;
      void prev;
    };
    const presets = [['Esta semana', () => { const w = L.weekStart(today()); return [w, L.addDays(w, 6)]; }], ['Semana pasada', () => { const w = L.addDays(L.weekStart(today()), -7); return [w, L.addDays(w, 6)]; }], ['Este mes', () => { const f = today().slice(0, 8) + '01'; return [f, L.addDays(L.addPeriod(f, 'mensual'), -1)]; }], ['Mes pasado', () => { const f = L.addPeriod(today().slice(0, 8) + '01', 'mensual'); const p = (() => { const [yy, mm] = today().split('-').map(Number); const d = new Date(yy, mm - 2, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`; })(); void f; return [p, L.addDays(today().slice(0, 8) + '01', -1)]; }]];
    openModal('Elegir fechas', `<div class="presets">${presets.map((p, i) => `<button type="button" class="chipbtn" data-preset="${i}">${p[0]}</button>`).join('')}</div><div id="calbody" class="cal"></div>`, `<button class="btn" type="button" data-close="1">Cancelar</button><button class="btn pri" type="button" id="calok">Aplicar</button>`, true);
    draw();
    $modal.querySelector('.dlg').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.cm) { e.stopPropagation(); const [y, m] = cal.view.split('-').map(Number); const d = new Date(y, m - 1 + Number(b.dataset.cm), 1); cal.view = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`; draw(); }
      else if (b.dataset.day) { e.stopPropagation(); const d = b.dataset.day; if (!cal.picking) { cal.from = d; cal.to = null; cal.picking = true; } else { if (d < cal.from) { cal.to = cal.from; cal.from = d; } else cal.to = d; cal.picking = false; } draw(); }
      else if (b.dataset.preset) { e.stopPropagation(); const [f, t] = presets[Number(b.dataset.preset)][1](); cal.from = f; cal.to = t; cal.picking = false; cal.view = f.slice(0, 7) + '-01'; draw(); }
      else if (b.id === 'calok') { e.stopPropagation(); if (!cal.to) { const w = L.weekStart(cal.from); cal.from = w; cal.to = L.addDays(w, 6); } state.range = { from: cal.from, to: cal.to }; closeModal(); }
    });
  }

  /* ---------- Equipo ---------- */
  function vEquipo() {
    const us = S.all('users').slice().sort((a, b) => (a.rol === b.rol ? a.nombre.localeCompare(b.nombre) : a.rol === 'admin' ? -1 : 1));
    return `<div class="head"><div><h1>Equipo</h1><p class="sub">Administración y fuerza de ventas.</p></div><button class="btn pri" type="button" data-act="newuser">+ Agregar vendedor</button></div>
    ${S.mode() === 'supabase' ? '<p class="callout">Las cuentas de acceso y el restablecimiento de contraseñas se gestionan en Supabase (Authentication › Users) con el correo de cada persona.</p>' : ''}
    <section class="card scroll"><table><thead><tr><th>Nombre</th><th>Usuario</th><th>Cargo</th><th>Rol</th><th class="r">Prospectos</th><th class="r">Clientes</th><th>Estado</th><th></th></tr></thead><tbody>${us.map((u) => { const ls = allLeads().filter((l) => l.vendedorId === u.id); return `<tr><td><b>${esc(u.nombre)}</b></td><td class="num">${esc(u.usuario || u.id)}</td><td>${esc(u.cargo || '')}</td><td>${u.rol === 'admin' ? 'Administración' : 'Vendedor'}</td><td class="r num">${ls.filter((l) => OPEN_STAGES.includes(l.etapa)).length}</td><td class="r num">${ls.filter((l) => l.etapa === 'activo').length}</td><td>${u.activo === false ? '<span class="pill bad">Inactivo</span>' : '<span class="pill ok">Activo</span>'}</td><td class="r"><span class="tools" style="justify-content:flex-end">${S.mode() === 'supabase' ? '' : S.get('auth', u.id) ? `<button class="btn sm" type="button" data-resetpw="${esc(u.id)}">Restablecer contraseña</button>` : '<span class="pill warn">Sin contraseña</span>'}${u.rol === 'vendedor' ? `<button class="btn sm" type="button" data-toggleuser="${esc(u.id)}">${u.activo === false ? 'Activar' : 'Desactivar'}</button>` : ''}</span></td></tr>`; }).join('')}</tbody></table></section>`;
  }

  /* ---------- diálogos ---------- */
  function openModal(title, body, foot, small) {
    $modal.innerHTML = `<div class="ov" data-close="1"><div class="dlg ${small ? 'sm' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="dh"><h2>${esc(title)}</h2><button type="button" data-close="1" aria-label="Cerrar">×</button></div><form class="db" id="mform" novalidate>${body}</form><div class="df">${foot}</div></div></div>`;
    const first = $modal.querySelector('input,select,textarea');
    if (first) first.focus();
  }
  const closeModal = () => { $modal.innerHTML = ''; if (state.me) render(); };
  function confirmBox(msg, okLabel) {
    return new Promise((res) => {
      openModal('Confirmar', `<p>${esc(msg)}</p>`, `<button class="btn" type="button" data-close="1">Cancelar</button><button class="btn pri" type="button" id="okc">${esc(okLabel || 'Confirmar')}</button>`, true);
      $modal.querySelector('#okc').onclick = () => { closeModal(); res(true); };
      $modal.querySelectorAll('button[data-close]').forEach((b) => b.addEventListener('click', () => res(false)));
      const ov = $modal.querySelector('.ov'); ov.addEventListener('click', (ev) => { if (ev.target === ov) res(false); });
    });
  }
  const val = (id) => { const e = $modal.querySelector('#' + id); return e ? e.value.trim() : ''; };
  const opts = (obj, cur) => Object.entries(obj).map(([k, v]) => `<option value="${k}" ${cur === k ? 'selected' : ''}>${esc(v)}</option>`).join('');

  function openLead(id) {
    const l = id ? S.get('leads', id) : { etapa: 'prospecto', tipo: 'medico', origen: 'vendedor', vendedorId: isAdmin() ? '' : state.me.id, notas: [] };
    if (!l) return;
    const clients = allLeads().filter((x) => x.etapa === 'activo' && x.id !== l.id).sort((a, b) => a.nombre.localeCompare(b.nombre));
    const pays = id ? leadPays(id) : [];
    const rates = l.plan ? L.commissionRates(l.tipo, l.plan, l.precio) : null;
    const notes = (l.notas || []).slice().reverse();
    const body = `<div class="form">
      <label class="f full">Nombre del médico, consultorio o clínica<input id="nombre" required value="${esc(l.nombre)}"></label>
      <label class="f">Tipo de cliente<select id="tipo">${opts(L.TIPOS, l.tipo)}</select></label>
      <label class="f">Etapa<select id="etapa" ${l.etapa === 'activo' ? 'disabled' : ''}>${L.ETAPAS.filter((e) => e[0] !== 'activo' || l.etapa === 'activo').map((e) => `<option value="${e[0]}" ${l.etapa === e[0] ? 'selected' : ''}>${e[1]}</option>`).join('')}</select></label>
      <label class="f">Persona de contacto<input id="contacto" value="${esc(l.contacto)}"></label>
      <label class="f">Teléfono<input id="telefono" type="tel" value="${esc(l.telefono)}"></label>
      <label class="f">Correo<input id="correo" type="email" value="${esc(l.correo)}"></label>
      <label class="f">Ciudad<input id="ciudad" value="${esc(l.ciudad)}"></label>
      <label class="f">¿Cómo llegó?<select id="origen">${opts({ vendedor: 'Lo consiguió el vendedor', referido: 'Lo recomendó un cliente', web: 'Web o publicidad' }, l.origen)}</select></label>
      <label class="f">Cliente que lo recomendó<select id="referidoPor"><option value="">—</option>${clients.map((c) => `<option value="${esc(c.id)}" ${l.referidoPor === c.id ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></label>
      ${isAdmin() ? `<label class="f full">Vendedor responsable<select id="vendedorId"><option value="">Sin asignar</option>${vendors().map((u) => `<option value="${esc(u.id)}" ${l.vendedorId === u.id ? 'selected' : ''}>${esc(u.nombre)}${u.activo === false ? ' (inactivo)' : ''}</option>`).join('')}</select></label>` : ''}
    </div>
    <p class="callout" id="refnote" ${l.origen === 'referido' ? '' : 'hidden'}>Venta referida: el cliente que recomendó recibe un crédito igual a la comisión de primera venta, y esta venta no paga comisión al vendedor.</p>
    <div class="sec"><h3>Próxima acción</h3><div class="form"><label class="f">Fecha<input id="paFecha" type="date" value="${esc(l.proximaAccion ? l.proximaAccion.fecha : '')}"></label><label class="f">Qué hay que hacer<input id="paTexto" placeholder="Ej.: llamar para agendar demo" value="${esc(l.proximaAccion ? l.proximaAccion.texto : '')}"></label></div></div>
    ${l.plan ? `<div class="sec"><h3>Plan contratado</h3><p>${esc(L.PLANES[l.plan])} · <span class="num">${money(l.precio)}</span> · inicio ${fdate(l.fechaInicio)}</p><p class="hint">Comisión: ${money(rates.first)} en la primera venta${rates.renew ? ` y ${money(rates.renew)} en cada renovación` : ' (pago único)'}${l.origen === 'referido' ? ' · venta referida, sin comisión al vendedor' : ''}.</p>
      ${pays.length ? `<div class="scroll"><table><thead><tr><th>Pago</th><th>Vence</th><th>Estado</th><th class="r">Monto</th></tr></thead><tbody>${pays.map((p) => `<tr><td>N.º ${p.numero}</td><td class="num">${fdate(p.fechaVencimiento)}</td><td>${p.cobrado ? `<span class="pill ok">Cobrado ${fdate(p.fechaCobro)}</span>` : p.fechaVencimiento < today() ? '<span class="pill bad">Vencido</span>' : '<span class="pill warn">Pendiente</span>'}</td><td class="r num">${money(p.monto)}</td></tr>`).join('')}</tbody></table></div>` : ''}</div>` : ''}
    <div class="sec"><h3>Notas</h3><label class="f">Agregar nota<textarea id="nota" placeholder="Lo que hablaste, acuerdos, objeciones…"></textarea></label>
      ${notes.length ? notes.map((n) => `<p class="note">${esc(n.texto)}<small>${fdate(n.fecha)} · ${esc(uname(n.autorId))}</small></p>`).join('') : '<p class="hint">Sin notas todavía.</p>'}</div>`;
    const foot = `<span>${id && isAdmin() ? '<button class="btn danger" type="button" id="del">Eliminar</button>' : ''}</span><span class="tools"><button class="btn" type="button" data-close="1">Cancelar</button><button class="btn pri" type="button" id="save">Guardar</button></span>`;
    openModal(id ? l.nombre : 'Nuevo prospecto', body, foot);
    const origen = $modal.querySelector('#origen');
    origen.onchange = () => { $modal.querySelector('#refnote').hidden = origen.value !== 'referido'; };
    $modal.querySelector('#save').onclick = async () => {
      const nombre = val('nombre');
      if (!nombre) { toast('Escribe el nombre del prospecto'); $modal.querySelector('#nombre').focus(); return; }
      const o = val('origen');
      if (o === 'referido' && !val('referidoPor')) { toast('Elige qué cliente lo recomendó'); return; }
      const d = Object.assign({}, l, {
        nombre, tipo: val('tipo'), contacto: val('contacto'), telefono: val('telefono'), correo: val('correo'), ciudad: val('ciudad'),
        origen: o, referidoPor: o === 'referido' ? val('referidoPor') : null,
        proximaAccion: val('paFecha') ? { fecha: val('paFecha'), texto: val('paTexto') } : null,
        actualizado: today()
      });
      if (isAdmin()) d.vendedorId = val('vendedorId');
      if (!d.creado) d.creado = today();
      const nota = val('nota');
      if (nota) d.notas = (l.notas || []).concat([{ fecha: today(), autorId: state.me.id, texto: nota }]);
      const etapa = l.etapa === 'activo' ? 'activo' : val('etapa');
      if (etapa === 'cierre' && l.etapa !== 'cierre') { closeModal(); return openCierre(d); }
      d.etapa = etapa;
      await save('leads', d); closeModal(); toast('Prospecto guardado');
      if (!id) await log('Creó prospecto', `${d.nombre} · ${L.TIPOS[d.tipo]}`);
      else if (l.etapa !== d.etapa) await log('Cambió etapa', `${d.nombre}: ${stageName(l.etapa)} → ${stageName(d.etapa)}`);
      else await log('Editó prospecto', d.nombre);
      if (isAdmin() && id && l.vendedorId !== d.vendedorId) await log('Reasignó vendedor', `${d.nombre}: ${uname(l.vendedorId)} → ${uname(d.vendedorId)}`);
      if (nota) await log('Agregó nota', d.nombre);
    };
    const del = $modal.querySelector('#del');
    if (del) del.onclick = async () => {
      if (!(await confirmBox(`¿Eliminar «${l.nombre}» y sus pagos? Esta acción no se puede deshacer.`, 'Eliminar'))) return openLead(id);
      for (const p of leadPays(id)) await S.remove('payments', p.id);
      await S.remove('leads', id); toast('Prospecto eliminado'); await log('Eliminó prospecto', l.nombre);
    };
  }

  function openCierre(lead) {
    const pr = L.PRICES[lead.tipo] || {};
    const plan = lead.plan || 'mensual';
    const body = `<p>Para cerrar la venta registra el plan contratado. Se creará el primer pago pendiente; cuando se cobre, <b>${esc(lead.nombre)}</b> pasará a «Cliente activo».</p>
      <div class="form"><label class="f">Plan<select id="cplan">${opts(L.PLANES, plan)}</select></label>
      <label class="f">Precio del plan (US$, sin IVA)<input id="cprecio" type="number" min="0" step="0.01" inputmode="decimal" value="${esc(lead.precio || pr[plan] || '')}"></label>
      <label class="f">Fecha de inicio / primer pago<input id="cfecha" type="date" value="${esc(lead.fechaInicio || today())}"></label></div>
      <p class="hint" id="chint"></p>`;
    openModal('Registrar cierre', body, `<button class="btn" type="button" data-close="1">Cancelar</button><button class="btn pri" type="button" id="cok">Registrar cierre</button>`);
    const upd = () => {
      const p = val('cplan'); const precio = Number(val('cprecio')) || 0;
      const r = L.commissionRates(lead.tipo, p, precio);
      $modal.querySelector('#chint').textContent = lead.tipo === 'consultorio' && !L.PRICES.consultorio[p] && !precio ? 'Escribe el precio cotizado para este consultorio.' : `Comisión del vendedor: ${money(r.first)} al cobrar el primer pago${r.renew ? ` y ${money(r.renew)} en cada renovación` : ''}.${lead.origen === 'referido' ? ' Al ser referida, esta venta no paga comisión al vendedor.' : ''}`;
    };
    $modal.querySelector('#cplan').onchange = () => { const p = val('cplan'); const def = (L.PRICES[lead.tipo] || {})[p]; if (def) $modal.querySelector('#cprecio').value = def; upd(); };
    $modal.querySelector('#cprecio').oninput = upd; upd();
    $modal.querySelector('#cok').onclick = async () => {
      const precio = L.r2(Number(val('cprecio')));
      if (!(precio > 0)) { toast('Escribe el precio del plan'); return; }
      if (!val('cfecha')) { toast('Elige la fecha de inicio'); return; }
      const d = Object.assign({}, lead, { etapa: 'cierre', plan: val('cplan'), precio, fechaInicio: val('cfecha'), actualizado: today() });
      if (!d.id) d.id = S.newId();
      await save('leads', d);
      for (const p of leadPays(d.id).filter((x) => !x.cobrado)) await S.remove('payments', p.id);
      await save('payments', { leadId: d.id, numero: 1, monto: precio, fechaVencimiento: d.fechaInicio, cobrado: false, fechaCobro: null });
      closeModal(); toast('Cierre registrado: primer pago pendiente'); await log('Registró cierre', `${d.nombre} · ${L.PLANES[d.plan]} · ${money(d.precio)}`);
    };
  }

  function openPay(pid) {
    const p = S.get('payments', pid); const l = p && S.get('leads', p.leadId); if (!l) return;
    const credit = L.referralBalance(allLeads(), S.all('payments'), l.id);
    const c = L.paymentCommission(l, Object.assign({}, p, { cobrado: true }));
    const body = `<p><b>${esc(l.nombre)}</b> · pago n.º ${p.numero} · ${esc(L.PLANES[l.plan])}</p>
      <div class="form"><label class="f">Fecha de cobro<input id="pfecha" type="date" value="${today()}"></label>
      <label class="f">Monto cobrado (US$, sin IVA)<input id="pmonto" type="number" min="0" step="0.01" value="${esc(p.monto)}"></label>
      ${credit > 0 ? `<label class="f full">Crédito por referidos aplicado (disponible ${money(credit)})<input id="pcred" type="number" min="0" max="${credit}" step="0.01" value="0"></label>` : ''}</div>
      <p class="callout">${l.origen === 'referido' ? `Venta referida: sin comisión al vendedor.${p.numero === 1 ? ` El cliente que recomendó recibe ${money(c.referralCredit)} de crédito.` : ''}` : `Comisión para ${esc(uname(l.vendedorId))}: ${money(c.vendor)} (${c.kind === 'primera' ? 'primera venta' : 'renovación'}).`}</p>`;
    openModal('Marcar pago cobrado', body, `<button class="btn" type="button" data-close="1">Cancelar</button><button class="btn pri" type="button" id="pok">Confirmar cobro</button>`, true);
    $modal.querySelector('#pok').onclick = async () => {
      const fecha = val('pfecha'); if (!fecha) { toast('Elige la fecha de cobro'); return; }
      const cred = Math.min(credit, Math.max(0, Number(val('pcred')) || 0));
      await save('payments', Object.assign({}, p, { cobrado: true, fechaCobro: fecha, monto: L.r2(Number(val('pmonto')) || p.monto), creditoAplicado: cred || 0, registradoPor: state.me.id }));
      if (p.numero === 1 && l.etapa !== 'activo') await save('leads', Object.assign({}, l, { etapa: 'activo', actualizado: today() }));
      const exists = leadPays(l.id).some((x) => x.numero === p.numero + 1);
      if (!exists) await save('payments', { leadId: l.id, numero: p.numero + 1, monto: l.precio, fechaVencimiento: L.addPeriod(p.fechaVencimiento, l.plan), cobrado: false, fechaCobro: null });
      closeModal(); toast('Pago cobrado y comisión calculada'); await log('Marcó pago cobrado', `${l.nombre} · pago n.º ${p.numero} · ${money(Number(val('pmonto')) || p.monto)}`);
    };
  }

  function openNewUser() {
    const sbm = S.mode() === 'supabase';
    openModal('Agregar vendedor', `<div class="form"><label class="f full">Nombre y apellido<input id="unombre"></label>${sbm ? '<label class="f full">Correo<input id="ucorreo" type="email" placeholder="nombre@correo.com"></label><p class="hint full">Después crea su acceso en Supabase (Authentication › Users) con este mismo correo. Al entrar por primera vez quedará vinculado.</p>' : ''}</div>`, `<button class="btn" type="button" data-close="1">Cancelar</button><button class="btn pri" type="button" id="uok">Agregar</button>`, true);
    $modal.querySelector('#uok').onclick = async () => {
      const n = val('unombre'); if (!n) { toast('Escribe el nombre'); return; }
      const correo = sbm ? val('ucorreo').toLowerCase() : '';
      if (sbm && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) { toast('Escribe un correo válido'); return; }
      let base = n.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/\s+/)[0].replace(/[^a-z0-9]/g, '') || 'vendedor'; let un = base, k = 2; while (findUser(un) || S.get('users', un)) un = base + (k++);
      const doc = { id: un, usuario: un, nombre: n, rol: 'vendedor', cargo: 'Vendedor', activo: true };
      if (correo) doc.email = correo;
      await save('users', doc); closeModal(); toast(`Vendedor agregado · usuario: ${un}`); await log('Agregó vendedor', n);
    };
  }

  function openDetail(vid) {
    const items = myComms().filter((c) => inRange(c.fechaCobro) && c.vendedorId === vid);
    openModal(`Comisiones de ${uname(vid)}`, `<div class="scroll"><table><thead><tr><th>Cliente</th><th>Tipo</th><th>Cobrado</th><th class="r">Comisión</th></tr></thead><tbody>${items.map((c) => { const l = S.get('leads', c.leadId) || {}; return `<tr><td>${esc(l.nombre)}</td><td>${c.kind === 'primera' ? 'Primera venta' : 'Renovación'}</td><td class="num">${fdate(c.fechaCobro)}</td><td class="r num">${money(c.monto)}</td></tr>`; }).join('')}</tbody><tfoot><tr><td colspan="3">Total</td><td class="r num">${money(items.reduce((s, c) => s + c.monto, 0))}</td></tr></tfoot></table></div>`, `<span></span><button class="btn pri" type="button" data-close="1">Cerrar</button>`);
  }

  async function log(accion, detalle) {
    if (!state.me) return;
    try { await S.put('audit', { ts: new Date().toISOString(), fecha: today(), userId: state.me.id, accion, detalle: String(detalle || '') }); } catch (e) { console.warn('audit', e); }
  }

  async function save(col, doc) {
    try { return await S.put(col, doc); }
    catch (e) { console.error(e); toast('No se pudo guardar. Revisa tu conexión o tus permisos.'); throw e; }
  }

  /* ---------- eventos ---------- */
  document.addEventListener('click', async (e) => {
    const t = e.target.closest('button,[data-open],a,.ov');
    if (!t) return;
    if (t.dataset.close && (t.classList.contains('ov') ? e.target === t : true)) { closeModal(); return; }
    if (t.dataset.login) { state.me = user(t.dataset.login); remember('aoraCRM:me', state.me.id); render(); log('Entró al CRM', ''); return; }
    if (t.dataset.act === 'logout') { await log('Cerró sesión', ''); if (S.mode() === 'supabase') { try { await S.signOut(); } catch (e) {} } state.me = null; state.login = { step: 'login', usuario: '', err: '', info: '' }; try { localStorage.removeItem('aoraCRM:me'); sessionStorage.removeItem('aoraCRM:me'); } catch (e) {} render(); return; }
    if (t.dataset.act === 'loginback') { state.login = { step: 'login', usuario: '', err: '', info: '' }; renderLogin(); return; }
    if (t.dataset.eye) { const i = document.getElementById(t.dataset.eye); if (i) { i.type = i.type === 'password' ? 'text' : 'password'; t.textContent = i.type === 'password' ? 'Ver' : 'Ocultar'; } return; }
    if (t.dataset.resetpw) { const u = user(t.dataset.resetpw); if (!(await confirmBox(`¿Restablecer la contraseña de ${u.nombre}? En su próximo ingreso deberá crear una nueva.`, 'Restablecer'))) return; await S.remove('auth', u.id); toast('Contraseña restablecida'); await log('Restableció contraseña', u.nombre); return; }
    if (t.dataset.act === 'new') return openLead(null);
    if (t.dataset.act === 'newuser') return openNewUser();
    if (t.dataset.act === 'cal') return openCal();
    if (t.dataset.shift) { const n = Number(t.dataset.shift); if (isWeek()) { const f = L.addDays(state.range.from, 7 * n); state.range = { from: f, to: L.addDays(f, 6) }; } else { const len = Math.round((new Date(state.range.to) - new Date(state.range.from)) / 864e5) + 1; state.range = { from: L.addDays(state.range.from, len * n), to: L.addDays(state.range.to, len * n) }; } render(); return; }
    if (t.dataset.setweek) { state.range = { from: t.dataset.setweek, to: L.addDays(t.dataset.setweek, 6) }; render(); window.scrollTo(0, 0); return; }
    if (t.dataset.board) { state.board = t.dataset.board === '1'; render(); return; }
    if (t.dataset.goto) { if (t.dataset.vend !== undefined) state.vend = t.dataset.vend; location.hash = t.dataset.goto; return; }
    if (t.dataset.pay) return openPay(t.dataset.pay);
    if (t.dataset.detail) return openDetail(t.dataset.detail);
    if (t.dataset.unpay) {
      const p = S.get('payments', t.dataset.unpay); if (!p) return;
      if (!(await confirmBox('¿Deshacer este cobro? Su comisión dejará de contar.', 'Deshacer'))) return;
      const next = leadPays(p.leadId).find((x) => x.numero === p.numero + 1 && !x.cobrado);
      if (next) await S.remove('payments', next.id);
      await save('payments', Object.assign({}, p, { cobrado: false, fechaCobro: null, creditoAplicado: 0 }));
      if (p.numero === 1) { const l = S.get('leads', p.leadId); if (l) await save('leads', Object.assign({}, l, { etapa: 'cierre' })); }
      toast('Cobro deshecho'); { const l = S.get('leads', p.leadId); await log('Deshizo cobro', `${l ? l.nombre : ''} · pago n.º ${p.numero}`); } return;
    }
    if (t.dataset.payout) { await save('payouts', { id: `${t.dataset.payout}_${state.range.from}`, vendedorId: t.dataset.payout, semana: state.range.from, pagado: true, fecha: today(), por: state.me.id }); toast('Comisiones marcadas como pagadas'); await log('Marcó comisiones pagadas', `${uname(t.dataset.payout)} · semana del ${fdate(state.range.from)}`); return; }
    if (t.dataset.unpayout) { await S.remove('payouts', `${t.dataset.unpayout}_${state.range.from}`); toast('Pago desmarcado'); await log('Desmarcó comisiones pagadas', `${uname(t.dataset.unpayout)} · semana del ${fdate(state.range.from)}`); return; }
    if (t.dataset.toggleuser) { const u = user(t.dataset.toggleuser); await save('users', Object.assign({}, u, { activo: u.activo === false })); await log(u.activo === false ? 'Activó vendedor' : 'Desactivó vendedor', u.nombre); return; }
    if (t.dataset.open) { e.preventDefault(); return openLead(t.dataset.open); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $modal.innerHTML) closeModal(); });

  function labelTables(root) {
    (root || document).querySelectorAll('table').forEach((t) => {
      const heads = Array.from((t.tHead && t.tHead.rows[0] ? t.tHead.rows[0].cells : [])).map((h) => h.textContent.trim());
      t.querySelectorAll('tbody tr, tfoot tr').forEach((tr) => { let i = 0; Array.from(tr.cells).forEach((td) => { if (!td.hasAttribute('data-l')) td.setAttribute('data-l', heads[i] || ''); i += td.colSpan || 1; }); });
    });
  }
  new MutationObserver(() => labelTables($modal)).observe($modal, { childList: true, subtree: true });

  function afterRender() {
    labelTables($app);
    const q = document.getElementById('q');
    if (q) { q.oninput = () => { state.q = q.value; const pos = q.selectionStart; render(); const n = document.getElementById('q'); n.focus(); n.setSelectionRange(pos, pos); }; }
    const ft = document.getElementById('ftipo'); if (ft) ft.onchange = () => { state.tipo = ft.value; render(); };
    const fv = document.getElementById('fvend'); if (fv) fv.onchange = () => { state.vend = fv.value; render(); };
    const fu = document.getElementById('faud'); if (fu) fu.onchange = () => { state.aud = fu.value; render(); };
    const fa = document.getElementById('faccion'); if (fa) fa.onchange = () => { state.accion = fa.value; render(); };
    document.querySelectorAll('[data-drag]').forEach((el) => {
      el.addEventListener('dragstart', (ev) => { ev.dataTransfer.setData('text/plain', el.dataset.drag); ev.dataTransfer.effectAllowed = 'move'; });
    });
    document.querySelectorAll('[data-drop]').forEach((col) => {
      col.addEventListener('dragover', (ev) => { ev.preventDefault(); col.classList.add('over'); });
      col.addEventListener('dragleave', () => col.classList.remove('over'));
      col.addEventListener('drop', async (ev) => {
        ev.preventDefault(); col.classList.remove('over');
        const l = S.get('leads', ev.dataTransfer.getData('text/plain')); const to = col.dataset.drop;
        if (!l || l.etapa === to) return;
        if (to === 'activo') { toast('Pasa a cliente activo al cobrar su primer pago'); return; }
        if (l.etapa === 'activo') { toast('Este cliente ya está activo'); return; }
        if (to === 'cierre') return openCierre(l);
        await save('leads', Object.assign({}, l, { etapa: to, actualizado: today() })); toast(`Movido a «${stageName(to)}»`); await log('Cambió etapa', `${l.nombre}: ${stageName(l.etapa)} → ${stageName(to)}`);
      });
    });
  }

  function route() { const h = location.hash.replace('#', ''); state.view = VIEWS.includes(h) ? h : 'inicio'; render(); }
  window.addEventListener('hashchange', route);

  S.onChange(() => { if (state.booted && !$modal.innerHTML) render(); });
  const minBoot = new Promise((r) => setTimeout(r, 900));
  Promise.all([S.init(), minBoot]).then(([mode]) => {
    state.booted = true;
    if (mode === 'local') state.loadNote = 'Modo de demostración: los datos se guardan solo en este navegador.';
    if (S.mode() === 'claude' && !S.all('users').length) state.loadNote = 'Los datos están tardando en cargar. Si no aparecen, recarga la página.';
    if (mode === 'supabase') {
      S.profile().then((p) => {
        const u = p && user(p.id);
        if (u && u.activo !== false) { state.me = u; if (p.cambiarClave) state.login.step = 'change'; }
        route();
      }).catch(() => route());
      return;
    }
    let id = recall('aoraCRM:me'); try { id = id || sessionStorage.getItem('aoraCRM:me'); } catch (e) {}
    if (id && user(id) && user(id).activo !== false) state.me = user(id);
    route();
  });
  try { if ('serviceWorker' in navigator && location.protocol === 'https:' && !location.hostname.endsWith('claudeusercontent.com')) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {}
}
