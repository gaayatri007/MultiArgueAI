const topicInput = document.querySelector("#topic");
const analyzeButton = document.querySelector("#analyze");
const progressPanel = document.querySelector("#progress");
const progressTitle = document.querySelector("#progress-title");
const progressDetail = document.querySelector("#progress-detail");
const progressCount = document.querySelector("#progress-count");
const progressBar = document.querySelector("#progress-bar");
const progressSteps = document.querySelector("#progress-steps");
const reportSection = document.querySelector("#report");
const squadSection = document.querySelector("#debate-squad");
const accessWrap = document.querySelector("#access-wrap");
const accessInput = document.querySelector("#access-code");
const documentInput = document.querySelector("#documents");
const fileList = document.querySelector("#file-list");
const errorDialog = document.querySelector("#error-dialog");
const errorMessage = document.querySelector("#error-message");
const errorCode = document.querySelector("#error-code");
const errorSteps = document.querySelector("#error-steps");
const closeErrorButton = document.querySelector("#close-error");
const errorOkButton = document.querySelector("#error-ok");

const providerLabels = new Map([
  ["gemini", "Google Gemini"],
  ["anthropic", "Anthropic Claude"],
  ["xai", "xAI Grok"],
  ["openai", "OpenAI"],
]);
const allowedExtensions = new Set([".pdf", ".docx", ".txt", ".csv"]);
let providers = new Map();
let selectedFiles = [];
let currentDebate = null;
let progressIndex = 0;
let serviceReady = false;
let maxFiles = 5;
let maxFileBytes = 5 * 1024 * 1024;
let maxTotalFileBytes = 10 * 1024 * 1024;

const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
}[char]));

topicInput.addEventListener("input", () => {
  document.querySelector("#char-count").textContent = `${topicInput.value.length} / ${topicInput.maxLength}`;
});

function showErrorDialog({ error, provider, status, code } = {}) {
  errorMessage.textContent = error || "The debate could not be completed. Try again after checking your settings.";
  const providerName = providerLabels.get(provider) || "";
  const fixes = [
    `Confirm that ${providerName || "the configured provider"} is available and its server-side key is valid.`,
    "If the provider is unavailable, the ArgueAI owner may need to configure that provider's server-side API key.",
    "For rate-limit or quota errors, check the provider account's usage, billing, and rate limits; wait for a reset or change plans if needed.",
    "For document errors, try a smaller, text-readable PDF/DOCX/TXT/CSV file. Scanned PDFs need OCR.",
    "If the issue persists, verify the provider's API status and retry later. Never share your API key in a support message.",
  ];
  errorSteps.replaceChildren(...fixes.map((step) => {
    const item = document.createElement("li");
    item.textContent = step;
    return item;
  }));
  const codeText = [providerName, status ? `HTTP ${status}` : "", code && code !== "unknown" ? code : ""]
    .filter(Boolean)
    .join(" · ");
  errorCode.textContent = codeText;
  errorCode.hidden = !codeText;
  if (!errorDialog.open) errorDialog.showModal();
}

function showFiles() {
  fileList.replaceChildren(...selectedFiles.map((file, index) => {
    const item = document.createElement("li");
    const name = document.createElement("span");
    name.textContent = `${file.name} · ${(file.size / 1024).toFixed(0)} KB`;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", `Remove ${file.name}`);
    remove.addEventListener("click", () => {
      selectedFiles.splice(index, 1);
      showFiles();
    });
    item.append(name, remove);
    return item;
  }));
}

function addSelectedFiles(files) {
  for (const file of files) {
    const extension = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
    if (!allowedExtensions.has(extension)) {
      showErrorDialog({ error: `${file.name} is not supported. Choose PDF, DOCX, TXT, or CSV.` });
      continue;
    }
    if (file.size > maxFileBytes) {
      showErrorDialog({ error: `${file.name} is too large. Each document must be 5 MB or smaller.` });
      continue;
    }
    if (selectedFiles.length >= maxFiles) {
      showErrorDialog({ error: `Attach no more than ${maxFiles} documents.` });
      break;
    }
    const alreadySelected = selectedFiles.some((existing) => existing.name === file.name
      && existing.size === file.size
      && existing.lastModified === file.lastModified);
    if (alreadySelected) continue;
    const combinedSize = selectedFiles.reduce((total, existing) => total + existing.size, file.size);
    if (combinedSize > maxTotalFileBytes) {
      showErrorDialog({ error: "The combined documents must be 10 MB or smaller." });
      continue;
    }
    selectedFiles.push(file);
  }
  documentInput.value = "";
  showFiles();
}

function updateProgress(message, detail) {
  const labels = {
    research: "Researching evidence",
    sources: "Evidence gathered",
    debate: "Agents are debating",
    rebuttal: "Agents are answering one another",
    audit: "Auditing the claims",
    agent: detail,
    documents: "Preparing documents",
  };
  if (message !== "agent") progressIndex = Math.min(progressIndex + 1, 5);
  progressTitle.textContent = labels[message] || "DEBATE IN SESSION";
  progressCount.textContent = `${String(Math.max(progressIndex, 1)).padStart(2, "0")} / 05`;
  progressBar.style.width = `${Math.max(10, progressIndex * 20)}%`;
  progressDetail.textContent = detail;
  const item = document.createElement("li");
  item.textContent = detail;
  progressSteps.append(item);
}

function renderTextWithCitations(text, sources, documents) {
  const sourceByNumber = new Map((sources || []).map((source) => [source.number, source]));
  const documentByNumber = new Map((documents || []).map((document) => [document.number, document]));
  return escapeHtml(text).replace(/\[(D?\d+)\]/g, (_, token) => {
    if (token.startsWith("D")) {
      const document = documentByNumber.get(Number(token.slice(1)));
      return document
        ? `<span class="document-citation" title="${escapeHtml(document.name)}">[${escapeHtml(token)}]</span>`
        : `[${escapeHtml(token)}]`;
    }
    const source = sourceByNumber.get(Number(token));
    return source
      ? `<a class="citation-link" href="${escapeHtml(source.url)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(source.title)}">[${escapeHtml(token)}]</a>`
      : `[${escapeHtml(token)}]`;
  });
}

function renderSquad(configuredProviders) {
  if (!configuredProviders?.length) {
    squadSection.innerHTML = '<p class="squad-empty">No AI providers are configured.</p>';
    return;
  }
  squadSection.innerHTML = `
    <div class="squad-heading">
      <span class="section-label">THE DEBATE SQUAD</span>
      <span class="muted">${configuredProviders.length} configured ${configuredProviders.length === 1 ? "personality" : "personalities"}</span>
    </div>
    <div class="squad-list">${configuredProviders.map((provider) => `
      <article class="squad-person">
        <span class="persona-dot"></span>
        <div><strong>${escapeHtml(provider.persona?.name || provider.label)}</strong><span>${escapeHtml(provider.label)} · ${escapeHtml(provider.persona?.stance || "BALANCE")}</span></div>
      </article>`).join("")}</div>`;
}

function renderConversation(conversation, evidence) {
  return conversation.map((message, index) => {
    const stanceClass = String(message.persona?.stance || "BALANCE").toLowerCase();
    return `<article class="conversation-message ${stanceClass}" data-message="${index}">
      <div class="message-meta">
        <div>
          <span class="persona-name">${escapeHtml(message.persona?.name || "Debater")}</span>
          <span class="persona-stance">${escapeHtml(message.persona?.stance || "BALANCE")}</span>
          <span class="persona-provider">${escapeHtml(message.providerLabel || message.provider)}</span>
        </div>
        <button class="regenerate-button" type="button" data-regenerate="${index}" aria-label="Regenerate ${escapeHtml(message.persona?.name || "this message")}">
          <span aria-hidden="true">↻</span> Regenerate
        </button>
      </div>
      <div class="message-text">${renderTextWithCitations(message.text, evidence.sources, evidence.documents)}</div>
    </article>`;
  }).join("");
}

function renderAudit(audit, evidence) {
  const sourceByNumber = new Map((evidence.sources || []).map((source) => [source.number, source]));
  const documentByNumber = new Map((evidence.documents || []).map((document) => [document.number, document]));
  const claims = (audit.claims || []).map((claim) => {
    const references = (claim.sourceNumbers || [])
      .map((number) => sourceByNumber.get(number))
      .filter(Boolean)
      .map((source) => `<a href="${escapeHtml(source.url)}" target="_blank" rel="noopener noreferrer">[${source.number}]</a>`);
    const documentReferences = (claim.documentNumbers || [])
      .map((number) => documentByNumber.get(number))
      .filter(Boolean)
      .map((document) => `<span class="document-citation">[D${document.number}]</span>`);
    return `<article class="claim-row">
      <div class="claim-status">${escapeHtml(claim.status)}</div>
      <div><h3>${escapeHtml(claim.claim)}</h3><p>${escapeHtml(claim.reasoning)}</p>${references.length || documentReferences.length ? `<div class="claim-citations">${[...references, ...documentReferences].join(" ")}</div>` : ""}</div>
    </article>`;
  }).join("");
  const verdictClass = String(audit.verdict || "").toLowerCase().replace(/[^a-z]+/g, "-");
  const limitations = (audit.limitations || []).map((item) => `<li>${escapeHtml(item)}</li>`).join("");
  const sources = (evidence.sources || []).map((source) => `<li>
    <span class="source-number">[${source.number}]</span>
    <a href="${escapeHtml(source.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(source.title)}</a>
    <span class="source-host">${escapeHtml(new URL(source.url).hostname)}</span>
  </li>`).join("");
  const documentSources = (evidence.documents || []).map((document) => `<li>
    <span class="source-number">[D${document.number}]</span>
    <span>${escapeHtml(document.name)} <span class="muted">user document</span></span>
  </li>`).join("");

  return `
    <div class="report-header">
      <p class="eyebrow"><span class="eyebrow-rule"></span> THE EVIDENCE AUDIT</p>
      <p class="report-topic">${escapeHtml(currentDebate.topic)}</p>
      <div class="verdict-row">
        <div><span class="section-label">BALANCED VERDICT</span><h2 class="verdict ${verdictClass}">${escapeHtml(audit.verdict || "Unclear")}</h2></div>
        <div class="confidence"><span class="section-label">CONFIDENCE</span><strong>${escapeHtml(audit.confidence || "Low")}</strong></div>
      </div>
      <p class="report-summary">${escapeHtml(audit.summary)}</p>
    </div>
    <div class="report-section">
      <div class="section-heading"><span class="section-label">01 / CLAIM CHECK</span><span class="muted">${(audit.claims || []).length} claims reviewed</span></div>
      <div class="claims">${claims || '<p class="muted">No material claims were returned for review.</p>'}</div>
    </div>
    <div class="report-section report-bottom">
      <div class="limitations"><div class="section-heading"><span class="section-label">02 / WHAT TO KEEP IN MIND</span></div><ul>${limitations || "<li>Evidence is limited; treat this result as provisional.</li>"}</ul></div>
      <div class="sources"><div class="section-heading"><span class="section-label">SOURCES</span><span class="muted">${(evidence.sources || []).length} web · ${(evidence.documents || []).length} uploaded</span></div><ol>${sources}${documentSources || ""}${sources || documentSources ? "" : "<li>No sources were returned.</li>"}</ol></div>
    </div>
    <p class="disclaimer">AI-generated analysis, not a substitute for expert advice. Sources and claims should be independently verified.</p>`;
}

function renderReport(report) {
  currentDebate = report;
  reportSection.innerHTML = `
    <div class="conversation-header">
      <p class="eyebrow"><span class="eyebrow-rule"></span> LIVE ADVERSARIAL CONVERSATION</p>
      <p class="report-topic">${escapeHtml(report.topic)}</p>
      <p class="conversation-help">Each personality answers the previous speaker. Regenerate a turn if you want a different direction.</p>
    </div>
    <div class="conversation">${renderConversation(report.conversation || [], report.evidence || {})}</div>
    ${renderAudit(report.audit || {}, report.evidence || {})}`;
  reportSection.hidden = false;
  reportSection.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function regenerateMessage(index) {
  if (!currentDebate || !currentDebate.conversation?.[index]) return;
  const message = currentDebate.conversation[index];
  const button = reportSection.querySelector(`[data-regenerate="${index}"]`);
  if (button) {
    button.disabled = true;
    button.textContent = "Regenerating...";
  }

  try {
    const form = new FormData();
    form.set("topic", currentDebate.topic);
    form.set("messageIndex", String(index));
    form.set("conversation", JSON.stringify(currentDebate.conversation));
    form.set("evidence", JSON.stringify(currentDebate.evidence));
    form.set("provider", message.provider);
    form.set("model", message.model);
    form.set("personaId", message.persona?.id || "");

    const response = await fetch("/api/regenerate", {
      method: "POST",
      headers: {
        ...(accessInput.value ? { "x-app-access-token": accessInput.value } : {}),
      },
      body: form,
      cache: "no-store",
      credentials: "same-origin",
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      showErrorDialog({ ...payload, provider: message.provider });
      return;
    }
    currentDebate.conversation[index] = payload.message;
    renderReport(currentDebate);
  } catch (error) {
    showErrorDialog({ error: error.message, provider: message.provider });
  } finally {
    const currentButton = reportSection.querySelector(`[data-regenerate="${index}"]`);
    if (currentButton) currentButton.disabled = false;
  }
}

function parseSseFrame(frame) {
  const event = frame.match(/^event:\s*(.+)$/m)?.[1]?.trim();
  const data = frame.match(/^data:\s*(.+)$/m)?.[1];
  if (!event || !data) return;
  const payload = JSON.parse(data);
  if (event === "progress") updateProgress(payload.message, payload.detail);
  if (event === "result") {
    progressTitle.textContent = "DEBATE COMPLETE";
    progressBar.style.width = "100%";
    renderReport(payload);
  }
  if (event === "error") {
    showErrorDialog(payload);
    throw Object.assign(new Error(payload.error || "The debate could not be completed."), { dialogShown: true });
  }
}

async function startDebate() {
  reportSection.hidden = true;
  progressSteps.replaceChildren();
  progressIndex = 0;
  const topic = topicInput.value.trim();

  if (topic.length < 8 || topic.length > 500) {
    showErrorDialog({ error: "Enter a topic or claim between 8 and 500 characters." });
    topicInput.focus();
    return;
  }
  if (!serviceReady) {
    showErrorDialog({
      error: "No AI provider is configured for this debate.",
      status: 400,
    });
    return;
  }
  if (selectedFiles.length > maxFiles) {
    showErrorDialog({ error: `Attach no more than ${maxFiles} documents.`, status: 413 });
    return;
  }

  analyzeButton.disabled = true;
  analyzeButton.querySelector("span:first-child").textContent = "Debate in progress";
  progressPanel.hidden = false;
  progressTitle.textContent = "DEBATE IN SESSION";
  progressDetail.textContent = "Connecting to the evidence desk...";
  progressBar.style.width = "5%";

  let streamStarted = false;
  try {
    const form = new FormData();
    form.set("topic", topic);
    for (const file of selectedFiles) form.append("documents", file, file.name);

    const response = await fetch("/api/debate", {
      method: "POST",
      headers: {
        ...(accessInput.value ? { "x-app-access-token": accessInput.value } : {}),
      },
      body: form,
      cache: "no-store",
      credentials: "same-origin",
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      showErrorDialog(error);
      throw Object.assign(new Error(error.error || `Request failed (${response.status}).`), { dialogShown: true });
    }
    if (!response.body) throw new Error("Streaming is unavailable in this browser.");

    streamStarted = true;
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    while (true) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
      const frames = buffer.split("\n\n");
      buffer = frames.pop() || "";
      for (const frame of frames) parseSseFrame(frame);
      if (done) break;
    }
    if (buffer.trim()) parseSseFrame(buffer);
  } catch (error) {
    if (!error.dialogShown) showErrorDialog({ error: error.message });
    progressTitle.textContent = "DEBATE PAUSED";
    if (streamStarted) progressDetail.textContent = error.message || "The debate could not be completed.";
    else progressPanel.hidden = true;
  } finally {
    analyzeButton.disabled = !serviceReady;
    analyzeButton.querySelector("span:first-child").textContent = "Put it to the test";
  }
}

function initialize() {
  fetch("/api/config", { cache: "no-store" })
    .then((response) => response.ok ? response.json() : Promise.reject(new Error("Could not load configuration.")))
    .then((config) => {
      accessWrap.hidden = !config.accessCodeRequired;
      maxFiles = config.uploadLimits?.maxFiles || maxFiles;
      maxFileBytes = config.uploadLimits?.maxFileBytes || maxFileBytes;
      maxTotalFileBytes = config.uploadLimits?.maxTotalFileBytes || maxTotalFileBytes;
      providers = new Map((config.providers || []).map((provider) => [provider.id, provider]));
      documentInput.disabled = false;
      serviceReady = providers.size > 0;
      analyzeButton.disabled = !serviceReady;
      renderSquad(config.participants || config.providers);
      if (!serviceReady) showErrorDialog({ error: "No AI provider is configured. Ask the ArgueAI owner to configure a server-side provider key." });
    })
    .catch(() => {
      serviceReady = false;
      analyzeButton.disabled = true;
      showErrorDialog({ error: "Could not load the provider list. Refresh the page and try again." });
    });
}

documentInput.addEventListener("change", () => addSelectedFiles(documentInput.files));
reportSection.addEventListener("click", (event) => {
  const button = event.target.closest("[data-regenerate]");
  if (button) regenerateMessage(Number(button.dataset.regenerate));
});
analyzeButton.addEventListener("click", startDebate);
topicInput.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") startDebate();
});
closeErrorButton.addEventListener("click", () => errorDialog.close());
errorOkButton.addEventListener("click", () => errorDialog.close());
errorDialog.addEventListener("click", (event) => {
  if (event.target === errorDialog) errorDialog.close();
});

initialize();
