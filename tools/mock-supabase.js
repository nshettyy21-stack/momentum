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
    const teamRole = () => { const u = cur(), d = db(); if (!u || !d.rev) return null; const t = ((d.tables.momentum_admins) || []).find(r => r.email.toLowerCase() === u.email.toLowerCase() && r.active !== false); return t ? t.role : null; };
    const isAdmin = () => { const u = cur(); return !!u && (db().admins.includes(u.email) || teamRole() === 'admin'); };
    const isStaff = () => isAdmin() || teamRole() === 'support';
    const listeners = [];
    const setSession = s => { if (s) localStorage.setItem(sKey, JSON.stringify(s)); else localStorage.removeItem(sKey); listeners.forEach(cb => cb(s ? 'SIGNED_IN' : 'SIGNED_OUT', s)); };

    const auth = {
      getSession: () => ok({ session: session() }),
      onAuthStateChange: cb => { listeners.push(cb); return { data: { subscription: { unsubscribe() {} } } }; },
      signUp({ email, password, options }) {
        const d = db();
        if (d.auth.find(a => a.email === email)) return fail('User already registered');
        const user = { id: uid(), email, user_metadata: (options && options.data) || {} };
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
      signOut() { setSession(null); return ok({}); }
    };

    function from(table) {
      const q = { table, op: 'select', filters: [], row: null, order: null, lim: null, single: false, maybe: false, cols: '*' };
      const ADMIN_TABLES = ['momentum_admin_log', 'momentum_admin_notes', 'momentum_announcements', 'momentum_settings', 'momentum_admins'];
      const OWNED = ['momentum_tickets', 'momentum_ticket_msgs'];
      const visible = rows => {
        const u = cur();
        if (table === 'momentum_announcements' || table === 'momentum_settings') return rows;
        if (OWNED.includes(table)) return isStaff() ? rows : u ? rows.filter(r => r.user_id === u.id) : [];
        if (!u) return [];
        if (ADMIN_TABLES.includes(table)) return isAdmin() ? rows : [];
        if (table === 'momentum_push_subs') return isAdmin() ? rows : rows.filter(r => r.user_id === u.id);
        return isAdmin() ? rows : rows.filter(r => r.id === u.id);
      };
      const exec = () => {
        const d = db(), u = cur();
        if ((ADMIN_TABLES.includes(table) || OWNED.includes(table)) && !d.rev && q.op === 'select') return fail(`relation "public.${table}" does not exist`);
        if (ADMIN_TABLES.includes(table) && !d.rev) return fail(`relation "public.${table}" does not exist`);
        const rows = d.tables[table] || (d.tables[table] = []);
        const match = r => q.filters.every(([k, v]) => r[k] === v);
        const adminOnly = ADMIN_TABLES.includes(table);
        if (q.op === 'upsert') {
          if (adminOnly) {
            if (!isAdmin()) return fail('permission denied');
            const key = q.opts && q.opts.onConflict || 'id';
            const i = rows.findIndex(r => r[key] === q.row[key]);
            if (i >= 0) rows[i] = Object.assign({}, rows[i], q.row); else rows.push(Object.assign({ id: rows.length + 1 }, q.row));
            save(d); return ok(null);
          }
          if (table === 'momentum_push_subs') {
            if (!u || q.row.user_id !== u.id) return fail('new row violates row-level security policy');
            const i = rows.findIndex(r => r.endpoint === q.row.endpoint);
            if (i >= 0) rows[i] = q.row; else rows.push(q.row); save(d); return ok(null);
          }
          if (!u || q.row.id !== u.id) return fail('new row violates row-level security policy');
          const i = rows.findIndex(r => r.id === q.row.id);
          if (i >= 0) rows[i] = Object.assign({}, rows[i], q.row); else rows.push(Object.assign({ created_at: new Date().toISOString(), admin_rev: 0 }, q.row));
          if (!d.rev) rows.forEach(r => delete r.admin_rev);
          save(d); return ok(null);
        }
        if (q.op === 'update' && OWNED.includes(table)) {
          if (!d.rev) return fail(`relation "public.${table}" does not exist`);
          rows.filter(match).filter(r => isStaff() || (u && r.user_id === u.id)).forEach(r => Object.assign(r, q.row)); save(d); return ok(null);
        }
        if (q.op === 'update') {
          if (!isAdmin()) return fail('permission denied');
          if (!d.rev && 'admin_rev' in q.row) return fail('column "admin_rev" of relation "momentum_users" does not exist');
          rows.filter(match).forEach(r => Object.assign(r, q.row)); save(d); return ok(null);
        }
        if (q.op === 'insert') {
          if (OWNED.includes(table)) {
            if (!d.rev) return fail(`relation "public.${table}" does not exist`);
            if (!isStaff() && !(u && q.row.user_id === u.id)) return fail('new row violates row-level security policy');
          } else if (table === 'momentum_admin_log' && isStaff() && u && q.row.admin_email === u.email) { /* staff log their own actions */
          } else if (!isAdmin()) return fail('permission denied');
          const now = new Date().toISOString();
          const r = Object.assign({ id: rows.reduce((m, x) => Math.max(m, +x.id || 0), 0) + 1, at: now }, table === 'momentum_tickets' ? { created_at: now, updated_at: now, status: 'open' } : {}, q.row);
          rows.push(r); save(d); return ok(q.single ? JSON.parse(JSON.stringify(r)) : null);
        }
        if (q.op === 'delete') {
          const keep = rows.filter(r => !(match(r) && (isAdmin() || (!adminOnly && u && r.id === u.id))));
          d.tables[table] = keep; save(d); return ok(null);
        }
        let out = visible(rows).filter(match).map(r => JSON.parse(JSON.stringify(r)));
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
      if (name === 'momentum_my_role') return d.rev ? ok(isAdmin() ? 'admin' : isStaff() ? 'support' : null) : fail('Could not find the function public.momentum_my_role in the schema cache');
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
      return fail('no such function');
    }
    return { auth, from, rpc };
  }
  window.supabase = { createClient };
})();
