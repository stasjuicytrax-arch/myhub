const TYPES = new Set(['expense', 'reserve', 'withdraw', 'payment', 'workout', 'win', 'project', 'note', 'task']);
const MONEY_TYPES = new Set(['expense', 'reserve', 'withdraw', 'payment']);
const TASK_STATUSES = new Set(['todo', 'doing', 'done']);
const TASK_PRIORITIES = new Set(['normal', 'high']);
const MAX_AMOUNT = 99_999_999_999;

function require(condition, message) {
  if (!condition) throw new Error(message);
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isMoney(value, minimum = 0) {
  return Number.isSafeInteger(value) && value >= minimum && value <= MAX_AMOUNT;
}

function isMonth(value) {
  return typeof value === 'string' && /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(value);
}

function isDate(value) {
  if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function isText(value, maxLength, required = false) {
  return typeof value === 'string' && value.length <= maxLength && (!required || value.trim().length > 0);
}

export function parseMoney(value) {
  const normalized = String(value).trim().replace(/[ \u00a0\u202f]+/g, '');
  const match = /^(\d+)(?:[,.](\d{1,2}))?$/.exec(normalized);
  require(match, 'Введите сумму с точностью до двух знаков после запятой.');
  const whole = Number(match[1]);
  const cents = whole * 100 + Number((match[2] || '').padEnd(2, '0'));
  require(isMoney(cents), 'Введите сумму меньше 1 миллиарда рублей.');
  return cents;
}

export function localDate(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return date.getFullYear() + '-' + month + '-' + day;
}

function monthNumber(month) {
  return Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1;
}

export function shiftMonth(month, offset) {
  const shifted = monthNumber(month) + offset;
  return Math.floor(shifted / 12) + '-' + String(shifted % 12 + 1).padStart(2, '0');
}

function chronological(first, second) {
  return first.date.localeCompare(second.date) ||
    first.createdAt - second.createdAt ||
    first.id.localeCompare(second.id);
}

export function ordered(entries) {
  return [...entries].sort((first, second) => chronological(second, first));
}

export function makeState(config) {
  return validate({version: 1, config: structuredClone(config), entries: [], hide: false});
}

function getBudget(config, month) {
  let first = config.budgets[0];
  let active;
  for (const budget of config.budgets) {
    if (budget.from < first.from) first = budget;
    if (budget.from <= month && (!active || active.from < budget.from)) active = budget;
  }
  return active || first;
}

function totalDebt(config) {
  return config.plan.reduce((sum, month) => sum + month, 0);
}

function validateConfig(config) {
  require(isObject(config) && isMonth(config.start), 'Проверьте месяц начала плана.');
  require(Array.isArray(config.plan) && config.plan.length >= 1 && config.plan.length <= 120 &&
    config.plan.every(amount => isMoney(amount, 1)) && isMoney(totalDebt(config), 1),
  'Проверьте суммы в плане погашения.');
  require(Array.isArray(config.budgets) && config.budgets.length > 0, 'Добавьте бюджет на месяц.');
  const revisionMonths = new Set();
  for (const budget of config.budgets) {
    require(isObject(budget) && isMonth(budget.from) && !revisionMonths.has(budget.from),
      'Месяцы изменения бюджета должны быть уникальными.');
    revisionMonths.add(budget.from);
    require(isMoney(budget.goal, 1) && isMoney(budget.limit, budget.goal),
      'Введите цель больше нуля и лимит не ниже цели.');
    require(Array.isArray(budget.bills), 'Проверьте список обязательных счетов.');
    const billIds = new Set();
    for (const bill of budget.bills) {
      require(isObject(bill) && isText(bill.id, 100, true) && !billIds.has(bill.id) &&
        isText(bill.name, 100, true) && isMoney(bill.amount),
      'Проверьте названия и суммы обязательных счетов.');
      billIds.add(bill.id);
    }
  }
}

function validateEntry(entry, config) {
  require(isObject(entry) && isText(entry.id, 100, true) && isDate(entry.date) &&
    Number.isSafeInteger(entry.createdAt) && entry.createdAt >= 0 && TYPES.has(entry.type),
  'Проверьте дату и тип записи.');

  if (MONEY_TYPES.has(entry.type)) {
    require(isMoney(entry.amount, 1), 'Введите сумму больше нуля.');
  } else {
    require(isText(entry.title, 500, true), 'Введите название записи.');
  }

  for (const field of ['title', 'note', 'category', 'exercise', 'result']) {
    const maxLength = field === 'title' ? 500 : 10_000;
    require(entry[field] === undefined || isText(entry[field], maxLength),
      'Сократите текст записи.');
  }

  if (entry.type === 'payment') {
    require(entry.source === 'reserve' || entry.source === 'direct', 'Выберите источник платежа.');
  }

  if (entry.type === 'expense') {
    if (entry.billId) {
      const budget = getBudget(config, entry.date.slice(0, 7));
      require(budget.bills.some(bill => bill.id === entry.billId),
        'В бюджете этого месяца нет выбранного счёта.');
    }
    require(entry.billClosed === undefined || typeof entry.billClosed === 'boolean',
      'Проверьте статус счёта.');
    require(!entry.billClosed || entry.billId, 'Выберите счёт, который закрывает расход.');
  }

  if (entry.type === 'task') {
    require(TASK_STATUSES.has(entry.status), 'Выберите статус задачи.');
    require(TASK_PRIORITIES.has(entry.priority), 'Выберите приоритет задачи.');
    require(entry.project === undefined || isText(entry.project, 500), 'Сократите название проекта.');
    require(entry.completedOn === undefined || (entry.status === 'done' && isDate(entry.completedOn)),
      'Проверьте дату завершения задачи.');
  }

  if (entry.type === 'workout') {
    for (const field of ['minutes', 'sets', 'reps']) {
      const value = entry[field];
      const integerInput = typeof value === 'number' ||
        (typeof value === 'string' && /^\d+$/.test(value));
      require(value === undefined || value === '' ||
        (integerInput && Number.isSafeInteger(Number(value)) && Number(value) > 0),
      'Для длительности, подходов и повторов введите целые положительные числа.');
    }
    const weight = entry.weight;
    if (weight !== undefined && weight !== '') {
      const numericInput = typeof weight === 'number' || typeof weight === 'string';
      require(numericInput && /^\d+(?:[.,]\d+)?$/.test(String(weight)) &&
        Number.isFinite(Number(String(weight).replace(',', '.'))),
        'Проверьте вес упражнения.');
    }
  }
}

function applyEntry(balance, entry) {
  switch (entry.type) {
    case 'reserve':
      balance.reserve += entry.amount;
      break;
    case 'withdraw':
      balance.reserve -= entry.amount;
      break;
    case 'payment':
      balance.paid += entry.amount;
      if (entry.source === 'reserve') balance.reserve -= entry.amount;
      break;
  }
}

export function validate(state) {
  require(isObject(state) && state.version === 1 && typeof state.hide === 'boolean' &&
    Array.isArray(state.entries), 'Формат данных My Hub не поддерживается.');
  require(state.theme === undefined || state.theme === 'dark' || state.theme === 'light',
    'Проверьте выбранную тему оформления.');
  require(state.avatar === undefined || (isText(state.avatar, 600_000, true) &&
    /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(state.avatar)),
    'Аватар в копии повреждён.');
  require(state.nextGoal === undefined || isText(state.nextGoal, 500),
    'Сократите название следующей цели.');
  validateConfig(state.config);
  const ids = new Set();
  for (const entry of state.entries) {
    validateEntry(entry, state.config);
    require(!ids.has(entry.id), 'В данных есть повторяющиеся записи.');
    ids.add(entry.id);
  }
  const balance = {paid: 0, reserve: 0};
  const total = totalDebt(state.config);
  for (const entry of [...state.entries].sort(chronological)) {
    applyEntry(balance, entry);
    require(balance.paid <= total, 'Платёж за ' + entry.date + ' превышает остаток долга.');
    require(balance.reserve >= 0, 'Недостаточно денег в резерве для записи за ' + entry.date + '.');
    require(Number.isSafeInteger(balance.reserve), 'Сумма резерва слишком велика.');
  }
  return state;
}

export function summarize(state, month, today = localDate()) {
  const total = totalDebt(state.config);
  const budget = getBudget(state.config, month);
  const bills = budget.bills.map(bill => ({...bill, paid: 0, pending: bill.amount, closed: bill.amount === 0}));
  const billsById = new Map(bills.map(bill => [bill.id, bill]));
  const cutoff = month < today.slice(0, 7) ? month + '-31' : today;
  const balance = {paid: 0, reserve: 0};
  let closedOn = null;
  let monthPaid = 0;
  let spent = 0;

  for (const entry of [...state.entries].sort(chronological)) {
    if (entry.date > cutoff) break;
    applyEntry(balance, entry);
    if (balance.paid === total && closedOn === null) closedOn = entry.date;
    if (!entry.date.startsWith(month + '-')) continue;
    if (entry.type === 'payment') monthPaid += entry.amount;
    if (entry.type !== 'expense') continue;
    spent += entry.amount;
    const bill = billsById.get(entry.billId);
    if (!bill) continue;
    bill.paid += entry.amount;
    bill.closed ||= entry.billClosed === true || bill.paid >= bill.amount;
    bill.pending = bill.closed ? 0 : bill.amount - bill.paid;
  }

  const pending = bills.reduce((sum, bill) => sum + bill.pending, 0);
  const used = spent + pending;
  const planIndex = monthNumber(month) - monthNumber(state.config.start);
  const planned = state.config.plan[planIndex] || 0;
  const plannedToDate = state.config.plan.slice(0, Math.max(0, planIndex + 1))
    .reduce((sum, amount) => sum + amount, 0);

  return {
    debt: total - balance.paid,
    paid: balance.paid,
    reserve: balance.reserve,
    percent: 100 * balance.paid / total,
    planned,
    due: Math.max(0, plannedToDate - balance.paid),
    monthPaid,
    spent,
    pending,
    toGoal: budget.goal - used,
    toLimit: budget.limit - used,
    budget,
    bills,
    closedOn,
  };
}
