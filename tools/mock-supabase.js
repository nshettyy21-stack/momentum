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
      const ADMIN_TABLES = ['momentum_admin_log', 'momentum_admin_notes', 'momentum_announcements', 'momentum_settings', 'momentum_admins', 'momentum_points_rejects', 'momentum_rewards'];
      const OWNED = ['momentum_tickets', 'momentum_ticket_msgs'];
      const visible = rows => {
        const u = cur();
        if (table === 'momentum_announcements' || table === 'momentum_settings') return rows;
        if (OWNED.includes(table)) return isStaff() ? rows : u ? rows.filter(r => r.user_id === u.id) : [];
        if (!u) return [];
        if (ADMIN_TABLES.includes(table)) return isAdmin() ? rows : [];
        if (table === 'momentum_push_subs' || table === 'momentum_points') return isAdmin() ? rows : rows.filter(r => r.user_id === u.id);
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
          const r = Object.assign({ id: rows.reduce((m, x) => Math.max(m, +x.id || 0), 0) + 1, at: now }, table === 'momentum_tickets' ? { created_at: now, updated_at: now, status: 'open' } : table === 'momentum_points' ? { status: 'ok', meta: {} } : {}, q.row);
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
      if (name === 'momentum_forget_me') { const u = cur(); if (u) { ['momentum_points', 'momentum_points_rejects', 'momentum_timers', 'momentum_care_links'].forEach(t => { d.tables[t] = (d.tables[t] || []).filter(r => r.user_id !== u.id || (t === 'momentum_points' && r.kind === 'redeem')); }); save(d); } return ok(null); }
      if (/^momentum_(balance|earn|prove|undo|timer_start|spend|redeem|care_link|care_view|care_confirm)$/.test(name)) {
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
      if (name === 'momentum_spend') {
        if (!(a.p_pts > 0)) return { ok: false, reason: 'Not allowed.' };
        if (live(a.p_ref)) return Object.assign({ ok: true, again: true }, bal(uid));
        if (bal(uid).balance < a.p_pts) return reject('spend', a.p_ref, 'Not enough verified points.');
        add({ kind: 'spend', ref: a.p_ref, label: a.p_label || '', pts: -a.p_pts }); return fin(Object.assign({ ok: true }, bal(uid)));
      }
      if (name === 'momentum_redeem') {
        const rw = REWARDS[a.p_reward]; if (!rw) return reject('redeem', a.p_reward, 'Unknown reward.');
        if (live(a.p_ref)) return Object.assign({ ok: true, again: true }, bal(uid));
        const urow = T('momentum_users').find(r => r.id === uid) || {};
        if (rw[2] && urow.plan !== 'plus') return reject('redeem', a.p_reward, 'This reward is for Plus members.');
        const b = bal(uid);
        if (b.balance < rw[0]) return reject('redeem', a.p_reward, 'Not enough verified points yet.');
        if (b.claimed_inr + rw[1] > b.cap_inr) return reject('redeem', a.p_reward, 'That would go over this month\'s reward limit.');
        add({ kind: 'redeem', ref: a.p_ref, label: a.p_reward, pts: -rw[0], value_inr: rw[1], meta: { reward: a.p_reward, upi: a.p_upi || null } }); return fin(Object.assign({ ok: true }, bal(uid)));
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
        if (st.season !== 'christmas' || (st.season_ends && today > st.season_ends)) return reject(kind, id, 'There is no gift today.');
        label = 'Christmas gift'; pts = [5, 10, 10, 15, 15, 20][Math.floor(Math.random() * 6)];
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
            const u = cur(), d = db(); if (!u || !(isAdmin() || path.startsWith(u.id + '/')) || !(d.storage || {})[path]) return { data: null, error: { message: 'Object not found' } };
            return { data: { signedUrl: d.storage[path] }, error: null };
          }
        };
      }
    };
    return { auth, from, rpc, storage };
  }
  window.supabase = { createClient };
})();
