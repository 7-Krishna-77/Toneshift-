/**
 * ToneShift UI controller: local state, accessibility, persistence, and rendering.
 */

(() => {
  const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
  const ALLOWED_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
  const CUSTOM_PRESETS_KEY = "toneshift_custom_presets";
  const HISTORY_KEY = "toneshift_history";
  const MAX_HISTORY = 15;
  const VALID_DOMAINS = [
    "Academic / Mentor",
    "Team / Work",
    "Support / Follow-Up",
    "Boundary / Decline",
    "Everyday / Quick"
  ];
  const VALID_TONES = [
    "Polite & Clear",
    "Direct & Actionable",
    "Firm Boundary",
    "Short & Urgent",
    "Warm & Collaborative"
  ];

  const state = {
    domain: "Academic / Mentor",
    tones: ["Polite & Clear", "Direct & Actionable"],
    intensity: 3,
    screenshotMeta: null,
    screenshotNote: "",
    ocrPromise: null,
    lastResult: null,
    rawJsonVisible: false,
    comparisonVisible: false,
    appliedTweaks: {},
    customPresets: [],
    history: []
  };
  let tesseractLoadPromise = null;

  const els = {
    html: document.documentElement,
    themeToggleBtn: document.getElementById("themeToggleBtn"),
    themeIcon: document.getElementById("themeIcon"),
    themeLabel: document.getElementById("themeLabel"),
    presetSelect: document.getElementById("presetSelect"),
    customPresetSelect: document.getElementById("customPresetSelect"),
    savePresetBtn: document.getElementById("savePresetBtn"),
    deletePresetBtn: document.getElementById("deletePresetBtn"),
    clearAllBtn: document.getElementById("clearAllBtn"),
    draftInput: document.getElementById("draftInput"),
    draftCharCount: document.getElementById("draftCharCount"),
    draftError: document.getElementById("draftError"),
    contextInput: document.getElementById("contextInput"),
    screenshotNoteInput: document.getElementById("screenshotNoteInput"),
    screenshotOcrStatus: document.getElementById("screenshotOcrStatus"),
    dropzone: document.getElementById("dropzone"),
    screenshotInput: document.getElementById("screenshotInput"),
    dropzonePrompt: document.getElementById("dropzonePrompt"),
    screenshotPreviewBox: document.getElementById("screenshotPreviewBox"),
    screenshotPreviewImg: document.getElementById("screenshotPreviewImg"),
    screenshotFileName: document.getElementById("screenshotFileName"),
    screenshotFileSize: document.getElementById("screenshotFileSize"),
    removeScreenshotBtn: document.getElementById("removeScreenshotBtn"),
    screenshotError: document.getElementById("screenshotError"),
    domainChips: document.getElementById("domainChips"),
    toneChips: document.getElementById("toneChips"),
    intensityInput: document.getElementById("intensityInput"),
    intensityValue: document.getElementById("intensityValue"),
    shiftToneBtn: document.getElementById("shiftToneBtn"),
    statusIndicator: document.getElementById("statusIndicator"),
    statusText: document.getElementById("statusText"),
    toggleJsonBtn: document.getElementById("toggleJsonBtn"),
    summaryStrip: document.getElementById("summaryStrip"),
    detectedIntentValue: document.getElementById("detectedIntentValue"),
    coreAskValue: document.getElementById("coreAskValue"),
    emptyState: document.getElementById("emptyState"),
    variantsContainer: document.getElementById("variantsContainer"),
    rawJsonPanel: document.getElementById("rawJsonPanel"),
    rawJsonCode: document.querySelector("#rawJsonPanel code"),
    copyJsonBtn: document.getElementById("copyJsonBtn"),
    compareBtn: document.getElementById("compareBtn"),
    comparisonPanel: document.getElementById("comparisonPanel"),
    compareLeftSelect: document.getElementById("compareLeftSelect"),
    compareRightSelect: document.getElementById("compareRightSelect"),
    comparisonOutput: document.getElementById("comparisonOutput"),
    historyBtn: document.getElementById("historyBtn"),
    historyDrawer: document.getElementById("historyDrawer"),
    closeHistoryBtn: document.getElementById("closeHistoryBtn"),
    historySearch: document.getElementById("historySearch"),
    historyList: document.getElementById("historyList"),
    clearHistoryBtn: document.getElementById("clearHistoryBtn"),
    copyAllBtn: document.getElementById("copyAllBtn"),
    shareLinkBtn: document.getElementById("shareLinkBtn"),
    downloadJsonBtn: document.getElementById("downloadJsonBtn"),
    exportMarkdownBtn: document.getElementById("exportMarkdownBtn"),
    toastContainer: document.getElementById("toastContainer")
  };

  function showToast(message) {
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    els.toastContainer.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add("show"));
    setTimeout(() => {
      toast.classList.remove("show");
      setTimeout(() => toast.remove(), 200);
    }, 2600);
  }

  function setStatus(text, isActive = false) {
    els.statusText.textContent = text;
    els.statusIndicator.classList.toggle("active", isActive);
  }

  function applyTheme(theme) {
    const safeTheme = theme === "day" ? "day" : "night";
    els.html.setAttribute("data-theme", safeTheme);
    els.themeIcon.textContent = safeTheme === "day" ? "🌙" : "☀️";
    els.themeLabel.textContent = safeTheme === "day" ? "Night Mode" : "Day Mode";
    try {
      localStorage.setItem("toneshift_theme", safeTheme);
    } catch (error) {
      showToast("Theme changed, but this browser could not save the preference.");
    }
  }

  function initTheme() {
    let savedTheme = "night";
    try {
      savedTheme = localStorage.getItem("toneshift_theme") || "night";
    } catch (error) {
      showToast("Theme preference storage is unavailable in this browser.");
    }
    applyTheme(savedTheme);
  }

  function updateCharCount() {
    const length = els.draftInput.value.length;
    els.draftCharCount.textContent = `${length} ${length === 1 ? "char" : "chars"}`;
  }

  function clearDraftError() {
    els.draftError.hidden = true;
    els.draftError.textContent = "";
    els.draftInput.classList.remove("input-invalid");
  }

  function showDraftError(message) {
    els.draftError.textContent = message;
    els.draftError.hidden = false;
    els.draftInput.classList.add("input-invalid");
    els.draftInput.focus();
  }

  function clearScreenshotError() {
    els.screenshotError.hidden = true;
    els.screenshotError.textContent = "";
  }

  function showScreenshotError(message) {
    els.screenshotError.textContent = message;
    els.screenshotError.hidden = false;
  }

  function cleanText(value) {
    return String(value || "").replace(/\s+/g, " ").trim();
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }

    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand("copy");
    document.body.removeChild(textarea);
    return copied ? Promise.resolve() : Promise.reject(new Error("Copy failed"));
  }

  async function copyWithFeedback(text, successMessage) {
    try {
      await copyText(text);
      showToast(successMessage);
    } catch (error) {
      showToast("Could not copy to the clipboard. Check browser clipboard permissions.");
    }
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function loadTesseract() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    if (tesseractLoadPromise) return tesseractLoadPromise;
    if (!navigator.onLine) return Promise.reject(new Error("Offline"));

    tesseractLoadPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
      script.async = true;
      script.dataset.toneshiftOcr = "true";
      script.onload = () => {
        if (window.Tesseract) resolve(window.Tesseract);
        else reject(new Error("OCR library did not initialize"));
      };
      script.onerror = () => reject(new Error("OCR library could not be loaded"));
      document.head.appendChild(script);
    }).catch((error) => {
      tesseractLoadPromise = null;
      throw error;
    });

    return tesseractLoadPromise;
  }

  async function extractScreenshotText(file, screenshotMeta) {
    if (!navigator.onLine) {
      els.screenshotOcrStatus.textContent = "Offline · using filename and note";
      showToast("OCR is offline; screenshot filename and your note will be used.");
      return;
    }

    els.screenshotOcrStatus.textContent = "Loading local OCR…";
    try {
      const tesseract = await loadTesseract();
      els.screenshotOcrStatus.textContent = "Reading screenshot locally…";
      const result = await tesseract.recognize(file, "eng");
      const text = cleanText(result && result.data ? result.data.text : "").slice(0, 1200);
      if (state.screenshotMeta !== screenshotMeta) return;
      screenshotMeta.ocrText = text;
      els.screenshotOcrStatus.textContent = text
        ? `OCR found ${text.split(/\s+/).length} words`
        : "No text found · using filename and note";
      showToast(text ? "Screenshot text extracted locally." : "No text found; using screenshot filename and note.");
    } catch (error) {
      if (state.screenshotMeta !== screenshotMeta) return;
      screenshotMeta.ocrText = "";
      els.screenshotOcrStatus.textContent = "OCR unavailable · using filename and note";
      showToast("OCR could not run; screenshot filename and note will be used.");
    }
  }

  async function handleScreenshotFile(file) {
    clearScreenshotError();
    if (!file) return;
    const extValid = /\.(png|jpe?g|webp)$/i.test(file.name);
    if (!ALLOWED_MIME_TYPES.has(file.type) && !extValid) {
      showScreenshotError("Unsupported file format. Please upload a PNG, JPG/JPEG, or WEBP image.");
      els.screenshotInput.value = "";
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      showScreenshotError(`File is ${formatBytes(file.size)}, which exceeds the 5 MB limit.`);
      els.screenshotInput.value = "";
      return;
    }

    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Could not read the selected image"));
        reader.readAsDataURL(file);
      });
      const screenshotMeta = {
        name: file.name,
        size: file.size,
        type: file.type || "image/png",
        dataUrl,
        ocrText: ""
      };
      state.screenshotMeta = screenshotMeta;
      els.screenshotPreviewImg.src = dataUrl;
      els.screenshotFileName.textContent = file.name;
      els.screenshotFileSize.textContent = formatBytes(file.size);
      els.dropzonePrompt.hidden = true;
      els.screenshotPreviewBox.hidden = false;
      els.screenshotOcrStatus.textContent = "Preparing local OCR…";
      state.ocrPromise = extractScreenshotText(file, screenshotMeta);
      showToast(`Attached screenshot: ${file.name}`);
    } catch (error) {
      showScreenshotError("The selected image could not be read. Please choose another file.");
      setStatus("Image could not be read", false);
    }
  }

  function clearScreenshot(event) {
    if (event) event.stopPropagation();
    state.screenshotMeta = null;
    state.ocrPromise = null;
    els.screenshotInput.value = "";
    els.screenshotPreviewImg.src = "";
    els.screenshotPreviewBox.hidden = true;
    els.dropzonePrompt.hidden = false;
    els.screenshotOcrStatus.textContent = navigator.onLine
      ? "Local OCR available when online"
      : "Offline · filename and note fallback";
    clearScreenshotError();
  }

  function setActiveDomain(domainName) {
    if (!VALID_DOMAINS.includes(domainName)) return;
    state.domain = domainName;
    els.domainChips.querySelectorAll(".domain-chip").forEach((chip) => {
      const selected = chip.dataset.domain === domainName;
      chip.classList.toggle("active", selected);
      chip.setAttribute("aria-checked", String(selected));
    });
  }

  function setActiveTones(toneList) {
    const selected = Array.isArray(toneList)
      ? [...new Set(toneList.filter((tone) => VALID_TONES.includes(tone)))].slice(0, 5)
      : [];
    state.tones = selected.length ? selected : ["Polite & Clear"];
    els.toneChips.querySelectorAll(".tone-chip").forEach((chip) => {
      const active = state.tones.includes(chip.dataset.tone);
      chip.classList.toggle("active", active);
      chip.setAttribute("aria-pressed", String(active));
    });
  }

  function setIntensity(value) {
    state.intensity = Math.max(1, Math.min(5, Number(value) || 3));
    els.intensityInput.value = String(state.intensity);
    const labels = ["Very gentle", "Gentle", "Balanced", "Crisp", "Assertive"];
    els.intensityValue.textContent = `${state.intensity} · ${labels[state.intensity - 1]}`;
  }

  function getWordCount(text) {
    const matches = text.trim().match(/\b[\p{L}\p{N}'’-]+\b/gu);
    return matches ? matches.length : 0;
  }

  function makeStatBadge(text) {
    const badge = document.createElement("span");
    badge.className = "variant-stat";
    badge.textContent = text;
    return badge;
  }

  function renderVariantCard(variant, index, originalDraft) {
    const card = document.createElement("article");
    card.className = "variant-card";
    card.dataset.variantIndex = String(index);

    const topBar = document.createElement("div");
    topBar.className = "variant-top";
    const badgeWrap = document.createElement("div");
    badgeWrap.className = "variant-badges";
    const toneBadge = document.createElement("span");
    toneBadge.className = "variant-tone-badge";
    toneBadge.textContent = variant.toneLabel;
    badgeWrap.appendChild(toneBadge);

    if (state.appliedTweaks[index]) {
      const tweakTag = document.createElement("span");
      tweakTag.className = "variant-tweak-tag";
      tweakTag.textContent = `Tweak: ${state.appliedTweaks[index]}`;
      badgeWrap.appendChild(tweakTag);
    }

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "copy-btn";
    copyBtn.textContent = "Copy";
    copyBtn.addEventListener("click", () => {
      copyWithFeedback(variant.rewrittenMessage, `Copied "${variant.toneLabel}" rewrite`);
    });
    topBar.append(badgeWrap, copyBtn);

    const message = document.createElement("p");
    message.className = "variant-message";
    message.textContent = variant.rewrittenMessage;

    const words = getWordCount(variant.rewrittenMessage);
    const originalWords = getWordCount(originalDraft);
    const wordDelta = words - originalWords;
    const charDelta = variant.rewrittenMessage.length - originalDraft.length;
    const metadata = document.createElement("div");
    metadata.className = "variant-metadata";
    metadata.append(
      makeStatBadge(`${words} words · ${variant.rewrittenMessage.length} chars`),
      makeStatBadge(`${wordDelta >= 0 ? "+" : ""}${wordDelta} words · ${charDelta >= 0 ? "+" : ""}${charDelta} chars`),
      makeStatBadge(`${Math.max(1, Math.ceil(words / 200))} min read`)
    );

    const notesGrid = document.createElement("div");
    notesGrid.className = "variant-notes-grid";
    const whyBox = document.createElement("div");
    whyBox.className = "note-box note-why";
    const whyLabel = document.createElement("span");
    whyLabel.className = "note-label";
    whyLabel.textContent = "Why It Works";
    const whyText = document.createElement("span");
    whyText.textContent = variant.whyItWorks;
    whyBox.append(whyLabel, whyText);

    const riskBox = document.createElement("div");
    riskBox.className = "note-box note-risk";
    const riskLabel = document.createElement("span");
    riskLabel.className = "note-label";
    riskLabel.textContent = "Misread Risk";
    const riskText = document.createElement("span");
    riskText.textContent = variant.misreadRisk;
    riskBox.append(riskLabel, riskText);
    notesGrid.append(whyBox, riskBox);

    const tweaksBar = document.createElement("div");
    tweaksBar.className = "tweaks-bar";
    const tweaksLabel = document.createElement("span");
    tweaksLabel.className = "tweaks-label";
    tweaksLabel.textContent = "Quick Tweak:";
    tweaksBar.appendChild(tweaksLabel);
    (state.lastResult.quickTweaks || ToneShiftEngine.QUICK_TWEAKS).forEach((tweakName) => {
      const pill = document.createElement("button");
      pill.type = "button";
      pill.className = "tweak-pill";
      pill.textContent = tweakName;
      pill.addEventListener("click", () => {
        state.lastResult.variants[index] = ToneShiftEngine.applyQuickTweak(
          state.lastResult.variants[index],
          tweakName,
          state.lastResult.coreAskOrBoundary
        );
        state.appliedTweaks[index] = tweakName;
        renderResults();
        const updatedCard = els.variantsContainer.querySelector(
          `.variant-card[data-variant-index="${index}"]`
        );
        if (updatedCard) {
          updatedCard.classList.add("tweaked-flash");
          setTimeout(() => updatedCard.classList.remove("tweaked-flash"), 700);
        }
        showToast(`Applied "${tweakName}" to ${variant.toneLabel}`);
      });
      tweaksBar.appendChild(pill);
    });

    card.append(topBar, message, metadata, notesGrid, tweaksBar);
    return card;
  }

  function comparisonOptionLabel(value) {
    if (value === "draft") return "Original Draft";
    const variant = state.lastResult.variants[Number(value)];
    return variant ? variant.toneLabel : "Variant";
  }

  function updateComparisonSelects() {
    if (!state.lastResult) return;
    const previousLeft = els.compareLeftSelect.value || "draft";
    const previousRight = els.compareRightSelect.value || "0";
    [els.compareLeftSelect, els.compareRightSelect].forEach((select) => {
      select.replaceChildren(new Option("Original Draft", "draft"));
      state.lastResult.variants.forEach((variant, index) => {
        select.add(new Option(variant.toneLabel, String(index)));
      });
    });
    els.compareLeftSelect.value = previousLeft;
    els.compareRightSelect.value = previousRight;
    if (!els.compareLeftSelect.value) els.compareLeftSelect.value = "draft";
    if (!els.compareRightSelect.value) els.compareRightSelect.value = "0";
  }

  function renderDiffTokens(container, source, target, side) {
    const sourceTokens = source.match(/\s+|[^\s]+/g) || [];
    const targetTokens = target.match(/\s+|[^\s]+/g) || [];
    if (sourceTokens.length > 220 || targetTokens.length > 220) {
      const changed = document.createElement(side === "source" ? "del" : "ins");
      changed.className = side === "source" ? "diff-removed" : "diff-added";
      changed.textContent = side === "source" ? source : target;
      container.appendChild(changed);
      return;
    }

    const columns = targetTokens.length + 1;
    const lcs = new Uint16Array((sourceTokens.length + 1) * columns);
    for (let i = sourceTokens.length - 1; i >= 0; i -= 1) {
      for (let j = targetTokens.length - 1; j >= 0; j -= 1) {
        const position = i * columns + j;
        lcs[position] = sourceTokens[i] === targetTokens[j]
          ? lcs[(i + 1) * columns + j + 1] + 1
          : Math.max(lcs[(i + 1) * columns + j], lcs[i * columns + j + 1]);
      }
    }

    let i = 0;
    let j = 0;
    while (i < sourceTokens.length || j < targetTokens.length) {
      if (i < sourceTokens.length && j < targetTokens.length && sourceTokens[i] === targetTokens[j]) {
        container.appendChild(document.createTextNode(sourceTokens[i]));
        i += 1;
        j += 1;
      } else if (j < targetTokens.length && (i === sourceTokens.length ||
        lcs[i * columns + j + 1] >= lcs[(i + 1) * columns + j])) {
        if (side === "target") {
          const added = document.createElement("ins");
          added.className = "diff-added";
          added.textContent = targetTokens[j];
          container.appendChild(added);
        }
        j += 1;
      } else {
        if (side === "source") {
          const removed = document.createElement("del");
          removed.className = "diff-removed";
          removed.textContent = sourceTokens[i];
          container.appendChild(removed);
        }
        i += 1;
      }
    }
  }

  function getComparedText(value) {
    if (value === "draft") return els.draftInput.value.trim();
    const variant = state.lastResult.variants[Number(value)];
    return variant ? variant.rewrittenMessage : "";
  }

  function renderComparison() {
    if (!state.lastResult || !state.comparisonVisible) return;
    updateComparisonSelects();
    els.comparisonOutput.replaceChildren();
    const leftValue = els.compareLeftSelect.value;
    const rightValue = els.compareRightSelect.value;
    [
      { value: leftValue, side: "source" },
      { value: rightValue, side: "target" }
    ].forEach((item) => {
      const column = document.createElement("div");
      column.className = "comparison-column";
      const heading = document.createElement("h3");
      heading.textContent = comparisonOptionLabel(item.value);
      const body = document.createElement("div");
      body.className = "comparison-text";
      renderDiffTokens(body, getComparedText(leftValue), getComparedText(rightValue), item.side);
      column.append(heading, body);
      els.comparisonOutput.appendChild(column);
    });
  }

  function renderResults() {
    const result = state.lastResult;
    if (!result) {
      els.summaryStrip.hidden = true;
      els.variantsContainer.hidden = true;
      els.emptyState.hidden = false;
      els.rawJsonPanel.hidden = true;
      els.comparisonPanel.hidden = true;
      return;
    }
    els.emptyState.hidden = true;
    els.summaryStrip.hidden = false;
    els.detectedIntentValue.textContent = result.detectedIntent;
    els.coreAskValue.textContent = result.coreAskOrBoundary;
    els.variantsContainer.replaceChildren();
    els.variantsContainer.hidden = state.rawJsonVisible;
    result.variants.forEach((variant, index) => {
      els.variantsContainer.appendChild(renderVariantCard(variant, index, els.draftInput.value.trim()));
    });
    els.comparisonPanel.hidden = !state.comparisonVisible;
    els.compareBtn.setAttribute("aria-pressed", String(state.comparisonVisible));
    if (state.comparisonVisible) renderComparison();
    els.rawJsonCode.textContent = JSON.stringify(result, null, 2);
    els.rawJsonPanel.hidden = !state.rawJsonVisible;
  }

  function readStoredArray(key, label) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return [];
      const value = JSON.parse(raw);
      if (!Array.isArray(value)) throw new Error("Stored value is not a list");
      return value;
    } catch (error) {
      showToast(`Saved ${label} could not be read. Existing data was left untouched.`);
      return [];
    }
  }

  function writeStoredArray(key, value, label) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      showToast(`Could not save ${label}. Browser storage may be full or disabled.`);
      return false;
    }
  }

  function refreshCustomPresetSelect() {
    const selected = els.customPresetSelect.value;
    els.customPresetSelect.replaceChildren(new Option("Saved presets...", ""));
    state.customPresets.forEach((preset) => {
      if (preset && typeof preset.id === "string" && typeof preset.name === "string") {
        els.customPresetSelect.add(new Option(preset.name, preset.id));
      }
    });
    if (state.customPresets.some((preset) => preset.id === selected)) {
      els.customPresetSelect.value = selected;
    }
    els.deletePresetBtn.disabled = !els.customPresetSelect.value;
  }

  function loadWorkspaceValues(values) {
    clearScreenshot();
    els.draftInput.value = values.draft || "";
    els.contextInput.value = values.context || "";
    els.screenshotNoteInput.value = values.screenshotNote || "";
    updateCharCount();
    setActiveDomain(values.domain);
    setActiveTones(values.tones);
    setIntensity(values.intensity);
    clearDraftError();
    els.presetSelect.value = "";
  }

  function loadPreset(presetKey) {
    const preset = ToneShiftEngine.DEMO_PRESETS[presetKey];
    if (!preset) return;
    loadWorkspaceValues({ ...preset, screenshotNote: "" });
    showToast(`Loaded preset: ${preset.label}`);
    runShiftTone();
  }

  function saveCustomPreset() {
    const draft = els.draftInput.value.trim();
    if (!draft) {
      showDraftError("Enter a draft before saving a preset.");
      return;
    }
    const name = window.prompt("Name this preset:");
    if (!name || !name.trim()) return;
    const preset = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      name: name.trim().slice(0, 60),
      draft,
      context: els.contextInput.value.trim(),
      screenshotNote: els.screenshotNoteInput.value.trim(),
      domain: state.domain,
      tones: [...state.tones],
      intensity: state.intensity
    };
    const next = [...state.customPresets, preset];
    if (!writeStoredArray(CUSTOM_PRESETS_KEY, next, "custom presets")) return;
    state.customPresets = next;
    refreshCustomPresetSelect();
    els.customPresetSelect.value = preset.id;
    els.deletePresetBtn.disabled = false;
    showToast(`Saved preset "${preset.name}"`);
  }

  function loadCustomPreset(id) {
    const preset = state.customPresets.find((item) => item.id === id);
    if (!preset) return;
    loadWorkspaceValues(preset);
    els.deletePresetBtn.disabled = false;
    showToast(`Loaded preset "${preset.name}"`);
  }

  function deleteCustomPreset() {
    const preset = state.customPresets.find((item) => item.id === els.customPresetSelect.value);
    if (!preset) return;
    const next = state.customPresets.filter((item) => item.id !== preset.id);
    if (!writeStoredArray(CUSTOM_PRESETS_KEY, next, "custom presets")) return;
    state.customPresets = next;
    refreshCustomPresetSelect();
    showToast(`Deleted preset "${preset.name}"`);
  }

  function makeHistoryEntry() {
    return {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
      draft: els.draftInput.value.trim(),
      context: els.contextInput.value.trim(),
      screenshotNote: els.screenshotNoteInput.value.trim(),
      domain: state.domain,
      tones: [...state.tones],
      intensity: state.intensity,
      result: state.lastResult
    };
  }

  function saveHistoryEntry() {
    const entry = makeHistoryEntry();
    const next = [entry, ...state.history].slice(0, MAX_HISTORY);
    if (!writeStoredArray(HISTORY_KEY, next, "history")) return;
    state.history = next;
  }

  function renderHistory() {
    const query = cleanText(els.historySearch.value).toLowerCase();
    els.historyList.replaceChildren();
    const matches = state.history.filter((entry) => {
      const searchable = `${entry.draft || ""} ${entry.context || ""} ${entry.result ? entry.result.detectedIntent : ""}`.toLowerCase();
      return searchable.includes(query);
    });
    if (!matches.length) {
      const empty = document.createElement("p");
      empty.className = "history-empty";
      empty.textContent = state.history.length ? "No matching runs." : "No saved runs yet.";
      els.historyList.appendChild(empty);
      return;
    }
    matches.forEach((entry) => {
      const item = document.createElement("article");
      item.className = "history-item";
      const details = document.createElement("div");
      const draft = document.createElement("strong");
      draft.textContent = (entry.draft || "Untitled draft").slice(0, 110);
      const meta = document.createElement("span");
      const date = new Date(entry.createdAt);
      meta.textContent = `${Number.isNaN(date.getTime()) ? "Saved run" : date.toLocaleString()} · ${entry.result ? entry.result.variants.length : 0} variants`;
      details.append(draft, meta);
      const restore = document.createElement("button");
      restore.type = "button";
      restore.className = "secondary-btn";
      restore.textContent = "Restore";
      restore.addEventListener("click", () => restoreHistoryEntry(entry));
      item.append(details, restore);
      els.historyList.appendChild(item);
    });
  }

  function restoreHistoryEntry(entry) {
    loadWorkspaceValues(entry);
    state.lastResult = entry.result || null;
    state.appliedTweaks = {};
    state.rawJsonVisible = false;
    els.toggleJsonBtn.setAttribute("aria-pressed", "false");
    els.toggleJsonBtn.textContent = "View Raw JSON";
    renderResults();
    setStatus("Restored from history", true);
    els.historyDrawer.hidden = true;
    showToast("Restored saved tone-shift run");
  }

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportMarkdown() {
    if (!state.lastResult) {
      showToast("Generate variants before exporting.");
      return;
    }
    const result = state.lastResult;
    const lines = [
      "# ToneShift Summary",
      "",
      `- **Intent:** ${result.detectedIntent}`,
      `- **Core ask / boundary:** ${result.coreAskOrBoundary}`,
      `- **Domain:** ${state.domain}`,
      `- **Intensity:** ${state.intensity}/5`,
      "",
      "## Original Draft",
      "",
      els.draftInput.value.trim(),
      "",
      "## Variants"
    ];
    result.variants.forEach((variant) => {
      lines.push("", `### ${variant.toneLabel}`, "", variant.rewrittenMessage, "", `**Why it works:** ${variant.whyItWorks}`, "", `**Misread risk:** ${variant.misreadRisk}`);
    });
    downloadFile("toneshift-summary.md", lines.join("\n"), "text/markdown;charset=utf-8");
    showToast("Exported Markdown summary");
  }

  function encodeShareState(value) {
    const bytes = new TextEncoder().encode(JSON.stringify(value));
    let binary = "";
    bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  }

  function decodeShareState(encoded) {
    const normalized = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  function getWorkspaceShareState() {
    return {
      draft: els.draftInput.value,
      context: els.contextInput.value,
      domain: state.domain,
      tones: [...state.tones],
      intensity: state.intensity
    };
  }

  function readShareStateFromHash() {
    const encoded = new URLSearchParams(location.hash.slice(1)).get("state");
    if (!encoded) return null;
    try {
      const value = decodeShareState(encoded);
      if (!value || typeof value.draft !== "string" || typeof value.context !== "string" ||
        !VALID_DOMAINS.includes(value.domain) || !Array.isArray(value.tones)) {
        throw new Error("Invalid shared state");
      }
      return {
        draft: value.draft.slice(0, 20000),
        context: value.context.slice(0, 12000),
        domain: value.domain,
        tones: value.tones.filter((tone) => VALID_TONES.includes(tone)).slice(0, 5),
        intensity: Math.max(1, Math.min(5, Number(value.intensity) || 3))
      };
    } catch (error) {
      showToast("The shared link contains invalid workspace data.");
      return null;
    }
  }

  function setSelectOptions(select, values) {
    const current = select.value;
    select.replaceChildren(...values.map((item) => new Option(item.label, item.value)));
    if (values.some((item) => item.value === current)) select.value = current;
  }

  function runShiftTone() {
    clearDraftError();
    const rawDraft = els.draftInput.value.trim();
    if (!rawDraft) {
      showDraftError("Please enter a draft message before shifting tone.");
      setStatus("Draft required", false);
      return;
    }

    if (state.ocrPromise) {
      setStatus("Reading screenshot locally…", true);
      const pendingOcr = state.ocrPromise;
      pendingOcr.finally(() => {
        if (pendingOcr === state.ocrPromise) generateAfterOcr(rawDraft);
      });
      return;
    }
    generateAfterOcr(rawDraft);
  }

  function generateAfterOcr(rawDraft) {
    if (state.tones.length === 0) setActiveTones(["Polite & Clear"]);
    els.shiftToneBtn.classList.add("is-processing");
    setStatus("Shifting tone locally…", true);
    setTimeout(() => {
      try {
        state.appliedTweaks = {};
        state.lastResult = ToneShiftEngine.generateToneShift({
          draft: rawDraft,
          context: els.contextInput.value.trim(),
          domain: state.domain,
          tones: state.tones,
          screenshotMeta: state.screenshotMeta,
          screenshotNote: els.screenshotNoteInput.value.trim(),
          intensity: state.intensity
        });
        renderResults();
        saveHistoryEntry();
        setStatus(`Generated ${state.lastResult.variants.length} variant(s)`, true);
      } catch (error) {
        setStatus("Tone shift failed", false);
        showToast("Could not generate variants. Please check the draft and try again.");
      } finally {
        els.shiftToneBtn.classList.remove("is-processing");
      }
    }, 80);
  }

  function resetWorkspace() {
    clearDraftError();
    clearScreenshot();
    els.draftInput.value = "";
    els.contextInput.value = "";
    els.screenshotNoteInput.value = "";
    els.presetSelect.value = "";
    updateCharCount();
    setActiveDomain("Academic / Mentor");
    setActiveTones(["Polite & Clear", "Direct & Actionable"]);
    setIntensity(3);
    state.lastResult = null;
    state.appliedTweaks = {};
    state.rawJsonVisible = false;
    state.comparisonVisible = false;
    els.toggleJsonBtn.setAttribute("aria-pressed", "false");
    els.toggleJsonBtn.textContent = "View Raw JSON";
    els.compareBtn.setAttribute("aria-pressed", "false");
    setStatus("Ready", false);
    renderResults();
    showToast("Workspace reset");
  }

  function bindEvents() {
    els.themeToggleBtn.addEventListener("click", () => {
      applyTheme(els.html.getAttribute("data-theme") === "night" ? "day" : "night");
    });
    els.presetSelect.addEventListener("change", (event) => {
      if (event.target.value) loadPreset(event.target.value);
    });
    els.customPresetSelect.addEventListener("change", () => {
      els.deletePresetBtn.disabled = !els.customPresetSelect.value;
      loadCustomPreset(els.customPresetSelect.value);
    });
    els.savePresetBtn.addEventListener("click", saveCustomPreset);
    els.deletePresetBtn.addEventListener("click", deleteCustomPreset);
    els.clearAllBtn.addEventListener("click", resetWorkspace);

    els.draftInput.addEventListener("input", () => {
      updateCharCount();
      if (els.draftInput.value.trim()) clearDraftError();
    });
    els.screenshotNoteInput.addEventListener("input", () => {
      state.screenshotNote = els.screenshotNoteInput.value;
    });

    els.dropzone.addEventListener("click", () => {
      if (!state.screenshotMeta) els.screenshotInput.click();
    });
    els.dropzone.addEventListener("keydown", (event) => {
      if ((event.key === "Enter" || event.key === " ") && !state.screenshotMeta) {
        event.preventDefault();
        els.screenshotInput.click();
      }
    });
    els.dropzone.addEventListener("dragover", (event) => {
      event.preventDefault();
      els.dropzone.classList.add("drag-over");
    });
    els.dropzone.addEventListener("dragleave", () => els.dropzone.classList.remove("drag-over"));
    els.dropzone.addEventListener("drop", (event) => {
      event.preventDefault();
      els.dropzone.classList.remove("drag-over");
      handleScreenshotFile(event.dataTransfer && event.dataTransfer.files[0]);
    });
    els.screenshotInput.addEventListener("change", (event) => {
      handleScreenshotFile(event.target.files && event.target.files[0]);
    });
    els.removeScreenshotBtn.addEventListener("click", clearScreenshot);

    els.domainChips.addEventListener("click", (event) => {
      const chip = event.target.closest(".domain-chip");
      if (chip) setActiveDomain(chip.dataset.domain);
    });
    els.toneChips.addEventListener("click", (event) => {
      const chip = event.target.closest(".tone-chip");
      if (!chip) return;
      const tone = chip.dataset.tone;
      const next = state.tones.includes(tone)
        ? state.tones.filter((item) => item !== tone)
        : [...state.tones, tone];
      if (!next.length) {
        showToast("Keep at least one tone selected");
        return;
      }
      if (next.length > 5) {
        showToast("Choose up to five tones");
        return;
      }
      setActiveTones(next);
    });
    els.intensityInput.addEventListener("input", () => setIntensity(els.intensityInput.value));
    els.shiftToneBtn.addEventListener("click", runShiftTone);

    els.toggleJsonBtn.addEventListener("click", () => {
      if (!state.lastResult) {
        showToast("Shift a draft first to inspect Raw JSON");
        return;
      }
      state.rawJsonVisible = !state.rawJsonVisible;
      els.toggleJsonBtn.setAttribute("aria-pressed", String(state.rawJsonVisible));
      els.toggleJsonBtn.textContent = state.rawJsonVisible ? "Hide Raw JSON" : "View Raw JSON";
      renderResults();
    });
    els.copyJsonBtn.addEventListener("click", () => {
      if (state.lastResult) copyWithFeedback(JSON.stringify(state.lastResult, null, 2), "Copied structured JSON");
    });
    els.compareBtn.addEventListener("click", () => {
      if (!state.lastResult) {
        showToast("Generate variants before comparing.");
        return;
      }
      state.comparisonVisible = !state.comparisonVisible;
      renderResults();
    });
    els.compareLeftSelect.addEventListener("change", renderComparison);
    els.compareRightSelect.addEventListener("change", renderComparison);

    els.copyAllBtn.addEventListener("click", () => {
      if (!state.lastResult) {
        showToast("Generate variants before copying.");
        return;
      }
      const text = state.lastResult.variants.map((variant) => `${variant.toneLabel}\n${variant.rewrittenMessage}`).join("\n\n---\n\n");
      copyWithFeedback(text, "Copied all variants");
    });
    els.downloadJsonBtn.addEventListener("click", () => {
      if (!state.lastResult) {
        showToast("Generate variants before exporting JSON.");
        return;
      }
      downloadFile("toneshift-results.json", JSON.stringify(state.lastResult, null, 2), "application/json");
      showToast("Downloaded JSON results");
    });
    els.exportMarkdownBtn.addEventListener("click", exportMarkdown);
    els.shareLinkBtn.addEventListener("click", async () => {
      try {
        const url = new URL(location.href);
        url.hash = `state=${encodeShareState(getWorkspaceShareState())}`;
        history.replaceState(null, "", url);
        await copyText(url.href);
        showToast("Share link copied");
      } catch (error) {
        showToast("Could not create or copy the share link.");
      }
    });

    els.historyBtn.addEventListener("click", () => {
      els.historyDrawer.hidden = false;
      els.historySearch.value = "";
      renderHistory();
      els.historySearch.focus();
    });
    els.closeHistoryBtn.addEventListener("click", () => { els.historyDrawer.hidden = true; });
    els.historySearch.addEventListener("input", renderHistory);
    els.clearHistoryBtn.addEventListener("click", () => {
      if (!state.history.length) {
        showToast("History is already empty");
        return;
      }
      if (!window.confirm("Clear all recent ToneShift runs?")) return;
      if (writeStoredArray(HISTORY_KEY, [], "history")) {
        state.history = [];
        renderHistory();
        showToast("History cleared");
      }
    });

    document.addEventListener("keydown", (event) => {
      const target = event.target;
      const typing = target instanceof HTMLElement &&
        (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        runShiftTone();
        return;
      }
      if (event.altKey && event.key.toLowerCase() === "t") {
        event.preventDefault();
        applyTheme(els.html.getAttribute("data-theme") === "night" ? "day" : "night");
        return;
      }
      if (event.altKey && event.key.toLowerCase() === "r") {
        event.preventDefault();
        resetWorkspace();
        return;
      }
      if (typing || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === "/") {
        event.preventDefault();
        els.draftInput.focus();
        return;
      }
      if (/^[1-5]$/.test(event.key) && state.lastResult) {
        const variant = state.lastResult.variants[Number(event.key) - 1];
        if (variant) {
          event.preventDefault();
          copyWithFeedback(variant.rewrittenMessage, `Copied variant ${event.key}`);
        }
      }
    });
  }

  function initialize() {
    initTheme();
    state.customPresets = readStoredArray(CUSTOM_PRESETS_KEY, "custom presets")
      .filter((preset) => preset && typeof preset.id === "string" && typeof preset.name === "string");
    state.history = readStoredArray(HISTORY_KEY, "history")
      .filter((entry) => entry && typeof entry.id === "string" && entry.result && Array.isArray(entry.result.variants))
      .slice(0, MAX_HISTORY);
    refreshCustomPresetSelect();
    setIntensity(3);
    updateCharCount();
    bindEvents();
    const shared = readShareStateFromHash();
    if (shared) {
      loadWorkspaceValues(shared);
      showToast("Loaded workspace settings from share link");
    }
  }

  initialize();
})();
