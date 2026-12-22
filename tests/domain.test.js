import assert from 'node:assert/strict';
import {test} from 'node:test';
import {localDate, makeState, ordered, parseMoney, shiftMonth, summarize, validate} from '../public/domain.js';

function fixture() {
  return makeState({
    start: '2027-01',
    plan: [100_000, 100_000, 100_000, 100_000, 100_000],
    budgets: [{
      from: '2027-01',
      goal: 30_000,
      limit: 50_000,
      bills: [{id: 'gym', name: 'Зал', amount: 5_000}, {id: 'web', name: 'Интернет', amount: 2_500}],
    }],
  });
}

function transaction(id, date, type, amount, fields) {
  return {id, date, createdAt: 0, type, amount, ...fields};
}

test('parses localized amounts as exact cents and rejects negative values and fractions of cents', () => {
  assert.equal(parseMoney('1 024,09'), 102_409);
  assert.equal(parseMoney('1.2'), 120);
  for (const invalid of ['', 'NaN', '1e6', '-1', '8.009', '1000000000']) {
    assert.throws(() => parseMoney(invalid));
  }
});

test('reads the local calendar and handles year boundaries', () => {
  assert.equal(localDate(new Date(2027, 0, 1, 0, 0)), '2027-01-01');
  assert.equal(shiftMonth('2027-01', -1), '2026-12');
  assert.equal(shiftMonth('2027-12', 1), '2028-01');
});

test('shows the starting plan and both budget balances before January', () => {
  const result = summarize(fixture(), '2027-01', '2026-12-22');
  assert.equal(result.debt, 500_000);
  assert.equal(result.planned, 100_000);
  assert.equal(result.due, 100_000);
  assert.equal(result.monthPaid, 0);
  assert.equal(result.toGoal, 22_500);
  assert.equal(result.toLimit, 42_500);
});

test('orders actual events by date and updates debt and reserve independently', () => {
  const state = fixture();
  state.entries = [
    transaction('direct', '2027-03-01', 'payment', 80_000, {source: 'direct'}),
    transaction('saved', '2027-01-01', 'reserve', 100_000),
    transaction('paid', '2027-02-01', 'payment', 30_000, {source: 'reserve'}),
    transaction('withdrawn', '2027-03-02', 'withdraw', 20_000),
  ];
  assert.equal(validate(state), state);
  const result = summarize(state, '2027-03', '2027-03-10');
  assert.equal(result.debt, 390_000);
  assert.equal(result.reserve, 50_000);
  assert.equal(result.percent, 22);
  assert.equal(result.monthPaid, 80_000);
  assert.equal(result.due, 190_000);
  assert.equal(result.spent, 0);
  assert.deepEqual(ordered(state.entries).map(entry => entry.id), ['withdrawn', 'direct', 'paid', 'saved']);
  const history = summarize(state, '2027-02', '2027-03-10');
  assert.equal(history.paid, 30_000);
  assert.equal(history.reserve, 70_000);
  state.entries[1].amount = 45_000;
  assert.throws(() => validate(state), /2027-03-02/);
});

test('counts early payments and excludes future records from the financial snapshot', () => {
  const state = fixture();
  state.entries = [
    transaction('early', '2026-12-29', 'payment', 100_000, {source: 'direct'}),
    transaction('future', '2027-02-01', 'payment', 100_000, {source: 'direct'}),
  ];
  assert.doesNotThrow(() => validate(state));
  const result = summarize(state, '2027-02', '2027-01-05');
  assert.equal(result.debt, 400_000);
  assert.equal(result.monthPaid, 0);
  assert.equal(result.due, 100_000);
});

test('records the actual closure date and rejects any later overpayment', () => {
  const state = fixture();
  state.entries = [transaction('first', '2027-02-10', 'payment', 500_000, {source: 'direct'})];
  assert.equal(summarize(state, '2027-02', '2027-02-10').closedOn, '2027-02-10');
  assert.equal(summarize(state, '2027-01', '2027-02-10').closedOn, null);
  state.entries.push(transaction('excess', '2027-02-11', 'payment', 1, {source: 'direct'}));
  assert.throws(() => validate(state), /превышает остаток долга/);
});

test('moves a bill amount from pending to spent once and supports partial payment and closure', () => {
  const state = fixture();
  state.entries = [transaction('food', '2027-03-02', 'expense', 25_000)];
  const summary = () => summarize(validate(state), '2027-03', '2027-03-30');
  const before = summary();
  state.entries.push(transaction('gym-1', '2027-03-05', 'expense', 1_000, {billId: 'gym'}));
  const partial = summary();
  assert.equal(partial.bills[0].pending, 4_000);
  assert.equal(partial.toLimit, before.toLimit);
  assert.equal(partial.toGoal, -2_500);
  state.entries.push(transaction('gym-2', '2027-03-08', 'expense', 3_000, {billId: 'gym', billClosed: true}));
  const closed = summary();
  assert.equal(closed.bills[0].paid, 4_000);
  assert.equal(closed.bills[0].closed, true);
  assert.equal(closed.pending, 2_500);
  assert.equal(closed.toGoal, -1_500);
  assert.equal(closed.toLimit, 18_500);
});

test('preserves old budget revisions and resets monthly spending and bills', () => {
  const state = fixture();
  state.config.budgets.push({from: '2027-04', goal: 20_000, limit: 35_000, bills: []});
  state.entries = [transaction('gym', '2027-03-20', 'expense', 5_000, {billId: 'gym'})];
  assert.doesNotThrow(() => validate(state));
  assert.equal(summarize(state, '2027-03', '2027-04-04').spent, 5_000);
  assert.equal(summarize(state, '2027-04', '2027-04-04').toLimit, 35_000);
  state.entries[0].date = '2027-04-01';
  assert.throws(() => validate(state), /нет выбранного счёта/);
});

test('rejects duplicate IDs, out-of-range dates and inverted budgets', () => {
  const state = fixture();
  const expense = transaction('food', '2027-03-01', 'expense', 8_000);
  state.entries = [expense, {...expense}];
  assert.throws(() => validate(state), /повторяющиеся/);
  state.entries = [{...expense, date: '2027-02-29'}];
  assert.throws(() => validate(state), /дату/);
  state.entries = [];
  state.config.budgets[0].limit = 1;
  assert.throws(() => validate(state), /лимит/);
});

test('validates imported tasks with future due dates and leaves financial snapshots unchanged', () => {
  const state = fixture();
  const task = {id: 'task-1', date: '2027-01-30', createdAt: 0, type: 'task',
    title: 'Отправить макет', status: 'todo', priority: 'high', project: 'Сайт'};
  const before = summarize(state, '2027-01', '2027-01-15');
  state.entries = [task];
  assert.doesNotThrow(() => validate(JSON.parse(JSON.stringify(state))));
  assert.deepEqual(summarize(state, '2027-01', '2027-01-15'), before);
  assert.deepEqual(summarize(state, '2027-01', '2027-01-31'), before);
  assert.throws(() => validate({...state, entries: [{...task, status: 'waiting'}]}), /статус/);
  assert.throws(() => validate({...state, entries: [{...task, priority: 'low'}]}), /приоритет/);
  assert.throws(() => validate({...state, entries: [{...task, project: 123}]}), /проект/);
  assert.throws(() => validate({...state, entries: [{...task, completedOn: '2027-01-15'}]}), /дату завершения/);
  assert.throws(() => validate({...state, entries: [{...task, status: 'done', completedOn: '2027-02-29'}]}),
    /дату завершения/);
  assert.doesNotThrow(() => validate({...state, entries: [{...task, status: 'done', completedOn: '2027-01-15'}]}));
  assert.doesNotThrow(() => validate({...state, entries: [{...task, status: 'done'}]}));
});
