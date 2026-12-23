import { parseMoney, summarize } from './domain.js';
import { categories, esc, financial, iconButton, kinds, money, monthName, taskStatus } from './views.js?v=impulse';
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

export function profileForm() {
  const adjust = (name, label, value, min, max) => input(name, label, value,
    'type="range" min="' + min + '" max="' + max + '"');
  return shell('Аватар', '<form id="profile-form">' +
    '<div class="avatar-placeholder" aria-hidden="true">' + icon('user') + '</div>' +
    '<canvas class="avatar-preview" width="384" height="384" role="img" aria-label="Предпросмотр аватара" hidden></canvas>' +
    '<div class="avatar-controls"><input type="file" id="avatar-file" accept="image/png,image/jpeg,image/webp" hidden>' +
    '<button type="button" class="secondary" id="avatar-choose">Выбрать фото</button>' +
    '<button type="button" class="text-button danger" id="avatar-remove" hidden>Удалить</button></div>' +
    '<p class="quiet" id="avatar-help" role="status">JPG, PNG или WebP до 20 МБ. Фото останется в браузере и резервной копии.</p>' +
    '<div class="avatar-adjust" hidden>' + adjust('zoom', 'Масштаб', 100, 100, 300) +
    adjust('horizontal', 'По горизонтали', 50, 0, 100) + adjust('vertical', 'По вертикали', 50, 0, 100) + '</div>' +
    error + '<div class="form-actions">' + button('close', 'Отмена') +
    '<button type="submit" class="primary" disabled>Сохранить</button></div></form>');
}

export async function decodeAvatar(url) {
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
  } catch {
    throw new Error('Не удалось прочитать аватар. Выбери другое фото.');
  }
  if (image.naturalWidth !== 384 || image.naturalHeight !== 384) {
    throw new Error('Аватар в копии имеет неверный размер.');
  }
  return image;
}

export function editAvatar(form, saved, markChanged) {
  const canvas = form.querySelector('canvas');
  const context = canvas.getContext('2d');
  const placeholder = form.querySelector('.avatar-placeholder');
  const sliders = form.querySelector('.avatar-adjust');
  const choose = form.querySelector('#avatar-choose');
  const remove = form.querySelector('#avatar-remove');
  const save = form.querySelector('button[type=submit]');
  const file = form.querySelector('#avatar-file');
  const help = form.querySelector('#avatar-help');
  const helpText = help.textContent;
  const notice = form.querySelector('#form-error');
  const { zoom, horizontal, vertical } = form.elements;
  let photo;
  let loading = false;
  let modified = false;

  function draw() {
    const side = Math.min(photo.width, photo.height) * 100 / zoom.valueAsNumber;
    const left = (photo.width - side) * horizontal.valueAsNumber / 100;
    const top = (photo.height - side) * vertical.valueAsNumber / 100;
    context.fillStyle = '#F6F7F4';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingQuality = 'high';
    context.drawImage(photo, left, top, side, side, 0, 0, canvas.width, canvas.height);
    horizontal.disabled = side >= photo.width;
    vertical.disabled = side >= photo.height;
    zoom.setAttribute('aria-valuetext', zoom.value + '%');
  }

  function refresh() {
    placeholder.hidden = Boolean(photo);
    canvas.hidden = sliders.hidden = !photo;
    remove.hidden = !photo && !(saved && !modified);
    choose.disabled = remove.disabled = loading;
    save.disabled = loading || !modified;
    help.textContent = loading ? 'Открываю фото…' : helpText;
    choose.textContent = photo ? 'Заменить фото' : 'Выбрать фото';
    sliders.inert = loading;
  }

  function change() {
    modified = true;
    markChanged();
    notice.hidden = true;
    refresh();
  }

  async function load(upload) {
    loading = true;
    notice.hidden = true;
    refresh();
    try {
      if (upload && (!['image/jpeg','image/webp','image/png'].includes(upload.type) ||
          upload.size > 20 * 1024 * 1024)) {
        throw new Error('Выбери JPG, PNG или WebP размером до 20 МБ.');
      }
      const source = upload ? await createImageBitmap(upload) : await decodeAvatar(saved);
      if (!form.isConnected) {
        source.close?.();
        return;
      }
      photo?.close?.();
      photo = source;
      zoom.value = 100;
      horizontal.value = vertical.value = 50;
      draw();
      if (upload) change();
    } catch (issue) {
      notice.hidden = false;
      notice.textContent = issue instanceof DOMException ? 'Не удалось прочитать фото. Выбери другое изображение.' : issue.message;
    } finally {
      loading = false;
      refresh();
      if (form.isConnected && (upload || !form.closest('dialog').contains(document.activeElement))) {
        choose.focus({preventScroll:true});
      }
    }
  }

  choose.setAttribute('aria-describedby', 'avatar-help form-error');
  choose.onclick = () => file.click();
  file.onchange = () => {
    const upload = file.files[0];
    file.value = '';
    if (upload) load(upload);
  };
  sliders.oninput = () => {
    draw();
    change();
  };
  remove.onclick = () => {
    photo?.close?.();
    photo = null;
    change();
    choose.focus({preventScroll:true});
  };
  if (saved) load();
  return {
    value() {
      if (loading || !modified) throw new Error('Выбери фото или измени кадрирование.');
      return photo ? canvas.toDataURL('image/jpeg', 0.9) : undefined;
    },
    dispose() { photo?.close?.(); }
  };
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
  return '<section class="panel onboarding"><h1>Настрой MyHub</h1>' +
    '<p class="quiet">Укажи цель по долгу и месячный бюджет. Первую запись можно добавить сразу после настройки.</p>' +
    '<form id="setup-form"><div class="form-grid">' +
    input('debt','Текущий долг, ₽','','inputmode="decimal" required') +
    input('months','Число месяцев','','type="number" min="1" max="120" required') +
    '</div>' + input('start','Начало плана',from,'type="month" required') +
    '<div class="form-grid">' + input('goal','Цель на жизнь, ₽','','inputmode="decimal" required') +
    input('limit','Лимит на жизнь, ₽','','inputmode="decimal" required') + '</div>' + error +
    '<div class="form-actions">' + submit('Открыть MyHub') + '</div></form>' +
    '<div class="backup-section"><h3>Уже есть данные?</h3>' +
    '<button type="button" class="secondary" id="setup-choose">Загрузить копию JSON</button>' +
    '<input type="file" id="setup-copy" accept=".json,application/json" hidden>' +
    '<p class="error" role="alert" id="setup-error" hidden></p></div></section>';
}
