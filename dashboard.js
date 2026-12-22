"use strict";

const STORE_KEY = "applications";
const BASE_STATUSES = ["applied", "contacted", "stage 1", "stage 2", "stage 3+", "rejected", "accepted"];
const CUSTOM_KEY = "customStatuses";
let customStatuses = [];

// Built-in + user-defined + any status still used by a saved application.
const statusList = () => [...new Set([...BASE_STATUSES, ...customStatuses, ...apps.map((a) => a.status).filter(Boolean)])];
const statusClass = (s) => "status-" + String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function fillSelect(sel, list, firstOption) {
  const prev = sel.value;
  sel.replaceChildren();
  if (firstOption) sel.append(el("option", { value: "", textContent: firstOption }));
  for (const s of list) sel.append(el("option", { value: s, textContent: s }));
  if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
}
let apps = [];
let sortKey = "date";
let sortDir = -1;
let editingId = null;
const expanded = new Set();
const selected = new Set();

const $ = (id) => document.getElementById(id);

async function load() {
  const res = await browser.storage.local.get([STORE_KEY, CUSTOM_KEY]);
  apps = res[STORE_KEY] || [];
  customStatuses = res[CUSTOM_KEY] || [];
  render();
}

function persist() {
  return browser.storage.local.set({ [STORE_KEY]: apps });
}

function el(tag, props = {}, ...children) {
  const e = document.createElement(tag);
  Object.assign(e, props);
  for (const c of children) e.append(c);
  return e;
}

// Workplace is a list; older records stored a single string.
const wp = (a) => (Array.isArray(a.workplace) ? a.workplace : a.workplace ? [a.workplace] : []);

function tags(list, cls) {
  const frag = document.createDocumentFragment();
  for (const t of list || []) frag.append(el("span", { className: "tag " + cls, textContent: t }));
  return frag;
}

const sortVal = (a) => (sortKey === "workplace" ? wp(a).join(", ") : String(a[sortKey] || ""));

function render() {
  fillSelect($("statusFilter"), statusList(), "All statuses");
  fillSelect($("bulkStatus"), statusList());
  const q = $("search").value.trim().toLowerCase();
  const sf = $("statusFilter").value;
  const wf = $("workplaceFilter").value;
  const visible = apps
    .filter((a) => !sf || a.status === sf)
    .filter((a) => !wf || wp(a).includes(wf))
    .filter((a) => {
      if (!q) return true;
      return [a.role, a.company, ...wp(a), a.salary, a.description, ...(a.requiredStack || []), ...(a.optionalStack || [])]
        .join(" ").toLowerCase().includes(q);
    })
    .sort((a, b) => (b.hot ? 1 : 0) - (a.hot ? 1 : 0) || sortVal(a).localeCompare(sortVal(b)) * sortDir);

  const counts = statusList().map((s) => `${s}: ${apps.filter((a) => a.status === s).length}`);
  $("summary").replaceChildren(
    el("span", { className: "chip", textContent: `Total: ${apps.length}` }),
    ...counts.map((c) => el("span", { className: "chip", textContent: c }))
  );

  $("empty").hidden = apps.length > 0;
  for (const id of [...selected]) if (!apps.some((a) => a.id === id)) selected.delete(id);
  const rows = visible.map((a) => {
    const sel = el("select", { className: statusClass(a.status) });
    for (const s of statusList()) sel.append(el("option", { value: s, textContent: s, selected: s === a.status }));
    sel.addEventListener("change", async () => {
      a.status = sel.value;
      sel.className = statusClass(a.status);
      await persist();
      render();
    });

    const del = el("button", { className: "danger", textContent: "Delete" });
    del.addEventListener("click", async () => {
      if (!confirm(`Delete "${a.role}" at ${a.company}?`)) return;
      apps = apps.filter((x) => x.id !== a.id);
      await persist();
      render();
    });

    const role = el("td", { className: "role", textContent: (a.hot ? "🔥 " : "") + (a.role || "(unknown role)") });
    role.addEventListener("click", () => openDetail(a));

    const open = expanded.has(a.id);
    const descBtn = el("button", { className: "secondary", textContent: open ? "Hide" : "Show" });
    descBtn.addEventListener("click", () => {
      if (expanded.has(a.id)) expanded.delete(a.id); else expanded.add(a.id);
      render();
    });

    const cb = el("input", { type: "checkbox", checked: selected.has(a.id) });
    cb.addEventListener("change", () => {
      if (cb.checked) selected.add(a.id); else selected.delete(a.id);
      render();
    });

    const tr = el("tr", { className: [selected.has(a.id) ? "selected" : "", a.hot ? "hot" : ""].join(" ").trim(), title: "Right-click to mark as hot" });
    // Right-click toggles the "hot" mark; hot rows are pinned to the top.
    tr.addEventListener("contextmenu", async (e) => {
      if (e.target.closest("select, input, button, a")) return;
      e.preventDefault();
      a.hot = !a.hot;
      await persist();
      render();
    });
    tr.append(
      el("td", { className: "check" }, cb),
      el("td", {}, sel),
      el("td", { textContent: a.date }),
      role,
      el("td", { textContent: a.company }),
      el("td", {}, wp(a).length ? tags(wp(a), "wp") : "—"),
      el("td", { textContent: a.salary || "None" }),
      el("td", {}, tags(a.requiredStack, "req")),
      el("td", {}, tags(a.optionalStack, "opt")),
      el("td", {}, descBtn),
      el("td", {}, del)
    );
    if (!open) return [tr];
    const dtr = el("tr", { className: "desc-row" });
    dtr.append(el("td", { colSpan: 11 }, el("div", { className: "desc", textContent: a.description || "(no description saved)" })));
    return [tr, dtr];
  });
  $("rows").replaceChildren(...rows.flat());

  const n = selected.size;
  $("bulkBar").hidden = n === 0;
  $("bulkCount").textContent = `${n} selected`;
  const shownIds = visible.map((a) => a.id);
  const allShown = shownIds.length > 0 && shownIds.every((id) => selected.has(id));
  $("selectAll").checked = allShown;
  $("selectAll").indeterminate = !allShown && shownIds.some((id) => selected.has(id));
  $("selectAll").onchange = (e) => {
    for (const id of shownIds) e.target.checked ? selected.add(id) : selected.delete(id);
    render();
  };
}

$("bulkApply").addEventListener("click", async () => {
  const st = $("bulkStatus").value;
  for (const a of apps) if (selected.has(a.id)) a.status = st;
  await persist();
  render();
});

$("bulkDelete").addEventListener("click", async () => {
  const n = selected.size;
  if (!n || !confirm(`Delete ${n} selected application${n > 1 ? "s" : ""}? This cannot be undone.`)) return;
  apps = apps.filter((a) => !selected.has(a.id));
  selected.clear();
  await persist();
  render();
});

$("bulkClear").addEventListener("click", () => { selected.clear(); render(); });
$("workplaceFilter").addEventListener("change", render);

// ---------- Status management ----------
function renderStatusDialog() {
  const items = BASE_STATUSES.map((s) => el("li", { textContent: s + " (built-in)" }));
  for (const s of customStatuses) {
    const used = apps.filter((a) => a.status === s).length;
    const del = el("button", { type: "button", className: "danger", textContent: "Delete" });
    del.addEventListener("click", async () => {
      if (used) { alert(`"${s}" is used by ${used} application(s). Change their status first.`); return; }
      customStatuses = customStatuses.filter((x) => x !== s);
      await browser.storage.local.set({ [CUSTOM_KEY]: customStatuses });
      renderStatusDialog();
      render();
    });
    items.push(el("li", {}, s + " ", del));
  }
  $("statusList").replaceChildren(...items);
}

$("manageStatuses").addEventListener("click", () => { renderStatusDialog(); $("statusDialog").showModal(); });

async function addStatus() {
  const name = $("newStatus").value.trim().replace(/\s+/g, " ");
  if (!name) return;
  if (statusList().some((s) => s.toLowerCase() === name.toLowerCase())) { alert("That status already exists."); return; }
  customStatuses.push(name);
  await browser.storage.local.set({ [CUSTOM_KEY]: customStatuses });
  $("newStatus").value = "";
  renderStatusDialog();
  render();
}
$("addStatus").addEventListener("click", addStatus);
$("newStatus").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); addStatus(); } });

function splitList(s) {
  return s.split(",").map((x) => x.trim()).filter(Boolean);
}

function openDetail(a) {
  editingId = a.id;
  $("dTitle").textContent = `${a.role} — ${a.company}`;
  $("dRole").value = a.role;
  $("dCompany").value = a.company;
  $("dDate").value = a.date;
  $("dWorkplace").value = wp(a).join(", ");
  $("dSalary").value = a.salary || "None";
  $("dReq").value = (a.requiredStack || []).join(", ");
  $("dOpt").value = (a.optionalStack || []).join(", ");
  $("dDesc").value = a.description;
  $("dLink").href = a.url || "#";
  $("dLink").hidden = !a.url;
  $("detail").showModal();
}

$("detail").addEventListener("close", async () => {
  if ($("detail").returnValue !== "save") return;
  const a = apps.find((x) => x.id === editingId);
  if (!a) return;
  a.role = $("dRole").value.trim();
  a.company = $("dCompany").value.trim();
  a.date = $("dDate").value || a.date;
  a.workplace = splitList($("dWorkplace").value);
  a.salary = $("dSalary").value.trim() || "None";
  a.requiredStack = splitList($("dReq").value);
  a.optionalStack = splitList($("dOpt").value);
  a.description = $("dDesc").value;
  await persist();
  render();
});

// ---------- CSV export ----------
function csvCell(v) {
  let s = Array.isArray(v) ? v.join("; ") : String(v ?? "");
  // Neutralise spreadsheet formula injection.
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}

function exportCsv() {
  const header = ["Status", "Date of application", "Role", "Company", "Workplace", "Salary", "Required tech stack", "Optional tech stack", "Job description", "URL"];
  const lines = [header.map(csvCell).join(",")];
  for (const a of [...apps].sort((x, y) => y.date.localeCompare(x.date))) {
    lines.push([a.status, a.date, a.role, a.company, wp(a), a.salary, a.requiredStack, a.optionalStack, a.description, a.url].map(csvCell).join(","));
  }
  // BOM so Excel reads UTF-8 correctly.
  const blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = el("a", { href: url, download: `applications-${new Date().toISOString().slice(0, 10)}.csv` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

$("exportCsv").addEventListener("click", exportCsv);
$("search").addEventListener("input", render);
$("statusFilter").addEventListener("change", render);
document.querySelectorAll("th[data-sort]").forEach((th) =>
  th.addEventListener("click", () => {
    const k = th.dataset.sort;
    sortDir = k === sortKey ? -sortDir : 1;
    sortKey = k;
    render();
  })
);
browser.storage.onChanged.addListener((_c, area) => { if (area === "local") load(); });

load();

// ---------- Theme switch ----------
function syncThemeSwitch() {
  const dark = document.documentElement.dataset.theme === "dark";
  $("themeToggle").setAttribute("aria-checked", String(dark));
  $("themeToggle").firstElementChild.textContent = dark ? "🌙" : "☀️";
}
$("themeToggle").addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  localStorage.setItem("theme", next);
  syncThemeSwitch();
});
syncThemeSwitch();
