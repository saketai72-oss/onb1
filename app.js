(() => {
  const DATA = window.STUDY_DATA;
  const LETTERS = ["A", "B", "C", "D"];

  const state = {
    tab: "b1",
    b1Type: "all",       // 'all' | 'grammar' | 'vocab'
    b1Ctx: "all",
    b6Filter: "all",     // 'all' | 't4' | 'mcq' | 'fill' | 'tf'
    b1Order: DATA.b1.map((_, i) => i),
    b2Order: DATA.b2.map((_, i) => i),
    mcqAnswers: {},      // key -> chosen index
    textInputs: {},      // key -> current draft string
    textGraded: {},      // key -> { ok: bool, user: string, warn?: string }
  };

  const contentEl = document.getElementById("app-content");
  const tabsEl = document.getElementById("tabs");

  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function normalizeText(str) {
    return str
      .toLowerCase()
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/\bcan't\b/g, "cannot")
      .replace(/\baren't\b/g, "are not")
      .replace(/\bisn't\b/g, "is not")
      .replace(/\bdon't\b/g, "do not")
      .replace(/\bdoesn't\b/g, "does not")
      .replace(/\bdidn't\b/g, "did not")
      .replace(/\bwe're\b/g, "we are")
      .replace(/\bi'm\b/g, "i am")
      .replace(/\bneighbour\b/g, "neighbor")
      .replace(/\bcentre\b/g, "center")
      .replace(/\be-mail\b/g, "email")
      .replace(/\bsocialise\b/g, "socialize")
      .replace(/[.,!?;:"()]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function updateGlobalStats() {
    let done = 0, correct = 0, wrong = 0;

    // Count MCQs (b1, b2, b3, b4)
    const countMcq = (prefix, list) => {
      list.forEach((item) => {
        const key = `${prefix}_${item.id}`;
        if (key in state.mcqAnswers) {
          done++;
          if (state.mcqAnswers[key] === item.ans) correct++;
          else wrong++;
        }
      });
    };

    if (state.tab === "b1") {
      countMcq("b1", DATA.b1);
    } else if (state.tab === "b2") {
      countMcq("b2", DATA.b2);
    } else if (state.tab === "b3") {
      DATA.b3.forEach((p) => countMcq(`b3_${p.id}`, p.questions));
    } else if (state.tab === "b4") {
      DATA.b4.forEach((p) => countMcq(`b4_${p.id}`, p.questions));
    } else if (state.tab === "b5") {
      DATA.b5.forEach((item) => {
        const g = state.textGraded[`b5_${item.id}`];
        if (g && !g.warn) {
          done++;
          if (g.ok) correct++;
          else wrong++;
        }
      });
    } else if (state.tab === "b6") {
      DATA.b6.tf.forEach((item) => {
        const g = state.textGraded[`b6_tf_${item.id}`];
        if (g && !g.warn) {
          done++;
          if (g.ok) correct++;
          else wrong++;
        }
      });
      DATA.b6.blanks.forEach((item) => {
        const g = state.textGraded[`b6_bl_${item.id}`];
        if (g && !g.warn) {
          done++;
          if (g.ok) correct++;
          else wrong++;
        }
      });
      DATA.b6.mcqTexts.forEach((t) => countMcq(`b6_${t.id}`, t.questions));
      DATA.b6.fillTexts.forEach((t) => {
        t.blanks.forEach((b) => {
          const g = state.textGraded[`b6_${t.id}_${b.id}`];
          if (g && !g.warn) {
            done++;
            if (g.ok) correct++;
            else wrong++;
          }
        });
      });
      DATA.b6.tfGroups.forEach((grp) => {
        grp.items.forEach((item) => {
          const g = state.textGraded[`b6_${grp.id}_${item.id}`];
          if (g && !g.warn) {
            done++;
            if (g.ok) correct++;
            else wrong++;
          }
        });
      });
    }

    document.getElementById("stat-done").textContent = done;
    document.getElementById("stat-correct").textContent = correct;
    document.getElementById("stat-wrong").textContent = wrong;
  }

  function renderMcqOptions(key, options, correctIdx, singleCol = false) {
    const chosen = state.mcqAnswers[key];
    const answered = chosen !== undefined;
    return `
      <div class="options ${singleCol ? "single-col" : ""}">
        ${options
          .map((opt, idx) => {
            let cls = "opt-btn";
            if (answered) {
              if (idx === correctIdx) cls += " correct";
              else if (idx === chosen) cls += " wrong";
            }
            return `
              <button class="${cls}" data-mcq-key="${key}" data-opt="${idx}" data-ans="${correctIdx}" ${answered ? "disabled" : ""}>
                <span class="opt-letter">${LETTERS[idx]}.</span>
                <span>${escapeHtml(opt)}</span>
              </button>`;
          })
          .join("")}
      </div>
    `;
  }

  function renderB1() {
    const grammarCount = DATA.b1.filter((x) => x.type === "grammar").length;
    const vocabCount = DATA.b1.filter((x) => x.type === "vocab").length;

    const availableCtx = Array.from(
      new Set(
        DATA.b1
          .filter((x) => state.b1Type === "all" || x.type === state.b1Type)
          .map((x) => x.ctx)
      )
    );
    if (state.b1Ctx !== "all" && !availableCtx.includes(state.b1Ctx)) {
      state.b1Ctx = "all";
    }

    const items = state.b1Order
      .map((idx) => DATA.b1[idx])
      .filter((item) => {
        if (state.b1Type !== "all" && item.type !== state.b1Type) return false;
        if (state.b1Ctx !== "all" && item.ctx !== state.b1Ctx) return false;
        return true;
      });

    const toolbar = `
      <div class="toolbar">
        <div class="toolbar-group">
          <button class="btn ${state.b1Type === "all" ? "active" : ""}" data-b1-type="all">Tất cả (${DATA.b1.length})</button>
          <button class="btn ${state.b1Type === "grammar" ? "active" : ""}" data-b1-type="grammar">Loại 1: Ngữ pháp (${grammarCount})</button>
          <button class="btn ${state.b1Type === "vocab" ? "active" : ""}" data-b1-type="vocab">Loại 2: Từ vựng & Cụm từ (${vocabCount})</button>
          <select class="select-input" id="b1-ctx-select" aria-label="Lọc theo ngữ cảnh">
            <option value="all">Tất cả ngữ cảnh (${items.length})</option>
            ${availableCtx
              .map(
                (c) => `<option value="${escapeHtml(c)}" ${state.b1Ctx === c ? "selected" : ""}>${escapeHtml(c)}</option>`
              )
              .join("")}
          </select>
        </div>
        <div class="toolbar-group">
          <button class="btn primary" id="b1-shuffle">Trộn ngẫu nhiên (Random)</button>
          <button class="btn" id="b1-reset-order">Thứ tự 1→100</button>
          <button class="btn" id="b1-reset-ans">Làm lại</button>
        </div>
      </div>
    `;

    const listHtml = items
      .map((item) => {
        const key = `b1_${item.id}`;
        const typeLabel = item.type === "grammar" ? "Ngữ pháp" : "Từ vựng";
        return `
          <div class="card">
            <div class="q-head">
              <div class="q-title">Câu ${item.id}. ${escapeHtml(item.q)}</div>
              <div class="q-badges">
                <span class="badge ${item.type}">${typeLabel}</span>
                <span class="badge">${escapeHtml(item.ctx)}</span>
              </div>
            </div>
            ${renderMcqOptions(key, item.options, item.ans)}
          </div>
        `;
      })
      .join("");

    contentEl.innerHTML = toolbar + listHtml;
  }

  function renderB2() {
    const items = state.b2Order.map((idx) => DATA.b2[idx]);
    const toolbar = `
      <div class="toolbar">
        <div class="toolbar-group">
          <strong>Bài 2 · Biển báo (40 câu)</strong>
          <span class="badge">Nhìn biển báo và chọn đáp án đúng</span>
        </div>
        <div class="toolbar-group">
          <button class="btn primary" id="b2-shuffle">Trộn ngẫu nhiên</button>
          <button class="btn" id="b2-reset-order">Thứ tự 1→40</button>
          <button class="btn" id="b2-reset-ans">Làm lại</button>
        </div>
      </div>
    `;

    const listHtml = items
      .map((item) => {
        const key = `b2_${item.id}`;
        return `
          <div class="card">
            <div class="q-head">
              <div class="q-title">Biển báo ${item.id}</div>
            </div>
            <div class="sign-layout">
              <div class="sign-box">
                <div class="sign-img-wrap">
                  <img src="${item.img}" alt="Biển báo câu ${item.id}">
                </div>
                <div class="sign-text">${escapeHtml(item.signText)}</div>
              </div>
              <div>
                ${renderMcqOptions(key, item.options, item.ans, true)}
              </div>
            </div>
          </div>
        `;
      })
      .join("");

    contentEl.innerHTML = toolbar + listHtml;
  }

  function renderB3() {
    const toolbar = `
      <div class="toolbar">
        <div class="toolbar-group">
          <strong>Bài 3 · Đọc hiểu (4 đoạn văn · 20 câu)</strong>
          <span class="badge">Bấm chọn đáp án để hiện xanh đáp án đúng</span>
        </div>
        <div class="toolbar-group">
          <button class="btn" id="b3-reset-ans">Làm lại</button>
        </div>
      </div>
    `;

    const blocks = DATA.b3
      .map((p) => {
        const qs = p.questions
          .map((q) => {
            const key = `b3_${p.id}_${q.id}`;
            return `
              <div class="card">
                <div class="q-head">
                  <div class="q-title">Câu ${q.id}. ${escapeHtml(q.q)}</div>
                </div>
                ${renderMcqOptions(key, q.options, q.ans, true)}
              </div>
            `;
          })
          .join("");

        return `
          <div class="reading-split">
            <div class="passage-card reading-pane">
              <h2 class="passage-title">${escapeHtml(p.title)}</h2>
              <img class="passage-img" src="${p.img}" alt="${escapeHtml(p.title)}">
              <p class="passage-hint">Bấm vào ảnh để phóng to khi đọc trên điện thoại.</p>
            </div>
            <div class="questions-pane">${qs}</div>
          </div>
        `;
      })
      .join("");

    contentEl.innerHTML = toolbar + blocks;
  }

  function renderB4() {
    const toolbar = `
      <div class="toolbar">
        <div class="toolbar-group">
          <strong>Bài 4 · Đọc điền từ (4 đoạn văn · 40 câu)</strong>
          <span class="badge">Bấm chọn đáp án để hiện xanh đáp án đúng</span>
        </div>
        <div class="toolbar-group">
          <button class="btn" id="b4-reset-ans">Làm lại</button>
        </div>
      </div>
    `;

    const blocks = DATA.b4
      .map((p) => {
        const qs = p.questions
          .map((q) => {
            const key = `b4_${p.id}_${q.id}`;
            return `
              <div class="card">
                <div class="q-head">
                  <div class="q-title">Chỗ trống (${q.id})</div>
                </div>
                ${renderMcqOptions(key, q.options, q.ans)}
              </div>
            `;
          })
          .join("");

        return `
          <div class="reading-split">
            <div class="passage-card reading-pane">
              <h2 class="passage-title">${escapeHtml(p.title)}</h2>
              <img class="passage-img" src="${p.img}" alt="${escapeHtml(p.title)}">
              <p class="passage-hint">Bấm vào ảnh để phóng to khi đọc trên điện thoại.</p>
            </div>
            <div class="questions-pane">${qs}</div>
          </div>
        `;
      })
      .join("");

    contentEl.innerHTML = toolbar + blocks;
  }

  function renderFeedback(g, canonicalAnswer) {
    if (!g) return "";
    if (g.warn) {
      return `<div class="feedback warn">${escapeHtml(g.warn)}</div>`;
    }
    if (g.ok) {
      return `<div class="feedback ok"><strong>Chính xác!</strong> Đáp án: ${escapeHtml(canonicalAnswer)}</div>`;
    }
    return `<div class="feedback err"><strong>Chưa đúng.</strong> Đáp án đúng: <strong>${escapeHtml(canonicalAnswer)}</strong></div>`;
  }

  function renderB5() {
    const toolbar = `
      <div class="toolbar">
        <div class="toolbar-group">
          <strong>Bài 5 · Viết lại câu (25 câu)</strong>
          <span class="badge">Bắt buộc điền vào ô trống rồi bấm Chấm</span>
        </div>
        <div class="toolbar-group">
          <button class="btn primary" id="b5-check-all">Chấm tất cả đã điền</button>
          <button class="btn" id="b5-reset">Làm lại</button>
        </div>
      </div>
    `;

    const listHtml = DATA.b5
      .map((item) => {
        const key = `b5_${item.id}`;
        const val = state.textInputs[key] || "";
        const g = state.textGraded[key];
        const cls = g && !g.warn ? (g.ok ? "ok" : "err") : "";
        return `
          <div class="card">
            <div class="q-head">
              <div class="q-title">Câu ${item.id}. ${escapeHtml(item.origin)} <span class="badge vocab">(${escapeHtml(item.keyword)})</span></div>
            </div>
            <div class="prompt-line">
              <strong>${escapeHtml(item.prefix)}</strong>
              <span> ____________ ${escapeHtml(item.suffix)}</span>
            </div>
            <div class="input-row">
              <input
                type="text"
                class="text-input ${cls}"
                data-input-key="${key}"
                placeholder="Điền phần còn thiếu vào đây..."
                value="${escapeHtml(val)}"
              >
              <button class="btn primary" data-grade-b5="${item.id}">Chấm</button>
            </div>
            ${renderFeedback(g, `${item.prefix} ${item.answers[0]}${item.suffix}`)}
          </div>
        `;
      })
      .join("");

    contentEl.innerHTML = toolbar + listHtml;
  }

  function renderB6() {
    const f = state.b6Filter;
    const toolbar = `
      <div class="toolbar">
        <div class="toolbar-group">
          <button class="btn ${f === "all" ? "active" : ""}" data-b6-filter="all">Tất cả (80)</button>
          <button class="btn ${f === "t4" ? "active" : ""}" data-b6-filter="t4">TEXT 4 · Audio (20)</button>
          <button class="btn ${f === "mcq" ? "active" : ""}" data-b6-filter="mcq">TEXT 9 & 15 · Trắc nghiệm (20)</button>
          <button class="btn ${f === "fill" ? "active" : ""}" data-b6-filter="fill">TEXT 16 & 17 · Điền từ (20)</button>
          <button class="btn ${f === "tf" ? "active" : ""}" data-b6-filter="tf">TEXT 52–55 · T/F (20)</button>
        </div>
        <div class="toolbar-group">
          <button class="btn primary" id="b6-check-all">Chấm tất cả đã điền</button>
          <button class="btn" id="b6-reset">Làm lại</button>
        </div>
      </div>
    `;

    let html = toolbar;

    if (f === "all" || f === "t4") {
      const tfHtml = DATA.b6.tf
        .map((item) => {
          const key = `b6_tf_${item.id}`;
          const val = state.textInputs[key] || "";
          const g = state.textGraded[key];
          const cls = g && !g.warn ? (g.ok ? "ok" : "err") : "";
          let fb = "";
          if (g) {
            if (g.warn) fb = `<div class="feedback warn">${escapeHtml(g.warn)}</div>`;
            else if (g.ok) fb = `<div class="feedback ok"><strong>Chính xác!</strong> Đáp án: <strong>${item.ans}</strong> — ${escapeHtml(item.note)}</div>`;
            else fb = `<div class="feedback err"><strong>Chưa đúng.</strong> Đáp án đúng: <strong>${item.ans}</strong> — ${escapeHtml(item.note)}</div>`;
          }
          return `
            <div class="card">
              <div class="q-head">
                <div class="q-title">Câu ${item.id}. ${escapeHtml(item.statement)}</div>
              </div>
              <div class="input-row">
                <input type="text" class="text-input tf-input ${cls}" data-input-key="${key}" maxlength="5" placeholder="T / F" value="${escapeHtml(val)}">
                <button class="btn primary" data-grade-key="${key}">Chấm</button>
              </div>
              ${fb}
            </div>
          `;
        })
        .join("");

      const blanksHtml = DATA.b6.blanks
        .map((item) => {
          const key = `b6_bl_${item.id}`;
          const val = state.textInputs[key] || "";
          const g = state.textGraded[key];
          const cls = g && !g.warn ? (g.ok ? "ok" : "err") : "";
          return `
            <div class="card">
              <div class="q-head">
                <div class="q-title">Chỗ trống (${item.id}) <span class="badge">${escapeHtml(item.speaker)}</span></div>
              </div>
              <div class="input-row">
                <input type="text" class="text-input ${cls}" data-input-key="${key}" placeholder="Điền từ cho chỗ trống (${item.id})..." value="${escapeHtml(val)}">
                <button class="btn primary" data-grade-key="${key}">Chấm</button>
              </div>
              ${renderFeedback(g, item.answers[0])}
            </div>
          `;
        })
        .join("");

      html += `
        <div class="audio-box">
          <strong>TEXT 4 · Audio bài nghe (đã lọc nhiễu)</strong>
          <audio controls preload="metadata" src="${DATA.b6.audioSrc}"></audio>
        </div>
        <div class="section-heading"><strong>TEXT 4 · Phần A: True (T) or False (F) — 10 câu</strong></div>
        ${tfHtml}
        <div class="section-heading"><strong>TEXT 4 · Phần B: Điền từ còn thiếu — 10 chỗ trống</strong></div>
        <div class="reading-split">
          <div class="passage-card reading-pane">
            <h2 class="passage-title">Đoạn văn điền từ (Russell & Audrey)</h2>
            <img class="passage-img" src="${DATA.b6.passageImg}" alt="Bài 6 TEXT 4 đoạn văn điền từ">
            <p class="passage-hint">Bấm vào ảnh để phóng to.</p>
          </div>
          <div class="questions-pane">${blanksHtml}</div>
        </div>
      `;
    }

    if (f === "all" || f === "mcq") {
      html += `<div class="section-heading"><strong>TEXT 9 & TEXT 15 · Nghe & Chọn đáp án đúng cho mỗi chỗ trống (20 câu)</strong></div>`;
      html += DATA.b6.mcqTexts
        .map((t) => {
          const qs = t.questions
            .map((q) => {
              const key = `b6_${t.id}_${q.id}`;
              return `
                <div class="card">
                  <div class="q-head"><div class="q-title">Chỗ trống (${q.id})</div></div>
                  ${renderMcqOptions(key, q.options, q.ans)}
                </div>
              `;
            })
            .join("");
          return `
            <div class="reading-split">
              <div class="passage-card reading-pane">
                <h2 class="passage-title">${escapeHtml(t.title)}</h2>
                <img class="passage-img" src="${t.img}" alt="${escapeHtml(t.title)}">
                <p class="passage-hint">Bấm vào ảnh để phóng to.</p>
              </div>
              <div class="questions-pane">${qs}</div>
            </div>
          `;
        })
        .join("");
    }

    if (f === "all" || f === "fill") {
      html += `<div class="section-heading"><strong>TEXT 16 & TEXT 17 · Nghe & Điền từ (20 chỗ trống · bắt buộc điền rồi bấm Chấm)</strong></div>`;
      html += DATA.b6.fillTexts
        .map((t) => {
          const qs = t.blanks
            .map((b) => {
              const key = `b6_${t.id}_${b.id}`;
              const val = state.textInputs[key] || "";
              const g = state.textGraded[key];
              const cls = g && !g.warn ? (g.ok ? "ok" : "err") : "";
              return `
                <div class="card">
                  <div class="q-head">
                    <div class="q-title">Chỗ trống (${b.id}) <span class="badge">${escapeHtml(b.part)}</span></div>
                  </div>
                  <div class="input-row">
                    <input type="text" class="text-input ${cls}" data-input-key="${key}" placeholder="Điền từ cho chỗ trống (${b.id})..." value="${escapeHtml(val)}">
                    <button class="btn primary" data-grade-key="${key}">Chấm</button>
                  </div>
                  ${renderFeedback(g, b.answers[0])}
                </div>
              `;
            })
            .join("");
          return `
            <div class="reading-split">
              <div class="passage-card reading-pane">
                <h2 class="passage-title">${escapeHtml(t.title)}</h2>
                <img class="passage-img" src="${t.img}" alt="${escapeHtml(t.title)}">
                <p class="passage-hint">Bấm vào ảnh để phóng to.</p>
              </div>
              <div class="questions-pane">${qs}</div>
            </div>
          `;
        })
        .join("");
    }

    if (f === "all" || f === "tf") {
      html += `<div class="section-heading"><strong>TEXT 52–55 · True (T) or False (F) — 20 câu</strong></div>`;
      html += DATA.b6.tfGroups
        .map((grp) => {
          const rows = grp.items
            .map((item) => {
              const key = `b6_${grp.id}_${item.id}`;
              const val = state.textInputs[key] || "";
              const g = state.textGraded[key];
              const cls = g && !g.warn ? (g.ok ? "ok" : "err") : "";
              return `
                <div class="card">
                  <div class="q-head">
                    <div class="q-title">Câu ${item.id}. ${escapeHtml(item.statement)}</div>
                  </div>
                  <div class="input-row">
                    <input type="text" class="text-input tf-input ${cls}" data-input-key="${key}" maxlength="5" placeholder="T / F" value="${escapeHtml(val)}">
                    <button class="btn primary" data-grade-key="${key}">Chấm</button>
                  </div>
                  ${renderFeedback(g, item.ans)}
                </div>
              `;
            })
            .join("");
          return `
            <div class="passage-card">
              <h2 class="passage-title">${escapeHtml(grp.title)}</h2>
            </div>
            ${rows}
          `;
        })
        .join("");
    }

    contentEl.innerHTML = html;
  }

  function gradeTextAnswers(key, answers) {
    const raw = (state.textInputs[key] || "").trim();
    if (!raw) {
      state.textGraded[key] = { warn: "Vui lòng điền đáp án trước khi chấm!" };
      return key;
    }
    const normUser = normalizeText(raw);
    const ok = answers.some((a) => normalizeText(a) === normUser);
    state.textGraded[key] = { ok, user: raw };
    return null;
  }

  function gradeTfAnswer(key, expected) {
    const raw = (state.textInputs[key] || "").trim();
    if (!raw) {
      state.textGraded[key] = { warn: "Vui lòng điền T hoặc F trước khi chấm!" };
      return key;
    }
    const norm = raw.toUpperCase();
    const mapped = norm === "TRUE" ? "T" : norm === "FALSE" ? "F" : norm;
    if (mapped !== "T" && mapped !== "F") {
      state.textGraded[key] = { warn: "Chỉ nhập T (True) hoặc F (False) rồi bấm Chấm!" };
      return key;
    }
    state.textGraded[key] = { ok: mapped === expected, user: mapped };
    return null;
  }

  function getActiveB6TextKeys() {
    const f = state.b6Filter;
    const list = [];
    if (f === "all" || f === "t4") {
      DATA.b6.tf.forEach((x) => list.push(`b6_tf_${x.id}`));
      DATA.b6.blanks.forEach((x) => list.push(`b6_bl_${x.id}`));
    }
    if (f === "all" || f === "fill") {
      DATA.b6.fillTexts.forEach((t) => t.blanks.forEach((b) => list.push(`b6_${t.id}_${b.id}`)));
    }
    if (f === "all" || f === "tf") {
      DATA.b6.tfGroups.forEach((g) => g.items.forEach((x) => list.push(`b6_${g.id}_${x.id}`)));
    }
    return list;
  }

  function gradeByKey(key) {
    if (key.startsWith("b5_")) {
      const item = DATA.b5.find((x) => x.id === Number(key.slice(3)));
      return item ? gradeTextAnswers(key, item.answers) : null;
    }
    if (key.startsWith("b6_tf_")) {
      const item = DATA.b6.tf.find((x) => x.id === Number(key.slice(6)));
      return item ? gradeTfAnswer(key, item.ans) : null;
    }
    if (key.startsWith("b6_bl_")) {
      const item = DATA.b6.blanks.find((x) => x.id === Number(key.slice(6)));
      return item ? gradeTextAnswers(key, item.answers) : null;
    }
    for (const t of DATA.b6.fillTexts) {
      const prefix = `b6_${t.id}_`;
      if (key.startsWith(prefix)) {
        const b = t.blanks.find((x) => x.id === Number(key.slice(prefix.length)));
        return b ? gradeTextAnswers(key, b.answers) : null;
      }
    }
    for (const g of DATA.b6.tfGroups) {
      const prefix = `b6_${g.id}_`;
      if (key.startsWith(prefix)) {
        const item = g.items.find((x) => x.id === Number(key.slice(prefix.length)));
        return item ? gradeTfAnswer(key, item.ans) : null;
      }
    }
    return null;
  }

  function focusInput(key) {
    if (!key) return;
    const inp = contentEl.querySelector(`input[data-input-key="${key}"]`);
    if (inp) inp.focus();
  }

  function clearByPrefix(prefix) {
    Object.keys(state.mcqAnswers).forEach((k) => {
      if (k.startsWith(prefix)) delete state.mcqAnswers[k];
    });
    Object.keys(state.textInputs).forEach((k) => {
      if (k.startsWith(prefix)) delete state.textInputs[k];
    });
    Object.keys(state.textGraded).forEach((k) => {
      if (k.startsWith(prefix)) delete state.textGraded[k];
    });
  }

  function render() {
    tabsEl.querySelectorAll(".tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === state.tab);
    });

    if (state.tab === "b1") renderB1();
    else if (state.tab === "b2") renderB2();
    else if (state.tab === "b3") renderB3();
    else if (state.tab === "b4") renderB4();
    else if (state.tab === "b5") renderB5();
    else if (state.tab === "b6") renderB6();

    updateGlobalStats();
  }

  tabsEl.addEventListener("click", (e) => {
    const btn = e.target.closest(".tab");
    if (!btn) return;
    state.tab = btn.dataset.tab;
    render();
    window.scrollTo(0, 0);
  });

  contentEl.addEventListener("input", (e) => {
    const inp = e.target.closest("input[data-input-key]");
    if (!inp) return;
    state.textInputs[inp.dataset.inputKey] = inp.value;
  });

  contentEl.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const inp = e.target.closest("input[data-input-key]");
    if (!inp) return;
    const fk = gradeByKey(inp.dataset.inputKey);
    render();
    focusInput(fk);
  });

  contentEl.addEventListener("change", (e) => {
    if (e.target.id === "b1-ctx-select") {
      state.b1Ctx = e.target.value;
      render();
    }
  });

  contentEl.addEventListener("click", (e) => {
    const t = e.target;

    // Tap image to zoom (helpful on phone screens)
    if (t.matches(".passage-img, .sign-img-wrap img")) {
      const box = document.createElement("div");
      box.className = "img-lightbox";
      box.innerHTML = `<img src="${t.src}" alt="${escapeHtml(t.alt || "")}">`;
      box.addEventListener("click", () => box.remove());
      document.body.appendChild(box);
      return;
    }

    // MCQ click (b1, b2, b3, b4)
    const optBtn = t.closest("button[data-mcq-key]");
    if (optBtn) {
      const key = optBtn.dataset.mcqKey;
      if (!(key in state.mcqAnswers)) {
        state.mcqAnswers[key] = Number(optBtn.dataset.opt);
        render();
      }
      return;
    }

    // B1 filters & controls
    const b1TypeBtn = t.closest("button[data-b1-type]");
    if (b1TypeBtn) {
      state.b1Type = b1TypeBtn.dataset.b1Type;
      render();
      return;
    }
    if (t.id === "b1-shuffle") {
      state.b1Order = shuffleArray(state.b1Order);
      render();
      return;
    }
    if (t.id === "b1-reset-order") {
      state.b1Order = DATA.b1.map((_, i) => i);
      render();
      return;
    }
    if (t.id === "b1-reset-ans") {
      clearByPrefix("b1_");
      render();
      return;
    }

    // B2 controls
    if (t.id === "b2-shuffle") {
      state.b2Order = shuffleArray(state.b2Order);
      render();
      return;
    }
    if (t.id === "b2-reset-order") {
      state.b2Order = DATA.b2.map((_, i) => i);
      render();
      return;
    }
    if (t.id === "b2-reset-ans") {
      clearByPrefix("b2_");
      render();
      return;
    }

    // B3 / B4 reset
    if (t.id === "b3-reset-ans") {
      clearByPrefix("b3_");
      render();
      return;
    }
    if (t.id === "b4-reset-ans") {
      clearByPrefix("b4_");
      render();
      return;
    }

    // B5 grading
    const gB5 = t.closest("button[data-grade-b5]");
    if (gB5) {
      const fk = gradeByKey(`b5_${gB5.dataset.gradeB5}`);
      render();
      focusInput(fk);
      return;
    }
    if (t.id === "b5-check-all") {
      DATA.b5.forEach((item) => gradeByKey(`b5_${item.id}`));
      render();
      return;
    }
    if (t.id === "b5-reset") {
      clearByPrefix("b5_");
      render();
      return;
    }

    // B6 filter & grading
    const b6FilterBtn = t.closest("button[data-b6-filter]");
    if (b6FilterBtn) {
      state.b6Filter = b6FilterBtn.dataset.b6Filter;
      render();
      return;
    }
    const gKeyBtn = t.closest("button[data-grade-key]");
    if (gKeyBtn) {
      const fk = gradeByKey(gKeyBtn.dataset.gradeKey);
      render();
      focusInput(fk);
      return;
    }
    if (t.id === "b6-check-all") {
      getActiveB6TextKeys().forEach((k) => gradeByKey(k));
      render();
      return;
    }
    if (t.id === "b6-reset") {
      clearByPrefix("b6_");
      render();
      return;
    }
  });

  render();
})();
