/**
 * Household Finance Tracker — Export.gs
 * "Copy financial snapshot for AI": a plain-text briefing of the household's finances, ready to paste
 * into an AI chat. Worked out from the raw tables in plain JavaScript with the same rules the tabs use
 * (Spending, Financial Summary, Savings & Reserves, Groceries, Utilities, Debts), so its figures match
 * what the owner sees there. Summaries only: monthly totals and top-N lists, never every transaction,
 * so it stays short enough to paste.
 *
 * Contains first names (the Persons list), balances, debts and rates from the owner's own workbook.
 * Leaves out account numbers (the last four digits the bank feed adds to account names are taken off),
 * external IDs, tokens, receipt and order numbers, trip IDs and store locations.
 */

function exportSnapshot() {
  const ui = ui_();
  const html = HtmlService.createHtmlOutputFromFile('ExportDialog').setWidth(760).setHeight(640);
  ui.showModalDialog(html, 'Copy financial snapshot for AI');
}

/** Server call for the dialog. */
function getSnapshotText() {
  return buildSnapshotText_(collectSnapshotData_());
}

/* ---------- collection (reads the Sheet) ---------- */

function collectSnapshotData_() {
  const ss = ss_();
  const named = (name) => { const r = ss.getRangeByName(name); return r ? r.getValue() : ''; };
  return {
    asOf: new Date(),
    tz: Session.getScriptTimeZone(),
    persons: HFT.PERSONS,
    samplePresent: named('SETTING_SAMPLE_PRESENT') === true,
    extraAll: Number(named('SETTING_DEBT_EXTRA_ALL') || 0),
    extraMethod: String(named('SETTING_DEBT_EXTRA_METHOD') || ''),
    household: String(named('SETTING_HOUSEHOLD') || '').trim(),
    income: readTable_(tdef_('INCOME')),
    tx: readTable_(tdef_('TX')),
    accounts: readTable_(tdef_('ACCOUNTS')),
    debts: readTable_(tdef_('DEBTS')),
    goals: readTable_(tdef_('GOALPLAN')),
    strategies: readTable_(tdef_('STRAT')),
    savings: readTable_(tdef_('SAVEJ')),
    qdr: readTable_(tdef_('QDR')),
    funds: readTable_(tdef_('FUNDS')),
    budgets: readTable_(tdef_('BUDGET')),
    plans: readTable_(tdef_('PLAN')),
    expected: readTable_(tdef_('EXPECT')),
    recurring: readTable_(tdef_('RECUR')),
    medical: ss_().getSheetByName(SHEETS.MEDICAL) ? readTable_(tdef_('MEDBILLS')) : [],
    credit: readTable_(tdef_('CREDIT')),
    nw: readTable_(tdef_('NW')),
    staging: readTable_(tdef_('STAGING')),
    reviews: readTable_(tdef_('REVIEW')),
    util: readTable_(tdef_('UTIL')),
    groc: readTable_(tdef_('GROC')),
    grocNames: readTable_(tdef_('GROCNAMES')),
  };
}

/* ---------- pure builder ---------- */

function buildSnapshotText_(d) {
  const L = [];
  const arr = (x) => Array.isArray(x) ? x : [];
  const num = (v) => { const x = Number(v); return (v === '' || v === null || v === undefined || isNaN(x)) ? 0 : x; };
  const isNum = (v) => v !== '' && v !== null && v !== undefined && !isNaN(Number(v));
  const money = (n) => { const v = num(n); const s = Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); return (v < 0 ? '-$' : '$') + s; };
  const pct = (n) => (n === '' || n === null || n === undefined || isNaN(Number(n))) ? '—' : (Number(n) * 100).toFixed(1) + '%';
  const pad = (n) => String(n).padStart(2, '0');
  const isDate = (dt) => dt instanceof Date && !isNaN(dt);
  const mk = (dt) => isDate(dt) ? dt.getFullYear() + '-' + pad(dt.getMonth() + 1) : '';
  const monthName = (key) => { const [y, m] = key.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' }); };
  const shortMonth = (key) => { const [y, m] = key.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleString('en-US', { month: 'short', year: 'numeric' }); };
  // Apps Script runs JavaScript in the script's time zone (America/Detroit), so the local date parts are the Sheet's
  // dates. (toISOString is UTC: after about 7 pm the date would read as tomorrow.)
  const dateStr = (dt) => isDate(dt) ? dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate()) : (dt ? String(dt) : '—');
  const sum = (rows, f) => rows.reduce((s, r) => s + num(f(r)), 0);
  // the bank feed names an account "Card ····1234"; the last four digits are not needed here
  const clean = (s) => String(s === undefined || s === null ? '' : s).replace(/\s*[·•*.]{2,}\s*\d{2,6}\b/g, '').trim();
  const cell = (v) => String(v === undefined || v === null ? '' : v).replace(/\|/g, '/').replace(/[\r\n]+/g, ' ');
  // a markdown table whose delimiter row always has one entry per column: cols = [[title, 'l' | 'r'], …]
  const table = (cols, rows) => {
    L.push('| ' + cols.map(c => cell(c[0])).join(' | ') + ' |');
    L.push('|' + cols.map(c => c[1] === 'r' ? '---:' : '---').join('|') + '|');
    rows.forEach(r => L.push('| ' + cols.map((c, i) => cell(r[i])).join(' | ') + ' |'));
  };

  const persons = arr(d.persons);
  const income = arr(d.income), tx = arr(d.tx), accounts = arr(d.accounts), debts = arr(d.debts), qdr = arr(d.qdr);
  const funds = arr(d.funds), budgets = arr(d.budgets), plans = arr(d.plans), expected = arr(d.expected), recurring = arr(d.recurring), medical = arr(d.medical);
  const credit = arr(d.credit), nw = arr(d.nw), staging = arr(d.staging), reviews = arr(d.reviews);
  const util = arr(d.util), groc = arr(d.groc), grocNames = arr(d.grocNames);
  const today = d.asOf;

  // Derive totals from entered columns (the snapshot stays right even if a formula is off).
  const live = tx.filter(t => t.isDeleted !== true);
  const isEst = (r) => String(r.notes || '').indexOf(INCOME_FROM_DEPOSIT_MARK) >= 0;
  income.forEach(r => { r._month = mk(isDate(r.payDate) ? r.payDate : r.month); r._take = incomeTakeHome_(r); r._est = isEst(r); });
  live.forEach(t => { t._month = mk(isDate(t.date) ? t.date : t.month); });
  const curKey = mk(new Date(today.getFullYear(), today.getMonth(), 1));
  const months = [];
  for (let i = 5; i >= 0; i--) months.push(mk(new Date(today.getFullYear(), today.getMonth() - i, 1)));
  const lastFull = months[months.length - 2];
  const inMonth = (rows, key) => rows.filter(r => r._month === key);
  // bank charges still waiting on Import Staging count as flexible spending, as in the Sheet (the owner, 2026-11-27); they never
  // make a month count as "a month with spending" (typMonths below looks at Transactions only)
  const waitTx = waitingAsTransactions_(staging, waitingContext_(tx, recurring));
  waitTx.forEach(t => { t._month = mk(t.date); });
  const spendTx = live.filter(t => t.type === 'Expense' || t.type === 'Refund');
  const spendRows = spendTx.concat(waitTx);
  const net = (rows) => sum(rows.filter(t => t.type === 'Expense'), t => t.amount) - sum(rows.filter(t => t.type === 'Refund'), t => t.amount);
  // the typical month: the last 3 full months that have spending recorded (the Spending tab's "Last 3 full months");
  // a month with nothing recorded is skipped, never counted as zero
  const full3 = months.slice(-4, -1);
  const typMonths = full3.filter(m => spendTx.some(t => t._month === m));
  const K = typMonths.length;
  const txMonths3 = full3.filter(m => live.some(t => t._month === m));
  const txDates = live.filter(t => isDate(t.date)).map(t => t.date.getTime());
  const firstTx = txDates.length ? new Date(Math.min.apply(null, txDates)) : null;

  L.push('# Household Finance Snapshot');
  L.push('As of ' + dateStr(today) + ' · generated by the Household Finance Tracker (Google Sheets). Household: ' + persons.join(' and ') + '.');
  if (d.household) L.push('Household makeup (for national comparisons; from App Setup): ' + cell(d.household));
  if (d.samplePresent) L.push('**Note: this workbook still contains SAMPLE data (rows tagged SAMPLE). Figures below mix sample and real entries until Clear sample data has been run.**');
  L.push('');
  L.push('## How to read this');
  L.push('- Months are calendar months; "to date" means the current month so far. ' + (firstTx ? 'Bank transactions on record start ' + dateStr(firstTx) + '; there is no spending on record before that.' : 'No transactions are on record yet.'));
  L.push('- Spending = expenses − refunds, deleted rows left out. Transfers, savings, debt payments and the parent row of a split purchase are not spending; the pieces of a split are (a Costco charge is split by its receipt into groceries, household supplies, gas and so on).');
  L.push('- Bank charges not reviewed yet (still on Import Staging) count as flexible spending under "' + WAITING_LABEL + '" until they are reviewed and imported' + (waitTx.length ? ': ' + waitTx.length + ' now, ' + money(sum(waitTx, t => t.amount)) : ': none now') + '. Left out: money coming in, $0 or $1 card holds, card and loan payments and moves between own accounts (by the bank\'s category), charges already on Transactions, and bills that record themselves.');
  L.push('- "Month in review" is the last full calendar month, in detail: that month is what a monthly review looks at. "This month so far" gives the same detail for the month in progress, which is partial.');
  L.push('- A typical month is the average of the months that have spending recorded; an empty month is never counted as zero.');
  L.push('- "Flexible" means two things in the workbook: Spending Type = Flexible (the Monthly Plan\'s target and weekly guidance), and everything not marked Fixed (the Financial Summary\'s flexible average). Each figure below says which.');
  L.push('- Income is take-home pay from the Income tab. A paycheck marked "from deposit" came from a bank deposit with no pay stub: its take-home is the real deposit; its gross pay and deductions are estimates.');
  L.push('- Bills ticked Record Automatically on Recurring Payments (such as rent paid by Venmo) are entered on their due day before the payment shows, and reduced as the real payments arrive, so each counts once.');
  L.push('- Groceries are Food → Groceries plus Food → Alcohol (the household counts alcohol as groceries).');
  L.push('- Savings & reserves funds are labels on money that already sits in the account balances (a fund backed by an account is that whole account), not extra money: never add the funds to the accounts.');
  L.push('- Household Debt is every debt on the Debts tab, as on the Financial Summary; student loans are also shown on their own. A debt\'s balance is the linked account\'s live balance when there is one, else the latest Quarterly Debt Review, else the original balance.');
  L.push('');

  /* The month in review: the last full calendar month in detail (the owner, 2026-11-27: the monthly review is about last
     month itself, not averages), and the same detail for this month so far. */
  const prevKey = (key) => { const [y, m] = key.split('-').map(Number); return mk(new Date(y, m - 2, 1)); };
  const FEE_SUBS = ['Bank Fees', 'Card & Processing Fees', 'Late Fees'];
  const monthBlock = (key, title, toDate) => {
    const incRows = inMonth(income, key), sp = inMonth(spendRows, key), all = inMonth(live, key);
    const before = inMonth(spendRows, prevKey(key));
    L.push('## ' + title);
    if (!incRows.length && !sp.length && !all.length) { L.push('Nothing is recorded for ' + monthName(key) + '.'); L.push(''); return false; }
    const inc = sum(incRows, r => r._take), spent = net(sp);
    const sav = sum(all.filter(t => t.type === 'Savings'), t => t.amount), debt = sum(all.filter(t => t.type === 'Debt Payment'), t => t.amount);
    const waiting = sum(sp.filter(t => t._waiting), t => t.amount);
    const startsPartway = (k) => !!firstTx && mk(firstTx) === k && firstTx.getDate() > 3;
    if (toDate) L.push('To date, as of ' + dateStr(today) + ': the month is not over, so these are partial figures. ' + monthName(prevKey(key)) + ' is shown beside it as a full month, so the two are not like for like.');
    if (startsPartway(key)) L.push('Bank transactions on record start ' + dateStr(firstTx) + ', partway through this month, so its spending is incomplete.');
    if (startsPartway(prevKey(key))) L.push('Bank transactions on record start ' + dateStr(firstTx) + ', partway through ' + monthName(prevKey(key)) + ', so comparisons with that month are incomplete.');
    L.push('- Came in (take-home): ' + money(inc) + (persons.length ? ' (' + persons.map(p => p + ' ' + money(sum(incRows.filter(r => r.person === p), r => r._take))).join(' · ') + ')' : '') + ', from ' + incRows.length + ' paycheck(s).');
    if (!all.length && !sp.length) {
      // paychecks but no bank records (the months before the bank feed began): spending is unknown, not zero
      L.push('- No bank transactions are recorded for this month, so spending and what was left over are unknown.');
      L.push('');
      return false;
    }
    L.push('- Spent: ' + money(spent) + (before.length ? ' (' + monthName(prevKey(key)) + (toDate ? ', a full month' : '') + ': ' + money(net(before)) + ')' : '') + (waiting ? ', including ' + money(waiting) + ' not categorized yet' : '') + '.');
    L.push('- Saved (cash moved to savings): ' + money(sav) + '. Debt payments: ' + money(debt) + '.');
    // each debt's payments against its minimum (the data review 2026-12-01: a past month counts the payments actually made; the
    // part paid beyond each debt's own minimum is extra, worked out debt by debt)
    const dp = debtPaymentsInMonth_(all.filter(t => t.type === 'Debt Payment'), debts);
    if (dp.rows.length || dp.unlinked) L.push('- Debt payments by debt: ' + dp.rows.map(d => d.name + ' ' + money(d.paid) + ' (minimum ' + (d.min ? money(d.min) : 'not set') + (d.extra ? ', extra ' + money(d.extra) : '') + (d.short ? (toDate ? ', ' + money(d.short) + ' of the minimum not paid yet' : ', ' + money(d.short) + ' of the minimum not paid') : '') + ')').join(' · ')
      + '. Minimums paid: ' + money(dp.minPaid) + ' · extra beyond the minimums: ' + money(dp.extra) + (dp.minShort ? ' · minimums ' + (toDate ? 'not paid yet' : 'not paid (still owed)') + ': ' + money(dp.minShort) : '') + (dp.unlinked ? ' · not linked to a debt: ' + money(dp.unlinked) : '') + '.');
    // savings taken from pay before take-home (the owner, 2026-12-01: count them in the 50/30/20 split, without counting too much):
    // the Retirement Contribution on each paycheck (pension included) and the HSA deposits, less the medical bills paid from the HSA
    // that month (only what stays in the HSA is saved). Employer money is not taken from pay and is left out.
    const pr = payrollSavingsInMonth_(incRows, accounts, expected, medical.filter(b => b.isDeleted !== true && b.paidFrom === 'HSA card' && isDate(b.paidDate) && mk(b.paidDate) === key), r => r._est);
    if (pr.retirement || pr.hsaIn || pr.hsaBills) L.push('- Saved from pay before take-home (payroll): retirement ' + money(pr.retirement) + ' (the pension contribution included) · HSA deposits from pay ' + money(pr.hsaIn)
      + '. Medical bills paid from the HSA this month: ' + money(pr.hsaBills) + ' (a need, not in "Spent" above). HSA saved: ' + money(pr.hsaNet) + ' (deposits less those bills' + (pr.hsaNet < 0 ? '; below zero, older HSA savings were used' : '') + ')'
      + (pr.estimated ? '; ' + pr.estimated + ' paycheck(s) estimated from a bank deposit, using the job\'s last pay stub' : '') + '. Employer money is not included. None of this is in "Came in" or "Saved" above.');
    L.push('- Left over: ' + money(inc - spent - sav - debt) + ' = came in − spent − saved − debt payments.');
    L.push('- By Spending Type: ' + ['Fixed', 'Flexible', 'Planned Irregular', 'Unexpected'].map(stp => stp + ' ' + money(net(sp.filter(t => t.spendingType === stp)))).join(' · ') + ' · no type set ' + money(net(sp.filter(t => !t.spendingType))) + '.');
    // for the national comparisons in the monthly review (the owner, 2026-11-29): groceries against the USDA food plans, and
    // needs / wants against the 50/30/20 rule of thumb
    L.push('- Groceries (Food → Groceries + Alcohol): ' + money(net(sp.filter(isGrocery))) + ' (of which alcohol ' + money(net(sp.filter(isAlcohol))) + ').');
    L.push('- By Need/Want: needs ' + money(net(sp.filter(t => t.needWant === 'Need'))) + ' · wants ' + money(net(sp.filter(t => t.needWant === 'Want'))) + ' · not marked ' + money(net(sp.filter(t => t.needWant !== 'Need' && t.needWant !== 'Want'))) + ' (debt payments and savings are not spending and are listed above).');
    const pl = plans.filter(p => mk(p.month) === key)[0];
    if (pl) {
      const tgt = num(pl.target) > 0 ? num(pl.target) : num(pl.autoTarget), fl = net(sp.filter(t => t.spendingType === 'Flexible'));
      L.push('- Flexible target ' + money(tgt) + (num(pl.target) > 0 ? ' (set by hand)' : ' (automatic)') + '; flexible spent ' + money(fl) + '; ' + (tgt - fl >= 0 ? money(tgt - fl) + ' under' : money(fl - tgt) + ' over') + (toDate ? ' so far.' : '.'));
    }
    const fees = net(all.filter(t => FEE_SUBS.indexOf(t.subcategory) >= 0));
    if (fees) L.push('- Bank, card and late fees: ' + money(fees) + ' (card interest counts here when it was filed as a card fee).');
    const cats = {};
    sp.concat(before).forEach(t => { cats[catOf(t)] = true; });
    const rows = Object.keys(cats).map(c => ({ c, v: net(sp.filter(t => catOf(t) === c)), b: net(before.filter(t => catOf(t) === c)) })).sort((a, b) => b.v - a.v);
    if (rows.length) {
      L.push('');
      // a month in progress beside a full month is not like for like, so it gets no Change column
      const cols = [['Category', 'l'], [monthName(key) + (toDate ? ' (to date)' : ''), 'r'], [monthName(prevKey(key)) + (toDate ? ' (full month)' : ''), 'r']].concat(toDate ? [] : [['Change', 'r']]);
      table(cols, rows.map(r => [r.c, money(r.v), before.length ? money(r.b) : '—', before.length ? money(r.v - r.b) : '—']).concat([['**Total**', money(spent), before.length ? money(net(before)) : '—', before.length ? money(spent - net(before)) : '—']]));
    }
    // the largest purchases that were not fixed bills, by category only (no shop names or bank descriptions leave the Sheet)
    const big = sp.filter(t => t.type === 'Expense' && t.spendingType !== 'Fixed' && !t._waiting).slice().sort((a, b) => num(b.amount) - num(a.amount)).slice(0, 8);
    if (big.length) {
      L.push('');
      L.push('Largest purchases that were not fixed bills: ' + big.map(t => dateStr(t.date).slice(5) + ' ' + (t.category || 'uncategorized') + (t.subcategory ? ' / ' + t.subcategory : '') + ' ' + money(t.amount)).join('; ') + '. (A purchase split by its receipt appears as its pieces; charges not reviewed yet are left out.)');
    }
    L.push('');
    return true;
  };
  const catOf = (t) => t.category || '(uncategorized)';
  const isGrocery = (t) => t.category === 'Food' && (t.subcategory === 'Groceries' || t.subcategory === 'Alcohol');
  const isAlcohol = (t) => t.category === 'Food' && t.subcategory === 'Alcohol';
  const reviewHas = monthBlock(lastFull, 'Month in review: ' + monthName(lastFull) + ' (the last full month)', false);
  if (!reviewHas) L.push('The last full month has no spending on record, so review this month so far instead.', '');

  /* The same month a year earlier, for a year-over-year comparison (the owner, 2026-11-29): it takes out the seasons (gifts in
     December, heating in winter). Shown once that month is on record. */
  {
    const [ry, rm] = lastFull.split('-').map(Number), yKey = mk(new Date(ry - 1, rm - 1, 1));
    const ySp = inMonth(spendRows, yKey), yInc = inMonth(income, yKey), rSp = inMonth(spendRows, lastFull), rInc = inMonth(income, lastFull);
    L.push('## Same month last year: ' + monthName(yKey));
    if (!reviewHas) {
      L.push('The review month has no spending on record, so there is nothing to compare with ' + monthName(yKey) + '.');
    } else if (!ySp.length) {
      L.push('No spending is on record for ' + monthName(yKey) + ', so there is no year-over-year comparison yet' + (firstTx ? ' (records start ' + dateStr(firstTx) + '; the first one is ' + monthName(mk(new Date(firstTx.getFullYear() + 1, firstTx.getMonth() + (firstTx.getDate() > 3 ? 1 : 0), 1))) + ')' : '') + '.');
    } else {
      if (firstTx && mk(firstTx) === yKey && firstTx.getDate() > 3) L.push('Bank transactions on record start ' + dateStr(firstTx) + ', partway through ' + monthName(yKey) + ', so this comparison is incomplete: ' + monthName(yKey) + ' reads low.');
      L.push('- Came in (take-home): ' + money(sum(rInc, r => r._take)) + ' in ' + monthName(lastFull) + ' from ' + rInc.length + ' paycheck(s), against ' + money(sum(yInc, r => r._take)) + ' in ' + monthName(yKey) + ' from ' + yInc.length + ' paycheck(s). (A month with an extra paycheck reads higher without a raise.)');
      L.push('- Groceries: ' + money(net(rSp.filter(isGrocery))) + ' (of which alcohol ' + money(net(rSp.filter(isAlcohol))) + ') against ' + money(net(ySp.filter(isGrocery))) + ' (of which alcohol ' + money(net(ySp.filter(isAlcohol))) + '). Dollar changes include price rises.');
      const yc = {};
      rSp.concat(ySp).forEach(t => { yc[catOf(t)] = true; });
      const yrows = Object.keys(yc).map(c => ({ c, v: net(rSp.filter(t => catOf(t) === c)), b: net(ySp.filter(t => catOf(t) === c)) })).sort((a, b) => b.v - a.v);
      L.push('');
      table([['Category', 'l'], [monthName(lastFull), 'r'], [monthName(yKey), 'r'], ['Change', 'r']], yrows.map(r => [r.c, money(r.v), money(r.b), money(r.v - r.b)]).concat([['**Total**', money(net(rSp)), money(net(ySp)), money(net(rSp) - net(ySp))]]));
    }
    L.push('');
  }
  monthBlock(curKey, 'This month so far: ' + monthName(curKey), true);

  /* Typical month (the Financial Summary's four cards) */
  const freqFactor = { Weekly: 52 / 12, Biweekly: 26 / 12, Monthly: 1, Quarterly: 1 / 3, Semiannual: 1 / 6, Annual: 1 / 12 };
  const recMonthly = (r) => isNum(r.amount) ? Number(r.amount) * (freqFactor[r.frequency] || 1) : 0;
  const activeRec = recurring.filter(r => r.active === true);
  const bills = sum(activeRec.filter(r => r.group !== 'Loans'), recMonthly);
  const loansRec = sum(activeRec.filter(r => r.group === 'Loans'), recMonthly);
  const extraAll = num(d.extraAll);
  const debtPay = Math.max(sum(debts, x => x.minPayment), loansRec) + sum(debts, x => x.plannedExtra) + extraAll;
  const utilAvg = averageUtilities_(util, today);
  // how many full months that average covers: from the first bill in the last 12 full months to last month (as averageUtilities_ counts)
  const utilN = (() => {
    const key = (dt) => dt.getFullYear() * 12 + dt.getMonth(), cur = key(today);
    const ks = util.filter(u => isDate(u.dueDate)).map(u => key(u.dueDate)).filter(k => k >= cur - 12 && k <= cur - 1);
    return ks.length ? Math.max(1, cur - Math.min.apply(null, ks)) : 0;
  })();
  const utilLabel = utilN ? 'over the ' + utilN + ' full month(s) since the first bill (up to 12)' : 'no bills in the last 12 full months';
  const flex = typicalFlexible_(tx, today, waitTx, summaryWindow_(income, tx, today, 1).firstFull);
  const exp = expected.filter(x => x.active === true);
  const comingIn = sum(exp, x => num(x.typicalTakeHome) * perMonth_(x.frequency));
  const plannedSavings = sum(funds, f => f.plannedMonthly);
  const utilFix = utilitiesFixed_(util, today);
  const fixed = bills + debtPay + utilFix.amount + plannedSavings; // planned savings count as fixed (the owner, 2026-11-27)
  const expPersons = exp.map(x => x.person).filter((p, i, a) => p && a.indexOf(p) === i);
  // groceries over the same months as the typical month (the owner, 2026-11-29: one month swings with a big shopping trip)
  if (K) {
    const g3 = sum(typMonths.map(m => net(inMonth(spendRows, m).filter(isGrocery))), x => x) / K, a3 = sum(typMonths.map(m => net(inMonth(spendRows, m).filter(isAlcohol))), x => x) / K;
    L.push('## Groceries, typical month');
    L.push('- Average over the last ' + K + ' full month(s) with spending (' + typMonths.map(monthName).join(', ') + '): ' + money(g3) + ' a month (of which alcohol ' + money(a3) + ').');
    L.push('');
  }
  L.push('## Typical month (as on the Financial Summary)');
  L.push('- Coming in: ' + money(comingIn) + ' take-home' + (expPersons.length ? ' (' + expPersons.map(p => p + ' ' + money(sum(exp.filter(x => x.person === p), x => num(x.typicalTakeHome) * perMonth_(x.frequency)))).join(' · ') + ')' : '') + ', from Expected Income (typical paycheck × paychecks per month on average)' + (exp.length ? '.' : '. No active Expected Income row yet, so this is $0 and Likely left over is understated.'));
  L.push('- Fixed costs: ' + money(fixed) + ' = bills ' + money(bills) + ' (active Recurring Payments, Loans group left out) + debt payments ' + money(debtPay) + ' (planned: the larger of the minimum payments and the Loans bills, plus planned extra) + utilities ' + money(utilFix.amount) + (utilFix.some ? ' (each utility\'s bill due in ' + Utilities.formatDate(utilFix.month, 'America/Detroit', 'MMMM yyyy') + ', the same month last year' + (utilFix.lastYear ? '' : '; a utility with no bill that month counts its 12-month average') + (utilFix.spread ? '; a utility billed every few months, such as water every three months, counts its last 12 months of bills spread by month' : '') + ')' : ' (average gas, electric and water bill ' + utilLabel + '; no bill from the same month last year)') + ' + planned savings ' + money(plannedSavings) + ' (Planned Monthly on Savings & Reserves).');
  L.push('- Flexible spending (average): ' + money(flex.average) + ' — everything not marked Fixed, ' + (flex.provisional ? 'this month so far (no full month of spending yet, so provisional)' : 'averaged over ' + flex.months + ' month(s) with spending among the last ' + FINSUM.FLEX_MONTHS + ' full months') + '.');
  L.push('- Likely left over: ' + money(comingIn - fixed - flex.average) + ' = coming in − fixed (with planned savings) − flexible' + (flex.provisional ? ' (provisional)' : '') + '.');
  // regular savings in a typical month, for the review's recurring savings rate (the data review 2026-12-01: keep last month's
  // actuals, the regular rate and the plan's projection apart): payroll retirement and HSA from each job's last pay stub × paychecks
  // a month, plus the funds' Planned Monthly (already in Fixed costs above)
  const reg = regularPayrollSavings_(exp, income.filter(r => !r._est), accounts);
  // planned savings split (data review 2026-12-01): money kept (emergency fund, retirement, education, goals) counts as saving; a sinking
  // fund is set aside to spend later (gifts, car repairs) and is listed apart; a fund backed by the HSA is left out (payroll covers it)
  const accType = {}; accounts.forEach(a => { accType[a.id] = a.accountType; });
  const planned = funds.filter(f => num(f.plannedMonthly) > 0 && accType[f.backingAccount] !== 'HSA');
  const keep = planned.filter(f => f.fundType !== 'Sinking Fund'), sink = planned.filter(f => f.fundType === 'Sinking Fund');
  const keepAmt = sum(keep, f => f.plannedMonthly), sinkAmt = sum(sink, f => f.plannedMonthly);
  L.push('- Regular savings a month (from each job\'s last regular pay stub × paychecks a month, and the funds\' Planned Monthly): retirement from pay ' + money(reg.retirement) + ' (the pension contribution included) · HSA from pay ' + money(reg.hsa) + ' · planned savings ' + money(keepAmt)
    + (keep.length ? ' (' + keep.map(f => f.name + ' ' + money(f.plannedMonthly)).join(', ') + ')' : '') + (sink.length ? ' · set aside to spend later, not savings: ' + money(sinkAmt) + ' (' + sink.map(f => f.name + ' ' + money(f.plannedMonthly)).join(', ') + ')' : '')
    + '. Coming in plus the payroll savings: ' + money(comingIn + reg.retirement + reg.hsa) + '.');
  L.push('');

  /* Goals, in the owner's priority order */
  const goalRows = arr(d.goals).filter(g => g.goal).slice().sort((a, b) => (num(a.priority) || 999) - (num(b.priority) || 999));
  if (goalRows.length) {
    L.push('## Goals (in priority order, from Goals & Progress)');
    goalRows.forEach((g, i) => {
      const debt = g.debtId ? debts.filter(x => x.id === g.debtId)[0] : null, fund = g.fundId ? funds.filter(x => x.id === g.fundId)[0] : null;
      const p = goalProgress_(g, debt ? goalDebtBalance_(debt) : null, fund ? fund.current : null);
      const parts = [g.kind || 'kind not set'];
      if (p.current !== '') parts.push(g.kind === 'Pay off debt' ? 'balance now ' + money(p.current) + (isNum(g.start) && num(g.start) > 0 ? ' (started at ' + money(g.start) + ')' : '') : 'saved so far ' + money(p.current) + (num(g.target) > 0 ? ' of ' + money(g.target) : ''));
      else parts.push('no debt or fund named yet, so no progress figure');
      if (p.progress !== '') parts.push(pct(p.progress) + ' done');
      if (p.left !== '' && p.left > 0) parts.push(money(p.left) + ' to go');
      if (isDate(g.targetDate)) parts.push('target date ' + dateStr(g.targetDate));
      L.push((i + 1) + '. ' + cell(g.goal) + ' — ' + parts.join(' · ') + (g.notes ? ' · ' + cell(g.notes) : ''));
    });
    L.push('');
  }

  /* Savings Journal: what the household has changed to save money, and its strategies (the owner, 2026-11-27) */
  const saveRows = arr(d.savings).filter(r => r.change), stratRows = arr(d.strategies).filter(st => st.strategy);
  if (saveRows.length || stratRows.length) {
    const st = savingsTotals_(saveRows);
    L.push('## Money-saving changes (from the Savings Journal)');
    if (stratRows.length) L.push('- Our money-saving strategies: ' + stratRows.map(x => cell(x.strategy) + (x.how ? ' (' + cell(x.how) + ')' : '')).join('; ') + '.');
    L.push('- Estimated savings: about ' + money(st.perYear) + ' a year (' + money(st.perYear / 12) + ' a month; ' + money(st.firm) + ' from real prices, ' + money(Math.round((st.perYear - st.firm) * 100) / 100) + ' rough guesses) from ' + st.count + ' change(s)' + (st.oneTime ? '; plus ' + money(st.oneTime) + ' saved once' : '') + (st.stopped ? '; ' + st.stopped + ' change(s) stopped and not counted' : '') + '. These are the household\'s own estimates (old cost against new cost), not measured from spending.');
    savingsByCategory_(saveRows).forEach(c => L.push('- ' + cell(c.category) + ': ' + c.changes + ' change(s), about ' + money(c.perYear) + ' a year' + (c.once ? ' and ' + money(c.once) + ' once' : '')));
    savingsSortOrder_(saveRows).forEach(r => {
      const y = savingsPerYear_(r);
      L.push('  - ' + cell(r.change) + (r.category ? ' [' + cell(r.category) + ']' : '') + (y === '' ? ' — saving not worked out yet (costs or how often missing)' : ' — about ' + money(y) + (r.often === 'One time' ? ' once' : ' a year')) + (r.stopped === true ? ' · stopped, not counted' : '') + (isDate(r.date) ? ' · since ' + dateStr(r.date) : ''));
    });
    L.push('');
  }

  /* Income */
  L.push('## Income (paychecks)');
  const incMonths = months.filter(m => inMonth(income, m).length);
  const stub = (rows) => rows.filter(r => !r._est);
  table([['Month', 'l'], ['Paychecks', 'r'], ['Take-home', 'r']].concat(persons.map(p => [p + ' take-home', 'r'])).concat([['Gross (pay stubs)', 'r'], ['Payroll retirement (pay stubs)', 'r'], ['Payroll health (pay stubs)', 'r']]),
    incMonths.map(m => {
      const rows = inMonth(income, m), est = rows.filter(r => r._est).length;
      return [monthName(m) + (m === curKey ? ' (to date)' : ''), rows.length + (est ? ' (' + est + ' from deposit)' : ''), money(sum(rows, r => r._take))]
        .concat(persons.map(p => money(sum(rows.filter(r => r.person === p), r => r._take))))
        .concat([money(sum(stub(rows), r => r.gross)), money(sum(stub(rows), r => r.retirement)), money(sum(stub(rows), r => r.health))]);
    }));
  const fullIncMonths = incMonths.filter(m => m !== curKey);
  if (fullIncMonths.length) {
    const fullRows = income.filter(r => fullIncMonths.indexOf(r._month) >= 0);
    const stubRows = stub(fullRows);
    L.push('');
    L.push('Average over the last ' + fullIncMonths.length + ' full month(s) with paychecks: take-home ' + money(sum(fullRows, r => r._take) / fullIncMonths.length) + ' per month.' + (stubRows.length ? ' On the pay stubs, take-home is ' + pct(sum(stubRows, r => r.gross) ? sum(stubRows, r => r._take) / sum(stubRows, r => r.gross) : '') + ' of gross.' : ''));
  }
  const estWindow = income.filter(r => r._est && months.indexOf(r._month) >= 0).length;
  if (estWindow) L.push(estWindow + ' paycheck(s) above came from a bank deposit with no pay stub ("from deposit"): their take-home is counted; their estimated gross and deductions are left out of the pay-stub columns.');
  const employers = {};
  income.forEach(r => { const k = r.person + ' · ' + r.employer + ' · ' + r.incomeType; const e = employers[k] = employers[k] || { n: 0, est: 0 }; e.n++; if (r._est) e.est++; });
  if (Object.keys(employers).length) L.push('Sources: ' + Object.keys(employers).map(k => k + ' (' + employers[k].n + ' paychecks' + (employers[k].est ? ', ' + employers[k].est + ' from deposit' : '') + ')').join('; ') + '.');
  const curMs = monthStart_(today);
  if (exp.length) L.push('Expected regular income (Expected Income tab): ' + money(comingIn) + ' take-home in a typical month, ' + money(sum(exp, x => num(x.typicalTakeHome) * paydaysInMonth_(x.frequency, x.lastPayDate, curMs))) + ' this month, from ' + exp.map(x => x.person + ' at ' + x.employer + ' (' + money(x.typicalTakeHome) + ' ' + String(x.frequency || '').toLowerCase() + ', ' + paydaysInMonth_(x.frequency, x.lastPayDate, curMs) + ' paycheck(s) this month)').join(', ') + '.');
  // payroll deductions per paycheck, from each job's latest real pay stub (as the Financial Summary shows them)
  const jobs = exp.slice().sort((a, b) => String(a.person).localeCompare(String(b.person)) || num(b.typicalGross) - num(a.typicalGross));
  if (jobs.length) {
    L.push('');
    L.push('Payroll deductions per paycheck, from each job\'s latest pay stub:');
    jobs.forEach(x => {
      const stubs = income.filter(r => !r._est && r.person === x.person && r.employer === x.employer && isDate(r.payDate)).sort((a, b) => b.payDate - a.payDate);
      const s = stubs[0];
      if (!s) { L.push('- ' + x.person + ' · ' + x.employer + ': no pay stub yet.'); return; }
      L.push('- ' + x.person + ' · ' + x.employer + ' (stub of ' + dateStr(s.payDate) + '): gross ' + money(s.gross) + '; federal tax ' + money(s.fedTax) + ' · state/local tax ' + money(s.stateTax) + ' · Social Security & Medicare ' + money(s.ssMed) + ' · health ' + money(s.health) + ' · retirement ' + money(s.retirement) + ' · other ' + money(s.otherDed) + '; take-home ' + money(s._take) + ' (' + pct(num(s.gross) ? s._take / num(s.gross) : '') + ' of gross).');
    });
  }
  L.push('');

  /* Cash flow by month */
  L.push('## Monthly cash flow');
  const cfRows = [];
  months.forEach(m => {
    const inc = sum(inMonth(income, m), r => r._take);
    const txm = inMonth(live, m).concat(inMonth(waitTx, m));
    if (!inc && !txm.length) return;
    const label = monthName(m) + (m === curKey ? ' (to date)' : '');
    if (!txm.length) { cfRows.push([label, money(inc), 'no transactions recorded', '—', '—', '—', '—', '—']); return; }
    const spend = net(txm);
    const sav = sum(txm.filter(t => t.type === 'Savings'), t => t.amount);
    const debt = sum(txm.filter(t => t.type === 'Debt Payment'), t => t.amount);
    const ret = sum(stub(inMonth(income, m)), r => r.retirement); // pay stubs only, as in the Income table
    cfRows.push([label, money(inc), money(spend), money(sav), money(debt), money(inc - spend - sav - debt), pct(inc ? sav / inc : ''), money(sav + ret)]);
  });
  table([['Month', 'l'], ['Take-home', 'r'], ['Spending', 'r'], ['Cash savings', 'r'], ['Debt payments', 'r'], ['Cash remaining', 'r'], ['Cash savings rate', 'r'], ['Total savings incl. payroll retirement (pay stubs)', 'r']], cfRows);
  L.push('');

  /* Spending by category */
  const curRows = inMonth(spendRows, curKey);
  const typRows = spendRows.filter(t => typMonths.indexOf(t._month) >= 0);
  const lastRows = inMonth(spendRows, lastFull);
  const lastHas = lastRows.length > 0;
  L.push('## Spending by category');
  L.push(K ? 'This month to date, the last full month, and a typical month: the average of the ' + K + ' month(s) among the last 3 full months that have spending recorded (' + typMonths.map(shortMonth).join(', ') + '). Expenses minus refunds; deleted rows left out.'
    : 'There is no full month of spending on record yet, so no typical month: this month to date only. Expenses minus refunds; deleted rows left out.');
  const cats = {};
  curRows.concat(typRows).concat(lastRows).forEach(t => { cats[catOf(t)] = true; });
  const typTotal = K ? net(typRows) / K : 0;
  const catRows = Object.keys(cats).map(c => {
    const cv = net(curRows.filter(t => catOf(t) === c)), lv = net(lastRows.filter(t => catOf(t) === c)), tv = K ? net(typRows.filter(t => catOf(t) === c)) / K : 0;
    return { c, cv, lv, tv };
  }).sort((a, b) => (b.tv - a.tv) || (b.cv - a.cv));
  const catTable = catRows.map(r => [r.c, money(r.cv), lastHas ? money(r.lv) : '—', K ? money(r.tv) : '—', K && typTotal ? pct(r.tv / typTotal) : '—']);
  catTable.push(['**Total**', money(net(curRows)), lastHas ? money(net(lastRows)) : '—', K ? money(typTotal) : '—', K ? '100%' : '—']);
  table([['Category', 'l'], [monthName(curKey) + ' (to date)', 'r'], [monthName(lastFull), 'r'], ['Typical month', 'r'], ['Share of typical', 'r']], catTable);
  L.push('');
  const basis = K ? typRows : curRows, div = K || 1, basisLabel = K ? 'typical month' : 'this month to date';
  const typeSum = (f) => net(basis.filter(f)) / div;
  L.push('By Spending Type (' + basisLabel + '): ' + ['Fixed', 'Flexible', 'Planned Irregular', 'Unexpected'].map(stp => stp + ' ' + money(typeSum(t => t.spendingType === stp))).join(' · ') + ' · no type set ' + money(typeSum(t => !t.spendingType)) + '. Everything not marked Fixed (the Financial Summary\'s flexible): ' + money(typeSum(t => t.spendingType !== 'Fixed')) + '.');
  const topSub = {};
  basis.filter(t => t.subcategory).forEach(t => { const k = t.category + ' / ' + t.subcategory; topSub[k] = (topSub[k] || 0) + (t.type === 'Refund' ? -1 : 1) * num(t.amount); });
  const top = Object.keys(topSub).map(k => ({ k, v: topSub[k] / div })).filter(x => x.v > 0).sort((a, b) => b.v - a.v).slice(0, 10);
  if (top.length) L.push('Largest subcategories (' + basisLabel + '): ' + top.map(t => t.k + ' ' + money(t.v)).join('; ') + '. (Transactions keep Food / Alcohol apart from Food / Groceries; the Groceries section counts them together.)');
  L.push('');

  /* Flexible plan & budget */
  const plan = plans.filter(p => mk(p.month) === curKey)[0];
  const flexSpent = net(inMonth(live.concat(waitTx), curKey).filter(t => t.spendingType === 'Flexible'));
  L.push('## This month\'s plan (' + monthName(curKey) + ', to date)');
  const effTarget = plan ? (num(plan.target) > 0 ? num(plan.target) : num(plan.autoTarget)) : 0;
  if (plan) L.push('Flexible-spending target (Spending Type = Flexible) ' + money(effTarget) + (num(plan.target) > 0 ? ' (set by hand)' : ' (automatic: expected take-home ' + money(num(plan.expectedIncome) + num(plan.incomeAdjustment)) + ' − bills ' + money(plan.bills) + ' − debt payments ' + money(plan.debtPayments) + ' − planned savings ' + money(plan.plannedSavings) + ')') + '; spent so far ' + money(flexSpent) + '; available ' + money(effTarget - flexSpent) + '.');
  else L.push('No flexible-spending target set for this month yet; spending marked Flexible so far ' + money(flexSpent) + '.');
  const bud = budgets.filter(b => mk(b.month) === curKey && b.category);
  if (bud.length) {
    L.push('');
    const budRows = bud.map(b => { const a = net(inMonth(live, curKey).filter(t => t.category === b.category)); return [b.category, money(b.planned), money(a), money(num(b.planned) - a)]; });
    budRows.push(['**Total**', money(sum(bud, b => b.planned)), money(sum(bud, b => net(inMonth(live, curKey).filter(t => t.category === b.category)))), '']);
    table([['Budget category', 'l'], ['Planned', 'r'], ['Actual to date', 'r'], ['Remaining', 'r']], budRows);
  }
  L.push('');

  /* Groceries */
  const start12 = new Date(today.getFullYear(), today.getMonth() - 11, 1);
  const start24 = new Date(today.getFullYear(), today.getMonth() - 23, 1);
  const nameOf = {};
  grocNames.forEach(n => { if (n.itemNo !== '' && n.itemNo !== null && n.itemNo !== undefined) nameOf[String(n.itemNo)] = n; });
  const lines = groc.filter(l => l.isDeleted !== true && isDate(l.date)).map(l => {
    const n = nameOf[String(l.itemNo)] || {};
    return { date: l.date, month: mk(l.date), store: String(l.store || ''), item: String(n.item || l.receiptName || '').trim(),
      category: n.category || 'Food', subcategory: n.subcategory || 'Groceries', net: num(l.net), unitPrice: num(l.unitPrice) };
  });
  const isGrocTx = (t) => t.category === 'Food' && (t.subcategory === 'Groceries' || t.subcategory === 'Alcohol') && t.date instanceof Date && t.date >= start12;
  const grocTx = spendRows.filter(isGrocTx);
  // a charge is put under a store only by name (Costco, or a store that has receipts on Grocery Items); bank descriptions can carry a location
  const storeNames = ['Costco'].concat(lines.map(l => l.store).filter(s => s && !/^costco$/i.test(s))).filter((s, i, a) => a.indexOf(s) === i);
  const storeOf = (t) => storeNames.filter(s => String(t.description || '').toLowerCase().indexOf(s.toLowerCase()) >= 0)[0] || 'Other stores';
  const signed = (t) => (t.type === 'Refund' ? -1 : 1) * num(t.amount);
  const isFood = (l) => l.category === 'Food' && (l.subcategory === 'Groceries' || l.subcategory === 'Alcohol');
  L.push('## Groceries');
  if (grocTx.length || lines.length) {
    const gm = [];
    for (let i = 11; i >= 0; i--) gm.push(mk(new Date(today.getFullYear(), today.getMonth() - i, 1)));
    const gRows = gm.filter(m => grocTx.some(t => t._month === m)).map(m => {
      const rows = grocTx.filter(t => t._month === m);
      const costco = sum(rows.filter(t => storeOf(t) === 'Costco'), signed), total = sum(rows, signed);
      return [monthName(m) + (m === curKey ? ' (to date)' : ''), money(total), money(costco), money(total - costco), money(sum(rows.filter(t => t.subcategory === 'Alcohol'), signed))];
    });
    if (gRows.length) {
      L.push('Grocery spending by month, last 12 months (from Transactions; Costco counts only the food part of a charge once it is split by its receipt):');
      table([['Month', 'l'], ['Groceries, all stores', 'r'], ['Costco', 'r'], ['Other stores', 'r'], ['Alcohol (in total)', 'r']], gRows);
      const byStore = {};
      grocTx.forEach(t => { const s = storeOf(t); byStore[s] = (byStore[s] || 0) + signed(t); });
      const tot = sum(grocTx, signed);
      if (tot > 0) L.push('Share by store over these months: ' + Object.keys(byStore).sort((a, b) => byStore[b] - byStore[a]).map(s => s + ' ' + pct(byStore[s] / tot)).join(' · ') + '.');
    }
    const costcoFood = {};
    lines.filter(l => /^costco$/i.test(l.store) && isFood(l) && l.date >= start24).forEach(l => { costcoFood[l.month] = (costcoFood[l.month] || 0) + l.net; });
    const cm = Object.keys(costcoFood).sort();
    if (cm.length) L.push('Costco food from receipts, last 24 months (before sales tax; months with no receipt on file are left out, not zero): ' + cm.map(m => shortMonth(m) + ' ' + money(costcoFood[m])).join(' · ') + '. Average per month with receipts: ' + money(sum(cm, m => costcoFood[m]) / cm.length) + '.');
    const items = {};
    lines.filter(l => l.date >= start12 && l.item).forEach(l => {
      // one item whatever its capitals, named as on a receipt that is not all capitals when there is one (as on the Groceries tab)
      const key = l.item.toLowerCase();
      const it = items[key] = items[key] || { item: l.item, kind: l.subcategory, n: 0, spent: 0, first: null, last: null };
      if (it.item === it.item.toUpperCase() && l.item !== l.item.toUpperCase()) it.item = l.item;
      it.n++; it.spent += l.net;
      if (l.unitPrice > 0) {
        if (!it.first || l.date < it.first.date) it.first = { date: l.date, p: l.unitPrice };
        if (!it.last || l.date > it.last.date) it.last = { date: l.date, p: l.unitPrice };
      }
    });
    const topItems = Object.keys(items).map(k => items[k]).sort((a, b) => b.spent - a.spent).slice(0, 15);
    if (topItems.length) {
      L.push('');
      L.push('Items bought most, last 12 months (receipt lines from every store whose receipts were added; after coupons, before sales tax; prices are per item before coupons):');
      table([['Item', 'l'], ['Kind', 'l'], ['Times bought', 'r'], ['Spent', 'r'], ['Earlier price', 'r'], ['Latest price', 'r']],
        topItems.map(it => [it.item, it.kind, it.n, money(it.spent), it.first ? money(it.first.p) : '—', it.last ? money(it.last.p) : '—']));
    }
  } else L.push('No grocery spending or receipts on record yet.');
  L.push('');

  /* Utilities (they vary, so they are not on Recurring Payments) */
  L.push('## Utilities (gas, electric, water)');
  const utilRows = util.filter(u => isDate(u.dueDate) && u.dueDate >= start12);
  if (utilRows.length) {
    const tracked = (typeof UTILITY_TRACKED !== 'undefined' ? UTILITY_TRACKED : []);
    const kinds = utilRows.map(u => String(u.utility || 'Other')).filter((k, i, a) => a.indexOf(k) === i).sort((a, b) => (tracked.indexOf(a) < 0 ? 99 : tracked.indexOf(a)) - (tracked.indexOf(b) < 0 ? 99 : tracked.indexOf(b)) || a.localeCompare(b));
    const um = utilRows.map(u => mk(u.dueDate)).filter((m, i, a) => a.indexOf(m) === i).sort();
    L.push('Bills by the month they are due, last 12 months (from Utility Bills):');
    table([['Month', 'l']].concat(kinds.map(k => [k, 'r'])).concat([['Total', 'r']]),
      um.map(m => { const rows = utilRows.filter(u => mk(u.dueDate) === m); return [monthName(m)].concat(kinds.map(k => { const r = rows.filter(u => String(u.utility || 'Other') === k); return r.length ? money(sum(r, u => u.amount)) : '—'; })).concat([money(sum(rows, u => u.amount))]); }));
    const fees = sum(utilRows, u => u.cardFee) + sum(utilRows, u => u.lateFee);
    L.push('Average per month ' + utilLabel + ' (the utilities in Fixed Costs): ' + money(utilAvg) + '.' + (fees > 0 ? ' Card and late fees on these bills: ' + money(fees) + '.' : ''));
  } else L.push('No utility bills on record for the last 12 months.');
  L.push('');

  /* Recurring obligations */
  L.push('## Recurring obligations (active)');
  table([['Name', 'l'], ['Group', 'l'], ['Category', 'l'], ['Amount', 'r'], ['Frequency', 'l'], ['Monthly equivalent', 'r'], ['Due day', 'r'], ['Auto-pay', 'l'], ['Recorded automatically', 'l']],
    activeRec.map(r => [clean(r.name), r.group || '', [r.category, r.subcategory].filter(Boolean).join(' / '), isNum(r.amount) ? money(r.amount) : 'amount unknown', r.frequency || '', isNum(r.amount) ? money(recMonthly(r)) : '—', isNum(r.dueDay) ? r.dueDay : '—', r.autoPay === true ? 'yes' : 'no', r.autoRecord === true ? 'yes' : 'no']));
  const subs = sum(activeRec.filter(r => r.group === 'Subscriptions' || r.group === 'Memberships'), recMonthly);
  L.push('Bills (every active row except the Loans group; the Financial Summary\'s "bills"): ' + money(bills) + ' per month (' + money(bills * 12) + ' per year). Loans group: ' + money(loansRec) + ' per month (counted with debt payments, not as bills). Subscriptions & memberships: ' + money(subs) + ' per month.');
  L.push('');

  /* Savings & reserves */
  const accountsById = {}; accounts.forEach(a => { accountsById[a.id] = a; });
  L.push('## Savings & reserves (funds)');
  const fundRows = funds.map(f => {
    const fc = fundCurrent_(f, live, accountsById);
    const acc = f.backingAccount ? accountsById[f.backingAccount] : null;
    // a fund backed by an account whose balance is not entered has no amount yet (as on Accounts), not $0
    const none = fc.backed && (!acc || acc.currentBalance === '' || acc.currentBalance === null || acc.currentBalance === undefined);
    return [clean(f.name), f.fundType || '', fc.backed ? 'balance of ' + (acc ? clean(acc.name) : 'its account') : 'starting + savings − withdrawals',
      num(f.target) ? money(f.target) : '—', none ? 'not entered' : money(fc.current), (num(f.target) && !none) ? pct(Math.min(fc.current / num(f.target), 1)) : '—', dateStr(f.targetDate),
      num(f.plannedMonthly) ? money(f.plannedMonthly) : '—', fundScheduleText_(fundSchedule_(live.filter(t => (t.type === 'Savings' || t.type === 'Transfer') && t.fundId === f.id), f.plannedMonthly, today), accountsById, f.plannedMonthly),
      none ? '' : fundStatus_(f, fc.current, today)];
  });
  table([['Fund', 'l'], ['Type', 'l'], ['Counted as', 'l'], ['Target', 'r'], ['Current', 'r'], ['% funded', 'r'], ['Target date', 'l'], ['Planned monthly', 'r'], ['How it goes in', 'l'], ['Status', 'l']], fundRows);
  L.push('Funds are earmarks of money already in the account balances under Accounts, not additional money, so they are not added up here. Planned savings: ' + money(plannedSavings) + ' per month.');
  L.push('"How it goes in" describes what each fund\'s Savings and Transfer transactions actually show (learnt with the bills calendar\'s rules; unlike the calendar it also reads Transfer rows, as the fund\'s Current amount does): the usual amount, how often, the day, the account, and that schedule as a monthly figure beside Planned Monthly. It is a description, not an extra cost: never add it to Fixed costs, to planned savings or to the savings figures. Fixed costs count each fund\'s Planned Monthly once, as planned savings (a fund with no Planned Monthly adds nothing, and an HSA-backed fund is left out because the payroll lines carry it); that is why these transfers are not on Recurring Payments. If the monthly figure and Planned Monthly disagree, or the reading says it is a guess or uncertain, say so in the review\'s Loose ends (the list of open questions and data issues). Retirement and HSA money taken from pay is counted only in the payroll lines.');
  L.push('');

  /* Debts */
  const latestBal = (debt) => {
    const rows = qdr.filter(q => q.debtId === debt.id && isDate(q.quarterEnd)).sort((a, b) => b.quarterEnd - a.quarterEnd);
    const q = rows[0];
    const acc = debt.linkedAccount ? accountsById[debt.linkedAccount] : null;
    const liveBal = acc && acc.currentBalance !== '' && acc.currentBalance !== null && (!q || (isDate(acc.lastUpdated) && acc.lastUpdated >= q.quarterEnd));
    if (liveBal) return { bal: num(acc.currentBalance), asOf: isDate(acc.lastUpdated) ? acc.lastUpdated : null, source: 'linked account' };
    const end = (q && q.endingBalance !== '' && q.endingBalance !== null) ? num(q.endingBalance) : (q ? Math.max(num(q.beginning) - num(q.payments) + num(q.interestFees) + num(q.adjustments), 0) : 0);
    if (isDate(debt.balanceDate)) { // 3.32: lowered by the payments recorded since Original Balance As Of (or a newer review)
      const useQ = !!q && q.quarterEnd >= debt.balanceDate;
      const pd = debtPaydown_(useQ ? end : num(debt.originalBalance), useQ ? q.quarterEnd : debt.balanceDate, debt, live, today);
      return { bal: pd.bal, asOf: pd.asOf, source: 'payments' };
    }
    return rows.length ? { bal: end, asOf: q.quarterEnd, source: 'review' } : { bal: num(debt.originalBalance), asOf: null, source: 'original' };
  };
  const paused = (x) => x.interestPaused === true && (!isDate(x.pausedUntil) || x.pausedUntil >= new Date(today.getFullYear(), today.getMonth(), today.getDate()));
  const monthlyInterest = (x) => paused(x) ? 0 : x.latest.bal * num(x.apr) / 12;
  const debtRows = debts.map(x => Object.assign({ latest: latestBal(x) }, x));
  const groupOf = (x) => x.group || (x.debtType === 'Student Loan' ? 'Student Loans' : 'Household');
  const hh = debtRows.filter(x => groupOf(x) !== 'Student Loans'), sl = debtRows.filter(x => groupOf(x) === 'Student Loans');
  const debtTotal = sum(debtRows, x => x.latest.bal);
  L.push('## Debts');
  L.push('Household Debt (every debt on the Debts tab, as on the Financial Summary): ' + money(debtTotal) + '. Student loans: ' + money(sum(sl, x => x.latest.bal)) + ' · other debt: ' + money(sum(hh, x => x.latest.bal)) + '.');
  L.push('');
  table([['Debt', 'l'], ['Type', 'l'], ['Lender', 'l'], ['Owner', 'l'], ['Group', 'l'], ['Balance', 'r'], ['As of', 'l'], ['APR', 'r'], ['Minimum payment', 'r'], ['Est. monthly interest', 'r'], ['Next due', 'l'], ['Status / plan', 'l'], ['PSLF est. (of 120)', 'l'], ['Target payoff', 'l']],
    debtRows.map(x => [clean(x.name), x.debtType, x.lender || '', x.owner || '', groupOf(x), money(x.latest.bal), x.latest.source === 'original' ? 'original' : (x.latest.asOf ? dateStr(x.latest.asOf) : x.latest.source),
      pct(x.apr) + (paused(x) ? ' (interest paused' + (isDate(x.pausedUntil) ? ' until ' + dateStr(x.pausedUntil) : '') + ')' : ''), x.minPayment ? money(x.minPayment) : '—', money(monthlyInterest(x)), dateStr(x.nextDue), x.loanStatus || '—',
      (x.pslfEstimated !== '' && x.pslfEstimated !== null && x.pslfEstimated !== undefined ? x.pslfEstimated + ' (official ' + x.pslfOfficial + ' as of ' + dateStr(x.pslfAsOf) + ', +' + (x.pslfSince || 0) + ' since)' : (groupOf(x) === 'Student Loans' ? 'no count entered' : '—')), dateStr(x.targetPayoff)]));
  L.push('');
  L.push('Estimated interest at current balances: ' + money(sum(debtRows, monthlyInterest)) + ' per month, ' + money(sum(debtRows, x => monthlyInterest(x) * 12)) + ' per year' + (debtRows.some(paused) ? ' (' + debtRows.filter(paused).length + ' debt(s) with interest paused counted at 0)' : '') + ' (estimates; lenders accrue daily). Minimum payments total ' + money(sum(debtRows, x => x.minPayment)) + ' per month; planned debt payments (in Fixed Costs) ' + money(debtPay) + ' per month.');
  const extras = debtRows.filter(x => num(x.plannedExtra) > 0);
  if (extras.length || extraAll > 0) L.push('Payoff plan (Payoff planner): ' + extras.map(x => money(x.plannedExtra) + '/month extra on ' + clean(x.name)).concat(extraAll > 0 ? [money(extraAll) + '/month extra toward debts, ' + (d.extraMethod || 'Avalanche') + ' order, rolling finished payments forward'] : []).join('; ') + '. The Monthly Plan subtracts these with the debt payments.');
  L.push(txMonths3.length ? 'Actual debt payments averaged ' + money(sum(live.filter(t => t.type === 'Debt Payment' && txMonths3.indexOf(t._month) >= 0), t => t.amount) / txMonths3.length) + ' per month over the ' + txMonths3.length + ' month(s) among the last 3 full months that have transactions recorded.' : 'No full month of transactions yet, so no average of actual debt payments.');
  L.push('');

  /* Accounts & net worth */
  const expById = {}; expected.forEach(x => { expById[x.id] = x; });
  const payrollOf = (a) => {
    const out = [];
    if (a.payrollSource && expById[a.payrollSource] && num(a.payrollPerPaycheck) > 0) out.push({ src: expById[a.payrollSource], amt: num(a.payrollPerPaycheck) });
    expected.filter(x => x.payrollDepositAccount === a.id && num(x.payrollDepositAmount) > 0 && x.id !== a.payrollSource).forEach(x => out.push({ src: x, amt: num(x.payrollDepositAmount) }));
    return a.connectionId ? [] : out; // the paycheck additions are skipped for an account the bank feed updates
  };
  const howKept = (a) => {
    if (a.connectionId) return 'bank feed';
    const p = payrollOf(a);
    return p.length ? 'typed by hand, plus ' + p.map(x => money(x.amt) + ' from each ' + x.src.person + ' · ' + x.src.employer + ' paycheck').join(' and ') : 'typed by hand';
  };
  const blank = (a) => a.currentBalance === '' || a.currentBalance === null || a.currentBalance === undefined;
  const isLiab = (a) => a.accountType === 'Credit Card' || a.accountType === 'Loan';
  const nwAcc = accounts.filter(a => a.includeNW === 'Yes' && a.accountType !== 'Pension');
  const outAcc = accounts.filter(a => a.includeNW !== 'Yes' && a.accountType !== 'Pension');
  L.push('## Accounts and net worth');
  table([['Account', 'l'], ['Type', 'l'], ['Owner', 'l'], ['Balance', 'r'], ['Updated', 'l'], ['How it is kept current', 'l']],
    nwAcc.map(a => [clean(a.name), a.accountType, a.owner || '', blank(a) ? 'not entered' : money(a.currentBalance) + (isLiab(a) ? ' owed' : ''), dateStr(a.lastUpdated), howKept(a)]));
  if (nwAcc.some(a => payrollOf(a).length)) L.push('An account "typed by hand, plus … from each paycheck" grows by what each paycheck puts in (employer money included) and its Updated date moves with each paycheck; investment gains, losses and withdrawals are not seen until the balance is typed again.');
  if (outAcc.length) L.push('Not counted in net worth (Include in Net Worth = No): ' + outAcc.map(a => clean(a.name) + ' (' + a.accountType + ')').join(', ') + '.');
  const linked = {}; debts.forEach(x => { if (x.linkedAccount) linked[x.linkedAccount] = true; });
  const assets = sum(nwAcc.filter(a => !isLiab(a)), a => a.currentBalance);
  const unlinkedCC = sum(nwAcc.filter(a => isLiab(a) && !linked[a.id]), a => a.currentBalance);
  L.push('');
  L.push('Tracked assets ' + money(assets) + ' − card/loan balances not on the Debts tab ' + money(unlinkedCC) + ' − all debts ' + money(debtTotal) + ' = **tracked net worth ' + money(assets - unlinkedCC - debtTotal) + '** (excluding student loans: ' + money(assets - unlinkedCC - sum(hh, x => x.latest.bal)) + ').');
  const byType = {}; nwAcc.filter(a => !isLiab(a)).forEach(a => { byType[a.accountType] = (byType[a.accountType] || 0) + num(a.currentBalance); });
  if (Object.keys(byType).length) L.push('Assets by account type: ' + Object.keys(byType).map(t => t + ' ' + money(byType[t])).join(' · ') + '.');
  const owedCards = nwAcc.filter(a => a.accountType === 'Credit Card');
  if (owedCards.length) L.push('Credit-card balances owed (posted balances on Accounts; charges still pending at the bank are not included here, though the Financial Summary adds them): ' + money(sum(owedCards, a => a.currentBalance)) + '; cards linked to a Debts row are counted once, through Debts.');
  const snaps = nw.filter(n => isDate(n.month)).sort((a, b) => a.month - b.month);
  if (snaps.length) L.push('Net-worth snapshots: ' + snaps.slice(-6).map(n => monthName(mk(n.month)) + ' ' + money(num(n.cash) + num(n.savings) + num(n.retirement) + num(n.investments) + num(n.property) + num(n.otherDeprecated) - num(n.totalDebt))).join('; ') + '.');
  const pensions = accounts.filter(a => a.accountType === 'Pension');
  if (pensions.length) {
    L.push('');
    L.push('### Pensions (future monthly income; no balance, not counted in net worth)');
    pensions.forEach(a => L.push('- ' + clean(a.name) + (a.institution ? ' (' + a.institution + ')' : '') + (a.owner ? ' · ' + a.owner : '') + ': ' + (a.notes ? String(a.notes) : 'no details entered yet; put the projected monthly benefit and years of service in Notes on Accounts') + (isDate(a.lastUpdated) ? ' (noted ' + dateStr(a.lastUpdated) + ')' : '') + '.'));
  }
  const abouts = nwAcc.concat(pensions).filter(a => String(a.about || '').trim());
  if (abouts.length) {
    L.push('');
    L.push('### What each account is (About This Account)');
    abouts.forEach(a => L.push('- ' + clean(a.name) + ' (' + a.accountType + '): ' + String(a.about).replace(/[\r\n]+/g, ' ').trim()));
  }
  L.push('');

  /* Credit scores */
  L.push('## Credit scores (latest entered)');
  persons.forEach(p => {
    const rows = credit.filter(c => c.person === p && isDate(c.scoreDate) && c.score !== '').sort((a, b) => b.scoreDate - a.scoreDate);
    L.push('- ' + p + ': ' + (rows.length ? rows[0].score + ' (' + [rows[0].scoreModel, rows[0].bureau].filter(Boolean).join(', ') + ', ' + dateStr(rows[0].scoreDate) + ')' : 'no score entered yet'));
  });
  L.push('');

  /* Recent reviews */
  const revs = reviews.filter(r => isDate(r.month) && (r.wentWell || r.adjust || r.focus)).sort((a, b) => b.month - a.month).slice(0, 3);
  if (revs.length) {
    L.push('## Recent monthly review notes');
    revs.forEach(r => L.push('- ' + monthName(mk(r.month)) + ' (' + (r.status || '') + '): went well — ' + (r.wentWell || '—') + '; adjust — ' + (r.adjust || '—') + '; focus — ' + (r.focus || '—')));
    L.push('');
  }

  /* Data quality */
  const waiting = staging.filter(s => s.status === 'Needs Review' || s.status === 'Needs Split').length;
  const flagged = live.filter(t => t.validationFlag).length;
  const uncategorized = live.filter(t => (t.type === 'Expense' || t.type === 'Refund') && !t.category).length;
  const unlinkedPay = income.filter(i => i.linkedTx === 'Unlinked').length;
  L.push('## Data quality notes');
  L.push('- Transactions on record: ' + live.length + ' (' + (tx.length - live.length) + ' soft-deleted and excluded)' + (firstTx ? ', from ' + dateStr(firstTx) : '') + '.');
  L.push('- Imported rows awaiting review: ' + waiting + '. Transactions with validation flags: ' + flagged + ' (uncategorized: ' + uncategorized + ').');
  L.push('- Paychecks without a matching bank deposit on record: ' + unlinkedPay + ' of ' + income.length + '. Paychecks from a bank deposit with no pay stub (gross and deductions estimated): ' + income.filter(r => r._est).length + '.');
  const noBal = nwAcc.filter(blank).length;
  if (noBal) L.push('- Accounts counted in net worth without a balance entered: ' + noBal + ' (net worth is understated by whatever they hold).');
  const noReview = debtRows.filter(x => x.latest.source === 'original' && x.latest.bal > 0).length;
  if (noReview) L.push('- Debts with no Quarterly Debt Review or linked balance yet (balance shown is the original balance): ' + noReview + '.');
  const paidDown = debtRows.filter(x => x.latest.source === 'payments').length;
  if (paidDown) L.push('- Debts with no linked account whose balance is kept current from payments (' + paidDown + '): the balance typed on Debts as of its "Original Balance As Of" date (or a newer Quarterly Debt Review), plus simple interest on that starting balance at the APR up to the latest payment, less every Debt Payment recorded after that date. It is an estimate until the next statement or review (rougher when an interest pause began or ended in between, since the pause is judged as of today).');
  const noPslf = debtRows.filter(x => groupOf(x) === 'Student Loans' && (x.pslfOfficial === '' || x.pslfOfficial === null || x.pslfOfficial === undefined)).length;
  if (noPslf) L.push('- Student loans with no PSLF official count entered (from studentaid.gov): ' + noPslf + '. PSLF progress is estimated only once a count and its date are typed on Debts.');
  L.push('');
  L.push('_End of snapshot._');
  return L.join('\n');
}

function perMonth_(frequency) { return { Weekly: 52 / 12, Biweekly: 26 / 12, Semimonthly: 2, Monthly: 1 }[String(frequency || '')] || 0; }

/** Paydays of a source that fall in the month starting at ms (first-of-month date), from its cycle and last pay date; the yearly average when no pay date is known. */
function paydaysInMonth_(frequency, lastPayDate, ms) {
  const f = String(frequency || '');
  if (f === 'Semimonthly') return 2;
  if (f === 'Monthly') return 1;
  const cycle = f === 'Biweekly' ? 14 : f === 'Weekly' ? 7 : 0;
  if (!cycle) return 0;
  if (!(lastPayDate instanceof Date) || isNaN(lastPayDate)) return perMonth_(f);
  const day = 86400000;
  const start = new Date(ms.getFullYear(), ms.getMonth(), 1), end = new Date(ms.getFullYear(), ms.getMonth() + 1, 0);
  const a = new Date(lastPayDate.getFullYear(), lastPayDate.getMonth(), lastPayDate.getDate());
  // whole days first: across a clock change a 28-day gap is 27.96 days of milliseconds
  return Math.floor(Math.round((end - a) / day) / cycle) + Math.floor(Math.round((a - start) / day) / cycle) + 1;
}

/**
 * Savings taken from pay before take-home in one month's paychecks (Income rows). Pure.
 *   retirement: the Retirement Contribution on each paycheck (a pension contribution included; never employer money, which is not a
 *               deduction from pay).
 *   hsaIn: for each HSA account on Accounts with a Payroll Deposit From (an Expected Income row) and an amount per paycheck, that amount
 *          for every paycheck from the same person and employer (compared ignoring case and spaces), but never more than the paycheck's
 *          Other Deductions, where the employee's HSA deduction sits: the Accounts amount can include employer money, and a bonus or a
 *          paycheck with no deductions adds nothing (data review 2026-12-01).
 *   hsaBills: Amount Paid on the month's Medical Bills rows paid from the HSA (passed in already filtered).
 *   hsaNet: hsaIn less hsaBills; below 0 when the bills used older HSA savings (data review 2026-12-01: the bills are a need, so the
 *           deposits all count as income and only the net counts as saved).
 *   estimated: paychecks among them made from a bank deposit (their deductions are copied from the job's last pay stub).
 */
function payrollSavingsInMonth_(incRows, accounts, expected, hsaBillRows, isEstimated) {
  const num = (v) => (typeof v === 'number' && isFinite(v)) ? v : 0;
  const r2 = (v) => Math.round(v * 100) / 100;
  const norm = (v) => String(v || '').toLowerCase().replace(/\s+/g, '');
  const hsaSources = (accounts || []).filter(a => a.accountType === 'HSA' && a.payrollSource && num(a.payrollPerPaycheck) > 0).map(a => {
    const src = (expected || []).filter(x => x.id === a.payrollSource)[0];
    return src ? { person: norm(src.person), employer: norm(src.employer), amount: num(a.payrollPerPaycheck) } : null;
  }).filter(Boolean);
  let retirement = 0, hsaIn = 0, estimated = 0;
  (incRows || []).forEach(r => {
    const ret = num(r.retirement);
    const set = hsaSources.filter(x => x.person === norm(r.person) && x.employer === norm(r.employer)).reduce((t, x) => t + x.amount, 0);
    const h = Math.min(set, num(r.otherDed));
    retirement += ret; hsaIn += h;
    if ((ret || h) && isEstimated && isEstimated(r)) estimated++;
  });
  const hsaBills = (hsaBillRows || []).reduce((t, b) => t + num(b.amountPaid), 0);
  return { retirement: r2(retirement), hsaIn: r2(hsaIn), hsaBills: r2(hsaBills), hsaNet: r2(hsaIn - hsaBills), estimated };
}

/**
 * A month's Debt Payment transactions against each debt's minimum. Pure. Every debt with a minimum is listed, paid or not.
 * Returns { rows: [{ name, paid, min, extra, short }], minPaid, extra, minShort, unlinked }: minPaid adds min(paid, minimum) for each
 * debt, extra adds the part above each debt's own minimum (a debt with no minimum set counts all of it as extra), minShort adds what
 * fell short of each minimum, unlinked is what was paid with no Debt ID.
 */
function debtPaymentsInMonth_(payRows, debts) {
  const num = (v) => (typeof v === 'number' && isFinite(v)) ? v : 0;
  const r2 = (v) => Math.round(v * 100) / 100;
  const byId = {};
  let unlinked = 0;
  (payRows || []).forEach(t => { if (t.debtId) byId[t.debtId] = (byId[t.debtId] || 0) + num(t.amount); else unlinked += num(t.amount); });
  // every debt with a minimum is listed, paid or not (data review 2026-12-01: an unpaid minimum must show as still owed)
  (debts || []).forEach(d => { if (d.id && num(d.minPayment) > 0 && !(d.id in byId)) byId[d.id] = 0; });
  const rows = Object.keys(byId).map(id => {
    const d = (debts || []).filter(x => x.id === id)[0] || {};
    const paid = r2(byId[id]), min = num(d.minPayment);
    return { name: String(d.name || id), paid, min, extra: r2(Math.max(paid - min, 0)), short: r2(Math.max(min - paid, 0)) };
  }).sort((a, b) => b.paid - a.paid || b.min - a.min);
  return { rows, minPaid: r2(rows.reduce((t, d) => t + Math.min(d.paid, d.min), 0)), extra: r2(rows.reduce((t, d) => t + d.extra, 0)),
    minShort: r2(rows.reduce((t, d) => t + d.short, 0)), unlinked: r2(unlinked) };
}

/**
 * How a fund is paid in, learnt from its Savings and Transfer transactions (the rows that add to the fund, as its Current amount
 * counts them; the bills calendar reads Savings rows only) with the calendar's rules (CalendarMath.html): the usual amount is the newest once the two newest agree, else the most common of
 * the last 5 (ties: nearest the Planned Monthly); with two or more usual transfers the middle gap of the last four gives
 * weekly (5–9 days), every two weeks (12–17) or monthly (26–35), else irregular; with one transfer, Planned Monthly ÷ amount
 * decides (about 1 monthly, 2.2 every two weeks, 4.3 weekly), a guess. The day is the most common weekday (weekly, every two
 * weeks) or day of the month (monthly) of the usual transfers, the newest on a tie; the account is the one most of them came
 * from. Stopped: no usual transfer for two steps plus 3 days. Uncertain: fewer than 3 of the last 5 are the usual amount.
 * Pure. rows: { date, amount, accountId }. Returns null when there are none, else { amount, step: 7 | 14 | 0 (monthly) |
 * null (irregular), day, accountId, count, last, daysSince, stopped, guessed, uncertain, newest: { amount, date } }.
 */
function fundSchedule_(rows, plannedMonthly, today) {
  const num = (v) => (typeof v === 'number' && isFinite(v)) ? v : (v !== '' && v !== null && v !== undefined && isFinite(Number(v)) ? Number(v) : 0);
  const key = (v) => (Math.round(num(v) * 100) / 100).toFixed(2);
  const own = (rows || []).filter(r => r.date instanceof Date && !isNaN(r.date) && num(r.amount) > 0).slice().sort((a, b) => b.date - a.date);
  if (!own.length) return null;
  const planned = num(plannedMonthly), count = {};
  const last5 = own.slice(0, 5);
  last5.forEach(r => { count[key(r.amount)] = (count[key(r.amount)] || 0) + 1; });
  const k0 = key(own[0].amount), k1 = own[1] ? key(own[1].amount) : null;
  const usualKey = k0 === k1 ? k0 : Object.keys(count).sort((a, b) => count[b] - count[a] || Math.abs(Number(a) - planned) - Math.abs(Number(b) - planned))[0];
  const usual = Number(usualKey);
  const reg = own.filter(r => key(r.amount) === usualKey);
  const days = (a, b) => Math.round((Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()) - Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())) / 86400000);
  let step = null, guessed = false;
  if (reg.length >= 2) {
    const gaps = reg.slice(0, 4).map((r, i, a) => i ? days(a[i - 1].date, r.date) : null).filter(g => g !== null).sort((a, b) => a - b);
    const g = gaps[Math.floor((gaps.length - 1) / 2)];
    step = g >= 5 && g <= 9 ? 7 : g >= 12 && g <= 17 ? 14 : g >= 26 && g <= 35 ? 0 : null;
  } else if (planned > 0 && usual > 0) {
    const ratio = planned / usual;
    step = ratio >= 0.8 && ratio <= 1.25 ? 0 : ratio >= 1.8 && ratio <= 2.6 ? 14 : ratio >= 3.6 && ratio <= 5 ? 7 : null;
    guessed = step !== null;
  }
  // the most common value, the newest on a tie (vals are newest first)
  const mode = (vals) => { const c = {}; vals.forEach(v => { c[v] = (c[v] || 0) + 1; }); return vals.slice().sort((a, b) => c[b] - c[a] || vals.indexOf(a) - vals.indexOf(b))[0]; };
  const recent = reg.slice(0, 4);
  const day = step === null ? null : mode(recent.map(r => step === 0 ? r.date.getDate() : r.date.getDay()));
  const accountId = mode(recent.map(r => String(r.accountId || ''))) || '';
  const last = reg[0].date;
  const daysSince = today instanceof Date ? days(today, last) : null;
  const stopped = step !== null && daysSince !== null && daysSince > (step || 31) * 2 + 3;
  const uncertain = last5.length >= 2 && last5.filter(r => key(r.amount) === usualKey).length < Math.min(3, last5.length);
  return { amount: usual, step, day, accountId, count: reg.length, last, daysSince, stopped, guessed, uncertain,
    newest: { amount: num(own[0].amount), date: own[0].date } };
}

/**
 * The snapshot's "How it goes in" cell for a fundSchedule_ result: what the transfers show, their monthly equivalent against
 * the Planned Monthly, and how sure the reading is. "—" for a fund with no transfers and no Planned Monthly (payroll money
 * shows in the payroll lines). Pure.
 */
function fundScheduleText_(s, accountsById, plannedMonthly) {
  const planned = Number(plannedMonthly) > 0 ? Number(plannedMonthly) : 0;
  if (!s) return planned ? 'no transfers recorded yet' : '—';
  const money = (n) => '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const wd = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
  const ord = (n) => n + ((n % 100 >= 11 && n % 100 <= 13) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'));
  const acc = accountsById && accountsById[s.accountId];
  const from = acc ? ' from ' + String(acc.name || s.accountId).replace(/\s*[·•*.]{2,}\s*\d{2,6}\b/g, '').trim() : '';
  if (s.count === 1 && s.step === null && s.newest.amount === s.amount)
    return money(s.amount) + ' once so far (' + ymd(s.last) + ')' + from + ', no schedule yet';
  const when = s.step === 7 ? 'every week (' + wd[s.day] + ')' : s.step === 14 ? 'every two weeks (' + wd[s.day] + ')'
    : s.step === 0 ? 'every month (around the ' + ord(s.day) + ')' : 'at irregular times';
  const parts = [money(s.amount) + ' ' + when + from];
  if (s.step !== null) {
    const eq = Math.round(s.amount * (s.step === 7 ? 52 / 12 : s.step === 14 ? 26 / 12 : 1) * 100) / 100;
    parts.push('≈ ' + money(eq) + ' a month, ' + (!planned ? 'no Planned Monthly set'
      : Math.abs(eq - planned) <= Math.max(1, planned * 0.05) ? 'matches Planned Monthly' : 'Planned Monthly is ' + money(planned)));
  }
  parts.push('last ' + ymd(s.last) + (s.stopped ? ', none for ' + s.daysSince + ' days' : ''));
  if (s.newest.amount !== s.amount || s.newest.date > s.last) parts.push('most recent: ' + money(s.newest.amount) + ' on ' + ymd(s.newest.date) + ' (not the usual amount)');
  if (s.uncertain) parts.push('usual amount uncertain: recent amounts differ');
  parts.push(s.guessed ? 'a guess from Planned Monthly and 1 transfer' : 'learnt from ' + s.count + ' transfer' + (s.count === 1 ? '' : 's'));
  return parts.join(' · ');
}

/**
 * Payroll retirement and HSA in a typical month. Pure. For each active Expected Income job, its last real regular pay stub's Retirement
 * Contribution, and the HSA deposit per paycheck set on Accounts for that job (never more than the stub's Other Deductions), times the
 * job's paychecks a month. Returns { retirement, hsa }.
 */
function regularPayrollSavings_(jobs, stubRows, accounts) {
  const num = (v) => (typeof v === 'number' && isFinite(v)) ? v : 0;
  const norm = (v) => String(v || '').toLowerCase().replace(/\s+/g, '');
  const per = (f) => ({ Weekly: 52 / 12, Biweekly: 26 / 12, Semimonthly: 2, Monthly: 1 }[String(f || '')] || 0);
  let retirement = 0, hsa = 0;
  (jobs || []).forEach(x => {
    // the latest regular paycheck's stub (a bonus or a stub with no deductions would misstate a typical paycheck)
    const regular = (r) => (r.incomeType === 'Salary' || r.incomeType === 'Hourly Wages' || !r.incomeType) && (num(r.retirement) + num(r.otherDed) + num(r.fedTax) + num(r.ssMed)) > 0;
    const stubs = (stubRows || []).filter(r => norm(r.person) === norm(x.person) && norm(r.employer) === norm(x.employer) && r.payDate instanceof Date && regular(r)).sort((a, b) => b.payDate - a.payDate);
    const s = stubs[0];
    if (!s) return;
    const set = (accounts || []).filter(a => a.accountType === 'HSA' && a.payrollSource === x.id).reduce((t, a) => t + num(a.payrollPerPaycheck), 0);
    retirement += num(s.retirement) * per(x.frequency);
    hsa += Math.min(set, num(s.otherDed)) * per(x.frequency);
  });
  return { retirement: Math.round(retirement * 100) / 100, hsa: Math.round(hsa * 100) / 100 };
}
