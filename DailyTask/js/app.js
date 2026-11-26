const STORAGE_KEY = 'DailyTask.v1';
const priorityRank = { high: 0, medium: 1, low: 2 };
const priorityLabel = { high: 'High', medium: 'Medium', low: 'Low' };
const statusLabel = { todo: 'To do', active: 'In progress', done: 'Completed' };
const elements = {
  form: document.querySelector('#task-form'), title: document.querySelector('#task-title'), priority: document.querySelector('#task-priority'),
  list: document.querySelector('#task-list'), empty: document.querySelector('#empty-state'), emptyTitle: document.querySelector('#empty-title'), emptyMessage: document.querySelector('#empty-message'),
  todo: document.querySelector('#todo-count'), active: document.querySelector('#active-count'), done: document.querySelector('#done-count'), progress: document.querySelector('#progress-label'), bar: document.querySelector('#progress-bar'),
  visible: document.querySelector('#visible-count'), allFilterCount: document.querySelector('#all-filter-count'), clear: document.querySelector('#clear-completed'), footer: document.querySelector('#footer-copy'), toast: document.querySelector('#toast'), sort: document.querySelector('#sort-select')
};
let tasks = loadTasks();
let currentFilter = 'all';
let toastTimer;

function loadTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(saved) ? saved.filter(task => task && typeof task.id === 'string' && typeof task.title === 'string' && ['todo', 'active', 'done'].includes(task.status) && ['high', 'medium', 'low'].includes(task.priority)) : [];
  } catch {
    return [];
  }
}

function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch {
    showToast('Could not save changes in this browser.');
  }
}

function escapeHTML(value) {
  return value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

function getVisibleTasks() {
  const visible = currentFilter === 'all' ? [...tasks] : tasks.filter(task => task.status === currentFilter);
  switch (elements.sort.value) {
    case 'newest': return visible.sort((a, b) => b.createdAt - a.createdAt);
    case 'oldest': return visible.sort((a, b) => a.createdAt - b.createdAt);
    default: return visible.sort((a, b) => (a.status === 'done') - (b.status === 'done') || priorityRank[a.priority] - priorityRank[b.priority] || b.createdAt - a.createdAt);
  }
}

function render() {
  const counts = { todo: 0, active: 0, done: 0 };
  tasks.forEach(task => counts[task.status]++);
  const total = tasks.length;
  const percent = total ? Math.round(counts.done / total * 100) : 0;
  elements.todo.textContent = counts.todo;
  elements.active.textContent = counts.active;
  elements.done.textContent = counts.done;
  elements.progress.textContent = `${percent}% of your list`;
  elements.bar.style.width = `${percent}%`;
  elements.visible.textContent = currentFilter === 'all' ? total : counts[currentFilter];
  elements.allFilterCount.textContent = total;
  elements.clear.hidden = counts.done === 0;
  elements.footer.textContent = total === 0 ? 'A clear list makes space for good work.' : `${total} ${total === 1 ? 'task' : 'tasks'} · ${percent}% complete`;
  document.querySelectorAll('.filter').forEach(button => {
    const isActive = button.dataset.filter === currentFilter;
    button.classList.toggle('active', isActive);
    button.setAttribute('aria-pressed', String(isActive));
  });

  const visibleTasks = getVisibleTasks();
  elements.list.replaceChildren();
  elements.empty.hidden = visibleTasks.length > 0;
  elements.list.hidden = visibleTasks.length === 0;
  if (visibleTasks.length === 0) {
    const filtered = total > 0 && currentFilter !== 'all';
    elements.emptyTitle.textContent = filtered ? `No ${statusLabel[currentFilter].toLowerCase()} tasks.` : 'A fresh start.';
    elements.emptyMessage.textContent = filtered ? 'Try another filter or update a task status.' : 'Add your first task and give your day a little direction.';
    document.querySelector('#empty-add').hidden = filtered;
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const task of visibleTasks) {
    const row = document.createElement('article');
    row.className = `task-row${task.status === 'done' ? ' is-done' : ''}`;
    row.dataset.id = task.id;
    row.innerHTML = `<button class="check-button" type="button" data-action="toggle" aria-label="${task.status === 'done' ? 'Reopen' : 'Complete'} ${escapeHTML(task.title)}" title="${task.status === 'done' ? 'Reopen task' : 'Mark complete'}">${task.status === 'done' ? '✓' : ''}</button><p class="task-title">${escapeHTML(task.title)}</p><div class="task-meta"><span class="priority ${task.priority}">${priorityLabel[task.priority]}</span><label class="sr-only" for="status-${task.id}">Status for ${escapeHTML(task.title)}</label><select id="status-${task.id}" class="status-select" data-action="status" aria-label="Status for ${escapeHTML(task.title)}">${Object.entries(statusLabel).map(([value, label]) => `<option value="${value}" ${task.status === value ? 'selected' : ''}>${label}</option>`).join('')}</select></div><button class="delete-button" type="button" data-action="delete" aria-label="Delete ${escapeHTML(task.title)}" title="Delete task">×</button>`;
    fragment.append(row);
  }
  elements.list.append(fragment);
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => elements.toast.classList.remove('show'), 2200);
}

function openForm() {
  elements.form.hidden = false;
  elements.title.focus();
}
function closeForm() {
  elements.form.reset();
  elements.form.hidden = true;
}

function updateTask(id, changes) {
  tasks = tasks.map(task => task.id === id ? { ...task, ...changes } : task);
  saveTasks();
  render();
}

document.querySelector('#add-toggle').addEventListener('click', openForm);
document.querySelector('#empty-add').addEventListener('click', openForm);
document.querySelector('#cancel-add').addEventListener('click', closeForm);
elements.form.addEventListener('submit', event => {
  event.preventDefault();
  const title = elements.title.value.trim();
  if (!title) return elements.title.focus();
  tasks.unshift({ id: crypto.randomUUID(), title, priority: elements.priority.value, status: 'todo', createdAt: Date.now() });
  saveTasks();
  closeForm();
  currentFilter = 'all';
  render();
  showToast('Task added to your list.');
});
document.querySelector('#filters').addEventListener('click', event => {
  const button = event.target.closest('[data-filter]');
  if (!button) return;
  currentFilter = button.dataset.filter;
  render();
});
elements.sort.addEventListener('change', render);
elements.list.addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const row = button.closest('.task-row');
  const task = tasks.find(item => item.id === row.dataset.id);
  if (!task) return;
  if (button.dataset.action === 'toggle') updateTask(task.id, { status: task.status === 'done' ? 'todo' : 'done' });
  if (button.dataset.action === 'delete') {
    tasks = tasks.filter(item => item.id !== task.id);
    saveTasks(); render(); showToast('Task removed.');
  }
});
elements.list.addEventListener('change', event => {
  if (event.target.dataset.action !== 'status') return;
  const row = event.target.closest('.task-row');
  updateTask(row.dataset.id, { status: event.target.value });
});
elements.clear.addEventListener('click', () => {
  const completed = tasks.filter(task => task.status === 'done').length;
  tasks = tasks.filter(task => task.status !== 'done');
  saveTasks(); render(); showToast(`${completed} completed ${completed === 1 ? 'task' : 'tasks'} cleared.`);
});
document.querySelector('#cancel-add').addEventListener('keydown', event => { if (event.key === 'Escape') closeForm(); });
document.addEventListener('keydown', event => { if (event.key === 'Escape' && !elements.form.hidden) closeForm(); });
const today = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date());
document.querySelector('#today-label').textContent = today;
render();
