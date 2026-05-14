const STORAGE_KEY = "ssoElectionLocalCounter.v1";

const initialState = {
  setupComplete: false,
  unit: {
    province: "",
    locationName: "",
    unitId: "",
    electionType: "ฝ่ายนายจ้าง",
    officerName: ""
  },
  candidates: [],
  logs: [],
  ballot: {
    voterCount: "",
    goodBallot: "",
    badBallot: "",
    partialBadBallot: "",
    noVoteBallot: ""
  },
  createdAt: null,
  updatedAt: null
};

let state = loadState();
let deferredPrompt = null;

const $ = (id) => document.getElementById(id);

function nowText() {
  return new Date().toLocaleString("th-TH", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
}

function safeNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(initialState);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(initialState),
      ...parsed,
      unit: { ...structuredClone(initialState).unit, ...(parsed.unit || {}) },
      ballot: { ...structuredClone(initialState).ballot, ...(parsed.ballot || {}) }
    };
  } catch (error) {
    console.error("loadState failed", error);
    return structuredClone(initialState);
  }
}

function saveState() {
  state.updatedAt = new Date().toISOString();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function switchView(viewId) {
  ["setupView", "countView", "summaryView"].forEach(id => $(id).classList.add("hidden"));
  $(viewId).classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function setupCandidateRows() {
  const wrap = $("candidateRows");
  wrap.innerHTML = "";

  if (state.candidates.length === 0) {
    for (let i = 1; i <= 7; i++) {
      state.candidates.push({ no: i, name: "", score: 0 });
    }
  }

  state.candidates
    .sort((a, b) => Number(a.no) - Number(b.no))
    .forEach((candidate, index) => {
      const row = document.createElement("div");
      row.className = "candidate-row";
      row.innerHTML = `
        <label>
          เบอร์
          <input type="number" min="1" inputmode="numeric" value="${candidate.no}" data-index="${index}" data-field="no">
        </label>
        <label>
          ชื่อผู้สมัคร
          <input type="text" value="${escapeHtml(candidate.name)}" placeholder="ชื่อผู้สมัคร" data-index="${index}" data-field="name">
        </label>
        <button class="btn btn-secondary" type="button" data-remove="${index}">ลบ</button>
      `;
      wrap.appendChild(row);
    });

  wrap.querySelectorAll("input").forEach(input => {
    input.addEventListener("input", (event) => {
      const index = Number(event.target.dataset.index);
      const field = event.target.dataset.field;
      const value = field === "no" ? safeNumber(event.target.value) : event.target.value;
      state.candidates[index][field] = value;
      saveState();
    });
  });

  wrap.querySelectorAll("[data-remove]").forEach(btn => {
    btn.addEventListener("click", () => {
      const index = Number(btn.dataset.remove);
      if (state.candidates.length <= 1) {
        alert("ต้องมีผู้สมัครอย่างน้อย 1 ราย");
        return;
      }
      state.candidates.splice(index, 1);
      saveState();
      setupCandidateRows();
    });
  });
}

function escapeHtml(text) {
  return String(text ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function fillSetupForm() {
  $("province").value = state.unit.province || "";
  $("locationName").value = state.unit.locationName || "";
  $("unitId").value = state.unit.unitId || "";
  $("electionType").value = state.unit.electionType || "ฝ่ายนายจ้าง";
  $("officerName").value = state.unit.officerName || "";
}

function readSetupForm() {
  state.unit = {
    province: $("province").value.trim(),
    locationName: $("locationName").value.trim(),
    unitId: $("unitId").value.trim(),
    electionType: $("electionType").value,
    officerName: $("officerName").value.trim()
  };
}

function validateSetup() {
  readSetupForm();

  if (!state.unit.unitId) return "กรุณาระบุหน่วยเลือกตั้ง";
  if (!state.unit.officerName) return "กรุณาระบุชื่อเจ้าหน้าที่ผู้บันทึก";

  const normalized = state.candidates
    .map(c => ({
      no: safeNumber(c.no),
      name: String(c.name || "").trim(),
      score: safeNumber(c.score)
    }))
    .filter(c => c.no > 0 && c.name);

  if (normalized.length === 0) return "กรุณาระบุรายชื่อผู้สมัครอย่างน้อย 1 ราย";

  const noSet = new Set(normalized.map(c => c.no));
  if (noSet.size !== normalized.length) return "หมายเลขผู้สมัครซ้ำ กรุณาตรวจสอบ";

  state.candidates = normalized.sort((a, b) => a.no - b.no);
  return "";
}

function renderCountView() {
  $("unitTitle").textContent = `${state.unit.unitId} · ${state.unit.electionType}`;
  $("unitMeta").textContent = `${state.unit.province || "-"} · ${state.unit.locationName || "-"} · เจ้าหน้าที่: ${state.unit.officerName || "-"}`;
  $("totalScoreTop").textContent = totalScore().toLocaleString("th-TH");

  const wrap = $("candidateCards");
  wrap.innerHTML = "";

  state.candidates.forEach(candidate => {
    const card = document.createElement("article");
    card.className = "candidate-card";
    card.innerHTML = `
      <div class="candidate-head">
        <div class="candidate-no">${candidate.no}</div>
        <div class="candidate-name">${escapeHtml(candidate.name)}</div>
      </div>
      <div class="score-box">
        <span>คะแนน</span>
        <strong>${safeNumber(candidate.score).toLocaleString("th-TH")}</strong>
      </div>
      <button class="btn btn-primary plus-btn" data-add="${candidate.no}">+1 คะแนน</button>
    `;
    wrap.appendChild(card);
  });

  wrap.querySelectorAll("[data-add]").forEach(btn => {
    btn.addEventListener("click", () => addScore(Number(btn.dataset.add)));
  });
}

function totalScore() {
  return state.candidates.reduce((sum, c) => sum + safeNumber(c.score), 0);
}

function findCandidate(no) {
  return state.candidates.find(c => Number(c.no) === Number(no));
}

function addScore(candidateNo) {
  const candidate = findCandidate(candidateNo);
  if (!candidate) return;

  candidate.score = safeNumber(candidate.score) + 1;

  state.logs.push({
    time: nowText(),
    candidateNo: candidate.no,
    candidateName: candidate.name,
    action: "เพิ่มคะแนน",
    delta: 1,
    scoreAfter: candidate.score
  });

  saveState();
  renderCountView();
}

function undoLast() {
  const lastAddIndex = [...state.logs].map((log, index) => ({ log, index }))
    .reverse()
    .find(item => item.log.action === "เพิ่มคะแนน" && item.log.delta === 1);

  if (!lastAddIndex) {
    alert("ยังไม่มีรายการเพิ่มคะแนนให้ย้อนกลับ");
    return;
  }

  const candidate = findCandidate(lastAddIndex.log.candidateNo);
  if (!candidate || safeNumber(candidate.score) <= 0) {
    alert("ไม่สามารถย้อนกลับรายการนี้ได้");
    return;
  }

  if (!confirm(`ยืนยันย้อนกลับล่าสุด: เบอร์ ${candidate.no} ${candidate.name} -1 คะแนน`)) {
    return;
  }

  candidate.score = safeNumber(candidate.score) - 1;

  state.logs.push({
    time: nowText(),
    candidateNo: candidate.no,
    candidateName: candidate.name,
    action: "ย้อนกลับล่าสุด",
    delta: -1,
    scoreAfter: candidate.score
  });

  saveState();
  renderCountView();
}

function renderHistory() {
  const wrap = $("historyList");
  wrap.innerHTML = "";

  if (state.logs.length === 0) {
    wrap.innerHTML = `<p>ยังไม่มีประวัติการกดคะแนน</p>`;
    return;
  }

  [...state.logs].reverse().forEach((log, index) => {
    const row = document.createElement("div");
    row.className = "history-row";
    row.innerHTML = `
      <div><strong>${state.logs.length - index}</strong></div>
      <div>
        <strong>${escapeHtml(log.action)} · เบอร์ ${log.candidateNo} ${escapeHtml(log.candidateName)}</strong>
        <p>${log.time} · delta ${log.delta > 0 ? "+" : ""}${log.delta}</p>
      </div>
      <div><strong>${safeNumber(log.scoreAfter).toLocaleString("th-TH")}</strong></div>
    `;
    wrap.appendChild(row);
  });
}

function renderSummary() {
  $("summaryMeta").textContent = `${state.unit.unitId} · ${state.unit.electionType} · ${state.unit.province || "-"} · ${state.unit.locationName || "-"}`;
  $("totalScoreSummary").textContent = totalScore().toLocaleString("th-TH");

  const wrap = $("scoreSummary");
  wrap.innerHTML = "";

  state.candidates.forEach(candidate => {
    const row = document.createElement("div");
    row.className = "summary-row";
    row.innerHTML = `
      <div class="no">${candidate.no}</div>
      <div>${escapeHtml(candidate.name)}</div>
      <strong>${safeNumber(candidate.score).toLocaleString("th-TH")}</strong>
    `;
    wrap.appendChild(row);
  });

  $("voterCount").value = state.ballot.voterCount ?? "";
  $("goodBallot").value = state.ballot.goodBallot ?? "";
  $("badBallot").value = state.ballot.badBallot ?? "";
  $("partialBadBallot").value = state.ballot.partialBadBallot ?? "";
  $("noVoteBallot").value = state.ballot.noVoteBallot ?? "";

  renderCheckResult();
}

function readBallotForm() {
  state.ballot = {
    voterCount: $("voterCount").value,
    goodBallot: $("goodBallot").value,
    badBallot: $("badBallot").value,
    partialBadBallot: $("partialBadBallot").value,
    noVoteBallot: $("noVoteBallot").value
  };
}

function renderCheckResult() {
  readBallotForm();

  const score = totalScore();
  const good = safeNumber(state.ballot.goodBallot);
  const voter = safeNumber(state.ballot.voterCount);
  const ballotSum =
    safeNumber(state.ballot.goodBallot) +
    safeNumber(state.ballot.badBallot) +
    safeNumber(state.ballot.partialBadBallot) +
    safeNumber(state.ballot.noVoteBallot);

  const items = [
    {
      ok: score === good,
      okText: `ยอดตรงกัน: คะแนนรวมผู้สมัคร (${score.toLocaleString("th-TH")}) = บัตรดี (${good.toLocaleString("th-TH")})`,
      warnText: `ยอดไม่ตรง: คะแนนรวมผู้สมัคร (${score.toLocaleString("th-TH")}) ≠ บัตรดี (${good.toLocaleString("th-TH")})`
    },
    {
      ok: voter === ballotSum,
      okText: `ยอดตรงกัน: ผู้มาใช้สิทธิ (${voter.toLocaleString("th-TH")}) = ผลรวมประเภทบัตร (${ballotSum.toLocaleString("th-TH")})`,
      warnText: `ยอดไม่ตรง: ผู้มาใช้สิทธิ (${voter.toLocaleString("th-TH")}) ≠ ผลรวมประเภทบัตร (${ballotSum.toLocaleString("th-TH")})`
    }
  ];

  $("checkResult").innerHTML = items
    .map(item => `<div class="check-item ${item.ok ? "ok" : "warn"}">${item.ok ? item.okText : item.warnText}</div>`)
    .join("");
}

function summaryText() {
  const lines = [];
  lines.push("สรุปผลคะแนนสำรองหน้าหน่วยเลือกตั้ง");
  lines.push(`หน่วย: ${state.unit.unitId}`);
  lines.push(`ประเภท: ${state.unit.electionType}`);
  lines.push(`จังหวัด/เขต: ${state.unit.province || "-"}`);
  lines.push(`สถานที่: ${state.unit.locationName || "-"}`);
  lines.push(`เจ้าหน้าที่ผู้บันทึก: ${state.unit.officerName || "-"}`);
  lines.push("");
  lines.push("คะแนนรายผู้สมัคร");
  state.candidates.forEach(c => {
    lines.push(`เบอร์ ${c.no} ${c.name}: ${safeNumber(c.score)} คะแนน`);
  });
  lines.push("");
  lines.push(`คะแนนรวมผู้สมัครทั้งหมด: ${totalScore()}`);
  lines.push(`ผู้มาใช้สิทธิ: ${state.ballot.voterCount || 0}`);
  lines.push(`บัตรดี: ${state.ballot.goodBallot || 0}`);
  lines.push(`บัตรเสีย: ${state.ballot.badBallot || 0}`);
  lines.push(`บัตรเสียบางส่วน: ${state.ballot.partialBadBallot || 0}`);
  lines.push(`บัตรไม่ประสงค์ลงคะแนน: ${state.ballot.noVoteBallot || 0}`);
  lines.push("");
  lines.push("หมายเหตุ: ข้อมูลนี้ใช้เพื่อการตรวจทาน ไม่ใช่ผลคะแนนอย่างเป็นทางการ");
  return lines.join("\n");
}

async function copySummary() {
  readBallotForm();
  saveState();

  try {
    await navigator.clipboard.writeText(summaryText());
    alert("คัดลอกสรุปผลแล้ว");
  } catch (error) {
    prompt("คัดลอกข้อความนี้", summaryText());
  }
}

function exportCsv() {
  readBallotForm();
  saveState();

  const rows = [];
  rows.push(["section", "unit_id", "election_type", "province", "location", "officer", "candidate_no", "candidate_name", "score", "field", "value", "note"]);

  state.candidates.forEach(c => {
    rows.push([
      "score",
      state.unit.unitId,
      state.unit.electionType,
      state.unit.province,
      state.unit.locationName,
      state.unit.officerName,
      c.no,
      c.name,
      safeNumber(c.score),
      "",
      "",
      "ข้อมูลสำหรับตรวจทาน ไม่ใช่ผลคะแนนอย่างเป็นทางการ"
    ]);
  });

  const ballotFields = [
    ["voter_count", state.ballot.voterCount],
    ["good_ballot", state.ballot.goodBallot],
    ["bad_ballot", state.ballot.badBallot],
    ["partial_bad_ballot", state.ballot.partialBadBallot],
    ["no_vote_ballot", state.ballot.noVoteBallot],
    ["total_candidate_score", totalScore()]
  ];

  ballotFields.forEach(([field, value]) => {
    rows.push([
      "ballot",
      state.unit.unitId,
      state.unit.electionType,
      state.unit.province,
      state.unit.locationName,
      state.unit.officerName,
      "",
      "",
      "",
      field,
      value || 0,
      "ข้อมูลสำหรับตรวจทาน ไม่ใช่ผลคะแนนอย่างเป็นทางการ"
    ]);
  });

  const csv = "\ufeff" + rows.map(row => row.map(csvEscape).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  const safeUnit = (state.unit.unitId || "unit").replace(/[^\wก-๙-]+/g, "_");
  a.href = url;
  a.download = `คะแนนสำรอง_${safeUnit}_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();

  URL.revokeObjectURL(url);
}

function csvEscape(value) {
  const text = String(value ?? "");
  return `"${text.replaceAll('"', '""')}"`;
}

function resetAll() {
  const first = confirm("ต้องการล้างข้อมูลทั้งหมดจริงหรือไม่");
  if (!first) return;

  const typed = prompt('เพื่อยืนยันการล้างข้อมูล กรุณาพิมพ์คำว่า "ยืนยัน"');
  if (typed !== "ยืนยัน") {
    alert("ยกเลิกการล้างข้อมูล");
    return;
  }

  localStorage.removeItem(STORAGE_KEY);
  state = structuredClone(initialState);
  fillSetupForm();
  setupCandidateRows();
  switchView("setupView");
  alert("ล้างข้อมูลเรียบร้อยแล้ว");
}

function bindEvents() {
  ["province", "locationName", "unitId", "electionType", "officerName"].forEach(id => {
    $(id).addEventListener("input", () => {
      readSetupForm();
      saveState();
    });
  });

  $("addCandidateBtn").addEventListener("click", () => {
    const maxNo = state.candidates.reduce((m, c) => Math.max(m, safeNumber(c.no)), 0);
    state.candidates.push({ no: maxNo + 1, name: "", score: 0 });
    saveState();
    setupCandidateRows();
  });

  $("loadSampleBtn").addEventListener("click", () => {
    if (!confirm("ต้องการแทนที่รายชื่อผู้สมัครปัจจุบันด้วยตัวอย่าง 10 เบอร์หรือไม่")) return;
    state.candidates = Array.from({ length: 10 }, (_, i) => ({
      no: i + 1,
      name: `ผู้สมัครหมายเลข ${i + 1}`,
      score: 0
    }));
    saveState();
    setupCandidateRows();
  });

  $("startBtn").addEventListener("click", () => {
    const error = validateSetup();
    if (error) {
      alert(error);
      return;
    }

    if (!state.createdAt) state.createdAt = new Date().toISOString();
    state.setupComplete = true;
    saveState();
    renderCountView();
    switchView("countView");
  });

  $("undoBtn").addEventListener("click", undoLast);

  $("historyBtn").addEventListener("click", () => {
    renderHistory();
    $("historyDialog").showModal();
  });

  $("closeHistoryBtn").addEventListener("click", () => $("historyDialog").close());

  $("summaryBtn").addEventListener("click", () => {
    renderSummary();
    switchView("summaryView");
  });

  $("backToCountBtn").addEventListener("click", () => {
    renderCountView();
    switchView("countView");
  });

  $("lockBtn").addEventListener("click", () => $("lockDialog").showModal());
  $("unlockBtn").addEventListener("click", () => $("lockDialog").close());

  ["voterCount", "goodBallot", "badBallot", "partialBadBallot", "noVoteBallot"].forEach(id => {
    $(id).addEventListener("input", () => {
      renderCheckResult();
      readBallotForm();
      saveState();
    });
  });

  $("saveBallotBtn").addEventListener("click", () => {
    readBallotForm();
    saveState();
    renderCheckResult();
    alert("บันทึกยอดตรวจทานในเครื่องแล้ว");
  });

  $("copySummaryBtn").addEventListener("click", copySummary);
  $("exportCsvBtn").addEventListener("click", exportCsv);
  $("resetBtn").addEventListener("click", resetAll);

  $("installBtn").addEventListener("click", async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    $("installWrap").classList.add("hidden");
  });
}

function registerPwa() {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(error => {
        console.warn("Service worker registration failed", error);
      });
    });
  }

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event;
    $("installWrap").classList.remove("hidden");
  });
}

function init() {
  fillSetupForm();
  setupCandidateRows();
  bindEvents();
  registerPwa();

  if (state.setupComplete) {
    renderCountView();
    switchView("countView");
  } else {
    switchView("setupView");
  }
}

init();
