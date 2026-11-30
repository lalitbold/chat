import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
function extract(name) {
  const start = source.search(new RegExp(`^(?:async )?function ${name}\\(`, 'm'));
  assert.ok(start >= 0, name);
  const rest = source.slice(start);
  const end = rest.indexOf('\n}\n') + 2;
  return rest.slice(0, end);
}
function harness(general = false) {
  let now = new Date(2026, 10, 30, 10, 30).getTime();
  const messages = [], stops = [], notices = [];
  let next;
  let valid = true;
  const timer = { id: 't', startedAt: new Date(now), activeTimerStartedAt: new Date(now), reminderAnchorStartedAt: new Date(now), reminderToken: 'token', description: 'Example', isGeneralTimer: general };
  const ctx = vm.createContext({
    Date: class extends Date { constructor(...args) { super(...(args.length ? args : [now])); } static now() { return now; } },
    Intl, console: { error() {} }, Notification: { permission: 'granted' },
    state: { isNotificationsEnabled: true, roomId: 'room' },
    TASK_TIMER_REMINDER_MS: 25 * 60000, TASK_TIMER_MAX_UNANSWERED_REMINDERS: 2,
    getTimestampMillis: d => new Date(d).getTime(), normalizeTimestampDate: d => new Date(d),
    isCurrentTaskTimerReminder: () => valid,
    getActiveTaskForLocalReminder: async () => timer, getActiveGeneralTimerForLocalReminder: async () => timer,
    clearTaskTimerReminderToken() {}, scheduleTaskTimerReminder: t => { next = { ...t, reminderCount: 0 }; },
    scheduleTaskTimerFollowUpReminder: t => { next = t; },
    autoStopUnansweredTaskTimer: async (_, end) => stops.push(end),
    autoStopUnansweredGeneralTimer: async (_, end) => stops.push(end),
    postLocalTaskMessage: text => messages.push(text), setStatus() {},
    formatDuration: ms => `${ms / 60000}m`, formatTaskId: id => id,
    showBrowserNotification: async (...args) => notices.push(args),
  });
  for (const name of ['isTaskTimerReminderDue', 'handleTaskTimerReminder', 'handleGeneralTimerReminder', 'showTaskTimerReminderNotification', 'formatTimerAutoStopTimes']) vm.runInContext(extract(name), ctx);
  return { ctx, timer, messages, stops, notices, advance: mins => { now += mins * 60000; }, fire: () => ctx.handleTaskTimerReminder(next || timer), invalidate: () => { valid = false; } };
}
for (const general of [false, true]) {
  test(`${general ? 'general' : 'task'}: delayed first callback issues two reminders before stopping`, async () => {
    const h = harness(general);
    h.advance(46);
    await h.fire();
    assert.equal(h.messages.length, 1);
    assert.equal(h.stops.length, 0);
    assert.equal(h.notices.length, 1);
    h.advance(5);
    await h.fire();
    assert.equal(h.messages.length, 2);
    assert.equal(h.stops.length, 0);
    h.advance(5);
    await h.fire();
    assert.equal(h.stops.length, 1);
    assert.equal(h.stops[0].getTime(), h.timer.startedAt.getTime() + 46 * 60000);
  });
  test(`${general ? 'general' : 'task'}: continue resets count and cancellation suppresses callbacks`, async () => {
    const h = harness(general);
    h.advance(25); await h.fire();
    h.timer.activeTimerReminderAnchorAt = new Date(h.timer.startedAt.getTime() + 25 * 60000);
    h.advance(5); await h.fire();
    h.advance(20); await h.fire();
    assert.equal(h.messages.length, 2);
    assert.equal(h.stops.length, 0);
    h.invalidate(); h.advance(5); await h.fire();
    assert.equal(h.messages.length, 2);
    assert.equal(h.stops.length, 0);
  });
}
test('disabled, denied, and failed desktop notifications do not prevent chat follow-ups', async () => {
  for (const mode of ['disabled', 'denied', 'failed']) {
    const h = harness();
    if (mode === 'disabled') h.ctx.state.isNotificationsEnabled = false;
    if (mode === 'denied') h.ctx.Notification.permission = 'denied';
    if (mode === 'failed') h.ctx.showBrowserNotification = async () => { throw Error('blocked'); };
    h.advance(25); await h.fire();
    h.advance(5); await h.fire();
    assert.equal(h.messages.length, 2);
  }
});
test('auto-stop times use the provided entry bounds and include dates across midnight', () => {
  const h = harness();
  const dates = [new Date(2026, 10, 30, 23, 40), new Date(2026, 11, 1, 0, 5), new Date(2026, 11, 1, 0, 15)];
  const result = h.ctx.formatTimerAutoStopTimes(...dates);
  const fmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'short', timeStyle: 'short' });
  assert.equal(result, `Start: ${fmt.format(dates[0])}; recorded end: ${fmt.format(dates[1])}; auto-stopped at: ${fmt.format(dates[2])}.`);
});


test('reload scheduling starts with zero issued reminders even when overdue', () => {
  const h = harness();
  let callback;
  h.ctx.clearTaskTimerReminder = () => {};
  h.ctx.createTaskTimerReminderToken = () => 'fresh';
  h.ctx.state.taskTimerReminderTimeouts = new Map();
  h.ctx.window = { setTimeout: fn => { callback = fn; return 1; } };
  let scheduled;
  h.ctx.handleTaskTimerReminder = value => { scheduled = value; };
  vm.runInContext(extract('scheduleTaskTimerReminder'), h.ctx);
  h.advance(60);
  h.ctx.scheduleTaskTimerReminder(h.timer);
  callback();
  assert.equal(scheduled.reminderCount, 0);
  assert.equal(scheduled.unattendedSince, null);
});

for (const general of [false, true]) {
  test(`${general ? 'general' : 'task'}: auto-stop message matches stored entry bounds`, async () => {
    const h = harness(general);
    let entry;
    Object.assign(h.ctx, {
      updateDoc: async () => {}, setDoc: async () => {}, doc: () => ({}), increment: n => n,
      getWorkDayRef: () => ({}), getProfileDisplayName: () => 'User', serverTimestamp: () => ({}),
      recordTaskTimeEntry: async (_, start, end, elapsed) => { entry = { start, end, elapsed }; },
      recordGeneralTimeEntry: async (start, end, elapsed) => { entry = { start, end, elapsed }; },
      buildDailyTaskSummary: async () => 'summary', scheduleDayIdleTaskReminder() {},
    });
    h.ctx.state.profile = { id: 'user' };
    const fn = general ? 'autoStopUnansweredGeneralTimer' : 'autoStopUnansweredTaskTimer';
    vm.runInContext(extract(fn), h.ctx);
    const end = new Date(h.timer.startedAt.getTime() + 25 * 60000);
    h.advance(35);
    await h.ctx[fn](h.timer, end);
    assert.equal(entry.elapsed, 25 * 60000);
    assert.equal(entry.end.getTime(), end.getTime());
    assert.ok(h.messages[0].includes(h.ctx.formatTimerAutoStopTimes(entry.start, entry.end, new h.ctx.Date())));
    assert.ok(h.messages[0].includes('25m'));
  });
}
