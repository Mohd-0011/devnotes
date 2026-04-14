// ─────────────────────────────────────────────────
//  DevNotes — app.js
//  Vanilla JS, localStorage persistence
// ─────────────────────────────────────────────────

const STORAGE_KEY = 'devnotes_v1';

// ── State ────────────────────────────────────────
let notes = [];           // array of { id, title, content, updatedAt }
let activeId = null;      // id of the currently open note
let saveTimer = null;     // debounce timer for auto-save

// ── DOM refs ─────────────────────────────────────
const noteList        = document.getElementById('noteList');
const noteCount       = document.getElementById('noteCount');
const searchInput     = document.getElementById('searchInput');
const emptyState      = document.getElementById('emptyState');
const editorArea      = document.getElementById('editorArea');
const editor          = document.getElementById('editor');
const preview         = document.getElementById('preview');
const currentTitle    = document.getElementById('currentNoteTitle');
const saveStatus      = document.getElementById('saveStatus');
const btnNew          = document.getElementById('btnNew');
const btnDelete       = document.getElementById('btnDelete');
const btnCreateFirst  = document.getElementById('btnCreateFirst');

// ─────────────────────────────────────────────────
//  Storage helpers
// ─────────────────────────────────────────────────

function getNotes() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function persistNotes() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
}

// ─────────────────────────────────────────────────
//  Title extraction
//  Uses the first # heading, or the first non-empty line,
//  or falls back to "Untitled".
// ─────────────────────────────────────────────────

function deriveTitleFromContent(content) {
  if (!content || !content.trim()) return 'Untitled';

  const lines = content.split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    // Strip leading # characters (headings)
    const headingMatch = trimmed.match(/^#{1,6}\s+(.+)/);
    if (headingMatch) return headingMatch[1].trim();

    // Plain first line — truncate to 60 chars
    return trimmed.slice(0, 60) + (trimmed.length > 60 ? '…' : '');
  }

  return 'Untitled';
}

// ─────────────────────────────────────────────────
//  Note CRUD
// ─────────────────────────────────────────────────

function createNote() {
  const note = {
    id:        crypto.randomUUID(),
    title:     'Untitled',
    content:   '',
    updatedAt: new Date().toISOString(),
  };
  notes.unshift(note);
  persistNotes();
  return note;
}

function saveNote(id, content) {
  const note = notes.find(n => n.id === id);
  if (!note) return;
  note.content   = content;
  note.title     = deriveTitleFromContent(content);
  note.updatedAt = new Date().toISOString();
  persistNotes();
}

function deleteNote(id) {
  notes = notes.filter(n => n.id !== id);
  persistNotes();
}

// ─────────────────────────────────────────────────
//  Rendering
// ─────────────────────────────────────────────────

function formatDate(isoString) {
  const d = new Date(isoString);
  const now = new Date();
  const diffMs = now - d;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1)    return 'just now';
  if (diffMins < 60)   return `${diffMins}m ago`;
  if (diffHours < 24)  return `${diffHours}h ago`;
  if (diffDays < 7)    return `${diffDays}d ago`;

  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function renderNoteList() {
  const query = searchInput.value.trim().toLowerCase();

  const filtered = query
    ? notes.filter(n =>
        n.title.toLowerCase().includes(query) ||
        n.content.toLowerCase().includes(query)
      )
    : notes;

  noteList.innerHTML = '';

  if (filtered.length === 0) {
    const li = document.createElement('li');
    li.className = 'note-list-empty';
    li.textContent = query ? 'No notes match your search.' : 'No notes yet. Create one!';
    noteList.appendChild(li);
  } else {
    filtered.forEach(note => {
      const li = document.createElement('li');
      li.className = 'note-item' + (note.id === activeId ? ' active' : '');
      li.dataset.id = note.id;
      li.innerHTML = `
        <div class="note-item-info">
          <div class="note-item-title">${escapeHtml(note.title)}</div>
          <div class="note-item-date">${formatDate(note.updatedAt)}</div>
        </div>
        <button class="note-item-delete" data-id="${note.id}" title="Delete note">✕</button>
      `;
      noteList.appendChild(li);
    });
  }

  // Update count
  const total = notes.length;
  noteCount.textContent = total === 0 ? '' : `${total} note${total !== 1 ? 's' : ''}`;
}

function renderPreview(content) {
  // marked.parse is synchronous
  preview.innerHTML = marked.parse(content || '');
}

function showEditor(note) {
  emptyState.style.display = 'none';
  editorArea.classList.remove('hidden');

  editor.value         = note.content;
  currentTitle.textContent = note.title;
  renderPreview(note.content);
  editor.focus();
}

function showEmptyState() {
  editorArea.classList.add('hidden');
  emptyState.style.display = '';
}

function openNote(id) {
  const note = notes.find(n => n.id === id);
  if (!note) return;
  activeId = id;
  showEditor(note);
  renderNoteList();
}

// ─────────────────────────────────────────────────
//  Auto-save (debounced)
// ─────────────────────────────────────────────────

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    if (!activeId) return;
    saveNote(activeId, editor.value);

    // Update title display in toolbar
    const note = notes.find(n => n.id === activeId);
    if (note) currentTitle.textContent = note.title;

    // Re-render sidebar list (title may have changed)
    renderNoteList();

    // Flash save indicator
    flashSaved();
  }, 500);
}

function flashSaved() {
  saveStatus.textContent = '✓ saved';
  saveStatus.classList.add('visible');
  clearTimeout(saveStatus._hideTimer);
  saveStatus._hideTimer = setTimeout(() => {
    saveStatus.classList.remove('visible');
  }, 1500);
}

// ─────────────────────────────────────────────────
//  Event listeners
// ─────────────────────────────────────────────────

// Editor typing → live preview + debounced save
editor.addEventListener('input', () => {
  renderPreview(editor.value);
  scheduleSave();
});

// New note button
function handleNewNote() {
  const note = createNote();
  openNote(note.id);
}
btnNew.addEventListener('click', handleNewNote);
btnCreateFirst.addEventListener('click', handleNewNote);

// Delete button (toolbar)
btnDelete.addEventListener('click', () => {
  if (!activeId) return;
  const note = notes.find(n => n.id === activeId);
  const title = note ? note.title : 'this note';
  if (!confirm(`Delete "${title}"? This cannot be undone.`)) return;

  deleteNote(activeId);
  activeId = null;

  // Open the next available note, or show empty state
  if (notes.length > 0) {
    openNote(notes[0].id);
  } else {
    showEmptyState();
    renderNoteList();
  }
});

// Click a note in sidebar (or its delete button)
noteList.addEventListener('click', e => {
  // Delete button inside a list item
  const delBtn = e.target.closest('.note-item-delete');
  if (delBtn) {
    e.stopPropagation();
    const id = delBtn.dataset.id;
    const note = notes.find(n => n.id === id);
    const title = note ? note.title : 'this note';
    if (!confirm(`Delete "${title}"? This cannot be undone.`)) return;

    deleteNote(id);

    if (activeId === id) {
      activeId = null;
      if (notes.length > 0) {
        openNote(notes[0].id);
      } else {
        showEmptyState();
        renderNoteList();
      }
    } else {
      renderNoteList();
    }
    return;
  }

  // Click on the note item itself
  const item = e.target.closest('.note-item');
  if (item) {
    openNote(item.dataset.id);
  }
});

// Search / filter
searchInput.addEventListener('input', () => {
  renderNoteList();
});

// Keyboard shortcut: Ctrl+N / Cmd+N = new note
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
    e.preventDefault();
    handleNewNote();
  }
});

// ─────────────────────────────────────────────────
//  Utility
// ─────────────────────────────────────────────────

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ─────────────────────────────────────────────────
//  Boot
// ─────────────────────────────────────────────────

function init() {
  // Configure marked
  marked.setOptions({
    breaks: true,   // single newlines become <br>
    gfm:    true,   // GitHub-flavored markdown
  });

  // Load persisted notes
  notes = getNotes();

  renderNoteList();

  // Open most recently updated note, if any
  if (notes.length > 0) {
    openNote(notes[0].id);
  } else {
    showEmptyState();
  }
}

init();
