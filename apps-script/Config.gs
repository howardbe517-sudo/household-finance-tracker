/**
 * Household Finance Tracker — Config.gs
 *
 * Single source of truth for sheet names, colors, dropdown lists, the
 * category taxonomy and the column schema of every table. Everything else
 * (builder, sample data, QA, API scaffold, data dictionary) reads from here.
 *
 * Formula templates use these tokens, resolved by resolveFormula_():
 *   {r}            current row number
 *   [@key]         same-table cell in the current row            -> $D5
 *   [@@key]        same-table open column range                   -> $D$5:$D
 *   [@^key]        same-table running range from first row to r  -> $L$5:$L5
 *   [TABLE.key]    another table's open column range              -> 'Transactions'!$D$5:$D
 */

const HFT = {
  TITLE: 'Household Finance Tracker',
  SCHEMA_VERSION: '3.33-rule-amounts-2026-12-07',
  BUILD_VERSION: '1.53.0',
  REPO_URL: 'https://github.com/howardbe517-sudo/household-finance-tracker',
  PERSONS: ['Ben', 'Valerie'],
  SAMPLE_TAG: 'SAMPLE',
  SAMPLE_USER: 'sample-data',
};

const SHEETS = {
  START: 'Start Here',
  DASH: 'Dashboard',
  FINSUM: 'Financial Summary',
  GOALS: 'Goals',
  REMINDERS: 'Reminders',
  TODO: 'To-Do & Reminders',
  GOALPLAN: 'Goals & Progress',
  HOUSE: 'House Plan',
  INCOME: 'Income',
  EXPECT: 'Expected Income',
  TX: 'Transactions',
  RECUR: 'Recurring Payments',
  BUDGET: 'Monthly Budget',
  PLAN: 'Monthly Plan',
  SUMMARY: 'Monthly Summary',
  FUNDS: 'Savings & Reserves',
  DEBTS: 'Debts',
  QDR: 'Quarterly Debt Review',
  NW: 'Net Worth Snapshots',
  ACCOUNTS: 'Accounts',
  REVIEW: 'Monthly Review',
  CATS: 'Categories',
  SETUP: 'App Setup',
  SOURCES: 'Sources',
  STAGING: 'Import Staging',
  RULES: 'Import Rules',
  CONN: 'Connections',
  PASTE: 'Paste Import',
  SPEND: 'Spending',
  UTILITIES: 'Utilities',
  UTIL: 'Utility Bills',
  GROCERY: 'Groceries',
  GROCHARTS: 'Grocery Charts',
  GROC: 'Grocery Items',
  GROCNAMES: 'Grocery Item Names',
  BILLCHG: 'Bill Changes',
  RECEIPTS: 'Receipts',
  LOG: 'Change Log',
  CREDIT: 'Credit Scores',
  MEDICAL: 'Medical Bills',
};

const TAB_ORDER = [
  // The owner's order (2026-11-09): the three tabs looked at most first, then goals and reminders,
  // the ledgers and derived tables, and the setup and feed tabs at the end. Import Staging sits
  // right after Transactions because the owner reviews it often.
  // 2026-11-10: Start Here (the guide) first, then Financial Summary, Dashboard, Spending.
  // 2026-11-12: the Dashboard tab is retired; its month view is the top of Spending and its
  // accounts block the top of Financial Summary. SHEETS.DASH stays so an old tab can be found and hidden.
  // 2026-11-15: Groceries after Utilities, then Grocery Charts (the owner: the graphs on their own tab); its two tables (Grocery Items, Grocery Item Names) after Utility Bills.
  // 2026-11-17: Bill Changes (one-week changes made on the calendar) right after Recurring Payments.
  // 2026-11-21: Receipts (receipt photos and how each card charge was split by them) after Grocery Item Names.
  // 2026-11-27: Goals & Progress (goals as rows with amounts, dates and progress) takes the place of the Goals tab's five text
  // boxes; the Goals tab stays, hidden, with whatever was written in it.
  // 2026-11-30 (the owner): Medical Bills (one row per medical bill, the deductible and the HSA) right after Debts.
  // 2026-11-27 (the owner): the to-do checklist first, since it is where he looks for what needs doing; the automatic
  // reminders show beside it, and the Reminders tab itself is hidden (it still feeds the monthly email and Show reminders).
  SHEETS.TODO, SHEETS.START, SHEETS.FINSUM, SHEETS.SPEND, SHEETS.UTILITIES, SHEETS.GROCERY, SHEETS.GROCHARTS, SHEETS.FUNDS, SHEETS.DEBTS, SHEETS.MEDICAL, SHEETS.GOALPLAN, SHEETS.HOUSE,
  SHEETS.INCOME, SHEETS.EXPECT, SHEETS.TX, SHEETS.STAGING, SHEETS.RECUR, SHEETS.BILLCHG, SHEETS.UTIL, SHEETS.GROC, SHEETS.GROCNAMES, SHEETS.RECEIPTS, SHEETS.BUDGET, SHEETS.PLAN, SHEETS.SUMMARY,
  SHEETS.QDR, SHEETS.NW, SHEETS.REVIEW, SHEETS.CREDIT, SHEETS.CATS,
  SHEETS.SETUP, SHEETS.SOURCES, SHEETS.RULES, SHEETS.CONN,
  SHEETS.PASTE, SHEETS.ACCOUNTS, SHEETS.LOG,
];

const COLORS = {
  NAVY: '#17324D',
  TEAL: '#1F6F78',
  PALE_BLUE: '#E8F0F7',
  TEXT: '#1F2933',
  MUTED_TEXT: '#5F6B7A',
  WHITE: '#FFFFFF',
  INPUT: '#FFF8E1',
  UNDER_FILL: '#EAF6EE', UNDER_FONT: '#24563A',
  OVER_FILL: '#F8D5DA', OVER_FONT: '#842029',
  WARN_FILL: '#FFF3CD', WARN_FONT: '#7A4E00',
  BEN: '#FBF3DE',        // pale warm cream
  VALERIE: '#FBE3D1',    // muted peach
  HOUSEHOLD: '#E6ECF2',  // pale blue-gray
  CARD_GROSS: '#DCEBF7',
  CARD_TAKEHOME: '#C9DDF0',
  CARD_SPENDING: '#FBE3D1',
  CARD_SAVINGS: '#DCEFE2',
  UNCATEGORIZED: '#FFCDD2',
  DELETED_TEXT: '#9AA5B1',
  FADED_TEXT: '#8A97A6',   // the Dashboard's faded gross card
  FADED_FILL: '#F1F4F7',
  BORDER: '#C9D2DC',
  BAND: '#EEF2F6',        // every other row of a table, a shade darker so rows are easier to tell apart (the owner, 2026-11-27)
  BOX_LINES: '#3B4754',   // the breakdown lines under a summary box: darker than MUTED_TEXT so they read easily (the owner, 2026-11-26)
};

const CATEGORY_COLORS = {
  'Housing': '#D6DAE1',
  'Food': '#FFF4C2',
  'Transportation': '#D9E8F7',
  'Childcare': '#D5CCF2',
  'Child Expenses': '#E4D9F5',
  'Health': '#D4F0E2',
  'Personal': '#EADFF5',
  'Entertainment': '#FDDCC4',
  'Travel': '#CDEDEB',
  'Pets': '#E6EBCF',
  'Gifts & Giving': '#F8DDE3',
  'Insurance': '#DCDDF5',
  'Taxes': '#EFE3D0',
  'Miscellaneous': '#E3E5E8',
  'Savings': '#CFE9D6',
  'Debt Payments': '#F6D5DB',
  'Income': '#D6EAF8',
};

/** Fixed dropdown lists. Stored on the Categories tab (columns J onward) as named ranges LIST_<key>. */
const LISTS = [
  { key: 'TRANSACTION_TYPES', header: 'Transaction Types', values: ['Income', 'Expense', 'Savings', 'Debt Payment', 'Transfer', 'Refund', 'Split Parent'] },
  { key: 'SPENDING_TYPES', header: 'Spending Types', values: ['Fixed', 'Flexible', 'Planned Irregular', 'Unexpected'] },
  { key: 'FUNDING_SOURCES', header: 'Funding Sources', values: ['Monthly Cash Flow', 'Sinking Fund', 'Emergency Fund', 'Other'] },
  { key: 'NEED_WANT', header: 'Need/Want', values: ['Need', 'Want'] },
  { key: 'FIXED_VARIABLE', header: 'Fixed/Variable (Deprecated)', values: ['Fixed', 'Variable'] },
  { key: 'HOUSEHOLD_PERSONAL', header: 'Household/Personal', values: ['Household', 'Personal'] },
  { key: 'PERSONS', header: 'Persons', values: ['Ben', 'Valerie'] },
  { key: 'OWNERS', header: 'Owners', values: ['Ben', 'Valerie', 'Household'] },
  { key: 'GOAL_KINDS', header: 'Goal Kinds', values: ['Pay off debt', 'Save up'] },
  { key: 'SAVING_CATEGORIES', header: 'Saving Categories', values: ['Food', 'Household Supplies', 'Subscriptions', 'Utilities', 'Transportation', 'Kids', 'Personal Care', 'Entertainment', 'Other'] },
  { key: 'SAVING_ESTIMATE', header: 'Saving Estimates', values: ['Firm', 'Rough'] },
  { key: 'SAVING_FREQ', header: 'Saving Frequencies', values: ['Daily', 'Weekly', 'Every 2 weeks', 'Monthly', 'Every 2 months', 'Every 3 months', 'Every 6 months', 'Yearly', 'One time'] },
  { key: 'ACCOUNT_TYPES', header: 'Account Types', values: ['Checking', 'Savings', 'Cash', 'Credit Card', 'Investment', 'Retirement', 'HSA', 'Loan', 'Property', 'Vehicle', 'Other', 'Pension'] },
  { key: 'INCOME_TYPES', header: 'Income Types', values: ['Salary', 'Hourly Wages', 'Bonus', 'Commission', 'Side Income', 'Reimbursement', 'Other'] },
  { key: 'FUND_TYPES', header: 'Fund Types', values: ['Emergency Fund', 'Sinking Fund', 'Short-Term Goal', 'Retirement', 'Education', 'Other'] },
  { key: 'DEBT_TYPES', header: 'Debt Types', values: ['Credit Card', 'Student Loan', 'Auto Loan', 'Mortgage', 'Personal Loan', 'Medical', 'Tax Debt', 'Other'] },
  { key: 'FREQUENCIES', header: 'Frequencies', values: ['Weekly', 'Biweekly', 'Monthly', 'Quarterly', 'Semiannual', 'Annual'] },
  { key: 'PAY_FREQUENCIES', header: 'Pay Frequencies', values: ['Weekly', 'Biweekly', 'Semimonthly', 'Monthly'] },
  { key: 'UTILITY_TYPES', header: 'Utility Types', values: ['Gas', 'Electric', 'Water & Sewer', 'Trash & Recycling', 'Internet', 'Phone', 'Other'] },
  { key: 'BILL_STATUSES', header: 'Bill Statuses', values: ['Paid', 'Due'] },
  { key: 'RECURRING_GROUPS', header: 'Recurring Groups', values: ['Housing', 'Utilities', 'Loans', 'Insurance', 'Subscriptions', 'Memberships', 'Other'] },
  { key: 'PAYMENT_TYPES', header: 'Payment Types', values: ['Bill', 'Subscription', 'Loan Payment', 'Insurance Premium', 'Membership', 'Transfer', 'Other'] },
  { key: 'TX_STATUSES', header: 'Transaction Statuses', values: ['Pending', 'Posted', 'Reviewed'] },
  { key: 'SPLIT_ROLES', header: 'Split Roles', values: ['Parent', 'Child'] },
  { key: 'REVIEW_STATUSES', header: 'Review Statuses', values: ['Not Started', 'In Progress', 'Complete'] },
  { key: 'PROVIDERS', header: 'Import Providers', values: ['Plaid', 'Manual CSV', 'Manual Entry', 'Other'] },
  { key: 'BUREAUS', header: 'Credit Bureaus', values: ['Experian', 'Equifax', 'TransUnion'] },
  { key: 'SCORE_MODELS', header: 'Score Models', values: ['FICO 8', 'FICO 9', 'FICO 10', 'VantageScore 3.0', 'VantageScore 4.0', 'Other'] },
  { key: 'YES_NO', header: 'Yes/No', values: ['Yes', 'No'] },
  { key: 'LOG_ACTIONS', header: 'Change Log Actions', values: ['Insert', 'Update', 'Soft Delete', 'Restore', 'Import', 'Split', 'Bulk Edit'] },
  { key: 'DEBT_GROUPS', header: 'Debt Groups', values: ['Household', 'Student Loans'] },
  { key: 'MATCH_TYPES', header: 'Rule Match Types', values: ['Contains', 'Starts With', 'Exact'] },
  { key: 'STAGING_STATUSES', header: 'Import Statuses', values: ['Needs Review', 'Needs Split', 'Ready', 'Imported', 'Ignored', 'Superseded', 'Removed'] },
  { key: 'CONNECTION_STATUSES', header: 'Connection Statuses', values: ['Active', 'Needs Attention', 'Disconnected', 'Pending'] },
  // 3.17: where a grocery receipt line came from
  { key: 'GROCERY_SOURCES', header: 'Grocery Sources', values: ['Costco export', 'Receipt photo'] },
  // 3.21: where a receipt stands: waiting for its card charge, matched and split, or needing a look
  { key: 'RECEIPT_STATUSES', header: 'Receipt Statuses', values: ['Waiting', 'Matched', 'Check'] },
  // 3.30 (the owner, 2026-11-30): medical bills: what the insurer did with the claim, and what paid the bill
  { key: 'MED_CLAIM_STATUSES', header: 'Medical Claim Statuses', values: ['Pending', 'Applied to deductible', 'Partially paid', 'Paid in full', 'Denied'] },
  { key: 'MED_PAID_FROM', header: 'Medical Bill Paid From', values: ['HSA card', 'Checking', 'Credit card', 'Other'] },
];

/**
 * Dropdown values taken out of a list. The upgrade removes them from the live list, unless a row still uses one
 * (then it stays and the report says so). 3.18: Parked for Bills (the owner pays every bill from checking).
 */
const RETIRED_LIST_VALUES = { FUND_TYPES: { values: ['Parked for Bills'], usedBy: ['FUNDS', 'fundType'] } };

/** Lists derived by formula from the taxonomy table on the Categories tab. */
const DERIVED_LISTS = [
  // Only rows ticked Active? (column G) feed the dropdowns, so a retired pair stops being offered
  // while rows that already use it still read.
  { key: 'ALL_CATEGORIES', header: 'All Categories (auto)',
    formula: '=IFERROR(UNIQUE(FILTER($B$5:$B,($B$5:$B<>"")*($G$5:$G=TRUE))),"")' },
  { key: 'EXPENSE_CATEGORIES', header: 'Expense Categories (auto)',
    formula: '=IFERROR(UNIQUE(FILTER($B$5:$B,($B$5:$B<>"")*($G$5:$G=TRUE)*($B$5:$B<>"Income")*($B$5:$B<>"Savings")*($B$5:$B<>"Debt Payments"))),"")' },
  { key: 'ALL_SUBCATEGORIES', header: 'All Subcategories (auto)',
    formula: '=IFERROR(SORT(UNIQUE(FILTER($D$5:$D,($D$5:$D<>"")*($G$5:$G=TRUE)))),"")' },
];
const LIST_FIRST_COL = 10;   // column J on Categories
const LIST_FIRST_ROW = 5;
const LIST_LAST_ROW = 60;

/**
 * Category taxonomy: [Category, Subcategory, Default Need/Want, Default Fixed/Variable, Default Spending Type]
 * Non-expense categories (Income, Savings, Debt Payments) carry no spending defaults.
 */
const TAXONOMY = [
  ['Income', 'Salary', '', '', ''],
  ['Income', 'Hourly Wages', '', '', ''],
  ['Income', 'Bonus', '', '', ''],
  ['Income', 'Side Income', '', '', ''],
  ['Income', 'Interest & Dividends', '', '', ''],
  ['Income', 'Tax Refund', '', '', ''],
  ['Income', 'Gift Received', '', '', ''],
  ['Income', 'Reimbursement', '', '', ''],
  ['Income', 'Other Income', '', '', ''],

  ['Housing', 'Mortgage or Rent', 'Need', 'Fixed', 'Fixed'],
  ['Housing', 'HOA Fees', 'Need', 'Fixed', 'Fixed'],
  ['Housing', 'Electric', 'Need', 'Fixed', 'Fixed'],
  ['Housing', 'Natural Gas', 'Need', 'Fixed', 'Fixed'],
  ['Housing', 'Water & Sewer', 'Need', 'Fixed', 'Fixed'],
  ['Housing', 'Trash & Recycling', 'Need', 'Fixed', 'Fixed'],
  ['Housing', 'Internet', 'Need', 'Fixed', 'Fixed'],
  ['Housing', 'Cell Phone', 'Need', 'Fixed', 'Fixed'],
  ['Housing', 'Home Maintenance', 'Need', 'Variable', 'Flexible'],
  ['Housing', 'Home Repair', 'Need', 'Variable', 'Unexpected'],
  ['Housing', 'Furniture & Decor', 'Want', 'Variable', 'Flexible'],
  ['Housing', 'Household Supplies', 'Need', 'Variable', 'Flexible'],

  ['Food', 'Groceries', 'Need', 'Variable', 'Flexible'],
  ['Food', 'Dining Out', 'Want', 'Variable', 'Flexible'],
  ['Food', 'Takeout & Delivery', 'Want', 'Variable', 'Flexible'],
  // 2026-11-13 (the owner's choice): Coffee & Snacks split in two so coffee-shop spending can be tracked on its own.
  // Coffee & Snacks left the taxonomy: the upgrade unticks its Active? and transactions that used it still read.
  ['Food', 'Coffee Shops', 'Want', 'Variable', 'Flexible'],
  ['Food', 'Snacks', 'Want', 'Variable', 'Flexible'],
  ['Food', 'Alcohol', 'Want', 'Variable', 'Flexible'],

  ['Transportation', 'Fuel', 'Need', 'Variable', 'Flexible'],
  ['Transportation', 'Routine Maintenance', 'Need', 'Variable', 'Flexible'],
  ['Transportation', 'Repairs', 'Need', 'Variable', 'Unexpected'],
  ['Transportation', 'Parking & Tolls', 'Need', 'Variable', 'Flexible'],
  ['Transportation', 'Registration & Fees', 'Need', 'Variable', 'Planned Irregular'],
  ['Transportation', 'Public Transit & Rideshare', 'Need', 'Variable', 'Flexible'],

  // Childcare (paying someone to watch the children) is its own category so it can be budgeted
  // and seen apart from the other child costs; the Financial Summary shows both and the total.
  // The household has one form of childcare, a nanny, so this is the only subcategory (owner,
  // 2026-11-09). A category with one active subcategory needs no subcategory choice on review.
  ['Childcare', 'Nanny', 'Need', 'Fixed', 'Fixed'],

  ['Child Expenses', 'Clothing', 'Need', 'Variable', 'Flexible'],
  ['Child Expenses', 'Medical', 'Need', 'Variable', 'Unexpected'],
  ['Child Expenses', 'Activities', 'Want', 'Variable', 'Flexible'],
  ['Child Expenses', 'Education', 'Need', 'Variable', 'Flexible'],
  ['Child Expenses', 'Supplies', 'Need', 'Variable', 'Flexible'],
  ['Child Expenses', 'Toys', 'Want', 'Variable', 'Flexible'],
  ['Child Expenses', 'Other', 'Need', 'Variable', 'Flexible'],

  ['Health', 'Doctor Visits', 'Need', 'Variable', 'Unexpected'],
  ['Health', 'Dental', 'Need', 'Variable', 'Unexpected'],
  ['Health', 'Vision', 'Need', 'Variable', 'Unexpected'],
  ['Health', 'Pharmacy & Prescriptions', 'Need', 'Variable', 'Flexible'],
  ['Health', 'Therapy & Counseling', 'Need', 'Variable', 'Flexible'],
  ['Health', 'Gym & Fitness', 'Want', 'Fixed', 'Fixed'],
  ['Health', 'Medical Bills', 'Need', 'Variable', 'Unexpected'],

  ['Personal', 'Clothing', 'Want', 'Variable', 'Flexible'],
  ['Personal', 'Haircuts & Grooming', 'Want', 'Variable', 'Flexible'],
  ['Personal', 'Personal Care', 'Need', 'Variable', 'Flexible'],
  ['Personal', 'Subscriptions', 'Want', 'Fixed', 'Fixed'],
  ['Personal', 'Hobbies', 'Want', 'Variable', 'Flexible'],
  // 2026-12-07 (the owner): Michaels purchases are crafting, tracked apart from other hobbies (RULE-043 pre-fills it).
  ['Personal', 'Crafts', 'Want', 'Variable', 'Flexible'],
  ['Personal', 'Education & Courses', 'Want', 'Variable', 'Flexible'],
  ['Personal', 'Spending Money', 'Want', 'Variable', 'Flexible'],
  ['Personal', 'Cash & ATM', 'Want', 'Variable', 'Flexible'],

  ['Entertainment', 'Streaming Services', 'Want', 'Fixed', 'Fixed'],
  ['Entertainment', 'Movies & Events', 'Want', 'Variable', 'Flexible'],
  ['Entertainment', 'Games & Apps', 'Want', 'Variable', 'Flexible'],
  ['Entertainment', 'Books & Music', 'Want', 'Variable', 'Flexible'],
  ['Entertainment', 'Outings & Recreation', 'Want', 'Variable', 'Flexible'],

  ['Travel', 'Airfare', 'Want', 'Variable', 'Planned Irregular'],
  ['Travel', 'Lodging', 'Want', 'Variable', 'Planned Irregular'],
  ['Travel', 'Rental Car & Transport', 'Want', 'Variable', 'Planned Irregular'],
  ['Travel', 'Travel Food', 'Want', 'Variable', 'Planned Irregular'],
  ['Travel', 'Activities & Excursions', 'Want', 'Variable', 'Planned Irregular'],
  ['Travel', 'Other Travel', 'Want', 'Variable', 'Planned Irregular'],

  ['Pets', 'Pet Food & Supplies', 'Need', 'Variable', 'Flexible'],
  ['Pets', 'Veterinary', 'Need', 'Variable', 'Unexpected'],
  ['Pets', 'Grooming & Boarding', 'Want', 'Variable', 'Flexible'],
  ['Pets', 'Other Pet', 'Want', 'Variable', 'Flexible'],

  ['Gifts & Giving', 'Gifts', 'Want', 'Variable', 'Flexible'],
  ['Gifts & Giving', 'Charitable Giving', 'Want', 'Variable', 'Flexible'],
  ['Gifts & Giving', 'Tithes & Recurring Donations', 'Want', 'Fixed', 'Fixed'],
  ['Gifts & Giving', 'Holidays', 'Want', 'Variable', 'Planned Irregular'],
  ['Gifts & Giving', 'Cards & Wrapping', 'Want', 'Variable', 'Flexible'],

  ['Insurance', 'Health Insurance (Non-Payroll)', 'Need', 'Fixed', 'Fixed'],
  ['Insurance', 'Auto Insurance', 'Need', 'Fixed', 'Fixed'],
  ['Insurance', 'Home / Renters Insurance', 'Need', 'Fixed', 'Fixed'],
  ['Insurance', 'Life Insurance', 'Need', 'Fixed', 'Fixed'],
  ['Insurance', 'Pet Insurance', 'Need', 'Fixed', 'Fixed'],
  ['Insurance', 'Other Insurance', 'Need', 'Fixed', 'Fixed'],

  ['Taxes', 'Federal Tax Payment', 'Need', 'Variable', 'Planned Irregular'],
  ['Taxes', 'State / Local Tax Payment', 'Need', 'Variable', 'Planned Irregular'],
  ['Taxes', 'Property Tax', 'Need', 'Fixed', 'Planned Irregular'],
  ['Taxes', 'Tax Preparation', 'Need', 'Variable', 'Planned Irregular'],
  ['Taxes', 'Other Taxes', 'Need', 'Variable', 'Planned Irregular'],

  ['Miscellaneous', 'Bank Fees', 'Need', 'Variable', 'Unexpected'],
  // what paying costs (the owner, 2026-11-12): fees for paying by card and late fees, totalled on the Financial Summary
  ['Miscellaneous', 'Card & Processing Fees', 'Want', 'Variable', 'Unexpected'],
  ['Miscellaneous', 'Late Fees', 'Want', 'Variable', 'Unexpected'],
  ['Miscellaneous', 'Postage & Shipping', 'Need', 'Variable', 'Flexible'],
  ['Miscellaneous', 'Other', 'Want', 'Variable', 'Flexible'],

  ['Savings', 'Emergency Fund', '', '', ''],
  ['Savings', 'Sinking Fund Contribution', '', '', ''],
  ['Savings', 'Short-Term Goal', '', '', ''],
  ['Savings', 'Retirement Contribution (Non-Payroll)', '', '', ''],
  ['Savings', 'Education Savings', '', '', ''],
  ['Savings', 'Investment Contribution', '', '', ''],
  ['Savings', 'Other Savings', '', '', ''],

  ['Debt Payments', 'Credit Card Payment', '', '', ''],
  ['Debt Payments', 'Student Loan Payment', '', '', ''],
  ['Debt Payments', 'Auto Loan Payment', '', '', ''],
  ['Debt Payments', 'Personal Loan Payment', '', '', ''],
  ['Debt Payments', 'Medical Debt Payment', '', '', ''],
  ['Debt Payments', 'Other Debt Payment', '', '', ''],
];

/* ------------------------------------------------------------------ */
/* Column schema                                                       */
/* ------------------------------------------------------------------ */
/**
 * Column spec: { key, h (header), w (width px), fmt, v (validation), f (formula template), note }
 *  fmt: 'currency' | 'date' | 'datetime' | 'month' | 'percent' | 'int' | 'text'
 *  v:   { list:'KEY' } | { derived:'KEY' } | { idsOf:'TABLE' } | { checkbox:true } | { date:true }
 */

const C = {
  cur: 'currency', date: 'date', dt: 'datetime', month: 'month', pct: 'percent', int: 'int', num2: 'num2', text: 'text',
};

const TABLES = {};

TABLES.CATS = {
  key: 'CATS', sheet: SHEETS.CATS, headerRow: 4, firstRow: 5, lastRow: 204,
  title: 'Categories & Reference Lists',
  note: 'Controlled taxonomy (one row per subcategory) plus every dropdown list used in the workbook. Apps and AI classify against this table; do not invent categories elsewhere.',
  idPrefix: 'CAT', idPattern: 'CAT-01 / SUB-0101', extraCols: 44, keepExtras: true,
  columns: [
    { key: 'categoryId', h: 'Category ID', w: 95 },
    { key: 'category', h: 'Category', w: 140 },
    { key: 'subcategoryId', h: 'Subcategory ID', w: 110 },
    { key: 'subcategory', h: 'Subcategory', w: 230 },
    { key: 'needWant', h: 'Default Need/Want', w: 120, v: { list: 'NEED_WANT' } },
    { key: 'fixedVariable', h: 'Default Fixed/Variable (Deprecated)', w: 150, v: { list: 'FIXED_VARIABLE' } },
    { key: 'active', h: 'Active?', w: 70, v: { checkbox: true } },
    { key: 'spendingType', h: 'Default Spending Type', w: 150, v: { list: 'SPENDING_TYPES' } },
  ],
};

TABLES.ACCOUNTS = {
  key: 'ACCOUNTS', sheet: SHEETS.ACCOUNTS, headerRow: 4, firstRow: 5, lastRow: 104,
  title: 'Accounts',
  note: 'One row per financial account or tracked asset. Balances are entered manually until Plaid is connected. Credit cards are liabilities; link them to a Debts row to avoid double-counting in net worth.',
  idPrefix: 'ACC', idPattern: 'ACC-001', logChanges: true,
  columns: [
    { key: 'id', h: 'Account ID', w: 95 },
    { key: 'name', h: 'Account Name', w: 220 },
    { key: 'institution', h: 'Institution', w: 160 },
    { key: 'accountType', h: 'Account Type', w: 120, v: { list: 'ACCOUNT_TYPES' } },
    { key: 'owner', h: 'Owner', w: 100, v: { list: 'OWNERS' } },
    { key: 'includeNW', h: 'Include in Net Worth?', w: 120, v: { list: 'YES_NO' } },
    { key: 'startingBalance', h: 'Starting Balance', w: 120, fmt: C.cur },
    { key: 'currentBalance', h: 'Current Balance', w: 120, fmt: C.cur },
    { key: 'lastUpdated', h: 'Last Updated', w: 110, fmt: C.date, v: { date: true } },
    { key: 'notes', h: 'Notes', w: 280 },
    { key: 'externalAccountId', h: 'External Account ID', w: 200,
      note: 'Added in 3.1: the bank feed\'s own ID for this account (Plaid account_id). Filled when a connection is finished; links synced transactions to this row.' },
    { key: 'connectionId', h: 'Connection ID', w: 110, v: { idsOf: 'CONN' },
      note: 'Added in 3.1: the Connections row (bank login) this account belongs to.' },
    { key: 'importTx', h: 'Import Transactions?', w: 110, v: { checkbox: true },
      note: 'Added in 3.1: ticked = the sync lands this account\'s transactions in Import Staging; unticked = balance only (Acorns, Fidelity, HSA).' },
    { key: 'lastSynced', h: 'Last Synced', w: 130, fmt: C.dt,
      note: 'Added in 3.1: when the bank feed last updated this balance.' },
    { key: 'payrollSource', h: 'Payroll Deposit From (Source ID)', w: 150, v: { idsOf: 'EXPECT' },
      note: 'Added in 3.15: for an account the bank feed cannot reach that a paycheck pays into through payroll (HSA, 401(k), 457): the Expected Income row of that paycheck. Each of its paychecks adds Payroll Deposit per Paycheck to Current Balance.' },
    { key: 'payrollPerPaycheck', h: 'Payroll Deposit per Paycheck', w: 130, fmt: C.cur,
      note: 'Added in 3.15: the amount each paycheck puts into this account, employer contributions included. Investment gains and withdrawals are not seen: type the real balance now and then and counting starts again from that day.' },
    { key: 'about', h: 'About This Account', w: 320,
      note: 'Added in 3.16: in plain words, what this account is and how it works. Shown in About your accounts at the bottom of Savings & Reserves.' },
    { key: 'paymentDueDay', h: 'Payment Due Day', w: 95, fmt: C.int,
      note: 'Added in 3.19: for a credit card paid from checking, the day of the month its payment is due. The calendar then treats the card as paid off from the paychecks: what is owed on it now (posted balance plus pending charges) is a bill on the next payday, payments already made and bills already charged to it are not counted again, and this day is shown as a reminder.' },
    { key: 'cardLast4', h: 'Card Last 4 (receipts)', w: 120, fmt: C.text,
      note: 'Added in 3.21: the last 4 digits printed on receipts for cards that pay from this account (a debit card for checking; several separated by commas). A receipt from a photo names its account by these. Kept only here in the Sheet.' },
  ],
};

TABLES.INCOME = {
  key: 'INCOME', sheet: SHEETS.INCOME, headerRow: 4, firstRow: 5, lastRow: 504,
  title: 'Income — Paycheck Database',
  note: 'Authoritative source for gross pay, payroll deductions and take-home. One row per paycheck. Bank deposits imported into Transactions link back here through Source Income ID. A deposit with no pay stub gets its row here automatically (Notes: From bank deposit); its gross and deductions are estimates until a stub replaces them.',
  idPrefix: 'INC', idPattern: 'INC-0001', logChanges: true, freezeCols: 2,
  columns: [
    { key: 'id', h: 'Income ID', w: 95 },
    { key: 'payDate', h: 'Pay Date', w: 100, fmt: C.date, v: { date: true } },
    { key: 'month', h: 'Month', w: 95, fmt: C.month, f: '=IF([@payDate]="","",DATE(YEAR([@payDate]),MONTH([@payDate]),1))' },
    { key: 'person', h: 'Person', w: 90, v: { list: 'PERSONS' } },
    { key: 'employer', h: 'Employer / Source', w: 170 },
    { key: 'incomeType', h: 'Income Type', w: 110, v: { list: 'INCOME_TYPES' } },
    { key: 'gross', h: 'Gross Pay', w: 105, fmt: C.cur },
    { key: 'fedTax', h: 'Federal Tax', w: 100, fmt: C.cur },
    { key: 'stateTax', h: 'State / Local Tax', w: 110, fmt: C.cur },
    { key: 'ssMed', h: 'Social Security & Medicare', w: 130, fmt: C.cur },
    { key: 'health', h: 'Health / Insurance', w: 110, fmt: C.cur },
    { key: 'retirement', h: 'Retirement Contribution', w: 120, fmt: C.cur },
    { key: 'otherDed', h: 'Other Deductions', w: 110, fmt: C.cur },
    { key: 'totalDed', h: 'Total Deductions', w: 115, fmt: C.cur, f: '=IF([@id]="","",SUM([@fedTax]:[@otherDed]))' },
    { key: 'takeHome', h: 'Take-Home Pay', w: 115, fmt: C.cur, f: '=IF([@id]="","",N([@gross])-[@totalDed])' },
    { key: 'depositAccount', h: 'Deposit Account ID', w: 120, v: { idsOf: 'ACCOUNTS' } },
    { key: 'notes', h: 'Notes', w: 220 },
    { key: 'lastUpdated', h: 'Last Updated', w: 110, fmt: C.date, v: { date: true } },
    { key: 'linkedTx', h: 'Linked Deposit TX', w: 120,
      f: '=IF([@id]="","",IFERROR(INDEX(FILTER([TX.id],[TX.sourceIncomeId]=[@id],[TX.isDeleted]<>TRUE),1),"Unlinked"))',
      note: 'Added in the 3.0 rebuild: shows the Transactions deposit linked to this paycheck, or "Unlinked".' },
  ],
};

TABLES.EXPECT = {
  key: 'EXPECT', sheet: SHEETS.EXPECT, headerRow: 4, firstRow: 5, lastRow: 54,
  title: 'Expected Income — Regular Paychecks',
  note: 'One row per regular paycheck (a person at an employer). The typical amounts and pay frequency give the expected monthly income that the Monthly Plan and the Spending tab work from. Rows are created from the first paycheck imported for each employer; correct the frequency and typical amounts here when they are wrong. One-off income is entered on Income as usual and shows up in the actuals, not here.',
  idPrefix: 'EXP', idPattern: 'EXP-001', logChanges: true,
  columns: [
    { key: 'id', h: 'Source ID', w: 90 },
    { key: 'person', h: 'Person', w: 90, v: { list: 'PERSONS' } },
    { key: 'employer', h: 'Employer / Source', w: 190 },
    { key: 'frequency', h: 'Pay Frequency', w: 110, v: { list: 'PAY_FREQUENCIES' } },
    { key: 'typicalGross', h: 'Typical Gross (per paycheck)', w: 130, fmt: C.cur },
    { key: 'typicalTakeHome', h: 'Typical Take-Home (per paycheck)', w: 140, fmt: C.cur },
    { key: 'active', h: 'Active?', w: 70, v: { checkbox: true } },
    { key: 'perMonth', h: 'Paychecks per Month (average)', w: 125, fmt: C.num2,
      f: '=IF([@id]="","",SWITCH([@frequency],"Weekly",52/12,"Biweekly",26/12,"Semimonthly",2,"Monthly",1,0))' },
    { key: 'monthlyTakeHome', h: 'Typical Month Take-Home', w: 140, fmt: C.cur, f: '=IF([@id]="","",IF([@active]=TRUE,N([@typicalTakeHome])*N([@perMonth]),0))' },
    { key: 'monthlyGross', h: 'Typical Month Gross', w: 130, fmt: C.cur, f: '=IF([@id]="","",IF([@active]=TRUE,N([@typicalGross])*N([@perMonth]),0))' },
    { key: 'lastPayDate', h: 'Last Paycheck', w: 105, fmt: C.date,
      f: '=IF([@id]="","",IFERROR(LET(d,MAXIFS([INCOME.payDate],[INCOME.person],[@person],[INCOME.employer],[@employer]),IF(d=0,"",d)),""))' },
    { key: 'lastTakeHome', h: 'Last Take-Home', w: 110, fmt: C.cur,
      f: '=IF(OR([@id]="",[@lastPayDate]=""),"",SUMIFS([INCOME.takeHome],[INCOME.person],[@person],[INCOME.employer],[@employer],[INCOME.payDate],[@lastPayDate]))' },
    { key: 'deviation', h: 'Last vs Typical', w: 110, fmt: C.cur, f: '=IF(OR([@lastTakeHome]="",N([@typicalTakeHome])=0),"",[@lastTakeHome]-[@typicalTakeHome])',
      note: 'How far the latest paycheck was from the typical amount; a standing difference means the typical amount needs updating.' },
    { key: 'paydaysThisMonth', h: 'Paydays This Month', w: 105, fmt: C.num2,
      f: '=IF([@id]="","",LET(ms,DATE(YEAR(TODAY()),MONTH(TODAY()),1),me,EOMONTH(ms,0),' + 'IFERROR(IF([@frequency]="Biweekly",IF(N([@lastPayDate])=0,26/12,INT((me-N([@lastPayDate]))/14)+INT((N([@lastPayDate])-ms)/14)+1),IF([@frequency]="Weekly",IF(N([@lastPayDate])=0,52/12,INT((me-N([@lastPayDate]))/7)+INT((N([@lastPayDate])-ms)/7)+1),IF([@frequency]="Semimonthly",2,IF([@frequency]="Monthly",1,0)))),0)' + '))',
      note: 'Biweekly and weekly pay are counted from the last pay date and the pay cycle, so a three-paycheck month shows 3; until a paycheck exists the yearly average is used (26/12 or 52/12). Semimonthly is 2, monthly 1.' },
    { key: 'expectedThisMonth', h: 'Expected This Month', w: 125, fmt: C.cur, f: '=IF([@id]="","",IF([@active]=TRUE,N([@typicalTakeHome])*N([@paydaysThisMonth]),0))' },
    { key: 'notes', h: 'Notes', w: 240 },
    { key: 'payrollDepositAccount', h: 'Payroll Deposit To (Account ID)', w: 150, v: { idsOf: 'ACCOUNTS' },
      note: 'Added in 3.14 for one account per paycheck. Since 3.15 the setting lives on Accounts (Payroll Deposit From), where several accounts can draw on one paycheck; a value here still works.' },
    { key: 'payrollDepositAmount', h: 'Payroll Deposit per Paycheck', w: 130, fmt: C.cur,
      note: 'Added in 3.14: the amount each paycheck puts into Payroll Deposit To. Withdrawals are not seen: type the account\'s balance on Accounts after one and counting starts again from that day.' },
    { key: 'payDays', h: 'Paydays (days of month)', w: 120, fmt: C.text,
      note: 'Added in 3.22, for Semimonthly pay: the two days of the month the paycheck lands, for example 1, 15. Blank means the 15th and the last day. A payday on a Saturday or Sunday is shown on the Friday before on the bills calendar; bank holidays are not moved, but a paycheck paid a day or two early still counts for its payday.' },
  ],
};

TABLES.TX = {
  key: 'TX', sheet: SHEETS.TX, headerRow: 4, firstRow: 5, lastRow: 1004,
  title: 'Transactions — Master Ledger',
  note: 'One financial event per row. Spending = Expense − Refund (soft-deleted rows and Split Parents excluded). Savings, Debt Payment and Transfer rows are never counted as spending. Rows are never hard-deleted: tick Is Deleted instead.',
  idPrefix: 'TX', idPattern: 'TX-000001', logChanges: true, freezeCols: 3,
  columns: [
    { key: 'id', h: 'Transaction ID', w: 105 },
    { key: 'date', h: 'Date', w: 95, fmt: C.date, v: { date: true } },
    { key: 'description', h: 'Description', w: 220 },
    { key: 'amount', h: 'Amount ($)', w: 100, fmt: C.cur },
    { key: 'type', h: 'Type', w: 110, v: { list: 'TRANSACTION_TYPES' } },
    { key: 'category', h: 'Category', w: 130, v: { derived: 'ALL_CATEGORIES' } },
    { key: 'subcategory', h: 'Subcategory', w: 180, v: { derived: 'ALL_SUBCATEGORIES' } },
    { key: 'accountId', h: 'Account ID', w: 95, v: { idsOf: 'ACCOUNTS' } },
    { key: 'person', h: 'Person', w: 90, v: { list: 'OWNERS' } },
    { key: 'hhPersonal', h: 'Household/Personal', w: 110, v: { list: 'HOUSEHOLD_PERSONAL' } },
    { key: 'fixedVariable', h: 'Fixed/Variable (Deprecated)', w: 120, v: { list: 'FIXED_VARIABLE' } },
    { key: 'needWant', h: 'Need/Want', w: 85, v: { list: 'NEED_WANT' } },
    { key: 'fundId', h: 'Fund ID', w: 95, v: { idsOf: 'FUNDS' } },
    { key: 'debtId', h: 'Debt ID', w: 95, v: { idsOf: 'DEBTS' } },
    { key: 'recurring', h: 'Recurring?', w: 80, v: { checkbox: true } },
    { key: 'status', h: 'Status', w: 90, v: { list: 'TX_STATUSES' } },
    { key: 'month', h: 'Month', w: 95, fmt: C.month, f: '=IF([@date]="","",DATE(YEAR([@date]),MONTH([@date]),1))' },
    { key: 'notes', h: 'Notes', w: 220 },
    { key: 'createdAt', h: 'Created At', w: 130, fmt: C.dt },
    { key: 'updatedAt', h: 'Updated At', w: 130, fmt: C.dt },
    { key: 'spendingType', h: 'Spending Type', w: 120, v: { list: 'SPENDING_TYPES' } },
    { key: 'fundingSource', h: 'Funding Source', w: 125, v: { list: 'FUNDING_SOURCES' } },
    { key: 'sourceIncomeId', h: 'Source Income ID', w: 115, v: { idsOf: 'INCOME' } },
    { key: 'isDeleted', h: 'Is Deleted', w: 80, v: { checkbox: true } },
    { key: 'deletedAt', h: 'Deleted At', w: 130, fmt: C.dt },
    { key: 'validationFlag', h: 'Validation Flag', w: 260, f: '__TX_VALIDATION__' },
    { key: 'createdBy', h: 'Created By', w: 110 },
    { key: 'updatedBy', h: 'Updated By', w: 110 },
    { key: 'splitRole', h: 'Split Role', w: 85, v: { list: 'SPLIT_ROLES' } },
    { key: 'parentTxId', h: 'Parent Transaction ID', w: 130, v: { idsOf: 'TX' } },
    { key: 'splitDiff', h: 'Split Difference ($)', w: 115, fmt: C.cur,
      f: '=IF([@id]="","",IF([@splitRole]="Parent",N([@amount])-SUMIFS([@@amount],[@@parentTxId],[@id],[@@isDeleted],"<>TRUE"),""))' },
    { key: 'receiptRef', h: 'Receipt Reference', w: 160 },
  ],
};

/** Validation Flag formula for Transactions (kept separate for readability). */
const TX_VALIDATION_FORMULA =
  '=IF([@id]="","",REGEXREPLACE(' +
  'IF([@date]="","Missing Date; ","")' +
  '&IF([@type]="","Missing Type; ","")' +
  '&IF(NOT(ISNUMBER([@amount])),"Missing Amount; ","")' +
  '&IF(AND(OR([@type]="Expense",[@type]="Refund",[@type]="Income",[@type]="Savings",[@type]="Debt Payment"),[@category]=""),"Missing Category; ","")' +
  '&IF(AND(OR([@type]="Expense",[@type]="Refund"),[@category]<>"",[@subcategory]=""),"Missing Subcategory; ","")' +
  '&IF(AND([@category]<>"",[@subcategory]<>"",COUNTIFS([CATS.category],[@category],[CATS.subcategory],[@subcategory])=0),"Subcategory Does Not Match Category; ","")' +
  '&IF(AND(OR([@type]="Expense",[@type]="Refund"),[@spendingType]=""),"Missing Spending Type; ","")' +
  '&IF(AND([@fundId]="",OR([@type]="Savings",[@fundingSource]="Sinking Fund",[@fundingSource]="Emergency Fund")),"Missing Fund ID; ","")' +
  '&IF(AND([@type]="Debt Payment",[@debtId]=""),"Missing Debt ID; ","")' +
  '&IF(AND([@type]="Split Parent",[@splitRole]<>"Parent"),"Set Split Role to Parent; ","")' +
  '&IF(AND([@splitRole]="Parent",[@type]<>"Split Parent"),"Parent Must Be Type Split Parent; ","")' +
  '&IF(AND([@splitRole]="Child",[@parentTxId]=""),"Missing Parent Transaction ID; ","")' +
  '&IF(AND([@splitRole]="Child",[@parentTxId]<>"",COUNTIF([@@id],[@parentTxId])=0),"Parent Transaction ID Not Found; ","")' +
  '&IF(AND([@splitRole]="Parent",ISNUMBER([@splitDiff]),ABS(N([@splitDiff]))>0.01),"Split Does Not Balance; ","")' +
  '&IF(AND([@type]="Income",[@sourceIncomeId]=""),"Missing Source Income ID; ","")' +
  '&IF(AND([@sourceIncomeId]<>"",COUNTIF([INCOME.id],[@sourceIncomeId])=0),"Source Income ID Not Found; ","")' +
  '&IF(AND([@sourceIncomeId]<>"",COUNTIF([INCOME.id],[@sourceIncomeId])>0,IFERROR(ABS(N([@amount])-SUMIF([INCOME.id],[@sourceIncomeId],[INCOME.takeHome]))>0.01,FALSE)),"Deposit Does Not Match Take-Home; ","")' +
  '&IF(AND([@sourceIncomeId]<>"",COUNTIFS([@@sourceIncomeId],[@sourceIncomeId],[@@isDeleted],"<>TRUE")>1),"Income ID Linked More Than Once; ","")' +
  ',"; $",""))';

TABLES.RECUR = {
  key: 'RECUR', sheet: SHEETS.RECUR, headerRow: 40, firstRow: 41, lastRow: 240,
  title: 'Recurring Payments — Expected Obligations',
  note: 'Expected bills, subscriptions and other recurring obligations. This is NOT the ledger: actual payments are recorded in Transactions. Summary cards above are calculated from the raw table starting on row 40.',
  idPrefix: 'REC', idPattern: 'REC-001', logChanges: true, presentationRows: true,
  columns: [
    { key: 'id', h: 'Recurring ID', w: 95 },
    { key: 'name', h: 'Name', w: 200 },
    { key: 'paymentType', h: 'Payment Type', w: 120, v: { list: 'PAYMENT_TYPES' } },
    { key: 'group', h: 'Recurring Group', w: 120, v: { list: 'RECURRING_GROUPS' } },
    { key: 'category', h: 'Category', w: 130, v: { derived: 'ALL_CATEGORIES' } },
    { key: 'subcategory', h: 'Subcategory', w: 170, v: { derived: 'ALL_SUBCATEGORIES' } },
    { key: 'amount', h: 'Amount', w: 95, fmt: C.cur },
    { key: 'frequency', h: 'Frequency', w: 100, v: { list: 'FREQUENCIES' } },
    { key: 'monthlyEq', h: 'Monthly Equivalent', w: 115, fmt: C.cur,
      f: '=IF(OR([@id]="",NOT(ISNUMBER([@amount]))),"",SWITCH([@frequency],"Weekly",[@amount]*52/12,"Biweekly",[@amount]*26/12,"Monthly",[@amount],"Quarterly",[@amount]/3,"Semiannual",[@amount]/6,"Annual",[@amount]/12,[@amount]))' },
    { key: 'dueDay', h: 'Due Day', w: 75, fmt: C.int },
    { key: 'nextPayment', h: 'Next Payment Date', w: 120, fmt: C.date, v: { date: true } },
    { key: 'accountId', h: 'Account ID', w: 95, v: { idsOf: 'ACCOUNTS' } },
    { key: 'owner', h: 'Owner', w: 95, v: { list: 'OWNERS' } },
    { key: 'hhPersonal', h: 'Household/Personal', w: 110, v: { list: 'HOUSEHOLD_PERSONAL' } },
    { key: 'autoPay', h: 'Auto-Pay?', w: 80, v: { checkbox: true } },
    { key: 'active', h: 'Active?', w: 70, v: { checkbox: true } },
    { key: 'renewalDate', h: 'Renewal / Review Date', w: 125, fmt: C.date, v: { date: true } },
    { key: 'notes', h: 'Notes', w: 220 },
    { key: 'matchSource', h: 'Match / Source', w: 160 },
    { key: 'autoRecord', h: 'Record Automatically?', w: 110, v: { checkbox: true },
      note: 'Added in 3.13: tick for a fixed monthly bill that should count from its due day whether or not the bank has shown the payment (rent paid by Venmo). The sync writes it to Transactions at the Amount and reduces that entry as real payments with the same Category and Subcategory arrive, so the bill counts once.' },
  ],
};

TABLES.FUNDS = {
  key: 'FUNDS', sheet: SHEETS.FUNDS, headerRow: 4, firstRow: 5, lastRow: 54,
  title: 'Savings & Reserves — Funds',
  note: 'One row per fund (emergency fund, sinking funds, goals). Contributions come from Transactions with Type = Savings; withdrawals come from Expense rows that name the Fund ID. A purchase paid from a fund is still spending in the month it happens.',
  idPrefix: 'FUND', idPattern: 'FUND-001', logChanges: true,
  // only FUND-… rows are funds: the "About your accounts" reading section below the table has text in column A
  idRegex: '^FUND-',
  columns: [
    { key: 'id', h: 'Fund ID', w: 90 },
    { key: 'name', h: 'Fund Name', w: 200 },
    { key: 'fundType', h: 'Fund Type', w: 125, v: { list: 'FUND_TYPES' } },
    { key: 'target', h: 'Target Amount', w: 110, fmt: C.cur },
    { key: 'starting', h: 'Starting Amount', w: 110, fmt: C.cur },
    { key: 'contributions', h: 'Contributions', w: 110, fmt: C.cur,
      f: '=IF([@id]="","",SUMIFS([TX.amount],[TX.fundId],[@id],[TX.type],"Savings",[TX.isDeleted],"<>TRUE")+SUMIFS([TX.amount],[TX.fundId],[@id],[TX.type],"Transfer",[TX.isDeleted],"<>TRUE"))',
      note: 'Changed in 3.9: a Transfer that carries this Fund ID counts too. 3.18: the Parked for Bills rule is gone (bills are paid from checking).' },
    { key: 'withdrawals', h: 'Withdrawals', w: 110, fmt: C.cur,
      f: '=IF([@id]="","",SUMIFS([TX.amount],[TX.fundId],[@id],[TX.type],"Expense",[TX.isDeleted],"<>TRUE")+SUMIFS([TX.amount],[TX.fundId],[@id],[TX.type],"Debt Payment",[TX.isDeleted],"<>TRUE")-SUMIFS([TX.amount],[TX.fundId],[@id],[TX.type],"Refund",[TX.isDeleted],"<>TRUE"))',
      note: 'Changed in 3.9: a Debt Payment that carries this Fund ID counts too. 3.18: the Parked for Bills rule is gone.' },
    { key: 'current', h: 'Current Amount', w: 110, fmt: C.cur,
      f: '=IF([@id]="","",IF([@backingAccount]<>"",IFERROR(N(INDEX([ACCOUNTS.currentBalance],MATCH([@backingAccount],[ACCOUNTS.id],0))),0),N([@starting])+[@contributions]-[@withdrawals]))',
      note: 'A fund with a Backing Account shows that account\'s live balance; any other fund is Starting Amount + Contributions − Withdrawals. 3.18: nothing is subtracted for money parked for bills any more (bills are paid from checking).' },
    { key: 'targetDate', h: 'Target Date', w: 100, fmt: C.date, v: { date: true } },
    { key: 'plannedMonthly', h: 'Planned Monthly', w: 110, fmt: C.cur },
    { key: 'amountNeeded', h: 'Amount Needed', w: 110, fmt: C.cur, f: '=IF([@id]="","",MAX(N([@target])-[@current],0))' },
    { key: 'pctFunded', h: '% Funded', w: 85, fmt: C.pct, f: '=IF(OR([@id]="",N([@target])=0),"",MIN([@current]/[@target],1))' },
    { key: 'requiredMonthly', h: 'Required Monthly', w: 110, fmt: C.cur,
      f: '=IF(OR([@id]="",[@targetDate]=""),"",IF([@amountNeeded]<=0,0,[@amountNeeded]/MAX((YEAR([@targetDate])-YEAR(TODAY()))*12+MONTH([@targetDate])-MONTH(TODAY()),1)))' },
    { key: 'status', h: 'Status', w: 110,
      f: '=IF([@id]="","",IF(AND(N([@target])>0,[@current]>=[@target]),"Funded",IF(AND([@targetDate]<>"",[@targetDate]<TODAY()),"Past Target Date",IF(AND([@plannedMonthly]<>"",[@requiredMonthly]<>"",N([@plannedMonthly])<N([@requiredMonthly])),"Behind","On Track"))))' },
    { key: 'notes', h: 'Notes', w: 220 },
    { key: 'backingAccount', h: 'Backing Account ID', w: 120, v: { idsOf: 'ACCOUNTS' } },
  ],
};

TABLES.DEBTS = {
  key: 'DEBTS', sheet: SHEETS.DEBTS, headerRow: 7, firstRow: 8, lastRow: 57,
  title: 'Debts — Master Debt Table',
  note: 'One row per debt. Latest Balance comes from the linked account\'s nightly balance when there is one, else the newest Quarterly Debt Review, else Original Balance. With Original Balance As Of filled, the debt payments recorded since then lower it (interest at the APR added). For linked cards and loans the bank feed also fills the rate, minimum payment, due day and next due date. PSLF: type the official count from studentaid.gov now and then; the tracker counts payments since.',
  idPrefix: 'DEBT', idPattern: 'DEBT-001', logChanges: true, presentationRows: true,
  columns: [
    { key: 'id', h: 'Debt ID', w: 90 },
    { key: 'name', h: 'Debt Name', w: 190 },
    { key: 'debtType', h: 'Debt Type', w: 110, v: { list: 'DEBT_TYPES' } },
    { key: 'lender', h: 'Lender', w: 150 },
    { key: 'owner', h: 'Owner', w: 95, v: { list: 'OWNERS' } },
    { key: 'originalBalance', h: 'Original Balance', w: 115, fmt: C.cur },
    { key: 'apr', h: 'Interest Rate (APR)', w: 110, fmt: C.pct },
    { key: 'minPayment', h: 'Minimum Payment', w: 110, fmt: C.cur },
    { key: 'dueDay', h: 'Due Day', w: 75, fmt: C.int },
    { key: 'latestBalance', h: 'Latest Balance', w: 115, fmt: C.cur,
      f: '=IF([@id]="","",LET(q,MAXIFS([QDR.quarterEnd],[QDR.debtId],[@id]),ab,IFERROR(INDEX([ACCOUNTS.currentBalance],MATCH([@linkedAccount],[ACCOUNTS.id],0)),""),ad,IFERROR(N(INDEX([ACCOUNTS.lastUpdated],MATCH([@linkedAccount],[ACCOUNTS.id],0))),0),' +
         'rv,IF(q=0,N([@originalBalance]),SUMIFS([QDR.endingBalance],[QDR.debtId],[@id],[QDR.quarterEnd],q)),bdate,N([@balanceDate]),' +
         'IF(AND([@linkedAccount]<>"",ISNUMBER(ab),ad>=q),ab,IF(bdate=0,rv,' +
         'LET(useq,AND(q>0,q>=bdate),base,IF(useq,rv,N([@originalBalance])),start,IF(useq,q,bdate),' +
         'paid,SUMIFS([TX.amount],[TX.debtId],[@id],[TX.type],"Debt Payment",[TX.isDeleted],"<>TRUE",[TX.date],">"&start),' +
         'lastpay,MAXIFS([TX.date],[TX.debtId],[@id],[TX.type],"Debt Payment",[TX.isDeleted],"<>TRUE",[TX.date],">"&start),' +
         'intrate,IF(AND([@interestPaused]=TRUE,OR([@pausedUntil]="",[@pausedUntil]>=TODAY())),0,N([@apr])),' +
         'MAX(0,ROUND(base+IF(lastpay>0,base*intrate*(INT(lastpay)-start)/365,0)-paid,2)))))))',
      note: 'Changed in 3.1: when the debt is linked to an account whose balance is newer than the last quarterly review (e.g. a card or loan synced by the bank feed), that live balance is shown; otherwise the latest review; otherwise the original balance. Changed in 3.32 (the owner, 2026-12-07: a debt\'s balance should always follow its payments): when Original Balance As Of is filled, the Debt Payments recorded after that date (or after a newer quarterly review) lower the balance, plus simple interest on the starting balance at the APR up to the last of those payments (an estimate; rough when an interest pause began or ended after the start date, since the pause is judged as of today). Same rule in debtPaydown_ (Tables.gs).' },
    { key: 'balanceAsOf', h: 'Balance As Of', w: 110, fmt: C.date,
      f: '=IF([@id]="","",LET(q,MAXIFS([QDR.quarterEnd],[QDR.debtId],[@id]),ab,IFERROR(INDEX([ACCOUNTS.currentBalance],MATCH([@linkedAccount],[ACCOUNTS.id],0)),""),ad,IFERROR(N(INDEX([ACCOUNTS.lastUpdated],MATCH([@linkedAccount],[ACCOUNTS.id],0))),0),' +
         'bdate,N([@balanceDate]),' +
         'IF(AND([@linkedAccount]<>"",ISNUMBER(ab),ad>=q),IF(ad=0,"Linked account",ad),IF(bdate=0,IF(q=0,"No review yet",q),' +
         'LET(start,IF(AND(q>0,q>=bdate),q,bdate),lastpay,MAXIFS([TX.date],[TX.debtId],[@id],[TX.type],"Debt Payment",[TX.isDeleted],"<>TRUE",[TX.date],">"&start),IF(lastpay>0,INT(lastpay),start))))))',
      note: 'Date of the balance shown: the linked account\'s Last Updated, or the review\'s Quarter End. From 3.32, for a debt with Original Balance As Of: the date of the last payment counted, or that date (or the newer review) when none has been made since.' },
    { key: 'targetPayoff', h: 'Target Payoff Date', w: 115, fmt: C.date, v: { date: true } },
    { key: 'linkedAccount', h: 'Linked Account ID', w: 115, v: { idsOf: 'ACCOUNTS' } },
    { key: 'notes', h: 'Notes', w: 220 },
    { key: 'estMonthlyInterest', h: 'Estimated Monthly Interest', w: 130, fmt: C.cur,
      f: '=IF([@id]="","",IF(AND([@interestPaused]=TRUE,OR([@pausedUntil]="",[@pausedUntil]>=TODAY())),0,N([@latestBalance])*N([@apr])/12))',
      note: 'Changed in 3.3: 0 while Interest Paused? is ticked (and Paused Until, if set, has not passed).' },
    { key: 'estAnnualInterest', h: 'Estimated Annual Interest', w: 130, fmt: C.cur,
      f: '=IF([@id]="","",IF(AND([@interestPaused]=TRUE,OR([@pausedUntil]="",[@pausedUntil]>=TODAY())),0,N([@latestBalance])*N([@apr])))' },
    { key: 'group', h: 'Debt Group', w: 110, v: { list: 'DEBT_GROUPS' },
      note: 'Added in 3.1: Household or Student Loans. Student loans are totalled separately everywhere (they would swamp the household total); net worth still counts both.' },
    { key: 'nextDue', h: 'Next Payment Due', w: 110, fmt: C.date,
      note: 'Added in 3.2: written by the bank feed (Plaid Liabilities) where the lender provides it. The feed also fills Interest Rate, Minimum Payment and Due Day for linked cards and loans.' },
    { key: 'lastPayment', h: 'Last Payment (feed)', w: 150, note: 'Added in 3.2: date and amount of the last payment the lender reported.' },
    { key: 'loanStatus', h: 'Loan Status / Plan', w: 180, note: 'Added in 3.2: repayment plan and status reported by a student loan servicer; Current or Overdue for a card.' },
    { key: 'pslfOfficial', h: 'PSLF Official Count', w: 110, fmt: C.int,
      note: 'Added in 3.2: the qualifying-payment count shown on studentaid.gov the last time you checked. Entered by hand (there is no feed for it); the tracker counts payments made since.' },
    { key: 'pslfAsOf', h: 'PSLF Count As Of', w: 110, fmt: C.date, v: { date: true }, note: 'Added in 3.2: the date that official count was read.' },
    { key: 'pslfSince', h: 'Payments Since Count', w: 110, fmt: C.int,
      f: '=IF(OR([@id]="",[@pslfOfficial]=""),"",IFERROR(ROWS(UNIQUE(FILTER([TX.month],[TX.debtId]=[@id],[TX.type]="Debt Payment",[TX.isDeleted]<>TRUE,[TX.date]>N([@pslfAsOf])))),0))',
      note: 'Added in 3.2: months with a Debt Payment to this debt after the as-of date (one per month, as PSLF counts them).' },
    { key: 'pslfEstimated', h: 'PSLF Estimated Count', w: 110, fmt: C.int, f: '=IF(OR([@id]="",[@pslfOfficial]=""),"",N([@pslfOfficial])+N([@pslfSince]))',
      note: 'Added in 3.2: official count + payments since. An estimate until studentaid.gov confirms it.' },
    { key: 'pslfRemaining', h: 'PSLF Remaining (of 120)', w: 120, fmt: C.int, f: '=IF([@pslfEstimated]="","",MAX(120-[@pslfEstimated],0))' },
    { key: 'feedUpdated', h: 'Feed Updated', w: 130, fmt: C.dt, note: 'Added in 3.2: when the bank feed last wrote lender data to this row.' },
    { key: 'interestPaused', h: 'Interest Paused?', w: 95, v: { checkbox: true },
      note: 'Added in 3.3: tick while a debt is in forbearance, a 0% period or any relief that stops interest. The estimated interest for the row drops to 0 (the band and the AI snapshot follow), the rate shows as "Paused · 6.0%"; the balance and payments are unaffected.' },
    { key: 'pausedUntil', h: 'Paused Until', w: 110, fmt: C.date, v: { date: true },
      note: 'Added in 3.3: optional end date of the pause. After it passes, interest counts again by itself; leave blank for an open-ended pause.' },
    { key: 'plannedExtra', h: 'Planned Extra Payment', w: 120, fmt: C.cur,
      note: 'Added in 3.8: extra paid toward this debt each month on top of the minimum, set from Finance Tracker → Payoff planner… (or typed here). The Monthly Plan subtracts it with the debt payments.' },
    { key: 'balanceDate', h: 'Original Balance As Of', w: 120, fmt: C.date, v: { date: true },
      note: 'Added in 3.32 (the owner, 2026-12-07): for a debt the bank feed does not follow (a tax plan, a student loan paid by transfer), the date Original Balance was true. For loans, not cards (only payments are counted, not new purchases). Every Debt Payment recorded after it lowers Latest Balance, plus simple interest on the starting balance at the APR up to the last payment (an estimate; rough when an interest pause began or ended after this date). A newer Quarterly Debt Review takes over as the starting point. Leave blank to keep Original Balance as typed.' },
  ],
};

TABLES.MEDBILLS = {
  // 3.30 (the owner, 2026-11-30): one row per medical bill. A bill paid from the HSA is not monthly spending (the HSA is filled from
  // pay before taxes, so it never passes through take-home); it lowers the HSA balance on Accounts instead. A bill paid from checking
  // or a card is ordinary Health spending through the bank feed; Transaction ID can point to it. The plan-year figures at the top
  // (deductible, out-of-pocket) are typed from the insurer's site (MEDICAL inputs in Tables.gs).
  key: 'MEDBILLS', sheet: SHEETS.MEDICAL, headerRow: 17, firstRow: 18, lastRow: 217,
  title: 'Medical Bills',
  note: 'One row per medical bill: what the insurer did with the claim, what you owe and how it was paid. Paid from the HSA: not counted as monthly spending (the HSA is filled before taxes); type the new HSA balance on Accounts. Paid from checking or a card: counted as Health spending from the bank feed, as usual. Rows are never removed: tick Is Deleted.',
  idPrefix: 'MED', idPattern: 'MED-001', logChanges: true, presentationRows: true,
  columns: [
    { key: 'id', h: 'Bill ID', w: 90 },
    { key: 'serviceDate', h: 'Service Date', w: 100, fmt: C.date, v: { date: true } },
    { key: 'patient', h: 'Patient', w: 100 },
    { key: 'provider', h: 'Provider', w: 170 },
    { key: 'description', h: 'What It Was', w: 170 },
    { key: 'claimStatus', h: 'Claim Status', w: 150, v: { list: 'MED_CLAIM_STATUSES' } },
    { key: 'billed', h: 'Amount Billed', w: 110, fmt: C.cur },
    { key: 'allowed', h: 'After Insurance Discount', w: 120, fmt: C.cur },
    { key: 'insurancePaid', h: 'Insurance Paid', w: 110, fmt: C.cur },
    { key: 'youOwe', h: 'You Owe', w: 110, fmt: C.cur },
    { key: 'toDeductible', h: 'Applied to Deductible', w: 120, fmt: C.cur },
    { key: 'dueDate', h: 'Bill Due', w: 100, fmt: C.date, v: { date: true } },
    { key: 'amountPaid', h: 'Amount Paid', w: 110, fmt: C.cur },
    { key: 'paidDate', h: 'Paid On', w: 100, fmt: C.date, v: { date: true } },
    { key: 'paidFrom', h: 'Paid From', w: 110, v: { list: 'MED_PAID_FROM' } },
    { key: 'stillOwed', h: 'Still Owed', w: 110, fmt: C.cur,
      f: '=IF([@id]="","",IF([@isDeleted]=TRUE,0,MAX(N([@youOwe])-N([@amountPaid]),0)))' },
    { key: 'status', h: 'Status', w: 150,
      // order (data review 2026-11-30): a blank claim status asks for one; an overpayment is flagged; a denied bill that was paid
      // says so, and a denied bill past its due date says both
      f: '=IF([@id]="","",IF([@isDeleted]=TRUE,"Deleted",IF([@claimStatus]="","Enter the claim status",IF([@claimStatus]="Pending","Waiting for the claim",'
        + 'IF(N([@amountPaid])>N([@youOwe])+0.005,"Overpaid: ask for a refund",IF(AND(N([@youOwe])>0,N([@stillOwed])<=0.005),IF([@claimStatus]="Denied","Denied (paid)","Paid"),'
        + 'IF([@claimStatus]="Denied",IF(AND(ISNUMBER([@dueDate]),[@dueDate]<TODAY()),"Denied, past due: call the insurer","Denied: call the insurer"),'
        + 'IF(N([@youOwe])=0,"Nothing owed",IF(AND(ISNUMBER([@dueDate]),[@dueDate]<TODAY()),"Past due","Owed")))))))))' },
    { key: 'txId', h: 'Transaction ID', w: 105 },
    { key: 'notes', h: 'Notes', w: 260 },
    { key: 'createdAt', h: 'Created At', w: 130, fmt: C.dt },
    { key: 'isDeleted', h: 'Is Deleted', w: 80, v: { checkbox: true } },
    { key: 'deletedAt', h: 'Deleted At', w: 130, fmt: C.dt },
  ],
};

TABLES.QDR = {
  key: 'QDR', sheet: SHEETS.QDR, headerRow: 4, firstRow: 5, lastRow: 404,
  title: 'Quarterly Debt Review',
  note: 'Debt balances are reviewed in March, June, September and December instead of on the everyday Spending tab. One row per debt per quarter. Ending Balance feeds the Debts table and Monthly Summary.',
  idPrefix: 'QDR', idPattern: 'QDR-2026Q3-DEBT-001', logChanges: true,
  columns: [
    { key: 'id', h: 'Review ID', w: 170 },
    { key: 'quarterEnd', h: 'Quarter End', w: 105, fmt: C.date, v: { date: true } },
    { key: 'debtId', h: 'Debt ID', w: 95, v: { idsOf: 'DEBTS' } },
    { key: 'beginning', h: 'Beginning Balance', w: 120, fmt: C.cur },
    { key: 'payments', h: 'Payments', w: 105, fmt: C.cur },
    { key: 'interestFees', h: 'Interest & Fees', w: 105, fmt: C.cur },
    { key: 'adjustments', h: 'Adjustments', w: 105, fmt: C.cur },
    { key: 'endingBalance', h: 'Ending Balance', w: 115, fmt: C.cur,
      f: '=IF([@id]="","",MAX(N([@beginning])-N([@payments])+N([@interestFees])+N([@adjustments]),0))' },
    { key: 'notes', h: 'Notes', w: 220 },
    { key: 'trackedPayments', h: 'Tracked Payments (Transactions)', w: 150, fmt: C.cur,
      f: '=IF(OR([@id]="",[@quarterEnd]="",[@debtId]=""),"",SUMIFS([TX.amount],[TX.debtId],[@debtId],[TX.type],"Debt Payment",[TX.date],">"&EDATE([@quarterEnd],-3),[TX.date],"<="&[@quarterEnd],[TX.isDeleted],"<>TRUE"))',
      note: 'Added in the 3.0 rebuild: Debt Payment transactions in the quarter, for reconciling against statement payments.' },
    { key: 'group', h: 'Debt Group', w: 110,
      f: '=IF([@debtId]="","",IFERROR(INDEX([DEBTS.group],MATCH([@debtId],[DEBTS.id],0)),"Household"))',
      note: 'Added in 3.1: copied from the Debts row so monthly totals can keep student loans separate.' },
  ],
};

TABLES.CREDIT = {
  key: 'CREDIT', sheet: SHEETS.CREDIT, headerRow: 4, firstRow: 5, lastRow: 304,
  title: 'Credit Scores — Monthly History',
  note: 'Manual monthly entry (Plaid does not supply consumer FICO scores). The Financial Summary shows the newest row per person automatically. Score ID is generated from the date, person and row.',
  idPrefix: 'CS', idPattern: 'CS-20261107-B-001', logChanges: true,
  columns: [
    { key: 'id', h: 'Score ID', w: 160,
      f: '=IF(OR([@scoreDate]="",[@person]=""),"","CS-"&TEXT([@scoreDate],"yyyymmdd")&"-"&LEFT([@person],1)&"-"&TEXT(ROW()-4,"000"))' },
    { key: 'scoreDate', h: 'Score Date', w: 105, fmt: C.date, v: { date: true } },
    { key: 'person', h: 'Person', w: 90, v: { list: 'PERSONS' } },
    { key: 'score', h: 'Score', w: 75, fmt: C.int },
    { key: 'scoreModel', h: 'Score Model', w: 130, v: { list: 'SCORE_MODELS' } },
    { key: 'bureau', h: 'Bureau', w: 110, v: { list: 'BUREAUS' } },
    { key: 'source', h: 'Source', w: 160 },
    { key: 'notes', h: 'Notes', w: 240 },
  ],
};

TABLES.UTIL = {
  key: 'UTIL', sheet: SHEETS.UTIL, headerRow: 4, firstRow: 5, lastRow: 504,
  title: 'Utility Bills — One Row per Bill',
  note: 'Every gas, electric and water bill: the utility bills that change from month to month. Each such payment that reaches Transactions (category Housing, subcategory Natural Gas, Electric or Water & Sewer) is filed here by every sync: it completes the matching bill, or adds one. Past bills come in from statements through Finance Tracker → Import from Claude. The Utilities tab charts this table.',
  idPrefix: 'UB', idPattern: 'UB-0001', logChanges: true,
  columns: [
    { key: 'id', h: 'Bill ID', w: 90 },
    { key: 'utility', h: 'Utility', w: 120, v: { list: 'UTILITY_TYPES' } },
    { key: 'provider', h: 'Provider', w: 170 },
    { key: 'dueDate', h: 'Due Date', w: 100, fmt: C.date, v: { date: true } },
    { key: 'periodEnd', h: 'Billing Period Ends', w: 120, fmt: C.date, v: { date: true } },
    { key: 'days', h: 'Days Billed', w: 85, fmt: C.int },
    { key: 'amount', h: 'Amount', w: 95, fmt: C.cur },
    { key: 'status', h: 'Status', w: 80, v: { list: 'BILL_STATUSES' } },
    { key: 'paidDate', h: 'Paid On', w: 100, fmt: C.date, v: { date: true } },
    { key: 'txId', h: 'Transaction ID', w: 115 },
    { key: 'month', h: 'Month', w: 95, fmt: C.month, f: '=IF([@dueDate]="","",DATE(YEAR([@dueDate]),MONTH([@dueDate]),1))' },
    { key: 'perDay', h: 'Cost per Day', w: 95, fmt: C.cur, f: '=IF(OR([@amount]="",N([@days])=0),"",[@amount]/[@days])' },
    { key: 'source', h: 'Source', w: 140 },
    { key: 'notes', h: 'Notes', w: 240 },
    { key: 'cardFee', h: 'Card Fee', w: 85, fmt: C.cur,
      note: 'Added in 3.12: what the payment ran over the bill when it was paid by card (a processing fee). Filled in by the sync when it matches the payment to the bill; the Financial Summary totals it under Fees.' },
    { key: 'lateFee', h: 'Late Fee', w: 85, fmt: C.cur,
      note: 'Added in 3.12: a late fee the utility added to this bill. Typed in or loaded from statements; the Financial Summary totals it under Fees. The Amount stays the bill\'s own charges.' },
  ],
};

/** Transactions subcategories (under Housing) that are utility payments, and the utility each one files under. */
const UTILITY_FROM_SUBCATEGORY = { 'Natural Gas': 'Gas', 'Electric': 'Electric', 'Water & Sewer': 'Water & Sewer' };
/**
 * The utilities the Utilities tab tracks: only the bills that change from month to month (the
 * owner, 2026-11-12). Fixed bills such as internet, phone and trash are regular recurring payments
 * and stay on Recurring Payments and the Spending tab.
 */
const UTILITY_TRACKED = ['Gas', 'Electric', 'Water & Sewer'];

/**
 * Grocery receipts, one row per item line (the owner, 2026-11-15; any store since 2026-11-21). Costco was the first store whose
 * receipts carried items; since 2026-11-21 a photo from any store also splits its charge (Receipts.gs). Lines come from
 * Costco's purchase export or from a receipt photo, read by Claude and written here. A trip that
 * arrives both ways is counted once: the export copy is kept and the photo copy soft-deleted
 * (reconcileGroceryTrips_, matched on location, day and item subtotal). Each trip's card charge is
 * split by these lines into Groceries, Household Supplies, Fuel and so on (splitGroceryCharges_).
 * The Groceries tab reads this table.
 */
TABLES.GROC = {
  key: 'GROC', sheet: SHEETS.GROC, headerRow: 4, firstRow: 5, lastRow: 3004,
  title: 'Grocery Items — One Row per Receipt Line',
  note: 'Every item on a grocery receipt from any store: Costco\'s purchase export, or a receipt photo (Costco, Meijer, Walmart, Target). Item, Category and Subcategory come from Grocery Item Names by Item #: change a name or a category there and every line follows. A coupon is in Discount on the item it applies to; Net = Amount + Discount. A trip that came in twice (photo, then export) keeps the export copy; the photo copy is marked deleted. Bank Charge is the card charge the trip was matched to and split by.',
  idPrefix: 'GI', idPattern: 'GI-000001', logChanges: false,
  columns: [
    { key: 'id', h: 'Line ID', w: 95 },
    { key: 'tripId', h: 'Trip ID', w: 210 },
    { key: 'date', h: 'Date', w: 130, fmt: C.dt },
    { key: 'store', h: 'Store', w: 80 },
    { key: 'location', h: 'Location', w: 120 },
    { key: 'itemNo', h: 'Item #', w: 85 },
    { key: 'receiptName', h: 'Receipt Name', w: 150 },
    { key: 'qty', h: 'Qty', w: 60 }, // gas comes in gallons (11.762), so no whole-number format
    { key: 'unitPrice', h: 'Unit Price', w: 85, fmt: C.cur },
    { key: 'amount', h: 'Amount', w: 85, fmt: C.cur },
    { key: 'discount', h: 'Discount', w: 85, fmt: C.cur },
    { key: 'net', h: 'Net', w: 85, fmt: C.cur },
    { key: 'source', h: 'Source', w: 120, v: { list: 'GROCERY_SOURCES' } },
    { key: 'receiptNo', h: 'Receipt / Order #', w: 200 },
    { key: 'txId', h: 'Bank Charge', w: 105 },
    { key: 'isDeleted', h: 'Is Deleted', w: 80, v: { checkbox: true } },
    { key: 'deletedAt', h: 'Deleted At', w: 130, fmt: C.dt },
    { key: 'notes', h: 'Notes', w: 220 },
    { key: 'item', h: 'Item', w: 170, f: '=IF([@id]="","",TRIM(IFERROR(LET(n,INDEX([GROCNAMES.item],MATCH([@itemNo],[GROCNAMES.itemNo],0)),IF(n="",[@receiptName],n)),[@receiptName])))',
      note: 'Changed in 3.24: spaces at either end are dropped, so "Milk" and "Milk " are one item on the Groceries tab.' },
    { key: 'category', h: 'Category', w: 120, f: '=IF([@id]="","",IFERROR(LET(c,INDEX([GROCNAMES.category],MATCH([@itemNo],[GROCNAMES.itemNo],0)),IF(c="","Food",c)),"Food"))' },
    { key: 'subcategory', h: 'Subcategory', w: 150, f: '=IF([@id]="","",IFERROR(LET(c,INDEX([GROCNAMES.subcategory],MATCH([@itemNo],[GROCNAMES.itemNo],0)),IF(c="","Groceries",c)),"Groceries"))' },
    { key: 'month', h: 'Month', w: 95, fmt: C.month, f: '=IF([@date]="","",DATE(YEAR([@date]),MONTH([@date]),1))' },
  ],
};

/** What each receipt line is: a readable name and the spending category, one row per store item number. */
TABLES.GROCNAMES = {
  key: 'GROCNAMES', sheet: SHEETS.GROCNAMES, headerRow: 4, firstRow: 5, lastRow: 1004,
  title: 'Grocery Item Names — What Each Receipt Line Is',
  note: 'One row per store item number: the short name on the receipt, a readable name, and the Category and Subcategory the item counts under when a receipt splits its card charge. Two item numbers can share one name (for example two sizes of blueberries), so they add up together on the Groceries tab. An item number missing here counts as Food → Groceries under its receipt name.',
  idPrefix: 'GN', idPattern: 'GN-0001', logChanges: false,
  columns: [
    { key: 'id', h: 'Name ID', w: 85 },
    { key: 'store', h: 'Store', w: 80 },
    { key: 'itemNo', h: 'Item #', w: 85 },
    { key: 'receiptName', h: 'Receipt Name', w: 150 },
    { key: 'item', h: 'Item', w: 180 },
    { key: 'category', h: 'Category', w: 130, v: { derived: 'ALL_CATEGORIES' } },
    { key: 'subcategory', h: 'Subcategory', w: 170, v: { derived: 'ALL_SUBCATEGORIES' } },
    { key: 'notes', h: 'Notes', w: 220 },
  ],
};

/*
 * The To-Do & Reminders tab, top to bottom (the owner, 2026-11-27: "I already have too many tabs"; the checklist "should never have
 * more than 15 things on there"; savings grouped by category, biggest saver first; totals called estimated; a Stopped? box):
 *   rows 4–19   TODO   the checklist (15 rows, fixed)
 *   rows 22–30  STRAT  Our Money-Saving Strategies: a short typed list, no figures (8 rows, fixed)
 *   rows 33–46  Estimated Savings by Category: calculated, one formula, biggest first, and the total line in row 46
 *               (SAVINGS_BY_CAT; not a table)
 *   rows 49–    SAVEJ  Savings Journal (the last table on the tab, so it can grow)
 * fixedRows: the table never grows past lastRow, and reading it stops there (the next section starts below it).
 * sharesSheet: the table sits on a tab another table built; building it leaves the rest of the tab alone.
 * Columns A–E have the checklist's widths; buildSavingsSection_ (Tables.gs) draws the bars, the category block and the summary line.
 */
TABLES.TODO = {
  key: 'TODO', sheet: SHEETS.TODO, headerRow: 4, firstRow: 5, lastRow: 19, extraCols: 8, fixedRows: true, frozenRows: 0,
  title: 'To-Do & Reminders',
  note: 'Your own checklist (15 rows): type a to-do, add a date and who it is for if you like (the date is for your reference only), and tick Done? when it is finished. To change the order, drag a row by its number on the left. The automatic reminders are in the strip just below; your money-saving strategies and the Savings Journal are further down.',
  idPrefix: '', idPattern: '(none)', logChanges: false,
  columns: [
    { key: 'task', h: 'To-Do', w: 340, note: 'Added in 3.25 (the owner, 2026-11-27).' },
    { key: 'done', h: 'Done?', w: 90, v: { checkbox: true } },
    { key: 'date', h: 'Date', w: 100, fmt: C.date, v: { date: true } },
    { key: 'person', h: 'For', w: 115, v: { list: 'OWNERS' } },
    { key: 'notes', h: 'Notes', w: 300 },
  ],
};

/** Our Money-Saving Strategies (the owner, 2026-11-27): the household's main ways of saving, as a short list to keep in mind. */
TABLES.STRAT = {
  key: 'STRAT', sheet: SHEETS.TODO, headerRow: 22, firstRow: 23, lastRow: 30, fixedRows: true, sharesSheet: true,
  mergeAcross: { col: 2, toCol: 10 }, // How We Do It is one wide text cell per row, B:J, merged across only (rows can still be dragged)
  title: 'Our Money-Saving Strategies',
  note: 'The main ways we save money, in a few words each, with how we do it. A reminder list: the figures are in the category table and the journal below.',
  idPrefix: '', idPattern: '(none)', logChanges: false,
  columns: [
    { key: 'strategy', h: 'Strategy', note: 'Added in 3.27 (the owner, 2026-11-27).' },
    { key: 'how', h: 'How We Do It' },
  ],
};

/**
 * Savings Journal (the owner, 2026-11-27): one row per change that saves money, with what it cost before and after and how often
 * that cost comes round. Est. Saving = (Old Cost − New Cost) × times a year; a one-time saving is counted once. A rough estimate
 * is entered as a yearly cost before and after (Ziploc bags reused twice: about half the yearly cost). A change ticked Stopped? is
 * kept but no longer counted. savingsPerYear_ / savingsTotals_ / savingsByCategory_ (Tables.gs) are the same arithmetic in
 * JavaScript, for the QA checks and the AI snapshot.
 */
const SAVING_TIMES_A_YEAR = { 'Daily': 365, 'Weekly': 52, 'Every 2 weeks': 26, 'Monthly': 12, 'Every 2 months': 6, 'Every 3 months': 4, 'Every 6 months': 2, 'Yearly': 1, 'One time': 1 };
TABLES.SAVEJ = {
  key: 'SAVEJ', sheet: SHEETS.TODO, headerRow: 49, firstRow: 50, lastRow: 149, sharesSheet: true,
  title: 'Savings Journal',
  note: 'Each change we made to save money: what it cost before, what it costs now, and how often. The estimated saving works itself out. For a rough estimate, type what it costs in a year before and after and pick Yearly (Ziploc bags washed and reused 2–3 times: about half the yearly cost). Tick Stopped? if you go back to the old way; the row stays but is no longer counted.',
  idPrefix: '', idPattern: '(none)', logChanges: false,
  columns: [
    { key: 'change', h: 'What We Changed', note: 'Added in 3.27 (the owner, 2026-11-27).' },
    { key: 'oldCost', h: 'Old Cost', fmt: C.cur, note: 'What it cost each time before the change (for a subscription, the monthly price; for a rough estimate, a year\'s cost).' },
    { key: 'newCost', h: 'New Cost', fmt: C.cur, note: 'What it costs each time now; 0 when it was cancelled.' },
    { key: 'often', h: 'How Often', v: { list: 'SAVING_FREQ' }, note: 'How often that cost comes round. One time: a saving that happens once (counted once, not every year).' },
    { key: 'category', h: 'Category', v: { list: 'SAVING_CATEGORIES', strict: true }, renamedFrom: 'Strategy', note: 'What the saving is on (Food, Household Supplies, Subscriptions…); the category table above adds them up. Only names on the list are accepted, so a typo never becomes a category of its own; add a new one below the Saving Categories list on the Categories tab. Was Strategy in 3.27.' },
    { key: 'yearly', h: 'Est. Saving (per Year, or Once)', w: 125, fmt: C.cur,
      f: '=IF([@change]="","",IF(OR([@often]="",[@oldCost]="",[@newCost]=""),"",(N([@oldCost])-N([@newCost]))*' +
        'SWITCH([@often],' + Object.keys(SAVING_TIMES_A_YEAR).map(k => '"' + k + '",' + SAVING_TIMES_A_YEAR[k]).join(',') + ',0)))',
      note: '(Old Cost − New Cost) × how many times a year; for One time, the saving once. Blank until Old Cost, New Cost and How Often are filled in. Red when negative: the change costs more now. Still worked out on a stopped row, but not counted in any total.' },
    { key: 'date', h: 'Date', w: 100, fmt: C.date, v: { date: true }, note: 'When the change started.' },
    { key: 'notes', h: 'Notes', w: 300, note: 'How the estimate was worked out, or anything else worth remembering.' },
    { key: 'stopped', h: 'Stopped?', w: 80, v: { checkbox: true }, note: 'Ticked when we went back to the old way: the row stays, greyed out, and is left out of every total.' },
    { key: 'estimate', h: 'Estimate', w: 80, v: { list: 'SAVING_ESTIMATE' }, note: 'Firm: real prices (a subscription that was cancelled). Rough: a guess (how many bags or loads a year, how often a bottle is bought). The total line splits the yearly saving into firm and rough; a blank counts as rough. Added in 3.29 (the owner, 2026-11-28).' },
  ],
};

/** Estimated Savings by Category: a calculated block between the strategies and the journal (rows on the To-Do tab). */
const SAVINGS_BY_CAT = { BAR_ROW: 32, HEADER_ROW: 33, FIRST_ROW: 34, ROWS: 12, TOTAL_ROW: 46, NOT_GROUPED: 'Not grouped', EMPTY: 'No savings logged yet' }; // TOTAL_ROW: the summary line, right under the block

/**
 * Goals & Progress (the owner, 2026-11-27): one row per goal, in priority order. A goal that names a debt (Debt ID) reads
 * that debt's Latest Balance; one that names a fund (Fund ID) reads that fund's Current Amount; progress is worked out
 * from there. goalProgress_ (Tables.gs) is the same arithmetic in JavaScript, for the QA checks and the AI snapshot.
 */
TABLES.GOALPLAN = {
  key: 'GOALPLAN', sheet: SHEETS.GOALPLAN, headerRow: 4, firstRow: 5, lastRow: 34,
  title: 'Goals & Progress',
  note: 'One row per goal, most important first. Pick the Kind, then the debt it pays off (Debt ID) or the fund it fills (Fund ID); the amounts on the right fill themselves in. Starting Amount is the balance on the day you set the goal, so progress can be measured. Dates and amounts are yours to set.',
  idPrefix: '', idPattern: '(none)', logChanges: false,
  columns: [
    { key: 'goal', h: 'Goal', w: 250 },
    { key: 'priority', h: 'Priority', w: 70, fmt: '0' },
    { key: 'kind', h: 'Kind', w: 110, v: { list: 'GOAL_KINDS' } },
    { key: 'debtId', h: 'Debt ID', w: 95, v: { idsOf: 'DEBTS' } },
    { key: 'fundId', h: 'Fund ID', w: 95, v: { idsOf: 'FUNDS' } },
    { key: 'target', h: 'Target Amount', w: 115, fmt: C.cur,
      note: 'Save up: the amount to reach. Pay off debt: the balance to get down to; leave blank to pay it off completely.' },
    { key: 'start', h: 'Starting Amount', w: 115, fmt: C.cur,
      note: 'Pay off debt: the balance when you set the goal (needed to show progress). Save up: what was already saved then; leave blank to count everything in the fund.' },
    { key: 'targetDate', h: 'Target Date', w: 100, fmt: C.date, v: { date: true } },
    { key: 'current', h: 'Now', w: 110, fmt: C.cur,
      f: '=IF([@goal]="","",IF([@debtId]<>"",IFERROR(LET(i,MATCH([@debtId],[DEBTS.id],0),b,INDEX([DEBTS.latestBalance],i),a,INDEX([DEBTS.balanceAsOf],i),IF(OR(b="",AND(N(b)=0,NOT(ISNUMBER(a)))),"",N(b))),""),IF([@fundId]<>"",IFERROR(LET(c,INDEX([FUNDS.current],MATCH([@fundId],[FUNDS.id],0)),IF(c="","",N(c))),""),"")))',
      note: 'The debt\'s Latest Balance, or the fund\'s Current Amount. Blank until the goal names a debt or a fund, and for a debt whose balance has not been entered yet.' },
    { key: 'left', h: 'Left to Go', w: 110, fmt: C.cur,
      f: '=IF(OR([@goal]="",[@current]=""),"",IF([@kind]="Pay off debt",MAX(0,[@current]-N([@target])),IF([@kind]="Save up",IF(N([@target])<=0,"",MAX(0,[@target]-[@current])),"")))',
      note: 'Blank until a Kind is chosen.' },
    { key: 'progress', h: '% Done', w: 75, fmt: C.pct,
      f: '=IF(OR([@goal]="",[@current]=""),"",IF([@kind]="Pay off debt",IF(N([@start])-N([@target])<=0,"",MIN(1,MAX(0,(N([@start])-[@current])/(N([@start])-N([@target]))))),IF([@kind]="Save up",IF(N([@target])-N([@start])<=0,"",MIN(1,MAX(0,([@current]-N([@start]))/(N([@target])-N([@start]))))),"")))',
      note: 'Pay off debt: how much of the way from the Starting Amount down to the target. Save up: how much of the way from the Starting Amount (or zero) up to the target.' },
    { key: 'bar', h: 'Progress', w: 150,
      f: '=IF([@progress]="","",SPARKLINE([@progress],{"charttype","bar";"max",1;"color1","#17324D"}))' },
    { key: 'monthly', h: 'Needed per Month', w: 120, fmt: C.cur,
      f: '=IF(OR([@left]="",[@targetDate]=""),"",IF([@left]=0,0,IF([@targetDate]<TODAY(),"Past due",[@left]/(DATEDIF(TODAY(),[@targetDate],"M")+1))))',
      note: 'Left to Go spread evenly over the payments still to come: one this month and one in each whole month until the Target Date. "Past due" once the date has gone by. For a debt this leaves out the interest that will be added along the way, so the real payment needs to be somewhat higher; the Payoff planner works that out.' },
    { key: 'notes', h: 'Notes', w: 300 },
  ],
};

/**
 * Tabs kept out of sight (the owner, 2026-11-27: fewer tabs to look at): raw tables the feed and the receipts fill, calculated
 * tables the summary tabs read, and setup. Nothing is removed; Finance Tracker → Show all tabs brings them back, and the
 * choice is remembered (Script Property TABS_SHOW_ALL). applyTabVisibility_ (Main.gs) hides or shows them.
 */
const BACKGROUND_TABS = [
  SHEETS.BILLCHG, SHEETS.UTIL, SHEETS.GROC, SHEETS.GROCNAMES, SHEETS.RECEIPTS, SHEETS.BUDGET, SHEETS.PLAN, SHEETS.SUMMARY,
  SHEETS.NW, SHEETS.REVIEW, SHEETS.CATS, SHEETS.SETUP, SHEETS.SOURCES, SHEETS.RULES, SHEETS.CONN, SHEETS.LOG,
];

TABLES.BILLCHG = {
  key: 'BILLCHG', sheet: SHEETS.BILLCHG, headerRow: 4, firstRow: 5, lastRow: 304,
  title: 'Bill Changes — One-Week Changes from the Calendar',
  note: 'One row per change made on the calendar (📅 Calendar → click a bill → Change amount): a bill that costs something different in one week or month only, such as childcare when the nanny is out sick. The change applies to that one date: the calendar shows the new amount, and that month\'s Monthly Plan counts the difference (Bills), so the Spending tab shows the extra money available. Other weeks and Recurring Payments do not change. Undo a change on the calendar, or tick Is Deleted here; rows are never removed.',
  idPrefix: 'BCH', idPattern: 'BCH-0001', logChanges: false,
  columns: [
    { key: 'id', h: 'Change ID', w: 95 },
    { key: 'recurId', h: 'Recurring ID', w: 100, v: { idsOf: 'RECUR' } },
    { key: 'billName', h: 'Bill', w: 180 },
    { key: 'date', h: 'Bill Date', w: 100, fmt: C.date, v: { date: true } },
    { key: 'month', h: 'Month', w: 95, fmt: C.month, f: '=IF([@date]="","",DATE(YEAR([@date]),MONTH([@date]),1))' },
    { key: 'usualAmount', h: 'Usual Amount', w: 110, fmt: C.cur },
    { key: 'newAmount', h: 'New Amount', w: 110, fmt: C.cur },
    { key: 'difference', h: 'Difference', w: 110, fmt: C.cur, f: '=IF(OR([@id]="",[@newAmount]=""),"",N([@newAmount])-IFERROR(N(INDEX([RECUR.amount],MATCH([@recurId],[RECUR.id],0))),N([@usualAmount])))',
      note: 'New Amount − the bill\'s Amount on Recurring Payments now (Usual Amount, the amount when the change was saved, if the bill is gone), so a later price change keeps the difference right. The Monthly Plan adds this to that month\'s Bills while the bill is active and outside Loans (a negative number means more money available).' },
    { key: 'notes', h: 'Notes', w: 240 },
    { key: 'createdAt', h: 'Created At', w: 130, fmt: C.dt },
    { key: 'isDeleted', h: 'Is Deleted', w: 80, v: { checkbox: true } },
    { key: 'deletedAt', h: 'Deleted At', w: 130, fmt: C.dt },
  ],
};

/**
 * Receipts (3.21): what each receipt photo said and how its card charge was split. One row per Category ·
 * Subcategory piece of a receipt; a receipt is all the rows with its Trip ID. Written by Paste Import
 * (an HFT-IMPORT v1 RECEIPT block); every sync matches a Waiting receipt to its charge (Receipts.gs).
 */
TABLES.RECEIPTS = {
  key: 'RECEIPTS', sheet: SHEETS.RECEIPTS, headerRow: 4, firstRow: 5, lastRow: 1004,
  title: 'Receipts — Card Charges Split by Receipt Photos',
  note: 'One row per Category and Subcategory on a receipt from a photo (Finance Tracker → Import the Paste Import tab, an HFT-IMPORT v1 RECEIPT block). The receipt waits here until its card charge reaches Import Staging or Transactions (same account, the receipt total, from the day before the receipt to 5 days after; 10 for a return), then the charge is split into these pieces, the sales tax spread over the taxed lines, and Status turns Matched. Grocery receipts also list every item on Grocery Items. Check means the charge was not found after 3 weeks, or more than one charge fits.',
  idPrefix: 'RCP', idPattern: 'RCP-0001', logChanges: false,
  columns: [
    { key: 'id', h: 'Receipt Row ID', w: 105 },
    { key: 'tripId', h: 'Trip ID', w: 210 },
    { key: 'date', h: 'Date', w: 130, fmt: C.dt },
    { key: 'store', h: 'Store', w: 100 },
    { key: 'location', h: 'Location', w: 120 },
    { key: 'accountId', h: 'Account ID', w: 95, v: { idsOf: 'ACCOUNTS' } },
    { key: 'receiptTotal', h: 'Receipt Total', w: 100, fmt: C.cur },
    { key: 'category', h: 'Category', w: 130, v: { derived: 'ALL_CATEGORIES' } },
    { key: 'subcategory', h: 'Subcategory', w: 170, v: { derived: 'ALL_SUBCATEGORIES' } },
    { key: 'amount', h: 'Amount Before Tax', w: 110, fmt: C.cur },
    { key: 'taxable', h: 'Taxed Part', w: 95, fmt: C.cur },
    { key: 'itemized', h: 'Items on Grocery Items?', w: 110, v: { checkbox: true } },
    { key: 'status', h: 'Status', w: 90, v: { list: 'RECEIPT_STATUSES' } },
    { key: 'txId', h: 'Bank Charge', w: 105 },
    { key: 'splitAmount', h: 'Charged (with tax)', w: 110, fmt: C.cur },
    { key: 'notes', h: 'Notes', w: 280 },
    { key: 'createdAt', h: 'Created At', w: 130, fmt: C.dt },
    { key: 'isDeleted', h: 'Is Deleted', w: 80, v: { checkbox: true } },
    { key: 'deletedAt', h: 'Deleted At', w: 130, fmt: C.dt },
  ],
};

/**
 * Bank charges still waiting on Import Staging count as spending (the owner, 2026-11-27): flexible spending under
 * WAITING_LABEL until the review moves each into its real category. Import Staging's Counts as Spending? column decides
 * row by row (its formula is in TABLES.STAGING); WAITING_SUM_TPL adds up the TRUE rows dated {from} to {to} (both
 * included); waitingSpendExpr_ fills it in. isWaitingCharge_ (Helpers.gs) is the same test in JavaScript, for the QA
 * checks and the AI snapshot. WAITING_NOT_SPENDING_BANK: the bank's own categories for a card or loan payment and for
 * a move between your own accounts, which are never spending (a Venmo, PayPal or Zelle payment is left in: it often is).
 */
const WAITING_LABEL = 'Not categorized yet';
const WAITING_STATUSES = ['Needs Review', 'Needs Split', 'Ready'];
const WAITING_NOT_SPENDING_BANK = '^LOAN_PAYMENTS|TRANSFER_OUT_(ACCOUNT_TRANSFER|SAVINGS|INVESTMENT_AND_RETIREMENT_FUNDS)';
const WAITING_SUM_TPL = 'SUMIFS([STAGING.amount],[STAGING.countsAsSpending],TRUE,[STAGING.date],">="&{from},[STAGING.date],"<="&{to})';

TABLES.STAGING = {
  key: 'STAGING', sheet: SHEETS.STAGING, headerRow: 4, firstRow: 5, lastRow: 1004,
  title: 'Import Staging — Raw Bank Imports',
  note: 'Landing table for Plaid / CSV imports. Nothing writes directly to Transactions: rows are deduplicated, classified and reviewed here first. Fingerprint and Duplicate? are calculated.',
  idPrefix: 'IMP', idPattern: 'IMP-000001', logChanges: false,
  columns: [
    { key: 'importId', h: 'Import ID', w: 105 },
    { key: 'provider', h: 'Provider', w: 100, v: { list: 'PROVIDERS' } },
    { key: 'externalTxId', h: 'External Transaction ID', w: 180 },
    { key: 'accountId', h: 'Account ID', w: 95, v: { idsOf: 'ACCOUNTS' } },
    { key: 'date', h: 'Date', w: 95, fmt: C.date, v: { date: true } },
    { key: 'rawDescription', h: 'Raw Description', w: 240 },
    { key: 'amount', h: 'Amount', w: 95, fmt: C.cur },
    { key: 'pending', h: 'Pending?', w: 75, v: { checkbox: true } },
    { key: 'suggestedCategory', h: 'Suggested Category', w: 130, v: { derived: 'ALL_CATEGORIES' } },
    { key: 'suggestedSubcategory', h: 'Suggested Subcategory', w: 170, v: { derived: 'ALL_SUBCATEGORIES' } },
    { key: 'suggestedSpendingType', h: 'Suggested Spending Type', w: 130, v: { list: 'SPENDING_TYPES' } },
    { key: 'fingerprint', h: 'Fingerprint', w: 220,
      f: '=IF([@importId]="","",[@accountId]&"|"&TEXT([@date],"yyyy-mm-dd")&"|"&TEXT(N([@amount]),"0.00")&"|"&LOWER(LEFT(REGEXREPLACE([@rawDescription]&"","[^A-Za-z0-9]",""),24)))' },
    { key: 'reviewed', h: 'Reviewed?', w: 80, v: { checkbox: true } },
    { key: 'duplicate', h: 'Duplicate?', w: 85,
      f: '=IF([@importId]="","",IF([@importedTxId]<>"",FALSE,OR(COUNTIF([@^fingerprint],[@fingerprint])>1,COUNTIFS([TX.accountId],[@accountId],[TX.date],[@date],[TX.amount],[@amount],[TX.isDeleted],"<>TRUE")>0)))' },
    { key: 'importedTxId', h: 'Imported Transaction ID', w: 140, v: { idsOf: 'TX' } },
    { key: 'notes', h: 'Notes', w: 220 },
    { key: 'status', h: 'Status', w: 110, v: { list: 'STAGING_STATUSES' },
      note: 'Added in 3.1: Needs Review → tick Reviewed? → Import reviewed rows → Imported. Needs Split rows go through the split panel. Superseded = replaced by the posted version of a pending charge.' },
    { key: 'suggestedType', h: 'Suggested Type', w: 110, v: { list: 'TRANSACTION_TYPES' }, note: 'Added in 3.1.' },
    { key: 'suggestedPerson', h: 'Suggested Person', w: 110, v: { list: 'OWNERS' }, note: 'Added in 3.1.' },
    { key: 'suggestedFundId', h: 'Suggested Fund ID', w: 110, v: { idsOf: 'FUNDS' }, note: 'Added in 3.1.' },
    { key: 'suggestedDebtId', h: 'Suggested Debt ID', w: 110, v: { idsOf: 'DEBTS' }, note: 'Added in 3.1.' },
    { key: 'ruleId', h: 'Matched Rule ID', w: 110, v: { idsOf: 'RULES' }, note: 'Added in 3.1: the Import Rules row that filled the suggestions.' },
    { key: 'merchantName', h: 'Merchant (from bank)', w: 160, note: 'Added in 3.1: the cleaned merchant name the bank feed supplies; used by rules.' },
    { key: 'bankCategory', h: 'Bank Category', w: 160, note: 'Added in 3.1: the feed\'s own category guess, for reference only.' },
    { key: 'pendingTxId', h: 'Pending Transaction ID', w: 170, note: 'Added in 3.1: for a posted charge, the ID of the pending charge it replaces.' },
    { key: 'pairedImportId', h: 'Paired Import ID', w: 120, note: 'Added in 3.1: the other side of a detected transfer or card payment.' },
    { key: 'importedAt', h: 'Imported At', w: 130, fmt: C.dt, note: 'Added in 3.1.' },
    // the one place that decides which waiting charges count as spending (the owner, 2026-11-27); WAITING_SUM_TPL adds up the TRUE rows
    { key: 'countsAsSpending', h: 'Counts as Spending?', w: 120,
      f: '=IF([@importId]="","",AND(ISNUMBER([@date]),OR([@status]="Needs Review",[@status]="Needs Split",[@status]="Ready"),[@importedTxId]="",' +
         'OR([@suggestedType]="Expense",[@suggestedType]=""),N([@amount])>0,ROUND(N([@amount]),2)<>1,' +
         'COUNTIFS([TX.accountId],[@accountId],[TX.date],[@date],[TX.amount],[@amount],[TX.isDeleted],"<>TRUE")=0,' +
         'NOT(REGEXMATCH([@bankCategory]&"","' + WAITING_NOT_SPENDING_BANK + '")),' +
         'OR([@suggestedCategory]="",COUNTIFS([RECUR.category],[@suggestedCategory],[RECUR.subcategory],[@suggestedSubcategory],[RECUR.autoRecord],TRUE,[RECUR.active],TRUE)=0)))',
      note: 'Added in 3.23: TRUE while this bank charge counts as flexible spending ("Not categorized yet") before it is reviewed and imported: an open row (Needs Review, Needs Split, Ready) not imported yet, an expense or no type yet, money going out other than a $0 or $1 hold, not already on Transactions (same account, date and amount), not a card or loan payment or a move between your own accounts (by the bank\'s category), and not a bill that records itself automatically.' },
  ],
};

TABLES.RULES = {
  key: 'RULES', sheet: SHEETS.RULES, headerRow: 4, firstRow: 5, lastRow: 204,
  title: 'Import Rules — How Bank Descriptions Become Categories',
  note: 'One row per pattern. A synced transaction whose description or merchant matches gets the Type, Category, Subcategory and Spending Type below. Auto-import? sends it straight to Transactions; otherwise it waits in Import Staging pre-filled. Split Required? always holds it for the split panel. Make rules from Import Staging with Finance Tracker → Make a rule from this row.',
  idPrefix: 'RULE', idPattern: 'RULE-001', logChanges: true,
  columns: [
    { key: 'id', h: 'Rule ID', w: 95 },
    { key: 'pattern', h: 'Match Text', w: 220 },
    { key: 'matchType', h: 'Match Type', w: 100, v: { list: 'MATCH_TYPES' } },
    { key: 'accountId', h: 'Account ID (optional)', w: 120, v: { idsOf: 'ACCOUNTS' } },
    { key: 'type', h: 'Type', w: 110, v: { list: 'TRANSACTION_TYPES' } },
    { key: 'category', h: 'Category', w: 130, v: { derived: 'ALL_CATEGORIES' } },
    { key: 'subcategory', h: 'Subcategory', w: 170, v: { derived: 'ALL_SUBCATEGORIES' } },
    { key: 'spendingType', h: 'Spending Type', w: 120, v: { list: 'SPENDING_TYPES' } },
    { key: 'person', h: 'Person', w: 95, v: { list: 'OWNERS' } },
    { key: 'fundId', h: 'Fund ID', w: 95, v: { idsOf: 'FUNDS' } },
    { key: 'debtId', h: 'Debt ID', w: 95, v: { idsOf: 'DEBTS' } },
    { key: 'autoImport', h: 'Auto-import?', w: 90, v: { checkbox: true } },
    { key: 'splitRequired', h: 'Split Required?', w: 100, v: { checkbox: true } },
    { key: 'active', h: 'Active?', w: 70, v: { checkbox: true } },
    { key: 'matches', h: 'Matches', w: 80, fmt: C.int, f: '=IF([@id]="","",COUNTIF([STAGING.ruleId],[@id]))' },
    { key: 'createdAt', h: 'Created At', w: 130, fmt: C.dt },
    { key: 'notes', h: 'Notes', w: 220 },
    { key: 'amountMin', h: 'Amount From', w: 100, fmt: C.cur,
      note: 'Added in 3.33 (the owner, 2026-12-07: one payment app is used for childcare at a usual amount and for other things at other amounts): optional. With Amount From and/or Amount To filled, the rule matches only a charge of that size (the amount without its sign, so a refund of the same size matches too), and it wins over a rule with the same wording and no amounts. Leave both blank to match any amount.' },
    { key: 'amountMax', h: 'Amount To', w: 100, fmt: C.cur, note: 'Added in 3.33: optional upper end of the amount range (see Amount From).' },
  ],
};

TABLES.CONN = {
  key: 'CONN', sheet: SHEETS.CONN, headerRow: 4, firstRow: 5, lastRow: 54,
  title: 'Connections — Bank Logins Feeding the Tracker',
  note: 'One row per bank login connected through Plaid. Each uses one of the free Trial slots (20 on your plan) permanently, so repairs always use the Repair action (never disconnect and reconnect). Access tokens are kept in the script\'s Script Properties, never on this tab.',
  idPrefix: 'CONN', idPattern: 'CONN-001', logChanges: true,
  columns: [
    { key: 'id', h: 'Connection ID', w: 110 },
    { key: 'institution', h: 'Institution', w: 200 },
    { key: 'itemId', h: 'Plaid Item ID', w: 220 },
    { key: 'products', h: 'Products', w: 150 },
    { key: 'status', h: 'Status', w: 120, v: { list: 'CONNECTION_STATUSES' } },
    { key: 'accountsLinked', h: 'Accounts Linked', w: 100, fmt: C.int, f: '=IF([@id]="","",COUNTIF([ACCOUNTS.connectionId],[@id]))' },
    { key: 'lastSync', h: 'Last Sync', w: 130, fmt: C.dt },
    { key: 'lastResult', h: 'Last Result', w: 260 },
    { key: 'lastError', h: 'Last Error', w: 300 },
    { key: 'syncCursor', h: 'Sync Cursor', w: 120 },
    { key: 'addedOn', h: 'Added On', w: 110, fmt: C.date },
    { key: 'notes', h: 'Notes', w: 220 },
    { key: 'liabilities', h: 'Liabilities Feed', w: 220, note: 'Added in 3.2: whether Plaid supplies rates, minimum payments and due dates for this login (Yes, or Not available with the reason).' },
  ],
};

TABLES.LOG = {
  key: 'LOG', sheet: SHEETS.LOG, headerRow: 4, firstRow: 5, lastRow: 1004,
  title: 'Change Log — Append-Only Audit History',
  note: 'Material changes to raw tables are appended here (by the onEdit trigger when enabled in App Setup, and by the future app). Never edit or delete rows here.',
  idPrefix: 'CHG', idPattern: 'CHG-20261107-153000-a1b2', logChanges: false,
  columns: [
    { key: 'changeId', h: 'Change ID', w: 200 },
    { key: 'changedAt', h: 'Changed At', w: 140, fmt: C.dt },
    { key: 'user', h: 'User', w: 180 },
    { key: 'table', h: 'Table', w: 110 },
    { key: 'recordId', h: 'Record ID', w: 120 },
    { key: 'field', h: 'Field', w: 140 },
    { key: 'oldValue', h: 'Old Value', w: 160 },
    { key: 'newValue', h: 'New Value', w: 160 },
    { key: 'action', h: 'Action', w: 95, v: { list: 'LOG_ACTIONS' } },
    { key: 'notes', h: 'Notes', w: 220 },
  ],
};

TABLES.BUDGET = {
  key: 'BUDGET', sheet: SHEETS.BUDGET, headerRow: 4, firstRow: 5, lastRow: 504,
  title: 'Monthly Budget — Planned vs. Actual by Category',
  note: 'One row per month per main category. Actual = Expense − Refund from Transactions for that month and category, excluding soft-deleted rows (fixed in the 3.0 rebuild).',
  idPrefix: 'BUD', idPattern: 'BUD-202611-HOUS', logChanges: true,
  columns: [
    { key: 'id', h: 'Budget ID', w: 140,
      f: '=IF(OR([@month]="",[@category]=""),"","BUD-"&TEXT([@month],"yyyymm")&"-"&UPPER(LEFT(REGEXREPLACE([@category],"[^A-Za-z]",""),4)))' },
    { key: 'month', h: 'Month', w: 100, fmt: C.month, v: { date: true } },
    { key: 'category', h: 'Category', w: 140, v: { derived: 'EXPENSE_CATEGORIES' } },
    { key: 'planned', h: 'Planned', w: 105, fmt: C.cur },
    { key: 'actual', h: 'Actual', w: 105, fmt: C.cur,
      f: '=IF([@id]="","",SUMIFS([TX.amount],[TX.month],[@month],[TX.category],[@category],[TX.type],"Expense",[TX.isDeleted],"<>TRUE")-SUMIFS([TX.amount],[TX.month],[@month],[TX.category],[@category],[TX.type],"Refund",[TX.isDeleted],"<>TRUE"))' },
    { key: 'remaining', h: 'Remaining', w: 105, fmt: C.cur, f: '=IF([@id]="","",N([@planned])-[@actual])' },
    { key: 'pctUsed', h: '% Used', w: 80, fmt: C.pct, f: '=IF(OR([@id]="",N([@planned])=0),"",[@actual]/[@planned])' },
    { key: 'notes', h: 'Notes', w: 240 },
  ],
};

TABLES.PLAN = {
  key: 'PLAN', sheet: SHEETS.PLAN, headerRow: 4, firstRow: 5, lastRow: 124,
  title: 'Monthly Plan — Flexible Spending Target',
  note: 'One flexible-spending target per month. Only Spending Type = Flexible counts here. Weekly guidance (Sunday–Saturday) is calculated for the current month only and adapts to what was already spent earlier in the month.',
  idPrefix: 'PLAN', idPattern: 'PLAN-202611', logChanges: true,
  columns: [
    { key: 'id', h: 'Plan ID', w: 110, f: '=IF([@month]="","","PLAN-"&TEXT([@month],"yyyymm"))' },
    { key: 'month', h: 'Month', w: 100, fmt: C.month, v: { date: true } },
    { key: 'target', h: 'Monthly Flexible Target', w: 130, fmt: C.cur,
      note: 'Changed in 3.4: an override. Leave blank and the month uses Flexible Target (auto): expected take-home + income adjustment − bills − debt payments − planned savings. Type a number here to use it instead.' },
    { key: 'flexSpent', h: 'Flexible Spent', w: 110, fmt: C.cur,
      f: '=IF([@id]="","",SUMIFS([TX.amount],[TX.month],[@month],[TX.spendingType],"Flexible",[TX.type],"Expense",[TX.isDeleted],"<>TRUE")-SUMIFS([TX.amount],[TX.month],[@month],[TX.spendingType],"Flexible",[TX.type],"Refund",[TX.isDeleted],"<>TRUE")' +
         '+' + WAITING_SUM_TPL.replace('{from}', '[@month]').replace('{to}', 'EOMONTH([@month],0)') + ')',
      note: 'Changed in 3.23: also counts bank charges still waiting on Import Staging (not categorized yet) dated in the month.' },
    { key: 'available', h: 'Amount Available', w: 115, fmt: C.cur, f: '=IF([@id]="","",N([@effectiveTarget])-[@flexSpent])' },
    { key: 'suggestedWeek', h: 'Suggested This Week', w: 125, fmt: C.cur,
      f: '=IF(OR([@id]="",[@month]<>DATE(YEAR(TODAY()),MONTH(TODAY()),1)),"",' +
         'LET(ms,[@month],me,EOMONTH(ms,0),wsun,TODAY()-WEEKDAY(TODAY(),1)+1,ws,MAX(wsun,ms),we,MIN(wsun+6,me),' +
         'before,SUMIFS([TX.amount],[TX.date],">="&ms,[TX.date],"<"&ws,[TX.spendingType],"Flexible",[TX.type],"Expense",[TX.isDeleted],"<>TRUE")' +
         '-SUMIFS([TX.amount],[TX.date],">="&ms,[TX.date],"<"&ws,[TX.spendingType],"Flexible",[TX.type],"Refund",[TX.isDeleted],"<>TRUE")' +
         '+' + WAITING_SUM_TPL.replace('{from}', 'ms').replace('{to}', '(ws-1)') + ',' +
         'remaining,MAX(N([@effectiveTarget])-before,0),remaining*(we-ws+1)/(me-ws+1)))',
      note: 'Changed in 3.23: what was spent before this week includes bank charges still waiting on Import Staging. 3.31: weeks run Sunday to Saturday, and a first week clipped to the month start ends on its Saturday (it counted 7 days).' },
    { key: 'spentWeek', h: 'Spent This Week', w: 115, fmt: C.cur,
      f: '=IF(OR([@id]="",[@month]<>DATE(YEAR(TODAY()),MONTH(TODAY()),1)),"",' +
         'LET(ms,[@month],ws,MAX(TODAY()-WEEKDAY(TODAY(),1)+1,ms),' +
         'SUMIFS([TX.amount],[TX.date],">="&ws,[TX.date],"<="&TODAY(),[TX.spendingType],"Flexible",[TX.type],"Expense",[TX.isDeleted],"<>TRUE")' +
         '-SUMIFS([TX.amount],[TX.date],">="&ws,[TX.date],"<="&TODAY(),[TX.spendingType],"Flexible",[TX.type],"Refund",[TX.isDeleted],"<>TRUE")' +
         '+' + WAITING_SUM_TPL.replace('{from}', 'ws').replace('{to}', 'TODAY()') + '))',
      note: 'Changed in 3.23: also counts bank charges still waiting on Import Staging (not categorized yet) dated this week. 3.31: weeks run Sunday to Saturday.' },
    { key: 'notes', h: 'Notes', w: 240 },
    { key: 'expectedIncome', h: 'Expected Take-Home (auto)', w: 130, fmt: C.cur,
      f: '=IF([@id]="","",LET(ms,[@month],me,EOMONTH(ms,0),SUMPRODUCT(([EXPECT.active]=TRUE)*N(+[EXPECT.typicalTakeHome])*' + 'IFERROR(IF([EXPECT.frequency]="Biweekly",IF(N([EXPECT.lastPayDate])=0,26/12,INT((me-N([EXPECT.lastPayDate]))/14)+INT((N([EXPECT.lastPayDate])-ms)/14)+1),IF([EXPECT.frequency]="Weekly",IF(N([EXPECT.lastPayDate])=0,52/12,INT((me-N([EXPECT.lastPayDate]))/7)+INT((N([EXPECT.lastPayDate])-ms)/7)+1),IF([EXPECT.frequency]="Semimonthly",2,IF([EXPECT.frequency]="Monthly",1,0)))),0)' + ')))',
      note: 'Added in 3.4: every Active Expected Income row times the paydays that fall in this month (biweekly pay gives two months a year with three paychecks; the yearly average is used until a first paycheck exists).' },
    { key: 'incomeAdjustment', h: 'Income Adjustment', w: 110, fmt: C.cur,
      note: 'Added in 3.4: extra income expected this month (+) or a shortfall such as fewer hours (−). Entered.' },
    { key: 'bills', h: 'Bills (Recurring, monthly)', w: 130, fmt: C.cur, f: '=IF([@id]="","",SUMIFS([RECUR.monthlyEq],[RECUR.active],TRUE,[RECUR.group],"<>Loans")+SUMPRODUCT(([BILLCHG.month]=[@month])*([BILLCHG.isDeleted]<>TRUE)*(COUNTIFS([RECUR.id],[BILLCHG.recurId],[RECUR.active],TRUE,[RECUR.group],"<>Loans")>0)*N(+[BILLCHG.difference])))',
      note: 'Added in 3.4: active Recurring Payments at their monthly equivalent, except the Loans group (counted under Debt Payments). Changed in 3.20: plus that month\'s Bill Changes (one-week changes made on the calendar; Difference, not deleted, for a bill still active and outside Loans).' },
    { key: 'debtPayments', h: 'Debt Payments (planned)', w: 130, fmt: C.cur, f: '=IF([@id]="","",MAX(SUM([DEBTS.minPayment]),SUMIFS([RECUR.monthlyEq],[RECUR.active],TRUE,[RECUR.group],"Loans"))+SUM([DEBTS.plannedExtra])+N(IFERROR(SETTING_DEBT_EXTRA_ALL,0)))',
      note: 'Added in 3.4: the larger of the Debts minimum payments and the Loans group on Recurring Payments.' },
    { key: 'plannedSavings', h: 'Planned Savings', w: 115, fmt: C.cur, f: '=IF([@id]="","",SUM([FUNDS.plannedMonthly]))',
      note: 'Added in 3.4: Planned Monthly across Savings & Reserves. Raise or lower those to decide what goes to savings.' },
    { key: 'autoTarget', h: 'Flexible Target (auto)', w: 130, fmt: C.cur, f: '=IF([@id]="","",N([@expectedIncome])+N([@incomeAdjustment])-N([@bills])-N([@debtPayments])-N([@plannedSavings]))',
      note: 'Added in 3.4: what is left for flexible spending after bills, debt payments and planned savings.' },
    { key: 'effectiveTarget', h: 'Target in Use', w: 115, fmt: C.cur, f: '=IF([@id]="","",IF(N([@target])>0,[@target],N([@autoTarget])))',
      note: 'Added in 3.4: the override when one is typed, otherwise the automatic target. Amount Available and the weekly guidance use this.' },
  ],
};

TABLES.SUMMARY = {
  key: 'SUMMARY', sheet: SHEETS.SUMMARY, headerRow: 4, firstRow: 5, lastRow: 124,
  title: 'Monthly Summary — Calculated (Read-Only)',
  note: 'Every month that appears in Income, Transactions, Monthly Plan or Monthly Budget gets a row automatically. Do not type here: all values are calculated from the raw tables.',
  idPrefix: '', idPattern: '(month date)', readOnly: true,
  columns: [
    { key: 'month', h: 'Month', w: 100, fmt: C.month, arrayFormula:
      '=IFERROR(SORT(UNIQUE(FILTER({[INCOME.month];[TX.month];[PLAN.month];[BUDGET.month]},{[INCOME.month];[TX.month];[PLAN.month];[BUDGET.month]}<>""))),"")' },
    { key: 'income', h: 'Income / Take-Home', w: 115, fmt: C.cur, f: '=IF([@month]="","",SUMIFS([INCOME.takeHome],[INCOME.month],[@month]))' },
    { key: 'spending', h: 'Spending', w: 105, fmt: C.cur,
      f: '=IF([@month]="","",SUMIFS([TX.amount],[TX.month],[@month],[TX.type],"Expense",[TX.isDeleted],"<>TRUE")-SUMIFS([TX.amount],[TX.month],[@month],[TX.type],"Refund",[TX.isDeleted],"<>TRUE")' +
        '+' + WAITING_SUM_TPL.replace('{from}', '[@month]').replace('{to}', 'EOMONTH([@month],0)') + ')',
      note: 'Changed in 3.23: also counts bank charges still waiting on Import Staging (not categorized yet) dated in the month.' },
    { key: 'cashSavings', h: 'Cash Savings', w: 105, fmt: C.cur,
      f: '=IF([@month]="","",SUMIFS([TX.amount],[TX.month],[@month],[TX.type],"Savings",[TX.isDeleted],"<>TRUE"))' },
    { key: 'debtPayments', h: 'Debt Payments', w: 105, fmt: C.cur,
      f: '=IF([@month]="","",SUMIFS([TX.amount],[TX.month],[@month],[TX.type],"Debt Payment",[TX.isDeleted],"<>TRUE"))' },
    { key: 'cashRemaining', h: 'Cash Remaining', w: 110, fmt: C.cur, f: '=IF([@month]="","",[@income]-[@spending]-[@cashSavings]-[@debtPayments])' },
    { key: 'cashSavingsRate', h: 'Cash Savings Rate', w: 105, fmt: C.pct, f: '=IF(OR([@month]="",N([@income])=0),"",[@cashSavings]/[@income])' },
    { key: 'reviewedDebt', h: 'Reviewed Household Debt', w: 120, fmt: C.cur, renamedFrom: 'Reviewed Debt Balance',
      f: '=IF([@month]="","",IF(MAXIFS([QDR.quarterEnd],[QDR.quarterEnd],"<="&EOMONTH([@month],0))=0,"",SUMIFS([QDR.endingBalance],[QDR.quarterEnd],MAXIFS([QDR.quarterEnd],[QDR.quarterEnd],"<="&EOMONTH([@month],0)),[QDR.group],"<>Student Loans")))',
      note: 'Changed in 3.1: excludes debts in the Student Loans group (see the Student Loan Balance column).' },
    { key: 'netWorthSnapshot', h: 'Net Worth Snapshot', w: 120, fmt: C.cur,
      f: '=IF([@month]="","",IFERROR(INDEX([NW.netWorth],MATCH([@month],[NW.month],0)),""))' },
    { key: 'retirement', h: 'Retirement Savings', w: 110, fmt: C.cur, f: '=IF([@month]="","",SUMIFS([INCOME.retirement],[INCOME.month],[@month]))' },
    { key: 'totalSavings', h: 'Total Savings', w: 105, fmt: C.cur, f: '=IF([@month]="","",[@cashSavings]+[@retirement])' },
    { key: 'totalSavingsRate', h: 'Total Savings Rate of Gross', w: 125, fmt: C.pct,
      f: '=IF(OR([@month]="",SUMIFS([INCOME.gross],[INCOME.month],[@month])=0),"",[@totalSavings]/SUMIFS([INCOME.gross],[INCOME.month],[@month]))' },
    { key: 'txIncomeDeposits', h: 'Transaction Income Deposits', w: 130, fmt: C.cur,
      f: '=IF([@month]="","",SUMIFS([TX.amount],[TX.month],[@month],[TX.type],"Income",[TX.isDeleted],"<>TRUE"))' },
    { key: 'incomeReconciliation', h: 'Income Reconciliation', w: 120, fmt: C.cur, f: '=IF([@month]="","",[@txIncomeDeposits]-[@income])' },
    { key: 'studentLoans', h: 'Student Loan Balance', w: 120, fmt: C.cur,
      f: '=IF([@month]="","",IF(MAXIFS([QDR.quarterEnd],[QDR.quarterEnd],"<="&EOMONTH([@month],0))=0,"",SUMIFS([QDR.endingBalance],[QDR.quarterEnd],MAXIFS([QDR.quarterEnd],[QDR.quarterEnd],"<="&EOMONTH([@month],0)),[QDR.group],"Student Loans")))',
      note: 'Added in 3.1: the Student Loans group from the latest Quarterly Debt Review, kept apart from household debt.' },
  ],
};

TABLES.REVIEW = {
  key: 'REVIEW', sheet: SHEETS.REVIEW, headerRow: 4, firstRow: 5, lastRow: 124,
  title: 'Monthly Review',
  note: 'One row per month-end review. Financial figures are pulled from Monthly Summary (not re-typed). Use the qualitative columns to record decisions.',
  idPrefix: 'REV', idPattern: 'REV-202611', logChanges: true,
  columns: [
    { key: 'id', h: 'Review ID', w: 105, f: '=IF([@month]="","","REV-"&TEXT([@month],"yyyymm"))' },
    { key: 'month', h: 'Month', w: 100, fmt: C.month, v: { date: true } },
    { key: 'status', h: 'Status', w: 105, v: { list: 'REVIEW_STATUSES' } },
    { key: 'income', h: 'Income', w: 105, fmt: C.cur, f: '=IF([@month]="","",IFERROR(INDEX([SUMMARY.income],MATCH([@month],[SUMMARY.month],0)),""))' },
    { key: 'spending', h: 'Spending', w: 105, fmt: C.cur, f: '=IF([@month]="","",IFERROR(INDEX([SUMMARY.spending],MATCH([@month],[SUMMARY.month],0)),""))' },
    { key: 'cashSavings', h: 'Cash Savings', w: 105, fmt: C.cur, f: '=IF([@month]="","",IFERROR(INDEX([SUMMARY.cashSavings],MATCH([@month],[SUMMARY.month],0)),""))' },
    { key: 'totalSavings', h: 'Total Savings', w: 105, fmt: C.cur, f: '=IF([@month]="","",IFERROR(INDEX([SUMMARY.totalSavings],MATCH([@month],[SUMMARY.month],0)),""))' },
    { key: 'debtPayments', h: 'Debt Payments', w: 105, fmt: C.cur, f: '=IF([@month]="","",IFERROR(INDEX([SUMMARY.debtPayments],MATCH([@month],[SUMMARY.month],0)),""))' },
    { key: 'cashRemaining', h: 'Cash Remaining', w: 110, fmt: C.cur, f: '=IF([@month]="","",IFERROR(INDEX([SUMMARY.cashRemaining],MATCH([@month],[SUMMARY.month],0)),""))' },
    { key: 'savingsRate', h: 'Cash Savings Rate', w: 105, fmt: C.pct, f: '=IF([@month]="","",IFERROR(INDEX([SUMMARY.cashSavingsRate],MATCH([@month],[SUMMARY.month],0)),""))' },
    { key: 'totalDebt', h: 'Household Debt Balance', w: 115, fmt: C.cur, renamedFrom: 'Total Debt Balance', f: '=IF([@month]="","",IFERROR(INDEX([SUMMARY.reviewedDebt],MATCH([@month],[SUMMARY.month],0)),""))',
      note: 'Changed in 3.1: household debt only; student loans have their own column.' },
    { key: 'wentWell', h: 'What Went Well', w: 240 },
    { key: 'adjust', h: 'What to Adjust', w: 240 },
    { key: 'focus', h: 'Next Month Focus', w: 240 },
    { key: 'reviewedBy', h: 'Reviewed By', w: 100, v: { list: 'OWNERS' } },
    { key: 'reviewedOn', h: 'Reviewed On', w: 105, fmt: C.date, v: { date: true } },
    { key: 'notes', h: 'Notes', w: 200 },
    { key: 'studentLoans', h: 'Student Loan Balance', w: 120, fmt: C.cur, f: '=IF([@month]="","",IFERROR(INDEX([SUMMARY.studentLoans],MATCH([@month],[SUMMARY.month],0)),""))',
      note: 'Added in 3.1.' },
  ],
};

TABLES.NW = {
  key: 'NW', sheet: SHEETS.NW, headerRow: 4, firstRow: 5, lastRow: 124,
  title: 'Net Worth Snapshots',
  note: 'Historical snapshots (one row per month recorded). The live helper to the right calculates current tracked net worth from Accounts and Debts without double-counting credit cards. Use Finance Tracker → Record net worth snapshot to append a row.',
  idPrefix: 'NW', idPattern: 'NW-202611', logChanges: true, extraCols: 4,
  columns: [
    { key: 'id', h: 'Snapshot ID', w: 105, f: '=IF([@month]="","","NW-"&TEXT([@month],"yyyymm"))' },
    { key: 'month', h: 'Month', w: 100, fmt: C.month, v: { date: true } },
    { key: 'cash', h: 'Cash & Checking', w: 110, fmt: C.cur },
    { key: 'savings', h: 'Savings', w: 105, fmt: C.cur },
    { key: 'retirement', h: 'Retirement', w: 105, fmt: C.cur },
    { key: 'investments', h: 'Investments', w: 105, fmt: C.cur },
    { key: 'property', h: 'Property & Other Assets', w: 130, fmt: C.cur },
    { key: 'otherDeprecated', h: 'Other Assets (Deprecated)', w: 130, fmt: C.cur },
    { key: 'totalDebt', h: 'Total Debt', w: 105, fmt: C.cur },
    { key: 'netWorth', h: 'Net Worth', w: 110, fmt: C.cur, f: '=IF([@id]="","",SUM([@cash]:[@otherDeprecated])-N([@totalDebt]))' },
    { key: 'notes', h: 'Notes', w: 200 },
  ],
};

/** Order in which tables are built (reference tables first). */
const BUILD_ORDER = ['TODO', 'STRAT', 'SAVEJ', 'GOALPLAN', 'CATS', 'ACCOUNTS', 'INCOME', 'EXPECT', 'TX', 'RECUR', 'BILLCHG', 'UTIL', 'GROCNAMES', 'GROC', 'RECEIPTS', 'FUNDS', 'DEBTS', 'MEDBILLS', 'QDR', 'CREDIT', 'STAGING', 'RULES', 'CONN', 'LOG', 'BUDGET', 'PLAN', 'SUMMARY', 'REVIEW', 'NW'];

/** Script Properties used by the bank feed (values are set by hand or by the connect flow; never in code). */
/**
 * The accounts block at the top of the Financial Summary (on the Dashboard until 2026-11-12; the owner's choice, 2026-11-09): checking and
 * savings on the left, the credit cards on the right in this order. Each line sums the Accounts
 * rows whose institution contains the text and whose type matches. Edit here to change the block.
 */
const DASH_ACCOUNTS = {
  main: [
    { label: 'Checking', sub: 'Independent Bank', type: 'Checking', institution: 'Independent Bank' },
    { label: 'Savings', sub: 'Independent Bank', type: 'Savings', institution: 'Independent Bank' },
  ],
  // label shown, and the texts the Accounts row's Institution may contain (Elan runs Independent Bank's card)
  cards: [
    { label: 'Independent Bank', patterns: ['Independent Bank', 'Elan'] },
    { label: 'American Express', patterns: ['American Express', 'Amex'] },
    { label: 'Capital One', patterns: ['Capital One'] },
  ],
};

/**
 * Paste Import: which tables accept a pasted block, and how a pasted row is recognised as already
 * present (so a block pasted twice adds nothing). Keys are column keys of the table.
 */
const PASTE_IMPORT = {
  tables: {
    INCOME: { dedupe: ['person', 'payDate', 'gross'], extras: ['stubTakeHome'] },
    CREDIT: { dedupe: ['person', 'scoreDate'] },
    RECUR: { dedupe: ['name'] },
    QDR: { dedupe: ['debtId', 'quarterEnd'] },
    TX: { dedupe: ['date', 'amount', 'description', 'accountId'] },
    UTIL: { dedupe: ['utility', 'dueDate', 'amount'] },
  },
  marker: 'HFT-IMPORT',
  version: 'v1',
  firstRow: 5,
};

// Plaid's free Trial cap on connected institutions (the dashboard's "connections"), as shown on the owner's plan page.
const PLAID_TRIAL_LIMIT = 20;

const PLAID_PROPS = {
  CLIENT_ID: 'PLAID_CLIENT_ID',
  SECRET: 'PLAID_SECRET',
  ENV: 'PLAID_ENV',                 // production (the free Trial runs against production)
  START_DATE: 'PLAID_START_DATE',   // yyyy-mm-dd; transactions before this date are not imported
  TOKEN_PREFIX: 'PLAID_ACCESS_TOKEN_', // + Connection ID
  PENDING_LINK: 'PLAID_PENDING_LINK',  // JSON of the hosted Link session in progress
  PENDING_MAP: 'PLAID_PENDING_MAP',    // JSON of a connected bank whose accounts are not yet mapped
};

/** Formats */
const FORMATS = {
  currency: '$#,##0.00;[Color 10]-$#,##0.00',
  date: 'yyyy-mm-dd',
  datetime: 'yyyy-mm-dd hh:mm',
  month: 'mmm yyyy',
  percent: '0.0%',
  int: '0',
  num2: '0.00',
  text: '@',
};

/** App data rules shown on App Setup / Start Here. */
const APP_RULES = [
  'Income is authoritative for paycheck gross, deductions and take-home.',
  'Imported bank data enters Import Staging before Transactions.',
  'Every Expense/Refund requires a Spending Type.',
  'Funding Source = Sinking Fund or Emergency Fund requires a Fund ID.',
  'Savings transactions require a Fund ID.',
  'Debt Payment transactions require a Debt ID.',
  'A credit-card payoff is not new spending when the purchases were already recorded as expenses.',
  'Never hard-delete a financial record: tick Is Deleted and set Deleted At.',
  'Store month values as first-of-month dates, never as text.',
  'Payroll retirement contributions belong in Income, not Transactions.',
  'The Spending tab\'s monthly cards follow the Selected Month (Spending!B3, named DASH_SELECTED_MONTH).',
  'Current Flexible Spending always follows today\'s calendar month and Sunday–Saturday week.',
  'Derived sheets (Monthly Summary, Spending, Financial Summary) are read-only; the app never writes to them.',
];

/**
 * Small charges at a gas station (the owner, 2026-11-27): a charge under FUEL_SNACK_UNDER at a station whose
 * Import Rule files it as Transportation / Fuel is snacks from inside, so the import suggests Food / Snacks.
 * A charge of exactly FUEL_PREAUTH is the hold a pump places before fuelling and is left as Fuel (the bank
 * removes it, or it pairs with its refund).
 */
const FUEL_SNACK_UNDER = 20;
const FUEL_PREAUTH = 1;
