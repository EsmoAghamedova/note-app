// Prism highlighting and code block language support
marked.setOptions({
    highlight: function (code, lang) {
        if (Prism.languages[lang]) {
            return Prism.highlight(code, Prism.languages[lang], lang);
        }
        return code; // If language not found, show as is
    }
});

const STORAGE_KEY = "note_code_app_all";
let notes = {}; // id -> {id,title,body,tags,updated}
let current = null; // selected id
const now = () => new Date().toISOString();

function genId() {
    return "n" + Math.random().toString(36).substring(2, 9);
}

function saveAll() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
}
function loadAll() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
        try { notes = JSON.parse(raw); }
        catch (e) { notes = {}; }
    }
}

function mkList(filter = "") {
    const container = document.getElementById("noteList");
    container.innerHTML = "";
    const term = filter.trim().toLowerCase();
    const arr = Object.values(notes)
        .filter(n => {
            if (!term) return true;
            // match title or tags or body
            return (n.title || "").toLowerCase().includes(term) ||
                (n.body || "").toLowerCase().includes(term) ||
                (n.tags || []).some(t => t.toLowerCase().includes(term));
        })
        .sort((a, b) => b.updated.localeCompare(a.updated));
    if (arr.length === 0) {
        container.innerHTML = "<div style='opacity:.7; padding:12px; font-size:0.9em;'>მონაცემი არ არის ან ფილიატები ვერ მოიძებნა.</div>";
    }
    arr.forEach(n => {
        const div = document.createElement("div");
        div.className = "note-item" + (current === n.id ? " active" : "");
        div.dataset.id = n.id;
        div.innerHTML = `
      <div class="note-title">${n.title || "ფართო სათაური..."}</div>
      <div class="note-meta">
        <div>${new Date(n.updated).toLocaleString("ka-GE", { hour12: false })}</div>
        <div>${(n.tags || []).map(t => `<span class="pill">${t}</span>`).join(" ")}</div>
      </div>
    `;
        div.addEventListener("click", () => selectNote(n.id));
        container.appendChild(div);
    });
}

function selectNote(id) {
    current = id;
    const n = notes[id];
    if (!n) return;
    document.getElementById("noteTitle").value = n.title;
    document.getElementById("noteBody").value = n.body;
    document.getElementById("tagInput").value = (n.tags || []).join(", ");
    renderPreview();
    mkList(document.getElementById("searchInput").value);
    updateStatus("Loaded");
}

function createNote() {
    const id = genId();
    notes[id] = {
        id,
        title: "ახალი ნოუთი",
        body: "",
        tags: [],
        updated: now()
    };
    saveAll();
    selectNote(id);
    mkList(document.getElementById("searchInput").value);
}

function deleteCurrent() {
    if (!current) return;
    if (!confirm("ნამდვილად წაშლა ნოუთი?")) return;
    delete notes[current];
    current = null;
    saveAll();
    clearEditorFields();
    mkList(document.getElementById("searchInput").value);
    updateStatus("Deleted");
}

function duplicateCurrent() {
    if (!current) return;
    const orig = notes[current];
    const id = genId();
    notes[id] = {
        id,
        title: orig.title + " (კოპია)",
        body: orig.body,
        tags: [...(orig.tags || [])],
        updated: now()
    };
    saveAll();
    selectNote(id);
    mkList(document.getElementById("searchInput").value);
    updateStatus("Duplicated");
}

function clearEditorFields() {
    document.getElementById("noteTitle").value = "";
    document.getElementById("noteBody").value = "";
    document.getElementById("tagInput").value = "";
    document.getElementById("previewPane").innerHTML = "";
}

function updateStatus(msg) {
    const el = document.getElementById("status");
    el.textContent = msg;
    clearTimeout(window._stat);
    window._stat = setTimeout(() => el.textContent = "", 1000);
}

function autosaveCurrent() {
    if (!current) return;
    const t = document.getElementById("noteTitle").value.trim() || "Untitled";
    const b = document.getElementById("noteBody").value;
    const tagsRaw = document.getElementById("tagInput").value;
    const tags = tagsRaw.split(",").map(s => s.trim()).filter(x => x);
    notes[current].title = t;
    notes[current].body = b;
    notes[current].tags = tags;
    notes[current].updated = now();
    saveAll();
    mkList(document.getElementById("searchInput").value);
    updateStatus("Saved");
}

function renderPreview() {
    if (!current) return;
    const body = document.getElementById("noteBody").value;
    const html = marked.parse(body);
    const pane = document.getElementById("previewPane");
    pane.innerHTML = html;
    Prism.highlightAllUnder(pane);
    addCopyButtons();
    // ენის ლეიბლის დამატება
    pane.querySelectorAll("pre").forEach(pre => {
        // თუ უკვე აქვს, არ აკეთებს ისევ
        if (pre.querySelector(".code-lang-badge")) return;
        const code = pre.querySelector("code");
        if (!code) return;
        // კლასიდან გამოვიტანოთ ენა: language-javascript -> javascript
        const classes = Array.from(code.classList);
        const langClass = classes.find(c => c.startsWith("language-"));
        let label = "";
        if (langClass) {
            label = langClass.replace("language-", "");
        } else {
            label = "text";
        }
        const badge = document.createElement("div");
        badge.className = "code-lang-badge";
        badge.textContent = label;
        pre.appendChild(badge);
    });
}

function addCopyButtons() {
    document.querySelectorAll("#previewPane pre").forEach(pre => {
        if (pre.dataset.hasCopy) return;
        pre.dataset.hasCopy = "1";
        const btn = document.createElement("button");
        btn.textContent = "კოპირება";
        btn.style.position = "absolute";
        btn.style.top = "8px";
        btn.style.right = "8px";
        btn.style.padding = "4px 8px";
        btn.style.background = "rgba(255,255,255,0.1)";
        btn.style.border = "none";
        btn.style.borderRadius = "8px";
        btn.style.cursor = "pointer";
        btn.addEventListener("click", () => {
            const code = pre.querySelector("code");
            if (!code) return;
            navigator.clipboard.writeText(code.textContent);
            btn.textContent = "სრულდება✓";
            setTimeout(() => (btn.textContent = "კოპირება"), 1000);
        });
        pre.appendChild(btn);
    });
}

document.addEventListener("DOMContentLoaded", function () {
    // Init
    loadAll();
    mkList();
    if (Object.keys(notes).length === 0) {
        document.getElementById("emptyState").style.display = "flex";
    } else {
        // pick newest
        const newest = Object.values(notes).sort((a, b) => b.updated.localeCompare(a.updated))[0];
        selectNote(newest.id);
    }

    // Events
    document.getElementById("newNoteBtn").addEventListener("click", () => {
        document.getElementById("emptyState").style.display = "none";
        createNote();
    });
    document.getElementById("startNew").addEventListener("click", () => {
        document.getElementById("emptyState").style.display = "none";
        createNote();
    });
    document.getElementById("deleteNote").addEventListener("click", deleteCurrent);
    document.getElementById("duplicateNote").addEventListener("click", duplicateCurrent);

    // Input watchers with debounce
    let debounceTimer;
    ["noteTitle", "noteBody", "tagInput"].forEach(id => {
        document.getElementById(id).addEventListener("input", () => {
            if (debounceTimer) clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                autosaveCurrent();
                renderPreview();
            }, 300);
        });
    });

    document.getElementById("searchInput").addEventListener("input", e => {
        mkList(e.target.value);
    });

    // Export all notes JSON
    document.getElementById("exportAll").addEventListener("click", () => {
        const blob = new Blob([JSON.stringify(notes, null, 2)], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `notes_backup_${(new Date()).toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(a.href);
        updateStatus("Exported");
    });

    // Import
    document.getElementById("importAll").addEventListener("click", () => {
        document.getElementById("importFile").click();
    });
    document.getElementById("importFile").addEventListener("change", e => {
        const f = e.target.files[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = evt => {
            try {
                const imported = JSON.parse(evt.target.result);
                // merge with existing (override by id)
                notes = { ...notes, ...imported };
                saveAll();
                mkList(document.getElementById("searchInput").value);
                if (!current) {
                    const any = Object.values(notes)[0];
                    if (any) selectNote(any.id);
                }
                updateStatus("Imported");
            } catch (err) {
                alert("გაფიქსირდა შეცდომა იმპორტის დროს.");
            }
        };
        reader.readAsText(f);
    });

    // Toggle preview visibility
    let previewOn = true;
    document.getElementById("togglePreview").addEventListener("click", () => {
        previewOn = !previewOn;
        document.getElementById("previewPane").style.display = previewOn ? "block" : "none";
    });

    // Keyboard shortcut: Ctrl+S saves explicitly (prevents default)
    window.addEventListener("keydown", e => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
            e.preventDefault();
            autosaveCurrent();
            updateStatus("Saved (Ctrl+S)");
        }
    });

    // Insert code block button with language prompt
    document.getElementById("insertCodeBlock").addEventListener("click", () => {
        const lang = prompt("რა ენაა? (მაგ: javascript, python, html, css)");
        const ta = document.getElementById("noteBody");
        const selStart = ta.selectionStart;
        const selEnd = ta.selectionEnd;
        const selected = ta.value.slice(selStart, selEnd) || "// კოდი აქ";
        const codeBlock = "```" + (lang || "") + "\n" + selected + "\n```\n";
        ta.setRangeText(codeBlock, selStart, selEnd, "end");
        ta.focus();
        autosaveCurrent();
        renderPreview();
    });

    // Theme toggle
    const themeBtn = document.getElementById("themeToggle");
    const setTheme = theme => {
        document.body.classList.toggle("light", theme === "light");
        localStorage.setItem("theme", theme);
        themeBtn.textContent = theme === "light" ? "☀️" : "🌙";
    };
    // Load theme on startup
    const savedTheme = localStorage.getItem("theme") || "dark";
    setTheme(savedTheme);
    themeBtn.addEventListener("click", () => {
        const newTheme = document.body.classList.contains("light") ? "dark" : "light";
        setTheme(newTheme);
    });
});