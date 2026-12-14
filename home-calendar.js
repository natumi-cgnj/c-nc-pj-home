(() => {
  'use strict';

  const calendar = document.getElementById('homeCalendar');
  const runtime = window.CharacterRuntime;
  if (!calendar || !runtime) return;

  const monthLabel = document.getElementById('homeCalendarMonth');
  const weekdays = document.getElementById('homeCalendarWeekdays');
  const days = document.getElementById('homeCalendarDays');
  const agenda = document.getElementById('homeCalendarAgenda');
  const events = document.getElementById('homeCalendarEvents');
  const empty = document.getElementById('homeCalendarEmpty');
  const addButton = document.getElementById('homeCalendarAdd');
  const editor = document.getElementById('homeCalendarEditor');
  const editorTitle = document.getElementById('homeCalendarEditorTitle');
  const form = editor.querySelector('form');
  const { eventTitle, eventDate, eventNote } = form.elements;
  const deleteButton = document.getElementById('homeCalendarDelete');
  const error = document.getElementById('homeCalendarError');
  let selected = new Date();
  let editingId = null;
  let visible = false;

  const ui = message => window.AppLanguage?.ui(message) ?? message;
  const dateKey = date => runtime.calendarDateStr(date).padStart(10, '0');

  for (const link of document.querySelectorAll('.home-calendar-link, .home-calendar-back')) {
    const target = new URL(window.location.href);
    const route = new URL(link.href).searchParams.get('p');
    if (route === null) target.searchParams.delete('p');
    else target.searchParams.set('p', route);
    link.href = target.href;
  }

  function personalEvents() {
    return runtime.loadUserEvents().events.filter(event => event.scope === 'global' && event.category !== 'dispatch' && !event.assignment);
  }

  function render() {
    const focusedDay = days.contains(document.activeElement);
    const locale = document.documentElement.lang;
    const monthFormat = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short' });
    const weekdayFormat = new Intl.DateTimeFormat(locale, { weekday: 'short' });
    const fullDateFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'full' });
    const today = dateKey(new Date());
    const selectedKey = dateKey(selected);
    const selectedMonth = selected.getMonth();
    const byDate = new Map();
    for (const event of personalEvents()) {
      if (!byDate.has(event.date)) byDate.set(event.date, []);
      byDate.get(event.date).push(event);
    }

    monthLabel.textContent = monthFormat.format(selected);
    agenda.setAttribute('aria-label', fullDateFormat.format(selected));
    const cursor = new Date(selected);
    cursor.setDate(1);
    const weekdayOffset = (cursor.getDay() + 6) % 7;
    const monthEnd = new Date(cursor);
    monthEnd.setMonth(monthEnd.getMonth() + 1, 0);
    const dayCount = Math.ceil((weekdayOffset + monthEnd.getDate()) / 7) * 7;
    cursor.setDate(1 - weekdayOffset);

    const weekdayLabels = document.createDocumentFragment();
    const dayButtons = document.createDocumentFragment();
    for (let index = 0; index < dayCount; index++) {
      if (index < 7) {
        const label = document.createElement('span');
        label.textContent = weekdayFormat.format(cursor);
        weekdayLabels.append(label);
      }
      const key = dateKey(cursor);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'home-calendar-day';
      button.dataset.date = key;
      button.textContent = cursor.getDate();
      button.tabIndex = key === selectedKey ? 0 : -1;
      button.setAttribute('aria-pressed', String(key === selectedKey));
      const count = byDate.get(key)?.length || 0;
      const dayLabel = fullDateFormat.format(cursor);
      button.setAttribute('aria-label', count ? `${dayLabel} · ${count} ${count === 1 ? 'event' : 'events'}` : dayLabel);
      if (key === today) button.setAttribute('aria-current', 'date');
      button.classList.toggle('is-other-month', cursor.getMonth() !== selectedMonth);
      button.classList.toggle('has-events', count > 0);
      dayButtons.append(button);
      cursor.setDate(cursor.getDate() + 1);
    }
    weekdays.replaceChildren(weekdayLabels);
    days.replaceChildren(dayButtons);
    if (focusedDay) days.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });

    const dayEvents = byDate.get(selectedKey) || [];
    const eventRows = document.createDocumentFragment();
    for (const event of dayEvents) {
      const row = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'home-calendar-event';
      button.textContent = event.title || ui('无标题');
      if (event.note) {
        const note = document.createElement('span');
        note.className = 'home-calendar-event-note';
        note.textContent = event.note;
        button.append(note);
      }
      button.addEventListener('click', () => openEditor(event));
      row.append(button);
      eventRows.append(row);
    }
    events.replaceChildren(eventRows);
    empty.hidden = dayEvents.length > 0;
  }

  function showError(message) {
    error.textContent = ui(message);
    error.hidden = !message;
  }

  function openEditor(event) {
    editingId = event?.id ?? null;
    editorTitle.textContent = ui(event ? '编辑事件' : '添加事件');
    eventTitle.value = event?.title || '';
    eventDate.value = event?.date || dateKey(selected);
    eventNote.value = event?.note || '';
    deleteButton.hidden = editingId === null;
    showError('');
    editor.showModal();
  }

  function closeAfterChange() {
    editor.close();
    render();
    addButton.focus({ preventScroll: true });
  }

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) render();
  }).observe(calendar);
  for (const button of calendar.querySelectorAll('[data-month-step]')) {
    button.addEventListener('click', () => {
      selected.setDate(1);
      selected.setMonth(selected.getMonth() + Number(button.dataset.monthStep));
      render();
    });
  }
  document.getElementById('homeCalendarToday').addEventListener('click', () => {
    selected = new Date();
    render();
  });
  days.addEventListener('click', event => {
    const button = event.target.closest('[data-date]');
    if (!button) return;
    selected = new Date(`${button.dataset.date}T12:00:00`);
    render();
  });
  const daySteps = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
  days.addEventListener('keydown', event => {
    if (!Object.hasOwn(daySteps, event.key)) return;
    event.preventDefault();
    selected.setDate(selected.getDate() + daySteps[event.key]);
    render();
  });

  addButton.addEventListener('click', () => openEditor());
  editor.querySelector('[data-close]').addEventListener('click', () => editor.close());
  form.addEventListener('submit', event => {
    event.preventDefault();
    const data = { title: eventTitle.value.trim(), date: eventDate.value, note: eventNote.value.trim() };
    if (!data.title) {
      showError('请填写日期和内容');
      eventTitle.focus();
      return;
    }
    const existing = personalEvents().find(item => item.id === editingId);
    if (editingId !== null && !existing) {
      showError('This event is no longer available.');
      return;
    }
    let id = editingId;
    if (existing) {
      runtime.updateUserEvent(id, existing.companions === null ? { ...data, companions: [] } : data);
    } else {
      id = runtime.addUserEvent(data).id;
    }
    const saved = personalEvents().find(item => item.id === id);
    if (!saved || saved.title !== data.title || saved.date !== data.date || (saved.note || '') !== data.note) {
      showError('保存失败，浏览器空间不足');
      return;
    }
    selected = new Date(`${data.date}T12:00:00`);
    closeAfterChange();
  });
  deleteButton.addEventListener('click', () => {
    if (!personalEvents().some(item => item.id === editingId)) {
      showError('This event is no longer available.');
      return;
    }
    if (!window.confirm(`${ui('删除此事件')}?`)) return;
    runtime.removeUserEvent(editingId);
    if (personalEvents().some(item => item.id === editingId)) {
      showError('保存失败，浏览器空间不足');
      return;
    }
    closeAfterChange();
  });

  window.addEventListener('storage', event => {
    if (visible && (event.key === runtime.USER_EVENTS_KEY || event.key === null)) render();
  });
  window.addEventListener('omniverse:languagechange', () => { if (visible) render(); });
  document.addEventListener('visibilitychange', () => { if (visible && !document.hidden) render(); });
})();
