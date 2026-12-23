import { localDate, makeState, shiftMonth, summarize, validate, parseMoney } from './domain.js';
import { read, write } from './storage.js';
import { animateHero } from './hero.js';
import { brand, content, esc, financial, kinds, navigation, offsetDays, pagebar, sections } from './views.js?v=impulse';
import { billsOptions, decodeAvatar, editAvatar, editForm, entryFromForm, importReview, onboarding, picker,
  preview, profileForm, settingsForm, shell } from './forms.js?v=impulse';

const main = document.querySelector('#main');
const header = document.querySelector('#header');
const mobile = document.querySelector('#mobile');
const dialog = document.querySelector('#dialog');
const toast = document.querySelector('#toast');
const status = document.querySelector('#status');
const undoButton = toast.querySelector('[data-action=undo]');
const today = () => localDate();
let state;
let month;
let taskDay = today();
let filter = 'all';
let page;
let navKey;
let navAvatar;
let avatarEditor;
let draft;
let candidate;
let busy = false;
let dirty = false;
let opener;
let undoState;
let toastTimer;
let clock = today();

function route() {
  const name = location.hash.slice(1);
  return Object.hasOwn(sections, name) ? name : 'overview';
}

function render(oldPercent = null) {
  page = route();
  const theme = state.theme || 'dark';
  const key = page + ':' + state.hide + ':' + theme;
  if (navKey !== key || navAvatar !== state.avatar) {
    if (!navKey || document.documentElement.dataset.theme !== theme) {
      document.documentElement.dataset.theme = theme;
      document.querySelector('meta[name=theme-color]').content = theme === 'dark' ? '#141514' : '#F6F7F4';
      try {
        localStorage.setItem('my-hub-theme', theme);
      } catch {
        // The preference remains available in IndexedDB when localStorage is blocked.
      }
    }
    const active = document.activeElement;
    const focusAction = active?.dataset.action;
    const activeNav = header.contains(active) ? header : mobile.contains(active) ? mobile : null;
    const nav = navigation(page, state.hide, theme, state.avatar);
    header.innerHTML = nav.header;
    mobile.innerHTML = nav.mobile;
    navKey = key;
    navAvatar = state.avatar;
    if (focusAction) activeNav?.querySelector('[data-action="' + focusAction + '"]')?.focus({ preventScroll: true });
  }
  const lower = state.entries.reduce((min, e) => e.type !== 'task' && e.date.slice(0,7) < min ? e.date.slice(0,7) : min, state.config.start);
  const maxPlan = shiftMonth(state.config.start, state.config.plan.length - 1);
  const maxFloor = maxPlan > clock.slice(0,7) ? maxPlan : clock.slice(0,7);
  const upper = shiftMonth(maxFloor, 12);
  if (month < lower) month = lower;
  if (month > upper) month = upper;
  main.innerHTML = pagebar(page, month, lower, upper, taskDay, clock) +
    content({state,page,month,today:clock,filter,oldPercent,taskDay});
  document.title = page === 'overview' ? 'MyHub' : sections[page] + ' · MyHub';
  if (oldPercent !== null) animateHero();
}

function show(markup) {
  dirty = false;
  dialog.innerHTML = markup;
  if (!dialog.open) {
    opener = document.activeElement;
    dialog.showModal();
  }
  const first = dialog.querySelector('#avatar-choose') || dialog.querySelector(matchMedia('(max-width:680px)').matches
    ? '.action-list button'
    : 'input:not([type=hidden]):not([type=file]), textarea, .action-list button');
  (first || dialog.querySelector('button'))?.focus({ preventScroll: true });
}
function canDiscard() {
  return !dirty || window.confirm('Закрыть форму и отменить изменения?');
}
function close(force = false) {
  if (!dialog.open) return;
  if (!force && (busy || !canDiscard())) return;
  dirty = false;
  draft = null;
  candidate = null;
  avatarEditor?.dispose();
  avatarEditor = null;
  dialog.close();
  dialog.replaceChildren();
  if (opener?.isConnected) opener.focus({preventScroll:true});
  else if (opener?.dataset.action === 'edit') (main.querySelector('.entry') || main).focus({preventScroll:true});
  else if (opener?.dataset.action) {
    const target = document.querySelectorAll('button[data-action="' + opener.dataset.action + '"]');
    ([...target].find(el => el.getClientRects().length) || main).focus({preventScroll:true});
  }
}

function say(message, undo = null) {
  clearTimeout(toastTimer);
  undoState = undo;
  toast.hidden = false;
  undoButton.hidden = !undo;
  status.textContent = message;
  if (!undo) toastTimer = setTimeout(() => { toast.hidden = true; }, 5000);
}

function showError(error, field) {
  const node = dialog.querySelector('#form-error');
  if (node) {
    node.textContent = error.message;
    node.hidden = false;
    if (field) {
      field.setAttribute('aria-invalid', 'true');
      field.setAttribute('aria-describedby', 'form-error');
      field.focus();
    } else {
      node.tabIndex = -1;
      node.focus();
    }
  } else say(error.message);
}

async function commit(next, message, { selected = month, animate = false, undo = true, closeDialog = true } = {}) {
  if (busy) return;
  busy = true;
  const before = state;
  const control = dialog.querySelector('button[type=submit]');
  if (control) control.disabled = true;
  try {
    validate(next);
    await write(next, before);
    state = next;
    clock = today();
    const old = summarize(before, selected, clock).percent;
    month = selected;
    render(animate && page === 'overview' && summarize(next, month, clock).percent > old ? old : null);
    if (closeDialog) close(true);
    say(message, undo ? before : null);
  } catch (error) {
    if (error.code === 'CONFLICT') {
      try {
        state = await read();
        render();
        showError(new Error('Записи обновились в другой вкладке. Проверь форму перед повторным сохранением.'));
        undoState = null;
        undoButton.hidden = true;
        if (draft && !state.entries.some(e => e.id === draft.id) && draft.editing) close(true);
      } catch {
        showError(error);
      }
    } else {
      const field = /сумм|платёж|резерв/i.test(error.message) ? dialog.querySelector('[name=amount]') : null;
      showError(error, field);
    }
  } finally {
    busy = false;
    if (control) control.disabled = false;
  }
}

function updated(entry) {
  const exists = state.entries.some(e => e.id === entry.id);
  if (draft?.editing && !exists) throw new Error('Эта запись уже удалена.');
  const entries = exists ? state.entries.map(e => e.id === entry.id ? entry : e) : [...state.entries,entry];
  return {...state,entries};
}

function updatePreview() {
  const form = dialog.querySelector('#edit-form');
  const box = form?.querySelector('#entry-preview');
  if (!box || !draft) return;
  try {
    const entry = entryFromForm(form,draft,today());
    const next = validate(updated(entry));
    box.innerHTML = preview(entry.type,summarize(next,entry.date.slice(0,7),today()));
  } catch (error) {
    box.innerHTML = '<p class="quiet">' + esc(form.elements.amount.value ? error.message : 'Введи сумму, чтобы увидеть остаток.') + '</p>';
  }
}

function openEntry(type, source, entry = null) {
  if (!Object.hasOwn(kinds, type)) return;
  if (state.hide && financial.has(type)) {
    show(shell('Суммы скрыты', '<p class="quiet">Покажи суммы, чтобы открыть финансовую форму.</p>' +
      '<div class="form-actions"><button type="button" class="primary" data-action="reveal">Показать суммы</button></div>'));
    dialog.querySelector('[data-action=reveal]').onclick = async () => {
      await commit({...state,hide:false}, 'Суммы видны', { undo:false, closeDialog:false });
      if (!state.hide) openEntry(type, source, entry);
    };
    return;
  }
  const date = today();
  const billId = source?.dataset.bill;
  const bill = billId ? summarize(state,month,date).bills.find(b => b.id === billId) : null;
  const billDate = bill && month < date.slice(0,7) ?
    offsetDays(shiftMonth(month,1) + '-01', -1) : date;
  const createdAt = state.entries.reduce((next, record) => Math.max(next, record.createdAt + 1), Date.now());
  draft = { ...(entry || { type, id: crypto.randomUUID(), createdAt,
    date: source?.dataset.date || (type === 'task' && page === 'tasks' ? taskDay : billDate),
    billId, amount:bill?.pending, title:source?.dataset.title }), editing: Boolean(entry) };
  show(editForm(draft, Boolean(entry), state, date));
  updatePreview();
}

function openSettings() {
  const first = state.config.budgets.map(b => b.from).sort()[0];
  show(settingsForm(state, month < first ? first : month));
}
function saveSettings(form) {
  const fd = new FormData(form);
  let config = state.config;
  if (!state.hide) {
    const from = String(fd.get('from'));
    const snapshot = summarize(state,from);
    const revision = { from, goal: parseMoney(fd.get('goal')), limit: parseMoney(fd.get('limit')),
      bills: snapshot.budget.bills.map((bill,i) => ({...bill,amount:parseMoney(fd.get('bill-' + i))})) };
    const {budget} = snapshot;
    if (revision.goal !== budget.goal || revision.limit !== budget.limit ||
        revision.bills.some((bill,i) => bill.amount !== budget.bills[i].amount)) {
      config = {...config, budgets:[...config.budgets.filter(b => b.from !== from),revision].sort((a,b) => a.from.localeCompare(b.from))};
    }
  }
  return {...state,config,hide:fd.has('hide'),nextGoal:String(fd.get('nextGoal')).trim()};
}

function exportData() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(state,null,2)], {type:'application/json'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'my-hub-' + today() + '.json';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function loadCopy(file) {
  if (file.size > 20 * 1024 * 1024) throw new Error('Выбери JSON размером до 20 МБ.');
  let parsed;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    throw new Error('Файл не читается. Выбери JSON, скачанный из MyHub.');
  }
  const copy = validate(parsed);
  if (copy.avatar) await decodeAvatar(copy.avatar);
  return copy;
}

async function inspectImport(file) {
  if (!file) return;
  const errorNode = dialog.querySelector('#import-error');
  try {
    candidate = await loadCopy(file);
    if (!errorNode.isConnected) return;
    show(importReview(candidate));
  } catch (error) {
    errorNode.hidden = false;
    errorNode.textContent = error.message;
  }
}

async function setupFromCopy(input) {
  const file = input.files[0];
  if (!file || busy || state) return;
  input.value = '';
  const error = main.querySelector('#setup-error');
  const button = main.querySelector('#setup-choose');
  busy = button.disabled = true;
  try {
    const copy = await loadCopy(file);
    await write(copy, null);
    await init();
    main.focus();
  } catch (issue) {
    if (issue.code === 'CONFLICT') await init();
    else {
      error.textContent = issue.message;
      error.hidden = false;
    }
  } finally {
    busy = button.disabled = false;
  }
}

document.addEventListener('click', async event => {
  const btn = event.target.closest('button[data-action]');
  if (!btn || busy) return;
  const { action, type, id } = btn.dataset;
  if (action === 'retry') { await init(); return; }
  if (!state) return;
  switch (action) {
    case 'add': show(picker()); break;
    case 'settings': openSettings(); break;
    case 'theme': {
      const theme = state.theme === 'light' ? 'dark' : 'light';
      await commit({...state,theme}, theme === 'light' ? 'Светлая тема' : 'Тёмная тема', {undo:false});
      break;
    }
    case 'profile':
      show(profileForm());
      avatarEditor = editAvatar(dialog.querySelector('#profile-form'), state.avatar, () => { dirty = true; });
      break;
    case 'close': close(); break;
    case 'privacy': await commit({...state,hide:!state.hide}, state.hide ? 'Суммы видны' : 'Суммы скрыты', {undo:false}); break;
    case 'previous':
    case 'next':
      month = shiftMonth(month,action === 'previous' ? -1 : 1);
      render();
      (main.querySelector('[data-action="' + action + '"]:not(:disabled)') || main.querySelector('.month-nav button:not(:disabled)'))?.focus();
      break;
    case 'filter':
      filter = btn.dataset.filter;
      render();
      main.querySelector('[data-filter="' + filter + '"]')?.focus();
      break;
    case 'day-previous':
    case 'day-next':
    case 'day-today': {
      const desired = action === 'day-today' ? today() : offsetDays(taskDay,action === 'day-previous' ? -1 : 1);
      if (desired < '1000-01-02' || desired > '9999-12-30') break;
      taskDay = desired;
      render();
      (main.querySelector('[data-action="' + action + '"]:not(:disabled)') || main.querySelector('#task-day')).focus();
      break;
    }
    case 'task-toggle': {
      const entry = state.entries.find(e => e.id === id && e.type === 'task');
      if (!entry) break;
      const changed = {...entry, status:entry.status === 'done' ? 'doing' : 'done'};
      if (changed.status === 'done') changed.completedOn = today();
      else delete changed.completedOn;
      await commit({...state,entries:state.entries.map(e => e.id === id ? changed : e)},
        changed.status === 'done' ? 'Задача выполнена' : 'Задача снова в работе');
      const controls = [...main.querySelectorAll('[data-action=task-toggle]')];
      (controls.find(el => el.dataset.id === id) || main).focus({preventScroll:true});
      break;
    }
    case 'new': openEntry(type,btn); break;
    case 'edit': {
      const entry = state.entries.find(e => e.id === id);
      if (entry) openEntry(entry.type,btn,entry);
      break;
    }
    case 'delete':
      if (draft && window.confirm('Удалить запись? Удаление можно отменить.')) {
        await commit({...state,entries:state.entries.filter(e => e.id !== draft.id)}, 'Запись удалена');
      }
      break;
    case 'undo':
      if (undoState) await commit(undoState, 'Изменение отменено', {undo:false});
      break;
    case 'dismiss-toast':
      toast.hidden = true;
      undoState = null;
      main.focus({preventScroll:true});
      break;
    case 'export': exportData(); break;
    case 'choose-import':
      if (canDiscard()) {
        const input = dialog.querySelector('#import-file');
        input.value = '';
        input.click();
      }
      break;
  }
});
dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
dialog.addEventListener('input', event => {
  if (event.target.type === 'file') return;
  dirty = true;
  const form = event.target.form;
  if (!form) return;
  const error = form.querySelector('#form-error');
  if (error) error.hidden = true;
  event.target.removeAttribute('aria-invalid');
  event.target.removeAttribute('aria-describedby');
  if (form.id === 'edit-form') {
    if (event.target.name === 'date' && form.elements.billId && event.target.validity.valid) {
      form.elements.billId.innerHTML = billsOptions(state,event.target.value,form.elements.billId.value);
    }
    const checkbox = form.querySelector('[data-bill-close]');
    if (checkbox) {
      checkbox.hidden = !form.elements.billId.value;
      if (checkbox.hidden) form.elements.billClosed.checked = false;
    }
    updatePreview();
  }
});
dialog.addEventListener('change', event => {
  if (event.target.id === 'import-file') inspectImport(event.target.files[0]);
  if (event.target.name === 'from' && event.target.validity.valid) {
    const form = event.target.form;
    const budget = summarize(state,event.target.value).budget;
    form.elements.goal.value = budget.goal / 100;
    form.elements.limit.value = budget.limit / 100;
    budget.bills.forEach((bill,i) => {
      const control = form.elements['bill-' + i];
      if (control) control.value = bill.amount / 100;
    });
  }
});
main.addEventListener('change', event => {
  if (event.target.id === 'task-day' && event.target.validity.valid && event.target.value) {
    taskDay = event.target.value;
    render();
    main.querySelector('#task-day')?.focus({preventScroll:true});
  }
});
main.addEventListener('submit', async event => {
  if (event.target.id !== 'setup-form') return;
  event.preventDefault();
  if (busy) return;
  busy = true;
  const form = event.target;
  const control = form.querySelector('button[type=submit]');
  control.disabled = true;
  const values = new FormData(form);
  try {
    const debt = parseMoney(values.get('debt'));
    const months = Number(values.get('months'));
    if (!Number.isInteger(months) || months < 1 || months > 120 || debt < months) {
      throw new Error('Введи сумму долга и срок от 1 до 120 месяцев.');
    }
    const start = values.get('start');
    const installment = Math.floor(debt / months);
    const bills = [['home','ЖКУ'],['gym','Спортзал'],['internet','Интернет'],['phone','Телефон']]
      .map(([id,name]) => ({id,name,amount:0}));
    const initial = makeState({start,
      plan:Array.from({length:months}, (_,i) => installment + Number(i < debt % months)),
      budgets:[{from:start,goal:parseMoney(values.get('goal')),limit:parseMoney(values.get('limit')),bills}]});
    await write(initial,null);
    await init();
    main.focus();
  } catch (error) {
    if (error.code === 'CONFLICT') {
      await init();
    } else {
      const notice = form.querySelector('#form-error');
      notice.hidden = false;
      notice.textContent = error.message;
      notice.tabIndex = -1;
      notice.focus();
    }
  } finally {
    busy = false;
    control.disabled = false;
  }
});
dialog.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy) return;
  const form = event.target;
  try {
    if (form.id === 'edit-form') {
      const entry = entryFromForm(form,draft,today());
      const message = draft.editing ? 'Изменения сохранены' : entry.type === 'payment' ? 'Платёж сохранён' : 'Запись сохранена';
      const next = updated(entry);
      if (page === 'diary' && filter !== 'all' && filter !== entry.type && entry.type !== 'task' && !financial.has(entry.type)) {
        filter = 'all';
      }
      if (entry.type === 'task') {
        validate(next);
        const previous = taskDay;
        taskDay = entry.date;
        await commit(next,message);
        if (state !== next) taskDay = previous;
        else if (page !== 'tasks') location.hash = 'tasks';
      } else {
        await commit(next,message,{selected:entry.date.slice(0,7),animate:entry.type === 'payment'});
      }
    } else if (form.id === 'profile-form') {
      const avatar = avatarEditor.value();
      const next = {...state};
      if (avatar) next.avatar = avatar;
      else delete next.avatar;
      await commit(next, avatar ? 'Аватар сохранён' : 'Аватар удалён');
    } else if (form.id === 'settings-form') {
      await commit(saveSettings(form),'Настройки сохранены');
    } else if (form.id === 'import-form' && candidate) {
      const date = today().slice(0,7);
      await commit(candidate,'Копия восстановлена',{selected:date < candidate.config.start ? candidate.config.start : date});
    }
  } catch (error) {
    showError(error,/сумм/i.test(error.message) ? form.elements.amount : null);
  }
});
window.addEventListener('hashchange', () => {
  if (!state || location.hash === '#main') return;
  render();
  main.focus({preventScroll:true});
  window.scrollTo({top:0,behavior:'instant'});
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && state && clock !== today() && !dialog.open) {
    if (month === clock.slice(0,7)) month = today().slice(0,7);
    clock = today();
    render();
  }
});

async function init() {
  main.innerHTML = '<p class="quiet" role="status">Открываю записи…</p>';
  try {
    state = await read();
    if (!state) {
      const response = location.hostname === '127.0.0.1' ? await fetch('./setup.json') : null;
      if (!response || response.status === 204 || response.status === 404) {
        header.innerHTML = '<div class="shell header-inner"><span class="brand">' + brand(document.documentElement.dataset.theme) + '</span></div>';
        main.innerHTML = onboarding(today().slice(0,7));
        const input = main.querySelector('#setup-copy');
        main.querySelector('#setup-choose').onclick = () => input.click();
        input.onchange = () => setupFromCopy(input);
        return;
      }
      if (!response.ok) throw new Error('Файл начальных настроек недоступен.');
      const initial = makeState(await response.json());
      try {
        await write(initial,null);
        state = initial;
      } catch (error) {
        if (error.code !== 'CONFLICT') throw error;
        state = await read();
        if (!state) throw error;
      }
    }
    const current = today().slice(0,7);
    month = current < state.config.start ? state.config.start : current;
    render();
  } catch (error) {
    main.innerHTML = '<section class="panel"><h1>Не удалось открыть данные</h1><p class="quiet">' + esc(error.message) +
      '</p><button class="primary" type="button" data-action="retry">Повторить</button></section>';
  }
}
init();
