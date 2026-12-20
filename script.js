const CATEGORIES = ["Personal", "College", "Work", "Ideas", "Important"];
const STORAGE_KEY = "smart-notes-data";
const THEME_KEY = "smart-notes-theme";

const notesGrid = document.getElementById("notesGrid");
const noteDialog = document.getElementById("noteDialog");
const noteForm = document.getElementById("noteForm");
const searchInput = document.getElementById("searchInput");
const sortSelect = document.getElementById("sortSelect");
const toast = document.getElementById("toast");

let notes = loadNotes();
let activeFilter = "all";
let editingNoteId = null;
let toastTimer;

function loadNotes() {
  try {
    const savedNotes = localStorage.getItem(STORAGE_KEY);
    if (!savedNotes) return [];

    const parsedNotes = JSON.parse(savedNotes);
    if (!Array.isArray(parsedNotes)) throw new Error("Saved notes are not in the expected format.");

    return parsedNotes.filter((note) =>
      note &&
      typeof note.id === "string" &&
      typeof note.title === "string" &&
      typeof note.content === "string" &&
      CATEGORIES.includes(note.category) &&
      typeof note.createdAt === "string" &&
      typeof note.updatedAt === "string"
    ).map((note) => ({ ...note, pinned: Boolean(note.pinned) }));
  } catch (error) {
    console.error("Could not load saved notes:", error);
    showToast("Saved notes could not be read. You can still create notes in this session.");
    return [];
  }
}

function saveNotes() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    return true;
  } catch (error) {
    console.error("Could not save notes:", error);
    showToast("Could not save notes. Check your browser storage settings.");
    return false;
  }
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("visible"), 3500);
}

function formatDate(dateString) {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "Date unavailable";

  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  const datePart = sameDay
    ? "Today"
    : new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
  const timePart = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(date);
  return `${datePart} · ${timePart}`;
}

function getVisibleNotes() {
  const query = searchInput.value.trim().toLocaleLowerCase();
  let visibleNotes = notes.filter((note) => {
    const matchesFilter = activeFilter === "all" ||
      (activeFilter === "pinned" && note.pinned) ||
      note.category === activeFilter;
    const matchesSearch = !query ||
      note.title.toLocaleLowerCase().includes(query) ||
      note.content.toLocaleLowerCase().includes(query);
    return matchesFilter && matchesSearch;
  });

  const sortBy = sortSelect.value;
  visibleNotes.sort((first, second) => {
    if (first.pinned !== second.pinned) return first.pinned ? -1 : 1;
    if (sortBy === "title") return first.title.localeCompare(second.title);
    const firstDate = new Date(sortBy === "created" ? first.createdAt : first.updatedAt).getTime();
    const secondDate = new Date(sortBy === "created" ? second.createdAt : second.updatedAt).getTime();
    return secondDate - firstDate;
  });
  return visibleNotes;
}

function createIcon(path, extraPath = "") {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const shape = document.createElementNS("http://www.w3.org/2000/svg", "path");
  shape.setAttribute("d", path);
  svg.appendChild(shape);
  if (extraPath) {
    const extraShape = document.createElementNS("http://www.w3.org/2000/svg", "path");
    extraShape.setAttribute("d", extraPath);
    svg.appendChild(extraShape);
  }
  return svg;
}

function makeActionButton(label, className, iconPath, extraPath, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `card-action ${className}`;
  button.setAttribute("aria-label", label);
  button.title = label;
  button.appendChild(createIcon(iconPath, extraPath));
  button.addEventListener("click", onClick);
  return button;
}

function createNoteCard(note) {
  const card = document.createElement("article");
  card.className = "note-card";

  const top = document.createElement("div");
  top.className = "card-top";
  const badge = document.createElement("span");
  badge.className = `category-badge badge-${note.category.toLowerCase()}`;
  badge.textContent = note.category;
  top.appendChild(badge);

  const actions = document.createElement("div");
  actions.className = "card-actions";
  const pinButton = makeActionButton(
    note.pinned ? "Unpin note" : "Pin note",
    note.pinned ? "is-pinned" : "",
    "M8 4.5h8l-.8 5 2.8 2.5H6l2.8-2.5-.8-5ZM12 12v7.5",
    "",
    () => togglePin(note.id)
  );
  const editButton = makeActionButton(
    "Edit note",
    "",
    "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z",
    "",
    () => openEditor(note.id)
  );
  const deleteButton = makeActionButton(
    "Delete note",
    "delete-action",
    "M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6",
    "",
    () => deleteNote(note.id)
  );
  actions.append(pinButton, editButton, deleteButton);
  top.appendChild(actions);

  const title = document.createElement("h2");
  title.className = "note-title";
  title.textContent = note.title;
  const content = document.createElement("p");
  content.className = "note-content";
  content.textContent = note.content;

  const footer = document.createElement("div");
  footer.className = "card-footer";
  const date = document.createElement("span");
  date.className = "card-date";
  date.appendChild(createIcon("M7 3v3m10-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13H4V6a1 1 0 0 1 1-1Z"));
  const dateText = document.createElement("span");
  dateText.textContent = formatDate(note.updatedAt);
  date.appendChild(dateText);
  footer.appendChild(date);

  if (note.pinned) {
    const pinnedLabel = document.createElement("span");
    pinnedLabel.className = "pinned-label";
    pinnedLabel.textContent = "⌑ Pinned";
    footer.appendChild(pinnedLabel);
  }

  card.append(top, title, content, footer);
  return card;
}

function createEmptyState() {
  const container = document.createElement("div");
  container.className = "empty-state";
  const illustration = document.createElement("div");
  illustration.className = "empty-illustration";
  illustration.setAttribute("aria-hidden", "true");
  const hasSearch = searchInput.value.trim().length > 0;
  illustration.textContent = hasSearch ? "⌕" : "✎";

  const heading = document.createElement("h2");
  heading.textContent = hasSearch ? "No notes found" : "A fresh page, just for you.";
  const message = document.createElement("p");
  message.textContent = hasSearch
    ? "Try another search or choose a different category."
    : "Every great idea starts somewhere. Create your first note and keep it close.";
  container.append(illustration, heading, message);

  if (!hasSearch && activeFilter === "all") {
    const button = document.createElement("button");
    button.className = "new-note-button";
    button.type = "button";
    button.innerHTML = '<span class="plus-icon" aria-hidden="true">+</span> Create your first note';
    button.addEventListener("click", () => openEditor());
    container.appendChild(button);
  }
  return container;
}

function getFilterLabel(filter) {
  if (filter === "all") return "All notes";
  if (filter === "pinned") return "Pinned";
  return filter;
}

function renderNotes() {
  const visibleNotes = getVisibleNotes();
  notesGrid.replaceChildren();

  if (visibleNotes.length === 0) {
    notesGrid.appendChild(createEmptyState());
  } else {
    visibleNotes.forEach((note) => notesGrid.appendChild(createNoteCard(note)));
  }

  document.getElementById("allCount").textContent = notes.length;
  document.getElementById("pinnedCount").textContent = notes.filter((note) => note.pinned).length;
  document.querySelectorAll(".category-item").forEach((item) => {
    const count = notes.filter((note) => note.category === item.dataset.filter).length;
    item.querySelector(".nav-count").textContent = count;
  });

  const filterLabel = getFilterLabel(activeFilter);
  document.getElementById("pageTitle").innerHTML = `${filterLabel}<span class="title-period">.</span>`;
  document.getElementById("breadcrumbCurrent").textContent = filterLabel;
  document.getElementById("viewLabel").textContent = filterLabel;
  document.getElementById("summaryText").textContent = `${visibleNotes.length} ${visibleNotes.length === 1 ? "note" : "notes"}`;
  document.getElementById("pageSubtitle").textContent = searchInput.value.trim()
    ? `Showing results for “${searchInput.value.trim()}”.`
    : activeFilter === "all"
      ? "A little space for everything on your mind."
      : activeFilter === "pinned"
        ? "The notes you want to keep close."
        : `Everything you've saved in ${activeFilter}.`;

  document.querySelectorAll(".nav-item[data-filter]").forEach((item) => {
    const isActive = item.dataset.filter === activeFilter;
    item.classList.toggle("active", isActive);
    item.setAttribute("aria-current", isActive ? "page" : "false");
  });
}

function openEditor(noteId = null) {
  editingNoteId = noteId;
  noteForm.reset();
  const note = notes.find((item) => item.id === noteId);
  document.getElementById("dialogTitle").textContent = note ? "Edit note" : "Create a note";

  if (note) {
    document.getElementById("noteTitle").value = note.title;
    document.getElementById("noteContent").value = note.content;
    document.getElementById("noteCategory").value = note.category;
    document.getElementById("notePinned").checked = note.pinned;
  } else {
    document.getElementById("noteCategory").value = activeFilter !== "all" && activeFilter !== "pinned"
      ? activeFilter
      : "Personal";
  }

  noteDialog.showModal();
  document.getElementById("noteTitle").focus();
}

function togglePin(noteId) {
  const note = notes.find((item) => item.id === noteId);
  if (!note) return;
  note.pinned = !note.pinned;
  note.updatedAt = new Date().toISOString();
  const saved = saveNotes();
  renderNotes();
  if (saved) showToast(note.pinned ? "Note pinned." : "Note unpinned.");
}

function deleteNote(noteId) {
  const note = notes.find((item) => item.id === noteId);
  if (!note) return;
  if (!window.confirm(`Delete “${note.title}”? This cannot be undone.`)) return;
  notes = notes.filter((item) => item.id !== noteId);
  const saved = saveNotes();
  renderNotes();
  if (saved) showToast("Note deleted.");
}

noteForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!noteForm.reportValidity()) return;

  const now = new Date().toISOString();
  const existingNote = notes.find((note) => note.id === editingNoteId);
  const updatedNote = {
    id: existingNote ? existingNote.id : (window.crypto && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`),
    title: document.getElementById("noteTitle").value.trim(),
    content: document.getElementById("noteContent").value.trim(),
    category: document.getElementById("noteCategory").value,
    pinned: document.getElementById("notePinned").checked,
    createdAt: existingNote ? existingNote.createdAt : now,
    updatedAt: now
  };

  if (!updatedNote.title || !updatedNote.content) {
    showToast("Add a title and description before saving.");
    return;
  }

  if (existingNote) {
    notes = notes.map((note) => note.id === existingNote.id ? updatedNote : note);
  } else {
    notes.push(updatedNote);
  }
  const saved = saveNotes();
  noteDialog.close();
  renderNotes();
  if (saved) showToast(existingNote ? "Note updated." : "Note created.");
});

document.querySelectorAll(".nav-item[data-filter]").forEach((item) => {
  item.addEventListener("click", () => {
    activeFilter = item.dataset.filter;
    renderNotes();
    closeMobileMenu();
  });
});

document.getElementById("sidebarNewNote").addEventListener("click", () => openEditor());
document.getElementById("topbarNewNote").addEventListener("click", () => openEditor());
document.getElementById("closeDialog").addEventListener("click", () => noteDialog.close());
document.getElementById("cancelDialog").addEventListener("click", () => noteDialog.close());
searchInput.addEventListener("input", renderNotes);
sortSelect.addEventListener("change", renderNotes);

document.getElementById("themeToggle").addEventListener("click", () => {
  const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = nextTheme;
  document.getElementById("themeToggle").setAttribute("aria-label", `Switch to ${nextTheme === "dark" ? "light" : "dark"} mode`);
  try {
    localStorage.setItem(THEME_KEY, nextTheme);
  } catch (error) {
    console.error("Could not save theme preference:", error);
    showToast("Theme changed, but your preference could not be saved.");
  }
});

function closeMobileMenu() {
  document.getElementById("sidebar").classList.remove("mobile-open");
  document.getElementById("mobileOverlay").classList.remove("visible");
  document.getElementById("mobileMenuButton").setAttribute("aria-expanded", "false");
}

document.getElementById("mobileMenuButton").addEventListener("click", () => {
  const sidebar = document.getElementById("sidebar");
  const isOpen = sidebar.classList.toggle("mobile-open");
  document.getElementById("mobileOverlay").classList.toggle("visible", isOpen);
  document.getElementById("mobileMenuButton").setAttribute("aria-expanded", String(isOpen));
});
document.getElementById("mobileOverlay").addEventListener("click", closeMobileMenu);

document.addEventListener("keydown", (event) => {
  if (event.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) {
    event.preventDefault();
    searchInput.focus();
  }
  if (event.key.toLowerCase() === "n" && !event.ctrlKey && !event.metaKey &&
      !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName) &&
      !noteDialog.open) {
    event.preventDefault();
    openEditor();
  }
});

const today = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(new Date());
document.getElementById("todayLabel").textContent = today.toUpperCase();
try {
  const savedTheme = localStorage.getItem(THEME_KEY);
  if (savedTheme === "dark" || savedTheme === "light") {
    document.documentElement.dataset.theme = savedTheme;
    document.getElementById("themeToggle").setAttribute("aria-label", `Switch to ${savedTheme === "dark" ? "light" : "dark"} mode`);
  }
} catch (error) {
  console.error("Could not read theme preference:", error);
  showToast("Your saved theme preference could not be read.");
}

renderNotes();
