/* ═══════════════════════════════════════════
   STATE
═══════════════════════════════════════════ */
let tasks  = [];   // array of task objects
let theme  = 'light';
const COLS = ['todo', 'prog', 'done'];

/* ═══════════════════════════════════════════
   MILESTONE 5 — localStorage Persistence
═══════════════════════════════════════════ */
function saveState() {
  localStorage.setItem('tf_tasks', JSON.stringify(tasks));
  localStorage.setItem('tf_theme', theme);
}

function loadState() {
  const t  = localStorage.getItem('tf_tasks');
  const th = localStorage.getItem('tf_theme');
  if (t)  tasks = JSON.parse(t);
  if (th) { theme = th; applyTheme(theme, false); }
}

/* ═══════════════════════════════════════════
   MILESTONE 1 — Theme Engine
   Toggles data-theme on <html> and updates
   CSS variables instantly across the page.
═══════════════════════════════════════════ */
const themeToggle = document.getElementById('themeToggle');

function applyTheme(t, save = true) {
  theme = t;
  // DOM Concept: Manipulating document.documentElement.classList / setAttribute
  document.documentElement.setAttribute('data-theme', t);
  themeToggle.classList.toggle('active', t === 'dark');
  if (save) saveState();
}

themeToggle.addEventListener('click', () => {
  applyTheme(theme === 'light' ? 'dark' : 'light');
});

/* ═══════════════════════════════════════════
   MODAL HELPERS (Milestone 2)
═══════════════════════════════════════════ */
const overlay   = document.getElementById('modalOverlay');
const openBtn   = document.getElementById('openModal');
const closeBtn  = document.getElementById('closeModal');
const submitBtn = document.getElementById('submitTask');

function openModal() {
  overlay.classList.add('open');
  document.getElementById('taskTitle').focus();
}

function closeModal() {
  overlay.classList.remove('open');
  clearForm();
}

function clearForm() {
  ['taskTitle', 'taskDesc', 'taskDue'].forEach(id => {
    document.getElementById(id).value = '';
  });
  document.getElementById('taskPriority').value = 'medium';
  document.getElementById('taskCategory').value  = 'Dev';
}

openBtn.addEventListener('click', openModal);
closeBtn.addEventListener('click', closeModal);

// Close on backdrop click (preventDefault not needed here, stopPropagation used
// in card actions below to prevent card click from firing when deleting)
overlay.addEventListener('click', e => {
  if (e.target === overlay) closeModal();
});

// Close on Escape key — preventDefault stops page scroll
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeModal();
});

/* ═══════════════════════════════════════════
   MILESTONE 2 — Task Creation
   Uses document.createElement, dataset attrs,
   classList, and textContent/innerHTML safely.
═══════════════════════════════════════════ */
submitBtn.addEventListener('click', () => {
  const titleInput = document.getElementById('taskTitle');
  const title = titleInput.value.trim();
  if (!title) { titleInput.focus(); return; }

  const task = {
    id:       'task_' + Date.now(),
    title,
    desc:     document.getElementById('taskDesc').value.trim(),
    priority: document.getElementById('taskPriority').value,
    category: document.getElementById('taskCategory').value,
    due:      document.getElementById('taskDue').value,
    col:      'todo',
    done:     false,
  };

  tasks.push(task);
  renderCard(task);
  updateCounts();
  saveState();   // Milestone 5
  closeModal();
});

/* ─────────────────────────────────────────────
   RENDER CARD
   DOM: createElement, dataset, classList,
        innerHTML (with escHtml sanitization)
───────────────────────────────────────────── */
function renderCard(task) {
  // document.createElement — Milestone 2
  const card = document.createElement('div');
  card.className        = 'task-card';
  card.dataset.id       = task.id;       // data-id
  card.dataset.priority = task.priority; // data-priority
  card.dataset.category = task.category; // data-category
  card.dataset.col      = task.col;      // data-col

  const colOrder = { todo: 0, prog: 1, done: 2 };
  const nextCol  = COLS[colOrder[task.col] + 1] || null;
  const prevCol  = COLS[colOrder[task.col] - 1] || null;

  // innerHTML used safely — all user text is escaped via escHtml()
  card.innerHTML = `
    <div class="card-top">
      <input type="checkbox" class="card-check" data-action="check"
             ${task.done ? 'checked' : ''} />
      <div class="card-title" data-action="edit"
           contenteditable="false" spellcheck="false">${escHtml(task.title)}</div>
      <div class="card-actions">
        ${prevCol ? `<button class="btn-icon btn-move" data-action="move-prev" title="Move back">◀</button>` : ''}
        ${nextCol ? `<button class="btn-icon btn-move" data-action="move-next" title="Move forward">▶</button>` : ''}
        <button class="btn-icon btn-delete" data-action="delete" title="Delete">&#x2715;</button>
      </div>
    </div>
    ${task.desc ? `<div class="card-desc">${escHtml(task.desc)}</div>` : ''}
    <div class="card-meta">
      <span class="badge badge-${task.priority}">${task.priority}</span>
      <span class="badge badge-cat">${escHtml(task.category)}</span>
      ${task.due ? `<span class="card-date">${formatDate(task.due)}</span>` : ''}
    </div>
    ${task.col === 'prog'
      ? `<div class="card-progress"><div class="card-progress-fill" style="width:45%"></div></div>`
      : ''}
  `;

  // DOM: selecting by ID + appendChild
  document.getElementById('list-' + task.col).appendChild(card);
  updateEmptyStates();
}

/* ═══════════════════════════════════════════
   MILESTONE 3 — Event Delegation
   ONE listener on #boardWrapper handles ALL
   card interactions: delete, move, check,
   and click-to-edit.
   Uses: event.target, .closest(), .matches(),
         stopPropagation, preventDefault
═══════════════════════════════════════════ */
const boardWrapper = document.getElementById('boardWrapper');

// Single delegated click listener
boardWrapper.addEventListener('click', e => {
  // DOM traversal: .closest() walks up the tree to find the card
  const card = e.target.closest('.task-card');
  if (!card) return;

  // Read action from data-action attribute (event.target + .closest fallback)
  const action = e.target.dataset.action
              || e.target.closest('[data-action]')?.dataset.action;

  const taskId = card.dataset.id;
  const task   = tasks.find(t => t.id === taskId);
  if (!task) return;

  /* --- DELETE --- */
  if (action === 'delete') {
    e.stopPropagation(); // prevent any parent handler firing
    card.style.transition = 'opacity .2s, transform .2s';
    card.style.opacity    = '0';
    card.style.transform  = 'scale(.95)';
    setTimeout(() => {
      card.remove();
      tasks = tasks.filter(t => t.id !== taskId);
      updateCounts();
      updateEmptyStates();
      saveState();
    }, 200);
    return;
  }

  /* --- MOVE FORWARD --- */
  if (action === 'move-next') {
    e.stopPropagation();
    const nextCol = COLS[{ todo:0, prog:1, done:2 }[task.col] + 1];
    if (nextCol) moveTask(task, card, nextCol);
    return;
  }

  /* --- MOVE BACK --- */
  if (action === 'move-prev') {
    e.stopPropagation();
    const prevCol = COLS[{ todo:0, prog:1, done:2 }[task.col] - 1];
    if (prevCol) moveTask(task, card, prevCol);
    return;
  }

  /* --- CHECKBOX --- */
  if (action === 'check') {
    task.done = e.target.checked;
    saveState();
    return;
  }
});

/* --- DOUBLE-CLICK TO EDIT (Milestone 3) ---
   contenteditable toggled via JS; cursor placed
   at end of text with Range API              */
boardWrapper.addEventListener('dblclick', e => {
  const titleEl = e.target.closest('[data-action="edit"]');
  if (!titleEl) return;

  titleEl.contentEditable = 'true';
  titleEl.focus();

  // DOM: Range + Selection API to place cursor at end
  const range = document.createRange();
  range.selectNodeContents(titleEl);
  range.collapse(false);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
});

// Confirm edit on Enter key — preventDefault stops newline insertion
boardWrapper.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.dataset.action === 'edit') {
    e.preventDefault();
    e.target.contentEditable = 'false';
    const card = e.target.closest('.task-card');
    const task = tasks.find(t => t.id === card.dataset.id);
    if (task) { task.title = e.target.textContent.trim(); saveState(); }
  }
});

// Confirm edit on blur (click away) — useCapture: true to catch it
boardWrapper.addEventListener('blur', e => {
  if (e.target.dataset.action === 'edit') {
    e.target.contentEditable = 'false';
    const card = e.target.closest('.task-card');
    if (!card) return;
    const task = tasks.find(t => t.id === card.dataset.id);
    if (task) { task.title = e.target.textContent.trim(); saveState(); }
  }
}, true);

/* ─────────────────────────────────────────────
   MOVE TASK between columns
───────────────────────────────────────────── */
function moveTask(task, card, newCol) {
  task.col = newCol;
  saveState();
  card.remove();
  renderCard(task);
  updateCounts();
  updateEmptyStates();
  applyFilters(); // keep search state consistent after move
}

/* ═══════════════════════════════════════════
   MILESTONE 4 — Real-Time Search & Filter
   DOM: querySelectorAll, classList.toggle,
        .children traversal, input event
═══════════════════════════════════════════ */
document.getElementById('searchInput').addEventListener('input', applyFilters);
document.getElementById('categoryFilter').addEventListener('change', applyFilters);

function applyFilters() {
  const query = document.getElementById('searchInput').value.toLowerCase().trim();
  const cat   = document.getElementById('categoryFilter').value;

  // DOM: querySelectorAll returns a NodeList; forEach loops each card
  document.querySelectorAll('.task-card').forEach(card => {
    // DOM: .querySelector inside a parent element (child traversal)
    const titleEl = card.querySelector('.card-title');
    const title   = titleEl ? titleEl.textContent.toLowerCase() : '';
    const cardCat = card.dataset.category;

    const matchSearch = !query || title.includes(query);
    const matchCat    = !cat   || cardCat === cat;

    // classList.toggle with condition (Milestone 2 & 4)
    card.classList.toggle('hidden', !(matchSearch && matchCat));
  });

  updateEmptyStates();
}

/* ═══════════════════════════════════════════
   COUNTS & EMPTY STATES
   DOM: querySelectorAll, textContent, children
═══════════════════════════════════════════ */
function updateCounts() {
  COLS.forEach(col => {
    const count = document.querySelectorAll(`#list-${col} .task-card`).length;
    // DOM: getElementById + textContent
    document.getElementById('badge-' + col).textContent = count;
  });
  // Analytics pill in navbar
  document.getElementById('countTodo').textContent =
    document.querySelectorAll('#list-todo .task-card').length;
  document.getElementById('countProg').textContent =
    document.querySelectorAll('#list-prog .task-card').length;
  document.getElementById('countDone').textContent =
    document.querySelectorAll('#list-done .task-card').length;
}

function updateEmptyStates() {
  COLS.forEach(col => {
    const list     = document.getElementById('list-' + col);
    const hasCards = Array.from(list.querySelectorAll('.task-card'))
                       .some(c => !c.classList.contains('hidden'));
    const empty    = list.querySelector('.empty-state');

    if (!hasCards && !empty) {
      // createElement for empty state placeholder
      const el = document.createElement('div');
      el.className = 'empty-state';
      el.innerHTML = `
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none"
             stroke="currentColor" stroke-width="1.5">
          <rect x="3" y="3" width="18" height="18" rx="3"/>
          <path d="M9 12h6M9 8h6M9 16h3"/>
        </svg>
        <span>No tasks here yet</span>`;
      list.appendChild(el);
    } else if (hasCards && empty) {
      empty.remove();
    }
  });
}

/* ═══════════════════════════════════════════
   UTILITIES
═══════════════════════════════════════════ */

// Sanitize user text before injecting into innerHTML (XSS prevention)
function escHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDate(str) {
  if (!str) return '';
  const d = new Date(str + 'T00:00:00');
  return d.toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric'
  });
}

/* ═══════════════════════════════════════════
   MILESTONE 5 — DOMContentLoaded Init
   Reads localStorage, renders persisted tasks,
   and seeds sample data on first visit.
═══════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  loadState();

  // Render all persisted tasks from localStorage
  tasks.forEach(task => renderCard(task));
  updateCounts();
  updateEmptyStates();

  // Seed sample tasks on a fresh (empty) board
  if (tasks.length === 0) {
    const samples = [
      {
        id: 'task_s1', title: 'Design the landing page',
        desc: 'Create wireframes and final mockups.',
        priority: 'high', category: 'Design', col: 'todo', done: false, due: ''
      },
      {
        id: 'task_s2', title: 'Set up CI/CD pipeline',
        desc: 'GitHub Actions + Docker deploy.',
        priority: 'medium', category: 'Dev', col: 'prog', done: false, due: ''
      },
      {
        id: 'task_s3', title: 'Write API documentation',
        desc: 'Document all REST endpoints.',
        priority: 'low', category: 'Dev', col: 'todo', done: false, due: ''
      },
      {
        id: 'task_s4', title: 'User research interviews',
        desc: '5 participant sessions scheduled.',
        priority: 'high', category: 'Research', col: 'prog', done: false, due: ''
      },
      {
        id: 'task_s5', title: 'Q2 campaign strategy',
        desc: 'Finalize channels and KPIs.',
        priority: 'medium', category: 'Marketing', col: 'done', done: true, due: ''
      },
    ];
    tasks = samples;
    tasks.forEach(t => renderCard(t));
    updateCounts();
    updateEmptyStates();
    saveState();
  }
});