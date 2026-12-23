import { icon } from './icons.js';
import { hero } from './hero.js';
import { localDate, ordered, shiftMonth, summarize } from './domain.js';

export const sections = { overview: 'Обзор', finance: 'Финансы', sport: 'Спорт', diary: 'Дневник', tasks: 'Задачи' };
export const kinds = {
  expense: { label: 'Расход', icon: 'money' },
  reserve: { label: 'Отложить на долг', icon: 'money' },
  withdraw: { label: 'Вернуть из резерва', icon: 'money' },
  payment: { label: 'Платёж по долгу', icon: 'money' },
  workout: { label: 'Тренировка', icon: 'sport' },
  win: { label: 'Личная победа', icon: 'win' },
  project: { label: 'Проект завершён', icon: 'work' },
  note: { label: 'Заметка', icon: 'note' },
  task: { label: 'Задача', icon: 'check' }
};
export const taskStatus = { todo: 'К выполнению', doing: 'В работе', done: 'Готово' };
export const financial = new Set(['expense', 'reserve', 'withdraw', 'payment']);
export const categories = ['Продукты', 'Транспорт', 'Дом', 'Спорт', 'Здоровье', 'Связь', 'Досуг', 'Другое'];
const glyph = { overview: 'home', finance: 'money', sport: 'sport', diary: 'journal', tasks: 'tasks' };
const currency = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', minimumFractionDigits: 0, maximumFractionDigits: 2 });
const monthFormat = new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' });
const shortDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' });
const longDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' });

export function esc(value = '') {
  return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}
export const asDate = date => new Date(date + 'T12:00:00');
export function offsetDays(date, amount) {
  const result = asDate(date);
  result.setDate(result.getDate() + amount);
  return localDate(result);
}
export const money = (amount, hidden = false) => hidden ? '•••' : currency.format(amount / 100);
export function monthName(month) {
  const name = monthFormat.format(asDate(month + '-01')).replace(/\s*г\.$/, '');
  return name[0].toUpperCase() + name.slice(1);
}
export const dateName = date => shortDate.format(asDate(date)).replace(/\.$/, '');
export const iconButton = (name, label, action, attrs = '') =>
  '<button type="button" class="icon-button" data-action="' + action + '" aria-label="' + esc(label) + '" title="' + esc(label) + '" ' + attrs + '>' + icon(name) + '</button>';
export const newButton = (type, label, extra = '') =>
  '<button class="text-button" type="button" data-action="new" data-type="' + type + '" ' + extra + '>' + label + '</button>';

export function brand(theme) {
  const file = theme === 'light' ? 'myhub-light.svg' : 'myhub-dark.svg';
  return '<img src="./design/assets/' + file + '" width="602" height="160" alt="MyHub">';
}

export function navigation(page, hidden, theme = 'dark', avatar) {
  const links = Object.entries(sections).map(([id,label]) => '<a href="#' + id + '" ' +
    (page === id ? 'aria-current="page"' : '') + '>' +
    '<span class="nav-icon">' + icon(glyph[id]) + '</span><span>' + label + '</span></a>');
  const add = '<button type="button" class="primary add-button" data-action="add" aria-label="Добавить запись">' +
    icon('plus') + '<span>Добавить</span></button>';
  const themeLabel = theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему';
  const themeButton = '<button type="button" class="icon-button theme-toggle" data-action="theme" aria-label="' +
    themeLabel + '" title="' + themeLabel + '">' + icon(theme === 'dark' ? 'sun' : 'moon') + '</button>';
  const profileButton = '<button type="button" class="icon-button avatar-button" data-action="profile" ' +
    'aria-haspopup="dialog" aria-label="Изменить аватар" title="Изменить аватар"><span class="avatar-inner">' +
    (avatar ? '<img src="' + esc(avatar) + '" alt="">' : icon('user')) + '</span></button>';
  return {
    header: '<div class="shell header-inner"><a class="brand" href="#overview">' + brand(theme) + '</a>' +
      '<nav class="desktop-nav" aria-label="Разделы">' + links.join('') + '</nav><div class="header-actions">' +
      iconButton(hidden ? 'eye-off' : 'eye', hidden ? 'Показать суммы' : 'Скрыть суммы', 'privacy', 'aria-pressed="' + hidden + '"') +
      themeButton + iconButton('settings', 'Настройки', 'settings') + add + profileButton + '</div></div>',
    mobile: [...links.slice(0, 2), add, links[4], ...links.slice(2, 4)].join('')
  };
}

export function pagebar(page, month, min, max, taskDay, today) {
  if (page === 'tasks') return '<div class="pagebar"><h1 id="page-title">Задачи</h1>' +
    '<div class="day-navigation">' + iconButton('left','Предыдущий день','day-previous') +
    '<input type="date" id="task-day" aria-label="День задач" value="' + taskDay + '" min="1000-01-02" max="9999-12-30">' +
    iconButton('right','Следующий день','day-next') + '<button type="button" class="text-button" data-action="day-today"' +
    (taskDay === today ? ' disabled' : '') + '>Сегодня</button></div></div>';
  return '<div class="pagebar"><h1 id="page-title">' + (page === 'overview' ? monthName(month) : sections[page]) + '</h1>' +
    '<div class="month-nav">' + iconButton('left', 'Предыдущий месяц', 'previous', month <= min ? 'disabled' : '') +
    (page === 'overview' ? '' : '<span>' + monthName(month) + '</span>') +
    iconButton('right', 'Следующий месяц', 'next', month >= max ? 'disabled' : '') + '</div></div>';
}

function heading(title, route, label) {
  return '<div class="section-heading"><h2>' + title + '</h2>' +
    (route ? '<a href="#' + route + '" aria-label="' + (label || 'Открыть раздел «' + sections[route] + '»') + '">' +
      (label || icon('right')) + '</a>' : '') + '</div>';
}

function budgetBlock(s, hidden, detail) {
  const percent = amount => Math.max(0, Math.min(100, amount / s.budget.limit * 100));
  const metric = (title, bound, value) => '<div><span class="quiet">' + title + ' ' + money(bound, hidden) +
    '</span><strong class="' + (!hidden && value < 0 ? 'over' : '') + '">' +
    (!hidden && value < 0 ? '+' : '') + money(Math.abs(value), hidden) + '</strong></div>';
  return '<section class="life">' + heading('На жизнь', detail ? null : 'finance') +
    '<div class="split-metrics">' + metric(s.toGoal < 0 && !hidden ? 'Сверх цели' : 'До цели', s.budget.goal, s.toGoal) +
    metric(s.toLimit < 0 && !hidden ? 'Сверх лимита' : 'До лимита', s.budget.limit, s.toLimit) + '</div>' +
    (hidden ? '' : '<div class="budget-track" aria-hidden="true"><div class="budget-pending" style="width:' +
      percent(s.spent + s.pending) + '%"></div><div class="budget-spent" style="width:' + percent(s.spent) +
      '%"></div><i class="budget-target" style="left:' + percent(s.budget.goal) + '%"></i></div>') +
    '<div class="budget-legend"><span>Траты ' + money(s.spent, hidden) + '</span><span>Учтены счета на ' + money(s.pending, hidden) + '</span></div></section>';
}

const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
function dateCell(date, today, count, label, active = true) {
  const value = localDate(date);
  return '<div class="day' + (count ? ' done' : '') + (value === today ? ' today' : '') + (!active ? ' outside' : '') +
    '" role="img" aria-label="' + longDate.format(date) + (count ? ', тренировок: ' + count : '') +
    '" ' + (value === today ? 'aria-current="date"' : '') + '><span class="day-dot" aria-hidden="true">' +
    (count && label ? icon('check') : date.getDate()) + '</span>' +
    (label ? '<small>' + label + '</small>' : count ? '<small>' + count + '</small>' : '') + '</div>';
}

function workoutCount(entries) {
  const counts = new Map();
  entries.filter(e => e.type === 'workout').forEach(e => counts.set(e.date, (counts.get(e.date) || 0) + 1));
  return counts;
}
function weekly(state, month, today) {
  const reference = month === today.slice(0,7) ? today : month < today.slice(0,7) ?
    offsetDays(shiftMonth(month, 1) + '-01', -1) : month + '-01';
  const date = asDate(reference);
  date.setDate(date.getDate() - (date.getDay() + 6) % 7);
  const days = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(date);
    day.setDate(day.getDate() + index);
    return day;
  });
  const workoutDays = workoutCount(state.entries.filter(e => e.date <= today));
  const count = days.reduce((sum, day) => sum + (workoutDays.get(localDate(day)) || 0), 0);
  const sameMonth = days[0].getMonth() === days[6].getMonth();
  const range = (sameMonth ? days[0].getDate() : dateName(localDate(days[0]))) + '–' + longDate.format(days[6]);
  return '<section class="training">' + heading('Тренировки', 'sport') + '<div class="week-summary"><strong>' +
    (count ? count + ' за неделю' : 'Пока нет тренировок') + '</strong><span class="quiet">' + range +
    '</span></div><div class="week">' + days.map((d,i) => dateCell(d, today, workoutDays.get(localDate(d)), weekdays[i])).join('') + '</div></section>';
}

function entryList(entries, hidden = false) {
  return '<ul class="entry-list">' + entries.map(e => {
    const kind = kinds[e.type];
    const title = financial.has(e.type)
      ? (hidden ? kind.label : e.title || e.category || kind.label) + ' · ' + money(e.amount, hidden)
      : e.title + (e.minutes ? ' · ' + e.minutes + ' мин' : '');
    const details = [e.exercise, e.weight && e.weight + ' кг', e.sets && e.sets + ' подх.', e.reps && e.reps + ' повт.'].filter(Boolean).join(' · ');
    return '<li><button type="button" class="entry" data-action="edit" data-id="' + esc(e.id) + '">' +
      '<span class="entry-icon">' + icon(kind.icon) + '</span><span class="entry-body"><span class="entry-meta"><span>' +
      kind.label + '</span><time datetime="' + e.date + '">' + dateName(e.date) + '</time></span><strong>' +
      esc(title) + '</strong>' + (!financial.has(e.type) && (e.note || e.result || details) ?
        '<span class="entry-detail">' + esc([details, e.result, e.note].filter(Boolean).join(' · ')) + '</span>' : '') + '</span></button></li>';
  }).join('') + '</ul>';
}
function empty(text, type, label) {
  return '<div class="empty-state"><p class="quiet">' + text + '</p>' + (type ? newButton(type, label) : '') + '</div>';
}
const calendar = (month, today, entries) => {
  const first = asDate(month + '-01');
  const lead = (first.getDay() + 6) % 7;
  const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const counts = workoutCount(entries);
  return '<div class="calendar">' + weekdays.map(d => '<span class="quiet">' + d + '</span>').join('') +
    Array.from({length: lead + length}, (_, i) => {
      const d = new Date(first.getFullYear(), first.getMonth(), i + 1 - lead, 12);
      return dateCell(d, today, counts.get(localDate(d)), '', i >= lead);
    }).join('') + '</div>';
};

function finance(state, month, today, s, entries) {
  const hidden = state.hide;
  const accounts = s.bills.filter(b => b.amount > 0);
  const bills = accounts.map(b => '<li class="data-row"><span><strong>' + esc(b.name) + '</strong><small>' +
    (hidden ? 'Регулярный счёт' : b.closed ? 'Оплачено' : 'К оплате ' + money(b.pending)) + '</small></span><span>' +
    money(b.amount, hidden) + '</span>' + (!b.closed && !hidden && month <= today.slice(0,7) ?
      newButton('expense', 'Записать', 'data-bill="' + esc(b.id) + '"') : '') + '</li>').join('');
  const totals = new Map();
  entries.filter(e => e.type === 'expense').forEach(e => {
    const category = e.category || 'Другое';
    totals.set(category, (totals.get(category) || 0) + e.amount);
  });
  const plan = state.config.plan.map((amount,i) => {
    const period = shiftMonth(state.config.start, i);
    const snapshot = summarize(state, period, today);
    return '<tr' + (period === month ? ' class="selected-row"' : '') + '><th scope="row">' + monthName(period) +
      '</th><td>' + money(amount, hidden) + '</td><td>' + (period > today.slice(0,7) ? '—' : money(snapshot.monthPaid, hidden)) + '</td></tr>';
  }).join('');
  const ledger = entries.filter(e => financial.has(e.type));
  return '<div class="detail-grid"><div>' + budgetBlock(s, hidden, true) +
    '<section class="panel">' + heading('Обязательные расходы') + (bills ? '<ul class="data-list">' + bills + '</ul>' :
      '<p class="quiet">На этот месяц счетов в плане нет.</p>') + '</section>' +
    '<section class="panel">' + heading('Расходы по категориям') + (totals.size ? '<ul class="data-list">' +
    [...totals].sort((a,b) => b[1] - a[1]).map(([cat, value]) => '<li class="data-row"><span>' + esc(cat) +
      '</span><strong>' + money(value, hidden) + '</strong></li>').join('') + '</ul>' :
      empty('Расходов за этот месяц пока нет.', 'expense', 'Добавить расход')) + '</section></div>' +
    '<div><section class="panel finance-plan">' + heading('Погашение долга') +
    '<dl class="facts"><div><dt>Остаток долга</dt><dd>' + money(s.debt, hidden) + '</dd></div>' +
    '<div><dt>Резерв</dt><dd>' + money(s.reserve, hidden) + '</dd></div>' +
    '<div><dt>Внести по плану к концу месяца</dt><dd>' + money(s.due, hidden) + '</dd></div></dl>' +
    '<div class="table-wrap"><table><thead><tr><th scope="col">Месяц</th><th scope="col">План</th><th scope="col">Факт</th></tr></thead><tbody>' +
    plan + '</tbody></table></div>' + newButton('payment', 'Записать платёж') + '</section>' +
    '<section class="panel">' + heading('Операции месяца') + (ledger.length ? entryList(ledger, hidden) :
      empty('Операций за этот месяц пока нет.')) + '</section></div></div>';
}

function taskRows(tasks) {
  return '<ul class="task-group">' + tasks.map(task => {
    const done = task.status === 'done';
    const label = (done ? 'Вернуть в работу: ' : 'Выполнить: ') + task.title;
    return '<li class="task-row"><button type="button" class="task-check icon-button" data-action="task-toggle" data-id="' +
      esc(task.id) + '" aria-pressed="' + done + '" aria-label="' + esc(label) + '">' + (done ? icon('check') : '') +
      '</button><button type="button" class="task-copy" data-action="edit" data-id="' + esc(task.id) +
      '"><strong>' + esc(task.title) + '</strong><span class="task-meta"><span class="task-status">' +
      taskStatus[task.status] + '</span>' + (task.priority === 'high' ? '<span class="task-priority">Высокий приоритет</span>' : '') +
      (task.project ? '<span>' + esc(task.project) + '</span>' : '') +
      '<time datetime="' + task.date + '">' + dateName(task.date) + '</time></span>' +
      (task.note ? '<span class="entry-detail">' + esc(task.note) + '</span>' : '') + '</button></li>';
  }).join('') + '</ul>';
}

function tasksPage(entries, day, today) {
  const days = new Intl.DateTimeFormat('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
  const selected = days.format(asDate(day));
  const title = selected[0].toUpperCase() + selected.slice(1);
  const order = { doing: 0, todo: 1, done: 2 };
  const tasks = entries.filter(e => e.type === 'task')
    .sort((a,b) => a.date.localeCompare(b.date) || order[a.status]-order[b.status] ||
      Number(b.priority === 'high')-Number(a.priority === 'high') || a.createdAt-b.createdAt);
  const current = tasks.filter(task => task.date === day);
  const done = current.filter(task => task.status === 'done');
  const overdue = tasks.filter(task => task.date < today && task.status !== 'done');
  const soon = tasks.filter(task => task.date > day && task.date <= offsetDays(day, 7) && task.status !== 'done');
  const side = (day === today && overdue.length ? '<section class="panel">' + heading('Просрочено') +
    taskRows(overdue) + '</section>' : '') + (soon.length ? '<section class="panel">' + heading('Ближайшие 7 дней') +
    taskRows(soon) + '</section>' : '');
  return '<div class="detail-grid"><section class="panel"><div class="section-heading task-header"><h2>' + title +
    '</h2>' + newButton('task','Добавить задачу','data-date="' + day + '"') + '</div>' +
    (current.length ? '<p class="task-count quiet">Выполнено ' + done.length + ' из ' + current.length + '</p>' +
      taskRows(current) : empty('На этот день задач пока нет.')) + '</section>' + (side ? '<div>' + side + '</div>' : '') + '</div>';
}

export function content({state, page, month, today, filter, oldPercent, taskDay}) {
  if (page === 'tasks') return tasksPage(state.entries, taskDay, today);
  const s = summarize(state, month, today);
  const entries = ordered(state.entries.filter(e => e.date.startsWith(month) && e.date <= today));
  const visible = entries.filter(e => e.type !== 'task' && !financial.has(e.type));
  if (page === 'finance') return finance(state, month, today, s, entries);
  if (page === 'sport') {
    const workouts = visible.filter(e => e.type === 'workout');
    return '<div class="detail-grid"><section class="panel"><div class="section-heading"><h2>Календарь</h2>' +
      newButton('workout', 'Добавить тренировку') + '</div>' + calendar(month, today, workouts) +
      '<p class="quiet">Тренировок за месяц: <strong>' + workouts.length + '</strong></p></section><section class="panel">' +
      heading('Тренировки месяца') + (workouts.length ? entryList(workouts) : empty('Отметь первую тренировку, когда будешь готов.')) + '</section></div>';
  }
  if (page === 'diary') {
    const shown = visible.filter(e => filter === 'all' || filter === e.type);
    const filters = { all: 'Все', win: 'Победы', project: 'Проекты', workout: 'Спорт', note: 'Заметки' };
    const isMonthEnd = month < today.slice(0,7) ||
      (month === today.slice(0,7) && offsetDays(today,1).slice(0,7) !== month);
    return '<div class="detail-grid"><section class="panel"><div class="section-heading"><h2>Записи месяца</h2>' +
      newButton('note', 'Добавить заметку') + '</div><div class="filters" aria-label="Фильтр записей">' +
      Object.entries(filters).map(([id, label]) => '<button class="chip" type="button" data-action="filter" data-filter="' + id +
        '" aria-pressed="' + (id === filter) + '">' + label + '</button>').join('') + '</div>' +
      (shown.length ? entryList(shown) : empty(filter === 'all' ? 'Пока нет записей.' : 'В этом месяце таких записей нет.',
        filter === 'all' ? 'win' : filter, filter === 'all' || filter === 'win' ? 'Добавить победу' : 'Добавить запись')) +
      '</section>' + (isMonthEnd ? '<section class="panel"><h2>Итоги месяца</h2><p class="quiet">Что хочется запомнить?</p>' +
        (visible.some(e => e.type === 'win' || e.type === 'project') ?
          entryList(visible.filter(e => e.type === 'win' || e.type === 'project')) : '') +
        newButton('note', 'Записать итоги', 'data-title="Итоги месяца" data-date="' +
          offsetDays(shiftMonth(month,1) + '-01',-1) + '"') + '</section>' : '') + '</div>';
  }
  const deadline = offsetDays(shiftMonth(state.config.start, state.config.plan.length) + '-01', -1);
  return hero({...s, deadline, start: state.config.start, plan: state.config.plan}, month, state.hide, state.nextGoal, oldPercent) +
    '<div class="overview-grid"><div>' + budgetBlock(s, state.hide, false) + weekly(state, month, today) +
    '</div><section class="diary-preview">' + heading('Дневник', 'diary', 'Все записи') +
    (visible.length ? entryList(visible.slice(0,4)) : '<div class="empty-state"><h3>Первая запись</h3>' +
      '<p class="quiet">Что сегодня получилось?</p>' + newButton('win', 'Добавить победу') + '</div>') + '</section></div>';
}
