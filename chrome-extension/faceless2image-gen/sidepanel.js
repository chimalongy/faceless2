/* Faceless Studio — Sidepanel UI Logic
 * Handles login, cascading dropdowns (channel → pillar → topic),
 * scene preview, thumbnail generation, and queue control.
 */
"use strict";

// ── DOM refs ──
const $ = (id) => document.getElementById(id);

const loginScreen = $("loginScreen");
const mainScreen = $("mainScreen");
const thumbnailScreen = $("thumbnailScreen");

const emailInput = $("email");
const passwordInput = $("password");
const rememberBox = $("remember");
const loginBtn = $("loginBtn");
const loginError = $("loginError");
const settingsToggle = $("settingsToggle");
const serverSettings = $("serverSettings");
const baseUrlInput = $("baseUrlInput");
const logoutBtn = $("logoutBtn");
const logoutBtnThumb = $("logoutBtnThumb");

const channelSelect = $("channelSelect");
const pillarSelect = $("pillarSelect");
const topicSelect = $("topicSelect");
const startSceneInput = $("startSceneInput");
const batchCountInput = $("batchCountInput");
const autoDownloadCheckbox = $("autoDownloadCheckbox");
const thumbAutoDownloadCheckbox = $("thumbAutoDownloadCheckbox");

const thumbnailNavWrapper = $("thumbnailNavWrapper");
const openThumbnailBtn = $("openThumbnailBtn");
const backToScenesBtn = $("backToScenesBtn");
const thumbTopicTitle = $("thumbTopicTitle");
const thumbnailPromptInput = $("thumbnailPromptInput");
const thumbnailThemeInput = $("thumbnailThemeInput");
const generateThumbnailBtn = $("generateThumbnailBtn");
const thumbProgressCard = $("thumbProgressCard");
const thumbStatusText = $("thumbStatusText");
const thumbLogArea = $("thumbLog");

const scenesCard = $("scenesCard");
const sceneCount = $("sceneCount");
const scenesList = $("scenesList");
const unselectAllBtn = $("unselectAllBtn");
const selectedCountBadge = $("selectedCountBadge");
const genSelectedBtn = $("genSelectedBtn");
const genSelectedCount = $("genSelectedCount");

const startBtn = $("startBtn");
const pauseBtn = $("pauseBtn");
const stopBtn = $("stopBtn");

const progressCard = $("progressCard");
const progressBar = $("progressBar");
const progressText = $("progressText");
const statusText = $("statusText");
const logArea = $("log");

// ── State ──
let currentChannels = [];
let currentPillars = [];
let currentTopics = [];
let currentScenes = [];
let selectedSceneNumbers = new Set();
let selectedChannelSlug = "";
let selectedChannelTheme = "";
let selectedChannelThumbnailTheme = "";
let selectedTopicSlug = "";
let selectedTopicTitle = "";
let selectedTopicThumbnailPrompt = "";
let selectedMainCharacter = "";
let selectedThumbnailUseMainCharacter = true;

// ── Helpers ──
function bg(msg) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(msg, (resp) => {
      resolve(resp || { ok: false, error: "no response" });
    });
  });
}

function showError(msg) {
  loginError.textContent = msg;
  loginError.classList.remove("hidden");
}

function hideError() {
  loginError.classList.add("hidden");
}

function addLog(text, kind = "info") {
  const line = document.createElement("div");
  line.className = "log-" + kind;
  const time = new Date().toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  line.textContent = `[${time}] ${text}`;
  
  if (logArea) {
    logArea.appendChild(line.cloneNode(true));
    logArea.scrollTop = logArea.scrollHeight;
  }
  if (thumbLogArea) {
    thumbLogArea.appendChild(line.cloneNode(true));
    thumbLogArea.scrollTop = thumbLogArea.scrollHeight;
  }
}

function setLoading(selectEl, loading) {
  if (loading) {
    selectEl.disabled = true;
    selectEl.innerHTML = '<option value="">Loading…</option>';
  }
}

// ── Screen transitions ──
function showLogin() {
  loginScreen.classList.remove("hidden");
  mainScreen.classList.add("hidden");
  thumbnailScreen?.classList.add("hidden");
}

function showMain() {
  loginScreen.classList.add("hidden");
  thumbnailScreen?.classList.add("hidden");
  mainScreen.classList.remove("hidden");
  loadChannels();
}

function showThumbnailScreen() {
  mainScreen.classList.add("hidden");
  thumbnailScreen.classList.remove("hidden");
  
  thumbTopicTitle.textContent = selectedTopicTitle || "Selected Topic";
  
  const promptVal = (selectedTopicThumbnailPrompt || "").trim();
  thumbnailPromptInput.value = promptVal || `High-converting YouTube thumbnail for "${selectedTopicTitle}". Intense focal point, dramatic lighting, high contrast, clean separation between foreground subject and background environment.`;

  const themeVal = formatThemeText(selectedChannelThumbnailTheme || selectedChannelTheme);
  thumbnailThemeInput.value = themeVal || "cinematic, high quality, consistent style";
}

// ── Init ──
async function init() {
  // Load saved base URL and autoDownload
  const settings = await bg({ type: "getSettings" });
  if (settings.ok) {
    baseUrlInput.value = settings.baseUrl || "http://localhost:3000";
    const isAutoDl = settings.autoDownload === true;
    if (autoDownloadCheckbox) autoDownloadCheckbox.checked = isAutoDl;
    if (thumbAutoDownloadCheckbox) thumbAutoDownloadCheckbox.checked = isAutoDl;
  }

  // Load saved start scene, batch count & autoDownload fallback
  try {
    const { startScene, batchCount, autoDownload } = await chrome.storage.local.get([
      "startScene",
      "batchCount",
      "autoDownload",
    ]);
    if (startScene && startSceneInput) {
      startSceneInput.value = startScene;
    }
    if (batchCount && batchCountInput) {
      batchCountInput.value = batchCount;
    }
    if (typeof autoDownload === "boolean") {
      if (autoDownloadCheckbox) autoDownloadCheckbox.checked = autoDownload;
      if (thumbAutoDownloadCheckbox) thumbAutoDownloadCheckbox.checked = autoDownload;
    }
  } catch (_) {}

  // Check if already logged in
  const auth = await bg({ type: "checkAuth" });
  if (auth.ok) {
    showMain();
  } else {
    showLogin();
  }

  // Check if a run is already active
  const state = await bg({ type: "state" });
  if (state.ok && state.running) {
    setRunningUI(true, state.paused);
    progressCard.classList.remove("hidden");
    updateProgress(state.i, state.total);
  }
}

function setAutoDownloadSetting(val) {
  const enabled = Boolean(val);
  if (autoDownloadCheckbox) autoDownloadCheckbox.checked = enabled;
  if (thumbAutoDownloadCheckbox) thumbAutoDownloadCheckbox.checked = enabled;
  chrome.storage.local.set({ autoDownload: enabled }).catch(() => {});
  bg({ type: "saveSettings", autoDownload: enabled });
}

autoDownloadCheckbox?.addEventListener("change", (e) => {
  setAutoDownloadSetting(e.target.checked);
});

thumbAutoDownloadCheckbox?.addEventListener("change", (e) => {
  setAutoDownloadSetting(e.target.checked);
});

startSceneInput?.addEventListener("change", () => {
  const val = Math.max(1, parseInt(startSceneInput.value) || 1);
  startSceneInput.value = val;
  chrome.storage.local.set({ startScene: val }).catch(() => {});
});

batchCountInput?.addEventListener("change", () => {
  const val = Math.max(1, parseInt(batchCountInput.value) || 3);
  batchCountInput.value = val;
  chrome.storage.local.set({ batchCount: val }).catch(() => {});
});

// ── LOGIN ──
settingsToggle.addEventListener("click", () => {
  serverSettings.classList.toggle("hidden");
});

loginBtn.addEventListener("click", async () => {
  hideError();
  const email = emailInput.value.trim();
  const password = passwordInput.value;
  const baseUrl = baseUrlInput.value.trim() || "http://localhost:3000";

  if (!email || !password) {
    showError("Enter both email and password.");
    return;
  }

  loginBtn.disabled = true;
  loginBtn.textContent = "Signing in…";

  // Save base URL
  await bg({ type: "saveSettings", baseUrl });

  const res = await bg({
    type: "login",
    email,
    password,
    baseUrl,
    remember: rememberBox.checked,
  });

  loginBtn.disabled = false;
  loginBtn.textContent = "Sign In";

  if (res.ok) {
    showMain();
  } else {
    showError(res.error || "Login failed.");
  }
});

logoutBtn.addEventListener("click", async () => {
  await bg({ type: "logout" });
  channelSelect.innerHTML = '<option value="">— Select channel —</option>';
  channelSelect.disabled = true;
  pillarSelect.innerHTML = '<option value="">— Select pillar —</option>';
  pillarSelect.disabled = true;
  topicSelect.innerHTML = '<option value="">— Select topic —</option>';
  topicSelect.disabled = true;
  scenesCard.classList.add("hidden");
  thumbnailNavWrapper?.classList.add("hidden");
  progressCard.classList.add("hidden");
  currentScenes = [];
  selectedSceneNumbers.clear();
  updateSelectedScenesUI();
  showLogin();
});

logoutBtnThumb?.addEventListener("click", async () => {
  await bg({ type: "logout" });
  showLogin();
});

// ── CASCADING DROPDOWNS ──

async function loadChannels() {
  setLoading(channelSelect, true);
  const res = await bg({ type: "apiGet", path: "/api/channels" });
  if (res.ok && res.data?.channels) {
    currentChannels = res.data.channels;
    channelSelect.innerHTML = '<option value="">— Select channel —</option>';
    for (const ch of currentChannels) {
      const opt = document.createElement("option");
      opt.value = ch.slug;
      opt.textContent = ch.name;
      channelSelect.appendChild(opt);
    }
    channelSelect.disabled = false;
  } else {
    channelSelect.innerHTML = '<option value="">Failed to load</option>';
    addLog("Failed to load channels: " + (res.error || "unknown"), "error");
  }
}

channelSelect.addEventListener("change", async () => {
  const slug = channelSelect.value;
  selectedChannelSlug = slug;
  const selectedChannel = currentChannels.find((c) => c.slug === slug);
  selectedChannelTheme =
    selectedChannel?.imageTheme || selectedChannel?.image_theme || "";
  selectedChannelThumbnailTheme =
    selectedChannel?.thumbnailTheme || selectedChannel?.thumbnail_theme || "";

  // Reset downstream
  topicSelect.innerHTML = '<option value="">— Select topic —</option>';
  topicSelect.disabled = true;
  scenesCard.classList.add("hidden");
  thumbnailNavWrapper?.classList.add("hidden");
  currentScenes = [];
  selectedSceneNumbers.clear();
  updateSelectedScenesUI();
  startBtn.disabled = true;

  if (!slug) {
    pillarSelect.innerHTML = '<option value="">— Select pillar —</option>';
    pillarSelect.disabled = true;
    return;
  }

  setLoading(pillarSelect, true);
  const res = await bg({
    type: "apiGet",
    path: `/api/channels/${slug}/pillars`,
  });
  if (res.ok && res.data?.pillars) {
    currentPillars = res.data.pillars;
    pillarSelect.innerHTML = '<option value="">— All pillars —</option>';
    for (const p of currentPillars) {
      const opt = document.createElement("option");
      opt.value = p.slug;
      opt.textContent = p.name;
      pillarSelect.appendChild(opt);
    }
    pillarSelect.disabled = false;
  } else {
    pillarSelect.innerHTML = '<option value="">Failed to load</option>';
    addLog("Failed to load pillars: " + (res.error || "unknown"), "error");
  }
});

pillarSelect.addEventListener("change", async () => {
  const pillarSlug = pillarSelect.value;
  const channelSlug = selectedChannelSlug;

  // Reset downstream
  scenesCard.classList.add("hidden");
  thumbnailNavWrapper?.classList.add("hidden");
  currentScenes = [];
  selectedSceneNumbers.clear();
  updateSelectedScenesUI();
  startBtn.disabled = true;

  if (!channelSlug) return;

  setLoading(topicSelect, true);
  let path = `/api/channels/${channelSlug}/topics`;
  if (pillarSlug) path += `?pillar=${pillarSlug}`;

  const res = await bg({ type: "apiGet", path });
  if (res.ok && res.data?.topics) {
    currentTopics = res.data.topics;
    topicSelect.innerHTML = '<option value="">— Select topic —</option>';
    for (const t of currentTopics) {
      const opt = document.createElement("option");
      opt.value = t.slug;
      opt.textContent = t.title;
      topicSelect.appendChild(opt);
    }
    topicSelect.disabled = false;
  } else {
    topicSelect.innerHTML = '<option value="">Failed to load</option>';
    addLog("Failed to load topics: " + (res.error || "unknown"), "error");
  }
});

topicSelect.addEventListener("change", async () => {
  const topicSlug = topicSelect.value;
  const channelSlug = selectedChannelSlug;
  selectedTopicSlug = topicSlug;
  selectedTopicTitle =
    topicSelect.options[topicSelect.selectedIndex]?.textContent || "";
  selectedMainCharacter = "";
  selectedThumbnailUseMainCharacter = true;

  scenesCard.classList.add("hidden");
  thumbnailNavWrapper?.classList.add("hidden");
  currentScenes = [];
  startBtn.disabled = true;

  if (!topicSlug || !channelSlug) return;

  // Fetch topic detail to get scenes_json and thumbnail prompt
  const res = await bg({
    type: "apiGet",
    path: `/api/channels/${channelSlug}/topics/${topicSlug}`,
  });
  if (res.ok && res.data?.topic) {
    const topic = res.data.topic;
    if (topic.channelImageTheme) {
      selectedChannelTheme = topic.channelImageTheme;
    }
    if (topic.channelThumbnailTheme) {
      selectedChannelThumbnailTheme = topic.channelThumbnailTheme;
    }
    selectedTopicThumbnailPrompt = topic.thumbnailPrompt || topic.thumbnail_prompt || "";
    selectedMainCharacter =
      topic.pillarUseMainCharacter
        ? (topic.pillarMainCharacterDescription || "").trim()
        : "";
    selectedThumbnailUseMainCharacter =
      topic.channelThumbnailUseMainCharacter ??
      topic.channel_thumbnail_use_main_character ??
      true;

    thumbnailNavWrapper?.classList.remove("hidden");

    let scenes = [];
    if (topic.scenesJson) {
      try {
        scenes =
          typeof topic.scenesJson === "string"
            ? JSON.parse(topic.scenesJson)
            : topic.scenesJson;
      } catch (e) {
        addLog("Failed to parse scenes_json", "error");
      }
    }

    if (scenes.length > 0) {
      currentScenes = scenes;

      // Send context instruction to Flow agent immediately with batch_count and channel theme
      const batchCount = Math.max(1, parseInt(batchCountInput?.value) || 3);
      const instruction = buildInstruction(
        topic.title,
        batchCount,
        selectedChannelTheme,
      );
      addLog(
        `📋 Sending context instruction to Flow agent (batch size: ${batchCount})…`,
        "start",
      );
      const instrRes = await bg({ type: "sendInstruction", instruction });
      if (instrRes.ok) {
        addLog(`✓ Context instruction sent: "${topic.title}"`, "success");
      } else {
        addLog(
          "⚠ Could not send instruction: " +
            (instrRes.error || "Flow tab not found") +
            " — you can still generate manually",
          "warn",
        );
      }

      renderScenes(scenes);
      scenesCard.classList.remove("hidden");
      startBtn.disabled = false;
    } else {
      addLog("No scenes found in this topic", "warn");
    }
  } else {
    addLog("Failed to load topic details: " + (res.error || "unknown"), "error");
  }
});

// ── THUMBNAIL NAVIGATION & CONTROLS ──
openThumbnailBtn?.addEventListener("click", () => {
  showThumbnailScreen();
});

backToScenesBtn?.addEventListener("click", () => {
  thumbnailScreen.classList.add("hidden");
  mainScreen.classList.remove("hidden");
});

function buildThumbnailInstruction(topicTitle, thumbPrompt, thumbTheme) {
  const template =
    typeof setup !== "undefined" && setup.thumbnail_instruction
      ? setup.thumbnail_instruction
      : `Hi, I need you to assist me in generating a high-converting YouTube thumbnail for content titled "{topicTitle}".\n\nthumbnail_prompt: "{thumbnail_prompt}"\n\nEnsure only one Image is Generated. Name the image thumbnail.png.\n\nwhen generating images ensure that image follow this theme\n"{channel_thumbnail_generation_theme}"`;

  const themeText = formatThemeText(thumbTheme || selectedChannelThumbnailTheme || selectedChannelTheme);
  const promptText = (thumbPrompt || selectedTopicThumbnailPrompt || `High-converting YouTube thumbnail for "${topicTitle}"`).trim();

  const characterBlock = selectedThumbnailUseMainCharacter
    ? formatMainCharacterBlock(selectedMainCharacter)
    : "";

  return `${template
    .replace(/\{topicTitle\}/g, topicTitle)
    .replace(/\{thumbnail_prompt\}/g, promptText)
    .replace(/\{thumbnailPrompt\}/g, promptText)
    .replace(/\{channel_thumbnail_generation_theme\}/g, themeText)
    .replace(/\{channelThumbnailTheme\}/g, themeText)}${characterBlock ? `\n\n${characterBlock}` : ""}`;
}

generateThumbnailBtn?.addEventListener("click", async () => {
  const prompt = thumbnailPromptInput.value.trim();
  const theme = thumbnailThemeInput.value.trim();

  if (!prompt) {
    addLog("Please enter a thumbnail prompt", "warn");
    return;
  }

  const instruction = buildThumbnailInstruction(selectedTopicTitle, prompt, theme);

  const queue = [
    {
      prompt: instruction,
      sceneNumbers: ["thumbnail"],
      sceneNumber: "thumbnail",
      downloadName: "thumbnail",
      sceneCount: 1,
      label: "Thumbnail",
      batchIndex: 1,
      totalBatches: 1,
      isThumbnail: true,
    },
  ];

  addLog(`▶ Generating thumbnail for "${selectedTopicTitle}"…`, "start");
  thumbProgressCard?.classList.remove("hidden");
  thumbStatusText.textContent = "Sending thumbnail instruction to Flow agent…";
  generateThumbnailBtn.disabled = true;

  const isAutoDl = thumbAutoDownloadCheckbox
    ? thumbAutoDownloadCheckbox.checked
    : (autoDownloadCheckbox?.checked ?? false);

  const res = await bg({
    type: "start",
    queue,
    totalScenes: 1,
    channelSlug: selectedChannelSlug,
    topicSlug: selectedTopicSlug,
    autoDownload: isAutoDl,
  });

  if (res.ok) {
    thumbStatusText.textContent = "Generating thumbnail…";
  } else {
    addLog("Thumbnail generation failed to start: " + res.error, "error");
    generateThumbnailBtn.disabled = false;
    thumbStatusText.textContent = "Failed";
  }
});

// ── THEME & CAMERA FRAMING UTILITIES ──

function formatThemeText(theme) {
  if (!theme) return "cinematic, high quality, consistent style";

  let obj = theme;
  if (typeof theme === "string") {
    const trimmed = theme.trim();
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      try {
        obj = JSON.parse(trimmed);
      } catch {
        return trimmed;
      }
    } else {
      return trimmed || "cinematic, high quality, consistent style";
    }
  }

  if (obj && typeof obj === "object" && !Array.isArray(obj)) {
    const lines = ["VISUAL IDENTITY", ""];
    const style = obj.visualStyle || obj.visual_style || obj.style;
    const palette = obj.colorPalette || obj.color_palette || obj.colors;
    const render = obj.rendering || obj.render || obj.lighting;
    const bg = obj.backgroundTreatment || obj.background_treatment || obj.background;

    if (style) lines.push(`Visual Style:\n${style}\n`);
    if (palette) lines.push(`Color Palette:\n${palette}\n`);
    if (render) lines.push(`Rendering:\n${render}\n`);
    if (bg) lines.push(`Background Treatment:\n${bg}\n`);

    if (lines.length > 2) {
      return lines.join("\n").trim();
    }
  }

  return typeof theme === "string" ? theme.trim() : "cinematic, high quality, consistent style";
}

function formatMainCharacterBlock(characterDescription) {
  const description = (characterDescription || "").trim();
  return description
    ? `MAIN CHARACTER IDENTITY:\n${description}`
    : "";
}

function formatCameraFraming(shotType, cameraAngle, lens) {
  const parts = [];
  const cleanShot = (shotType || "").trim();
  const cleanAngle = (cameraAngle || "").trim();
  const cleanLens = (lens || "").trim();

  if (cleanShot) {
    const readable = cleanShot.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    parts.push(readable.toLowerCase().includes("shot") ? readable : `${readable} Shot`);
  }
  if (cleanAngle) {
    const readable = cleanAngle.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    parts.push(readable.toLowerCase().includes("angle") ? readable : `${readable} Angle`);
  }
  if (cleanLens) {
    parts.push(cleanLens);
  }

  return parts.length > 0 ? parts.join(", ") : "";
}

// ── SCENES RENDERING ──

// Helper: normalize scene prompt items for both multi-image structure and legacy single-image structure, with camera framing
function getScenePromptItems(scene) {
  const sceneShot = scene.shot_type || scene.shotType || "";
  const sceneAngle = scene.camera_angle || scene.cameraAngle || "";
  const sceneLens = scene.lens || "";

  if (Array.isArray(scene.images) && scene.images.length > 0) {
    if (scene.images.length === 1) {
      const img = scene.images[0];
      const prompt = (img?.image_prompt || scene.image_prompt || "").trim();
      const shotType = (img?.shot_type || img?.shotType || sceneShot).trim();
      const cameraAngle = (img?.camera_angle || img?.cameraAngle || sceneAngle).trim();
      const lens = (img?.lens || sceneLens).trim();
      const framing = formatCameraFraming(shotType, cameraAngle, lens);

      return [
        {
          id: `${scene.scene_number}`,
          tag: `scene_${scene.scene_number}`,
          sceneNumber: scene.scene_number,
          imageNumber: 1,
          audioText: scene.audio_text,
          prompt,
          shotType,
          cameraAngle,
          lens,
          framing,
          isMulti: false,
        },
      ];
    }
    return scene.images.map((img, idx) => {
      const imgNum = img?.image_number || idx + 1;
      const shotType = (img?.shot_type || img?.shotType || sceneShot).trim();
      const cameraAngle = (img?.camera_angle || img?.cameraAngle || sceneAngle).trim();
      const lens = (img?.lens || sceneLens).trim();
      const framing = formatCameraFraming(shotType, cameraAngle, lens);

      return {
        id: `${scene.scene_number}_${imgNum}`,
        tag: `scene_${scene.scene_number}_${imgNum}`,
        sceneNumber: scene.scene_number,
        imageNumber: imgNum,
        audioText: scene.audio_text,
        prompt: (img?.image_prompt || "").trim(),
        shotType,
        cameraAngle,
        lens,
        framing,
        isMulti: true,
      };
    });
  }

  const prompt = (scene.image_prompt || "").trim();
  const framing = formatCameraFraming(sceneShot, sceneAngle, sceneLens);
  return [
    {
      id: `${scene.scene_number}`,
      tag: `scene_${scene.scene_number}`,
      sceneNumber: scene.scene_number,
      imageNumber: 1,
      audioText: scene.audio_text,
      prompt,
      shotType: sceneShot,
      cameraAngle: sceneAngle,
      lens: sceneLens,
      framing,
      isMulti: false,
    },
  ];
}

function hasScenePrompts(scene) {
  return getScenePromptItems(scene).some((it) => Boolean(it.prompt));
}

// ── SCENES RENDERING ──

function renderScenes(scenes) {
  scenesList.innerHTML = "";
  sceneCount.textContent = scenes.length;
  selectedSceneNumbers.clear();

  for (let i = 0; i < scenes.length; i++) {
    const scene = scenes[i];
    const num = scene.scene_number || i + 1;
    const items = getScenePromptItems(scene);
    const promptSummary = items
      .map((it) => {
        const prefix = it.isMulti ? `[img ${it.imageNumber}]: ` : "";
        return `${prefix}${it.prompt}`;
      })
      .filter(Boolean)
      .join(" | ");

    const framingBadges = items
      .map((it) => (it.framing ? (it.isMulti ? `Img ${it.imageNumber}: ${it.framing}` : it.framing) : ""))
      .filter(Boolean);

    const framingHtml = framingBadges.length > 0
      ? `<div class="framing-badge" title="Camera Framing directive">${escapeHtml(framingBadges.join(" · "))}</div>`
      : "";

    const div = document.createElement("div");
    div.className = "scene-item";
    div.dataset.sceneNum = num;

    const badge =
      items.length > 1
        ? `<span style="font-size:10px;background:#334155;color:#94a3b8;border-radius:4px;padding:1px 4px;margin-left:4px;">${items.length} imgs</span>`
        : "";

    div.innerHTML = `
      <input type="checkbox" class="scene-checkbox" data-scene-num="${num}" title="Select for generation" />
      <span class="scene-num">${num}${badge}</span>
      <span class="scene-prompt">
        ${escapeHtml(promptSummary || "(no prompt)")}
        ${framingHtml}
      </span>
      <button type="button" class="btn-scene-gen" title="Generate this scene image">▶</button>
    `;

    const cb = div.querySelector(".scene-checkbox");
    cb.addEventListener("click", (e) => {
      e.stopPropagation();
      const maxBatch = Math.max(1, parseInt(batchCountInput?.value) || 3);
      if (cb.checked) {
        if (selectedSceneNumbers.size >= maxBatch) {
          cb.checked = false;
          div.classList.remove("selected");
          addLog(
            `Cannot select more than ${maxBatch} scene(s) (batch count limit: ${maxBatch})`,
            "warn",
          );
          return;
        }
        selectedSceneNumbers.add(scene.scene_number);
        div.classList.add("selected");
      } else {
        selectedSceneNumbers.delete(scene.scene_number);
        div.classList.remove("selected");
      }
      updateSelectedScenesUI();
    });

    // Per-scene generate handler
    div.querySelector(".btn-scene-gen").addEventListener("click", (e) => {
      e.stopPropagation();
      generateSingleScene(scene);
    });
    scenesList.appendChild(div);
  }
  updateSelectedScenesUI();
}

function updateSelectedScenesUI() {
  const count = selectedSceneNumbers.size;
  if (count > 0) {
    unselectAllBtn?.classList.remove("hidden");
    selectedCountBadge.textContent = `${count} selected`;
    selectedCountBadge.classList.remove("hidden");
    genSelectedCount.textContent = count;
    genSelectedBtn.classList.remove("hidden");
  } else {
    unselectAllBtn?.classList.add("hidden");
    selectedCountBadge.classList.add("hidden");
    genSelectedBtn.classList.add("hidden");
  }
}

unselectAllBtn?.addEventListener("click", () => {
  selectedSceneNumbers.clear();
  const checkboxes = scenesList?.querySelectorAll(".scene-checkbox") || [];
  checkboxes.forEach((cb) => {
    cb.checked = false;
  });
  const items = scenesList?.querySelectorAll(".scene-item") || [];
  items.forEach((item) => {
    item.classList.remove("selected");
  });
  updateSelectedScenesUI();
});

function buildBatchPrompt(scenesChunk, channelTheme = "") {
  const scenesText = scenesChunk
    .map((s) => {
      const items = getScenePromptItems(s).filter((it) => it.prompt);
      return items
        .map((it) => {
          const audioLine = it.audioText
            ? `audio_text: "${it.audioText.trim()}"\n`
            : "";
          const framingLine = it.framing
            ? `camera_framing: "${it.framing}"\n`
            : "";
          return `${it.tag}\n${audioLine}${framingLine}image_prompt: "${it.prompt}"`;
        })
        .join("\n\n");
    })
    .filter(Boolean)
    .join("\n\n");

  const themeText = formatThemeText(channelTheme || selectedChannelTheme);
  const themeTemplate =
    typeof setup !== "undefined" && setup.theme_instruction
      ? setup.theme_instruction
      : `when generating images ensure that image follow this theme\n"{channel_image_generation_theme}"`;

  const formattedTheme = themeTemplate
    .replace(/\{channel_image_generation_theme\}/g, themeText)
    .replace(/\{channelImageTheme\}/g, themeText);

  const characterBlock = formatMainCharacterBlock(selectedMainCharacter);
  return `${scenesText}\n\n${formattedTheme}${characterBlock ? `\n\n${characterBlock}` : ""}`;
}

function buildMissingScenesPrompt(scenesList, channelTheme = "") {
  const headerTemplate =
    typeof setup !== "undefined" && setup.missing_scenes_header
      ? setup.missing_scenes_header
      : "Lets Focus on Generating for these scenes";

  const scenesText = scenesList
    .map((s) => {
      const items = getScenePromptItems(s).filter((it) => it.prompt);
      return items
        .map((it) => {
          const audioLine = it.audioText
            ? `audio_text: "${it.audioText.trim()}"\n`
            : "";
          const framingLine = it.framing
            ? `camera_framing: "${it.framing}"\n`
            : "";
          return `${it.tag}\n${audioLine}${framingLine}image_prompt: "${it.prompt}"`;
        })
        .join("\n\n");
    })
    .filter(Boolean)
    .join("\n\n");

  const themeText = formatThemeText(channelTheme || selectedChannelTheme);
  const themeTemplate =
    typeof setup !== "undefined" && setup.theme_instruction
      ? setup.theme_instruction
      : `when generating images ensure that image follow this theme\n"{channel_image_generation_theme}"`;

  const formattedTheme = themeTemplate
    .replace(/\{channel_image_generation_theme\}/g, themeText)
    .replace(/\{channelImageTheme\}/g, themeText);

  const characterBlock = formatMainCharacterBlock(selectedMainCharacter);
  return `${headerTemplate}\n\n${scenesText}\n\n${formattedTheme}${characterBlock ? `\n\n${characterBlock}` : ""}`;
}

async function generateSingleScene(scene) {
  const items = getScenePromptItems(scene).filter((it) => it.prompt);
  if (items.length === 0) {
    addLog(`Scene ${scene.scene_number} has no image prompt`, "error");
    return;
  }

  const sceneNumbers = items.map((it) => it.id);
  const label =
    items.length > 1
      ? `Scene ${scene.scene_number} (${items.length} images)`
      : `Scene ${scene.scene_number}`;

  const queue = [
    {
      prompt: buildBatchPrompt([scene], selectedChannelTheme),
      sceneNumbers,
      sceneNumber: sceneNumbers[0],
      sceneCount: items.length,
      label,
      batchIndex: 1,
      totalBatches: 1,
    },
  ];

  addLog(
    `▶ Generating scene ${scene.scene_number} (${items.length} image${items.length === 1 ? "" : "s"})…`,
    "start",
  );
  progressCard.classList.remove("hidden");
  updateProgress(0, items.length);

  document
    .querySelectorAll(".btn-scene-gen")
    .forEach((b) => (b.disabled = true));

  const res = await bg({
    type: "start",
    queue,
    totalScenes: items.length,
    channelSlug: selectedChannelSlug,
    topicSlug: selectedTopicSlug,
    autoDownload: autoDownloadCheckbox?.checked ?? false,
  });

  if (res.ok) {
    setRunningUI(true, false);
    statusText.textContent = `Generating scene ${scene.scene_number}…`;
  } else {
    addLog("Start failed: " + res.error, "error");
    document
      .querySelectorAll(".btn-scene-gen")
      .forEach((b) => (b.disabled = false));
  }
}

// ── GENERATE SELECTED SCENES ──
genSelectedBtn.addEventListener("click", async () => {
  if (selectedSceneNumbers.size === 0) return;

  const selectedScenes = currentScenes
    .filter((s) => selectedSceneNumbers.has(s.scene_number) && hasScenePrompts(s))
    .sort((a, b) => a.scene_number - b.scene_number);

  if (selectedScenes.length === 0) {
    addLog("No valid prompts in selected scenes", "error");
    return;
  }

  const allItems = selectedScenes.flatMap((s) =>
    getScenePromptItems(s).filter((it) => it.prompt),
  );
  const sceneNumbers = allItems.map((it) => it.id);
  const label =
    selectedScenes.length === 1
      ? allItems.length > 1
        ? `Scene ${selectedScenes[0].scene_number} (${allItems.length} images)`
        : `Scene ${selectedScenes[0].scene_number}`
      : `Scenes ${selectedScenes.map((s) => s.scene_number).join(", ")} (${allItems.length} images)`;

  const queue = [
    {
      prompt: buildMissingScenesPrompt(selectedScenes, selectedChannelTheme),
      sceneNumbers,
      sceneNumber: sceneNumbers[0],
      sceneCount: allItems.length,
      label,
      batchIndex: 1,
      totalBatches: 1,
    },
  ];

  addLog(
    `▶ Generating for ${selectedScenes.length} selected scene(s) (${allItems.length} image(s)): ${label}…`,
    "start",
  );
  progressCard.classList.remove("hidden");
  updateProgress(0, allItems.length);

  setRunningUI(true, false);

  const res = await bg({
    type: "start",
    queue,
    totalScenes: allItems.length,
    channelSlug: selectedChannelSlug,
    topicSlug: selectedTopicSlug,
    autoDownload: autoDownloadCheckbox?.checked ?? false,
  });

  if (res.ok) {
    statusText.textContent = `Generating ${label}…`;
  } else {
    addLog("Start failed: " + res.error, "error");
    setRunningUI(false, false);
  }
});

function escapeHtml(s) {
  const d = document.createElement("div");
  d.textContent = s;
  return d.innerHTML;
}

// ── INSTRUCTION PROMPT ──
function buildInstruction(topicTitle, batchCount = 3, channelTheme = "") {
  const template =
    typeof setup !== "undefined" && setup.start_up_instruction
      ? setup.start_up_instruction
      : `Hi, I need you to assist me in generating images for content titled "{topicTitle}".

I will provide the prompts for each scene in batches of "{batch_count}", and you would generate the image.
each scene prompt would be mapped with a scene identifier.
eg 
scene_1
audio_text: "the words that would be spoken"
image_prompt: "<image prompt text for scene 1>"

scene_2_1
audio_text: "the words that would be spoken"
image_prompt: "<image prompt text for image 1 of scene 2>"

scene_2_2
audio_text: "the words that would be spoken"
image_prompt: "<image prompt text for image 2 of scene 2>"

scene_3
audio_text: "the words that would be spoken"
image_prompt: "<image prompt text for scene 3>"


Ensure only one Image is Generated Per Prompt. Name each image by its scene identifier:
- For single-image scenes: name by scene number (e.g. 1.png, 3.png)
- For multi-image scenes: name by scene and image number (e.g. 2_1.png, 2_2.png)

when generating images ensure that image follow this theme
"{channel_image_generation_theme}"

make sure the generated images are inline (visual description) of what is being said in the audio-text.
`;

  const themeText = formatThemeText(channelTheme || selectedChannelTheme);
  const characterBlock = formatMainCharacterBlock(selectedMainCharacter);

  return `${template
    .replace(/\{topicTitle\}/g, topicTitle)
    .replace(/\{batch_count\}/g, String(batchCount))
    .replace(/\{batchCount\}/g, String(batchCount))
    .replace(
      /\{channel_image_generation_theme\}/g,
      themeText || "cinematic, high quality, consistent style",
    )
    .replace(
      /\{channelImageTheme\}/g,
      themeText || "cinematic, high quality, consistent style",
    )}${characterBlock ? `\n\n${characterBlock}` : ""}`;
}

// ── GENERATION CONTROLS ──

startBtn.addEventListener("click", async () => {
  if (currentScenes.length === 0) return;

  const startSceneNum = Math.max(1, parseInt(startSceneInput?.value) || 1);
  const batchCount = Math.max(1, parseInt(batchCountInput?.value) || 3);

  const validScenes = currentScenes
    .filter((s) => hasScenePrompts(s) && s.scene_number >= startSceneNum)
    .sort((a, b) => a.scene_number - b.scene_number);

  if (validScenes.length === 0) {
    addLog(
      `No image prompts in scenes (from Scene ${startSceneNum} onward)`,
      "error",
    );
    return;
  }

  const queue = [];
  const totalBatches = Math.ceil(validScenes.length / batchCount);
  let totalImagesCount = 0;

  for (let i = 0; i < validScenes.length; i += batchCount) {
    const chunk = validScenes.slice(i, i + batchCount);
    const chunkItems = chunk.flatMap((s) =>
      getScenePromptItems(s).filter((it) => it.prompt),
    );
    const sceneNumbers = chunkItems.map((it) => it.id);
    totalImagesCount += chunkItems.length;

    const label =
      chunk.length === 1
        ? chunkItems.length > 1
          ? `Scene ${chunk[0].scene_number} (${chunkItems.length} images)`
          : `Scene ${chunk[0].scene_number}`
        : `Scenes ${chunk[0].scene_number}–${chunk[chunk.length - 1].scene_number} (${chunkItems.length} images)`;

    queue.push({
      prompt: buildBatchPrompt(chunk, selectedChannelTheme),
      sceneNumbers,
      sceneNumber: sceneNumbers[0],
      sceneCount: chunkItems.length,
      label,
      batchIndex: Math.floor(i / batchCount) + 1,
      totalBatches,
    });
  }

  addLog(
    `Starting generation: ${validScenes.length} scenes (${totalImagesCount} image(s), starting from Scene ${startSceneNum}) in ${queue.length} batch${queue.length === 1 ? "" : "es"} (batch size: ${batchCount})`,
    "start",
  );
  progressCard.classList.remove("hidden");
  updateProgress(0, totalImagesCount);

  const res = await bg({
    type: "start",
    queue,
    totalScenes: totalImagesCount,
    channelSlug: selectedChannelSlug,
    topicSlug: selectedTopicSlug,
    autoDownload: autoDownloadCheckbox?.checked ?? false,
  });

  if (res.ok) {
    setRunningUI(true, false);
    statusText.textContent = "Starting…";
  } else {
    addLog("Start failed: " + res.error, "error");
  }
});

pauseBtn.addEventListener("click", async () => {
  const state = await bg({ type: "state" });
  if (state.ok && state.paused) {
    await bg({ type: "resume" });
    pauseBtn.textContent = "Pause";
    statusText.textContent = "Resumed";
    addLog("Resumed", "info");
  } else {
    await bg({ type: "pause" });
    pauseBtn.textContent = "Resume";
    statusText.textContent = "Paused";
    addLog("Paused", "warn");
  }
});

stopBtn.addEventListener("click", async () => {
  await bg({ type: "stop" });
  setRunningUI(false, false);
  statusText.textContent = "Stopped";
  if (generateThumbnailBtn) generateThumbnailBtn.disabled = false;
  addLog("Stopped by user", "warn");
});

function setRunningUI(running, paused) {
  startBtn.disabled = running;
  channelSelect.disabled = running;
  pillarSelect.disabled = running;
  topicSelect.disabled = running;
  if (startSceneInput) startSceneInput.disabled = running;
  if (batchCountInput) batchCountInput.disabled = running;
  if (genSelectedBtn) genSelectedBtn.disabled = running;
  if (openThumbnailBtn) openThumbnailBtn.disabled = running;
  if (generateThumbnailBtn) generateThumbnailBtn.disabled = running;
  if (autoDownloadCheckbox) autoDownloadCheckbox.disabled = running;
  if (thumbAutoDownloadCheckbox) thumbAutoDownloadCheckbox.disabled = running;
  pauseBtn.disabled = !running;
  stopBtn.disabled = !running;
  pauseBtn.textContent = paused ? "Resume" : "Pause";
  // Toggle per-scene generate buttons and checkboxes
  document
    .querySelectorAll(".btn-scene-gen")
    .forEach((b) => (b.disabled = running));
  document
    .querySelectorAll(".scene-checkbox")
    .forEach((b) => (b.disabled = running));
}

function updateProgress(current, total) {
  const pct = total > 0 ? (current / total) * 100 : 0;
  progressBar.style.width = pct + "%";
  progressText.textContent = `${current} / ${total}`;
}

// ── PROGRESS MESSAGES FROM BACKGROUND ──
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type !== "progress") return;

  switch (msg.kind) {
    case "start":
      if (msg.job?.isInstruction) {
        statusText.textContent = "Sending instruction to agent…";
        addLog("📋 Sending instruction to agent…", "start");
      } else if (msg.job?.isThumbnail) {
        if (thumbStatusText) thumbStatusText.textContent = "Generating thumbnail image in Flow…";
        addLog("▶ Thumbnail: sending prompt to agent…", "start");
      } else {
        const label =
          msg.job?.label ||
          (msg.job?.sceneNumbers
            ? `Scenes ${msg.job.sceneNumbers.join(", ")}`
            : `Scene ${msg.job?.sceneNumber || msg.index + 1}`);
        const batchInfo =
          msg.job?.totalBatches > 1
            ? ` [Batch ${msg.job.batchIndex}/${msg.job.totalBatches}]`
            : "";
        statusText.textContent = `Generating ${label}${batchInfo}…`;
        addLog(`▶ ${label}${batchInfo}: sending prompt…`, "start");
      }
      break;

    case "done":
      if (msg.job?.isThumbnail) {
        if (thumbStatusText) thumbStatusText.textContent = "✓ Thumbnail complete!";
        addLog("✓ Thumbnail generation complete!", "success");
        if (generateThumbnailBtn) generateThumbnailBtn.disabled = false;
      } else if (!msg.job?.isInstruction) {
        const completed =
          msg.completedScenes != null ? msg.completedScenes : msg.index + 1;
        const total =
          msg.totalScenes != null
            ? msg.totalScenes
            : msg.total || currentScenes.length;
        const label =
          msg.job?.label ||
          (msg.job?.sceneNumbers
            ? `Scenes ${msg.job.sceneNumbers.join(", ")}`
            : `Scene ${msg.job?.sceneNumber || msg.index + 1}`);
        updateProgress(completed, total);
        addLog(`✓ ${label} complete (${completed}/${total} scenes)`, "success");
      }
      break;

    case "info":
      addLog(msg.message, "info");
      break;

    case "warn":
      addLog(msg.message, "warn");
      break;

    case "error":
      addLog(msg.message, "error");
      if (generateThumbnailBtn) generateThumbnailBtn.disabled = false;
      break;

    case "finished":
      setRunningUI(false, false);
      if (generateThumbnailBtn) generateThumbnailBtn.disabled = false;
      const finalTotal = msg.total || currentScenes.length;
      updateProgress(finalTotal, finalTotal);
      statusText.textContent = "✓ All complete!";
      addLog(`✓ Finished! All tasks complete.`, "success");
      document
        .querySelectorAll(".btn-scene-gen")
        .forEach((b) => (b.disabled = false));
      break;

    case "stopped":
      setRunningUI(false, false);
      statusText.textContent = "Stopped";
      if (thumbStatusText) thumbStatusText.textContent = "Stopped";
      if (generateThumbnailBtn) generateThumbnailBtn.disabled = false;
      break;
  }
});

// ── Boot ──
init();
