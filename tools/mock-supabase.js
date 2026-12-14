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
    const isAdmin = () => { const u = cur(); return !!u && db().admins.includes(u.email); };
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
      const ADMIN_TABLES = ['momentum_admin_log', 'momentum_admin_notes', 'momentum_announcements'];
      const visible = rows => {
        const u = cur();
        if (table === 'momentum_announcements') return rows;
        if (!u) return [];
        if (ADMIN_TABLES.includes(table)) return isAdmin() ? rows : [];
        return isAdmin() ? rows : rows.filter(r => r.id === u.id);
      };
      const exec = () => {
        const d = db(), u = cur();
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
          if (!u || q.row.id !== u.id) return fail('new row violates row-level security policy');
          const i = rows.findIndex(r => r.id === q.row.id);
          if (i >= 0) rows[i] = Object.assign({}, rows[i], q.row); else rows.push(Object.assign({ created_at: new Date().toISOString(), admin_rev: 0 }, q.row));
          if (!d.rev) rows.forEach(r => delete r.admin_rev);
          save(d); return ok(null);
        }
        if (q.op === 'update') {
          if (!isAdmin()) return fail('permission denied');
          if (!d.rev && 'admin_rev' in q.row) return fail('column "admin_rev" of relation "momentum_users" does not exist');
          rows.filter(match).forEach(r => Object.assign(r, q.row)); save(d); return ok(null);
        }
        if (q.op === 'insert') {
          if (!isAdmin()) return fail('permission denied');
          rows.push(Object.assign({ id: rows.length + 1, at: new Date().toISOString() }, q.row)); save(d); return ok(null);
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
        insert(row) { q.op = 'insert'; q.row = row; return exec(); },
        delete() { q.op = 'delete'; return b; },
        then(res, rej) { return exec().then(res, rej); }
      };
      return b;
    }
    return { auth, from, rpc: name => name === 'is_momentum_admin' ? ok(isAdmin()) : fail('no such function') };
  }
  window.supabase = { createClient };
})();
