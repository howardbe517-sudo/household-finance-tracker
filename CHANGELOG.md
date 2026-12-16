# CHANGELOG

## 2026-12-16 — An obvious warning when a bank stops feeding the tracker
- Why (the owner): the bank sync had been paused for over a week and
  nothing on the Sheet said so. He asked for an error bar that is very
  obvious when an account is no longer connected.
- What changed:
  - **Pop-up when the Sheet opens** (`Plaid.gs` `warnBankFeedOnOpen_`,
    called at the end of `onOpen` in `Main.gs`, after the menu is built):
    lists each problem with its fix. Shows every time the Sheet is opened
    until the problem is fixed. Works as soon as the code is deployed.
  - **Red banner** in row 2 of **To-Do & Reminders** (the first tab), just
    under the title (`Tables.gs` `buildBankBanner_`). One formula over the
    Connections tab, so it appears even when the nightly sync has stopped
    running. Empty and thin when all is well; bold white on red when not.
    The row grows to fit (`fitBankBanner_`, run on open and after each sync).
    Drawn by the next **Upgrade workbook**.
  - **Bank feed → Status** lists the same problems first.
  - What counts as a problem (`bankFeedProblems_`, pure, tested): the sync
    paused because an upgrade is waiting (one line for all banks); a bank
    marked Needs Attention (it wants a new sign-in: Repair a connection);
    a bank that never finished connecting (Pending); any other failed sync;
    no sync for more than 2 days (nightly sync off or not running). A row
    marked Disconnected was switched off on purpose and is not flagged.
- `BUILD_VERSION` 1.54.0. Schema unchanged (3.33): no columns added, so the
  sync does not pause for this release.
- Files changed in `apps-script/`: `Config.gs`, `Main.gs`, `Plaid.gs`,
  `Tables.gs`.
- To do in the Sheet: reload (the pop-up shows right away while the sync is
  paused), run **Upgrade workbook (keeps data)** (also covers 1.50.2 to
  1.53.0), then **Bank feed → Sync now**. Handoff:
  `handoffs/2026-12-16-bank-warning.json`.
- Data review: not needed (no calculation, total or displayed number
  changes; the banner shows status text only).
- Tested: Node mock (problem rules with fictional banks, the banner formula
  and its red format, the pop-up on open), safety check. Not yet tested in
  Google: the pop-up from the simple onOpen trigger (falls back to a toast
  if Google does not allow it) and the banner formula's result.

## 2026-12-07 — Import rules can match by amount
- Why (the owner): a Venmo payment of the usual childcare amount is always
  the nanny, but Venmo payments of other amounts are not, so a rule on the
  wording alone cannot tell them apart.
- What changed: Import Rules gains two optional columns at the end,
  **Amount From** and **Amount To** (appended by the upgrade). When either
  is filled, the rule matches only a charge of that size (sign ignored) and
  wins over a rule with the same wording and no amounts. Blank keeps the
  old behavior. `Import.gs` (`ruleMatches_`, `ruleAmountOk_`, `findRule_`
  scoring); `QA.gs` flags a rule whose From is above its To.
- Schema 3.33, `BUILD_VERSION` 1.53.0. Columns appended only.
- Files changed in `apps-script/`: `Config.gs`, `Import.gs`, `QA.gs`.
- To do in the Sheet: the same **Upgrade workbook (keeps data)** run as
  1.52.0; then Claude adds the Venmo rule with its amount range.
- Data review: not needed (it changes which rule fills in an imported row,
  not any calculation or display).
- Tested: Node mock (new test with fictional rules), safety check.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-12-07 — Debts the bank feed does not follow go down with each payment
- Why (the owner): a debt's balance should always follow its payments. Debts
  with no linked account (a tax payment plan, a student loan paid by
  transfer) stayed at the typed Original Balance until a Quarterly Debt
  Review.
- What changed:
  - **Debts:** new last column **Original Balance As Of** (appended by the
    upgrade). When it holds a date and no newer linked-account balance
    exists, **Latest Balance** = the balance on that date (or a newer
    Quarterly Debt Review's ending balance), plus simple interest on it at
    the APR up to the latest payment, less every Debt Payment recorded after
    that date. Soft-deleted rows are left out; interest is 0 while Interest
    Paused applies. **Balance As Of** shows the latest payment's date. A
    blank date keeps the old behavior exactly.
  - Everything that reads Latest Balance follows: Debts band, Financial
    Summary, net worth, estimated interest, goals, payoff planner.
  - `Tables.gs`: `debtPaydown_`, a plain-JavaScript copy of the rule.
    `QA.gs` (section 7) and the AI snapshot (`Export.gs`, with a note
    explaining the estimate) use it.
- Schema 3.32, `BUILD_VERSION` 1.52.0. Column appended only; no rename.
- Files changed in `apps-script/`: `Config.gs`, `Tables.gs`, `QA.gs`,
  `Export.gs`.
- To do in the Sheet: **Upgrade workbook (keeps data)** (also covers 1.50.2
  to 1.51.1), then tell Claude, who fills the dates for the two debts.
- Data review: no must-fix. Should-fix items done: the LET name `rate`
  renamed (it is also a Sheets function name) and the notes now say
  "simple interest on the starting balance" and that the figure is rough
  when an interest pause began or ended after the start date.
- Tested: Node mock (new tests with fictional numbers), safety check. Still
  to test in Google: the formula itself, through Run QA checks section 7.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-12-07 — New subcategory: Personal / Crafts
- Why (the owner): Michaels purchases are crafting and should have their own
  category, apart from other hobbies.
- What changed: `Config.gs` adds Personal / Crafts (Want, Flexible) to the
  category list, so the upgrade keeps it active. Without it in the list, the
  upgrade would switch off a subcategory added only in the Sheet.
- Already done in the Sheet by Claude (no step needed): the Crafts row on
  the Categories tab (SUB-0709), the Michaels import rule now pre-fills
  Crafts, and the earlier Michaels charge moved from Hobbies to Crafts.
- `BUILD_VERSION` 1.51.1. No schema, header or tab change.
- Files changed in `apps-script/`: `Config.gs`.
- To do in the Sheet: nothing new. The next **Upgrade workbook (keeps
  data)** run finds Crafts already there and leaves it alone.
- Tested: Node mock, safety check. No calculation changes, so no data review.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-12-04 — Weeks start on Sunday
- Why (the owner): "why does my calendar start from Monday instead of
  Sunday". They chose Sunday for every weekly figure, so the calendar and the
  Spending tab still agree.
- What changed:
  - **Calendar:** the grid and each week's totals run Sunday to Saturday.
    Files: `CalendarMath.html` (grid start and end), `CalendarDialog.html`
    (day headings, the selected day's week, the week tooltip).
  - **Spending tab:** Suggested This Week and Spent This Week, and the
    Current Flexible Spending week label, use Sunday-to-Saturday weeks.
    Files: `Config.gs` (Monthly Plan formulas, `WEEKDAY(TODAY(),1)`),
    `Spending.gs`.
  - **QA check:** `QA.gs` re-computes the week the same way.
  - **Start Here:** `Reference.gs` says the week starts on Sunday.
- Data review, one must-fix item, fixed:
  - The problem predates this change. In a month that starts mid-week, the
    first week was clipped to the 1st but still counted 7 days, so Suggested
    This Week overstated it by about 40% (December 2026: Dec 1–7 instead of
    Dec 1–5).
  - The week's Saturday now comes from its own Sunday.
  - The QA re-computation had the same mistake. It is fixed too.
- Smaller cleanups: renamed variables, `docs/BUILD_NOTES.md`, and the Start
  Here label says the week start is fixed.
- This replaces the Monday-to-Sunday week from the original specification and
  from 2026-11-17. No headers, tabs or named ranges change.
- `SCHEMA_VERSION` 3.31 (formula change only). `BUILD_VERSION` 1.51.0.
- Files changed in `apps-script/`: `CalendarMath.html`, `CalendarDialog.html`,
  `Config.gs`, `Spending.gs`, `QA.gs`, `Reference.gs`.
- To do in the Sheet: run **Finance Tracker → Upgrade workbook (keeps data)**
  once. This also covers 1.50.2 and 1.50.3.
- Tested: Node mock (the calendar grid test now expects Sunday weeks). Not yet
  checked in Google: the Spending tab's week after the upgrade, and Run QA
  checks.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-12-04 — "Every two months" needs four bills
- Why (the owner chose the data review's recommendation): three bills two
  months apart could be a monthly bill with months not entered. If so, the
  calendar would drop the in-between months.
- `CalendarMath.html` (`calUtilCycle_`) and `FinancialSummary.gs` (Fixed Costs
  formula and `utilitiesFixed_`): a utility counts as billed every two months
  only after four evenly spaced bills. Three or more months apart still needs
  three bills. The quarterly water bill is unchanged.
- `BUILD_VERSION` 1.50.3. Files changed in `apps-script/`: `CalendarMath.html`,
  `FinancialSummary.gs`, `Config.gs`. The upgrade from 1.50.2 (Upgrade
  workbook) picks this up too. If it has already been run, run it once more.
- Data review: no must-fix items. One should-fix item, fixed: a test now pins
  down that Fixed Costs looks only at the average gap, while the calendar also
  needs even gaps.
- Tested: Node mock (calendar utility-cycle and Fixed Costs tests).
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-12-04 — Water is billed every three months: calendar and Fixed Costs
- Why (the owner): "how often am I paying the water bill? is it on my calendar
  every month?" The city bills water every three months, but the calendar
  estimated a water bill every month after the last one.
- `CalendarMath.html`: `calUtilCycle_` learns how far apart a utility's bills
  come.
  - A utility is treated as billed every 2, 3, 4 or 6 months only when its
    last three or more bills are evenly spaced that far apart. Anything else
    stays monthly.
  - Estimates for a utility with no bill yet now appear only in the months its
    cycle lands on, on the usual day, and say "billed every 3 months".
  - A utility counts as still billing for its cycle plus a month, so a
    quarterly bill a few days late is still shown.
  - Two rows in the same month (a correction) count as one bill month.
- `FinancialSummary.gs` (Fixed Costs card, `utilitiesFixed_`), `Export.gs`,
  `QA.gs`: a utility billed every few months (three or more bill months in the
  last 12, on average 1.5 months or more apart) now counts its last 12 months
  of bills spread by month. Before, January counted the whole quarterly water
  bill as one month's cost, and the months between bills read about 9% high.
  Gas and electric still use the bill from the same month last year.
- Data review: no must-fix items. Two should-fix items (Fixed Costs counted a
  quarterly bill as one month; a second row in one month broke the cycle),
  both fixed.
- `BUILD_VERSION` 1.50.2. Files changed in `apps-script/`: `CalendarMath.html`,
  `Calendar.gs`, `FinancialSummary.gs`, `Export.gs`, `QA.gs`, `Config.gs`.
  Run **Finance Tracker → Upgrade workbook (keeps data)** once, so the Financial Summary
  formula is rewritten.
- Tested: Node mock (new calendar utility-cycle and Fixed Costs tests). Not yet
  checked in Google: the Fixed Costs card after the upgrade, and Run QA checks.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-12-03 — The snapshot shows how each fund is paid in
- Why (the owner): the monthly-review AI saw the Roth IRA only as a monthly
  figure and could not tell it goes in as a set amount every week.
- `Export.gs`: the snapshot's Savings & reserves table has a new column,
  "How it goes in". It gives the usual amount, how often, the weekday or day
  of the month, and the account, for example "$X every week (Mondays) from
  checking". It is learnt from each fund's Savings transactions by the same
  rules the bills calendar uses (`fundSchedule_`, `fundScheduleText_`, pure).
  Transfers that have stopped say "none since". A fund with only payroll money
  shows "—".
- Each schedule also shows its monthly figure beside Planned Monthly
  ("matches" or what the plan says). It notes a newest transfer that differs
  from the usual, an uncertain usual amount, and a schedule guessed from a
  single transfer.
- A line under the table tells the review AI that the column describes the
  transfers and is never added to costs or savings. It also explains that
  Fixed costs count Planned Monthly once, and leave out HSA-backed funds and
  funds with no plan.
- Data review: one must-fix item (the note under the table could mislead)
  and four should-fix items (a single transfer read as "irregular", a
  differing newest transfer hidden, two large deposits taken as the usual,
  Transfer rows left out), all fixed. Second review: no must-fix items; two
  wording fixes to the note (where to report a mismatch, and that Transfer rows
  are read, unlike the calendar).
- The skill's `reading-the-snapshot.md` mentions the column.
- `BUILD_VERSION` 1.50.1. Files changed in `apps-script/`: `Export.gs`,
  `Config.gs`. Nothing to run in the Sheet. No totals change.
- Tested: Node mock (test 11j2).
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-12-03 — Typed-balance accounts grow with what is put in
- Why (the owner): an account the bank feed cannot reach is checked only
  every few months. Its balance should show what has been put in until the
  next check.
- `IncomeDeposits.gs`: `creditFundContributions_` (with the pure
  `fundContributionPlan_`) runs with every sync and the upgrade.
  - It applies to an account with no Connection ID and no payroll deposit
    that backs a fund.
  - Savings recorded to that fund after the balance was last typed (or last
    counted) are added to Current Balance, and withdrawals are taken away.
  - Last Synced records how far it has counted. Last Updated is left alone,
    so the six-month balance reminder still counts from the last check.
  - Typing a balance restarts the count.
  - Rows are counted by when they were recorded (the later of Created At and
    the row's date), so a row entered late, a second row on the same day, or
    a row entered ahead of its date is counted once.
  - `Main.gs`: a transaction typed by hand now gets its Created At, as
    imported ones do.
  - Accounts a paycheck pays into are left to the payroll step, and an
    account never typed gets nothing.
  - Data review: three must-fix items (a payroll account counted twice,
    funds on one account overwriting each other, rows entered late missed)
    and one should-fix item, all fixed.
- `BUILD_VERSION` 1.50.0. Files changed in `apps-script/`: `IncomeDeposits.gs`,
  `Plaid.gs`, `Upgrade.gs`, `Main.gs`, `Config.gs`. No upgrade needed; the nightly sync
  runs it.
- Tested: Node mock (test 11k).
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-12-01 — Monthly review: actual payments, HSA as a need, three savings figures
- Why: an outside review of the 50/30/20 method; the owner asked Claude to
  adopt what makes sense. Three things fell short: the past month mixed
  minimums owed with payments made; the HSA method hid medical spending; and
  a one-time lump sum read as a savings rate.
- `Export.gs` (AI snapshot):
  - Month in review lists the debt payments debt by debt against each debt's
    minimum: minimums paid, and the extra beyond each debt's own minimum
    (`debtPaymentsInMonth_`).
  - The payroll line gives the HSA deposits from pay, the medical bills
    paid from the HSA (a need), and the HSA saved, which can be negative.
  - Typical month gets "Regular savings a month": payroll retirement and HSA
    from the last stubs × paychecks a month, plus planned savings
    (`regularPayrollSavings_`).
- `skills/monthly-money-review/`: the 50/30/20 method now
  - uses minimums actually paid and counts extra debt by debt;
  - treats HSA-paid bills as needs;
  - keeps three figures apart: last month, the regular savings rate, and the
    plan's projection;
  - puts a large debt payment from existing savings on its own line;
  - names one-off income, flags provisional paychecks, labels the pension,
    and says "left over" is a budget figure;
  - USDA notes: the plans are reference budgets, and age bands are quoted as
    printed.
- Sheet: two November minimum payments, made from an account the tracker
  doesn't see, were recorded by hand.
- Not adopted for now:
  - an explicit HSA column on paychecks (the HSA is plain on the stub's Other
    Deductions; revisit if that line ever holds more);
  - matching loan bills to debts one by one (each current loan bill matches a
    debt).
- `BUILD_VERSION` 1.49.2. Files changed in `apps-script/`: `Export.gs`,
  `Config.gs`. No upgrade needed. The owner replaces the skill file.
  Handoff: `handoffs/2026-12-01-review-actuals.json`.
- Tested: Node mock.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-12-01 — Monthly review: savings taken from pay count in 50/30/20
- Why (the owner): retirement and HSA money come out of the paycheck before
  take-home, so the 50/30/20 split left them out. He wanted them counted,
  without counting too much.
- `Export.gs`: each Month in review in the AI snapshot now has a line
  "Saved from pay before take-home (payroll)" (`payrollSavingsInMonth_`).
  - Retirement: the Retirement Contribution on each paycheck, a pension
    contribution included.
  - HSA: the deposits from pay, never more than that paycheck's own
    deductions (so employer money and bonuses add nothing), less the medical
    bills paid from the HSA that month (Medical Bills tab), never below zero.
  - It also says how many paychecks were estimated from a bank deposit.
- `skills/monthly-money-review/`: the 50/30/20 split adds payroll retirement
  and the HSA money kept to both income and savings. Employer money and
  insurance premiums stay out.
- Tests: two tests that assumed November now follow today's date (the
  sample data moves with it); a new test for the payroll savings.
- `BUILD_VERSION` 1.49.1. Files changed in `apps-script/`: `Export.gs`,
  `Config.gs`. No upgrade needed. The owner saves the new skill file.
  Handoff: `handoffs/2026-12-01-review-payroll-savings.json`.
- Data review: one must-fix (an HSA amount set on Accounts can include
  employer money), now capped at the paycheck's own deductions. Should-fix
  items applied: matching that ignores capitals and spaces, bonuses left out,
  and estimated paychecks flagged.
- Tested: Node mock.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-30 — Medical Bills tab
- Why (the owner): a place for hospital and doctor bills, the deductible
  and the HSA.
- `Config.gs` (schema 3.30): a new table, Medical Bills (`MEDBILLS`), after
  Debts.
  - One row per bill: service date, patient, provider, what it was, claim
    status, billed, after the insurance discount, insurance paid, you owe,
    applied to deductible, bill due, amount paid, paid on and paid from.
  - Still Owed and Status are worked out. Rows are soft-deleted.
  - Two new lists: claim statuses and "paid from".
- `Tables.gs`: the top of the tab (`buildMedicalTop_`).
  - This plan year's figures, typed from the insurer's site: plan year,
    family deductible, met so far, out-of-pocket maximum, spent so far, and
    the date they were read. They are kept on rebuild as `MED_<KEY>`.
  - Worked out from those: what is left of each, how far along each is
    (shown only when both of its cells are typed), and a warning when the
    figures are for another year or more than 45 days old.
  - Still owed on the bills against the HSA balance on Accounts, and what
    the HSA would not cover.
  - Status colors.
- **How the money counts (the owner's choice):**
  - A bill paid from the HSA is not monthly spending, because the HSA is
    filled before taxes. It lowers the HSA balance on Accounts.
  - A bill paid from checking or a card is Health spending through the bank
    feed, as before.
- `QA.gs`: Still Owed is checked on every row and in the total.
  `Reference.gs`: Start Here entry. `Upgrade.gs`: adds the tab and redraws
  its top.
- `BUILD_VERSION` 1.49.0. Files changed in `apps-script/`: `Config.gs`,
  `Tables.gs`, `Upgrade.gs`, `QA.gs`, `Reference.gs`.
- **Run Upgrade workbook.** Claude then fills in the plan-year figures and
  the first bills. Handoff: `handoffs/2026-11-30-medical-bills.json`.
- Data review: no must-fix. Should-fix items applied: blanks never read as
  $0, a stale-figures warning, percent met, "No HSA on Accounts", and the
  Status order and wording.
- Tested: Node mock, including figures and bills kept through an upgrade and
  the tab added to a workbook without it.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-30 — Upgrade: faster at the end
- Why: the owner's Upgrade workbook (1.48.1) stopped at Apps Script's 6-minute
  limit ("Exceeded maximum execution time"). Everything was refreshed, but the
  last step, putting the tabs in order and hiding the background tabs again,
  did not finish, so the background tabs were left showing.
- `Upgrade.gs`: only a tab that is out of place is moved. Before, all 39 tabs
  were shown and moved on every upgrade.
- `tests/mock-sheet.js`: the mock sheet reports its position (`getIndex`).
- `BUILD_VERSION` 1.48.2. Files changed in `apps-script/`: `Upgrade.gs`,
  `Config.gs`.
- **No upgrade needed.** The owner runs Finance Tracker → Show everyday tabs
  only once to hide the background tabs again. Handoff:
  `handoffs/2026-11-30-tabs-hidden.json`.
- No data review needed: no displayed number changes.
- Tested: Node mock (the tab order is restored and the background tabs are
  hidden after an upgrade).
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-30 — Financial Summary: Income by Person is a typical month
- Why (the owner): the Financial Summary is for the overall picture. Income
  by Person read like a report on one month ("November so far"). The tracker
  already knows the regular paychecks, so the table now shows a typical
  month.
- `FinancialSummary.gs`: Income by Person is each person's regular
  paychecks from Expected Income: gross, take-home, deductions, take-home %
  and take-home per year.
  - The household take-home is the same figure as Coming In.
  - One-off pay (an inactive Expected Income row) is left out.
  - No month appears in the title. The month-by-month record stays on the
    Income tab and the Monthly Summary.
- `QA.gs`: the check compares each person with Expected Income, and the
  household with Coming In.
- `Reference.gs`: the Start Here wording.
- `BUILD_VERSION` 1.48.1. Files changed in `apps-script/`:
  `FinancialSummary.gs`, `QA.gs`, `Reference.gs`, `Config.gs`.
- **Run Upgrade workbook.** Handoff: `handoffs/2026-11-30-income-typical.json`.
- Data review: no must-fix. Should-fix items applied: the household compared
  with Coming In in QA, Deductions blank when no gross is entered, and the
  wording in PROJECT.md and Start Here.
- Tested: Node mock. The owner's QA run before this change passed.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-30 — House & money plan: coming changes and PSLF
- Why (the owner): long-term plans such as the house need payments that
  start later, such as a student loan payment that restarts or a new
  education fund for a second child. They should count in the projections
  from the month they start, but not in today's costs.
- `HousePlan.gs`: a **Coming changes** list on the House Plan tab (8 rows,
  `HOUSE_CHANGES`, kept on rebuild).
  - Columns: what it is, each month, starts, ends (optional), and what it is
    linked to (a DEBT-, FUND- or REC- ID).
  - An "In the plan" column says what the plan does with each row.
  - The money plan takes each amount out from its start month to its end
    month (`comingChanges_`, `moneyPlan_`).
  - Once the linked debt has a Minimum Payment, the linked fund a Planned
    Monthly, or the linked bill is Active, the row stops counting, so it is
    not counted twice. A Starts or Ends cell typed as text is left out and
    flagged.
- PSLF: a student loan with a PSLF count, or PSLF in Loan Status / Plan, is
  paid on its regular payment only and never early (`isPslfLoan_`). The plan
  no longer waits for its balance.
- The plan's add-back of unused debt money (`debtAddBack_`) now counts
  every debt row, as the Financial Summary does. A new minimum on a loan
  with no balance yet can no longer be hidden by a larger Loans bill.
- `HouseDialog.html`: a "Coming changes" box. The student loans step says
  when loans are on PSLF. "What this leaves out" mentions PSLF.
- `BUILD_VERSION` 1.48.0. No table or header changes. The House Plan tab's
  cost lines move down 10 rows; every reference follows the `HOUSE`
  constants. Files changed in `apps-script/`: `HousePlan.gs`,
  `HouseDialog.html`, `Config.gs`.
- **Run Upgrade workbook.** Claude then fills in the coming changes and the
  leave. Handoff: `handoffs/2026-11-30-coming-changes.json`.
- Data review: three must-fix items (the PSLF wording on the student loans
  step, a restarting payment hidden by Loans bills, and a recurring bill
  counted twice), plus several should-fix items. All are fixed. A second
  review found one more: a Loans-group bill alone no longer counts as "in
  your costs"; a loan's payment counts through its debt's Minimum Payment.
  A third check confirmed the fix.
- Tested: Node mock (the plan's arithmetic, the rules, rows kept through
  an upgrade). Not yet tested in Google: the "In the plan" formula and the
  page.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-29 — Monthly review: groceries over three months; household on App Setup
- Why (the owner): compare groceries with the USDA plans over a three-month
  average as well as the single month (one big shopping trip makes a month
  look high); and keep the household's makeup in the tracker rather than in
  the Claude project.
- `Export.gs`: a "Groceries, typical month" section (average groceries and
  the alcohol in them over the same full months as the typical month), and
  the household makeup from App Setup in the snapshot header.
- `Reference.gs` / `Upgrade.gs`: a new App Setup setting, the household for
  the national comparisons (`SETTING_HOUSEHOLD`), kept by the upgrade.
- `skills/monthly-money-review/`: the grocery comparison uses both figures;
  the household makeup is read from the snapshot first.
- `BUILD_VERSION` 1.47.2. Files changed in `apps-script/`: `Export.gs`,
  `Reference.gs`, `Upgrade.gs`, `Config.gs`. **Run Upgrade workbook**, then
  Claude fills in the household line. The owner saves the new skill file.
  Handoff: `handoffs/2026-11-29-review-household.json`.
- Data review: no must-fix or should-fix; the skill also says what to do
  while fewer than three months are on record, and how to explain a month
  that differs from the average.
- Tested: Node mock.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-29 — Monthly review: national benchmarks and the same month last year
- Why (the owner): compare each month not only with the month before but
  with the same month last year and with national averages.
- `Export.gs`: each month in the AI snapshot now lists groceries (Food →
  Groceries + Alcohol) and needs / wants; a new section, Same month last
  year, compares the review month with the same month a year earlier once
  it is on record (until then it says when the first comparison comes).
- `skills/monthly-money-review/`: a new slide, "How we compare", and
  `references/benchmarks.md`: groceries against the USDA Food Plans for the
  household's makeup, the spending mix against the BLS Consumer Expenditure
  Survey (married couples with young children; Midwest), and needs / wants /
  savings against 50/30/20. The figures are looked up from the official
  sources at review time and never estimated; the household's makeup comes
  from the Claude project's instructions, not the skill.
  `monthly-money-review-project-instructions.txt` has a line to fill in.
  The deck now ends with "Well done": the money-saving changes made that
  month first, then the household's strategies and the estimated yearly
  total.
- `BUILD_VERSION` 1.47.1. Files changed in `apps-script/`: `Export.gs`,
  `Config.gs`. Nothing to run in the Sheet. The owner saves the new skill
  file over the old one and adds the household line to the project
  instructions. Handoff: `handoffs/2026-11-29-review-benchmarks.json`.
- Data review: two must-fix items done (alcohol is shown on the groceries
  lines so it can be taken out for the USDA comparison; a year-ago month
  recorded only in part is flagged) and the should-fix items (survey
  comparison over the same categories, childcare and alcohol lined up,
  one survey table; 50/30/20 guards and caveats; paycheck counts and price
  rises on the year-over-year lines; nothing compared when the review month
  is empty). Second review: two wording points done (alcohol taken out over
  the same months as the food figure; the unsplit-receipt caveat always
  given).
- Tested: Node mock (new snapshot lines, year-over-year with and without a
  year of records, a partly recorded year-ago month). The benchmark lookups were not tried here: the USDA and
  BLS sites cannot be reached from this environment.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-28 — Savings Journal: firm or rough estimates (schema 3.29)
- Why (the owner): tell savings worked out from real prices apart from
  rough guesses.
- `Config.gs`: new Savings Journal column **Estimate** (Firm or Rough,
  list Saving Estimates), appended after Stopped?. The strategies' wide
  How We Do It cell now spans B:J.
- `Tables.gs`: the total line under the category table splits the yearly
  saving into firm and rough (a blank counts as rough); `savingsTotals_`
  and `savingsSummaryText_` mirror it and QA 6c compares them.
  `Export.gs`: the snapshot shows the split.
- `BUILD_VERSION` 1.47.0. Files changed in `apps-script/`: `Config.gs`,
  `Tables.gs`, `Export.gs`. **Run Upgrade workbook**; then Claude marks the
  existing entries. Handoff: `handoffs/2026-11-28-savings-estimate.json`.
- Data review: no must-fix; one should-fix done (the rough part is rounded
  to cents before dollars, so the QA check never differs by $1).
- Tested: Node mock.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-27 — House & money plan, month by month; To-Do headers
- Why (the owner): correct timelines for the credit cards, student loans,
  the car and the emergency fund, with a parental leave without pay and
  wiggle room, so not all of the left-over goes to goals. The order is the
  owner's: cards, student loans, car extra, emergency fund, house. Also: on
  the To-Do tab the headers did not run the full width, and How We Do It
  was too narrow.
- `HousePlan.gs`: `moneyPlan_` (pure) works the plan out month by month
  from Likely Left Over: regular payments (minimum plus planned extra)
  with interest (paused interest restarts at Paused Until), wiggle room
  kept back, then cards, loans, car extra, emergency fund and house in
  order. A paid-off debt's payment joins the plan; debt money budgeted in
  Fixed Costs but paying no modeled debt goes back to the plan; a fund's
  own Planned Monthly is added to it; a short month during a leave is taken
  from the emergency fund and refilled afterward. `housePlan_` now covers
  the house costs and cash only. New House Plan inputs: wiggle room, extra
  on the car, leave start, months, whose pay stops, costs that pause (the
  old monthly-amount input is retired). The tab points to the page for the
  plan.
- `HouseDialog.html`: "House & Money Plan" with steps and done months, a
  leave box, a chart of where each month's money goes, a month-by-month
  table, and what-ifs. Menu renamed Finance Tracker → 🏠 House & money plan.
  `QA.gs` 6d checks the cost and cash lines.
- `Tables.gs` / `Config.gs`: To-Do tab headers run the full width; the
  strategies' How We Do It is one wide cell per row (B:I, merged across
  only, so rows can still be dragged; `mergeAcross`).
- `BUILD_VERSION` 1.46.0. Files changed in `apps-script/`: `HousePlan.gs`,
  `HouseDialog.html`, `QA.gs`, `Tables.gs`, `Main.gs`, `Config.gs`. **Run
  Upgrade workbook.** Handoff: `handoffs/2026-11-27-money-plan.json`.
- Data review: two must-fix items (planned extra debt payments were left
  out; paused interest never restarted) and five should-fix items done;
  second review: one should-fix done (a debt with no balance entered keeps
  its payment instead of adding it to the plan).
- Tested: Node mock (the plan on fictional figures: interest, spill-over,
  freed payments, a leave draw and refill, car extra, a fund that runs out,
  loans after cards, paused interest, a fund's own savings); the page
  rendered in Chromium with fictional figures (no errors). Opening it in
  the Sheet still needs trying.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-27 — Savings & Reserves: Current before Target
- Why (the owner): read what is saved first, then the target, then what is
  still needed; the HSA right under the savings account and the Roth IRA
  beside the two retirement plans.
- `FinancialSummary.gs`: the Savings & Reserves section's columns are now
  Fund Name, Current, Target, Amount Needed (same figures, two columns
  swapped). In the Sheet the same day: the section's two columns swapped
  by hand, and the HSA row moved above the Roth IRA on Savings & Reserves
  (a row move; checked by the ledger checker).
- `BUILD_VERSION` 1.45.1. Files changed in `apps-script/`:
  `FinancialSummary.gs`, `Config.gs`. Nothing to run. Layout only (no
  figure changes), so no data review.
- Tested: Node mock; the live section read back after the change.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-27 — House plan summary (a page inside the Sheet)
- Why (the owner): the House Plan tab looked plain; he wanted an HTML
  summary of the plan to refer to, inside the Sheet.
- `HouseDialog.html` (new) and `HousePlan.gs` (`showHousePlan`,
  `houseContext_`, `housePlanFromContext_`, `saveHousePlanInputs`): menu
  Finance Tracker → 🏠 House plan summary opens a designed page with the
  tracker's figures as they are now. It shows the summary band, the plan as
  a timeline, where you stand, whether the payment fits your pay (with a
  comfortable price and what a lender may approve), the cost broken down,
  the cash to have ready, and what the plan leaves out. What-if controls
  (price, monthly amount, down payment, rate) use the same `housePlan_`
  arithmetic, and Save writes them to the House Plan tab. QA 6d now reads
  through `houseContext_` too. `Main.gs`: the menu item. The House Plan
  tab's note points to the summary.
- `BUILD_VERSION` 1.45.0. Files changed in `apps-script/`:
  `HouseDialog.html` (new), `HousePlan.gs`, `QA.gs`, `Main.gs`,
  `Config.gs`. **Run Upgrade workbook** (refreshes the House Plan tab's
  formulas and note). Handoff: `handoffs/2026-11-27-house-summary.json`.
- Data review: no must-fix; should-fix items done (card interest follows a
  paused card, a $0 price shows as a dash, a step already covered waits for
  the steps before it on the page and the tab, a blank rate box keeps the
  rate, an "example price" hint, no false "no balance" alarm for a linked
  card).
- Also today, in the Sheet (not code): the subscription savings entered in
  the Savings Journal, and the first money-saving strategy.
- Tested: Node mock (opens, saves, refuses out-of-range values); the page
  rendered in Chromium with fictional figures (no errors). Opening it in
  the Sheet still needs trying.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-27 — House Plan tab
- Why (the owner): the house down payment plan on a tab of its own, taking
  the credit card payoff and the emergency fund into account.
- `HousePlan.gs` (new file): the House Plan tab. Yellow inputs (house price,
  down payment, closing costs, moving cash, rate, property tax, insurance,
  mortgage insurance, repairs, the monthly amount toward the plan, an
  optional house fund), named `HOUSE_<KEY>` and kept on rebuild. The
  monthly cost of that house (30-year mortgage, taxes, insurance, mortgage
  insurance under 20% down, repairs, against rent, as a share of gross and
  take-home pay from Expected Income), the cash to have ready, and the plan
  in order (credit cards from Debts, the emergency fund's Amount Needed,
  then the house money), each with an estimated month it is done.
  `housePlan_` is the same arithmetic for QA (6d) and the tests. The
  defaults are general assumptions; no household figures are in the code.
- `Config.gs`: `SHEETS.HOUSE`, after Goals & Progress in the tab order.
  `Main.gs`, `Upgrade.gs`: built and refreshed with the other summary tabs.
- `BUILD_VERSION` 1.44.0 (no schema change). Files changed in
  `apps-script/`: `HousePlan.gs` (new), `Config.gs`, `Main.gs`,
  `Upgrade.gs`, `QA.gs`. **Run Upgrade workbook** (one run covers this and
  the Savings Journal). Handoff: `handoffs/2026-11-27-savings-journal.json`.
- Data review: no must-fix; six should-fix items done (step 3 waits for a
  price instead of showing Done; months count the running total once, so
  money left in one step's last month carries on; "more than rent" needs a
  rent; the inputs refuse out-of-range values such as 10 in a percent cell;
  the monthly amount is on top of the minimum payments; a rounding guard).
- Tested: Node mock (layout, inputs kept through an upgrade, the arithmetic
  on fictional figures, carry-over between steps). The formulas and Run QA
  still need checking in the Sheet.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-27 — Savings by category, estimated totals, Stopped? (schema 3.28)
- Why (the owner, before running the 3.27 upgrade): call the totals
  estimated; group savings by category (food, house supplies,
  subscriptions…) with the biggest saver first; a Stopped? box; allow rough
  estimates (Ziploc bags reused 2–3 times: about half the yearly cost).
- `Config.gs`: Our Money-Saving Strategies becomes a typed list (Strategy,
  How We Do It; rows 23–30). Savings Journal moves to row 49: column E is
  now Category (renamed from Strategy; list Saving Categories, only listed
  names accepted), F is Est. Saving (per Year, or Once), new I Stopped?.
  `SAVINGS_BY_CAT`: the calculated category block (rows 33–45) and the
  total line (row 46).
- `Tables.gs`: `buildSavingsSection_` draws the bars (explanations as hover
  notes), the category block (one formula, biggest yearly saving first,
  ties A to Z, stopped changes left out) and the total line.
  `savingsCounted_`, `savingsTotals_`, `savingsByCategory_`,
  `savingsSortOrder_`, `savingsSummaryText_`; `sortSavingsJournal` (menu
  Finance Tracker → Sort Savings Journal: asks first, refuses while a row
  has costs but no What We Changed, leaves the formula column alone).
  Stopped rows grey and struck through. `Helpers.gs`: a strict list
  dropdown (`v.strict`). `Main.gs`: the menu item.
- `QA.gs` 6c: each entry, the category block (figures and order) and the
  total line against the JavaScript. `Export.gs`: the snapshot lists the
  strategies, the totals by category and each change.
- `BUILD_VERSION` 1.43.0, `SCHEMA_VERSION` 3.28. Files changed in
  `apps-script/`: `Config.gs`, `Tables.gs`, `Helpers.gs`, `QA.gs`,
  `Export.gs`, `Main.gs`. **Run Upgrade workbook** (the owner had not run
  the 1.42.0 one). Handoff: `handoffs/2026-11-27-savings-journal.json`
  (same page, updated).
- Data review: one must-fix (the sort could write over a half-typed row),
  fixed; five should-fix items done (tie order, QA checks the total line,
  strict categories, the total line under the table, real formula errors
  no longer hidden). Second review: nothing to fix.
- Tested: Node mock. In Google (scratch cells, made-up rows): the category
  formula (grouping, stopped rows, ties, empty journal; it needs
  ARRAYFORMULA around the LET, found here) and the total line's figures.
  The upgrade, the sort and Run QA still need running in the Sheet.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-27 — Savings Journal and money-saving strategies (schema 3.27)
- Why (the owner): a place on the To-Do tab (not a new tab) to keep a
  journal of money-saving changes with their estimated savings, and a list of
  the household's main strategies for saving money. The checklist "should
  never have more than 15 things on there".
- `Config.gs`: the checklist (`TABLES.TODO`) is now rows 5–19 (`fixedRows`,
  no frozen rows). New `TABLES.STRAT` (Our Money-Saving Strategies, rows
  23–32: Strategy, Changes, Saved per Year, Saved per Month, How We Do It,
  Saved Once) and `TABLES.SAVEJ` (Savings Journal, from row 37: What We
  Changed, Old Cost, New Cost, How Often, Strategy, Saving (per Year, or
  Once), Date, Notes). New list Saving Frequencies. Done? and For are a
  little wider so the journal headers fit.
- `Tables.gs`: `buildSavingsSection_` (section bars and a summary line:
  yearly and monthly savings, one-time savings, changes logged, and any
  yearly saving under no strategy); `savingsPerYear_`, `savingsTotals_`,
  `savingsUnassigned_`; a negative saving shows in red; the checklist's
  formats keep the other tables'. `emptyOldTodoRows_` empties the old
  unticked rows 20–204 once.
- `Helpers.gs`: tables that share a tab (`buildSharedTable_`,
  `tableReadEnd_`, `rulesOutsideRows_`, `growSheet_`). Fixed: the To-Do
  tab's redraw trimmed the tab to just below the checklist, which would
  have removed the new tables on every upgrade. Row shading now replaces a
  table's older shading rule after the table grew (every table).
- `Upgrade.gs`: builds the two tables on the existing tab; stops before any
  change if a to-do sits below row 19 (`todoOverflowConflict_`).
  `Main.gs`: fixed-row tables are not extended.
- `QA.gs` 6c: each journal row and each strategy against the JavaScript;
  information lines for entries under no strategy and repeated names.
  `Export.gs`: a Money-saving changes section in the AI snapshot; the review
  skill mentions it on the Goals slide.
- `BUILD_VERSION` 1.42.0, `SCHEMA_VERSION` 3.27. Files changed in
  `apps-script/`: `Config.gs`, `Tables.gs`, `Helpers.gs`, `Upgrade.gs`,
  `Main.gs`, `QA.gs`, `Export.gs`. **Run Upgrade workbook.** Handoff:
  `handoffs/2026-11-27-savings-journal.json`.
- Data review: no must-fix; four should-fix items done (savings under a
  blank or mistyped strategy are shown, one-time savings get their own
  strategy column and a clearer journal header, negative savings in red,
  wildcard characters noted for strategy names).
- Tested: Node mock (layout, separate reads, upgrade from the 200-row
  checklist, the stop for a to-do below row 19, arithmetic, snapshot). In
  Google: the Saving formula and the summary line in scratch cells. The
  upgrade and Run QA still need running in the Sheet.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-27 — To-do rows can be dragged into any order
- Why (the owner): to put the checklist in priority order by moving rows.
  The reminders box beside the checklist was merged down many rows, and
  Google Sheets does not move rows that pass through such a box.
- `Tables.gs` (`buildTodoTop_`): the reminders are now a strip in row 3,
  above the header and merged across only; the old side panel is emptied on
  upgrade. `Config.gs`: the tab's note says how to reorder. The owner's
  Sheet was changed directly the same day; nothing to run.
- `BUILD_VERSION` 1.41.1. Files changed in `apps-script/`: `Tables.gs`,
  `Config.gs`, `Reference.gs`. Layout only, no data review.
- Tested: Node mock (the strip's formula, the empty side columns). Dragging
  rows needs trying in the Sheet.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-27 — The monthly review looks at last month itself
- Why (the owner): the review deck read like averages; it should review the
  last month every time it is made.
- `Export.gs`: the AI snapshot now opens with **Month in review** (the last
  full month in detail: came in by person, spent against the month before,
  saved, debt payments, left over, by spending type, the month's flexible
  target, fees, a category table with the change, the largest purchases by
  category) and **This month so far** (the same for the month in progress).
- `skills/monthly-money-review/`: the deck always reports the last full
  month's actual figures; averages and the month before are small
  comparisons only. A tracker with no full month yet falls back to the month
  so far, labelled.
- `BUILD_VERSION` 1.41.0. Files changed in `apps-script/`: `Export.gs`,
  `Config.gs`. Nothing to run in the Sheet. The owner saves the new skill
  file over the old one.
- Data review: no must-fix; four should-fix items done: a month with
  paychecks but no bank records says spending is unknown; the month in
  progress is shown beside the full month before without a Change column,
  and a month before that began partway is flagged; the largest-purchases
  line says what it leaves out; fees are labelled as bank, card and late
  fees and net of refunds.
- Tested: Node mock (two new snapshot tests); the skill was not re-run after
  this change.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-27 — A monthly money review outside the Sheet
- Why (the owner): the monthly review should not be a tab. It should be the
  tracker's snapshot taken into a Claude project: a slide deck to review
  first, then questions back and forth as with a financial advisor.
- New `skills/monthly-money-review/` (SKILL.md and two reference files): from
  the AI snapshot it builds a deck of about ten slides, then answers
  questions from the household's own numbers, with limits on tax, legal,
  insurance and investment specifics. `skills/monthly-money-review-project-instructions.txt`
  is the text for the project's instructions. No household data in either.
- No change in `apps-script/`; nothing to run in the Sheet. Setup steps are
  in `handoffs/2026-11-27-monthly-review-project.json`.
- Tested: one run on the tracker's fictional sample data produced a
  ten-slide deck and an advisor answer; the skill was tightened from what
  that run found unclear. Not yet run on the owner's real snapshot.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-27 — The reminders box on the To-Do tab stays filled
- Why: after the owner's upgrade the Automatic reminders box on To-Do &
  Reminders was empty. It read the reminders through the name
  `REMINDERS_BOX`; rebuilding the Reminders tab removes and re-adds that
  name, which left the formula with `#REF!`. Found by the ledger checker.
- `Tables.gs` (`buildTodoTop_`): the box now reads the Reminders tab's cell
  directly. The owner's Sheet was corrected by hand the same day; nothing to
  run. `BUILD_VERSION` 1.40.1. Files changed in `apps-script/`: `Tables.gs`,
  `Config.gs`.
- Tested: Node mock (the formula). The mock does not break formulas when a
  name is removed, which is why this was not caught before the upgrade.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-27 — After the review: fewer tabs, full-month averages, goals with progress
- Why (the owner, after a review of the whole tracker): fewer tabs to look
  at; averages that were pulled down by a part month; no rows of zeros; goals
  as a plan with amounts and progress.
- **Fewer tabs.** `BACKGROUND_TABS` (`Config.gs`, 16 raw, calculated and setup
  tabs) are hidden after a build or upgrade (`applyTabVisibility_`, `Main.gs`).
  Finance Tracker → Show all tabs / Show everyday tabs only; the choice is
  kept (Script Property `TABS_SHOW_ALL`). Nothing is removed or renamed.
- **Financial Summary averages count full months only** (`FinancialSummary.gs`).
  The first full month is the month of the earliest paycheck and of the
  earliest transaction when that falls in the month's first three days,
  otherwise the month after, whichever is later (window row, H). The window
  is the last N full months before this one; the divisor is the months in
  it. Until one full month exists the figures are this month so far, and the
  titles say so. `summaryWindow_` mirrors it; QA checks the window and each
  person's average take-home. Income by Person and Children use it.
- **Month by month** lists only full months that have something recorded.
- **Goals & Progress** (schema 3.26, new table `GOALPLAN`, new list Goal
  Kinds): one row per goal (pay off a debt, or save up), naming a debt or a
  fund; Now, Left to Go, % Done with a bar, and Needed per Month are
  calculated. `goalProgress_` (`Tables.gs`) mirrors it for QA and the AI
  snapshot, which gains a Goals section. The old Goals tab is kept, hidden.
- `BUILD_VERSION` 1.40.0. Files changed in `apps-script/`: `Config.gs`,
  `Main.gs`, `Upgrade.gs`, `FinancialSummary.gs`, `Tables.gs`,
  `Dashboard.gs`, `QA.gs`, `Export.gs`, `Reference.gs`. Run Upgrade workbook.
- Data review: no must-fix; five should-fix items done: an empty workbook
  reads "no full month yet"; the flexible average also starts at the first
  full month; Needed per Month counts the payments still to come and says
  Past due after the date; a goal with no Kind shows no progress; a debt
  with no balance entered reads blank rather than paid off.
- Tested: Node mock (new tests for the window, goal progress, the formulas
  and tab visibility); on the live Sheet in scratch cells (then cleared):
  the first full month, the month list, and the debt and fund lookups.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-27 — To-Do & Reminders, the first tab
- Why (the owner): a checklist of to-dos on the first tab, the place he goes
  to see what needs doing, with the automatic reminders on the same tab.
- Schema 3.25: new table `TODO` on the new first tab **To-Do & Reminders**
  (To-Do, Done?, Date, For, Notes; a finished row turns grey and struck
  through; dates are for reference only). Beside it (`buildTodoTop_`,
  `Tables.gs`) the automatic reminders box, read from the Reminders tab.
- The Reminders tab is now hidden (no longer in `TAB_ORDER`); it still feeds
  the monthly email and Finance Tracker → Show reminders. No tab renamed.
- `BUILD_VERSION` 1.39.0. Files changed in `apps-script/`: `Config.gs`,
  `Tables.gs`, `Upgrade.gs`, `Dashboard.gs`, `Reference.gs`. Run Upgrade
  workbook (it adds the tab).
- No displayed number changes, so no data review. Tested: Node mock (tab
  order, the table, the strike-through rule, the reminders box beside it,
  the upgrade path adding the tab). The look needs checking in the Sheet.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-27 — A second check on every change to the money records
- Why (the owner): whenever something about money coming in or going out
  changes, an independent agent should double-check it: miscategorized
  rows, charges recorded twice, and so on.
- New `.claude/agents/ledger-checker.md` (runs on Sonnet). It reads the live
  Sheet only, checks the rows that changed and their neighbours against the
  owner's decisions, and reports Problems / Worth a look / Checked and fine /
  Could not check. `AGENTS.md` section 3 now requires it after every change
  to the money records; code changes still go to `data-reviewer`.
- No change in `apps-script/`; nothing to run in the Sheet.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-27 — One row per grocery item, whatever its capitals
- Why (the owner): "Blackberries" and "BLACKBERRIES" were two rows on the
  Groceries tab, each showing both together (UNIQUE tells capitals apart,
  the sums do not).
- `Groceries.gs`: What you bought and What you buy most group items by
  their lower-case name and show the spelling that is not all capitals when
  there is one. `Export.gs`: the AI snapshot's top items do the same.
- Schema 3.24: Grocery Items' Item drops spaces at either end, so "Milk" and
  "Milk " are one item too (data reviewer's suggestion).
- No number changes except that the doubled rows become one. `BUILD_VERSION`
  1.38.1. Files changed in `apps-script/`: `Groceries.gs`, `Export.gs`,
  `Config.gs`. Run Upgrade workbook (it redraws the Groceries tab).
- Data review: no must-fix; both should-fix items done (trim, tests).
- Tested: Node mock; the What you bought formula run on the live Sheet in a
  scratch cell (then cleared): Blackberries and Broccoli once each.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-27 — Charges waiting for review count as spending right away
- Why (the owner): spending read low until every bank charge was reviewed;
  charges should count at once and be categorized after review (option 1:
  counted as "Not categorized yet" while you keep reviewing on Import Staging).
- Schema 3.23: Import Staging gains **Counts as Spending?** (last column),
  TRUE for an open row (Needs Review, Needs Split, Ready) not imported yet,
  an expense or no type, money going out other than a $0 or $1 hold, not
  already on Transactions (account, date, amount), not a card or loan
  payment or a move between own accounts (by the bank's category), and not a
  bill that records itself. `WAITING_SUM_TPL` (Config.gs) adds up those rows.
- Counted as flexible spending under "Not categorized yet" in: Monthly
  Summary Spending (so Cash Remaining, Monthly Review, the Financial
  Summary month table and Spent So Far), Monthly Plan Flexible Spent, Spent
  This Week and the weekly guidance, the Spending tab (totals, Fixed vs
  flexible, a "Not categorized yet" row in the category table and in Where
  the flexible money went, lines in Spent So Far, Amount Available and Spent
  This Week, the hover lists) and the Financial Summary's flexible figure.
  Months with only waiting charges never count as "months with spending".
- QA and the AI snapshot recompute the same (`isWaitingCharge_`,
  `waitingContext_`, `waitingAsTransactions_` in Helpers.gs); QA also checks
  the new column row by row.
- `BUILD_VERSION` 1.38.0. Files changed in `apps-script/`: `Config.gs`,
  `Helpers.gs`, `Spending.gs`, `FinancialSummary.gs`, `QA.gs`, `Export.gs`,
  `Reference.gs`. Run Upgrade workbook (the bank sync waits until it runs).
- Reviewed by the data reviewer (two passes): fixed a bill that records
  itself being counted twice, a near-copy row dropping out of spending, and
  card payments counting until paired.
- Tested: Node mock (new checks for the rule, the averages and the formulas);
  on the live Sheet in scratch cells (then cleared): the sum for November and
  this week, and the new column on waiting, imported and ignored rows.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-27 — Small gas-station charges count as snacks
- Why (the owner): a purchase under $20 at a gas station is almost always
  snacks from inside, not gas.
- `Import.gs` (new `isFuelSnack_`, used by `classifyRow_`): when an Import
  Rule files a charge as Transportation / Fuel and the charge is over $1 and
  under $20, the suggestion becomes Food / Snacks (Flexible). A charge of
  exactly $1 is the hold a pump places and stays Fuel. Limits are
  `FUEL_SNACK_UNDER` and `FUEL_PREAUTH` in `Config.gs`.
- Affects only rows staged from now on; nothing already imported changes.
  No schema change, nothing to run in the Sheet.
- `BUILD_VERSION` 1.37.2. Files changed in `apps-script/`: `Import.gs`,
  `Config.gs`.
- Tested: Node mock (a $4.29 station charge becomes Snacks; $1 and $20 stay
  Fuel).
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-27 — Next Payment steps forward on its own
- Why (the owner): the nanny's next payment still read Nov 20 a week later;
  Next Payment Date on Recurring Payments is typed once and nothing moved it.
- `Helpers.gs` (new `recurNextDueExpr_`): a date that has passed steps forward
  by the bill's frequency (a week, two weeks, or 1, 3, 6 or 12 months) until
  it is today or later; with no date, the next Due Day. Used by the Spending
  tab's recurring list (`Spending.gs`) and Due in the next 14 days on
  Recurring Payments (`Tables.gs`). The typed dates are not changed.
- `BUILD_VERSION` 1.37.1. Files changed in `apps-script/`: `Helpers.gs`,
  `Spending.gs`, `Tables.gs`, `Config.gs`. Run Upgrade workbook.
- Tested: Node mock; the formula run in a scratch cell on the live Sheet
  (then cleared): the weekly bill moves to this week's day, a monthly bill
  past its date to next month.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-27 — Every other row a shade darker
- Why (the owner): alternate rows in a slightly different shade, to tell
  rows apart more easily.
- `Helpers.gs` (`addBandRule_`), `Tables.gs` (`applyTableFormats_`, used
  wherever a table's conditional formats are applied: build, upgrade, sample
  clean-up, table growth): every data table gets every other row in
  `COLORS.BAND`, added as the last conditional format so a row colored for
  a reason (over budget, deleted, needs review) keeps its color. Rows with
  an empty first column stay plain; running it again adds nothing.
- `FinancialSummary.gs`, `Spending.gs`: the same shading on the tables there
  (month by month, savings funds, debts, payroll, fees; categories,
  recurring payments, six months, averages, checklist); totals and
  person-colored rows are left as they are.
- Layout only. `BUILD_VERSION` 1.37.0. Files changed in `apps-script/`:
  `Helpers.gs`, `Tables.gs`, `Main.gs`, `Upgrade.gs`, `FinancialSummary.gs`,
  `Spending.gs`, `Config.gs`. Run Upgrade workbook.
- Tested: Node mock (the rule is last, and added once). The look needs
  checking in the Sheet.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-27 — Utilities in Fixed Costs from the same month last year
- Why (the owner): gas and electric change with the season, so Fixed Costs
  should use the same month a year back, not the 12-month average.
- `FinancialSummary.gs` (new `utilitiesFixed_`): each utility counts its
  bill due in the same month last year; a utility with no bill that month
  (water billed every few months, a bill that moved) counts its own 12-month
  average. The line is named with that month. `QA.gs` and
  the AI snapshot (`Export.gs`) follow.
- In the Sheet (done by Claude, with the owner): a rent share sent between
  the two of them was changed to a Transfer and the full month's rent,
  paid from an unconnected account, entered by hand.
- `BUILD_VERSION` 1.36.4. Files changed in `apps-script/`:
  `FinancialSummary.gs`, `QA.gs`, `Export.gs`, `Config.gs`. Run Upgrade
  workbook.
- Tested: Node with fictional bills; the formula run in a scratch cell on the
  live Sheet (then cleared). Data review: see the pull request.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-27 — Planned savings shown inside Fixed Costs
- Why (the owner): planned savings should be listed with fixed or flexible;
  the transfer goes out every month like a bill.
- `FinancialSummary.gs`: Fixed Costs = bills + debt payments + utilities
  (average) + planned savings (Planned Monthly on Savings & Reserves), with
  its own line; Likely Left Over = coming in − fixed costs − flexible (the
  same amount as in 1.36.0, savings now counted inside fixed). `QA.gs` and
  the AI snapshot (`Export.gs`) follow.
- `BUILD_VERSION` 1.36.3. Files changed in `apps-script/`:
  `FinancialSummary.gs`, `QA.gs`, `Export.gs`, `Config.gs`. Run Upgrade
  workbook.
- Tested: Node mock. Data review: see the pull request.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-27 — Dotted lines in the boxes; bigger text; cards beside the accounts
- Why (the owner): match each name to its amount more easily; the amounts
  sat against the box edge and looked cut off; the tabs had grown a bit too
  wide; the normal text could be a little bigger; the credit card table sat
  one empty column away from the accounts.
- `Helpers.gs` (`putBoxLines_`): a dotted line runs from each name to its
  amount (dots after the name and before the amount, each clipped at its
  cell edge); a caption line starts with ~ and gets no dots; a little space
  keeps text off the box edges; the lines are 11 pt.
- `FinancialSummary.gs`, `Spending.gs`: columns back to about 1,235 px in all
  (between 1.36.0 and 1.36.1); normal text 11 pt.
- `Dashboard.gs` (accounts block): the credit card table moves to E:H, right
  beside the accounts. `QA.gs` reads the card amounts from the new column.
- Layout only. `BUILD_VERSION` 1.36.2. Files changed in `apps-script/`:
  `Helpers.gs`, `FinancialSummary.gs`, `Spending.gs`, `Dashboard.gs`, `QA.gs`,
  `Config.gs`. Run Upgrade workbook.
- Tested: Node mock; the dotted-line formula was run in a scratch cell on the
  live Sheet (then cleared). The look needs checking in the Sheet.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-26 — Wider Financial Summary and Spending tabs
- Why (the owner): some text in the boxes was cut off, and the tabs used
  only part of the screen.
- `FinancialSummary.gs` and `Spending.gs`: the nine columns are about 30%
  wider (about 1,380 px in all, from about 1,080). Layout only.
  `BUILD_VERSION` 1.36.1. Files changed in `apps-script/`:
  `FinancialSummary.gs`, `Spending.gs`, `Config.gs`. Run Upgrade workbook.
- Tested: Node mock. The look needs checking in the Sheet.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-26 — Explanations become hover notes; left over takes out planned savings
- Why (the owner): as little to read on each tab as possible now that the
  boxes list their parts; and left over should be money that is truly free.
- Hover notes (`Helpers.gs` `hoverNote_`): every explanation line on the
  Financial Summary and the Spending tab is now a note on its section title
  (the tab title, each box title, Month by month, Savings & Reserves, Debts,
  Credit Scores, Children, Fees, Net worth, Average spending, the accounts
  block in `Dashboard.gs`). Their rows are left empty and short; the debt
  row shows only PSLF counts once there are any. The calculated helper rows
  (Financial Summary window, Spending Compare with window) are hidden.
- `FinancialSummary.gs`: Likely Left Over = coming in − fixed − planned
  savings (Planned Monthly on Savings & Reserves) − flexible, with its own
  line, as the Monthly Plan already does. `QA.gs` and the AI snapshot
  (`Export.gs`) follow.
- `Spending.gs`: the line showing how the flexible figure is reached moves
  into the Amount Available box, one step per line.
- `BUILD_VERSION` 1.36.0. Files changed in `apps-script/`: `Helpers.gs`,
  `FinancialSummary.gs`, `Spending.gs`, `Dashboard.gs`, `QA.gs`, `Export.gs`,
  `Config.gs`. Run Upgrade workbook.
- Tested: Node mock. Data review: see the pull request.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-26 — Debt list: Next Due from the Due Day
- Why (the owner): Next Due on the Financial Summary's debt list was blank
  for the car loan and the tax debt; only cards get the date from the bank
  feed. The car payment is due on the same day every month.
- `FinancialSummary.gs` (debt list): the feed's Next Payment Due while it is
  today or later; otherwise the next time the Due Day comes round (this
  month if not yet past, else next month; the last day in a short month).
  Display only. `BUILD_VERSION` 1.35.1. Files changed in `apps-script/`:
  `FinancialSummary.gs`, `Config.gs`. Run Upgrade workbook (it rebuilds the
  Financial Summary).
- Tested: Node mock; the formula run on the live Sheet in a scratch cell
  (then cleared): car loan Dec 2, card Dec 14 from the feed, tax debt
  Dec 15, rows without a due day blank.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-26 — Summary boxes list what makes up each number (option A)
- Why (the owner): pick from three mockups; option A, a little smaller than
  1.34.1, with what makes up each number listed one item per line instead
  of one long line, and darker text underneath.
- `Helpers.gs` (`putBoxLines_`, `boxLinesHeight_`): under a box, two cells
  side by side, the names (left) and the amounts (right), each one line per
  item, so every amount sits beside its name. No rows move.
- `FinancialSummary.gs`: Coming In by person; Fixed Costs as bills, debt
  payments, utilities; Flexible as Everyday (Flexible), Planned irregular,
  Unexpected, Not marked yet, and the months averaged; Likely Left Over as
  coming in − fixed − flexible (marked provisional before the first full
  month) and the planned savings it includes. Columns C/D widened a little.
- `Spending.gs`: Expected Take-Home by paycheck (then any adjustment, then
  what has landed so far); Spent So Far with last month and the typical
  month; Fixed vs flexible and Needs vs wants with a Not marked yet line;
  Recurring bills by group, largest first (a No group line when needed),
  active and paid counts; the three weekly boxes likewise.
- `Config.gs`: `COLORS.BOX_LINES` (darker line text); numbers 18–20 pt,
  labels 11 pt, lines 10 pt. `BUILD_VERSION` 1.35.0.
- Files changed in `apps-script/`: `Helpers.gs`, `FinancialSummary.gs`,
  `Spending.gs`, `Config.gs`. Run Upgrade workbook.
- Tested: Node mock (names and amounts have the same lines in every box);
  every new formula was also run in scratch cells on the live Sheet and read
  back (then cleared): all calculated and lined up. Data review: Must fix
  items (landed vs total, room for new lines, Everyday wording and the
  provisional mark) and Should fix items done; re-reviewed.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-26 — One-off pay never becomes a regular paycheck
- Why (the owner): a one-off side job entered on Income (Income Type Side
  Income) made `ensureExpectedIncome_` create an active Expected Income row,
  guessed biweekly, which raised Coming In and the month's expected
  take-home. "That's just random."
- `ExpectedIncome.gs` (new `isRegularIncomeType_`, `ONE_OFF_INCOME_TYPES`):
  Side Income, Bonus, Reimbursement and Other (any capitals) no longer start
  an Expected Income row; Salary, Hourly Wages, Commission, a blank type or a
  hand-typed type still do. The pay still counts on Income as money that
  landed. Skipped sources are named in the Upgrade report (`Upgrade.gs`) and
  after an Income paste (`PasteImport.gs`), so a regular one can be added by
  hand.
- In the Sheet (done by Claude, with the owner's say-so): the row already
  created for the side job was switched off and kept, so it is not made again.
- `BUILD_VERSION` 1.34.2. Files changed in `apps-script/`: `ExpectedIncome.gs`,
  `Upgrade.gs`, `PasteImport.gs`, `Config.gs`. Nothing to run.
- Tested: Node with fictional one-off rows (none created, both named). Data
  review: no Must fix; both Should fix items (capitals; say what was skipped)
  done. Recommendation for the owner: keep Commission as regular.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-26 — Bigger summary boxes; Fixed vs flexible says what it counts
- Why (the owner): the boxes were hard to read, and the Spending tab's
  "Fixed vs flexible" (spent so far this month) was easy to mix up with the
  Financial Summary's Fixed Costs (a typical month).
- `Spending.gs`: Expected Take-Home, Spent So Far, the three tiles and the
  three Current Flexible Spending boxes get bigger numbers (22–26 pt), bigger
  labels (12 pt) and description lines (10 pt), and taller rows. The Fixed vs
  flexible line now reads "spent so far in <month>: fixed = bills and
  subscriptions, flexible = everyday spending · also planned irregular …,
  unexpected … · typical …". The line under the cards is 10 pt.
- `FinancialSummary.gs`: the four cards get the same larger sizes; the line
  under them is 10 pt.
- No number changes (layout and wording only, so no data review).
  `BUILD_VERSION` 1.34.1. Files changed in `apps-script/`: `Spending.gs`,
  `FinancialSummary.gs`, `Config.gs`. Run Upgrade workbook (it rebuilds both
  tabs and keeps the Month, Compare with and months settings).
- Tested: Node mock (structure and formulas). The look needs checking in
  the Sheet.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-25 — Twice-a-month paychecks on the days they land
- Why (the owner): a household member's paycheck always lands on the 1st and
  the 15th; Expected Income had it as Biweekly, and the calendar put every
  Semimonthly paycheck on the 15th and the last day.
- `Config.gs`: Expected Income gains **Paydays (days of month)** at the end
  (text, e.g. `1, 15`; blank = the 15th and the last day). Schema 3.22,
  `BUILD_VERSION` 1.34.0. Delivered by `upgradeWorkbook` (appends the column).
- `CalendarMath.html` (`calSemiDays_`, `calSemiPaydays_`, the paycheck block
  of `calendarMonth_`, `calNextPayday_`) and `Calendar.gs` (CAL_COLUMNS): a
  Semimonthly paycheck lands on its Paydays; one on a Saturday or Sunday on
  the Friday before, also when that is the month before (a Sunday 1st is
  paid on the Friday before it). This now also applies to blank Paydays (the
  15th and the last day used to stay on a weekend). Two days that fall
  together in a short month are one payday. Bank holidays are not moved; a
  paycheck paid a day or two early still matches within 3 days.
- Unchanged on purpose: the Monthly Plan, Spending tab and Expected Income
  keep counting a Semimonthly paycheck as 2 a month (a typical month); the
  calendar shows when the money arrives, so a month whose 1st falls on a
  weekend shows 3 paychecks and the next one 1.
- In the Sheet: the owner runs Upgrade workbook; Claude then sets the
  paycheck to Semimonthly with Paydays `1, 15`.
- Files changed in `apps-script/`: `Config.gs`, `Calendar.gs`,
  `CalendarMath.html`. Run Finance Tracker → Upgrade workbook (keeps data).
- Tested: Node with fictional paychecks (weekend 1st and 15th, Sunday 1st
  paid in the month before, blank Paydays, two days in February, next
  payday). Data review: no Must fix; its two Should fix items (same-day
  paydays; holidays) are fixed or noted.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-21 — Edits carry over when a pending charge posts
- Why (the owner): when a bank replaced an edited pending charge with its
  posted copy, the edits (a category, a receipt link) were lost, because
  some banks remove the pending copy and send the posted one as new without
  saying which pending charge it replaces.
- `Import.gs` (`ingestItems_`, new `findReplacedPending_` and
  `restoreImportedTx_`): a posted charge with no link takes over the pending
  copy already imported on the same account, for the same amount to the
  cent, from 7 days before to 1 day after (closest date; two equally close:
  none). The posted charge updates that transaction (date, status, amount),
  so its category, notes, split and receipt link stay; a pending copy the
  bank had already removed is restored (a split parent whose children went
  with it is one row again, so its receipt splits it again). A different
  amount is still a new charge.
- In the Sheet (done by Claude): the edits lost this way on two earlier
  charges were put back by hand; purchases from an old, unconnected
  checking account were entered from their receipts under a new account
  so they count in monthly spending.
- `BUILD_VERSION` 1.33.2. Files changed in `apps-script/`: `Import.gs`,
  `Config.gs`. Nothing to run.
- Tested: Node with fictional charges (posted before and after the pending
  copy is removed; a different amount). Bank-feed import logic only, so no
  data review.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-21 — Rules never make money coming in an expense; wording; first receipts
- Why (the owner): money moved back into checking from an investment app
  matched that app's subscription rule (an Expense rule) and was imported as
  spending.
- `Import.gs` (`classifyRow_`): a rule for money going out (Expense, Savings,
  Debt Payment) is not used for money coming in on a bank account (the row
  waits for review); on a card, money back from a shop with an Expense rule
  is a Refund in the rule's category, for review.
- Wording (the owner agreed): Grocery Items, Start Here and the Groceries
  description no longer say Costco only; Start Here gains a Receipts line.
  `Reference.gs`, `Config.gs` (Grocery Items note), `Groceries.gs` (comment).
- In the Sheet (done by Claude, details there, not here): the wrongly
  imported row changed to a Transfer; the Target → groceries rule turned
  off, so Target charges wait for a receipt or review; Card Last 4 filled
  in; the first receipts from photos entered on Receipts (and their grocery
  items on Grocery Items), waiting for the next sync to split their
  charges; the Grocery Items description updated on the tab.
- `BUILD_VERSION` 1.33.1. Files changed in `apps-script/`: `Import.gs`,
  `Reference.gs`, `Config.gs`, `Groceries.gs`. Run Upgrade workbook (redraws
  Start Here) whenever convenient.
- Tested: Node with fictional rows (rule direction on checking and a card;
  full suite). Imports and wording only, so no data review.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-21 — Receipt photos split their card charges (RECEIPT blocks)
- Why (the owner, through the receipt-photo chat): send receipt photos, get
  one Paste Import block that does everything: grocery receipts itemized on
  Grocery Items and their charge categorized or split; other receipts just
  split into Category pieces; returns as refunds in the original category.
- New `Receipts.gs`; Paste Import accepts `HFT-IMPORT v1 RECEIPT` (one row
  per receipt line: tripKey, date, time, store, location, account,
  receiptTotal, itemNo, receiptName, qty, unitPrice, amount, discount,
  taxCode, category, subcategory, itemize, notes). Each receipt (tripKey) is
  checked (lines + tax = total, a real Category pair, a known account);
  one that fails is left out and named (CHECK), the others go on.
- New tab **Receipts** (schema 3.21): one row per Category piece, Status
  Waiting / Matched / Check. Accounts gets **Card Last 4 (receipts)**, so a
  receipt can name its card by the last 4 digits (kept only in the Sheet).
  Itemized lines go to Grocery Items (Source Receipt photo, Item # STORE-
  number; Costco as printed) and new item numbers to Grocery Item Names.
- Matching (`matchReceipts_`, right after the import and with every sync and
  upgrade): same account, the receipt total, from the day before the receipt
  to 5 days after (10 for a return), on Import Staging (posted and waiting;
  a pending copy is never used) or Transactions (not split, not tied to a
  receipt). One piece: the charge is categorized; several: it becomes a
  Split Parent with one child per piece, the sales tax spread over the
  taxed lines in proportion, any rounding cent on the largest piece. A
  return (negative total) becomes Refund rows. Two equal fits, or no charge
  after 3 weeks: Check. A Grocery Items trip from a RECEIPT block is left to
  this job, never split again by the grocery job.
- After the data review: a pending charge in Transactions is never matched
  (it can still change amount); staged transfers, card payments and paired
  rows are never taken for a receipt's charge; two Waiting receipts on one
  account with the same total wait until each has a charge, then go in date
  order; a fully discounted itemized line is accepted (Grocery Items only);
  error messages name the line. `Import.gs`: when the bank removes a split
  charge, or posts it at another amount, its split children are
  soft-deleted (`releaseSplitCharge_`, for receipt and grocery splits
  alike), the charge is one row again, and its receipt goes back to Waiting
  (removed) or Check (new amount).
- `BUILD_VERSION` 1.33.0. Files changed in `apps-script/`: `Receipts.gs`
  (new), `PasteImport.gs`, `Groceries.gs`, `Import.gs`, `Plaid.gs`,
  `Upgrade.gs`, `Tables.gs`, `Config.gs`. Run **Upgrade workbook** once; then fill in Card
  Last 4 on Accounts (or Claude does).
- Tested: Node with fictional data (tax spread, exact sums, accounts by last
  4, item numbers; the full import on the mock workbook: a staged charge with
  a pending copy, a three-way split, an itemized grocery trip, a return, a
  receipt that does not add up, the same block twice). Not yet run in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-19 — Calendar list: day, this week, whole month
- Why (the owner): the list on the right should show the week he is on or
  the whole month; then: clicking a day is still the only way to see a busy
  day in full.
- `CalendarDialog.html`: three tabs above the list. **This week** (opens
  first): Monday to Sunday of the selected day, grouped by day; labelled
  "This week" for the current week, else "Week of …". **Day** (named for the
  day, for example "Fri, Nov 20"): everything on the clicked day; clicking a
  day opens it. **Whole month** as before. No numbers change.
- `BUILD_VERSION` 1.32.1. Files changed in `apps-script/`: `CalendarDialog.html`,
  `Config.gs`. Nothing to run: reload the Sheet.
- Tested: Node test suite; the pop-up rendered with fictional data (week
  list on opening, day list after a click). Display only, so no data review.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-19 — Savings transfers on the calendar (the Roth IRA)
- Why (the owner): the weekly Roth IRA transfer was not on the calendar; it
  is "transferred from my checking account so it is money coming out that I
  have to plan", and should be clear on the calendar.
- `CalendarMath.html`: each fund on Savings & Reserves with a Planned
  Monthly is placed on the schedule its recent Savings transactions follow
  (weekly, every two weeks or monthly, from the newest one, at its amount;
  the Roth IRA: $50 every Monday). A Savings transaction to the fund near
  the date marks it paid. It is counted with the bills (Bills, Still owe);
  the month box says "incl. $X savings" and each week box has an "incl.
  savings" line. A fund with no transfers yet is listed as not placed.
  After the data review, the schedule is learnt carefully: from the most
  common recent amount (an extra deposit shows as paid but does not move the
  schedule); one transfer is read against Planned Monthly (about the same:
  monthly; about a quarter: weekly); nothing is projected before the first
  transfer, after the transfers stop, for irregular deposits (every three
  months), far above Planned Monthly, or for a Funded fund. A fund's
  transfers are never taken by a Recurring Payments bill. A missed transfer
  reads "Transfer not seen yet"; paid transfers stay purple. A raised amount
  is used as soon as two transfers in a row agree, and a transfer on its
  usual day pays it whatever its amount.
  `CalendarDialog.html`: savings transfers are purple, with a legend entry.
  `Calendar.gs`: the pop-up gets Savings & Reserves (ID, name, Planned
  Monthly) and each transaction's Fund ID. The Monthly Plan is unchanged (it
  already sets the Planned Monthly aside as planned savings).
- `BUILD_VERSION` 1.32.0. Files changed in `apps-script/`: `CalendarMath.html`,
  `CalendarDialog.html`, `Calendar.gs`, `Config.gs`. Nothing to run: reload
  the Sheet.
- Tested: Node (weekly and monthly funds, paid and due, totals, week boxes,
  a fund with no transfers; the pop-up data still gives the same calendar);
  the pop-up rendered with fictional data. Not yet seen in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-17 — Bills with no set day; the haircut
- Why (the owner): a haircut every month, about $55 with tip, paid with the
  card on a different day each month at Local's Barber.
- In the Sheet (done by Claude): Recurring Payments REC-015 "Haircut (Local's
  Barber)", $55 monthly, Personal → Haircuts & Grooming, Elan card, no Due
  Day, **inactive**: the owner then chose to keep the haircut as flexible
  spending and off the calendar unless he gives a date, so it is not
  counted as a bill. Import Rule RULE-028 (BARBER → Personal → Haircuts &
  Grooming, Flexible, auto-import). The Matches formula on Import Rules was put back in three rows
  where it had been replaced by a number (RULE-002, RULE-027, RULE-028).
- `CalendarMath.html`: a monthly bill with no Due Day is due some day that
  month: shown on the month's last day, paid by a payment on any day of it;
  a Next Payment Date in that month places it on that day, still matched
  over the whole month (after the data review: a guessed date can no longer
  leave it late, and one payment never pays two months). On a card with a
  due day, a charge of about the same amount counts for such a bill only if
  its description shares a word with the bill's name. A bill with no
  amount and no day stays in "Not on the calendar". A bill with no Category
  is never matched to a payment (it could take an uncategorized card
  payment).
- `BUILD_VERSION` 1.31.1. Files changed in `apps-script/`: `CalendarMath.html`,
  `Config.gs`. Nothing to run: reload the Sheet.
- Tested: Node (any-day bill paid, due, placed by Next Payment Date; no
  category, no amount). Not yet seen in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-17 — Change a bill for one week from the calendar
- Why (the owner): "nanny is 300 this week, but she called in sick probably
  for 2 days … I want to enter a new number, and then that will update the
  rest of the tracker"; one week only, and the month's plan should follow,
  "because this means we'll have more money than we had anticipated".
- `Config.gs`: new table **Bill Changes** (new tab, after Recurring
  Payments; schema 3.20): Change ID, Recurring ID, Bill, Bill Date, Month,
  Usual Amount, New Amount, Difference, Notes, Created At, Is Deleted,
  Deleted At. Monthly Plan **Bills** adds that month's Difference (not
  deleted), so Flexible Target, Amount Available and the Spending tab show
  the extra money. Recurring Payments and other weeks do not change.
- `Calendar.gs`: `saveBillChange`, `undoBillChange` (an active bill outside
  the Loans group; changing a date again, or going back to usual, ticks Is
  Deleted on the earlier row, nothing is removed); the pop-up gets the
  changes when it opens. `CalendarMath.html`: the changed date shows the new
  amount and why; totals and week boxes follow. `CalendarDialog.html`:
  **Change amount** and **Back to usual** under a bill in the day or month
  list. `Tables.gs`: the tab is built with the core tables; undone changes
  are greyed and struck through.
- After the data review: the Monthly Plan counts a change only while its
  bill is active and outside Loans; Difference is measured from the bill's
  amount on Recurring Payments now (so a later price change stays right); a
  week changed to $0 shows "Nothing due this time", never late; the Spending
  tab's flexible line says when bills include one-week changes; `QA.gs`
  checks each month's Bills (recurring + changes) and lists changes not
  counted or saved at another amount.
- `BUILD_VERSION` 1.31.0. Files changed in `apps-script/`: `Config.gs`,
  `Calendar.gs`, `CalendarMath.html`, `CalendarDialog.html`, `Tables.gs`,
  `Spending.gs`, `QA.gs`.
  Run **Upgrade workbook** once (adds the tab and updates the Monthly Plan's
  Bills formula).
- Tested: Node (calendar amounts, save/change/undo on the mock workbook,
  refusals, the plan formula, 34 tabs); the pop-up rendered with fictional
  data. Not yet seen in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-17 — Calendar: coloured month boxes, larger text
- Why (the owner): colour the four boxes at the top (two greens for money
  coming in, pink for bills, orange for what is still owed) and make the
  text and numbers larger, as the pop-up was hard to read.
- `CalendarDialog.html`: the boxes are coloured (Coming in this month,
  green; Still coming in, light green; Bills this month, pink; Still owe,
  orange); their numbers are larger (20px) and all other text is about 2px
  larger (days, chips, week boxes, lists, notes). `Calendar.gs`: the pop-up
  is 1260 × 780 (was 1180 × 720) to make room. No numbers change.
- `BUILD_VERSION` 1.30.2. Files changed in `apps-script/`: `CalendarDialog.html`,
  `Calendar.gs`, `Config.gs`. Nothing to run: reload the Sheet.
- Tested: Node test suite; the pop-up rendered with fictional data. Display
  only, so no data review.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-17 — Calendar wording: coming in, bills, still owe
- Why (the owner): "pay" and "to pay" were confusing; clearer words for what
  is coming in versus what is owed; "owe" works better than "pay".
- `CalendarDialog.html`: the month boxes read **Coming in this month**
  (received + expected), **Still coming in**, **Bills this month** and
  **Still owe**; each week box reads **Coming in** (green), **Bills** and
  **Still owe** (red); the week column is a little wider so the words fit on
  one line. `CalendarMath.html`: the card item is **Owed on Elan Credit
  Card** (chip "Elan owed"); the note under the calendar says "Owed on …,
  due on your next payday". No numbers change.
- `BUILD_VERSION` 1.30.1. Files changed in `apps-script/`: `CalendarDialog.html`,
  `CalendarMath.html`, `Config.gs`. Nothing to run: reload the Sheet.
- Tested: Node test suite; the pop-up rendered with fictional data. Wording
  only, so no data review.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-17 — Card balance on the next payday
- Why (the owner): the $1,243 already paid on the Elan card still counted in
  that week's bills, while the $771.61 actually owed did not; the card is
  paid off from whichever paycheck has the money that week, sometimes a
  week later; payments already made should be faded notes.
- `CalendarMath.html`: for a card with a Payment Due Day, what is owed on it
  now (posted balance plus pending charges) is a bill on the next payday
  from today (any paycheck on Expected Income; the due date when no payday
  is known). If it is not paid that week, it moves on to the next payday by
  itself. Payments already made show on their day as faded notes, not
  counted; the due date is a reminder, not counted. A bill charged to the
  card is inside the balance once its charge is seen (a matching transaction,
  or a charge on the card in Import Staging within 10% of the amount):
  faded, not counted. Until then it counts in its own week, late once its
  day has passed. After the data review: decided by whether the charge was
  seen, not by date (a bill charged a day early was counted twice; one never
  charged was dropped); the footer names the payoff (amount, balance date,
  payday) in every month; past months say card spending is not counted.
  Each card charge is used for one bill only: a charge already filed under a
  card bill's category belongs to that bill, and otherwise a charge whose
  description shares a word with the bill's name is preferred. The old monthly card payment (on the due date,
  estimated from recent payments) is gone. New `calNextPayday_` and
  `calPayAnchorFor_` (shared with the paychecks).
- `CalendarDialog.html`: a note explains the card; in a crowded day box,
  what still needs paying shows first. `Config.gs`: the Payment Due Day
  note describes the new behaviour.
- `BUILD_VERSION` 1.30.0. Files changed in `apps-script/`: `CalendarMath.html`,
  `CalendarDialog.html`, `Config.gs`. Nothing to run: reload the Sheet.
- Tested: Node (payoff on the next payday, payments as notes, due-date
  reminder, charged bills inside the balance, no payday known); the pop-up
  run in a browser with fictional data. Not yet seen in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-17 — Weekly totals on the calendar
- Why (the owner): a total of the bills due each week; "let's try it on every
  row"; weeks start on Monday.
- `CalendarMath.html`: the grid runs Monday to Sunday (as the Spending tab's
  weekly guidance counts weeks). New `calWeekTotals_` (pure): for each row,
  bills due (childcare and card payments included; bills charged to a card
  with a due day are inside its card payment), still to pay (not paid or
  ticked, less any part paid; an unpaid bill over a month old is history),
  and pay (received plus expected). Days of the next or last month count
  with their own figures. The month totals use the same helpers
  (`calIsBill_`, `calSettled_`, `calStillOwed_`) and are unchanged.
- `CalendarDialog.html`: a Week column at the end of each row; the current
  week is outlined and labelled "This week". `Calendar.gs`: the pop-up is
  1180 wide (was 1060) to make room.
- `BUILD_VERSION` 1.29.0. Files changed in `apps-script/`: `CalendarMath.html`,
  `CalendarDialog.html`, `Calendar.gs`, `Config.gs`. Nothing to run: reload
  the Sheet.
- Tested: Node (Monday grid, weekly totals, history left out); the pop-up
  run in a browser with fictional data. Not yet seen in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-17 — Faster calendar
- Why (the owner): "it is very slow when I pull it up".
- Before: the pop-up opened empty, then asked the Sheet for the month (eight
  tables read), and read all eight again for every arrow click and tick.
- Now `Calendar.gs` (`calendarPayload_`) reads the tables once while the
  pop-up opens, trims them to the columns the calendar uses, works out what
  is owed on each card with a due day, and hands it all to the page. The
  arithmetic moved unchanged to the new `CalendarMath.html`, which the
  pop-up includes (as the Payoff planner does with `PayoffMath.html`), so
  months and ticks are worked out in the pop-up at once; a tick is saved in
  the background (and undone on screen if saving fails). A toast says the
  calendar is opening.
- `BUILD_VERSION` 1.28.3. Files changed in `apps-script/`: `Calendar.gs`,
  `CalendarMath.html` (new), `CalendarDialog.html`, `Config.gs`. Nothing to
  run: reload the Sheet.
- Tested: Node (the pop-up's copy of the data gives the same calendar as
  reading the tables, five months checked); the pop-up run in a browser with
  fictional data (month change and tick with no trip to the Sheet). Not yet
  seen in Google. No numbers change, so no data review.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-17 — Calendar menu item renamed
- Why (the owner): the menu item should just say "Calendar" with a calendar
  emoji.
- `Main.gs`: Finance Tracker → **📅 Calendar** (was "Bills & paychecks
  calendar…"); the pop-up is unchanged. `BUILD_VERSION` 1.28.2. Files
  changed in `apps-script/`: `Main.gs`, `Calendar.gs` (comments),
  `Config.gs`. Nothing to run: reload the Sheet.
- Tested: Node test suite. Wording only, so no data review.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-16 — Calendar shows the days around the month
- Why (the owner): the grey boxes after the 30th should show the next days;
  "we always show the days for the upcoming week".
- `Calendar.gs` (`calendarView_`, pure): the grid's days before the 1st and
  after the last day show their own bills and paychecks (worked out for their
  own month), and in the current month the grid always reaches 7 days past
  today, adding a row when needed. The totals stay this month's.
  `CalendarDialog.html`: those days are shaded, the first one is labelled
  with its month ("Dec 1"), and they can be clicked and ticked like any day.
- `BUILD_VERSION` 1.28.1. Files changed in `apps-script/`: `Calendar.gs`,
  `CalendarDialog.html`, `Config.gs`. Nothing to run: reload the Sheet.
- Tested: Node (grid range, neighbouring items, totals unchanged); the
  pop-up rendered with fictional data. Not yet seen in Google. No numbers
  change, so no data review.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-16 — Card payments on the calendar
- Why (the owner): "credit card payments should land on the tracker"; the
  Elan payment is due on the 16th; "what I owe on the card now is fine"; the
  reviewer's suggestions 1 (late Venmo childcare) and 2 (card bills counted
  once) approved.
- `Config.gs`: Accounts gets **Payment Due Day** (appended, column R; schema
  3.19). `Calendar.gs`: a credit card with a Payment Due Day shows its
  payment on that day at what is owed on it now (posted balance plus pending
  charges, as on the Financial Summary) until a payment to the card is seen
  in Import Staging (since the previous due date, up to 3 days late), then
  the amount paid. Bills charged to that card still show on their own days,
  faded, and are counted once, inside the card payment.
  After the data review: a payment is a money-in row labelled Transfer or
  Debt Payment (or paired with checking); the description is used only for
  a row with no type yet, never for a refund. This cycle's payment shows the
  larger of what is owed now and the month's bills charged to the card; a
  later month uses the average of the card payments in the last 3 months
  instead of repeating the owed-now figure. A paid card payment says how
  much was paid. The not-seen count covers only bills in the totals. The card's Debts
  minimum, if any, is not shown as well. A weekly bill's payment counts for
  the date before it, up to 5 days late (1 day early); biweekly 10 late, 3
  early. `CalendarDialog.html`: faded card-charged bills and a note.
- `Reference.gs`, `Upgrade.gs`: number-of-months settings on App Setup get a
  plain number format; a value left showing as a date (1900-01-11) is carried
  over by the upgrade as its number (12).
- `BUILD_VERSION` 1.28.0. Files changed in `apps-script/`: `Calendar.gs`,
  `CalendarDialog.html`, `Config.gs`, `Reference.gs`, `Upgrade.gs`. Run
  **Upgrade workbook** once, then type 16 in the Elan row's Payment Due Day.
- Tested: Node (card payment paid and owed, counted-once totals, late
  childcare, months setting, upgrade on an older Accounts tab). Not yet seen
  in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-16 — Bills & paychecks calendar
- Why (the owner): "a pop up calendar that shows all our upcoming bills and
  paychecks", with childcare on each Friday, paid or not paid, and a way to
  tick off something already paid that has not reached the tracker yet
  (childcare by Venmo); this month first, arrows for others.
- New `Calendar.gs` and `CalendarDialog.html`; menu item Finance Tracker →
  Bills & paychecks calendar… (`Main.gs`).
  - Bills: every active Recurring Payments row on its Due Day (monthly), or
    every week or two weeks on the weekday of its Next Payment Date (weekly
    and biweekly; else the weekday of its last payment), or every 3, 6 or 12
    months from its Next Payment Date.
  - Paychecks: each active Expected Income row, counted forward and back from
    its last pay date by its frequency; the actual take-home once it is on
    Income (within 3 days), else the typical take-home. Other pay on Income
    that month shows too.
  - Utilities: each bill on Utility Bills on its due date; for months whose
    bill has not arrived, an estimate (same month last year, else the average
    of the last 12 bills) on the usual due day, while the utility is still
    billing.
  - Debts: a card or loan with a Minimum Payment and Due Day, unless a
    Recurring Payments row with the same day and amount already covers it.
  - Paid: a Transactions payment with the bill's Category and Subcategory
    within a few days of the due date (several payments add up, as rent by
    Venmo; where bills share a category, the one within 10% of the amount);
    a Debt Payment to the debt since the last due date; a utility bill marked
    Paid. Automatic bill entries and soft-deleted rows never count.
  - After the data review: a card payment a few days late no longer also
    pays the next month; weekly bills need half their amount to show paid
    (less shows part paid); items more than a month back with nothing found
    show as history, not as still to pay; paydays count from the recent
    paycheck that fits the pay cycle best (weekly and biweekly: the most
    others a whole number of cycles away; monthly: the most common day of
    the month), so a bonus or a late deposit does not shift them; a debt named in a Recurring Payments row's notes is not shown
    twice; a utility tracked on Utility Bills is not shown again from
    Recurring Payments; clearer header labels, with the not-seen amount.
  - Ticks for "paid, not in the tracker yet" are kept in Script Properties
    (`CALENDAR_CHECKS`), change no table or total, and drop after 13 months.
  - Header: pay this month (received + expected), pay not received yet,
    bills due this month (how much is charged to cards), still to pay (with
    the amount not seen yet).
- `BUILD_VERSION` 1.27.0. Files changed in `apps-script/`: `Calendar.gs`
  (new), `CalendarDialog.html` (new), `Main.gs`, `Config.gs`. Nothing to run:
  reload the Sheet so the menu item appears.
- Tested: Node (`calendarMonth_` with fictional data: dates, paid matching,
  ticks, totals); the pop-up rendered in a browser with fictional data. Not
  yet seen in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-16 — Card amounts owed include pending charges
- Why (the owner): "add it to the total amount since that is what I will owe
  eventually".
- `Dashboard.gs` (`buildAccountsBlock_`, Financial Summary): each card's Owed
  is its posted balance plus its charges still pending at the bank, read from
  Import Staging so charges still waiting for review count too (Pending?
  ticked, not Superseded or Removed, at most 10 days old; the bank's own sign,
  so payments take away). The line beside it says how much is pending, and
  Total owed on cards includes it. The note says checking and savings are
  available balances and net worth and Debts use posted balances.
- `Export.gs`: the snapshot's card figure is labelled as posted balances.
- `Helpers.gs`: pure `cardPending_` and `CARD_PENDING_DAYS`; `QA.gs` checks
  each card against its Accounts rows plus pending charges and lists pending
  rows that never posted.
- `BUILD_VERSION` 1.26.1. Files changed in `apps-script/`: `Dashboard.gs`,
  `Helpers.gs`, `QA.gs`, `Export.gs`, `Config.gs`. Run **Upgrade workbook** once.
- Tested: Node (formula, pending sum, safety check); data review. Not yet
  seen in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-15 — AI snapshot matches the workbook again
- Why (the owner): the "Copy financial snapshot for AI" text had fallen behind
  the tabs; it should hold whatever an AI needs to answer any question.
- `Export.gs` (Finance Tracker → Copy financial snapshot for AI…):
  - Funds: a fund backed by an account shows that account's balance; other
    funds count Savings and Transfers in, Expenses and Debt Payments out
    (less Refunds), as Savings & Reserves does. Status is worked out from the
    same figure. No stray rows from "About your accounts".
  - New "How to read this" notes and a "Typical month" section with the
    Financial Summary's four cards (coming in, fixed costs, flexible average,
    likely left over).
  - Spending by category: this month to date, the last full month and a
    typical month that averages only months with spending; the first
    transaction date is stated. A month with paychecks but no transactions
    says so instead of showing the whole take-home as left over.
  - Income: paychecks counted from a bank deposit are marked "from deposit";
    gross, retirement, health and % of gross come from pay stubs only. Each
    job's latest stub deductions per paycheck are listed.
  - New Groceries section (monthly totals by Costco / other stores, alcohol
    counted with groceries; Costco food from receipts for 24 months; top 15
    items) and Utilities section (bills by month, 12-month average). No
    receipt numbers, trip IDs, locations or bank descriptions.
  - Recurring: due day and Record Automatically shown; bills total leaves
    out the Loans group (as Fixed Costs does); subscriptions & memberships
    together; rows with no amount listed as "amount unknown".
  - Debts: Household Debt is every debt (as on the Financial Summary), with
    student loans also shown apart; the table's columns line up.
  - Accounts: only accounts counted in net worth are listed (others named
    once); how each balance is kept current (bank feed, typed by hand, plus
    payroll additions); About This Account texts; cards are not listed as
    assets; the last four digits are taken off account names.
  - Dates use the Sheet's time zone (the "As of" date no longer jumps a day
    in the evening).
- `Helpers.gs`: `readTable_` honours a table's `idRegex`; new pure
  `fundCurrent_` and `fundStatus_`. `Config.gs`: Savings & Reserves has
  `idRegex: '^FUND-'` (no column change), so the reading section under the
  table is never read as funds (QA, imports and the split panel too).
  `QA.gs` uses `fundCurrent_`.
- `BUILD_VERSION` 1.26.0. Files changed in `apps-script/`: `Export.gs`,
  `Helpers.gs`, `QA.gs`, `Config.gs`. Nothing to run in the Sheet; try
  Finance Tracker → Copy financial snapshot for AI….
- After the data review: funds are no longer totalled (they are earmarks of
  money already in the account balances, and "How to read this" says so); a
  fund whose account has no balance reads "not entered" with no status;
  paydays this month count whole days, so the March clock change cannot
  drop a payday; the utilities average says how many months it covers; a
  debt balance from a linked account without a date says "linked account";
  cash-flow total savings counts payroll retirement from pay stubs only.
- Tested: Node (suite incl. new snapshot checks; safety check). Not yet seen
  in Google.

## 2026-11-15 — Parked for Bills removed completely
- Why (the owner): bills are paid from checking; nothing left over from the
  parked-money feature should stay in the tracker.
- Schema 3.18 (`Config.gs`): Savings & Reserves Contributions, Withdrawals and
  Current Amount lose their Parked for Bills branches (a fund with a Backing
  Account is that account's balance; any other fund is Starting +
  Contributions − Withdrawals). "Parked for Bills" leaves the Fund Type list;
  `RETIRED_LIST_VALUES` lets the upgrade remove it from the live list unless a
  fund still uses it (`Upgrade.gs`, `upgradeLists_`).
- `QA.gs`: the fund check matches the simpler formulas.
- `Dashboard.gs`, `FinancialSummary.gs`: the empty row left by the old
  "Savings + bill transfers" line and `FINSUM.ACCT_WITH_BILLS` are gone. The
  Financial Summary's Savings & Reserves section lists only funds that have
  an ID, so an emptied row leaves no blank line.
- `AGENTS.md`: the data reviewer checks again only when its first review
  found a Must fix item (the owner: a second pass over small adjustments is
  not worth the usage).
- In the Sheet (not in the repository): the CAR PAYMENT rule row emptied.
- `BUILD_VERSION` 1.25.0. Files changed in `apps-script/`: `Config.gs`,
  `Upgrade.gs`, `QA.gs`, `Dashboard.gs`, `FinancialSummary.gs`. Run
  **Upgrade workbook** once, then **Run QA checks**; step page
  `handoffs/2026-11-15-parked-cleanup.json`.
- Tested: Node (fund formulas, retired list value removed by the upgrade,
  Financial Summary fund list, safety check); data review. Not yet seen in
  Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-15 — Bills from checking: the parked-in-savings display is removed
- Why (the owner's decision): every bill is now paid from checking, so no
  money is parked in savings for bills.
- `Dashboard.gs` (`buildAccountsBlock_`, drawn on the Financial Summary):
  every line is the plain bank balance; the savings line no longer subtracts
  "Parked for Bills" pots, and the faded "Savings + bill transfers" row is
  written empty. Footnote updated.
- `QA.gs`: the accounts-block check compares the savings line itself with the
  savings Accounts rows.
- `Reference.gs`: Start Here wording no longer mentions parked money.
- Left in place, dormant: the "Parked for Bills" fund type and its formulas in
  `TABLES.FUNDS` (they act only on a fund of that type; none remains).
- `Config.gs`, Savings & Reserves Current Amount: a fund backed by an account
  subtracts only parked pots that still have a Fund ID, so a half-emptied
  row can never lower it (data review). Delivered by the upgrade.
- `BUILD_VERSION` 1.24.1. Files changed in `apps-script/`: `Dashboard.gs`,
  `QA.gs`, `Reference.gs`, `Config.gs`. Run **Upgrade workbook** once, then
  **Run QA checks**; step page `handoffs/2026-11-15-no-parked-bills.json`.
- In the Sheet (not in the repository): the parked car-payment fund row on
  Savings & Reserves emptied; its tag removed from the one transfer that
  carried it; the car-payment bill and rule point to checking with no fund;
  the rule that tagged CAR PAYMENT transfers into savings turned off; the
  savings account's description updated.
- Tested: Node (suite and safety check). Data review: see the pull request.
  Not yet seen in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-15 — Data reviewer agent (no change to the Sheet)
- Why (the owner's request): an expert in data to check that numbers,
  tables and graphs are calculated correctly and are the best way to show
  the data, and to give advice beyond the owner's own criteria.
- New `.claude/agents/data-reviewer.md` (runs on Sonnet; reviews and reports
  only). `AGENTS.md` section 3 asks for its review before a pull request
  whenever a displayed number, table or chart changes.
- Files changed in `apps-script/`: none. Nothing to run in the Sheet.
- Tested: Node tests and safety check pass on GitHub. In the Claude Code
  workspace one bank-connection check (`startHostedLink`, days requested 32
  instead of 31) failed, the same way on `main` without this change; it
  looks tied to the workspace clock and is worth a look in a bank-feed
  conversation. The agent has not yet reviewed a real change.

## 2026-11-15 — Grocery Charts tab; store shares; clearer heading
- Why (the owner's requests): the graphs beside the Groceries tables sat in
  odd places and the bars-plus-line view was hard to read; graphs on their
  own tab, one view each, $100 steps; each store's share of groceries; the
  heading "What you bought — the Month above" was unclear.
- New **Grocery Charts** tab (after Groceries; `buildGroceryCharts_`,
  `drawGroceryCharts_`, constants `GCHART` in `Groceries.gs`): Costco food
  each month (bars) and its 3-month average (line) for 24 months, then
  groceries at every store each month and its 3-month average for 12 months.
  Each graph's scale runs from $0 in $100 steps to the tallest value rounded
  up (`groceryChartScale_`); every sync redraws them so the scale keeps
  fitting. The numbers behind the graphs are at the bottom of the tab.
- Groceries tab: the graphs and their numbers are gone from it. The tile
  "Share of groceries by store" shows the biggest store and its percentage,
  with the other stores and theirs underneath. The item section's heading
  names the month chosen in B3.
- Shared formula pieces in `groceryFormulaParts_`.
- `BUILD_VERSION` 1.24.0. Files changed in `apps-script/`: `Groceries.gs`,
  `Config.gs`, `Main.gs`, `Upgrade.gs`, `Plaid.gs`, `Reference.gs`. Run
  **Upgrade workbook** once.
- Tested: Node (four graphs and their types, ranges and $100 scale; share
  tile and heading; tab order; safety check). The share tile's formulas were
  checked in the owner's Sheet in spare cells. The drawn graphs are not yet
  seen in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-15 — Groceries: tables read from the left
- Why (the owner's request): numbers sat on the right while column titles
  sit on the left, so they did not line up.
- `Groceries.gs`: every table on the tab (store table, what you bought, what
  you buy most, receipts, and the numbers behind the graphs) is left-aligned.
  The tiles stay centered.
- `BUILD_VERSION` 1.23.1. Files changed in `apps-script/`: `Groceries.gs`,
  `Config.gs`. Run **Upgrade workbook** once.
- Tested: Node (suite and safety check). Not yet seen in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-15 — Groceries: two graphs, a bar per month and a 3-month line
- Why (the owner's request): see trends in Costco and grocery spending.
  The owner chose bars plus a 3-month average line, Costco food only, 24
  months.
- `Groceries.gs`: to the right of the tables (column K), a combo chart of
  Costco food by month for 24 months (Food → Groceries lines on Costco
  receipts, so beer, gas and household items are left out) and one of
  groceries at every store by month for 12 months (Transactions, Food →
  Groceries; months before the first grocery transaction stay blank, and the
  3-month average uses only months with data). The numbers behind them are
  under the graphs in K:M. Charts are removed and redrawn with the tab.
- Alcohol counts as groceries (the owner: "I only drink when I eat"): the
  tab's grocery totals, store table, tiles and both graphs count Food →
  Groceries and Food → Alcohol; a new Alcohol column in the store table shows
  how much of each month's Total it was. In Transactions alcohol keeps its
  own subcategory, so it can always be separated.
- Receipt splits: the sales tax now goes to alcohol as well as non-food (both
  are taxed in Michigan); groceries are untaxed.
- `BUILD_VERSION` 1.23.0. Files changed in `apps-script/`: `Groceries.gs`,
  `Config.gs`. Run **Upgrade workbook** once.
- Tested: Node (two combo charts, ranges, formulas; safety check). The
  Costco month, Costco 3-month average and groceries 3-month formulas were
  checked in the owner's Sheet in spare cells. The drawn charts are not yet
  seen in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-15 — Groceries: the Receipts tile names its stores
- Why: the owner read "5" under the old "Costco trips" label as five Costco
  trips in November; it was one Costco trip and four Meijer and Target
  receipts.
- `Groceries.gs`: under the Receipts count, the tile lists receipts per store
  ("1 Costco · 1 Target · 3 Meijer") before the total.
- `BUILD_VERSION` 1.22.4. Files changed in `apps-script/`: `Groceries.gs`,
  `Config.gs`. Run **Upgrade workbook** once.
- Tested: Node (suite and safety check); the formula was checked in the
  owner's Sheet in a spare cell and gave the expected text.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-15 — Groceries: Typical grocery month showed #ERROR!
- Cause: the formula named a value `m0`, which Google Sheets reads as a cell
  reference and rejects (formula parse error). Seen in the owner's Sheet.
- Fix: renamed to `mstart` in `Groceries.gs`. New test: no LET or LAMBDA name
  in any formula may look like a cell reference.
- `BUILD_VERSION` 1.22.3. Files changed in `apps-script/`: `Groceries.gs`,
  `Config.gs`. Run **Upgrade workbook** once.
- Tested: Node (the new test fails on the old formula and passes on the
  fix); the parse error itself was confirmed in the Sheet.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-15 — Groceries tab: receipts from any store
- Why: the owner sent Meijer and Target receipts as well as Costco's.
- `Groceries.gs`: the tab's labels say receipts rather than Costco; the trip
  list shows Store (store and location) instead of Location. The receipt
  jobs were already store-agnostic (a charge is matched when its description
  contains the receipt's store name).
- Item numbers from stores other than Costco are kept as `STORE-number` on
  Grocery Item Names (Sheet data), so they never clash with Costco's.
- `BUILD_VERSION` 1.22.2. Files changed in `apps-script/`: `Groceries.gs`,
  `Config.gs`. Run **Upgrade workbook** once.
- Tested: Node (suite and safety check). Not yet confirmed in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-15 — About your accounts becomes a reading section
- Why (the owner's request): the section is for understanding what each
  account is and how it works, not a working table; balances and what goes in
  each paycheck change and are in the table above.
- `buildFundsGuide_`: columns Account, Type and What it is only (Balance,
  Last Updated and How it stays current removed from the section). Retirement
  accounts and the HSA, then the pension last (`FUNDS_GUIDE.TYPES` order);
  savings and investment accounts are no longer listed.
- `BUILD_VERSION` 1.22.1.
- Files changed in `apps-script/`: `Tables.gs`, `Config.gs`. Run **Upgrade
  workbook** once.
- In the Sheet (not in the repository): the About This Account texts no
  longer state amounts or contribution percentages; the Acorns account is out
  of the account and savings tables and its weekly charge counts as a
  subscription (owner, 2026-11-15) until the account is closed.
- Tested: Node (section columns, order, column F free; safety check). Not yet
  confirmed in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-15 — Groceries tab and Costco receipts
- Why (the owner's request): a grocery tab with item detail, a Costco section
  (Costco is about half of grocery spending), Costco charges split by receipt
  (groceries, household supplies, kids' supplies, gas), new trips from either
  Costco's export or a receipt photo without double counting.
- Schema 3.17: two new tables. **Grocery Items** (one row per receipt line:
  trip, date, location, item number, receipt name, quantity, prices, coupon,
  net, source, receipt number, bank charge, soft-delete columns; Item,
  Category, Subcategory and Month calculated) and **Grocery Item Names** (item
  number → readable name, category, subcategory). New list Grocery Sources.
  Delivered by the upgrade (new tabs; nothing renamed or removed).
- New **Groceries** tab (`Groceries.gs`, after Utilities): Month input (B3,
  named `GROC_MONTH`); tiles; grocery spending by store for 12 months from
  Transactions (Food → Groceries, Costco first, Other, Costco share); every
  Costco item bought in the month; the top 30 items over 12 months with
  earlier and latest price; every Costco trip with its bank charge.
- Every sync and upgrade run `refreshGroceries_`: `reconcileGroceryTrips_`
  soft-deletes the second copy of a trip (same location, day and item
  subtotal; the export copy is kept), then `splitGroceryCharges_` matches each
  trip to its card charge (a Costco expense on the trip day or up to five days
  later, between the subtotal and the subtotal plus 7%) and splits it by the
  receipt into Split Parent + children; the sales tax goes to the non-food
  parts. A one-subcategory trip (gas) sets the charge's category instead.
- `BUILD_VERSION` 1.22.0.
- Files changed in `apps-script/`: `Groceries.gs` (new), `Config.gs`,
  `Tables.gs`, `Main.gs`, `Upgrade.gs`, `Plaid.gs`, `Reference.gs` (deployed
  on merge). Run **Upgrade workbook** once; step page
  `handoffs/2026-11-15-groceries.json`.
- In the Sheet (not in the repository): Import Rule RULE-027 (COSTCO →
  groceries, auto-import, then split by receipt); after the upgrade, the
  receipt lines and item names from the owner's Costco export and receipt
  photo are written by Claude.
- Tested: Node (duplicate trips, charge matching, split amounts and tax,
  split on the mock Sheet, export replacing a photo trip without a second
  split, tab layout and formulas; safety check). Not yet confirmed in Google:
  the tab's formulas (LET/MAP/SORT spills) and a real Costco charge split.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-14 — A note at the top of "About your accounts"
- Why (the owner's request): the account descriptions are written from pay
  stubs, plan documents and published plan rules, not yet checked against
  the accounts themselves; the section should say so at the top.
- New App Setup setting **Note at the top of About your accounts**
  (`SETTING_ACCOUNTS_NOTE`, blank by default). The line under the section
  bar shows it in bold, prefixed "Note:", and stays empty when the setting
  is blank. Kept across upgrades (`readSettings_` / `restoreSettings_`).
- The section has one more row above its column headers
  (`FUNDS_GUIDE.HEAD` = 3); `eraseFundsGuide_` empties the extra row too,
  and the build resets the old borders before drawing.
- `BUILD_VERSION` 1.21.0 (schema unchanged).
- Files changed in `apps-script/`: `Tables.gs`, `Reference.gs`,
  `Upgrade.gs`, `Config.gs` (deployed on merge). Run **Upgrade workbook**
  once (it also delivers 1.20.0 if that upgrade has not run yet); step page
  `handoffs/2026-11-14-accounts-note.json`.
- In the Sheet (not in the repository): the note text and the updated
  pension description.
- Tested: Node (note formula, setting on App Setup blank by default and
  kept across upgrades, section layout; safety check). Not yet confirmed in
  Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V

## 2026-11-14 — "About your accounts" on Savings & Reserves
- Why (the owner's request): a section under the funds table to read what
  each savings, retirement and HSA account is.
- Schema 3.16: one column appended to Accounts, **About This Account**
  (plain-language description). Delivered by the upgrade.
- New section a few rows under the Savings & Reserves table
  (`buildFundsGuide_`, `FUNDS_GUIDE` in `Tables.gs`): one row per account
  of type Savings, Investment, Retirement or HSA that counts in net worth,
  plus the pension. Account, type, balance, last updated, how it stays
  current (bank feed, or typed by hand plus the per-paycheck payroll
  deposit and its employer), and "What it is" from About This Account. All
  formulas; the descriptions live on Accounts, so the section never goes
  stale. Drawn by the build and every upgrade.
- The funds table finds its end from its first calculated column (F); the
  section keeps F free of formulas (merged cells hold their formula in the
  first cell only). When the table is extended, `extendTable_` empties the
  section and draws it again under the new end (`eraseFundsGuide_`).
- `SCHEMA_VERSION` 3.16-account-about-2026-11-14, `BUILD_VERSION` 1.20.0.
- Files changed in `apps-script/`: `Tables.gs`, `Helpers.gs`, `Upgrade.gs`,
  `Config.gs`, `Reference.gs` (deployed on merge). Run **Upgrade
  workbook** once; step page `handoffs/2026-11-14-about-your-accounts.json`.
- In the Sheet (not in the repository): the descriptions were written in
  About This Account for each savings, investment, retirement and HSA
  account and the pension.
- Tested: Node (section layout and formulas, column F free, table end
  unchanged, section moves below an extended table with nothing left
  inside it; 285 checks; safety check). Not yet confirmed in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/savings-account-guide`

## 2026-11-13 — Payroll Deductions per paycheck, one group per job
- Why (the owner's request): a deduction is a share of a paycheck, so the
  Financial Summary should show what comes out of each job's paycheck. The
  old section averaged each person's deductions per month over the window
  and across all of that person's jobs, so one paycheck in a half-finished
  month read as half its size and the percentage mixed jobs together.
- What changed: the three groups are now the active Expected Income rows
  (by person, then largest typical gross; at most three). Each shows its
  latest real pay stub (rows made from a bank deposit are left out): every
  deduction per paycheck and as % of that stub's gross, with the job and
  stub date in the group heading. "Amount" is now "Per Paycheck". Income
  by Person still shows monthly averages.
- Run QA: the payroll check now compares federal tax and total with each
  job's latest stub.
- `BUILD_VERSION` 1.19.0. No schema change.
- Files changed in `apps-script/`: `FinancialSummary.gs`, `QA.gs`,
  `Reference.gs`, `Config.gs` (deployed on merge). Run **Upgrade
  workbook** once; step page `handoffs/2026-11-13-deductions-per-paycheck.json`.
- Tested: Node (formulas per job, headers; 283 checks; safety check).
  Not yet confirmed in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/deductions-per-paycheck`

## 2026-11-13 — Balance reminder every six months
- The owner wants to update the hand-typed balances (457, 401(k), HSA)
  about every six months. The default of
  `SETTING_BALANCE_REMINDER_MONTHS` is now 6 everywhere (App Setup, the
  reminder list, the Reminders tab formula, the upgrade). A value already
  set on App Setup is kept. `BUILD_VERSION` 1.18.1.
- Files changed in `apps-script/`: `Reference.gs`, `Upgrade.gs`,
  `Plaid.gs`, `Dashboard.gs`, `Config.gs` (deployed on merge). Applied by
  the pending Upgrade workbook.
- Tested: Node (default 6; the setting still overrides; suite green;
  safety check).
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/balance-reminder-six-months`

## 2026-11-13 — Reminder: update hand-typed balances every three months
- Why (the owner's choice): the 457, the 401(k) and the HSA are not
  connected to the bank feed. Payroll deposits are added per paycheck, but
  investment growth is only seen when the owner types the real balance.
- What changed: `dueReminders_()` (menu, monthly email) and the Reminders
  tab formula list each account of type Retirement, HSA or Investment that
  has no Connection ID, counts in net worth, and whose Last Updated is
  older than the setting, or that has no balance date at all. New App
  Setup setting "Balance reminder after (months, accounts typed by hand:
  retirement, HSA, investment)", default 3, named
  `SETTING_BALANCE_REMINDER_MONTHS`, kept across upgrades. The types are
  `BALANCE_REMINDER_TYPES` in `Dashboard.gs`.
- `BUILD_VERSION` 1.18.0. No table schema change; one new named range.
- Files changed in `apps-script/`: `Plaid.gs`, `Dashboard.gs`,
  `Reference.gs`, `Upgrade.gs`, `Config.gs` (deployed on merge). Run
  **Upgrade workbook** once; step page
  `handoffs/2026-11-13-payroll-per-account.json`.
- Tested: Node (due after three months or never entered; fresh,
  connected, card and excluded accounts are not; follows the setting;
  formula present; 282 checks; safety check). Not yet confirmed in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/balance-update-reminder`

## 2026-11-13 — Guard: a per-paycheck amount must be a real number
- What happened: the two Accounts columns were added to the owner's Sheet
  ahead of the upgrade and copied the date format of the column beside
  them, so the amounts read back as dates. `Number(date)` is a timestamp in
  the millions, which the next sync would have added to the balances. The
  cell format was corrected in the Sheet before any sync ran.
- Fix: `creditPayrollDeposits_` accepts only real numbers as per-paycheck
  amounts (both places the setting can live); anything else counts as
  blank. `BUILD_VERSION` 1.17.1.
- Files changed in `apps-script/`: `IncomeDeposits.gs`, `Config.gs`
  (deployed on merge). Nothing to run beyond the pending upgrade.
- Tested: Node (a date in the amount cell adds nothing; suite green;
  safety check).
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/payroll-amount-guard`

## 2026-11-13 — One paycheck can feed several accounts (HSA, 457, 401(k))
- Why: the owner's school paycheck pays into three accounts the bank feed
  cannot reach: the HSA, a 457 and a 401(k) (the stub lists the employee
  and employer amounts). The 3.14 setting on Expected Income allowed one
  account per paycheck.
- Schema 3.15: two columns appended to Accounts, **Payroll Deposit From
  (Source ID)** and **Payroll Deposit per Paycheck** (employer
  contributions included). `creditPayrollDeposits_` reads these and, as
  before, the Expected Income columns from 3.14; an account and paycheck
  set in both places counts once, with the Accounts amount. A source ID
  not on Expected Income is reported in the sync message.
- `readTable_` now reads a tab that has not had the upgrade yet (fewer
  columns than the schema) and treats the missing columns as blank, and
  `writeRows_` widens such a tab before writing. Before this, deploying a
  new column could stop the nightly sync until the owner ran the upgrade.
- `SCHEMA_VERSION` 3.15-payroll-per-account-2026-11-13, `BUILD_VERSION`
  1.17.0.
- Files changed in `apps-script/`: `Config.gs`, `Helpers.gs`,
  `IncomeDeposits.gs`, `Reference.gs` (deployed on merge). Run **Upgrade
  workbook** once; step page `handoffs/2026-11-13-payroll-per-account.json`.
- In the Sheet (not in the repository): the 457 and 401(k) were added to
  Accounts with their balances from the plan site, and the three accounts
  were given their paycheck source and per-paycheck amounts from the stub.
- Tested: Node (several accounts from one paycheck, no double count when
  set in both places, unknown source reported, a narrower tab read with
  blanks; 279 checks; safety check). Not yet confirmed in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/payroll-deposits-per-account`

## 2026-11-13 — Coffee shops tracked on their own
- Why (the owner's request): coffee at a coffee shop is a different kind
  of spending from groceries and snacks, and the owner wants to see coffee
  spending separately. It stays in the Food category.
- Taxonomy: Food / Coffee & Snacks is replaced by **Food / Coffee Shops**
  and **Food / Snacks** (both Want, Flexible). On a live workbook the
  upgrade adds the two (if missing) and unticks Active? on Coffee & Snacks;
  rows that still use it keep reading. Coffee Shops appears as its own line
  in "Where the flexible money went" on the Spending tab, with its typical
  month, and in the hover lists.
- `BUILD_VERSION` 1.16.1. No schema change (taxonomy rows only).
- Files changed in `apps-script/`: `Config.gs`, `SampleData.gs` (deployed
  on merge). The next **Upgrade workbook** applies it; nothing else to do.
- In the Sheet (not in the repository): the two Categories rows were added
  and Coffee & Snacks unticked; the coffee-shop transactions, staged rows
  and rules (Lyon Street Cafe, Wildroast) moved to Coffee Shops, and
  Nantucket Baking, the vending machine and Martha's Pizza to Snacks.
- Tested: Node (taxonomy has both, Coffee & Snacks gone, sample data and
  rule-dialog tests use Coffee Shops; 277 checks; safety check).
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/coffee-shops-and-snacks`

## 2026-11-13 — HSA balance grows with each paycheck until HealthEquity connects
- Why (the owner's request): HealthEquity will not connect to the bank feed.
  The owner will give the HSA balance once; each paycheck from one employer
  puts a set amount into the HSA through payroll, and the balance should
  follow that. Withdrawals the owner adjusts by hand.
- Schema 3.14: two columns appended to Expected Income, **Payroll Deposit
  To (Account ID)** and **Payroll Deposit per Paycheck**. Delivered by the
  upgrade; nothing renamed or reordered.
- `creditPayrollDeposits_()` (in `IncomeDeposits.gs`): for every account
  named in Payroll Deposit To that the bank feed does not update (no
  Connection ID), each paycheck on Income for that person and employer
  dated after the account's Last Updated (and not after today) adds the
  per-paycheck amount to Current Balance; Last Updated then moves to the
  newest of those pay dates, so nothing is added twice. Runs with every
  sync, the upgrade and after pasted stubs. Changes go to the Change Log.
  Pure helper `payrollDepositPlan_`.
- Typing a Current Balance by hand on an account with no Connection ID now
  sets its Last Updated to today (onEdit), so counting starts from the
  typed balance. Accounts the feed updates are not touched.
- `SCHEMA_VERSION` 3.14-payroll-deposit-2026-11-13, `BUILD_VERSION` 1.16.0.
- Files changed in `apps-script/`: `IncomeDeposits.gs`, `Config.gs`,
  `Main.gs`, `Plaid.gs`, `Upgrade.gs`, `PasteImport.gs`, `Reference.gs`
  (deployed on merge). Run **Finance Tracker → Upgrade workbook (keeps
  data)** once; step page `handoffs/2026-11-13-hsa-payroll-deposits.json`.
- In the Sheet (not in the repository): the employer's Expected Income row
  points at the HSA account with the per-paycheck amount from the stub; the
  HSA row on Accounts says how it works. The HSA balance itself is still
  to be entered.
- Tested: Node (plan rules, an account credited once per paycheck, a
  second run adds nothing, connected accounts untouched, typed balance
  resets Last Updated, columns appended; 276 checks; safety check). Not
  yet confirmed in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/payroll-deposit-to-account`

## 2026-11-13 — Fix: an empty month window counted as one month; one hover note per tile
- What happened: the two cells that count the months with spending (the
  Compare with window on Spending, row 112, and the flexible window on the
  Financial Summary, row 15) used COUNTUNIQUE over a FILTER. When the
  window holds no transactions, FILTER returns its "nothing found" error,
  and COUNTUNIQUE counts that error as one value. With transactions only
  from November, both cells read 1 instead of 0. Effects in the owner's
  Sheet: Typical Month and the tiles' typical figures showed $0 instead of
  a dash; Flexible Spending (average) on the Financial Summary showed $0
  instead of this month so far, so Likely Left Over was too high by the
  month's flexible spending.
- Fix: both cells use `IFERROR(ROWS(UNIQUE(FILTER(…))),0)`, which returns 0
  for an empty window. The test suite now fails if COUNTUNIQUE appears in
  any formula. Run QA already compares the Spending count with
  Transactions and would have reported it after a QA run.
- Hover notes: each Spending tile now carries one note, on its big number.
  The same note on the label, number and small line showed as three
  triangles and looked like three different notes.
- `BUILD_VERSION` 1.15.1. No schema change.
- Files changed in `apps-script/`: `Spending.gs`, `FinancialSummary.gs`,
  `Config.gs` (deployed on merge). Run **Finance Tracker → Upgrade
  workbook (keeps data)** once; step page
  `handoffs/2026-11-13-month-count-fix.json`.
- Tested: Node (no COUNTUNIQUE in any formula, the count cells use the new
  form, one note per tile; 272 checks; safety check). The faulty count was
  seen in the owner's Sheet (read through the Sheets connection); the fix
  is not yet confirmed there.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/fix-month-count-and-notes`

## 2026-11-12 — Financial Summary: coming in, going out, left over; one household debt figure
- Why (the owner's request): the four 3-month average cards are no longer
  needed now that the Spending tab carries the averages. The summary
  should say at a glance what comes in each month, what is typically
  spent, and what is likely left over. On debt: one household figure with
  the debts listed underneath (so the car loan shows), no student-loan
  split, keep estimated monthly interest and total minimum payments, and
  drop "Current Quarter Ends" from the Debts tab.
- Financial Summary, rows 10–13: four cards replace the averages.
  - Coming In (typical month): the sum of Typical Month Take-Home on
    Expected Income, with each person's share in the small line.
  - Fixed Costs: active Recurring Payments outside the Loans group, plus
    the Monthly Plan's debt-payment figure, plus the average gas, electric
    and water bill over the last 12 months of Utility Bills (those vary,
    so they are not on Recurring Payments).
  - Flexible Spending (average): spending not marked Fixed, averaged over
    the months among the last six full ones that have any spending. Until
    one exists it shows this month so far and says so.
  - Likely Left Over: coming in − fixed − flexible; red below zero; the
    small line says how much of it is planned savings.
  The months control for the sections further down (income by person,
  payroll deductions, children) moved to row 14, its window cells to row
  15 (`FINSUM.MONTHS_CELL` B14, `WINDOW_ROW` 15); named ranges follow.
- Financial Summary, Debts: three cards (Household Debt = every debt on
  the Debts tab, Estimated Monthly Interest, Total Minimum Payments), then
  a list of each debt with a balance or a payment (balance, rate,
  minimum, estimated interest, next due), largest first. The Student
  Loans and All Debt cards are gone. Every row below moved down 12
  (`FINSUM` constants).
- Debts tab band: four boxes (Household Debt, Estimated Monthly Interest,
  Total Minimum Payments, PSLF Progress). Household / Student Loans / All
  Debt became one total and Current Quarter Ends is removed; the upgrade
  empties the boxes that no longer exist. A loan kept on the tab with no
  balance (PSLF count only) adds nothing to the total.
- Not changed: no table, column, header or named range renamed; Monthly
  Summary, Monthly Review and the AI snapshot still keep student loans
  apart where they did.
- Run QA: the averages check is replaced by one that recomputes the four
  cards (`typicalFlexible_`, `averageUtilities_`, the tables) and compares.
- `BUILD_VERSION` 1.15.0. No schema change.
- Files changed in `apps-script/`: `FinancialSummary.gs`, `Tables.gs`,
  `QA.gs`, `Reference.gs`, `Config.gs` (deployed on merge). Run **Finance
  Tracker → Upgrade workbook (keeps data)** once; step page
  `handoffs/2026-11-12-spending-this-month.json`.
- Tested: Node (card formulas, debt section and list, Debts band incl.
  an upgrade from the seven-box band, the two pure helpers; 271 checks;
  safety check). Not yet confirmed in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/summary-in-out-left`

## 2026-11-12 — Rent counts as a fixed cost from the 1st: bills that record themselves
- Why (the owner's request): rent never changes and should show in Spending
  as a fixed amount every month. It is paid by Venmo, in one payment or
  several, and the bank description for Venmo says nothing, so no rule can
  recognise it and Housing showed only the electric bill.
- Schema 3.13: one column appended to Recurring Payments, **Record
  Automatically?** (`autoRecord`, checkbox, last column). Delivered by
  `upgradeWorkbook`; nothing renamed or reordered.
- New `RecurringAuto.gs`. `recordRecurringBills_()` handles every active
  Monthly row that is ticked:
  - on or after the due day it writes one Expense to Transactions for the
    month (the bill's Category and Subcategory, Spending Type from the
    category defaults), marked "Recorded automatically … [REC-id|yyyy-mm]";
  - that entry holds only what real payments have not covered: real
    Expenses (minus Refunds) in the same month, Category and Subcategory
    reduce it, and once they reach the Amount the entry is soft-deleted
    (Is Deleted + Deleted At, never removed). If a payment is later moved
    to another subcategory, the entry is restored for the uncovered part.
    The month therefore counts the bill once: the Amount, or the real
    payments if they come to more.
  - it reconciles this month and the two before it; past months are never
    back-filled. Weekly and other non-monthly rows are skipped and named
    in the report. Changes are written to the Change Log.
- Runs with every sync, the upgrade, after reviewed rows are imported, and
  from `onEdit` when a relevant Recurring Payments or Transactions cell is
  edited (so ticking the box records the bill at once).
- Paid This Month? on the Spending tab and the recurring hover list now
  count real payments only (an automatic entry is not a payment) and add
  part payments together.
- `SCHEMA_VERSION` 3.13-auto-record-2026-11-12, `BUILD_VERSION` 1.14.0.
- Files changed in `apps-script/`: `RecurringAuto.gs` (new), `Config.gs`,
  `Spending.gs`, `Plaid.gs`, `Upgrade.gs`, `Import.gs`, `Main.gs`,
  `Reference.gs` (deployed on merge). Run **Finance Tracker → Upgrade
  workbook (keeps data)**, then tick the box on the Rent row; step page
  `handoffs/2026-11-12-spending-this-month.json`.
- In the Sheet (not in the repository): the Rent row now names the paying
  account and how it works; the Venmo payment of November 2 that the owner
  had marked Housing was given the rent subcategory so it imports as a
  rent payment.
- Tested: Node (plan for a month, create once, second run adds nothing,
  part payment shrinks the entry, full payment soft-deletes it, a
  recategorized payment restores it, weekly rows skipped, the paid check
  ignores automatic entries; 265 checks; safety check). Not yet confirmed
  in Google: the first real run is the owner's upgrade and tick.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/record-rent-automatically`

## 2026-11-12 — Hover lists on the Spending tiles
- Why (the owner's request): hovering over Fixed vs flexible, Needs vs wants
  or Recurring bills should show what is behind the number, and the lists
  must stay current.
- What changed: `refreshSpendingNotes_()` writes a note on each of the three
  tiles (label, number and small line, so hovering anywhere on the tile
  works). Fixed vs flexible and Needs vs wants list, for the Selected
  Month, each group's total and its subcategories largest first with who
  was paid; anything with no Spending Type or Need/Want yet is listed under
  its own heading. Recurring bills lists every active row of Recurring
  Payments by group with amount, frequency, due day and whether this
  month's payment has been seen. The text comes from the pure function
  `spendingNoteTexts_`. Notes are refreshed by every sync (nightly and Sync
  now), by the upgrade and a new build, after reviewed rows are imported,
  and from `onEdit` when the Month (Spending!B3), a relevant Transactions
  cell or any Recurring Payments cell is edited. Each note says when it was
  written. Only notes are written; no cell value changes.
- `BUILD_VERSION` 1.13.1. No schema change.
- Files changed in `apps-script/`: `Spending.gs`, `Main.gs`, `Plaid.gs`,
  `Upgrade.gs`, `Import.gs`, `Reference.gs`, `Config.gs` (deployed on
  merge). Run **Finance Tracker → Upgrade workbook (keeps data)** once (the
  same run as for 1.13.0); step page
  `handoffs/2026-11-12-spending-this-month.json`.
- In the Sheet (not in the repository): a Recurring Payments row for the
  nanny, weekly, so childcare is counted in the monthly plan's bills.
- Tested: Node (note text for all three tiles, refunds, deleted rows and
  other months left out, unmarked rows listed, inactive bills left out,
  notes written to the tile cells, a new bill appears after a refresh; 259
  checks). Not yet confirmed in Google: notes written from the simple
  `onEdit` trigger.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/spending-hover-notes`

## 2026-11-12 — Two tabs instead of three: Spending is "this month", Financial Summary is "where you stand"
- Why (the owner's request): the Dashboard's month view belongs with
  spending, and its balances belong with the summary. The owner also asked
  for averages beside the running month, a sideways bar graph of average
  spending by category, and no "on pace" projection, because months differ
  too much (summer against work months) for a projection to mean much.
- Spending tab (rebuilt, `SPEND` rows changed): the Selected Month is typed
  here now (B3). Top to bottom: review banner, Expected Take-Home and Spent
  So Far, how the flexible figure is reached, three tiles, Current Flexible
  Spending (follows today), categories beside a Typical Month with Used and
  a bar that fills toward the typical month (red past it), recurring
  payments, flexible subcategories, six months by category, Average
  spending by category (one sideways bar per category, largest first), the
  Monthly Review Checklist.
- Typical month: a new dropdown, Compare with (E3), chooses the months that
  are averaged: last 3, 6 or 12 full months, or the same three months one
  year back (for seasons). Months with no spending are skipped, never
  counted as zero; a dash shows until one full month exists. The 3-Month
  Avg and Share columns are gone. Nothing on the tab predicts.
- Financial Summary: the accounts block (checking, savings split into yours
  and parked for bills, each card with owed and due, total owed) is now
  rows 3–8. Every other row moved down 7 (`FINSUM` constants; the months
  input is B10, the window cells row 11).
- Dashboard tab: retired. A new workbook has none. On an existing workbook
  the upgrade reads the Selected Month and checklist ticks, rebuilds
  Spending, writes them back, and then empties and hides the old Dashboard
  tab (`retireDashboard_`, which runs only once the Selected Month's named
  range points at Spending). The tab is hidden, not deleted; the owner can
  delete it by hand.
- Names and schema: no table, column or header changed. Named ranges keep
  their names and move: `DASH_SELECTED_MONTH` → Spending!B3,
  `DASH_CHECKLIST` → Spending!A101:A108. New: `SPEND_COMPARE` (Spending!E3).
  `TAB_ORDER` no longer lists Dashboard (29 tabs). `SHEETS.DASH` remains so
  the old tab can be found. The `sh.clear()` in `retireDashboard_` carries a
  SAFETY-APPROVED note: the tab is calculated and its two inputs are
  already on Spending when it runs.
- Run QA: the month-card, banner and flexible-label checks read the
  Spending tab; the accounts-block check reads the Financial Summary; a new
  check recomputes the typical month from Transactions in JavaScript
  (`typicalMonth_`) and compares it with the tab.
- `BUILD_VERSION` 1.13.0. Start Here, App notes, PROJECT.md and AGENTS.md
  wording updated to match.
- Files changed in `apps-script/`: `Spending.gs`, `Dashboard.gs`,
  `FinancialSummary.gs`, `Upgrade.gs`, `Main.gs`, `QA.gs`, `Config.gs`,
  `Reference.gs`, `Plaid.gs`, `Payoff.gs` (deployed on merge). Run
  **Finance Tracker → Upgrade workbook (keeps data)** once; step page
  `handoffs/2026-11-12-spending-this-month.json`.
- Tested: Node (253 checks: new layout, inputs under their named ranges,
  Compare with window formulas, typical-month table, average bars, no pace
  wording, `typicalMonth_`, upgrade from a workbook that still has a
  Dashboard tab carries month, ticks and Compare with and hides the tab;
  safety check). Not yet confirmed in Google: the mock does not evaluate
  formulas, so the new Spending formulas (MAP/LAMBDA, SPARKLINE, the
  Compare with window) are first exercised by the owner's upgrade; Run QA
  covers the cards, the typical month and the accounts block there.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/spending-is-this-month`

## 2026-11-12 — Reminder: a fresh pay stub per employer every six months
- Why: paychecks now count from the bank deposit, and the stub is what the
  gross pay and deductions are estimated from. The owner asked for a
  reminder about every six months to upload one so the deductions stay
  right.
- What changed: `dueReminders_()` (menu, monthly email) and the Reminders
  tab formula list each regular paycheck (an active Expected Income row)
  whose last real pay stub is older than the setting, or that has none.
  Rows made from a bank deposit do not count as stubs. New App Setup
  setting "Pay stub reminder after (months, per regular paycheck)",
  default 6, named `SETTING_PAYSTUB_REMINDER_MONTHS`, kept across upgrades.
  New pure helper `latestStubDate_`. Start Here mentions the reminder.
  `BUILD_VERSION` 1.12.1. No table schema change; one new named range.
- Files changed in `apps-script/`: `Plaid.gs`, `Dashboard.gs`,
  `IncomeDeposits.gs`, `Reference.gs`, `Upgrade.gs`, `Config.gs` (deployed
  on merge). Run **Finance Tracker → Upgrade workbook (keeps data)** once
  (the same run as for 1.12.0 if that has not been done yet); step page
  `handoffs/2026-11-12-income-from-deposits.json`.
- Tested: Node (due after six months, not due with a recent stub, follows
  the setting, deposit-made rows ignored, no stub at all is due, inactive
  paychecks never asked for, formula and setting present). Not yet
  confirmed in Google: the Reminders tab formula uses MAP/LAMBDA with a
  wildcard MAXIFS, which the mock does not evaluate.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/paystub-reminder`

## 2026-11-12 — Paychecks count from the bank deposit; no pay stub needed
- Why: the owner will not upload every pay stub. Income is counted only
  from the Income tab, so until now a paycheck that reached checking did
  not count (and raised "Missing Source Income ID" in QA) until a stub was
  entered and matched to it.
- What changed: new `IncomeDeposits.gs`. `ensureIncomeFromDeposits_()` runs
  on every sync, on Upgrade workbook, after "Import reviewed rows", and
  from the existing menu item "Link income deposits to paychecks". For each
  Income-type transaction with no Source Income ID (not pending, not
  soft-deleted) it first links an exact stub match as before, then adds an
  Income row and writes its ID into the transaction:
  - known employer (the employer's name is in the bank description, or the
    same description was linked to that employer before): take-home is the
    deposit to the cent; gross pay and each deduction are scaled from the
    most recent real stub for that person and employer;
  - any other Income deposit: recorded at the deposit amount, no
    deductions, Income Type from the subcategory.
  Every such row says "From bank deposit TX-…" in Notes.
- Safeguards: a deposit within three days of an unlinked stub from the
  same employer whose take-home differs is held and reported, not counted
  twice. Rows made from a deposit never create an Expected Income row, so
  a one-off deposit cannot raise the expected income. A pay stub pasted
  later for the same paycheck is written over the deposit-made row (same
  Income ID, link kept) instead of adding a second paycheck; the preview
  and the confirmation say so. An Import Rule of type Income now applies
  only to money coming in, so a purchase at a shop that shares an
  employer's name is never imported as pay. Adds rows only; no entered
  paycheck is changed. Safe to run again.
- Also: stub matching reads take-home through one helper
  (`incomeTakeHome_`); Start Here and the Income tab note describe the new
  flow. `BUILD_VERSION` 1.12.0. No schema change.
- Files changed in `apps-script/`: `IncomeDeposits.gs` (new), `Plaid.gs`,
  `Upgrade.gs`, `Import.gs`, `Main.gs`, `PasteImport.gs`,
  `ExpectedIncome.gs`, `Reference.gs`, `Config.gs` (deployed on merge).
  Run **Finance Tracker → Upgrade workbook (keeps data)** once; step page
  `handoffs/2026-11-12-income-from-deposits.json`.
- In the Sheet (not in the repository): two Import Rules so the two
  payroll deposits on checking import as Income on their own.
- Tested: Node (employer matching incl. apostrophes, shortened words, the
  other person's rule and learned descriptions; the estimate equals the
  deposit to the cent; estimated and plain rows; pending and deleted
  deposits skipped; held deposit; second run adds nothing; stub replaces
  the estimate and keeps ID, link and formula columns; no Expected Income
  row from a one-off deposit; Income rule ignored on a purchase; 240
  checks green). Not yet run in Google: the first real run happens on the
  owner's next upgrade or sync.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/income-from-deposits`

## 2026-11-12 — Fix: a Dashboard card matched by one name added up every card
- What happened: since 1.9.5 each accounts-block line tests the bank name
  with `(ISNUMBER(SEARCH(name, institution)) + …) > 0`. With two names the
  `+` makes numbers; with one name it compared TRUE/FALSE with 0, and in
  Sheets a boolean is greater than any number, so FALSE>0 is TRUE and the
  line matched every account of its type. Capital One (one name) showed
  the sum of all three cards and the card total doubled it. Checking and
  Savings (also one name) were right only because there is one of each.
  Accounts, Debts and net worth were never wrong.
- Fix: every name test adds `+0` before the comparison (one helper,
  `namesHit`, now builds all three uses). Run QA gains a check that
  recomputes each card line, checking, and the savings bank balance from
  the Accounts rows and compares them with the Dashboard cells, so a wrong
  formula in this block is reported. `BUILD_VERSION` 1.11.5.
- Files changed in `apps-script/`: `Dashboard.gs`, `QA.gs`, `Config.gs`
  (deployed on merge). Run **Finance Tracker → Upgrade workbook (keeps
  data)** once.
- Tested: Node (no bare boolean comparison left in any Dashboard formula;
  the Capital One formula carries `+0`; suite green). The mock does not
  evaluate formulas, which is why this reached the Sheet; the new QA check
  covers it there. Not yet confirmed in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/dashboard-single-name-fix`

## 2026-11-12 — Fix: the upgrade stopped on the Utilities tab ("Those columns are out of bounds")
- What happened: 1.11.2 trimmed the Utilities tab to nine columns when the
  chart numbers moved under the charts, but the column-width list still had
  eleven entries. Google refused the width for column 10, so the upgrade
  stopped after clearing the tab and left it blank. No data was affected:
  the bills live on Utility Bills. The Node mock did not check widths
  against the sheet size, so the tests passed.
- Fix: the width list has nine entries. The mock now throws, as Google
  does, when a column width or row height is set outside the sheet; with
  the old code it reproduces the error. `BUILD_VERSION` 1.11.4.
- Files changed in `apps-script/`: `Utilities.gs`, `Config.gs` (deployed on
  merge). Run **Finance Tracker → Upgrade workbook (keeps data)** again; it
  redraws the Utilities tab and finishes the steps the failed run skipped.
- Tested: Node (suite green; the old code fails with the same message under
  the stricter mock). Not yet confirmed in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/utilities-width-fix`

## 2026-11-12 — Utilities charts: every month labelled, each line in its own colour
- What changed: (1) the cost-by-month chart printed every third month on
  its axis; the month column is now text ("Jul 25") and the axis is told to
  print every label, slanted, so each bill has its month. (2) Sheets leaves
  an empty column out of a chart and renumbers the remaining lines, so a
  utility shown alone took the first colour in the list (Electric drew in
  the gas colour). New `refreshUtilityChartColors_` sets the colours for
  the lines actually drawn: on rebuild, after a sync files a bill, and from
  `onEdit` when Show (B3) changes. The year-over-year chart's current-year
  line takes the selected utility's colour. `BUILD_VERSION` 1.11.3.
- Files changed in `apps-script/`: `Utilities.gs`, `Main.gs`, `Config.gs`
  (deployed on merge). Run **Finance Tracker → Upgrade workbook (keeps
  data)** once.
- Tested: Node (text month labels and the axis option; colours for All,
  one utility, and a utility with no bills; suite green). Not yet seen in
  Google: the slanted labels and the recolouring when Show is changed.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/utilities-month-labels`

## 2026-11-12 — Utilities: the chart numbers move under the charts
- What changed: the calculated chart data sat to the right of the tab
  (columns L onward), which the owner found awkward. It is now two styled
  tables under the charts: **cost by month** in columns A onward and
  **this year vs last year** from column G, with the bill history below
  them. The charts read the tables in their new place; nothing is left to
  the right of column I. `BUILD_VERSION` 1.11.2.
- Files changed in `apps-script/`: `Utilities.gs`, `Config.gs` (deployed on
  merge). Run **Finance Tracker → Upgrade workbook (keeps data)** once; the
  same run shortens the Show dropdown to gas, electric and water.
- Tested: Node (table positions, chart ranges, nothing right of the tab;
  suite green). Not yet seen in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/utilities-data-below`

## 2026-11-12 — Utilities tab tracks only the bills that change each month
- What changed: the owner only wants variable bills on the Utilities tab.
  It now tracks **Gas, Electric and Water & Sewer** (`UTILITY_TRACKED`):
  the Show dropdown offers only those, the chart has a line only for those,
  and the sync files only those payments as bills. Internet, phone and
  trash payments are no longer filed on Utility Bills; they stay on
  Recurring Payments and the Spending tab. The Utility Types list itself is
  unchanged. `BUILD_VERSION` 1.11.1.
- Files changed in `apps-script/`: `Config.gs`, `Utilities.gs`,
  `Reference.gs` (deployed on merge). Run **Finance Tracker → Upgrade
  workbook (keeps data)** once to redraw the tab.
- Tested: Node (dropdown has no Internet, Phone or Trash; only gas,
  electric and water sample payments are filed; suite green). Not yet seen
  in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/utilities-variable-only`

## 2026-11-12 — Fees: card processing fees and late fees totalled for the year
- What changed: the owner wants the cost of paying by card noted in the
  yearly picture. (1) Utility Bills gains two appended columns, **Card Fee**
  (what a payment ran over its bill; the sync fills it in when it matches
  the payment) and **Late Fee** (typed or loaded from statements; Amount
  stays the bill's own charges). (2) Two new subcategories under
  Miscellaneous, **Card & Processing Fees** and **Late Fees**, for fees
  that are their own transaction or are split off another payment.
  (3) The Financial Summary gains a **Fees** block above Net worth: card
  and processing fees, late fees, bank fees and their total, for this year
  and for the last 12 months, plus the estimated yearly interest on debts
  as a separate line that is not added into the total.
- Schema: two appended columns on Utility Bills, two taxonomy rows (added
  by the upgrade). `SCHEMA_VERSION` 3.12-fees-2026-11-12, `BUILD_VERSION`
  1.11.0. `docs/SCHEMA.md` regenerated.
- Files changed in `apps-script/`: `Config.gs`, `FinancialSummary.gs`,
  `Reference.gs`, `Utilities.gs` (deployed on merge). Run **Finance
  Tracker → Upgrade workbook (keeps data)** once (the pending run covers
  it).
- Tested: Node (fee written to Card Fee on a match, the Fees block
  formulas, the new subcategories on the Categories tab; suite green). Not
  yet seen in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/fees-tracking`

## 2026-11-12 — Utility payments a few dollars over the bill still match it
- What changed: paying a utility by card can add a flat processing fee, so
  the payment on the card runs a few dollars over the bill. The match in
  `linkUtilityPayments_` now also accepts a payment up to $5 (or 3%) over
  the bill; the bill keeps its own amount and the difference is written to
  its Notes. Without this, such a payment was filed as a second bill.
  `BUILD_VERSION` 1.10.1.
- Files changed in `apps-script/`: `Utilities.gs`, `Config.gs` (deployed on
  merge). Nothing extra to run beyond the pending Upgrade workbook.
- Tested: Node (a payment $2.99 over its bill completes it, amount kept,
  fee noted; suite green). Not yet seen in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/utility-fee-match`

## 2026-11-12 — Utilities tab and Utility Bills table
- What changed, following the owner's approved mockup. (1) New raw table
  **Utility Bills** (`TABLES.UTIL`): one row per bill with utility,
  provider, due date, billing period end, days billed, amount, status
  (Paid / Due), paid date, transaction ID, and calculated month and cost
  per day. New lists `UTILITY_TYPES` (Gas, Electric, Water & Sewer, Trash
  & Recycling, Internet, Phone, Other) and `BILL_STATUSES`. (2) New
  **Utilities** tab (fifth, after Spending): a **Show** dropdown in B3
  (All utilities or one utility, named `UTIL_SHOW`, kept by the upgrade)
  that every tile, chart and table follows; tiles for the next bill, the
  last 12 months, the average per month and the latest bill against a year
  earlier; a **cost by month** line chart (one line per utility, a dotted
  total line when showing all) and a **this year vs last year** line chart,
  both real Sheets charts drawn from calculated data to the right of the
  tab; and the bill history, newest first, with cost per day and the change
  from a year earlier. (3) `linkUtilityPayments_` runs on every sync, on
  the upgrade and after the sample data: each Transactions expense whose
  subcategory is Natural Gas, Electric, Water & Sewer, Trash & Recycling,
  Internet or Cell Phone, and that no bill names yet, completes the bill of
  the same utility within $1 (or 1%) and 25 days, or adds a paid bill.
  (4) Past bills can come in from statements through the paste window
  (`PASTE_IMPORT.tables.UTIL`, deduplicated by utility, due date and
  amount). Sample bills are tagged SAMPLE and cleared with the rest.
- Schema: new table and two lists, added by the upgrade; no existing
  header or column changed. `SCHEMA_VERSION` 3.11-utilities-2026-11-12,
  `BUILD_VERSION` 1.10.0. `docs/SCHEMA.md` regenerated.
- Also done by hand in the owner's Sheet: Import Rule RULE-023 (DTE ENERGY
  → Housing / Natural Gas, auto-import).
- Files changed in `apps-script/`: new `Utilities.gs`; `Config.gs`,
  `Main.gs`, `Plaid.gs`, `Reference.gs`, `SampleData.gs`, `Tables.gs`,
  `Upgrade.gs` (deployed on merge). Run **Finance Tracker → Upgrade
  workbook (keeps data)** once; the owner's DTE statement history is then
  loaded into Utility Bills from the Sheet side (not stored here).
- Tested: Node (30 tabs in order; the Show dropdown, its named range and
  the formulas that follow it; two line charts; sample bills filed and
  tagged; a payment completes its Due bill, an unmatched payment adds a
  bill, a second run changes nothing; paste-import spec; upgrade of an
  older workbook adds the table and tab). Not yet seen in Google: the
  charts' look and legends.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/utilities-tab`

## 2026-11-12 — Dashboard counts each card once
- What changed: the Independent Bank card line showed the Elan card twice
  ($550.80 for a $275.40 balance). The line adds up every card whose bank
  name contains "Independent Bank" or "Elan", one SUMIFS per name, and the
  card's bank had been renamed by hand to "ELAN CardMember Service
  (Independent Bank card)", which contains both. The bank name was fixed in
  the Sheet the same minute; the formula now tests all the names in one
  pass per row (SUMPRODUCT with an OR), so an account counts once however
  many names it matches. Debts and net worth were never affected.
  `BUILD_VERSION` 1.9.5. STATUS.md and the 2026-11-12 step page also
  corrected: the nightly sync was not missing (the Sheet's day was still
  2026-11-11 in Michigan).
- Files changed in `apps-script/`: `Dashboard.gs`, `Config.gs` (deployed
  on merge). Run **Finance Tracker → Upgrade workbook (keeps data)** once
  (the same run as the one already pending).
- Tested: Node (card and checking/savings lines use the one-pass formula;
  suite green). Not yet seen in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/dashboard-card-once`

## 2026-11-12 — Subscriptions and memberships added up together
- What changed: the owner wants subscriptions and memberships totalled.
  The Recurring Payments band's "Subscriptions (Monthly)" becomes
  **Subscriptions & Memberships (Monthly)** and sums both recurring groups.
  The Spending tab's Recurring bills tile now says "subscriptions $X ·
  memberships $Y" under its total. A calculated band label changed; no
  table header, column or tab name changed. `BUILD_VERSION` 1.9.4.
- Also done by hand in the owner's Sheet: Import Rules RULE-008 to
  RULE-018 for the card's regular merchants (Meijer and Target pre-fill
  only, because those trips get split; the rest import themselves), and
  Recurring Payments rows for Netflix, Audible and the Ring plan
  (Subscriptions) and YMCA (Memberships).
- Files changed in `apps-script/`: `Tables.gs`, `Spending.gs`, `Config.gs`
  (deployed on merge). Run **Finance Tracker → Upgrade workbook (keeps
  data)** once.
- Tested: Node (band label and formula, Spending tile text; suite green).
  Not yet seen in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/subscriptions-total`

## 2026-11-12 — The nightly sync refreshes balances on quiet nights
- What changed: on 2026-11-11 the nightly sync recorded "0 balance(s)" for
  every card and bank login, so the Dashboard kept the balances from the
  last Sync now. When a bank has no new transactions, Plaid's
  `/transactions/sync` reply carries no balances, and the sync only took
  balances from that reply. It now asks `/accounts/get` on its own whenever
  the reply brought none (the cached read; Sync now still makes its live
  pull on top). `BUILD_VERSION` 1.9.3.
- Also done by hand in the owner's Sheet: the Elan card moved to its own
  Elan login (it carries the purchases; the Independent Bank login only
  showed the balance), its Accounts and Debts rows renamed to the card's
  last four digits, and Import Rule RULE-007 so the card's side of a
  payment from checking imports as a Transfer.
- Files changed in `apps-script/`: `Plaid.gs`, `Config.gs` (deployed on
  merge). Nothing to run; the next nightly sync shows it.
- Tested: Node (a transactions reply with nothing new and no balances leads
  to one cached balance read and updated Accounts rows, no live pull; suite
  green). Not yet seen in Google: the next nightly run.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/nightly-balances`

## 2026-11-10 — Parked for Bills counts the current cycle only, capped at one payment
- What changed: the owner wants anything beyond one car payment to count
  as savings. A **Parked for Bills** fund now holds only the tagged deposits
  made since the last tagged bill payment (the current cycle); the Starting
  Amount seed is treated as spent once the first payment goes out; and when
  the fund has a **Target Amount** (one payment's worth) the parked figure is
  capped there. A fifth weekly transfer in a long month, or anything left
  over from an earlier cycle, therefore reads as savings on the Dashboard
  and on the emergency fund. Run QA mirrors the same arithmetic. The
  owner's car-payment pot got Target Amount = the monthly payment.
  `BUILD_VERSION` 1.9.2.
- Files changed in `apps-script/`: `Config.gs`, `Dashboard.gs`, `QA.gs`
  (deployed on merge). Run **Finance Tracker → Upgrade workbook (keeps
  data)** once.
- Tested: Node (fund formulas: cycle deposits since the last payment, the
  cap, the per-pot subtraction on backed funds and on the Dashboard; suite
  green). Not yet tried in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/parked-cycle` (stacked on `claude/savings-line-yours`)

## 2026-11-10 — Dashboard: Savings shows what is yours; the bank balance sits under it, faded
- What changed: the owner wanted the Savings line to be the money that is
  actually savings. The **Savings** line is now the bank balance minus the
  Parked for Bills pots on that account (money passing through for the car
  payment). Under it, a faded line **Savings + bill transfers** shows the
  bank balance itself with the parked amount noted. The two earlier helper
  rows ("of which parked for bills", "Savings that are yours to keep") are
  gone; the block is three lines again. `BUILD_VERSION` 1.9.1.
- Files changed in `apps-script/`: `Dashboard.gs`, `Config.gs` (deployed
  on merge). Run **Finance Tracker → Upgrade workbook (keeps data)** once
  (the same run covers the Spending tab if not run yet).
- Tested: Node (the Savings formula subtracts the parked pots, the faded
  line shows the bank balance, suite green). Not yet tried in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/savings-line-yours`

## 2026-11-10 — Spending tab; Start Here rewritten as the owner's guide; new tab order
- What changed. (1) **New Spending tab** (fourth tab): follows the
  Dashboard's Selected Month. Four tiles (spent so far with last month and
  the 3-month average, fixed vs flexible, needs vs wants, recurring bills
  with how many are paid this month); **by category, largest first**, with
  budget, last month, 3-month average, share and a bar, where Childcare and
  Child Expenses appear together as **Children** with a two-colour bar and
  the two amounts in their own colours; **recurring payments** in one list
  with a paid-this-month check (a Transactions row in the month with the
  same category and subcategory for at least 90% of the amount); the
  flexible subcategories; and **six months by category**. A definitions
  note closes the tab. All formulas; `buildSpending_` in new `Spending.gs`;
  the upgrade adds and redraws it. (2) **Start Here rewritten** as the guide
  to the tracker: what it is, the tabs in order, how money gets in, the
  definitions (Spending Type, Need/Want, category vs subcategory, what is
  not spending, expected take-home, Parked for Bills, Planned Extra Payment,
  Selected Month vs this week), the menu in plain words. The old
  getting-started checklist stays only while sample data is loaded.
  (3) **Tab order**: Start Here, Financial Summary, Dashboard, Spending,
  Savings & Reserves, Debts, Goals, then as before; Reminders last.
- Schema: `SCHEMA_VERSION` 3.10-spending-tab-2026-11-10, `BUILD_VERSION`
  1.9.0. No table change.
- Files changed in `apps-script/`: new `Spending.gs`; `Config.gs`,
  `Main.gs`, `Reference.gs`, `Upgrade.gs` (deployed on merge). Run
  **Finance Tracker → Upgrade workbook (keeps data)** once.
- Tested: Node (tab count and order, the Spending formulas: month link,
  sorted categories with Children, two-colour sparkline, recurring list and
  paid check, six-month table, definitions note; whole suite green). Not yet
  tried in Google: the live figures and the sparklines.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/spending-tab` (stacked on `claude/parked-for-bills`)

## 2026-11-10 — Money parked in savings for bills, kept apart from the savings that are yours
- What changed: the owner pays the car loan from savings and moves money
  into savings for it each paycheck; the savings balance therefore mixes
  money that is passing through with money that is permanently there.
  (1) New fund type **Parked for Bills** on Savings & Reserves. Such a fund
  names the savings account in Backing Account ID; a **Transfer** that
  carries its Fund ID (the deposit into savings tagged for the bill) adds
  to it and a **Debt Payment** or Expense that carries its Fund ID (the bill
  going out) takes from it, so it always holds what is parked right now.
  (2) A fund backed by an account (the emergency fund) now shows the live
  balance **minus** the Parked for Bills funds on the same account, so it
  reads as the money that is yours to keep. (3) The Dashboard savings line
  gains two rows: "of which parked for bills" and "Savings that are yours
  to keep". Run QA recomputes funds by the same rules (and now treats
  backed funds correctly). No column change; formula changes are applied by
  the upgrade.
- Also done by hand in the owner's Sheet: fund FUND-005 "Car payment money
  (parked in savings)" of type Parked for Bills on the savings account;
  Import Rule RULE-006 (deposits into savings whose memo says CAR PAYMENT →
  Transfer with that Fund ID); RULE-001 (the car payment) now carries the
  same Fund ID. The owner types today's parked amount into the fund's
  Starting Amount once.
- Schema: `SCHEMA_VERSION` 3.9-parked-for-bills-2026-11-10, `BUILD_VERSION`
  1.8.0; App Setup gets more rows for the growing data dictionary.
- Files changed in `apps-script/`: `Config.gs`, `Dashboard.gs`, `QA.gs`,
  `Reference.gs` (deployed on merge). Run **Finance Tracker → Upgrade
  workbook (keeps data)** once.
- Tested: Node (fund type and formulas, Dashboard rows, build with a Parked
  for Bills fund present, whole suite green). Not yet tried in Google: the
  live figures.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/parked-for-bills`

## 2026-11-09 — Payoff planner: a slider for extra payments, one debt or all, with saved plans
- What changed: **Finance Tracker → Payoff planner…** opens a dialog with a
  slider. *One debt at a time*: pick a debt, drag "extra per month", and
  see the payoff date today versus with the extra, time saved, interest
  saved, a balance-by-month picture and a fixed-step table (+$25 … +$300).
  *All debts together*: one extra pool, Avalanche (highest rate first) or
  Snowball (smallest balance first), finished payments rolling into the
  next debt; shows the debt-free date, interest saved, the order of payoff
  and a step table. Interest pauses are honoured (0% until the pause end
  date). A debt with no Minimum Payment is left out with a note.
  **Save** writes the plan back: a debt's **Planned Extra Payment** (new
  Debts column, appended) or the household extra and order on App Setup
  (`SETTING_DEBT_EXTRA_ALL`, `SETTING_DEBT_EXTRA_METHOD`). The Monthly Plan's
  Debt Payments (planned) now adds both, so the automatic flexible target
  and the Dashboard follow the plan; the AI snapshot names the saved plan.
- Schema: Debts + `plannedExtra` (Planned Extra Payment, appended; the
  upgrade adds it). `SCHEMA_VERSION` 3.8-payoff-planner-2026-11-09,
  `BUILD_VERSION` 1.7.0. `docs/SCHEMA.md` regenerated.
- Files changed in `apps-script/`: new `Payoff.gs`, `PayoffPlanner.html`,
  `PayoffMath.html` (the arithmetic, shared by the dialog and the Node
  tests); `Config.gs`, `Export.gs`, `Main.gs`, `Reference.gs`, `Upgrade.gs`
  (deployed on merge). Run **Finance Tracker → Upgrade workbook (keeps
  data)** once, then open the planner.
- Tested: Node (a 0% loan pays off in balance ÷ payment months; monthly
  interest; a payment below the interest never pays off; an interest pause
  counts 0 until its end; the pool plus rollover clears two debts sooner
  with less interest, Avalanche targets the higher rate; context, save of
  both plan kinds, the plan formula, the dialog template; upgrade adds the
  column and settings). Not yet tried in Google: the dialog itself.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/payoff-planner`

## 2026-11-09 — A sync imports the rows you ticked; Childcare is Nanny only; dropdowns honour Active?
- What changed, in three parts.
  (1) **Every sync also imports the rows ticked Reviewed?** (nightly and
  Sync now), after re-checking the rules, so a tick is the only step after
  a review. A ticked expense with a Category but no Subcategory fills
  itself in: a category with one active subcategory uses it; a wider
  category falls back to its "Other" line and says so in Notes. A blank
  Spending Type takes the subcategory's default from the Categories tab.
  Rows still missing something (a Fund for Savings, a Debt for a Debt
  Payment, no Category at all) stay put and the Sync now message lists
  them. New `completeReviewedRow_` and `importReviewedRows_` in
  `Import.gs`; the menu item keeps working and shares the code.
  (2) **Childcare has one subcategory, Nanny.** The household has one form
  of childcare, so the other four lines added earlier today are retired;
  the upgrade unticks them on the Categories tab.
  (3) **Dropdowns only offer rows ticked Active?** on the Categories tab
  (All Categories, Expense Categories, All Subcategories). The upgrade
  rewrites a derived list formula whose text changed. Rows that already
  use a retired pair still read.
- Schema: `SCHEMA_VERSION` 3.7-nanny-only-2026-11-09, `BUILD_VERSION`
  1.6.1. No tab, header or column change; `docs/SCHEMA.md` regenerated.
- Files changed in `apps-script/`: `Config.gs`, `FinancialSummary.gs`,
  `Import.gs`, `Plaid.gs`, `Reference.gs`, `SampleData.gs`, `Upgrade.gs`
  (deployed on merge). Run **Finance Tracker → Upgrade workbook (keeps
  data)** once, then **Bank feed → Sync now**.
- Also done by hand in the owner's Sheet (data, no amounts recorded here):
  an Import Rule for the payment to the Independent Bank card (Debt Payment
  on that card's Debts row), and the tax plan's due day on the recurring
  row and the Debts row.
- Tested: Node (a ticked Childcare row imports as Nanny / Fixed on the
  next sync, a ticked Child Expenses row falls back to Other with a note,
  derived list formulas carry the Active? filter on a fresh build and
  after the upgrade, Categories upgrade with one Childcare row, whole suite
  green). Not yet tried in Google: the Sync now message and the dropdowns.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/sync-imports-reviewed`

## 2026-11-09 — Dashboard: two cards (Expected Take-Home, Spent So Far); gross card dropped
- What changed: the owner did not want a whole box for expected gross
  income. The "This month" row now has two cards, **Expected Take-Home**
  (A:D) and **Spent So Far** (F:I), with column E as the gap. The paycheck
  counts that lived under the gross card ("Ben 2 paychecks, Valerie 2
  paychecks") move to the take-home card's small line. Gross stays on the
  Financial Summary (average and month by month). Also fixed: the QA check
  for the review count still read the old corner note in F10 (emptied by
  the banner change); it now reads the banner row, and the QA card checks
  read the new card cells.
- Files changed in `apps-script/`: `Dashboard.gs`, `QA.gs` (deployed on
  merge). Run **Finance Tracker → Upgrade workbook (keeps data)** once
  (the same run covers the childcare change).
- Tested: Node (card positions and formulas, column E empty, no gross text
  on the Dashboard, QA banner check). Not yet tried in Google: the look.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/dashboard-two-cards` (stacked on `claude/childcare-split`)

## 2026-11-09 — Childcare apart from other child costs; rules run on every sync
- What changed, in three parts.
  (1) **Childcare is its own category** (Nanny, Daycare / Preschool,
  Babysitting, Before & After School Care, Other Childcare), separate from
  Child Expenses (Clothing, Medical, Activities, Education, Supplies, Toys,
  Other). The old Child Expenses / Child Care pair leaves the taxonomy; the
  upgrade appends the new rows to the Categories tab and unticks Active? on
  the old pair without removing it (new `ensureCategories_` in
  `Reference.gs`, run by `upgradeWorkbook`). Each category gets its own
  Monthly Budget line.
  (2) **Financial Summary gains a Children block** above Net worth:
  Childcare, Other child expenses and All children combined, each with This
  Month, Average per Month over the window and Share of Spending.
  (3) **Import Rules re-check the waiting rows on every sync**, nightly and
  Sync now, so a rule added or changed after rows arrived takes effect by
  the next sync without a menu visit; Sync now reports how many rows were
  updated and imported. The menu item is renamed **Apply rules to waiting
  rows now** (it was "Re-apply rules to waiting rows") for the times the
  owner does not want to wait. `reclassifyOpenRows_` now returns
  `{ updated, imported }`; the rule dialog says how many rows it imported.
- Schema: `SCHEMA_VERSION` 3.6-childcare-2026-11-09, `BUILD_VERSION` 1.6.0.
  No tab, header or column change; `docs/SCHEMA.md` regenerated.
- Files changed in `apps-script/`: `Config.gs`, `FinancialSummary.gs`,
  `Import.gs`, `Main.gs`, `Plaid.gs`, `Reference.gs`, `RuleDialog.html`,
  `SampleData.gs`, `Upgrade.gs` (deployed on merge). Run **Finance Tracker →
  Upgrade workbook (keeps data)** once.
- Tested: Node (taxonomy order, Categories rows on a fresh build and after
  the upgrade of an older tab, the Children block formulas, a hand-typed
  rule importing its row on the next sync, whole suite green). Not yet
  tried in Google: the block's look and the Sync now message.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/childcare-split`

## 2026-11-09 — Import Staging easier to find: tab after Transactions, review banner on the Dashboard
- What changed: the owner reviews Import Staging often and found it buried
  among the setup tabs, and the small grey "awaiting review" note on the
  Dashboard went unnoticed. (1) The **Import Staging** tab now sits right
  after Transactions (`TAB_ORDER` in `Config.gs`); the upgrade moves it.
  (2) Dashboard row 11 is a full-width banner: green "Bank imports: nothing
  waiting for your review" when the staging tab is clear, amber with the
  count ("9 bank transaction(s) waiting for your review — click here to
  open Import Staging, then Finance Tracker → Import reviewed rows") when
  rows wait. The banner is a link that jumps to the Import Staging tab.
  The old note in F10:I10 is gone. No column, header or tab name changed.
- Also done by hand in the owner's Sheet (data, not code): Import Rule
  RULE-001 (descriptions containing "CAPITAL ONE AUTO" → Debt Payment on
  the car loan, auto-import), Recurring Payment REC-002 (car payment,
  monthly on the 2nd from savings) and the car loan's minimum payment and
  due day on Debts.
- Files changed in `apps-script/`: `Config.gs`, `Dashboard.gs` (deployed on
  merge). Run **Finance Tracker → Upgrade workbook (keeps data)** once, then
  **Re-apply rules to waiting rows** to pull in the November car payment.
- Tested: Node (tab order, the banner formula and its link, the
  conditional format, the removed F10 note; whole suite green). Not yet
  tried in Google: the in-sheet link (`HYPERLINK("#gid=…")`) and the
  banner's look.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/review-visibility`

## 2026-11-09 — Sync now pulls live balances; checking and savings show the available balance
- What changed: the owner saw a checking balance higher than at the bank
  after paying a card, and Sync now did not move it. Two causes, two fixes.
  (1) The sync read Plaid's cached balances (refreshed about once a day);
  **Bank feed → Sync now** and a connection's first sync now ask Plaid for a
  real-time pull from the bank (`/accounts/balance/get`), while the nightly
  run keeps the lighter cached read. If the live pull fails, the cached
  figures stand and the dialog says so. (2) Checking and savings now keep
  the **available** balance (pending items already taken out), which is what
  the bank shows on login; cards and loans keep the posted balance owed.
- Files changed in `apps-script/`: `Plaid.gs` (deployed on merge). Nothing
  to run; the next Sync now shows the live figures.
- Tested: Node (Sync now makes one live call per connection and writes the
  available balance for checking and the posted balance for the card; the
  nightly sync makes no live call; a live pull that returns nothing keeps
  the cached balances). Not yet tried in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/live-balances`

## 2026-11-09 — Dashboard polish; funds fill themselves; averages over months that have paychecks
- What changed:
  - **Dashboard**: the three month cards and the three flexible boxes now
    span three equal thirds (columns A:C, D:F, G:I at 360px each), so they
    line up; the gross card keeps the same bold 20-point type as the other
    two and is faded by colour only; column F is wide enough for a card
    issuer's full name in the accounts block.
  - **Savings & Reserves fills itself**: a fund row is created for every
    savings, investment, retirement and HSA account counted in net worth
    (Savings → Emergency Fund, Retirement → Retirement, others → Other),
    backed by that account, by the upgrade, the nightly sync and after a
    bank connects. A fund with a Backing Account now shows the account's
    live balance as its Current Amount (formula changed; schema 3.5). The
    owner adds the Target Amount and Planned Monthly.
  - **Financial Summary averages** end with the latest month that has a
    paycheck and divide by the number of months in the window that have
    paychecks (helper cells B4:D4), so a new workbook averages what it has
    instead of three empty months. Payroll Deductions and Income by Person
    follow the same window.
- Files changed in `apps-script/`: `Config.gs`, `Dashboard.gs`,
  `FinancialSummary.gs`, `Main.gs`, `Plaid.gs`, `Upgrade.gs`, `QA.gs`
  (deployed on merge). Then Finance Tracker → Upgrade workbook once (rebuilds
  both pages, creates the fund rows, rewrites the fund formula).
- Tested: Node (equal widths; fund rows created once for the right account
  types; backed-fund formula; window cells; QA recomputation). Not yet tried
  in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/dashboard-polish-funds`

## 2026-11-09 — Dashboard for the month; Financial Summary for the whole picture
- What changed (the owner's design): the Dashboard now holds only this
  month's working numbers, and a new **Financial Summary** tab (second tab)
  holds the standing picture.
  - **Dashboard**: the accounts block (unchanged); then "This month" with
    the Selected Month and three cards: **Expected Gross Income** (faded,
    with what has landed so far and each person's paycheck count), **Expected
    Take-Home** (the one that stands out, from Monthly Plan for the selected
    month) and **Spent So Far** (with the flexible part); a line showing how
    the flexible figure is reached; Current Flexible Spending; the Monthly
    Review Checklist (now full width, tick boxes in column A). Income by
    Person, Credit Scores, Payroll Deductions, the Savings & Reserves table
    and the debt footnote left the Dashboard. The paycheck-count dot fix is
    included.
  - **Financial Summary**: **Averages over the last N full months** (N typed
    in B3, default 3, kept by the upgrade) for gross, take-home, spending and
    savings (with the savings rate); **Month by month** for the last twelve
    months (gross, take-home, spending, savings, debt payments, left over);
    then, in the owner's order, **Savings & Reserves** (with Planned Monthly
    and the planned-savings total), **Debts** (household, student loans, all,
    estimated monthly interest, minimums, PSLF), **Income by Person**
    (averages per month over the period plus last month's take-home),
    **Payroll Deductions** (averages per month), **Credit Scores**, and **Net
    worth** (tracked, excluding student loans, assets, investments &
    retirement).
  - QA checks the Dashboard cards against Monthly Plan and Monthly Summary,
    and the Summary's averages, payroll averages and credit scores against
    the raw tables. App Setup's tab list describes both tabs.
- Files changed in `apps-script/`: `Config.gs` (new tab), `Dashboard.gs`,
  new `FinancialSummary.gs`, `Main.gs`, `Upgrade.gs`, `QA.gs`,
  `Reference.gs` (deployed on merge). Then Finance Tracker → Upgrade
  workbook once (rebuilds the Dashboard, builds the Financial Summary,
  reorders the tabs; the Selected Month and the checklist ticks carry over).
- Tested: Node (card labels and sources; Summary sections in order with the
  months input named; payroll and credit formulas on the Summary; tab
  order; upgrade path incl. the checklist moving from column G to A). Not
  yet tried in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/two-page-dashboard`

## 2026-11-09 — Paycheck counts on the Dashboard line shown as whole numbers
- What changed: the "Expected this month" line read "Ben 2. paychecks"; whole
  counts now show as "2" and fractional (average) counts as "2.2".
- Files changed in `apps-script/`: `Dashboard.gs` (deployed on merge). Then
  Finance Tracker → Upgrade workbook once (rebuilds the Dashboard).
- Tested: Node. Not yet tried in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/paycheck-count-format`

## 2026-11-09 — Expected income and an automatic flexible-spending target
- What changed (the owner wants the Dashboard to say what the household
  makes in a typical month and what is free to spend, not only what has
  landed so far):
  - **Expected Income** tab (after Income): one row per regular paycheck
    (person + employer) with Pay Frequency, Typical Gross and Typical
    Take-Home per paycheck, Active?, and calculated Paychecks per Month
    (average), Typical Month Take-Home / Gross, Last Paycheck, Last
    Take-Home, Last vs Typical (tinted when $50 or more off), Paydays This
    Month and Expected This Month. Biweekly and weekly paydays are counted
    per month from the last pay date and the pay cycle, so the two
    three-paycheck months a year show 3 (the yearly average is used until a
    first paycheck exists); semimonthly is 2, monthly 1. Rows are created
    automatically from the paychecks on Income (frequency guessed from the
    pay-date gaps, semimonthly told apart from biweekly by whether paydays
    stay on the same calendar days; typical amounts are the median of the
    last three), by the upgrade, the nightly sync and the pay stub import.
    The owner corrects a row when the guess is wrong.
  - **Monthly Plan** gains Expected Take-Home (auto: each source times its
    paydays in that month), Income Adjustment
    (entered, + or −), Bills (active Recurring Payments except the Loans
    group), Debt Payments (the larger of Debts minimums and the Loans group),
    Planned Savings (Planned Monthly across Savings & Reserves), Flexible
    Target (auto) and Target in Use. Monthly Flexible Target becomes an
    override: blank means automatic. Amount Available and the weekly guidance
    now use Target in Use.
  - **Dashboard**: a line under the four cards reads "Expected this month:
    take-home … − bills … − debt payments … − planned savings … = flexible …
    (automatic / set by hand)" with each person's paycheck count for the
    month; the flexible-spending card says which target is in use. QA recomputes the automatic target; the AI snapshot states
    expected regular income and how the target was arrived at.
  - Schema 3.4 (one new table, seven appended Monthly Plan columns, two
    changed formulas, one new list).
- Files changed in `apps-script/`: `Config.gs`, new `ExpectedIncome.gs`,
  `Tables.gs`, `Dashboard.gs`, `Plaid.gs`, `PasteImport.gs`, `Upgrade.gs`,
  `Main.gs`, `QA.gs`, `Export.gs`, `SampleData.gs`, `Api.gs` (deployed on
  merge). Then Finance Tracker → Upgrade workbook once: it adds the tab and
  columns and creates the Expected Income rows from the paychecks already
  on Income; then check those rows' frequency and typical amounts.
- Tested: Node (rows created from sample paychecks with semimonthly
  recognised; frequency guesses for weekly, biweekly, semimonthly, monthly
  and a single date; no duplicates; plan formulas wired; Dashboard line;
  pay stub import creates rows for new employers; upgrade of a pre-3.4
  workbook). Not yet tried in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/expected-income`

## 2026-11-09 — Import from Claude: a paste window
- What changed: **Finance Tracker → Import from Claude (paste)…** opens a
  window with a text box. Paste the block, click **Check it** to see what
  would be added (one line per row, duplicates to be skipped, anything to
  check afterwards), then **Import N row(s)**. The Paste Import tab remains
  as a fallback (**Import the Paste Import tab**). Both paths share one
  importer; the window also accepts Windows line endings and a
  comma-separated block.
- Files changed in `apps-script/`: `PasteImport.gs`, new
  `PasteImportDialog.html`, `Main.gs` (deployed on merge). Nothing to run.
- Tested: Node (preview writes nothing and lists the row; import writes it;
  the same text again is reported as already imported; CSV accepted). Not
  yet tried in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/paste-import-dialog`

## 2026-11-09 — "Paused" shown in front of the rate
- What changed: while a debt's interest pause is in effect, the Interest Rate
  (APR) cell displays as "Paused · 6.0%" (the number underneath is unchanged,
  so nothing that reads it is affected). The label appears the moment
  Interest Paused? is ticked or Paused Until is edited, is refreshed by the
  nightly sync (so a pause that ends overnight loses it), and is restored
  after an upgrade.
- Files changed in `apps-script/`: `Tables.gs`, `Main.gs`, `Plaid.gs`,
  `Upgrade.gs`, `Config.gs` (deployed on merge). Nothing to run afterwards;
  the next Upgrade workbook or nightly sync labels rows already paused.
- Tested: Node (tick → label; expired end date or untick → plain rate).
  Not yet tried in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/paused-label`

## 2026-11-09 — Debts: pause interest, with an end date that unpauses by itself
- What changed: Debts gains **Interest Paused?** (checkbox) and **Paused
  Until** (date, optional). While the box is ticked and the date is blank or
  still ahead, the row's Estimated Monthly and Annual Interest are 0, so the
  Debts band total and the AI snapshot drop that interest too; the balance,
  payments and PSLF count are untouched. Once Paused Until passes, interest
  counts again without anyone unticking anything. The paused interest cell
  is tinted green while the pause is in effect. The snapshot marks the APR
  "(interest paused until …)" and counts how many debts are paused.
  Schema 3.3 (two appended columns; the two interest formulas change).
- Files changed in `apps-script/`: `Config.gs`, `Tables.gs`, `Export.gs`
  (deployed on merge). Then Finance Tracker → Upgrade workbook once (adds
  the two columns and rewrites the two formulas).
- Tested: Node (formulas honour the pause; snapshot counts a paused debt at
  0 and resumes after the end date; upgrade of a pre-3.3 workbook). Not yet
  tried in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/debt-interest-pause`
## 2026-11-09 — Pay stub import: a Claude skill plus Paste Import in the Sheet
- What changed:
  - **Paste Import** tab (with the feed tabs) and **Finance Tracker → Import
    pasted rows (from Claude)**. The owner pastes the block a Claude skill
    produced into A5; the import checks the marker line, maps the header line
    to the table's columns (keys or header text), parses dates and money,
    validates dropdown values, refuses with a plain message on an unknown
    column or a bad value before writing anything, skips rows already present
    (Income: person + pay date + gross), shows a YES/NO summary, writes the
    rows with IDs and Change Log entries, records the block's hash so the same
    block cannot be imported twice, links paycheck deposits, and reports in a
    status cell. Tables accepted now: Income, Credit Scores, Recurring
    Payments, Quarterly Debt Review, Transactions (`PASTE_IMPORT` in
    Config.gs). For Income an extra `stubTakeHome` column is compared with
    gross − deductions and a mismatch is noted on the row.
  - **`skills/paystub-import/`**: the skill (SKILL.md, the Income column
    guide, an example block) that reads pay stub photos or PDFs for either
    person, shows a review table and produces the block. `skills/README.md`
    says how to install it in claude.ai.
  - `linkIncomeDeposits_` is the quiet form of the menu action, reused after
    an import.
- Files changed in `apps-script/`: `Config.gs` (new tab, `PASTE_IMPORT`),
  new `PasteImport.gs`, `Main.gs`, `Upgrade.gs` (deployed on merge). Then
  Finance Tracker → Upgrade workbook once (adds the Paste Import tab; the
  upgrade leaves it alone afterwards so a pasted block is never wiped).
- Tested: Node (a three-row block → two Income rows with IDs and parsed
  numbers, the in-block duplicate skipped; net-pay check noted; status and
  hash; the same block again adds nothing; a re-pasted block of existing
  records skipped; unknown column and bad date refused before writing; Change
  Log entries). Not yet tried in Google; the skill itself not yet tried on a
  real stub.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/paystub-import`
## 2026-11-09 — Cards the bank reports as loans; issuer aliases; QA check moved with the Dashboard
- What changed: Independent Bank's credit card is issued by Elan and came
  through Plaid typed as a loan named "Elan Credit Card", so it landed as a
  Loan account, got a Personal Loan row on Debts, and the Dashboard's
  Independent Bank card line read "not connected yet". Now (1) an account the
  bank types as a loan but names a credit card (or subtype credit card / line
  of credit) is typed Credit Card; (2) the Dashboard's card lines match any
  of the issuer's names (`patterns` in `DASH_ACCOUNTS.cards`: Independent
  Bank ↔ Elan, American Express ↔ Amex) and so does the empty-Debts-row
  matching at connect time (`issuerAliases_`); (3) an unconnected line shows
  — with "not connected yet" in the small column instead of overflowing the
  balance cell; (4) QA's awaiting-review check reads the Selected Month row
  (B10) instead of row 3. The owner's Sheet was corrected by hand: ACC-017
  typed Credit Card, DEBT-011 renamed and typed Credit Card, ACC-009 and
  DEBT-006 marked for deletion.
- Files changed in `apps-script/`: `Config.gs`, `Dashboard.gs`, `Plaid.gs`,
  `QA.gs` (deployed on merge). Then Finance Tracker → Upgrade workbook once
  (rebuilds the Dashboard), then Re-apply rules to waiting rows (the Elan
  card's staged rows were classified as loan activity).
- Tested: Node (loan-typed card → Credit Card; aliases; Dashboard formulas
  carry the Elan pattern and the not-connected text). Not yet tried in
  Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/dashboard-card-fixes`
## 2026-11-09 — Reminders is the last tab
- What changed: the Reminders tab moves from fifth to last in the tab
  order, as the owner asked. Nothing else moves.
- Files changed in `apps-script/`: `Config.gs` (deployed on merge). Then
  Finance Tracker → Upgrade workbook once (it reorders the tabs).
- Tested: Node. Not yet tried in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/reminders-last-tab`

## 2026-11-09 — Accounts at the top of the Dashboard; new tab order; typed rows get their IDs
- What changed:
  - **Accounts block on the Dashboard** (the owner's choice after several
    mockups): rows 3–7 now show Checking and Savings (Independent Bank) with
    tonight's balance and when it synced on the left, and the credit cards in
    the owner's order (Independent Bank, American Express, Capital One) with
    the amount owed, the lender's due date and a total on the right. Plain
    numbers: no trend lines, no minimums. A line reads "not connected yet"
    until its bank is connected. Layout in `DASH_ACCOUNTS` (Config.gs).
  - **"This month" section**: the Selected Month and the four cards (gross,
    take-home, spending, savings) and everything below them move down seven
    rows under a new bar. Selected Month is now B10; the input cells carry
    named ranges (`DASH_SELECTED_MONTH`, `DASH_CHECKLIST`) so the upgrade
    carries them over from either layout.
  - **Tab order**: Dashboard, Savings & Reserves, Debts, Goals, Reminders,
    then the ledgers and derived tables, Credit Scores, Categories, then
    Start Here with the setup and feed tabs (Accounts next to Connections).
  - **Typed rows get their IDs**: a row typed by hand on any ID-numbered
    table receives the next ID the moment a cell is filled (the owner's rent
    row sat outside every total because Recurring ID was blank). A new
    Recurring Payments row is also ticked Active, and a Due Day fills Next
    Payment Date when it was blank.
  - The separate Accounts Dashboard tab and Balance History table built
    earlier on this branch were dropped before merge (not wanted).
- Files changed in `apps-script/`: `Config.gs`, `Dashboard.gs`, `Main.gs`,
  `Upgrade.gs`, `Reference.gs` (deployed on merge). Then Finance Tracker →
  Upgrade workbook once (rebuilds the Dashboard, reorders the tabs).
- Tested: Node (accounts block cells and formulas; every later section
  found at its shifted row; named ranges; tab order; a typed Recurring row
  gets REC-xxx, Active and Next Payment Date; upgrade path). Not yet tried in
  Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/accounts-dashboard` (on top of `claude/credit-score-reminder`)

## 2026-11-08 — Credit score reminders; Reminders on their own tab
- What changed: the reminders (box, monthly email, Finance Tracker → Show
  reminders) now also flag each person whose latest Credit Scores entry is
  missing or older than the new App Setup setting *Credit score reminder
  after (months)* (default 3); there is no consumer credit-score feed, so
  this is the nudge instead. And the reminders box moves off the Dashboard
  onto a new **Reminders** tab (fourth tab, after Goals) with a note on where
  each item is updated; the Dashboard is back to columns A:I. Named range
  `REMINDERS_BOX` replaces `DASH_REMINDERS`.
- Files changed in `apps-script/`: `Config.gs` (new tab), `Dashboard.gs`,
  `Main.gs`, `Plaid.gs`, `Reference.gs`, `Upgrade.gs` (deployed on merge).
  Then Finance Tracker → Upgrade workbook once (adds the setting, builds the
  Reminders tab, trims the Dashboard).
- Tested: Node (never-entered scores flagged; a score entered today clears
  it; a five-month-old score stays flagged at 3 months and clears at 6; the
  Dashboard formula carries both people). Not yet tried in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/credit-score-reminder`

## 2026-11-08 — Goals move to their own tab
- What changed: the five Financial Goals boxes now live on a new **Goals**
  tab (third tab, right after the Dashboard) at full width, five rows tall
  each, instead of beside the Dashboard cards. The Dashboard keeps the
  calculated Reminders box beside the cards. Named ranges `GOAL_1`…`GOAL_5`
  move with the boxes; Upgrade workbook reads the goal text from wherever it
  is (the Goals tab, or the Dashboard panel of yesterday's build) before
  rebuilding and writes it back onto the Goals tab.
- Files changed in `apps-script/`: `Config.gs` (new tab in SHEETS and
  TAB_ORDER), `Dashboard.gs` (`buildGoals_`), `Main.gs`, `Upgrade.gs`
  (deployed on merge). Then Finance Tracker → Upgrade workbook once; it
  creates the Goals tab and moves any goal text already written.
- Tested: Node (Goals tab built third with the five named boxes; Dashboard
  keeps Reminders; upgrade from a workbook whose goals sat on the Dashboard
  moves the text to the new tab). Not yet tried in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/goals-tab`
## 2026-11-08 — Pension line in the AI snapshot
- What changed: Account Types gains **Pension**. A Pension row holds no
  balance, only Notes (projected monthly benefit, years of service, as-of
  date), is never counted as an asset (snapshot, net-worth snapshot helper
  and the live net-worth box all skip it), and the AI snapshot lists it under
  "Pensions (future monthly income; no balance, not counted in net worth)"
  with the Notes text. The owner's Sheet has a Pension row (ACC-016, Include
  in Net Worth = No) with a fill-in note.
- Files changed in `apps-script/`: `Config.gs` (list value), `Export.gs`,
  `Main.gs`, `Tables.gs` (deployed on merge). Then Finance Tracker → Upgrade
  workbook once (adds Pension to the dropdown and refreshes the net-worth
  box formula).
- Tested: Node (snapshot lists the pension from Notes and leaves it out of
  tracked net worth; list upgrade covered by the existing upgrade test). Not
  yet tried in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/pension-in-snapshot`

## 2026-11-07 — Financial Goals on the Dashboard; reminders for the few things still typed by hand
- What changed:
  - **Financial Goals**: a panel to the right of the Dashboard cards (columns
    K:N) with five large text boxes (four rows tall, wrapped, 12-point) under
    a "Financial Goals" title. The boxes are named `GOAL_1`…`GOAL_5`, are
    left unprotected, and Upgrade workbook carries their text through the
    Dashboard rebuild. Monthly / yearly breakdowns are left for later, as
    asked.
  - **Reminders**: a calculated box under the goals lists what needs a hand.
    Today that is a student loan whose PSLF official count was never entered
    or was last confirmed more than N months ago (App Setup setting *PSLF
    count reminder after (months)*, default 12). The nightly sync emails the
    owner the same list at most once every 30 days while something is due
    (App Setup setting *Email reminders*, on by default); Finance Tracker →
    **Show reminders** shows it any time.
  - The manifest gains the send-mail scope, so Google asks the owner to
    approve the new permission once.
- Files changed in `apps-script/`: `Dashboard.gs`, `Upgrade.gs`,
  `Reference.gs`, `Plaid.gs`, `Main.gs`, `appsscript.json` (deployed on
  merge). Then run Finance Tracker → Upgrade workbook once (rebuilds the
  Dashboard with the panel and App Setup with the two settings), then Bank
  feed → Sync now once and approve the email permission when Google asks.
- Tested: Node (panel and named ranges built; due reminders computed from
  Debts; the months setting honoured; email sent once then throttled; the
  App Setup switch respected; goals text and the setting survive an
  upgrade). Not yet tried in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/goals-and-reminders`

## 2026-11-07 — Lender data flows into Debts; loan servicers connect; PSLF progress; month rows add themselves
- What changed (the owner asked for as little typing as possible):
  - **Lender data → Debts.** The nightly sync now also reads Plaid Liabilities
    for every spending and loan connection and writes what the lender reports
    into each Debts row linked to one of its accounts: Interest Rate (APR),
    Minimum Payment, Due Day, and new columns **Next Payment Due**, **Last
    Payment (feed)**, **Loan Status / Plan** and **Feed Updated**; Original
    Balance is filled from the loan's origination principal when blank. New
    spending connections ask for Liabilities only where the bank supports it
    (`required_if_supported_products`, so no bank disappears from Plaid's
    list). A bank that offers none is marked once in the new Connections
    column **Liabilities Feed** and not asked again; Repair clears the mark.
  - **Loan or student loan servicer** is a fourth kind of connection in
    Connect a bank (`products: ['liabilities']`). Step 3 asks whose loans
    they are; every loan account gets a Debts row (an empty row the owner
    already made for that person and loan type is reused first, otherwise one
    is created, linked, grouped under Student Loans). Loan accounts in any
    kind of connection get the same treatment.
  - **PSLF progress.** Plaid no longer supplies PSLF counts (its field was
    tied to FedLoan), so Debts gains **PSLF Official Count** and **PSLF Count
    As Of** (typed from studentaid.gov now and then) plus calculated
    **Payments Since Count** (months with a Debt Payment to that debt after
    the as-of date), **PSLF Estimated Count** and **PSLF Remaining (of 120)**.
    The Debts band shows PSLF progress per person (the lowest loan), the
    Dashboard debt footnote repeats it, the AI snapshot lists it per loan and
    QA recomputes it.
  - **Month rows add themselves.** Each sync makes sure Monthly Plan has a
    row for the current month (target carried from the latest month) and
    Monthly Budget has this month's category rows (copied from the latest
    month that has any).
- Files changed in `apps-script/`: `Config.gs` (schema 3.2: Debts +9
  columns, Connections +1), `Plaid.gs`, `ConnectDialog.html`, `Tables.gs`,
  `Dashboard.gs`, `Export.gs`, `QA.gs`, `SampleData.gs` (deployed on merge).
  Then run Finance Tracker → **Upgrade workbook** once (adds the columns,
  redraws the Debts band and Dashboard), then **Bank feed → Sync now** (first
  lender data for Capital One, if Capital One offers it).
- Tested: Node (card APR / minimum / due day / next due / last payment to
  the linked Debts row; "not available" marked once; spending token asks for
  liabilities if supported; loan token asks for liabilities only; servicer
  connect → two loans → placeholder reused + one row created → first sync
  writes rate, minimum, principal, plan, status; PSLF formulas on feed-made
  rows; Debts band KPI; month rows added once; upgrade of a pre-3.2 workbook).
  Not yet tried in Google: everything above, including whether Plaid's
  existing Capital One connection returns Liabilities without new consent.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/liabilities-pslf-automation`

## 2026-11-07 — Clear sample data no longer breaks the live net-worth box; QA on an empty workbook
- What changed: the owner ran Clear sample data and QA then reported two
  problems. (1) Deleting the three sample Net Worth Snapshots rows removed
  whole rows, which took the live "Current Tracked Net Worth" box in columns
  M:N with them (its total became `#REF!`). `buildNetWorthHelper_` now resets
  its area before drawing so it can be redrawn over a shifted strip, and
  `clearSampleData` redraws it after deleting Net Worth rows. (2) "Monthly
  Summary has no month rows" was reported as FAIL although the tab fills
  itself from Income and Transactions; with neither entered it is now an
  INFO line.
- Files changed in `apps-script/`: `Tables.gs`, `Main.gs`, `QA.gs` (deployed
  on merge). Then run Finance Tracker → Upgrade workbook once: it redraws the
  net-worth box on the owner's Net Worth Snapshots tab.
- Tested: Node (clearSampleData leaves the box intact with its formulas; QA
  reports the empty summary as INFO with no raw rows and FAIL otherwise).
  Not yet tried in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/clear-sample-nw-helper`

## 2026-11-07 — Trial limit is 20 connections, not 10
- What changed: the owner's Plaid plan page reads "trial access for up to 20
  connections", not the 10 the tracker assumed. The limit is now one constant
  (`PLAID_TRIAL_LIMIT`, 20) used by Bank feed → Status and the connect
  dialog's counter and warning colours; both now say that Plaid's own count
  can be higher because it also counts attempts that never reached the Sheet
  (the owner's first Fidelity attempt is one). The Connections tab note and
  the docs say 20. Also: the connect dialog's "Saving and syncing…" button
  is hidden once the save finishes instead of staying greyed out.
- Files changed in `apps-script/`: `Config.gs`, `Plaid.gs`,
  `ConnectDialog.html` (deployed on merge). Nothing to run afterwards; the
  Connections tab's note text is refreshed by the next Upgrade workbook run
  if at all, and is cosmetic.
- Tested: Node (suite passes). Not yet tried in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/trial-limit-20`

## 2026-11-07 — Finish connecting resumes on the account-matching step
- What changed: the owner's Fidelity connection reached Plaid's Success page
  but the Sheet dialog had been closed, so Bank feed → Finish connecting
  exchanged the token and created CONN-002 (Pending), then opened the connect
  dialog on step 1 instead of the account matching, and forgot the accounts
  it had just read. A connected bank whose accounts are not yet matched is now
  remembered in Script Properties (`PLAID_PENDING_MAP`); the connect dialog
  and Finish connecting open straight on step 3 for it, with a note that no
  new slot is used. A Pending connection from before this change is rebuilt
  from Plaid (`/accounts/get`) the same way. Matching the accounts clears it.
- Files changed in `apps-script/`: `Config.gs`, `Plaid.gs`,
  `ConnectDialog.html` (deployed on merge). Then Bank feed → Finish
  connecting once to match Fidelity's account to ACC-012.
- Tested: Node (context resumes the unmapped connection; an older Pending
  row is rebuilt; Finish connecting opens the dialog without a Plaid
  session; mapping clears the memory). Not yet tried in Google.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/finish-connecting-resume`

## 2026-11-07 — Balance only: ask Plaid for account details instead of nothing
- What changed: the Balance only kind failed on its first real try with
  Plaid's `INVALID_FIELD — must provide at least one product`. Plaid's API
  definition confirms a Link token must name at least one product and never
  accepts `balance` as one (Balance comes with whatever else is asked for).
  The Balance only kind now asks for account details (`auth`), the product
  most institutions allow, and the dialog offers account-holder details
  (`identity`) as a fallback if Plaid flags the institution for that too.
  The tracker never reads either; the sync still only reads balances for
  these connections, which are still recorded as `balance` on Connections.
- Files changed in `apps-script/`: `Plaid.gs`, `ConnectDialog.html`
  (deployed on merge). Nothing to run afterwards.
- Tested: Node (balance mode sends `auth` only; fallback sends `identity`
  only; both recorded as balance connections). Not yet tried in Google
  against HealthEquity; which product HealthEquity allows is unknown until
  the owner tries.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/balance-only-via-auth`

## 2026-11-07 — Connect dialog: Balance only — any account type
- What changed: a third kind of connection in Bank feed → Connect a bank…
  that asks Plaid for no products, so only the balance is read nightly.
  Needed for HealthEquity, which Plaid flags "not supported" for both
  transactions and investment holdings, and useful for any institution that
  refuses the other two kinds. Connections rows record `balance` as the
  product; the sync already treats non-transaction connections as
  balance-only (`/accounts/get`).
- Files changed in `apps-script/`: `Plaid.gs`, `ConnectDialog.html`
  (deployed on merge). Nothing to run afterwards.
- Tested: Node (the balance-only link token sends an empty products list).
  Not yet tried in Google against HealthEquity.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/balance-only-connections`

## 2026-11-07 — Upgrade: quieter formula comparison; presentation strips redrawn
- What changed: `upgradeWorkbook` compared stored formulas character for
  character, but Google drops the quotes around one-word tab names
  (`'Income'!$C$5` → `Income!$C$5`), so unchanged formulas were rewritten on
  every run and listed in the report. The comparison now normalizes quotes
  and whitespace. The upgrade also redraws the Debts KPI band, the Recurring
  Payments summary and the Net Worth helper (presentation areas with no
  entered data), which it previously left at their old design — the owner's
  Debts band still showed the pre-3.1 labels.
- Files changed in `apps-script/`: `Upgrade.gs` (deployed on merge). Then run
  Finance Tracker → Upgrade workbook once to redraw the Debts band.
- Tested: Node (formula comparison; upgrade test checks the redrawn band).
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/upgrade-formula-compare`

## 2026-11-07 — First real Plaid connection: fixes from what it surfaced
- What changed: the owner connected Capital One through Plaid (the first
  live run of the feed: Hosted Link, token exchange, account mapping and the
  first sync all worked). Plaid returned two accounts, a credit card and the
  auto loan, and three things needed fixing:
  - A payment received inside a **loan account** was classified as Income.
    Activity in a Loan account is now suggested as Transfer (never income or
    spending); the loan's balance is what matters.
  - The connect dialog's step 3 now **pre-selects the owner's existing
    Accounts row** when the institution and account type match (e.g. Capital
    One + credit card → the existing Capital One card row), instead of
    defaulting to "Create a new row". Loan accounts are labelled "balance
    only".
  - **Debts · Latest Balance** now uses the linked account's live balance
    when it is newer than the last quarterly review (so a card or loan synced
    nightly shows today's balance), then the review, then the original
    balance. Balance As Of shows which. QA and the AI snapshot follow the same
    rule.
- Files changed in `apps-script/`: `Config.gs`, `Import.gs`, `Plaid.gs`,
  `ConnectDialog.html`, `QA.gs`, `Export.gs` (deployed automatically on
  merge; the Debts formula change is applied by Finance Tracker → Upgrade
  workbook, which rewrites changed formulas only).
- Tested: Node tests (loan classification, live-balance fallback in the
  snapshot) pass. Confirmed in Google: the full connect flow and first sync
  for one institution; Independent Bank was down on Plaid's side at the time.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/bank-feed-first-run-fixes`

## 2026-11-07 — Automatic deploy: merging to main pushes the code into the Sheet
- What changed: `.github/workflows/deploy.yml` runs the Node tests and then
  `clasp push -f` from `apps-script/` into the Apps Script project on every
  merge to `main` (and on demand). Two repository secrets are required:
  `CLASPRC_JSON` (from `clasp login` on the owner's computer) and
  `CLASP_SCRIPT_ID`. The manifest `appsscript.json` now lists every scope the
  script uses (spreadsheets, UI, email, triggers, external requests for
  Plaid). `AGENTS.md` and `README.md` describe the new flow; handoff pages
  now cover only in-Sheet steps.
- Files to paste into Apps Script: none from now on. One-time setup:
  `handoffs/2026-11-07-auto-deploy-setup.json`. The first deploy renames the
  project's `Code.gs` to `Config.gs` (clasp mirrors the repository).
- Tested: workflow syntax; `clasp push` itself can only be exercised by the
  first real run.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/bank-import-plaid`

## 2026-11-07 — Bank feed: Plaid connection, Import Rules, review workflow, split panel, student loans kept separate
- What changed:
  - **Import Rules** tab: one row per bank-description pattern (Contains /
    Starts With / Exact, optionally per account) that fills Type, Category,
    Subcategory, Spending Type, Person, Fund/Debt on imported rows. Each rule
    can **Auto-import** (straight to Transactions) or require a **Split**.
    Rules are made from a staged row with *Make a rule from the selected
    row…* and are applied to waiting rows at once.
  - **Import Staging** gains Status, Suggested Type/Person/Fund/Debt, Matched
    Rule, Merchant (from bank), Bank Category, Pending Transaction ID, Paired
    Import ID and Imported At. The engine (`Import.gs`) classifies rows,
    pairs transfers between owned accounts (both sides Transfer) and card
    payments (bank side Debt Payment to the linked debt, card side Transfer),
    replaces a pending charge with its posted version, and soft-deletes a
    transaction the bank withdraws. *Import reviewed rows* turns ticked rows
    into transactions; rows missing a category are held with a reason.
  - **Split panel** (side panel, `SplitPanel.html`): splits a staged or
    recorded transaction into balanced children; Remaining must reach $0.00.
  - **Connections** tab + **Plaid** (`Plaid.gs`): Hosted Link connect flow
    (`ConnectDialog.html`, three steps: kind of account → sign in at Plaid →
    map accounts), access tokens in Script Properties, nightly
    `/transactions/sync` with cursors, balances for balance-only accounts,
    Repair (update mode, never a new slot), layout check that pauses the
    sync instead of mis-writing, Status that never shows secrets.
  - **Accounts** gains External Account ID, Connection ID, Import
    Transactions?, Last Synced. Real accounts are preset: transactions for
    PayPal, Independent Bank ×3, Capital One; balance-only for Acorns,
    Fidelity, HSA.
  - **Debts** gains Debt Group (Household / Student Loans); the KPI band shows
    Household Debt, Student Loans and All Debt. Quarterly Debt Review gains a
    calculated Debt Group. Monthly Summary's *Reviewed Debt Balance* is
    renamed **Reviewed Household Debt** (excludes student loans) and a
    **Student Loan Balance** column is added; Monthly Review's *Total Debt
    Balance* is renamed **Household Debt Balance** with a Student Loan
    Balance column added. Net worth still counts all debt. Debt Types gains
    **Tax Debt**.
  - **Upgrade workbook (keeps data)** (`Upgrade.gs`): adds missing tabs,
    columns (appended), lists and renamed headers to a live workbook, refreshes
    formulas/validations/formatting and the documentation tabs, preserves
    settings and the Dashboard month, and stops before changing anything if a
    header was renamed by hand.
  - **Copy financial snapshot for AI…** (`Export.gs`, `ExportDialog.html`):
    a plain-text briefing — income by month and person, monthly cash flow,
    spending by category and type, this month's plan and budget, every fund,
    every debt (household and student loans separate, APR, minimums,
    estimated interest), accounts and tracked net worth, recurring
    obligations, latest credit scores, recent review notes, data-quality
    notes — computed from entered columns only, with a Copy button. For
    pasting into a Claude project.
  - Dashboard: awaiting-review count (top right) and household/student-loan
    footnote. App Setup: setting *auto-import detected transfers and card
    payments*. Menu reorganized with a **Bank feed** submenu.
- Files to paste into Apps Script: changed — `Config.gs` (as Code.gs),
  `Helpers.gs` (reading a table no longer creates a missing tab),
  `Reference.gs`, `Tables.gs`, `Dashboard.gs`, `SampleData.gs`, `QA.gs`,
  `Main.gs`, `Api.gs`; new — `Import.gs`, `Plaid.gs`, `Upgrade.gs`,
  `Export.gs`, `SplitPanel.html`, `RuleDialog.html`, `ConnectDialog.html`,
  `ExportDialog.html`. Then run `upgradeWorkbook` once (it takes a lock, so
  a second copy started early simply says to wait).
- Sheet changes needed: none by hand (the upgrade adds them). Script
  Properties to add by hand: `PLAID_CLIENT_ID`, `PLAID_SECRET`; then Bank
  feed → Set history start date, Connect a bank (×9), Turn nightly sync on.
- Tested: Node (`tests/run-tests.js`, mocked Sheets + mocked Plaid): rule
  matching and scoping, classification, transfer and card-payment pairing,
  review import with held-back rows, rule-from-dialog auto-import, split
  panel, Hosted Link connect → exchange → mapping → first sync (two pages,
  start-date filter, balances, cursor), pending→posted supersede, bank
  removal → soft delete, idempotent re-sync, layout-check pause, trigger
  on/off, status without secrets, repair in update mode, upgrade of an
  older workbook (tabs, columns, renames, lists, data preserved, idempotent,
  conflict stop). Not yet run in Google: everything above; Plaid Hosted Link
  against the real API; the HTML dialogs.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `claude/bank-import-plaid`

## 2026-11-07 — First build: the whole workbook from one Apps Script project
- What changed: a from-scratch rebuild of the Household Finance Tracker as a
  versioned Apps Script. `buildWorkbookWithSample` creates all 20 tabs in the
  handoff's phase order (reference tables → raw ledgers → import
  infrastructure → derived reporting → Dashboard → QA) with formulas,
  dropdowns, conditional formatting, named ranges, tagged sample data and a
  Finance Tracker menu. Fixes the three defects from the handoff (Dashboard
  Federal Tax rows and payroll headers; Monthly Budget soft-delete filter;
  Source Income ID validation plus an auto-link helper) and normalizes the
  Child Expenses taxonomy. Adds a split-transaction helper, Change Log
  capture on edit, a net-worth snapshot helper, in-sheet QA and a web-app
  scaffold. Details in `docs/BUILD_NOTES.md`.
- Files to paste into Apps Script (a brand-new blank Sheet): all nine files
  in `apps-script/` — `Config.gs`, `Helpers.gs`, `Reference.gs`, `Tables.gs`,
  `Dashboard.gs`, `SampleData.gs`, `QA.gs`, `Main.gs`, `Api.gs` — each as a
  Script file of the same name. Then run `buildWorkbookWithSample` once.
- Sheet changes needed (tabs, headers, settings): none by hand; the script
  creates everything. Do not run the build on a Sheet that holds real data.
- Tested: Node tests (`tests/run-tests.js`) pass. Confirmed in Google on
  2026-11-07: `runQA()` all PASS.
- Conversation: https://claude.ai/code/session_01XRPeQZr4LZj8gNZ59qZQ2V
- Branch: `main` (initial commit), then `claude/split-files-and-handoff`
  (repository layout to match the school-tools process; handoff page).
