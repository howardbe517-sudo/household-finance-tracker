#!/usr/bin/env node
/**
 * Executes the Apps Script build end-to-end against the in-memory mock,
 * then checks structure and formula hygiene. Run: node scripts/test-build.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { makeGlobals, colLetter, parseA1 } = require('./mock-sheet');

const SRC_DIR = path.join(__dirname, '..', 'apps-script');
const files = fs.readdirSync(SRC_DIR).filter(f => f.endsWith('.gs')).sort();
const source = files.map(f => `// ---- ${f} ----\n` + fs.readFileSync(path.join(SRC_DIR, f), 'utf8')).join('\n\n');

const g = makeGlobals();
const ctx = vm.createContext(g);
vm.runInContext(source, ctx, { filename: 'bundle.gs' });
// The calendar's arithmetic lives in CalendarMath.html (it runs in the pop-up); load it as the page does.
vm.runInContext(fs.readFileSync(path.join(SRC_DIR, 'CalendarMath.html'), 'utf8').replace(/<\/?script>/g, ''), ctx, { filename: 'CalendarMath.html' });

let failures = 0;
const ok = (m) => console.log('  ok   ' + m);
const bad = (m) => { failures++; console.log('  FAIL ' + m); };

console.log('Running buildWorkbook({sample:true}) against the mock…');
const t0 = Date.now();
const result = vm.runInContext('buildWorkbook({ sample: true })', ctx);
console.log(`Build completed in ${Date.now() - t0} ms (mock). QA inside mock: ${result.qa.checks} checks (formula values are not evaluated here).`);

const ss = g.__ss;
const TABLES = vm.runInContext('TABLES', ctx);
const TAB_ORDER = vm.runInContext('TAB_ORDER', ctx);
const TAXONOMY_CATS = vm.runInContext('TAXONOMY.map(function(t){ return t[0]; }).filter(function(c, i, a){ return a.indexOf(c) === i; })', ctx);
const DASH = vm.runInContext('DASH', ctx);
const SPEND = vm.runInContext('SPEND', ctx);
const FINSUM = vm.runInContext('FINSUM', ctx);
const SHEETS = vm.runInContext('SHEETS', ctx);

/* 1. tabs */
const names = ss.getSheets().map(s => s.getName());
const BACKGROUND_TABS = vm.runInContext('BACKGROUND_TABS', ctx);
const hiddenNow = () => g.__ss.getSheets().filter(sh => sh.isSheetHidden()).map(sh => sh.getName()).sort().join('|');
if (names.length === 39 && JSON.stringify(names.filter(n => n !== 'Reminders' && n !== 'Goals')) === JSON.stringify(TAB_ORDER) && names.slice(37).sort().join('|') === 'Goals|Reminders' && g.__ss.getSheetByName('Reminders').isSheetHidden() && g.__ss.getSheetByName('Goals').isSheetHidden() && names.indexOf('Dashboard') < 0) ok('37 tabs in the owner\'s order (To-Do & Reminders first, then Start Here, Financial Summary, Spending, Utilities, Groceries, Grocery Charts; Goals & Progress after Debts, then House Plan; no Dashboard tab; Import Staging after Transactions; Bill Changes after Recurring Payments; Receipts after Grocery Item Names), plus the hidden Reminders and old Goals tabs at the end'); else bad('tab order/count: ' + names.join(' | '));

/* 2. schema expectations from the handoff (3.1 adds columns only at the end of a table) */
// fewer tabs: the background tabs are hidden after a build; the menu shows them all or hides them again, and the choice is kept
(function () {
  const want = BACKGROUND_TABS.concat(['Goals', 'Reminders']).sort().join('|');
  const after = hiddenNow();
  vm.runInContext('showAllTabs()', ctx);
  const shown = hiddenNow(), prop1 = g.__props.TABS_SHOW_ALL;
  vm.runInContext('applyTabVisibility_()', ctx);
  const still = hiddenNow();
  vm.runInContext('showEverydayTabs()', ctx);
  const again = hiddenNow();
  if (BACKGROUND_TABS.length === 16 && after === want && shown === 'Goals|Reminders' && prop1 === 'true' && still === 'Goals|Reminders' && again === want && g.__props.TABS_SHOW_ALL === 'false'
    && ['To-Do & Reminders', 'Financial Summary', 'Spending', 'Transactions', 'Import Staging', 'Recurring Payments', 'Accounts', 'Credit Scores', 'Quarterly Debt Review', 'Paste Import'].every(n => BACKGROUND_TABS.indexOf(n) < 0))
    ok('16 background tabs (raw, calculated and setup tables) are hidden after a build; Show all tabs brings them back and is remembered; Show everyday tabs only hides them again; the tabs the owner works in stay visible');
  else bad('tab visibility: ' + JSON.stringify([after, shown, prop1, still, again]));
})();
const expectCols = { TX: 32, INCOME: 19, CATS: 8, ACCOUNTS: 19, STAGING: 28, LOG: 10, BUDGET: 8, PLAN: 15, SUMMARY: 15, FUNDS: 16, RECUR: 20, RULES: 19, CONN: 13, DEBTS: 30, EXPECT: 19, FUNDS: 16 };
const handoffFirst = { ACCOUNTS: ['Account ID', 'Account Name', 'Institution', 'Account Type', 'Owner', 'Include in Net Worth?', 'Starting Balance', 'Current Balance', 'Last Updated', 'Notes'],
  STAGING: ['Import ID', 'Provider', 'External Transaction ID', 'Account ID', 'Date', 'Raw Description', 'Amount', 'Pending?', 'Suggested Category', 'Suggested Subcategory', 'Suggested Spending Type', 'Fingerprint', 'Reviewed?', 'Duplicate?', 'Imported Transaction ID', 'Notes'] };
Object.keys(handoffFirst).forEach(k => { const hs = TABLES[k].columns.map(c => c.h); handoffFirst[k].forEach((h, i) => { if (hs[i] !== h) bad(`${TABLES[k].sheet} column ${colLetter(i + 1)} should still be "${h}" (handoff order), got "${hs[i]}"`); }); });
ok('Accounts and Import Staging keep the handoff column order; new columns are appended');
Object.keys(expectCols).forEach(k => {
  const n = TABLES[k].columns.length;
  if (n === expectCols[k]) ok(`${TABLES[k].sheet}: ${n} columns`); else bad(`${TABLES[k].sheet}: expected ${expectCols[k]} columns, got ${n}`);
});
const txLast = colLetter(TABLES.TX.columns.length);
if (txLast === 'AF') ok('Transactions spans A:AF'); else bad('Transactions last column is ' + txLast);
const txHeaders = TABLES.TX.columns.map(c => c.h);
['Transaction ID', 'Date', 'Description', 'Amount ($)', 'Type', 'Category', 'Subcategory', 'Account ID', 'Person', 'Household/Personal', 'Fixed/Variable (Deprecated)', 'Need/Want', 'Fund ID', 'Debt ID', 'Recurring?', 'Status', 'Month', 'Notes', 'Created At', 'Updated At', 'Spending Type', 'Funding Source', 'Source Income ID', 'Is Deleted', 'Deleted At', 'Validation Flag', 'Created By', 'Updated By', 'Split Role', 'Parent Transaction ID', 'Split Difference ($)', 'Receipt Reference']
  .forEach((h, i) => { if (txHeaders[i] !== h) bad(`Transactions column ${colLetter(i + 1)} should be "${h}" but is "${txHeaders[i]}"`); });
ok('Transactions column order matches the handoff (A:AF)');

/* 3. headers written where the schema says */
Object.values(TABLES).forEach(def => {
  const sh = ss.getSheetByName(def.sheet);
  const hdr = sh.getRange(def.headerRow, 1, 1, def.columns.length).getValues()[0];
  const mism = def.columns.filter((c, i) => hdr[i] !== c.h);
  if (mism.length) bad(`${def.sheet}: header mismatch ${mism.map(c => c.h).join(', ')}`); else ok(`${def.sheet}: header row ${def.headerRow} written`);
  // formulas present on first and last data rows of formula columns
  def.columns.forEach((c, i) => {
    if (!c.f) return;
    const f1 = sh.getRange(def.firstRow, i + 1).getFormula();
    const fN = sh.getRange(def.lastRow, i + 1).getFormula();
    if (!f1 || !fN) bad(`${def.sheet}.${c.h}: formula missing at row ${!f1 ? def.firstRow : def.lastRow}`);
    if (/\[@|\{r\}|\[[A-Z]+\./.test(f1)) bad(`${def.sheet}.${c.h}: unresolved token in ${f1}`);
  });
  // validations
  def.columns.forEach((c, i) => { if (c.v && !sh.getRange(def.firstRow, i + 1).getDataValidation()) bad(`${def.sheet}.${c.h}: validation missing`); });
  // no merges inside the table
  const merged = sh.getRange(def.headerRow, 1, def.lastRow - def.headerRow + 1, def.columns.length).getMergedRanges();
  if (merged.length && !def.mergeAcross) bad(`${def.sheet}: merged cells inside raw table`);
});

/* 4. formula hygiene across the whole workbook */
const KNOWN_FUNCS = new Set(['IF', 'IFS', 'IFERROR', 'AND', 'OR', 'NOT', 'SUM', 'SUMIF', 'SUMIFS', 'COUNTIF', 'COUNTIFS', 'MAXIFS', 'MAX', 'MIN', 'N', 'ABS', 'ROUND', 'INDEX', 'MATCH', 'FILTER', 'SORT', 'UNIQUE', 'DATEDIF', 'ARRAY_CONSTRAIN', 'ARRAYFORMULA', 'SUMPRODUCT', 'DATE', 'YEAR', 'MONTH', 'DAY', 'TODAY', 'EOMONTH', 'EDATE', 'WEEKDAY', 'TEXT', 'LEFT', 'UPPER', 'LOWER', 'REGEXREPLACE', 'ISNUMBER', 'ISBLANK', 'ROW', 'LET', 'SWITCH', 'SPARKLINE', 'CEILING', 'TRIM', 'VLOOKUP', 'COUNTA', 'ROWS', 'TEXTJOIN', 'MAP', 'LAMBDA', 'MINIFS', 'CHAR', 'SUBSTITUTE', 'SEARCH', 'INT', 'HYPERLINK', 'REGEXMATCH', 'TRANSPOSE', 'PROPER', 'HSTACK', 'SEQUENCE', 'REPT', 'EXACT', 'PMT', 'ROUNDUP', 'NOW']);
const funcRe = /([A-Z_][A-Z0-9_\.]*)\s*\(/g;
const unknown = new Map();
let unbalanced = 0, stray = 0, badSheetRef = 0;
const sheetNames = new Set(names);
ss.allFormulas.forEach(({ sheet, a1, f }) => {
  let depth = 0, inStr = false;
  for (const ch of f) { if (ch === '"') inStr = !inStr; else if (!inStr) { if (ch === '(' || ch === '{') depth++; else if (ch === ')' || ch === '}') depth--; if (depth < 0) break; } }
  if (depth !== 0 || inStr) { unbalanced++; if (unbalanced <= 3) console.log(`    unbalanced: ${sheet}!${a1}: ${f.slice(0, 120)}`); }
  if (/\[@|\{r\}|\[[A-Z]+\.\w+\]/.test(f)) { stray++; if (stray <= 3) console.log(`    stray token: ${sheet}!${a1}: ${f.slice(0, 120)}`); }
  const stripped = f.replace(/"[^"]*"/g, '""');
  let m; funcRe.lastIndex = 0;
  while ((m = funcRe.exec(stripped))) { if (!KNOWN_FUNCS.has(m[1])) unknown.set(m[1], (unknown.get(m[1]) || 0) + 1); }
  const refs = stripped.match(/'[^']+'!/g) || [];
  refs.forEach(r => { const nm = r.slice(1, -2); if (!sheetNames.has(nm)) { badSheetRef++; if (badSheetRef <= 3) console.log(`    bad sheet ref ${nm} in ${sheet}!${a1}`); } });
});
console.log(`  ${ss.allFormulas.length} formula cells written`);
if (unbalanced) bad(`${unbalanced} formulas with unbalanced parentheses/braces or quotes`); else ok('all formulas have balanced parentheses, braces and quotes');
if (stray) bad(`${stray} formulas with unresolved template tokens`); else ok('no unresolved template tokens');
if (badSheetRef) bad(`${badSheetRef} references to non-existent sheets`); else ok('every cross-sheet reference names an existing tab');
if (ss.allFormulas.some(x => /COUNTUNIQUE\(/.test(x.f))) bad('COUNTUNIQUE is used: it counts a FILTER with no match as one value; use IFERROR(ROWS(UNIQUE(FILTER(…))),0)'); else ok('no formula counts with COUNTUNIQUE (it would count an empty FILTER as one)');
{
  // a LET or LAMBDA name that looks like a cell (m0, ab12) is a formula parse error in Google Sheets
  const cellLike = ss.allFormulas.filter(x => /(?:LET\(|LAMBDA\(|,)\s*[A-Za-z]{1,3}[0-9]+\s*,/.test(String(x.f).replace(/"[^"]*"/g, '""').replace(/\$?[A-Z]{1,3}\$?[0-9]+/g, 'REF')));
  if (cellLike.length) bad('LET/LAMBDA names that look like cell references (a parse error in Sheets): ' + cellLike.slice(0, 3).map(x => x.sheet + '!' + x.a1).join(', ')); else ok('no LET or LAMBDA name looks like a cell reference');
}
if (unknown.size) bad('unknown function names: ' + [...unknown.entries()].map(e => e.join('×')).join(', ')); else ok('every function name is a known Google Sheets function');

/* 5. column letters in cross-table references resolve to the intended header */
function checkRef(formula, expectations) {
  expectations.forEach(([sheetName, letter, header]) => {
    const def = Object.values(TABLES).find(d => d.sheet === sheetName);
    const idx = def.columns.findIndex(c => c.h === header);
    const want = `'${sheetName}'!$${letter}$${def.firstRow}:$${letter}`;
    if (colLetter(idx + 1) !== letter) bad(`${header} is column ${colLetter(idx + 1)} on ${sheetName}, not ${letter}`);
    if (formula.indexOf(want) < 0) bad(`expected ${want} in formula: ${formula.slice(0, 100)}…`);
  });
}
const tx = ss.getSheetByName(SHEETS.TX);
const splitDiffF = tx.getRange(5, TABLES.TX.columns.findIndex(c => c.key === 'splitDiff') + 1).getFormula();
if (splitDiffF.indexOf('N($D5)-SUMIFS($D$5:$D,$AD$5:$AD,$A5,$X$5:$X,"<>TRUE")') >= 0) ok('Split Difference formula matches the handoff pattern (with N() guard on Amount)'); else bad('Split Difference formula: ' + splitDiffF);
const budget = ss.getSheetByName(SHEETS.BUDGET);
const actualF = budget.getRange(5, 5).getFormula();
checkRef(actualF, [[SHEETS.TX, 'D', 'Amount ($)'], [SHEETS.TX, 'Q', 'Month'], [SHEETS.TX, 'F', 'Category'], [SHEETS.TX, 'E', 'Type'], [SHEETS.TX, 'X', 'Is Deleted']]);
if (actualF.indexOf('"<>TRUE"') >= 0) ok('Monthly Budget Actual excludes soft-deleted rows'); else bad('Monthly Budget Actual lacks the soft-delete filter');
const spSh0 = ss.getSheetByName(SHEETS.SPEND), fsAcc = ss.getSheetByName(SHEETS.FINSUM); // the Dashboard's month view and accounts block live here now
const fsSh = ss.getSheetByName(SHEETS.FINSUM);
const PF = FINSUM.PAYROLL_FIRST, PH = FINSUM.PAYROLL_HEADER;
const fedBen = fsSh.getRange('B' + PF).getFormula(), fedVal = fsSh.getRange('E' + PF).getFormula(), fedHH = fsSh.getRange('H' + PF).getFormula();
if (/^=IFERROR\(LET\(js,SORT\(FILTER\(\{'Expected Income'!\$A\$5:\$A,'Expected Income'!\$B\$5:\$B,'Expected Income'!\$E\$5:\$E\}/.test(fedBen) && /,2,TRUE,3,FALSE\),id,INDEX\(js,1,1\)/.test(fedBen) && /INDEX\(js,2,1\)/.test(fedVal) && /INDEX\(js,3,1\)/.test(fedHH) && /MAXIFS\('Income'!\$B\$5:\$B,'Income'!\$D\$5:\$D,p,'Income'!\$E\$5:\$E,e,'Income'!\$Q\$5:\$Q,"<>\*From bank deposit\*"\)/.test(fedBen) && /SUMIFS\('Income'!\$H\$5:\$H,/.test(fedBen) && !/\$D\$15/.test(fedBen) && /\/g\)\),""\)$/.test(fsSh.getRange('C' + PF).getFormula()) && /stub of/.test(fsSh.getRange('A' + FINSUM.PAYROLL_GROUPS).getFormula())) ok('Payroll Deductions: one group per job (by person, then largest pay), each deduction per paycheck from that job\'s latest real pay stub and as % of that stub\'s gross; no monthly averaging'); else bad('Summary Federal Tax formulas: ' + [fedBen, fedVal, fedHH].map(f => f.slice(0, 200)).join(' | '));
['A' + PH + ':C' + PH, 'D' + PH + ':F' + PH, 'G' + PH + ':I' + PH].forEach(r => { const h = fsSh.getRange(r).getValues()[0]; if (h.join('|') !== 'Deduction|Per Paycheck|% of Gross') bad('Payroll header ' + r + ' = ' + h.join('|')); });
ok('Payroll headers Deduction | Per Paycheck | % of Gross present in all three groups');
if (spSh0.getRange('A' + SPEND.FLEX_BAR).getFormula().indexOf('TEXT(TODAY(),"mmmm yyyy")') >= 0) ok('Current Flexible Spending label uses TODAY()'); else bad('Flexible label formula: ' + spSh0.getRange('A' + SPEND.FLEX_BAR).getFormula());
if (fsSh.getRange('E' + FINSUM.CREDIT_BEN).getFormula().indexOf('SPARKLINE(($B' + FINSUM.CREDIT_BEN + '-300)/550') >= 0) ok('Credit score SPARKLINE position bar on the Financial Summary'); else bad('Credit sparkline: ' + fsSh.getRange('E' + FINSUM.CREDIT_BEN).getFormula());
const takeCardF = spSh0.getRange('A' + SPEND.CARD_VALUE).getFormula(), takeSubF = spSh0.getRange('A' + SPEND.CARD_SUB).getFormula(), spentCardF = spSh0.getRange('E' + SPEND.CARD_VALUE).getFormula(), spentSubF = spSh0.getRange('E' + SPEND.CARD_SUB).getFormula();
if (/'Monthly Plan'/.test(takeCardF) && /\$B\$3/.test(takeCardF) && /paycheck/.test(takeSubF) && /'Monthly Summary'/.test(spentCardF) && /Typical month/.test(spentSubF) && /Used of a typical month/.test(spentSubF) && !/pace/i.test(spentSubF)) ok('Spending tab cards: expected take-home from Monthly Plan for the Selected Month (paycheck counts in its sub line), spent so far from Monthly Summary beside the typical month; no pace figure'); else bad('month cards: ' + [takeCardF, takeSubF, spentCardF, spentSubF].join(' | '));
if (spSh0.getRange('A' + SPEND.CARD_LABEL).getValue() === 'Expected Take-Home' && spSh0.getRange('E' + SPEND.CARD_LABEL).getValue() === 'Spent So Far' && !/Gross/.test(spSh0.getRange('A1:I' + SPEND.CARD_SUB).getValues().join('|'))) ok('Spending tab has two cards: Expected Take-Home and Spent So Far; no gross card'); else bad('card labels: ' + [spSh0.getRange('A' + SPEND.CARD_LABEL).getValue(), spSh0.getRange('E' + SPEND.CARD_LABEL).getValue()].join(' | '));
if (fsSh.getRange('A1').getValue() === 'Financial Summary' && fsSh.getRange('A' + FINSUM.CARD_LABEL).getValue() === 'Coming In (typical month)' && /'Expected Income'/.test(fsSh.getRange('A' + FINSUM.CARD_VALUE).getFormula()) && fsSh.getRange('A' + FINSUM.FUNDS_BAR).getValue() === 'Savings & Reserves' && fsSh.getRange('A' + FINSUM.DEBT_BAR).getValue() === 'Debts' && /^Income by Person — a typical month/.test(fsSh.getRange('A' + FINSUM.INCOME_BAR).getValue()) && /Payroll Deductions/.test(fsSh.getRange('A' + FINSUM.PAYROLL_BAR).getValue()) && fsSh.getRange('A' + FINSUM.NW_BAR).getValue() === 'Net worth' && ss.namedRanges.has('FINSUM_MONTHS') && TAB_ORDER[2] === SHEETS.FINSUM) ok('Financial Summary is the third tab (after To-Do & Reminders and Start Here): the typical month at a glance, month by month, Savings & Reserves, Debts, Income by Person, Payroll Deductions, Credit Scores, Net worth'); else bad('summary layout: ' + [fsSh.getRange('A' + FINSUM.FUNDS_BAR).getValue(), fsSh.getRange('A' + FINSUM.DEBT_BAR).getValue(), fsSh.getRange('A' + FINSUM.NW_BAR).getValue()].join(' | '));

/* 6. sample data landed */
const txRows = vm.runInContext("readTable_(TABLES.TX)", ctx);
const incRows = vm.runInContext("readTable_(TABLES.INCOME)", ctx);
console.log(`  sample: ${incRows.length} paychecks, ${txRows.length} transactions`);
const parents = txRows.filter(r => r.splitRole === 'Parent');
const kids = txRows.filter(r => r.splitRole === 'Child');
const kidSum = kids.reduce((s, k) => s + k.amount, 0);
if (parents.length === 1 && Math.abs(parents[0].amount - kidSum) < 0.005 && kids.every(k => k.parentTxId === parents[0].id)) ok(`split sample: parent ${parents[0].amount} = children ${kidSum.toFixed(2)}`); else bad('split sample inconsistent');
if (txRows.some(r => r.isDeleted === true)) ok('sample includes a soft-deleted row'); else bad('no soft-deleted sample row');
if (txRows.some(r => r.type === 'Refund') && txRows.some(r => r.type === 'Transfer') && txRows.some(r => r.type === 'Savings') && txRows.some(r => r.type === 'Debt Payment')) ok('sample covers Refund, Transfer, Savings, Debt Payment'); else bad('sample scenario coverage incomplete');
const incomeTx = txRows.filter(r => r.type === 'Income');
if (incomeTx.length === incRows.length && incomeTx.every(t => incRows.some(i => i.id === t.sourceIncomeId && Math.abs(i.gross - (i.fedTax + i.stateTax + i.ssMed + i.health + i.retirement + i.otherDed) - t.amount) < 0.005))) ok('every paycheck has a linked deposit transaction with matching take-home'); else bad('income/deposit linkage mismatch');
const uncategorized = txRows.filter(r => r.type === 'Expense' && !r.category);
if (uncategorized.length <= 1) ok(`uncategorized sample rows: ${uncategorized.length} (intentional)`); else bad('too many uncategorized sample rows');
const taxonomyPairs = new Set(vm.runInContext('TAXONOMY', ctx).map(t => t[0] + '|' + t[1]));
const badPairs = txRows.filter(r => r.category && r.subcategory && !taxonomyPairs.has(r.category + '|' + r.subcategory));
if (badPairs.length) bad('sample rows with category/subcategory not in taxonomy: ' + badPairs.map(r => r.category + '/' + r.subcategory).join(', ')); else ok('every sample category/subcategory exists in the taxonomy');
const credit = vm.runInContext("readTable_(TABLES.CREDIT)", ctx);
if (credit.length === 0) ok('no credit scores invented'); else bad('credit scores were pre-filled');
const accounts = vm.runInContext("readTable_(TABLES.ACCOUNTS)", ctx);
const real = accounts.filter(a => /^ACC-0(0[6-9]|1[0-3])$/.test(a.id));
if (real.length === 8 && real.every(a => a.owner === '' && a.currentBalance === '')) ok('8 real accounts present with blank owner/balance'); else bad('real accounts: ' + JSON.stringify(real.map(a => [a.id, a.owner, a.currentBalance])));

/* 7. named ranges */
const nr = [...ss.namedRanges.keys()];
['LIST_TRANSACTION_TYPES', 'LIST_SPENDING_TYPES', 'LIST_ALL_CATEGORIES', 'LIST_EXPENSE_CATEGORIES', 'TBL_TX', 'TBL_INCOME', 'SETTING_CHANGE_LOG', 'QA_LAST_RESULT'].forEach(n => { if (!nr.includes(n)) bad('named range missing: ' + n); });
ok(`${nr.length} named ranges defined`);

/* 8. helper routines run without throwing */
vm.runInContext('linkIncomeDeposits()', ctx); ok('linkIncomeDeposits() runs');
vm.runInContext('recordNetWorthSnapshot()', ctx); ok('recordNetWorthSnapshot() runs');
vm.runInContext('extendFormulaRows()', ctx); ok('extendFormulaRows() runs');
vm.runInContext('onOpen()', ctx); ok('onOpen() runs');
vm.runInContext(`onEdit({ range: SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Transactions').getRange(5, 3), value: 'Edited', oldValue: 'Old', source: SpreadsheetApp.getActiveSpreadsheet() })`, ctx);
const logRows = vm.runInContext("readTable_(TABLES.LOG)", ctx);
if (logRows.length >= 1 && logRows.some(r => r.table === 'TX' && r.field === 'Description')) ok('onEdit appended a Change Log row'); else bad('onEdit did not log: ' + JSON.stringify(logRows.slice(0, 2)));
const before = vm.runInContext("readTable_(TABLES.TX).length", ctx);
vm.runInContext(`apiAppend_('TX', { date: '2026-11-07', description: 'API test', amount: 12.5, type: 'Expense', category: 'Food', subcategory: 'Groceries', spendingType: 'Flexible', accountId: 'ACC-007' }, 'tester')`, ctx);
const after = vm.runInContext("readTable_(TABLES.TX).length", ctx);
if (after === before + 1) ok('apiAppend_ adds a transaction row with a generated ID'); else bad('apiAppend_ failed');
const newId = vm.runInContext("readTable_(TABLES.TX).slice(-1)[0].id", ctx);
vm.runInContext(`apiSoftDelete_('TX', '${newId}', 'tester')`, ctx);
if (vm.runInContext(`readTable_(TABLES.TX).slice(-1)[0].isDeleted`, ctx) === true) ok('apiSoftDelete_ sets Is Deleted (no hard delete)'); else bad('apiSoftDelete_ failed');
try { vm.runInContext(`apiAppend_('SUMMARY', { month: '2026-11-01' })`, ctx); bad('API allowed a write to Monthly Summary'); } catch (e) { ok('API rejects writes to Monthly Summary'); }
/* 9. bank-import engine: classification, pairing, review, rules, split panel */
const R = (code) => vm.runInContext(code, ctx);
const near = (a, b) => Math.abs(Number(a) - Number(b)) < 0.005;
const c1 = R(`classifyRow_({ importId:'T1', accountId:'ACC-001', rawDescription:'SAMPLE ELECTRIC CO ONLINE PMT', merchantName:'', amount:120 }, importContext_())`);
if (c1.ruleId === 'RULE-001' && c1.status === 'Ready' && c1.autoImport && c1.suggestedCategory === 'Housing' && c1.suggestedSubcategory === 'Electric') ok('rule match: utility bill → Housing/Electric, auto-import'); else bad('classifyRow_ utility: ' + JSON.stringify(c1));
const c2 = R(`classifyRow_({ importId:'T2', accountId:'ACC-003', rawDescription:'SOMETHING NEW', merchantName:'', amount:-12 }, importContext_())`);
if (!c2.ruleId && c2.status === 'Needs Review' && c2.suggestedType === 'Refund' && !c2.suggestedCategory) ok('no rule: card credit → Refund, Needs Review, category left blank'); else bad('classifyRow_ unknown: ' + JSON.stringify(c2));
// 3.33: a rule can be limited to an amount range (fictional rules)
(function () {
  const rules = `[
    { id:'RULE-A', pattern:'VENMO', matchType:'Contains', accountId:'ACC-001', type:'Expense', category:'Childcare', subcategory:'Nanny', spendingType:'Fixed', autoImport:true, active:true, amountMin:150, amountMax:250 },
    { id:'RULE-B', pattern:'VENMO', matchType:'Contains', accountId:'ACC-001', type:'Transfer', active:true, amountMin:'', amountMax:'' }]`;
  const cl = (amt) => R(`classifyRow_({ importId:'V', accountId:'ACC-001', rawDescription:'Venmo', merchantName:'', amount:${amt} }, { rules: ${rules}, accountsById: {} })`);
  const inR = cl(212.40), low = cl(60.10), edge = cl(250), high = cl(250.02);
  const only = R(`classifyRow_({ importId:'V', accountId:'ACC-001', rawDescription:'Venmo', merchantName:'', amount:40 }, { rules: [${rules}][0].slice(0,1), accountsById: {} })`);
  if (inR.ruleId === 'RULE-A' && inR.suggestedSubcategory === 'Nanny' && inR.autoImport && low.ruleId === 'RULE-B' && edge.ruleId === 'RULE-A' && high.ruleId === 'RULE-B' && !only.ruleId && only.status === 'Needs Review')
    ok('rule amount range: a payment-app charge inside the range takes the childcare rule (ends included), other amounts fall to the plain rule or wait for review');
  else bad('rule amount range: ' + JSON.stringify([inR.ruleId, low.ruleId, edge.ruleId, high.ruleId, only.ruleId]));
})();
const cSnack = R(`classifyRow_({ importId:'T6', accountId:'ACC-001', rawDescription:'SAMPLE FUEL STATION 22', merchantName:'', amount:4.29 }, importContext_())`);
if (cSnack.ruleId === 'RULE-004' && cSnack.suggestedCategory === 'Food' && cSnack.suggestedSubcategory === 'Snacks' && cSnack.suggestedSpendingType === 'Flexible') ok('gas station under $20 → Food / Snacks'); else bad('classifyRow_ fuel snack: ' + JSON.stringify(cSnack));
const cHold = R(`classifyRow_({ importId:'T7', accountId:'ACC-001', rawDescription:'SAMPLE FUEL STATION 22', merchantName:'', amount:1 }, importContext_())`);
const cGas = R(`classifyRow_({ importId:'T8', accountId:'ACC-001', rawDescription:'SAMPLE FUEL STATION 22', merchantName:'', amount:20 }, importContext_())`);
if (cHold.suggestedSubcategory === 'Fuel' && cGas.suggestedSubcategory === 'Fuel') ok('the $1 pump hold and $20 or more stay Fuel'); else bad('classifyRow_ fuel hold/gas: ' + JSON.stringify([cHold, cGas]));
const c3 = R(`classifyRow_({ importId:'T3', accountId:'ACC-002', rawDescription:'SAMPLE EMPLOYER A PAYROLL', merchantName:'', amount:-2070.2 }, importContext_())`);
if (!c3.ruleId && c3.suggestedType === 'Income') ok('account-scoped paycheck rule does not fire on another account'); else bad('classifyRow_ scope: ' + JSON.stringify(c3));
const cLoan = R(`(function(){ var ctx = importContext_(); ctx.accountsById['ACC-LOAN'] = { id:'ACC-LOAN', accountType:'Loan' }; return classifyRow_({ importId:'T5', accountId:'ACC-LOAN', rawDescription:'Payment Received', merchantName:'', amount:-286.47 }, ctx); })()`);
if (cLoan.suggestedType === 'Transfer' && cLoan.status === 'Needs Review') ok('a payment received inside a loan account is Transfer, never Income'); else bad('classifyRow_ loan: ' + JSON.stringify(cLoan));
const c4 = R(`classifyRow_({ importId:'T4', accountId:'ACC-001', rawDescription:'SAMPLE EMPLOYER A PAYROLL DEP', merchantName:'', amount:-2070.2 }, importContext_())`);
if (c4.ruleId === 'RULE-002' && c4.suggestedType === 'Income' && c4.suggestedPerson === 'Ben' && c4.autoImport) ok('paycheck rule matches by source text on the right account'); else bad('classifyRow_ paycheck: ' + JSON.stringify(c4));
const pairs = R(`(function(){ var d=new Date(); var rows=[
  { importId:'P1', accountId:'ACC-001', amount:350, date:d, status:'Needs Review' },
  { importId:'P2', accountId:'ACC-003', amount:-350, date:new Date(d.getTime()-86400000), status:'Needs Review' },
  { importId:'P3', accountId:'ACC-001', amount:500, date:d, status:'Needs Review' },
  { importId:'P4', accountId:'ACC-002', amount:-500, date:d, status:'Needs Review' },
  { importId:'P5', accountId:'ACC-001', amount:77, date:d, status:'Needs Review' } ];
  var ps = pairTransfers_(rows, importContext_()); ps.forEach(applyPair_); return { ps: ps.map(function(p){ return { kind:p.kind, debtId:p.debtId, out:p.out.importId, inn:p.in.importId }; }), rows: rows }; })()`);
const cp = pairs.ps.filter(p => p.kind === 'card-payment')[0], tr = pairs.ps.filter(p => p.kind === 'transfer')[0];
if (cp && cp.debtId === 'DEBT-003' && cp.out === 'P1' && cp.inn === 'P2') ok('card payment pair: checking debit → Debt Payment linked to DEBT-003, card credit → Transfer'); else bad('card pair: ' + JSON.stringify(pairs.ps));
if (tr && tr.out === 'P3' && tr.inn === 'P4' && pairs.rows[2].suggestedType === 'Transfer' && pairs.rows[3].suggestedType === 'Transfer') ok('checking → savings pair: both sides Transfer'); else bad('transfer pair: ' + JSON.stringify(pairs.ps));
if (!pairs.rows[4].pairedImportId) ok('unmatched amount stays unpaired'); else bad('P5 was paired');
const st = R(`readTable_(TABLES.STAGING)`);
const byId = {}; st.forEach(s => { byId[s.importId] = s; });
if (byId['IMP-000001'].status === 'Ready' && byId['IMP-000002'].status === 'Needs Split' && byId['IMP-000003'].status === 'Needs Review' && byId['IMP-000005'].status === 'Needs Review' && byId['IMP-000005'].suggestedSubcategory === 'Fuel') ok('sample staged rows classified: Ready / Needs Split / Needs Review / pre-filled'); else bad('sample staging statuses: ' + st.map(s => s.importId + '=' + s.status).join(', '));
if (byId['IMP-000006'].suggestedType === 'Debt Payment' && byId['IMP-000006'].suggestedDebtId === 'DEBT-003' && byId['IMP-000007'].suggestedType === 'Transfer' && byId['IMP-000006'].pairedImportId === 'IMP-000007') ok('sample card payment pair detected across checking and card'); else bad('sample pair: ' + JSON.stringify([byId['IMP-000006'], byId['IMP-000007']].map(s => [s.suggestedType, s.pairedImportId])));

// review: tick the pre-filled fuel row and import it
const txBefore = R(`readTable_(TABLES.TX).length`);
R(`(function(){ var def=TABLES.STAGING; var r=findRowById_(def,'IMP-000005'); getOrCreateSheet_(def.sheet).getRange(r, colIndex_(def,'reviewed')).setValue(true); })()`);
const imp1 = R(`importReviewedRows()`);
const after1 = R(`readTable_(TABLES.STAGING).filter(function(s){ return s.importId==='IMP-000005'; })[0]`);
const newTx = R(`readTable_(TABLES.TX).slice(-1)[0]`);
if (imp1.imported === 1 && after1.status === 'Imported' && after1.importedTxId === newTx.id && newTx.category === 'Transportation' && newTx.subcategory === 'Fuel' && newTx.spendingType === 'Flexible' && near(newTx.amount, 51.3) && newTx.createdBy === 'bank-import') ok('Import reviewed rows: pre-filled row became a Transactions row (' + newTx.id + ')'); else bad('importReviewedRows: ' + JSON.stringify([imp1, after1.status, newTx]));
if (R(`readTable_(TABLES.TX).length`) === txBefore + 1) ok('only the ticked row was imported'); else bad('unexpected transaction count after import');
// a ticked row with no category is refused, not imported
R(`(function(){ var def=TABLES.STAGING; var r=findRowById_(def,'IMP-000004'); getOrCreateSheet_(def.sheet).getRange(r, colIndex_(def,'reviewed')).setValue(true); })()`);
const imp2 = R(`importReviewedRows()`);
if (imp2.imported === 0 && imp2.problems.length === 1 && /no Category/.test(imp2.problems[0])) ok('a reviewed row without a category is held back with a reason'); else bad('importReviewedRows problems: ' + JSON.stringify(imp2));
R(`(function(){ var def=TABLES.STAGING; var r=findRowById_(def,'IMP-000004'); getOrCreateSheet_(def.sheet).getRange(r, colIndex_(def,'reviewed')).setValue(false); })()`);
// make a rule from the coffee row → it auto-imports
const rule = R(`saveRuleFromDialog({ pattern:'SAMPLE COFFEE', matchType:'Contains', type:'Expense', category:'Food', subcategory:'Coffee Shops', spendingType:'Flexible', person:'Ben', autoImport:true })`);
const coffee = R(`readTable_(TABLES.STAGING).filter(function(s){ return s.importId==='IMP-000003'; })[0]`);
if (rule.ruleId === 'RULE-005' && rule.updatedRows >= 1 && coffee.status === 'Imported' && coffee.ruleId === 'RULE-005') ok('Make a rule: new auto-import rule applied to the waiting coffee row and imported it'); else bad('saveRuleFromDialog: ' + JSON.stringify([rule, coffee.status, coffee.ruleId]));
const coffeeTx = R(`readTable_(TABLES.TX).filter(function(t){ return t.id==='${coffee.importedTxId}'; })[0]`);
if (coffeeTx && coffeeTx.status === 'Pending' && coffeeTx.subcategory === 'Coffee Shops') ok('pending charge imported with Status = Pending'); else bad('coffee tx: ' + JSON.stringify(coffeeTx));
// split panel on the superstore row
R(`(function(){ var ss=SpreadsheetApp.getActiveSpreadsheet(); var sh=ss.getSheetByName('Import Staging'); ss.setActiveSheet(sh); ss.activeRange = sh.getRange(findRowById_(TABLES.STAGING,'IMP-000002'), 3); })()`);
const sctx = R(`getSplitContext()`);
if (sctx.selected && sctx.selected.source === 'staging' && near(sctx.selected.amount, 86.4) && sctx.taxonomy.length > 50) ok('split panel sees the selected staged row'); else bad('getSplitContext: ' + JSON.stringify(sctx.selected));
const split = R(`saveSplitFromPanel({ source:'staging', id:'IMP-000002', children:[{ amount:50, category:'Food', subcategory:'Groceries', spendingType:'Flexible' }, { amount:36.4, category:'Child Expenses', subcategory:'Supplies', spendingType:'Flexible', note:'wipes' }] })`);
const parentTx = R(`readTable_(TABLES.TX).filter(function(t){ return t.id==='${split.parentId}'; })[0]`);
const splitKids = R(`readTable_(TABLES.TX).filter(function(t){ return t.parentTxId==='${split.parentId}'; })`);
if (parentTx && parentTx.type === 'Split Parent' && parentTx.splitRole === 'Parent' && splitKids.length === 2 && near(splitKids[0].amount + splitKids[1].amount, 86.4) && split.difference === 0 && R(`readTable_(TABLES.STAGING).filter(function(s){ return s.importId==='IMP-000002'; })[0].status`) === 'Imported') ok('split panel: staged row → Split Parent + 2 children, difference 0.00, staging Imported'); else bad('saveSplitFromPanel: ' + JSON.stringify([split, parentTx && parentTx.type, splitKids.length]));

/* 10. Plaid: connect, map, sync, pending→posted, removals, layout check, triggers */
const todayIso = new Date().toISOString().slice(0, 10);
const dIso = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
R(`PropertiesService.getScriptProperties().setProperty('PLAID_CLIENT_ID','test-client'); PropertiesService.getScriptProperties().setProperty('PLAID_SECRET','test-secret'); PropertiesService.getScriptProperties().setProperty('PLAID_START_DATE','${dIso(30)}')`);
let syncPhase = 1, linkPhase = 1, liabilitiesOn = false;
g.__fetchHandler.fn = (url, payload) => {
  if (!payload.client_id || !payload.secret) return { code: 400, body: { error_code: 'INVALID_API_KEYS', error_message: 'missing keys' } };
  if (url.endsWith('/link/token/create')) return { body: { link_token: linkPhase === 2 ? 'lt-2' : 'lt-1', hosted_link_url: 'https://secure.plaid.com/hl/test', expiration: '2026-12-31T00:00:00Z' } };
  if (url.endsWith('/link/token/get')) return { body: { link_sessions: [{ finished_at: todayIso, results: { item_add_results: [payload.link_token === 'lt-2' ? { public_token: 'public-2', institution: { institution_id: 'ins_2', name: 'Sample Loan Servicer' } } : { public_token: 'public-1', institution: { institution_id: 'ins_1', name: 'Sample Bank' } }] } }] } };
  if (url.endsWith('/item/public_token/exchange')) return { body: payload.public_token === 'public-2' ? { access_token: 'access-2', item_id: 'item-2' } : { access_token: 'access-1', item_id: 'item-1' } };
  if (url.endsWith('/accounts/balance/get')) { g.__liveCalls = (g.__liveCalls || 0) + 1; return { body: { accounts: [{ account_id: 'pa1', type: 'depository', balances: { current: 1500, available: 1300.5 } }, { account_id: 'pa2', type: 'credit', balances: { current: 410, available: 4590 } }] } }; }
  if (url.endsWith('/accounts/get') && payload.access_token === 'access-2') return { body: { accounts: [{ account_id: 'sl1', name: 'Direct Loan - Subsidized', mask: '0001', type: 'loan', subtype: 'student', balances: { current: 5200 } }, { account_id: 'sl2', name: 'Direct Loan - Unsubsidized', mask: '0002', type: 'loan', subtype: 'student', balances: { current: 7300 } }] } };
  if (url.endsWith('/accounts/get')) return { body: { accounts: [{ account_id: 'pa1', name: 'Everyday Checking', mask: '1111', type: 'depository', subtype: 'checking', balances: { current: 1234.56 } }, { account_id: 'pa2', name: 'Rewards Card', mask: '2222', type: 'credit', subtype: 'credit card', balances: { current: 420 } }] } };
  if (url.endsWith('/liabilities/get')) {
    if (payload.access_token === 'access-2') return { body: { liabilities: { credit: [], mortgage: [], student: [
      { account_id: 'sl1', interest_rate_percentage: 5.5, minimum_payment_amount: 120, next_payment_due_date: dIso(-12), origination_principal_amount: 8000, repayment_plan: { type: 'income based', description: 'Income-Based Repayment' }, loan_status: { type: 'repayment' }, last_payment_amount: 120, last_payment_date: dIso(18), is_overdue: false },
      { account_id: 'sl2', interest_rate_percentage: 6.8, minimum_payment_amount: 150, next_payment_due_date: dIso(-12), origination_principal_amount: 9000, repayment_plan: { type: 'income based', description: 'Income-Based Repayment' }, loan_status: { type: 'repayment' }, is_overdue: false } ] } } };
    if (!liabilitiesOn) return { code: 400, body: { error_code: 'PRODUCTS_NOT_SUPPORTED', error_message: 'not supported here' } };
    return { body: { liabilities: { credit: [{ account_id: 'pa2', aprs: [{ apr_type: 'cash_advance_apr', apr_percentage: 29.99 }, { apr_type: 'purchase_apr', apr_percentage: 24.99 }], minimum_payment_amount: 35, next_payment_due_date: dIso(-20), last_payment_amount: 200, last_payment_date: dIso(2), is_overdue: false }], student: [], mortgage: [] } } };
  }
  if (url.endsWith('/transactions/sync')) {
    if (payload.access_token !== 'access-1') return { code: 400, body: { error_code: 'INVALID_ACCESS_TOKEN', error_message: 'bad token' } };
    const accounts = [{ account_id: 'pa1', balances: { current: 1200.1 } }, { account_id: 'pa2', balances: { current: 480.25 } }];
    if (syncPhase === 1) {
      if (!payload.cursor) return { body: { added: [
        { transaction_id: 't1', account_id: 'pa1', amount: 100, date: dIso(1), name: 'SAMPLE ELECTRIC CO ONLINE PMT', merchant_name: 'Sample Electric Co', pending: false, personal_finance_category: { primary: 'RENT_AND_UTILITIES', detailed: 'GAS_AND_ELECTRICITY' } },
        { transaction_id: 't2', account_id: 'pa2', amount: 60, date: dIso(1), name: 'SAMPLE SUPERSTORE #9', merchant_name: 'Sample Superstore', pending: true },
        { transaction_id: 't3', account_id: 'pa1', amount: 15, date: dIso(45), name: 'OLD CHARGE', pending: false } ], modified: [], removed: [], next_cursor: 'c1', has_more: true, accounts } };
      return { body: { added: [
        { transaction_id: 't4', account_id: 'pa1', amount: 200, date: dIso(2), name: 'PAYMENT TO REWARDS CARD', pending: false },
        { transaction_id: 't5', account_id: 'pa2', amount: -200, date: dIso(2), name: 'PAYMENT THANK YOU', pending: false } ], modified: [], removed: [], next_cursor: 'c2', has_more: false, accounts } };
    }
    if (syncPhase === 2) return { body: { added: [{ transaction_id: 't6', account_id: 'pa2', amount: 61.5, date: dIso(1), name: 'SAMPLE SUPERSTORE #9', merchant_name: 'Sample Superstore', pending: false, pending_transaction_id: 't2' }], modified: [], removed: [{ transaction_id: 't1', account_id: 'pa1' }], next_cursor: 'c3', has_more: false, accounts } };
    if (syncPhase === 4) return { body: { added: [], modified: [], removed: [], next_cursor: 'c3', has_more: false, accounts: [] } }; // what Plaid really sends when nothing is new
    return { body: { added: [], modified: [], removed: [], next_cursor: 'c3', has_more: false, accounts } };
  }
  return { code: 404, body: { error_code: 'NOT_FOUND', error_message: url } };
};
const hl = R(`startHostedLink({ mode:'spending' })`);
if (hl.url === 'https://secure.plaid.com/hl/test' && g.__fetches.slice(-1)[0].payload.products[0] === 'transactions' && g.__fetches.slice(-1)[0].payload.transactions.days_requested === 31) ok('Hosted Link session created with transactions and days_requested from the start date'); else bad('startHostedLink: ' + JSON.stringify([hl, g.__fetches.slice(-1)[0].payload]));
const fin = R(`finishHostedLink()`);
if (fin.status === 'connected' && fin.connectionId === 'CONN-001' && fin.institution === 'Sample Bank' && fin.accounts.length === 2 && g.__props['PLAID_ACCESS_TOKEN_CONN-001'] === 'access-1' && !g.__props.PLAID_PENDING_LINK) ok('finishHostedLink: token exchanged, stored in Script Properties, Connections row CONN-001 created'); else bad('finishHostedLink: ' + JSON.stringify(fin) + ' props=' + JSON.stringify(Object.keys(g.__props)));
const conn1 = R(`readTable_(TABLES.CONN)[0]`);
if (conn1 && conn1.id === 'CONN-001' && conn1.itemId === 'item-1' && conn1.status === 'Pending' && !/access/.test(JSON.stringify(conn1))) ok('Connections row holds the item id, never the access token'); else bad('conn row: ' + JSON.stringify(conn1));
// the unmapped connection is remembered until its accounts are matched (dialog resumes on step 3)
const ctxPending = R(`getConnectContext()`);
if (g.__props.PLAID_PENDING_MAP && ctxPending.pendingMapping && ctxPending.pendingMapping.connectionId === 'CONN-001' && ctxPending.pendingMapping.accounts.length === 2 && ctxPending.pendingMapping.existingAccounts.length > 0 && ctxPending.pendingMapping.mode === 'spending') ok('connect context resumes the unmapped connection (step 3) after the dialog was closed'); else bad('pendingMapping: ' + JSON.stringify(ctxPending.pendingMapping));
R(`PropertiesService.getScriptProperties().deleteProperty('PLAID_PENDING_MAP')`);
const ctxRebuilt = R(`getConnectContext()`);
if (ctxRebuilt.pendingMapping && ctxRebuilt.pendingMapping.connectionId === 'CONN-001' && g.__props.PLAID_PENDING_MAP) ok('an older Pending connection is rebuilt from Plaid when nothing was remembered'); else bad('pendingMapping rebuild: ' + JSON.stringify(ctxRebuilt.pendingMapping));
R(`finishConnectingPrompt()`);
if (g.__dialogs && g.__dialogs.slice(-1)[0] && /Finish connecting Sample Bank/.test(g.__dialogs.slice(-1)[0])) ok('Finish connecting opens the dialog for the unmapped connection without a Plaid session'); else bad('finishConnectingPrompt dialogs: ' + JSON.stringify(g.__dialogs));
R(`writeRows_(tdef_('DEBTS'), [{ id: nextId_(tdef_('DEBTS'), 3), name: 'Rewards Card balance', debtType: 'Credit Card', lender: 'Sample Bank', owner: 'Household', group: 'Household' }])`); // an empty card row the owner made
const map = R(`finishAccountMapping({ connectionId:'CONN-001', institution:'Sample Bank', mappings:[ { externalId:'pa1', accountId:'ACC-007', name:'Everyday Checking', mask:'1111', type:'depository', subtype:'checking', importTx:true, current:1234.56 }, { externalId:'pa2', accountId:'new', name:'Rewards Card', mask:'2222', type:'credit', subtype:'credit card', importTx:true, current:420 } ] })`);
const acc7 = R(`readTable_(TABLES.ACCOUNTS).filter(function(a){ return a.id==='ACC-007'; })[0]`);
const acc14 = R(`readTable_(TABLES.ACCOUNTS).filter(function(a){ return a.externalAccountId==='pa2'; })[0]`);
if (!g.__props.PLAID_PENDING_MAP && R(`getConnectContext()`).pendingMapping === null) ok('mapping the accounts clears the remembered connection'); else bad('PLAID_PENDING_MAP still set after mapping');
const cardRow = R(`readTable_(TABLES.DEBTS).filter(function(d){ return d.name==='Rewards Card balance'; })[0]`);
if (map.debts && map.debts.reused === 1 && cardRow && cardRow.linkedAccount === acc14.id) ok('the owner\'s empty Credit Card row for this bank was linked to the new card account'); else bad('card placeholder: ' + JSON.stringify([map.debts, cardRow]));
if (map.linked === 1 && map.created === 1 && acc7.externalAccountId === 'pa1' && acc7.connectionId === 'CONN-001' && acc7.importTx === true && acc14 && acc14.accountType === 'Credit Card' && acc14.connectionId === 'CONN-001') ok('account mapping: ACC-007 linked, new credit-card row created (' + acc14.id + ')'); else bad('finishAccountMapping: ' + JSON.stringify([map, acc7, acc14]));
const s1 = map.synced;
if (s1 && !s1.error && s1.added === 4 && s1.skippedBeforeStart === 1 && s1.balances === 2) ok('first sync: 2 pages read, 4 rows staged, 1 skipped before the start date, 2 balances updated'); else bad('first sync: ' + JSON.stringify(s1));
const st2 = R(`readTable_(TABLES.STAGING).filter(function(s){ return s.provider==='Plaid'; })`);
const byExt = {}; st2.forEach(s => { byExt[s.externalTxId] = s; });
if (byExt.t1 && byExt.t1.status === 'Imported' && byExt.t1.ruleId === 'RULE-001') ok('auto-import rule promoted the utility bill straight to Transactions'); else bad('t1: ' + JSON.stringify(byExt.t1));
if (byExt.t2 && byExt.t2.status === 'Needs Split' && byExt.t2.accountId === acc14.id) ok('split-required merchant held in staging on the new card account'); else bad('t2: ' + JSON.stringify(byExt.t2));
if (byExt.t4 && byExt.t5 && byExt.t4.pairedImportId === byExt.t5.importId && byExt.t4.suggestedType === 'Debt Payment' && byExt.t4.suggestedDebtId === cardRow.id && byExt.t5.suggestedType === 'Transfer' && byExt.t4.status === 'Imported' && byExt.t5.status === 'Imported') ok('card payment auto-paired: bank side Debt Payment to the card\'s Debts row, card side Transfer, both imported'); else bad('pair t4/t5: ' + JSON.stringify([byExt.t4, byExt.t5].map(s => s && [s.suggestedType, s.status, s.pairedImportId])));
if (!byExt.t3) ok('transaction before the start date was not staged'); else bad('t3 staged despite start date');
if (near(R(`readTable_(TABLES.ACCOUNTS).filter(function(a){ return a.id==='ACC-007'; })[0].currentBalance`), 1300.5)) ok('balances from the first sync written to Accounts (live pull: checking shows the available balance)'); else bad('balance not updated: ' + R(`readTable_(TABLES.ACCOUNTS).filter(function(a){ return a.id==='ACC-007'; })[0].currentBalance`));
const conn2 = R(`readTable_(TABLES.CONN)[0]`);
if (conn2.status === 'Active' && conn2.syncCursor === 'c2' && !conn2.lastError) ok('connection Active with cursor saved after a successful sync'); else bad('conn after sync: ' + JSON.stringify(conn2));
// second sync: posted replaces pending, bank removes t1
syncPhase = 2;
const s2 = R(`syncAllConnections()`)[0];
const st3 = R(`readTable_(TABLES.STAGING).filter(function(s){ return s.provider==='Plaid'; })`);
const byExt3 = {}; st3.forEach(s => { byExt3[s.externalTxId] = s; });
if (s2.added === 1 && s2.removed === 1 && byExt3.t2.status === 'Superseded' && byExt3.t6.status === 'Needs Split' && byExt3.t6.pendingTxId === 't2') ok('posted charge superseded its pending version and kept the split-required status'); else bad('second sync: ' + JSON.stringify([s2, byExt3.t2 && byExt3.t2.status, byExt3.t6 && byExt3.t6.status]));
const t1tx = R(`readTable_(TABLES.TX).filter(function(t){ return t.id==='${byExt.t1.importedTxId}'; })[0]`);
if (byExt3.t1.status === 'Removed' && t1tx && t1tx.isDeleted === true) ok('a transaction the bank removed is soft-deleted, never erased'); else bad('removal: ' + JSON.stringify([byExt3.t1.status, t1tx && t1tx.isDeleted]));
if (R(`readTable_(TABLES.CONN)[0].syncCursor`) === 'c3') ok('cursor advanced to c3'); else bad('cursor not advanced');
// Sync now pulls live balances: checking keeps the available figure (pending taken out), the card the posted balance owed
g.__liveCalls = 0;
const liveRes = R(`syncNow()`)[0];
const acc7Live = R(`readTable_(TABLES.ACCOUNTS).filter(function(a){ return a.id==='ACC-007'; })[0].currentBalance`);
const acc14Live = R(`readTable_(TABLES.ACCOUNTS).filter(function(a){ return a.id==='${acc14.id}'; })[0].currentBalance`);
if (g.__liveCalls === 1 && liveRes.live === true && near(acc7Live, 1300.5) && near(acc14Live, 410) && /pulled live from the bank/.test(g.__alerts.slice(-1)[0][1])) ok('Sync now asks the bank for live balances: checking shows the available balance, the card the posted balance owed'); else bad('live sync: ' + JSON.stringify([g.__liveCalls, liveRes && liveRes.live, acc7Live, acc14Live]));
g.__liveCalls = 0;
R(`syncAllConnections()`);
if (g.__liveCalls === 0) ok('the nightly sync keeps the lighter cached read (no live pull)'); else bad('nightly made a live pull');
// re-running with nothing new changes nothing
syncPhase = 3;
const before3 = R(`readTable_(TABLES.STAGING).length`);
R(`syncAllConnections()`);
if (R(`readTable_(TABLES.STAGING).length`) === before3) ok('a sync with nothing new adds no rows'); else bad('idempotent sync failed');
// nothing new and no balances in the reply: the nightly run asks for balances on their own
syncPhase = 4;
const quiet = R(`syncAllConnections()`)[0];
const quietBal = R(`readTable_(TABLES.ACCOUNTS).filter(function(a){ return a.externalAccountId==='pa1'; })[0].currentBalance`);
if (quiet.balances === 2 && near(quietBal, 1234.56) && g.__liveCalls === 0) ok('a quiet night with no balances in the transactions reply still refreshes balances (separate cached read, no live pull)'); else bad('quiet-night balances: ' + JSON.stringify([quiet.balances, quietBal, g.__liveCalls]));
syncPhase = 3;
// a rule typed by hand after rows arrived takes effect on the next sync (no menu visit needed)
const openRow = R(`readTable_(TABLES.STAGING).filter(function(s){ return s.status==='Needs Review' && !s.ruleId && s.rawDescription; })[0]`);
R(`writeRows_(TABLES.RULES, [{ id: nextId_(TABLES.RULES, 3), pattern: ${JSON.stringify(openRow.rawDescription)}, matchType: 'Exact', type: 'Expense', category: 'Food', subcategory: 'Groceries', spendingType: 'Flexible', autoImport: true, splitRequired: false, active: true, createdAt: new Date() }])`);
const rulesRun = R(`syncAllConnections()`).rules;
const openAfter = R(`readTable_(TABLES.STAGING).filter(function(s){ return s.importId==='${openRow.importId}'; })[0]`);
if (rulesRun && rulesRun.updated >= 1 && rulesRun.imported >= 1 && openAfter.status === 'Imported' && openAfter.importedTxId) ok('every sync re-checks waiting rows against the current rules: a hand-typed auto-import rule imported its row'); else bad('rules on sync: ' + JSON.stringify([rulesRun, openAfter && openAfter.status]));
// a tick plus a Category is enough: one-subcategory category fills itself, a wide one falls back to "Other" with a note
R(`ingestItems_('Plaid', [{ externalTxId: 'rv1', accountId: 'ACC-007', date: new Date(), rawDescription: 'NANNY ZELLE PAYMENT', amount: 400, pending: false }, { externalTxId: 'rv2', accountId: 'ACC-007', date: new Date(), rawDescription: 'KIDS SHOE OUTLET', amount: 42, pending: false }], importContext_())`);
const revRows = R(`['rv1', 'rv2'].map(function(x){ return readTable_(TABLES.STAGING).filter(function(s){ return s.externalTxId===x; })[0]; })`);
R(`(function(){ var def=TABLES.STAGING; var sh=getOrCreateSheet_(def.sheet);
  var r1=findRowById_(def,'${revRows[0].importId}'); sh.getRange(r1, colIndex_(def,'suggestedCategory')).setValue('Childcare'); sh.getRange(r1, colIndex_(def,'suggestedSubcategory')).setValue(''); sh.getRange(r1, colIndex_(def,'suggestedSpendingType')).setValue(''); sh.getRange(r1, colIndex_(def,'reviewed')).setValue(true);
  var r2=findRowById_(def,'${revRows[1].importId}'); sh.getRange(r2, colIndex_(def,'suggestedCategory')).setValue('Child Expenses'); sh.getRange(r2, colIndex_(def,'suggestedSubcategory')).setValue(''); sh.getRange(r2, colIndex_(def,'suggestedSpendingType')).setValue(''); sh.getRange(r2, colIndex_(def,'reviewed')).setValue(true); })()`);
const revRun = R(`syncAllConnections()`).reviewed;
const rev1 = R(`readTable_(TABLES.STAGING).filter(function(s){ return s.importId==='${revRows[0].importId}'; })[0]`);
const rev2 = R(`readTable_(TABLES.STAGING).filter(function(s){ return s.importId==='${revRows[1].importId}'; })[0]`);
const revTx1 = R(`readTable_(TABLES.TX).filter(function(t){ return t.id==='` + rev1.importedTxId + `'; })[0]`);
const revTx2 = R(`readTable_(TABLES.TX).filter(function(t){ return t.id==='` + rev2.importedTxId + `'; })[0]`);
if (revRun && revRun.imported >= 2 && rev1.status === 'Imported' && revTx1 && revTx1.category === 'Childcare' && revTx1.subcategory === 'Nanny' && revTx1.spendingType === 'Fixed' && rev2.status === 'Imported' && revTx2 && revTx2.subcategory === 'Other' && revTx2.spendingType === 'Flexible' && /subcategory defaulted to Other/.test(rev2.notes)) ok('a sync imports the rows ticked Reviewed?: Childcare fills in Nanny and Fixed by itself; Child Expenses falls back to Other with a note'); else bad('reviewed on sync: ' + JSON.stringify([revRun, rev1 && rev1.status, revTx1 && [revTx1.subcategory, revTx1.spendingType], revTx2 && [revTx2.subcategory, revTx2.spendingType], rev2 && rev2.notes]));
if (/\$G\$5:\$G=TRUE/.test(g.__ss.getRangeByName('LIST_ALL_SUBCATEGORIES').getSheet().getRange(g.__ss.getRangeByName('LIST_ALL_SUBCATEGORIES').getRow(), g.__ss.getRangeByName('LIST_ALL_SUBCATEGORIES').getColumn()).getFormula())) ok('dropdown lists derived from the Categories tab only offer rows ticked Active?'); else bad('derived list ignores Active?');

/* 10b. lender data (Liabilities) → Debts, loan servicer connections, PSLF, month rows */
if (/^Not available: PRODUCTS_NOT_SUPPORTED/.test(R(`readTable_(TABLES.CONN)[0].liabilities`))) ok('a login whose bank offers no Liabilities is marked once on Connections and not asked again'); else bad('liabilities mark: ' + R(`readTable_(TABLES.CONN)[0].liabilities`));
liabilitiesOn = true;
R(`setConnectionField_('CONN-001', 'liabilities', '')`); // as Repair does
const sLi = R(`syncAllConnections()`)[0];
const cardDebt = R(`readTable_(TABLES.DEBTS).filter(function(d){ return d.linkedAccount==='${acc14.id}'; })[0]`);
if (sLi.liabilities === 1 && cardDebt && near(cardDebt.apr, 0.2499) && cardDebt.minPayment === 35 && cardDebt.dueDay >= 1 && cardDebt.dueDay <= 31 && cardDebt.nextDue && typeof cardDebt.nextDue.toISOString === 'function' && cardDebt.loanStatus === 'Current' && /\$200\.00/.test(cardDebt.lastPayment) && cardDebt.feedUpdated && typeof cardDebt.feedUpdated.toISOString === 'function') ok('card APR (purchase rate), minimum payment, due day, next due and last payment written to the linked Debts row'); else bad('card liabilities: ' + JSON.stringify([sLi, cardDebt]));
if (R(`readTable_(TABLES.CONN)[0].liabilities`) === 'Yes' && /1 debt row\(s\) updated from the lender/.test(R(`readTable_(TABLES.CONN)[0].lastResult`)) ) ok('Connections shows the Liabilities feed as available and the sync result counts the debt rows'); else bad('conn liabilities after sync: ' + JSON.stringify(R(`readTable_(TABLES.CONN)[0]`)));
// spending connections ask for liabilities only where the bank supports it; loan servicers ask for liabilities outright
R(`startHostedLink({ mode:'spending' })`);
const spendPayload = g.__fetches.slice(-1)[0].payload;
if (JSON.stringify(spendPayload.products) === '["transactions"]' && JSON.stringify(spendPayload.required_if_supported_products) === '["liabilities"]') ok('spending connections request liabilities only if the institution supports it (institution list not narrowed)'); else bad('spending payload: ' + JSON.stringify(spendPayload));
R(`PropertiesService.getScriptProperties().deleteProperty('PLAID_PENDING_LINK')`);
linkPhase = 2;
R(`startHostedLink({ mode:'loans' })`);
const loanPayload = g.__fetches.slice(-1)[0].payload;
if (JSON.stringify(loanPayload.products) === '["liabilities"]' && !loanPayload.transactions && !loanPayload.required_if_supported_products) ok('loan servicer connections ask Plaid for liabilities only'); else bad('loans payload: ' + JSON.stringify(loanPayload));
R(`writeRows_(tdef_('DEBTS'), [{ id: nextId_(tdef_('DEBTS'), 3), name: 'Student loan — Valerie', debtType: 'Student Loan', owner: 'Valerie', group: 'Student Loans' }])`); // an empty row the owner made
const finLoan = R(`finishHostedLink()`);
if (finLoan.status === 'connected' && finLoan.institution === 'Sample Loan Servicer' && finLoan.accounts.length === 2 && finLoan.accounts.every(a => a.guessType === 'Loan') && finLoan.mode === 'loans' && R(`readTable_(TABLES.CONN).filter(function(c){ return c.id==='${finLoan.connectionId}'; })[0].products`) === 'liabilities') ok('loan servicer connected: two student loans found, recorded as a liabilities connection'); else bad('loan connect: ' + JSON.stringify(finLoan));
const debtsBefore = R(`readTable_(TABLES.DEBTS).length`);
const mapLoan = R(`finishAccountMapping({ connectionId:'${finLoan.connectionId}', institution:'Sample Loan Servicer', owner:'Valerie', mappings: ${JSON.stringify(finLoan.accounts.map(a => ({ externalId: a.externalId, name: a.name, mask: a.mask, type: a.type, subtype: a.subtype, current: a.current, accountId: 'new', importTx: false })))} })`);
const loanDebts = R(`readTable_(TABLES.DEBTS).filter(function(d){ return d.linkedAccount && d.lender==='Sample Loan Servicer' && d.owner==='Valerie'; })`);
if (mapLoan.created === 2 && mapLoan.debts.reused === 1 && mapLoan.debts.created === 1 && R(`readTable_(TABLES.DEBTS).length`) === debtsBefore + 1 && loanDebts.length === 2 && loanDebts.every(d => d.linkedAccount && d.owner === 'Valerie' && d.group === 'Student Loans' && d.debtType === 'Student Loan')) ok('each loan got a Debts row: the owner\'s empty row was reused, one row created, both linked to new Loan accounts'); else bad('loan mapping: ' + JSON.stringify([mapLoan, loanDebts]));
const sLoan = mapLoan.synced;
const byAcc = {}; loanDebts.forEach(d => { byAcc[d.linkedAccount] = d; });
const accSl1 = R(`readTable_(TABLES.ACCOUNTS).filter(function(a){ return a.externalAccountId==='sl1'; })[0]`);
const d1 = accSl1 && byAcc[accSl1.id];
if (sLoan && !sLoan.error && sLoan.balances === 2 && sLoan.liabilities === 2 && d1 && near(d1.apr, 0.055) && d1.minPayment === 120 && d1.originalBalance === 8000 && /Income-Based Repayment · repayment/.test(d1.loanStatus) && d1.nextDue && typeof d1.nextDue.toISOString === 'function' && near(accSl1.currentBalance, 5200)) ok('first sync of the servicer wrote balances to Accounts and rate, minimum payment, original principal, plan and status to Debts'); else bad('loan sync: ' + JSON.stringify([sLoan, d1, accSl1]));
const pslfCols = ['pslfSince', 'pslfEstimated', 'pslfRemaining'].map(k => g.__ss.getSheetByName(SHEETS.DEBTS).getRange(d1.__row, TABLES.DEBTS.columns.findIndex(c => c.key === k) + 1).getFormula());
if (pslfCols.every(f => /^=IF\(/.test(f)) && /UNIQUE\(FILTER\('?Transactions'?!/.test(pslfCols[0]) && /120-/.test(pslfCols[2])) ok('PSLF columns carry their formulas on a row the feed created (payments since the official count, estimate, remaining of 120)'); else bad('pslf formulas: ' + JSON.stringify(pslfCols));
if (g.__ss.getSheetByName(SHEETS.DEBTS).getRange(4, 7).getValue() === 'PSLF Progress (of 120)' && /MINIFS\(/.test(g.__ss.getSheetByName(SHEETS.DEBTS).getRange(5, 7).getFormula())) ok('Debts band shows PSLF progress per person (lowest loan)'); else bad('PSLF KPI missing: ' + g.__ss.getSheetByName(SHEETS.DEBTS).getRange(4, 7).getValue());
// month rows: a missing current-month Plan row is added with last month's target; Budget rows are carried forward
R(`(function(){ const d = tdef_('PLAN'); const sh = ss_().getSheetByName(d.sheet); const cur = monthStart_(new Date()); readTable_(d).filter(function(r){ return r.month instanceof Date && r.month.getTime() === cur.getTime(); }).forEach(function(r){ sh.getRange(r.__row, 1, 1, d.columns.length).setValues([Array(d.columns.length).fill('')]); }); const b = tdef_('BUDGET'); const shb = ss_().getSheetByName(b.sheet); readTable_(b).filter(function(r){ return r.month instanceof Date && r.month.getTime() === cur.getTime(); }).forEach(function(r){ shb.getRange(r.__row, 1, 1, b.columns.length).setValues([Array(b.columns.length).fill('')]); }); })()`); // test-only: blank this month's rows on the mock
const mr = R(`ensureMonthRows_()`);
const curPlan = R(`(function(){ const cur = monthStart_(new Date()); return readTable_(TABLES.PLAN).filter(function(r){ return r.month instanceof Date && r.month.getTime() === cur.getTime(); }); })()`);
const prevTarget = R(`(function(){ const prev = addMonths_(monthStart_(new Date()), -1); const r = readTable_(TABLES.PLAN).filter(function(r){ return r.month instanceof Date && r.month.getTime() === prev.getTime(); })[0]; return r ? r.target : null; })()`);
const curBud = R(`(function(){ const cur = monthStart_(new Date()); return readTable_(TABLES.BUDGET).filter(function(r){ return r.month instanceof Date && r.month.getTime() === cur.getTime(); }).length; })()`);
if (mr.plan === true && curPlan.length === 1 && curPlan[0].target === prevTarget && prevTarget && mr.budget > 0 && curBud === mr.budget) ok('month rows: this month\'s Plan row added with last month\'s target and ' + mr.budget + ' Budget rows carried forward'); else bad('ensureMonthRows_: ' + JSON.stringify([mr, curPlan, prevTarget, curBud]));
const mr2 = R(`ensureMonthRows_()`);
if (mr2.plan === false && mr2.budget === 0) ok('month rows are not added twice'); else bad('ensureMonthRows_ repeated: ' + JSON.stringify(mr2));
// goals panel and reminders on the Dashboard
const goalsSh = g.__ss.getSheetByName(SHEETS.GOALS);
if (goalsSh && goalsSh.getRange('A1').getValue() === 'Financial Goals' && goalsSh.getRange('A4').getValue() === 'Goal 1' && g.__ss.namedRanges.has('GOAL_1') && g.__ss.namedRanges.has('GOAL_5') && g.__ss.getRangeByName('GOAL_1').getSheet().getName() === SHEETS.GOALS && TAB_ORDER.indexOf(SHEETS.GOALS) < 0 && goalsSh.isSheetHidden() && TAB_ORDER[10] === SHEETS.GOALPLAN && TAB_ORDER[9] === SHEETS.MEDICAL) ok('the old Goals tab (hidden, kept) has five large goal boxes named GOAL_1…GOAL_5; Medical Bills follows Debts, then Goals & Progress'); else bad('goals tab: ' + JSON.stringify([goalsSh && goalsSh.getRange('A1').getValue(), g.__ss.namedRanges.has('GOAL_1')]));
const dSh = g.__ss.getSheetByName(SHEETS.FINSUM); // the accounts block opens the Financial Summary
const dB4 = dSh.getRange('B4').getFormula(), dG4 = dSh.getRange('F4').getFormula(), dH4 = dSh.getRange('G4').getFormula();
if (dSh.getRange('A4').getValue() === 'Checking (Independent Bank)' && dSh.getRange('A5').getValue() === 'Savings (Independent Bank)' && dSh.getRange('E4').getValue() === 'Independent Bank' && dSh.getRange('E6').getValue() === 'Capital One' && dSh.getRange('E7').getValue() === 'Total owed on cards' && /SUMPRODUCT\(.*SEARCH\("Independent Bank",'Accounts'.*"Checking"/.test(dB4) && /"Credit Card"/.test(dG4) && /SEARCH\("Elan"/.test(dG4) && /Debts/.test(dH4) && /not connected yet/.test(dH4) && !/SPARKLINE/.test(dSh.getRange('C4').getFormula())) ok('Financial Summary opens with checking, savings and the three cards (owed, due date, total), plain numbers; the Independent Bank card also matches its issuer Elan'); else bad('accounts block: ' + JSON.stringify([dSh.getRange('A4').getValue(), dB4, dG4, dH4]));
(function () { const sp = g.__ss.getSheetByName(SHEETS.SPEND), nr = g.__ss.getRangeByName('DASH_SELECTED_MONTH'), cmp = g.__ss.getRangeByName('SPEND_COMPARE'), ck = g.__ss.getRangeByName('DASH_CHECKLIST');
  if (!g.__ss.getSheetByName('Dashboard') && sp.getRange('A3').getValue() === 'Month' && typeof sp.getRange('B3').getValue().getTime === 'function' && nr && nr.getSheet().getName() === SHEETS.SPEND && /^B3(:B3)?$/.test(nr.getA1Notation()) && sp.getRange('D3').getValue() === 'Compare with' && cmp && cmp.getSheet().getName() === SHEETS.SPEND && cmp.getValue() === SPEND.COMPARE[0] && SPEND.COMPARE.length === 4 && sp.getRange('A' + SPEND.CHECK_BAR).getValue() === 'Monthly Review Checklist' && ck && ck.getSheet().getName() === SHEETS.SPEND && ck.getNumRows() === 8 && fsSh.getRange('A' + FINSUM.MONTHS_CELL.slice(1)).getValue() === 'Averages below cover the last') ok('a new workbook has no Dashboard tab: the Selected Month (B3), Compare with (E3) and the checklist are inputs on the Spending tab under their named ranges; the Financial Summary\'s own controls sit under the accounts block'); else bad('spending inputs: ' + JSON.stringify([!!g.__ss.getSheetByName('Dashboard'), sp.getRange('A3').getValue(), nr && nr.getA1Notation(), cmp && cmp.getValue(), ck && ck.getNumRows()]));
})();
if (TAB_ORDER[0] === SHEETS.TODO && TAB_ORDER[1] === SHEETS.START && TAB_ORDER[2] === SHEETS.FINSUM && TAB_ORDER[3] === SHEETS.SPEND && TAB_ORDER[4] === SHEETS.UTILITIES && TAB_ORDER[5] === SHEETS.GROCERY && TAB_ORDER[6] === SHEETS.GROCHARTS && TAB_ORDER[7] === SHEETS.FUNDS && TAB_ORDER[8] === SHEETS.DEBTS && TAB_ORDER.indexOf(SHEETS.DASH) < 0 && TAB_ORDER.indexOf(SHEETS.REMINDERS) < 0 && TAB_ORDER.indexOf(SHEETS.ACCOUNTS) > TAB_ORDER.indexOf(SHEETS.CONN)) ok('tab order: To-Do & Reminders, Start Here, Financial Summary, Spending, Utilities, Groceries, Grocery Charts, Savings & Reserves, Debts first; Accounts next to Connections'); else bad('tab order: ' + TAB_ORDER.join(' | '));
/* 10d. Expected Income from the paychecks on Income; the automatic flexible target */
const colL = (n) => { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
const expRows = R(`readTable_(TABLES.EXPECT)`);
const expBen = expRows.filter(x => x.person === 'Ben' && x.employer === 'Sample Employer A')[0], expVal = expRows.filter(x => x.person === 'Valerie')[0];
if (expRows.length === 2 && expBen && expVal && expBen.frequency === 'Semimonthly' && expVal.frequency === 'Semimonthly' && expBen.active === true && near(expBen.typicalGross, 3200) && near(expBen.typicalTakeHome, 3200 - (352 + 136 + 244.8 + 185 + 192 + 20)) && /SAMPLE/.test(expBen.notes)) ok('Expected Income rows created from the sample paychecks: semimonthly recognised from the 1st/15th and 5th/20th pay dates, typical amounts from the last three'); else bad('expected income rows: ' + JSON.stringify(expRows));
if (R(`ensureExpectedIncome_().created`) === 0) ok('ensureExpectedIncome_ adds nothing when every employer already has a row'); else bad('expected income duplicated');
/* 2026-11-26: one-off pay (Side Income, Bonus, Reimbursement, Other) on Income never starts a regular paycheck on Expected Income (fictional rows) */
(function () {
  const v = R(`(function () {
    const real = readTable_;
    readTable_ = function (def) {
      const rows = real.apply(this, arguments);
      if (def && def.key === 'INCOME') return rows.concat([
        { id: 'INC-T1', payDate: new Date(2030, 0, 10), person: 'Valerie', employer: 'Sample Gig', incomeType: 'Side Income', gross: 300, takeHome: 300, notes: '' },
        { id: 'INC-T2', payDate: new Date(2030, 0, 12), person: 'Ben', employer: 'Sample Bonus Co', incomeType: 'Bonus', gross: 500, takeHome: 400, notes: '' }]);
      return rows;
    };
    let res;
    try { res = ensureExpectedIncome_(); } finally { readTable_ = real; }
    return { made: res.created, skipped: res.skipped.map(x => x.employer), types: ['Salary', 'Hourly Wages', 'Commission', '', null, 'Side Income', 'Bonus', 'Reimbursement', 'Other', 'side income', 'salary', 'Freelance'].map(isRegularIncomeType_) };
  })()`);
  if (v.made === 0 && JSON.stringify(v.skipped) === JSON.stringify(['Sample Gig', 'Sample Bonus Co']) && JSON.stringify(v.types) === JSON.stringify([true, true, true, true, true, false, false, false, false, false, true, true])) ok('one-off pay (Side Income, Bonus, Reimbursement, Other, in any capitals) on Income does not start a regular paycheck on Expected Income and is named as skipped; Salary, Hourly Wages, Commission, a blank type or a type typed by hand do');
  else bad('one-off income made expected rows: ' + JSON.stringify(v));
})();
const fundRows = R(`readTable_(TABLES.FUNDS)`);
const backedFunds = fundRows.filter(f => f.backingAccount);
if (backedFunds.length >= 6 && backedFunds.some(f => f.backingAccount === 'ACC-008' && f.fundType === 'Emergency Fund') && backedFunds.some(f => f.backingAccount === 'ACC-012' && f.fundType === 'Retirement') && !backedFunds.some(f => f.backingAccount === 'ACC-007' || f.backingAccount === 'ACC-010') && R(`ensureFunds_().created`) === 0) ok('a Savings & Reserves row is created for every savings, investment, retirement and HSA account, backed by it, once'); else bad('ensureFunds_: ' + JSON.stringify(backedFunds.map(f => [f.name, f.fundType, f.backingAccount])));
const fundCurF = g.__ss.getSheetByName(SHEETS.FUNDS).getRange(TABLES.FUNDS.firstRow, TABLES.FUNDS.columns.findIndex(c => c.key === 'current') + 1).getFormula();
if (/Accounts/.test(fundCurF) && /MATCH\(/.test(fundCurF)) ok('a backed fund shows its account\'s live balance'); else bad('fund current formula: ' + fundCurF);
const fsAvgF = g.__ss.getSheetByName(SHEETS.FINSUM).getRange('B' + FINSUM.INCOME_BEN).getFormula();
const fsB4 = g.__ss.getSheetByName(SHEETS.FINSUM).getRange('B' + FINSUM.WINDOW_ROW).getFormula(), fsD4 = g.__ss.getSheetByName(SHEETS.FINSUM).getRange('D' + FINSUM.WINDOW_ROW).getFormula();
const fsH4 = g.__ss.getSheetByName(SHEETS.FINSUM).getRange('H' + FINSUM.WINDOW_ROW).getFormula(), fsHist = g.__ss.getSheetByName(SHEETS.FINSUM).getRange('A' + FINSUM.HIST_FIRST).getFormula();
if (/SUMIFS\('Expected Income'!/.test(fsAvgF) && !/\$D\$15/.test(fsAvgF) && /<\$H\$15\)/.test(fsB4) && /^=DATEDIF\(\$C\$15,\$B\$15,"M"\)\+1$/.test(fsD4) && /MINIFS\('Income'!\$B\$5:\$B/.test(fsH4) && /MINIFS\('Transactions'!\$B\$5:\$B/.test(fsH4) && /DAY\(di\)<=3/.test(fsH4)
    && /SORT\(FILTER\('Monthly Summary'!/.test(fsHist) && />=\$H\$15/.test(fsHist) && /No full month on record yet/.test(fsHist)) ok('Income by Person is the typical month from Expected Income (no month in it); the Financial Summary averages cover full months only (window cells on row 15: last and first month, months in it, the first full month from the earliest paycheck and transaction); Month by month lists only full months with something recorded'); else bad('summary average formula: ' + [fsAvgF.slice(0, 120), fsB4.slice(0, 80), fsD4.slice(0, 80)].join(' | '));
(function () {
  const inc = `[{ payDate: new Date(2026, 9, 30), takeHome: 100 }, { payDate: new Date(2026, 10, 6), takeHome: 900 }]`;
  const txr = `[{ date: new Date(2026, 10, 2), amount: 5, type: 'Expense' }, { date: new Date(2026, 8, 1), amount: 5, type: 'Expense', isDeleted: true }]`;
  const mk2 = (d) => d.getFullYear() + '-' + (d.getMonth() + 1);
  const w = (y, m, d, n) => { const r = R(`summaryWindow_(${inc}, ${txr}, new Date(${y}, ${m}, ${d}), ${n})`); return [mk2(r.start), mk2(r.end), r.months, r.provisional, r.firstFull ? mk2(r.firstFull) : null].join(' '); };
  const none = R(`summaryWindow_([], [], new Date(2026, 10, 27), 3)`);
  if (w(2026, 10, 27, 3) === '2026-11 2026-11 1 true 2026-11' && w(2026, 11, 5, 3) === '2026-11 2026-11 1 false 2026-11' && w(2027, 1, 10, 3) === '2026-11 2027-1 3 false 2026-11' && w(2027, 5, 10, 3) === '2027-3 2027-5 3 false 2026-11' && w(2027, 5, 10, 1) === '2027-5 2027-5 1 false 2026-11'
    && none.provisional === true && none.months === 1 && none.firstFull === null) ok('the averages window: paychecks from Oct 30 and transactions from Nov 2 make November the first full month; during November it is the month so far (provisional), in December it is November alone, later the last N full months, never before the first full month; deleted rows ignored; with nothing recorded it is the month so far');
  else bad('summaryWindow_: ' + JSON.stringify([w(2026, 10, 27, 3), w(2026, 11, 5, 3), w(2027, 1, 10, 3), w(2027, 5, 10, 3), w(2027, 5, 10, 1), none]));
})();
const gf = (ds) => R(`guessPayFrequency_(${JSON.stringify(ds)}.map(function(s){ return new Date(s + 'T00:00:00'); })).frequency`);
if (gf(['2026-01-02','2026-01-16','2026-01-30','2026-02-13']) === 'Biweekly' && gf(['2026-01-15','2026-01-31','2026-02-13','2026-02-27','2026-03-13','2026-03-31']) === 'Semimonthly' && gf(['2026-01-30','2026-02-27','2026-03-31']) === 'Monthly' && gf(['2026-01-02','2026-01-09','2026-01-16']) === 'Weekly' && gf(['2026-01-02']) === 'Biweekly') ok('pay frequency guessed from pay-date gaps (weekly, biweekly, semimonthly, monthly; one date → biweekly)'); else bad('guessPayFrequency_: ' + [gf(['2026-01-02','2026-01-16','2026-01-30','2026-02-13']), gf(['2026-01-15','2026-01-31','2026-02-13','2026-02-27','2026-03-13','2026-03-31']), gf(['2026-01-30','2026-02-27','2026-03-31']), gf(['2026-01-02','2026-01-09','2026-01-16'])].join(','));
const planSh = g.__ss.getSheetByName(SHEETS.PLAN), planDef = TABLES.PLAN;
const fAuto = planSh.getRange(planDef.firstRow, planDef.columns.findIndex(c => c.key === 'autoTarget') + 1).getFormula(), fAvail = planSh.getRange(planDef.firstRow, planDef.columns.findIndex(c => c.key === 'available') + 1).getFormula(), fExp = planSh.getRange(planDef.firstRow, planDef.columns.findIndex(c => c.key === 'expectedIncome') + 1).getFormula();
const effCol = colL(planDef.columns.findIndex(c => c.key === 'effectiveTarget') + 1);
if (/Expected Income/.test(fExp) && fAvail.indexOf('$' + effCol + planDef.firstRow) >= 0 && /Recurring Payments/.test(planSh.getRange(planDef.firstRow, planDef.columns.findIndex(c => c.key === 'bills') + 1).getFormula()) && fAuto.indexOf('-') > 0) ok('Monthly Plan: expected take-home, bills, debt payments and planned savings feed the automatic target; Amount Available uses the target in use'); else bad('plan formulas: ' + JSON.stringify([fExp, fAvail, fAuto]));
const pim = (f, last, ms) => R(`paydaysInMonth_('${f}', ${last ? "new Date('" + last + "T00:00:00')" : 'null'}, new Date('${ms}T00:00:00'))`);
if (pim('Biweekly', '2026-11-06', '2026-11-01') === 2 && pim('Biweekly', '2026-11-06', '2027-01-01') === 3 && pim('Biweekly', '2026-11-06', '2026-10-01') === 2 && pim('Weekly', '2026-11-06', '2026-11-01') === 4 && pim('Semimonthly', '2026-11-06', '2026-11-01') === 2 && near(pim('Biweekly', null, '2026-11-01'), 26 / 12)) ok('paydays per month counted from the pay cycle: biweekly from Nov 6 gives 2 in November, 3 in January, the yearly average until a pay date exists'); else bad('paydaysInMonth_: ' + [pim('Biweekly', '2026-11-06', '2026-11-01'), pim('Biweekly', '2026-11-06', '2027-01-01'), pim('Biweekly', '2026-11-06', '2026-10-01'), pim('Weekly', '2026-11-06', '2026-11-01')].join(','));
// across the March clock change (run in America/Detroit whatever this machine's zone is): a biweekly payday on
// March 3, 2027 gives March 3, 17 and 31, although March 3 → 31 is 27.96 days of milliseconds
(function () {
  const code = 'const vm=require("vm"),fs=require("fs");const c=vm.createContext({});vm.runInContext(fs.readFileSync(' + JSON.stringify(path.join(SRC_DIR, 'Export.gs')) + ',"utf8"),c);' +
    'console.log(vm.runInContext("paydaysInMonth_(\'Biweekly\', new Date(2027,2,3), new Date(2027,2,1))",c))';
  const out = require('child_process').execFileSync(process.execPath, ['-e', code], { env: Object.assign({}, process.env, { TZ: 'America/Detroit' }) }).toString().trim();
  if (out === '3') ok('paydays per month count whole days, so the March clock change does not drop a payday (3 in March 2027 from March 3)'); else bad('paydaysInMonth_ across DST: ' + out);
})();
if (/INT\(\(me-N\(/.test(fExp) && /\/14\)/.test(fExp) && /SUMPRODUCT/.test(fExp)) ok('Monthly Plan expected take-home counts each source\'s paydays in that month'); else bad('expectedIncome formula: ' + fExp);
const reviewF = spSh0.getRange('A' + SPEND.REVIEW_LINE).getFormula();
if (/HYPERLINK\("#gid=\d+"/.test(reviewF) && /'Import Staging'!\$Q\$5:\$Q/.test(reviewF) && /waiting for your review/.test(reviewF) && TAB_ORDER.indexOf(SHEETS.STAGING) === TAB_ORDER.indexOf(SHEETS.TX) + 1 && spSh0.cfRules.some(r => /waiting for your review/.test(r.formula || JSON.stringify(r)))) ok('Spending row 4 is a full-width banner counting staged rows, linking to Import Staging; the tab sits right after Transactions'); else bad('review banner: ' + JSON.stringify([reviewF.slice(0, 120), TAB_ORDER.indexOf(SHEETS.STAGING), TAB_ORDER.indexOf(SHEETS.TX)]));
const childCare = fsSh.getRange('B' + FINSUM.CHILD_CARE).getFormula(), childAvg = fsSh.getRange('C' + FINSUM.CHILD_OTHER).getFormula();
const catsRows = R(`readTable_(TABLES.CATS)`);
if (/Children/.test(fsSh.getRange('A' + FINSUM.CHILD_BAR).getValue()) && /"Childcare"/.test(childCare) && /"Expense"/.test(childCare) && /"Refund"/.test(childCare) && /"Child Expenses"/.test(childAvg) && /\$D\$15/.test(childAvg) && fsSh.getRange('B' + FINSUM.CHILD_ALL).getFormula() === '=B' + FINSUM.CHILD_CARE + '+B' + FINSUM.CHILD_OTHER && fsSh.getRange('A' + FINSUM.NW_BAR).getValue() === 'Net worth'
  && catsRows.some(c => c.category === 'Childcare' && c.subcategory === 'Nanny') && !catsRows.some(c => c.category === 'Child Expenses' && c.subcategory === 'Child Care') && TAXONOMY_CATS.indexOf('Childcare') === TAXONOMY_CATS.indexOf('Child Expenses') - 1) ok('Childcare is its own category (Nanny, Daycare / Preschool, …); the Financial Summary shows childcare, other child expenses and the two combined above Net worth'); else bad('children block: ' + JSON.stringify([fsSh.getRange('A' + FINSUM.CHILD_BAR).getValue(), childCare.slice(0, 80)]));
/* Payoff planner: shared math (PayoffMath.html), context, save, plan formula */
(function () {
  const mathSrc = fs.readFileSync(path.join(SRC_DIR, 'PayoffMath.html'), 'utf8').replace(/<\/?script>/g, '');
  vm.runInContext(mathSrc, ctx, { filename: 'PayoffMath.html' });
  const PM = vm.runInContext('PayoffMath', ctx);
  const s0 = new Date(2026, 11, 1);
  const a = PM.simulateOne({ balance: 1000, apr: 0, minPayment: 100 }, 100, s0);
  const b = PM.simulateOne({ balance: 1000, apr: 0.12, minPayment: 1000 }, 1000, s0);
  const c = PM.simulateOne({ balance: 1000, apr: 0.24, minPayment: 10 }, 10, s0);
  const dP = PM.simulateOne({ balance: 1200, apr: 0.12, interestPaused: true, pausedUntil: null }, 100, s0);
  const dU = PM.simulateOne({ balance: 1200, apr: 0.12, interestPaused: true, pausedUntil: new Date(2027, 1, 1).getTime() }, 100, s0);
  if (a.paidOff && a.months === 10 && a.interest === 0 && a.payoffDate.getMonth() === 8 && b.paidOff && b.months === 2 && near(b.interest, 10 + (10 * 0.01), 0.01) && !c.paidOff && c.months === PM.MAX_MONTHS && dP.paidOff && dP.interest === 0 && dP.months === 12 && dU.interest > 0 && dU.interest < 60 && dU.months > dP.months) ok('payoff math: 0% loan pays in balance/payment months; interest accrues monthly; a payment below the interest never pays off; an interest pause counts 0 until its end date'); else bad('payoff math one: ' + JSON.stringify([a.months, a.interest, b.months, b.interest, c.paidOff, dP.months, dP.interest, dU.interest]));
  const two = [{ id: 'D1', name: 'Card', balance: 3000, apr: 0.24, minPayment: 90 }, { id: 'D2', name: 'Car', balance: 6000, apr: 0.06, minPayment: 200 }];
  const cmpA = PM.compareAll(two, 200, 'Avalanche', s0);
  const cmpS = PM.compareAll(two, 200, 'Snowball', s0);
  const firstA = cmpA.plan.perDebt[0].id, firstS = cmpS.plan.perDebt[0].id;
  if (cmpA.base.paidOff && cmpA.plan.paidOff && cmpA.plan.months < cmpA.base.months && cmpA.interestSaved > 0 && firstA === 'D1' && firstS === 'D1' && cmpA.plan.interest <= cmpS.plan.interest && cmpA.plan.totals[cmpA.plan.totals.length - 1] === 0) ok('payoff math all: the pool plus rollover clears both debts sooner with less interest; Avalanche targets the 24% card and never costs more interest than Snowball'); else bad('payoff math all: ' + JSON.stringify([cmpA.base.months, cmpA.plan.months, cmpA.interestSaved, firstA, firstS, cmpA.plan.interest, cmpS.plan.interest]));
  const one = PM.compareOne({ balance: 7900, apr: 0.0897, minPayment: 286.47 }, 100, s0);
  if (one.base.paidOff && one.plan.paidOff && one.monthsSaved > 0 && one.interestSaved > 0 && one.plan.balances.length === one.plan.months + 1) ok('payoff math compareOne: an extra payment shortens the loan and saves interest; the balance series matches the months'); else bad('compareOne: ' + JSON.stringify([one.base.months, one.plan.months, one.monthsSaved, one.interestSaved]));
  const pc = R(`getPayoffContext()`);
  const d0 = pc.debts.filter(d => d.minPayment > 0)[0];
  if (pc.debts.length >= 2 && d0 && typeof pc.start === 'number' && pc.settings.method === 'Avalanche' && pc.settings.extraAll === 0 && pc.debts.every(d => typeof d.balance === 'number' && typeof d.apr === 'number')) ok('getPayoffContext: debts with balances, rates and minimums as numbers; household plan empty by default'); else bad('payoff context: ' + JSON.stringify([pc.debts.length, pc.settings, d0]));
  const saved = R(`savePayoffPlan({ mode: 'one', debtId: '${d0.id}', extra: 75 })`);
  const rowAfter = R(`readTable_(TABLES.DEBTS).filter(function(d){ return d.id==='${d0.id}'; })[0]`);
  const savedAll = R(`savePayoffPlan({ mode: 'all', extra: 150, method: 'Snowball' })`);
  if (saved.debts.filter(d => d.id === d0.id)[0].plannedExtra === 75 && rowAfter.plannedExtra === 75 && savedAll.settings.extraAll === 150 && savedAll.settings.method === 'Snowball' && g.__ss.getRangeByName('SETTING_DEBT_EXTRA_ALL').getValue() === 150) ok('savePayoffPlan writes a debt\'s Planned Extra Payment and the household plan on App Setup'); else bad('savePayoffPlan: ' + JSON.stringify([saved.debts.filter(d => d.id === d0.id)[0], rowAfter.plannedExtra, savedAll.settings]));
  R(`savePayoffPlan({ mode: 'one', debtId: '${d0.id}', extra: 0 })`); R(`savePayoffPlan({ mode: 'all', extra: 0, method: 'Avalanche' })`);
  const planDef = vm.runInContext('TABLES.PLAN', ctx);
  const dpF = planDef.columns.filter(c => c.key === 'debtPayments')[0].f;
  if (/\[DEBTS\.plannedExtra\]/.test(dpF) && /SETTING_DEBT_EXTRA_ALL/.test(dpF)) ok('Monthly Plan debt payments add the planned extras and the household plan amount'); else bad('plan formula: ' + dpF);
  if (R(`(function(){ showPayoffPlanner(); return true; })()`) === true) ok('Payoff planner dialog opens from a template that includes PayoffMath'); else bad('showPayoffPlanner failed');
})();
/* cards: what is owed includes charges still pending at the bank (2026-11-16) */
(function () {
  const fsAcc = ss.getSheetByName(SHEETS.FINSUM);
  const r = vm.runInContext('FINSUM.ACCT_FIRST', ctx);
  const gF = fsAcc.getRange('F' + r).getFormula(), hF = fsAcc.getRange('G' + r).getFormula();
  const p = vm.runInContext(`(function () { const d = (n) => new Date(2030, 0, 20 - n); return cardPending_([
    { pending: true, status: 'Needs Review', accountId: 'C1', amount: 60, date: d(1) },
    { pending: true, status: 'Imported', accountId: 'C1', amount: 15.99, date: d(2) },
    { pending: true, status: 'Ready', accountId: 'C1', amount: -20, date: d(1) },
    { pending: true, status: 'Superseded', accountId: 'C1', amount: 99, date: d(1) },
    { pending: true, status: 'Removed', accountId: 'C1', amount: 99, date: d(1) },
    { pending: false, status: 'Needs Review', accountId: 'C1', amount: 999, date: d(1) },
    { pending: true, status: 'Needs Review', accountId: 'C1', amount: 50, date: d(11) },
    { pending: true, status: 'Needs Review', accountId: 'C1', amount: 7, date: d(10) },
    { pending: true, status: 'Needs Review', accountId: 'C2', amount: 500, date: d(1) }], ['C1'], new Date(2030, 0, 20, 15, 30)); })()`, ctx);
  if (/'Import Staging'!/.test(gF) && /"Superseded"/.test(gF) && /TODAY\(\)-10/.test(gF) && /^=LET\(b,/.test(gF) && /pending/.test(hF) && p === 62.99) ok('each card on the Financial Summary shows its posted balance plus charges still pending at the bank, read from Import Staging whether reviewed or not (superseded, removed, posted, other cards and pending rows older than 10 calendar days left out, exactly 10 kept as in TODAY()-10; payments take away), and says how much is pending');
  else bad('card pending: ' + JSON.stringify([gF.slice(0, 160), p]));
})();
/* calendar: bills, paychecks, utilities and card minimums for one month (2026-11-16) */
(function () {
  const r = vm.runInContext(`(function () {
    const D = (y, m, d) => new Date(y, m - 1, d);
    const src = {
      accounts: [{ id: 'A1', name: 'Checking', accountType: 'Checking' }, { id: 'C1', name: 'Card X', accountType: 'Credit Card' }],
      recur: [
        { id: 'R1', name: 'Rent', active: true, amount: 1000, frequency: 'Monthly', dueDay: 1, category: 'Housing', subcategory: 'Mortgage or Rent', accountId: 'A1' },
        { id: 'R2', name: 'Stream A', active: true, amount: 10, frequency: 'Monthly', dueDay: 11, category: 'Personal', subcategory: 'Subscriptions', accountId: 'C1', autoPay: true },
        { id: 'R3', name: 'Stream B', active: true, amount: 50, frequency: 'Monthly', dueDay: 11, category: 'Personal', subcategory: 'Subscriptions', accountId: 'C1' },
        { id: 'R4', name: 'Sitter', active: true, amount: 200, frequency: 'Weekly', nextPayment: D(2030, 1, 4), category: 'Childcare', subcategory: 'Nanny' },
        { id: 'R5', name: 'Car loan', active: true, amount: 250, frequency: 'Monthly', dueDay: 31, category: 'Debt Payments', subcategory: 'Auto Loan Payment' },
        { id: 'R6', name: 'No date', active: true, amount: '', frequency: 'Monthly', dueDay: '' },
        { id: 'R7', name: 'Yearly', active: true, amount: 120, frequency: 'Annual', nextPayment: D(2029, 3, 9) },
        { id: 'R8', name: 'Off', active: false, amount: 5, frequency: 'Monthly', dueDay: 2 },
        { id: 'R9', name: 'Loan', active: true, amount: 75, frequency: 'Monthly', dueDay: 21, category: 'Debt Payments', subcategory: 'Other Debt Payment', notes: 'Pays D5 with escrow' },
        { id: 'R10', name: 'Power', active: true, amount: 100, frequency: 'Monthly', dueDay: 2, category: 'Housing', subcategory: 'Electric' },
      ],
      debts: [
        { id: 'D1', name: 'Old card', minPayment: 40, dueDay: 14, latestBalance: 900 },
        { id: 'D2', name: 'Car', minPayment: 250, dueDay: 31, latestBalance: 5000 },
        { id: 'D3', name: 'Paid off', minPayment: 30, dueDay: 5, latestBalance: 0 },
        { id: 'D4', name: 'Late card', minPayment: 50, dueDay: 25, latestBalance: 700 },
        { id: 'D5', name: 'Named loan', minPayment: 60, dueDay: 20, latestBalance: 700 },
      ],
      util: [
        { id: 'U1', utility: 'Gas', provider: 'GasCo', dueDate: D(2029, 3, 5), amount: 90, status: 'Paid' },
        { id: 'U2', utility: 'Gas', provider: 'GasCo', dueDate: D(2030, 2, 5), amount: 70, status: 'Paid' },
        { id: 'U5', utility: 'Water', provider: 'Old', dueDate: D(2029, 11, 5), amount: 40, status: 'Paid' },
        { id: 'U3', utility: 'Electric', provider: 'PowerCo', dueDate: D(2030, 3, 2), amount: 120, status: 'Due' },
        { id: 'U4', utility: 'Electric', provider: 'PowerCo', dueDate: D(2030, 2, 2), amount: 100, status: 'Paid' },
      ],
      expect: [
        { id: 'E1', person: 'Ben', employer: 'Job A', frequency: 'Biweekly', typicalTakeHome: 1500, active: true, lastPayDate: D(2030, 3, 9) },
        { id: 'E2', person: 'Valerie', employer: 'Job B', frequency: 'Weekly', typicalTakeHome: 200, active: true, lastPayDate: '' },
      ],
      income: [
        { id: 'I0', person: 'Ben', employer: 'Job A', payDate: D(2030, 2, 8), takeHome: 1500 },
        { id: 'I00', person: 'Ben', employer: 'Job A', payDate: D(2030, 2, 22), takeHome: 1500 },
        { id: 'I1', person: 'Ben', employer: 'Job A', payDate: D(2030, 3, 9), takeHome: 1490 },
        { id: 'I2', person: 'Ben', employer: 'Bonus Co', payDate: D(2030, 3, 12), takeHome: 300 },
      ],
      tx: [
        { id: 'T1', date: D(2030, 2, 27), type: 'Expense', category: 'Housing', subcategory: 'Mortgage or Rent', amount: 600, isDeleted: false },
        { id: 'T2', date: D(2030, 3, 3), type: 'Expense', category: 'Housing', subcategory: 'Mortgage or Rent', amount: 400, isDeleted: false },
        { id: 'T3', date: D(2030, 3, 11), type: 'Expense', category: 'Personal', subcategory: 'Subscriptions', amount: 49.5, isDeleted: false },
        { id: 'T4', date: D(2030, 3, 2), type: 'Expense', category: 'Childcare', subcategory: 'Nanny', amount: 190, isDeleted: false },
        { id: 'T5', date: D(2030, 3, 10), type: 'Debt Payment', debtId: 'D1', amount: 40, isDeleted: false },
        { id: 'T6', date: D(2030, 3, 1), type: 'Expense', category: 'Housing', subcategory: 'Mortgage or Rent', amount: 1000, isDeleted: false, notes: 'Recorded automatically · REC' },
        { id: 'T7', date: D(2030, 3, 3), type: 'Expense', category: 'Childcare', subcategory: 'Nanny', amount: 999, isDeleted: true },
        { id: 'T8', date: D(2030, 2, 27), type: 'Debt Payment', debtId: 'D4', amount: 50, isDeleted: false },
        { id: 'T9', date: D(2030, 3, 15), type: 'Expense', category: 'Childcare', subcategory: 'Nanny', amount: 20, isDeleted: false },
      ],
    };
    const mar = calendarMonth_(2030, 2, src, D(2030, 3, 15), { 'R4|2030-03-08': '2030-03-10' });
    mar.jan = calendarMonth_(2030, 0, src, D(2030, 3, 15), {});
    return mar;
  })()`, ctx);
  const by = (k) => r.items.filter(it => it.key.indexOf(k) === 0);
  const one = (k) => by(k)[0] || {};
  const errs = [];
  const want = (c, m) => { if (!c) errs.push(m); };
  want(r.label === 'March 2030' && r.daysInMonth === 31 && r.firstWeekday === 5, 'month frame');
  want(one('R1').status === 'paid' && one('R1').paidAmount === 1000, 'rent paid in two parts, automatic entry ignored');
  want(one('R2').status === 'late' && one('R3').status === 'paid', 'shared subscriptions matched by amount');
  want(one('R2').onCard && /charged to Card X/.test(one('R2').detail) && /auto-pay/.test(one('R2').detail), 'card and auto-pay detail');
  const sit = by('R4|');
  want(sit.map(i => i.date).join() === '2030-03-01,2030-03-08,2030-03-15,2030-03-22,2030-03-29', 'weekly on the weekday of Next Payment Date: ' + sit.map(i => i.date));
  want(sit[0].status === 'paid' && sit[1].status === 'checked' && sit[2].status === 'partial' && sit[3].status === 'due', 'weekly statuses: ' + sit.map(i => i.status));
  want(one('R5').date === '2030-03-31', 'due day 31 kept in a 31-day month');
  want(by('R6').length === 0 && r.notShown.some(t => /No date/.test(t)), 'undated bill listed as not shown');
  want(one('R7').date === '2030-03-09' && by('R8').length === 0, 'annual bill on its month; inactive left out');
  want(one('D1').status === 'paid' && by('D2').length === 0 && by('D3').length === 0, 'debt minimums: paid, covered by a recurring row, paid off');
  want(one('D4').status === 'due' && by('D5').length === 0, 'a late payment last month does not pay this month; a debt named by a Recurring row is not shown twice');
  want(by('R10').length === 0, 'a utility on Utility Bills is not shown again from Recurring Payments');
  const jan = r.jan.items;
  want(jan.filter(i => i.kind !== 'pay' && i.status === 'past').length > 0 && !jan.some(i => i.status === 'late') && r.jan.totals.stillToPay === 0 && r.jan.totals.lateCount === 0, 'items more than a month back with no payment are history, not still to pay');
  want(one('U3').status === 'paid' === false && one('U3').status === 'late' && one('U3').amount === 120, 'real utility bill');
  const gas = by('UTIL:Gas');
  want(by('UTIL:Water').length === 0 && gas.length === 1 && gas[0].amount === 90 && gas[0].estimate && gas[0].date === '2030-03-05' && /same month last year/.test(gas[0].detail), 'gas estimated from the same month last year: ' + JSON.stringify(gas));
  const pay = by('E1|');
  want(pay.length === 2 && pay[0].date === '2030-03-09' && pay[0].status === 'received' && pay[0].amount === 1490 && pay[1].date === '2030-03-22' && pay[1].status === 'expected' && pay[1].amount === 1500, 'biweekly pay received a day late, next one expected: ' + JSON.stringify(pay));
  want(one('I2').status === 'received' && one('I2').amount === 300, 'one-off income shown');
  want(r.notShown.some(t => /Job B/.test(t)), 'paycheck with no history listed as not shown');
  want(r.totals.comingIn === 3290 && r.totals.stillComingIn === 1500, 'pay totals ' + JSON.stringify(r.totals));
  const bills = r.items.filter(i => i.kind !== 'pay').reduce((s, i) => s + (i.amount || 0), 0);
  want(Math.abs(r.totals.bills - bills) < 0.001 && r.totals.billsOnCards === 60, 'bill totals ' + JSON.stringify(r.totals));
  want(r.totals.stillToPay === 10 + 200 * 3 - 20 + 250 + 120 + 120 + 90 + 50 + 75 && r.totals.lateCount === 4 && r.totals.lateAmount === 10 + 120 + 120 + 90, 'still to pay ' + JSON.stringify(r.totals) + ' ' + r.items.filter(i=>i.kind!=='pay').map(i=>i.key+':'+i.status+':'+i.amount).join(' '));
  const anc = vm.runInContext(`(function () { const D = (y, m, d) => new Date(y, m - 1, d);
    const mo = calPayAnchor_([D(2030, 10, 1), D(2030, 9, 1), D(2030, 7, 31), D(2030, 7, 1), D(2030, 6, 1), D(2030, 5, 1)], 'Monthly');
    const bi = calPayAnchor_([D(2030, 11, 1), D(2030, 10, 25), D(2030, 10, 11), D(2030, 9, 27)], 'Biweekly');
    return [mo.getDate(), bi.getMonth() + 1, bi.getDate()]; })()`, ctx);
  want(anc[0] === 1 && anc[1] === 10 && anc[2] === 25, 'payday anchor ignores a weekend-shifted monthly pay and an off-cycle bonus: ' + anc);
  const keys = r.items.map(i => i.key);
  want(keys.length === new Set(keys).size, 'item keys unique');
  if (!errs.length) ok('bills & paychecks calendar: bills on their due days (weekly ones on the weekday of Next Payment Date), paychecks counted from the last pay date, utility estimates, card minimums not already a bill, paid from Transactions (rent in parts, shared categories by amount, automatic entries ignored), hand ticks, totals');
  else bad('calendar: ' + errs.join(' | '));
})();
/* calendar: a utility billed every three months shows only in the months it is due (2026-12-04, fictional) */
{
  const q = vm.runInContext(`(function () { const D = (y, m, d) => new Date(y, m - 1, d);
    const util = [
      { id: 'W1', utility: 'Water & Sewer', provider: 'Example City', dueDate: D(2026, 1, 8), amount: 180, status: 'Paid' },
      { id: 'W2', utility: 'Water & Sewer', provider: 'Example City', dueDate: D(2026, 4, 16), amount: 220, status: 'Paid' },
      { id: 'W3', utility: 'Water & Sewer', provider: 'Example City', dueDate: D(2026, 7, 16), amount: 210, status: 'Paid' },
      { id: 'W4', utility: 'Water & Sewer', provider: 'Example City', dueDate: D(2026, 10, 13), amount: 200, status: 'Paid' },
      { id: 'G1', utility: 'Gas', provider: 'GasCo', dueDate: D(2026, 9, 3), amount: 30, status: 'Paid' },
      { id: 'G2', utility: 'Gas', provider: 'GasCo', dueDate: D(2026, 10, 5), amount: 31, status: 'Paid' },
      { id: 'G3', utility: 'Gas', provider: 'GasCo', dueDate: D(2026, 11, 3), amount: 33, status: 'Paid' } ];
    const est = (y, m, today, k) => calendarMonth_(y, m - 1, { util: util }, today, {}).items.filter(i => i.key.indexOf('UTIL:' + k) === 0);
    return { dec: est(2026, 12, D(2026, 12, 4), 'Water'), jan: est(2027, 1, D(2026, 12, 4), 'Water'), feb: est(2027, 2, D(2026, 12, 4), 'Water'),
      apr: est(2027, 4, D(2026, 12, 4), 'Water'), janLate: est(2027, 1, D(2027, 1, 20), 'Water'), gasDec: est(2026, 12, D(2026, 12, 4), 'Gas'),
      cyc: [calUtilCycle_(util.slice(0, 4)), calUtilCycle_(util.slice(4)), calUtilCycle_(util.slice(2, 4)),
        calUtilCycle_(util.slice(0, 4).concat([{ dueDate: D(2026, 10, 20) }, { dueDate: D(2026, 4, 26) }]).sort((a, b) => a.dueDate - b.dueDate)),
        calUtilCycle_([{ dueDate: D(2026, 1, 5) }, { dueDate: D(2026, 3, 5) }, { dueDate: D(2026, 6, 5) }]),
        calUtilCycle_([{ dueDate: D(2026, 1, 5) }, { dueDate: D(2026, 3, 5) }, { dueDate: D(2026, 5, 5) }]),
        calUtilCycle_([{ dueDate: D(2026, 1, 5) }, { dueDate: D(2026, 3, 5) }, { dueDate: D(2026, 5, 5) }, { dueDate: D(2026, 7, 5) }])] };
  })()`, ctx);
  if (q.dec.length === 0 && q.feb.length === 0 && q.jan.length === 1 && q.jan[0].date === '2027-01-13' && q.jan[0].amount === 180 && /billed every 3 months/.test(q.jan[0].detail)
    && q.apr.length === 1 && q.apr[0].date === '2027-04-13' && q.janLate.length === 1 && q.gasDec.length === 1 && q.cyc.join() === '3,1,1,3,1,1,2')
    ok('calendar: a utility billed every three months (learnt from evenly spaced bills) is estimated only in the months it is due, still shown when its bill is a few days late; a correction in the same month is not a new bill; every two months needs four bills (three could be a monthly bill with gaps); monthly bills, two bills, or uneven gaps stay monthly');
  else bad('calendar utility cycle: ' + JSON.stringify(q));
}
/* 2026-12-04: weeks run Sunday to Saturday, and a first week clipped to the month start ends on its own Saturday */
{
  const sw = TABLES.PLAN.columns.filter(c => c.key === 'suggestedWeek')[0].f, sp = TABLES.PLAN.columns.filter(c => c.key === 'spentWeek')[0].f;
  if (/wsun,TODAY\(\)-WEEKDAY\(TODAY\(\),1\)\+1,ws,MAX\(wsun,ms\),we,MIN\(wsun\+6,me\)/.test(sw) && /WEEKDAY\(TODAY\(\),1\)/.test(sp) && !/WEEKDAY\([^)]*\),2\)/.test(sw + sp))
    ok('weekly guidance: weeks start on Sunday, and the first week of a month that starts mid-week ends on its Saturday (Dec 1–5 is 5 days, not Dec 1–7)');
  else bad('weekly guidance formula: ' + sw.slice(0, 200));
}
/* calendar: a card paid off from the paychecks (2026-11-17): the balance is a bill on the next payday, payments
   already made are faded notes, the due date is a reminder; late Venmo childcare counts for the Friday before it */
(function () {
  const r = vm.runInContext(`(function () {
    const D = (y, m, d) => new Date(y, m - 1, d);
    const src = {
      accounts: [{ id: 'A1', name: 'Checking', accountType: 'Checking' },
        { id: 'C1', name: 'Card X ····1234', accountType: 'Credit Card', paymentDueDay: 16, currentBalance: 400 }],
      expect: [{ id: 'E1', person: 'Ben', employer: 'Job', frequency: 'Weekly', typicalTakeHome: 200, active: true, lastPayDate: D(2030, 4, 5) }],
      income: [{ id: 'I1', person: 'Ben', employer: 'Job', payDate: D(2030, 4, 5), takeHome: 200 }],
      recur: [
        { id: 'R1', name: 'Stream', active: true, amount: 20, frequency: 'Monthly', dueDay: 11, category: 'E', subcategory: 'S', accountId: 'C1' },
        { id: 'R2', name: 'Sitter', active: true, amount: 300, frequency: 'Weekly', nextPayment: D(2030, 4, 5), category: 'Childcare', subcategory: 'Nanny', accountId: 'A1' },
        // Gym is due on the 21st but its $50 charge already shows on the card (S2, the 18th); Phone's charge never came.
        // Food box's $55 charge (the 2nd) is close to Phone's $60, but it belongs to Food box (its transaction T3), even though
        // Phone is read first.
        { id: 'R3', name: 'Gym', active: true, amount: 50, frequency: 'Monthly', dueDay: 21, category: 'H', subcategory: 'G', accountId: 'C1' },
        { id: 'R4', name: 'Phone', active: true, amount: 60, frequency: 'Monthly', dueDay: 10, category: 'P', subcategory: 'P', accountId: 'C1' },
        { id: 'R5', name: 'Food box', active: true, amount: 55, frequency: 'Monthly', dueDay: 2, category: 'F', subcategory: 'B', accountId: 'C1' },
      ],
      debts: [{ id: 'D1', name: 'Card X', minPayment: 35, dueDay: 16, latestBalance: 400, linkedAccount: 'C1' }],
      staging: [
        { importId: 'S1', accountId: 'C1', date: D(2030, 4, 9), amount: -900, rawDescription: 'INTERNET PAYMENT THANK YOU', suggestedType: 'Transfer', status: 'Imported', pending: false },
        { importId: 'S2', accountId: 'C1', date: D(2030, 4, 18), amount: 50, rawDescription: 'Shop', status: 'Needs Review', pending: true },
        { importId: 'S3', accountId: 'C1', date: D(2030, 3, 18), amount: -800, rawDescription: 'INTERNET PAYMENT THANK YOU', status: 'Imported', pending: false },
        { importId: 'S6', accountId: 'C1', date: D(2030, 4, 2), amount: 55, rawDescription: 'FOODBOX', status: 'Imported', importedTxId: 'T3', pending: false },
        { importId: 'S4', accountId: 'C1', date: D(2030, 4, 12), amount: -40, rawDescription: 'AMAZON PAYMENTS REFUND', suggestedType: 'Refund', status: 'Imported', pending: false },
      ],
      tx: [
        { id: 'T1', date: D(2030, 4, 9), type: 'Expense', category: 'Childcare', subcategory: 'Nanny', amount: 300, isDeleted: false },
        { id: 'T2', date: D(2030, 4, 11), type: 'Expense', category: 'E', subcategory: 'S', amount: 20, isDeleted: false },
        { id: 'T3', date: D(2030, 4, 2), type: 'Expense', category: 'F', subcategory: 'B', amount: 55, isDeleted: false },
      ],
    };
    const today = D(2030, 4, 20); // a Saturday; the next payday is Friday Apr 26
    const apr = calendarMonth_(2030, 3, src, today, {});
    const may = calendarMonth_(2030, 4, src, today, {});
    const noPay = calendarMonth_(2030, 4, Object.assign({}, src, { expect: [], income: [] }), today, {});
    return { apr, may, noPay, months: [monthsSetting_(D(1900, 1, 11)), monthsSetting_(6)] };
  })()`, ctx);
  const errs = [], want = (c, m) => { if (!c) errs.push(m); };
  const one = (res, k) => res.items.filter(i => i.key.indexOf(k) === 0)[0] || {};
  const pay = one(r.apr, 'C1|payoff|');
  want(pay.date === '2030-04-26' && pay.amount === 450 && pay.status === 'due' && pay.inTotals && /next payday/.test(pay.detail), 'the card balance (posted + pending) is a bill on the next payday: ' + JSON.stringify(pay));
  const paid = r.apr.items.filter(i => i.kind === 'cardpaid');
  want(paid.length === 1 && paid[0].date === '2030-04-09' && paid[0].amount === 900 && paid[0].status === 'paid' && !paid[0].inTotals && !paid[0].canCheck, 'a payment already made is a faded note (refunds and last month\'s payment not shown): ' + JSON.stringify(paid));
  const due = one(r.apr, 'C1|due|');
  want(due.date === '2030-04-16' && due.status === 'note' && !due.inTotals && due.amount === null && !due.canCheck, 'the due date is a reminder, not a bill: ' + JSON.stringify(due));
  const st = one(r.apr, 'R1|'), stMay = one(r.may, 'R1|');
  want(!st.inTotals && /already on the Card X balance/.test(st.detail) && stMay.inTotals, 'a bill already charged to the card is inside its balance; one still to be charged counts in its own week');
  want(!r.apr.items.some(i => i.key.indexOf('D1|') === 0), 'the card\'s Debts minimum is not shown as well');
  want(!r.may.items.some(i => i.kind === 'card') && one(r.noPay, 'C1|payoff|').date === '2030-05-16', 'the payoff is shown once, on the next payday (on the due date when no payday is known)');
  const sit = r.apr.items.filter(i => i.key.indexOf('R2|') === 0);
  want(sit[0].date === '2030-04-05' && sit[0].status === 'paid' && sit[1].date === '2030-04-12' && sit[1].status === 'late', 'a childcare payment 4 days late counts for the Friday before it, not the next one: ' + sit.map(i => i.date + ':' + i.status));
  want(!one(r.apr, 'R3|').inTotals && one(r.apr, 'R4|').inTotals && one(r.apr, 'R4|').status === 'late' && one(r.may, 'R3|').inTotals,
    'a card bill is inside the balance only once its charge is seen (Gym charged early is not counted twice; Phone never charged still counts, late, even with a near-amount charge on the card that belongs to another bill)');
  want(!one(r.apr, 'R5|').inTotals, 'a bill matched by its transaction is inside the balance');
  want(r.apr.cardPayoffs.length === 1 && r.apr.cardPayoffs[0].amount === 450 && r.apr.cardPayoffs[0].date === '2030-04-26' && r.may.cardPayoffs[0].date === '2030-04-26', 'the payoff is listed for the footer in every month');
  want(r.apr.totals.bills === 300 * 4 + 450 + 60 && r.apr.totals.lateCount === 3 && r.may.totals.bills === 20 + 300 * 5 + 50 + 60 + 55, 'bills totals: April childcare and the card payoff (not the payment already made, the due date or the charged bill); May childcare and the bill still to be charged: ' + JSON.stringify([r.apr.totals, r.may.totals.bills]));
  want(r.months[0] === 12 && r.months[1] === 6, 'a number-of-months setting shown as a date is carried over as its number: ' + r.months);
  if (!errs.length) ok('calendar: a card paid off from the paychecks puts what is owed now on the next payday (moving on until it is paid), shows payments already made as faded notes and the due date as a reminder, counts bills already charged to it only inside the balance, does not repeat its Debts minimum, and a late Venmo childcare payment counts for the Friday before it');
  else bad('calendar cards: ' + errs.join(' | '));
})();

/* calendar (2026-11-25): a Semimonthly paycheck lands on the Paydays given on Expected Income (1, 15), a weekend payday
   on the Friday before, even when that is the month before; blank Paydays keep the 15th and the last day (fictional data) */
(function () {
  const r = vm.runInContext(`(function () {
    const D = (y, m, d) => new Date(y, m - 1, d);
    const base = { accounts: [], recur: [], debts: [], staging: [], tx: [] };
    const src = Object.assign({}, base, {
      expect: [{ id: 'E2', person: 'Valerie', employer: 'Farm', frequency: 'Semimonthly', typicalTakeHome: 1000, active: true, payDays: '1, 15' }],
      income: [{ id: 'I9', person: 'Valerie', employer: 'Farm', payDate: D(2030, 5, 31), takeHome: 990 }],
    });
    const plain = Object.assign({}, base, {
      expect: [{ id: 'E3', person: 'Ben', employer: 'Shop', frequency: 'Semimonthly', typicalTakeHome: 500, active: true, payDays: '' }], income: [],
    });
    const pays = (res) => res.items.filter(i => i.kind === 'pay').map(i => i.date + ':' + i.amount + ':' + (i.estimate ? 'est' : 'got'));
    const today = D(2030, 6, 2);
    return { may: pays(calendarMonth_(2030, 4, src, today, {})), jun: pays(calendarMonth_(2030, 5, src, today, {})),
      sep: pays(calendarMonth_(2030, 8, src, today, {})), aug: pays(calendarMonth_(2030, 7, src, today, {})),
      plain: pays(calendarMonth_(2030, 5, plain, today, {})),
      feb: calSemiPaydays_({ payDays: '30, 31' }, 2027, 1).map(calYmd_),
      next: calYmd_(calNextPayday_(src, today)), days: [calSemiDays_({ payDays: '15,1' }), calSemiDays_({ payDays: '1' }), calSemiDays_({})] };
  })()`, ctx);
  const errs = [], want = (c, m) => { if (!c) errs.push(m); };
  want(JSON.stringify(r.may) === JSON.stringify(['2030-05-01:1000:est', '2030-05-15:1000:est', '2030-05-31:990:got']), 'May: the 1st, the 15th, and June 1st (a Saturday) paid Friday May 31: ' + r.may);
  want(JSON.stringify(r.jun) === JSON.stringify(['2030-06-14:1000:est']), 'June: the 15th (a Saturday) on Friday the 14th, the 1st already paid in May: ' + r.jun);
  want(JSON.stringify(r.aug) === JSON.stringify(['2030-08-01:1000:est', '2030-08-15:1000:est', '2030-08-30:1000:est']) && JSON.stringify(r.sep) === JSON.stringify(['2030-09-13:1000:est']), 'a Sunday payday moves back two days, into August for September 1st: ' + [r.aug, r.sep]);
  want(JSON.stringify(r.plain) === JSON.stringify(['2030-06-14:500:est', '2030-06-28:500:est']), 'blank Paydays: the 15th and the last day, weekends moved to Friday: ' + r.plain);
  want(r.next === '2030-06-14', 'the next payday follows the same days: ' + r.next);
  want(JSON.stringify(r.feb) === JSON.stringify(['2027-02-26']), 'two paydays that fall together in a short month are one: ' + r.feb);
  want(JSON.stringify(r.days) === JSON.stringify([[1, 15], [15, 31], [15, 31]]), 'Paydays read in any order; anything but two days keeps the default: ' + JSON.stringify(r.days));
  if (!errs.length) ok('calendar: a Semimonthly paycheck lands on the Paydays on Expected Income (1, 15), a Saturday or Sunday payday on the Friday before (even in the month before), counted once; blank Paydays keep the 15th and the last day');
  else bad('calendar semimonthly paydays: ' + errs.join(' | '));
})();
/* calendar: the grid shows the neighbouring months' days, and always the week after today (2026-11-16) */
(function () {
  const v = vm.runInContext(`(function () {
    const D = (y, m, d) => new Date(y, m - 1, d);
    const src = { recur: [{ id: 'R1', name: 'Gym', active: true, amount: 40, frequency: 'Monthly', dueDay: 2, category: 'G', subcategory: 'G' },
      { id: 'R2', name: 'Late', active: true, amount: 10, frequency: 'Monthly', dueDay: 28, category: 'L', subcategory: 'L' }] };
    const nov = calendarView_(2026, 10, src, D(2026, 11, 30), {});
    const oct = calendarView_(2026, 9, src, D(2026, 11, 28), {});
    return { nov: { gridStart: nov.gridStart, gridDays: nov.gridDays, spill: nov.spill.map(i => i.key), bills: nov.totals.bills,
        weeks: nov.weeks.map(w => [w.start, w.bills, w.stillToPay, w.pay, w.current]) },
      oct: { gridStart: oct.gridStart, gridDays: oct.gridDays, spill: oct.spill.map(i => i.key) } };
  })()`, ctx);
  // Weeks run Sunday to Saturday (2026-12-04). November 2026 starts on a Sunday (no October days shown) and ends on a
  // Monday; today the 30th, so the grid adds a row to Saturday Dec 12. October 2026 starts on a Thursday (Sep 27–30 shown), ends Saturday.
  const wk = JSON.stringify(v.nov.weeks);
  const wantWeeks = JSON.stringify([['2026-11-01', 40, 40, 0, false], ['2026-11-08', 0, 0, 0, false], ['2026-11-15', 0, 0, 0, false],
    ['2026-11-22', 10, 10, 0, false], ['2026-11-29', 40, 40, 0, true], ['2026-12-06', 0, 0, 0, false]]);
  if (v.nov.gridStart === '2026-11-01' && v.nov.gridDays === 42 && v.nov.spill.join() === 'R1|2026-12-02' && v.nov.bills === 50
    && v.oct.gridStart === '2026-09-27' && v.oct.gridDays === 35 && v.oct.spill.join() === 'R2|2026-09-28' && wk === wantWeeks)
    ok('calendar grid: weeks run Sunday to Saturday, each row has its week\'s bills due, still to pay and pay (an unpaid bill over a month old is history, not still to pay), the days before and after the month show their own bills, the week after today is always on the grid, and the month totals stay this month\'s');
  else bad('calendar grid: ' + JSON.stringify(v));
})();
/* calendar speed (2026-11-17): the tables are read once and handed to the pop-up, which gives the same calendar */
(function () {
  const v = vm.runInContext(`(function () {
    const ad = TABLES.ACCOUNTS, sh = ss_().getSheetByName(ad.sheet);
    const rows = readTable_(ad), card = rows.filter(a => a.accountType === 'Credit Card')[0];
    if (card) sh.getRange(card.__row, ad.columns.findIndex(c => c.key === 'paymentDueDay') + 1).setValue(16);
    const now = new Date();
    const payload = JSON.parse(JSON.stringify(calendarPayload_(now)));
    const direct = { recur: readTable_(tdef_('RECUR')), expect: readTable_(tdef_('EXPECT')), income: readTable_(tdef_('INCOME')), util: readTable_(tdef_('UTIL')),
      debts: readTable_(tdef_('DEBTS')), tx: readTable_(tdef_('TX')), accounts: readTable_(tdef_('ACCOUNTS')), staging: readTable_(tdef_('STAGING')),
      funds: readTable_(tdef_('FUNDS')), billChanges: calReviveSource_({ b: calendarBillChanges_() }).b };
    const strip = (r) => JSON.stringify(r.items.concat(r.spill).map(i => [i.key, i.date, i.amount, i.status, i.detail]));
    const out = [];
    for (let k = -2; k <= 2; k++) {
      const d = new Date(now.getFullYear(), now.getMonth() + k, 1);
      out.push(strip(calendarView_(d.getFullYear(), d.getMonth(), calReviveSource_(payload), now, payload.checks)) === strip(calendarView_(d.getFullYear(), d.getMonth(), direct, now, calendarChecks_())));
    }
    const html = HtmlService.createTemplateFromFile('CalendarDialog');
    showBillsCalendar();
    if (card) sh.getRange(card.__row, ad.columns.findIndex(c => c.key === 'paymentDueDay') + 1).setValue('');
    return { same: out, card: !!card, owed: card ? payload.cardOwed[card.id] !== undefined : true, size: JSON.stringify(payload).length,
      dated: payload.tx.length > 0 && /^D:\\d{4}-\\d{2}-\\d{2}$/.test(payload.tx[0].date), notes: payload.tx.every(t => t.notes === '' || t.notes === AUTO_RECORD_MARK) };
  })()`, ctx);
  const page = fs.readFileSync(path.join(SRC_DIR, 'CalendarDialog.html'), 'utf8');
  if (v.same.every(Boolean) && v.owed && v.dated && v.notes && /includeHtml_\('CalendarMath'\)/.test(page) && /<\?!= dataJson \?>/.test(page) && !/getCalendarMonth/.test(page))
    ok('calendar opens with its data: the tables are read once, trimmed, and handed to the pop-up, which works out the same months (5 months checked) without going back to the Sheet (' + Math.round(v.size / 1000) + ' k characters with the sample data)');
  else bad('calendar payload: ' + JSON.stringify(v));
})();
/* bill changes (2026-11-17): a one-week change made on the calendar, kept on Bill Changes, counted in that month's plan */
(function () {
  const errs = [], want = (c, m) => { if (!c) errs.push(m); };
  const m1 = vm.runInContext(`(function () {
    const D = (y, m, d) => new Date(y, m - 1, d);
    const src = {
      recur: [{ id: 'R1', name: 'Nanny', group: 'Other', active: true, amount: 300, frequency: 'Weekly', nextPayment: D(2030, 4, 5), category: 'C', subcategory: 'N' },
        { id: 'R2', name: 'Car', group: 'Loans', active: true, amount: 250, frequency: 'Monthly', dueDay: 2, category: 'DP', subcategory: 'A' }],
      billChanges: [{ id: 'BCH-0001', recurId: 'R1', date: D(2030, 4, 12), usualAmount: 300, newAmount: 100, notes: 'out sick 2 days', isDeleted: false },
        { id: 'BCH-0002', recurId: 'R1', date: D(2030, 4, 19), usualAmount: 300, newAmount: 0, notes: 'undone', isDeleted: true },
        { id: 'BCH-0003', recurId: 'R1', date: D(2030, 3, 29), usualAmount: 300, newAmount: 0, notes: 'out all week', isDeleted: false }],
    };
    const v = calendarView_(2030, 3, src, D(2030, 4, 8), {});
    const zero = calendarMonth_(2030, 2, src, D(2030, 4, 8), {}).items.filter(i => i.key === 'R1|2030-03-29')[0];
    v.zero = zero ? [zero.amount, zero.status, zero.editable] : null;
    return { items: v.items.map(i => [i.key, i.amount, i.changed, i.editable, i.detail]), bills: v.totals.bills, weeks: v.weeks.map(w => w.bills), zero: v.zero };
  })()`, ctx);
  const it = (k) => m1.items.filter(i => i[0] === k)[0] || [];
  want(it('R1|2030-04-12')[1] === 100 && it('R1|2030-04-12')[2] === true && /changed for this week from \$300\.00: out sick 2 days/.test(it('R1|2030-04-12')[4]), 'the changed week shows the new amount and why: ' + JSON.stringify(it('R1|2030-04-12')));
  want(it('R1|2030-04-05')[1] === 300 && it('R1|2030-04-19')[1] === 300 && it('R1|2030-04-26')[1] === 300, 'other weeks (and an undone change) keep the usual amount');
  want(it('R1|2030-04-05')[3] === true && it('R2|2030-04-02')[3] === false, 'bills can be changed, loan payments cannot');
  want(m1.bills === 300 * 3 + 100 + 250, 'the month total follows the change: ' + m1.bills);
  want(m1.zero && m1.zero[0] === 0 && m1.zero[1] === 'note' && m1.zero[2] === true, 'a week changed to $0 is "nothing due", never late, and can still be put back: ' + JSON.stringify(m1.zero));

  const planF = vm.runInContext('TABLES.PLAN.columns.filter(function (c) { return c.key === "bills"; })[0].f', ctx);
  want(/SUMPRODUCT\(\(\[BILLCHG\.month\]=\[@month\]\)\*\(\[BILLCHG\.isDeleted\]<>TRUE\)\*\(COUNTIFS\(\[RECUR\.id\],\[BILLCHG\.recurId\],\[RECUR\.active\],TRUE,\[RECUR\.group\],"<>Loans"\)>0\)\*N\(\+\[BILLCHG\.difference\]\)\)/.test(planF), 'the Monthly Plan adds that month\'s Bill Changes to Bills, for bills still active and outside Loans: ' + planF);
  const diffF = vm.runInContext('TABLES.BILLCHG.columns.filter(function (c) { return c.key === "difference"; })[0].f', ctx);
  want(/INDEX\(\[RECUR\.amount\],MATCH\(\[@recurId\],\[RECUR\.id\],0\)\)/.test(diffF), 'the difference is measured from the bill\'s amount on Recurring Payments now');
  const sv = vm.runInContext(`(function () {
    const rec = readTable_(tdef_('RECUR')).filter(r => r.active === true && r.group !== 'Loans' && Number(r.amount) > 0)[0];
    const loan = readTable_(tdef_('RECUR')).filter(r => r.active === true && r.group === 'Loans')[0];
    const out = { rec: rec ? rec.id : null };
    if (!rec) return out;
    const rows = () => readTable_(tdef_('BILLCHG')).map(c => [c.recurId, calYmd_(c.date), c.usualAmount, c.newAmount, c.isDeleted === true, c.notes]);
    out.first = saveBillChange(rec.id, '2030-04-12', 100, 'out sick');
    out.second = saveBillChange(rec.id, '2030-04-12', 150, 'one day');
    out.afterSecond = rows();
    out.undo = undoBillChange(rec.id, '2030-04-12');
    out.usual = saveBillChange(rec.id, '2030-04-19', Number(rec.amount), '');
    out.rows = rows();
    out.amount = Number(rec.amount);
    try { saveBillChange(rec.id, '2030-04-12', -5, ''); out.neg = 'saved'; } catch (e) { out.neg = 'refused'; }
    if (loan) { try { saveBillChange(loan.id, '2030-04-02', 1, ''); out.loan = 'saved'; } catch (e) { out.loan = 'refused'; } }
    return out;
  })()`, ctx);
  if (sv.rec) {
    want(sv.first.length === 1 && sv.first[0].newAmount === 100 && /^D:2030-04-12$/.test(sv.first[0].date), 'a change is saved and sent back to the pop-up: ' + JSON.stringify(sv.first));
    want(sv.second.length === 1 && sv.second[0].newAmount === 150 && sv.afterSecond.length === 2 && sv.afterSecond[0][4] === true && sv.afterSecond[1][4] === false && sv.afterSecond[1][2] === sv.amount, 'changing it again undoes the first (Is Deleted, kept) and adds the new one: ' + JSON.stringify(sv.afterSecond));
    want(sv.undo.length === 0 && sv.rows.every(r => r[4] === true) && sv.rows.length === 2, 'Back to usual ticks Is Deleted; typing the usual amount adds nothing: ' + JSON.stringify(sv.rows));
    want(sv.neg === 'refused' && (sv.loan === undefined || sv.loan === 'refused'), 'a negative amount and a loan payment are refused');
  } else errs.push('no sample bill to change');
  if (!errs.length) ok('bill changes: a bill changed on the calendar for one date shows the new amount there only (other weeks and Recurring Payments unchanged), is kept on Bill Changes (changing or undoing it ticks Is Deleted, nothing removed), loan payments are not changeable, and the Monthly Plan counts that month\'s difference in Bills');
  else bad('bill changes: ' + errs.join(' | '));
})();
/* calendar: a monthly bill with no set day (Ben's haircut, 2026-11-17) is due any day that month */
(function () {
  const v = vm.runInContext(`(function () {
    const D = (y, m, d) => new Date(y, m - 1, d);
    const hair = { id: 'R1', name: 'Haircut', group: 'Other', active: true, amount: 55, frequency: 'Monthly', category: 'Personal', subcategory: 'Haircuts & Grooming' };
    const src = { recur: [hair, { id: 'R2', name: 'Prime', active: true, amount: '', frequency: 'Monthly' }],
      tx: [{ id: 'T1', date: D(2030, 3, 3), type: 'Expense', category: 'Personal', subcategory: 'Haircuts & Grooming', amount: 55, isDeleted: false },
        { id: 'T2', date: D(2030, 3, 9), type: 'Transfer', amount: 900, isDeleted: false }] };
    const pick = (res) => res.items.filter(i => i.key.indexOf('R1|') === 0).map(i => [i.date, i.status, i.amount, i.detail]);
    const mar = calendarMonth_(2030, 2, src, D(2030, 4, 8), {});
    const apr = calendarMonth_(2030, 3, src, D(2030, 4, 8), {});
    const known = calendarMonth_(2030, 3, Object.assign({}, src, { recur: [Object.assign({}, hair, { nextPayment: D(2030, 4, 12) })] }), D(2030, 4, 8), {});
    // on a card with a due day: a $57 gas charge is not the haircut; a guessed date (the 3rd) still matches a cut on the 20th
    const card = { accounts: [{ id: 'C1', name: 'Card', accountType: 'Credit Card', paymentDueDay: 16, currentBalance: 0 }],
      recur: [Object.assign({}, hair, { accountId: 'C1', nextPayment: D(2030, 4, 3) })],
      staging: [{ importId: 'S1', accountId: 'C1', date: D(2030, 4, 5), amount: 57, rawDescription: 'SHELL OIL', status: 'Needs Review' }],
      tx: [{ id: 'T9', date: D(2030, 4, 20), type: 'Expense', category: 'Personal', subcategory: 'Haircuts & Grooming', amount: 55, isDeleted: false }] };
    const cardApr = calendarMonth_(2030, 3, Object.assign({}, card, { tx: [] }), D(2030, 4, 8), {}).items.filter(i => i.key.indexOf('R1|') === 0)[0];
    const cardPaid = calendarMonth_(2030, 3, card, D(2030, 4, 25), {}).items.filter(i => i.key.indexOf('R1|') === 0)[0];
    return { gas: cardApr ? [cardApr.inTotals, cardApr.date] : null, late: cardPaid ? [cardPaid.status, cardPaid.inTotals] : null, mar: pick(mar), apr: pick(apr), known: pick(known), prime: apr.items.some(i => i.key.indexOf('R2|') === 0), note: apr.notShown.join(' ') };
  })()`, ctx);
  if (v.mar.length === 1 && v.mar[0][0] === '2030-03-31' && v.mar[0][1] === 'paid' && v.apr[0][0] === '2030-04-30' && v.apr[0][1] === 'due' && /some day this month/.test(v.apr[0][3])
    && v.known[0][0] === '2030-04-12' && !v.prime && /Prime: add an Amount/.test(v.note)
    && v.gas && v.gas[0] === true && v.gas[1] === '2030-04-03' && v.late && v.late[0] === 'paid' && v.late[1] === false)
    ok('calendar: a monthly bill with no set day (the haircut) is due some day that month, shown on its last day and paid by a payment on any day of it; a Next Payment Date in the month places it on that day but it is still matched over the whole month; on a card, a charge of about the same amount counts only if its description shares a word with the bill\'s name; a bill with no amount or day stays off the calendar, and a bill with no category never takes an uncategorized payment');
  else bad('calendar any-day bill: ' + JSON.stringify(v));
})();
/* calendar: savings transfers from checking (the Roth IRA, 2026-11-19) are placed on their schedule and counted with the bills */
(function () {
  const v = vm.runInContext(`(function () {
    const D = (y, m, d) => new Date(y, m - 1, d);
    const sv = (id, d, f, a) => ({ id: id, date: d, type: 'Savings', fundId: f, amount: a, isDeleted: false });
    const src = {
      funds: [{ id: 'F1', name: 'Fidelity Roth IRA', plannedMonthly: 216.67 }, { id: 'F2', name: 'Vacation', plannedMonthly: 100 }, { id: 'F3', name: 'Emergency', plannedMonthly: '' },
        { id: 'F4', name: 'Car fund', plannedMonthly: 150 }],
      tx: [sv('T1', D(2030, 4, 1), 'F1', 50), sv('T2', D(2030, 4, 8), 'F1', 50), sv('T3', D(2030, 4, 15), 'F1', 50), sv('T4', D(2030, 3, 25), 'F1', 50),
        sv('T5', D(2030, 2, 10), 'F4', 150), sv('T6', D(2030, 3, 10), 'F4', 150)],
    };
    const v = calendarView_(2030, 3, src, D(2030, 4, 17), {});
    return { roth: v.items.filter(i => i.key.indexOf('F1|') === 0).map(i => [i.date, i.status, i.amount, i.kind, i.inTotals]),
      car: v.items.filter(i => i.key.indexOf('F4|') === 0).map(i => [i.date, i.status, i.amount]),
      other: v.items.some(i => i.key.indexOf('F2|') === 0 || i.key.indexOf('F3|') === 0), note: v.notShown.join(' '), totals: v.totals, weeks: v.weeks.map(w => [w.start, w.savings, w.bills]) };
  })()`, ctx);
  const roth = JSON.stringify(v.roth);
  const want = JSON.stringify([['2030-04-01', 'paid', 50, 'savings', true], ['2030-04-08', 'paid', 50, 'savings', true], ['2030-04-15', 'paid', 50, 'savings', true], ['2030-04-22', 'due', 50, 'savings', true], ['2030-04-29', 'due', 50, 'savings', true]]);
  if (roth === want && JSON.stringify(v.car) === JSON.stringify([['2030-04-10', 'late', 150]]) && !v.other && /Vacation: no transfers yet/.test(v.note)
    && v.totals.savings === 400 && v.totals.bills === 400 && v.totals.stillToPay === 250 && (v.weeks.filter(w => w[0] === '2030-04-21')[0] || [])[1] === 50)
    ok('calendar: a savings transfer from checking (a fund with a Planned Monthly) is placed on the schedule of its recent transfers (weekly Roth IRA on Mondays, a monthly fund on its day), marked paid by the transfer, counted with the bills and shown as savings in each week; a fund with no transfers is listed as not placed');
  else bad('calendar savings: ' + JSON.stringify(v));
})();
/* calendar savings: the schedule is learnt carefully (data review, 2026-11-19) */
(function () {
  const v = vm.runInContext(`(function () {
    const D = (y, m, d) => new Date(y, m - 1, d);
    const sv = (id, d, f, a) => ({ id: id, date: d, type: 'Savings', fundId: f, amount: a, isDeleted: false });
    const today = D(2026, 11, 19);
    const run = (funds, tx, m) => { const r = calendarMonth_(2026, m, { funds: funds, tx: tx }, today, {}); return { items: r.items.map(i => [i.date, i.status, i.amount, i.name]), note: r.notShown.join(' | '), savings: r.totals.savings }; };
    const P = (id, pm) => ({ id: id, name: id, plannedMonthly: pm });
    return {
      single: run([P('ONE', 216.67)], [sv('a', D(2026, 11, 2), 'ONE', 216.67)], 10),
      singleDec: run([P('ONE', 216.67)], [sv('a', D(2026, 11, 2), 'ONE', 216.67)], 11),
      extra: run([P('ROTH', 216.67)], [sv('a', D(2026, 10, 26), 'ROTH', 50), sv('b', D(2026, 11, 2), 'ROTH', 50), sv('c', D(2026, 11, 9), 'ROTH', 50), sv('d', D(2026, 11, 16), 'ROTH', 50), sv('e', D(2026, 11, 18), 'ROTH', 500)], 10),
      extraDec: run([P('ROTH', 216.67)], [sv('a', D(2026, 10, 26), 'ROTH', 50), sv('b', D(2026, 11, 2), 'ROTH', 50), sv('c', D(2026, 11, 9), 'ROTH', 50), sv('d', D(2026, 11, 16), 'ROTH', 50), sv('e', D(2026, 11, 18), 'ROTH', 500)], 11),
      newer: run([P('NEW', 216.67)], [sv('a', D(2026, 11, 16), 'NEW', 50)], 10),
      stopped: run([P('OLD', 216.67)], [sv('a', D(2026, 7, 27), 'OLD', 50), sv('b', D(2026, 8, 3), 'OLD', 50)], 10),
      quarterly: run([P('Q', 216.67)], [sv('a', D(2026, 2, 10), 'Q', 600), sv('b', D(2026, 5, 10), 'Q', 600), sv('c', D(2026, 8, 10), 'Q', 600)], 10),
      funded: run([{ id: 'F', name: 'F', plannedMonthly: 50, status: 'Funded' }], [sv('a', D(2026, 11, 2), 'F', 50)], 10),
      raised: run([P('UP', 216.67)], [sv('a', D(2026, 10, 19), 'UP', 50), sv('b', D(2026, 10, 26), 'UP', 50), sv('c', D(2026, 11, 2), 'UP', 50), sv('d', D(2026, 11, 9), 'UP', 75), sv('e', D(2026, 11, 16), 'UP', 75)], 10),
    };
  })()`, ctx);
  const errs = [], want = (c, m) => { if (!c) errs.push(m + ': ' + JSON.stringify(v)); };
  want(v.single.items.length === 1 && v.single.items[0][0] === '2026-11-02' && v.single.items[0][1] === 'paid' && v.singleDec.items.length === 1 && v.singleDec.items[0][0] === '2026-12-02' && v.singleDec.items[0][2] === 216.67, 'one transfer the size of Planned Monthly is monthly');
  want(JSON.stringify(v.extra.items.map(i => [i[0], i[1], i[2]])) === JSON.stringify([['2026-11-02', 'paid', 50], ['2026-11-09', 'paid', 50], ['2026-11-16', 'paid', 50], ['2026-11-18', 'paid', 500], ['2026-11-23', 'due', 50], ['2026-11-30', 'due', 50]])
    && v.extraDec.items.every(i => i[2] === 50 && new Date(i[0] + 'T12:00').getDay() === 1), 'an extra deposit is shown as paid and does not move the schedule or the amount');
  want(JSON.stringify(v.newer.items.map(i => [i[0], i[1]])) === JSON.stringify([['2026-11-16', 'paid'], ['2026-11-23', 'due'], ['2026-11-30', 'due']]), 'nothing before the first transfer; one $50 transfer against $216.67 a month is weekly');
  want(v.stopped.items.length === 0 && /no transfer since 8\/3/.test(v.stopped.note), 'transfers that stopped are not projected');
  want(v.quarterly.items.length === 0 && /not projected/.test(v.quarterly.note), 'transfers every three months are not projected as monthly');
  want(v.funded.items.length === 0, 'a Funded fund is not projected');
  want(JSON.stringify(v.raised.items.map(i => [i[0], i[1], i[2]])) === JSON.stringify([['2026-11-02', 'paid', 50], ['2026-11-09', 'paid', 75], ['2026-11-16', 'paid', 75], ['2026-11-23', 'due', 75], ['2026-11-30', 'due', 75]]) && v.raised.savings === 350,
    'a raised amount is used once two transfers in a row agree, and a transfer on its day pays it whatever the amount');
  if (!errs.length) ok('calendar savings: the schedule comes from the usual transfer amount (an extra deposit shows as paid but does not move it), one transfer is read against Planned Monthly, nothing is projected before the first transfer, after transfers stop, for irregular deposits or for a Funded fund');
  else bad('calendar savings schedule: ' + errs.join(' || '));
})();
/* receipts (2026-11-21): an HFT-IMPORT v1 RECEIPT block splits each card charge by its receipt (fictional data) */
(function () {
  const errs = [], want = (c, m) => { if (!c) errs.push(m); };
  const pure = vm.runInContext(`(function () {
    const sp = receiptSplit_([{ category: 'A', subcategory: 'a', amount: 100, taxable: 100 }, { category: 'B', subcategory: 'b', amount: 50, taxable: 0 }], 156);
    const odd = receiptSplit_([{ category: 'A', subcategory: 'a', amount: 10, taxable: 10 }, { category: 'B', subcategory: 'b', amount: 10, taxable: 10 }, { category: 'C', subcategory: 'c', amount: 10, taxable: 10 }], 31.81);
    const accts = [{ id: 'ACC-1', name: 'Checking', cardLast4: '1111' }, { id: 'ACC-2', name: 'Card', cardLast4: '2222, 3333' }];
    return { sp: sp.map(p => p.charged), oddSum: Math.round(odd.reduce((s, p) => s + p.charged, 0) * 100) / 100,
      acc: [receiptAccount_('ACC-2', accts), receiptAccount_('3333', accts), receiptAccount_('x1111', accts), receiptAccount_('9999', accts)],
      item: [receiptItemNo_('Meijer', '4065'), receiptItemNo_('Costco', '57554'), receiptItemNo_('Meijer', 'MEIJER-4065'), receiptItemNo_('Home Goods', '12')] };
  })()`, ctx);
  want(JSON.stringify(pure.sp) === '[106,50]', 'tax goes to the taxed piece: ' + pure.sp);
  want(pure.oddSum === 31.81, 'pieces add up exactly to the charge: ' + pure.oddSum);
  want(JSON.stringify(pure.acc) === JSON.stringify(['ACC-2', 'ACC-2', 'ACC-1', null]), 'accounts by ID or card last 4: ' + pure.acc);
  want(JSON.stringify(pure.item) === JSON.stringify(['MEIJER-4065', '57554', 'MEIJER-4065', 'HOMEGOODS-12']), 'item numbers: ' + pure.item);

  const H = 'HFT-IMPORT\tv1\tRECEIPT\ntripKey\tdate\ttime\tstore\tlocation\taccount\treceiptTotal\titemNo\treceiptName\tqty\tunitPrice\tamount\tdiscount\ttaxCode\tcategory\tsubcategory\titemize\tnotes\n';
  const L = (trip, date, time, store, total, item, name, amt, tax, cat, sub, itemize) => [trip, date, time, store, 'Sample St', '1111', total, item, name, 1, amt, amt, 0, tax, cat, sub, itemize, ''].join('\t');
  const block = H + [
    L('PHOTO-SHOPA-2030-03-04-1405', '2030-03-04', '14:05', 'ShopA', 106.00, '1', 'SHIRT', 60.00, 'T', 'Personal', 'Clothing', 'FALSE'),
    L('PHOTO-SHOPA-2030-03-04-1405', '2030-03-04', '14:05', 'ShopA', 106.00, '2', 'SOAP', 40.00, 'T', 'Personal', 'Personal Care', 'FALSE'),
    L('PHOTO-SHOPB-2030-03-02-1200', '2030-03-02', '12:00', 'ShopB', 31.81, '1', 'CARDS', 20.00, 'T', 'Gifts & Giving', 'Cards & Wrapping', 'FALSE'),
    L('PHOTO-SHOPB-2030-03-02-1200', '2030-03-02', '12:00', 'ShopB', 31.81, '2', 'TOY', 10.00, 'T', 'Pets', 'Pet Food & Supplies', 'FALSE'),
    L('PHOTO-SHOPB-2030-03-02-1200', '2030-03-02', '12:00', 'ShopB', 31.81, '3', 'ROUND UP', 0.01, 'N', 'Gifts & Giving', 'Charitable Giving', 'FALSE'),
    L('PHOTO-GROCER-2030-03-03-1010', '2030-03-03', '10:10', 'Grocer', 25.00, '4065', 'PEPPER', 10.00, 'N', 'Food', 'Groceries', 'TRUE'),
    L('PHOTO-GROCER-2030-03-03-1010', '2030-03-03', '10:10', 'Grocer', 25.00, '4082', 'ONION', 15.00, 'N', 'Food', 'Groceries', 'TRUE'),
    L('PHOTO-BAD-2030-03-03-0900', '2030-03-03', '09:00', 'Grocer', 99.00, '1', 'X', 10, 'N', 'Food', 'Groceries', 'TRUE'),
    L('PHOTO-SHOPA-2030-03-08-1100', '2030-03-08', '11:00', 'ShopA', -31.80, '1', 'SHIRT', -30.00, 'T', 'Personal', 'Clothing', 'FALSE'),
  ].join('\n');
  vm.runInContext(`(function () {
    const accDef = tdef_('ACCOUNTS'), sh = ss_().getSheetByName(accDef.sheet);
    const chk = readTable_(accDef).filter(a => a.accountType === 'Checking')[0];
    sh.getRange(chk.__row, colIndex_(accDef, 'cardLast4')).setValue('1111');
    const D = (m, d) => new Date(2030, m - 1, d);
    const stg = (id, d, desc, amt, pending, status) => ({ importId: id, provider: 'Plaid', externalTxId: id + 'x', accountId: chk.id, date: d, rawDescription: desc, merchantName: desc, amount: amt,
      pending: pending, status: status, suggestedType: amt < 0 ? 'Income' : 'Expense', suggestedCategory: 'Food', suggestedSubcategory: 'Groceries', suggestedSpendingType: 'Flexible', reviewed: false });
    writeRows_(tdef_('STAGING'), [stg('IMP-RA1', D(3, 4), 'ShopA', 106.00, true, 'Removed'), stg('IMP-RA2', D(3, 5), 'ShopA', 106.00, false, 'Needs Review'),
      stg('IMP-RB1', D(3, 3), 'ShopB', 31.81, false, 'Needs Review'), stg('IMP-RC1', D(3, 3), 'Grocer', 25.00, false, 'Needs Review'),
      stg('IMP-RD1', D(3, 10), 'ShopA', -31.80, false, 'Needs Review')]);
  })()`, ctx);
  ctx.__block = block;
  const first = vm.runInContext('importPastedText(__block)', ctx);
  want(first && first.status === 'imported', 'import ran: ' + JSON.stringify(first && first.message));
  const after = vm.runInContext(`(function () {
    const r = readTable_(tdef_('RECEIPTS'));
    const tx = readTable_(tdef_('TX'));
    const st = readTable_(tdef_('STAGING')).filter(s => /^IMP-R[A-D]/.test(s.importId));
    const by = (k) => r.filter(x => x.tripId === k);
    const kids = (id) => tx.filter(t => t.parentTxId === id).map(t => [t.subcategory, t.amount, t.type]);
    const a = by('PHOTO-SHOPA-2030-03-04-1405'), b = by('PHOTO-SHOPB-2030-03-02-1200'), c = by('PHOTO-GROCER-2030-03-03-1010'), d = by('PHOTO-SHOPA-2030-03-08-1100');
    const one = (id) => tx.filter(t => t.id === id)[0] || {};
    const aP = one((a[0] || {}).txId), cT = one((c[0] || {}).txId), dT = one((d[0] || {}).txId);
    const groc = readTable_(tdef_('GROC')).filter(l => l.tripId === 'PHOTO-GROCER-2030-03-03-1010');
    const names = readTable_(tdef_('GROCNAMES')).filter(n => n.itemNo === 'GROCER-4065' || n.itemNo === 'GROCER-4082');
    return { status: r.filter(x => /^PHOTO-/.test(x.tripId)).map(x => x.tripId + ':' + x.status), bad: by('PHOTO-BAD-2030-03-03-0900').length,
      aP: [aP.type, aP.splitRole, aP.receiptRef, aP.amount], aKids: kids(aP.id), bKids: kids((b[0] || {}).txId),
      cT: [cT.type, cT.category, cT.subcategory, cT.receiptRef], dT: [dT.type, dT.category, dT.subcategory, dT.amount],
      staging: st.map(s => s.importId + ':' + s.status), groc: groc.map(l => [l.itemNo, l.txId === cT.id, l.source]), names: names.length };
  })()`, ctx);
  want(after.bad === 0, 'a receipt that does not add up is left out');
  want(after.status.length === 7 && after.status.every(x => /:Matched$/.test(x)), 'every receipt matched: ' + after.status.join(', '));
  want(JSON.stringify(after.aP) === JSON.stringify(['Split Parent', 'Parent', 'PHOTO-SHOPA-2030-03-04-1405', 106]), 'the ShopA charge became a split parent from Import Staging: ' + after.aP);
  want(after.aKids.length === 2 && after.aKids.some(k => k[0] === 'Clothing' && k[1] === 63.6) && after.aKids.some(k => k[0] === 'Personal Care' && k[1] === 42.4), 'ShopA split with the tax on both: ' + JSON.stringify(after.aKids));
  want(after.bKids.length === 3 && Math.abs(after.bKids.reduce((s, k) => s + k[1], 0) - 31.81) < 0.001 && after.bKids.some(k => k[0] === 'Charitable Giving' && k[1] === 0.01), 'ShopB split in three, adding to the charge, the round-up untaxed: ' + JSON.stringify(after.bKids));
  want(JSON.stringify(after.cT) === JSON.stringify(['Expense', 'Food', 'Groceries', 'PHOTO-GROCER-2030-03-03-1010']) && after.groc.length === 2 && after.groc.every(g => g[1] && g[2] === 'Receipt photo') && after.names === 2, 'the grocery charge categorized, its items on Grocery Items pointing at it, names added: ' + JSON.stringify([after.cT, after.groc, after.names]));
  want(JSON.stringify(after.dT) === JSON.stringify(['Refund', 'Personal', 'Clothing', 31.8]), 'the return became a Clothing refund: ' + after.dT);
  want(after.staging.indexOf('IMP-RA1:Removed') >= 0 && after.staging.filter(x => x.indexOf('IMP-RA1') < 0).every(x => /:Imported$/.test(x)), 'staged charges imported, the removed pending copy left alone: ' + after.staging);
  const again = vm.runInContext('importPastedText(__block)', ctx);
  want((again.status === 'error' || again.status === 'nothing') && /Already imported/.test(again.message) && /CHECK PHOTO-BAD/.test(again.message), 'pasting the block again adds nothing and says so: ' + again.status + ' ' + again.message);
  if (!errs.length) ok('receipts: a RECEIPT block is checked receipt by receipt (one that does not add up is left out), each receipt is matched to its card charge on Import Staging (posted, not the pending copy) or Transactions and split into its Category pieces with the tax on the taxed lines, adding exactly to the charge; grocery items go to Grocery Items with new names; a return becomes a refund; pasting it again adds nothing');
  else bad('receipts: ' + errs.join(' | '));
})();
/* receipts: data-review fixes (fictional data) */
(function () {
  const errs = [], want = (c, m) => { if (!c) errs.push(m); };
  const v = vm.runInContext(`(function () {
    const D = (m, d) => new Date(2031, m - 1, d);
    const trip = { date: D(5, 1), accountId: 'A', total: 25, store: 'Cafe' };
    const pendingTx = [{ id: 'T1', date: D(5, 2), accountId: 'A', amount: 25, type: 'Expense', status: 'Pending', description: 'Cafe' }];
    const postedTx = [{ id: 'T2', date: D(5, 2), accountId: 'A', amount: 25, type: 'Expense', status: 'Posted', description: 'Cafe' }];
    const transfer = [{ importId: 'S1', status: 'Needs Review', accountId: 'A', date: D(5, 1), amount: 25, suggestedType: 'Transfer', pending: false }];
    const paired = [{ importId: 'S2', status: 'Needs Review', accountId: 'A', date: D(5, 1), amount: 25, suggestedType: 'Expense', pairedImportId: 'S9', pending: false }];
    const zero = parseReceiptRows_(['tripKey', 'date', 'store', 'account', 'receiptTotal', 'amount', 'discount', 'category', 'subcategory', 'itemize', 'receiptName'],
      [['PHOTO-K-1', '2031-05-01', 'Grocer', 'A', '5.00', '5.00', '', 'Food', 'Groceries', 'TRUE', 'BREAD'], ['PHOTO-K-1', '2031-05-01', 'Grocer', 'A', '5.00', '2.00', '-2.00', 'Food', 'Snacks', 'TRUE', 'FREE GUM']],
      { accounts: [{ id: 'A' }], pairs: { 'Food|Groceries': true, 'Food|Snacks': true } });
    return { pending: findReceiptCharge_(trip, pendingTx, [], {}), posted: (findReceiptCharge_(trip, postedTx, [], {}) || {}).source,
      transfer: findReceiptCharge_(trip, [], transfer, {}), paired: findReceiptCharge_(trip, [], paired, {}),
      zeroProblems: zero.trips[0].problems, zeroCharged: receiptChargePieces_(zero.trips[0].pieces).map(p => p.subcategory) };
  })()`, ctx);
  want(v.pending === null && v.posted === 'tx', 'a pending charge is never matched, the posted one is: ' + JSON.stringify([v.pending, v.posted]));
  want(v.transfer === null && v.paired === null, 'a staged transfer or paired row is never taken for a receipt charge');
  want(v.zeroProblems.length === 0 && JSON.stringify(v.zeroCharged) === '["Groceries"]', 'a fully discounted itemized line is accepted and left out of the split: ' + JSON.stringify(v));

  // on the mock workbook: two same-total receipts wait for two charges; a removed charge takes its children; a new amount undoes the split
  const w = vm.runInContext(`(function () {
    const acc = readTable_(tdef_('ACCOUNTS')).filter(a => a.accountType === 'Checking')[0];
    const D = (m, d) => new Date(2031, m - 1, d);
    const stg = (id, d, desc, amt) => ({ importId: id, provider: 'Plaid', externalTxId: id + 'x', accountId: acc.id, date: d, rawDescription: desc, merchantName: desc, amount: amt,
      pending: false, status: 'Needs Review', suggestedType: 'Expense', suggestedCategory: 'Food', suggestedSubcategory: 'Groceries', suggestedSpendingType: 'Flexible', reviewed: false });
    const H = 'HFT-IMPORT\\tv1\\tRECEIPT\\ntripKey\\tdate\\tstore\\taccount\\treceiptTotal\\tamount\\ttaxCode\\tcategory\\tsubcategory\\titemize\\n';
    const row = (k, d, store, total, amt, cat, sub) => [k, d, store, acc.id, total, amt, 'N', cat, sub, 'FALSE'].join('\\t');
    writeRows_(tdef_('STAGING'), [stg('IMP-TW1', D(6, 2), 'Cafe', 18.00)]);
    importPastedText(H + [row('PHOTO-CAFE-2031-06-01-0900', '2031-06-01', 'Cafe', 18, 18, 'Food', 'Coffee Shops'), row('PHOTO-CAFE-2031-06-02-0900', '2031-06-02', 'Cafe', 18, 18, 'Food', 'Coffee Shops')].join('\\n'));
    const st1 = readTable_(tdef_('RECEIPTS')).filter(r => /PHOTO-CAFE-2031/.test(r.tripId)).map(r => r.status);
    writeRows_(tdef_('STAGING'), [stg('IMP-TW2', D(6, 3), 'Cafe', 18.00)]);
    matchReceipts_();
    const rc = readTable_(tdef_('RECEIPTS')).filter(r => /PHOTO-CAFE-2031/.test(r.tripId));
    const tx = readTable_(tdef_('TX'));
    const chargeOf = (k) => { const id = (rc.filter(r => r.tripId === k)[0] || {}).txId; return (tx.filter(t => t.id === id)[0] || {}).date; };
    // a split charge removed by the bank, and one posted at another amount
    writeRows_(tdef_('STAGING'), [stg('IMP-SP1', D(7, 2), 'Store', 30.00), stg('IMP-SP2', D(7, 3), 'Store', 40.00)]);
    importPastedText(H + [row('PHOTO-STORE-2031-07-01-1000', '2031-07-01', 'Store', 30, 20, 'Food', 'Groceries'), row('PHOTO-STORE-2031-07-01-1000', '2031-07-01', 'Store', 30, 10, 'Personal', 'Clothing'),
      row('PHOTO-STORE-2031-07-02-1000', '2031-07-02', 'Store', 40, 25, 'Food', 'Groceries'), row('PHOTO-STORE-2031-07-02-1000', '2031-07-02', 'Store', 40, 15, 'Personal', 'Clothing')].join('\\n'));
    const r1 = readTable_(tdef_('RECEIPTS')).filter(r => r.tripId === 'PHOTO-STORE-2031-07-01-1000')[0];
    const r2 = readTable_(tdef_('RECEIPTS')).filter(r => r.tripId === 'PHOTO-STORE-2031-07-02-1000')[0];
    const p1 = r1.txId, p2 = r2.txId;
    removeItems_(['IMP-SP1x']);
    const s2 = readTable_(tdef_('STAGING')).filter(s => s.importId === 'IMP-SP2')[0];
    s2.amount = 45; updateImportedTx_(s2);
    const tx2 = readTable_(tdef_('TX'));
    const kidsLive = (id) => tx2.filter(t => t.parentTxId === id && t.isDeleted !== true).length;
    const par2 = tx2.filter(t => t.id === p2)[0];
    const rAfter = readTable_(tdef_('RECEIPTS'));
    return { st1, firstDate: chargeOf('PHOTO-CAFE-2031-06-01-0900'), secondDate: chargeOf('PHOTO-CAFE-2031-06-02-0900'),
      kids1: kidsLive(p1), kids2: kidsLive(p2), par2: [par2.type, par2.splitRole, par2.amount],
      r1: rAfter.filter(r => r.tripId === 'PHOTO-STORE-2031-07-01-1000').map(r => r.status + ':' + r.txId), r2: rAfter.filter(r => r.tripId === 'PHOTO-STORE-2031-07-02-1000').map(r => r.status) };
  })()`, ctx);
  const day = (d) => d && new Date(d).getDate();
  want(w.st1.every(s => s === 'Waiting'), 'two same-total receipts wait while only one charge fits: ' + w.st1);
  want(day(w.firstDate) === 2 && day(w.secondDate) === 3, 'then the earlier receipt takes the earlier charge: ' + JSON.stringify([w.firstDate, w.secondDate]));
  want(w.kids1 === 0 && w.r1.every(x => x === 'Waiting:'), 'a split charge the bank removed takes its children with it and the receipt waits again: ' + JSON.stringify([w.kids1, w.r1]));
  want(w.kids2 === 0 && JSON.stringify(w.par2) === JSON.stringify(['Expense', '', 45]) && w.r2.every(x => x === 'Check'), 'a split charge posted at another amount is one row again and its receipt turns Check: ' + JSON.stringify([w.kids2, w.par2, w.r2]));
  if (!errs.length) ok('receipts: a pending charge, a transfer or a paired row is never taken; a fully discounted item is accepted; two same-total receipts wait for two charges and take them in date order; a split charge the bank removes or re-prices takes its children with it and frees its receipt');
  else bad('receipts (review fixes): ' + errs.join(' | '));
})();
/* import rules (2026-11-21): a rule for money going out never makes money coming in an expense */
(function () {
  const v = vm.runInContext(`(function () {
    const ctx = { accountsById: { CHK: { accountType: 'Checking' }, CARD: { accountType: 'Credit Card' } },
      rules: [{ id: 'R-INV', pattern: 'INVESTAPP', matchType: 'Contains', type: 'Expense', category: 'Personal', subcategory: 'Subscriptions', spendingType: 'Fixed', autoImport: true, active: true },
        { id: 'R-SUB', pattern: 'STREAMCO', matchType: 'Contains', type: 'Expense', category: 'Entertainment', subcategory: 'Streaming Services', spendingType: 'Fixed', autoImport: true, active: true }] };
    const c = (acct, desc, amt) => classifyRow_({ accountId: acct, rawDescription: desc, merchantName: desc, amount: amt }, ctx);
    const inChk = c('CHK', 'INVESTAPP TRANSFER', -500), refund = c('CARD', 'STREAMCO', -9.99), buy = c('CHK', 'INVESTAPP TRANSFER', 5);
    return { inChk: [inChk.suggestedType, inChk.suggestedCategory, inChk.ruleId, inChk.autoImport], refund: [refund.suggestedType, refund.suggestedSubcategory, refund.autoImport],
      buy: [buy.suggestedType, buy.suggestedCategory, buy.autoImport] };
  })()`, ctx);
  if (JSON.stringify(v.inChk) === JSON.stringify(['Income', '', '', false]) && JSON.stringify(v.refund) === JSON.stringify(['Refund', 'Streaming Services', false]) && JSON.stringify(v.buy) === JSON.stringify(['Expense', 'Personal', true]))
    ok('import rules: money coming into checking that matches a rule for money going out waits for review instead of becoming an expense; on a card it is a refund in the rule\'s category, for review; money going out still follows the rule');
  else bad('rule direction: ' + JSON.stringify(v));
})();
/* bank feed (2026-11-21): a posted charge the bank does not link to its pending copy takes over that transaction, so edits carry over (fictional data) */
(function () {
  const v = vm.runInContext(`(function () {
    const acc = readTable_(tdef_('ACCOUNTS')).filter(a => a.accountType === 'Checking')[0].id;
    const day = (n) => { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate() - n); };
    const sDef = tdef_('STAGING'), txDef = tdef_('TX');
    const importPending = (ext, desc, amt) => {
      ingestItems_('Plaid', [{ externalTxId: ext, accountId: acc, date: day(4), rawDescription: desc, amount: amt, pending: true }], importContext_());
      const s = readTable_(sDef).filter(r => r.externalTxId === ext)[0];
      Object.assign(s, { suggestedType: 'Expense', suggestedCategory: 'Food', suggestedSubcategory: 'Groceries', suggestedSpendingType: 'Flexible', reviewed: true, status: 'Ready' });
      writeStagingRow_(s);
      importReviewedRows_();
      const imp = readTable_(sDef).filter(r => r.externalTxId === ext)[0].importedTxId;
      // the owner's edit on Transactions
      const sh = ss_().getSheetByName(txDef.sheet), r = findRowById_(txDef, imp);
      sh.getRange(r, colIndex_(txDef, 'subcategory')).setValue('Dining Out');
      return imp;
    };
    const live = (desc) => readTable_(txDef).filter(t => t.description === desc && t.isDeleted !== true);
    // A: the posted copy arrives first, then the bank removes the pending one
    const a = importPending('pcA', 'SAMPLE SHOP A', 12.34);
    ingestItems_('Plaid', [{ externalTxId: 'pcA-posted', accountId: acc, date: day(2), rawDescription: 'SAMPLE SHOP A', amount: 12.34, pending: false }], importContext_());
    removeItems_(['pcA']);
    const aLive = live('SAMPLE SHOP A');
    // B: the bank removes the pending one first, then sends the posted copy
    const b = importPending('pcB', 'SAMPLE SHOP B', 45.67);
    removeItems_(['pcB']);
    const bGone = live('SAMPLE SHOP B').length;
    ingestItems_('Plaid', [{ externalTxId: 'pcB-posted', accountId: acc, date: day(1), rawDescription: 'SAMPLE SHOP B', amount: 45.67, pending: false }], importContext_());
    const bLive = live('SAMPLE SHOP B');
    // C: a different amount is a different purchase
    ingestItems_('Plaid', [{ externalTxId: 'pcC-posted', accountId: acc, date: day(1), rawDescription: 'SAMPLE SHOP A', amount: 99.99, pending: false }], importContext_());
    const cRow = readTable_(sDef).filter(r => r.externalTxId === 'pcC-posted')[0];
    const pA = readTable_(sDef).filter(r => r.externalTxId === 'pcA-posted')[0];
    return { a, aLive: aLive.map(t => [t.id, t.subcategory, t.status]), pA: [pA.status, pA.importedTxId],
      b, bGone, bLive: bLive.map(t => [t.id, t.subcategory, t.status]), c: [cRow.status, cRow.importedTxId] };
  })()`, ctx);
  if (v.aLive.length === 1 && v.aLive[0][0] === v.a && v.aLive[0][1] === 'Dining Out' && v.aLive[0][2] === 'Posted' && v.pA[0] === 'Imported' && v.pA[1] === v.a
    && v.bGone === 0 && v.bLive.length === 1 && v.bLive[0][0] === v.b && v.bLive[0][1] === 'Dining Out' && v.bLive[0][2] === 'Posted'
    && v.c[0] !== 'Imported' && !v.c[1])
    ok('bank feed: a posted charge whose bank does not link it to its pending copy takes over that transaction (same account and amount, within a week), so the owner\'s edits carry over, whether the pending copy was removed before or after; a different amount stays a new charge');
  else bad('posted replaces pending: ' + JSON.stringify(v));
})();
/* funds: a backed fund is its account's balance; no Parked for Bills (removed 2026-11-15: bills are paid from checking) */
(function () {
  const fundsDef = vm.runInContext('TABLES.FUNDS', ctx);
  const fcol = (k) => fundsDef.columns.filter(c => c.key === k)[0].f;
  const fundTypes = vm.runInContext("LISTS.filter(function(l){ return l.key==='FUND_TYPES'; })[0].values", ctx);
  const retired = vm.runInContext('RETIRED_LIST_VALUES.FUND_TYPES.values', ctx);
  const all = ['contributions', 'withdrawals', 'current'].map(fcol).join(' ');
  if (fundTypes.indexOf('Parked for Bills') < 0 && retired.indexOf('Parked for Bills') >= 0 && !/Parked/.test(all) && /"Transfer"/.test(fcol('contributions')) && /"Debt Payment"/.test(fcol('withdrawals')) && /\[@backingAccount\]<>""/.test(fcol('current')) && !/SUMPRODUCT/.test(fcol('current')))
    ok('funds: Transfers count as contributions and Debt Payments as withdrawals; a fund backed by an account is that account\'s balance; Parked for Bills is gone from the formulas and retired from the Fund Type list');
  else bad('fund formulas: ' + all.slice(0, 200));
  const fsAcc = ss.getSheetByName(SHEETS.FINSUM);
  const savF = fsAcc.getRange('B5').getFormula(), row6 = fsAcc.getRange('A6').getValue() + fsAcc.getRange('B6').getFormula();
  const fundF = fsAcc.getRange('A' + vm.runInContext('FINSUM.FUNDS_FIRST', ctx)).getFormula();
  if (!/Parked/.test(savF) && /SUMPRODUCT/.test(savF) && row6 === '' && !/parked/i.test(fsAcc.getRange('A' + vm.runInContext('FINSUM.ACCT_NOTE', ctx)).getValue()) && /FILTER\('Savings & Reserves'!\$B\$5:\$B,LEFT\('Savings & Reserves'!\$A\$5:\$A,5\)="FUND-"\)/.test(fundF))
    ok('Financial Summary: savings is the bank balance (no parked split), and the fund list skips emptied rows on Savings & Reserves');
  else bad('summary savings / funds: ' + JSON.stringify([savF.slice(0, 80), row6, fundF.slice(0, 120)]));
  {
    // a live workbook still has the retired value in its list: the upgrade removes it (no fund uses it)
    const lr = ss.getRangeByName('LIST_FUND_TYPES');
    const vals = lr.getValues().map(r => r[0]);
    const n = vals.filter(v => v !== '').length;
    lr.getSheet().getRange(lr.getRow() + n, lr.getColumn()).setValue('Parked for Bills');
    const rep = R('upgradeLists_()');
    const after = ss.getRangeByName('LIST_FUND_TYPES').getValues().map(r => r[0]).filter(v => v !== '');
    if (after.indexOf('Parked for Bills') < 0 && after.length === n && rep.some(x => /removed Parked for Bills/.test(x))) ok('the upgrade removes Parked for Bills from the live Fund Type list when no fund uses it');
    else bad('retired list value: ' + JSON.stringify([after, rep]));
  }
})();
(function () {
  // a single-name line (Capital One, Checking) must not compare TRUE/FALSE with 0: in Sheets FALSE>0 is TRUE
  const dashF = ss.allFormulas.filter(f => f.sheet === SHEETS.FINSUM && /ISNUMBER\(SEARCH\("/.test(f.f) && /^[A-I][3-7]$/.test(f.a1)).map(f => f.f);
  const bare = dashF.filter(f => /ISNUMBER\(SEARCH\("[^"]*",[^)]*\)\)\)>0/.test(f));
  const capF = fsAcc.getRange('G' + (FINSUM.ACCT_FIRST + 2)).getFormula();
  if (dashF.length >= 6 && !bare.length && /ISNUMBER\(SEARCH\("Capital One",'Accounts'!\$C\$5:\$C\)\)\+0\)>0/.test(capF)) ok('accounts-block name tests are forced to numbers (+0) so a line matched by one name does not match every account'); else bad('boolean name test: ' + JSON.stringify([dashF.length, bare.slice(0, 1), capF.slice(0, 140)]));
})();
(function () {
  const cardF = fsAcc.getRange('F' + FINSUM.ACCT_FIRST).getFormula();
  if (/SUMPRODUCT\(\(\(ISNUMBER\(SEARCH\("Independent Bank"/.test(cardF) && /ISNUMBER\(SEARCH\("Elan"/.test(cardF) && !/SUMIFS\('Accounts'/.test(cardF)) ok('a card line matches its issuer names with one OR test, so a card whose bank name contains two of them counts once'); else bad('card line formula: ' + cardF.slice(0, 160));
})();
(function () {
  const uSh = ss.getSheetByName(SHEETS.UTILITIES);
  const showDv = uSh.getRange('B3').getDataValidation();
  const histF = uSh.getRange('A' + vm.runInContext('UTILITIES.HIST_FIRST', ctx)).getFormula();
  const gasHdr = uSh.getRange(vm.runInContext('colLetter_(UTILITIES.DATA_COL + 1) + UTILITIES.DATA_HEADER', ctx)).getFormula();
  const charts = uSh.getCharts();
  if (uSh.getRange('B3').getValue() === 'All utilities' && showDv && /All utilities/.test(JSON.stringify(showDv)) && /Water & Sewer/.test(JSON.stringify(showDv)) && !/Internet|Phone|Trash/.test(JSON.stringify(showDv)) && ss.namedRanges.has('UTIL_SHOW') && /'Utility Bills'/.test(histF) && /\$B\$3="All utilities"/.test(histF) && /"Gas"/.test(gasHdr) && /\$B\$3/.test(gasHdr) && charts.length === 2 && charts.every(c => c.type === 'LINE')) ok('Utilities tab: a Show dropdown (All utilities or one utility) that the tiles, both line charts and the bill history follow'); else bad('utilities tab: ' + JSON.stringify([uSh.getRange('B3').getValue(), !!showDv, histF.slice(0, 80), gasHdr.slice(0, 80), charts.length]));
  const UT = vm.runInContext('UTILITIES', ctx);
  if (UT.DATA_COL === 1 && UT.DATA_HEADER > UT.CHART2_ROW + UT.CHART_HEIGHT_ROWS - 1 && UT.HIST_BAR > UT.DATA_FIRST + UT.MONTHS && uSh.getRange('A' + UT.DATA_HEADER).getValue() === 'Month' && uSh.getRange('G' + UT.YOY_HEADER).getValue() === 'Month' && /numbers behind the charts/.test(uSh.getRange('A' + UT.DATA_BAR).getValue()) && uSh.getMaxColumns() === 9) ok('the numbers behind the charts sit in two tables under the charts and above the bill history; nothing is left to the right of the tab'); else bad('utilities data placement: ' + JSON.stringify([UT.DATA_COL, UT.DATA_HEADER, UT.HIST_BAR, uSh.getRange('A' + UT.DATA_HEADER).getValue(), uSh.getRange('G' + UT.YOY_HEADER).getValue()]));
  const monthLbl = uSh.getRange('A' + UT.DATA_FIRST).getFormula(), c1 = uSh.getCharts().filter(c => c.pos[0] === UT.CHART1_ROW)[0];
  if (/^=TEXT\(EDATE\(/.test(monthLbl) && c1.options.hAxis && c1.options.hAxis.showTextEvery === 1) ok('cost-by-month chart labels every month (text month labels, showTextEvery 1)'); else bad('month labels: ' + JSON.stringify([monthLbl, c1.options.hAxis]));
  const colAll = R(`refreshUtilityChartColors_('All utilities')`), colWater = R(`refreshUtilityChartColors_('Water & Sewer')`), colEl = R(`refreshUtilityChartColors_('Electric')`);
  const UC = UT.COLORS;
  if (colEl.drawn.join() === 'Electric' && colEl.series[0].color === UC['Electric'] && !colEl.series[1] && colAll.drawn.indexOf('Electric') >= 0 && colAll.series[colAll.drawn.indexOf('Electric')].color === UC['Electric'] && colAll.series[colAll.drawn.length].color === UT.TOTAL_COLOR && colWater.drawn.length === 0 && c1.options.series[0].color === UC['Electric']) ok('chart lines take their utility\'s own colour whichever utilities are drawn (Electric alone is blue, not the first colour in the list)'); else bad('chart colours: ' + JSON.stringify([colAll, colEl, colWater, c1.options.series]));
  R(`refreshUtilityChartColors_('All utilities')`);
  // the sample electric payments were filed as sample bills
  const ub = R(`readTable_(TABLES.UTIL)`);
  if (ub.length > 0 && ub.every(b => ['Electric', 'Gas', 'Water & Sewer'].indexOf(b.utility) >= 0 && b.status === 'Paid' && b.txId && /^SAMPLE/.test(b.notes))) ok('sample gas, electric and water payments are filed as paid sample bills on Utility Bills (' + ub.length + '); fixed bills such as internet are not'); else bad('sample bills: ' + JSON.stringify(ub.slice(0, 2)));
  // a statement bill is completed by its payment; an unknown payment adds a bill; a second run changes nothing
  R(`writeRows_(TABLES.UTIL, [{ id: 'UB-0900', utility: 'Gas', provider: 'Sample Gas Co', dueDate: new Date(2024, 9, 5), amount: 29.9, status: 'Due', source: 'Statement', notes: 'SAMPLE test' }])`);
  R(`writeRows_(TABLES.TX, [{ id: 'TX-900001', date: new Date(2024, 9, 3), description: 'SAMPLE GAS CO AUTOPAY', amount: 29.9, type: 'Expense', category: 'Housing', subcategory: 'Natural Gas', accountId: 'ACC-001', notes: 'SAMPLE test' }, { id: 'TX-900002', date: new Date(2024, 9, 20), description: 'SAMPLE CITY WATER', amount: 61.25, type: 'Expense', category: 'Housing', subcategory: 'Water & Sewer', accountId: 'ACC-001', notes: 'SAMPLE test' }])`);
  const run1 = R(`linkUtilityPayments_()`), run2 = R(`linkUtilityPayments_()`);
  const ub2 = R(`readTable_(TABLES.UTIL)`);
  const gasBill = ub2.filter(b => b.id === 'UB-0900')[0], water = ub2.filter(b => b.txId === 'TX-900002')[0];
  if (run1.linked === 1 && run1.created === 1 && run2.linked === 0 && run2.created === 0 && gasBill.status === 'Paid' && gasBill.txId === 'TX-900001' && water && water.utility === 'Water & Sewer' && water.status === 'Paid') ok('a utility payment completes its Due bill (within $1 and 25 days); one with no bill adds a paid bill; running again changes nothing'); else bad('linkUtilityPayments_: ' + JSON.stringify([run1, run2, gasBill && [gasBill.status, gasBill.txId], water]));
  // a card payment a few dollars over the bill (processing fee) still completes the bill, and the fee is noted
  R(`writeRows_(TABLES.UTIL, [{ id: 'UB-0950', utility: 'Electric', provider: 'Sample Electric Co', dueDate: new Date(2024, 10, 2), amount: 176.82, status: 'Due', source: 'Statement', notes: 'SAMPLE test' }])`);
  R(`writeRows_(TABLES.TX, [{ id: 'TX-900003', date: new Date(2024, 10, 3), description: 'SAMPLE ELECTRIC CARD PMT', amount: 179.81, type: 'Expense', category: 'Housing', subcategory: 'Electric', accountId: 'ACC-001', notes: 'SAMPLE test' }])`);
  const run3 = R(`linkUtilityPayments_()`);
  const feeBill = R(`readTable_(TABLES.UTIL).filter(function(b){ return b.id==='UB-0950'; })[0]`);
  if (run3.linked === 1 && run3.created === 0 && feeBill.txId === 'TX-900003' && feeBill.status === 'Paid' && near(feeBill.amount, 176.82) && /\$2\.99 over the bill/.test(feeBill.notes)) ok('a card payment a few dollars over its bill still completes the bill; the bill keeps its amount and the fee is noted'); else bad('fee match: ' + JSON.stringify([run3, feeBill]));
  if (near(feeBill.cardFee, 2.99)) ok('the card fee is written to the bill\'s Card Fee column'); else bad('card fee column: ' + JSON.stringify(feeBill.cardFee));
  const feeF = fsSh.getRange('B' + FINSUM.FEES_CARD).getFormula(), lateF = fsSh.getRange('C' + FINSUM.FEES_LATE).getFormula();
  const cats2 = R(`readTable_(TABLES.CATS)`);
  if (/Fees/.test(fsSh.getRange('A' + FINSUM.FEES_BAR).getValue()) && /'Utility Bills'/.test(feeF) && /"Card & Processing Fees"/.test(feeF) && /YEAR\(TODAY\(\)\)/.test(feeF) && /"Late Fees"/.test(lateF) && /EDATE\(TODAY\(\),-12\)/.test(lateF) && /'Debts'/.test(fsSh.getRange('B' + FINSUM.FEES_INTEREST).getFormula()) && fsSh.getRange('A' + FINSUM.NW_BAR).getValue() === 'Net worth' && cats2.some(c => c.subcategory === 'Card & Processing Fees') && cats2.some(c => c.subcategory === 'Late Fees')) ok('Financial Summary has a Fees block (card and processing, late, bank; this year and last 12 months; debt interest as an estimate) above Net worth, with matching subcategories'); else bad('fees block: ' + JSON.stringify([fsSh.getRange('A' + FINSUM.FEES_BAR).getValue(), feeF.slice(0, 100), lateF.slice(0, 80)]));
  const pasteSpec = vm.runInContext('PASTE_IMPORT.tables.UTIL', ctx);
  if (pasteSpec && pasteSpec.dedupe.join() === 'utility,dueDate,amount') ok('past bills can be imported from statements through the paste window (Utility Bills, deduplicated by utility, due date and amount)'); else bad('paste UTIL spec');
})();
(function () {
  const rcSh = ss.getSheetByName(SHEETS.RECUR);
  const subT = ss.getSheetByName(SHEETS.SPEND).getRange('F' + SPEND.TILE_SUB).getFormula();
  if (rcSh.getRange('E4').getValue() === 'Subscriptions & Memberships (Monthly)' && /"Memberships"/.test(rcSh.getRange('E5').getFormula()) && /"Subscriptions"/.test(rcSh.getRange('E5').getFormula()) && /'Recurring Payments'!\$D/.test(subT) && /SORT\(FILTER\(\{g,m\},m>0\),2,FALSE\)/.test(subT)) ok('subscriptions and memberships are added up together on Recurring Payments; the Spending tab lists the regular bills by group, largest first'); else bad('subscriptions total: ' + JSON.stringify([rcSh.getRange('E4').getValue(), rcSh.getRange('E5').getFormula().slice(0, 80), subT.slice(0, 80)]));
})();
(function () {
  const spSh = ss.getSheetByName(SHEETS.SPEND);
  const catF = spSh.getRange('A' + SPEND.CAT_FIRST).getFormula(), barF = spSh.getRange('G' + SPEND.CAT_FIRST).getFormula(), recF = spSh.getRange('A' + SPEND.REC_FIRST).getFormula(), paidF = spSh.getRange('E' + SPEND.REC_FIRST).getFormula();
  if (spSh.getRange('A1').getValue() === 'Spending' && spSh.getRange(SPEND.MONTH_CELL).getFormula() === '' && /"Children"/.test(catF) && /SORT\(FILTER/.test(catF) && /'Monthly Budget'/.test(catF) && /SPARKLINE/.test(barF) && /"color2"/.test(barF) && /'Recurring Payments'/.test(recF) && /"not yet"/.test(paidF) && spSh.getRange('A' + SPEND.HIST_FIRST).getFormula() === '=EDATE($B$3,-0)' && /Childcare/.test(spSh.getRange('C' + SPEND.HIST_HEADER).getValue()) && /Spending Type/.test(spSh.getRange('A1').getNote()) && !spSh.getRange('A' + SPEND.NOTE_ROW).getValue() && !spSh.getRange('A2').getValue() && spSh.hiddenRows && spSh.hiddenRows[SPEND.HELP_ROW]) ok('Spending tab: the month is typed on it; categories sorted with Children combined and a two-colour bar; recurring list with paid-this-month; six months by category; the description and definitions are a hover note on the title, the helper row is hidden'); else bad('spending tab: ' + JSON.stringify([spSh.getRange('A1').getValue(), catF.slice(0, 100), barF.slice(0, 60), recF.slice(0, 60), paidF.slice(0, 60)]));
  // Financial Summary: the typical month at a glance, and the simpler debt section (1.15.0)
  (function () {
    const V = FINSUM.CARD_VALUE, L = FINSUM.CARD_LABEL;
    const labels = ['A', 'C', 'E', 'G'].map(c => fsSh.getRange(c + L).getValue());
    const f = { take: fsSh.getRange('A' + V).getFormula(), fixed: fsSh.getRange('C' + V).getFormula(), flex: fsSh.getRange('E' + V).getFormula(), left: fsSh.getRange('G' + V).getFormula() };
    if (labels.join('|') === 'Coming In (typical month)|Fixed Costs|Flexible Spending (average)|Likely Left Over' && f.take === "=SUM('Expected Income'!$I$5:$I)" && /'Recurring Payments'/.test(f.fixed) && /"<>Loans"/.test(f.fixed) && /'Debts'/.test(f.fixed) && /SETTING_DEBT_EXTRA_ALL/.test(f.fixed) && /'Utility Bills'/.test(f.fixed) && /"Fixed"/.test(f.flex) && /\$F\$15=0/.test(f.flex) && /\/\$F\$15\)$/.test(f.flex) && f.left === '=N($A$' + V + ')-N($C$' + V + ')-N($E$' + V + ')' && /'Savings & Reserves'!\$J/.test(f.fixed) && !/Average Monthly (Gross|Take-Home|Spending|Savings)/.test(fsSh.getRange('A1:I' + FINSUM.HIST_BAR).getValues().join('|'))) ok('Financial Summary shows four numbers for a typical month: coming in (Expected Income), fixed costs (bills, debt payments, average utilities), flexible (average of everything not Fixed), and what is left over; the four 3-month average cards are gone'); else bad('summary cards: ' + JSON.stringify([labels, f.take, f.fixed.slice(0, 120), f.flex.slice(0, 120), f.left]));
    const kF = fsSh.getRange('F' + FINSUM.WINDOW_ROW).getFormula();
    if (/^=IFERROR\(ROWS\(UNIQUE\(FILTER\('Transactions'/.test(kF) && /-6\)/.test(kF) && /this month so far/.test(fsSh.getRange('F' + FINSUM.CARD_SUB).getFormula()) && /with savings/.test(fsSh.getRange('G' + FINSUM.CARD_SUB).getFormula()) && /provisional/.test(fsSh.getRange('G' + FINSUM.CARD_SUB).getFormula()) && /Planned savings/.test(fsSh.getRange('C' + FINSUM.CARD_SUB).getFormula()) && /'Savings & Reserves'/.test(fsSh.getRange('D' + FINSUM.CARD_SUB).getFormula()) && !fsSh.getRange('A' + FINSUM.FLOW_LINE).getValue() && /planned savings/.test(fsSh.getRange('C' + FINSUM.CARD_LABEL).getNote()) && /Recurring Payments/.test(fsSh.getRange('C' + FINSUM.CARD_LABEL).getNote()) && /Where you stand/.test(fsSh.getRange('A1').getNote()) && !fsSh.getRange('A2').getValue() && fsSh.hiddenRows && fsSh.hiddenRows[FINSUM.WINDOW_ROW] && /Quarterly Debt Review/.test(fsSh.getRange('A' + FINSUM.DEBT_BAR).getNote()) && /^=IFERROR\("PSLF/.test(fsSh.getRange('A' + FINSUM.DEBT_NOTE).getFormula()) && FINSUM.MONTHS_CELL === 'B14' && fsSh.cfRules.some(r => /\$G\$11<0/.test(r.formula || JSON.stringify(r)))) ok('the flexible average counts only months that have spending (this month so far until there is one); the left-over card turns red below zero; the months control for the lower sections sits under the cards'); else bad('summary flow details: ' + kF);
    const dl = fsSh.getRange('A' + FINSUM.DEBT_LIST_FIRST).getFormula();
    const dLabels = ['A', 'D', 'G'].map(c => fsSh.getRange(c + FINSUM.DEBT_LABEL).getValue());
    const dHdr = fsSh.getRange('A' + FINSUM.DEBT_LIST_HEADER + ':F' + FINSUM.DEBT_LIST_HEADER).getValues()[0];
    if (dLabels.join('|') === 'Household Debt|Estimated Monthly Interest|Total Minimum Payments' && /^=SUM\('Debts'!/.test(fsSh.getRange('A' + FINSUM.DEBT_VALUE).getFormula()) && !/Student Loans"|excl\./.test(fsSh.getRange('A' + FINSUM.DEBT_VALUE).getFormula() + dLabels.join()) && dHdr.join('|') === 'Debt|Balance|Rate|Minimum|Est. Interest / mo|Next Due' && /SORT\(FILTER\(\{'Debts'!/.test(dl) && /ISNUMBER\('Debts'!/.test(dl) && /,2,FALSE\)/.test(dl) && /PSLF/.test(fsSh.getRange('A' + FINSUM.DEBT_NOTE).getFormula()) && /^Income by Person — a typical month/.test(fsSh.getRange('A' + FINSUM.INCOME_BAR).getValue())) ok('the debt section is one household total, monthly interest and minimum payments, with every debt that has a balance or a payment listed underneath (largest first); no student-loan split'); else bad('debt section: ' + JSON.stringify([dLabels, dHdr, dl.slice(0, 160)]));
    const dsh = ss.getSheetByName(SHEETS.DEBTS);
    const band = [1, 3, 5, 7, 9, 11].map(c => dsh.getRange(4, c).getValue());
    if (band.join('|') === 'Household Debt|Estimated Monthly Interest|Total Minimum Payments|PSLF Progress (of 120)||' && /^=SUM\(/.test(dsh.getRange(5, 1).getFormula()) && !ss.allFormulas.some(x => x.sheet === SHEETS.DEBTS && /CEILING\(MONTH\(TODAY\(\)\)\/3\)/.test(x.f))) ok('the Debts tab opens with four boxes: household debt, estimated monthly interest, total minimum payments and PSLF progress; Current Quarter Ends is gone'); else bad('debts band: ' + band.join('|'));
    const rows = `[
      { date: new Date(2026, 9, 3), amount: 300, type: 'Expense', spendingType: 'Flexible' }, { date: new Date(2026, 9, 5), amount: 900, type: 'Expense', spendingType: 'Fixed' },
      { date: new Date(2026, 9, 9), amount: 50, type: 'Refund', spendingType: 'Flexible' }, { date: new Date(2026, 9, 12), amount: 70, type: 'Expense', spendingType: '' },
      { date: new Date(2026, 7, 2), amount: 100, type: 'Expense', spendingType: 'Unexpected' }, { date: new Date(2026, 7, 2), amount: 999, type: 'Expense', spendingType: 'Flexible', isDeleted: true },
      { date: new Date(2026, 3, 2), amount: 500, type: 'Expense', spendingType: 'Flexible' }, { date: new Date(2026, 10, 4), amount: 44, type: 'Expense', spendingType: 'Flexible' },
      { date: new Date(2026, 10, 5), amount: 800, type: 'Expense', spendingType: 'Fixed' }, { date: new Date(2026, 9, 20), amount: 400, type: 'Transfer' }]`;
    const tf = R(`typicalFlexible_(${rows}, new Date(2026, 10, 12))`), tf0 = R(`typicalFlexible_(${rows}, new Date(2027, 9, 12))`), tfNow = R(`typicalFlexible_([{ date: new Date(2026, 10, 4), amount: 44, type: 'Expense', spendingType: 'Flexible' }, { date: new Date(2026, 10, 5), amount: 800, type: 'Expense', spendingType: 'Fixed' }], new Date(2026, 10, 12))`);
    if (tf.months === 2 && near(tf.average, 210) && tf.provisional === false && tfNow.months === 0 && near(tfNow.average, 44) && tfNow.provisional === true && tf0.months === 0) ok('flexible average: non-fixed spending over the months that have any (two of the last six here), refunds off, fixed bills, deleted rows, transfers and older months left out; with no full month it is this month so far'); else bad('typicalFlexible_: ' + JSON.stringify([tf, tfNow, tf0]));
    const ut = `[{ dueDate: new Date(2026, 4, 10), amount: 60 }, { dueDate: new Date(2026, 7, 10), amount: 90 }, { dueDate: new Date(2026, 9, 10), amount: 30 }, { dueDate: new Date(2026, 10, 10), amount: 500 }, { dueDate: new Date(2025, 9, 10), amount: 700 }]`;
    if (near(R(`averageUtilities_(${ut}, new Date(2026, 10, 12))`), 30) && R(`averageUtilities_([], new Date(2026, 10, 12))`) === 0) ok('utilities average: the bills of the last 12 months spread over the months since the first of them (this month and older bills left out)'); else bad('averageUtilities_: ' + R(`averageUtilities_(${ut}, new Date(2026, 10, 12))`));
  })();
  // payroll deposits into an account the bank feed cannot reach (1.16.0)
  (function () {
    const inc = `[{ id: 'I1', person: 'Ben', employer: 'Lakeview Schools', payDate: new Date(2026, 9, 30) },
      { id: 'I2', person: 'Ben', employer: 'Lakeview Schools', payDate: new Date(2026, 10, 13) },
      { id: 'I3', person: 'ben', employer: 'lakeview schools ', payDate: new Date(2026, 10, 27) },
      { id: 'I4', person: 'Ben', employer: 'Lakeview Schools', payDate: new Date(2026, 11, 11) },
      { id: 'I5', person: 'Valerie', employer: 'Lakeview Schools', payDate: new Date(2026, 10, 20) },
      { id: 'I6', person: 'Ben', employer: 'Corner Cafe', payDate: new Date(2026, 10, 14) }]`;
    const src = `[{ person: 'Ben', employer: 'Lakeview Schools', payrollDepositAmount: 75 }]`;
    const p1 = R(`payrollDepositPlan_({ id: 'A', currentBalance: 1000, lastUpdated: new Date(2026, 9, 30) }, ${src}, ${inc}, new Date(2026, 10, 30))`);
    const p2 = R(`payrollDepositPlan_({ id: 'A', currentBalance: 1000, lastUpdated: new Date(2026, 10, 27) }, ${src}, ${inc}, new Date(2026, 10, 30))`);
    const p3 = R(`payrollDepositPlan_({ id: 'A', currentBalance: '', lastUpdated: '' }, ${src}, ${inc}, new Date(2026, 10, 30))`);
    if (p1.count === 2 && near(p1.add, 150) && p1.through.getDate() === 27 && p1.ids.join() === 'I2,I3' && p2.count === 0 && p3.count === 0) ok('payroll deposit plan: each paycheck of that person and employer after the balance date and up to today adds the amount (a paycheck on the balance date, a future one, another person or employer do not); no balance set means nothing is added'); else bad('payrollDepositPlan_: ' + JSON.stringify([p1, p2, p3]));

    const y = new Date().getFullYear(), m = new Date().getMonth(), dd = new Date().getDate();
    const ago = (n) => `new Date(${y}, ${m}, ${dd - n})`;
    R(`writeRows_(TABLES.ACCOUNTS, [{ id: 'ACC-950', name: 'SAMPLE HSA', institution: 'Sample HSA Co', accountType: 'HSA', includeNW: 'Yes', currentBalance: 500, lastUpdated: ${ago(20)}, notes: 'SAMPLE test' }, { id: 'ACC-951', name: 'SAMPLE linked HSA', institution: 'Sample HSA Co', accountType: 'HSA', includeNW: 'Yes', currentBalance: 900, lastUpdated: ${ago(20)}, connectionId: 'CONN-001', notes: 'SAMPLE test' }])`);
    R(`writeRows_(TABLES.EXPECT, [{ id: 'EXP-950', person: 'Ben', employer: 'SAMPLE Hsa Employer', frequency: 'Biweekly', typicalTakeHome: 100, active: true, payrollDepositAccount: 'ACC-950', payrollDepositAmount: 40, notes: 'SAMPLE test' }, { id: 'EXP-951', person: 'Valerie', employer: 'SAMPLE Linked Employer', frequency: 'Biweekly', typicalTakeHome: 100, active: true, payrollDepositAccount: 'ACC-951', payrollDepositAmount: 40, notes: 'SAMPLE test' }])`);
    // zero pay, so these test paychecks change no income total elsewhere in the suite
    R(`writeRows_(TABLES.INCOME, [{ id: 'INC-9950', payDate: ${ago(14)}, person: 'Ben', employer: 'SAMPLE Hsa Employer', gross: 0, notes: 'SAMPLE test' }, { id: 'INC-9951', payDate: ${ago(0)}, person: 'Ben', employer: 'SAMPLE Hsa Employer', gross: 0, notes: 'SAMPLE test' }, { id: 'INC-9952', payDate: ${ago(30)}, person: 'Ben', employer: 'SAMPLE Hsa Employer', gross: 0, notes: 'SAMPLE test' }, { id: 'INC-9953', payDate: ${ago(5)}, person: 'Valerie', employer: 'SAMPLE Linked Employer', gross: 0, notes: 'SAMPLE test' }])`);
    const c1 = R(`creditPayrollDeposits_()`), c2 = R(`creditPayrollDeposits_()`);
    const acc = (id) => R(`readTable_(TABLES.ACCOUNTS).filter(function(a){ return a.id === '${id}'; })[0]`);
    const a = acc('ACC-950'), b = acc('ACC-951');
    if (c1.accounts === 1 && c1.paychecks === 2 && near(a.currentBalance, 580) && a.lastUpdated.getDate() === new Date().getDate() && c2.paychecks === 0 && near(acc('ACC-950').currentBalance, 580) && near(b.currentBalance, 900) && /SAMPLE HSA: \+\$80\.00 from 2 paycheck\(s\), now \$580\.00/.test(c1.details.join())) ok('each paycheck since the balance was set adds its payroll deposit to the account once (a second run adds nothing); an account the bank feed updates is left alone'); else bad('creditPayrollDeposits_: ' + JSON.stringify([c1, c2, a && [a.currentBalance, String(a.lastUpdated)], b && b.currentBalance]));
    // typing a balance by hand on an unconnected account resets Last Updated to today (via onEdit)
    const accDef = vm.runInContext('TABLES.ACCOUNTS', ctx);
    const ash = ss.getSheetByName(SHEETS.ACCOUNTS);
    const cb = accDef.columns.findIndex(c => c.key === 'currentBalance') + 1, lu = accDef.columns.findIndex(c => c.key === 'lastUpdated') + 1;
    ash.getRange(a.__row, lu).setValue(new Date(2020, 0, 1)); ash.getRange(a.__row, cb).setValue(610);
    R(`onEdit({ range: ss_().getSheetByName(SHEETS.ACCOUNTS).getRange(${a.__row}, ${cb}), value: 610 })`);
    ash.getRange(b.__row, lu).setValue(new Date(2020, 0, 1));
    R(`onEdit({ range: ss_().getSheetByName(SHEETS.ACCOUNTS).getRange(${b.__row}, ${cb}), value: 900 })`);
    const a2 = acc('ACC-950'), b2 = acc('ACC-951');
    if (a2.lastUpdated && typeof a2.lastUpdated.getTime === 'function' && a2.lastUpdated.getFullYear() === new Date().getFullYear() && a2.lastUpdated.getDate() === new Date().getDate() && b2.lastUpdated.getFullYear() === 2020) ok('typing a balance on an account the feed does not update sets its Last Updated to today, so later paychecks count from there; a connected account is not touched'); else bad('balance typed: ' + JSON.stringify([String(a2.lastUpdated), String(b2.lastUpdated)]));
    // since 3.15 the setting can live on Accounts, so one paycheck can feed several accounts (HSA, 457, 401(k))
    R(`writeRows_(TABLES.ACCOUNTS, [{ id: 'ACC-952', name: 'SAMPLE 457', institution: 'Sample Plan Co', accountType: 'Retirement', includeNW: 'Yes', currentBalance: 1000, lastUpdated: ${ago(20)}, payrollSource: 'EXP-950', payrollPerPaycheck: 10, notes: 'SAMPLE test' },
      { id: 'ACC-953', name: 'SAMPLE 401k', institution: 'Sample Plan Co', accountType: 'Retirement', includeNW: 'Yes', currentBalance: 2000, lastUpdated: ${ago(20)}, payrollSource: 'EXP-950', payrollPerPaycheck: 25.5, notes: 'SAMPLE test' },
      { id: 'ACC-954', name: 'SAMPLE bad source', institution: 'Sample Plan Co', accountType: 'Retirement', includeNW: 'Yes', currentBalance: 5, lastUpdated: ${ago(20)}, payrollSource: 'EXP-999', payrollPerPaycheck: 1, notes: 'SAMPLE test' }])`);
    // the HSA keeps its Expected Income setting and also gets it on Accounts: it must count once
    (function () { const ad = vm.runInContext('TABLES.ACCOUNTS', ctx); const row = acc('ACC-950').__row; ash.getRange(row, ad.columns.findIndex(c => c.key === 'payrollSource') + 1).setValue('EXP-950'); ash.getRange(row, ad.columns.findIndex(c => c.key === 'payrollPerPaycheck') + 1).setValue(40); ash.getRange(row, ad.columns.findIndex(c => c.key === 'lastUpdated') + 1).setValue(R(`${ago(20)}`)); ash.getRange(row, ad.columns.findIndex(c => c.key === 'currentBalance') + 1).setValue(500); })();
    const c3 = R(`creditPayrollDeposits_()`);
    if (near(acc('ACC-952').currentBalance, 1020) && near(acc('ACC-953').currentBalance, 2051) && near(acc('ACC-950').currentBalance, 580) && near(acc('ACC-954').currentBalance, 5) && c3.details.some(d => /SAMPLE bad source: Payroll Deposit From EXP-999 is not on Expected Income/.test(d))) ok('one paycheck feeds several accounts set on Accounts (457 +$20, 401(k) +$51 for two paychecks); an account set in both places counts once; an unknown source is reported'); else bad('per-account payroll: ' + JSON.stringify([acc('ACC-952').currentBalance, acc('ACC-953').currentBalance, acc('ACC-950').currentBalance, c3.details]));
    // an amount cell that reads back as a date (wrong cell format) is ignored, never added as a huge number
    R(`writeRows_(TABLES.ACCOUNTS, [{ id: 'ACC-955', name: 'SAMPLE date amount', institution: 'Sample Plan Co', accountType: 'Retirement', includeNW: 'Yes', currentBalance: 70, lastUpdated: ${ago(20)}, payrollSource: 'EXP-950', payrollPerPaycheck: new Date(1900, 6, 18), notes: 'SAMPLE test' }])`);
    R(`creditPayrollDeposits_()`);
    if (near(acc('ACC-955').currentBalance, 70)) ok('a per-paycheck amount that reads back as a date is ignored, not added as a huge number'); else bad('date amount added: ' + acc('ACC-955').currentBalance);
    // a tab not yet upgraded (narrower than the schema) is still read, the new columns as blank
    (function () {
      const nar = ss.insertSheet('Narrow'); const def = JSON.parse(JSON.stringify(vm.runInContext('TABLES.ACCOUNTS', ctx))); def.sheet = 'Narrow';
      nar.maxCols = 14; nar.getRange(def.firstRow, 1, 1, 14).setValues([['ACC-1', 'x', 'y', 'Savings', '', 'Yes', '', 5, '', '', '', '', false, '']]);
      const rows = R(`readTable_(${JSON.stringify(def)})`);
      if (rows.length === 1 && rows[0].id === 'ACC-1' && rows[0].payrollSource === '' && rows[0].payrollPerPaycheck === '') ok('a tab that has not had the upgrade yet (fewer columns than the schema) is still read; the new columns read as blank'); else bad('narrow read: ' + JSON.stringify(rows));
      ss.deleteSheet(nar); // SAFETY-APPROVED: test only, removes the scratch tab this test created on the mock
    })();
    const def = vm.runInContext('TABLES.EXPECT', ctx);
    const keys = def.columns.map(c => c.key);
    if (keys.slice(-4).join() === 'notes,payrollDepositAccount,payrollDepositAmount,payDays' && def.columns[keys.length - 3].v.idsOf === 'ACCOUNTS') ok('Payroll Deposit To, Payroll Deposit per Paycheck and Paydays are appended to Expected Income in that order (delivered by the upgrade)'); else bad('expect columns: ' + keys.slice(-4));
  })();
  // coffee shops tracked on their own (1.16.1)
  (function () {
    const food = vm.runInContext('TAXONOMY', ctx).filter(t => t[0] === 'Food').map(t => t[1]);
    const cs = R(`readTable_(TABLES.CATS)`).filter(c => c.category === 'Food');
    if (food.indexOf('Coffee Shops') >= 0 && food.indexOf('Snacks') >= 0 && food.indexOf('Coffee & Snacks') < 0 && cs.some(c => c.subcategory === 'Coffee Shops' && c.active === true && c.spendingType === 'Flexible' && c.needWant === 'Want') && cs.some(c => c.subcategory === 'Snacks' && c.active === true)) ok('Food has Coffee Shops and Snacks as separate subcategories (Coffee & Snacks retired), both wants and flexible'); else bad('coffee split: ' + food.join(', '));
  })();
  // About your accounts, under the Savings & Reserves table (1.20.0)
  (function () {
    const fdef = vm.runInContext('TABLES.FUNDS', ctx), fsh = ss.getSheetByName(SHEETS.FUNDS);
    const tableEnd = R(`syncLastRow_(tdef_('FUNDS'))`); // the suite extends every table earlier on, as the menu item does
    const top = tableEnd + 3, hdr = top + 3, r1 = hdr + 1;
    const noteF = fsh.getRange('A' + (top + 1)).getFormula();
    const noteCell = ss.getRangeByName('SETTING_ACCOUNTS_NOTE');
    if (/SETTING_ACCOUNTS_NOTE/.test(noteF) && /^=IFERROR\(/.test(noteF) && noteCell && noteCell.getSheet().getName() === SHEETS.SETUP && noteCell.getValue() === ''
      && /A reading section/.test(fsh.getRange('A' + (top + 2)).getValue())
      && /accountsNote: get\('SETTING_ACCOUNTS_NOTE'/.test(vm.runInContext('readSettings_.toString()', ctx)) && /SETTING_ACCOUNTS_NOTE/.test(vm.runInContext('restoreSettings_.toString()', ctx)))
      ok('About your accounts opens with the note from App Setup (blank by default, kept across upgrades), then the explanation line');
    else bad('accounts note: ' + JSON.stringify([noteF, noteCell && noteCell.getValue(), fsh.getRange('A' + (top + 2)).getValue()]));
    const heads = ['B', 'C', 'D'].map(c => fsh.getRange(c + hdr).getValue());
    const nameF = fsh.getRange('B' + r1).getFormula(), aboutF = fsh.getRange('D' + r1).getFormula();
    const fEmpty = Array.from({ length: 12 }, (_, i) => fsh.getRange('F' + (hdr + 1 + i)).getFormula()).every(f => f === '');
    const last = R(`syncLastRow_(tdef_('FUNDS'))`);
    if (/About your accounts/.test(fsh.getRange('A' + top).getValue()) && heads.join('|') === 'Account|Type|What it is'
      && /="Retirement"\)\+/.test(nameF) && /="HSA"\)/.test(nameF) && /="Pension"\)/.test(nameF) && !/="Savings"\)/.test(nameF) && !/="Investment"\)/.test(nameF) && /"Yes"/.test(nameF)
      && /\{"Retirement","HSA","Pension"\}/.test(nameF) && /SORT\(/.test(nameF)
      && /'Accounts'!\$Q\$5:\$Q/.test(aboutF) && /No description yet/.test(aboutF) && !/Bank feed, every night/.test(aboutF + nameF)
      && fEmpty && last === tableEnd && fsh.merges.indexOf('D' + r1 + ':P' + r1) >= 0 && !fsh.merges.some(m => { const row = Number(String(m).replace(/^[A-Z]+/, '').split(':')[0]); return row > 4 && row <= tableEnd; })) ok('Savings & Reserves ends with About your accounts, a reading section: each retirement account and the HSA, then the pension last (no savings or investment accounts), with its name, type and the About This Account text, and no balances or amounts; column F stays free, so the table still ends where it did, and when the table is extended the section moves below it with nothing left inside the table'); else bad('funds guide: ' + JSON.stringify([fsh.getRange('A' + top).getValue(), heads, last, fEmpty, nameF.slice(0, 200), aboutF.slice(-120)]));
    const adef = vm.runInContext('TABLES.ACCOUNTS', ctx);
    if (adef.columns[16].key === 'about' && adef.columns[16].h === 'About This Account' && adef.columns[17].key === 'paymentDueDay') ok('About This Account stays column Q of Accounts, with Payment Due Day appended after it (both delivered by the upgrade)'); else bad('about column');
  })();
  // Groceries: Costco receipts, duplicate trips, splitting the card charge (1.22.0)
  (function () {
    const d = (y, m, dd, h) => `new Date(${y}, ${m}, ${dd}, ${h || 12}, 0)`;
    // pure: duplicates keep the export copy; a second photo of the same trip is set aside; a different total is a different trip
    const dup = R(`(function () {
      const L = (id, trip, src, net, day) => ({ id, tripId: trip, date: ${d(2030, 0, 5)}, store: 'Costco', location: 'SAMPLE TOWN', net, discount: 0, source: src, __row: 0 });
      const lines = [L('a1', 'P1', 'Receipt photo', 60), L('a2', 'P1', 'Receipt photo', 40.5), L('b1', 'E1', 'Costco export', 100.5),
        L('c1', 'P2', 'Receipt photo', 100.5), L('x1', 'P3', 'Receipt photo', 99)];
      const trips = groceryTrips_(lines);
      return groceryDuplicateTrips_(trips).map(x => x.trip.tripId + '>' + x.keep.tripId).sort().join(',') + '|' + trips.length;
    })()`);
    if (dup === 'P1>E1,P2>E1|4') ok('a Costco trip sent twice counts once: photo copies of a trip that is also in the export are set aside (same location, day and item subtotal); a different total is a different trip'); else bad('grocery duplicates: ' + dup);
    // pure: tax goes to the non-food parts; an all-food receipt puts its tax on groceries; parts add up to the charge
    const sp = R(`(function () {
      const t = { rows: [{ net: 80, category: 'Food', subcategory: 'Groceries' }, { net: 20, category: 'Food', subcategory: 'Groceries' }, { net: 15, category: 'Housing', subcategory: 'Household Supplies' }, { net: 5, category: 'Child Expenses', subcategory: 'Supplies' }] };
      const a = groceryChargeSplit_(t, 121.2).map(p => p.subcategory + ' ' + p.amount.toFixed(2)).join(', ');
      const b = groceryChargeSplit_({ rows: [{ net: 10, category: 'Food', subcategory: 'Groceries' }] }, 10.3).map(p => p.subcategory + ' ' + p.amount.toFixed(2)).join(', ');
      const c = groceryChargeSplit_({ rows: [{ net: 30, category: 'Food', subcategory: 'Groceries' }, { net: 10, category: 'Food', subcategory: 'Alcohol' }] }, 40.6).map(p => p.subcategory + ' ' + p.amount.toFixed(2)).join(', ');
      return a + ' | ' + b + ' | ' + c;
    })()`);
    if (sp === 'Groceries 100.00, Household Supplies 15.90, Supplies 5.30 | Groceries 10.30 | Groceries 30.00, Alcohol 10.60') ok('a Costco charge splits by its receipt: groceries at their receipt price, the sales tax spread over the taxed parts (non-food and alcohol), the parts adding up to the charge'); else bad('grocery split: ' + sp);
    // pure: the charge is a Costco expense on the trip day or a few days later, for the subtotal plus at most the tax
    const fc = R(`(function () {
      const trip = { subtotal: 100, date: ${d(2030, 0, 5)}, store: 'Costco' };
      const T = (id, desc, amt, day, extra) => Object.assign({ id, description: desc, amount: amt, type: 'Expense', date: new Date(2030, 0, day) }, extra || {});
      const rows = [T('t1', 'COSTCO WHSE #0001', 101.2, 4), T('t2', 'COSTCO WHSE #0001', 140, 6), T('t3', 'MEIJER', 101.2, 6), T('t4', 'COSTCO WHSE #0001', 101.2, 6, { type: 'Split Parent', splitRole: 'Parent' }),
        T('t5', 'COSTCO WHSE #0001', 101.2, 12), T('t6', 'COSTCO WHSE #0001', 103, 7), T('t7', 'Costco', 100, 6)];
      const a = findGroceryCharge_(trip, rows, {});
      const b = findGroceryCharge_(trip, rows, { t7: true });
      return (a && a.id) + ',' + (b && b.id);
    })()`);
    if (fc === 't7,t6') ok('the card charge for a trip: a Costco expense from the trip day to five days later, for the subtotal plus at most the sales tax, not already split or matched; closest day first'); else bad('grocery charge match: ' + fc);
    // on the Sheet: a photo trip finds its charge and splits it; the export copy arriving later replaces the photo copy and is not split again
    const gdef = vm.runInContext('TABLES.GROC', ctx);
    const gsh = ss.getSheetByName(SHEETS.GROC);
    R(`writeRows_(TABLES.TX, [{ id: 'TX-950001', date: new Date(2030, 0, 6), description: 'COSTCO WHSE #0001', amount: 121.2, type: 'Expense', category: 'Food', subcategory: 'Groceries', accountId: 'ACC-001', notes: 'SAMPLE test' }])`);
    const line = (id, trip, src, no, name, net, cat, sub) => `{ id: '${id}', tripId: '${trip}', date: new Date(2030, 0, 5, 17, 43), store: 'Costco', location: 'SAMPLE TOWN', itemNo: ${no}, receiptName: '${name}', qty: 1, unitPrice: ${net}, amount: ${net}, discount: 0, net: ${net}, source: '${src}', notes: 'SAMPLE test' }`;
    R(`writeRows_(TABLES.GROC, [${line('GI-900001', 'CO-PHOTO-1', 'Receipt photo', 11, 'SAMPLE BERRY', 100)}, ${line('GI-900002', 'CO-PHOTO-1', 'Receipt photo', 22, 'SAMPLE TOWEL', 15)}, ${line('GI-900003', 'CO-PHOTO-1', 'Receipt photo', 33, 'SAMPLE WIPES', 5)}])`);
    // the mock does not evaluate formulas: put in what Grocery Item Names would give
    const setCats = () => R(`readTable_(TABLES.GROC)`).forEach(l => {
      const map = { 11: ['Food', 'Groceries'], 22: ['Housing', 'Household Supplies'], 33: ['Child Expenses', 'Supplies'] }[l.itemNo];
      if (!map) return;
      gsh.getRange(l.__row, gdef.columns.findIndex(c => c.key === 'category') + 1).setValue(map[0]);
      gsh.getRange(l.__row, gdef.columns.findIndex(c => c.key === 'subcategory') + 1).setValue(map[1]);
    });
    setCats();
    const r1 = R(`refreshGroceries_()`);
    const tx1 = R(`readTable_(TABLES.TX)`);
    const parent = tx1.find(t => t.id === 'TX-950001');
    const kids = tx1.filter(t => t.parentTxId === 'TX-950001');
    const kidSum = Math.round(kids.reduce((s, k) => s + Number(k.amount), 0) * 100) / 100;
    const linked = R(`readTable_(TABLES.GROC)`).filter(l => l.tripId === 'CO-PHOTO-1').every(l => l.txId === 'TX-950001');
    if (r1.split === 1 && parent.type === 'Split Parent' && parent.splitRole === 'Parent' && parent.receiptRef === 'CO-PHOTO-1' && kids.length === 3 && kidSum === 121.2
      && kids.some(k => k.subcategory === 'Groceries' && Number(k.amount) === 100) && kids.every(k => k.splitRole === 'Child' && k.type === 'Expense' && /Costco receipt CO-PHOTO-1/.test(k.notes)) && linked)
      ok('every sync matches a Costco trip to its card charge and splits it by the receipt (Groceries, Household Supplies, kids\' supplies), the children adding up to the charge; the receipt lines record the charge');
    else bad('grocery split on the Sheet: ' + JSON.stringify([r1, parent && parent.type, kids.map(k => k.subcategory + ' ' + k.amount), kidSum, linked]));
    R(`writeRows_(TABLES.GROC, [${line('GI-900004', 'CO-21234', 'Costco export', 11, 'SAMPLE BERRY', 100)}, ${line('GI-900005', 'CO-21234', 'Costco export', 22, 'SAMPLE TOWEL', 15)}, ${line('GI-900006', 'CO-21234', 'Costco export', 33, 'SAMPLE WIPES', 5)}])`);
    setCats();
    const r2 = R(`refreshGroceries_()`);
    const g2 = R(`readTable_(TABLES.GROC)`);
    const photo = g2.filter(l => l.tripId === 'CO-PHOTO-1'), exp = g2.filter(l => l.tripId === 'CO-21234');
    const kids2 = R(`readTable_(TABLES.TX)`).filter(t => t.parentTxId === 'TX-950001');
    if (r2.removed === 1 && r2.split === 0 && photo.every(l => l.isDeleted === true && Object.prototype.toString.call(l.deletedAt) === '[object Date]' && /Duplicate of trip CO-21234/.test(l.notes)) && exp.every(l => l.isDeleted !== true && l.txId === 'TX-950001') && kids2.length === 3)
      ok('the export copy of a trip already in from a photo replaces it: the photo lines are marked deleted (never removed), the export lines take over the bank charge, and the charge is not split twice');
    else bad('grocery replace: ' + JSON.stringify([r2, photo.map(l => l.isDeleted), exp.map(l => l.txId), kids2.length]));
    // the tab
    const grSh = ss.getSheetByName(SHEETS.GROCERY);
    if (/\[GROC\.STORE_FIRST, GROC\.STORE_MONTHS, W\][\s\S]*setHorizontalAlignment\('left'\)/.test(R('buildGroceries_.toString()')) && !/setHorizontalAlignment\('center'\)\s*;\s*\n\s*sh\.getRange\(GROC\.(ITEM|TOP|TRIP)/.test(R('buildGroceries_.toString()'))) ok('Groceries tables read from the left, under their column titles'); else bad('grocery tables alignment');
    {
      const gc = ss.getSheetByName(SHEETS.GROCHARTS);
      const charts = gc.getCharts();
      const at = (row) => charts.find(c => c.pos && c.pos[0] === R('GCHART.' + row));
      const c1 = at('CHART1_ROW'), c2 = at('CHART2_ROW'), c3 = at('CHART3_ROW'), c4 = at('CHART4_ROW');
      const f1 = gc.getRange('B' + (R('GCHART.DATA_HEADER') + 1)).getFormula(), f2 = gc.getRange('F' + (R('GCHART.DATA_HEADER') + 1)).getFormula();
      const sc = R('JSON.stringify([groceryChartScale_([265.12, 725.38, "", 0]), groceryChartScale_([]), groceryChartScale_([100])])');
      if (grSh.getCharts().length === 0 && charts.length === 4 && c1 && c2 && c3 && c4 && c1.type === 'COLUMN' && c2.type === 'LINE' && c3.type === 'COLUMN' && c4.type === 'LINE'
        && c1.ranges[1].getNumRows() === 25 && c3.ranges[1].getNumRows() === 13 && c1.options.vAxis.gridlines.count >= 2 && c1.options.vAxis.viewWindow.min === 0
        && /="Costco"\)/.test(f1) && /="Alcohol"\)/.test(f1) && /MINIFS\(/.test(f2) && /'Transactions'!/.test(f2)
        && sc === '[{"top":800,"count":9},{"top":100,"count":2},{"top":100,"count":2}]')
        ok('Grocery Charts tab: four graphs, one view each (Costco food each month and 3-month average for 24 months; groceries at every store each month and 3-month average for 12 months) on a $100 scale fitted to the tallest bar; none left on the Groceries tab');
      else bad('grocery charts: ' + JSON.stringify([grSh.getCharts().length, charts.length, c1 && c1.type, c2 && c2.type, sc, f1.slice(0, 60)]));
      const shareF = grSh.getRange('C' + R('GROC.TILE_VALUE')).getFormula(), itemBar = grSh.getRange('A' + R('GROC.ITEM_BAR')).getFormula();
      if (grSh.getRange('C' + R('GROC.TILE_LABEL')).getValue() === 'Share of groceries by store' && /SORT\(HSTACK/.test(shareF) && /TEXT\(a\/t,"0%"\)/.test(shareF)
        && /What you bought in "&TEXT\(\$B\$3,"mmmm yyyy"\)/.test(itemBar))
        ok('Groceries: the share tile gives every store its percentage (biggest first), and the item list heading names the month');
      else bad('share tile / heading: ' + JSON.stringify([grSh.getRange('C' + R('GROC.TILE_LABEL')).getValue(), itemBar]));
    }
    const mCell = ss.getRangeByName('GROC_MONTH');
    const itemF = grSh.getRange('A' + R('GROC.ITEM_FIRST')).getFormula(), storeF = grSh.getRange('B' + R('GROC.STORE_HEADER')).getFormula(), tripF = grSh.getRange('A' + R('GROC.TRIP_FIRST')).getFormula(), topF = grSh.getRange('A' + R('GROC.TOP_FIRST')).getFormula();
    if (grSh.getRange('A1').getValue() === 'Groceries' && mCell && mCell.getSheet().getName() === SHEETS.GROCERY && Object.prototype.toString.call(mCell.getValue()) === '[object Date]'
      && /'Grocery Items'!/.test(itemF) && /\[GROC|'Grocery Items'!\$S\$5:\$S/.test(itemF) && /SORT\(/.test(itemF) && /\(\?i\)costco/.test(storeF) && /'Transactions'!/.test(storeF)
      && /'Grocery Items'!\$B\$5:\$B/.test(tripF) && /waiting/.test(tripF) && /Earlier|first/.test(topF) && grSh.getRange('A' + R('GROC.TRIP_HEADER')).getValue() === 'Date'
      && !/COUNTUNIQUE/.test(itemF + storeF + tripF + topF))
      ok('Groceries tab: a Month to look at, tiles, grocery spending by store from Transactions (Costco first), every item bought that month, the top items with price then and now, and every Costco trip with its bank charge');
    else bad('groceries tab: ' + JSON.stringify([grSh.getRange('A1').getValue(), itemF.slice(0, 160), storeF.slice(0, 120)]));
  })();
  // hover lists on the three tiles (1.13.1)
  (function () {
    const tx = `[
      { date: new Date(2026, 10, 2), amount: 900, type: 'Expense', category: 'Housing', subcategory: 'Mortgage or Rent', description: 'SAMPLE LANDLORD', spendingType: 'Fixed', needWant: 'Need' },
      { date: new Date(2026, 10, 3), amount: 60, type: 'Expense', category: 'Food', subcategory: 'Groceries', description: 'SAMPLE MARKET', spendingType: 'Flexible', needWant: 'Need' },
      { date: new Date(2026, 10, 9), amount: 45.5, type: 'Expense', category: 'Food', subcategory: 'Groceries', description: 'SAMPLE CO-OP', spendingType: 'Flexible', needWant: 'Need' },
      { date: new Date(2026, 10, 9), amount: 5.5, type: 'Refund', category: 'Food', subcategory: 'Groceries', description: 'SAMPLE MARKET', spendingType: 'Flexible', needWant: 'Need' },
      { date: new Date(2026, 10, 10), amount: 12, type: 'Expense', category: 'Food', subcategory: 'Coffee Shops', description: 'SAMPLE CAFE', spendingType: 'Flexible', needWant: 'Want' },
      { date: new Date(2026, 10, 11), amount: 1234.5, type: 'Expense', category: 'Health', subcategory: 'Doctor', description: 'SAMPLE CLINIC', spendingType: 'Unexpected', needWant: '' },
      { date: new Date(2026, 10, 11), amount: 400, type: 'Transfer', description: 'TO SAVINGS' },
      { date: new Date(2026, 10, 12), amount: 77, type: 'Expense', category: 'Food', subcategory: 'Dining Out', description: 'DELETED ROW', spendingType: 'Flexible', needWant: 'Want', isDeleted: true },
      { date: new Date(2026, 9, 30), amount: 50, type: 'Expense', category: 'Food', subcategory: 'Dining Out', description: 'LAST MONTH', spendingType: 'Flexible', needWant: 'Want' }]`;
    const rec = `[
      { name: 'Rent', group: 'Housing', category: 'Housing', subcategory: 'Mortgage or Rent', amount: 900, frequency: 'Monthly', dueDay: 1, active: true },
      { name: 'Sitter', group: 'Other', category: 'Childcare', subcategory: 'Nanny', amount: 60, frequency: 'Weekly', dueDay: '', active: true },
      { name: 'Streaming', group: 'Subscriptions', category: 'Entertainment', subcategory: 'Streaming Services', amount: '', frequency: 'Monthly', dueDay: 22, active: true },
      { name: 'Old gym', group: 'Memberships', category: 'Health', subcategory: 'Gym & Fitness', amount: 30, frequency: 'Monthly', dueDay: 3, active: false }]`;
    const n = R(`spendingNoteTexts_(${tx}, ${rec}, new Date(2026, 10, 1), 'Nov 12, 6:00 PM')`);
    const ff = n.fixedFlex, nw = n.needsWants, rc = n.recurring;
    if (/^November 2026/.test(ff) && /FIXED: \$900\.00\n  Mortgage or Rent  \$900\.00  \(SAMPLE LANDLORD\)/.test(ff) && /FLEXIBLE: \$112\.00\n  Groceries  \$100\.00  \(SAMPLE MARKET, SAMPLE CO-OP\)\n  Coffee Shops  \$12\.00/.test(ff) && /UNEXPECTED: \$1,234\.50/.test(ff) && ff.indexOf('FIXED') < ff.indexOf('FLEXIBLE') && !/DELETED ROW|LAST MONTH|TO SAVINGS/.test(ff) && /As of Nov 12, 6:00 PM/.test(ff)) ok('fixed vs flexible note: each spending type with its total, then its subcategories (largest first) with who was paid; refunds come off; deleted rows, transfers and other months are left out'); else bad('fixed/flex note:\n' + ff);
    if (/NEED: \$1,000\.00/.test(nw) && /WANT: \$12\.00\n  Coffee Shops/.test(nw) && /NOT MARKED YET: \$1,234\.50\n  Doctor/.test(nw) && /change its Need\/Want/.test(nw)) ok('needs vs wants note: needs, wants and anything not marked yet, each with its subcategories'); else bad('needs/wants note:\n' + nw);
    if (/^Recurring bills: \$1,160\.00 a month, 3 active/.test(rc) && /HOUSING: \$900\.00 a month\n  Rent  \$900\.00 monthly, due the 1st  · paid in November 2026/.test(rc) && /Sitter  \$60\.00 weekly \(\$260\.00 a month\)  · not seen yet in November 2026/.test(rc) && /Streaming  amount not set, due the 22nd/.test(rc) && !/Old gym/.test(rc) && rc.indexOf('HOUSING') < rc.indexOf('OTHER')) ok('recurring bills note: every active bill by group (largest first) with its amount, frequency, due day and whether this month\'s payment has been seen; inactive bills are left out'); else bad('recurring note:\n' + rc);
    const sp = ss.getSheetByName(SHEETS.SPEND);
    const did = R(`refreshSpendingNotes_()`);
    const notes = ['A', 'C', 'F'].map(c => [SPEND.TILE_LABEL, SPEND.TILE_VALUE, SPEND.TILE_SUB].map(r => sp.getRange(c + r).getNote()));
    if (did === true && notes.every(col => col[0] === '' && col[1] && col[2] === '') && /what counts as fixed/.test(notes[0][1]) && /what counts as a need/.test(notes[1][1]) && /^Recurring bills: /.test(notes[2][1]) && /SAMPLE/i.test(notes[2][1] + notes[0][1])) ok('each Spending tile carries one hover note, on its big number (none on the label or the small line)'); else bad('tile notes: ' + JSON.stringify([did, notes.map(col => col.map(x => String(x).slice(0, 30)))]));
    // the list follows a change: a new recurring bill shows after the next refresh
    R(`writeRows_(TABLES.RECUR, [{ id: 'REC-950', name: 'SAMPLE Test Bill', paymentType: 'Bill', group: 'Other', category: 'Housing', subcategory: 'Internet', amount: 41, frequency: 'Monthly', dueDay: 9, active: true, notes: 'SAMPLE test' }])`);
    const before = sp.getRange('F' + SPEND.TILE_VALUE).getNote();
    R(`refreshSpendingNotes_()`);
    const after = sp.getRange('F' + SPEND.TILE_VALUE).getNote();
    if (!/SAMPLE Test Bill/.test(before) && /SAMPLE Test Bill  \$41\.00 monthly, due the 9th/.test(after)) ok('the recurring list picks up a new bill at the next refresh'); else bad('note refresh: ' + after.slice(0, 200));
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'apps-script', 'Plaid.gs'), 'utf8') + require('fs').readFileSync(require('path').join(__dirname, '..', 'apps-script', 'Main.gs'), 'utf8') + require('fs').readFileSync(require('path').join(__dirname, '..', 'apps-script', 'Upgrade.gs'), 'utf8');
    if ((src.match(/refreshSpendingNotes_\(\)/g) || []).length >= 4) ok('the notes are refreshed by every sync, by the upgrade, by a new build and from onEdit'); else bad('refreshSpendingNotes_ hooks missing');
  })();
  // bills that record themselves (1.14.0): rent counts from its due day, and only once
  (function () {
    const rc = `{ id: 'REC-T1', name: 'Rent', amount: 900, category: 'Housing', subcategory: 'Mortgage or Rent', dueDay: 1 }`;
    const mk = (extra) => `[{ id: 'TX-1', date: new Date(2026, 10, 2), amount: 300, type: 'Expense', category: 'Housing', subcategory: 'Mortgage or Rent', notes: 'Venmo' }, { id: 'TX-2', date: new Date(2026, 10, 3), amount: 80, type: 'Expense', category: 'Housing', subcategory: 'Electric' }, { id: 'TX-3', date: new Date(2026, 9, 30), amount: 900, type: 'Expense', category: 'Housing', subcategory: 'Mortgage or Rent' }, { id: 'TX-4', date: new Date(2026, 10, 5), amount: 50, type: 'Expense', category: 'Housing', subcategory: 'Mortgage or Rent', isDeleted: true }${extra || ''}]`;
    const p1 = R(`autoRecordPlan_(${rc}, ${mk()}, new Date(2026, 10, 1), new Date(2026, 10, 12))`);
    const p2 = R(`autoRecordPlan_(${rc}, ${mk(`, { id: 'TX-9', date: new Date(2026, 10, 1), amount: 600, type: 'Expense', category: 'Housing', subcategory: 'Mortgage or Rent', notes: 'Recorded automatically from Recurring Payments REC-T1 for November 2026 [REC-T1|2026-11].' }, { id: 'TX-5', date: new Date(2026, 10, 9), amount: 650, type: 'Expense', category: 'Housing', subcategory: 'Mortgage or Rent' }`)}, new Date(2026, 10, 1), new Date(2026, 10, 12))`);
    const p3 = R(`autoRecordPlan_({ id: 'REC-T2', name: 'Late bill', amount: 40, category: 'Housing', subcategory: 'Internet', dueDay: 31 }, [], new Date(2026, 10, 1), new Date(2026, 10, 12))`);
    if (p1.due === true && near(p1.paid, 300) && near(p1.remainder, 600) && p1.existing === null && p1.date.getDate() === 1 && near(p2.paid, 950) && p2.remainder === 0 && p2.existing && p2.existing.id === 'TX-9' && p3.due === false && p3.date.getDate() === 30) ok('automatic bill plan: the entry holds the bill minus this month\'s real payments in its category and subcategory (other subcategories, other months, deleted rows and the automatic entry itself do not count); nothing before the due day'); else bad('autoRecordPlan_: ' + JSON.stringify([p1, p2, p3]));

    // end to end on the mock workbook: a ticked monthly bill due on the 1st
    const today = new Date(), y = today.getFullYear(), m = today.getMonth();
    const D = (day) => `new Date(${y}, ${m}, ${day})`;
    const txBefore = R(`readTable_(TABLES.TX).length`);
    R(`writeRows_(TABLES.RECUR, [{ id: 'REC-960', name: 'SAMPLE Test Rent', paymentType: 'Bill', group: 'Housing', category: 'Housing', subcategory: 'Home Maintenance', amount: 900, frequency: 'Monthly', dueDay: 1, accountId: 'ACC-001', owner: 'Household', hhPersonal: 'Household', active: true, autoRecord: true, notes: 'SAMPLE test' }, { id: 'REC-961', name: 'SAMPLE Weekly', group: 'Other', category: 'Childcare', subcategory: 'Nanny', amount: 60, frequency: 'Weekly', active: true, autoRecord: true, notes: 'SAMPLE test' }])`);
    const r1 = R(`recordRecurringBills_()`), r1b = R(`recordRecurringBills_()`);
    const find = () => R(`readTable_(TABLES.TX).filter(function(t){ return String(t.notes).indexOf('[REC-960|') >= 0; })`);
    const e1 = find()[0];
    if (r1.created === 1 && r1b.created === 0 && r1b.adjusted === 0 && e1 && near(e1.amount, 900) && e1.type === 'Expense' && e1.category === 'Housing' && e1.subcategory === 'Home Maintenance' && e1.accountId === 'ACC-001' && e1.spendingType && e1.status === 'Posted' && e1.date.getDate() === 1 && e1.date.getMonth() === m && /^SAMPLE — Recorded automatically from Recurring Payments REC-960/.test(e1.notes) && /\(recorded automatically\)/.test(e1.description) && R(`readTable_(TABLES.TX).length`) === txBefore + 1 && r1.skipped.some(x => /SAMPLE Weekly: only Monthly/.test(x))) ok('a ticked monthly bill is written to Transactions once, on its due day, at its amount; a second run adds nothing; a weekly bill is not recorded and the report says why'); else bad('auto record create: ' + JSON.stringify([r1, r1b, e1]));
    // a real part payment arrives: the automatic entry shrinks by it
    R(`writeRows_(TABLES.TX, [{ id: 'TX-920001', date: ${D(1)}, description: 'Venmo', amount: 400, type: 'Expense', category: 'Housing', subcategory: 'Home Maintenance', accountId: 'ACC-001', spendingType: 'Fixed', status: 'Posted', notes: 'SAMPLE test' }])`);
    const r2 = R(`recordRecurringBills_()`), e2 = find()[0];
    // the rest arrives: the automatic entry is soft-deleted, never removed
    R(`writeRows_(TABLES.TX, [{ id: 'TX-920002', date: ${D(1)}, description: 'Venmo', amount: 500, type: 'Expense', category: 'Housing', subcategory: 'Home Maintenance', accountId: 'ACC-001', spendingType: 'Fixed', status: 'Posted', notes: 'SAMPLE test' }])`);
    const r3 = R(`recordRecurringBills_()`), e3 = find()[0], r3b = R(`recordRecurringBills_()`);
    if (r2.adjusted === 1 && r2.created === 0 && near(e2.amount, 500) && e2.id === e1.id && r3.closed === 1 && e3.isDeleted === true && e3.deletedAt && e3.id === e1.id && find().length === 1 && r3b.closed === 0 && r3b.adjusted === 0) ok('as real payments in the bill\'s category arrive, the automatic entry shrinks by them and is soft-deleted once they cover the bill, so the month counts the bill once'); else bad('auto record adjust: ' + JSON.stringify([r2, e2 && e2.amount, r3, e3 && e3.isDeleted, r3b]));
    // one of the payments is recategorized: the entry comes back for what is uncovered again
    R(`(function(){ const d = tdef_('TX'); const row = findRowById_(d, 'TX-920002'); ss_().getSheetByName(d.sheet).getRange(row, colIndex_(d, 'subcategory')).setValue('Home Repairs'); })()`);
    const r4 = R(`recordRecurringBills_()`), e4 = find()[0];
    if (r4.adjusted === 1 && e4.isDeleted === false && near(e4.amount, 500) && /closed|adjusted|recorded/.test(R(`describeRecurringAuto_(${JSON.stringify(r3)})`)) && R(`describeRecurringAuto_({ created: 0, adjusted: 0, closed: 0, skipped: [], details: [] })`) === '') ok('if a payment is later moved to another subcategory, the automatic entry is restored for the uncovered part'); else bad('auto record restore: ' + JSON.stringify([r4, e4 && [e4.isDeleted, e4.amount]]));
    const paidF = spSh.getRange('E' + SPEND.REC_FIRST).getFormula();
    const recNote = R(`spendingNoteTexts_([{ date: new Date(2026, 10, 1), amount: 600, type: 'Expense', category: 'Housing', subcategory: 'Mortgage or Rent', notes: 'Recorded automatically from Recurring Payments REC-1 [REC-1|2026-11]' }, { date: new Date(2026, 10, 2), amount: 300, type: 'Expense', category: 'Housing', subcategory: 'Mortgage or Rent', description: 'Venmo' }], [{ name: 'Rent', group: 'Housing', category: 'Housing', subcategory: 'Mortgage or Rent', amount: 900, frequency: 'Monthly', dueDay: 1, active: true, autoRecord: true }], new Date(2026, 10, 1), '')`).recurring;
    if (/SUMIFS\(/.test(paidF) && /"<>\*Recorded automatically\*"/.test(paidF) && /Rent  \$900\.00 monthly, due the 1st  · \$300\.00 paid so far in November 2026  · counted automatically from its due day/.test(recNote)) ok('Paid This Month? and the recurring hover list count real payments only: an automatic entry is not a payment, and part payments add up'); else bad('paid check: ' + JSON.stringify([paidF.slice(0, 200), recNote]));
    const def = vm.runInContext('TABLES.RECUR', ctx);
    if (def.columns[def.columns.length - 1].key === 'autoRecord' && def.columns[def.columns.length - 1].h === 'Record Automatically?' && def.columns[def.columns.length - 2].key === 'matchSource') ok('Record Automatically? is appended as the last column of Recurring Payments (delivered by the upgrade)'); else bad('autoRecord column position');
  })();
  // typical month, Compare with, the average bars and the checklist (1.13.0)
  (function () {
    const H = SPEND.HELP_ROW, wsF = spSh.getRange('B' + H).getFormula(), weF = spSh.getRange('C' + H).getFormula(), kF = spSh.getRange('D' + H).getFormula();
    const dv = spSh.getRange(SPEND.COMPARE_CELL).getDataValidation();
    if (/EDATE\(\$B\$3,-13\)/.test(wsF) && /SWITCH\(\$E\$3,"Last 6 full months",6,"Last 12 full months",12,3\)/.test(wsF) && /EDATE\(\$B\$3,-11\)/.test(weF) && /EDATE\(\$B\$3,-1\)/.test(weF) && /^=IFERROR\(ROWS\(UNIQUE\(FILTER\('Transactions'/.test(kF) && /"Expense"/.test(kF) && /"Refund"/.test(kF) && dv && SPEND.COMPARE.every(o => JSON.stringify(dv).indexOf(o) >= 0)) ok('Compare with is a dropdown of four choices; its window (first month, last month, months that have spending) is calculated in three cells'); else bad('compare window: ' + JSON.stringify([wsF, weF, kF.slice(0, 80), dv]));
    const hdr = spSh.getRange('A' + SPEND.CAT_HEADER + ':I' + SPEND.CAT_HEADER).getValues()[0];
    const usedF = spSh.getRange('F' + SPEND.CAT_FIRST).getFormula(), totTyp = spSh.getRange('E' + (SPEND.CAT_FIRST + SPEND.CAT_ROWS)).getFormula();
    const K = '\\$D\\$' + H;
    if (hdr[4] === 'Typical Month' && hdr[5] === 'Used' && new RegExp(K).test(catF) && new RegExp('">="&\\$B\\$' + H).test(catF) && new RegExp('"<="&\\$C\\$' + H).test(catF) && /\$B\d+\/\$E\d+/.test(usedF) && new RegExp('^=IF\\(' + K + '=0,0,').test(totTyp) && new RegExp('/' + K + '\\)$').test(totTyp) && /"max",mx/.test(barF) && new RegExp(SPEND.COLOR_OVER).test(barF)) ok('the category table sets This Month beside Typical Month (the window total divided by the months that have spending), with Used and a bar that fills toward the typical month and turns red past it'); else bad('typical month table: ' + JSON.stringify([hdr, usedF, totTyp.slice(0, 160), barF.slice(0, 160)]));
    const allText = ss.allFormulas.filter(f => f.sheet === SHEETS.SPEND).map(f => f.f).join('\n') + '\n' + spSh.getRange('A1:I' + SPEND.LAST_ROW).getValues().map(r => r.join('|')).join('\n');
    if (!/on pace|3-Month Avg|Dashboard/i.test(allText)) ok('nothing on the Spending tab predicts the rest of the month, and it no longer points to a Dashboard'); else bad('spending tab still mentions: ' + (allText.match(/on pace|3-Month Avg|Dashboard/i) || [])[0]);
    const avgF = spSh.getRange('A' + SPEND.AVG_FIRST).getFormula(), avgBar = spSh.getRange('C' + SPEND.AVG_FIRST).getFormula();
    if (/Average spending by category/.test(spSh.getRange('A' + SPEND.AVG_BAR).getValue()) && /SORT\(FILTER\(\{cats,av\},av>0\),2,FALSE\)/.test(avgF) && /"Children"/.test(avgF) && /SPARKLINE/.test(avgBar) && /"charttype","bar"/.test(avgBar) && spSh.merges.indexOf('C' + SPEND.AVG_FIRST + ':I' + SPEND.AVG_FIRST) >= 0 && SPEND.AVG_BAR > SPEND.HIST_BAR && SPEND.CHECK_BAR > SPEND.AVG_BAR && /Compare with/.test(spSh.getRange('A' + SPEND.AVG_BAR).getNote()) && !spSh.getRange('A' + SPEND.AVG_NOTE).getValue()) ok('near the bottom, Average spending by category lists each category largest first with a sideways bar across the page; the note names the months counted'); else bad('average bars: ' + JSON.stringify([spSh.getRange('A' + SPEND.AVG_BAR).getValue(), avgF.slice(-120), avgBar.slice(0, 100)]));
    const flexHdr = spSh.getRange('G' + SPEND.REC_HEADER + ':I' + SPEND.REC_HEADER).getValues()[0], flexF = spSh.getRange('G' + SPEND.REC_FIRST).getFormula();
    const tileSubs = [['A', 'B'], ['C', 'E']].map(([n, a]) => spSh.getRange(n + SPEND.TILE_SUB).getFormula() + spSh.getRange(a + SPEND.TILE_SUB).getFormula());
    if (flexHdr[2] === 'Typical Month' && new RegExp(K).test(flexF) && /"Flexible"/.test(flexF) && tileSubs.every(f => /Typical/.test(f) && new RegExp(K).test(f)) && spSh.getRange('A' + SPEND.FLEX_LABEL).getValue() === 'Amount Available This Month' && spSh.getRange('F' + SPEND.FLEX_LABEL).getValue() === 'Spent This Week') ok('the tiles and the flexible subcategories show their typical figures; Current Flexible Spending sits on the Spending tab'); else bad('typical on tiles: ' + JSON.stringify([flexHdr, tileSubs.map(f => f.slice(0, 60))]));
    // the JavaScript twin that Run QA compares the Sheet with
    const rows = `[
      { date: new Date(2026, 7, 5), amount: 100, type: 'Expense' }, { date: new Date(2026, 7, 20), amount: 40, type: 'Refund' },
      { date: new Date(2026, 9, 3), amount: 300, type: 'Expense' }, { date: new Date(2026, 9, 9), amount: 999, type: 'Expense', isDeleted: true },
      { date: new Date(2026, 9, 12), amount: 500, type: 'Transfer' }, { date: new Date(2026, 10, 2), amount: 70, type: 'Expense' },
      { date: new Date(2025, 10, 15), amount: 240, type: 'Expense' }, { date: new Date(2026, 4, 1), amount: 600, type: 'Expense' }]`;
    const t3 = R(`typicalMonth_(${rows}, new Date(2026, 10, 1), 'Last 3 full months')`), t6 = R(`typicalMonth_(${rows}, new Date(2026, 10, 1), 'Last 6 full months')`), ly = R(`typicalMonth_(${rows}, new Date(2026, 10, 12), 'Same 3 months last year')`), none = R(`typicalMonth_(${rows}, new Date(2025, 10, 1), 'Last 3 full months')`);
    if (t3.months === 2 && near(t3.total, 180) && /2026 – .*2026/.test(t3.label) && t6.months === 3 && near(t6.total, 320) && ly.months === 1 && near(ly.total, 240) && /2025 – .*2025/.test(ly.label) && none.months === 0 && none.total === 0) ok('typical month: months with no spending are skipped (two of three counted), refunds come off, deleted rows and transfers are ignored, the current month is never in the window; same three months last year works'); else bad('typicalMonth_: ' + JSON.stringify([t3, t6, ly, none]));
  })();
})();
/* 2026-11-27: a recurring bill's Next Payment steps forward past dates by its frequency on the Spending list and Recurring Payments */
(function () {
  const sp = g.__ss.getSheetByName(SHEETS.SPEND), rc = g.__ss.getSheetByName(SHEETS.RECUR);
  const a = sp.getRange('A' + SPEND.REC_FIRST).getFormula(), b = rc.getRange(9, 6).getFormula();
  const steps = (f) => /CEILING\(\(TODAY\(\)-/.test(f) && /"Weekly"/.test(f) && /"Quarterly"/.test(f) && /EDATE\(/.test(f) && /EOMONTH\(TODAY\(\),1\)/.test(f);
  if (steps(a) && steps(b) && /^=IFERROR\(LET\(nd,/.test(b) && /nd>=TODAY\(\),nd<=TODAY\(\)\+14/.test(b)) ok('a recurring bill whose Next Payment Date has passed shows its next date stepped forward by its frequency (weekly, biweekly, monthly, quarterly, semiannual, annual), or the next Due Day when there is no date, on the Spending list and in Due in the next 14 days');
  else bad('recurring next date: ' + JSON.stringify([a.slice(0, 120), b.slice(0, 120)]));
})();
/* 2026-11-27: every other row a shade darker on the data tabs and the summary tables, as the last rule so meaningful colors win */
(function () {
  const band = (sh) => (sh.cfRules || []).filter(r => /ISEVEN\(ROW\(\)\)/.test(String(r.formula || '')));
  const tx = g.__ss.getSheetByName(SHEETS.TX), fs = g.__ss.getSheetByName(SHEETS.FINSUM), sp = g.__ss.getSheetByName(SHEETS.SPEND);
  const txLast = tx.cfRules[tx.cfRules.length - 1];
  const okTx = band(tx).length === 1 && /ISEVEN\(ROW\(\)\)/.test(String(txLast.formula)) && txLast.bg === R('COLORS.BAND') && tx.cfRules.length > 1;
  R(`addBandRule_(ss_().getSheetByName(SHEETS.TX), ss_().getSheetByName(SHEETS.TX).getRange(TABLES.TX.firstRow, 1, TABLES.TX.lastRow - TABLES.TX.firstRow + 1, TABLES.TX.columns.length))`);
  const again = band(tx).length === 1;
  if (okTx && again && band(fs).length === 5 && band(sp).length === 5) ok('every other row is a shade darker on the data tabs (Transactions shown) and in the Financial Summary and Spending tables, as the last conditional format so over-budget, deleted and review colors still win; running it again adds nothing');
  else bad('row banding: ' + JSON.stringify([okTx, again, band(fs).length, band(sp).length]));
})();
/* 2026-11-27: the utilities in Fixed Costs are the bills due in the same month last year, else the 12-month average (fictional bills) */
(function () {
  const v = R(`(function () {
    const D = (y, m, d) => new Date(y, m - 1, d);
    const bills = [{ utility: 'Electric', dueDate: D(2029, 11, 3), amount: 150 }, { utility: 'Gas', dueDate: D(2029, 11, 5), amount: 30 }, { utility: 'Electric', dueDate: D(2030, 6, 3), amount: 90 },
      { utility: 'Water', dueDate: D(2030, 1, 10), amount: 60 }, { utility: 'Water', dueDate: D(2030, 7, 10), amount: 60 }];
    const a = utilitiesFixed_(bills, D(2030, 11, 20)), b = utilitiesFixed_(bills, D(2030, 12, 20));
    const water = averageUtilities_(bills.filter(x => x.utility === 'Water'), D(2030, 11, 20));
    return [a.amount === Math.round((150 + 30 + water) * 100) / 100, a.some, a.lastYear, b.some, b.amount > 0];
  })()`);
  if (JSON.stringify(v) === JSON.stringify([true, true, false, false, true])) ok('utilities in Fixed Costs: each utility counts its bill due in the same month last year (gas and electric change with the season), or its own 12-month average when it had none that month (water every other month)');
  else bad('utilities same month last year: ' + JSON.stringify(v));
})();
/* 2026-12-04: a utility billed every three months counts its year of bills spread by month in Fixed Costs, never a whole bill (fictional) */
(function () {
  const v = R(`(function () {
    const D = (y, m, d) => new Date(y, m - 1, d);
    const water = [D(2026, 1, 8), D(2026, 4, 16), D(2026, 7, 16), D(2026, 10, 13)].map((d, i) => ({ utility: 'Water & Sewer', dueDate: d, amount: [180, 220, 210, 200][i] }));
    const gas = [{ utility: 'Gas', dueDate: D(2025, 12, 2), amount: 90 }, { utility: 'Gas', dueDate: D(2026, 1, 2), amount: 150 }];
    const dec = utilitiesFixed_(water.concat(gas), D(2026, 12, 4)), jan = utilitiesFixed_(water.concat(gas), D(2027, 1, 4));
    const dup = utilitiesFixed_(water.concat([{ utility: 'Water & Sewer', dueDate: D(2026, 10, 20), amount: 5 }]), D(2026, 12, 4));
    const two = (n) => [1, 3, 5, 7].slice(0, n).map(m => ({ utility: 'Trash', dueDate: D(2026, m, 5), amount: 60 }));
    return [dec.amount, jan.amount, dec.spread, dec.lastYear, dup.amount, utilitiesFixed_(two(3), D(2026, 12, 4)).spread, utilitiesFixed_(two(4), D(2026, 12, 4)).spread,
      utilitiesFixed_([1, 3, 6].map(m => ({ utility: 'Trash', dueDate: D(2026, m, 5), amount: 60 })), D(2026, 12, 4)).spread];
  })()`);
  const fsF = ss.getSheetByName(SHEETS.FINSUM) ? JSON.stringify(ss.allFormulas.filter(x => /bn>=3/.test(x.f)).length) : '0';
  if (JSON.stringify(v) === JSON.stringify([157.5, 217.5, 1, true, 67.92, 0, 1, 1]) && Number(fsF) > 0)
    ok('utilities in Fixed Costs: water billed every three months counts its last 12 months of bills over 12 months ($810 ÷ 12 = $67.50) in a bill month and between bills alike, gas still uses the same month last year, a second row in one month is not a new bill month, bills two months apart need four bill months (three bills 2 and 3 months apart, an average of 2.5, are spread here although the calendar, which needs even gaps, keeps them monthly: on purpose, Fixed Costs only needs the average), and the Financial Summary formula does the same');
  else bad('utilities billed every few months: ' + JSON.stringify(v) + ' formula hits ' + fsF);
})();
/* 2026-11-26 (option A): under each summary box, the names and the amounts are two cells with the same lines, so each amount sits beside its name */
(function () {
  const lines = (f) => (String(f).match(/CHAR\(10\)/g) || []).length;
  const fs = g.__ss.getSheetByName(SHEETS.FINSUM), sp = spSh0;
  const pairs = [[fs, FINSUM.CARD_SUB, 'A', 'B'], [fs, FINSUM.CARD_SUB, 'C', 'D'], [fs, FINSUM.CARD_SUB, 'E', 'F'], [fs, FINSUM.CARD_SUB, 'G', 'I'],
    [sp, SPEND.CARD_SUB, 'A', 'D'], [sp, SPEND.CARD_SUB, 'E', 'I'], [sp, SPEND.TILE_SUB, 'A', 'B'], [sp, SPEND.TILE_SUB, 'C', 'E'], [sp, SPEND.TILE_SUB, 'F', 'I'],
    [sp, SPEND.FLEX_SUB, 'A', 'B'], [sp, SPEND.FLEX_SUB, 'C', 'E'], [sp, SPEND.FLEX_SUB, 'F', 'I']];
  const bad_ = pairs.filter(([sh, r, n, a]) => { const nf = sh.getRange(n + r).getFormula(), af = sh.getRange(a + r).getFormula(); return !nf || !af || lines(nf) !== lines(af) || lines(nf) < 1; })
    .map(([sh, r, n, a]) => sh.getName() + '!' + n + r + '/' + a + r);
  if (!bad_.length && fs.merges.indexOf('G' + FINSUM.CARD_SUB + ':H' + FINSUM.CARD_SUB) >= 0 && sp.merges.indexOf('F' + SPEND.TILE_SUB + ':H' + SPEND.TILE_SUB) >= 0 && R('COLORS.BOX_LINES'))
    ok('each summary box on the Financial Summary and the Spending tab lists what makes it up one item per line, names on the left and amounts on the right, with the same lines in both');
  else bad('box lines do not pair up: ' + bad_.join(', '));
})();
if (/Take-home/.test(spSh0.getRange('A' + SPEND.FLEX_SUB).getFormula()) && /Planned savings/.test(spSh0.getRange('A' + SPEND.FLEX_SUB).getFormula()) && /plannedSavings|'Monthly Plan'/.test(spSh0.getRange('B' + SPEND.FLEX_SUB).getFormula()) && /Automatic target/.test(spSh0.getRange('A' + SPEND.FLEX_SUB).getFormula()) && /set by hand/.test(spSh0.getRange('A' + SPEND.FLEX_SUB).getFormula()) && !spSh0.getRange('A' + SPEND.EXPECT_LINE).getValue()) ok('the Amount Available box shows how the flexible figure is reached, step by step, and says whether the target is automatic or set by hand'); else bad('flexible steps missing: ' + spSh0.getRange('A' + SPEND.FLEX_SUB).getFormula().slice(0, 80));

/* 10c. Paste Import: a pb_block from the pay stub skill becomes Income rows */
const pasteSh = g.__ss.getSheetByName(SHEETS.PASTE);
if (pasteSh && pasteSh.getRange('A1').getValue() === 'Paste Import — Rows from Photos' && g.__ss.namedRanges.has('PASTE_STATUS')) ok('Paste Import tab built with a status cell'); else bad('paste import tab missing');
const pb_incBefore = R(`readTable_(TABLES.INCOME).length`);
const d1s = dIso(300), d2s = dIso(314); // well outside the snapshot's six-month window
const pb_block = [
  ['HFT-IMPORT', 'v1', 'INCOME', '', '', '', '', '', '', '', '', '', '', ''],
  ['payDate', 'Person', 'employer', 'incomeType', 'Gross Pay', 'fedTax', 'stateTax', 'ssMed', 'health', 'retirement', 'otherDed', 'depositAccount', 'notes', 'stubTakeHome'],
  [d1s, 'Ben', 'Sample School District', 'Salary', '2,500.00', '210.00', '95.00', '191.25', '120.00', '180.00', '14.00', 'ACC-007', 'period 10/20–11/02', '1689.75'],
  [d2s, 'Valerie', 'Sample Clinic', 'Salary', '2100', '160', '80', '160.65', '95', '105', '0', 'ACC-007', '', '1480'],
  [d1s, 'ben', 'Sample School District', 'Salary', '2500', '210', '95', '191.25', '120', '180', '14', 'ACC-007', 'duplicate of row 1', '1689.75'],
];
pasteSh.getRange(5, 1, pb_block.length, pb_block[0].length).setValues(pb_block);
const pb_imp1 = R(`importPastedRows_({ confirm: true })`);
const pb_incAfter = R(`readTable_(TABLES.INCOME)`);
const pb_newInc = pb_incAfter.filter(i => /Imported from Paste Import/.test(String(i.notes)));
if (pb_imp1.status === 'imported' && pb_imp1.imported === 2 && pb_imp1.skipped === 1 && pb_incAfter.length === pb_incBefore + 2 && pb_newInc.length === 2 && pb_newInc.every(i => /^INC-\d{4}$/.test(i.id) && i.payDate && i.lastUpdated) && near(pb_newInc.filter(i => i.person === 'Ben')[0].gross, 2500) && near(pb_newInc.filter(i => i.person === 'Ben')[0].ssMed, 191.25) && pb_newInc.filter(i => i.person === 'Valerie')[0].depositAccount === 'ACC-007') ok('pay stub pb_block → 2 Income rows with IDs, numbers parsed from $ and commas, the duplicate inside the pb_block skipped'); else bad('paste import: ' + JSON.stringify([pb_imp1, pb_newInc]));
if (/Expected Income: 2 new regular paycheck row\(s\) created/.test(pb_imp1.message) && R(`readTable_(TABLES.EXPECT).filter(function(x){ return x.employer === 'Sample School District' || x.employer === 'Sample Clinic'; }).length`) === 2) ok('importing pay stubs for new employers creates their Expected Income rows'); else bad('expected rows after import: ' + pb_imp1.message);
if (pb_imp1.warnings.length === 1 && /Row 2: CHECK: stub net pay \$1480\.00 differs/.test(pb_imp1.warnings[0]) && /CHECK: stub net pay/.test(pb_newInc.filter(i => i.person === 'Valerie')[0].notes) && !/CHECK/.test(pb_newInc.filter(i => i.person === 'Ben')[0].notes)) ok('a stub whose net pay does not match gross − deductions is flagged in its Notes; a matching one is not'); else bad('stub check: ' + JSON.stringify(pb_imp1.warnings));
if (/2 row\(s\) → Income/.test(g.__ss.getRangeByName('PASTE_STATUS').getValue()) && g.__props.PASTE_LAST_HASH) ok('status cell and last-import hash written'); else bad('paste status: ' + g.__ss.getRangeByName('PASTE_STATUS').getValue());
const pb_imp2 = R(`importPastedRows_({ confirm: true })`);
if (pb_imp2.status === 'nothing' && /already imported/.test(pb_imp2.message) && R(`readTable_(TABLES.INCOME).length`) === pb_incBefore + 2) ok('running the import again on the same pb_block adds nothing'); else bad('re-import: ' + JSON.stringify(pb_imp2));
pasteSh.getRange(5, 3).setValue('INCOME '); pasteSh.getRange(7, 13).setValue('changed note'); // a different pb_block with the same records
const pb_imp3 = R(`importPastedRows_({ confirm: true })`);
if (pb_imp3.status === 'nothing' && /already in Income/.test(pb_imp3.message)) ok('a re-pasted pb_block whose records already exist is skipped by the duplicate check'); else bad('dup check: ' + JSON.stringify(pb_imp3));
pasteSh.getRange(6, 5).setValue('Grozz Pay');
const pb_imp4 = R(`importPastedRows_({ confirm: true })`);
if (pb_imp4.status === 'error' && /Grozz Pay/.test(pb_imp4.message)) ok('an unknown column name stops the import with a clear message'); else bad('unknown header: ' + JSON.stringify(pb_imp4));
pasteSh.getRange(6, 5).setValue('Gross Pay'); pasteSh.getRange(7, 1).setValue('11/7/2026x');
const pb_imp5 = R(`importPastedRows_({ confirm: true })`);
if (pb_imp5.status === 'error' && /not a date/.test(pb_imp5.message) && R(`readTable_(TABLES.INCOME).length`) === pb_incBefore + 2) ok('a bad date stops the import before anything is written'); else bad('bad date: ' + JSON.stringify(pb_imp5));
// the dialog path: text in, preview first, then import
const textBlock = ['HFT-IMPORT\tv1\tINCOME', 'payDate\tperson\temployer\tincomeType\tgross\tfedTax\tstateTax\tssMed\thealth\tretirement\totherDed\tdepositAccount\tnotes\tstubTakeHome', dIso(330) + '\tBen\tSample School District\tSalary\t2500\t210\t95\t191.25\t120\t180\t14\tACC-007\tfrom the window\t1689.75'].join('\r\n');
const pv = R(`previewPastedText(${JSON.stringify(textBlock)})`);
const incMid = R(`readTable_(TABLES.INCOME).length`);
if (pv.status === 'preview' && pv.imported === 1 && pv.skipped === 0 && pv.preview.length === 1 && /Ben · Sample School District · gross \$2500\.00/.test(pv.preview[0]) && incMid === pb_incBefore + 2) ok('the paste window previews a block (one row, nothing written yet)'); else bad('preview: ' + JSON.stringify([pv, incMid, pb_incBefore]));
const tx1 = R(`importPastedText(${JSON.stringify(textBlock)})`);
if (tx1.status === 'imported' && tx1.imported === 1 && R(`readTable_(TABLES.INCOME).length`) === pb_incBefore + 3) ok('the paste window imports the block (Windows line endings handled)'); else bad('text import: ' + JSON.stringify(tx1));
if (R(`previewPastedText(${JSON.stringify(textBlock)})`).status === 'nothing') ok('previewing the same text again reports it as already imported'); else bad('text re-preview');

/* Income from bank deposits: a paycheck that lands in checking counts with no stub */
{
  const srcs = [{ person: 'Ben', employer: 'Harbor Bakery LTD' }, { person: 'Ben', employer: 'Northfield Public Schools' }, { person: 'Valerie', employer: "Marta's Orchard LLC" }];
  const m = (tx, hist) => vm.runInContext(`matchDepositSource_(${JSON.stringify(tx)}, ${JSON.stringify(srcs)}, ${JSON.stringify(hist || {})})`, ctx);
  const m1 = m({ description: '331447 HARBOR B 382895098 - PAYROLL', person: '' }), m2 = m({ description: 'NORTHFIELD SCHOOLS DIR DEP', person: 'Ben' }), m3 = m({ description: 'MARTAS ORCH PAYROLL 77', person: '' });
  if (m1 && m1.employer === 'Harbor Bakery LTD' && m1.person === 'Ben' && m2 && m2.employer === 'Northfield Public Schools' && m3 && m3.person === 'Valerie') ok('a deposit is tied to its employer by the employer name in the bank description (numbers, apostrophes and a shortened second word do not matter)'); else bad('deposit source match: ' + JSON.stringify([m1, m2, m3]));
  if (m({ description: 'MOBILE DEPOSIT 4471', person: '' }) === null && m({ description: 'HARBOR B PAYROLL', person: 'Valerie' }) === null && m({ description: 'PAYROLL SCHOOLS PUBLIC', person: '' }) === null) ok('a deposit with no employer name in it, or one a rule gave to the other person, is not tied to an employer'); else bad('deposit source false match');
  const mh = m({ description: '9981 PAYCO SVC 55120', person: '' }, { 'PAYCO SVC': { person: 'Ben', employer: 'Northfield Public Schools' } });
  if (mh && mh.employer === 'Northfield Public Schools' && R(`depositKey_('12 PAYROLL 99')`) === '' && R(`depositKey_('9981 PAYCO SVC 55120')`) === 'PAYCO SVC') ok('a bank description already linked to a paycheck ties the next deposit with the same text to that employer; a description with nothing identifying is never learned'); else bad('deposit history match: ' + JSON.stringify(mh));
  const est = R(`estimatePaycheckFromDeposit_(950, { gross: 1000, fedTax: 100, stateTax: 40, ssMed: 76.5, health: 0, retirement: 0, otherDed: 0 })`);
  if (est && near(est.gross - est.fedTax - est.stateTax - est.ssMed, 950) && est.gross > 950 && est.health === undefined && near(est.fedTax / est.gross, 0.1, 0.001) && R(`estimatePaycheckFromDeposit_(950, { gross: 0 })`) === null) ok('gross and deductions are scaled from the stub so that take-home is the deposit to the cent'); else bad('estimate: ' + JSON.stringify(est));

  const incBefore = R(`readTable_(TABLES.INCOME).length`);
  R(`writeRows_(TABLES.INCOME, [{ id: 'INC-9000', payDate: new Date(2024, 4, 25), person: 'Ben', employer: 'Lakeshore Cannery', incomeType: 'Hourly Wages', gross: 3200, fedTax: 352, stateTax: 136, ssMed: 244.8, health: 185, retirement: 192, otherDed: 20, notes: 'SAMPLE test stub' },
    { id: 'INC-9001', payDate: new Date(2024, 6, 10), person: 'Ben', employer: 'Lakeshore Cannery', incomeType: 'Hourly Wages', gross: 3200, fedTax: 352, stateTax: 136, ssMed: 244.8, health: 185, retirement: 192, otherDed: 20, notes: 'SAMPLE test stub' }])`);
  const expBeforeDeposits = R(`readTable_(TABLES.EXPECT).length`);
  R(`writeRows_(TABLES.TX, [
    { id: 'TX-910001', date: new Date(2024, 5, 8), description: 'ACH 5521 LAKESHORE CAN PAYROLL', amount: 2000, type: 'Income', category: 'Income', subcategory: 'Salary', accountId: 'ACC-001', status: 'Posted', notes: 'SAMPLE test' },
    { id: 'TX-910002', date: new Date(2024, 5, 9), description: 'MOBILE DEPOSIT 4471', amount: 75, type: 'Income', category: 'Income', subcategory: 'Gift Received', accountId: 'ACC-001', person: 'Valerie', status: 'Posted', notes: 'SAMPLE test' },
    { id: 'TX-910003', date: new Date(2024, 5, 10), description: 'LAKESHORE CAN PAYROLL', amount: 1500, type: 'Income', category: 'Income', subcategory: 'Salary', accountId: 'ACC-001', status: 'Pending', notes: 'SAMPLE test' },
    { id: 'TX-910004', date: new Date(2024, 5, 20), description: 'LAKESHORE CAN PAYROLL', amount: 1500, type: 'Income', category: 'Income', subcategory: 'Salary', accountId: 'ACC-001', status: 'Posted', isDeleted: true, notes: 'SAMPLE test' },
    { id: 'TX-910005', date: new Date(2024, 6, 11), description: 'LAKESHORE CAN PAYROLL', amount: 1900, type: 'Income', category: 'Income', subcategory: 'Salary', accountId: 'ACC-001', status: 'Posted', notes: 'SAMPLE test' },
  ])`);
  const d1 = R(`ensureIncomeFromDeposits_()`), d2 = R(`ensureIncomeFromDeposits_()`);
  const incNow = R(`readTable_(TABLES.INCOME)`), txNow = R(`readTable_(TABLES.TX)`);
  const txOf = (id) => txNow.filter(t => t.id === id)[0];
  const estRow = incNow.filter(i => i.id === txOf('TX-910001').sourceIncomeId)[0], giftRow = incNow.filter(i => i.id === txOf('TX-910002').sourceIncomeId)[0];
  const netOf = (i) => Number(i.gross || 0) - ['fedTax', 'stateTax', 'ssMed', 'health', 'retirement', 'otherDed'].reduce((s, k) => s + Number(i[k] || 0), 0);
  if (d1.created === 2 && d1.estimated === 1 && d1.plain === 1 && incNow.length === incBefore + 4 && estRow && near(netOf(estRow), 2000) && estRow.gross > 2000 && estRow.person === 'Ben' && estRow.employer === 'Lakeshore Cannery' && estRow.incomeType === 'Hourly Wages' && estRow.depositAccount === 'ACC-001' && estRow.payDate.getTime() === new Date(2024, 5, 8).getTime() && /^SAMPLE — From bank deposit TX-910001/.test(estRow.notes) && /estimated from INC-9000/.test(estRow.notes)) ok('a paycheck deposit from a known employer becomes an Income row: take-home is the deposit, gross and deductions estimated from the last stub, and the deposit is linked to it'); else bad('income from deposit: ' + JSON.stringify([d1, estRow]));
  if (giftRow && near(giftRow.gross, 75) && near(netOf(giftRow), 75) && giftRow.person === 'Valerie' && giftRow.incomeType === 'Other' && giftRow.employer === 'MOBILE DEPOSIT 4471' && /Recorded at the deposit amount/.test(giftRow.notes)) ok('any other Income deposit is recorded at the deposit amount with no deductions'); else bad('plain income row: ' + JSON.stringify(giftRow));
  if (!txOf('TX-910003').sourceIncomeId && !txOf('TX-910004').sourceIncomeId) ok('pending and soft-deleted deposits are left alone'); else bad('pending/deleted deposit got an Income row');
  if (d1.held.length === 1 && /TX-910005/.test(d1.held[0]) && /INC-9001/.test(d1.held[0]) && !txOf('TX-910005').sourceIncomeId) ok('a deposit next to an unlinked stub with a different take-home is held for the owner instead of being counted twice'); else bad('held deposit: ' + JSON.stringify(d1.held));
  if (d2.created === 0 && d2.linked === 0 && d2.held.length === 1 && R(`readTable_(TABLES.INCOME).length`) === incBefore + 4) ok('running it again adds nothing'); else bad('second run: ' + JSON.stringify(d2));
  if (/2 deposit\(s\) counted as income without a stub/.test(R(`describeIncomeFromDeposits_(${JSON.stringify(d1)})`)) && R(`describeIncomeFromDeposits_({ linked: 0, created: 0, held: [] })`) === '') ok('the sync report says how many deposits were counted, and nothing when there were none'); else bad('describeIncomeFromDeposits_');

  // a real stub for that paycheck, pasted later, replaces the estimate: same Income ID, no second paycheck
  const stubText = ['HFT-IMPORT\tv1\tINCOME', 'payDate\tperson\temployer\tincomeType\tgross\tfedTax\tstateTax\tssMed', '2024-06-07\tBen\tLakeshore Cannery\tHourly Wages\t2600\t300\t100\t200'].join('\n');
  const pvStub = R(`previewPastedText(${JSON.stringify(stubText)})`);
  const impStub = R(`importPastedText(${JSON.stringify(stubText)})`);
  const after = R(`readTable_(TABLES.INCOME)`);
  const same = after.filter(i => i.id === estRow.id)[0];
  if (pvStub.status === 'preview' && pvStub.imported === 0 && pvStub.replaced === 1 && /will replace the estimate/.test(pvStub.message) && impStub.status === 'imported' && impStub.imported === 0 && impStub.replaced === 1 && after.length === incBefore + 4 && near(same.gross, 2600) && near(same.fedTax, 300) && same.payDate.getTime() === new Date(2024, 5, 7).getTime() && same.depositAccount === 'ACC-001' && !/From bank deposit/.test(same.notes) && /Replaced the earlier estimate/.test(same.notes) && R(`readTable_(TABLES.TX).filter(function(t){ return t.id === 'TX-910001'; })[0].sourceIncomeId`) === estRow.id) ok('a pay stub pasted later replaces the estimate made from the deposit (same Income ID, link kept, no second paycheck)'); else bad('stub replaces estimate: ' + JSON.stringify([pvStub, impStub, same]));
  const expAfterDeposits = R(`readTable_(TABLES.EXPECT)`);
  if (expAfterDeposits.length === expBeforeDeposits + 1 && expAfterDeposits.some(x => x.employer === 'Lakeshore Cannery') && !expAfterDeposits.some(x => /MOBILE DEPOSIT/.test(x.employer))) ok('a one-off deposit never becomes a regular paycheck on Expected Income; an employer with a real stub does'); else bad('expected income after deposits: ' + JSON.stringify(expAfterDeposits.map(x => x.employer)));
  const payRule = [{ id: 'RULE-T1', pattern: 'LAKESHORE CAN', matchType: 'Contains', accountId: '', type: 'Income', category: 'Income', subcategory: 'Hourly Wages', person: 'Ben', autoImport: true, active: true }];
  const cls = (amt) => vm.runInContext(`classifyRow_({ accountId: 'ACC-001', rawDescription: 'LAKESHORE CANNERY STORE 12', amount: ${amt} }, { accountsById: { 'ACC-001': { accountType: 'Checking' } }, rules: ${JSON.stringify(payRule)} })`, ctx);
  if (cls(-500).suggestedType === 'Income' && cls(-500).autoImport === true && cls(12.5).suggestedType !== 'Income' && cls(12.5).ruleId === '') ok('a payroll rule applies to money coming in only: a purchase at a shop with the employer\'s name is not imported as pay'); else bad('income rule on a purchase: ' + JSON.stringify([cls(-500), cls(12.5)]));
  const sh9 = g.__ss.getSheetByName(SHEETS.INCOME), def9 = vm.runInContext('TABLES.INCOME', ctx);
  const fcol = def9.columns.findIndex(c => c.key === 'takeHome') + 1;
  if (/^=IF\(/.test(sh9.getRange(same.__row, fcol).getFormula()) && sh9.getRange(same.__row, 1).getValue() === estRow.id) ok('replacing the estimate leaves the row\'s ID and its calculated columns in place'); else bad('formula column overwritten on replace');
}
if (R(`parsePastedText_('HFT-IMPORT,v1,CREDIT\\nscoreDate,person,score\\n2026-01-01,Ben,700')`).length === 3) ok('a comma-separated block is accepted when it has no tabs'); else bad('csv parse');
const changeLogImports = R(`readTable_(TABLES.LOG).filter(function(l){ return l.action === 'Import' && l.table === 'INCOME'; }).length`);
if (changeLogImports >= 2) ok('each imported row has a Change Log entry'); else bad('change log imports: ' + changeLogImports);
pasteSh.getRange(5, 1, pb_block.length, pb_block[0].length).setValues(pb_block.map(r => r.map(() => ''))); // test-only: clear the scratch pb_block

if (R(`guessAccountType_('loan', 'other', 'Elan Credit Card')`) === 'Credit Card' && R(`guessAccountType_('loan', 'student', 'Direct Loan')`) === 'Loan' && R(`guessAccountType_('loan', 'line of credit', 'HELOC')`) === 'Credit Card' && R(`guessAccountType_('credit', 'credit card', 'Rewards')`) === 'Credit Card') ok('a card the bank reports as a loan (Elan) is typed Credit Card; real loans stay Loan'); else bad('guessAccountType_ loan/card');
if (JSON.stringify(R(`issuerAliases_('Independent Bank (MI) - ONE Wallet')`)) === JSON.stringify(['independent', 'independent bank', 'elan']) && R(`issuerAliases_('Elan Financial Services')`).indexOf('independent bank') >= 0) ok('issuer aliases link Elan and Independent Bank for card placeholder matching'); else bad('issuerAliases_: ' + JSON.stringify(R(`issuerAliases_('Elan Financial Services')`)));
// a Recurring Payments row typed by hand gets its ID, Active and Next Payment Date
const recSh = g.__ss.getSheetByName(SHEETS.RECUR), recDef = TABLES.RECUR;
const freeRow = R(`nextEmptyRow_(tdef_('RECUR'))`);
const dueColIdx = recDef.columns.findIndex(c => c.key === 'dueDay') + 1;
recSh.getRange(freeRow, 2).setValue('Rent');
R(`onEdit({ range: ss_().getSheetByName('${SHEETS.RECUR}').getRange(${freeRow}, 2), value: 'Rent' })`);
const recId = recSh.getRange(freeRow, 1).getValue(), recActive = recSh.getRange(freeRow, recDef.columns.findIndex(c => c.key === 'active') + 1).getValue();
if (/^REC-\d{3}$/.test(recId) && recActive === true) ok('typing a name on a blank Recurring Payments row assigns the next Recurring ID and ticks Active'); else bad('auto-ID: ' + JSON.stringify([recId, recActive]));
recSh.getRange(freeRow, dueColIdx).setValue(1);
R(`onEdit({ range: ss_().getSheetByName('${SHEETS.RECUR}').getRange(${freeRow}, ${dueColIdx}), value: 1 })`);
const nextPay = recSh.getRange(freeRow, recDef.columns.findIndex(c => c.key === 'nextPayment') + 1).getValue();
if (nextPay && typeof nextPay.getDate === 'function' && nextPay.getDate() === 1 && nextPay >= new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate())) ok('entering a Due Day fills the Next Payment Date with the next 1st of the month'); else bad('next payment: ' + nextPay);
recSh.getRange(freeRow, 1, 1, recDef.columns.length).setValues([Array(recDef.columns.length).fill('')]); // test-only: clear the mock row again
const remSh = g.__ss.getSheetByName(SHEETS.REMINDERS);
const todoSh = g.__ss.getSheetByName(SHEETS.TODO);
if (remSh && remSh.getRange('A1').getValue() === 'Reminders' && remSh.isSheetHidden() && TAB_ORDER.indexOf(SHEETS.REMINDERS) < 0 && /studentaid\.gov/.test(g.__ss.getRangeByName('REMINDERS_BOX').getFormula()) && g.__ss.getRangeByName('REMINDERS_BOX').getSheet().getName() === SHEETS.REMINDERS
    && todoSh && todoSh.getRange('A4').getValue() === 'To-Do' && todoSh.getRange('B4').getValue() === 'Done?' && /^="Automatic reminders/.test(todoSh.getRange('A3').getFormula()) && /IFERROR\('Reminders'!\$A\$4,""\)$/.test(todoSh.getRange('A3').getFormula()) && todoSh.getRange('G4').getValue() === '' && todoSh.getRange('G5').getFormula() === '' && g.__ss.getRangeByName('REMINDERS_BOX').getA1Notation().indexOf('A4') === 0
    && todoSh.cfRules.some(r => /\$B5=TRUE/.test(r.formula || JSON.stringify(r)))) ok('the hidden Reminders tab holds the calculated box; the first tab, To-Do & Reminders, has the checklist (To-Do, Done?, Date, For, Notes; a finished row is struck through) with the reminders in a strip above it, so the rows can be dragged into any order'); else bad('reminders tab: ' + JSON.stringify([remSh && remSh.getRange('A1').getValue()]));
const due1 = R(`dueReminders_()`);
if (due1.filter(r => /^pslf:/.test(r.key)).length === 2 && due1.filter(r => /^pslf:/.test(r.key)).every(r => /never entered/.test(r.text)) && due1.filter(r => /^credit:/.test(r.key)).length === 2 && due1.filter(r => /^credit:/.test(r.key)).every(r => /never entered/.test(r.text))) ok('reminders: the two servicer loans with no PSLF count and both people\'s never-entered credit scores are due; the sample loan (count 3 months old) is not'); else bad('dueReminders_: ' + JSON.stringify(due1));
// a fresh score today clears that person's credit reminder; an old one does not
R(`writeRows_(tdef_('CREDIT'), [{ id: nextId_(tdef_('CREDIT'), 3), scoreDate: new Date(), person: 'Ben', score: 742, scoreModel: 'FICO 8', bureau: 'Experian', source: 'test' }, { id: nextId_(tdef_('CREDIT'), 3).replace(/\d+$/, function (n) { return String(Number(n) + 1).padStart(n.length, '0'); }), scoreDate: addMonths_(monthStart_(new Date()), -5), person: 'Valerie', score: 755, scoreModel: 'FICO 8', bureau: 'Experian', source: 'test' }])`);
const dueCredit = R(`dueReminders_()`).filter(r => /^credit:/.test(r.key));
if (dueCredit.length === 1 && /Valerie/.test(dueCredit[0].text) && /last entered/.test(dueCredit[0].text)) ok('a score entered today clears the reminder; one five months old is still flagged (3-month setting)'); else bad('credit reminders after entry: ' + JSON.stringify(dueCredit));
R(`ss_().getRangeByName('SETTING_CREDIT_REMINDER_MONTHS').setValue(6)`);
if (R(`dueReminders_()`).filter(r => /^credit:/.test(r.key)).length === 0) ok('credit-score reminders follow the App Setup months setting'); else bad('credit months setting ignored');
R(`ss_().getRangeByName('SETTING_CREDIT_REMINDER_MONTHS').setValue(3)`);
if (/Credit score for Ben/.test(g.__ss.getRangeByName('REMINDERS_BOX').getFormula()) && /SETTING_CREDIT_REMINDER_MONTHS/.test(g.__ss.getRangeByName('REMINDERS_BOX').getFormula())) ok('Dashboard Reminders formula includes credit scores per person'); else bad('reminders formula lacks credit scores');
R(`ss_().getRangeByName('SETTING_PSLF_REMINDER_MONTHS').setValue(1)`);
if (R(`dueReminders_()`).filter(r => /^pslf:/.test(r.key)).length === 3) ok('a shorter reminder setting also flags the sample loan\'s older count'); else bad('reminder months setting ignored');
R(`ss_().getRangeByName('SETTING_PSLF_REMINDER_MONTHS').setValue(12)`);
// balance reminders: retirement, HSA and investment accounts the bank feed does not update, older than the setting (default 3 months)
{
  const t = new Date(), mo = (n) => `new Date(${t.getFullYear()}, ${t.getMonth() - n}, ${t.getDate()})`;
  R(`writeRows_(TABLES.ACCOUNTS, [
    { id: 'ACC-970', name: 'SAMPLE Old 457', institution: 'Sample Plan Co', accountType: 'Retirement', includeNW: 'Yes', currentBalance: 10, lastUpdated: ${mo(4)}, notes: 'SAMPLE test' },
    { id: 'ACC-971', name: 'SAMPLE Fresh 401k', institution: 'Sample Plan Co', accountType: 'Retirement', includeNW: 'Yes', currentBalance: 10, lastUpdated: ${mo(1)}, notes: 'SAMPLE test' },
    { id: 'ACC-972', name: 'SAMPLE Linked IRA', institution: 'Sample Plan Co', accountType: 'Retirement', includeNW: 'Yes', currentBalance: 10, lastUpdated: ${mo(9)}, connectionId: 'CONN-001', notes: 'SAMPLE test' },
    { id: 'ACC-973', name: 'SAMPLE Never HSA', institution: 'Sample HSA Co', accountType: 'HSA', includeNW: 'Yes', notes: 'SAMPLE test' },
    { id: 'ACC-974', name: 'SAMPLE Old Card', institution: 'Sample Bank', accountType: 'Credit Card', includeNW: 'Yes', currentBalance: 10, lastUpdated: ${mo(9)}, notes: 'SAMPLE test' },
    { id: 'ACC-975', name: 'SAMPLE Excluded', institution: 'Sample Plan Co', accountType: 'Investment', includeNW: 'No', lastUpdated: ${mo(9)}, notes: 'SAMPLE test' }])`);
  if (Number(g.__ss.getRangeByName('SETTING_BALANCE_REMINDER_MONTHS').getValue()) === 6) ok('balance reminders default to every six months (App Setup)'); else bad('balance reminder default: ' + g.__ss.getRangeByName('SETTING_BALANCE_REMINDER_MONTHS').getValue());
  R(`ss_().getRangeByName('SETTING_BALANCE_REMINDER_MONTHS').setValue(3)`); // the default is 6; the checks below use 3
  const bd = () => R(`dueReminders_()`).filter(r => /^balance:ACC-97/.test(r.key)).map(r => r.key + ' ' + r.text);
  const b1 = bd();
  if (b1.length === 2 && b1.some(x => /^balance:ACC-970 Balance for SAMPLE Old 457: last updated/.test(x)) && b1.some(x => /^balance:ACC-973 Balance for SAMPLE Never HSA: never entered/.test(x))) ok('balance reminders: a retirement, HSA or investment account typed by hand is due after the set months (default six) or when never entered; a fresh one, a connected one, a card and an account left out of net worth are not'); else bad('balance reminders: ' + JSON.stringify(b1));
  R(`ss_().getRangeByName('SETTING_BALANCE_REMINDER_MONTHS').setValue(12)`);
  const b2 = bd();
  R(`ss_().getRangeByName('SETTING_BALANCE_REMINDER_MONTHS').setValue(3)`);
  const rf = g.__ss.getRangeByName('REMINDERS_BOX').getFormula();
  if (b2.length === 1 && /ACC-973/.test(b2[0]) && /SETTING_BALANCE_REMINDER_MONTHS/.test(rf) && /MAP\('Accounts'!/.test(rf) && /"Balance for "&xn/.test(rf) && /\(xt="Retirement"\)\+\(xt="HSA"\)\+\(xt="Investment"\)/.test(rf) && /,6\),/.test(rf.slice(rf.indexOf('SETTING_BALANCE_REMINDER_MONTHS'), rf.indexOf('SETTING_BALANCE_REMINDER_MONTHS') + 120))) ok('balance reminders follow the App Setup months setting and appear in the Reminders tab formula'); else bad('balance reminder setting/formula: ' + JSON.stringify(b2));
}
// pay stub reminders: one per regular paycheck whose last real stub is older than the setting (default 6 months)
{
  const stubDue = () => R(`dueReminders_()`).filter(r => /^stub:/.test(r.key));
  const sd1 = stubDue();
  const hasKey = (list, emp) => list.some(r => r.key.indexOf('|' + emp) > 0);
  if (hasKey(sd1, 'sample school district') && hasKey(sd1, 'lakeshore cannery') && !hasKey(sd1, 'sample employer a') && sd1.every(r => /^Pay stub for (Ben|Valerie) at /.test(r.text) && /last one dated/.test(r.text) && /Import from Claude/.test(r.text))) ok('reminders: an employer whose last pay stub is older than six months is due; one with a recent stub is not'); else bad('stub reminders: ' + JSON.stringify(sd1));
  R(`ss_().getRangeByName('SETTING_PAYSTUB_REMINDER_MONTHS').setValue(12)`);
  const sd2 = stubDue();
  if (!hasKey(sd2, 'sample school district') && hasKey(sd2, 'lakeshore cannery')) ok('pay stub reminders follow the App Setup months setting'); else bad('stub months setting: ' + JSON.stringify(sd2.map(r => r.key)));
  R(`ss_().getRangeByName('SETTING_PAYSTUB_REMINDER_MONTHS').setValue(6)`);
  const rows = `[{ person: 'Ben', employer: 'Harbor Bakery', payDate: new Date(2026, 0, 9), notes: 'period 1/1' }, { person: 'ben', employer: 'harbor bakery ', payDate: new Date(2026, 2, 6), notes: '' }, { person: 'Ben', employer: 'Harbor Bakery', payDate: new Date(2026, 5, 5), notes: 'From bank deposit TX-000099 (no pay stub).' }, { person: 'Valerie', employer: 'Harbor Bakery', payDate: new Date(2026, 6, 1), notes: '' }]`;
  const ls = R(`latestStubDate_(${rows}, 'Ben', 'Harbor Bakery')`);
  if (ls && ls.getTime() === new Date(2026, 2, 6).getTime() && R(`latestStubDate_(${rows}, 'Ben', 'Somewhere Else')`) === null) ok('the last pay stub date ignores rows made from a bank deposit and other people, and is null when there is none'); else bad('latestStubDate_: ' + ls);
  R(`writeRows_(TABLES.EXPECT, [{ id: 'EXP-901', person: 'Valerie', employer: 'No Stub Yet Farm', frequency: 'Biweekly', typicalTakeHome: 100, active: true, notes: 'SAMPLE test' }, { id: 'EXP-902', person: 'Ben', employer: 'Old Summer Job', frequency: 'Weekly', typicalTakeHome: 100, active: false, notes: 'SAMPLE test' }])`);
  const sd3 = stubDue();
  if (sd3.some(r => /No Stub Yet Farm: none entered yet/.test(r.text)) && !sd3.some(r => /Old Summer Job/.test(r.text))) ok('a regular paycheck with no stub at all is due; an inactive one is never asked for'); else bad('stub reminders for new/inactive: ' + JSON.stringify(sd3.map(r => r.text)));
  const rf = g.__ss.getRangeByName('REMINDERS_BOX').getFormula();
  if (/SETTING_PAYSTUB_REMINDER_MONTHS/.test(rf) && /MAP\('Expected Income'!/.test(rf) && /"<>\*From bank deposit\*"/.test(rf) && /Pay stub for /.test(rf) && /pay stubs after "&s&" months/.test(rf) && g.__ss.namedRanges.has('SETTING_PAYSTUB_REMINDER_MONTHS') && Number(g.__ss.getRangeByName('SETTING_PAYSTUB_REMINDER_MONTHS').getValue()) === 6) ok('the Reminders tab formula lists pay stubs per regular paycheck, skipping deposit-made rows; the months setting is on App Setup (6)'); else bad('reminders formula lacks pay stubs: ' + rf.slice(0, 300));
}
R(`PropertiesService.getScriptProperties().deleteProperty('REMINDER_LAST_SENT')`); g.__mails.splice(0, g.__mails.length); // earlier syncs in this run may already have emailed
const sent1 = R(`sendReminders_()`), sent2 = R(`sendReminders_()`);
if (sent1 === 1 && sent2 === 0 && g.__mails.length === 1 && g.__mails[0].to === 'tester@example.com' && /reminder\(s\)/.test(g.__mails[0].subject) && !/access-|PLAID_/.test(g.__mails[0].body) && g.__props.REMINDER_LAST_SENT) ok('reminder email sent to the owner once, then throttled for 30 days'); else bad('sendReminders_: ' + JSON.stringify([sent1, sent2, g.__mails]));
R(`PropertiesService.getScriptProperties().deleteProperty('REMINDER_LAST_SENT'); ss_().getRangeByName('SETTING_REMINDER_EMAIL').setValue(false)`);
if (R(`sendReminders_()`) === 0 && g.__mails.length === 1) ok('reminder email respects the App Setup switch'); else bad('email switch ignored');
R(`ss_().getRangeByName('SETTING_REMINDER_EMAIL').setValue(true)`);
// back to the bank connection for the remaining checks
linkPhase = 1;
// layout check pauses the sync
const beforeLayout = R(`readTable_(TABLES.STAGING).length`);
R(`SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Import Staging').getRange(4, 3).setValue('Renamed by hand')`);
const sBad = R(`syncAllConnections()`)[0];
const connBad = R(`readTable_(TABLES.CONN)[0]`);
if (/Layout changed/.test(sBad.error) && /Layout changed/.test(connBad.lastError) && R(`readTable_(TABLES.STAGING).length`) === beforeLayout) ok('a changed header pauses the sync with a plain message and writes nothing'); else bad('layout check: ' + JSON.stringify([sBad.error, connBad.lastError]));
R(`SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Import Staging').getRange(4, 3).setValue('External Transaction ID')`);
// triggers & status
R(`enableNightlySync()`);
if (g.__triggers.length === 1 && g.__triggers[0].getHandlerFunction() === 'syncAllConnections') ok('nightly trigger installed once'); else bad('triggers: ' + g.__triggers.length);
R(`enableNightlySync()`);
if (g.__triggers.length === 1) ok('enabling twice keeps one trigger'); else bad('duplicate triggers');
R(`disableNightlySync()`);
if (g.__triggers.length === 0) ok('nightly trigger removed'); else bad('trigger not removed');
const statusLines = R(`plaidStatus()`);
if (statusLines.join('\n').indexOf('test-secret') < 0 && /PLAID_SECRET: set/.test(statusLines.join('\n'))) ok('status never reveals secret values'); else bad('plaidStatus leaked: ' + statusLines.join(' | '));
// balance-only connections: Plaid requires at least one product, so they ask for auth (or identity as the fallback), never transactions
R(`startHostedLink({ mode:'balance' })`);
const balPayload = g.__fetches.slice(-1)[0].payload;
if (JSON.stringify(balPayload.products) === '["auth"]' && !balPayload.transactions) ok('balance-only connection asks Plaid for auth only (Plaid rejects an empty products list)'); else bad('balance mode payload: ' + JSON.stringify(balPayload));
R(`PropertiesService.getScriptProperties().deleteProperty('PLAID_PENDING_LINK')`);
R(`startHostedLink({ mode:'balanceIdentity' })`);
const balIdPayload = g.__fetches.slice(-1)[0].payload;
if (JSON.stringify(balIdPayload.products) === '["identity"]' && !balIdPayload.transactions && R(`JSON.parse(PropertiesService.getScriptProperties().getProperty('PLAID_PENDING_LINK')).mode`) === 'balanceIdentity') ok('balance-only fallback asks Plaid for identity only'); else bad('balanceIdentity payload: ' + JSON.stringify(balIdPayload));
if (R(`PLAID_PRODUCT_LABEL.balanceIdentity`) === 'balance') ok('identity fallback is still recorded as a balance connection'); else bad('balanceIdentity label');
R(`PropertiesService.getScriptProperties().deleteProperty('PLAID_PENDING_LINK')`);
// repair flow uses update mode (access_token, no products)
R(`startHostedLink({ connectionId:'CONN-001' })`);
const repairPayload = g.__fetches.slice(-1)[0].payload;
if (repairPayload.access_token === 'access-1' && !repairPayload.products) ok('repair uses Link update mode on the same connection (no new slot)'); else bad('repair payload: ' + JSON.stringify(repairPayload));
R(`PropertiesService.getScriptProperties().deleteProperty('PLAID_PENDING_LINK')`);

/* 11. upgrade path: an older workbook gains the 3.1 tabs, columns and lists without losing rows */
(function () {
  const ssx = g.__ss;
  const del = (sheet, start, n) => ssx.getSheetByName(sheet).deleteColumns(start, n); // SAFETY-APPROVED: test only, on the in-memory mock, to simulate an older workbook
  const snapshotAcc = R(`readTable_(TABLES.ACCOUNTS).map(function(a){ return [a.id, a.name, a.currentBalance]; })`);
  const txCount = R(`readTable_(TABLES.TX).length`);
  ssx.deleteSheet(ssx.getSheetByName('Import Rules')); // SAFETY-APPROVED: test only, mock workbook
  ssx.deleteSheet(ssx.getSheetByName('Connections')); // SAFETY-APPROVED: test only, mock workbook
  del('Accounts', 11, 9); del('Import Staging', 17, 12); del('Monthly Summary', 15, 1); del('Monthly Review', 18, 1); del('Debts', 17, 14); del('Quarterly Debt Review', 11, 1); del('Monthly Plan', 9, 7);
  ssx.deleteSheet(ssx.getSheetByName('Expected Income')); // SAFETY-APPROVED: test only, mock workbook, simulating a pre-3.4 workbook
  ssx.getSheetByName('Monthly Summary').getRange(4, 8).setValue('Reviewed Debt Balance');
  ssx.getSheetByName('Monthly Review').getRange(4, 11).setValue('Total Debt Balance');
  ssx.getSheetByName('Debts').getRange(4, 1).setValue('Total Latest Balance');
  ssx.getSheetByName('Debts').getRange(4, 11).setValue('Current Quarter Ends'); ssx.getSheetByName('Debts').getRange(4, 13).setValue('PSLF Progress (of 120)'); // boxes of the older, seven-box band
  ['LIST_DEBT_GROUPS', 'LIST_MATCH_TYPES', 'LIST_STAGING_STATUSES', 'LIST_CONNECTION_STATUSES', 'LIST_PAY_FREQUENCIES', 'TBL_RULES', 'TBL_CONN', 'TBL_EXPECT'].forEach(n => { const nr = ssx.namedRanges.get(n); if (nr) nr.remove(); });
  ssx.getRangeByName('GOAL_2').setValue('Pay off the car by next summer.');
  ssx.getRangeByName('SETTING_PSLF_REMINDER_MONTHS').setValue(6);
  // an older derived list formula (no Active? filter) is rewritten by the upgrade
  (function () { const nr = ssx.getRangeByName('LIST_ALL_SUBCATEGORIES'); nr.getSheet().getRange(nr.getRow(), nr.getColumn()).setFormula('=IFERROR(SORT(UNIQUE(FILTER($D$5:$D,$D$5:$D<>""))),"")'); })();
  // an older Categories tab: no Childcare rows yet, and the old Child Expenses / Child Care pair still active
  (function () {
    const csh = ssx.getSheetByName('Categories');
    const cdef = vm.runInContext('TABLES.CATS', ctx);
    const crow = R(`readTable_(TABLES.CATS).filter(function(c){ return c.category==='Childcare'; })`);
    crow.forEach((c, i) => { if (i === 0) csh.getRange(c.__row, 1, 1, 8).setValues([['CAT-07', 'Child Expenses', 'SUB-0701', 'Child Care', 'Need', 'Fixed', true, 'Fixed']]); else csh.getRange(c.__row, 1, 1, 8).setValues([['', '', '', '', '', '', false, '']]); });
  })();
  // an older build kept the goals on the Dashboard: move the named range there and drop the Goals tab
  // The older workbook also had a Dashboard tab holding the Selected Month (B10) and the checklist ticks (A24:A31)
  // under the named ranges, as every build before 1.13.0 left them.
  const oldDash = ssx.insertSheet('Dashboard');
  oldDash.insertColumnsAfter(9, 5);
  oldDash.getRange('A1').setValue('Household Finance Dashboard');
  const oldMonth = R(`new Date(2026, 8, 1)`); // made inside the script's own context, as a Sheet value would be
  oldDash.getRange('B10').setValue(oldMonth);
  oldDash.getRange('A24:A31').setValues([[true], [false], [true], [false], [false], [false], [false], [true]]);
  ssx.namedRanges.get('DASH_SELECTED_MONTH').remove(); ssx.setNamedRange('DASH_SELECTED_MONTH', oldDash.getRange('B10'));
  ssx.namedRanges.get('DASH_CHECKLIST').remove(); ssx.setNamedRange('DASH_CHECKLIST', oldDash.getRange('A24:A31'));
  ssx.getRangeByName('SPEND_COMPARE').setValue('Last 12 full months');
  oldDash.getRange('K4:N7').setValue('Old dashboard goal text.');
  ssx.setNamedRange('GOAL_1', oldDash.getRange('K4:N7'));
  ssx.deleteSheet(ssx.getSheetByName('Goals')); // SAFETY-APPROVED: test only, mock workbook, simulating a workbook built before the Goals tab existed
  const rep = R(`upgradeWorkbook()`);
  if (ssx.getSheetByName('Goals') && ssx.getRangeByName('GOAL_1').getSheet().getName() === 'Goals' && ssx.getRangeByName('GOAL_1').getValue() === 'Old dashboard goal text.' && ssx.getRangeByName('GOAL_3').getValue() === '' && ssx.getRangeByName('SETTING_PSLF_REMINDER_MONTHS').getValue() === 6) ok('upgrade builds the Goals tab, moves goal text written on an older Dashboard onto it, and keeps the reminder setting'); else bad('goals/setting in upgrade: ' + JSON.stringify([ssx.getRangeByName('GOAL_1').getSheet().getName(), ssx.getRangeByName('GOAL_1').getValue(), ssx.getRangeByName('SETTING_PSLF_REMINDER_MONTHS').getValue()]));
  ssx.getRangeByName('SETTING_PSLF_REMINDER_MONTHS').setValue(12);
  const repText = rep.join('\n');
  // the Dashboard tab is retired: its two inputs arrive on Spending, then the old tab is emptied and hidden
  (function () {
    const selNr = ssx.getRangeByName('DASH_SELECTED_MONTH'), ckNr = ssx.getRangeByName('DASH_CHECKLIST');
    const ticks = ckNr.getValues().map(r => r[0] === true).join(',');
    const od = ssx.getSheetByName('Dashboard');
    if (selNr.getSheet().getName() === 'Spending' && selNr.getA1Notation() === 'B3' && selNr.getValue().getTime() === oldMonth.getTime() && ckNr.getSheet().getName() === 'Spending' && ticks === 'true,false,true,false,false,false,false,true' && ssx.getRangeByName('SPEND_COMPARE').getValue() === 'Last 12 full months') ok('upgrade carries the Selected Month and the checklist ticks from the old Dashboard tab to the Spending tab, and keeps the Compare with choice'); else bad('dashboard inputs after upgrade: ' + JSON.stringify([selNr.getSheet().getName(), selNr.getA1Notation(), String(selNr.getValue()), ticks, ssx.getRangeByName('SPEND_COMPARE').getValue()]));
    if (od && od.isSheetHidden() && /This tab has moved/.test(od.getRange('A1').getValue()) && od.getRange('B10').getValue() === '' && /Dashboard tab retired/.test(repText)) ok('upgrade empties and hides the old Dashboard tab and says so in its report'); else bad('dashboard retire: ' + JSON.stringify([od && od.isSheetHidden(), od && od.getRange('A1').getValue(), /Dashboard tab retired/.test(repText)]));
  })();
  let good = true;
  Object.values(TABLES).forEach(def => {
    const sh = ssx.getSheetByName(def.sheet);
    if (!sh) { good = false; bad('upgrade: missing ' + def.sheet); return; }
    const hdr = sh.getRange(def.headerRow, 1, 1, def.columns.length).getValues()[0];
    def.columns.forEach((c, i) => { if (hdr[i] !== c.h) { good = false; bad(`upgrade: ${def.sheet} ${colLetter(i + 1)} = "${hdr[i]}" expected "${c.h}"`); } });
    def.columns.forEach((c, i) => { if (c.f && !sh.getRange(def.firstRow, i + 1).getFormula()) { good = false; bad(`upgrade: ${def.sheet}.${c.h} formula missing`); } });
  });
  if (good) ok('upgrade restored every tab, header and calculated column of the 3.1 schema');
  const accAfter = R(`readTable_(TABLES.ACCOUNTS).map(function(a){ return [a.id, a.name, a.currentBalance]; })`);
  if (JSON.stringify(accAfter) === JSON.stringify(snapshotAcc) && R(`readTable_(TABLES.TX).length`) === txCount) ok('upgrade kept every Accounts and Transactions row unchanged'); else bad('upgrade changed data rows');
  if (/renamed from "Reviewed Debt Balance"/.test(repText) && /Added tab: Import Rules/.test(repText) && /Added list: Debt Groups/.test(repText)) ok('upgrade report lists the rename, new tabs and new lists'); else bad('upgrade report: ' + repText);
  if (['LIST_DEBT_GROUPS', 'LIST_MATCH_TYPES', 'LIST_STAGING_STATUSES', 'LIST_CONNECTION_STATUSES'].every(n => ssx.namedRanges.has(n))) ok('new dropdown lists have named ranges after upgrade'); else bad('list named ranges missing after upgrade');
  const debtTypes = ssx.getRangeByName('LIST_DEBT_TYPES').getValues().map(r => r[0]);
  if (debtTypes.indexOf('Tax Debt') >= 0) ok('existing list gained the new value Tax Debt'); else bad('Tax Debt not appended: ' + debtTypes.join(','));
  const namesAfter = ssx.getSheets().map(s => s.getName());
  const hidAfter = ssx.getSheets().filter(sh => sh.isSheetHidden()).map(sh => sh.getName()).sort().join('|');
  if (JSON.stringify(namesAfter.filter(n => n !== 'Dashboard' && n !== 'Reminders' && n !== 'Goals')) === JSON.stringify(TAB_ORDER) && namesAfter.slice(-3).sort().join('|') === 'Dashboard|Goals|Reminders'
    && hidAfter === BACKGROUND_TABS.concat(['Dashboard', 'Goals', 'Reminders']).sort().join('|') && rep.some(l => /background tabs are hidden/.test(l))) ok('tab order restored after upgrade (the hidden Reminders, old Goals and retired Dashboard tabs sit after the last tab); the background tabs are hidden again and the report says so'); else bad('tab order after upgrade: ' + namesAfter.join(' | '));
  (function () { const nr = ssx.getRangeByName('LIST_ALL_SUBCATEGORIES'); const f = nr.getSheet().getRange(nr.getRow(), nr.getColumn()).getFormula(); if (/\$G\$5:\$G=TRUE/.test(f) && /All Subcategories \(auto\): formula updated/.test(repText)) ok('upgrade rewrites a derived dropdown formula that changed (Active? filter)'); else bad('derived formula not refreshed: ' + f + ' | ' + repText.slice(0, 200)); })();
  const catsAfter = R(`readTable_(TABLES.CATS)`);
  const oldPair = catsAfter.filter(c => c.category === 'Child Expenses' && c.subcategory === 'Child Care')[0];
  const nanny = catsAfter.filter(c => c.category === 'Childcare' && c.subcategory === 'Nanny')[0];
  if (nanny && /^CAT-\d\d$/.test(nanny.categoryId) && catsAfter.filter(c => c.category === 'Childcare').length === 1 && oldPair && oldPair.active === false && /Categories: added Childcare \/ Nanny/.test(repText)) ok('upgrade appends the new Childcare rows to the Categories tab and unticks the retired Child Care pair without removing it'); else bad('categories upgrade: ' + JSON.stringify([nanny, oldPair && oldPair.active]));
  if (ssx.getRangeByName('SETTING_CHANGE_LOG').getValue() === true && ssx.getRangeByName('SETTING_AUTO_PAIRS').getValue() === true) ok('settings preserved through the App Setup rebuild'); else bad('settings lost in upgrade');
  if (ssx.getRangeByName('SETTING_DEBT_EXTRA_ALL') && ssx.getRangeByName('SETTING_DEBT_EXTRA_METHOD').getValue() === 'Avalanche' && vm.runInContext("colIndex_(TABLES.DEBTS, 'plannedExtra')", ctx) > 0 && ssx.getSheetByName('Debts').getRange(7, vm.runInContext("colIndex_(TABLES.DEBTS, 'plannedExtra')", ctx)).getValue() === 'Planned Extra Payment') ok('upgrade adds the payoff-plan settings and the Planned Extra Payment column'); else bad('payoff upgrade: ' + JSON.stringify([!!ssx.getRangeByName('SETTING_DEBT_EXTRA_ALL')]));
  (function () { const dsh = ssx.getSheetByName('Debts'); const band = [1, 3, 5, 7, 9, 11, 13].map(c => dsh.getRange(4, c).getValue());
    if (band.join('|') === 'Household Debt|Estimated Monthly Interest|Total Minimum Payments|PSLF Progress (of 120)|||') ok('upgrade redraws the Debts band to four boxes (household debt, monthly interest, minimum payments, PSLF) and empties the boxes that are gone, Current Quarter Ends among them'); else bad('Debts band not redrawn: ' + band.join('|')); })();
  const rep2 = R(`upgradeWorkbook()`).join('\n');
  if (!/added column|Added tab|Added list/.test(rep2)) ok('running the upgrade again changes nothing'); else bad('second upgrade not idempotent: ' + rep2);
  ssx.getSheetByName('Transactions').getRange(4, 2).setValue('Day');
  let threw = '';
  try { R(`upgradeWorkbook_()`); } catch (e) { threw = String(e.message || e); }
  if (/Transactions column B/.test(threw)) ok('a hand-renamed header stops the upgrade before any change'); else bad('conflict not detected: ' + threw);
  ssx.getSheetByName('Transactions').getRange(4, 2).setValue('Date');
})();

/* 11a. To-Do & Reminders: the 15-row checklist, Our Money-Saving Strategies, Estimated Savings by Category, the Savings Journal */
(function () {
  const ssx = g.__ss, T = SHEETS.TODO, sh = ssx.getSheetByName(T);
  const todoDef = vm.runInContext('TABLES.TODO', ctx), stDef = vm.runInContext('TABLES.STRAT', ctx), jDef = vm.runInContext('TABLES.SAVEJ', ctx), K = vm.runInContext('SAVINGS_BY_CAT', ctx);
  if (todoDef.lastRow === 19 && todoDef.lastRow - todoDef.firstRow + 1 === 15 && stDef.headerRow > todoDef.lastRow + 1 && K.BAR_ROW > stDef.lastRow && K.FIRST_ROW + K.ROWS < jDef.headerRow - 2) ok('the checklist has 15 rows; the strategies, the category table and the Savings Journal sit below it, each under its own bar'); else bad('To-Do layout rows: ' + JSON.stringify([todoDef.lastRow, stDef.headerRow, K, jDef.headerRow]));
  const bar1 = sh.getRange(stDef.headerRow - 1, 1), bar2 = sh.getRange(K.BAR_ROW, 1), bar3 = sh.getRange(jDef.headerRow - 2, 1), sumF = sh.getRange(K.TOTAL_ROW, 1).getFormula(), catF = sh.getRange(K.FIRST_ROW, 1).getFormula();
  if (sh.getRange(stDef.headerRow, 1).getValue() === 'Strategy' && sh.getRange(stDef.headerRow, 2).getValue() === 'How We Do It' && sh.getRange(jDef.headerRow, 1).getValue() === 'What We Changed' && sh.getRange(jDef.headerRow, 9).getValue() === 'Stopped?'
    && bar1.getValue() === 'Our Money-Saving Strategies' && /^Estimated Savings by Category/.test(bar2.getValue()) && bar3.getValue() === 'Savings Journal' && /Ziploc/.test(bar3.getNote()) && /estimates/.test(bar2.getNote())
    && /^="Estimated savings: about "&TEXT\(SUMIFS\('To-Do & Reminders'!\$F\$50:\$F,'To-Do & Reminders'!\$D\$50:\$D,"<>One time",'To-Do & Reminders'!\$I\$50:\$I,"<>TRUE"\)/.test(sumF) && /stopped \(not counted\)"\)$/.test(sumF) && sh.frozenRows === 0) ok('To-Do & Reminders: bars with hover notes, headers, and the journal summary line (estimated, stopped changes left out) are in place; no rows are frozen'); else bad('To-Do sections: ' + JSON.stringify([bar1.getValue(), bar2.getValue(), bar3.getValue(), sumF.slice(0, 160), sh.frozenRows]));
  if (/SORT\(HSTACK\(IF\(cats="not grouped","Not grouped",PROPER\(cats\)\),cnt,peryr,peryr\/12,onetime\),3,FALSE,5,FALSE,1,TRUE\)\)\),12,5\)\)$/.test(catF) && /^=IF\(COUNTIFS\('To-Do & Reminders'!\$A\$50:\$A,"<>",'To-Do & Reminders'!\$I\$50:\$I,"<>TRUE"\)=0,"No savings logged yet",ARRAY_CONSTRAIN\(ARRAYFORMULA\(LET\(/.test(catF) && K.TOTAL_ROW === K.FIRST_ROW + K.ROWS && /live,\(chg<>""\)\*\(stp<>TRUE\)/.test(catF) && sh.getRange(K.HEADER_ROW, 3).getValue() === 'Est. per Year') ok('Estimated Savings by Category is one formula: counted entries only, grouped by category, biggest yearly saving first, ties A to Z, with the total line right under it; real errors are not hidden'); else bad('category formula: ' + catF);
  const mergesNow = sh.merges.slice();
  if (mergesNow.filter(m => m !== 'A3:E3' && m !== 'A2:E2').every(m => { const mm = /^B(\d+):J(\d+)$/.exec(m); return mm && mm[1] === mm[2] && +mm[1] >= stDef.headerRow && +mm[1] <= stDef.lastRow; }) && mergesNow.includes('B' + stDef.firstRow + ':J' + stDef.firstRow)) ok('the only merges below the reminders strip are the strategies\' wide How We Do It cells, each one row tall, so every row can still be dragged'); else bad('merged cells on the To-Do tab: ' + JSON.stringify(mergesNow));
  const yF = sh.getRange(jDef.firstRow, 6).getFormula();
  if (/SWITCH\(\$D50,"Daily",365,"Weekly",52,"Every 2 weeks",26,"Monthly",12/.test(yF) && /"One time",1,0\)/.test(yF)) ok('the estimated saving multiplies the saving by the times a year'); else bad('saving formula: ' + yF);
  if (sh.getRange(jDef.firstRow, 4).getDataValidation() && sh.getRange(jDef.firstRow, 5).getDataValidation() && sh.getRange(jDef.firstRow, 9).getDataValidation() && sh.getRange(jDef.firstRow, 5).getDataValidation().allowInvalid === false && sh.getRange(jDef.firstRow, 4).getDataValidation().allowInvalid === true) ok('the journal\'s How Often, Category and Stopped? columns have dropdowns and a checkbox; Category takes only names on its list, so a typo never becomes a category'); else bad('journal dropdowns missing');
  // the tables read separately
  sh.getRange(5, 1).setValue('TEST to-do'); sh.getRange(stDef.firstRow, 1, 1, 2).setValues([['Cut subscriptions', 'Review them every month']]); sh.getRange(jDef.firstRow, 1, 1, 5).setValues([['Cancelled a streaming plan', 9.99, 0, 'Monthly', 'Subscriptions']]);
  const todos = R(`readTable_(TABLES.TODO)`), strats = R(`readTable_(TABLES.STRAT)`), jr = R(`readTable_(TABLES.SAVEJ)`);
  if (todos.every(t => t.__row <= 19) && todos.some(t => t.task === 'TEST to-do') && strats.length === 1 && strats[0].strategy === 'Cut subscriptions' && jr.length === 1 && jr[0].category === 'Subscriptions') ok('reading the checklist stops at row 19 and reading the strategies stops at their last row: each table reads only its own rows'); else bad('shared-tab reads: ' + JSON.stringify([todos.length, strats.length, jr.length]));
  if (R(`syncLastRow_(TABLES.TODO)`) === 19 && R(`syncLastRow_(TABLES.STRAT)`) === stDef.lastRow) ok('the checklist and the strategies keep their set number of rows'); else bad('fixed rows grew');
  // upgrading again keeps every entry and the tables below the checklist (the To-Do tab is never trimmed)
  R(`upgradeWorkbook()`);
  if (sh.getRange(5, 1).getValue() === 'TEST to-do' && sh.getRange(stDef.firstRow, 1).getValue() === 'Cut subscriptions' && sh.getRange(jDef.firstRow, 1).getValue() === 'Cancelled a streaming plan' && sh.getMaxRows() >= jDef.lastRow && sh.getRange(jDef.firstRow, 6).getFormula() && /^=IF\(COUNTIFS\(/.test(sh.getRange(K.FIRST_ROW, 1).getFormula()) && /^="Estimated savings/.test(sh.getRange(K.TOTAL_ROW, 1).getFormula())) ok('Upgrade workbook keeps the to-dos, the strategies and the journal entries, and never trims the tab'); else bad('upgrade lost shared-tab rows: ' + JSON.stringify([sh.getMaxRows(), sh.getRange(jDef.firstRow, 1).getValue()]));
  const f = (re) => sh.cfRules.filter(r => re.test(r.formula));
  if (f(/\$B5=TRUE/).length === 1 && f(/\$I50=TRUE/).length === 1 && f(/<0\)$/).length === 1 && f(/ISEVEN/).length === 3) ok('each table on the tab keeps its own row shading; finished to-dos and stopped changes are struck through; a negative saving is red'); else bad('To-Do formats: ' + JSON.stringify(sh.cfRules.map(r => r.formula + ' @ ' + r.ranges.map(x => x.getA1Notation()).join(','))));
  // Sort Savings Journal: by category, biggest first, stopped last; the formula column is left alone
  const rowsIn = [
    ['Cancelled a streaming plan', 9.99, 0, 'Monthly', 'Subscriptions', '', '', '', false],
    ['Laundry powder', 60, 30, 'Yearly', 'Household Supplies', '', '', 'rough', false],
    ['', '', '', '', '', '', '', '', false],
    ['Old gym', 30, 0, 'Monthly', 'Personal Care', '', '', '', true],
    ['Music plan', 26, 19, 'Monthly', 'subscriptions', '', '', '', false]];
  sh.getRange(jDef.firstRow, 1, 5, 5).setValues(rowsIn.map(r => r.slice(0, 5)));
  sh.getRange(jDef.firstRow, 7, 5, 3).setValues(rowsIn.map(r => r.slice(6, 9)));
  sh.getRange(jDef.firstRow + 2, 2, 1, 3).setValues([[10, 5, 'Monthly']]); // half-typed: costs but no What We Changed
  R(`sortSavingsJournal()`);
  if (sh.getRange(jDef.firstRow, 1).getValue() === 'Cancelled a streaming plan' && sh.getRange(jDef.firstRow + 2, 2).getValue() === 10 && sh.getRange(jDef.firstRow + 4, 1).getValue() === 'Music plan') ok('Sort Savings Journal changes nothing while a row has costs but no What We Changed (it would have been written over)'); else bad('sort with an unfinished row changed rows');
  sh.getRange(jDef.firstRow + 2, 2, 1, 3).setValues([['', '', '']]);
  R(`sortSavingsJournal()`);
  const order = sh.getRange(jDef.firstRow, 1, 5, 1).getValues().map(r => r[0]);
  if (JSON.stringify(order) === JSON.stringify(['Cancelled a streaming plan', 'Music plan', 'Laundry powder', 'Old gym', '']) && sh.getRange(jDef.firstRow + 3, 9).getValue() === true && sh.getRange(jDef.firstRow + 1, 5).getValue() === 'subscriptions' && sh.getRange(jDef.firstRow + 1, 6).getFormula()) ok('Sort Savings Journal groups the entries by category, biggest saver first (Subscriptions before Household Supplies), puts stopped changes last, closes gaps and leaves the formula column alone'); else bad('sort order: ' + JSON.stringify(order));
  // an older workbook: the checklist ran to row 204 with an unticked box on every row, and no strategies or journal yet
  for (let r = 20; r <= jDef.lastRow; r++) sh.getRange(r, 1, 1, 9).setValues([['', false, '', '', '', '', '', '', '']]);
  sh.getRange(20, 1, jDef.lastRow - 19, 9).clearDataValidations();
  sh.getRange(20, 2, 185, 1).setValues(Array(185).fill([false]));
  sh.getRange(25, 1).setValue('A to-do typed below row 19');
  let threw = '';
  try { R(`upgradeWorkbook_()`); } catch (e) { threw = String(e.message || e); }
  if (/row\(s\) 25 below it have entries/.test(threw) && sh.getRange(stDef.headerRow, 1).getValue() === '') ok('a to-do below row 19 stops the upgrade before any change and says which row to move up'); else bad('overflow not caught: ' + threw);
  sh.getRange(25, 1).setValue('');
  const rep = R(`upgradeWorkbook()`).join('\n');
  if (sh.getRange(5, 1).getValue() === 'TEST to-do' && sh.getRange(20, 2).getValue() === '' && sh.getRange(30, 2).getValue() === '' && !sh.getRange(200, 2).getDataValidation() && sh.getRange(stDef.headerRow, 1).getValue() === 'Strategy' && sh.getRange(jDef.headerRow, 1).getValue() === 'What We Changed' && sh.getRange(jDef.firstRow, 6).getFormula()
    && /Added to To-Do & Reminders: Our Money-Saving Strategies/.test(rep) && /Added to To-Do & Reminders: Savings Journal/.test(rep)) ok('upgrading the 200-row checklist empties the old unticked rows below row 19 and adds the strategies, the category table and the Savings Journal, keeping the to-dos'); else bad('old To-Do upgrade: ' + JSON.stringify([sh.getRange(20, 2).getValue(), sh.getRange(stDef.headerRow, 1).getValue(), rep.slice(0, 300)]));
  sh.getRange(5, 1).setValue(''); // test-only: empty the mock row again
})();

/* 11c. Savings Journal arithmetic (savingsPerYear_, savingsTotals_, savingsByCategory_, savingsSortOrder_) */
{
  const spy = (r) => R(`savingsPerYear_(${JSON.stringify(r)})`);
  const near2 = (a, b) => Math.abs(a - b) < 0.005;
  if (near2(spy({ change: 'x', oldCost: 9.99, newCost: 0, often: 'Monthly' }), 119.88) && spy({ change: 'x', oldCost: 25.98, newCost: 18.99, often: 'Every 2 weeks' }) === (25.98 - 18.99) * 26 && near2(spy({ change: 'x', oldCost: 26.97, newCost: 3, often: 'One time' }), 23.97) && spy({ change: 'x', oldCost: 2, newCost: 1, often: 'Daily' }) === 365 && spy({ change: 'Ziploc bags reused', oldCost: 40, newCost: 20, often: 'Yearly' }) === 20) ok('estimated saving: a monthly $9.99 cancelled saves $119.88; every-2-weeks, daily, yearly (a rough estimate) and one-time savings work out'); else bad('savingsPerYear_ values');
  if (spy({ change: '', oldCost: 5, newCost: 1, often: 'Monthly' }) === '' && spy({ change: 'x', oldCost: 5, newCost: '', often: 'Monthly' }) === '' && spy({ change: 'x', oldCost: 5, newCost: 1, often: '' }) === '' && spy({ change: 'x', oldCost: 'about 5', newCost: 1, often: 'Yearly' }) === -1 && spy({ change: 'x', oldCost: 1, newCost: 3, often: 'Yearly' }) === -2) ok('the estimated saving stays blank until both costs and How Often are filled in; text counts as 0 as N() does; a change that costs more shows as negative'); else bad('savingsPerYear_ blanks');
  const J = `[{ change:'a', oldCost:10, newCost:0, often:'Monthly', category:'Subscriptions' }, { change:'b', oldCost:30, newCost:3, often:'One time', category:'subscriptions ' }, { change:'c', oldCost:5, newCost:4, often:'Weekly', category:'Food' }, { change:'d', oldCost:'', newCost:'', often:'', category:'Food' }, { change:'', oldCost:9, newCost:0, often:'Monthly', category:'Food' }, { change:'e', oldCost:100, newCost:0, often:'Monthly', category:'Food', stopped:true }, { change:'f', oldCost:3, newCost:1, often:'Yearly', category:'' }]`;
  const tot = R(`savingsTotals_(${J})`), cats = R(`savingsByCategory_(${J})`);
  if (tot.perYear === 174 && tot.oneTime === 27 && tot.count === 5 && tot.stopped === 1) ok('Savings totals: estimated yearly savings ($174) are kept apart from one-time ones ($27); a stopped change is left out and counted as stopped'); else bad('savingsTotals_: ' + JSON.stringify(tot));
  if (cats.length === 3 && cats[0].category === 'Subscriptions' && cats[0].changes === 2 && cats[0].perYear === 120 && cats[0].once === 27 && near2(cats[0].perMonth, 10) && cats[1].category === 'Food' && cats[1].changes === 2 && cats[1].perYear === 52 && cats[2].category === 'Not grouped' && cats[2].perYear === 2) ok('by category: letter case and spaces do not split a category, a blank one is "Not grouped", stopped changes are left out, biggest yearly saving first'); else bad('savingsByCategory_: ' + JSON.stringify(cats));
  if (R(`savingsSummaryText_(savingsTotals_(${J}))`) === 'Estimated savings: about $174 a year (about $15 a month; $0 firm, $174 rough)   ·   one-time $27   ·   5 change(s) counted   ·   1 stopped (not counted)' && R(`savingsSummaryText_({ perYear: 1234.5, oneTime: -3.2, firm: 1000, count: 1, stopped: 0 })`) === 'Estimated savings: about $1,235 a year (about $103 a month; $1,000 firm, $235 rough)   ·   one-time -$3   ·   1 change(s) counted') ok('the total line as QA expects it: whole dollars with commas, stopped changes named only when there are some'); else bad('savingsSummaryText_: ' + R(`savingsSummaryText_(savingsTotals_(${J}))`));
  const fr = R(`savingsTotals_([{ change:'a', oldCost:10, newCost:0, often:'Monthly', estimate:'Firm' }, { change:'b', oldCost:40, newCost:20, often:'Yearly', estimate:'Rough' }, { change:'c', oldCost:5, newCost:0, often:'Yearly' }, { change:'d', oldCost:30, newCost:3, often:'One time', estimate:'firm' }, { change:'e', oldCost:100, newCost:0, often:'Monthly', estimate:'Firm', stopped:true }])`);
  if (fr.perYear === 145 && fr.firm === 120) ok('the total line splits the yearly saving into firm (marked Firm, $120) and rough (Rough or not marked, $25); one-time and stopped changes are left out of both'); else bad('firm/rough: ' + JSON.stringify(fr));
  if (/\$3 firm, \$8 rough\)/.test(R(`savingsSummaryText_({ perYear: 10.2, oneTime: 0, firm: 2.7, count: 2, stopped: 0 })`))) ok('the rough part is rounded to cents first, so 10.20 − 2.70 shows $8 as the Sheet does (not $7 from a floating-point 7.4999…)'); else bad('rough rounding');
  const ties = R(`savingsByCategory_([{ change:'x', oldCost:2, newCost:1, often:'Yearly', category:'Utilities' }, { change:'y', oldCost:2, newCost:1, often:'Yearly', category:'Food' }]).map(function (c) { return c.category; })`);
  if (JSON.stringify(ties) === '["Food","Utilities"]') ok('categories with equal savings go A to Z, as the formula sorts them'); else bad('category ties: ' + JSON.stringify(ties));
  const ord = R(`savingsSortOrder_(${J}).map(function (r) { return r.change; })`);
  if (JSON.stringify(ord) === JSON.stringify(['a', 'b', 'c', 'd', 'f', 'e'])) ok('the sort order follows the category table, biggest saver first within a category, stopped changes last'); else bad('savingsSortOrder_: ' + JSON.stringify(ord));
  const sv = R(`buildSnapshotText_({ asOf:new Date(), tz:'UTC', persons:['Ben'], samplePresent:false, income:[], tx:[], accounts:[], debts:[], qdr:[], funds:[], budgets:[], plans:[], recurring:[], credit:[], nw:[], staging:[], reviews:[], strategies:[{ strategy:'Cut subscriptions', how:'Review them monthly' }], savings:[{ change:'Cancelled a streaming plan', oldCost:9.99, newCost:0, often:'Monthly', category:'Subscriptions', estimate:'Firm' }, { change:'Laundry powder', oldCost:'', newCost:'', often:'', category:'' }, { change:'Old gym', oldCost:30, newCost:0, often:'Monthly', category:'Personal Care', stopped:true }] })`);
  if (/## Money-saving changes \(from the Savings Journal\)/.test(sv) && /Our money-saving strategies: Cut subscriptions \(Review them monthly\)/.test(sv) && /Estimated savings: about \$119\.88 a year \(\$9\.99 a month; \$119\.88 from real prices, \$0\.00 rough guesses\) from 2 change\(s\); 1 change\(s\) stopped and not counted/.test(sv) && /- Subscriptions: 1 change\(s\), about \$119\.88 a year/.test(sv) && /Laundry powder — saving not worked out yet/.test(sv) && /Old gym \[Personal Care\] — about \$360\.00 a year · stopped, not counted/.test(sv)) ok('the AI snapshot lists the strategies, the estimated totals by category and every change, stopped ones marked'); else bad('snapshot savings section: ' + sv.slice(sv.indexOf('## Money'), sv.indexOf('## Money') + 600));
}

/* 11d. House Plan: inputs kept through an upgrade, the cost formulas, and the same arithmetic in JavaScript (fictional figures) */
(function () {
  const ssx = g.__ss, hsh = ssx.getSheetByName(SHEETS.HOUSE), H = vm.runInContext('HOUSE', ctx);
  const row = (k) => H.INPUT_FIRST + H.INPUTS.findIndex(x => x.key === k);
  const pmt = hsh && hsh.getRange(H.COST_FIRST + 1, 2).getFormula();
  if (hsh && hsh.getRange(1, 1).getValue() === 'House Plan' && hsh.getRange(row('RATE'), 2).getValue() === 0.065 && hsh.getRange(row('PRICE'), 2).getValue() === '' && hsh.getRange(row('WIGGLE'), 2).getValue() === 0.2 && hsh.getRange(row('CAREXTRA'), 2).getValue() === 0 && hsh.getRange(row('LEAVEMONTHS'), 2).getValue() === 0 && hsh.getRange(row('LEAVESTART'), 2).getValue() === ''
    && ssx.namedRanges.has('HOUSE_LEAVEPERSON') && !ssx.namedRanges.has('HOUSE_MONTHLY') && hsh.getRange(row('FUND'), 2).getDataValidation() && hsh.getRange(row('LEAVEPERSON'), 2).getDataValidation()
    && new RegExp('PMT\\(N\\(\\$B\\$' + row('RATE') + '\\)/12,360,-\\$B\\$' + H.COST_FIRST + '\\)').test(pmt) && /House & money plan/.test(hsh.getRange(H.PLAN_ROW, 1).getValue())
    && hsh.getRange(row('DOWN'), 2).getDataValidation().allowInvalid === false && hsh.getRange(row('DOWN'), 2).getDataValidation().hi === 1 && /No rent on Recurring Payments/.test(hsh.getRange(H.COST_FIRST + 9, 2).getFormula())) ok('House Plan: the inputs start with general assumptions (20% wiggle room, no extra on the car, no leave) and leave the price for the owner; out-of-range values are refused; the cost formulas follow the inputs; the month-by-month plan is on the summary page'); else bad('House Plan layout: ' + JSON.stringify([pmt, H.COST_FIRST]));
  hsh.getRange(row('PRICE'), 2).setValue(250000); hsh.getRange(row('WIGGLE'), 2).setValue(0.25); hsh.getRange(row('RATE'), 2).setValue(0.06); hsh.getRange(row('LEAVEMONTHS'), 2).setValue(3);
  R(`upgradeWorkbook()`);
  const h2 = ssx.getSheetByName(SHEETS.HOUSE);
  if (h2.getRange(row('PRICE'), 2).getValue() === 250000 && h2.getRange(row('WIGGLE'), 2).getValue() === 0.25 && h2.getRange(row('RATE'), 2).getValue() === 0.06 && h2.getRange(row('LEAVEMONTHS'), 2).getValue() === 3 && h2.getRange(row('DOWN'), 2).getValue() === 0.1) ok('Upgrade workbook redraws the House Plan and keeps the price, the plan settings and every changed assumption'); else bad('House Plan inputs after upgrade: ' + JSON.stringify([h2.getRange(row('PRICE'), 2).getValue(), h2.getRange(row('WIGGLE'), 2).getValue()]));
  h2.getRange(row('PRICE'), 2).setValue(''); h2.getRange(row('WIGGLE'), 2).setValue(0.2); h2.getRange(row('RATE'), 2).setValue(0.065); h2.getRange(row('LEAVEMONTHS'), 2).setValue(0); // test-only: back to the defaults
  // coming changes: typed rows survive a rebuild (fictional), the status column explains them, and the costs below move down
  const cf = H.CHG_FIRST, hdr = h2.getRange(H.CHG_HEAD, 1, 1, 6).getValues()[0];
  h2.getRange(cf, 1, 2, 5).setValues([['Example loan payment restarts', 150, new Date(2027, 1, 1), '', 'DEBT-999'], ['Example new fund', 80, new Date(2027, 6, 1), new Date(2030, 5, 1), '']]);
  R(`upgradeWorkbook()`);
  const h3 = ssx.getSheetByName(SHEETS.HOUSE), keptCh = h3.getRange(cf, 1, 2, 5).getValues(), st = h3.getRange(cf, 6).getFormula();
  if (hdr[0] === 'What it is' && hdr[5] === 'In the plan' && keptCh[0][0] === 'Example loan payment restarts' && keptCh[0][1] === 150 && keptCh[1][3] instanceof Date && keptCh[0][4] === 'DEBT-999'
    && /Already in your costs/.test(st) && /Counted /.test(st) && ssx.namedRanges.has('HOUSE_CHANGES') && H.COST_BAR === H.CHG_LAST + 2 && h3.getRange(H.COST_FIRST, 1).getValue() === 'Loan amount') ok('House Plan: coming changes typed by the owner are kept through Upgrade workbook; the In the plan column says whether each is counted and from when; the cost lines sit below the list'); else bad('House Plan coming changes: ' + JSON.stringify([hdr, keptCh, st.slice(0, 120)]));
  h3.getRange(cf, 1, 2, 5).setValues([['', '', '', '', ''], ['', '', '', '', '']]); // test-only: back to an empty list
  const hp = R(`(function () { var p = housePlan_({ price: 300000, down: 0.10, closing: 0.03, moving: 4000, rate: 0.065, tax: 0.015, insurance: 125, pmi: 0.005, repair: 0.01 }, 1200, 10000, 7000); return { m: p.mortgage, h: p.housing, all: p.allIn, over: p.overRent, cash: p.cash.total, sg: p.shareGross }; })()`);
  const nr = (a, b) => Math.abs(a - b) < 0.01;
  if (nr(hp.m, 1706.58) && nr(hp.h, 1706.58 + 375 + 125 + 112.5) && nr(hp.all, hp.h + 250) && nr(hp.over, hp.all - 1200) && hp.cash === 43000 && nr(hp.sg, hp.h / 10000)) ok('House Plan arithmetic: a $300,000 house with 10% down at 6.5% costs about $2,319 a month ($2,569 with repairs); $43,000 to save'); else bad('housePlan_: ' + JSON.stringify(hp));
  const hp0 = R(`(function () { var p = housePlan_({ price: '', down: 0.1, closing: 0.03, moving: 4000, rate: 0.065, tax: 0.015, insurance: 125, pmi: 0.005, repair: 0.01 }, 0, 0, 0); return [p.housing, p.cash.total, p.overRent, p.shareGross]; })()`);
  if (JSON.stringify(hp0) === JSON.stringify([0, 0, '', ''])) ok('House Plan with no price yet: no costs; with no rent on Recurring Payments there is no "more than rent"'); else bad('housePlan_ blanks: ' + JSON.stringify(hp0));
})();

/* 11d2. The money plan, month by month (moneyPlan_; fictional household) */
{
  const MP = (extra) => R(`(function () { var base = { start: new Date(2026, 11, 1), leftOver: 1800, wiggle: 0.2, cards: [{ name: 'c', balance: 2000, apr: 0.24, min: 60 }], loans: [], others: [], car: null, carExtra: 0, ef: { current: 9000, target: 15000 }, house: { needed: 32600, saved: 0 }, leave: { start: null, months: 0, incomeLoss: 0, costsSaved: 0 } };
    var p = moneyPlan_(Object.assign(base, ${extra || '{}'})); var f = function (d) { return d instanceof Date ? d.getFullYear() + '-' + (d.getMonth() + 1) : d; };
    return { cards: f(p.done.cards), loans: f(p.done.loans), car: f(p.done.car), ef: f(p.done.ef), refill: f(p.done.efRefilled), house: f(p.done.house), drawn: p.rows.reduce(function (t, r) { return t + r.fromEF; }, 0), low: p.leaveLow ? p.leaveLow.amount : null, short: p.short,
      r0: [p.rows[0].keep, p.rows[0].toCards], r1: [p.rows[1].toCards.toFixed(2), p.rows[1].toEF.toFixed(2)], m2: p.rows[2].money }; })()`);
  const a = MP();
  if (a.cards === '2027-1' && a.ef === '2027-5' && a.house === '2029-3' && a.r0[0] === 360 && a.r0[1] === 1440 && a.r1[1] === '949.20' && a.m2 === 1860) ok('Money plan: 20% of a $1,800 left-over is kept back; the rest pays the card (with interest) by Jan 2027, the left-over spills into the emergency fund the same month, the card\'s $60 minimum joins the plan the month after, the fund is full in May 2027 and the house money ready in Mar 2029'); else bad('moneyPlan_ basic: ' + JSON.stringify(a));
  const lv = MP(`{ leave: { start: new Date(2027, 5, 1), months: 3, incomeLoss: 3000, costsSaved: 1000 } }`);
  if (lv.drawn === 420 && lv.low === 14580 && lv.refill === '2027-9' && lv.house === '2029-6' && !lv.short) ok('Money plan: a three-month leave that leaves each month $140 short takes $420 from the emergency fund, which is full again in Sep 2027; the house date moves to Jun 2029'); else bad('moneyPlan_ leave: ' + JSON.stringify(lv));
  const car0 = MP(`{ car: { name: 'car', balance: 8000, apr: 0.09, min: 280 } }`), car2 = MP(`{ car: { name: 'car', balance: 8000, apr: 0.09, min: 280 }, carExtra: 200 }`);
  if (car0.car === '2029-8' && car2.car === '2028-6' && car0.house === '2029-3') ok('Money plan: the car on its regular payment is paid off in Aug 2029; $200 extra a month after the card brings it to Jun 2028'); else bad('moneyPlan_ car: ' + JSON.stringify([car0, car2]));
  const sh = MP(`{ ef: { current: 1000, target: 15000 }, leave: { start: new Date(2026, 11, 1), months: 3, incomeLoss: 5000, costsSaved: 0 } }`);
  const ln = MP(`{ loans: [{ name: 'low', balance: 3000, apr: 0.04, min: 50 }, { name: 'high', balance: 3000, apr: 0.07, min: 50 }] }`);
  if (sh.short === true && ln.loans === '2027-5' && ln.cards === '2027-1') ok('Money plan: a leave the emergency fund cannot carry is flagged; student loans come after the cards'); else bad('moneyPlan_ short/loans: ' + JSON.stringify([sh.short, ln]));
  const pz = MP(`{ cards: [{ name: 'c', balance: 2000, apr: 0.24, min: 60, pausedUntil: new Date(2027, 2, 1) }] }`), pl = MP(`{ ef: { current: 9000, target: 15000, planned: 200 } }`);
  const lp = R(`(function () { var p = moneyPlan_({ start: new Date(2026, 11, 1), leftOver: 1800, wiggle: 0.2, cards: [], loans: [{ name: 'l', balance: 20000, apr: 0.06, min: 0, pausedUntil: new Date(2027, 5, 1) }], others: [], car: null, carExtra: 0, ef: { current: 9000, target: 15000 }, house: { needed: '', saved: 0 }, leave: {} }); return [p.rows[5].loansOwed.toFixed(2), p.rows[7].loansOwed.toFixed(2)]; })()`);
  if (pz.r1[0] === '440.00' && pl.ef === '2027-4' && JSON.stringify(lp) === '["11360.00","8586.68"]') ok('Money plan: paused interest stays at 0 only until Paused Until, then the rate applies; a fund\'s own Planned Monthly is added to it each month (the emergency fund is full a month sooner with $200 a month of its own)'); else bad('moneyPlan_ paused/planned: ' + JSON.stringify([pz.r1, pl.ef, lp]));
  // coming changes (fictional): $150 a month from Feb 2027 and $80 a month from Jul 2027 to Jun 2028 come out of the plan's money
  const cc = R(`(function () { var p = moneyPlan_({ start: new Date(2026, 11, 1), leftOver: 1800, wiggle: 0, cards: [], loans: [], others: [], car: null, carExtra: 0, ef: { current: 0, target: 0 }, house: { needed: '', saved: 0 }, leave: {},
    changes: [{ amount: 150, start: new Date(2027, 1, 15), end: null }, { amount: 80, start: new Date(2027, 6, 1), end: new Date(2028, 5, 1) }] });
    return [p.rows[1].money, p.rows[2].money, p.rows[2].change, p.rows[7].money, p.rows[18].money, p.rows[19].money]; })()`);
  if (JSON.stringify(cc) === '[1800,1650,150,1570,1570,1650]') ok('Money plan: a coming change counts from its start month (a date mid-month counts from that month) to its end month, inclusive, and not before'); else bad('moneyPlan_ changes: ' + JSON.stringify(cc));
  const ch = R(`(function () { var rows = [['Loan restarts', 150, new Date(2027, 1, 1), '', 'debt-001'], ['New fund', 80, new Date(2027, 6, 1), '', 'FUND-002'], ['Paid already', 60, '', '', 'FUND-003'], ['', 99, '', '', ''], ['Zero', 0, '', '', ''], ['Backwards', 40, new Date(2027, 5, 1), new Date(2027, 1, 1), ''], ['Typo', 30, '', '', 'DEBT-404']];
    var out = comingChanges_(rows, [{ id: 'DEBT-001', minPayment: '' }], [{ id: 'FUND-002', plannedMonthly: '' }, { id: 'FUND-003', plannedMonthly: 60 }]);
    return out.map(function (x) { return [x.name, x.counted, x.why, x.link]; }); })()`);
  if (JSON.stringify(ch) === JSON.stringify([['Loan restarts', true, '', 'DEBT-001'], ['New fund', true, '', 'FUND-002'], ['Paid already', false, 'already in your costs', 'FUND-003'], ['Backwards', false, 'ends before it starts', ''], ['Typo', true, 'linked ID not found', 'DEBT-404']])) ok('Coming changes: rows with a name and an amount count; one whose linked fund or debt already has its payment is not counted again; one that ends before it starts is left out; an unknown ID is flagged but still counted'); else bad('comingChanges_: ' + JSON.stringify(ch));
  const ch2 = R(`(function () { var rows = [['Bill link', 50, '', '', 'rec-007'], ['Bill off', 50, '', '', 'REC-008'], ['Typed date', 70, 'Feb 27', '', ''], ['Typed end', 70, new Date(2027, 1, 1), 'someday', ''], ['Loans bill', 90, '', '', 'REC-009']];
    return comingChanges_(rows, [], [], [{ id: 'REC-007', active: true, group: 'Subscriptions' }, { id: 'REC-008', active: false }, { id: 'REC-009', active: true, group: 'Loans' }]).map(function (x) { return [x.counted, x.why]; }); })()`);
  if (JSON.stringify(ch2) === JSON.stringify([[false, 'already in your costs'], [true, ''], [false, 'a date is not understood'], [false, 'a date is not understood'], [true, '']])) ok('Coming changes: a row linked to an active recurring bill is already in your costs, except a Loans bill (its payment counts only through the debt\'s Minimum Payment); a Starts or Ends typed as text is left out rather than counted from the first month'); else bad('comingChanges_ recur/dates: ' + JSON.stringify(ch2));
  // what the Financial Summary takes out for debts but no debt uses goes back to the plan (fictional): minimums 400 on debts with a
  // balance, a loan with no balance whose new 150 minimum must stay out, Loans bills of 1,000
  const ab = R(`[debtAddBack_([{ id: 'D1', name: 'Car', latestBalance: 5000, minPayment: 400 }, { id: 'D2', name: 'Loan', latestBalance: '', minPayment: '' }], 1000, 0),
    debtAddBack_([{ id: 'D1', name: 'Car', latestBalance: 5000, minPayment: 400 }, { id: 'D2', name: 'Loan', latestBalance: '', minPayment: 150 }], 1000, 0),
    debtAddBack_([{ id: 'D1', name: 'Car', latestBalance: 5000, minPayment: 400 }, { id: 'D2', name: 'Loan', latestBalance: '', minPayment: 150 }], 300, 25),
    debtAddBack_([{ id: 'D1', name: 'Card', latestBalance: 0, balanceAsOf: new Date(2026, 10, 1), minPayment: 35 }], 0, 0)]`);
  if (JSON.stringify(ab) === '[600,450,25,35]') ok('Money plan: Loans bills above the minimums go back to the plan, less a new minimum on a loan with no balance yet (so a restarting payment is never hidden by a bill); the payoff planner\'s extra and a paid-off debt\'s listed minimum go back too'); else bad('debtAddBack_: ' + JSON.stringify(ab));
  const none = MP(`{ cards: [], ef: { current: 15000, target: 15000 }, house: { needed: '', saved: 0 } }`);
  if (none.cards === 'Done' && none.ef === 'Done' && none.house === '') ok('Money plan: nothing owed and a full fund show Done; with no house price the house has no date'); else bad('moneyPlan_ done: ' + JSON.stringify(none));
}

/* 11h. Medical Bills: the plan-year figures kept through an upgrade, Still Owed and Status, and the tab added to a workbook without it (fictional) */
(function () {
  const ssx = g.__ss, M = vm.runInContext('MEDICAL', ctx), def = TABLES.MEDBILLS, msh = ssx.getSheetByName(SHEETS.MEDICAL);
  const col = (k) => def.columns.findIndex(c => c.key === k) + 1;
  const owedF = msh && msh.getRange(def.firstRow, col('stillOwed')).getFormula(), statusF = msh && msh.getRange(def.firstRow, col('status')).getFormula();
  const hsaF = msh && msh.getRange(M.FIRST + 1, 9).getFormula();
  const ok1 = msh && msh.getRange(1, 1).getValue() === 'Medical Bills' && msh.getRange(def.headerRow, 1).getValue() === 'Bill ID' && M.INPUTS.every(x => ssx.namedRanges.has('MED_' + x.key))
    && M.INPUTS.every(x => ssx.getRangeByName('MED_' + x.key).getValue() === '') && /MAX\(N\(\$J18\)-N\(\$M18\),0\)/.test(owedF) && /Past due/.test(statusF) && /Waiting for the claim/.test(statusF) && /Enter the claim status/.test(statusF) && /Overpaid/.test(statusF) && /Denied \(paid\)/.test(statusF) && /No HSA on Accounts/.test(hsaF) && /Type the amount met/.test(msh.getRange(M.FIRST + M.INPUTS.length, 4).getFormula()) && /days old/.test(msh.getRange(M.FIRST + M.INPUTS.length + 4, 1).getFormula()) && /'Accounts'!/.test(hsaF) && /"HSA"/.test(hsaF)
    && TAB_ORDER.indexOf(SHEETS.MEDICAL) === TAB_ORDER.indexOf(SHEETS.DEBTS) + 1 && BACKGROUND_TABS.indexOf(SHEETS.MEDICAL) < 0;
  if (ok1) ok('Medical Bills: after Debts; the plan-year figures start blank (named MED_…); Still Owed is You Owe less Amount Paid; Status says waiting, owed, past due, paid or denied; the HSA balance comes from Accounts'); else bad('Medical Bills layout: ' + JSON.stringify([owedF, (statusF || '').slice(0, 80), hsaF]));
  ssx.getRangeByName('MED_DEDUCTIBLE').setValue(3000); ssx.getRangeByName('MED_PLAN_YEAR').setValue(2026);
  msh.getRange(def.firstRow, 1, 1, 10).setValues([['MED-001', new Date(2026, 9, 5), 'PATIENTx', 'Example Clinic', 'Office visit', 'Applied to deductible', 200, 150, 0, 150]]);
  R(`upgradeWorkbook()`);
  const m2 = ssx.getSheetByName(SHEETS.MEDICAL);
  if (ssx.getRangeByName('MED_DEDUCTIBLE').getValue() === 3000 && ssx.getRangeByName('MED_PLAN_YEAR').getValue() === 2026 && m2.getRange(def.firstRow, 1).getValue() === 'MED-001' && m2.getRange(def.firstRow, 10).getValue() === 150) ok('Upgrade workbook redraws the Medical Bills top and keeps the plan-year figures and every bill'); else bad('Medical Bills after upgrade: ' + JSON.stringify([ssx.getRangeByName('MED_DEDUCTIBLE').getValue(), m2.getRange(def.firstRow, 1).getValue()]));
  m2.getRange(def.firstRow, 1, 1, 10).setValues([['', '', '', '', '', '', '', '', '', '']]); ssx.getRangeByName('MED_DEDUCTIBLE').setValue(''); ssx.getRangeByName('MED_PLAN_YEAR').setValue(''); // test-only: back to empty
  // a workbook from before 3.30: the tab is added by the upgrade
  ssx.sheets = ssx.sheets.filter(x => x !== m2); M.INPUTS.forEach(x => ssx.namedRanges.delete('MED_' + x.key)); // the in-memory mock only
  const rep = R(`upgradeWorkbook_()`);
  const m3 = ssx.getSheetByName(SHEETS.MEDICAL);
  if (m3 && m3.getRange(def.headerRow, 1).getValue() === 'Bill ID' && ssx.namedRanges.has('MED_OOP_MAX') && rep.some(x => /Added tab: Medical Bills/.test(x))) ok('Upgrade workbook adds the Medical Bills tab to a workbook that does not have it yet'); else bad('Medical Bills added by upgrade: ' + JSON.stringify(rep.filter(x => /Medical/.test(x))));
})();

/* 11i. Savings taken from pay for the 50/30/20 split (fictional) */
{
  const ps = R(`(function () {
    var inc = [{ person: 'Ben', employer: 'Example School', retirement: 150, otherDed: 100, est: false }, { person: 'Ben', employer: 'example school ', retirement: 150, otherDed: 100, est: true },
      { person: 'Ben', employer: 'Example School', incomeType: 'Bonus', retirement: '', otherDed: '' }, { person: 'Ben', employer: 'Example Shop', retirement: '' }, { person: 'Valerie', employer: 'Example Farm', retirement: 0 }];
    // the HSA row says 140 a paycheck (100 from pay + 40 from the employer); a retirement account's deposit is never used
    var acc = [{ id: 'A1', accountType: 'HSA', payrollSource: 'E1', payrollPerPaycheck: 140 }, { id: 'A2', accountType: 'Retirement', payrollSource: 'E1', payrollPerPaycheck: 90 }];
    var exp = [{ id: 'E1', person: 'Ben', employer: 'Example School' }];
    var est = function (r) { return r.est === true; };
    return [payrollSavingsInMonth_(inc, acc, exp, [], est), payrollSavingsInMonth_(inc, acc, exp, [{ amountPaid: 120 }], est), payrollSavingsInMonth_(inc, acc, exp, [{ amountPaid: 500 }], est)];
  })()`);
  if (JSON.stringify(ps[0]) === '{"retirement":300,"hsaIn":200,"hsaBills":0,"hsaNet":200,"estimated":1}' && ps[1].hsaNet === 80 && ps[2].hsaNet === -300) ok('payroll savings for the 50/30/20 split: the retirement on each paycheck, plus the HSA deposit from the same job (any capitals or spaces) but never more than that paycheck\'s own deductions, so employer money and a bonus add nothing; less medical bills paid from the HSA that month (below 0 when older HSA savings were used); a paycheck estimated from a deposit is counted as such'); else bad('payrollSavingsInMonth_: ' + JSON.stringify(ps));
}

/* 11j. Debt payments against each debt's minimum (fictional) */
{
  const dp = R(`debtPaymentsInMonth_([{ debtId: 'D1', amount: 300 }, { debtId: 'D2', amount: 2050 }, { debtId: 'D3', amount: 40 }, { debtId: '', amount: 25 }, { debtId: 'D4', amount: 10 }],
    [{ id: 'D1', name: 'Car', minPayment: 300 }, { id: 'D2', name: 'Card', minPayment: 50 }, { id: 'D3', name: 'Loan', minPayment: 60 }, { id: 'D4', name: 'Other', minPayment: '' }, { id: 'D5', name: 'Unpaid', minPayment: 75 }])`);
  if (dp.minPaid === 390 && dp.extra === 2010 && dp.unlinked === 25 && dp.minShort === 95 && dp.rows[0].name === 'Card' && dp.rows.filter(r => r.name === 'Loan')[0].extra === 0 && dp.rows.filter(r => r.name === 'Unpaid')[0].short === 75) ok('debt payments by debt: the part up to each debt\'s minimum counts as a minimum paid, only the part beyond that same debt\'s minimum is extra (a short payment on one debt does not reduce another\'s extra), a debt with a minimum and no payment is listed as still owed, and a payment with no debt is listed apart'); else bad('debtPaymentsInMonth_: ' + JSON.stringify(dp));
  const rp = R(`regularPayrollSavings_([{ id: 'E1', person: 'Ben', employer: 'Example School', frequency: 'Biweekly' }, { id: 'E2', person: 'Ben', employer: 'Example Shop', frequency: 'Weekly' }],
    [{ person: 'Ben', employer: 'Example School', payDate: new Date(2026, 9, 1), retirement: 100, otherDed: 50 }, { person: 'Ben', employer: 'Example School', payDate: new Date(2026, 10, 1), retirement: 120, otherDed: 80 },
     { person: 'Ben', employer: 'Example School', incomeType: 'Bonus', payDate: new Date(2026, 10, 15), retirement: 0, otherDed: 0, fedTax: 30 }],
    [{ accountType: 'HSA', payrollSource: 'E1', payrollPerPaycheck: 100 }])`);
  if (Math.abs(rp.retirement - 260) < 0.01 && Math.abs(rp.hsa - 173.33) < 0.01) ok('regular payroll savings: the latest regular stub\'s retirement and HSA (capped at its own deductions) times the job\'s paychecks a month; a later bonus stub is passed over; a job with no stub adds nothing'); else bad('regularPayrollSavings_: ' + JSON.stringify(rp));
}

/* 11j2. How each fund is paid in, for the snapshot (fictional) */
{
  const fs2 = R(`(function () {
    var D = function (y, m, d) { return new Date(y, m, d); }, today = D(2026, 11, 3);
    var acc = { A1: { id: 'A1', name: 'Example Checking ····1234' } };
    var wk = function (days, amt) { return days.map(function (d) { return { date: D(2026, 10, d), amount: amt, accountId: 'A1' }; }); };
    // weekly on Mondays (Nov 2 2026 is a Monday), plus one extra deposit that is not the schedule
    var w = fundSchedule_(wk([2, 9, 16, 23, 30], 50).concat([{ date: D(2026, 10, 20), amount: 500, accountId: 'A1' }]), 216.67, today);
    var off = fundSchedule_(wk([2, 9, 16, 23, 30], 50), 100, today);                      // the habit and the plan disagree
    var extra = fundSchedule_(wk([2, 9, 16, 23], 50).concat(wk([30], 75)), 216.67, today);  // a newest transfer that is not the usual
    var monthlyOne = fundSchedule_([{ date: D(2026, 11, 2), amount: 100, accountId: 'A1' }], 100, today);
    var once = fundSchedule_([{ date: D(2026, 10, 5), amount: 500, accountId: 'A1' }], '', today);
    var stopped = fundSchedule_([{ date: D(2026, 8, 1), amount: 75, accountId: 'A1' }, { date: D(2026, 8, 15), amount: 75, accountId: 'A1' }], 150, today);
    var odd = fundSchedule_([{ date: D(2026, 5, 1), amount: 40 }, { date: D(2026, 8, 1), amount: 40 }], 40, today);
    var twoBig = fundSchedule_(wk([2, 9, 16, 23], 50).concat(wk([29, 30], 500)), 216.67, today);
    var T = function (s, p) { return fundScheduleText_(s, acc, p); };
    return { w: w, wt: T(w, 216.67), off: T(off, 100), extra: T(extra, 216.67), m: T(monthlyOne, 100), once: T(once, ''), s: stopped, st: T(stopped, 150),
      o: T(odd, 40), big: T(twoBig, 216.67), none: T(fundSchedule_([], 100, today), 100), dash: T(null, '') };
  })()`);
  const checks = [
    fs2.w.step === 7 && fs2.w.day === 1 && fs2.w.amount === 50 && fs2.w.count === 5 && !fs2.w.stopped && !fs2.w.uncertain,
    fs2.wt === '$50.00 every week (Mondays) from Example Checking · ≈ $216.67 a month, matches Planned Monthly · last 2026-11-30 · learnt from 5 transfers',
    /≈ \$216\.67 a month, Planned Monthly is \$100\.00/.test(fs2.off),
    /^\$50\.00 every week[^]*last 2026-11-23 · most recent: \$75\.00 on 2026-11-30 \(not the usual amount\)/.test(fs2.extra),
    fs2.m === '$100.00 every month (around the 2nd) from Example Checking · ≈ $100.00 a month, matches Planned Monthly · last 2026-12-02 · a guess from Planned Monthly and 1 transfer',
    fs2.once === '$500.00 once so far (2026-11-05) from Example Checking, no schedule yet',
    fs2.s.step === 14 && fs2.s.stopped && /every two weeks \(Tuesdays\).*last 2026-09-15, none for 79 days/.test(fs2.st),
    /^\$40\.00 at irregular times · last 2026-09-01/.test(fs2.o),
    /usual amount uncertain/.test(fs2.big),
    fs2.none === 'no transfers recorded yet' && fs2.dash === '—'];
  if (checks.every(Boolean))
    ok('how each fund is paid in: the usual amount (an extra deposit is not the schedule), weekly / every two weeks / monthly from the gaps (a guess from Planned Monthly with one transfer), the weekday or day, the account without its last digits, the monthly figure against Planned Monthly, a newest transfer that differs, an uncertain amount, a single transfer with no plan, and transfers that have stopped');
  else bad('fundSchedule_: ' + checks.map((c, i) => c ? '' : '#' + i).join('') + ' ' + JSON.stringify(fs2));
}

/* 11k. Savings recorded to a fund whose account is typed by hand (fictional) */
{
  const fp = R(`(function () {
    var D = function (y, m, d, h) { return new Date(y, m, d, h || 0); };
    var tx = [{ fundId: 'F1', type: 'Savings', amount: 100, date: D(2026, 11, 2), createdAt: D(2026, 11, 3, 5) },
      { fundId: 'F1', type: 'Savings', amount: 100, date: D(2026, 10, 2), createdAt: D(2026, 10, 3, 5) },
      { fundId: 'F1', type: 'Savings', amount: 100, date: D(2026, 11, 9), createdAt: D(2026, 11, 10, 5), isDeleted: true },
      { fundId: 'F2', type: 'Savings', amount: 50, date: D(2026, 11, 5), createdAt: D(2026, 11, 6, 5) },
      { fundId: 'F1', type: 'Expense', amount: 30, date: D(2026, 11, 20), createdAt: D(2026, 11, 21, 5) }];
    // first count, on Dec 22: the Dec 2 savings and the Dec 20 withdrawal (November's was before the balance was typed on Dec 1)
    var a = fundContributionPlan_({ lastUpdated: D(2026, 11, 1), lastSynced: '' }, 'F1', tx, D(2026, 11, 22, 6));
    // a row entered late, dated Dec 2 (same day as one already counted) but recorded Dec 28, is counted on the next run, once
    tx.push({ fundId: 'F1', type: 'Savings', amount: 25, date: D(2026, 11, 2), createdAt: D(2026, 11, 28, 9) });
    var b = fundContributionPlan_({ lastUpdated: D(2026, 11, 1), lastSynced: D(2026, 11, 22, 6) }, 'F1', tx, D(2026, 11, 29, 6));
    var b2 = fundContributionPlan_({ lastUpdated: D(2026, 11, 1), lastSynced: D(2026, 11, 29, 6) }, 'F1', tx, D(2026, 11, 30, 6));
    // a balance typed on Dec 28 starts over: only rows dated after it count
    var c = fundContributionPlan_({ lastUpdated: D(2026, 11, 28), lastSynced: D(2026, 11, 22, 6) }, 'F1', tx, D(2026, 11, 30, 6));
    var none = fundContributionPlan_({ lastUpdated: '', lastSynced: '' }, 'F1', tx, D(2026, 11, 30, 6));
    // a row entered Dec 20 for Dec 31: not yet on Dec 22, counted on Jan 1, once
    var fut = [{ fundId: 'F1', type: 'Savings', amount: 40, date: D(2026, 11, 31), createdAt: D(2026, 11, 20, 9) }];
    var f1 = fundContributionPlan_({ lastUpdated: D(2026, 11, 1), lastSynced: D(2026, 11, 19, 6) }, 'F1', fut, D(2026, 11, 22, 6));
    var f2 = fundContributionPlan_({ lastUpdated: D(2026, 11, 1), lastSynced: D(2026, 11, 22, 6) }, 'F1', fut, D(2027, 0, 1, 6));
    var f3 = fundContributionPlan_({ lastUpdated: D(2026, 11, 1), lastSynced: D(2027, 0, 1, 6) }, 'F1', fut, D(2027, 0, 2, 6));
    return [a.add, a.count, b.add, b.count, b2.count, c.count, none.count, f1.count, f2.add, f3.count];
  })()`);
  let threwFC = '';
  try { R(`creditFundContributions_()`); } catch (e) { threwFC = String(e.message || e); }
  if (JSON.stringify(fp) === '[70,2,25,1,0,0,0,0,40,0]' && !threwFC) ok('typed-balance accounts: savings recorded to the fund after the balance was typed are added and withdrawals taken away, counted by when each row was recorded (a row entered late, a second row on the same day, or a row entered ahead of its date is counted once); deleted rows and dates before the typed balance are left out; an account never typed gets nothing'); else bad('fundContributionPlan_: ' + JSON.stringify([fp, threwFC]));
}

/* 11e. House plan summary (the pop-up page) */
(function () {
  const page = fs.readFileSync(path.join(SRC_DIR, 'HouseDialog.html'), 'utf8');
  let threw = '';
  try { R(`showHousePlan()`); } catch (e) { threw = String(e.message || e); }
  const ctxH = R(`(function () { var c = houseContext_(); var o = moneyPlanOptions_(c); return [typeof c.cardDebt, Array.isArray(c.cards), Array.isArray(c.loans), Array.isArray(c.others), Array.isArray(c.unknownDebts), c.start instanceof Date, typeof o.wiggle, Array.isArray(moneyPlan_(o).rows), c.debtAddBack >= 0, Math.abs(o.leftOver - ((typeof c.leftOver === 'number' ? c.leftOver : 0) + c.debtAddBack)) < 1e-9, typeof c.efPlanned]; })()`);
  if (!threw && JSON.stringify(ctxH) === '["number",true,true,true,true,true,"number",true,true,true,"number"]' && /const D = <\?!= dataJson \?>;/.test(page) && /^<\?!= planSrc \?>$/m.test(page) && /google\.script\.run[\s\S]*\.saveHousePlanInputs\(inp\.price, inp\.down, inp\.rate, inp\.wiggle, inp\.carextra\)/.test(page) && !/https?:\/\/(?!fonts\.googleapis\.com)/.test(page.replace(/https:\/\/fonts\.googleapis\.com[^"]*/g, ''))) ok('House plan summary: opens from the menu with the tracker\'s figures, works out the costs and the month-by-month plan with the same housePlan_ and moneyPlan_, and saves through saveHousePlanInputs; it loads nothing but its fonts'); else bad('house summary: ' + JSON.stringify([threw, ctxH]));
  const pslf = R(`(function () { var c = houseContext_(); return { loans: c.loans.map(function (d) { return d.name; }), others: c.others.filter(function (d) { return d.pslf; }).map(function (d) { return d.name; }), pslf: c.pslfDebts, unknown: c.unknownDebts, changes: c.changes.length }; })()`);
  const pf = R(`[isPslfLoan_({ debtType: 'Student Loan', loanStatus: 'PSLF (income-driven)' }), isPslfLoan_({ debtType: 'Student Loan', pslfOfficial: 12 }), isPslfLoan_({ debtType: 'Student Loan', notes: 'PSLF someday' }), isPslfLoan_({ debtType: 'Student Loan', loanStatus: 'PSLF denied' }), isPslfLoan_({ debtType: 'Student Loan', loanStatus: 'Non-PSLF' }), isPslfLoan_({ debtType: 'Auto Loan', loanStatus: 'PSLF' }), isPslfLoan_({ debtType: 'Student Loan', loanStatus: 'Repayment', pslfOfficial: '' })]`);
  if (JSON.stringify(pf) === '[true,true,false,false,false,false,false]' && Array.isArray(pslf.pslf) && pslf.changes === 0) ok('House plan: a student loan on PSLF (a PSLF count, or PSLF in Loan Status / Plan, not "PSLF denied") gets its regular payment only and is not waited on for a balance; other loans are paid down early'); else bad('isPslfLoan_: ' + JSON.stringify([pf, pslf]));
  const H = vm.runInContext('HOUSE', ctx), row = (k) => H.INPUT_FIRST + H.INPUTS.findIndex(x => x.key === k), hsh = g.__ss.getSheetByName(SHEETS.HOUSE);
  R(`saveHousePlanInputs(250000, 0.2, 0.06, 0.25, 150)`);
  let bad2 = '';
  try { R(`saveHousePlanInputs(250000, 10, 0.06, 0.2, 0)`); } catch (e) { bad2 = String(e.message || e); }
  if (hsh.getRange(row('PRICE'), 2).getValue() === 250000 && hsh.getRange(row('DOWN'), 2).getValue() === 0.2 && hsh.getRange(row('RATE'), 2).getValue() === 0.06 && hsh.getRange(row('WIGGLE'), 2).getValue() === 0.25 && hsh.getRange(row('CAREXTRA'), 2).getValue() === 150 && /out of range/.test(bad2)) ok('Save these to the tracker writes the price, down payment, rate, wiggle room and car extra to the House Plan tab, and refuses a down payment typed as 10 instead of 10%'); else bad('saveHousePlanInputs: ' + bad2);
  hsh.getRange(row('PRICE'), 2).setValue(''); hsh.getRange(row('DOWN'), 2).setValue(0.1); hsh.getRange(row('RATE'), 2).setValue(0.065); hsh.getRange(row('WIGGLE'), 2).setValue(0.2); hsh.getRange(row('CAREXTRA'), 2).setValue(0); // test-only: back to the defaults
})();

/* 11f. AI snapshot: groceries, needs / wants, and the same month last year (fictional figures) */
{
  const snapYear = (txs) => R(`buildSnapshotText_({ asOf: new Date(2027, 11, 10), tz: 'UTC', persons: ['Ben'], samplePresent: false, income: [], tx: ${txs}, accounts: [], debts: [], qdr: [], funds: [], budgets: [], plans: [], recurring: [], credit: [], nw: [], staging: [], reviews: [] })`);
  const T = (y, m, d, amt, cat, sub, nw) => `{ date: new Date(${y}, ${m}, ${d}), amount: ${amt}, type: 'Expense', category: '${cat}', subcategory: '${sub}', needWant: '${nw}', spendingType: 'Flexible' }`;
  const both = snapYear('[' + [T(2026, 10, 5, 400, 'Food', 'Groceries', 'Need'), T(2026, 10, 9, 50, 'Food', 'Dining Out', 'Want'), T(2027, 10, 4, 450, 'Food', 'Groceries', 'Need'), T(2027, 10, 6, 30, 'Food', 'Alcohol', 'Want'), T(2027, 10, 8, 70, 'Food', 'Dining Out', 'Want')].join(',') + ']');
  const only = snapYear('[' + [T(2027, 10, 4, 450, 'Food', 'Groceries', 'Need')].join(',') + ']');
  if (/## Same month last year: November 2026/.test(both) && /- Groceries: \$480\.00 \(of which alcohol \$30\.00\) against \$400\.00 \(of which alcohol \$0\.00\)\. Dollar changes include price rises\./.test(both) && /from 0 paycheck\(s\), against \$0\.00 in November 2026 from 0 paycheck\(s\)/.test(both) && /on record start 2026-11-05, partway through November 2026, so this comparison is incomplete/.test(both) && /\| Food \| \$550\.00 \| \$450\.00 \| \$100\.00 \|/.test(both)
    && /- Groceries \(Food → Groceries \+ Alcohol\): \$480\.00 \(of which alcohol \$30\.00\)\./.test(both) && /- By Need\/Want: needs \$450\.00 · wants \$100\.00 · not marked \$0\.00/.test(both)
    && /No spending is on record for November 2026, so there is no year-over-year comparison yet \(records start 2027-11-04; the first one is December 2028\)/.test(only)) ok('the AI snapshot gives each month\'s groceries and needs / wants, and compares the review month with the same month a year earlier once it is on record (until then it says when that starts)'); else bad('snapshot year-over-year: ' + both.slice(both.indexOf('## Same month'), both.indexOf('## Same month') + 400) + ' || ' + only.slice(only.indexOf('## Same month'), only.indexOf('## Same month') + 300));
}

/* 11g. AI snapshot: the household makeup (App Setup) and groceries over the typical months (fictional figures) */
{
  const T = (y, m, d, amt, sub) => `{ date: new Date(${y}, ${m}, ${d}), amount: ${amt}, type: 'Expense', category: 'Food', subcategory: '${sub}', needWant: 'Need', spendingType: 'Flexible' }`;
  const sv = R(`buildSnapshotText_({ asOf: new Date(2027, 11, 10), tz: 'UTC', persons: ['Ben'], household: 'Two adults aged 19–50; a child born March 2024', samplePresent: false, income: [], tx: [${[T(2027, 8, 2, 300, 'Groceries'), T(2027, 9, 2, 400, 'Groceries'), T(2027, 9, 9, 30, 'Alcohol'), T(2027, 10, 2, 500, 'Groceries')].join(',')}], accounts: [], debts: [], qdr: [], funds: [], budgets: [], plans: [], recurring: [], credit: [], nw: [], staging: [], reviews: [] })`);
  const none = R(`buildSnapshotText_({ asOf: new Date(2027, 11, 10), tz: 'UTC', persons: ['Ben'], samplePresent: false, income: [], tx: [], accounts: [], debts: [], qdr: [], funds: [], budgets: [], plans: [], recurring: [], credit: [], nw: [], staging: [], reviews: [] })`);
  if (/Household makeup \(for national comparisons; from App Setup\): Two adults aged 19–50; a child born March 2024/.test(sv) && /## Groceries, typical month\n- Average over the last 3 full month\(s\) with spending \(September 2027, October 2027, November 2027\): \$410\.00 a month \(of which alcohol \$10\.00\)\./.test(sv) && !/Household makeup/.test(none) && !/## Groceries, typical month/.test(none)) ok('the AI snapshot carries the household makeup from App Setup and the average groceries over the typical months (with the alcohol in them), and leaves both out when there is nothing to show'); else bad('snapshot household / grocery average: ' + sv.slice(0, 400) + ' ... ' + sv.slice(sv.indexOf('## Groceries, typical'), sv.indexOf('## Groceries, typical') + 200));
  const nr = g.__ss.getRangeByName('SETTING_HOUSEHOLD');
  nr.setValue('TEST household');
  R(`upgradeWorkbook()`);
  if (g.__ss.getRangeByName('SETTING_HOUSEHOLD') && g.__ss.getRangeByName('SETTING_HOUSEHOLD').getValue() === 'TEST household') ok('the household line is a setting on App Setup and Upgrade workbook keeps it'); else bad('SETTING_HOUSEHOLD after upgrade');
  g.__ss.getRangeByName('SETTING_HOUSEHOLD').setValue(''); // test-only: back to blank
}

/* 11b. formula comparison ignores Google's quote normalization */
if (R(`sameFormula_("=SUMIFS(Income!$G$5:$G,Income!$C$5:$C,$B$3)", "=SUMIFS('Income'!$G$5:$G,'Income'!$C$5:$C,$B$3)")`) === true && R(`sameFormula_("=SUMIFS('Import Staging'!$Q$5:$Q,1)", "=SUMIFS('Import Staging'!$Q$5:$Q,1)")`) === true && R(`sameFormula_("=A1+1", "=A1+2")`) === false) ok('upgrade treats Income!A1 and \'Income\'!A1 as the same formula, keeps multi-word quotes, still detects real changes'); else bad('sameFormula_ comparison wrong');

/* 12. financial snapshot for AI */
const snap = R(`getSnapshotText()`);
const must = ['# Household Finance Snapshot', '## Income (paychecks)', '## Monthly cash flow', '## Spending by category', '## Savings & reserves', '## Debts', 'Student loans:', '## Accounts and net worth', 'tracked net worth', '## Recurring obligations', '## Credit scores', '## Data quality notes', 'SAMPLE data'];
const missing = must.filter(m => snap.indexOf(m) < 0);
if (!missing.length) ok('snapshot has every section, separates student loans, and warns about sample data'); else bad('snapshot missing: ' + missing.join(', '));
// the last full month's cash-flow row, worked out here from the raw tables (the sample data moves with today's date)
const cfExpect = R(`(function () {
  var t = new Date(), m0 = new Date(t.getFullYear(), t.getMonth() - 1, 1), m1 = new Date(t.getFullYear(), t.getMonth(), 1);
  var inM = function (d) { return d instanceof Date && d >= m0 && d < m1; };
  var take = readTable_(tdef_('INCOME')).filter(function (r) { return inM(r.payDate); }).reduce(function (s, r) { return s + incomeTakeHome_(r); }, 0);
  var tx = readTable_(tdef_('TX')).filter(function (r) { return r.isDeleted !== true && inM(r.date); });
  var sumT = function (ty) { return tx.filter(function (r) { return r.type === ty; }).reduce(function (s, r) { return s + Number(r.amount || 0); }, 0); };
  var money = function (v) { return '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var name = Utilities.formatDate(m0, Session.getScriptTimeZone(), 'MMMM yyyy');
  return { label: '| ' + name + ' | ' + money(take) + ' | ', tail: ' | ' + money(sumT('Savings')) + ' | ' + money(sumT('Debt Payment')) + ' |' };
})()`);
const cfLine = (snap.split('\n').filter(l => l.indexOf(cfExpect.label) === 0)[0]) || '';
if (snap.indexOf('Sample Student Loan') >= 0 && snap.indexOf('Student loans: $23,905.00') >= 0 && cfLine && cfLine.indexOf(cfExpect.tail) > 0 && /- Saved from pay before take-home \(payroll\): retirement \$[\d,.]+ \(the pension contribution included\) · HSA deposits from pay \$[\d,.]+\. Medical bills paid from the HSA this month: \$[\d,.]+/.test(snap) && /- Regular savings a month \(from each job's last regular pay stub[^)]*\): retirement from pay \$[\d,.]+/.test(snap) && snap.indexOf('Emergency Fund') >= 0 && snap.indexOf('742') >= 0) ok('snapshot numbers come from the raw tables (the last full month\'s take-home, savings and debt payments match the raw tables; the month in review lists the savings taken from pay, student loans $23,905.00 = latest review + two live servicer balances, funds, credit scores)'); else bad('snapshot content check failed: ' + JSON.stringify([cfExpect, cfLine]));
if (!/access-|PLAID_|pa1|item-1/.test(snap)) ok('snapshot contains no tokens, external IDs or item IDs'); else bad('snapshot leaked an identifier');
const liveSnap = R(`buildSnapshotText_({ asOf:new Date(), tz:'UTC', persons:['Ben'], samplePresent:false, income:[], tx:[], accounts:[{ id:'ACC-9', name:'Card', accountType:'Credit Card', includeNW:'Yes', currentBalance:1234.5, lastUpdated:new Date() }], debts:[{ id:'DEBT-9', name:'Card debt', debtType:'Credit Card', linkedAccount:'ACC-9', originalBalance:5000, apr:0.2, group:'Household' }], qdr:[], funds:[], budgets:[], plans:[], recurring:[], credit:[], nw:[], staging:[], reviews:[] })`);
if (liveSnap.indexOf('$1,234.50') >= 0 && liveSnap.indexOf('$5,000.00 |') < 0) ok('snapshot uses the linked account\'s live balance for a debt instead of the original balance'); else bad('snapshot live-balance fallback failed');
const pausedSnap = R(`buildSnapshotText_({ asOf:new Date(), tz:'UTC', persons:['Ben'], samplePresent:false, income:[], tx:[], accounts:[], debts:[{ id:'DEBT-9', name:'Paused loan', debtType:'Student Loan', originalBalance:12000, apr:0.06, group:'Student Loans', interestPaused:true }, { id:'DEBT-8', name:'Expired pause', debtType:'Student Loan', originalBalance:12000, apr:0.06, group:'Student Loans', interestPaused:true, pausedUntil:new Date(2020,0,1) }], qdr:[], funds:[], budgets:[], plans:[], recurring:[], credit:[], nw:[], staging:[], reviews:[] })`);
if (/Paused loan[^\n]*6\.0% \(interest paused\)[^\n]*\$0\.00/.test(pausedSnap) && /Expired pause[^\n]*\$60\.00/.test(pausedSnap) && /\$60\.00 per month/.test(pausedSnap) && /1 debt\(s\) with interest paused/.test(pausedSnap)) ok('snapshot counts a paused debt\'s interest as 0 and resumes it once Paused Until has passed'); else bad('paused snapshot: ' + pausedSnap.split('\n').filter(l => /Paused loan|Expired pause|per month/.test(l)).join(' | '));
const debtsSh = g.__ss.getSheetByName(SHEETS.DEBTS), dDef = TABLES.DEBTS;
const aprCol = dDef.columns.findIndex(c => c.key === 'apr') + 1, pausedCol = dDef.columns.findIndex(c => c.key === 'interestPaused') + 1, untilCol = dDef.columns.findIndex(c => c.key === 'pausedUntil') + 1;
debtsSh.getRange(dDef.firstRow, pausedCol).setValue(true);
R(`onEdit({ range: ss_().getSheetByName('${SHEETS.DEBTS}').getRange(${dDef.firstRow}, ${pausedCol}), value: 'TRUE' })`);
const fmtPaused = debtsSh.getRange(dDef.firstRow, aprCol).getNumberFormat();
R(`ss_().getSheetByName('${SHEETS.DEBTS}').getRange(${dDef.firstRow}, ${untilCol}).setValue(new Date(2020, 0, 1))`);
R(`onEdit({ range: ss_().getSheetByName('${SHEETS.DEBTS}').getRange(${dDef.firstRow}, ${untilCol}), value: '2020-01-01' })`);
const fmtExpired = debtsSh.getRange(dDef.firstRow, aprCol).getNumberFormat();
debtsSh.getRange(dDef.firstRow, untilCol).setValue(''); debtsSh.getRange(dDef.firstRow, pausedCol).setValue(false);
R(`onEdit({ range: ss_().getSheetByName('${SHEETS.DEBTS}').getRange(${dDef.firstRow}, ${pausedCol}), value: 'FALSE' })`);
const fmtOff = debtsSh.getRange(dDef.firstRow, aprCol).getNumberFormat();
if (/^"Paused · "/.test(fmtPaused) && !/Paused/.test(fmtExpired) && !/Paused/.test(fmtOff) && R(`refreshDebtPauseFormats_()`) > 0) ok('ticking Interest Paused? shows "Paused · " before the rate; an expired Paused Until or unticking removes it'); else bad('pause label: ' + JSON.stringify([fmtPaused, fmtExpired, fmtOff]));
const emi = debtsSh.getRange(dDef.firstRow, dDef.columns.findIndex(c => c.key === 'estMonthlyInterest') + 1).getFormula();
if (/interestPaused|\$AA\d+=TRUE|=TRUE/.test(emi) && /TODAY\(\)/.test(emi) && debtsSh.getRange(dDef.headerRow, dDef.columns.findIndex(c => c.key === 'interestPaused') + 1).getValue() === 'Interest Paused?') ok('Debts has Interest Paused? and Paused Until; the estimated interest formulas honour them'); else bad('pause formula: ' + emi);
if (R(`buildSnapshotText_({ asOf:new Date(), tz:'UTC', persons:['Ben','Valerie'], samplePresent:false, income:[], tx:[], accounts:[], debts:[], qdr:[], funds:[], budgets:[], plans:[], recurring:[], credit:[], nw:[], staging:[], reviews:[] })`).indexOf('# Household Finance Snapshot') === 0) ok('snapshot builder copes with an empty workbook'); else bad('snapshot on empty data failed');
const pensionSnap = R(`buildSnapshotText_({ asOf:new Date(), tz:'UTC', persons:['Ben'], samplePresent:false, income:[], tx:[], accounts:[{ id:'ACC-1', name:'Sample Pension', institution:'Sample Retirement System', accountType:'Pension', owner:'Ben', includeNW:'Yes', currentBalance:'', lastUpdated:new Date(), notes:'Projected $1,000/month at 60 · 12 years of service' }, { id:'ACC-2', name:'Cash', accountType:'Checking', includeNW:'Yes', currentBalance:500 }], debts:[], qdr:[], funds:[], budgets:[], plans:[], recurring:[], credit:[], nw:[], staging:[], reviews:[] })`);
if (/### Pensions/.test(pensionSnap) && /Sample Pension \(Sample Retirement System\) · Ben: Projected \$1,000\/month/.test(pensionSnap) && /tracked net worth \$500\.00/.test(pensionSnap) && !/\| Sample Pension \|/.test(pensionSnap)) ok('snapshot lists a pension as future income from its Notes and keeps it out of net worth'); else bad('pension snapshot: ' + pensionSnap.split('\n').filter(l => /Pension|net worth/.test(l)).join(' | '));

/* 12b. snapshot: funds, tables, estimated paychecks, groceries, typical-month divisor (fictional rows) */
(function () {
  // rows under the Savings & Reserves table (the "About your accounts" section) are not funds
  const fsh = g.__ss.getSheetByName(SHEETS.FUNDS);
  const guideTitle = String(fsh.getRange(TABLES.FUNDS.lastRow + 3, 1).getValue());
  const fundIds = R(`readTable_(TABLES.FUNDS).map(function(f){ return f.id; })`);
  if (/About your accounts/.test(guideTitle) && fundIds.length > 0 && fundIds.every(id => /^FUND-/.test(id)) && snap.indexOf('About your accounts') < 0 && snap.indexOf('NaN') < 0) ok('readTable_ reads only FUND- rows from Savings & Reserves (the reading section below the table is not a fund), and the snapshot shows no stray rows');
  else bad('fund rows: ' + JSON.stringify([guideTitle.slice(0, 40), fundIds]));
  // every markdown table in the snapshot has as many cells in each row as in its header and delimiter row
  const tableBlocks = []; let cur = null;
  snap.split('\n').forEach(l => { if (l.charAt(0) === '|') { if (!cur) tableBlocks.push(cur = []); cur.push(l.split('|').length); } else cur = null; });
  const badBlocks = tableBlocks.filter(b => b.some(n => n !== b[0]));
  if (tableBlocks.length >= 8 && !badBlocks.length && /\| Debt \| Type \|[^\n]*\n\|(---[:]?\|){14}\n/.test(snap)) ok('every snapshot table lines up (header, delimiter and rows have the same number of columns; Debts has 14)');
  else bad('snapshot tables misaligned: ' + JSON.stringify(badBlocks));
  const base = `asOf:new Date(), tz:'UTC', persons:['Ben','Valerie'], samplePresent:false, debts:[], qdr:[], budgets:[], plans:[], recurring:[], credit:[], nw:[], staging:[], reviews:[]`;
  const day = (mOff, dd) => `new Date(new Date().getFullYear(), new Date().getMonth() + (${mOff}), ${dd})`;
  // a fund backed by an account shows that account's balance; any other fund counts savings and transfers in, expenses and debt payments out
  const fs = R(`buildSnapshotText_({ ${base}, income:[], expected:[],
    accounts:[{ id:'ACC-5', name:'Sample Roth ····4321', accountType:'Retirement', includeNW:'Yes', currentBalance:2500 }],
    funds:[{ id:'FUND-001', name:'Sample Roth fund', fundType:'Retirement', backingAccount:'ACC-5', starting:'' }, { id:'FUND-002', name:'Sample Trip', fundType:'Sinking Fund', starting:100, target:1000 }],
    tx:[{ id:'TX-1', date:${day(-1, 3)}, type:'Savings', amount:50, fundId:'FUND-002' }, { id:'TX-2', date:${day(-1, 4)}, type:'Transfer', amount:25, fundId:'FUND-002' },
        { id:'TX-3', date:${day(-1, 5)}, type:'Debt Payment', amount:10, fundId:'FUND-002' }, { id:'TX-4', date:${day(-1, 6)}, type:'Expense', amount:20, fundId:'FUND-002', category:'Travel', subcategory:'Lodging', spendingType:'Planned Irregular' },
        { id:'TX-5', date:${day(-1, 7)}, type:'Refund', amount:5, fundId:'FUND-002', category:'Travel', subcategory:'Lodging', spendingType:'Planned Irregular' }, { id:'TX-6', date:${day(-1, 8)}, type:'Savings', amount:999, fundId:'FUND-002', isDeleted:true }] })`);
  const fc = R(`fundCurrent_({ id:'FUND-002', starting:100 }, [{ fundId:'FUND-002', type:'Savings', amount:50 }, { fundId:'FUND-002', type:'Transfer', amount:25 }, { fundId:'FUND-002', type:'Debt Payment', amount:10 }, { fundId:'FUND-002', type:'Expense', amount:20 }, { fundId:'FUND-002', type:'Refund', amount:5 }, { fundId:'FUND-002', type:'Savings', amount:999, isDeleted:true }], {}).current`);
  if (/\| Sample Roth fund \| Retirement \| balance of Sample Roth \|[^\n]*\$2,500\.00/.test(fs) && /\| Sample Trip \|[^\n]*\| \$150\.00 \| 15\.0%/.test(fs) && fc === 150 && fs.indexOf('4321') < 0) ok('snapshot funds: a backed fund shows its account balance ($2,500), another fund is 100 + 50 + 25 − (10 + 20 − 5) = $150 (shared fundCurrent_), and the account\'s last four digits are left out');
  else bad('snapshot funds: ' + fs.split('\n').filter(l => /Sample R|Sample Trip/.test(l)).join(' | ') + ' fc=' + fc);
  // a fund whose account has no balance yet says so (no $0, no status); a debt balance from a linked account without a date says where it came from
  const ns = R(`buildSnapshotText_({ ${base}, income:[], expected:[], tx:[],
    accounts:[{ id:'ACC-6', name:'Sample HSA', accountType:'HSA', includeNW:'Yes', currentBalance:'' }, { id:'ACC-7', name:'Sample Card', accountType:'Credit Card', includeNW:'Yes', currentBalance:400, lastUpdated:'' }],
    funds:[{ id:'FUND-001', name:'Sample HSA fund', fundType:'Other', backingAccount:'ACC-6', target:500 }],
    debts:[{ id:'DEBT-1', name:'Sample Card debt', debtType:'Credit Card', linkedAccount:'ACC-7', originalBalance:900, apr:0.2, group:'Household' }] })`);
  if (/\| Sample HSA fund \| Other \| balance of Sample HSA \| \$500\.00 \| not entered \| — \| — \| — \| — \|  \|/.test(ns) && /\| Sample Card debt \|[^\n]*\| \$400\.00 \| linked account \|/.test(ns) && /not additional money/.test(ns) && !/Total held in funds/.test(ns)) ok('snapshot: a backed fund without a balance reads "not entered" with no status, a linked balance without a date says "linked account", and funds are not totalled on top of the accounts');
  else bad('fund/debt labels: ' + ns.split('\n').filter(l => /Sample HSA fund|Sample Card debt|funds are|Funds are/.test(l)).join(' | '));
  // paychecks from a bank deposit are flagged and kept out of the pay-stub columns
  const es = R(`buildSnapshotText_({ ${base}, tx:[], accounts:[], funds:[], expected:[],
    income:[{ id:'INC-1', payDate:${day(-1, 5)}, person:'Ben', employer:'Sample Employer', incomeType:'Salary', gross:2000, fedTax:200, stateTax:80, ssMed:150, health:50, retirement:100, otherDed:0, notes:'SAMPLE' },
            { id:'INC-2', payDate:${day(-1, 19)}, person:'Ben', employer:'Sample Employer', incomeType:'Salary', gross:1500, fedTax:0, stateTax:0, ssMed:0, health:0, retirement:0, otherDed:0, notes:'SAMPLE From bank deposit TX-9 (no pay stub). Recorded at the deposit amount; no deductions are known.' }] })`);
  if (/\| 2 \(1 from deposit\) \| \$2,920\.00 \|[^\n]*\| \$2,000\.00 \| \$100\.00 \| \$50\.00 \|/.test(es) && /1 paycheck\(s\) above came from a bank deposit/.test(es) && /take-home is 71\.0% of gross/.test(es) && /Sample Employer · Salary \(2 paychecks, 1 from deposit\)/.test(es)) ok('snapshot flags paychecks counted from a bank deposit and keeps their estimated gross and deductions out of the pay-stub figures');
  else bad('estimated paychecks: ' + es.split('\n').filter(l => /deposit|Paychecks|of gross|\| [A-Z][a-z]+ 20/.test(l)).join(' | '));
  // groceries: monthly totals by store and the top items, without receipt numbers, trip IDs, locations or bank descriptions
  const gs = R(`buildSnapshotText_({ ${base}, income:[], accounts:[], funds:[], expected:[],
    tx:[{ id:'TX-1', date:${day(0, 1)}, description:'COSTCO WHSE #0123 SAMPLETOWN', type:'Expense', amount:12.49, category:'Food', subcategory:'Groceries', spendingType:'Flexible' },
        { id:'TX-2', date:${day(0, 1)}, description:'SAMPLE MARKET 55 ELM ST', type:'Expense', amount:8, category:'Food', subcategory:'Alcohol', spendingType:'Flexible' }],
    groc:[{ id:'GI-1', tripId:'SAMPLE-TRIP-1', date:${day(0, 1)}, store:'Costco', location:'Sampletown', itemNo:'111', receiptName:'SMPL BERRY', qty:1, unitPrice:6.99, amount:6.99, discount:0, net:6.99, receiptNo:'SAMPLE-RCPT-778899' },
          { id:'GI-2', tripId:'SAMPLE-TRIP-1', date:${day(0, 1)}, store:'Costco', location:'Sampletown', itemNo:'222', receiptName:'SMPL BREAD', qty:1, unitPrice:5.5, amount:5.5, discount:0, net:5.5, receiptNo:'SAMPLE-RCPT-778899' },
          { id:'GI-3', tripId:'SAMPLE-TRIP-0', date:${day(0, 1)}, store:'Costco', location:'Sampletown', itemNo:'111', receiptName:'SMPL BERRY', qty:1, unitPrice:6.99, amount:6.99, discount:0, net:6.99, receiptNo:'SAMPLE-RCPT-000001', isDeleted:true }],
    grocNames:[{ id:'GN-1', store:'Costco', itemNo:'111', receiptName:'SMPL BERRY', item:'Sample Blueberries', category:'Food', subcategory:'Groceries' }] })`);
  if (/## Groceries/.test(gs) && /\| [A-Z][a-z]+ \d{4} \(to date\) \| \$20\.49 \| \$12\.49 \| \$8\.00 \| \$8\.00 \|/.test(gs) && /\| Sample Blueberries \| Groceries \| 1 \| \$6\.99 \|/.test(gs) && /\| SMPL BREAD \|/.test(gs) && /Costco food from receipts[^\n]*\$12\.49/.test(gs)
      && !/RCPT|TRIP|Sampletown|SAMPLETOWN|#0123|ELM ST|SAMPLE MARKET/.test(gs)) ok('snapshot groceries: monthly totals (alcohol counted with groceries, Costco apart), Costco food from receipts and the top items by readable name; deleted copies, receipt numbers, trip IDs, locations and bank descriptions left out');
  else bad('groceries section: ' + gs.slice(gs.indexOf('## Groceries'), gs.indexOf('## Utilities')));
  // one item whatever its capitals (1.38.1): "SMPL KALE" and "Smpl Kale " are one line, named as the one that is not all capitals
  const gc = R(`buildSnapshotText_({ ${base}, income:[], accounts:[], funds:[], expected:[], tx:[], grocNames:[],
    groc:[{ id:'GI-1', tripId:'SAMPLE-TRIP-1', date:${day(0, 1)}, store:'Costco', receiptName:'SMPL KALE', qty:1, unitPrice:3, amount:3, discount:0, net:3 },
          { id:'GI-2', tripId:'SAMPLE-TRIP-2', date:${day(0, 2)}, store:'Meijer', receiptName:'Smpl Kale ', qty:1, unitPrice:4, amount:4, discount:0, net:4 }] })`);
  if (/\| Smpl Kale \| [^|]*\| 2 \| \$7\.00 \|/.test(gc) && !/\| SMPL KALE \|/.test(gc)) ok('snapshot top items: one line per item whatever its capitals or a trailing space, named as the spelling that is not all capitals');
  else bad('item spellings: ' + gc.split('\n').filter(l => /Kale/i.test(l)).join(' | '));
  // the Groceries tab groups the same way: by lower-case name, and the Item column is trimmed
  const gTab = g.__ss.getSheetByName(SHEETS.GROCERY);
  const gItem = gTab.getRange('A' + R('GROC.ITEM_FIRST')).getFormula(), gTop = gTab.getRange('A' + R('GROC.TOP_FIRST')).getFormula();
  const itemCol = TABLES.GROC.columns.find(c => c.key === 'item').f;
  if (/UNIQUE\(FILTER\(LOWER\(/.test(gItem) && /UNIQUE\(FILTER\(LOWER\(/.test(gTop) && /SORT\(\{nm,/.test(gItem) && /SORT\(\{nm,/.test(gTop) && /^=IF\(\[@id\]="","",TRIM\(/.test(itemCol)) ok('Groceries tab: What you bought and What you buy most show one row per item whatever its capitals; item names are trimmed');
  else bad('grocery item grouping: ' + JSON.stringify([gItem.slice(0, 200), itemCol]));
  // the typical month divides by the months that have spending, and a month with paychecks but no transactions says so
  const ds = R(`buildSnapshotText_({ ${base}, accounts:[], funds:[], expected:[],
    income:[{ id:'INC-1', payDate:${day(-2, 5)}, person:'Ben', employer:'Sample Employer', incomeType:'Salary', gross:1000, fedTax:0, stateTax:0, ssMed:0, health:0, retirement:0, otherDed:0, notes:'SAMPLE' }],
    tx:[{ id:'TX-1', date:${day(-1, 10)}, type:'Expense', amount:300, category:'Housing', subcategory:'Mortgage or Rent', spendingType:'Fixed' }] })`);
  if (/the average of the 1 month\(s\) among the last 3 full months/.test(ds) && /\| Housing \| \$0\.00 \| \$300\.00 \| \$300\.00 \| 100\.0% \|/.test(ds) && /\| \$1,000\.00 \| no transactions recorded \|/.test(ds) && /Fixed \$300\.00/.test(ds)) ok('snapshot typical month divides by the months that have spending ($300, not $100) and marks a month with paychecks but no transactions');
  else bad('typical-month divisor: ' + ds.split('\n').filter(l => /Housing|average of|no transactions|Fixed \$/.test(l)).join(' | '));
  // the month in review: last full month in detail, then this month so far (1.41.0)
  const mr = R(`buildSnapshotText_({ ${base}, accounts:[], funds:[], expected:[],
    plans:[{ month:${day(-1, 1)}, target:500, autoTarget:900 }],
    income:[{ id:'INC-1', payDate:${day(-1, 5)}, person:'Ben', employer:'Sample Employer', incomeType:'Salary', gross:3000, fedTax:0, stateTax:0, ssMed:0, health:0, retirement:0, otherDed:0, notes:'SAMPLE' }],
    tx:[{ id:'TX-1', date:${day(-1, 3)}, type:'Expense', amount:1200, category:'Housing', subcategory:'Mortgage or Rent', spendingType:'Fixed' },
        { id:'TX-2', date:${day(-1, 9)}, type:'Expense', amount:400, category:'Food', subcategory:'Groceries', spendingType:'Flexible' },
        { id:'TX-3', date:${day(-1, 12)}, type:'Refund', amount:50, category:'Food', subcategory:'Groceries', spendingType:'Flexible' },
        { id:'TX-4', date:${day(-1, 15)}, type:'Savings', amount:200 }, { id:'TX-5', date:${day(-1, 16)}, type:'Debt Payment', amount:300 },
        { id:'TX-6', date:${day(-1, 18)}, type:'Expense', amount:25, category:'Miscellaneous', subcategory:'Late Fees', spendingType:'Unexpected' },
        { id:'TX-7', date:${day(-1, 20)}, type:'Expense', amount:999, category:'Food', subcategory:'Groceries', spendingType:'Flexible', isDeleted:true },
        { id:'TX-8', date:${day(-2, 9)}, type:'Expense', amount:300, category:'Food', subcategory:'Groceries', spendingType:'Flexible' }] })`);
  const mrSec = mr.slice(mr.indexOf('## Month in review'), mr.indexOf('## This month so far'));
  if (/^## Month in review: [A-Z][a-z]+ \d{4} \(the last full month\)/.test(mrSec) && /Came in \(take-home\): \$3,000\.00 \(Ben \$3,000\.00 · Valerie \$0\.00\), from 1 paycheck/.test(mrSec) && /- Spent: \$1,575\.00 \([A-Z][a-z]+ \d{4}: \$300\.00\)\./.test(mrSec)
    && /Saved \(cash moved to savings\): \$200\.00\. Debt payments: \$300\.00\./.test(mrSec) && /Left over: \$925\.00/.test(mrSec) && /Fixed \$1,200\.00 · Flexible \$350\.00 · Planned Irregular \$0\.00 · Unexpected \$25\.00 · no type set \$0\.00/.test(mrSec)
    && /Flexible target \$500\.00 \(set by hand\); flexible spent \$350\.00; \$150\.00 under\./.test(mrSec) && /Bank, card and late fees: \$25\.00/.test(mrSec) && /\| Food \| \$350\.00 \| \$300\.00 \| \$50\.00 \|/.test(mrSec) && /\| \*\*Total\*\* \| \$1,575\.00 \| \$300\.00 \| \$1,275\.00 \|/.test(mrSec)
    && /Largest purchases that were not fixed bills: \d\d-09 Food \/ Groceries \$400\.00; \d\d-18 Miscellaneous \/ Late Fees \$25\.00\. \(A purchase split/.test(mrSec) && !/999/.test(mrSec)
    && /## This month so far: [A-Z][a-z]+ \d{4}\nNothing is recorded for/.test(mr) && mr.indexOf('## Month in review') < mr.indexOf('## Typical month')) ok('snapshot month in review: the last full month in detail (came in by person, spent against the month before, saved, debt payments, left over, by spending type, the flexible target, fees, categories with the change, largest purchases by category), then this month so far; deleted rows left out');
  else bad('month in review: ' + mrSec);
  // paychecks but no bank records: spending is unknown, not zero, and the reviewer is pointed at the month so far; a month in progress gets no Change column
  const mr2 = R(`buildSnapshotText_({ ${base}, accounts:[], funds:[], expected:[],
    income:[{ id:'INC-1', payDate:${day(-1, 5)}, person:'Ben', employer:'Sample Employer', incomeType:'Salary', gross:3000, fedTax:0, stateTax:0, ssMed:0, health:0, retirement:0, otherDed:0, notes:'SAMPLE' }],
    tx:[{ id:'TX-1', date:${day(0, 1)}, type:'Expense', amount:80, category:'Food', subcategory:'Groceries', spendingType:'Flexible' }] })`);
  const mr2a = mr2.slice(mr2.indexOf('## Month in review'), mr2.indexOf('## This month so far')), mr2b = mr2.slice(mr2.indexOf('## This month so far'), mr2.indexOf('## Typical month'));
  if (/Came in \(take-home\): \$3,000\.00/.test(mr2a) && /spending and what was left over are unknown/.test(mr2a) && !/Left over:/.test(mr2a) && !/- Spent:/.test(mr2a) && /review this month so far instead/.test(mr2a)
    && /- Spent: \$80\.00/.test(mr2b) && /\(to date\) \|/.test(mr2b) && !/Change/.test(mr2b)) ok('snapshot month in review: a month with paychecks but no bank records says spending is unknown and points to the month so far; the month in progress is shown without a Change column');
  else bad('month in review (income only): ' + mr2a + mr2b);
})();

// Goals & Progress (1.40.0)
(function () {
  const gp = (g, d, f) => R(`goalProgress_(${JSON.stringify(g)}, ${JSON.stringify(d)}, ${JSON.stringify(f)})`);
  const debt = gp({ goal: 'Card', kind: 'Pay off debt', debtId: 'DEBT-1', start: 2000 }, 500, null);
  const debtNoStart = gp({ goal: 'Card', kind: 'Pay off debt', debtId: 'DEBT-1' }, 500, null);
  const debtDown = gp({ goal: 'Loan', kind: 'Pay off debt', debtId: 'DEBT-1', start: 9000, target: 5000 }, 6000, null);
  const save = gp({ goal: 'Fund', kind: 'Save up', fundId: 'FUND-1', target: 18000 }, null, 12000);
  const saveStart = gp({ goal: 'Fund', kind: 'Save up', fundId: 'FUND-1', target: 18000, start: 10000 }, null, 12000);
  const over = gp({ goal: 'Fund', kind: 'Save up', fundId: 'FUND-1', target: 1000 }, null, 1500);
  const unlinked = gp({ goal: 'House', kind: 'Save up', target: 40000 }, null, null);
  const noKind = gp({ goal: 'Card', debtId: 'DEBT-1', start: 2000 }, 500, null);
  const gdb = (d) => R(`goalDebtBalance_(${d})`);
  const tfPart = R(`typicalFlexible_([{ date: new Date(2026, 9, 20), amount: 400, type: 'Expense', spendingType: 'Flexible' }, { date: new Date(2026, 10, 5), amount: 90, type: 'Expense', spendingType: 'Flexible' }], new Date(2026, 10, 12), [], new Date(2026, 10, 1))`);
  if (!(noKind.current === 500 && noKind.left === '' && noKind.progress === '' && gdb(`{ latestBalance: '' }`) === null && gdb(`{ latestBalance: 0, balanceAsOf: 'No review yet' }`) === null && gdb(`{ latestBalance: 0, balanceAsOf: new Date(2026, 10, 1) }`) === 0 && gdb(`{ latestBalance: 3150.35, balanceAsOf: 'No review yet' }`) === 3150.35
    && tfPart.months === 0 && tfPart.provisional === true && near(tfPart.average, 90))) bad('goal blanks / part-month flexible: ' + JSON.stringify([noKind, tfPart]));
  else ok('a goal with no Kind shows no progress; a debt with no balance entered yet reads blank, not paid off; the flexible average leaves out a month the records began partway through');
  if (debt.left === 500 && near(debt.progress, 0.75) && debtNoStart.left === 500 && debtNoStart.progress === '' && debtDown.left === 1000 && near(debtDown.progress, 0.75)
    && save.left === 6000 && near(save.progress, 2 / 3) && near(saveStart.progress, 0.25) && over.left === 0 && over.progress === 1 && unlinked.current === '' && unlinked.progress === '')
    ok('goal progress: a debt from its starting balance down to the target (no starting balance, no percentage), a fund up to its target (from the starting amount when given), never past 100%, blank with no debt or fund named');
  else bad('goalProgress_: ' + JSON.stringify([debt, debtNoStart, debtDown, save, saveStart, over, unlinked]));
  const gSh = g.__ss.getSheetByName(SHEETS.GOALPLAN), gd = TABLES.GOALPLAN;
  const gf = (k) => gSh.getRange(gd.firstRow, gd.columns.findIndex(c => c.key === k) + 1).getFormula();
  if (gSh && gSh.getRange('A4').getValue() === 'Goal' && /'Debts'!\$J\$8:\$J/.test(gf('current')) && /'Savings & Reserves'!/.test(gf('current')) && /"Pay off debt"/.test(gf('left')) && /MIN\(1,MAX\(0/.test(gf('progress')) && /SPARKLINE/.test(gf('bar')) && /DATEDIF\(TODAY\(\)/.test(gf('monthly'))
    && g.__ss.namedRanges.has('LIST_GOAL_KINDS') && gSh.cfRules.some(r => />=1/.test(r.formula || JSON.stringify(r)))) ok('Goals & Progress: one row per goal; Now reads the debt or the fund named, then Left to Go, % Done with a bar, and Needed per Month; a finished goal turns green');
  else bad('goals table: ' + JSON.stringify([gSh && gSh.getRange('A4').getValue(), gf('current').slice(0, 200)]));
})();

// debts with no linked account are lowered by the payments recorded on them (1.52.0, fictional numbers)
(function () {
  const pd = (base, start, debt, txs, today) => R(`debtPaydown_(${base}, ${start}, ${debt}, ${txs}, ${today || 'new Date(2026, 11, 20)'})`);
  const txs = `[
    { debtId:'DEBT-9', type:'Debt Payment', amount:100, date:new Date(2026, 11, 13) },
    { debtId:'DEBT-9', type:'Debt Payment', amount:50, date:new Date(2026, 10, 25) },
    { debtId:'DEBT-9', type:'Debt Payment', amount:75, date:new Date(2026, 11, 15), isDeleted:true },
    { debtId:'DEBT-9', type:'Expense', amount:20, date:new Date(2026, 11, 14) },
    { debtId:'DEBT-8', type:'Debt Payment', amount:300, date:new Date(2026, 11, 14) },
    { debtId:'DEBT-9', type:'Debt Payment', amount:40, date:new Date(2026, 10, 30) }]`;
  const noApr = pd(1000, 'new Date(2026, 10, 30)', `{ id:'DEBT-9', apr:0 }`, txs);
  const withApr = pd(2000, 'new Date(2026, 10, 30)', `{ id:'DEBT-9', apr:0.033 }`, txs);
  const pausedD = pd(2000, 'new Date(2026, 10, 30)', `{ id:'DEBT-9', apr:0.033, interestPaused:true, pausedUntil:new Date(2027, 0, 31) }`, txs);
  const pauseOver = pd(2000, 'new Date(2026, 10, 30)', `{ id:'DEBT-9', apr:0.033, interestPaused:true, pausedUntil:new Date(2026, 11, 1) }`, txs);
  const none = pd(500, 'new Date(2026, 11, 20)', `{ id:'DEBT-9', apr:0.05 }`, txs);
  const floor = pd(80, 'new Date(2026, 10, 30)', `{ id:'DEBT-9', apr:0 }`, txs);
  if (noApr.bal === 900 && noApr.count === 1 && noApr.asOf.getTime() === new Date(2026, 11, 13).getTime()
    && withApr.bal === 1902.35 && near(withApr.interest, 2.35, 0.01) && pausedD.bal === 1900 && pauseOver.bal === 1902.35
    && none.bal === 500 && none.count === 0 && none.asOf.getTime() === new Date(2026, 11, 20).getTime() && floor.bal === 0)
    ok('debt paydown: the balance as of its date, less only the Debt Payments after that date on that debt (deleted rows, other debts, other types and the same-day payment left out), plus simple interest at the APR up to the latest payment (none while interest is paused), never below zero');
  else bad('debtPaydown_: ' + JSON.stringify([noApr, withApr, pausedD, pauseOver, none, floor]));
  const dsh = g.__ss.getSheetByName(SHEETS.DEBTS), dd = TABLES.DEBTS;
  const df = (k) => dsh.getRange(dd.firstRow, dd.columns.findIndex(c => c.key === k) + 1).getFormula();
  if (dd.columns[dd.columns.length - 1].key === 'balanceDate' && /bdate,N\(/.test(df('latestBalance')) && /"Debt Payment"/.test(df('latestBalance')) && /ROUND\(base\+IF\(lastpay>0,base\*intrate/.test(df('latestBalance')) && /lastpay/.test(df('balanceAsOf')))
    ok('Debts: Original Balance As Of is the last column; Latest Balance subtracts the Debt Payments recorded after it, with interest, and Balance As Of follows the latest payment');
  else bad('debts paydown formulas: ' + df('latestBalance').slice(0, 300));
})();

// bank charges still waiting on Import Staging count as flexible spending (1.38.0)
(function () {
  const WAITING_LABEL_ = R('WAITING_LABEL');
  const st = `[
    { importId:'W1', date:new Date(2026, 10, 3), amount:19.12, status:'Needs Review', duplicate:false, importedTxId:'', suggestedType:'Expense' },
    { importId:'W2', date:new Date(2026, 10, 4), amount:50.88, status:'Needs Review', duplicate:false, importedTxId:'', suggestedType:'' },
    { importId:'W3', date:new Date(2026, 10, 5), amount:8, status:'Ready', duplicate:false, importedTxId:'', suggestedType:'Expense' },
    { importId:'X1', date:new Date(2026, 10, 5), amount:1, status:'Needs Review', duplicate:false, importedTxId:'', suggestedType:'Expense' },
    { importId:'X2', date:new Date(2026, 10, 5), amount:0, status:'Needs Review', duplicate:false, importedTxId:'', suggestedType:'Expense' },
    { importId:'X3', date:new Date(2026, 10, 5), amount:-34.34, status:'Needs Review', duplicate:false, importedTxId:'', suggestedType:'Refund' },
    { importId:'X4', date:new Date(2026, 10, 5), amount:40, status:'Imported', duplicate:false, importedTxId:'TX-1', suggestedType:'Expense' },
    { importId:'X5', date:new Date(2026, 10, 5), amount:40, status:'Removed', duplicate:false, importedTxId:'', suggestedType:'Expense' },
    { importId:'X6', accountId:'ACC-9', date:new Date(2026, 10, 5), amount:40, status:'Needs Review', duplicate:true, importedTxId:'', suggestedType:'Expense' },
    { importId:'X9', date:new Date(2026, 10, 6), amount:900, status:'Needs Review', importedTxId:'', suggestedType:'', bankCategory:'LOAN_PAYMENTS / LOAN_PAYMENTS_CREDIT_CARD_PAYMENT' },
    { importId:'XA', date:new Date(2026, 10, 6), amount:300, status:'Needs Review', importedTxId:'', suggestedType:'', bankCategory:'TRANSFER_OUT / TRANSFER_OUT_SAVINGS' },
    { importId:'W5', date:new Date(2026, 9, 21), amount:30, status:'Needs Review', importedTxId:'', suggestedType:'', bankCategory:'TRANSFER_OUT / TRANSFER_OUT_TRANSFER_OUT_FROM_APPS' },
    { importId:'XB', date:new Date(2026, 10, 1), amount:1500, status:'Needs Review', importedTxId:'', suggestedType:'Expense', suggestedCategory:'Housing', suggestedSubcategory:'Mortgage or Rent' },
    { importId:'X7', date:new Date(2026, 10, 5), amount:40, status:'Ready', duplicate:false, importedTxId:'', suggestedType:'Transfer' },
    { importId:'X8', date:new Date(2026, 10, 5), amount:40, status:'Ignored', duplicate:false, importedTxId:'', suggestedType:'Expense' },
    { importId:'W4', date:new Date(2026, 9, 20), amount:25, status:'Needs Split', duplicate:false, importedTxId:'', suggestedType:'Expense' }]`;
  // the X6 charge is already on Transactions (same account, day and amount); rent records itself automatically
  const wc = `waitingContext_([{ accountId:'ACC-9', date:new Date(2026, 10, 5), amount:40, type:'Expense' }], [{ autoRecord:true, active:true, category:'Housing', subcategory:'Mortgage or Rent' }])`;
  const nov = R(`waitingSpend_(${st}, new Date(2026, 10, 1), new Date(2026, 10, 30), ${wc})`), oct = R(`waitingSpend_(${st}, new Date(2026, 9, 1), new Date(2026, 9, 31), ${wc})`);
  const day4 = R(`waitingSpend_(${st}, new Date(2026, 10, 4), new Date(2026, 10, 4), ${wc})`);
  const wt = R(`waitingAsTransactions_(${st}, ${wc})`);
  const novNoCtx = R(`waitingSpend_(${st}, new Date(2026, 10, 1), new Date(2026, 10, 30))`);
  if (near(nov, 78) && near(oct, 55) && near(day4, 50.88) && near(novNoCtx, 78 + 40 + 1500) && wt.length === 5 && wt.every(t => t.type === 'Expense' && t.spendingType === 'Flexible' && t.category === WAITING_LABEL_ && t._waiting === true))
    ok('waiting charges: money going out on open rows counts (Needs Review, Needs Split, Ready), by date, a Venmo payment too; $0 and $1 holds, money coming in, imported, removed, ignored and transfer rows, card payments and moves to savings by the bank\'s category, charges already on Transactions and bills that record themselves are left out');
  else bad('waiting charges: ' + JSON.stringify([nov, oct, day4, wt.length]));
  // the flexible average and the typical month add them in, but a month with only waiting charges is never "a month with spending"
  const tx = `[{ date:new Date(2026, 9, 3), amount:300, type:'Expense', spendingType:'Flexible' }]`;
  const tfW = R(`typicalFlexible_(${tx}, new Date(2026, 10, 12), waitingAsTransactions_(${st}, ${wc}))`), tfN = R(`typicalFlexible_([], new Date(2026, 10, 12), waitingAsTransactions_(${st}, ${wc}))`);
  const tmW = R(`typicalMonth_(${tx}.concat(waitingAsTransactions_(${st}, ${wc})), new Date(2026, 11, 1), 'Last 3 full months')`);
  if (tfW.months === 1 && near(tfW.average, 355) && tfN.months === 0 && tfN.provisional === true && near(tfN.average, 78) && tmW.months === 1 && near(tmW.total, 433))
    ok('waiting charges join the Financial Summary flexible average and the Spending tab typical month without adding a month to count');
  else bad('waiting in averages: ' + JSON.stringify([tfW, tfN, tmW]));
  // the Sheet formulas read Import Staging the same way
  const sumF = g.__ss.getSheetByName(SHEETS.SUMMARY).getRange(TABLES.SUMMARY.firstRow, TABLES.SUMMARY.columns.findIndex(c => c.key === 'spending') + 1).getFormula();
  const planF = g.__ss.getSheetByName(SHEETS.PLAN).getRange(TABLES.PLAN.firstRow, TABLES.PLAN.columns.findIndex(c => c.key === 'flexSpent') + 1).getFormula();
  const spSh = g.__ss.getSheetByName(SHEETS.SPEND), catF = spSh.getRange('A' + SPEND.CAT_FIRST).getFormula();
  const stagingRef = /SUMIFS\('Import Staging'!\$G\$5:\$G(\$1004)?,'Import Staging'!\$AB\$5:\$AB(\$1004)?,TRUE,'Import Staging'!\$E\$5:\$E(\$1004)?,">="&/;
  const cntCol = TABLES.STAGING.columns.findIndex(c => c.key === 'countsAsSpending') + 1;
  const cntF = g.__ss.getSheetByName(SHEETS.STAGING).getRange(TABLES.STAGING.firstRow, cntCol).getFormula();
  if (cntCol === 28 && /"Needs Split"/.test(cntF) && /ROUND\(N\(\$G5\),2\)<>1/.test(cntF) && /REGEXMATCH\(\$X5&"","\^LOAN_PAYMENTS/.test(cntF) && /'Recurring Payments'/.test(cntF)
    && stagingRef.test(sumF) && stagingRef.test(planF) && catF.indexOf('"' + WAITING_LABEL_ + '"') >= 0 && stagingRef.test(catF))
    ok('Monthly Summary spending, Monthly Plan flexible spent and the Spending tab categories add the waiting charges from Import Staging');
  else bad('waiting formulas: ' + JSON.stringify([cntCol, cntF.slice(0, 400), sumF.slice(0, 300)]));
})();

/* bank feed warning (2026-12-16): plain-language problems, the red banner on the first tab, and the pop-up when the Sheet opens */
(() => {
  const now = new Date(2026, 0, 20, 9, 0);
  const day = 86400000;
  const conns = [
    { id: 'CONN-901', institution: 'Sample Bank A', status: 'Active', lastSync: new Date(now - 0.5 * day), lastError: '' },
    { id: 'CONN-902', institution: 'Sample Bank B', status: 'Needs Attention', lastSync: new Date(now - 0.5 * day), lastError: 'Plaid /transactions/sync failed: ITEM_LOGIN_REQUIRED' },
    { id: 'CONN-903', institution: 'Sample Bank C', status: 'Active', lastSync: new Date(now - 0.5 * day), lastError: 'Layout changed: Import Rules column Q should be "Amount From" but is "". The sync paused and nothing was written.' },
    { id: 'CONN-904', institution: 'Sample Bank D', status: 'Active', lastSync: new Date(now - 3 * day), lastError: '' },
    { id: 'CONN-905', institution: 'Sample Bank E', status: 'Active', lastSync: new Date(now - 0.5 * day), lastError: 'Plaid /transactions/sync failed: INTERNAL_SERVER_ERROR' },
    { id: 'CONN-906', institution: 'Sample Bank F', status: 'Pending', lastSync: '', lastError: '' },
    { id: 'CONN-907', institution: 'Sample Bank G', status: 'Disconnected', lastSync: new Date(now - 30 * day), lastError: 'Layout changed: old' },
    { id: 'CONN-908', institution: 'Sample Bank H', status: 'Active', lastSync: '', lastError: '' },
  ];
  g.__conns = conns; g.__now = now;
  const p = R(`bankFeedProblems_(__conns, __now)`);
  if (p.map(x => x.key).sort().join(' ') === 'error:CONN-905 login:CONN-902 paused pending:CONN-906 stale:CONN-904 stale:CONN-908'
    && p.length === 6 && p[0].kind === 'paused' && /Upgrade workbook/.test(p[0].text)
    && /NOT CONNECTED.*Repair a connection.*CONN-902/.test(p.filter(x => x.kind === 'login')[0].text)
    && /no sync since 1\/17\/2026/.test(p.filter(x => x.key === 'stale:CONN-904')[0].text) && /never synced/.test(p.filter(x => x.key === 'stale:CONN-908')[0].text)
    && /Finish connecting/.test(p.filter(x => x.kind === 'pending')[0].text) && !/CONN-907|Sample Bank G|Sample Bank A|Sample Bank C/.test(p.map(x => x.text).join(' ')))
    ok('bank feed warning: an upgrade pause is one line for every bank; a bank that wants a new sign-in, a failed sync, no sync for over 2 days, a bank never finished, each named with its fix; a healthy bank and one switched off on purpose are not flagged');
  else bad('bankFeedProblems_: ' + JSON.stringify(p));
  if (R(`bankFeedProblems_([{ id: 'CONN-901', institution: 'A', status: 'Active', lastSync: new Date(__now - 3600000), lastError: '' }], __now)`).length === 0 && R(`bankFeedProblems_([], __now)`).length === 0)
    ok('bank feed warning: nothing to show when every bank synced recently, or when no bank is connected');
  else bad('bankFeedProblems_ flags a healthy feed');

  const todo = g.__ss.getSheetByName(SHEETS.TODO);
  const bf = todo.getRange(2, 1).getFormula();
  const rules = todo.getConditionalFormatRules();
  const redRule = rules.some(r => { const rs = r.getRanges ? r.getRanges() : (r.ranges || []); return rs.some(x => x.getRow() === 2) && r.bg === '#C62828' && r.fg === '#FFFFFF' && r.formula === '=LEN($A$2)>0'; });
  if (/BANK FEED PROBLEM/.test(bf) && /'Connections'!\$E\$5:\$E/.test(bf) && /NOW\(\)-2/.test(bf) && /"Layout changed"/.test(bf) && /Disconnected/.test(bf) && redRule)
    ok('To-Do & Reminders row 2: the bank feed banner reads the Connections tab and turns red when it has something to say');
  else bad('bank banner: ' + JSON.stringify([bf.slice(0, 200), rules.length, redRule]));

  // the pop-up when the Sheet opens: write a Needs Attention row to the mock's Connections tab
  const def = R(`tdef_('CONN')`), csh = g.__ss.getSheetByName(SHEETS.CONN);
  const row = def.columns.map(c => ({ id: 'CONN-950', institution: 'Sample Bank Z', status: 'Needs Attention', lastSync: new Date(), lastError: 'ITEM_LOGIN_REQUIRED' }[c.key] || ''));
  const r0 = def.firstRow + 40;
  csh.getRange(r0, 1, 1, row.length).setValues([row]);
  const before = g.__alerts.length;
  R(`onOpen()`);
  const shown = g.__alerts.slice(before);
  if (shown.length === 1 && /Bank feed problem/.test(shown[0][0]) && /Sample Bank Z is NOT CONNECTED/.test(shown[0][1]) && todo.rowHeights[2] > 30)
    ok('opening the Sheet with a bank that needs a new sign-in shows a pop-up naming the bank and the fix, and the banner row grows to fit');
  else bad('onOpen warning: ' + JSON.stringify([shown, todo.rowHeights[2]]));
  csh.getRange(r0, 1, 1, row.length).setValues([row.map(() => '')]);
})();

vm.runInContext('clearSampleData()', ctx);
const left = vm.runInContext("readTable_(TABLES.TX).filter(r => r.createdBy === 'sample-data').length", ctx);
const realLeft = vm.runInContext("readTable_(TABLES.ACCOUNTS).filter(a => /^ACC-0(0[6-9]|1[0-3])$/.test(a.id)).length", ctx);
const stagedLeft = vm.runInContext("readTable_(TABLES.STAGING).filter(s => String(s.notes).indexOf('SAMPLE') === 0).length", ctx);
if (left === 0 && realLeft === 8 && stagedLeft === 0) ok('clearSampleData() removes tagged rows (incl. sample rules and staged rows) and keeps the 8 real accounts'); else bad(`clearSampleData left ${left} sample tx, ${stagedLeft} sample staged rows, ${realLeft} real accounts`);
// the live net-worth box on Net Worth Snapshots survives the row deletions
const nwSh = g.__ss.getSheetByName(SHEETS.NW), nwC = TABLES.NW.columns.length + 2;
const nwF5 = nwSh.getRange(5, nwC + 1).getFormula(), nwF8 = nwSh.getRange(8, nwC + 1).getFormula(), nwL5 = nwSh.getRange(5, nwC).getValue();
if (/^=SUMIFS\(/.test(nwF5) && nwL5 === 'Tracked Assets' && nwF8.indexOf('#REF') < 0 && /5-.*6-.*7$/.test(nwF8)) ok('clearSampleData() redraws the live net-worth box after deleting Net Worth rows'); else bad('net-worth helper after clearSampleData: ' + JSON.stringify([nwL5, nwF5, nwF8]));
// an empty Monthly Summary (the mock never evaluates its formulas) is a FAIL only while Income or Transactions hold rows
const qaAfterClear = R(`qaReport_()`);
const hasRawRows = R(`readTable_(TABLES.TX).filter(t => t.isDeleted !== true).length + readTable_(TABLES.INCOME).length`) > 0;
const summaryLine = qaAfterClear.lines.filter(l => /Monthly Summary has no month rows/.test(l))[0] || '';
if (hasRawRows ? /^FAIL/.test(summaryLine) : /^INFO.*yet/.test(summaryLine)) ok('QA reports an empty Monthly Summary as ' + (hasRawRows ? 'a failure while raw rows exist' : 'information when nothing is entered yet')); else bad('QA after clear: ' + summaryLine + ' (raw rows: ' + hasRawRows + ')');
R(`(function(){ const d = tdef_('TX'); const sh = ss_().getSheetByName(d.sheet); const n = readTable_(d).length; if (n) sh.getRange(d.firstRow, 1, n, d.columns.length).setValues(Array.from({length:n}, () => Array(d.columns.length).fill(''))); const di = tdef_('INCOME'); const shi = ss_().getSheetByName(di.sheet); const ni = readTable_(di).length; if (ni) shi.getRange(di.firstRow, 1, ni, di.columns.length).setValues(Array.from({length:ni}, () => Array(di.columns.length).fill(''))); })()`); // test-only: blank the mock's remaining rows to model an empty workbook
const qaEmpty = R(`qaReport_()`);
if (qaEmpty.lines.some(l => /^INFO.*Monthly Summary has no month rows yet/.test(l))) ok('QA treats an empty Monthly Summary as information when no income or transactions exist'); else bad('QA on empty workbook: ' + qaEmpty.lines.filter(l => /Monthly Summary has/.test(l)).join(' | '));

console.log(failures ? `\n${failures} check(s) FAILED` : '\nAll mock checks passed.');
process.exit(failures ? 1 : 0);
