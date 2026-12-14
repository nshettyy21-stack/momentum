/* The points economy and plan rules in one place, so the business can tune them.
   All rupee amounts are INR. */
(function (M) {
  'use strict';
  const U = M.util;

  const E = M.Economy = {
    POINTS_PER_RUPEE: 10,                       // 10 points = ₹1
    TASK_POINTS: { s: 10, m: 20, l: 35 },       // small / medium / big effort
    DOSE_POINTS: 10,                            // per scheduled dose, once
    DAILY_TASK_LIMIT: 8,                        // tasks beyond this still count, but earn 0 points
    payoutPct: 50,                              // rewards a month can be worth at most this % of the plan price (set in the admin console)

    PLANS: {
      basic: {
        id: 'basic', name: 'Basic', price: 299, multiplier: 1, premium: false, caregiver: false,
        get monthlyClaim() { return Math.floor(this.price * E.payoutPct / 100); },
        get perks() { return ['Tasks, routines and medicine reminders', 'Points on every completed task and dose', 'Restaurant, café and grocery coupons', `Claim up to ₹${this.monthlyClaim} of rewards a month`, 'MOMO companion and your avatar']; }
      },
      plus: {
        id: 'plus', name: 'Plus', price: 399, multiplier: 1.5, premium: true, caregiver: true,
        get monthlyClaim() { return Math.floor(this.price * E.payoutPct / 100); },
        get perks() { return ['Everything in Basic', '1.5x points on every task and dose', 'Google Pay cashback and premium restaurant partners', `Claim up to ₹${this.monthlyClaim} of rewards a month`, 'Caregiver access with missed-dose alerts']; }
      }
    },

    LEVELS: [
      { at: 0, name: 'Seedling' }, { at: 500, name: 'Sprout' }, { at: 1500, name: 'Sapling' },
      { at: 4000, name: 'Steady' }, { at: 9000, name: 'Unstoppable' }, { at: 18000, name: 'Momentum master' }
    ],

    get plan() { return E.PLANS[M.Store.state.plan.id] || E.PLANS.basic; },

    rupees(points) { return points / E.POINTS_PER_RUPEE; },
    fmtINR(n) { return '₹' + (Math.round(n * 100) / 100).toLocaleString('en-IN'); },

    level(lifetime) {
      let cur = E.LEVELS[0], next = null;
      E.LEVELS.forEach((l, i) => { if (lifetime >= l.at) { cur = l; next = E.LEVELS[i + 1] || null; } });
      return { n: E.LEVELS.indexOf(cur) + 1, name: cur.name, next, progress: next ? (lifetime - cur.at) / (next.at - cur.at) : 1 };
    },

    /** Points a task would earn right now (0 when the daily task limit is used up). */
    taskPoints(task) {
      const d = M.Store.day();
      if (d.earnedTasks >= E.DAILY_TASK_LIMIT) return 0;
      return Math.round(E.TASK_POINTS[task.size || 's'] * E.plan.multiplier);
    },

    /** Medicine safeguard: a dose earns only if it's on a schedule set before today,
        the medicine isn't paused, and it hasn't been logged yet. Extra doses can't exist. */
    dosePoints(med, verified) {
      if (med.paused) return 0;
      if (med.addedOn >= U.today()) return 0;
      // with an account, a plain tick earns half; a photo or the caregiver confirming earns the rest
      const full = Math.round(E.DOSE_POINTS * E.plan.multiplier);
      return M.Ledger && M.Ledger.on && !verified ? Math.round(E.DOSE_POINTS / 2 * E.plan.multiplier) : full;
    },

    claimedThisMonth() {
      const L = M.Ledger && M.Ledger.on && M.Ledger.last;
      if (L) return Number(L.claimed_inr) || 0;
      const m = U.monthKey();
      return M.Store.state.redemptions.filter(r => r.month === m).reduce((s, r) => s + (r.value || 0), 0);
    },
    claimCap() { const L = M.Ledger && M.Ledger.on && M.Ledger.last; return L ? Number(L.cap_inr) : E.plan.monthlyClaim; },
    claimLeft() { return Math.max(0, E.claimCap() - E.claimedThisMonth()); },

    tasksForToday() {
      const today = U.today(), wd = new Date().getDay();
      return M.Store.state.tasks.filter(t => t.repeat === 'daily' || (t.repeat === 'weekdays' && wd >= 1 && wd <= 5) || (t.repeat === 'once' && t.date === today))
        .sort((a, b) => (a.time || '99') < (b.time || '99') ? -1 : 1);
    },
    dosesForToday() {
      const out = [];
      M.Store.state.meds.filter(m => !m.paused).forEach(m => m.times.forEach(t => out.push({ key: m.id + '@' + t, med: m, time: t })));
      return out.sort((a, b) => a.time < b.time ? -1 : 1);
    },
    earnedOn(day) {
      return M.Store.state.history.filter(h => h.day === day && (h.kind === 'earn' || h.kind === 'undo')).reduce((s, h) => s + h.pts, 0);
    }
  };
})(window.Momentum = window.Momentum || {});
