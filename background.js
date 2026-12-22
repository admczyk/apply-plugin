"use strict";

const STORE_KEY = "applications";

async function getAll() {
  const res = await browser.storage.local.get(STORE_KEY);
  return res[STORE_KEY] || [];
}

// Save a new application; if the same job was already saved, keep the
// existing record (and its status) and only fill in fields that were empty.
async function saveApplication(job) {
  const all = await getAll();
  const existing = all.find((a) => a.jobId && a.jobId === job.jobId);
  if (existing) {
    // Repair entries saved earlier with a bogus title such as "Jobs".
    if (/^(jobs?|job search)$/i.test(existing.role || "") && job.role) existing.role = job.role;
    for (const k of ["role", "company", "description"]) {
      if (!existing[k] && job[k]) existing[k] = job[k];
    }
    if ((!existing.workplace || !existing.workplace.length) && job.workplace && job.workplace.length) existing.workplace = job.workplace;
    if ((!existing.salary || existing.salary === "None") && job.salary) existing.salary = job.salary;
    for (const k of ["requiredStack", "optionalStack"]) {
      if ((!existing[k] || !existing[k].length) && job[k] && job[k].length) existing[k] = job[k];
    }
    await browser.storage.local.set({ [STORE_KEY]: all });
    return { saved: false, duplicate: true };
  }
  all.push({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    jobId: job.jobId || "",
    status: "applied",
    date: new Date().toISOString().slice(0, 10),
    role: job.role || "",
    company: job.company || "",
    workplace: job.workplace || [],
    salary: job.salary || "None",
    requiredStack: job.requiredStack || [],
    optionalStack: job.optionalStack || [],
    description: job.description || "",
    url: job.url || ""
  });
  await browser.storage.local.set({ [STORE_KEY]: all });
  return { saved: true };
}

// After saving, keep showing the "Saved" popup on the tab the user lands on, including
// new tabs opened by Apply and redirects to other sites, for a short time.
let pending = null; // { msg, tabs: Map<tabId, shownCount>, expires }

function trackToast(senderTabId, msg) {
  if (senderTabId == null || senderTabId < 0) return;
  pending = { msg, tabs: new Map([[senderTabId, 0]]), expires: Date.now() + 15000 };
}

browser.runtime.onMessage.addListener(async (msg, sender) => {
  if (msg && msg.type === "SAVE_APPLICATION") {
    const res = await saveApplication(msg.job);
    trackToast(sender.tab && sender.tab.id, res.saved ? "Saved" : "Already saved");
    return res;
  }
});

browser.tabs.onCreated.addListener((tab) => {
  if (pending && Date.now() < pending.expires && pending.tabs.has(tab.openerTabId)) pending.tabs.set(tab.id, 0);
});

browser.tabs.onUpdated.addListener(async (tabId, info, tab) => {
  if (info.status !== "complete" || !pending || Date.now() > pending.expires) return;
  const shown = pending.tabs.get(tabId);
  if (shown === undefined || shown >= 3) return;
  // The sender tab already showed the popup itself; only re-show after it reloads/redirects.
  if (!/^https?:/.test(tab.url || "")) return;
  pending.tabs.set(tabId, shown + 1);
  try {
    await browser.tabs.executeScript(tabId, { file: "toast.js" });
    await browser.tabs.executeScript(tabId, { code: `toast(${JSON.stringify(pending.msg)});` });
  } catch (e) {
    // Restricted pages (e.g. addons.mozilla.org, about:) can't be scripted.
  }
});

browser.browserAction.onClicked.addListener(() => {
  browser.tabs.create({ url: browser.runtime.getURL("dashboard.html") });
});

// Badge on the toolbar icon: number of saved applications.
async function updateBadge() {
  const n = (await getAll()).length;
  await browser.browserAction.setBadgeText({ text: n ? String(n) : "" });
  await browser.browserAction.setBadgeBackgroundColor({ color: "#0a66c2" });
  if (browser.browserAction.setBadgeTextColor) await browser.browserAction.setBadgeTextColor({ color: "#ffffff" });
}

browser.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes[STORE_KEY]) updateBadge();
});
browser.runtime.onStartup.addListener(updateBadge);
browser.runtime.onInstalled.addListener(updateBadge);
updateBadge();
