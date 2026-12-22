"use strict";

// ---------- Tech stack detection ----------
// Canonical name -> regex. Extend freely.
const TECH = {
  "JavaScript": /\bjavascript\b|\bES6\b/i,
  "TypeScript": /\btypescript\b/i,
  "Python": /\bpython\b/i,
  "Java": /\bjava\b(?!\s*script)/i,
  "Kotlin": /\bkotlin\b/i,
  "Scala": /\bscala\b/i,
  "C#": /c#|\.net\b|\bdotnet\b/i,
  "C++": /c\+\+/i,
  "C": /\bC\b(?![+#.\w])(?=[,;/)\s]*(?:and|or|programming|language|,|\/|\)))/,
  "Go": /\bgolang\b|\bgo\s+(?:lang|programming)\b/i,
  "Rust": /\brust\b/i,
  "PHP": /\bphp\b/i,
  "Ruby": /\bruby\b/i,
  "Swift": /\bswift\b/i,
  "SQL": /\bsql\b/i,
  "React": /\breact(?:\.?js)?\b/i,
  "Angular": /\bangular(?:js)?\b/i,
  "Vue": /\bvue(?:\.?js)?\b/i,
  "Svelte": /\bsvelte\b/i,
  "Next.js": /\bnext\.?js\b/i,
  "Node.js": /\bnode(?:\.?js)?\b/i,
  "Express": /\bexpress(?:\.?js)?\b/i,
  "NestJS": /\bnest\.?js\b/i,
  "Django": /\bdjango\b/i,
  "Flask": /\bflask\b/i,
  "FastAPI": /\bfastapi\b/i,
  "Spring": /\bspring(?:\s*boot)?\b/i,
  "Rails": /\brails\b/i,
  "Laravel": /\blaravel\b/i,
  "HTML": /\bhtml5?\b/i,
  "CSS": /\bcss3?\b|\bsass\b|\bscss\b|\btailwind\b/i,
  "GraphQL": /\bgraphql\b/i,
  "REST": /\brest(?:ful)?\b/i,
  "gRPC": /\bgrpc\b/i,
  "PostgreSQL": /\bpostgres(?:ql)?\b/i,
  "MySQL": /\bmysql\b/i,
  "MongoDB": /\bmongo(?:db)?\b/i,
  "Redis": /\bredis\b/i,
  "Elasticsearch": /\belastic(?:search)?\b/i,
  "Kafka": /\bkafka\b/i,
  "RabbitMQ": /\brabbitmq\b/i,
  "AWS": /\baws\b|\bamazon web services\b/i,
  "Azure": /\bazure\b/i,
  "GCP": /\bgcp\b|\bgoogle cloud\b/i,
  "Docker": /\bdocker\b/i,
  "Kubernetes": /\bkubernetes\b|\bk8s\b/i,
  "Terraform": /\bterraform\b/i,
  "Ansible": /\bansible\b/i,
  "CI/CD": /\bci\s*\/\s*cd\b|\bjenkins\b|\bgithub actions\b|\bgitlab ci\b/i,
  "Git": /\bgit\b/i,
  "Linux": /\blinux\b/i,
  "TensorFlow": /\btensorflow\b/i,
  "PyTorch": /\bpytorch\b/i,
  "Pandas": /\bpandas\b/i,
  "Spark": /\bapache spark\b|\bpyspark\b|\bspark\b/i,
  "Airflow": /\bairflow\b/i,
  "Machine Learning": /\bmachine learning\b|\bML\b/,
  "Microservices": /\bmicroservices?\b/i,
  "Agile/Scrum": /\bagile\b|\bscrum\b/i,
  "Jest": /\bjest\b/i,
  "Cypress": /\bcypress\b/i,
  "Selenium": /\bselenium\b/i,
  "Android": /\bandroid\b/i,
  "iOS": /\bios\b/i,
  "React Native": /\breact native\b/i,
  "Flutter": /\bflutter\b/i
};

const OPTIONAL_HEADING = /(nice[\s-]*to[\s-]*have|preferred|bonus|optional|good to have|is a plus|are a plus|would be a plus|advantage|desirable|additional(?:ly)? (?:skills|qualifications)|pluses|beneficial)/i;
const REQUIRED_HEADING = /(requirements?|required|must[\s-]*have|qualifications?|what you(?:'|’)?ll need|what we(?:'|’)?re looking for|you have|you bring|your profile|skills|experience)/i;

function extractStacks(text) {
  const required = new Set();
  const optional = new Set();
  let inOptionalSection = false;

  for (const raw of text.split(/\n+/)) {
    const line = raw.trim();
    if (!line) continue;
    const isHeading = line.length < 70 && !/[.;]$/.test(line);
    if (isHeading && OPTIONAL_HEADING.test(line)) inOptionalSection = true;
    else if (isHeading && REQUIRED_HEADING.test(line)) inOptionalSection = false;
    else if (isHeading && /^(about|responsibilit|what you(?:'|’)?ll do|benefits|we offer|our offer)/i.test(line)) inOptionalSection = false;

    const lineOptional = inOptionalSection || OPTIONAL_HEADING.test(line);
    for (const [name, re] of Object.entries(TECH)) {
      if (re.test(line)) (lineOptional ? optional : required).add(name);
    }
  }
  // A tech listed as required anywhere wins over optional.
  for (const t of required) optional.delete(t);
  return { required: [...required], optional: [...optional] };
}

// ---------- Scraping ----------
const first = (selectors, root = document) => {
  for (const s of selectors) {
    const el = root.querySelector(s);
    if (el && el.innerText && el.innerText.trim()) return el.innerText.trim();
  }
  return "";
};

function getJobId() {
  const u = new URL(location.href);
  const fromParam = u.searchParams.get("currentJobId");
  if (fromParam) return fromParam;
  const m = u.pathname.match(/\/jobs\/view\/(?:[^/]*-)?(\d+)/);
  return m ? m[1] : "";
}

// LinkedIn uses hashed/changing class names, so we locate things by structure and visible text
// instead of CSS classes.
const GENERIC_TITLE = /^(jobs?|job search|jobs? search|about the job|about the company|home|my network|messaging|notifications|linkedin|top job picks.*|jobs? based on.*|more jobs.*|similar jobs.*)$/i;

const cleanLine = (s) => {
  let t = (s || "").split("\n").map((x) => x.trim()).filter(Boolean)[0] || "";
  // Visually-hidden duplicates produce "Title Title" or "Title\nTitle"
  const half = Math.floor(t.length / 2);
  if (t.length > 6 && t.slice(0, half).trim() === t.slice(half).trim()) t = t.slice(0, half).trim();
  return t.replace(/\s*with verification\s*$/i, "").trim();
};

function textOf(el) {
  return (el.innerText || el.textContent || "").trim();
}

function findTitleIn(root) {
  const id = getJobId();
  const links = [...root.querySelectorAll('a[href*="/jobs/view/"]')];
  // Prefer the link that points at the currently open job.
  links.sort((a, b) => (id && b.href.includes(id)) - (id && a.href.includes(id)));
  const cands = [...links, ...root.querySelectorAll("h1, h2")];
  for (const c of cands) {
    if (c.closest("[role='dialog'], .artdeco-modal") && !root.matches?.("[role='dialog'], .artdeco-modal")) continue;
    const t = cleanLine(textOf(c));
    if (t && t.length < 200 && !GENERIC_TITLE.test(t)) return t;
  }
  return "";
}

function findCompanyIn(root) {
  for (const a of root.querySelectorAll('a[href*="/company/"]')) {
    const t = cleanLine(textOf(a));
    if (t && t.length < 120 && !/^(follow|about|people|jobs|see all)/i.test(t)) return t;
  }
  return "";
}

// "About the job" heading -> its description text.
function findAboutHeading() {
  const nodes = document.querySelectorAll("h1, h2, h3, h4, p, span, div");
  for (const n of nodes) {
    if (n.children.length <= 1 && /^about the job$/i.test((n.textContent || "").trim())) return n;
  }
  return null;
}

function cleanDescription(t) {
  t = t.replace(/\r/g, "").replace(/^about the job\s*/i, "");
  const cut = t.search(/\n\s*(about the company|show less|show more|see less|see more)\s*\n?/i);
  if (cut > 0) t = t.slice(0, cut);
  t = t.replace(/(\s*…?\s*(show more|see more|show less|see less))+\s*$/i, "");
  return t.replace(/\n{3,}/g, "\n\n").trim();
}

function findDescription(heading) {
  if (heading) {
    let node = heading;
    for (let depth = 0; node && node !== document.body && depth < 6; depth++, node = node.parentElement) {
      for (let sib = node.nextElementSibling; sib; sib = sib.nextElementSibling) {
        const t = cleanDescription(textOf(sib));
        if (t.length > 40) return t;
      }
    }
  }
  for (const s of ["#job-details", ".jobs-description__content", ".jobs-box__html-content", "[class*='jobs-description']", "[data-testid='expandable-text-box']"]) {
    const el = document.querySelector(s);
    if (el) {
      const t = cleanDescription(textOf(el));
      if (t.length > 40) return t;
    }
  }
  return "";
}

const WORK_TYPES = [
  ["Full-time", /\bfull[\s-]?time\b/i],
  ["Part-time", /\bpart[\s-]?time\b/i],
  ["Contract", /\bcontract\b|\bb2b\b/i],
  ["Temporary", /\btemporary\b/i],
  ["Internship", /\binternship\b/i],
  ["Freelance", /\bfreelance\b/i],
  ["On-site", /\bon[\s-]?site\b|\bin[\s-]office\b/i],
  ["Hybrid", /\bhybrid\b/i],
  ["Remote", /\bremote\b|\bwork from home\b/i]
];

// Returns every matching option, e.g. ["Full-time", "Hybrid", "On-site"].
function detectWorkplace(text) {
  return WORK_TYPES.filter(([, re]) => re.test(text)).map(([name]) => name);
}

const CUR = "(?:[$€£]|USD|EUR|GBP|PLN|CHF|CAD|AUD|zł|PLN)";
const AMT = "\\d{1,3}(?:[ ,.]\\d{3})+(?:[.,]\\d+)?|\\d+(?:[.,]\\d+)?\\s?[kK]?";
const PERIOD = "(?:\\s*(?:\\/|per|a)\\s*(?:yr|year|annum|hr|hour|mo|month|day|h)\\b|\\s*(?:brutto|netto|gross|net)\\b)?";
const SALARY_RE = new RegExp(
  "(?:" + CUR + "\\s?(?:" + AMT + ")" + PERIOD + "(?:\\s*(?:-|–|—|to)\\s*" + CUR + "?\\s?(?:" + AMT + "))?(?:\\s?" + CUR + ")?" +
  "|(?:" + AMT + ")" + PERIOD + "(?:\\s*(?:-|–|—|to)\\s*(?:" + AMT + "))?\\s?" + CUR + ")" + PERIOD, "i");

function detectSalary(text) {
  const re = new RegExp(SALARY_RE.source, "gi");
  let m;
  while ((m = re.exec(text))) {
    const s = m[0].trim();
    const digits = (s.match(/\d/g) || []).length;
    const after = text.slice(m.index + m[0].length, m.index + m[0].length + 12);
    if (digits < 3 && !/k/i.test(s)) continue;
    if (/^\s*(million|billion|m\b|bn\b)/i.test(after)) continue;
    return s.replace(/\s+/g, " ");
  }
  return "";
}

// The job title sits in the same block as the shield icon labelled "Verified job".
const VERIFIED = /verified job/i;

function findVerifiedMarkers() {
  const out = new Set();
  for (const el of document.querySelectorAll("*")) {
    if (VERIFIED.test(el.getAttribute("aria-label") || "") || VERIFIED.test(el.getAttribute("title") || "")) out.add(el);
    else if (el.localName === "title" && VERIFIED.test(el.textContent)) out.add(el.parentElement);
    else if (el.children.length === 0 && VERIFIED.test(el.textContent || "") && (el.textContent || "").length < 40) out.add(el);
  }
  return [...out].filter(Boolean);
}

function titleFromMarker(marker) {
  for (let n = marker, i = 0; n && n !== document.body && i < 6; n = n.parentElement, i++) {
    const lines = textOf(n).split("\n").map((l) => l.trim()).filter(Boolean)
      .filter((l) => !VERIFIED.test(l) && !GENERIC_TITLE.test(l));
    // Prefer an explicit link/heading inside this block, else its first text line.
    const el = [...n.querySelectorAll('a[href*="/jobs/view/"], h1, h2, h3')].find((c) => {
      const t = cleanLine(textOf(c));
      return t && !VERIFIED.test(t) && !GENERIC_TITLE.test(t) && t.length < 200;
    });
    const t = el ? cleanLine(textOf(el)) : cleanLine(lines[0] || "");
    if (t && t.length < 200) return t;
  }
  return "";
}

function findVerifiedTitle(startEl) {
  const markers = findVerifiedMarkers();
  if (!markers.length) return "";
  // Choose the marker closest to the clicked Apply button (smallest shared ancestor).
  let best = null, bestSize = Infinity;
  for (const m of markers) {
    if (m.closest("[role='dialog'], .artdeco-modal")) continue;
    let anc = startEl;
    while (anc && !anc.contains(m)) anc = anc.parentElement;
    if (!anc) continue;
    const size = anc.getElementsByTagName("*").length;
    if (size < bestSize) { best = m; bestSize = size; }
  }
  return best ? titleFromMarker(best) : "";
}

function scrapeJob(startEl) {
  const heading = findAboutHeading();
  let role = findVerifiedTitle(startEl);
  let company = "";
  let cardText = "";

  // 1) Walk up from the clicked button to the job's top card.
  // 2) Otherwise walk up from the "About the job" heading.
  for (const start of [startEl, heading]) {
    for (let n = start; n && n !== document.body && !(role && company); n = n.parentElement) {
      if (!role) role = findTitleIn(n);
      if (!company) company = findCompanyIn(n);
      if (!cardText && role && company) cardText = textOf(n).slice(0, 900);
    }
    if (role && company) break;
  }
  if (!cardText) {
    let n = startEl;
    while (n.parentElement && n.parentElement !== document.body && textOf(n).length < 300) n = n.parentElement;
    cardText = textOf(n).slice(0, 900);
  }
  if (!role) role = findTitleIn(document);
  if (!company) company = findCompanyIn(document);

  // Standalone job pages / last resort: "Role | Company | LinkedIn"
  const parts = document.title.replace(/^\(\d+\)\s*/, "").split("|").map((s) => s.trim());
  if (!role && parts[0] && !GENERIC_TITLE.test(parts[0])) role = parts[0];
  if (!company && parts.length >= 3) company = parts[1];

  const description = findDescription(heading);
  const { required, optional } = extractStacks(description);
  const fromCard = detectWorkplace(cardText);
  const workplace = fromCard.length ? fromCard : detectWorkplace(description);
  const salary = detectSalary(cardText) || detectSalary(description) || "None";
  return {
    workplace,
    salary,
    jobId: getJobId(),
    role,
    company,
    description,
    requiredStack: required,
    optionalStack: optional,
    url: getJobId() ? "https://www.linkedin.com/jobs/view/" + getJobId() + "/" : location.href.split("?")[0]
  };
}

// ---------- Apply button detection ----------
function isApplyControl(el) {
  const btn = el.closest("button, a");
  if (!btn) return null;
  const label = ((btn.getAttribute("aria-label") || "") + " " + (btn.innerText || "")).trim();
  if (/\bapplied\b/i.test(label)) return null;
  const isApplyClass = /jobs-apply-button/.test(btn.className || "");
  const isApplyText = /^\s*(easy\s+)?apply\b/i.test(btn.innerText || "") || /^\s*(easy\s+)?apply\b/i.test(btn.getAttribute("aria-label") || "");
  const isSubmit = /submit application/i.test(label);
  return isApplyClass || isApplyText || isSubmit ? btn : null;
}

document.addEventListener(
  "click",
  async (e) => {
    const btn = e.isTrusted && isApplyControl(e.target);
    if (!btn) return;
    try {
      const job = scrapeJob(btn);
      if (!job.role && !job.company && !job.jobId) {
        toast("Could not read this job", false);
        return;
      }
      const res = await browser.runtime.sendMessage({ type: "SAVE_APPLICATION", job });
      toast(res && res.saved ? "Saved" : "Already saved");
    } catch (err) {
      console.error("Application Tracker: save failed", err);
      toast("Save failed", false);
    }
  },
  true
);
