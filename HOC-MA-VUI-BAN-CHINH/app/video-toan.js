/* Bản 2.87 · Video minh họa Toán (thầy Khái đưa vào). Chạy trong khung của index.html, xem video-toan-cau.js. */
'use strict';
// =========================================================================
// 1. CONFIGURATION & GEMINI MODELS (STABLE & COST-EFFECTIVE)
// =========================================================================
// Mọi lượt gọi AI đi qua cầu nối của app (video-toan-cau.js): chung API key, mô hình Gemini, cách báo lỗi.
let CAU = null;
try { CAU = window.parent !== window ? window.parent.hmvVideoToanCau || null : null; } catch (_) {}

const WIDTH = 1280;
const HEIGHT = 720;
const FPS = 30;

const VOICE_CONFIG = {
  female: { label: "Cô giáo", geminiVoice: "Aoede", speechRate: 0.96, speechPitch: 1.08 },
  male: { label: "Thầy giáo", geminiVoice: "Puck", speechRate: 0.96, speechPitch: 0.90 }
};

// 4 Built-in GDPT 2018 Sample Plans (Work immediately without API Key)
const SAMPLE_PLANS = {
  grade1: {
    title: "Lan có thêm quả cam",
    gradeLabel: "Toán Lớp 1",
    problemText: "Lan có 5 quả cam, mẹ cho Lan thêm 4 quả cam nữa. Hỏi Lan có tất cả bao nhiêu quả cam?",
    themeColor: "#EA580C",
    sceneTypeBg: "orchard",
    sceneEmoji: "🍊",
    diagramType: "counting",
    diagramData: {
      unit: "quả cam",
      itemEmoji: "🍊",
      group1Label: "Lan có",
      group1Count: 5,
      group2Label: "Mẹ cho thêm",
      group2Count: 4,
      questionLabel: "Tất cả có: ? quả cam",
      hintText: "Gộp 5 quả cam và 4 quả cam lại với nhau."
    },
    scenes: [
      { type: "intro", label: "Bối cảnh", narration: "Hôm nay bạn Lan được mẹ thưởng những quả cam chín mọng thật ngon.", subtitle: "Bạn Lan được mẹ thưởng những quả cam chín mọng!", estimatedDuration: 3.4 },
      { type: "data1", label: "Lan có", narration: "Ban đầu, Lan có 5 quả cam.", subtitle: "Ban đầu: Lan có 5 quả cam.", estimatedDuration: 2.3 },
      { type: "data2", label: "Cho thêm", narration: "Mẹ cho Lan thêm 4 quả cam nữa.", subtitle: "Mẹ cho thêm: 4 quả cam nữa.", estimatedDuration: 2.4 },
      { type: "summary", label: "Câu hỏi", narration: "Hỏi Lan có tất cả bao nhiêu quả cam? Các bé cùng suy nghĩ nhé!", subtitle: "Hỏi: Lan có tất cả bao nhiêu quả cam? (? quả cam)", estimatedDuration: 3.6 }
    ]
  },
  grade3: {
    title: "Cửa hàng gạo - Buổi sáng và buổi chiều",
    gradeLabel: "Toán Lớp 3",
    problemText: "Buổi sáng cửa hàng bán được 30 kg gạo, buổi chiều bán nhiều hơn buổi sáng 15 kg gạo. Hỏi buổi chiều cửa hàng bán được bao nhiêu ki-lô-gam gạo?",
    themeColor: "#2563EB",
    sceneTypeBg: "shop",
    sceneEmoji: "🌾",
    diagramType: "segment_compare",
    diagramData: {
      unit: "kg",
      row1Label: "Buổi sáng",
      row1Value: 30,
      row1Text: "30 kg",
      row2Label: "Buổi chiều",
      compareType: "more",
      diffValue: 15,
      diffText: "Nhiều hơn 15 kg",
      questionText: "? kg",
      hintText: "Buổi chiều nhiều hơn buổi sáng nên lấy số kg buổi sáng cộng thêm 15 kg."
    },
    scenes: [
      { type: "intro", label: "Bối cảnh", narration: "Cùng ghé thăm một cửa hàng gạo rất nhộn nhịp nhé.", subtitle: "Cùng ghé thăm một cửa hàng gạo thật nhộn nhịp!", estimatedDuration: 2.9 },
      { type: "data1", label: "Buổi sáng", narration: "Buổi sáng, cửa hàng bán được 30 ki-lô-gam gạo.", subtitle: "Buổi sáng: bán được 30 kg gạo.", estimatedDuration: 2.9 },
      { type: "data2", label: "Buổi chiều", narration: "Buổi chiều bán nhiều hơn buổi sáng 15 ki-lô-gam gạo.", subtitle: "Buổi chiều: nhiều hơn buổi sáng 15 kg gạo.", estimatedDuration: 3.1 },
      { type: "summary", label: "Tóm tắt", narration: "Hỏi buổi chiều cửa hàng bán được bao nhiêu ki-lô-gam gạo? Các em cùng suy nghĩ nhé!", subtitle: "Hỏi: Buổi chiều bán được bao nhiêu kg gạo? (? kg)", estimatedDuration: 4.0 }
    ]
  },
  grade4: {
    title: "Tổng và hiệu số cây lớp 4A và 4B",
    gradeLabel: "Toán Lớp 4",
    problemText: "Hai lớp 4A và 4B trồng được tất cả 60 cây xanh. Lớp 4A trồng nhiều hơn lớp 4B là 8 cây. Hỏi mỗi lớp trồng được bao nhiêu cây xanh?",
    themeColor: "#7C3AED",
    sceneTypeBg: "schoolyard",
    sceneEmoji: "🌳",
    diagramType: "segment_sum_diff",
    diagramData: {
      unit: "cây",
      row1Label: "Lớp 4A",
      row2Label: "Lớp 4B",
      totalText: "60 cây",
      diffText: "8 cây",
      row1Question: "? cây",
      row2Question: "? cây",
      hintText: "Dạng toán Tìm hai số khi biết Tổng và Hiệu."
    },
    scenes: [
      { type: "intro", label: "Bối cảnh", narration: "Hưởng ứng Tết trồng cây, hai lớp 4A và 4B cùng nhau trồng cây xanh ở sân trường.", subtitle: "Hai lớp 4A và 4B cùng nhau trồng cây xanh ở sân trường!", estimatedDuration: 3.8 },
      { type: "data1", label: "Tổng số cây", narration: "Cả hai lớp trồng được tất cả 60 cây xanh.", subtitle: "Tổng số cây hai lớp: 60 cây.", estimatedDuration: 2.7 },
      { type: "data2", label: "Hiệu số cây", narration: "Trong đó, lớp 4A trồng nhiều hơn lớp 4B là 8 cây.", subtitle: "Lớp 4A nhiều hơn lớp 4B: 8 cây.", estimatedDuration: 2.9 },
      { type: "summary", label: "Tóm tắt", narration: "Hỏi mỗi lớp trồng được bao nhiêu cây xanh? Các em hãy quan sát sơ đồ và suy nghĩ nhé!", subtitle: "Hỏi: Lớp 4A: ? cây  •  Lớp 4B: ? cây", estimatedDuration: 4.1 }
    ]
  },
  grade5: {
    title: "Diện tích mảnh vườn hình chữ nhật",
    gradeLabel: "Toán Lớp 5",
    problemText: "Một mảnh vườn hình chữ nhật có chiều dài 24 m, chiều rộng 15 m. Hỏi diện tích mảnh vườn đó là bao nhiêu mét vuông?",
    themeColor: "#059669",
    sceneTypeBg: "garden",
    sceneEmoji: "🌻",
    diagramType: "geometry",
    diagramData: {
      shape: "rectangle",
      dim1Label: "Chiều dài: 24 m",
      dim2Label: "Chiều rộng: 15 m",
      centerQuestion: "Diện tích = ? m²",
      hintText: "Muốn tính diện tích hình chữ nhật ta lấy chiều dài nhân với chiều rộng."
    },
    scenes: [
      { type: "intro", label: "Bối cảnh", narration: "Cùng khám phá một mảnh vườn hình chữ nhật đầy nắng và hoa rực rỡ nhé.", subtitle: "Cùng khám phá mảnh vườn hình chữ nhật đầy hoa rực rỡ!", estimatedDuration: 3.4 },
      { type: "data1", label: "Chiều dài", narration: "Mảnh vườn có chiều dài là 24 mét.", subtitle: "Chiều dài mảnh vườn: 24 m.", estimatedDuration: 2.4 },
      { type: "data2", label: "Chiều rộng", narration: "Và chiều rộng đo được là 15 mét.", subtitle: "Chiều rộng mảnh vườn: 15 m.", estimatedDuration: 2.4 },
      { type: "summary", label: "Câu hỏi", narration: "Hỏi diện tích mảnh vườn đó là bao nhiêu mét vuông? Các em hãy tự tính nhé!", subtitle: "Hỏi: Diện tích mảnh vườn = ? m²", estimatedDuration: 3.7 }
    ]
  }
};

// =========================================================================
// 2. STATE & DOM REFERENCES
// =========================================================================
let selectedVoice = "female";
let uploadedImageBase64 = null;
let uploadedImageMime = null;
let currentPlan = JSON.parse(JSON.stringify(SAMPLE_PLANS.grade3));
const audioCache = {}; // { [cacheKey]: { audioBuffer, timings, totalDuration, isFallback } }

let isPlaying = false;
let isBusy = false;
let dangTaoVideo = false;
let dangChoGiong = false; // bấm Phát, đang chờ giọng AI (có thể tới một phút)
let luotPhat = 0;
let rafId = null;
let idleRafId = null;
let sharedAudioCtx = null;
let playbackSourceNode = null;
let playbackStartPerf = 0;
let lastSpokenSceneIdx = -1;
let manualPreviewSceneIdx = 3;
let cachedBrowserVoices = [];
let fallbackSceneTimer = null;

// DOM elements
const canvas = document.getElementById("stageCanvas");
const ctx = canvas.getContext("2d");
const problemInput = document.getElementById("problemInput");
const imageFileInput = document.getElementById("imageFileInput");
const btnPickImage = document.getElementById("btnPickImage");
const btnRemoveImage = document.getElementById("btnRemoveImage");
const btnClearInput = document.getElementById("btnClearInput");
const imagePreviewBox = document.getElementById("imagePreviewBox");
const imagePreviewThumb = document.getElementById("imagePreviewThumb");
const imagePreviewName = document.getElementById("imagePreviewName");

const btnSampleGrade1 = document.getElementById("btnSampleGrade1");
const btnSampleGrade3 = document.getElementById("btnSampleGrade3");
const btnSampleGrade4 = document.getElementById("btnSampleGrade4");
const btnSampleGrade5 = document.getElementById("btnSampleGrade5");

const btnVoiceFemale = document.getElementById("btnVoiceFemale");
const btnVoiceMale = document.getElementById("btnVoiceMale");
const btnTestVoice = document.getElementById("btnTestVoice");
const voiceSourceText = document.getElementById("voiceSourceText");
const voiceModeBadge = document.getElementById("voiceModeBadge");

const btnToggleAdvanced = document.getElementById("btnToggleAdvanced");
const advancedPanel = document.getElementById("advancedPanel");
const advancedChevron = document.getElementById("advancedChevron");
const selectSceneCount = document.getElementById("selectSceneCount");
const chkShowAnswer = document.getElementById("chkShowAnswer");

const btnGenerate = document.getElementById("btnGenerate");
const btnPlay = document.getElementById("btnPlay");
const playBtnIcon = document.getElementById("playBtnIcon");
const playBtnLabel = document.getElementById("playBtnLabel");
const btnReplay = document.getElementById("btnReplay");
const btnExport = document.getElementById("btnExport");

const statusDot = document.getElementById("statusDot");
const statusText = document.getElementById("statusText");
const timelineFill = document.getElementById("timelineFill");
const timeDisplay = document.getElementById("timeDisplay");
const sceneJumpContainer = document.getElementById("sceneJumpContainer");
const noticeBar = document.getElementById("noticeBar");

const inlineExportBox = document.getElementById("inlineExportBox");
const inlineExportText = document.getElementById("inlineExportText");
const inlineExportPct = document.getElementById("inlineExportPct");
const inlineExportFill = document.getElementById("inlineExportFill");

const busyOverlay = document.getElementById("busyOverlay");
const busyIcon = document.getElementById("busyIcon");
const busyTitle = document.getElementById("busyTitle");
const busyDetail = document.getElementById("busyDetail");
const busyProgressBar = document.getElementById("busyProgressBar");
const busyStepLabel = document.getElementById("busyStepLabel");
const busyPercent = document.getElementById("busyPercent");

const btnOpenApiModal = document.getElementById("btnOpenApiModal");
const apiKeyStatusLabel = document.getElementById("apiKeyStatusLabel");
const genIcon = document.getElementById("genIcon");
const genLabel = document.getElementById("genLabel");
const genNotice = document.getElementById("genNotice");
const btnGenKey = document.getElementById("btnGenKey");
const btnFull = document.getElementById("btnFull");
const btnCallStudent = document.getElementById("btnCallStudent");
const lopDangChon = document.getElementById("lopDangChon");
const tenLopKho = document.getElementById("tenLopKho");
const khoVideo = document.getElementById("khoVideo");

// =========================================================================
// 3. HELPERS: STORAGE, API KEY, AUDIO UNLOCK & VIETNAMESE VOICE DETECTION
// =========================================================================
function resolveApiKey() { return !!(CAU && CAU.coKhoa()); }
function lop() { return CAU ? CAU.lop() : { ma: "chung", ten: "Chưa chọn lớp", khoi: "" }; }

// Unlock Web Audio on mobile browsers (must be called directly inside click/tap)
function unlockAudioContext() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
      sharedAudioCtx = new AC();
    }
    if (sharedAudioCtx.state === "suspended") {
      sharedAudioCtx.resume().catch(() => {});
    }
    // Play 1 silent sample to unlock iOS Safari audio output
    const silent = sharedAudioCtx.createBuffer(1, 1, 22050);
    const src = sharedAudioCtx.createBufferSource();
    src.buffer = silent;
    src.connect(sharedAudioCtx.destination);
    src.start(0);
    return sharedAudioCtx;
  } catch (_) {
    return null;
  }
}

function refreshBrowserVoices() {
  if (!("speechSynthesis" in window)) return [];
  try {
    cachedBrowserVoices = window.speechSynthesis.getVoices() || [];
  } catch (_) {
    cachedBrowserVoices = [];
  }
  updateVoiceSourceStatus();
  return cachedBrowserVoices;
}

function pickBestVietnameseBrowserVoice(voiceKey) {
  let voices = cachedBrowserVoices;
  if (!voices.length && "speechSynthesis" in window) {
    try {
      voices = window.speechSynthesis.getVoices() || [];
      cachedBrowserVoices = voices;
    } catch (_) {
      voices = [];
    }
  }
  const viVoices = voices.filter((v) => {
    const lang = (v.lang || "").toLowerCase();
    const name = (v.name || "").toLowerCase();
    return lang.startsWith("vi") || lang.includes("vn") || name.includes("vietnam") || name.includes("tiếng việt") || name.includes("linh") || name.includes("an ") || name.includes("hoaimy") || name.includes("namminh");
  });
  if (!viVoices.length) return null;

  if (voiceKey === "male") {
    const male = viVoices.find((v) => /nam|minh|male|an\b|quang|hùng/i.test(v.name || ""));
    if (male) return male;
  } else {
    const female = viVoices.find((v) => /nữ|linh|my|lan|mai|female|google/i.test(v.name || ""));
    if (female) return female;
  }
  return viVoices[0];
}

function updateVoiceSourceStatus() {
  const k = resolveApiKey();
  const viVoice = pickBestVietnameseBrowserVoice(selectedVoice);
  if (k) {
    voiceSourceText.textContent = `🎙️ Sẵn sàng giọng AI Tiếng Việt (${VOICE_CONFIG[selectedVoice].label})`;
  } else if (viVoice) {
    voiceSourceText.textContent = `🔊 Giọng Tiếng Việt thiết bị: ${viVoice.name}`;
  } else {
    voiceSourceText.textContent = "💡 Chưa có API key nên đọc bằng giọng của máy";
  }
}

function refreshApiKeyBadge() {
  const k = resolveApiKey();
  if (k) {
    apiKeyStatusLabel.textContent = "AI sẵn sàng ✓";
    btnOpenApiModal.className = "px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs sm:text-sm font-bold transition-colors flex items-center gap-1.5 cursor-pointer";
  } else {
    apiKeyStatusLabel.textContent = "Kết nối AI";
    btnOpenApiModal.className = "px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs sm:text-sm font-bold transition-colors flex items-center gap-1.5 cursor-pointer";
  }
  updateVoiceSourceStatus();
}

function setStatus(text, colorClass = "bg-emerald-500", pulse = false) {
  statusText.textContent = text;
  statusDot.className = `w-2 h-2 rounded-full ${colorClass} ${pulse ? "dot-pulse" : ""}`;
}

function showNotice(message, type = "info") {
  noticeBar.className = "px-3 py-2 rounded-xl text-xs font-semibold border";
  if (type === "warn") noticeBar.classList.add("bg-amber-50", "text-amber-900", "border-amber-200");
  else if (type === "success") noticeBar.classList.add("bg-emerald-50", "text-emerald-900", "border-emerald-200");
  else if (type === "error") noticeBar.classList.add("bg-rose-50", "text-rose-900", "border-rose-200");
  else noticeBar.classList.add("bg-blue-50", "text-blue-900", "border-blue-200");
  noticeBar.textContent = message;
  // Nhắc lại ngay dưới nút Tạo: trên điện thoại, dòng báo cạnh video nằm khuất phía trên.
  genNotice.className = noticeBar.className + " mt-2";
  genNotice.textContent = message;
  btnGenKey.classList.toggle("hidden", !(type !== "success" && /API key|Khóa Gemini/i.test(message)));
}

function showBusy(icon, title, detail, stepLabel, pct) {
  busyOverlay.classList.remove("hidden");
  busyIcon.textContent = icon;
  busyTitle.textContent = title;
  busyDetail.textContent = detail;
  busyStepLabel.textContent = stepLabel;
  const clamped = Math.max(0, Math.min(100, Math.round(pct)));
  busyProgressBar.style.width = `${clamped}%`;
  busyPercent.textContent = `${clamped}%`;
  if (dangTaoVideo) {
    genIcon.textContent = "⏳";
    genLabel.textContent = clamped < 60 ? "Đang đọc đề, soạn cảnh..." : "Đang tạo giọng đọc...";
  }
}

function hideBusy() {
  dangTaoVideo = false;
  genIcon.textContent = "✨";
  genLabel.textContent = "Tạo và phát video";
  busyOverlay.classList.add("hidden");
}

function setControlsDisabled(disabled) {
  btnGenerate.disabled = disabled;
  btnPlay.disabled = disabled;
  btnReplay.disabled = disabled;
  btnExport.disabled = disabled;
  btnVoiceFemale.disabled = disabled;
  btnVoiceMale.disabled = disabled;
  btnTestVoice.disabled = disabled;
}

function updateVoiceButtons() {
  if (selectedVoice === "female") {
    btnVoiceFemale.className = "touch-btn voice-active px-3 py-2 rounded-xl border text-sm font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer";
    btnVoiceMale.className = "touch-btn voice-idle px-3 py-2 rounded-xl border text-sm font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer";
  } else {
    btnVoiceMale.className = "touch-btn voice-active px-3 py-2 rounded-xl border text-sm font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer";
    btnVoiceFemale.className = "touch-btn voice-idle px-3 py-2 rounded-xl border text-sm font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer";
  }
  updateVoiceSourceStatus();
}

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

function getPlanCacheKey(plan, voiceKey) {
  return `${voiceKey}|${plan.scenes.map((s) => s.narration).join("|")}`;
}

function getDefaultTimingsForPlan(plan) {
  let cursor = 0;
  return plan.scenes.map((s) => {
    const words = String(s.narration || "").trim().split(/\s+/).filter(Boolean).length;
    // Tight natural pacing (~0.25s/word + 0.45s breath) to avoid dead air
    const computed = Math.max(2.1, Math.min(6.0, words * 0.25 + 0.45));
    const dur = words > 0 ? computed : Math.max(2.2, Number(s.estimatedDuration) || 3.2);
    const start = cursor;
    const end = cursor + dur;
    cursor = end;
    return { start, end };
  });
}

function updateSceneBarUI(activeIdx = manualPreviewSceneIdx, currentSec = 0) {
  const cacheKey = getPlanCacheKey(currentPlan, selectedVoice);
  const cached = audioCache[cacheKey];
  const totalDur = cached
    ? cached.totalDuration
    : getDefaultTimingsForPlan(currentPlan).slice(-1)[0].end;

  timeDisplay.textContent = `${formatTime(currentSec)} / ${formatTime(totalDur)}`;

  if (cached) {
    if (cached.isFallback) {
      voiceModeBadge.textContent = "🔊 Giọng thiết bị";
      voiceModeBadge.className = "px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-bold text-[11px]";
    } else {
      voiceModeBadge.textContent = `🎙️ AI (${VOICE_CONFIG[selectedVoice].label})`;
      voiceModeBadge.className = "px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-[11px]";
    }
  } else {
    voiceModeBadge.textContent = "Sẵn sàng tạo giọng";
    voiceModeBadge.className = "px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200 font-bold text-[11px]";
  }

  sceneJumpContainer.innerHTML = "";
  currentPlan.scenes.forEach((sc, idx) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = idx === activeIdx
      ? "px-2.5 py-1 rounded-lg bg-blue-600 text-white text-[11px] font-bold cursor-pointer transition-colors"
      : "px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer transition-colors";
    b.textContent = `C${idx + 1}: ${sc.label || ""}`;
    b.addEventListener("click", () => {
      stopPlayback();
      manualPreviewSceneIdx = idx;
      const timings = cached ? cached.timings : getDefaultTimingsForPlan(currentPlan);
      const tm = timings[idx] || { start: 0, end: 3 };
      const previewT = tm.start + Math.min(1.5, (tm.end - tm.start) * 0.6);
      timelineFill.style.width = `${(clamp01(previewT / totalDur) * 100).toFixed(1)}%`;
      renderFrame(previewT, timings, currentPlan);
      updateSceneBarUI(idx, previewT);
    });
    sceneJumpContainer.appendChild(b);
  });
}

// =========================================================================
// 4. CANVAS MOTION GRAPHIC ENGINE (1280x720, GDPT 2018, PROBLEM ON TOP)
// =========================================================================
function clamp01(v) { return Math.max(0, Math.min(1, v)); }
function easeOutCubic(t) { const x = clamp01(t); return 1 - Math.pow(1 - x, 3); }
function easeOutBack(t) {
  const x = clamp01(t);
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function drawRoundedRect(c, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rad, y);
  c.lineTo(x + w - rad, y);
  c.quadraticCurveTo(x + w, y, x + w, y + rad);
  c.lineTo(x + w, y + h - rad);
  c.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  c.lineTo(x + rad, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - rad);
  c.lineTo(x, y + rad);
  c.quadraticCurveTo(x, y, x + rad, y);
  c.closePath();
}

// Viết chữ, tự thu nhỏ cỡ chữ nếu dài hơn maxW (dùng sau khi đã đặt c.font)
function fitText(c, text, x, y, maxW) {
  const old = c.font;
  const m = /(\d+(?:\.\d+)?)px/.exec(old);
  let size = m ? Number(m[1]) : 24;
  while (size > 14 && c.measureText(text).width > maxW) {
    size -= 1;
    c.font = old.replace(/(\d+(?:\.\d+)?)px/, `${size}px`);
  }
  c.fillText(text, x, y, maxW);
  c.font = old;
}

function wrapLines(c, text, maxWidth) {
  const words = String(text || "").trim().split(/\s+/);
  const lines = [];
  let current = "";
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (c.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawCurlyBraceTop(c, x1, x2, y, height, color, lw = 3.5) {
  const mid = (x1 + x2) / 2;
  c.save();
  c.strokeStyle = color; c.lineWidth = lw; c.lineCap = "round";
  c.beginPath();
  c.moveTo(x1, y + height);
  c.quadraticCurveTo(x1, y, x1 + 14, y);
  c.lineTo(mid - 12, y);
  c.quadraticCurveTo(mid, y, mid, y - height * 0.75);
  c.quadraticCurveTo(mid, y, mid + 12, y);
  c.lineTo(x2 - 14, y);
  c.quadraticCurveTo(x2, y, x2, y + height);
  c.stroke();
  c.restore();
}

function drawCurlyBraceBottom(c, x1, x2, y, height, color, lw = 4) {
  const mid = (x1 + x2) / 2;
  c.save();
  c.strokeStyle = color; c.lineWidth = lw; c.lineCap = "round";
  c.beginPath();
  c.moveTo(x1, y - height);
  c.quadraticCurveTo(x1, y, x1 + 16, y);
  c.lineTo(mid - 14, y);
  c.quadraticCurveTo(mid, y, mid, y + height * 0.85);
  c.quadraticCurveTo(mid, y, mid + 14, y);
  c.lineTo(x2 - 16, y);
  c.quadraticCurveTo(x2, y, x2, y - height);
  c.stroke();
  c.restore();
}

function drawCurlyBraceRight(c, x, y1, y2, width, color, lw = 4) {
  const mid = (y1 + y2) / 2;
  c.save();
  c.strokeStyle = color; c.lineWidth = lw; c.lineCap = "round";
  c.beginPath();
  c.moveTo(x - width, y1);
  c.quadraticCurveTo(x, y1, x, y1 + 16);
  c.lineTo(x, mid - 14);
  c.quadraticCurveTo(x, mid, x + width * 0.85, mid);
  c.quadraticCurveTo(x, mid, x, mid + 14);
  c.lineTo(x, y2 - 16);
  c.quadraticCurveTo(x, y2, x - width, y2);
  c.stroke();
  c.restore();
}

function drawFriendlyMascot(c, x, y, t, scale = 1, thinking = false) {
  c.save();
  c.translate(x, y + Math.sin(t * 3.5) * 4);
  c.scale(scale, scale);

  // Legs
  c.fillStyle = "#1E3A8A";
  drawRoundedRect(c, -18, 52, 14, 34, 7); c.fill();
  drawRoundedRect(c, 4, 52, 14, 34, 7); c.fill();

  // Body
  c.fillStyle = "#38BDF8";
  drawRoundedRect(c, -30, -4, 60, 62, 20); c.fill();
  c.lineWidth = 3; c.strokeStyle = "#0369A1"; c.stroke();

  // Waving right arm
  c.save();
  c.translate(28, 10);
  c.rotate(-2.15 + Math.sin(t * 8.5) * 0.35);
  c.fillStyle = "#38BDF8";
  drawRoundedRect(c, -7, 0, 15, 40, 7); c.fill();
  c.stroke();
  c.fillStyle = "#FED7AA";
  c.beginPath(); c.arc(0, 42, 8, 0, Math.PI * 2); c.fill();
  c.restore();

  // Left arm
  c.save();
  c.translate(-28, 10);
  c.rotate(0.25);
  c.fillStyle = "#38BDF8";
  drawRoundedRect(c, -8, 0, 15, 38, 7); c.fill();
  c.stroke();
  c.fillStyle = "#FED7AA";
  c.beginPath(); c.arc(0, 40, 8, 0, Math.PI * 2); c.fill();
  c.restore();

  // Head
  c.fillStyle = "#FED7AA";
  c.beginPath(); c.arc(0, -32, 30, 0, Math.PI * 2); c.fill();
  c.lineWidth = 3; c.strokeStyle = "#C2410C"; c.stroke();

  // Hair
  c.fillStyle = "#451A03";
  c.beginPath();
  c.arc(0, -38, 31, Math.PI * 1.05, Math.PI * 1.95);
  c.quadraticCurveTo(18, -48, 0, -46);
  c.quadraticCurveTo(-18, -48, -30, -38);
  c.fill();

  // Eyes & Smile
  c.fillStyle = "#1E293B";
  c.beginPath();
  c.arc(-10, -32, 3.8, 0, Math.PI * 2);
  c.arc(10, -32, 3.8, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.arc(0, -23, 9, 0.15 * Math.PI, 0.85 * Math.PI);
  c.strokeStyle = "#9A3412"; c.lineWidth = 2.8; c.lineCap = "round"; c.stroke();

  if (thinking) {
    const fy = Math.sin(t * 4.5) * 5;
    c.fillStyle = "#FFFFFF";
    c.strokeStyle = "#7C3AED";
    c.lineWidth = 3;
    c.beginPath(); c.arc(46, -86 + fy, 22, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = "#6D28D9";
    c.font = "800 28px 'Baloo 2', sans-serif";
    c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText("?", 46, -84 + fy);
  }
  c.restore();
}

// Problem Text Box ALWAYS cleanly displayed ON TOP of the summary area (numbers highlighted!)
function drawProblemHeaderBox(c, plan) {
  const boxX = 56;
  const boxY = 18;
  const boxW = WIDTH - 112;
  const boxH = 132;

  c.save();
  c.fillStyle = "rgba(15, 23, 42, 0.08)";
  drawRoundedRect(c, boxX, boxY + 5, boxW, boxH, 22);
  c.fill();

  c.fillStyle = "#FFFFFF";
  drawRoundedRect(c, boxX, boxY, boxW, boxH, 22);
  c.fill();
  c.lineWidth = 3.5;
  c.strokeStyle = plan.themeColor || "#2563EB";
  c.stroke();

  // Left accent tag
  const tagW = 164;
  const tagGrad = c.createLinearGradient(boxX, boxY, boxX, boxY + boxH);
  tagGrad.addColorStop(0, plan.themeColor || "#2563EB");
  tagGrad.addColorStop(1, "#4F46E5");
  c.fillStyle = tagGrad;
  drawRoundedRect(c, boxX + 8, boxY + 8, tagW, boxH - 16, 16);
  c.fill();

  c.fillStyle = "#FEF08A";
  c.font = "800 18px 'Baloo 2', sans-serif";
  c.textAlign = "center"; c.textBaseline = "middle";
  c.fillText((plan.gradeLabel || "TOÁN TIỂU HỌC").toUpperCase(), boxX + 8 + tagW / 2, boxY + 42);

  c.fillStyle = "#FFFFFF";
  c.font = "800 26px 'Baloo 2', sans-serif";
  c.fillText("ĐỀ BÀI", boxX + 8 + tagW / 2, boxY + 84);

  // Problem text with auto-fit & red number highlighting
  const textX = boxX + tagW + 26;
  const maxTextW = boxW - tagW - 44;
  let fontSize = 24;
  c.font = `700 ${fontSize}px 'Be Vietnam Pro', sans-serif`;
  let lines = wrapLines(c, plan.problemText, maxTextW);
  while (lines.length > 3 && fontSize > 17) {
    fontSize -= 2;
    c.font = `700 ${fontSize}px 'Be Vietnam Pro', sans-serif`;
    lines = wrapLines(c, plan.problemText, maxTextW);
  }

  const lineH = fontSize + 9;
  const startY = boxY + (boxH - lines.length * lineH) / 2 + lineH / 2;
  c.textAlign = "left"; c.textBaseline = "middle";

  lines.slice(0, 4).forEach((line, idx) => {
    const y = startY + idx * lineH;
    const tokens = line.split(/((?<![\p{L}\d])\d+(?:[.,]\d+)?(?![\p{L}\d]))/gu);
    let curX = textX;
    tokens.forEach((tok) => {
      if (!tok) return;
      const isNum = /^\d+(?:[.,]\d+)?$/.test(tok);
      c.fillStyle = isNum ? "#DC2626" : "#0F172A";
      c.font = `${isNum ? "800" : "700"} ${fontSize}px 'Be Vietnam Pro', sans-serif`;
      c.fillText(tok, curX, y);
      curX += c.measureText(tok).width;
    });
  });

  c.restore();
}

function drawSubtitleBar(c, text, sceneIdx, totalScenes) {
  c.save();
  const barW = 1168;
  const barH = 86;
  const barX = (WIDTH - barW) / 2;
  const barY = HEIGHT - barH - 20;

  c.fillStyle = "rgba(15, 23, 42, 0.90)";
  drawRoundedRect(c, barX, barY, barW, barH, 22);
  c.fill();
  c.lineWidth = 2.5;
  c.strokeStyle = "rgba(255, 255, 255, 0.22)";
  c.stroke();

  // Scene badge
  const badgeW = 124;
  c.fillStyle = "#F59E0B";
  drawRoundedRect(c, barX + 20, barY - 14, badgeW, 28, 14);
  c.fill();
  c.fillStyle = "#FFFFFF";
  c.font = "800 15px 'Baloo 2', sans-serif";
  c.textAlign = "center"; c.textBaseline = "middle";
  c.fillText(`CẢNH ${sceneIdx + 1} / ${totalScenes}`, barX + 20 + badgeW / 2, barY);

  // Subtitle text
  c.fillStyle = "#FFFFFF";
  let fSize = 27;
  c.font = `700 ${fSize}px 'Baloo 2', sans-serif`;
  let lines = wrapLines(c, text, barW - 64);
  if (lines.length > 2) {
    fSize = 22;
    c.font = `700 ${fSize}px 'Baloo 2', sans-serif`;
    lines = wrapLines(c, text, barW - 64);
  }
  if (lines.length === 1) {
    c.fillText(lines[0], WIDTH / 2, barY + barH / 2 + 2);
  } else {
    c.fillText(lines[0], WIDTH / 2, barY + 31);
    c.fillText(lines[1], WIDTH / 2, barY + 61);
  }
  c.restore();
}

// Scene 1: Lively Animated Context Backdrop
function renderIntroScene(c, t, localT, plan) {
  const sky = c.createLinearGradient(0, 0, 0, HEIGHT);
  sky.addColorStop(0, "#BAE6FD");
  sky.addColorStop(0.65, "#FEF9C3");
  sky.addColorStop(1, "#DCFCE7");
  c.fillStyle = sky;
  c.fillRect(0, 0, WIDTH, HEIGHT);

  // Animated sun
  c.save();
  c.translate(155, 130);
  c.rotate(t * 0.35);
  c.strokeStyle = "#FACC15"; c.lineWidth = 6; c.lineCap = "round";
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12;
    c.beginPath();
    c.moveTo(Math.cos(a) * 44, Math.sin(a) * 44);
    c.lineTo(Math.cos(a) * 60, Math.sin(a) * 60);
    c.stroke();
  }
  c.fillStyle = "#FDE047";
  c.beginPath(); c.arc(0, 0, 36, 0, Math.PI * 2); c.fill();
  c.strokeStyle = "#F59E0B"; c.lineWidth = 4; c.stroke();
  c.restore();

  // Drifting clouds
  const drawCloud = (cx, cy, s) => {
    c.save();
    c.translate(cx, cy); c.scale(s, s);
    c.fillStyle = "rgba(255,255,255,0.9)";
    c.beginPath();
    c.arc(0, 0, 26, 0, Math.PI * 2);
    c.arc(28, -8, 32, 0, Math.PI * 2);
    c.arc(58, 0, 24, 0, Math.PI * 2);
    c.fill();
    c.restore();
  };
  drawCloud(360 + Math.sin(t * 0.5) * 30, 120, 0.9);
  drawCloud(940 + Math.cos(t * 0.4) * 35, 135, 1.0);

  // Rolling green hills
  c.fillStyle = "#86EFAC";
  c.beginPath();
  c.ellipse(320, 585, 480, 155, 0, 0, Math.PI * 2);
  c.ellipse(980, 595, 500, 165, 0, 0, Math.PI * 2);
  c.fill();

  // Center topic emblem with pop animation
  const pop = easeOutBack(Math.min(1, localT * 1.4));
  c.save();
  c.translate(490, 368);
  c.scale(pop, pop);
  c.fillStyle = "rgba(255, 255, 255, 0.94)";
  c.beginPath(); c.arc(0, 0, 128, 0, Math.PI * 2); c.fill();
  c.lineWidth = 8; c.strokeStyle = plan.themeColor || "#2563EB"; c.stroke();
  c.font = "112px sans-serif";
  c.textAlign = "center"; c.textBaseline = "middle";
  c.fillText(plan.sceneEmoji || "📚", 0, 8);
  c.restore();

  // Friendly waving mascot
  drawFriendlyMascot(c, 900, 415, t, 1.2, false);

  // Floating Title Ribbon at top
  const bannerW = 840;
  const bannerH = 72;
  const introScale = easeOutBack(Math.min(1, localT * 1.5));
  c.save();
  c.translate(WIDTH / 2, 62);
  c.scale(introScale, introScale);
  c.fillStyle = "rgba(255, 255, 255, 0.96)";
  drawRoundedRect(c, -bannerW / 2, -bannerH / 2, bannerW, bannerH, 36);
  c.fill();
  c.lineWidth = 4; c.strokeStyle = plan.themeColor || "#2563EB"; c.stroke();

  c.fillStyle = plan.themeColor || "#1D4ED8";
  c.font = "800 30px 'Baloo 2', sans-serif";
  c.textAlign = "center"; c.textBaseline = "middle";
  const headerLabel = `${(plan.gradeLabel || "TOÁN TIỂU HỌC").toUpperCase()} • ${plan.title}`;
  fitText(c, headerLabel, 0, 2, bannerW - 60);
  c.restore();
}

function drawSummaryStageBase(c, plan) {
  const bg = c.createLinearGradient(0, 0, WIDTH, HEIGHT);
  bg.addColorStop(0, "#EFF6FF");
  bg.addColorStop(0.5, "#FFFBEB");
  bg.addColorStop(1, "#F0FDF4");
  c.fillStyle = bg;
  c.fillRect(0, 0, WIDTH, HEIGHT);

  // Top Problem Header Box
  drawProblemHeaderBox(c, plan);

  // Middle Summary White Board
  c.save();
  c.fillStyle = "rgba(15, 23, 42, 0.07)";
  drawRoundedRect(c, 58, 174, WIDTH - 116, 412, 26);
  c.fill();

  c.fillStyle = "rgba(255, 255, 255, 0.97)";
  drawRoundedRect(c, 56, 168, WIDTH - 116, 412, 26);
  c.fill();
  c.lineWidth = 3; c.strokeStyle = "#CBD5E1"; c.stroke();

  // Subtle grid dots
  c.fillStyle = "#E2E8F0";
  for (let gx = 96; gx < WIDTH - 80; gx += 46) {
    for (let gy = 206; gy < 560; gy += 46) {
      c.beginPath(); c.arc(gx, gy, 2, 0, Math.PI * 2); c.fill();
    }
  }

  // "TÓM TẮT" badge
  c.fillStyle = "#FEF3C7";
  drawRoundedRect(c, 82, 184, 152, 34, 17);
  c.fill();
  c.lineWidth = 2; c.strokeStyle = "#F59E0B"; c.stroke();
  c.fillStyle = "#B45309";
  c.font = "800 18px 'Baloo 2', sans-serif";
  c.textAlign = "center"; c.textBaseline = "middle";
  c.fillText("📋 TÓM TẮT", 158, 202);
  c.restore();
}

// DIAGRAM 1: Counting (Grade 1-2)
function renderCountingDiagram(c, t, localT, sceneType, plan) {
  const d = plan.diagramData || {};
  const emoji = d.itemEmoji || "🍊";
  const c1 = Math.min(12, Math.max(1, Number(d.group1Count) || 5));
  const c2 = Math.min(12, Math.max(1, Number(d.group2Count) || 4));
  const showG1 = sceneType !== "intro";
  const showG2 = sceneType === "data2" || sceneType === "summary" || sceneType === "hint";
  const showQ = sceneType === "summary" || sceneType === "hint";

  if (showG1) {
    const a = sceneType === "data1" ? easeOutCubic(localT * 1.5) : 1;
    c.save(); c.globalAlpha = a;
    c.fillStyle = "#EFF6FF";
    drawRoundedRect(c, 92, 238, 450, 185, 22);
    c.fill(); c.lineWidth = 3.5; c.strokeStyle = "#3B82F6"; c.stroke();

    c.fillStyle = "#1D4ED8";
    c.font = "800 26px 'Baloo 2', sans-serif";
    c.textAlign = "center"; c.textBaseline = "middle";
    fitText(c, `${d.group1Label || "Ban đầu"}: ${c1} ${d.unit || ""}`, 317, 270, 420);

    for (let i = 0; i < c1; i++) {
      const delay = sceneType === "data1" ? i * 0.12 : 0;
      const pop = sceneType === "data1" ? easeOutBack((localT - delay) * 2.5) : 1;
      if (pop <= 0) continue;
      const row = Math.floor(i / 5);
      const col = i % 5;
      const ix = 317 - ((Math.min(5, c1 - row * 5) - 1) * 72) / 2 + col * 72;
      const iy = 332 + row * 60;
      c.save(); c.translate(ix, iy); c.scale(pop, pop);
      c.font = "46px sans-serif"; c.fillText(emoji, 0, 0);
      c.restore();
    }
    c.restore();
  }

  if (showG2) {
    const a = sceneType === "data2" ? easeOutCubic(localT * 1.5) : 1;
    c.save(); c.globalAlpha = a;
    c.fillStyle = "#FFF7ED";
    drawRoundedRect(c, 590, 238, 430, 185, 22);
    c.fill(); c.lineWidth = 3.5; c.strokeStyle = "#F97316"; c.stroke();

    c.fillStyle = "#C2410C";
    c.font = "800 26px 'Baloo 2', sans-serif";
    c.textAlign = "center"; c.textBaseline = "middle";
    fitText(c, `${d.group2Label || "Thêm"}: ${c2} ${d.unit || ""}`, 805, 270, 400);

    for (let i = 0; i < c2; i++) {
      const delay = sceneType === "data2" ? i * 0.14 : 0;
      const pop = sceneType === "data2" ? easeOutBack((localT - delay) * 2.5) : 1;
      if (pop <= 0) continue;
      const row = Math.floor(i / 5);
      const col = i % 5;
      const ix = 805 - ((Math.min(5, c2 - row * 5) - 1) * 72) / 2 + col * 72;
      const iy = 332 + row * 60;
      c.save(); c.translate(ix, iy); c.scale(pop, pop);
      c.font = "46px sans-serif"; c.fillText(emoji, 0, 0);
      c.restore();
    }
    c.restore();
  }

  if (showQ) {
    drawCurlyBraceBottom(c, 120, 990, 452, 16, "#7C3AED", 4.5);
    const bounce = Math.sin(t * 5.5) * 6;
    c.save(); c.translate(555, 514 + bounce);
    c.fillStyle = "#F3E8FF";
    drawRoundedRect(c, -210, -30, 420, 60, 20);
    c.fill(); c.lineWidth = 4; c.strokeStyle = "#7C3AED"; c.stroke();
    c.fillStyle = "#6D28D9";
    c.font = "800 32px 'Baloo 2', sans-serif";
    c.textAlign = "center"; c.textBaseline = "middle";
    fitText(c, d.questionLabel || `? ${d.unit || ""}`, 0, 2, 390);
    c.restore();

    drawFriendlyMascot(c, 1120, 425, t, 0.9, true);
  }
}

// DIAGRAM 2: Segment Compare (Grade 2-4)
function renderSegmentCompareDiagram(c, t, localT, sceneType, plan) {
  const d = plan.diagramData || {};
  const segX = 310, row1Y = 265, row2Y = 398, baseW = 390, segH = 44;
  const isLess = d.compareType === "less";
  const extraW = isLess ? -140 : 195;
  const showRow2 = sceneType === "data2" || sceneType === "summary" || sceneType === "hint";
  const showSummary = sceneType === "summary" || sceneType === "hint";

  // Row 1
  c.fillStyle = "#1E3A8A";
  c.font = "800 30px 'Baloo 2', sans-serif";
  c.textAlign = "left"; c.textBaseline = "middle";
  fitText(c, `${d.row1Label || "Đại lượng 1"}:`, 96, row1Y + segH / 2, 204);

  const grow1 = sceneType === "data1" ? easeOutCubic(localT / 0.9) : 1;
  c.fillStyle = "#3B82F6";
  drawRoundedRect(c, segX, row1Y, Math.max(14, baseW * grow1), segH, 12);
  c.fill(); c.lineWidth = 3.5; c.strokeStyle = "#1D4ED8"; c.stroke();

  if (grow1 > 0.75) {
    drawCurlyBraceTop(c, segX + 6, segX + baseW - 6, row1Y - 12, 9, "#2563EB", 3);
    c.fillStyle = "#1D4ED8";
    c.font = "800 28px 'Baloo 2', sans-serif";
    c.textAlign = "center";
    c.fillText(d.row1Text || `${d.row1Value || ""} ${d.unit || ""}`, segX + baseW / 2, row1Y - 36);
  }

  // Row 2
  if (showRow2) {
    c.fillStyle = "#9A3412";
    c.font = "800 30px 'Baloo 2', sans-serif";
    c.textAlign = "left";
    fitText(c, `${d.row2Label || "Đại lượng 2"}:`, 96, row2Y + segH / 2, 204);

    const row2FullW = Math.max(120, baseW + extraW);
    const grow2 = sceneType === "data2" ? easeOutCubic(localT / 1.0) : 1;

    if (!isLess) {
      const eqW = Math.min(baseW, row2FullW * grow2);
      c.fillStyle = "#60A5FA";
      drawRoundedRect(c, segX, row2Y, Math.max(14, eqW), segH, 12);
      c.fill(); c.lineWidth = 3.5; c.strokeStyle = "#2563EB"; c.stroke();

      const flash = sceneType === "data2" ? (0.45 + 0.55 * Math.abs(Math.sin(t * 7))) : 0.85;
      c.save();
      c.strokeStyle = `rgba(234, 88, 12, ${flash})`;
      c.lineWidth = 4; c.setLineDash([10, 7]);
      c.beginPath(); c.moveTo(segX + baseW, row1Y - 6); c.lineTo(segX + baseW, row2Y + segH + 14); c.stroke();
      c.restore();

      if (row2FullW * grow2 > baseW) {
        const curEx = row2FullW * grow2 - baseW;
        c.fillStyle = "#FB923C";
        drawRoundedRect(c, segX + baseW + 4, row2Y, Math.max(10, curEx - 4), segH, 12);
        c.fill(); c.lineWidth = 3.5; c.strokeStyle = "#C2410C"; c.stroke();

        if (curEx > extraW * 0.7) {
          drawCurlyBraceTop(c, segX + baseW + 8, segX + baseW + extraW - 4, row2Y - 12, 9, "#EA580C", 3);
          c.fillStyle = "#C2410C";
          c.font = "800 24px 'Baloo 2', sans-serif";
          c.textAlign = "center";
          fitText(c, d.diffText || `${d.diffValue || ""} ${d.unit || ""}`, segX + baseW + extraW / 2, row2Y - 35, 330);
        }
      }
    } else {
      c.fillStyle = "#FB923C";
      drawRoundedRect(c, segX, row2Y, Math.max(14, row2FullW * grow2), segH, 12);
      c.fill(); c.lineWidth = 3.5; c.strokeStyle = "#C2410C"; c.stroke();

      const flash = sceneType === "data2" ? (0.45 + 0.55 * Math.abs(Math.sin(t * 7))) : 0.85;
      c.save();
      c.strokeStyle = `rgba(234, 88, 12, ${flash})`;
      c.lineWidth = 4; c.setLineDash([10, 7]);
      c.beginPath(); c.moveTo(segX + row2FullW, row1Y - 6); c.lineTo(segX + row2FullW, row2Y + segH + 14); c.stroke();
      c.restore();

      if (grow2 > 0.75) {
        drawCurlyBraceTop(c, segX + row2FullW + 6, segX + baseW - 4, row2Y - 12, 9, "#EA580C", 3);
        c.fillStyle = "#C2410C";
        c.font = "800 23px 'Baloo 2', sans-serif";
        c.textAlign = "center";
        c.fillText(d.diffText || `Ít hơn ${d.diffValue || ""} ${d.unit || ""}`, segX + (row2FullW + baseW) / 2, row2Y - 35);
      }
    }

    if (showSummary) {
      drawCurlyBraceBottom(c, segX + 6, segX + row2FullW - 6, row2Y + segH + 22, 14, "#7C3AED", 4.5);
      const bounce = Math.sin(t * 5.5) * 6;
      c.save(); c.translate(segX + row2FullW / 2, row2Y + segH + 74 + bounce);
      c.fillStyle = "#F3E8FF";
      drawRoundedRect(c, -86, -28, 172, 56, 18);
      c.fill(); c.lineWidth = 4; c.strokeStyle = "#7C3AED"; c.stroke();
      c.fillStyle = "#6D28D9";
      c.font = "800 34px 'Baloo 2', sans-serif";
      c.textAlign = "center"; c.textBaseline = "middle";
      fitText(c, d.questionText || `? ${d.unit || ""}`, 0, 2, 152);
      c.restore();

      drawFriendlyMascot(c, 1085, 425, t, 0.95, true);
    }
  }
}

// DIAGRAM 3: Sum & Difference (Grade 4-5)
function renderSumDiffDiagram(c, t, localT, sceneType, plan) {
  const d = plan.diagramData || {};
  const segX = 290, y1 = 268, y2 = 408, w2 = 340, diffW = 165, segH = 44;
  const showDiff = sceneType === "data2" || sceneType === "summary" || sceneType === "hint";
  const showSummary = sceneType === "summary" || sceneType === "hint";

  c.fillStyle = "#1E3A8A";
  c.font = "800 30px 'Baloo 2', sans-serif";
  c.textAlign = "left"; c.textBaseline = "middle";
  fitText(c, `${d.row1Label || "Số lớn"}:`, 96, y1 + segH / 2, 184);

  const grow = sceneType === "data1" ? easeOutCubic(localT / 0.9) : 1;
  c.fillStyle = "#3B82F6";
  drawRoundedRect(c, segX, y1, Math.max(14, w2 * grow), segH, 12);
  c.fill(); c.lineWidth = 3.5; c.strokeStyle = "#1D4ED8"; c.stroke();

  c.fillStyle = "#FB923C";
  drawRoundedRect(c, segX + w2 + 4, y1, Math.max(10, (diffW - 4) * grow), segH, 12);
  c.fill(); c.lineWidth = 3.5; c.strokeStyle = "#C2410C"; c.stroke();

  c.fillStyle = "#0F766E";
  c.font = "800 30px 'Baloo 2', sans-serif";
  c.textAlign = "left";
  fitText(c, `${d.row2Label || "Số bé"}:`, 96, y2 + segH / 2, 184);

  c.fillStyle = "#14B8A6";
  drawRoundedRect(c, segX, y2, Math.max(14, w2 * grow), segH, 12);
  c.fill(); c.lineWidth = 3.5; c.strokeStyle = "#0F766E"; c.stroke();

  if (grow > 0.75) {
    const braceX = segX + w2 + diffW + 30;
    drawCurlyBraceRight(c, braceX, y1 + 4, y2 + segH - 4, 16, "#2563EB", 4.5);
    c.fillStyle = "#DBEAFE";
    drawRoundedRect(c, braceX + 24, (y1 + y2 + segH) / 2 - 28, 154, 56, 16);
    c.fill(); c.lineWidth = 3.5; c.strokeStyle = "#2563EB"; c.stroke();
    c.fillStyle = "#1D4ED8";
    c.font = "800 28px 'Baloo 2', sans-serif";
    c.textAlign = "center"; c.textBaseline = "middle";
    fitText(c, d.totalText || "Tổng", braceX + 101, (y1 + y2 + segH) / 2 + 2, 140);
  }

  if (showDiff) {
    const flash = sceneType === "data2" ? (0.45 + 0.55 * Math.abs(Math.sin(t * 7))) : 0.85;
    c.save();
    c.strokeStyle = `rgba(234, 88, 12, ${flash})`;
    c.lineWidth = 4; c.setLineDash([10, 7]);
    c.beginPath(); c.moveTo(segX + w2, y1 - 8); c.lineTo(segX + w2, y2 + segH + 10); c.stroke();
    c.restore();

    drawCurlyBraceTop(c, segX + w2 + 8, segX + w2 + diffW - 4, y1 - 12, 9, "#EA580C", 3.5);
    c.fillStyle = "#C2410C";
    c.font = "800 26px 'Baloo 2', sans-serif";
    c.textAlign = "center";
    c.fillText(d.diffText || "Hiệu", segX + w2 + diffW / 2, y1 - 36);
  }

  if (showSummary) {
    const bounce = Math.sin(t * 5.5) * 5;
    c.fillStyle = "#6D28D9";
    c.font = "800 28px 'Baloo 2', sans-serif";
    c.textAlign = "center";
    c.fillText(d.row1Question || `? ${d.unit || ""}`, segX + w2 / 2, y1 - 24 + bounce * 0.5);
    drawCurlyBraceBottom(c, segX + 6, segX + w2 - 6, y2 + segH + 18, 12, "#7C3AED", 4);
    c.fillText(d.row2Question || `? ${d.unit || ""}`, segX + w2 / 2, y2 + segH + 54 + bounce);
    drawFriendlyMascot(c, 1110, 425, t, 0.9, true);
  }
}

// DIAGRAM 4: Geometry (Rectangle / Square / Triangle)
function renderGeometryDiagram(c, t, localT, sceneType, plan) {
  const d = plan.diagramData || {};
  const shape = d.shape || "rectangle";
  const cx = 560, cy = 382;
  const rw = shape === "square" ? 240 : 420;
  const rh = 220;
  const showD2 = sceneType === "data2" || sceneType === "summary" || sceneType === "hint";
  const showQ = sceneType === "summary" || sceneType === "hint";
  const scaleIn = sceneType === "data1" ? easeOutBack(Math.min(1, localT * 1.5)) : 1;

  c.save();
  c.translate(cx, cy);
  c.scale(scaleIn, scaleIn);

  if (shape === "triangle") {
    c.fillStyle = "#DCFCE7"; c.strokeStyle = "#059669"; c.lineWidth = 5;
    c.beginPath();
    c.moveTo(0, -115); c.lineTo(210, 105); c.lineTo(-210, 105); c.closePath();
    c.fill(); c.stroke();
    if (showD2) {
      c.save(); c.strokeStyle = "#EA580C"; c.lineWidth = 4; c.setLineDash([10, 7]);
      c.beginPath(); c.moveTo(0, -115); c.lineTo(0, 105); c.stroke(); c.restore();
    }
  } else {
    c.fillStyle = "#DCFCE7"; c.strokeStyle = "#059669"; c.lineWidth = 5;
    drawRoundedRect(c, -rw / 2, -rh / 2, rw, rh, 10);
    c.fill(); c.stroke();
  }

  c.fillStyle = "#1D4ED8";
  c.font = "800 28px 'Baloo 2', sans-serif";
  c.textAlign = "center"; c.textBaseline = "middle";
  c.fillText(d.dim1Label || "Chiều dài", 0, -rh / 2 - 28);

  if (showD2) {
    c.fillStyle = "#C2410C";
    c.font = "800 26px 'Baloo 2', sans-serif";
    c.textAlign = "left";
    fitText(c, d.dim2Label || "Chiều rộng", rw / 2 + 22, 0, 220);
  }

  if (showQ) {
    const bounce = Math.sin(t * 5.5) * 6;
    c.save(); c.translate(0, bounce);
    c.fillStyle = "#F3E8FF";
    drawRoundedRect(c, -155, -34, 310, 68, 20);
    c.fill(); c.lineWidth = 4; c.strokeStyle = "#7C3AED"; c.stroke();
    c.fillStyle = "#6D28D9";
    c.font = "800 32px 'Baloo 2', sans-serif";
    c.textAlign = "center";
    fitText(c, d.centerQuestion || "? đơn vị", 0, 2, 290);
    c.restore();
  }
  c.restore();

  if (showQ) drawFriendlyMascot(c, 1085, 425, t, 0.95, true);
}

// DIAGRAM 5: Textbook Arrow Summary
function renderTextSummaryDiagram(c, t, localT, sceneType, plan) {
  const d = plan.diagramData || {};
  const rows = Array.isArray(d.rows) && d.rows.length > 0
    ? d.rows
    : [
        { left: d.row1Label || "Dữ kiện 1", right: d.row1Text || "..." },
        { left: d.row2Label || "Dữ kiện 2", right: d.diffText || "..." },
        { left: "Câu hỏi", right: d.questionText || "? ..." }
      ];

  const visibleCount = sceneType === "data1" ? 1 : sceneType === "data2" ? Math.min(2, rows.length) : rows.length;
  const startY = 250, rowGap = 94;

  for (let i = 0; i < visibleCount; i++) {
    const row = rows[i];
    const isLast = i === rows.length - 1;
    const y = startY + i * rowGap;
    const slideIn = (i === visibleCount - 1) ? easeOutCubic(localT * 1.6) : 1;

    c.save();
    c.globalAlpha = slideIn;
    c.translate((1 - slideIn) * -35, 0);

    c.fillStyle = isLast ? "#F3E8FF" : "#EFF6FF";
    drawRoundedRect(c, 110, y, 360, 64, 18);
    c.fill(); c.lineWidth = 3.5; c.strokeStyle = isLast ? "#7C3AED" : "#3B82F6"; c.stroke();

    c.fillStyle = isLast ? "#6D28D9" : "#1E3A8A";
    c.font = "800 28px 'Baloo 2', sans-serif";
    c.textAlign = "center"; c.textBaseline = "middle";
    fitText(c, String(row.left || ""), 290, y + 34, 336);

    c.fillStyle = "#F59E0B";
    c.font = "800 34px 'Baloo 2', sans-serif";
    c.fillText("➜", 515, y + 33);

    const bounce = isLast ? Math.sin(t * 5.5) * 5 : 0;
    c.fillStyle = isLast ? "#FEF3C7" : "#FFFFFF";
    drawRoundedRect(c, 560, y + bounce, 390, 64, 18);
    c.fill(); c.lineWidth = 3.5; c.strokeStyle = isLast ? "#D97706" : "#94A3B8"; c.stroke();

    c.fillStyle = isLast ? "#B45309" : "#0F172A";
    c.font = "800 28px 'Baloo 2', sans-serif";
    fitText(c, String(row.right || ""), 755, y + 34 + bounce, 366);
    c.restore();
  }

  if (sceneType === "summary" || sceneType === "hint") {
    drawFriendlyMascot(c, 1085, 425, t, 0.95, true);
  }
}

function renderFrame(globalTime, timings, plan) {
  let sceneIdx = 0;
  for (let i = 0; i < timings.length; i++) {
    if (globalTime >= timings[i].start) sceneIdx = i;
  }
  const timing = timings[sceneIdx] || { start: 0, end: 3 };
  const scene = plan.scenes[sceneIdx] || plan.scenes[0];
  const localT = Math.max(0, globalTime - timing.start);

  ctx.clearRect(0, 0, WIDTH, HEIGHT);

  if (scene.type === "intro") {
    renderIntroScene(ctx, globalTime, localT, plan);
  } else {
    drawSummaryStageBase(ctx, plan);

    if (plan.diagramType === "counting") {
      renderCountingDiagram(ctx, globalTime, scene.type === "hint" ? 99 : localT, scene.type === "hint" ? "data2" : scene.type, plan);
    } else if (plan.diagramType === "segment_compare") {
      renderSegmentCompareDiagram(ctx, globalTime, scene.type === "hint" ? 99 : localT, scene.type === "hint" ? "data2" : scene.type, plan);
    } else if (plan.diagramType === "segment_sum_diff") {
      renderSumDiffDiagram(ctx, globalTime, scene.type === "hint" ? 99 : localT, scene.type === "hint" ? "data2" : scene.type, plan);
    } else if (plan.diagramType === "geometry") {
      renderGeometryDiagram(ctx, globalTime, scene.type === "hint" ? 99 : localT, scene.type === "hint" ? "data2" : scene.type, plan);
    } else {
      renderTextSummaryDiagram(ctx, globalTime, scene.type === "hint" ? 99 : localT, scene.type === "hint" ? "data2" : scene.type, plan);
    }

    if (scene.type === "hint" && plan.diagramData && plan.diagramData.hintText) {
      ctx.save();
      ctx.fillStyle = "#ECFDF5";
      drawRoundedRect(ctx, 100, 495, 860, 68, 18);
      ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = "#10B981"; ctx.stroke();
      ctx.fillStyle = "#065F46";
      ctx.font = "800 23px 'Baloo 2', sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      fitText(ctx, `💡 Gợi ý: ${plan.diagramData.hintText}`, 530, 530, 830);
      ctx.restore();
    }
  }

  drawSubtitleBar(ctx, scene.subtitle || scene.narration, sceneIdx, plan.scenes.length);
  return sceneIdx;
}

// =========================================================================
// 5. GỌI AI QUA CẦU NỐI CỦA APP
// =========================================================================
async function analyzeProblemWithGemini(text, imgBase64, imgMime, sceneCountPref, includeHint) {
  const sceneRule = sceneCountPref === "auto"
    ? "Tự động chọn số phân cảnh hợp lý theo độ khó đề (3 cảnh cho bài ngắn lớp 1-2 ~11-14 giây; 4 cảnh cho bài tiêu chuẩn lớp 2-4 ~13-18 giây; 4-5 cảnh cho bài nhiều bước lớp 4-5 ~18-24 giây)."
    : "Chia thành đúng " + sceneCountPref + " phân cảnh.";

  const hintRule = includeHint
    ? 'Thêm 1 cảnh cuối cùng có type="hint" để nêu gợi ý cách giải (hoặc đáp án ngắn gọn).'
    : 'KHÔNG giải bài, KHÔNG hiện phép tính hay đáp án. Cảnh cuối cùng có type="summary" chỉ nêu tóm tắt và câu hỏi để học sinh tự suy nghĩ.';

  const khoi = lop().khoi;
  const schemaExample = {
    title: "Tên bài toán ngắn gọn có dấu tiếng Việt (dùng đặt tên file MP4)",
    gradeLabel: "Toán Lớp 1 / Toán Lớp 2 / Toán Lớp 3 / Toán Lớp 4 / Toán Lớp 5",
    problemText: "Nguyên văn đề bài toán rõ ràng, đầy đủ, không dùng ký hiệu LaTeX",
    themeColor: "Mã màu HEX tươi sáng phù hợp (#2563EB, #EA580C, #059669, #7C3AED)",
    sceneEmoji: "1 emoji đại diện chủ đề (ví dụ 🍊, 🌾, 🌳, 📏, 🚌)",
    diagramType: "counting | segment_compare | segment_sum_diff | geometry | text_summary",
    diagramData: {
      unit: "đơn vị (kg, quả, cây, m, ...)",
      itemEmoji: "1 emoji vật thể nếu là counting",
      group1Label: "nhãn nhóm 1 (nếu counting)",
      group1Count: 5,
      group2Label: "nhãn nhóm 2 (nếu counting)",
      group2Count: 4,
      questionLabel: "câu hỏi tóm tắt (nếu counting)",
      row1Label: "nhãn dòng 1 (nếu segment_compare hoặc segment_sum_diff)",
      row1Value: 30,
      row1Text: "30 kg",
      row2Label: "nhãn dòng 2",
      compareType: "more | less",
      diffValue: 15,
      diffText: "Nhiều hơn 15 kg",
      totalText: "Tổng (nếu segment_sum_diff)",
      row1Question: "? đơn vị",
      row2Question: "? đơn vị",
      questionText: "? kg",
      shape: "rectangle | square | triangle (nếu geometry)",
      dim1Label: "Chiều dài: ...",
      dim2Label: "Chiều rộng: ...",
      centerQuestion: "Diện tích = ? ...",
      rows: [{ left: "...", right: "..." }],
      hintText: "Gợi ý ngắn gọn nếu cần"
    },
    scenes: [
      {
        type: "intro | data1 | data2 | summary | hint",
        label: "Tên ngắn của cảnh (2-3 từ)",
        narration: "Lời thuyết minh tiếng Việt ngắn gọn, liền mạch giữa các cảnh như 1 câu chuyện tự nhiên (không rườm rà, đọc thành chữ các đơn vị như ki-lô-gam, mét vuông)",
        subtitle: "Phụ đề tiếng Việt ngắn gọn, rõ ràng hiển thị trên màn hình",
        estimatedDuration: 3.2
      }
    ]
  };

  const systemPrompt = [
    "Bạn là chuyên gia sư phạm Toán tiểu học theo Chương trình GDPT 2018 Việt Nam, bám cách trình bày của sách Kết nối tri thức với cuộc sống.",
    khoi ? "Video dùng cho học sinh lớp " + khoi + ". Lời thuyết minh vừa sức học sinh lớp này. gradeLabel ghi \"Toán Lớp " + khoi + "\"." : "gradeLabel ghi theo khối lớp phù hợp với đề.",
    "Hãy phân tích đề bài (từ văn bản hoặc hình ảnh đính kèm) và trả về DUY NHẤT một đối tượng JSON hợp lệ theo đúng cấu trúc sau:",
    JSON.stringify(schemaExample, null, 2),
    "Quy tắc bắt buộc:",
    "- Lời thoại của từng cảnh phải ngắn gọn, nối tiếp mượt mà sang cảnh sau (mỗi cảnh chỉ 1 câu 10–18 từ), tránh lặp lại lời chào dài dòng để video không bị thừa thời gian.",
    '- Chọn diagramType đúng dạng bài. "counting": chỉ khi GỘP hoặc THÊM hai nhóm, mỗi nhóm từ 1 đến 10 vật. "segment_compare": chỉ khi biết một số và phần nhiều hơn hoặc ít hơn. "segment_sum_diff": chỉ khi biết TỔNG và HIỆU của hai số. "geometry": chu vi, diện tích hình chữ nhật, hình vuông, hình tam giác. Mọi dạng khác (bớt đi, gấp hoặc giảm một số lần, tổng và tỉ số, hiệu và tỉ số, rút về đơn vị, trung bình cộng, phân số, chuyển động, nhiều bước) dùng "text_summary" và điền rows đúng 3 dòng: hai dòng dữ kiện, dòng cuối là câu hỏi.',
    "- Giữ đúng mọi số liệu và đơn vị trong đề. Không tự thêm số liệu. Mỗi nhãn trong diagramData dài không quá 24 chữ cái.",
    "- Cảnh đầu có type=\"intro\". Mã dạng [HS1] là tên học sinh, giữ nguyên mã.",
    "- " + sceneRule,
    "- " + hintRule
  ].join("\n");

  const parts = [{ text: text ? ("Đề bài toán:\n" + text) : "Hãy đọc đề bài toán trong hình ảnh đính kèm và phân tích." }];
  if (imgBase64 && imgMime) {
    parts.push({ inlineData: { mimeType: imgMime, data: imgBase64 } });
  }

  const data = await CAU.soan(systemPrompt, parts);
  return chuanHoaKichBan(data, includeHint, text, khoi);
}

// Kiểm lại kịch bản AI trả về, để sơ đồ không vẽ sai số liệu và không lỗi khi thiếu trường.
function chuanHoaKichBan(p, includeHint, deGoc, khoi) {
  const chu = (v, n) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n);
  if (!p || !Array.isArray(p.scenes) || !p.scenes.length) throw new Error("AI chưa soạn được kịch bản. Thầy cô bấm tạo lại.");
  const KIEU = ["intro", "data1", "data2", "summary", "hint"];
  let scenes = p.scenes.filter((s) => s && chu(s.narration, 9)).map((s, i) => {
    let loi = chu(s.narration, 200);
    if (!/[.!?…]$/.test(loi)) loi += ".";
    return {
      type: i === 0 ? "intro" : KIEU.includes(s.type) && s.type !== "intro" ? s.type : "summary",
      label: chu(s.label, 24) || "Cảnh " + (i + 1),
      narration: loi,
      subtitle: chu(s.subtitle, 150) || loi,
      estimatedDuration: Number(s.estimatedDuration) || 3
    };
  });
  if (!includeHint) scenes = scenes.filter((s) => s.type !== "hint");
  scenes = scenes.slice(0, 6);
  if (scenes.length < 2) throw new Error("AI soạn thiếu cảnh. Thầy cô bấm tạo lại.");

  const d = {};
  const goc = p.diagramData && typeof p.diagramData === "object" ? p.diagramData : {};
  Object.keys(goc).forEach((k) => { if (typeof goc[k] === "string" || typeof goc[k] === "number") d[k] = chu(goc[k], k === "hintText" ? 110 : 40); });
  const LOAI = ["counting", "segment_compare", "segment_sum_diff", "geometry", "text_summary"];
  let loai = LOAI.includes(p.diagramType) ? p.diagramType : "text_summary";
  let rows = (Array.isArray(goc.rows) ? goc.rows : []).filter((r) => r && (r.left || r.right)).slice(0, 3).map((r) => ({ left: chu(r.left, 40), right: chu(r.right, 40) }));
  if (loai === "counting") {
    const hop = (v) => /^\d+$/.test(String(v)) && Number(v) >= 1 && Number(v) <= 10;
    if (!hop(d.group1Count) || !hop(d.group2Count)) {
      loai = "text_summary";
      rows = [
        { left: d.group1Label || "Nhóm 1", right: `${d.group1Count || "?"} ${d.unit || ""}`.trim() },
        { left: d.group2Label || "Nhóm 2", right: `${d.group2Count || "?"} ${d.unit || ""}`.trim() },
        { left: "Hỏi", right: d.questionLabel || `? ${d.unit || ""}`.trim() }
      ];
    }
  }
  if (loai === "segment_compare" && !/^(more|less)$/.test(d.compareType || "")) loai = "text_summary";
  if (loai === "segment_sum_diff" && !(d.totalText && d.diffText)) loai = "text_summary";
  if (loai === "geometry" && !/^(rectangle|square|triangle)$/.test(d.shape || "")) loai = "text_summary";
  if (rows.length) d.rows = rows;
  return {
    title: chu(p.title, 90) || "Video minh họa Toán",
    gradeLabel: khoi ? "Toán Lớp " + khoi : chu(p.gradeLabel, 20) || "Toán tiểu học",
    problemText: String(deGoc || "").trim() || chu(p.problemText, 900),
    themeColor: /^#[0-9a-f]{6}$/i.test(p.themeColor || "") ? p.themeColor : "#2563EB",
    sceneEmoji: chu(p.sceneEmoji, 8) || "📚",
    diagramType: loai,
    diagramData: d,
    scenes
  };
}

// Trim leading/trailing silence & compress overlong pauses (>0.38s -> 0.26s) for crisp flow
function tightenAudioBuffer(audioBuffer, audioCtx = null) {
  const sr = audioBuffer.sampleRate;
  const src = audioBuffer.getChannelData(0);
  const frameSamples = Math.max(1, Math.floor(sr * 0.01)); // 10ms frames
  const numFrames = Math.floor(src.length / frameSamples);
  if (numFrames < 10) return audioBuffer;

  let peak = 0;
  const rms = new Float32Array(numFrames);
  for (let f = 0; f < numFrames; f++) {
    let sum = 0;
    const off = f * frameSamples;
    for (let i = 0; i < frameSamples; i++) {
      const v = src[off + i];
      sum += v * v;
    }
    const val = Math.sqrt(sum / frameSamples);
    rms[f] = val;
    if (val > peak) peak = val;
  }

  const thresh = Math.max(0.01, peak * 0.055);
  let firstSpeech = 0;
  while (firstSpeech < numFrames && rms[firstSpeech] < thresh) firstSpeech++;
  let lastSpeech = numFrames - 1;
  while (lastSpeech > firstSpeech && rms[lastSpeech] < thresh) lastSpeech--;

  if (firstSpeech >= lastSpeech) return audioBuffer;

  const startFrame = Math.max(0, firstSpeech - 6);
  const endFrame = Math.min(numFrames - 1, lastSpeech + 22);

  const maxSilenceFrames = 38; // 380ms
  const keepSilenceFrames = 26; // 260ms
  const keptRanges = [];
  let segStart = startFrame;
  let silStart = -1;

  for (let f = startFrame; f <= endFrame; f++) {
    if (rms[f] < thresh) {
      if (silStart === -1) silStart = f;
    } else {
      if (silStart !== -1) {
        const silLen = f - silStart;
        if (silLen > maxSilenceFrames) {
          const leftKeep = Math.floor(keepSilenceFrames / 2);
          const rightKeep = keepSilenceFrames - leftKeep;
          keptRanges.push([segStart, silStart + leftKeep]);
          segStart = f - rightKeep;
        }
        silStart = -1;
      }
    }
  }
  keptRanges.push([segStart, endFrame + 1]);

  let totalSamples = 0;
  keptRanges.forEach(([a, b]) => { totalSamples += Math.max(0, (b - a) * frameSamples); });
  if (totalSamples < sr * 0.5 || totalSamples >= src.length * 0.98) return audioBuffer;

  const ctxToUse = audioCtx || sharedAudioCtx || new (window.AudioContext || window.webkitAudioContext)({ sampleRate: sr });
  const outBuf = ctxToUse.createBuffer(1, totalSamples, sr);
  const out = outBuf.getChannelData(0);
  const fadeSamples = Math.min(Math.floor(sr * 0.012), frameSamples * 2);

  let writePos = 0;
  keptRanges.forEach(([a, b], rIdx) => {
    const sStart = a * frameSamples;
    const sEnd = Math.min(src.length, b * frameSamples);
    const len = sEnd - sStart;
    if (len <= 0) return;
    out.set(src.subarray(sStart, sEnd), writePos);
    if (rIdx > 0) {
      for (let i = 0; i < Math.min(fadeSamples, len); i++) {
        out[writePos + i] *= i / fadeSamples;
      }
    }
    if (rIdx < keptRanges.length - 1) {
      for (let i = 0; i < Math.min(fadeSamples, len); i++) {
        out[writePos + len - 1 - i] *= i / fadeSamples;
      }
    }
    writePos += len;
  });
  return outBuf;
}

// Silence detection to compute exact scene start/end timestamps
function computeSceneTimingsFromAudio(audioBuffer, scenes) {
  const sr = audioBuffer.sampleRate;
  const data = audioBuffer.getChannelData(0);
  const totalDuration = audioBuffer.duration;
  const charLengths = scenes.map((s) => (s.narration || "").length || 10);
  const totalChars = charLengths.reduce((a, b) => a + b, 0);
  const wordCounts = scenes.map((s) => (s.narration || "").trim().split(/\s+/).length || 3);
  const totalWords = wordCounts.reduce((a, b) => a + b, 0);

  const frameSec = 0.02;
  const frameSamples = Math.max(1, Math.floor(sr * frameSec));
  const numFrames = Math.floor(data.length / frameSamples);
  const rms = new Float32Array(numFrames);
  let maxRms = 0;
  for (let f = 0; f < numFrames; f++) {
    let sum = 0;
    const off = f * frameSamples;
    for (let i = 0; i < frameSamples; i++) { const v = data[off + i]; sum += v * v; }
    const val = Math.sqrt(sum / frameSamples);
    rms[f] = val;
    if (val > maxRms) maxRms = val;
  }

  const threshold = Math.max(0.01, maxRms * 0.075);
  const splits = [0];
  let accChars = 0, accWords = 0;

  for (let i = 0; i < scenes.length - 1; i++) {
    accChars += charLengths[i];
    accWords += wordCounts[i];
    const expChars = (accChars / totalChars) * totalDuration;
    const expWords = (accWords / totalWords) * totalDuration;
    const winHalf = totalDuration * 0.14;
    const minT = Math.max(splits[i] + 0.9, expChars - winHalf);
    const maxT = Math.min(totalDuration - 0.9, expChars + winHalf);

    const sF = Math.max(0, Math.floor(minT / frameSec));
    const eF = Math.min(numFrames - 1, Math.floor(maxT / frameSec));
    let bestCenter = -1, bestScore = -1, runStart = -1;

    for (let f = sF; f <= eF; f++) {
      if (rms[f] < threshold) {
        if (runStart === -1) runStart = f;
      } else if (runStart !== -1) {
        const runLen = f - runStart;
        if (runLen >= 4) {
          const center = Math.floor((runStart + f) / 2);
          const penalty = Math.abs(center * frameSec - expChars) / winHalf;
          const score = runLen * (1.25 - 0.45 * penalty);
          if (score > bestScore) { bestScore = score; bestCenter = center; }
        }
        runStart = -1;
      }
    }
    splits.push(bestCenter !== -1 ? bestCenter * frameSec : Math.max(splits[i] + 0.9, expWords));
  }
  splits.push(totalDuration);

  return scenes.map((_, idx) => ({ start: splits[idx], end: splits[idx + 1] }));
}

// Đọc lời thuyết minh bằng giọng AI chung của app (trả về WAV)
async function fetchGeminiTtsAudioBuffer(loi, voiceKey) {
  if (!CAU) throw new Error("Chưa mở trong Học mà vui");
  const r = await CAU.doc(loi, VOICE_CONFIG[voiceKey].geminiVoice, "Đọc bằng tiếng Việt, giọng giáo viên tiểu học ấm áp, liền mạch, tốc độ vừa phải, nghỉ ngắn giữa các câu");
  const bin = atob(r.audio);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return { bytes: arr.buffer, buffer: await giaiMaAmThanh(arr.buffer) };
}

function giaiMaAmThanh(bytes) {
  return new OfflineAudioContext(1, 1, 48000).decodeAudioData(bytes.slice(0));
}

// =========================================================================
// KHO VIDEO THEO LỚP (IndexedDB riêng, chỉ nằm trên máy này): kịch bản và giọng đã tạo.
// Nhờ vậy soạn ở nhà, lên lớp mất mạng vẫn phát được và không tốn thêm lượt AI.
// =========================================================================
let khoDb = null;
function moKho() {
  if (khoDb) return khoDb;
  khoDb = new Promise((ok, loi) => {
    const rq = indexedDB.open("hmv-video-toan", 1);
    rq.onupgradeneeded = () => {
      rq.result.createObjectStore("video", { keyPath: "id" }).createIndex("lop", "lop");
      rq.result.createObjectStore("giong");
    };
    rq.onsuccess = () => ok(rq.result);
    rq.onerror = () => { khoDb = null; loi(rq.error); };
  });
  return khoDb;
}
async function kho(ten, kieu, viec) {
  const db = await moKho();
  return new Promise((ok, loi) => {
    const tx = db.transaction(ten, kieu);
    const rq = viec(tx.objectStore(ten));
    tx.oncomplete = () => ok(rq && rq.result);
    tx.onerror = tx.onabort = () => loi(tx.error);
  });
}
async function luuVideo(plan) {
  const l = lop();
  await kho("video", "readwrite", (s) => s.put({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), lop: l.ma, luc: Date.now(), plan }));
  await veKho();
}
let luotVeKho = 0;
async function veKho() {
  const l = lop();
  const luot = ++luotVeKho;
  let ds = [];
  try { ds = await kho("video", "readonly", (s) => s.index("lop").getAll(l.ma)); } catch (_) {}
  if (luot !== luotVeKho) return;
  tenLopKho.textContent = l.ten;
  khoVideo.textContent = "";
  ds.sort((a, b) => b.luc - a.luc);
  if (!ds.length) {
    const p = document.createElement("p");
    p.className = "text-xs text-slate-500";
    p.textContent = "Chưa có video nào. Video AI tạo sẽ tự lưu ở đây, trên máy này.";
    khoVideo.appendChild(p);
  }
  ds.forEach((v) => {
    const hang = document.createElement("div");
    hang.className = "flex items-center gap-1.5";
    const mo = document.createElement("button");
    mo.type = "button";
    mo.className = "touch-btn flex-1 min-w-0 px-2.5 py-2 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200 text-slate-800 text-xs font-bold text-left truncate cursor-pointer";
    mo.textContent = `${v.plan.sceneEmoji || "🎬"} ${v.plan.title}`;
    mo.title = v.plan.problemText || "";
    mo.addEventListener("click", () => moKichBan(v.plan, `Đã mở "${v.plan.title}". Bấm ▶ Phát để xem.`));
    const xoa = document.createElement("button");
    xoa.type = "button";
    xoa.className = "touch-btn px-3 rounded-xl bg-white border border-rose-200 text-rose-600 text-xs font-bold cursor-pointer shrink-0";
    xoa.textContent = "Xóa";
    xoa.setAttribute("aria-label", "Xóa video " + v.plan.title);
    xoa.addEventListener("click", async () => {
      if (!confirm(`Xóa video "${v.plan.title}"?`)) return;
      await kho("video", "readwrite", (s) => s.delete(v.id));
      for (const k of Object.keys(VOICE_CONFIG)) await kho("giong", "readwrite", (s) => s.delete(getPlanCacheKey(v.plan, k)));
      veKho();
    });
    hang.append(mo, xoa);
    khoVideo.appendChild(hang);
  });
}

// Soft chime track for offline/fallback MP4 audio
async function createFallbackAudioBuffer(plan) {
  const timings = getDefaultTimingsForPlan(plan);
  const totalDuration = timings[timings.length - 1].end;
  const sr = 48000;
  const offline = new OfflineAudioContext(1, Math.ceil(totalDuration * sr), sr);
  const notes = [523.25, 587.33, 659.25, 783.99, 880.0];
  timings.forEach((tm, idx) => {
    const osc = offline.createOscillator();
    const gain = offline.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(notes[idx % notes.length], tm.start);
    gain.gain.setValueAtTime(0.0001, tm.start);
    gain.gain.exponentialRampToValueAtTime(0.06, tm.start + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, Math.min(totalDuration, tm.start + 0.55));
    osc.connect(gain); gain.connect(offline.destination);
    osc.start(tm.start); osc.stop(Math.min(totalDuration, tm.start + 0.6));
  });
  const audioBuffer = await offline.startRendering();
  return { audioBuffer, timings, totalDuration, isFallback: true };
}

// Single-call Gemini TTS with per-voice caching & smooth fallback
async function getOrCreateAudioBundle(plan, voiceKey) {
  const cacheKey = getPlanCacheKey(plan, voiceKey);
  const cu = audioCache[cacheKey];
  // Lần trước lỗi giọng AI thì chỉ dùng tạm giọng máy 1 phút, sau đó thử lại.
  if (cu && (!cu.isFallback || (Date.now() - cu.luc < 60000 && cu.coKhoa === resolveApiKey()))) return cu;

  const dungGoi = (buf) => {
    const audioBuffer = tightenAudioBuffer(buf, sharedAudioCtx);
    const timings = computeSceneTimingsFromAudio(audioBuffer, plan.scenes);
    return (audioCache[cacheKey] = { audioBuffer, timings, totalDuration: audioBuffer.duration, isFallback: false });
  };
  try {
    const daLuu = await kho("giong", "readonly", (s) => s.get(cacheKey));
    if (daLuu) return dungGoi(await giaiMaAmThanh(daLuu));
  } catch (_) {}
  try {
    const r = await fetchGeminiTtsAudioBuffer(plan.scenes.map((s) => s.narration).join(" "), voiceKey);
    kho("giong", "readwrite", (s) => s.put(r.bytes, cacheKey)).catch(() => {});
    return dungGoi(r.buffer);
  } catch (err) {
    const fallback = await createFallbackAudioBuffer(plan);
    fallback.luc = Date.now();
    fallback.coKhoa = resolveApiKey();
    fallback.lyDo = err && err.message ? err.message : "";
    return (audioCache[cacheKey] = fallback);
  }
}

// =========================================================================
// 6. VOICE TEST, PLAYBACK, GENERATE & POWERPOINT MP4 EXPORT
// =========================================================================
async function handleTestVoice() {
  if (isBusy) return;
  unlockAudioContext();
  stopPlayback();

  const sampleText = `Xin chào các em học sinh! Đây là giọng đọc ${VOICE_CONFIG[selectedVoice].label} tiếng Việt.`;
  setStatus(`Đang thử giọng ${VOICE_CONFIG[selectedVoice].label}...`, "bg-blue-500", true);

  try {
    const { buffer: rawBuf } = await fetchGeminiTtsAudioBuffer(sampleText, selectedVoice);
    const buf = tightenAudioBuffer(rawBuf, sharedAudioCtx);
    const audioCtx = unlockAudioContext() || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") await audioCtx.resume();
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    src.connect(audioCtx.destination);
    src.onended = () => setStatus("Sẵn sàng", "bg-emerald-500", false);
    src.start(0);
    showNotice(`Đang phát thử giọng AI Tiếng Việt (${VOICE_CONFIG[selectedVoice].label}).`, "success");
  } catch (_) {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(sampleText);
      utter.lang = "vi-VN";
      utter.rate = VOICE_CONFIG[selectedVoice].speechRate;
      utter.pitch = VOICE_CONFIG[selectedVoice].speechPitch;
      const vi = pickBestVietnameseBrowserVoice(selectedVoice);
      if (vi) utter.voice = vi;
      utter.onend = () => setStatus("Sẵn sàng", "bg-emerald-500", false);
      window.speechSynthesis.speak(utter);
      showNotice(vi ? `Đang phát thử giọng Tiếng Việt thiết bị (${vi.name}).` : "Máy này chưa có giọng tiếng Việt nên có thể đọc sai. Bấm 🔑 Kết nối AI để dùng giọng AI.", "warn");
    } else {
      setStatus("Sẵn sàng", "bg-emerald-500", false);
      showNotice("Trình duyệt không hỗ trợ giọng đọc thiết bị. Bấm 🔑 Kết nối AI để dùng giọng AI.", "warn");
    }
  }
}

function speakSceneFallback(sceneIdx, voiceKey, onFinished) {
  if (!("speechSynthesis" in window)) {
    if (onFinished) onFinished();
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const text = currentPlan.scenes[sceneIdx]?.narration || "";
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "vi-VN";
    utter.rate = VOICE_CONFIG[voiceKey].speechRate;
    utter.pitch = VOICE_CONFIG[voiceKey].speechPitch;
    const vi = pickBestVietnameseBrowserVoice(voiceKey);
    if (vi) utter.voice = vi;

    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      if (fallbackSceneTimer) { clearTimeout(fallbackSceneTimer); fallbackSceneTimer = null; }
      if (onFinished) onFinished();
    };

    utter.onend = done;
    utter.onerror = done;

    // Safety timeout in case mobile browser misses onend event
    const words = text.trim().split(/\s+/).filter(Boolean).length;
    const maxWaitMs = Math.max(2600, Math.round((words * 0.42 + 1.8) * 1000));
    fallbackSceneTimer = setTimeout(done, maxWaitMs);

    window.speechSynthesis.speak(utter);
  } catch (_) {
    if (onFinished) onFinished();
  }
}

function stopPlayback() {
  isPlaying = false;
  playBtnIcon.textContent = "▶";
  playBtnLabel.textContent = "Phát";
  if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
  if (fallbackSceneTimer) { clearTimeout(fallbackSceneTimer); fallbackSceneTimer = null; }
  if (playbackSourceNode) { try { playbackSourceNode.stop(); } catch (_) {} playbackSourceNode = null; }
  if ("speechSynthesis" in window) { try { window.speechSynthesis.cancel(); } catch (_) {} }
  lastSpokenSceneIdx = -1;
}

function startIdlePreview() {
  stopIdlePreview();
  const timings = getDefaultTimingsForPlan(currentPlan);
  const start = performance.now();
  function loop(now) {
    if (isPlaying || isBusy) return;
    const t = (now - start) / 1000;
    const sTiming = timings[manualPreviewSceneIdx] || timings[0];
    const dur = Math.max(1, sTiming.end - sTiming.start);
    renderFrame(sTiming.start + (t % dur), timings, currentPlan);
    idleRafId = requestAnimationFrame(loop);
  }
  idleRafId = requestAnimationFrame(loop);
}

function stopIdlePreview() {
  if (idleRafId) { cancelAnimationFrame(idleRafId); idleRafId = null; }
}

function cuonToiVideo() {
  // Điện thoại: khung video nằm trên, nút Tạo nằm dưới, nên cuộn lên để thấy tiến độ.
  if (window.innerWidth < 860) document.querySelector(".stage-column").scrollIntoView({ behavior: "smooth", block: "start" });
}

async function handleGenerateVideo() {
  if (isBusy && !dangChoGiong) return;
  unlockAudioContext();

  const text = problemInput.value.trim();
  if (!text && !uploadedImageBase64) {
    showNotice("Thầy cô nhập đề bài toán hoặc chọn ảnh đề bài ở Bước 1 trước nhé.", "warn");
    problemInput.focus();
    return;
  }

  stopPlayback();
  stopIdlePreview();

  const key = resolveApiKey();
  const matchedSample = !uploadedImageBase64
    ? Object.values(SAMPLE_PLANS).find((p) => p.problemText.trim() === text)
    : null;

  if (!key) {
    if (matchedSample) {
      currentPlan = JSON.parse(JSON.stringify(matchedSample));
      manualPreviewSceneIdx = 0;
      updateSceneBarUI(0, 0);
      await playVideo();
      return;
    }
    showNotice("Cần API key để AI đọc đề mới. Bấm 🔑 Kết nối AI ở góc trên, dán khóa một lần là dùng cho cả app.", "warn");
    return;
  }

  isBusy = true;
  setControlsDisabled(true);
  luotPhat += 1; // bỏ lượt Phát đang chờ giọng, nếu có
  dangChoGiong = false;
  dangTaoVideo = true;
  noticeBar.className = "hidden";
  genNotice.className = "hidden";
  btnGenKey.classList.add("hidden");
  cuonToiVideo();

  try {
    showBusy("🧠", "Bước 1/2: Đang phân tích đề bài", "Đọc đề, chọn sơ đồ và chia cảnh...", "Gọi Gemini...", 35);
    setStatus("AI đang phân tích đề bài...", "bg-blue-500", true);

    const plan = await analyzeProblemWithGemini(
      text,
      uploadedImageBase64,
      uploadedImageMime,
      selectSceneCount.value,
      chkShowAnswer.checked
    );

    currentPlan = plan;
    luuVideo(plan).catch(() => showNotice("Máy không lưu được video này vào danh sách của lớp.", "warn"));
    manualPreviewSceneIdx = 0;
    if (!text && plan.problemText) {
      problemInput.value = plan.problemText;
    }

    showBusy("🎙️", "Bước 2/2: Đang tạo giọng đọc Tiếng Việt", `Đang đọc ${plan.scenes.length} cảnh (giọng ${VOICE_CONFIG[selectedVoice].label})...`, "Tạo giọng đọc...", 78);
    setStatus("Đang tạo giọng đọc AI...", "bg-indigo-500", true);

    const bundle = await getOrCreateAudioBundle(currentPlan, selectedVoice);

    hideBusy();
    isBusy = false;
    setControlsDisabled(false);
    updateSceneBarUI(0, 0);

    if (bundle.isFallback) {
      showNotice(`Đã tạo kịch bản, tạm đọc bằng giọng của máy. Giọng AI báo: ${bundle.lyDo || "đang bận"}`, "warn");
    } else {
      showNotice(`Đã tạo xong video "${currentPlan.title}" (${currentPlan.scenes.length} cảnh • ${Math.round(bundle.totalDuration)} giây).`, "success");
    }

    await playVideo();
  } catch (err) {
    hideBusy();
    isBusy = false;
    setControlsDisabled(false);
    setStatus("Lỗi tạo video", "bg-rose-500", false);
    showNotice(`Không thể tạo video: ${err && err.message ? err.message : "kiểm tra lại API key và mạng."}`, "error");
  }
}

async function playVideo() {
  if (isBusy) return;
  unlockAudioContext();

  if (isPlaying) {
    stopPlayback();
    setStatus("Đã tạm dừng", "bg-amber-500", false);
    return;
  }

  stopIdlePreview();
  stopPlayback();

  isBusy = true;
  setControlsDisabled(true);
  setStatus(`Đang tạo giọng ${VOICE_CONFIG[selectedVoice].label}...`, "bg-blue-500", true);

  const luot = ++luotPhat;
  let bundle;
  if (!audioCache[getPlanCacheKey(currentPlan, selectedVoice)]) {
    // Trong lúc chờ giọng, nút Tạo vẫn bấm được để làm đề khác.
    dangChoGiong = true;
    btnGenerate.disabled = false;
    showBusy("🎙️", "Đang tạo giọng đọc", "Lần đầu hơi lâu, lần sau phát được ngay.", "Tạo giọng đọc...", 60);
  }
  try {
    bundle = await getOrCreateAudioBundle(currentPlan, selectedVoice);
  } finally {
    if (luot === luotPhat) {
      dangChoGiong = false;
      hideBusy();
      isBusy = false;
      setControlsDisabled(false);
    }
  }
  if (luot !== luotPhat) return;

  updateSceneBarUI(0, 0);
  isPlaying = true;
  playBtnIcon.textContent = "⏸";
  playBtnLabel.textContent = "Tạm dừng";
  lastSpokenSceneIdx = -1;
  setStatus(`Đang phát (${VOICE_CONFIG[selectedVoice].label})`, "bg-blue-500", true);

  if (!bundle.isFallback) {
    const audioCtx = unlockAudioContext() || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") await audioCtx.resume();
    playbackSourceNode = audioCtx.createBufferSource();
    playbackSourceNode.buffer = bundle.audioBuffer;
    playbackSourceNode.connect(audioCtx.destination);
    playbackSourceNode.start(0);

    playbackStartPerf = performance.now();

    function tick(now) {
      if (!isPlaying) return;
      const elapsed = (now - playbackStartPerf) / 1000;
      const pct = clamp01(elapsed / bundle.totalDuration) * 100;
      timelineFill.style.width = `${pct.toFixed(1)}%`;

      const activeScene = renderFrame(Math.min(elapsed, bundle.totalDuration - 0.001), bundle.timings, currentPlan);
      if (activeScene !== manualPreviewSceneIdx) {
        manualPreviewSceneIdx = activeScene;
        updateSceneBarUI(activeScene, elapsed);
      } else {
        timeDisplay.textContent = `${formatTime(elapsed)} / ${formatTime(bundle.totalDuration)}`;
      }

      if (elapsed >= bundle.totalDuration) {
        stopPlayback();
        timelineFill.style.width = "100%";
        renderFrame(bundle.totalDuration - 0.01, bundle.timings, currentPlan);
        updateSceneBarUI(currentPlan.scenes.length - 1, bundle.totalDuration);
        setStatus("Đã phát xong", "bg-emerald-500", false);
        return;
      }
      rafId = requestAnimationFrame(tick);
    }
    updateSceneBarUI(0, 0);
    rafId = requestAnimationFrame(tick);
  } else {
    // Fallback mode: drive scene transitions directly from speech end (zero dead air, smooth flow)
    let activeIdx = 0;
    let sceneStartPerf = performance.now();
    const playStartPerf = sceneStartPerf;
    const totalScenes = currentPlan.scenes.length;

    const playFallbackScene = (idx) => {
      if (!isPlaying) return;
      if (idx >= totalScenes) {
        const finalElapsed = (performance.now() - playStartPerf) / 1000;
        stopPlayback();
        timelineFill.style.width = "100%";
        renderFrame(bundle.totalDuration - 0.01, bundle.timings, currentPlan);
        updateSceneBarUI(totalScenes - 1, finalElapsed);
        setStatus("Đã phát xong", "bg-emerald-500", false);
        return;
      }

      activeIdx = idx;
      sceneStartPerf = performance.now();
      manualPreviewSceneIdx = idx;
      updateSceneBarUI(idx, (sceneStartPerf - playStartPerf) / 1000);

      speakSceneFallback(idx, selectedVoice, () => {
        if (!isPlaying) return;
        fallbackSceneTimer = setTimeout(() => {
          playFallbackScene(idx + 1);
        }, 160);
      });
    };

    function tickFallback(now) {
      if (!isPlaying) return;
      const sceneLocal = (now - sceneStartPerf) / 1000;
      const totalElapsed = (now - playStartPerf) / 1000;
      const tm = bundle.timings[activeIdx] || { start: 0, end: 3 };
      const sceneDur = Math.max(0.5, tm.end - tm.start);
      const renderTime = tm.start + Math.min(sceneLocal, sceneDur - 0.01);

      const progress = ((activeIdx + clamp01(sceneLocal / sceneDur)) / totalScenes) * 100;
      timelineFill.style.width = `${progress.toFixed(1)}%`;
      timeDisplay.textContent = `${formatTime(totalElapsed)} / ${formatTime(bundle.totalDuration)}`;

      renderFrame(renderTime, bundle.timings, currentPlan);
      rafId = requestAnimationFrame(tickFallback);
    }

    playFallbackScene(0);
    rafId = requestAnimationFrame(tickFallback);
  }
}

async function normalizeTo48kMono(sourceBuffer) {
  const targetRate = 48000;
  const offline = new OfflineAudioContext(1, Math.ceil(sourceBuffer.duration * targetRate), targetRate);
  const src = offline.createBufferSource();
  src.buffer = sourceBuffer;
  src.connect(offline.destination);
  src.start(0);
  return await offline.startRendering();
}

async function exportMp4() {
  if (isBusy) return;
  unlockAudioContext();
  stopPlayback();
  stopIdlePreview();

  let xuatDuoc = false;
  try {
    xuatDuoc = (await VideoEncoder.isConfigSupported({ codec: "avc1.42001f", width: WIDTH, height: HEIGHT, bitrate: 3500000, framerate: FPS })).supported &&
      (await AudioEncoder.isConfigSupported({ codec: "mp4a.40.2", numberOfChannels: 1, sampleRate: 48000, bitrate: 128000 })).supported;
  } catch (_) {}
  if (!xuatDuoc) {
    showNotice("Trình duyệt này chưa tạo được MP4. Thầy cô mở app bằng Chrome hoặc Edge bản mới trên máy tính.", "error");
    return;
  }

  isBusy = true;
  setControlsDisabled(true);
  inlineExportBox.classList.remove("hidden");

  const updateExportUI = (label, pct) => {
    const p = Math.max(0, Math.min(100, Math.round(pct)));
    inlineExportText.textContent = label;
    inlineExportPct.textContent = `${p}%`;
    inlineExportFill.style.width = `${p}%`;
    showBusy("🎬", "Đang tạo tệp MP4", label, "Giữ nguyên trang này đến khi xong", p);
  };

  try {
    updateExportUI("Đang chuẩn bị giọng đọc và thư viện đóng gói MP4...", 8);
    const bundle = await getOrCreateAudioBundle(currentPlan, selectedVoice);
    const Mp4Muxer = await import("./vendor/mp4/mp4-muxer.mjs");

    updateExportUI("Đang chuẩn hóa âm thanh 48kHz mono...", 14);
    const normalizedAudio = await normalizeTo48kMono(bundle.audioBuffer);
    const totalDuration = normalizedAudio.duration;
    const totalFrames = Math.ceil(totalDuration * FPS);

    const muxer = new Mp4Muxer.Muxer({
      target: new Mp4Muxer.ArrayBufferTarget(),
      video: { codec: "avc", width: WIDTH, height: HEIGHT },
      audio: { codec: "aac", numberOfChannels: 1, sampleRate: 48000 },
      fastStart: "in-memory"
    });

    let encoderError = null;
    const videoEncoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: (e) => { encoderError = e; }
    });
    videoEncoder.configure({
      codec: "avc1.42001f",
      width: WIDTH,
      height: HEIGHT,
      bitrate: 3500000,
      framerate: FPS
    });

    const audioEncoder = new AudioEncoder({
      output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
      error: (e) => { encoderError = e; }
    });
    audioEncoder.configure({
      codec: "mp4a.40.2",
      numberOfChannels: 1,
      sampleRate: 48000,
      bitrate: 128000
    });

    const pcm = normalizedAudio.getChannelData(0);
    for (let off = 0; off < pcm.length; off += 1024) {
      if (encoderError) throw encoderError;
      const cnt = Math.min(1024, pcm.length - off);
      const slice = new Float32Array(cnt);
      slice.set(pcm.subarray(off, off + cnt));
      const audioData = new AudioData({
        format: "f32-planar",
        sampleRate: 48000,
        numberOfFrames: cnt,
        numberOfChannels: 1,
        timestamp: Math.round((off / 48000) * 1000000),
        data: slice
      });
      audioEncoder.encode(audioData);
      audioData.close();
    }

    for (let f = 0; f < totalFrames; f++) {
      if (encoderError) throw encoderError;
      renderFrame(Math.min(f / FPS, totalDuration - 0.001), bundle.timings, currentPlan);
      const frame = new VideoFrame(canvas, {
        timestamp: Math.round((f * 1000000) / FPS),
        duration: Math.round(1000000 / FPS)
      });
      videoEncoder.encode(frame, { keyFrame: f % 60 === 0 });
      frame.close();

      if (f % 10 === 0 || f === totalFrames - 1) {
        const pct = Math.min(95, Math.round(16 + (f / totalFrames) * 79));
        updateExportUI(`Đang kết xuất khung hình ${f + 1}/${totalFrames} (${totalDuration.toFixed(1)}s)...`, pct);
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    updateExportUI("Đang hoàn tất tệp MP4...", 98);
    await videoEncoder.flush();
    await audioEncoder.flush();
    videoEncoder.close();
    audioEncoder.close();
    muxer.finalize();

    const safeName = (currentPlan.title || "Video minh hoa toan tieu hoc").replace(/[\\/:*?"<>|]/g, "").trim();
    const fileName = `${safeName}.mp4`;
    const blob = new Blob([muxer.target.buffer], { type: "video/mp4" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);

    updateExportUI("Xuất MP4 thành công!", 100);
    setStatus("Xuất MP4 thành công!", "bg-emerald-500", false);
    if (bundle.isFallback) showNotice(`Đã tải "${fileName}" nhưng CHƯA có lời đọc (giọng của máy không ghi vào tệp được). Cần giọng AI thì tệp mới có tiếng.`, "warn");
    else showNotice(`Đã tải "${fileName}". Vào PowerPoint chọn Chèn, Video là dùng được.`, "success");
  } catch (err) {
    setStatus("Lỗi xuất MP4", "bg-rose-500", false);
    showNotice(`Không thể xuất MP4: ${err && err.message ? err.message : "Lỗi WebCodecs"}.`, "error");
  } finally {
    hideBusy();
    setTimeout(() => inlineExportBox.classList.add("hidden"), 1500);
    isBusy = false;
    setControlsDisabled(false);
  }
}

// =========================================================================
// 7. EVENT LISTENERS & INITIALIZATION
// =========================================================================
function handleImageFile(file) {
  if (!file || !file.type.startsWith("image/")) return;
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const cv = document.createElement("canvas");
    cv.width = Math.max(1, Math.round(img.naturalWidth * k));
    cv.height = Math.max(1, Math.round(img.naturalHeight * k));
    const g = cv.getContext("2d");
    g.fillStyle = "#fff";
    g.fillRect(0, 0, cv.width, cv.height);
    g.drawImage(img, 0, 0, cv.width, cv.height);
    URL.revokeObjectURL(url);
    const dataUrl = cv.toDataURL("image/jpeg", 0.85);
    uploadedImageBase64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
    uploadedImageMime = "image/jpeg";
    // Ô đề còn chữ của đề mẫu thì bỏ, để AI chỉ đọc đề trong ảnh.
    if (Object.values(SAMPLE_PLANS).some((p) => p.problemText.trim() === problemInput.value.trim())) problemInput.value = "";
    imagePreviewThumb.src = dataUrl;
    imagePreviewName.textContent = file.name || "Ảnh đề bài";
    imagePreviewBox.classList.remove("hidden");
    showNotice("Đã nhận ảnh. Bấm Tạo và phát video để AI đọc đề.", "info");
  };
  img.onerror = () => { URL.revokeObjectURL(url); showNotice("Không đọc được ảnh này. Thầy cô chụp lại hoặc chọn ảnh JPG, PNG.", "error"); };
  img.src = url;
}

function clearUploadedImage() {
  uploadedImageBase64 = null;
  uploadedImageMime = null;
  imageFileInput.value = "";
  imagePreviewBox.classList.add("hidden");
}

function moKichBan(plan, loiNhan) {
  if (isBusy) return;
  stopPlayback();
  clearUploadedImage();
  currentPlan = JSON.parse(JSON.stringify(plan));
  problemInput.value = currentPlan.problemText;
  manualPreviewSceneIdx = Math.min(3, currentPlan.scenes.length - 1);
  const tm = getDefaultTimingsForPlan(currentPlan)[manualPreviewSceneIdx];
  timelineFill.style.width = "0%";
  updateSceneBarUI(manualPreviewSceneIdx, 0);
  setStatus(currentPlan.gradeLabel, "bg-emerald-500", false);
  if (loiNhan) showNotice(loiNhan, "info");
  renderFrame(tm.start + 1.2, getDefaultTimingsForPlan(currentPlan), currentPlan);
  startIdlePreview();
}

function loadSamplePlan(key) {
  moKichBan(SAMPLE_PLANS[key], `Đã mở đề mẫu "${SAMPLE_PLANS[key].title}". Bấm ▶ Phát để xem.`);
}

// Học mà vui gọi mỗi khi mở mục này, đổi lớp hoặc đổi API key.
let lopTruoc = null;
function capNhatLop() {
  const l = lop();
  lopDangChon.textContent = l.ten;
  refreshApiKeyBadge();
  if (l.ma !== lopTruoc) {
    lopTruoc = l.ma;
    veKho();
  }
}
window.hmvVideoToan = { capNhat: capNhatLop, dung: () => { if (isPlaying) stopPlayback(); } };

btnPickImage.addEventListener("click", () => imageFileInput.click());
imageFileInput.addEventListener("change", (e) => {
  if (e.target.files && e.target.files[0]) handleImageFile(e.target.files[0]);
});
btnRemoveImage.addEventListener("click", clearUploadedImage);

window.addEventListener("paste", (e) => {
  const items = e.clipboardData?.items || [];
  for (const item of items) {
    if (item.type && item.type.startsWith("image/")) {
      const f = item.getAsFile();
      if (f) handleImageFile(f);
      break;
    }
  }
});

btnClearInput.addEventListener("click", () => {
  problemInput.value = "";
  clearUploadedImage();
  problemInput.focus();
});

btnSampleGrade1.addEventListener("click", () => loadSamplePlan("grade1"));
btnSampleGrade3.addEventListener("click", () => loadSamplePlan("grade3"));
btnSampleGrade4.addEventListener("click", () => loadSamplePlan("grade4"));
btnSampleGrade5.addEventListener("click", () => loadSamplePlan("grade5"));

btnVoiceFemale.addEventListener("click", () => {
  if (isBusy) return;
  selectedVoice = "female";
  updateVoiceButtons();
  updateSceneBarUI(manualPreviewSceneIdx, 0);
  setStatus("Giọng Cô giáo", "bg-emerald-500", false);
});
btnVoiceMale.addEventListener("click", () => {
  if (isBusy) return;
  selectedVoice = "male";
  updateVoiceButtons();
  updateSceneBarUI(manualPreviewSceneIdx, 0);
  setStatus("Giọng Thầy giáo", "bg-emerald-500", false);
});

btnTestVoice.addEventListener("click", handleTestVoice);

btnToggleAdvanced.addEventListener("click", () => {
  const hidden = advancedPanel.classList.toggle("hidden");
  advancedChevron.textContent = hidden ? "▼" : "▲";
});

btnGenerate.addEventListener("click", handleGenerateVideo);
btnPlay.addEventListener("click", playVideo);
btnReplay.addEventListener("click", () => {
  stopPlayback();
  playVideo();
});
btnExport.addEventListener("click", exportMp4);

btnGenKey.addEventListener("click", () => { if (CAU) CAU.moKetNoi(); });
btnOpenApiModal.addEventListener("click", () => { if (CAU) CAU.moKetNoi(); });
btnCallStudent.addEventListener("click", () => { if (CAU) CAU.goiHocSinh(); });

// Phóng to: bấm vào hình để phát hoặc dừng, phím Esc để thoát.
const khungHinh = document.querySelector(".stage-viewport");
if (!khungHinh.requestFullscreen) btnFull.classList.add("hidden");
btnFull.addEventListener("click", () => {
  khungHinh.requestFullscreen().catch(() => showNotice("Trình duyệt không cho phóng to ở đây.", "warn"));
});
canvas.addEventListener("click", () => { if (document.fullscreenElement) playVideo(); });

// Init
window.addEventListener("load", async () => {
  updateVoiceButtons();
  // Chữ trên hình vẽ bằng phông đi kèm app, phải tải xong rồi mới vẽ.
  try { await Promise.all(["800 24px 'Baloo 2'", "700 24px 'Baloo 2'", "700 24px 'Be Vietnam Pro'", "800 24px 'Be Vietnam Pro'"].map((f) => document.fonts.load(f, "Aa ế"))); } catch (_) {}
  const mau = { 1: "grade1", 2: "grade1", 3: "grade3", 4: "grade4", 5: "grade5" }[lop().khoi] || "grade3";
  moKichBan(SAMPLE_PLANS[mau]);
  capNhatLop();
  if ("speechSynthesis" in window) {
    refreshBrowserVoices();
    window.speechSynthesis.onvoiceschanged = refreshBrowserVoices;
  }
});
