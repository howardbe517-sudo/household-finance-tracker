/**
 * Household Finance Tracker — Upgrade.gs
 * upgradeWorkbook(): brings a live workbook up to the current schema WITHOUT
 * touching entered rows. Adds missing tabs, missing columns (appended after
 * the existing ones, exactly where Config.gs puts them), missing dropdown
 * lists, refreshes formulas/validations/conditional formatting and the
 * documentation tabs. Safe to run more than once. Never deletes.
 *
 * A header that exists but differs from the schema stops the upgrade before
 * anything is written, with a message naming the column.
 */

function upgradeWorkbook() {
  const ui = ui_();
  if (ui) {
    const a = ui.alert('Upgrade workbook', 'This adds any new tabs, columns and lists the current script expects, and refreshes formulas, dropdowns and the documentation tabs. Entered rows are not changed. Continue?', ui.ButtonSet.YES_NO);
    if (a !== ui.Button.YES) return;
  }
  const report = upgradeWorkbook_();
  alert_('Upgrade complete', report.join('\n'));
  return report;
}

function upgradeWorkbook_() {
  // One upgrade at a time: a second copy started while the first is still
  // running would try to create tabs the first one has just made.
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(3000)) throw new Error('An upgrade is already running. Wait for the "Running script" banner to disappear, then run Upgrade workbook once.');
  try {
    return upgradeWorkbookLocked_();
  } finally {
    lock.releaseLock();
  }
}

function upgradeWorkbookLocked_() {
  const ss = ss_();
  const report = [];
  // 1. dry pass: every existing header must match the schema
  const conflicts = [];
  BUILD_ORDER.forEach(key => {
    const def = tdef_(key);
    const sh = ss.getSheetByName(def.sheet);
    if (!sh) return;
    const width = Math.min(def.columns.length, sh.getMaxColumns());
    const hdr = sh.getRange(def.headerRow, 1, 1, width).getValues()[0];
    if (def.sharesSheet && hdr[0] === '') return; // not built yet: its rows are checked by todoOverflowConflict_
    def.columns.forEach((c, i) => {
      if (i >= width) return;
      if (hdr[i] !== '' && hdr[i] !== c.h && hdr[i] !== c.renamedFrom) conflicts.push(def.sheet + ' column ' + colLetter_(i + 1) + ': expected "' + c.h + '", found "' + hdr[i] + '"');
    });
  });
  const todoOverflow = todoOverflowConflict_(ss);
  if (todoOverflow) conflicts.push(todoOverflow);
  if (conflicts.length) throw new Error('Upgrade stopped before changing anything. These headers differ from the schema:\n' + conflicts.join('\n') + '\nRestore the header text (or tell me which change was intended) and run the upgrade again.');

  // 2. reference lists first (dropdowns depend on them)
  report.push(...withRetry_('reference lists', () => upgradeLists_()));
  report.push(...withRetry_('Categories', () => ensureCategories_()));
  SpreadsheetApp.flush();

  // 3. tables, one at a time, letting the Sheet recalculate between them
  BUILD_ORDER.forEach(key => {
    toast_('Upgrading ' + tdef_(key).sheet + '…', 'Upgrade workbook');
    withRetry_(tdef_(key).sheet, () => upgradeTable_(key, report));
    SpreadsheetApp.flush();
  });

  // 4. documentation + dashboard tabs (rebuilt; settings and inputs preserved)
  const settings = readSettings_();
  withRetry_('App Setup', () => { buildAppSetup_(settings.samplePresent); restoreSettings_(settings); });
  const goals = readGoals_(); // wherever they are now: the Goals tab, or the Dashboard panel of an older build
  const dash = readDashboardInputs_(); // Selected Month and checklist ticks, wherever they are now: the Spending tab, or the Dashboard tab of an older build
  const compare = (ss.getRangeByName('SPEND_COMPARE') || { getValue: () => '' }).getValue();
  withRetry_('Debts pause labels', () => refreshDebtPauseFormats_());
  const exp = withRetry_('Expected Income rows', () => ensureExpectedIncome_());
  const fnd = withRetry_('Savings & Reserves rows', () => ensureFunds_());
  if (fnd && fnd.created) report.push('Savings & Reserves: ' + fnd.created + ' fund row(s) created from savings, investment, retirement and HSA accounts');
  if (exp && exp.created) report.push('Expected Income: ' + exp.created + ' row(s) created from the paychecks on Income');
  if (exp && exp.skipped && exp.skipped.length) report.push('Expected Income: one-off pay not counted as a regular paycheck: ' + exp.skipped.map(x => x.person + ' · ' + x.employer + ' (' + x.incomeType + ')').join('; ') + '. If one of these is regular, add its row on Expected Income by hand.');
  const fsMonths = (ss.getRangeByName('FINSUM_MONTHS') || { getValue: () => '' }).getValue();
  withRetry_('Financial Summary', () => { buildFinancialSummary_(); if (Number(fsMonths) >= 1) ss.getRangeByName('FINSUM_MONTHS').setValue(Number(fsMonths)); });
  if (!ss.getSheetByName(SHEETS.HOUSE)) report.push('Added tab: ' + SHEETS.HOUSE);
  withRetry_('House Plan', () => buildHousePlan_()); // the inputs are kept by buildHousePlan_ itself
  withRetry_('Goals', () => { buildGoals_(); restoreGoals_(goals); });
  if (!ss.getSheetByName(SHEETS.PASTE)) { withRetry_('Paste Import', () => buildPasteImport_()); report.push('Added tab: ' + SHEETS.PASTE); }
  if (!ss.getSheetByName(SHEETS.SPEND)) report.push('Added tab: ' + SHEETS.SPEND);
  withRetry_('Spending', () => { buildSpending_(); restoreDashboardInputs_(dash); if (SPEND.COMPARE.indexOf(compare) >= 0) ss.getRangeByName('SPEND_COMPARE').setValue(compare); refreshSpendingNotes_(); });
  // the Dashboard tab of an older build: its month view is now the top of Spending and its accounts block the top of Financial Summary
  if (withRetry_('Dashboard tab', () => retireDashboard_())) report.push('Dashboard tab retired (emptied and hidden): this month is now the top of the Spending tab, account balances the top of the Financial Summary. The Selected Month and checklist ticks were carried over.');
  const utilShow = (ss.getRangeByName('UTIL_SHOW') || { getValue: () => '' }).getValue();
  if (!ss.getSheetByName(SHEETS.UTILITIES)) report.push('Added tab: ' + SHEETS.UTILITIES);
  withRetry_('Utilities', () => { buildUtilities_(); if (utilShow) ss.getRangeByName('UTIL_SHOW').setValue(utilShow); });
  const grocMonth = (ss.getRangeByName('GROC_MONTH') || { getValue: () => '' }).getValue();
  if (!ss.getSheetByName(SHEETS.GROCERY)) report.push('Added tab: ' + SHEETS.GROCERY);
  withRetry_('Groceries', () => { buildGroceries_(); if (grocMonth instanceof Date) ss.getRangeByName('GROC_MONTH').setValue(grocMonth); });
  if (!ss.getSheetByName(SHEETS.GROCHARTS)) report.push('Added tab: ' + SHEETS.GROCHARTS);
  withRetry_('Grocery Charts', () => buildGroceryCharts_());
  const rcp = withRetry_('Receipts', () => matchReceipts_());
  if (rcp && describeReceipts_(rcp)) report.push('Receipts: ' + describeReceipts_(rcp));
  const groc = withRetry_('Grocery receipts', () => refreshGroceries_());
  if (groc && describeGroceries_(groc)) report.push('Groceries: ' + describeGroceries_(groc));
  const ub = withRetry_('Utility Bills', () => linkUtilityPayments_());
  if (ub && (ub.linked || ub.created)) report.push('Utility Bills: ' + ub.created + ' bill(s) filed from utility payments, ' + ub.linked + ' matched to a bill already there');
  const dep = withRetry_('Income from deposits', () => ensureIncomeFromDeposits_());
  if (dep && describeIncomeFromDeposits_(dep)) report.push('Income: ' + describeIncomeFromDeposits_(dep));
  const pay = withRetry_('Payroll deposits', () => creditPayrollDeposits_());
  if (pay && pay.details.length) report.push('Payroll deposits: ' + pay.details.join('; '));
  const fc = withRetry_('Fund contributions', () => creditFundContributions_());
  if (fc && fc.details.length) report.push('Savings added to hand-typed balances: ' + fc.details.join('; '));
  const auto = withRetry_('Bills recorded automatically', () => recordRecurringBills_());
  if (auto && describeRecurringAuto_(auto)) { report.push('Recurring bills: ' + describeRecurringAuto_(auto)); refreshSpendingNotes_(); }
  withRetry_('Reminders', () => buildReminders_());
  withRetry_('Start Here', () => buildStartHere_(settings.samplePresent));
  withRetry_('Sources', () => buildSources_());
  report.push('Refreshed App Setup, Financial Summary, House Plan, Spending, Utilities, Groceries, Grocery Charts, Start Here and Sources (settings and inputs kept).');

  // 5. tab order
  // a hidden tab is shown while it is moved into place; the background tabs are hidden again right after (unless Show all tabs is on)
  // only a tab out of place is moved (2026-11-30: moving all 39 every time pushed the upgrade past Apps Script's 6-minute limit)
  TAB_ORDER.forEach((name, i) => { const sh = ss.getSheetByName(name); if (sh && sh.getIndex() !== i + 1) { if (sh.isSheetHidden()) sh.showSheet(); ss.setActiveSheet(sh); ss.moveActiveSheet(i + 1); } });
  ss.setActiveSheet(ss.getSheetByName(SHEETS.SPEND));
  const hid = applyTabVisibility_();
  if (hid) report.push(hid + ' background tabs are hidden (raw tables, calculated tables, setup). Nothing is removed: Finance Tracker → Show all tabs brings them back.');
  SpreadsheetApp.flush();
  report.unshift('Schema ' + HFT.SCHEMA_VERSION + ' · script ' + HFT.BUILD_VERSION);
  return report;
}

/** Run fn; if the Spreadsheet service times out, wait and try again (up to 3 attempts). */
function withRetry_(label, fn) {
  let lastErr;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try { return fn(); } catch (e) {
      lastErr = e;
      const msg = String(e && e.message || e);
      if (!/timed out|Service error|Internal error|Too many simultaneous/i.test(msg)) throw e;
      Logger.log('Retrying ' + label + ' after: ' + msg);
      SpreadsheetApp.flush();
      Utilities.sleep(2000 * attempt);
    }
  }
  throw new Error(label + ' kept timing out (' + String(lastErr && lastErr.message || lastErr) + '). Reload the Sheet, wait a minute, and run Upgrade workbook again; it continues where it stopped.');
}

/** Upgrade one table in place (idempotent). */
function upgradeTable_(key, report) {
  const ss = ss_();
  {
    const def = tdef_(key);
    let sh = ss.getSheetByName(def.sheet);
    // A table that shares a tab (the strategies and the Savings Journal under the To-Do checklist) and is not there yet: built on its own rows.
    if (sh && def.sharesSheet && sh.getRange(def.headerRow, 1).getValue() === '') {
      buildTableSheet_(def);
      if (key === 'SAVEJ') buildSavingsSection_(sh);
      applyTableFormats_(sh, def);
      report.push('Added to ' + def.sheet + ': ' + def.title);
      return;
    }
    // A sheet created empty by a dropdown reference (idsRange_) counts as new.
    if (sh && sh.getRange(def.headerRow, 1).getValue() === '' && sh.getLastRow() === 0) { sh = null; }
    if (!sh) {
      sh = buildTableSheet_(def); // getOrCreateSheet_ reuses an existing tab of that name; it never duplicates
      if (key === 'TODO') buildTodoTop_(sh, def);
      if (key === 'SAVEJ') buildSavingsSection_(sh);
      if (key === 'MEDBILLS') buildMedicalTop_(sh, def);
      applyTableFormats_(sh, def);
      report.push('Added tab: ' + def.sheet);
      return;
    }
    syncLastRow_(def);
    const needCols = def.columns.length;
    if (sh.getMaxColumns() < needCols) sh.insertColumnsAfter(sh.getMaxColumns(), needCols - sh.getMaxColumns());
    const hdr = sh.getRange(def.headerRow, 1, 1, needCols).getValues()[0];
    const addedCols = [];
    def.columns.forEach((c, i) => {
      if (hdr[i] === c.h) return;
      const col = i + 1;
      const renamed = hdr[i] !== '' && hdr[i] === c.renamedFrom;
      sh.getRange(def.headerRow, col).setValue(c.h);
      if (c.w) sh.setColumnWidth(col, c.w);
      addedCols.push(renamed ? c.h + ' (renamed from "' + c.renamedFrom + '")' : c.h);
    });
    styleHeader_(sh.getRange(def.headerRow, 1, 1, needCols));
    // Full rules only for new columns; existing columns get a formula rewrite only when the template changed.
    const changedFormulas = upgradeColumnRules_(def, sh, hdr);
    if (changedFormulas.length) report.push(def.sheet + ': updated formula(s) ' + changedFormulas.join(', '));
    setNamedRange_('TBL_' + def.key, sh.getRange(def.headerRow, 1, def.lastRow - def.headerRow + 1, needCols));
    applyTableFormats_(sh, def);
    if (addedCols.length) report.push(def.sheet + ': added column(s) ' + addedCols.join(', '));
    // Presentation strips hold no entered data, so they are simply redrawn to the current design.
    if (key === 'DEBTS') buildDebtsTop_(sh, def);
    if (key === 'MEDBILLS') buildMedicalTop_(sh, def);
    if (key === 'RECUR') buildRecurringTop_(sh, def);
    if (key === 'NW') buildNetWorthHelper_(sh, def);
    if (key === 'FUNDS') buildFundsGuide_(sh, def);
    if (key === 'TODO') buildTodoTop_(sh, def);
    if (key === 'SAVEJ') buildSavingsSection_(sh);
  }
}

/**
 * Upgrade to 3.27: the checklist becomes 15 rows (5–19) so the strategies and the Savings Journal can sit below it. If a to-do
 * was typed below row 19, the upgrade stops before changing anything and says which rows to move up. '' when all is well.
 */
function todoOverflowConflict_(ss) {
  const def = tdef_('TODO'), strat = tdef_('STRAT');
  const sh = ss.getSheetByName(def.sheet);
  if (!sh || sh.getRange(strat.headerRow, 1).getValue() !== '') return '';
  const last = sh.getLastRow();
  if (last <= def.lastRow) return '';
  const vals = sh.getRange(def.lastRow + 1, 1, last - def.lastRow, def.columns.length).getValues();
  const rows = [];
  vals.forEach((row, i) => { if (row.some(v => v !== '' && v !== false && v !== null)) rows.push(def.lastRow + 1 + i); });
  if (!rows.length) return '';
  return def.sheet + ': the checklist now has 15 rows (' + def.firstRow + ' to ' + def.lastRow + '), and row(s) ' + rows.slice(0, 8).join(', ') + (rows.length > 8 ? '…' : '')
    + ' below it have entries. Drag those to-dos up into empty rows between ' + def.firstRow + ' and ' + def.lastRow + ' (or delete finished ones)';
}

/**
 * Apply formats, validations and formulas only where needed:
 *  - a column whose header was missing (new, or renamed) gets everything for every row;
 *  - an existing calculated column is rewritten only if its first-row formula differs from the template;
 *  - an existing input column is left alone (one validation check, no rewrite).
 * Keeps the upgrade well inside the 6-minute limit on a full workbook.
 */
function upgradeColumnRules_(def, sh, hdrBefore) {
  const n = def.lastRow - def.firstRow + 1;
  const changed = [];
  def.columns.forEach((c, i) => {
    const col = i + 1;
    const isNew = hdrBefore[i] !== c.h;
    const rng = sh.getRange(def.firstRow, col, n, 1);
    if (isNew) {
      if (c.fmt) setFormat_(rng, c.fmt);
      if (c.v) { const dv = buildValidation_(c.v); if (dv) rng.setDataValidation(dv); }
      if (c.f) {
        const formulas = [];
        for (let r = def.firstRow; r <= def.lastRow; r++) formulas.push([resolveFormula_(c.f, def, r)]);
        rng.setFormulas(formulas);
        rng.setBackground('#FAFBFC');
      }
      if (c.arrayFormula) { sh.getRange(def.firstRow, col).setFormula(resolveFormula_(c.arrayFormula, def, def.firstRow)); rng.setBackground('#FAFBFC'); }
      rng.setFontColor(COLORS.TEXT).setFontSize(10).setVerticalAlignment('middle');
      return;
    }
    if (c.f) {
      const want = resolveFormula_(c.f, def, def.firstRow);
      if (!sameFormula_(sh.getRange(def.firstRow, col).getFormula(), want)) {
        const formulas = [];
        for (let r = def.firstRow; r <= def.lastRow; r++) formulas.push([resolveFormula_(c.f, def, r)]);
        rng.setFormulas(formulas);
        changed.push(c.h);
      }
    } else if (c.arrayFormula) {
      const want = resolveFormula_(c.arrayFormula, def, def.firstRow);
      if (!sameFormula_(sh.getRange(def.firstRow, col).getFormula(), want)) { sh.getRange(def.firstRow, col).setFormula(want); changed.push(c.h); }
    } else if (c.v && !sh.getRange(def.firstRow, col).getDataValidation()) {
      const dv = buildValidation_(c.v); if (dv) rng.setDataValidation(dv);
    }
  });
  return changed;
}

/**
 * Google rewrites a stored formula slightly: quotes around one-word tab names are dropped
 * ('Income'!$C$5 becomes Income!$C$5). Compare formulas with that normalized away so an
 * unchanged formula is not rewritten on every upgrade.
 */
function normalizeFormula_(f) {
  return String(f || '').replace(/'([A-Za-z0-9_]+)'!/g, '$1!').replace(/\s+/g, ' ').trim();
}
function sameFormula_(a, b) { return normalizeFormula_(a) === normalizeFormula_(b); }

/** Add any dropdown list that has no named range yet (new lists go after the existing ones). */
function upgradeLists_() {
  const ss = ss_();
  const def = tdef_('CATS');
  const sh = ss.getSheetByName(def.sheet);
  const report = [];
  if (!sh) return report;
  const listSpan = LIST_LAST_ROW - LIST_FIRST_ROW + 1;
  const nextFreeCol = () => {
    let col = LIST_FIRST_COL;
    while (col <= sh.getMaxColumns() && sh.getRange(4, col).getValue() !== '') col++;
    if (col > sh.getMaxColumns()) sh.insertColumnsAfter(sh.getMaxColumns(), col - sh.getMaxColumns() + 2);
    return col;
  };
  LISTS.forEach(list => {
    const existing = ss.getRangeByName('LIST_' + list.key);
    if (existing) {
      // values taken out of the schema: drop them from the live list unless a row still uses one
      const retired = (typeof RETIRED_LIST_VALUES !== 'undefined' && RETIRED_LIST_VALUES[list.key]) || null;
      if (retired) {
        const have = existing.getValues().map(r => r[0]).filter(v => v !== '');
        const used = {};
        try { readTable_(tdef_(retired.usedBy[0])).forEach(row => { used[row[retired.usedBy[1]]] = true; }); } catch (e) { /* table missing: nothing uses it */ }
        const drop = retired.values.filter(v => have.indexOf(v) >= 0 && !used[v]);
        const kept = retired.values.filter(v => have.indexOf(v) >= 0 && used[v]);
        if (drop.length) {
          const left = have.filter(v => drop.indexOf(v) < 0);
          // the list column holds only these dropdown values (no entered data): rewrite it, blanks at the end
          existing.setValues(existing.getValues().map((r, i) => [i < left.length ? left[i] : '']));
          report.push('List ' + list.header + ': removed ' + drop.join(', '));
        }
        if (kept.length) report.push('List ' + list.header + ': kept ' + kept.join(', ') + ' because a row still uses it');
      }
      // append any new values the schema added to an existing list
      const current = existing.getValues().map(r => r[0]).filter(v => v !== '');
      const missing = list.values.filter(v => current.indexOf(v) < 0);
      if (missing.length && current.length + missing.length <= listSpan) {
        existing.getSheet().getRange(existing.getRow() + current.length, existing.getColumn(), missing.length, 1).setValues(missing.map(v => [v]));
        report.push('List ' + list.header + ': added ' + missing.join(', '));
      }
      return;
    }
    const col = nextFreeCol();
    sh.getRange(4, col).setValue(list.header).setBackground(COLORS.TEAL).setFontColor(COLORS.WHITE).setFontWeight('bold').setWrap(true);
    sh.getRange(LIST_FIRST_ROW, col, list.values.length, 1).setValues(list.values.map(v => [v]));
    sh.setColumnWidth(col, 150);
    setNamedRange_('LIST_' + list.key, sh.getRange(LIST_FIRST_ROW, col, listSpan, 1));
    report.push('Added list: ' + list.header);
  });
  DERIVED_LISTS.forEach(list => {
    const existing = ss.getRangeByName('LIST_' + list.key);
    if (existing) {
      // the formula itself may change between versions (e.g. to honour Active?); rewrite it in place
      const cell = existing.getSheet().getRange(existing.getRow(), existing.getColumn());
      if (!sameFormula_(cell.getFormula(), list.formula)) { cell.setFormula(list.formula); report.push('List ' + list.header + ': formula updated'); }
      return;
    }
    const col = nextFreeCol();
    sh.getRange(4, col).setValue(list.header).setBackground(COLORS.NAVY).setFontColor(COLORS.WHITE).setFontWeight('bold').setWrap(true);
    sh.getRange(LIST_FIRST_ROW, col).setFormula(list.formula);
    sh.setColumnWidth(col, 170);
    setNamedRange_('LIST_' + list.key, sh.getRange(LIST_FIRST_ROW, col, listSpan, 1));
    report.push('Added list: ' + list.header);
  });
  return report;
}

function readSettings_() {
  const ss = ss_();
  const get = (name, dflt) => { const r = ss.getRangeByName(name); return r ? r.getValue() : dflt; };
  return {
    changeLog: get('SETTING_CHANGE_LOG', true),
    samplePresent: get('SETTING_SAMPLE_PRESENT', false) === true,
    autoPairs: get('SETTING_AUTO_PAIRS', true),
    pslfMonths: monthsSetting_(get('SETTING_PSLF_REMINDER_MONTHS', 12)),
    creditMonths: monthsSetting_(get('SETTING_CREDIT_REMINDER_MONTHS', 3)),
    stubMonths: monthsSetting_(get('SETTING_PAYSTUB_REMINDER_MONTHS', 6)),
    balanceMonths: monthsSetting_(get('SETTING_BALANCE_REMINDER_MONTHS', 6)),
    accountsNote: get('SETTING_ACCOUNTS_NOTE', ''),
    reminderEmail: get('SETTING_REMINDER_EMAIL', true),
    household: get('SETTING_HOUSEHOLD', ''),
    debtExtraAll: get('SETTING_DEBT_EXTRA_ALL', 0),
    debtExtraMethod: get('SETTING_DEBT_EXTRA_METHOD', 'Avalanche'),
    qaRun: get('QA_LAST_RUN', ''),
    qaResult: get('QA_LAST_RESULT', ''),
  };
}

/**
 * A number-of-months setting as a plain number. An older layout of App Setup could leave a date format on the
 * cell, so 12 came back as the date 1900-01-11; that date is turned back into its number. Pure.
 */
function monthsSetting_(v) {
  if (Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime())) return Math.round((v.getTime() - new Date(1899, 11, 30).getTime()) / 86400000);
  return v;
}

function restoreSettings_(s) {
  const ss = ss_();
  const set = (name, v) => { const r = ss.getRangeByName(name); if (r && v !== undefined && v !== '') r.setValue(v); };
  set('SETTING_CHANGE_LOG', s.changeLog);
  set('SETTING_SAMPLE_PRESENT', s.samplePresent);
  set('SETTING_AUTO_PAIRS', s.autoPairs);
  set('SETTING_PSLF_REMINDER_MONTHS', s.pslfMonths);
  set('SETTING_CREDIT_REMINDER_MONTHS', s.creditMonths);
  set('SETTING_PAYSTUB_REMINDER_MONTHS', s.stubMonths);
  set('SETTING_BALANCE_REMINDER_MONTHS', s.balanceMonths);
  set('SETTING_ACCOUNTS_NOTE', s.accountsNote);
  set('SETTING_REMINDER_EMAIL', s.reminderEmail);
  set('SETTING_HOUSEHOLD', s.household);
  set('SETTING_DEBT_EXTRA_ALL', s.debtExtraAll);
  set('SETTING_DEBT_EXTRA_METHOD', s.debtExtraMethod);
  set('QA_LAST_RUN', s.qaRun);
  set('QA_LAST_RESULT', s.qaResult);
}

function readDashboardInputs_() {
  // named ranges when a current layout built them (on Spending now, on the Dashboard before 2026-11-12);
  // otherwise the addresses of the oldest Dashboard layout
  const ss = ss_();
  const sh = ss.getSheetByName(SHEETS.DASH);
  const monthRange = ss.getRangeByName('DASH_SELECTED_MONTH') || (sh ? sh.getRange(DASH.LEGACY_SELECTED_MONTH) : null);
  const checksRange = ss.getRangeByName('DASH_CHECKLIST') || (sh ? sh.getRange('G' + DASH.LEGACY_FUNDS_FIRST + ':G' + (DASH.LEGACY_FUNDS_FIRST + DASH.CHECK_COUNT - 1)) : null);
  if (!monthRange && !checksRange) return null;
  return { month: monthRange ? monthRange.getValue() : '', checks: checksRange ? checksRange.getValues() : null };
}

/** The goal texts by their named ranges (GOAL_1…), from whichever tab holds them. */
function readGoals_() {
  const ss = ss_();
  const goals = [];
  for (let n = 1; n <= GOALS.COUNT; n++) { const r = ss.getRangeByName('GOAL_' + n); goals.push(r ? r.getValue() : ''); }
  return goals;
}

function restoreGoals_(goals) {
  const ss = ss_();
  (goals || []).forEach((g, i) => { if (g !== '' && g !== null && g !== undefined) { const r = ss.getRangeByName('GOAL_' + (i + 1)); if (r) r.setValue(g); } });
}

function restoreDashboardInputs_(d) {
  if (!d) return;
  const m = ss_().getRangeByName('DASH_SELECTED_MONTH');
  if (m && d.month instanceof Date) m.setValue(d.month);
  if (d.checks) { const r = ss_().getRangeByName('DASH_CHECKLIST'); if (r && r.getNumRows() === d.checks.length) r.setValues(d.checks.map(x => [x[0] === true])); }
}
