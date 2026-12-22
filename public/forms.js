import { parseMoney, summarize } from './domain.js';
import { categories, esc, financial, iconButton, kinds, money, monthName, taskStatus } from './views.js';
import { icon } from './icons.js';

const submit = label => '<button type="submit" class="primary">' + label + '</button>';
const error = '<p class="error" id="form-error" role="alert" hidden></p>';
function button(action, label, cls = 'secondary') {
  return '<button type="button" class="' + cls + '" data-action="' + action + '">' + label + '</button>';
}
function input(name, label, value = '', attrs = '') {
  return '<label class="field"><span>' + label + '</span><input name="' + name + '" value="' +
    esc(value) + '" ' + attrs + '></label>';
}
function textarea(name, label, value = '') {
  return '<label class="field"><span>' + label + '</span><textarea name="' + name +
    '" rows="3" maxlength="10000">' + esc(value) + '</textarea></label>';
}
const option = (value, label, selected) => '<option value="' + esc(value) + '"' +
  (selected ? ' selected' : '') + '>' + esc(label) + '</option>';

export function shell(title, body) {
  return '<div class="dialog-inner"><div class="dialog-header"><h2 id="dialog-title">' +
    title + '</h2>' + iconButton('close', 'Закрыть', 'close') + '</div>' + body + '</div>';
}

export function picker() {
  const options = Object.entries(kinds).map(([id, kind]) =>
    '<button type="button" data-action="new" data-type="' + id + '">' +
    '<span class="entry-icon">' + icon(kind.icon) + '</span><span>' + kind.label + '</span>' +
    icon('right') + '</button>');
  return shell('Добавить запись', '<div class="action-list">' + options.join('') + '</div>');
}

export function billsOptions(state, date, selected) {
  const { bills } = summarize(state, date.slice(0,7));
  return option('', 'Без привязки', !selected) + bills.filter(b => b.amount > 0 || b.id === selected)
    .map(b => option(b.id, b.name, b.id === selected)).join('');
}

export function editForm(entry, editing, state, today) {
  const type = entry.type;
  const isFinancial = financial.has(type);
  const title = kinds[type].label;
  const amount = input('amount', 'Сумма, ₽', entry.amount ? entry.amount / 100 : '', 'inputmode="decimal" required autocomplete="off"');
  const date = input('date', 'Дата', entry.date, 'type="date" required max="' + today + '"');
  const note = textarea('note', 'Заметка (необязательно)', entry.note);
  let fields;
  if (type === 'expense') {
    const category = [...new Set([...(entry.category ? [entry.category] : []), ...categories])];
    fields = '<div class="form-grid">' + amount + date + '</div><div class="form-grid">' +
      '<label class="field"><span>Категория</span><select name="category">' +
      category.map(c => option(c,c,c === entry.category)).join('') + '</select></label>' +
      '<label class="field"><span>Обязательный счёт</span><select name="billId">' +
      billsOptions(state, entry.date, entry.billId) + '</select></label></div>' +
      '<label class="check-field" data-bill-close ' + (entry.billId ? '' : 'hidden') +
      '><input type="checkbox" name="billClosed"' + (entry.billClosed ? ' checked' : '') + '> Счёт полностью оплачен</label>';
  } else if (isFinancial) {
    fields = '<div class="form-grid">' + amount + date + '</div>';
    if (type === 'payment') {
      fields += '<fieldset><legend>Источник</legend><div class="form-grid">' +
        ['direct', 'reserve'].map(source => '<label class="check-field"><input type="radio" name="source" value="' + source + '"' +
        ((entry.source || 'direct') === source ? ' checked' : '') + '> ' +
        (source === 'reserve' ? 'Из резерва' : 'Напрямую') + '</label>').join('') + '</div></fieldset>';
    }
  } else if (type === 'task') {
    fields = input('title','Задача',entry.title,'maxlength="500" required placeholder="Что нужно сделать?"') +
      '<div class="form-grid">' + input('date','На день',entry.date,'type="date" required min="1000-01-02" max="9999-12-30"') +
      '<label class="field"><span>Статус</span><select name="status">' +
      Object.entries(taskStatus).map(([id,label]) => option(id,label,id === (entry.status || 'todo'))).join('') +
      '</select></label></div><div class="form-grid">' +
      input('project','Проект (необязательно)',entry.project,'maxlength="500"') +
      '<label class="field"><span>Приоритет</span><select name="priority">' +
      option('normal','Обычный',entry.priority !== 'high') + option('high','Высокий',entry.priority === 'high') +
      '</select></label></div>';
  } else if (type === 'workout') {
    fields = input('title', 'Тип тренировки', entry.title, 'maxlength="500" required placeholder="Например, спина и плечи"') +
      '<div class="form-grid">' + date + input('minutes','Длительность, мин',entry.minutes,'type="number" min="1" step="1"') +
      '</div>' + input('exercise','Упражнение (необязательно)',entry.exercise,'maxlength="10000"') +
      '<div class="form-grid three">' + input('weight', 'Вес, кг', entry.weight, 'inputmode="decimal"') +
      input('sets', 'Подходы', entry.sets, 'type="number" min="1" step="1"') +
      input('reps', 'Повторы', entry.reps, 'type="number" min="1" step="1"') + '</div>';
  } else {
    fields = input('title', 'Название', entry.title, 'maxlength="500" required') + date +
      (type === 'project' ? textarea('result', 'Что получилось? (необязательно)', entry.result) : '');
  }
  return shell(title, '<form id="edit-form">' + fields + note +
    (isFinancial ? '<div class="form-preview" id="entry-preview" aria-live="polite"></div>' : '') + error +
    '<div class="form-actions">' + (editing ? button('delete', 'Удалить', 'text-button danger') : '') +
    submit(editing ? 'Сохранить изменения' : type === 'payment' ? 'Записать платёж' : 'Сохранить') + '</div></form>');
}

export function entryFromForm(form, entry, today) {
  const values = new FormData(form);
  const get = name => (values.get(name) || '').trim();
  const data = { id: entry.id, createdAt: entry.createdAt, type: entry.type, date: get('date') };
  if (financial.has(data.type)) {
    data.amount = parseMoney(get('amount'));
    if (!data.amount) throw new Error('Введите сумму больше нуля.');
  }
  if (data.type === 'expense') {
    data.category = get('category');
    if (get('billId')) {
      data.billId = get('billId');
      data.billClosed = values.has('billClosed');
    }
  }
  if (data.type === 'payment') data.source = get('source');
  if (data.type === 'task') {
    data.status = get('status');
    data.priority = get('priority');
    if (data.status === 'done') data.completedOn = entry.completedOn || today;
  }
  for (const key of ['title','note','exercise','result','weight','project']) {
    if (get(key)) data[key] = get(key);
  }
  for (const key of ['minutes','sets','reps']) {
    if (get(key)) data[key] = Number(get(key));
  }
  return data;
}

export function preview(type, snapshot) {
  const rows = type === 'expense'
    ? [['До цели',snapshot.toGoal], ['До лимита',snapshot.toLimit]]
    : type === 'payment' ? [['Долг после платежа',snapshot.debt], ['Останется в резерве',snapshot.reserve]]
      : [['Резерв после операции',snapshot.reserve]];
  return '<dl class="facts">' + rows.map(([label, amount]) =>
    '<div><dt>' + label + '</dt><dd>' + money(amount) + '</dd></div>').join('') + '</dl>';
}

export function settingsForm(state, from) {
  const budget = summarize(state, from).budget;
  const bills = budget.bills.map((bill,i) => input('bill-' + i, esc(bill.name) + ', ₽', bill.amount / 100,
    'inputmode="decimal" required')).join('');
  return shell('Настройки', '<form id="settings-form">' + (!state.hide ?
    '<label class="field"><span>Применить бюджет с месяца</span><input type="month" name="from" value="' +
    from + '" min="' + state.config.budgets.map(b => b.from).sort()[0] + '" required></label>' +
    '<p class="quiet">Суммы действуют с выбранного месяца. Ноль исключает счёт из плана.</p>' +
    '<div class="form-grid">' + input('goal','Цель на жизнь, ₽',budget.goal / 100,'inputmode="decimal" required') +
    input('limit','Лимит на жизнь, ₽',budget.limit / 100,'inputmode="decimal" required') + '</div>' +
    '<fieldset><legend>Обязательные расходы</legend><div class="form-grid">' + bills + '</div></fieldset>' :
    '<p class="quiet">Покажи суммы на панели, чтобы изменить бюджет.</p>') +
    input('nextGoal','Следующая цель (после погашения)',state.nextGoal,'maxlength="500"') +
    '<label class="check-field"><input type="checkbox" name="hide"' + (state.hide ? ' checked' : '') +
    '> Скрывать финансовые суммы</label>' + error + '<div class="form-actions">' + submit('Сохранить настройки') +
    '</div></form><section class="backup-section"><h3>Резервная копия</h3>' +
    '<p class="quiet">Записи хранятся в этом профиле браузера. JSON содержит личные данные.</p><div class="form-actions">' +
    button('export','Скачать JSON') + button('choose-import','Восстановить') + '</div>' +
    '<input id="import-file" type="file" accept=".json,application/json" hidden>' +
    '<p class="error" id="import-error" role="alert" hidden></p></section>');
}

export function importReview(candidate) {
  const n = candidate.entries.length;
  const months = candidate.entries.map(e => e.date.slice(0,7)).sort();
  const period = months.length ? '<p>Период: ' + monthName(months[0]) +
    (months[0] !== months.at(-1) ? ' — ' + monthName(months.at(-1)) : '') + '.</p>' : '';
  return shell('Восстановить копию?', '<p>Записей в копии: <strong>' + n + '</strong>.</p>' + period +
    '<p class="quiet">Копия заменит текущие записи и настройки в этом браузере.</p>' + error +
    '<form id="import-form"><div class="form-actions">' + button('settings','Назад') + submit('Восстановить') + '</div></form>');
}

export function onboarding(from) {
  return '<section class="panel onboarding"><h1>Настрой My Hub</h1>' +
    '<p class="quiet">Укажи цель по долгу и месячный бюджет. Первую запись можно добавить сразу после настройки.</p>' +
    '<form id="setup-form"><div class="form-grid">' +
    input('debt','Текущий долг, ₽','','inputmode="decimal" required') +
    input('months','Число месяцев','','type="number" min="1" max="120" required') +
    '</div>' + input('start','Начало плана',from,'type="month" required') +
    '<div class="form-grid">' + input('goal','Цель на жизнь, ₽','','inputmode="decimal" required') +
    input('limit','Лимит на жизнь, ₽','','inputmode="decimal" required') + '</div>' + error +
    '<div class="form-actions">' + submit('Открыть My Hub') + '</div></form></section>';
}
