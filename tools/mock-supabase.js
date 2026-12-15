// Test double for supabase-js, used by tools/e2e-cloud.js in place of js/vendor/supabase.js.
// One fake database in localStorage ('mockdb'), shared by the app and the admin console when both
// are served from the same origin. Imitates the row rules: users see and write only their own row;
// admins (emails in db.admins) can read all rows and, once "setup SQL" has run (db.rev), edit them.
(function () {
  const load = () => { try { return JSON.parse(localStorage.getItem('mockdb')) || {}; } catch (e) { return {}; } };
  const db = () => Object.assign({ auth: [], admins: [], rev: true, tables: { momentum_users: [], momentum_admin_log: [], momentum_admin_notes: [], momentum_announcements: [] } }, load());
  const save = d => localStorage.setItem('mockdb', JSON.stringify(d));
  const uid = () => 'u-' + Math.random().toString(16).slice(2, 10) + '-0000-0000-0000-000000000000';
  const ok = data => Promise.resolve({ data, error: null });
  const fail = message => Promise.resolve({ data: null, error: { message } });

  function createClient(url, key, opts) {
    const sKey = 'mock.session.' + ((opts && opts.auth && opts.auth.storageKey) || 'default');
    const session = () => { try { return JSON.parse(localStorage.getItem(sKey)); } catch (e) { return null; } };
    const cur = () => (session() || {}).user || null;
    // Roles and permissions: mirrors momentum_level / momentum_can and the row rules in the Setup SQL.
    const AREAS = ['support', 'users', 'health', 'points', 'news', 'settings', 'team', 'log'];
    const BUILTIN = { admin: { name: 'Admin', perms: Object.fromEntries(AREAS.map(a => [a, 2])) }, support: { name: 'Support agent', perms: { support: 2 } } };
    const roleOf = (d, id) => { const r = (d.tables.momentum_roles || []).find(x => x.id === id); return r || (BUILTIN[id] && Object.assign({ id, builtin: true }, BUILTIN[id])); };
    const teamRow = () => { const u = cur(), d = db(); if (!u || !d.rev) return null; return (d.tables.momentum_admins || []).find(r => r.email.toLowerCase() === u.email.toLowerCase() && r.active !== false) || null; };
    const isOwner = () => { const u = cur(); if (!u) return false; const t = teamRow(); return db().admins.includes(u.email) || !!(t && t.owner); };
    const lvl = a => { if (isOwner()) return 2; const t = teamRow(); if (!t) return 0; const r = roleOf(db(), t.role); return Math.max(0, Math.min(2, ((r && r.perms) || {})[a] | 0)); };
    const can = (a, n) => lvl(a) >= (n || 1);
    const isAdmin = () => isOwner() || AREAS.every(a => lvl(a) === 2);
    const isTeam = () => isOwner() || !!teamRow();
    const isStaff = () => can('support', 1);
    const listeners = [];
    const setSession = s => { if (s) localStorage.setItem(sKey, JSON.stringify(s)); else localStorage.removeItem(sKey); listeners.forEach(cb => cb(s ? 'SIGNED_IN' : 'SIGNED_OUT', s)); };

    const auth = {
      getSession: () => ok({ session: session() }),
      onAuthStateChange: cb => { listeners.push(cb); return { data: { subscription: { unsubscribe() {} } } }; },
      signUp({ email, password, options }) {
        const d = db();
        if (d.auth.find(a => a.email === email)) return fail('User already registered');
        const user = { id: uid(), email, user_metadata: (options && options.data) || {}, created_at: new Date().toISOString() };
        d.auth.push({ email, password, user }); save(d);
        const s = { user, access_token: 'x' }; setSession(s);
        return ok({ user, session: s });
      },
      signInWithPassword({ email, password }) {
        const a = db().auth.find(x => x.email === email && x.password === password);
        if (!a) return fail('Invalid login credentials');
        const s = { user: a.user, access_token: 'x' }; setSession(s);
        return ok({ user: a.user, session: s });
      },
      signOut() { setSession(null); return ok({}); },
      updateUser({ data }) {
        const s = session(); if (!s) return fail('not signed in');
        s.user.user_metadata = Object.assign({}, s.user.user_metadata, data || {});
        const d = db(), a = d.auth.find(x => x.user.id === s.user.id); if (a) { a.user.user_metadata = s.user.user_metadata; save(d); }
        localStorage.setItem(sKey, JSON.stringify(s)); return ok({ user: s.user });
      }
    };

    function from(table) {
      const q = { table, op: 'select', filters: [], row: null, order: null, lim: null, single: false, maybe: false, cols: '*' };
      const NEEDS_SQL = ['momentum_admin_log', 'momentum_admin_notes', 'momentum_settings', 'momentum_admins', 'momentum_roles', 'momentum_points_rejects', 'momentum_rewards', 'momentum_tickets', 'momentum_ticket_msgs', 'momentum_approvals', 'momentum_referrals', 'momentum_ref_codes'];
      const own = r => { const u = cur(); return !!u && r.user_id === u.id; };
      const me = () => cur() || {};
      // What each table lets a person do (the same rules as the Setup SQL).
      const RULES = {
        momentum_users: { sel: r => r.id === me().id || can('users', 2), ins: r => r.id === me().id, upd: r => r.id === me().id || can('users', 2), del: r => r.id === me().id || (can('users', 2) && (isOwner() || 'Deleting someone\'s data needs a second person to approve.')) },
        momentum_admin_log: { sel: () => can('log'), ins: r => isTeam() && r.admin_email === me().email },
        momentum_admin_notes: { sel: () => can('users'), ins: () => can('users', 2), upd: () => can('users', 2), del: () => can('users', 2) },
        momentum_announcements: { sel: () => true, ins: () => can('news', 2), upd: () => can('news', 2), del: () => can('news', 2) },
        momentum_settings: { sel: () => true, ins: () => can('settings', 2), upd: () => can('settings', 2) },
        momentum_admins: { sel: () => can('team'), ins: r => guardTeam('INSERT', null, r), upd: (r, n) => guardTeam('UPDATE', r, Object.assign({}, r, n)), del: r => guardTeam('DELETE', r, null) },
        momentum_roles: { sel: () => can('team'), ins: r => guardRole('INSERT', null, r), upd: (r, n) => guardRole('UPDATE', r, Object.assign({}, r, n)), del: r => guardRole('DELETE', r, null) },
        momentum_points_rejects: { sel: () => can('points') },
        momentum_rewards: { sel: () => true, ins: () => can('points', 2), upd: () => can('points', 2) },
        momentum_points: {
          sel: r => own(r) || can('points'),
          ins: r => can('points', 2) && r.kind === 'admin' && (Math.abs(r.pts) <= 1000 || isOwner() || 'Changes over 1,000 points need a second person to approve.'),
          upd: (r, n) => can('points', 2) && (!('paid_at' in n) || isOwner() || 'Payouts need a second person to approve.')
        },
        momentum_tickets: { sel: r => own(r) || can('support'), ins: r => own(r), upd: r => own(r) || can('support', 2) },
        momentum_ticket_msgs: { sel: r => own(r) || can('support'), ins: r => (own(r) && !r.from_admin) || (can('support', 2) && !!r.from_admin) },
        momentum_push_subs: { sel: r => own(r) || can('settings'), ins: r => own(r), upd: r => own(r), del: r => own(r) },
        momentum_approvals: { sel: () => isTeam() },
        momentum_rewards: { sel: () => true, ins: r => can('points', 2) && !!r.limited, upd: r => can('points', 2) && !!r.limited, del: r => can('points', 2) && !!r.limited },
        momentum_referrals: { sel: r => r.referrer === (cur() || {}).id || r.friend === (cur() || {}).id || can('points') },
        momentum_ref_codes: { sel: r => own(r) || can('points') }
      };
      function guardRole(op, old, row) {
        if (!can('team', 2)) return 'You can\'t change roles.';
        if (op !== 'INSERT' && old.builtin) return 'Built-in roles can\'t be changed. Make a copy instead.';
        if (op === 'DELETE') return (db().tables.momentum_admins || []).some(a => a.role === old.id) ? 'People still have this role. Give them another role first.' : true;
        const bad = AREAS.find(a => ((row.perms || {})[a] | 0) > lvl(a));
        if (bad) return `You can't give a role more access than you have (${bad}).`;
        if (((row.perms || {}).users | 0) === 2 && !((row.perms || {}).health | 0)) return 'Editing users includes their health data, so health needs at least view.';
        return true;
      }
      function guardTeam(op, old, row) {
        if (!can('team', 2)) return 'You can\'t change the team.';
        if (op !== 'INSERT' && old.email.toLowerCase() === (me().email || '').toLowerCase()) return 'You can\'t change your own access. Ask another admin.';
        if (op !== 'INSERT' && old.owner && !isOwner()) return 'Only an owner can change an owner.';
        if (op === 'DELETE') return true;
        if (row.owner && !isOwner()) return 'Only an owner can make someone an owner.';
        const r = roleOf(db(), row.role) || { perms: {} };
        const bad = AREAS.find(a => ((r.perms || {})[a] | 0) > lvl(a));
        return bad ? `You can't give someone more access than you have (${bad}).` : true;
      }
      const rule = RULES[table] || { sel: r => r.id === me().id || r.user_id === me().id, ins: () => true, upd: () => true, del: () => true };
      const check = (fn, ...a) => { const v = fn ? fn(...a) : false; return v === true ? null : (typeof v === 'string' ? v : 'new row violates row-level security policy'); };
      const exec = () => {
        const d = db();
        if (NEEDS_SQL.includes(table) && !d.rev) return fail(`relation "public.${table}" does not exist`);
        const rows = d.tables[table] || (d.tables[table] = []);
        const match = r => q.filters.every(([k, v]) => r[k] === v);
        const now = new Date().toISOString();
        if (q.op === 'upsert') {
          const key = (q.opts && q.opts.onConflict) || (table === 'momentum_push_subs' ? 'endpoint' : 'id');
          const i = rows.findIndex(r => r[key] === q.row[key]);
          const err = i >= 0 ? check(rule.upd, rows[i], q.row) : check(rule.ins, q.row);
          if (err) return fail(err);
          if (table === 'momentum_users' && !d.rev && 'admin_rev' in q.row) delete q.row.admin_rev;
          if (i >= 0) rows[i] = Object.assign({}, rows[i], q.row);
          else rows.push(Object.assign(table === 'momentum_users' ? { created_at: now, admin_rev: 0 } : table === 'momentum_push_subs' ? {} : { id: rows.length + 1 }, q.row));
          if (table === 'momentum_users' && !d.rev) rows.forEach(r => delete r.admin_rev);
          save(d); return ok(null);
        }
        if (q.op === 'update') {
          if (table === 'momentum_users' && !d.rev && 'admin_rev' in q.row) return fail('column "admin_rev" of relation "momentum_users" does not exist');
          if (table === 'momentum_tickets' && 'status' in q.row && q.row.status !== 'closed' && rows.filter(match).some(r => r.status === 'closed')) return fail('This chat is closed and can\'t be reopened. Start a new chat instead.');
          const hit = rows.filter(match).filter(r => rule.sel(r));
          for (const r of hit) { const err = check(rule.upd, r, q.row); if (err) return fail(err === 'new row violates row-level security policy' ? 'permission denied' : err); }
          hit.forEach(r => Object.assign(r, q.row)); save(d); return ok(null);
        }
        if (q.op === 'insert') {
          if (table === 'momentum_ticket_msgs' && (d.tables.momentum_tickets || []).some(t => t.id === q.row.ticket_id && t.status === 'closed')) return fail('This chat is closed. Start a new chat instead.');
          const err = check(rule.ins, q.row); if (err) return fail(err === 'new row violates row-level security policy' && !RULES[table] ? 'permission denied' : err);
          const r = Object.assign({ id: rows.reduce((m, x) => Math.max(m, +x.id || 0), 0) + 1, at: now }, table === 'momentum_tickets' ? { created_at: now, updated_at: now, status: 'open' } : table === 'momentum_points' ? { status: 'ok', meta: {} } : table === 'momentum_roles' ? { builtin: false, created_at: now } : {}, q.row);
          rows.push(r); save(d); return ok(q.single ? JSON.parse(JSON.stringify(r)) : null);
        }
        if (q.op === 'delete') {
          const hit = rows.filter(match).filter(r => rule.sel(r));
          for (const r of hit) { const err = check(rule.del, r); if (err) return fail(err); }
          d.tables[table] = rows.filter(r => !hit.includes(r)); save(d); return ok(null);
        }
        let out = rows.filter(r => rule.sel(r)).filter(match).map(r => JSON.parse(JSON.stringify(r)));
        if (table === 'momentum_roles') Object.entries(BUILTIN).forEach(([id, b]) => { if (!out.some(r => r.id === id) && can('team')) out.push({ id, name: b.name, perms: b.perms, builtin: true }); });
        if (q.order) out.sort((a, b) => (a[q.order[0]] > b[q.order[0]] ? 1 : -1) * (q.order[1] ? 1 : -1));
        if (q.lim) out = out.slice(0, q.lim);
        if (q.single) return out.length === 1 ? ok(out[0]) : fail('JSON object requested, multiple (or no) rows returned');
        if (q.maybe) return ok(out[0] || null);
        return ok(out);
      };
      const b = {
        select(c) { q.cols = c; return b; },
        eq(k, v) { q.filters.push([k, v]); return b; },
        order(k, o) { q.order = [k, o && o.ascending]; return b; },
        limit(n) { q.lim = n; return b; },
        single() { q.single = true; return exec(); },
        maybeSingle() { q.maybe = true; return exec(); },
        upsert(row, opts) { q.op = 'upsert'; q.row = row; q.opts = opts; return exec(); },
        update(row) { q.op = 'update'; q.row = row; return b; },
        insert(row) { q.op = 'insert'; q.row = row; return b; },
        delete() { q.op = 'delete'; return b; },
        then(res, rej) { return exec().then(res, rej); }
      };
      return b;
    }
    function rpc(name, args) {
      if (name === 'is_momentum_admin') return ok(isAdmin());
      const d = db();
      if (name === 'momentum_claim_phone') {
        const u = cur(); if (!u) return fail('Log in first.');
        d.tables.momentum_push_subs = (d.tables.momentum_push_subs || []).filter(r => r.endpoint !== args.p_endpoint);
        d.tables.momentum_push_subs.push({ endpoint: args.p_endpoint, user_id: u.id, sub: args.p_sub, tz: args.p_tz || 'Asia/Kolkata' }); save(d); return ok(null);
      }
      if (name === 'momentum_my_role') return d.rev ? ok(isAdmin() ? 'admin' : isTeam() ? 'support' : null) : fail('Could not find the function public.momentum_my_role in the schema cache');
      if (/^momentum_(my_access|staff_users|reveal|request_approval|decide)$/.test(name) && !d.rev) return fail('Could not find the function public.' + name + ' in the schema cache');
      if (name === 'momentum_my_access') {
        if (!isTeam()) return ok(null);
        const t = teamRow(), r = t && roleOf(d, t.role);
        return ok({ owner: isOwner(), role: t ? t.role : null, role_name: r ? r.name : 'Owner', perms: Object.fromEntries(AREAS.map(a => [a, lvl(a)])) });
      }
      if (name === 'momentum_staff_users') {
        const lu = lvl('users'), lh = lvl('health'); if (lu < 1) return ok([]);
        const mask = e => e && e.includes('@') ? e[0] + '****@' + e.split('@')[1] : e;
        return ok((d.tables.momentum_users || []).map(u0 => {
          const u = JSON.parse(JSON.stringify(u0)), data = u.data || {};
          u.masked = lu < 2; if (lu < 2) u.email = mask(u.email);
          if (lh < 1) {
            const names = (data.meds || []).map(m => m.name);
            data.history = (data.history || []).filter(h => !names.some(n => (h.label || '').startsWith(n)));
            data.meds = []; data.healthHidden = true; u.meds_count = null; u.doses_today = null;
            Object.values(data.log || {}).forEach(l => { delete l.doses; delete l.dosePts; delete l.noStock; });
          }
          if (lu < 2 && data.caregiver && data.caregiver.phone) data.caregiver.phone = '••••' + String(data.caregiver.phone).slice(-4);
          u.data = data; return u;
        }));
      }
      if (name === 'momentum_reveal') {
        if (!can('users')) return fail('No access.');
        const u = (d.tables.momentum_users || []).find(x => x.id === args.p_user); if (!u) return ok(null);
        (d.tables.momentum_admin_log = d.tables.momentum_admin_log || []).push({ id: d.tables.momentum_admin_log.length + 1, at: new Date().toISOString(), admin_email: cur().email, user_id: u.id, user_email: u.email, action: 'reveal', detail: { what: 'contact details' } });
        save(d); return ok({ email: u.email, phone: ((u.data || {}).caregiver || {}).phone || null });
      }
      if (name === 'momentum_request_approval') {
        if (!can(args.p_kind === 'delete' ? 'users' : 'points', 2)) return fail('You can\'t ask for this.');
        const A = d.tables.momentum_approvals = d.tables.momentum_approvals || [], id = A.length + 1;
        A.push({ id, kind: args.p_kind, user_id: args.p_user, user_email: args.p_user_email, payload: args.p_payload || {}, status: 'pending', requested_by: cur().email, requested_at: new Date().toISOString() });
        (d.tables.momentum_admin_log = d.tables.momentum_admin_log || []).push({ id: d.tables.momentum_admin_log.length + 1, at: new Date().toISOString(), admin_email: cur().email, user_id: args.p_user, user_email: args.p_user_email, action: 'approval.requested', detail: Object.assign({ id, kind: args.p_kind }, args.p_payload) });
        save(d); return ok(id);
      }
      if (name === 'momentum_decide') {
        const a = (d.tables.momentum_approvals || []).find(x => x.id === args.p_id);
        if (!a || a.status !== 'pending') return ok('This request was already handled.');
        if (a.requested_by.toLowerCase() === cur().email.toLowerCase()) return ok('Someone else has to approve your own request.');
        if (!can(a.kind === 'delete' ? 'users' : 'points', 2)) return ok('You can\'t approve this.');
        const T = n => d.tables[n] || (d.tables[n] = []), now = new Date().toISOString();
        if (args.p_ok) {
          if (a.kind === 'points') T('momentum_points').push({ id: T('momentum_points').length + 1, user_id: a.user_id, at: now, day: now.slice(0, 10), kind: 'admin', ref: 'admin:approval:' + a.id, label: a.payload.reason || 'Adjusted by MOMENTUM support', pts: a.payload.pts | 0, status: 'ok', meta: { by: a.requested_by, approved_by: cur().email } });
          if (a.kind === 'delete') { d.tables.momentum_points = T('momentum_points').filter(r => r.user_id !== a.user_id || r.kind === 'redeem'); d.tables.momentum_admin_notes = T('momentum_admin_notes').filter(r => r.user_id !== a.user_id); d.tables.momentum_users = T('momentum_users').filter(r => r.id !== a.user_id); }
          if (a.kind === 'payout') T('momentum_points').filter(r => r.kind === 'redeem' && !r.paid_at && (a.payload.ids || []).includes(r.id)).forEach(r => { r.paid_at = now; r.paid_by = a.requested_by; });
        }
        Object.assign(a, { status: args.p_ok ? 'approved' : 'rejected', decided_by: cur().email, decided_at: now, note: args.p_note || null });
        T('momentum_admin_log').push({ id: T('momentum_admin_log').length + 1, at: now, admin_email: cur().email, user_id: a.user_id, user_email: a.user_email, action: args.p_ok ? 'approval.approved' : 'approval.rejected', detail: Object.assign({ id: a.id, kind: a.kind, requested_by: a.requested_by }, a.payload) });
        save(d); return ok('ok');
      }
      if (/^momentum_(add|remove)_test_users$/.test(name)) {
        if (!d.rev) return fail('Could not find the function public.' + name + ' in the schema cache');
        if (!isAdmin()) return fail('admins only');
        const t = d.tables.momentum_users = d.tables.momentum_users || [];
        if (name === 'momentum_add_test_users') {
          args.rows.forEach(r => { if (!/^7e57a001-/.test(r.id)) throw new Error('not a test user'); const i = t.findIndex(x => x.id === r.id); if (i >= 0) t.splice(i, 1); t.push(JSON.parse(JSON.stringify(r))); });
          save(d); return ok(args.rows.length);
        }
        const before = t.length; d.tables.momentum_users = t.filter(x => !/^7e57a001-/.test(x.id)); save(d); return ok(before - d.tables.momentum_users.length);
      }
      if (name === 'momentum_forget_me') { const u = cur(); if (u) { ['momentum_points', 'momentum_points_rejects', 'momentum_timers', 'momentum_care_links'].forEach(t => { d.tables[t] = (d.tables[t] || []).filter(r => r.user_id !== u.id || (t === 'momentum_points' && r.kind === 'redeem')); }); save(d); } return ok(null); }
      if (/^momentum_(balance|earn|prove|undo|timer_start|spend|redeem|care_link|care_view|care_confirm|challenge_claim|referral|use_referral)$/.test(name)) {
        if (!d.rev) return fail('Could not find the function public.' + name + ' in the schema cache');
        return ok(points(d, name, args || {}));
      }
      return fail('no such function');
    }

    /* ---- verified points: mirrors the SQL functions in the admin console's Setup SQL ---- */
    const REWARDS = { cash25: [250, 25, 1], cash50: [480, 50, 1], cash100: [940, 100, 1], cafe: [150, 100, 0], bowl: [200, 75, 0], thali: [170, 60, 0], dine: [400, 150, 1], grocery: [180, 50, 0], gym: [250, 150, 0], movie: [300, 100, 1] };
    const pad = n => String(n).padStart(2, '0'), dk = dt => dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate());
    function points(d, name, a) {
      const T = n => d.tables[n] || (d.tables[n] = []);
      const P = T('momentum_points'), today = dk(new Date()), yest = dk(new Date(Date.now() - 864e5)), tomorrow = dk(new Date(Date.now() + 864e5));
      const st = T('momentum_settings').find(r => r.id === 1) || {};
      const proofOk = (uid, path) => !!path && path.startsWith(uid + '/') && !!(d.storage || {})[path];
      const bal = uid => {
        const mine = P.filter(r => r.user_id === uid), urow = T('momentum_users').find(r => r.id === uid) || {};
        const pct = st.payout_pct == null ? 50 : st.payout_pct, month = today.slice(0, 7);
        return {
          balance: mine.filter(r => r.status === 'ok').reduce((x, r) => x + r.pts, 0),
          lifetime: mine.filter(r => r.status === 'ok' && r.pts > 0 && r.kind !== 'opening').reduce((x, r) => x + r.pts, 0),
          claimed_inr: mine.filter(r => r.status === 'ok' && r.kind === 'redeem' && r.at.slice(0, 7) === month).reduce((x, r) => x + r.value_inr, 0),
          cap_inr: Math.floor((urow.plan === 'plus' ? 399 : 299) * pct / 100),
          held: mine.filter(r => r.status === 'held' && Date.now() - new Date(r.at) < 48 * 3600e3).map(r => ({ ref: r.ref, label: r.label, pts: r.pts, day: r.day })),
          proofless: mine.filter(r => r.status === 'ok' && r.kind === 'dose' && !r.verified && r.day >= yest).map(r => ({ ref: r.ref, label: r.label, more: r.meta.full - r.pts }))
        };
      };
      const u = cur(); const uid = u && u.id;
      const fin = v => { save(d); return v; };
      const reject = (kind, item, reason) => { T('momentum_points_rejects').push({ id: T('momentum_points_rejects').length + 1, user_id: uid, at: new Date().toISOString(), kind, item, reason }); return fin({ ok: false, reason }); };
      const add = row => { P.push(Object.assign({ id: P.length + 1, user_id: uid, at: new Date().toISOString(), day: today, label: '', status: 'ok', proof: null, verified: null, value_inr: null, meta: {} }, row)); };
      const live = ref => P.find(r => r.user_id === uid && r.ref === ref && r.status !== 'void');
      if (name === 'momentum_care_view' || name === 'momentum_care_confirm') {
        const link = T('momentum_care_links').find(l => l.token === a.p_token); if (!link) return name === 'momentum_care_view' ? null : false;
        if (name === 'momentum_care_view') { const urow = T('momentum_users').find(r => r.id === link.user_id) || {}; return { name: urow.name || 'Your person', doses: P.filter(r => r.user_id === link.user_id && r.kind === 'dose' && r.status === 'ok' && r.day >= yest).map(r => ({ ref: r.ref, label: r.label, day: r.day, at: r.at, confirmed: !!r.verified })) }; }
        const r = P.find(x => x.user_id === link.user_id && x.ref === a.p_ref && x.kind === 'dose' && x.status === 'ok' && !x.verified);
        if (!r) return false; r.verified = 'caregiver'; r.pts = r.meta.full || r.pts; return fin(true);
      }
      if (!uid) return { ok: false, reason: 'Log in to earn verified points.' };
      if (name === 'momentum_balance') return bal(uid);
      if (name === 'momentum_care_link') { let l = T('momentum_care_links').find(x => x.user_id === uid); if (!l) { l = { token: Math.random().toString(16).slice(2) + Math.random().toString(16).slice(2), user_id: uid }; T('momentum_care_links').push(l); } return fin(l.token); }
      if (name === 'momentum_timer_start') { const k = a.p_task + '|' + a.p_day; const tm = T('momentum_timers'); let t = tm.find(x => x.user_id === uid && x.k === k); if (!t) { t = { user_id: uid, k, started_at: new Date(Date.now() - (d.timerHeadStart || 0)).toISOString() }; tm.push(t); } return fin(t.started_at); }
      if (name === 'momentum_undo') { P.filter(r => r.user_id === uid && r.ref === a.p_ref && r.status !== 'void' && (r.kind === 'task' || r.kind === 'dose') && r.day >= yest).forEach(r => { r.status = 'void'; }); return fin(Object.assign({ ok: true }, bal(uid))); }
      if (name === 'momentum_prove') {
        if (!proofOk(uid, a.p_proof)) return reject('proof', a.p_ref, 'The photo didn\'t upload.');
        const r = P.find(x => x.user_id === uid && x.ref === a.p_ref && (x.status === 'ok' || x.status === 'held')); if (!r) return { ok: false, reason: 'Nothing to prove.' };
        r.status = 'ok'; r.proof = a.p_proof; r.verified = 'photo'; if (r.kind === 'dose' && r.meta.full) r.pts = r.meta.full; return fin(Object.assign({ ok: true }, bal(uid)));
      }
      if (name === 'momentum_challenge_claim') {
        const C = { streak7: [7, 100, '7-day streak'], meds7: [7, 150, 'Perfect medicine week'], tasks25: [25, 120, '25 tasks in a week'], move5: [5, 100, 'Move 5 days'], early5: [5, 100, 'Early riser'] }[a.p_id];
        if (!C) return reject('challenge', a.p_id, 'Unknown challenge.');
        const start = a.p_start, ref = 'challenge:' + a.p_id + ':' + start, addD = (k, n) => dk(new Date(new Date(k + 'T12:00:00').getTime() + n * 864e5));
        if (!start || start > today) return reject('challenge', a.p_id, 'That challenge hasn\'t started yet.');
        if (start < addD(today, -13)) return reject('challenge', a.p_id, 'That challenge has ended.');
        if (live(ref)) return Object.assign({ ok: true, again: true, pts: C[1] }, bal(uid));
        if (P.some(r => r.user_id === uid && r.kind === 'challenge' && r.status !== 'void' && r.meta.challenge === a.p_id && r.day > addD(today, -30))) return reject('challenge', a.p_id, 'You won this challenge recently. Try another one!');
        const data = (T('momentum_users').find(r => r.id === uid) || {}).data || {};
        const sched = (data.meds || []).filter(m => !m.paused).reduce((n, m) => n + (m.times || []).length, 0);
        if (a.p_id === 'meds7' && !sched) return reject('challenge', a.p_id, 'Add your medicines first.');
        const end = addD(start, 6) < today ? addD(start, 6) : today;
        const rows = P.filter(r => r.user_id === uid && r.status === 'ok' && (r.kind === 'task' || r.kind === 'dose') && r.day >= start && r.day <= end);
        const days = f => new Set(rows.filter(f).map(r => r.day)).size;
        const fit = new Set((data.tasks || []).filter(t => t.cat === 'fitness').map(t => t.id));
        const got = a.p_id === 'streak7' ? days(() => true) : a.p_id === 'tasks25' ? rows.filter(r => r.kind === 'task').length
          : a.p_id === 'early5' ? days(r => r.kind === 'task' && new Date(r.at).getHours() < 9) : a.p_id === 'move5' ? days(r => r.kind === 'task' && fit.has(r.ref.split(':')[1]))
          : [...new Set(rows.map(r => r.day))].filter(dd => rows.filter(r => r.kind === 'dose' && r.day === dd).length >= sched).length;
        if (got < C[0]) return { ok: false, reason: 'Not done yet: ' + got + ' of ' + C[0] + '.', got, need: C[0] };
        add({ kind: 'challenge', ref, label: 'Challenge won: ' + C[2], pts: C[1], meta: { challenge: a.p_id, start } });
        return fin(Object.assign({ ok: true, pts: C[1] }, bal(uid)));
      }
      if (name === 'momentum_spend') {
        if (!(a.p_pts > 0)) return { ok: false, reason: 'Not allowed.' };
        if (live(a.p_ref)) return Object.assign({ ok: true, again: true }, bal(uid));
        if (bal(uid).balance < a.p_pts) return reject('spend', a.p_ref, 'Not enough verified points.');
        add({ kind: 'spend', ref: a.p_ref, label: a.p_label || '', pts: -a.p_pts }); return fin(Object.assign({ ok: true }, bal(uid)));
      }
      if (name === 'momentum_referral' || name === 'momentum_use_referral') {
        const codes = T('momentum_ref_codes'), refs = T('momentum_referrals'), mstart = today.slice(0, 7);
        const authRow = (d.auth || []).find(x => x.user.id === uid), young = !authRow || !authRow.user.created_at || Date.now() - new Date(authRow.user.created_at) < 14 * 864e5;
        const activeDays = who => new Set(P.filter(r => r.user_id === who && r.status === 'ok' && (r.kind === 'task' || r.kind === 'dose')).map(r => r.day)).size;
        const settle = who => { let n = 0; refs.filter(r => (r.referrer === who || r.friend === who) && !r.rewarded_at).forEach(r => {
          if (activeDays(r.friend) < 5) return;
          if (refs.filter(x => x.referrer === r.referrer && x.rewarded_at && x.rewarded_at.slice(0, 7) === mstart).length >= 10) return;
          r.rewarded_at = new Date().toISOString();
          P.push({ id: P.length + 1, user_id: r.referrer, at: r.rewarded_at, day: today, kind: 'referral', ref: 'referral:' + r.friend, label: 'A friend joined with your code', pts: 500, status: 'ok', meta: { friend: r.friend } });
          P.push({ id: P.length + 1, user_id: r.friend, at: r.rewarded_at, day: today, kind: 'referral', ref: 'welcome:' + r.friend, label: 'Welcome bonus from a friend\'s code', pts: 200, status: 'ok', meta: { referrer: r.referrer } }); n++; }); return n; };
        if (name === 'momentum_use_referral') {
          const c = String(a.p_code || '').trim().toUpperCase();
          if (refs.some(r => r.friend === uid)) return { ok: false, reason: 'You\'ve already used a friend\'s code.' };
          if (!young) return { ok: false, reason: 'Friend codes work in your first 14 days.' };
          const owner = codes.find(x => x.code === c); if (!owner) return reject('referral', c, 'That code doesn\'t exist. Check it and try again.');
          if (owner.user_id === uid) return { ok: false, reason: 'That\'s your own code. Share it with friends instead!' };
          refs.push({ friend: uid, referrer: owner.user_id, code: c, created_at: new Date().toISOString(), rewarded_at: null }); settle(uid);
          return fin(Object.assign({ ok: true }, bal(uid)));
        }
        let mine = codes.find(x => x.user_id === uid);
        if (!mine) { mine = { user_id: uid, code: 'MOMO' + Math.random().toString(16).slice(2, 7).toUpperCase() }; codes.push(mine); }
        const paid = settle(uid);
        return fin(Object.assign({ code: mine.code, paid_now: paid, joined: refs.filter(r => r.referrer === uid).length, rewarded: refs.filter(r => r.referrer === uid && r.rewarded_at).length,
          used: (refs.find(r => r.friend === uid) || {}).code || null, welcome_paid: !!(refs.find(r => r.friend === uid) || {}).rewarded_at,
          can_use: !refs.some(r => r.friend === uid) && young, active_days: activeDays(uid) }, bal(uid)));
      }
      if (name === 'momentum_redeem') {
        let rw = REWARDS[a.p_reward];
        const offer = T('momentum_rewards').find(r => r.id === a.p_reward && r.limited);
        if (!rw && offer) rw = [offer.pts, offer.value_inr, offer.plus_only ? 1 : 0];
        if (!rw) return reject('redeem', a.p_reward, 'Unknown reward.');
        if (live(a.p_ref)) return Object.assign({ ok: true, again: true }, bal(uid));
        if (offer) {
          if (offer.active === false || (offer.starts_on && today < offer.starts_on) || (offer.ends_on && today > offer.ends_on)) return reject('redeem', a.p_reward, 'This offer has ended.');
          if (offer.stock != null && offer.stock <= 0) return reject('redeem', a.p_reward, 'This offer has sold out.');
          if (P.some(r => r.user_id === uid && r.kind === 'redeem' && r.status !== 'void' && r.meta.reward === offer.id)) return reject('redeem', a.p_reward, 'You\'ve already claimed this offer.');
        }
        const urow = T('momentum_users').find(r => r.id === uid) || {};
        if (rw[2] && urow.plan !== 'plus') return reject('redeem', a.p_reward, 'This reward is for Plus members.');
        const b = bal(uid);
        if (b.balance < rw[0]) return reject('redeem', a.p_reward, 'Not enough verified points yet.');
        if (b.claimed_inr + rw[1] > b.cap_inr) return reject('redeem', a.p_reward, 'That would go over this month\'s reward limit.');
        add({ kind: 'redeem', ref: a.p_ref, label: a.p_reward, pts: -rw[0], value_inr: rw[1], meta: { reward: a.p_reward, upi: a.p_upi || null } });
        if (offer && offer.stock != null) offer.stock--;
        return fin(Object.assign({ ok: true }, bal(uid)));
      }
      // momentum_earn
      const kind = a.p_kind, id = a.p_id || '', day = a.p_day, ref = kind + ':' + id + ':' + day;
      if (!day || day < yest || day > tomorrow) return reject(kind, id, 'Only today and yesterday can earn points.');
      const dup = live(ref); if (dup) return Object.assign({ ok: true, pts: dup.pts, status: dup.status, ref, again: true }, bal(uid));
      const urow = T('momentum_users').find(r => r.id === uid); const data = urow && urow.data;
      if (!data) return { ok: false, reason: 'Your account has not synced yet.', retry: true };
      const mult = urow.plan === 'plus' ? 1.5 : 1, dow = new Date(day + 'T12:00').getDay();
      const sameDay = P.filter(r => r.user_id === uid && r.day === day && r.status !== 'void');
      const earned = sameDay.filter(r => ['task', 'dose', 'scratch', 'gift'].includes(r.kind)).reduce((x, r) => x + r.pts, 0);
      const onDay = t => t.repeat === 'daily' || (t.repeat === 'weekdays' && dow >= 1 && dow <= 5) || (t.repeat === 'once' && t.date === day);
      let pts = 0, status = 'ok', verified = null, label = '', meta = {};
      if (kind === 'task') {
        const t = (data.tasks || []).find(x => x.id === id); if (!t) return { ok: false, reason: 'Your account has not synced yet.', retry: true };
        if (!onDay(t)) return reject(kind, id, 'That task isn\'t on the schedule for that day.');
        label = t.title || 'Task';
        if (sameDay.filter(r => r.kind === 'task' && r.pts > 0).length < 8) pts = Math.round(({ l: 35, m: 20 }[t.size] || 10) * mult);
        if ((t.timed | 0) > 0) {
          const tm = T('momentum_timers').find(x => x.user_id === uid && x.k === id + '|' + day);
          if (!tm || Date.now() - new Date(tm.started_at) < t.timed * 60000 - 10000) return reject(kind, id, 'Finish the timer first.');
          verified = 'timer';
        } else if (pts > 0 && Math.random() * 100 < (st.spot_check_pct == null ? 7 : st.spot_check_pct)) status = 'held';
      } else if (kind === 'dose') {
        const [mid, time] = id.split('@'), m = (data.meds || []).find(x => x.id === mid); if (!m) return { ok: false, reason: 'Your account has not synced yet.', retry: true };
        if (m.paused) return reject(kind, id, 'That medicine is paused.');
        if (!(m.times || []).includes(time)) return reject(kind, id, 'That isn\'t a scheduled dose time.');
        if ((m.addedOn || '') >= day) return reject(kind, id, 'A new medicine earns points from the next day.');
        label = `${m.name} (${time})`; meta = { full: Math.round(10 * mult) };
        if (proofOk(uid, a.p_proof)) { pts = meta.full; verified = 'photo'; } else pts = Math.round(5 * mult);
      } else if (kind === 'scratch') {
        const need = Math.min(3, (data.tasks || []).filter(onDay).length);
        if (!need || sameDay.filter(r => r.kind === 'task').length < need) return reject(kind, id, 'Finish your daily goal first.');
        const x = Math.random() * 100; label = 'Scratch card'; pts = x < 30 ? 5 : x < 60 ? 10 : x < 80 ? 15 : x < 92 ? 20 : x < 98 ? 30 : 50;
      } else if (kind === 'gift') {
        const FEST = { christmas: 'Christmas', diwali: 'Diwali', holi: 'Holi', newyear: 'New Year', halloween: 'Halloween', sankranti: 'Makar Sankranti' };
        if (!FEST[st.season] || (st.season_ends && today > st.season_ends)) return reject(kind, id, 'There is no gift today.');
        label = FEST[st.season] + ' gift'; pts = [5, 10, 10, 15, 15, 20][Math.floor(Math.random() * 6)];
      } else return reject(kind, id, 'Unknown kind of points.');
      pts = Math.max(0, Math.min(pts, (st.daily_max == null ? 400 : st.daily_max) - earned));
      add({ day, kind, ref, label, pts, status, verified, proof: verified === 'photo' ? a.p_proof : null, meta });
      return fin(Object.assign({ ok: true, pts, status, verified, ref }, bal(uid)));
    }

    /* ---- storage (private proof photos) ---- */
    const storage = {
      from(bucket) {
        return {
          async upload(path, file) {
            const u = cur(); if (!u || !path.startsWith(u.id + '/')) return { data: null, error: { message: 'new row violates row-level security policy' } };
            const url = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(file); });
            const d = db(); d.storage = d.storage || {}; d.storage[path] = url; save(d); return { data: { path }, error: null };
          },
          async remove(paths) {
            const u = cur(), d = db(); if (!u) return { data: null, error: { message: 'not signed in' } };
            (paths || []).filter(p => p.startsWith(u.id + '/')).forEach(p => { delete (d.storage || {})[p]; }); save(d); return { data: [], error: null };
          },
          async createSignedUrl(path) {
            const u = cur(), d = db(); if (!u || !((bucket === 'momentum-support' ? can('support') : can('points')) || path.startsWith(u.id + '/')) || !(d.storage || {})[path]) return { data: null, error: { message: 'Object not found' } };
            return { data: { signedUrl: d.storage[path] }, error: null };
          }
        };
      }
    };
    // edge functions: record what was asked (the admin console asks momentum-push to send support replies now)
    const functions = { invoke(name, o) { const d = db(); d.fnCalls = (d.fnCalls || []).concat([{ name, body: (o && o.body) || null, by: (cur() || {}).email || null }]); save(d); return ok(o && o.body && o.body.kind === 'test' ? { phones: 1, sent: 1 } : { supportSent: 0 }); } };
    return { auth, from, rpc, storage, functions };
  }
  window.supabase = { createClient };
})();
