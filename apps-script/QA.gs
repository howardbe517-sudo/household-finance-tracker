/**
 * Household Finance Tracker — QA.gs
 * Phase 6: QA. Re-computes key totals in plain JavaScript from the raw
 * tables and compares them with what the sheet formulas produced, scans
 * every tab for formula errors, and checks structural rules.
 */

function runQA() {
  const report = qaReport_();
  const ok = report.failures === 0;
  const text = (ok ? 'QA PASSED' : 'QA FOUND ' + report.failures + ' PROBLEM(S)') + '\n\n' + report.lines.join('\n');
  try {
    const ss = ss_();
    const r1 = ss.getRangeByName('QA_LAST_RUN'); if (r1) r1.setValue(nowStamp_());
    const r2 = ss.getRangeByName('QA_LAST_RESULT'); if (r2) r2.setValue(ok ? 'PASS (' + report.checks + ' checks)' : 'FAIL — ' + report.failures + ' of ' + report.checks + ' checks');
  } catch (e) { /* App Setup may not exist yet */ }
  Logger.log(text);
  alert_('Finance Tracker QA', text.length > 6000 ? text.slice(0, 6000) + '\n…(truncated, see Logs)' : text);
  return report;
}

function qaReport_() {
  const lines = [];
  let checks = 0, failures = 0;
  const pass = (msg) => { checks++; lines.push('PASS  ' + msg); };
  const fail = (msg) => { checks++; failures++; lines.push('FAIL  ' + msg); };
  const info = (msg) => { lines.push('INFO  ' + msg); };
  const near = (a, b, tol) => Math.abs(Number(a || 0) - Number(b || 0)) <= (tol || 0.011);
  const money = (n) => '$' + Number(n || 0).toFixed(2);

  const ss = ss_();

  /* 1. formula errors on every tab */
  const errRe = /^#(REF!|VALUE!|DIV\/0!|N\/A|NAME\?|NUM!|ERROR!|NULL!)/;
  ss.getSheets().forEach(sh => {
    const rng = sh.getDataRange();
    const disp = rng.getDisplayValues();
    const hits = [];
    for (let r = 0; r < disp.length && hits.length < 5; r++) {
      for (let c = 0; c < disp[r].length; c++) {
        if (errRe.test(disp[r][c])) { hits.push(colLetter_(c + 1) + (r + 1) + '=' + disp[r][c]); if (hits.length >= 5) break; }
      }
    }
    if (hits.length) fail(sh.getName() + ': formula errors at ' + hits.join(', ')); else pass(sh.getName() + ': no formula errors');
  });

  /* 2. structure: no merged cells inside raw tables, headers intact, validations present */
  BUILD_ORDER.forEach(key => {
    const def = tdef_(key);
    const sh = ss.getSheetByName(def.sheet);
    if (!sh) { fail(def.sheet + ' is missing'); return; }
    const n = def.columns.length;
    const merged = sh.getRange(def.headerRow, 1, def.lastRow - def.headerRow + 1, n).getMergedRanges();
    if (merged.length && !def.mergeAcross) fail(def.sheet + ': ' + merged.length + ' merged range(s) inside the raw table'); else pass(def.sheet + ': no merged cells in table' + (def.mergeAcross ? ' (apart from the wide text cells, merged across only)' : ''));
    const hdr = sh.getRange(def.headerRow, 1, 1, n).getValues()[0];
    const bad = def.columns.filter((c, i) => hdr[i] !== c.h).map(c => c.h);
    if (bad.length) fail(def.sheet + ': header mismatch for ' + bad.join(', ')); else pass(def.sheet + ': ' + n + ' headers match schema');
    const missingDv = def.columns.filter((c, i) => c.v && !sh.getRange(def.firstRow, i + 1).getDataValidation()).map(c => c.h);
    if (missingDv.length) fail(def.sheet + ': dropdown/validation missing on ' + missingDv.join(', ')); else pass(def.sheet + ': validations present');
  });

  /* 3. independent recomputation from raw tables */
  const tx = readTable_(tdef_('TX'));
  const inc = readTable_(tdef_('INCOME'));
  const live = tx.filter(t => t.isDeleted !== true);
  const mk = (d) => (d instanceof Date) ? d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') : '';
  const sumWhere = (rows, pred, field) => rows.reduce((s, r) => s + (pred(r) ? Number(r[field] || 0) : 0), 0);
  const deletedCount = tx.length - live.length;
  info(tx.length + ' transactions read (' + deletedCount + ' soft-deleted, excluded from every total below)');

  // bank charges still waiting on Import Staging count as (flexible) spending, as in the Sheet (the owner, 2026-11-27)
  const stagedW = readTable_(tdef_('STAGING'));
  const waitCtx = waitingContext_(tx, readTable_(tdef_('RECUR')));
  const waitIn = (from, to) => waitingSpend_(stagedW, from, to, waitCtx);
  const monthEnd = (d) => new Date(d.getFullYear(), d.getMonth() + 1, 0);
  const waitTx = waitingAsTransactions_(stagedW, waitCtx);
  const waitNow = waitTx.reduce((s, t) => s + t.amount, 0);
  if (waitTx.length) info(waitTx.length + ' bank charge(s) still waiting on Import Staging, ' + money(waitNow) + ', counted as flexible spending (' + WAITING_LABEL + ') until reviewed');
  // the Counts as Spending? column against the same test done here
  const cntBad = stagedW.filter(r => r.importId && (r.countsAsSpending === true) !== isWaitingCharge_(r, waitCtx));
  if (cntBad.length) fail('Import Staging: Counts as Spending? differs from the recomputed test on ' + cntBad.length + ' row(s) (' + cntBad.slice(0, 5).map(r => r.importId).join(', ') + ')');
  else if (stagedW.some(r => r.importId)) pass('Import Staging: Counts as Spending? matches the recomputed test on every row');
  const summary = readTable_(tdef_('SUMMARY')).filter(r => r.month instanceof Date);
  if (!summary.length) { if (!live.length && !inc.length) info('Monthly Summary has no month rows yet: it fills in as soon as Income or Transactions have rows.'); else fail('Monthly Summary has no month rows'); } else pass('Monthly Summary lists ' + summary.length + ' month(s)');
  summary.forEach(s => {
    const m = mk(s.month);
    const expSpend = sumWhere(live, t => mk(t.month) === m && t.type === 'Expense', 'amount') - sumWhere(live, t => mk(t.month) === m && t.type === 'Refund', 'amount') + waitIn(s.month, monthEnd(s.month));
    const expSav = sumWhere(live, t => mk(t.month) === m && t.type === 'Savings', 'amount');
    const expDebt = sumWhere(live, t => mk(t.month) === m && t.type === 'Debt Payment', 'amount');
    const expInc = sumWhere(inc, i => mk(i.month) === m, 'takeHome');
    const expDep = sumWhere(live, t => mk(t.month) === m && t.type === 'Income', 'amount');
    const expRet = sumWhere(inc, i => mk(i.month) === m, 'retirement');
    const problems = [];
    if (!near(s.spending, expSpend)) problems.push('Spending ' + money(s.spending) + ' ≠ ' + money(expSpend));
    if (!near(s.cashSavings, expSav)) problems.push('Cash Savings ' + money(s.cashSavings) + ' ≠ ' + money(expSav));
    if (!near(s.debtPayments, expDebt)) problems.push('Debt Payments ' + money(s.debtPayments) + ' ≠ ' + money(expDebt));
    if (!near(s.income, expInc)) problems.push('Income ' + money(s.income) + ' ≠ ' + money(expInc));
    if (!near(s.txIncomeDeposits, expDep)) problems.push('Deposits ' + money(s.txIncomeDeposits) + ' ≠ ' + money(expDep));
    if (!near(s.totalSavings, expSav + expRet)) problems.push('Total Savings ' + money(s.totalSavings) + ' ≠ ' + money(expSav + expRet));
    if (!near(s.cashRemaining, expInc - expSpend - expSav - expDebt)) problems.push('Cash Remaining mismatch');
    if (problems.length) fail('Monthly Summary ' + m + ': ' + problems.join('; ')); else pass('Monthly Summary ' + m + ': spending ' + money(expSpend) + ', savings ' + money(expSav) + ', debt ' + money(expDebt) + ', income ' + money(expInc));
  });

  /* 4. budgets */
  const budgets = readTable_(tdef_('BUDGET')).filter(b => b.month instanceof Date && b.category);
  let budgetBad = 0;
  budgets.forEach(b => {
    const m = mk(b.month);
    const exp = sumWhere(live, t => mk(t.month) === m && t.category === b.category && t.type === 'Expense', 'amount') - sumWhere(live, t => mk(t.month) === m && t.category === b.category && t.type === 'Refund', 'amount');
    if (!near(b.actual, exp)) { budgetBad++; if (budgetBad <= 3) fail('Monthly Budget ' + m + ' ' + b.category + ': Actual ' + money(b.actual) + ' ≠ ' + money(exp)); }
  });
  if (budgets.length && !budgetBad) pass('Monthly Budget: all ' + budgets.length + ' Actual values match (soft-deleted rows excluded)');

  /* 5. plans incl. weekly guidance */
  const plans = readTable_(tdef_('PLAN')).filter(p => p.month instanceof Date);
  const today = todayMidnight_();
  const curKey = mk(monthStart_(today));
  // Bills on the Monthly Plan: active Recurring Payments outside Loans at their monthly equivalent, plus that month's
  // Bill Changes (one-week changes from the calendar) for a bill still active and outside Loans.
  const recurAll = readTable_(tdef_('RECUR'));
  const recurById = {}; recurAll.forEach(r => { if (r.id) recurById[r.id] = r; });
  const billBase = recurAll.filter(r => r.active === true && r.group !== 'Loans' && typeof r.monthlyEq === 'number').reduce((s, r) => s + r.monthlyEq, 0);
  const billChg = ss.getSheetByName(SHEETS.BILLCHG) ? readTable_(tdef_('BILLCHG')).filter(c => c.isDeleted !== true && c.date instanceof Date) : [];
  const chgCounts = (c) => { const r = recurById[c.recurId]; return !!r && r.active === true && r.group !== 'Loans'; };
  const chgDiff = (c) => Number(c.newAmount || 0) - (recurById[c.recurId] && recurById[c.recurId].amount !== '' ? Number(recurById[c.recurId].amount || 0) : Number(c.usualAmount || 0));
  const orphan = billChg.filter(c => !chgCounts(c));
  if (orphan.length) info('Bill Changes: ' + orphan.length + ' change(s) not counted because the bill is no longer active or is a loan payment (' + orphan.slice(0, 5).map(c => c.id).join(', ') + ')');
  const stale = billChg.filter(c => chgCounts(c) && Math.abs(Number(c.usualAmount || 0) - Number(recurById[c.recurId].amount || 0)) > 0.005);
  if (stale.length) info('Bill Changes: ' + stale.length + ' change(s) saved when the bill had another amount; the difference uses the amount on Recurring Payments now (' + stale.slice(0, 5).map(c => c.id).join(', ') + ')');
  plans.forEach(p => {
    const mChg = billChg.filter(c => chgCounts(c) && mk(monthStart_(c.date)) === mk(p.month)).reduce((s, c) => s + chgDiff(c), 0);
    if (!near(p.bills, billBase + mChg, 0.02)) fail('Monthly Plan ' + mk(p.month) + ': Bills ' + money(p.bills) + ' ≠ ' + money(billBase + mChg) + ' (recurring ' + money(billBase) + (mChg ? ', one-week changes ' + money(mChg) : '') + ')');
    else if (mChg) pass('Monthly Plan ' + mk(p.month) + ': Bills ' + money(p.bills) + ' = recurring ' + money(billBase) + ' + one-week changes ' + money(mChg));
    const m = mk(p.month);
    const isFlexExp = t => mk(t.month) === m && t.spendingType === 'Flexible' && t.type === 'Expense';
    const isFlexRef = t => mk(t.month) === m && t.spendingType === 'Flexible' && t.type === 'Refund';
    const exp = sumWhere(live, isFlexExp, 'amount') - sumWhere(live, isFlexRef, 'amount') + waitIn(p.month, monthEnd(p.month));
    if (!near(p.flexSpent, exp)) fail('Monthly Plan ' + m + ': Flexible Spent ' + money(p.flexSpent) + ' ≠ ' + money(exp));
    else pass('Monthly Plan ' + m + ': flexible spent ' + money(exp) + ', available ' + money(p.available));
    const autoExp = Number(p.expectedIncome || 0) + Number(p.incomeAdjustment || 0) - Number(p.bills || 0) - Number(p.debtPayments || 0) - Number(p.plannedSavings || 0);
    const effExp = Number(p.target || 0) > 0 ? Number(p.target) : autoExp;
    if (!near(p.autoTarget, autoExp) || !near(p.effectiveTarget, effExp)) fail('Monthly Plan ' + m + ': automatic target ' + money(p.autoTarget) + ' ≠ ' + money(autoExp) + ' or target in use ' + money(p.effectiveTarget) + ' ≠ ' + money(effExp));
    else pass('Monthly Plan ' + m + ': target in use ' + money(effExp) + (Number(p.target || 0) > 0 ? ' (set by hand)' : ' (automatic: expected ' + money(p.expectedIncome) + ' − bills ' + money(p.bills) + ' − debt ' + money(p.debtPayments) + ' − savings ' + money(p.plannedSavings) + ')'));
    if (m === curKey) {
      const ms = monthStart_(today);
      const me = new Date(today.getFullYear(), today.getMonth() + 1, 0);
      const dow = today.getDay(); // Sunday=0: weeks run Sunday to Saturday (2026-12-04)
      // the week's Saturday comes from its own Sunday, not from the month start it may be clipped to (data review 2026-12-04)
      const ws0 = new Date(today.getFullYear(), today.getMonth(), today.getDate() - dow);
      const ws = ws0 < ms ? ms : ws0;
      const sat = new Date(ws0.getFullYear(), ws0.getMonth(), ws0.getDate() + 6);
      const we = sat < me ? sat : me;
      const inRange = (t, a, b) => t.date instanceof Date && t.date >= a && t.date <= b;
      const dayBefore = new Date(ws.getTime() - 86400000);
      const before = sumWhere(live, t => isFlexExp(t) && inRange(t, ms, dayBefore), 'amount') - sumWhere(live, t => isFlexRef(t) && inRange(t, ms, dayBefore), 'amount') + (ws > ms ? waitIn(ms, dayBefore) : 0);
      const effective = Number(p.target || 0) > 0 ? Number(p.target) : Number(p.autoTarget || 0);
      const remaining = Math.max(effective - before, 0);
      const days = (d1, d2) => Math.round((d2 - d1) / 86400000) + 1;
      const expSuggested = remaining * days(ws, we) / days(ws, me);
      const expSpentWeek = sumWhere(live, t => isFlexExp(t) && inRange(t, ws, today), 'amount') - sumWhere(live, t => isFlexRef(t) && inRange(t, ws, today), 'amount') + waitIn(ws, today);
      if (!near(p.suggestedWeek, expSuggested, 0.05)) fail('Monthly Plan (current month): Suggested This Week ' + money(p.suggestedWeek) + ' ≠ ' + money(expSuggested));
      else pass('Monthly Plan (current month): weekly guidance ' + money(expSuggested) + ' for Sun–Sat week, spent this week ' + money(expSpentWeek));
      if (!near(p.spentWeek, expSpentWeek)) fail('Monthly Plan (current month): Spent This Week ' + money(p.spentWeek) + ' ≠ ' + money(expSpentWeek));
    }
  });
  if (!plans.some(p => mk(p.month) === curKey)) info('No Monthly Plan row for the current month — the Current Flexible Spending boxes on Spending will say "No plan row".');

  /* 6. funds */
  const fundRows = readTable_(tdef_('FUNDS')).filter(f => f.id);
  const accById6 = {};
  readTable_(tdef_('ACCOUNTS')).forEach(a => { accById6[a.id] = a; });
  fundRows.forEach(f => {
    // a fund backed by an account is that account's balance; any other fund is starting + contributions − withdrawals (fundCurrent_, shared with the AI snapshot)
    const fc = fundCurrent_(f, live, accById6);
    const exp = fc.current, contrib = fc.contributions, wd = fc.withdrawals;
    if (!near(f.current, exp)) fail('Fund ' + f.id + ' ' + f.name + ': Current ' + money(f.current) + ' ≠ ' + money(exp));
    else pass('Fund ' + f.id + ' ' + f.name + ': current ' + money(exp) + ' (+' + money(contrib) + ' / −' + money(wd) + ')');
  });

  /* 6b. goals: Now, Left to Go and % Done against the debt or fund each goal names */
  if (ss.getSheetByName(SHEETS.GOALPLAN)) {
    const goalRows = readTable_(tdef_('GOALPLAN'));
    const debtBal = {}, fundCur = {};
    readTable_(tdef_('DEBTS')).forEach(d => { if (d.id) debtBal[d.id] = goalDebtBalance_(d); });
    fundRows.forEach(f => { fundCur[f.id] = f.current; });
    const same = (a, b) => (a === '' || b === '') ? a === b : near(a, b, 0.011);
    const goalBad = goalRows.filter(g => {
      const e = goalProgress_(g, g.debtId in debtBal ? debtBal[g.debtId] : null, g.fundId in fundCur ? fundCur[g.fundId] : null);
      return !same(g.current, e.current) || !same(g.left, e.left) || (e.progress === '' ? g.progress !== '' : (g.progress === '' || Math.abs(Number(g.progress) - e.progress) > 0.0005));
    });
    if (goalBad.length) fail('Goals & Progress: Now, Left to Go or % Done differs from the debt or fund on ' + goalBad.length + ' goal(s) (' + goalBad.slice(0, 3).map(g => g.goal).join('; ') + ')');
    else if (goalRows.length) pass('Goals & Progress: ' + goalRows.length + ' goal(s); Now, Left to Go and % Done match the debts and funds they name');
    else info('Goals & Progress has no goals yet');
    const unlinked = goalRows.filter(g => !g.debtId && !g.fundId).length;
    if (unlinked) info('Goals & Progress: ' + unlinked + ' goal(s) name no debt or fund yet, so they show no progress');
  }

  /* 6c. Savings Journal: each entry's estimated saving, the category table and the summary line's figures */
  if (ss.getSheetByName(SHEETS.TODO) && ss.getSheetByName(SHEETS.TODO).getRange(TABLES.SAVEJ.headerRow, 1).getValue() === TABLES.SAVEJ.columns[0].h) {
    const tsh = ss.getSheetByName(SHEETS.TODO), jr = readTable_(tdef_('SAVEJ'));
    const same = (a, b) => (a === '' || b === '') ? a === b : near(a, b, 0.011);
    const jBad = jr.filter(r => !same(r.yearly, savingsPerYear_(r)));
    if (jBad.length) fail('Savings Journal: the estimated saving differs from (Old Cost − New Cost) × times a year on ' + jBad.length + ' row(s) (' + jBad.slice(0, 3).map(r => 'row ' + r.__row).join(', ') + ')');
    else if (jr.length) pass('Savings Journal: ' + jr.length + ' entr' + (jr.length === 1 ? 'y' : 'ies') + '; the estimated saving matches on every row');
    else info('Savings Journal has no entries yet');
    const K = SAVINGS_BY_CAT, exp = savingsByCategory_(jr);
    const shown = tsh.getRange(K.FIRST_ROW, 1, K.ROWS, 5).getValues().filter(r => r[0] !== '' && r[0] !== K.EMPTY);
    const catBad = exp.slice(0, K.ROWS).filter(e => {
      const row = shown.filter(r => String(r[0]).toLowerCase() === e.category.toLowerCase())[0];
      return !row || Number(row[1]) !== e.changes || !near(row[2], e.perYear, 0.011) || !near(row[4], e.once, 0.011);
    });
    const sortedOk = shown.every((r, i) => exp[i] && String(r[0]).toLowerCase() === exp[i].category.toLowerCase()); // same order: biggest first, ties A to Z
    if (catBad.length || shown.length !== Math.min(exp.length, K.ROWS) || !sortedOk) fail('Estimated Savings by Category differs from the journal' + (catBad.length ? ' for ' + catBad.slice(0, 3).map(e => e.category).join('; ') : '') + (sortedOk ? '' : ' (order differs: biggest first, ties A to Z)'));
    else if (exp.length) pass('Estimated Savings by Category: ' + exp.length + ' categor' + (exp.length === 1 ? 'y' : 'ies') + ', biggest first; changes and savings match the journal');
    if (exp.length > K.ROWS) info('Estimated Savings by Category shows the biggest ' + K.ROWS + ' of ' + exp.length + ' categories');
    const tot = savingsTotals_(jr), line = String(tsh.getRange(K.TOTAL_ROW, 1).getValue());
    if (line !== savingsSummaryText_(tot)) fail('Savings total line reads "' + line + '"; the journal gives "' + savingsSummaryText_(tot) + '"');
    else pass('Savings total line matches the journal');
    info('Savings Journal: estimated ' + money(tot.perYear) + ' a year and ' + money(tot.oneTime) + ' one-time from ' + tot.count + ' change(s)' + (tot.stopped ? '; ' + tot.stopped + ' stopped, not counted' : ''));
  }

  /* 6d. House Plan: every figure against the same arithmetic in JavaScript */
  if (ss.getSheetByName(SHEETS.HOUSE) && ss.getRangeByName('HOUSE_PRICE')) {
    const hsh = ss.getSheetByName(SHEETS.HOUSE);
    const e = housePlanFromContext_(houseContext_());
    const B = (row) => hsh.getRange(row, 2).getValue();
    const cost = [e.loan, e.mortgage, e.tax, e.insurance, e.pmi, e.housing, e.repairs, e.allIn, e.rent, e.overRent];
    const cash = [e.cash.down, e.cash.closing, e.cash.moving, e.cash.total];
    const bad = [];
    const agree = (cellV, x) => x === '' ? typeof cellV !== 'number' : near(cellV, x, 0.011); // '' = the Sheet shows a blank or a message
    cost.forEach((x, k) => { if (!agree(B(HOUSE.COST_FIRST + k), x)) bad.push(hsh.getRange(HOUSE.COST_FIRST + k, 1).getValue()); });
    cash.forEach((x, k) => { if (!agree(B(HOUSE.CASH_FIRST + k), x)) bad.push(hsh.getRange(HOUSE.CASH_FIRST + k, 1).getValue()); });
    if (bad.length) fail('House Plan: ' + bad.slice(0, 4).join('; ') + ' differ' + (bad.length === 1 ? 's' : '') + ' from the same sums worked out from Recurring Payments and Expected Income');
    else pass('House Plan: the monthly cost and the cash to save match the tracker\'s numbers');
  }

  // Medical Bills (3.30): Still Owed on each row and the total at the top, worked out again from You Owe and Amount Paid
  const msh = ss.getSheetByName(SHEETS.MEDICAL);
  if (msh) {
    const meds = readTable_(tdef_('MEDBILLS')).filter(r => r.id && r.isDeleted !== true);
    const owedOf = (r) => Math.max(Number(r.youOwe || 0) - Number(r.amountPaid || 0), 0);
    const badRows = meds.filter(r => !near(r.stillOwed, owedOf(r), 0.011)).map(r => r.id);
    const total = meds.reduce((t, r) => t + owedOf(r), 0), shownTotal = msh.getRange(MEDICAL.FIRST, 9).getValue();
    if (badRows.length || !near(shownTotal, total, 0.011)) fail('Medical Bills: still owed ' + (badRows.length ? 'differs on ' + badRows.slice(0, 5).join(', ') : 'total ' + money(shownTotal) + ' ≠ ' + money(total)));
    else pass('Medical Bills: ' + meds.length + ' bill(s); still owed ' + money(total) + ' matches You Owe less Amount Paid on every row');
  }

  /* 7. debts vs quarterly review (or the linked account's live balance when newer) */
  const qdr = readTable_(tdef_('QDR')).filter(q => q.quarterEnd instanceof Date);
  const accById = {};
  readTable_(tdef_('ACCOUNTS')).forEach(a => { accById[a.id] = a; });
  readTable_(tdef_('DEBTS')).forEach(d => {
    const rows = qdr.filter(q => q.debtId === d.id).sort((a, b) => b.quarterEnd - a.quarterEnd);
    const acc = d.linkedAccount ? accById[d.linkedAccount] : null;
    const qDate = rows.length ? rows[0].quarterEnd : null;
    const liveOk = acc && acc.currentBalance !== '' && acc.currentBalance !== null && (!qDate || (acc.lastUpdated instanceof Date && acc.lastUpdated >= qDate));
    let exp = liveOk ? Number(acc.currentBalance) : (rows.length ? Number(rows[0].endingBalance || 0) : Number(d.originalBalance || 0));
    let src = liveOk ? 'live balance of ' + acc.id : (rows.length ? 'review ' + mk(rows[0].quarterEnd) : 'original balance (no review yet)');
    if (!liveOk && d.balanceDate instanceof Date) { // 3.32: payments since Original Balance As Of (or a newer review) lower it
      const useQ = !!qDate && qDate >= d.balanceDate;
      const pd = debtPaydown_(useQ ? Number(rows[0].endingBalance || 0) : Number(d.originalBalance || 0), useQ ? qDate : d.balanceDate, d, live, today);
      exp = pd.bal;
      src = (useQ ? 'review ' + mk(qDate) : 'original balance') + ' less ' + pd.count + ' payment(s) since, with ' + money(pd.interest) + ' interest';
    }
    if (!near(d.latestBalance, exp)) fail('Debt ' + d.id + ': Latest Balance ' + money(d.latestBalance) + ' ≠ ' + money(exp) + ' (' + src + ')');
    else pass('Debt ' + d.id + ' ' + d.name + ': latest balance ' + money(exp) + ' from ' + src);
    if (d.pslfOfficial !== '' && d.pslfOfficial !== null && d.pslfOfficial !== undefined) {
      const asOf = d.pslfAsOf instanceof Date ? d.pslfAsOf.getTime() : 0;
      const months = {};
      live.filter(t => t.debtId === d.id && t.type === 'Debt Payment' && t.date instanceof Date && t.date.getTime() > asOf).forEach(t => { months[mk(t.month)] = true; });
      const since = Object.keys(months).length, est = Number(d.pslfOfficial) + since;
      if (Number(d.pslfSince) === since && Number(d.pslfEstimated) === est && Number(d.pslfRemaining) === Math.max(120 - est, 0)) pass('Debt ' + d.id + ': PSLF ' + est + ' of 120 (official ' + d.pslfOfficial + ' + ' + since + ' month(s) paid since)');
      else fail('Debt ' + d.id + ': PSLF count mismatch (sheet ' + d.pslfEstimated + ' = ' + d.pslfOfficial + ' + ' + d.pslfSince + '; recomputed ' + est + ' = ' + d.pslfOfficial + ' + ' + since + ')');
    }
  });

  /* 8. splits */
  const parents = live.filter(t => t.splitRole === 'Parent');
  parents.forEach(p => {
    const kids = live.filter(t => t.parentTxId === p.id);
    const sum = kids.reduce((s, k) => s + Number(k.amount || 0), 0);
    if (p.type !== 'Split Parent') fail('Split parent ' + p.id + ' has Type ' + p.type);
    if (!near(p.splitDiff, Number(p.amount) - sum)) fail('Split parent ' + p.id + ': Split Difference ' + money(p.splitDiff) + ' ≠ ' + money(Number(p.amount) - sum));
    else if (!near(Number(p.amount) - sum, 0)) fail('Split parent ' + p.id + ' does not balance by ' + money(Number(p.amount) - sum));
    else pass('Split parent ' + p.id + ': ' + kids.length + ' children sum to ' + money(sum) + ' (difference 0.00); parent excluded from spending');
  });
  if (!parents.length) info('No split transactions to check.');

  /* 9. validation flags */
  const flagged = live.filter(t => String(t.validationFlag || '') !== '');
  const unexpected = flagged.filter(t => String(t.notes || '').toLowerCase().indexOf('intentionally') < 0);
  if (unexpected.length) fail(unexpected.length + ' transaction(s) carry a Validation Flag: ' + unexpected.slice(0, 5).map(t => t.id + ' (' + t.validationFlag + ')').join('; '));
  else pass('Validation Flags: ' + flagged.length + ' flagged row(s), all intentional' + (flagged.length ? ' — e.g. ' + flagged[0].id + ': ' + flagged[0].validationFlag : ''));

  /* 10. income linkage */
  const unlinked = inc.filter(i => i.linkedTx === 'Unlinked');
  info(inc.length + ' paychecks; ' + unlinked.length + ' without a linked deposit transaction');

  /* 10b. bank import tables */
  const staged = readTable_(tdef_('STAGING'));
  const txIds = {}; tx.forEach(t => { txIds[t.id] = true; });
  const badImported = staged.filter(s => s.status === IMPORT_STATUS.IMPORTED && !(s.importedTxId && txIds[s.importedTxId]));
  if (badImported.length) fail(badImported.length + ' Import Staging row(s) say Imported but point to no transaction: ' + badImported.slice(0, 3).map(s => s.importId).join(', '));
  else pass('Import Staging: ' + staged.length + ' staged row(s); every Imported row points to a real transaction');
  const waiting = staged.filter(s => s.status === IMPORT_STATUS.REVIEW || s.status === IMPORT_STATUS.SPLIT).length;
  const rules = readTable_(tdef_('RULES'));
  const ruleProblems = rules.filter(r => r.active !== false && (!r.pattern || !r.type || ((r.type === 'Expense' || r.type === 'Refund') && r.splitRequired !== true && (!r.category || !r.subcategory || !r.spendingType))));
  if (ruleProblems.length) fail(ruleProblems.length + ' Import Rule(s) incomplete: ' + ruleProblems.slice(0, 3).map(r => r.id).join(', ')); else pass('Import Rules: ' + rules.length + ' rule(s), all complete');
  const badRange = rules.filter(r => r.active !== false && r.amountMin !== '' && r.amountMin !== null && r.amountMin !== undefined && r.amountMax !== '' && r.amountMax !== null && r.amountMax !== undefined && Number(r.amountMin) > Number(r.amountMax));
  if (badRange.length) fail(badRange.length + ' Import Rule(s) with Amount From above Amount To (they can never match): ' + badRange.slice(0, 3).map(r => r.id).join(', '));
  const conns = readTable_(tdef_('CONN'));
  const connErrors = conns.filter(c => c.lastError);
  if (connErrors.length) fail(connErrors.length + ' connection(s) report an error: ' + connErrors.map(c => c.id + ' — ' + String(c.lastError).slice(0, 80)).join('; '));
  else info(conns.length + ' bank connection(s)' + (conns.length ? '; ' + conns.filter(c => c.status === 'Active').length + ' active' : ''));
  info(waiting + ' staged row(s) awaiting review');

  /* 11. this month (top of the Spending tab) and the accounts block (top of the Financial Summary) */
  const sp = ss.getSheetByName(SHEETS.SPEND);
  if (!sp) fail('Spending tab missing');
  else {
    const sel = sp.getRange(SPEND.MONTH_CELL).getValue();
    const selKey = mk(sel);
    const selRow = summary.filter(s => mk(s.month) === selKey)[0];
    const gross = sumWhere(inc, i => mk(i.month) === selKey, 'gross');
    const take = sumWhere(inc, i => mk(i.month) === selKey, 'takeHome');
    const planRow = readTable_(tdef_('PLAN')).filter(p => mk(p.month) === selKey)[0];
    const takeCard = sp.getRange('A' + SPEND.CARD_VALUE).getValue();
    const spentCard = sp.getRange('E' + SPEND.CARD_VALUE).getValue();
    const problems = [];
    if (planRow && !near(takeCard, Number(planRow.expectedIncome || 0) + Number(planRow.incomeAdjustment || 0))) problems.push('Expected Take-Home card ' + money(takeCard) + ' ≠ Monthly Plan ' + money(Number(planRow.expectedIncome || 0) + Number(planRow.incomeAdjustment || 0)));
    if (selRow && !near(spentCard, selRow.spending)) problems.push('Spent So Far card ' + money(spentCard) + ' ≠ Monthly Summary ' + money(selRow.spending));
    if (problems.length) fail('Spending tab cards (' + selKey + '): ' + problems.join('; ')); else pass('Spending tab cards match Monthly Plan and Monthly Summary for ' + selKey + ' (gross ' + money(gross) + ' and take-home ' + money(take) + ' landed so far)');

    // the typical month: recompute the Compare with window from Transactions and compare with the total row
    const typ = typicalMonth_(tx.concat(waitTx), sel, sp.getRange(SPEND.COMPARE_CELL).getValue());
    const typShown = sp.getRange('E' + (SPEND.CAT_FIRST + SPEND.CAT_ROWS)).getValue();
    const kShown = sp.getRange('D' + SPEND.HELP_ROW).getValue();
    if (sel instanceof Date) {
      if (Number(kShown) !== typ.months) fail('Spending tab: Compare with counts ' + kShown + ' month(s) with spending but Transactions has ' + typ.months + ' in ' + typ.label);
      else if (typ.months > 0 && !near(typShown, typ.total)) fail('Spending tab: Typical Month total ' + money(typShown) + ' ≠ ' + money(typ.total) + ' recomputed from Transactions over ' + typ.label);
      else pass('Spending tab: Typical Month matches Transactions (' + (typ.months ? typ.months + ' month(s) in ' + typ.label + ', ' + money(typ.total) + ' a month' : 'no full month in ' + typ.label + ' yet') + ')');
    }

    const awaiting = sp.getRange('A' + SPEND.REVIEW_LINE).getFormula();
    if (awaiting.indexOf('Needs Review') >= 0) pass('Spending tab banner counts the rows waiting for review on Import Staging'); else fail('Spending tab review banner missing (row ' + SPEND.REVIEW_LINE + ')');
    const flexLabel = sp.getRange('A' + SPEND.FLEX_BAR).getDisplayValue();
    const expLabel = Utilities.formatDate(today, Session.getScriptTimeZone(), 'MMMM yyyy');
    if (flexLabel.indexOf(expLabel) < 0) fail('Current Flexible Spending label "' + flexLabel + '" does not name the current month'); else pass('Current Flexible Spending follows today\'s month (' + expLabel + ')');
  }
  const fsAcct = ss.getSheetByName(SHEETS.FINSUM);
  if (fsAcct) {
    // the accounts block: each line is the sum of the Accounts rows whose institution contains one of its names
    const accRows = readTable_(tdef_('ACCOUNTS'));
    const lineSum = (line, type) => {
      const names = (line.patterns || [line.institution]).map(x => String(x).toLowerCase());
      const rows = accRows.filter(a => a.accountType === type && a.includeNW === 'Yes' && names.some(n => String(a.institution || '').toLowerCase().indexOf(n) >= 0));
      return { connected: rows.some(a => a.connectionId), sum: rows.reduce((s, a) => s + Number(a.currentBalance || 0), 0) };
    };
    const acctProblems = [];
    const stagedAll = readTable_(tdef_('STAGING'));
    DASH_ACCOUNTS.cards.forEach((card, i) => {
      const exp = lineSum(card, 'Credit Card');
      const names = (card.patterns || [card.institution]).map(x => String(x).toLowerCase());
      const ids = accRows.filter(a => a.accountType === 'Credit Card' && a.includeNW === 'Yes' && names.some(n => String(a.institution || '').toLowerCase().indexOf(n) >= 0)).map(a => a.id);
      const pend = cardPending_(stagedAll, ids, today);
      const shown = fsAcct.getRange('F' + (FINSUM.ACCT_FIRST + i)).getValue();
      if (exp.connected && !near(shown, exp.sum + pend)) acctProblems.push(card.label + ' card shows ' + money(shown) + ' but its Accounts rows plus pending charges add up to ' + money(exp.sum + pend));
    });
    DASH_ACCOUNTS.main.filter(l => l.type === 'Checking').forEach(line => {
      const exp = lineSum(line, line.type);
      const shown = fsAcct.getRange('B' + (FINSUM.ACCT_FIRST + DASH_ACCOUNTS.main.indexOf(line))).getValue();
      if (exp.connected && !near(shown, exp.sum)) acctProblems.push(line.label + ' shows ' + money(shown) + ' but its Accounts rows add up to ' + money(exp.sum));
    });
    const savLine = DASH_ACCOUNTS.main.filter(l => l.type === 'Savings')[0];
    if (savLine) {
      const exp = lineSum(savLine, 'Savings');
      const shown = fsAcct.getRange('B' + (FINSUM.ACCT_FIRST + DASH_ACCOUNTS.main.indexOf(savLine))).getValue();
      if (exp.connected && !near(shown, exp.sum)) acctProblems.push(savLine.label + ' shows ' + money(shown) + ' but the savings Accounts rows add up to ' + money(exp.sum));
    }
    const stale = stagedAll.filter(r => r.pending === true && r.status !== 'Superseded' && r.status !== 'Removed' && r.date instanceof Date && r.date.getTime() < cardPendingCutoff_(today));
    if (stale.length) info('Import Staging: ' + stale.length + ' pending row(s) older than ' + CARD_PENDING_DAYS + ' days never posted (' + stale.slice(0, 5).map(r => r.importId).join(', ') + '); they are left out of what cards owe');
    if (acctProblems.length) fail('Financial Summary accounts block: ' + acctProblems.join('; ')); else pass('Financial Summary accounts block: each card (with its pending charges), checking and savings match their Accounts rows');
  }

  /* 12. financial summary */
  const fs = ss.getSheetByName(SHEETS.FINSUM);
  if (!fs) fail('Financial Summary missing');
  else {
    const nMonths = Number(fs.getRange(FINSUM.MONTHS_CELL).getValue()) || 3;
    const cur = monthStart_(today);
    // the averages' window: full months only (summaryWindow_), against the helper cells and the per-person averages
    const win = summaryWindow_(inc, tx, today, nMonths);
    const inP = (r) => r.month instanceof Date && r.month >= win.start && r.month <= win.end;
    const wShown = { end: fs.getRange('B' + FINSUM.WINDOW_ROW).getValue(), start: fs.getRange('C' + FINSUM.WINDOW_ROW).getValue(), months: fs.getRange('D' + FINSUM.WINDOW_ROW).getValue() };
    const sameMonth = (a, b) => a instanceof Date && b instanceof Date && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
    const winProblems = [];
    if (!sameMonth(wShown.start, win.start) || !sameMonth(wShown.end, win.end) || Number(wShown.months) !== win.months) winProblems.push('window shown ' + mk(wShown.start) + ' to ' + mk(wShown.end) + ' (' + wShown.months + ') ≠ ' + mk(win.start) + ' to ' + mk(win.end) + ' (' + win.months + ')');
    // income by person is the typical month from Expected Income (the owner, 2026-11-30), not the window's average
    const expRows = readTable_(tdef_('EXPECT')).filter(x => x.active === true);
    [['Ben', FINSUM.INCOME_BEN], ['Valerie', FINSUM.INCOME_VAL]].forEach(p => {
      const exp = expRows.filter(x => x.person === p[0]).reduce((s, x) => s + (typeof x.monthlyTakeHome === 'number' ? x.monthlyTakeHome : 0), 0);
      const got = fs.getRange('C' + p[1]).getValue();
      if (!near(got, exp, 0.02)) winProblems.push(p[0] + ' typical take-home ' + money(got) + ' ≠ ' + money(exp) + ' (Expected Income)');
    });
    const hhTake = fs.getRange('C' + FINSUM.INCOME_HH).getValue(), cardTake = fs.getRange('A' + FINSUM.CARD_VALUE).getValue();
    if (!near(hhTake, cardTake, 0.02)) winProblems.push('household take-home ' + money(hhTake) + ' ≠ Coming In ' + money(cardTake) + ' (an active Expected Income row with no Person?)');
    if (winProblems.length) fail('Financial Summary averages: ' + winProblems.join('; '));
    else pass('Financial Summary averages cover ' + (win.provisional ? 'this month so far (no full month on record yet)' : win.months + ' full month(s), ' + mk(win.start) + ' to ' + mk(win.end)) + '; income by person matches Expected Income');
    // the four cards: coming in, fixed costs, flexible (average), likely left over
    const V = FINSUM.CARD_VALUE;
    const shown = { take: fs.getRange('A' + V).getValue(), fixed: fs.getRange('C' + V).getValue(), flex: fs.getRange('E' + V).getValue(), left: fs.getRange('G' + V).getValue() };
    const expTake = readTable_(tdef_('EXPECT')).reduce((s, x) => s + (typeof x.monthlyTakeHome === 'number' ? x.monthlyTakeHome : 0), 0);
    const recurRows = readTable_(tdef_('RECUR')).filter(r => r.active === true && typeof r.monthlyEq === 'number');
    const bills = recurRows.filter(r => r.group !== 'Loans').reduce((s, r) => s + r.monthlyEq, 0);
    const loans = recurRows.filter(r => r.group === 'Loans').reduce((s, r) => s + r.monthlyEq, 0);
    const debtRows = readTable_(tdef_('DEBTS'));
    const extraAll = ss.getRangeByName('SETTING_DEBT_EXTRA_ALL');
    const debtPay = Math.max(debtRows.reduce((s, d) => s + Number(d.minPayment || 0), 0), loans) + debtRows.reduce((s, d) => s + Number(d.plannedExtra || 0), 0) + (extraAll ? Number(extraAll.getValue()) || 0 : 0);
    const utilAvg = ss.getSheetByName(SHEETS.UTIL) ? utilitiesFixed_(readTable_(tdef_('UTIL')), today).amount : 0; // same month last year, else the 12-month average; a utility billed every few months, its year of bills spread by month
    const flexT = typicalFlexible_(tx, today, waitTx, win.firstFull);
    const fsProblems = [];
    const plannedSave = readTable_(tdef_('FUNDS')).reduce((s, f) => s + (typeof f.plannedMonthly === 'number' ? f.plannedMonthly : 0), 0);
    if (!near(shown.take, expTake)) fsProblems.push('coming in ' + money(shown.take) + ' ≠ ' + money(expTake) + ' from Expected Income');
    if (!near(shown.fixed, bills + debtPay + utilAvg + plannedSave, 0.02)) fsProblems.push('fixed costs ' + money(shown.fixed) + ' ≠ ' + money(bills + debtPay + utilAvg + plannedSave) + ' (bills ' + money(bills) + ', debt payments ' + money(debtPay) + ', utilities ' + money(utilAvg) + ', planned savings ' + money(plannedSave) + ')');
    if (!near(shown.flex, flexT.average, 0.02)) fsProblems.push('flexible ' + money(shown.flex) + ' ≠ ' + money(flexT.average) + ' recomputed from Transactions (' + (flexT.months ? flexT.months + ' month(s)' : 'this month so far') + ')');
    if (!near(shown.left, Number(shown.take || 0) - Number(shown.fixed || 0) - Number(shown.flex || 0), 0.02)) fsProblems.push('left over ' + money(shown.left) + ' is not coming in − fixed (with planned savings) − flexible');
    if (fsProblems.length) fail('Financial Summary cards: ' + fsProblems.join('; ')); else pass('Financial Summary cards: coming in ' + money(shown.take) + ' − fixed (incl. planned savings ' + money(plannedSave) + ') ' + money(shown.fixed) + ' − flexible ' + money(shown.flex) + ' = left over ' + money(shown.left) + ', each matching its tables');
    // payroll deductions: each job's latest real pay stub, per paycheck
    const jobs = readTable_(tdef_('EXPECT')).filter(x => x.active === true && x.id)
      .sort((a, b) => String(a.person).localeCompare(String(b.person)) || Number(b.typicalGross || 0) - Number(a.typicalGross || 0)).slice(0, 3);
    const payProblems = [];
    jobs.forEach((x, k) => {
      const c = ['B', 'E', 'H'][k];
      const stubs = inc.filter(i => i.person === x.person && i.employer === x.employer && i.payDate instanceof Date && !isDepositIncomeRow_(i)).sort((a, b) => b.payDate - a.payDate);
      const latest = stubs.length ? stubs.filter(i => i.payDate.getTime() === stubs[0].payDate.getTime()) : [];
      const fed = fs.getRange(c + FINSUM.PAYROLL_FIRST).getValue(), tot = fs.getRange(c + FINSUM.PAYROLL_TOTAL).getValue();
      if (!latest.length) { if (fed !== '' || tot !== '') payProblems.push(x.employer + ' shows deductions but has no pay stub'); return; }
      const expFed = latest.reduce((s, i) => s + Number(i.fedTax || 0), 0), expTot = latest.reduce((s, i) => s + Number(i.totalDed || 0), 0);
      if (!near(fed, expFed)) payProblems.push(x.employer + ' federal tax ' + money(fed) + ' ≠ stub ' + money(expFed));
      if (!near(tot, expTot)) payProblems.push(x.employer + ' total ' + money(tot) + ' ≠ stub ' + money(expTot));
    });
    if (payProblems.length) fail('Payroll Deductions (per paycheck): ' + payProblems.join('; ')); else pass('Payroll Deductions: each job shows its latest pay stub per paycheck (' + jobs.map(x => x.employer).join(', ') + ')');
    const credit = readTable_(tdef_('CREDIT')).filter(c => c.scoreDate instanceof Date && c.score !== '');
    [['Ben', FINSUM.CREDIT_BEN], ['Valerie', FINSUM.CREDIT_VAL]].forEach(p => {
      const rows = credit.filter(c => c.person === p[0]).sort((a, b) => b.scoreDate - a.scoreDate);
      const shown = fs.getRange('B' + p[1]).getValue();
      if (!rows.length) { if (shown === '') pass('Credit score ' + p[0] + ': no entries yet, Financial Summary shows blank'); else fail('Credit score ' + p[0] + ': Financial Summary shows ' + shown + ' but no entries exist'); }
      else if (Number(shown) === Number(rows[0].score)) pass('Credit score ' + p[0] + ': Financial Summary shows latest (' + rows[0].score + ' on ' + mk(rows[0].scoreDate) + ')');
      else fail('Credit score ' + p[0] + ': Financial Summary shows ' + shown + ' but latest is ' + rows[0].score);
    });
  }

  return { checks, failures, lines };
}

/**
 * The typical month the Spending tab should show, recomputed in plain JavaScript. Pure.
 *   txRows   Transactions rows ({ date, amount, type, isDeleted })
 *   selected the Selected Month (a Date)
 *   compare  the Compare with choice (one of SPEND.COMPARE)
 * Returns { months, total, label }: how many months of the window have spending, the average
 * spending (expenses − refunds) of those months, and the window as text.
 */
function typicalMonth_(txRows, selected, compare) {
  if (!(selected instanceof Date)) return { months: 0, total: 0, label: '' };
  const first = new Date(selected.getFullYear(), selected.getMonth(), 1);
  const n = compare === SPEND.COMPARE[1] ? 6 : compare === SPEND.COMPARE[2] ? 12 : 3;
  const ws = compare === SPEND.COMPARE[3] ? addMonths_(first, -13) : addMonths_(first, -n);
  const we = compare === SPEND.COMPARE[3] ? addMonths_(first, -11) : addMonths_(first, -1);
  const key = (d) => d.getFullYear() * 12 + d.getMonth();
  const seen = {};
  let sum = 0;
  (txRows || []).forEach(t => {
    if (t.isDeleted === true || !(t.date instanceof Date) || (t.type !== 'Expense' && t.type !== 'Refund')) return;
    const k = key(t.date);
    if (k < key(ws) || k > key(we)) return;
    if (!t._waiting) seen[k] = true; // a charge still waiting on Import Staging adds to the total but never makes a month count
    sum += (t.type === 'Expense' ? 1 : -1) * Number(t.amount || 0);
  });
  const months = Object.keys(seen).length;
  const fmt = (d) => Utilities.formatDate(d, 'America/Detroit', 'MMM yyyy');
  return { months, total: months ? Math.round(sum / months * 100) / 100 : 0, label: fmt(ws) + ' – ' + fmt(we) };
}
