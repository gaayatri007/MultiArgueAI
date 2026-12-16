"use strict";

const MAX_CONTEXT_TURNS = 12;
const CASE_FILE_EXTENSIONS = new Set([".pdf", ".docx", ".txt", ".csv", ".png", ".jpg", ".jpeg", ".webp"]);
const DEFAULT_UPLOAD_LIMITS = {
  maxFiles: 5,
  maxFileBytes: 5 * 1024 * 1024,
  maxTotalFileBytes: 10 * 1024 * 1024,
  maxUserNotesChars: 15_000,
};

const state = {
  phase: "loading",
  topic: "",
  selectedFiles: [],
  activeDocumentFiles: new Map(),
  citationObjectUrl: "",
  config: null,
  configError: "",
  debate: null,
  debateId: "",
  streamTurn: 0,
  awaitingNext: false,
  nextMascotId: "",
  autoPlay: false,
  voiceSfx: false,
  uiSfx: true,
  endingSession: false,
  activeSpeaker: 0,
  interrupted: false,
  auditNeedsRefresh: false,
  progressCount: 0,
  speakerCount: 0,
  calledMascotId: "",
  quoteTurn: -1,
  quoteText: "",
  quoteMascotId: "ignis",
  speechTimer: 0,
  activeController: null,
};

const mascots = [
  { id: "bunny", name: "Bunny", personaId: "ep", emoji: "🐇", folder: "02_Bunny_the_Pink_Rabbit", prefix: "bunny", poses: ["bunny_01_mini_seated_neutral.png", "bunny_02_mini_presenting_leaning.png", "bunny_03_mini_shocked.png", "bunny_04_vn_speaking_default.png", "bunny_05_vn_interrupted_shock.png", "bunny_06_vn_citation_looking_up.png"] },
  { id: "bubbles", name: "Bubbles", personaId: "en", emoji: "🐠", folder: "04_Bubbles_the_Goldfish", prefix: "bubbles", poses: ["bubbles_01_mini_neutral.png", "bubbles_03_mini_presenting.png", "bubbles_04_shocked_mini.png", "bubbles_02_presenting.png", "bubbles_05_vn_interrupted_shock.png", "bubbles_06_vn_citation_pose.png"] },
  { id: "ignis", name: "Ignis", personaId: "lp", emoji: "🐉", folder: "01_Ignis_the_Dragon", prefix: "ignis", poses: ["ignis_01_mini_neutral.png", "ignis_02_mini_presenting.png", "ignis_03_mini_shocked.png", "ignis_04_vn_speaking_confident.png", "ignis_05_vn_interrupted_shocked.png", "ignis_06_vn_citation_looking_up.png"] },
  { id: "kuro", name: "Kuro", personaId: "ln", emoji: "🐈", folder: "03_Kuro_the_Black_Cat", prefix: "kuro", poses: ["kuro_01_mini_seated_idle.png", "kuro_02_mini_leaning_forward.png", "kuro_03_mini_shocked.png", "kuro_04_vn_rational_speaking.png", "kuro_05_vn_interrupted_shock.png", "kuro_06_vn_citing_evidence_looking_up.png"] },
  { id: "shell", name: "Master Shell", personaId: "np", emoji: "🐢", folder: "05_Master_Shell_the_Tortoise", prefix: "shell", poses: ["shell_01_mini_seated_neutral.png", "shell_02_mini_presenting_leaning.png", "shell_03_mini_shocked.png", "shell_04_vn_speaking_default.png", "shell_05_vn_interrupted_shock.png", "shell_06_vn_citation_looking_up.png"] },
  { id: "coo", name: "Coo", personaId: "nn", emoji: "🐦", folder: "06_Coo_the_Pigeon", prefix: "coo", poses: ["coo_01_mini_seated_neutral.png", "coo_02_mini_presenting_leaning.png", "coo_03_mini_shocked.png", "coo_04_vn_speaking_default.png", "coo_05_vn_interrupted_shock.png", "coo_06_vn_citation_looking_up.png"] },
];

const elements = {
  accessCode: document.querySelector("#access-code"),
  accessWrap: document.querySelector("#access-wrap"),
  caseTitle: document.querySelector("#case-title"),
  citationAvatar: document.querySelector("#citation-avatar"),
  citationContext: document.querySelector("#citation-context"),
  citationDocumentPreview: document.querySelector("#citation-document-preview"),
  citationDocumentText: document.querySelector("#citation-document-text"),
  citationExcerpt: document.querySelector("#citation-excerpt"),
  citationFallback: document.querySelector("#citation-fallback"),
  citationFrame: document.querySelector("#citation-frame"),
  citationHost: document.querySelector("#citation-host"),
  citationImage: document.querySelector("#citation-image"),
  citationKind: document.querySelector("#citation-kind"),
  citationLink: document.querySelector("#citation-link"),
  citationModal: document.querySelector("#citation-modal"),
  citationTitle: document.querySelector("#citation-title"),
  citationUrlDisplay: document.querySelector("#citation-url-display"),
  citationPreviewNote: document.querySelector("#citation-preview-note"),
  citationSpeaker: document.querySelector("#citation-speaker"),
  closeCitation: document.querySelector("#close-citation"),
  conversation: document.querySelector("#conversation"),
  docketError: document.querySelector("#docket-error"),
  docketForm: document.querySelector("#docket-form"),
  docketModal: document.querySelector("#docket-modal"),
  enterCourt: document.querySelector("#enter-court"),
  fileCase: document.querySelector("#file-case"),
  hearingLabel: document.querySelector("#hearing-label"),
  hearingPanel: document.querySelector("#hearing-panel"),
  hearingState: document.querySelector("#hearing-state"),
  interrupt: document.querySelector("#interrupt"),
  liveStatus: document.querySelector("#live-status"),
  liveTestimony: document.querySelector("#live-testimony"),
  loadingScreen: document.querySelector("#loading-screen"),
  newHearing: document.querySelector("#new-hearing"),
  nextTurn: document.querySelector("#next-turn"),
  autoPlay: document.querySelector("#auto-play"),
  voiceToggle: document.querySelector("#voice-toggle"),
  uiSfxToggle: document.querySelector("#ui-sfx-toggle"),
  courtActionModal: document.querySelector("#court-action-modal"),
  courtActionsMain: document.querySelector("#court-actions-main"),
  courtActionStatus: document.querySelector("#court-action-status"),
  continueHearing: document.querySelector("#continue-hearing"),
  humanVerdictOptions: document.querySelector("#human-verdict-options"),
  humanVerdictReason: document.querySelector("#human-verdict-reason"),
  userNotes: document.querySelector("#user-notes"),
  notesCount: document.querySelector("#notes-count"),
  caseDocuments: document.querySelector("#case-documents"),
  documentStatus: document.querySelector("#document-status"),
  caseFileList: document.querySelector("#case-file-list"),
  projectInfoModal: document.querySelector("#project-info-modal"),
  notice: document.querySelector("#notice"),
  participantCount: document.querySelector("#participant-count"),
  progressBar: document.querySelector("#progress-bar"),
  providerNote: document.querySelector("#provider-note"),
  quoteError: document.querySelector("#quote-error"),
  quoteForm: document.querySelector("#quote-form"),
  quoteModal: document.querySelector("#quote-modal"),
  quoteTarget: document.querySelector("#quote-target"),
  quoteStance: document.querySelector("#quote-stance"),
  quotedText: document.querySelector("#quoted-text"),
  recordEmpty: document.querySelector("#record-empty"),
  serviceDetail: document.querySelector("#service-detail"),
  serviceLamp: document.querySelector("#service-lamp"),
  serviceStatus: document.querySelector("#service-status"),
  speakerAvatar: document.querySelector("#speaker-avatar"),
  speakerFallback: document.querySelector("#speaker-fallback"),
  speakerName: document.querySelector("#speaker-name"),
  speakerStance: document.querySelector("#speaker-stance"),
  stage: document.querySelector(".court-stage"),
  topic: document.querySelector("#topic"),
  topicCount: document.querySelector("#topic-count"),
  steering: document.querySelector("#steering"),
  turnIndicator: document.querySelector("#turn-indicator"),
  owlFrame: document.querySelector(".owl-frame"),
  owlMessage: document.querySelector("#owl-message"),
  owlPortrait: document.querySelector("#owl-portrait"),
  historyToggle: document.querySelector("#history-toggle"),
  verdict: document.querySelector("#verdict"),
  gavel: document.querySelector("#gavel"),
};

let gavelDrag = null;
let gavelDragged = false;
let audioContext = null;
let gavelStrikes = [];
let owlTimer = 0;
let typewriterTimer = 0;
let typewriterResolve = null;
let testimonyFollow = true;
let typewriterNoiseBuffer = null;
let lastTypingSoundAt = 0;
let lastConfirmationDingAt = 0;
let lastButtonSoundAt = 0;
let lastOwlSoundAt = 0;
let audioWarningShown = false;

function setPhase(phase) {
  state.phase = phase;
  document.body.dataset.phase = phase;
  document.querySelector(".record-dot")?.classList.toggle("is-live", phase === "debating" || phase === "researching" || phase === "regenerating");
}

function mascotAt(index) {
  return mascots[((index % mascots.length) + mascots.length) % mascots.length];
}

function mascotById(id) {
  return mascots.find((mascot) => mascot.id === id) || mascots[0];
}

function mascotForMessage(message, index) {
  return mascotById(message?.persona?.mascotId || mascotAt(index).id);
}

function mascotAssetUrl(mascot, pose) {
  const poseIndex = ({ t1: 0, t3: 1, shocked: 2, t2: 3, t4: 4, t6: 5 })[pose] ?? 3;
  return `/gemininotebook/assets/kawaii_courtroom_sprites/${mascot.folder}/${mascot.poses[poseIndex]}`;
}

function spriteSvg(mascot, pose = "t2") {
  const accent = pose === "t4"
    ? '<path d="m8 13-4-3m51 3 4-3" stroke="#f0c857" stroke-width="2"/><text x="53" y="25" fill="#f0c857" font-size="18">!</text>'
    : pose === "t6"
      ? '<rect x="47" y="4" width="14" height="11" rx="1" fill="#91d9e8" stroke="#34261e" stroke-width="1.5"/><path d="M50 12h8" stroke="#fff1cb" stroke-width="1.5"/>'
      : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true"><text x="32" y="52" text-anchor="middle" font-family="Segoe UI Emoji, Apple Color Emoji, sans-serif" font-size="52">${mascot.emoji}</text>${accent}</svg>`;
}

function setMascotImage(image, fallback, mascot, pose) {
  const revealFallback = () => {
    image.hidden = true;
    fallback.innerHTML = spriteSvg(mascot, pose);
    fallback.hidden = false;
  };
  image.onerror = revealFallback;
  image.onload = () => {
    image.hidden = false;
    fallback.hidden = true;
    fallback.replaceChildren();
  };
  fallback.hidden = true;
  image.hidden = false;
  image.src = mascotAssetUrl(mascot, pose);
  if (image.complete && !image.naturalWidth) revealFallback();
}

function updateBenchSprites(activeMascotId, shocked = false) {
  document.querySelectorAll(".bench-person").forEach((person) => {
    const mascot = mascotById(person.dataset.mascot);
    const image = person.querySelector("img");
    const fallback = person.querySelector(".avatar-fallback");
    const pose = shocked ? "shocked" : mascot.id === activeMascotId ? "t3" : "t1";
    setMascotImage(image, fallback, mascot, pose);
    person.classList.toggle("is-speaking", !shocked && mascot.id === activeMascotId);
    person.classList.toggle("is-shocked", shocked);
    person.classList.toggle("is-called", mascot.id === state.calledMascotId);
    person.setAttribute("aria-pressed", String(mascot.id === state.calledMascotId));
  });
}

function setSpeaker(index, { interrupted = false, secondary = false, stance = "", mascotId, team } = {}) {
  state.activeSpeaker = index;
  state.interrupted = interrupted;
  const message = state.debate?.conversation?.[index];
  const mascot = mascotById(mascotId || message?.persona?.mascotId || mascotAt(index).id);
  const pose = interrupted ? "t4" : secondary ? "t3" : "t2";
  setMascotImage(elements.speakerAvatar, elements.speakerFallback, mascot, pose);
  elements.speakerAvatar.alt = `${mascot.name}${interrupted ? ", startled" : ""}`;
  elements.speakerName.textContent = interrupted ? `${mascot.name.toUpperCase()} · STARTLED` : mascot.name.toUpperCase();
  elements.speakerStance.textContent = stance || (interrupted ? "INTERRUPTED" : "TAKING THE FLOOR");
  const activeSpeaker = document.querySelector(".active-speaker");
  activeSpeaker.classList.toggle("is-interrupted", interrupted);
  activeSpeaker.dataset.mascot = mascot.id;
  activeSpeaker.dataset.team = team || message?.persona?.team || "";
  const dialogueCard = document.querySelector(".dialogue-card");
  dialogueCard.dataset.mascot = mascot.id;
  dialogueCard.dataset.team = team || message?.persona?.team || "";
  elements.turnIndicator.textContent = `NO. ${String(index + 1).padStart(2, "0")}`;
  updateBenchSprites(mascot.id, interrupted);
}

function triggerOwl(reason, message) {
  const portrait = reason === "offline"
    ? "owl_portrait_03_no_connection_confused.png"
    : reason === "api"
      ? "owl_portrait_04_key_limit_exhausted.png"
      : "owl_portrait_02_disapproving_glare_out_of_frame.png";
  const path = `/gemininotebook/assets/kawaii_courtroom_sprites/08_Judge_Owl_Portraits/${portrait}`;
  elements.owlPortrait.src = path;
  elements.owlPortrait.alt = "The Honorable Owl has issued an extraordinary ruling";
  elements.owlFrame.classList.add("is-anomalous");
  elements.owlMessage.textContent = message;
  elements.owlMessage.hidden = false;
  playOwlSound(reason);
  window.clearTimeout(owlTimer);
  owlTimer = window.setTimeout(() => {
    elements.owlFrame.classList.remove("is-anomalous");
    elements.owlMessage.textContent = "Bring evidence, counsel. This court is not impressed by confident guesses.";
    elements.owlMessage.hidden = false;
    elements.owlPortrait.src = "/gemininotebook/assets/kawaii_courtroom_sprites/08_Judge_Owl_Portraits/owl_portrait_02_disapproving_glare_out_of_frame.png";
    elements.owlPortrait.alt = "The Honorable Owl gives the court a disapproving glare";
  }, 9000);
}

const voicePitchByMascot = Object.freeze({
  bunny: 420,
  bubbles: 510,
  coo: 330,
  ignis: 190,
  kuro: 260,
  shell: 145,
});

function getAudioContext() {
  const AudioContextType = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextType) return null;
  if (!audioContext || audioContext.state === "closed") {
    audioContext = new AudioContextType();
    typewriterNoiseBuffer = null;
  }
  return audioContext;
}

function reportAudioFailure(error, message) {
  if (audioWarningShown) return;
  audioWarningShown = true;
  showNotice(`${message}: ${error.message}`);
}

function withAudioContext(play, message) {
  try {
    const context = getAudioContext();
    if (!context) return;
    const run = () => {
      if (context.state !== "running") return;
      try {
        play(context);
      } catch (error) {
        reportAudioFailure(error, message);
      }
    };
    if (context.state === "running") {
      run();
    } else {
      void context.resume().then(run).catch((error) => reportAudioFailure(error, message));
    }
  } catch (error) {
    reportAudioFailure(error, message);
  }
}

function playTypewriterTick() {
  if (!state.uiSfx) return;
  const timestamp = performance.now();
  if (lastTypingSoundAt > 0 && timestamp - lastTypingSoundAt < 32) return;
  lastTypingSoundAt = timestamp;

  withAudioContext((context) => {
    if (!typewriterNoiseBuffer || typewriterNoiseBuffer.sampleRate !== context.sampleRate) {
      const sampleCount = Math.ceil(context.sampleRate * 0.022);
      typewriterNoiseBuffer = context.createBuffer(1, sampleCount, context.sampleRate);
      const samples = typewriterNoiseBuffer.getChannelData(0);
      for (let index = 0; index < samples.length; index += 1) {
        samples[index] = (Math.random() * 2 - 1) * (1 - index / samples.length);
      }
    }

    const now = context.currentTime;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = typewriterNoiseBuffer;
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1650 + Math.random() * 500, now);
    filter.Q.setValueAtTime(0.8, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.11, now + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(context.destination);
    source.start(now);
    source.stop(now + 0.023);
  }, "Keyboard sounds could not play");
}

function playConfirmationDing() {
  if (!state.uiSfx) return;
  const timestamp = performance.now();
  if (lastConfirmationDingAt > 0 && timestamp - lastConfirmationDingAt < 120) return;
  lastConfirmationDingAt = timestamp;

  withAudioContext((context) => {
    const now = context.currentTime;
    for (const [frequency, offset] of [[880, 0], [1174, 0.095]]) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const start = now + offset;
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.2, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.32);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.33);
    }
  }, "Confirmation sound could not play");
}

function playUiToneSequence(notes, { waveform = "triangle", peakGain = 0.12, duration = 0.12, errorMessage } = {}) {
  if (!state.uiSfx) return;
  withAudioContext((context) => {
    const now = context.currentTime;
    for (const [frequency, offset] of notes) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const start = now + offset;
      oscillator.type = waveform;
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peakGain, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.01);
    }
  }, errorMessage);
}

function playPocketwatchSound(isOpening) {
  const notes = isOpening ? [[920, 0], [1260, 0.075]] : [[1260, 0], [920, 0.075]];
  playUiToneSequence(notes, {
    waveform: "sine",
    peakGain: 0.13,
    duration: 0.055,
    errorMessage: "Pocketwatch sound could not play",
  });
}

function playOwlSound(reason) {
  const timestamp = performance.now();
  if (lastOwlSoundAt > 0 && timestamp - lastOwlSoundAt < 1200) return;
  lastOwlSoundAt = timestamp;
  const motif = reason === "offline"
    ? { notes: [[520, 0], [390, 0.14]], waveform: "sine" }
    : reason === "abuse"
      ? { notes: [[210, 0], [155, 0.11], [210, 0.22]], waveform: "sawtooth" }
      : { notes: [[660, 0], [470, 0.12], [660, 0.24]], waveform: "triangle" };
  playUiToneSequence(motif.notes, {
    waveform: motif.waveform,
    peakGain: 0.16,
    duration: 0.18,
    errorMessage: "The Owl's sound could not play",
  });
}

function playButtonSound(button) {
  if (!state.uiSfx || button.disabled || button.getAttribute("aria-disabled") === "true") return;
  if (button.id === "gavel") return;
  if (button.id === "history-toggle") {
    playPocketwatchSound(elements.hearingPanel.hidden);
    return;
  }
  const timestamp = performance.now();
  if (lastButtonSoundAt > 0 && timestamp - lastButtonSoundAt < 45) return;
  lastButtonSoundAt = timestamp;
  playUiToneSequence([[1120, 0]], {
    waveform: "square",
    peakGain: 0.045,
    duration: 0.028,
    errorMessage: "Button sound could not play",
  });
}

function playVoiceBlip(mascotId, character, index) {
  if (!state.voiceSfx || index % 4 !== 0 || !/[a-z]/i.test(character)
    || !audioContext || audioContext.state !== "running") return;
  try {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const now = audioContext.currentTime;
    const basePitch = voicePitchByMascot[mascotId] || 300;
    const vowelLift = /[aeiou]/i.test(character) ? 35 : 0;
    oscillator.type = "square";
    oscillator.frequency.setValueAtTime(basePitch + vowelLift + (index % 5) * 7, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.055, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.05);
  } catch (error) {
    state.voiceSfx = false;
    elements.voiceToggle.setAttribute("aria-pressed", "false");
    elements.voiceToggle.textContent = "VOICE SFX: OFF";
    showNotice(`Character voice effects stopped: ${error.message}`);
  }
}

function typewriteTestimony(text, signal, mascotId) {
  finishTestimony();
  elements.liveTestimony.hidden = false;
  elements.liveTestimony.textContent = "";
  elements.liveTestimony.scrollTop = elements.liveTestimony.scrollHeight;
  testimonyFollow = true;
  let cursor = 0;
  return new Promise((resolve) => {
    const abort = () => finishTestimony();
    typewriterResolve = () => {
      signal?.removeEventListener("abort", abort);
      resolve();
    };
    signal?.addEventListener("abort", abort, { once: true });
    const step = () => {
      const shouldFollow = testimonyFollow;
      cursor = Math.min(text.length, cursor + 1);
      elements.liveTestimony.textContent = text.slice(0, cursor);
      playVoiceBlip(mascotId, text[cursor - 1], cursor);
      if (shouldFollow) elements.liveTestimony.scrollTop = elements.liveTestimony.scrollHeight;
      if (cursor >= text.length) finishTestimony();
    };
    step();
    if (cursor < text.length) typewriterTimer = window.setInterval(step, 28);
    if (signal?.aborted) finishTestimony();
  });
}

elements.liveTestimony.addEventListener("scroll", () => {
  testimonyFollow = elements.liveTestimony.scrollHeight
    - elements.liveTestimony.scrollTop
    - elements.liveTestimony.clientHeight < 12;
});

function finishTestimony() {
  window.clearInterval(typewriterTimer);
  typewriterTimer = 0;
  const resolve = typewriterResolve;
  typewriterResolve = null;
  resolve?.();
}

function stopTestimony() {
  finishTestimony();
  elements.liveTestimony.hidden = true;
}

function showNotice(message) {
  elements.notice.textContent = message;
  elements.notice.hidden = false;
}

function hideNotice() {
  elements.notice.textContent = "";
  elements.notice.hidden = true;
}

function setDocketError(message) {
  elements.docketError.textContent = message;
  elements.docketError.hidden = !message;
}

function getUploadLimits() {
  const configured = state.config?.uploadLimits || {};
  return {
    maxFiles: configured.maxFiles || DEFAULT_UPLOAD_LIMITS.maxFiles,
    maxFileBytes: configured.maxFileBytes || DEFAULT_UPLOAD_LIMITS.maxFileBytes,
    maxTotalFileBytes: configured.maxTotalFileBytes || DEFAULT_UPLOAD_LIMITS.maxTotalFileBytes,
    maxUserNotesChars: configured.maxUserNotesChars || DEFAULT_UPLOAD_LIMITS.maxUserNotesChars,
  };
}

function setDocumentStatus(message, isError = false) {
  elements.documentStatus.textContent = message;
  elements.documentStatus.classList.toggle("is-error", isError);
}

function updateNotesCount() {
  const limit = getUploadLimits().maxUserNotesChars;
  elements.notesCount.textContent = `${elements.userNotes.value.length.toLocaleString()} / ${limit.toLocaleString()}`;
}

function formatFileSize(bytes) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function renderCaseFiles() {
  const items = state.selectedFiles.map((file, index) => {
    const row = document.createElement("li");
    row.className = "case-file-item";

    const name = document.createElement("span");
    name.className = "case-file-name";
    name.textContent = `${file.name} · ${formatFileSize(file.size)}`;

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "case-file-remove";
    remove.dataset.removeFile = String(index);
    remove.setAttribute("aria-label", `Remove ${file.name}`);
    remove.textContent = "REMOVE";

    row.append(name, remove);
    return row;
  });
  elements.caseFileList.replaceChildren(...items);
  elements.caseFileList.hidden = items.length === 0;
}

function handleCaseFileSelection() {
  const pickedFiles = [...elements.caseDocuments.files];
  elements.caseDocuments.value = "";
  if (!pickedFiles.length) return;

  const limits = getUploadLimits();
  const errors = [];
  let totalBytes = state.selectedFiles.reduce((total, file) => total + file.size, 0);

  for (const file of pickedFiles) {
    const extension = `.${file.name.split(".").at(-1)?.toLowerCase() || ""}`;
    if (!CASE_FILE_EXTENSIONS.has(extension)) {
      errors.push(`${file.name}: unsupported format.`);
      continue;
    }
    if (!file.size || file.size > limits.maxFileBytes) {
      errors.push(`${file.name}: each file must be ${formatFileSize(limits.maxFileBytes)} or smaller.`);
      continue;
    }
    if (state.selectedFiles.some((selected) => selected.name === file.name
      && selected.size === file.size && selected.lastModified === file.lastModified)) {
      errors.push(`${file.name}: already attached.`);
      continue;
    }
    if (state.selectedFiles.length >= limits.maxFiles) {
      errors.push(`Attach no more than ${limits.maxFiles} files.`);
      continue;
    }
    if (totalBytes + file.size > limits.maxTotalFileBytes) {
      errors.push(`Combined files must not exceed ${formatFileSize(limits.maxTotalFileBytes)}.`);
      continue;
    }
    state.selectedFiles.push(file);
    totalBytes += file.size;
  }

  renderCaseFiles();
  const count = state.selectedFiles.length;
  const summary = count ? `${count} file${count === 1 ? "" : "s"} attached.` : "No files attached.";
  setDocumentStatus(errors.length ? `${summary} ${errors.join(" ")}` : summary, errors.length > 0);
}

function revealCourtroom() {
  if (state.phase !== "loading") return;
  setPhase("opening");
  elements.loadingScreen.classList.add("is-flickering");
  window.setTimeout(() => {
    elements.loadingScreen.hidden = true;
    elements.loadingScreen.classList.remove("is-flickering");
    const courtroom = document.querySelector("#courtroom");
    courtroom.classList.remove("is-cold");
    courtroom.classList.add("is-warm");
    setPhase("ready");
    openDocket();
  }, 830);
}

function openDocket() {
  setDocketError("");
  elements.topic.value = "";
  elements.userNotes.value = "";
  elements.caseDocuments.value = "";
  state.selectedFiles = [];
  updateTopicCount();
  updateNotesCount();
  renderCaseFiles();
  setDocumentStatus("No files attached.");
  if (!elements.docketModal.open) elements.docketModal.showModal();
  window.setTimeout(() => elements.topic.focus(), 0);
}

function updateTopicCount() {
  elements.topicCount.textContent = `${elements.topic.value.length} / ${elements.topic.maxLength}`;
}

function setProviderNote(config) {
  elements.providerNote.replaceChildren();
  const providers = config.providers || [];
  if (providers.some((provider) => provider.id === "nvidia")) {
    elements.providerNote.textContent = "One NVIDIA key powers all six speakers and the evidence audit. Live web and research results come from multiple public sources; the key stays on the server.";
    return;
  }
  if (providers.some((provider) => provider.id === "xai")) {
    elements.providerNote.textContent = "Six Grok keys are mapped one-to-one to Ep, En, Lp, Ln, Np, and Nn. They stay on the server and are never sent to this page.";
    return;
  }
  if (providers.length) {
    elements.providerNote.textContent = "Live web and research results come from multiple public sources. Configured AI provider keys stay on the server.";
    return;
  }
  elements.providerNote.append(
    document.createTextNode("No server-side provider is configured. For free Gemini access, create a key in "),
  );
  const link = document.createElement("a");
  link.href = "https://aistudio.google.com/apikey";
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = "Google AI Studio";
  elements.providerNote.append(link, document.createTextNode(", then place it in the server's .env file."));
}

async function loadConfig() {
  try {
    const response = await fetch("/api/config", { cache: "no-store", credentials: "same-origin" });
    const config = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(config.error || `Configuration request failed (${response.status}).`);
    state.config = config;
    elements.accessWrap.hidden = !config.accessCodeRequired;
    const providers = config.providers || [];
    const participants = config.participants || [];
    const participantCount = participants.length || providers.length;
    elements.participantCount.textContent = participantCount
      ? `${participantCount} ON THE ROLL`
      : "NONE CONFIGURED";
    elements.serviceDetail.textContent = providers.length
      ? `${providers.length} PROVIDER${providers.length === 1 ? "" : "S"} READY`
      : "NO PROVIDER KEY";
    elements.serviceStatus.textContent = providers.length
      ? `${participantCount} PERSONALIT${participantCount === 1 ? "Y" : "IES"} READY`
      : "SET UP A SERVER KEY";
    elements.serviceLamp.classList.toggle("is-ready", providers.length > 0);
    elements.serviceLamp.classList.toggle("is-offline", providers.length === 0);
    setProviderNote(config);
  } catch (error) {
    state.configError = error.message || "Could not load the debate configuration.";
    elements.serviceStatus.textContent = "COURT SERVICE UNAVAILABLE";
    elements.serviceDetail.textContent = "CONFIGURATION ERROR";
    elements.participantCount.textContent = "UNKNOWN";
    elements.serviceLamp.classList.add("is-offline");
    elements.providerNote.textContent = state.configError;
  }
}

function safeHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch {
    return "";
  }
}

function appendCitedText(container, text, turnIndex) {
  const pattern = /\[(D?)(\d+)\]/g;
  let cursor = 0;
  let match;
  while ((match = pattern.exec(text)) !== null) {
    container.append(document.createTextNode(text.slice(cursor, match.index)));
    const number = Number(match[2]);
    if (match[1] === "D") {
      const documentSource = state.debate?.evidence?.documents?.find((item) => item.number === number);
      if (documentSource) {
        const label = document.createElement("button");
        label.type = "button";
        label.className = "citation-reference document-citation";
        label.dataset.document = String(number);
        label.dataset.turn = String(turnIndex);
        label.title = documentSource.name;
        label.setAttribute("aria-label", `Open user-provided document ${documentSource.name}`);
        label.textContent = match[0];
        container.append(label);
      } else {
        container.append(document.createTextNode(match[0]));
      }
    } else {
      const source = state.debate?.evidence?.sources?.find((item) => item.number === number);
      const url = source && safeHttpUrl(source.url);
      if (source && url) {
        const link = document.createElement("a");
        link.className = "citation-link";
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.dataset.source = String(number);
        link.dataset.turn = String(turnIndex);
        link.title = source.title || url;
        link.textContent = match[0];
        container.append(link);
      } else {
        container.append(document.createTextNode(match[0]));
      }
    }
    cursor = match.index + match[0].length;
  }
  container.append(document.createTextNode(text.slice(cursor)));
}

function makeTurnButton(action, index, label) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.action = action;
  button.dataset.turn = String(index);
  button.textContent = label;
  return button;
}

function renderConversation() {
  const conversation = state.debate?.conversation || [];
  const turns = conversation.map((message, index) => {
    const mascot = mascotForMessage(message, index);
    const article = document.createElement("article");
    article.className = "conversation-turn";
    article.dataset.mascot = mascot.id;
    article.dataset.team = message.persona?.team || "";
    article.dataset.turn = String(index);

    const header = document.createElement("div");
    header.className = "turn-header";
    const identity = document.createElement("div");
    identity.className = "turn-identity";
    const name = document.createElement("span");
    name.className = "turn-name";
    name.textContent = message.persona?.name || "Debater";
    const stance = document.createElement("span");
    stance.className = "turn-stance";
    stance.textContent = `${message.persona?.position || ""} · ${message.persona?.stance || "BALANCE"}`;
    const provider = document.createElement("span");
    provider.className = "turn-provider";
    provider.textContent = message.providerLabel || message.provider || "";
    identity.append(name, stance, provider);

    const actions = document.createElement("div");
    actions.className = "turn-actions";
    actions.append(
      makeTurnButton("regenerate", index, "↻ REGENERATE"),
      makeTurnButton("quote", index, "QUOTE & RESPOND"),
    );
    header.append(identity, actions);

    const text = document.createElement("p");
    text.className = "turn-text";
    appendCitedText(text, String(message.text || ""), index);
    article.append(header, text);
    return article;
  });
  elements.conversation.replaceChildren(...turns);
}

function renderVerdict() {
  const audit = state.debate?.audit;
  const humanVerdict = state.debate?.humanVerdict;
  if (!audit && !humanVerdict) {
    elements.verdict.hidden = true;
    return;
  }
  const content = [];
  if (audit) {
    const heading = document.createElement("h2");
    heading.textContent = `THE COURT FINDS: ${audit.verdict || "Unclear"}`;
    const summary = document.createElement("p");
    summary.textContent = audit.summary || "The evidence did not support a clear summary.";
    const confidence = document.createElement("p");
    confidence.textContent = `Confidence: ${audit.confidence || "Low"}`;
    content.push(heading, summary, confidence);
  }

  if (humanVerdict) {
    const humanHeading = document.createElement("h2");
    humanHeading.textContent = `THE HUMAN JUDGE RULES: ${humanVerdict.decision}`;
    content.push(humanHeading);
    if (humanVerdict.reason) {
      const humanReason = document.createElement("p");
      humanReason.textContent = humanVerdict.reason;
      content.push(humanReason);
    }
  }

  if (audit && state.debate?.evidence?.searchUnavailable) {
    const searchNote = document.createElement("p");
    searchNote.className = "audit-stale";
    searchNote.textContent = "Live web search was unavailable for this Gemini configuration. This hearing has no live web citations; verify current claims independently.";
    content.push(searchNote);
  }

  if (audit && state.auditNeedsRefresh) {
    const stale = document.createElement("p");
    stale.className = "audit-stale";
    stale.textContent = "A turn was updated; this audit reflects the original conversation.";
    content.push(stale);
  }

  if (audit?.claims?.length) {
    const claimsHeading = document.createElement("p");
    claimsHeading.className = "eyebrow";
    claimsHeading.textContent = "CLAIMS REVIEWED";
    const claims = document.createElement("ul");
    const turnIndex = Math.max(0, (state.debate?.conversation?.length || 1) - 1);
    for (const claim of audit.claims) {
      const item = document.createElement("li");
      item.append(document.createTextNode(`${claim.status}: ${claim.claim} — ${claim.reasoning}`));
      const sourceNumbers = Array.isArray(claim.sourceNumbers) ? claim.sourceNumbers : [];
      const documentNumbers = Array.isArray(claim.documentNumbers) ? claim.documentNumbers : [];
      if (sourceNumbers.length || documentNumbers.length) {
        item.append(document.createTextNode(" Evidence: "));
        for (const number of sourceNumbers) {
          const button = createCitationReference("source", number, turnIndex, `[${number}]`);
          item.append(button, document.createTextNode(" "));
        }
        for (const number of documentNumbers) {
          const documentSource = state.debate?.evidence?.documents?.find((entry) => entry.number === number);
          if (!documentSource) continue;
          const button = createCitationReference("document", number, turnIndex, `[D${number}]`, documentSource.name);
          item.append(button, document.createTextNode(" "));
        }
      }
      claims.append(item);
    }
    content.push(claimsHeading, claims);
  }

  const sources = state.debate?.evidence?.sources || [];
  const documents = state.debate?.evidence?.documents || [];
  if (sources.length || documents.length) {
    const sourcesHeading = document.createElement("p");
    sourcesHeading.className = "eyebrow";
    sourcesHeading.textContent = "EXHIBITS";
    const sourceList = document.createElement("ul");
    sourceList.className = "source-list";
    for (const source of sources) {
      const url = safeHttpUrl(source.url);
      if (!url) continue;
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.source = String(source.number);
      button.dataset.turn = String(Math.max(0, (state.debate?.conversation?.length || 1) - 1));
      button.textContent = `[${source.number}] ${source.title || url}`;
      item.append(button);
      sourceList.append(item);
    }
    for (const documentSource of documents) {
      const item = document.createElement("li");
      const button = createCitationReference(
        "document",
        documentSource.number,
        Math.max(0, (state.debate?.conversation?.length || 1) - 1),
        `[D${documentSource.number}] ${documentSource.name}`,
        documentSource.name,
      );
      item.append(button);
      sourceList.append(item);
    }
    content.push(sourcesHeading, sourceList);
  }
  elements.verdict.replaceChildren(...content);
  elements.verdict.hidden = false;
}

function createCitationReference(kind, number, turnIndex, label, title = "") {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `citation-reference ${kind}-citation`;
  button.dataset[kind] = String(number);
  button.dataset.turn = String(turnIndex);
  button.textContent = label;
  if (title) button.title = title;
  return button;
}

function revealHearingRecord() {
  elements.hearingPanel.hidden = false;
  elements.recordEmpty.hidden = true;
  elements.historyToggle.setAttribute("aria-expanded", "true");
  elements.historyToggle.title = "Hide argument history";
  elements.historyToggle.setAttribute("aria-label", "Hide argument history");
  elements.hearingPanel.scrollIntoView({ behavior: "smooth", block: "start" });
}

function openCourtActions() {
  if (!state.debate?.conversation?.length && !state.activeController) {
    showNotice("The court needs at least one completed testimony before it can rule.");
    return;
  }
  if (state.debate?.closed) {
    showNotice("This case is closed. File a new docket to continue the debate.");
    return;
  }
  elements.courtActionsMain.hidden = false;
  elements.humanVerdictOptions.hidden = true;
  elements.humanVerdictReason.value = "";
  refreshCourtActionAvailability();
  if (!elements.courtActionModal.open) elements.courtActionModal.showModal();
}

function refreshCourtActionAvailability() {
  const hasTestimony = Boolean(state.debate?.conversation?.length);
  const preparingTurn = Boolean(state.activeController && !state.awaitingNext);
  document.querySelector("#rule-by-owl").disabled = !hasTestimony;
  document.querySelector("#regenerate-last").disabled = !hasTestimony || preparingTurn;
  document.querySelector("#quote-last").disabled = !hasTestimony || preparingTurn;
  elements.continueHearing.disabled = !state.awaitingNext || !state.activeController;
  if (!hasTestimony) {
    elements.courtActionStatus.textContent = "The Owl needs testimony to review. The Human Judge can still close the case.";
  } else if (preparingTurn) {
    elements.courtActionStatus.textContent = "A witness is preparing or delivering testimony. Quote and regenerate unlock when it is on the record.";
  } else if (state.awaitingNext) {
    elements.courtActionStatus.textContent = "The record stays open. Continue when ready, or choose a ruling to end the case.";
  } else {
    elements.courtActionStatus.textContent = "The hearing is paused. You can still rule or respond to the last testimony.";
  }
}

function stopDebateForRuling() {
  state.awaitingNext = false;
  state.autoPlay = false;
  elements.nextTurn.disabled = true;
  elements.autoPlay.setAttribute("aria-pressed", "false");
  elements.autoPlay.textContent = "AUTO-PLAY: OFF";
  if (state.activeController) {
    state.endingSession = true;
    state.activeController.abort();
  }
}

async function presentCourtRuling(name, stance, text) {
  elements.interrupt.disabled = true;
  elements.nextTurn.disabled = true;
  elements.progressBar.style.width = "100%";
  const activeSpeaker = document.querySelector(".active-speaker");
  const owlPortrait = "/gemininotebook/assets/kawaii_courtroom_sprites/08_Judge_Owl_Portraits/owl_portrait_01_static_calm.png";
  elements.speakerAvatar.hidden = false;
  elements.speakerFallback.hidden = true;
  elements.speakerAvatar.src = owlPortrait;
  elements.speakerAvatar.alt = "The Honorable Owl presiding over the court";
  elements.speakerName.textContent = name;
  elements.speakerStance.textContent = stance;
  activeSpeaker.dataset.mascot = "owl";
  activeSpeaker.dataset.team = "";
  activeSpeaker.classList.remove("is-interrupted");
  const dialogueCard = document.querySelector(".dialogue-card");
  dialogueCard.dataset.mascot = "owl";
  delete dialogueCard.dataset.team;
  elements.turnIndicator.textContent = "RULING";
  updateBenchSprites("");
  elements.liveStatus.textContent = `${name} has considered the testimony:`;
  elements.hearingLabel.textContent = "RULING IN PROGRESS";
  elements.hearingState.textContent = "THE COURT IS DELIVERING ITS JUDGMENT";
  setPhase("debating");
  await typewriteTestimony(text);
  elements.hearingLabel.textContent = "CASE CLOSED";
  elements.hearingState.textContent = "JUDGMENT ENTERED IN THE RECORD";
  setPhase("complete");
}

async function askOwlToRule() {
  if (!state.debate?.conversation?.length || !state.debate.evidence) return;
  elements.courtActionModal.close();
  stopDebateForRuling();
  setPhase("auditing");
  elements.liveStatus.textContent = "The Owl is reviewing the testimony and evidence...";
  elements.hearingLabel.textContent = "THE OWL IS DELIBERATING";
  elements.hearingState.textContent = "THE COURT IS REVIEWING THE RECORD";
  try {
    const form = new FormData();
    form.set("topic", state.debate.topic || state.topic);
    form.set("conversation", JSON.stringify(state.debate.conversation.slice(-MAX_CONTEXT_TURNS)));
    form.set("evidence", JSON.stringify(state.debate.evidence));
    const response = await fetch("/api/judge", {
      method: "POST",
      headers: {
        ...(elements.accessCode.value ? { "x-app-access-token": elements.accessCode.value } : {}),
      },
      body: form,
      cache: "no-store",
      credentials: "same-origin",
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(payload.error || `The Owl could not rule (${response.status}).`);
      error.status = payload.status || response.status;
      throw error;
    }
    state.debate.audit = payload.audit;
    state.debate.humanVerdict = null;
    state.debate.closed = true;
    state.auditNeedsRefresh = false;
    renderVerdict();
    revealHearingRecord();
    await presentCourtRuling(
      "THE HONORABLE OWL",
      "THE COURT'S RULING",
      `${payload.audit.verdict || "Unclear"}: ${payload.audit.summary || "The evidence did not support a clear conclusion."}`,
    );
  } catch (error) {
    elements.liveStatus.textContent = error.message || "The Owl could not complete its ruling.";
    elements.hearingLabel.textContent = "RULING PAUSED";
    elements.hearingState.textContent = "THE CLERK NEEDS ATTENTION";
    if (error.status === 429 || error.status === 401 || error.status === 403) {
      triggerOwl("api", "The provider could not complete the ruling. Check its account status; the key remains private.");
    }
    setPhase("error");
  } finally {
    state.endingSession = false;
  }
}

async function recordHumanVerdict(decision) {
  const reason = elements.humanVerdictReason.value.trim();
  elements.courtActionModal.close();
  stopDebateForRuling();
  if (!state.debate) {
    state.debate = {
      topic: state.topic,
      conversation: [],
      evidence: { text: "", sources: [], documents: [] },
      audit: null,
    };
  }
  state.debate.humanVerdict = { decision, reason };
  state.debate.closed = true;
  renderVerdict();
  revealHearingRecord();
  await presentCourtRuling(
    "THE HUMAN JUDGE",
    "FINAL RULING",
    `The Human Judge rules: ${decision}.${reason ? ` ${reason}` : ""}`,
  );
  state.endingSession = false;
}

function renderDebateResult(result) {
  finishTestimony();
  state.debate = result;
  state.awaitingNext = false;
  state.auditNeedsRefresh = false;
  elements.caseTitle.textContent = result.topic || state.topic;
  elements.hearingLabel.textContent = "HEARING COMPLETE";
  elements.hearingState.textContent = "THE RECORD IS COMPLETE";
  elements.liveStatus.textContent = "The clerk has entered the evidence audit into the record.";
  elements.progressBar.style.width = "100%";
  elements.interrupt.disabled = true;
  elements.nextTurn.disabled = true;
  renderConversation();
  renderVerdict();
  const lastTurn = Math.max(0, (result.conversation || []).length - 1);
  const lastMessage = result.conversation?.[lastTurn];
  setSpeaker(lastTurn, { stance: lastMessage?.persona?.stance || "HEARING COMPLETE" });
  setPhase("complete");
}

function updateProgress(payload) {
  const message = payload.message || "";
  const detail = payload.detail || "The clerk is preparing the hearing...";
  elements.liveStatus.textContent = detail;
  if (message !== "agent") state.progressCount = Math.min(state.progressCount + 1, 5);
  elements.progressBar.style.width = `${Math.max(7, state.progressCount * 18)}%`;
  elements.hearingLabel.textContent = "HEARING IN SESSION";
  elements.hearingState.textContent = "TESTIMONY IS IN PROGRESS";
  if (message === "agent" && /is composing/i.test(detail)) {
    const index = state.speakerCount++;
    const mascot = mascots.find((item) => detail.toLowerCase().includes(item.name.toLowerCase()));
    setSpeaker(index, { mascotId: mascot?.id, stance: "COMPOSING TESTIMONY" });
    setPhase("debating");
    elements.interrupt.disabled = false;
  } else if (message === "research" || message === "sources" || message === "audit") {
    setPhase(message === "audit" ? "auditing" : "researching");
  }
}

async function continueDebate() {
  if (!state.awaitingNext || !state.debateId || !state.activeController) return;
  state.awaitingNext = false;
  elements.nextTurn.disabled = true;
  elements.liveStatus.textContent = "The next witness is being called...";
  elements.hearingLabel.textContent = state.autoPlay ? "AUTO-PLAY IS ON" : "CALLING NEXT WITNESS";
  const form = new FormData();
  form.set("debateId", state.debateId);
  form.set("turn", String(state.streamTurn));
  form.set("conversation", JSON.stringify((state.debate?.conversation || []).slice(-MAX_CONTEXT_TURNS)));
  if (state.nextMascotId) {
    form.set("mascotId", state.nextMascotId);
    state.nextMascotId = "";
  }
  try {
    const response = await fetch("/api/continue", {
      method: "POST",
      headers: {
        ...(elements.accessCode.value ? { "x-app-access-token": elements.accessCode.value } : {}),
      },
      body: form,
      cache: "no-store",
      credentials: "same-origin",
      signal: state.activeController.signal,
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || `The next turn could not start (${response.status}).`);
  } catch (error) {
    if (error.name === "AbortError") return;
    elements.liveStatus.textContent = error.message || "The next turn could not start.";
    elements.hearingLabel.textContent = "HEARING PAUSED";
    setPhase("error");
  }
}

async function addLiveTurn(payload) {
  if (!state.debate) {
    state.debate = {
      topic: state.topic,
      conversation: [],
      evidence: payload.evidence,
      audit: null,
    };
  }
  const index = state.debate.conversation.length;
  state.streamTurn += 1;
  if (payload.evidence) state.debate.evidence = payload.evidence;
  state.debate.conversation.push(payload.message);
  const mascot = mascotForMessage(payload.message, index);
  if (state.calledMascotId === mascot.id) state.calledMascotId = "";
  setSpeaker(index, {
    mascotId: mascot.id,
    team: payload.message.persona?.team,
    stance: payload.message.persona?.stance,
  });
  elements.liveStatus.textContent = `${mascot.name} delivers testimony:`;
  renderConversation();
  await typewriteTestimony(payload.message.text || "", state.activeController?.signal, mascot.id);
  elements.interrupt.disabled = true;
  if (payload.nextAvailable) {
    state.awaitingNext = true;
    elements.nextTurn.disabled = false;
    elements.hearingLabel.textContent = state.autoPlay ? "AUTO-PLAY IS ON" : "WAITING FOR YOUR CUE";
    if (state.autoPlay) {
      void continueDebate();
    } else {
      elements.liveStatus.textContent = `${mascot.name} has finished. Choose NEXT ARGUMENT when you're ready.`;
      elements.hearingState.textContent = "WAITING FOR THE JUDGE";
      setPhase("paused");
    }
  } else {
    state.awaitingNext = false;
    elements.nextTurn.disabled = true;
  }
  if (elements.courtActionModal.open) refreshCourtActionAvailability();
}

async function parseSseFrame(frame) {
  const event = frame.match(/^event:\s*(.+)$/m)?.[1]?.trim();
  const data = frame.split(/\r?\n/).filter((line) => line.startsWith("data:")).map((line) => line.slice(5).trim()).join("\n");
  if (!event || !data) return;
  const payload = JSON.parse(data);
  if (event === "session") state.debateId = payload.id;
  if (event === "progress") updateProgress(payload);
  if (event === "turn") await addLiveTurn(payload);
  if (event === "result") renderDebateResult(payload);
  if (event === "error") {
    if (payload.status === 429 || payload.status === 401 || payload.status === 403 || /invalid.*key|key.*rejected/i.test(payload.error || "")) {
      triggerOwl("api", "API credentials or usage limits stopped this testimony. Check the provider console; no key is shown here.");
    }
    const error = new Error(payload.error || "The court service could not complete the hearing.");
    error.status = payload.status;
    error.code = payload.code;
    throw error;
  }
}

function resetHearing(topic) {
  state.topic = topic;
  state.debate = null;
  state.activeDocumentFiles = new Map();
  state.debateId = "";
  state.streamTurn = 0;
  state.awaitingNext = false;
  state.nextMascotId = "";
  state.autoPlay = false;
  state.progressCount = 0;
  state.speakerCount = 0;
  state.auditNeedsRefresh = false;
  state.interrupted = false;
  stopTestimony();
  state.debate = null;
  elements.caseTitle.textContent = topic;
  elements.conversation.replaceChildren();
  elements.verdict.replaceChildren();
  elements.verdict.hidden = true;
  elements.hearingPanel.hidden = true;
  elements.recordEmpty.hidden = false;
  elements.historyToggle.setAttribute("aria-expanded", "false");
  elements.historyToggle.title = "Open argument history";
  elements.historyToggle.setAttribute("aria-label", "Open argument history");
  elements.liveStatus.textContent = "Connecting to the evidence desk...";
  elements.progressBar.style.width = "4%";
  elements.hearingLabel.textContent = "HEARING IN SESSION";
  elements.hearingState.textContent = "THE RECORD IS BEING OPENED";
  elements.turnIndicator.textContent = "NO. 00";
  elements.interrupt.disabled = true;
  elements.nextTurn.disabled = true;
  elements.autoPlay.setAttribute("aria-pressed", "false");
  elements.autoPlay.textContent = "AUTO-PLAY: OFF";
  setSpeaker(0, { stance: "AWAITING TESTIMONY" });
}

async function startDebate(event) {
  event.preventDefault();
  const topic = elements.topic.value.trim();
  const userText = elements.userNotes.value.trim();
  const limits = getUploadLimits();
  if (topic.length < 8 || topic.length > 500) {
    setDocketError("Enter a case topic between 8 and 500 characters.");
    elements.topic.focus();
    return;
  }
  if (userText.length > limits.maxUserNotesChars) {
    setDocketError(`Your typed notes must be ${limits.maxUserNotesChars.toLocaleString()} characters or fewer.`);
    elements.userNotes.focus();
    return;
  }
  if (!state.config) {
    setDocketError(state.configError || "The court service is unavailable. Refresh and try again.");
    return;
  }
  if (!(state.config.providers || []).length) {
    setDocketError("No AI provider is configured. Add the provider's API key variables to the server's .env file; never paste keys into this page.");
    return;
  }

  const requestedMascotId = state.calledMascotId;
  const submittedFiles = [...state.selectedFiles];
  resetHearing(topic);
  const documentNumberOffset = userText ? 1 : 0;
  state.activeDocumentFiles = new Map(
    submittedFiles.map((file, index) => [index + documentNumberOffset + 1, file]),
  );
  elements.fileCase.disabled = true;
  elements.fileCase.textContent = "CALLING THE WITNESSES...";
  elements.docketModal.close();
  hideNotice();
  const hasImages = state.selectedFiles.some((file) => /\.(png|jpe?g|webp)$/i.test(file.name));
  elements.liveStatus.textContent = hasImages
    ? "Reading printed English text from your images on the court server..."
    : state.selectedFiles.length || userText
      ? "Preparing your user-provided case materials..."
      : "Gathering available evidence...";
  setPhase("researching");

  try {
    const form = new FormData();
    form.set("topic", topic);
    form.set("userText", userText);
    for (const file of state.selectedFiles) {
      form.append("documents", file, file.name);
    }
    if (requestedMascotId) form.set("requestedMascotId", requestedMascotId);
    state.calledMascotId = "";
    updateBenchSprites("");
    state.activeController = new AbortController();
    const response = await fetch("/api/debate", {
      method: "POST",
      headers: {
        ...(elements.accessCode.value ? { "x-app-access-token": elements.accessCode.value } : {}),
      },
      body: form,
      cache: "no-store",
      credentials: "same-origin",
      signal: state.activeController.signal,
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      const error = new Error(payload.error || `The hearing could not start (${response.status}).`);
      error.status = payload.status || response.status;
      error.code = payload.code;
      throw error;
    }
    if (!response.body) throw new Error("Streaming is unavailable in this browser.");

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    while (true) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
      const frames = buffer.split(/\r?\n\r?\n/);
      buffer = frames.pop() || "";
      for (const frame of frames) await parseSseFrame(frame);
      if (done) break;
    }
    if (buffer.trim()) await parseSseFrame(buffer);
  } catch (error) {
    if (error.name === "AbortError" && state.endingSession) {
      elements.interrupt.disabled = true;
    } else if (error.name === "AbortError") {
      state.awaitingNext = false;
      elements.nextTurn.disabled = true;
      elements.liveStatus.textContent = "The judge has interrupted the testimony. The current provider request was canceled.";
      elements.hearingLabel.textContent = "TESTIMONY INTERRUPTED";
      elements.hearingState.textContent = "THE COURT HAS CALLED ORDER";
      setSpeaker(state.activeSpeaker, { interrupted: true, stance: "INTERRUPTED BY THE JUDGE" });
      setPhase("paused");
    } else if ([400, 413, 415, 422].includes(error.status) && !state.debate?.conversation?.length) {
      setDocketError(error.message || "The case materials could not be read.");
      if (!elements.docketModal.open) elements.docketModal.showModal();
      elements.hearingLabel.textContent = "MATERIALS NEED ATTENTION";
      elements.hearingState.textContent = "THE CLERK NEEDS ATTENTION";
      setPhase("ready");
    } else {
      elements.liveStatus.textContent = error.message || "The hearing could not be completed.";
      elements.hearingLabel.textContent = "HEARING PAUSED";
      elements.hearingState.textContent = "THE CLERK NEEDS ATTENTION";
      if (error.status === 429 || error.status === 401 || error.status === 403 || /invalid.*key|key.*rejected/i.test(error.message || "")) {
        triggerOwl("api", "The provider rejected the key or reached its limit. Check its console for account status.");
      } else if (error instanceof TypeError && !navigator.onLine) {
        triggerOwl("offline", "The court network is unavailable. The Owl recommends checking your connection.");
      }
      setPhase("error");
    }
  } finally {
    state.activeController = null;
    elements.fileCase.disabled = false;
    elements.fileCase.innerHTML = 'FILE THE CASE <span aria-hidden="true">→</span>';
    elements.interrupt.disabled = true;
  }
}

async function regenerateTurn(index, steering = "", targetMascotId, responseStance = "", appendResponse = false) {
  if (state.debate?.closed) {
    showNotice("This case is closed. File a new docket before calling for more testimony.");
    return;
  }
  const message = state.debate?.conversation?.[appendResponse ? index - 1 : index];
  if (!message) return;
  const targetMascot = mascotById(targetMascotId || message.persona?.mascotId || mascotAt(index).id);
  const speakerProvider = state.config?.providers?.find((provider) => provider.id === "nvidia")
    || state.config?.providers?.find((provider) => provider.id === message.provider)
    || state.config?.providers?.[0];
  const turnIndex = appendResponse ? state.debate.conversation.length : index;
  const contextStart = Math.max(0, turnIndex - MAX_CONTEXT_TURNS);
  const contextEnd = appendResponse ? turnIndex : turnIndex + 1;
  const conversationContext = state.debate.conversation.slice(contextStart, contextEnd);
  const buttons = elements.conversation.querySelectorAll(appendResponse ? "button[data-action]" : `[data-turn="${index}"]`);
  buttons.forEach((button) => { button.disabled = true; });
  const originalPhase = state.phase;
  setPhase("regenerating");
  setSpeaker(turnIndex, {
    mascotId: targetMascot.id,
    team: targetMascot.id === "ignis" || targetMascot.id === "bunny" || targetMascot.id === "shell" ? "pro" : "con",
    secondary: true,
    stance: responseStance ? responseStance.toUpperCase() : steering ? "RESPONDING TO YOUR POINT" : "RECONSIDERING TESTIMONY",
  });
  elements.liveStatus.textContent = steering ? "The witness is addressing your quoted point..." : "The witness is preparing a new response...";
  try {
    const form = new FormData();
    form.set("topic", state.debate.topic);
    form.set("messageIndex", String(turnIndex - contextStart));
    form.set("turnNumber", String(turnIndex + 1));
    form.set("conversation", JSON.stringify(conversationContext));
    form.set("evidence", JSON.stringify(state.debate.evidence));
    form.set("provider", speakerProvider?.id || message.provider);
    form.set("model", speakerProvider?.defaultModel || message.model);
    form.set("personaId", targetMascot.personaId);
    if (steering) form.set("steering", steering);
    if (responseStance) form.set("responseStance", responseStance);
    if (appendResponse) form.set("appendResponse", "true");

    const response = await fetch("/api/regenerate", {
      method: "POST",
      headers: {
        ...(elements.accessCode.value ? { "x-app-access-token": elements.accessCode.value } : {}),
      },
      body: form,
      cache: "no-store",
      credentials: "same-origin",
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(payload.error || `The response could not be generated (${response.status}).`);
      error.status = payload.status || response.status;
      error.code = payload.code;
      throw error;
    }
    if (appendResponse) state.debate.conversation.push(payload.message);
    else state.debate.conversation[index] = payload.message;
    if (state.calledMascotId === targetMascot.id) state.calledMascotId = "";
    updateBenchSprites(targetMascot.id);
    state.auditNeedsRefresh = true;
    renderConversation();
    renderVerdict();
    setSpeaker(turnIndex, {
      mascotId: targetMascot.id,
      team: targetMascot.id === "ignis" || targetMascot.id === "bunny" || targetMascot.id === "shell" ? "pro" : "con",
      secondary: true,
      stance: responseStance ? responseStance.toUpperCase() : steering ? "RESPONDING TO YOUR POINT" : "RECONSIDERING TESTIMONY",
    });
    elements.hearingLabel.textContent = "TESTIMONY IS IN PROGRESS";
    elements.hearingState.textContent = "THE WITNESS HAS THE FLOOR";
    elements.liveStatus.textContent = `${targetMascot.name} is addressing the quoted point:`;
    await typewriteTestimony(payload.message.text || "", undefined, targetMascot.id);
    elements.hearingLabel.textContent = "RESPONSE COMPLETE";
    elements.hearingState.textContent = "THE COURT AWAITS YOUR NEXT MOVE";
    elements.liveStatus.textContent = `${targetMascot.name}'s response is entered in the record.`;
    setPhase("complete");
  } catch (error) {
    if (state.calledMascotId === targetMascot.id) state.calledMascotId = "";
    updateBenchSprites(state.debate?.conversation?.[state.activeSpeaker]?.persona?.mascotId || "");
    elements.liveStatus.textContent = error.message || "The response could not be generated.";
    if (error.status === 429 || error.status === 401 || error.status === 403 || /invalid.*key|key.*rejected/i.test(error.message || "")) {
      triggerOwl("api", "A provider key was rejected or its usage limit was reached. The key stays private.");
    }
    setPhase(originalPhase === "complete" ? "complete" : "error");
  } finally {
    const queuedMascotId = state.calledMascotId;
    if (queuedMascotId && queuedMascotId !== targetMascot.id && state.debate?.conversation?.length) {
      state.calledMascotId = "";
      window.setTimeout(() => callMascot(queuedMascotId), 0);
    }
  }
}

function callMascot(mascotId) {
  if (state.debate?.closed) {
    showNotice("This case is closed. File a new docket before calling another witness.");
    return;
  }
  const mascot = mascotById(mascotId);
  const team = ["ignis", "bunny", "shell"].includes(mascot.id) ? "pro" : "con";
  if (state.phase === "regenerating") {
    state.calledMascotId = mascot.id;
    updateBenchSprites("");
    elements.liveStatus.textContent = `${mascot.name} is queued to speak next.`;
    return;
  }
  state.calledMascotId = mascot.id;
  updateBenchSprites("");

  if (state.activeController) {
    state.nextMascotId = mascot.id;
    if (state.awaitingNext) {
      elements.liveStatus.textContent = `${mascot.name} is called to speak next.`;
      void continueDebate();
    } else {
      elements.liveStatus.textContent = `${mascot.name} is queued to speak next.`;
    }
    return;
  }
  if (!state.debate?.conversation?.length) {
    setSpeaker(0, { mascotId: mascot.id, team, stance: "CALLED TO OPEN" });
    elements.liveStatus.textContent = `${mascot.name} will open the next hearing. File a docket to begin.`;
    return;
  }
  void regenerateTurn(
    state.debate.conversation.length,
    "The judge has called you to add one distinct, topic-specific argument to the hearing.",
    mascot.id,
    "",
    true,
  );
}

function openQuoteForm(index, selectedText) {
  const message = state.debate?.conversation?.[index];
  if (!message) return;
  if (state.debate.closed) {
    showNotice("This case is closed. File a new docket before calling for another response.");
    return;
  }
  state.quoteTurn = index;
  state.quoteText = String(selectedText || message.text || "").trim().slice(0, 800);
  const mascot = mascotForMessage(message, index);
  elements.quoteTarget.value = mascot.id;
  elements.quoteStance.value = "In Favor";
  elements.quotedText.textContent = `“${state.quoteText}${(selectedText || message.text || "").length > 800 ? "…" : ""}”`;
  elements.steering.value = "";
  elements.quoteError.hidden = true;
  elements.quoteError.textContent = "";
  elements.quoteModal.showModal();
  window.setTimeout(() => elements.steering.focus(), 0);
}

function showCitation(number, turnIndex) {
  const source = state.debate?.evidence?.sources?.find((item) => item.number === number);
  const url = source && safeHttpUrl(source.url);
  if (!source || !url) return;
  clearCitationPreview();
  const mascot = mascotForMessage(state.debate?.conversation?.[turnIndex], turnIndex);
  setMascotImage(elements.citationAvatar, elements.citationFallback, mascot, "t6");
  elements.citationAvatar.alt = `${mascot.name} looking up at the cited source`;
  elements.citationFrame.title = "Cited webpage preview";
  elements.citationImage.alt = "Cited image source";
  elements.citationKind.textContent = "EXHIBIT · WEB SOURCE IN THE RECORD";
  elements.citationTitle.textContent = source.title || "Cited source";
  const parsedUrl = new URL(url);
  elements.citationHost.textContent = parsedUrl.hostname;
  elements.citationUrlDisplay.textContent = `${parsedUrl.host}${parsedUrl.pathname}`.slice(0, 180);
  const message = state.debate.conversation?.[turnIndex];
  const speaker = message?.persona?.name || mascot.name;
  elements.citationSpeaker.textContent = `${speaker.toUpperCase()} · ${message?.persona?.stance || "TESTIMONY"}`;
  elements.citationContext.textContent = `Exhibit [${number}] was cited in ${speaker}'s testimony. The available source excerpt appears below; the publisher may block the in-app preview.`;
  const excerpt = typeof source.snippet === "string" ? source.snippet.trim() : "";
  elements.citationExcerpt.textContent = excerpt ? `Source excerpt: “${excerpt}”` : "";
  elements.citationExcerpt.hidden = !excerpt;
  elements.citationLink.href = url;
  elements.citationLink.textContent = "OPEN ORIGINAL ↗";
  elements.citationLink.hidden = false;
  elements.citationLink.removeAttribute("download");
  elements.citationFrame.hidden = false;
  elements.citationFrame.src = "about:blank";
  elements.citationImage.hidden = true;
  elements.citationDocumentPreview.hidden = true;
  elements.citationPreviewNote.textContent = "Some publishers block in-app previews. Read the source excerpt or use OPEN ORIGINAL for the full page.";
  const imageUrl = /\.(?:png|jpe?g|gif|webp|avif)(?:$|[?#])/i.test(url);
  if (imageUrl) {
    elements.citationFrame.hidden = true;
    elements.citationImage.hidden = false;
    elements.citationImage.src = url;
    elements.citationPreviewNote.hidden = true;
  } else {
    elements.citationPreviewNote.hidden = false;
    elements.citationFrame.src = url;
  }
  elements.citationModal.showModal();
}

function showDocumentCitation(number, turnIndex) {
  const documentSource = state.debate?.evidence?.documents?.find((item) => item.number === number);
  if (!documentSource) return;
  clearCitationPreview();
  const mascot = mascotForMessage(state.debate?.conversation?.[turnIndex], turnIndex);
  setMascotImage(elements.citationAvatar, elements.citationFallback, mascot, "t6");
  elements.citationAvatar.alt = `${mascot.name} looking up at the cited document`;
  elements.citationKind.textContent = "EXHIBIT · USER-PROVIDED DOCUMENT";
  elements.citationTitle.textContent = documentSource.name || `User document D${number}`;
  elements.citationHost.textContent = "LOCAL CASE MATERIAL";
  elements.citationUrlDisplay.textContent = `[D${number}] ${documentSource.name || "User-provided document"}`.slice(0, 180);
  const message = state.debate.conversation?.[turnIndex];
  const speaker = message?.persona?.name || mascot.name;
  elements.citationSpeaker.textContent = `${speaker.toUpperCase()} · ${message?.persona?.stance || "TESTIMONY"}`;
  elements.citationContext.textContent = `User-provided exhibit [D${number}] was cited in ${speaker}'s testimony. The extracted text is shown below; the original file is available when supported.`;
  const documentText = typeof documentSource.text === "string" ? documentSource.text : "";
  elements.citationExcerpt.textContent = documentText;
  elements.citationExcerpt.hidden = !documentText;
  elements.citationFrame.hidden = true;
  elements.citationImage.hidden = true;
  elements.citationDocumentPreview.hidden = false;
  elements.citationDocumentText.textContent = documentText || "No readable text was extracted from this document.";
  elements.citationPreviewNote.hidden = true;
  elements.citationLink.hidden = true;
  elements.citationLink.removeAttribute("download");

  const file = state.activeDocumentFiles.get(number);
  if (file) {
    const objectUrl = URL.createObjectURL(file);
    state.citationObjectUrl = objectUrl;
    const lowerName = file.name.toLowerCase();
    const isPdf = lowerName.endsWith(".pdf");
    const isImage = /\.(png|jpe?g|webp)$/.test(lowerName);
    const isDocx = lowerName.endsWith(".docx");
    elements.citationLink.href = objectUrl;
    elements.citationLink.hidden = false;
    if (isDocx) {
      elements.citationLink.textContent = "DOWNLOAD ORIGINAL ↗";
      elements.citationLink.download = file.name;
    } else {
      elements.citationLink.textContent = "OPEN ORIGINAL ↗";
    }

    if (isPdf) {
      elements.citationDocumentPreview.hidden = true;
      elements.citationFrame.hidden = false;
      elements.citationFrame.title = `${file.name} PDF preview`;
      elements.citationFrame.src = objectUrl;
      elements.citationPreviewNote.textContent = "If the PDF preview is unavailable, use OPEN ORIGINAL to view it in a new tab.";
      elements.citationPreviewNote.hidden = false;
    } else if (isImage) {
      elements.citationDocumentPreview.hidden = true;
      elements.citationImage.hidden = false;
      elements.citationImage.alt = `User-provided image ${file.name}`;
      elements.citationImage.src = objectUrl;
    }
  }
  elements.citationModal.showModal();
}

function clearCitationPreview() {
  elements.citationFrame.src = "about:blank";
  elements.citationImage.removeAttribute("src");
  elements.citationDocumentText.textContent = "";
  elements.citationDocumentPreview.hidden = true;
  if (state.citationObjectUrl) {
    URL.revokeObjectURL(state.citationObjectUrl);
    state.citationObjectUrl = "";
  }
}

async function playGavelSound() {
  const AudioContextType = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextType) {
    showNotice("The gavel landed, but this browser does not support Web Audio.");
    return;
  }
  try {
    audioContext ||= new AudioContextType();
    if (audioContext.state === "suspended") await audioContext.resume();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const now = audioContext.currentTime;
    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(145, now);
    oscillator.frequency.exponentialRampToValueAtTime(48, now + 0.13);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.34, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.19);
  } catch (error) {
    showNotice(`The gavel landed, but its sound could not play: ${error.message}`);
  }
}

function callCourtToOrder() {
  elements.stage.classList.remove("shaking");
  elements.gavel.classList.remove("is-slammed");
  void elements.stage.offsetWidth;
  elements.stage.classList.add("shaking");
  elements.gavel.classList.add("is-slammed");
  window.setTimeout(() => {
    elements.stage.classList.remove("shaking");
    elements.gavel.classList.remove("is-slammed");
  }, 240);
  gavelStrikes = gavelStrikes.filter((time) => Date.now() - time < 5000);
  gavelStrikes.push(Date.now());
  if (gavelStrikes.length >= 3) {
    triggerOwl("abuse", "Three slams in five seconds? The court requests a gentler hand.");
    gavelStrikes = [];
  }
  state.autoPlay = false;
  elements.autoPlay.setAttribute("aria-pressed", "false");
  elements.autoPlay.textContent = "AUTO-PLAY: OFF";
  updateBenchSprites(undefined, true);
  if (state.phase === "debating" && state.activeController) {
    finishTestimony();
    setSpeaker(state.activeSpeaker, { interrupted: true, stance: "INTERRUPTED" });
    elements.liveStatus.textContent = "The judge has called for order. The hearing remains open until a ruling is chosen.";
  }
  void playGavelSound();
  if (state.activeController || state.debate?.conversation?.length) openCourtActions();
}

function interruptHearing() {
  if (state.phase !== "debating" || !state.activeController) return;
  callCourtToOrder();
  elements.interrupt.disabled = true;
}

function animateGavelDrop(dx, startY) {
  let y = Math.max(0, startY);
  let velocity = 0;
  let previous = performance.now();
  const drop = (now) => {
    const elapsed = Math.min((now - previous) / 1000, 0.04);
    previous = now;
    velocity += 1600 * elapsed;
    y += velocity * elapsed;
    if (y >= 46) {
      elements.gavel.style.transform = `translate(${dx}px, 46px) rotate(34deg)`;
      callCourtToOrder();
      elements.gavel.classList.add("returning");
      window.setTimeout(() => {
        elements.gavel.style.transform = "";
        elements.gavel.classList.remove("returning");
      }, 190);
      return;
    }
    elements.gavel.style.transform = `translate(${dx}px, ${y}px) rotate(${Math.min(34, 8 + y / 2)}deg)`;
    requestAnimationFrame(drop);
  };
  requestAnimationFrame(drop);
}

function setupGavel() {
  const image = elements.gavel.querySelector("img");
  const fallbackImage = () => { image.hidden = true; };
  image.onerror = fallbackImage;
  image.onload = () => { image.hidden = false; };
  if (image.complete && !image.naturalWidth) fallbackImage();
  elements.gavel.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    gavelDragged = false;
    gavelDrag = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, dy: 0 };
    elements.gavel.setPointerCapture(event.pointerId);
  });
  elements.gavel.addEventListener("pointermove", (event) => {
    if (!gavelDrag || gavelDrag.id !== event.pointerId) return;
    gavelDrag.dx = Math.max(-100, Math.min(100, event.clientX - gavelDrag.x));
    gavelDrag.dy = Math.max(-50, Math.min(50, event.clientY - gavelDrag.y));
    if (Math.abs(gavelDrag.dx) + Math.abs(gavelDrag.dy) > 8) gavelDragged = true;
    elements.gavel.style.transform = `translate(${gavelDrag.dx}px, ${gavelDrag.dy}px) rotate(${Math.max(-25, Math.min(25, gavelDrag.dx / 3))}deg)`;
  });
  elements.gavel.addEventListener("pointerup", (event) => {
    if (!gavelDrag || gavelDrag.id !== event.pointerId) return;
    const { dx, dy } = gavelDrag;
    gavelDrag = null;
    if (gavelDragged) {
      animateGavelDrop(dx, dy);
      window.setTimeout(() => { gavelDragged = false; }, 250);
    }
  });
  elements.gavel.addEventListener("pointercancel", () => {
    gavelDrag = null;
    gavelDragged = false;
    elements.gavel.style.transform = "";
  });
  elements.gavel.addEventListener("click", (event) => {
    if (event.detail === 0 || !gavelDragged) callCourtToOrder();
  });
}

function setupAssetFallbacks() {
  document.querySelectorAll(".bench-person img").forEach((image) => {
    const fallback = image.nextElementSibling;
    const mascot = mascots.find((item) => item.id === image.closest(".bench-person").dataset.mascot) || mascots[0];
    image.onerror = () => {
      image.hidden = true;
      fallback.innerHTML = spriteSvg(mascot, "t1");
      fallback.hidden = false;
    };
    image.onload = () => {
      image.hidden = false;
      fallback.hidden = true;
      fallback.replaceChildren();
    };
    if (image.complete && !image.naturalWidth) image.onerror();
  });

  const tableImage = document.querySelector(".u-table-asset");
  if (tableImage) {
    tableImage.onload = () => tableImage.closest(".tier-table").classList.add("has-art");
    tableImage.onerror = () => { tableImage.hidden = true; };
    if (tableImage.complete && !tableImage.naturalWidth) tableImage.hidden = true;
  }
}

elements.enterCourt.addEventListener("click", revealCourtroom);
elements.loadingScreen.addEventListener("click", (event) => {
  if (event.target === elements.loadingScreen || event.target.classList.contains("loader-wall")) revealCourtroom();
});
elements.newHearing.addEventListener("click", openDocket);
document.querySelector("#project-info-open").addEventListener("click", () => elements.projectInfoModal.showModal());
document.querySelector("#close-project-info").addEventListener("click", () => elements.projectInfoModal.close());
document.querySelector("#close-project-info-footer").addEventListener("click", () => elements.projectInfoModal.close());
elements.projectInfoModal.addEventListener("click", (event) => {
  if (event.target === elements.projectInfoModal) elements.projectInfoModal.close();
});
elements.topic.addEventListener("input", updateTopicCount);
elements.userNotes.addEventListener("input", updateNotesCount);
elements.caseDocuments.addEventListener("change", handleCaseFileSelection);
elements.caseFileList.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  const removeButton = event.target.closest("[data-remove-file]");
  if (!removeButton) return;
  const index = Number(removeButton.dataset.removeFile);
  if (!Number.isSafeInteger(index) || index < 0 || index >= state.selectedFiles.length) return;
  state.selectedFiles.splice(index, 1);
  renderCaseFiles();
  setDocumentStatus(state.selectedFiles.length
    ? `${state.selectedFiles.length} file${state.selectedFiles.length === 1 ? "" : "s"} attached.`
    : "No files attached.");
});
elements.docketForm.addEventListener("submit", startDebate);
document.querySelector("#close-docket").addEventListener("click", () => elements.docketModal.close());
document.querySelector("#cancel-docket").addEventListener("click", () => elements.docketModal.close());

elements.interrupt.addEventListener("click", interruptHearing);
elements.nextTurn.addEventListener("click", () => { void continueDebate(); });
elements.autoPlay.addEventListener("click", () => {
  state.autoPlay = !state.autoPlay;
  elements.autoPlay.setAttribute("aria-pressed", String(state.autoPlay));
  elements.autoPlay.textContent = `AUTO-PLAY: ${state.autoPlay ? "ON" : "OFF"}`;
  if (state.autoPlay && state.awaitingNext) void continueDebate();
});
document.querySelector("#close-court-actions").addEventListener("click", () => elements.courtActionModal.close());
elements.continueHearing.addEventListener("click", () => {
  if (!state.awaitingNext || !state.activeController) return;
  elements.courtActionModal.close();
  void continueDebate();
});
document.querySelector("#rule-by-owl").addEventListener("click", () => { void askOwlToRule(); });
document.querySelector("#rule-by-human").addEventListener("click", () => {
  elements.courtActionsMain.hidden = true;
  elements.humanVerdictOptions.hidden = false;
});
document.querySelector("#back-court-actions").addEventListener("click", () => {
  elements.humanVerdictOptions.hidden = true;
  elements.courtActionsMain.hidden = false;
});
document.querySelector("#regenerate-last").addEventListener("click", () => {
  const index = (state.debate?.conversation?.length || 0) - 1;
  const message = state.debate?.conversation?.[index];
  if (!message) return;
  elements.courtActionModal.close();
  void regenerateTurn(index, "", mascotForMessage(message, index).id);
});
document.querySelector("#quote-last").addEventListener("click", () => {
  const index = (state.debate?.conversation?.length || 0) - 1;
  const message = state.debate?.conversation?.[index];
  if (!message) return;
  elements.courtActionModal.close();
  openQuoteForm(index, String(message.text || ""));
});
elements.humanVerdictOptions.addEventListener("click", (event) => {
  const choice = event.target.closest("button[data-human-verdict]");
  if (choice) void recordHumanVerdict(choice.dataset.humanVerdict);
});
elements.voiceToggle.addEventListener("click", async () => {
  if (state.voiceSfx) {
    state.voiceSfx = false;
    elements.voiceToggle.setAttribute("aria-pressed", "false");
    elements.voiceToggle.textContent = "VOICE SFX: OFF";
    return;
  }
  const AudioContextType = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextType) {
    showNotice("Character voice effects are not supported by this browser.");
    return;
  }
  try {
    if (!audioContext || audioContext.state === "closed") audioContext = new AudioContextType();
    if (audioContext.state === "suspended") await audioContext.resume();
    state.voiceSfx = true;
    elements.voiceToggle.setAttribute("aria-pressed", "true");
    elements.voiceToggle.textContent = "VOICE SFX: ON";
  } catch (error) {
    showNotice(`Character voice effects could not start: ${error.message}`);
  }
});
elements.uiSfxToggle.addEventListener("click", () => {
  state.uiSfx = !state.uiSfx;
  elements.uiSfxToggle.setAttribute("aria-pressed", String(state.uiSfx));
  elements.uiSfxToggle.textContent = `UI SFX: ${state.uiSfx ? "ON" : "OFF"}`;
});

document.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest("button, [role='button']");
  if (button) playButtonSound(button);
}, true);

document.addEventListener("keydown", (event) => {
  if (!(event.target instanceof Element)) return;
  const editor = event.target.closest("input, textarea, [contenteditable='true'], [role='textbox']");
  if (!editor || editor.matches(":disabled, [readonly]") || event.isComposing
    || event.ctrlKey || event.metaKey || event.altKey) return;
  if (editor instanceof HTMLInputElement
    && ["button", "submit", "reset", "checkbox", "radio", "file", "range", "color"].includes(editor.type)) return;
  if (event.key === "Enter") {
    playConfirmationDing();
  } else if (event.key.length === 1 || event.key === "Backspace" || event.key === "Delete") {
    playTypewriterTick();
  }
}, true);
document.addEventListener("submit", playConfirmationDing, true);

const mascotBench = document.querySelector("#mascot-bench");
mascotBench.addEventListener("click", (event) => {
  const person = event.target.closest(".bench-person[data-mascot]");
  if (person) callMascot(person.dataset.mascot);
});
mascotBench.addEventListener("keydown", (event) => {
  const person = event.target.closest(".bench-person[data-mascot]");
  if (person && (event.key === "Enter" || event.key === " ")) {
    event.preventDefault();
    callMascot(person.dataset.mascot);
  }
});

elements.conversation.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const index = Number(button.dataset.turn);
  if (button.dataset.action === "regenerate") void regenerateTurn(index);
  if (button.dataset.action === "quote") openQuoteForm(index);
});

elements.conversation.addEventListener("click", (event) => {
  const documentButton = event.target.closest("button[data-document]");
  if (documentButton) {
    showDocumentCitation(Number(documentButton.dataset.document), Number(documentButton.dataset.turn));
    return;
  }
  const link = event.target.closest("a[data-source]");
  if (!link) return;
  event.preventDefault();
  showCitation(Number(link.dataset.source), Number(link.dataset.turn));
});

elements.verdict.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-source], button[data-document]");
  if (!button) return;
  if (button.dataset.document) {
    showDocumentCitation(Number(button.dataset.document), Number(button.dataset.turn));
  } else {
    showCitation(Number(button.dataset.source), Number(button.dataset.turn));
  }
});

elements.quoteForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const reply = elements.steering.value.trim();
  if (!reply) {
    elements.quoteError.textContent = "Add a question or counterpoint before calling for a response.";
    elements.quoteError.hidden = false;
    elements.steering.focus();
    return;
  }
  const stance = elements.quoteStance.value;
  const targetMascotId = elements.quoteTarget.value;
  const steering = `Address this quoted point: “${state.quoteText}”\nUser asks: ${reply}`;
  if (steering.length > 1200) {
    elements.quoteError.textContent = "Shorten your response note to fit the court record.";
    elements.quoteError.hidden = false;
    elements.steering.focus();
    return;
  }
  elements.quoteModal.close();
  void regenerateTurn(state.debate.conversation.length, steering, targetMascotId, stance, true);
});

elements.conversation.addEventListener("mouseup", (event) => {
  if (event.target.closest("button, a")) return;
  const selection = window.getSelection();
  const selectedText = selection?.toString().trim() || "";
  if (selectedText.length < 4) return;
  const anchor = selection.anchorNode?.parentElement;
  const article = anchor?.closest(".conversation-turn");
  if (!article) return;
  openQuoteForm(Number(article.dataset.turn), selectedText);
});

elements.historyToggle.addEventListener("click", () => {
  const isOpening = elements.hearingPanel.hidden;
  elements.hearingPanel.hidden = !isOpening;
  elements.recordEmpty.hidden = isOpening;
  elements.historyToggle.setAttribute("aria-expanded", String(isOpening));
  elements.historyToggle.title = isOpening ? "Hide argument history" : "Open argument history";
  elements.historyToggle.setAttribute("aria-label", elements.historyToggle.title);
  if (isOpening) elements.hearingPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
});

window.addEventListener("offline", () => {
  triggerOwl("offline", "The court has lost its connection. The Owl recommends checking your network.");
});
window.addEventListener("online", () => {
  elements.liveStatus.textContent = "The court connection has returned.";
});
window.setInterval(async () => {
  if (!navigator.onLine || document.hidden) return;
  try {
    const response = await fetch("/health", { cache: "no-store", credentials: "same-origin" });
    if (!response.ok) throw new Error("Health check failed.");
  } catch {
    triggerOwl("offline", "The court service is unreachable. The Owl recommends checking the local server.");
  }
}, 30000);

document.querySelectorAll("[data-close-quote]").forEach((button) => {
  button.addEventListener("click", () => elements.quoteModal.close());
});
elements.closeCitation.addEventListener("click", () => elements.citationModal.close());
elements.citationModal.addEventListener("click", (event) => {
  if (event.target === elements.citationModal) elements.citationModal.close();
});
elements.citationModal.addEventListener("close", () => {
  clearCitationPreview();
  elements.citationLink.href = "#";
  elements.citationLink.removeAttribute("download");
});
elements.docketModal.addEventListener("click", (event) => {
  if (event.target === elements.docketModal) elements.docketModal.close();
});
elements.quoteModal.addEventListener("click", (event) => {
  if (event.target === elements.quoteModal) elements.quoteModal.close();
});

setupGavel();
setupAssetFallbacks();
setSpeaker(0, { stance: "AWAITING THE QUESTION" });
void loadConfig();
