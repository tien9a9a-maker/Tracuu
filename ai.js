// AI & dữ liệu: gọi Gemini bằng API key riêng, xuất/nhập gói dữ liệu, lớp dữ liệu nạp thêm (overlay)
window.AI = (() => {
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch (e) { return d } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) {} };
  const LVN = { G: "Giỏi", K: "Khá", T: "Trung bình" };
  let D = null, ov = load("gs_overlay", { acts: {}, sugg: {}, links: {}, log: [] }), pending = null, onChange = () => {};
  const cfg = () => load("gs_ai", { key: "", model: "gemini-3.5-flash" });

  // ---------- overlay ----------
  function addAct(code, a) {
    D.bank[code] = { name: a.name_vi || a.name_en, group: "Nạp từ AI", how: a.how_vi || a.how_en, G: a.challenge || "", K: "", T: a.support || "", pro: a.pros || "", con: a.cons || "", src: a.source || "AI", page: "–", time: a.time || "" };
    D.en[code] = { n: a.name_en || a.name_vi, h: a.how_en || a.how_vi, g: a.challenge_en || a.challenge || "Add a follow-up question.", t: a.support_en || a.support || "Give sentence frames." };
  }
  function apply(data, change) {
    D = data; onChange = change || onChange;
    for (const [c, a] of Object.entries(ov.acts)) addAct(c, a);
    D.rows.forEach((r, i) => { r.ai = ov.sugg[i] || []; r.xlinks = ov.links[i] || [] });
    D.xres = ov.links.fam || {};
  }
  const persist = () => { save("gs_overlay", ov); apply(D); onChange() };

  // ---------- Gemini ----------
  async function gemini(prompt, { json = false, search = false } = {}) {
    const c = cfg(); if (!c.key) throw new Error("Chưa nhập API key Gemini (bấm \"AI & dữ liệu\" → Cài đặt).");
    if (!navigator.onLine) throw new Error("Thiết bị đang offline.");
    const body = { contents: [{ role: "user", parts: [{ text: prompt }] }] };
    if (search) body.tools = [{ google_search: {} }];
    else if (json) body.generationConfig = { responseMimeType: "application/json" };
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(c.model || "gemini-3.5-flash")}:generateContent`, {
      method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": c.key }, body: JSON.stringify(body) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j?.error?.message || ("Lỗi " + res.status));
    const t = (j.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("");
    if (!t) throw new Error("Gemini không trả về nội dung (có thể bị chặn hoặc hết lượt).");
    return t;
  }
  async function listModels() {
    const c = cfg(); const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=100", { headers: { "x-goog-api-key": c.key } });
    const j = await res.json(); if (!res.ok) throw new Error(j?.error?.message || res.status);
    return (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes("generateContent")).map(m => m.name.replace("models/", ""));
  }
  function parseJSON(t) {
    let s = String(t).trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
    try { return JSON.parse(s) } catch (e) {}
    const a = s.indexOf("{"), b = s.lastIndexOf("}");
    if (a >= 0 && b > a) return JSON.parse(s.slice(a, b + 1));
    throw new Error("Không tìm thấy JSON hợp lệ trong kết quả.");
  }

  // ---------- mô tả dữ liệu cho AI ----------
  const SCHEMA = `Trả về DUY NHẤT một đối tượng JSON theo mẫu (bỏ trống mảng không dùng):
{
 "activities": [ {"code":"(để trống nếu là hoạt động mới)","name_vi":"","how_vi":"","name_en":"","how_en":"(cách tiến hành bằng tiếng Anh, 1–3 câu)","support":"(hỗ trợ HS yếu, tiếng Anh)","challenge":"(mở rộng HS giỏi, tiếng Anh)","time":"5–8 phút","source":"(sách/website gốc nếu có)","for":[{"id":0,"level":"G|K|T"}]} ],
 "suggestions": [ {"id":0,"level":"G|K|T","activity_code":"(mã có sẵn, vd S07)","note":"(cách áp dụng cho bài này)"} ],
 "keys": [ {"id":0,"answer":"(đáp án đầy đủ, mỗi câu một dòng: 1. … 2. …)"} ],
 "links": [ {"id":0,"title":"","url":"https://…","note":"(vì sao hữu ích)"} ]
}
"id" là mã bài tập trong dữ liệu được cung cấp. Chỉ đưa link thật, bắt đầu bằng https://. Không bịa đáp án: nếu không chắc, bỏ qua mục đó.`;
  const rowBrief = r => ({ id: r.i, grade: r.g, unit: `${r.u} ${r.ut}`, lesson: `${r.l} ${r.ln}`, page: r.tp || r.shs, task: r.tn || null, instruction: r.ins || null, aim: r.aim, type: D.ttypes[r.tt]?.name, suggested: { G: D.bank[r.G]?.name, K: D.bank[r.K]?.name, T: D.bank[r.T]?.name }, key: (Plan.keyOv(r.i) ?? (r.key || []).map(k => k.t).join(" | ")) || null });
  const bankBrief = () => Object.entries(D.bank).map(([c, a]) => `${c}: ${a.name}`).join("\n");

  // ---------- tác vụ theo bài ----------
  const TASKS = {
    tblt: { label: "Soạn chuỗi TBLT chi tiết", json: false, prompt: (r, lv) => `Bạn là giảng viên phương pháp dạy tiếng Anh. Chuyển bài tập sau (Global Success lớp ${r.g}) sang chuỗi dạy TBLT theo Willis (pre-task, task, planning, report, language focus) cho lớp trình độ ${lv}, sĩ số khoảng 40, THPT Việt Nam.\n${JSON.stringify(rowBrief(r))}\nYêu cầu: trả lời bằng tiếng Việt; lời GV nói với HS bằng tiếng Anh trong ngoặc kép, có ICQs; mỗi giai đoạn ghi thời lượng (tổng 25–30 phút), việc GV, việc HS, outcome cụ thể, cách hỗ trợ HS yếu. Không dùng markdown. Tối đa 350 từ.` },
    acts: { label: "Gợi ý hoạt động mới", json: true, prompt: (r, lv) => `Đề xuất 2 hoạt động lớp học MỚI (không trùng danh sách có sẵn) cho bài tập dưới đây, phù hợp lớp trình độ ${lv}, dựa trên phương pháp TBLT/CLT (Harmer, Thornbury, Willis…).\nBài tập: ${JSON.stringify(rowBrief(r))}\nDanh sách hoạt động có sẵn (mã: tên):\n${bankBrief()}\nMỗi hoạt động mới ghi "for":[{"id":${r.i},"level":"${lv === "giỏi" ? "G" : lv === "khá" ? "K" : "T"}"}].\n${SCHEMA}` },
    keys: { label: "Kiểm tra / bổ sung đáp án", json: true, prompt: r => `Đây là một bài tập trong sách Global Success lớp ${r.g}. Dựa vào lệnh bài tập, Aim và đáp án hiện có (đọc từ bản scan nên có thể lỗi chính tả, thiếu câu), hãy sửa lỗi OCR và trình bày lại đáp án cho gọn. Nếu không đủ thông tin để chắc chắn, KHÔNG trả về mục keys.\n${JSON.stringify(rowBrief(r))}\n${SCHEMA}` },
    links: { label: "Tìm tài liệu tham khảo (Google Search)", json: true, search: true, prompt: r => `Tìm 3–5 trang web thật (ưu tiên British Council TeachingEnglish, American English, Cambridge, bài báo giáo dục) có hoạt động hoặc hướng dẫn dạy phù hợp với bài tập sau, nhất là theo TBLT.\n${JSON.stringify(rowBrief(r))}\nChỉ đưa link bạn tìm thấy qua tìm kiếm. ${SCHEMA}` },
  };
  async function runTask(kind, r, lv, out, btns) {
    const T = TASKS[kind]; btns.forEach(b => b.disabled = true); out.hidden = false; out.style.whiteSpace = "pre-wrap"; out.textContent = "Đang hỏi Gemini…";
    try {
      const t = await gemini(T.prompt(r, lv), { json: T.json, search: T.search });
      out.style.whiteSpace = T.json ? "normal" : "pre-wrap";
      if (!T.json) { out.textContent = t; return }
      const pkg = parseJSON(t), pv = validate(pkg);
      out.innerHTML = previewHTML(pv) + (pv.total ? '<div class="row" style="margin-top:8px"><button class="pri ai-apply">Nạp vào app</button><button class="ai-drop">Bỏ qua</button></div>' : "");
      out.querySelector(".ai-apply")?.addEventListener("click", () => { commit(pv, "Gemini – " + T.label); out.innerHTML = '<span class="small">Đã nạp. Mở lại bài để thấy thay đổi.</span>' });
      out.querySelector(".ai-drop")?.addEventListener("click", () => { out.hidden = true });
    } catch (e) { out.textContent = "Không thực hiện được: " + e.message }
    finally { btns.forEach(b => b.disabled = false) }
  }
  function tabHTML(r) {
    const has = !!cfg().key;
    return `<p class="small">${has ? "Dùng Gemini với API key của bạn (cần Internet). Kết quả dạng dữ liệu sẽ được xem trước rồi mới nạp." : "Chưa có API key. Bấm \"AI & dữ liệu\" ở đầu trang để nhập key, hoặc dùng \"Xuất gói cho AI\" để làm với AI bất kỳ."}</p>
      <div class="row"><select class="ai-lv" aria-label="Trình độ lớp"><option value="giỏi">Lớp giỏi</option><option value="khá" selected>Lớp khá</option><option value="trung bình">Lớp trung bình</option></select></div>
      <div class="row" style="margin-top:6px">${Object.entries(TASKS).map(([k, t]) => `<button class="ai-run" data-k="${k}"${has ? "" : " disabled"}>${t.label}</button>`).join("")}</div>
      <div class="ai" hidden></div>`;
  }
  function bindTab(pane, r) {
    const btns = [...pane.querySelectorAll(".ai-run")], out = pane.querySelector(".ai");
    btns.forEach(b => b.onclick = () => runTask(b.dataset.k, r, pane.querySelector(".ai-lv").value, out, btns));
  }

  // ---------- kiểm tra & nạp gói ----------
  const LVL = v => ({ G: "G", K: "K", T: "T", "GIỎI": "G", "KHÁ": "K", "TRUNG BÌNH": "T" })[String(v || "K").trim().toUpperCase()] || "K";
  const rowOf = id => (Number.isInteger(+id) && D.rows[+id]) ? +id : null;
  const https = u => /^https:\/\/[^\s"<>]+$/i.test(String(u || "").trim());
  function validate(p) {
    const v = { acts: [], sugg: [], keys: [], links: [], bad: [], total: 0 };
    if (!p || typeof p !== "object") { v.bad.push("Không phải đối tượng JSON."); return v }
    (p.activities || []).forEach((a, k) => {
      if (!a || !(a.name_vi || a.name_en) || !(a.how_vi || a.how_en)) { v.bad.push(`activities[${k}]: thiếu tên hoặc cách làm`); return }
      const code = a.code && D.bank[a.code] && !String(a.code).startsWith("AI") ? null : (a.code && String(a.code).startsWith("AI") ? a.code : "AI" + Date.now().toString(36) + k);
      if (!code) { v.bad.push(`activities[${k}]: mã ${a.code} đã có sẵn, không ghi đè`); return }
      const fr = (a.for || []).filter(f => rowOf(f.id) != null).map(f => ({ id: +f.id, L: LVL(f.level) }));
      v.acts.push({ code, a: Object.fromEntries(Object.entries(a).filter(([k2]) => k2 !== "for").map(([k2, x]) => [k2, String(x ?? "").slice(0, 1200)])), fr });
    });
    (p.suggestions || []).forEach((s, k) => { const id = rowOf(s?.id); if (id == null || !D.bank[s.activity_code]) { v.bad.push(`suggestions[${k}]: id hoặc mã hoạt động không hợp lệ`); return } v.sugg.push({ id, L: LVL(s.level), c: s.activity_code, note: String(s.note || "").slice(0, 600) }) });
    (p.keys || []).forEach((s, k) => { const id = rowOf(s?.id); if (id == null || !String(s.answer || "").trim()) { v.bad.push(`keys[${k}]: id hoặc đáp án trống`); return } v.keys.push({ id, t: String(s.answer).slice(0, 3000) }) });
    (p.links || []).forEach((s, k) => { const id = rowOf(s?.id); if (!https(s?.url) || !s.title) { v.bad.push(`links[${k}]: link phải bắt đầu bằng https:// và có tiêu đề`); return } v.links.push({ id, fam: s.skill || null, t: String(s.title).slice(0, 200), u: String(s.url).trim(), n: String(s.note || "").slice(0, 300) }) });
    v.total = v.acts.length + v.sugg.length + v.keys.length + v.links.length; return v;
  }
  const rowName = id => { const r = D.rows[id]; return r ? `Lớp ${r.g} · U${r.u} · L${r.l} ${r.ln}${r.tn ? " bài " + r.tn : ""}` : "?" };
  function previewHTML(v) {
    const li = a => a.map(x => `<li>${x}</li>`).join("");
    return `<div class="small"><b>Xem trước:</b> ${v.acts.length} hoạt động mới · ${v.sugg.length} gợi ý · ${v.keys.length} đáp án · ${v.links.length} link${v.bad.length ? ` · <span class="warn">${v.bad.length} mục bị bỏ qua</span>` : ""}</div>
      <ul class="small">${li(v.acts.map(x => `<b>${esc(x.a.name_vi || x.a.name_en)}</b>: ${esc(x.a.how_vi || x.a.how_en)}${x.fr.length ? " → " + x.fr.map(f => esc(rowName(f.id)) + " (" + LVN[f.L] + ")").join(", ") : ""}`))}
      ${li(v.sugg.map(x => `Gợi ý ${esc(D.bank[x.c].name)} cho ${esc(rowName(x.id))} (${LVN[x.L]})${x.note ? ": " + esc(x.note) : ""}`))}
      ${li(v.keys.map(x => `Đáp án ${esc(rowName(x.id))}: ${esc(x.t.slice(0, 160))}`))}
      ${li(v.links.map(x => `Link: ${esc(x.t)} – ${esc(x.u)}`))}${li(v.bad.map(b => `<span class="warn">${esc(b)}</span>`))}</ul>`;
  }
  function commit(v, src) {
    v.acts.forEach(x => { ov.acts[x.code] = x.a; x.fr.forEach(f => (ov.sugg[f.id] = ov.sugg[f.id] || []).push({ L: f.L, c: x.code, note: "" })) });
    v.sugg.forEach(x => (ov.sugg[x.id] = ov.sugg[x.id] || []).push({ L: x.L, c: x.c, note: x.note }));
    v.keys.forEach(x => Plan.setKeyOv(x.id, x.t));
    v.links.forEach(x => { const t = [x.t, x.u, x.n]; if (x.id != null) (ov.links[x.id] = ov.links[x.id] || []).push(t); else { ov.links.fam = ov.links.fam || {}; (ov.links.fam[x.fam || "general"] = ov.links.fam[x.fam || "general"] || []).push(t) } });
    ov.log.unshift({ at: new Date().toLocaleString("vi-VN"), src, n: v.total }); ov.log = ov.log.slice(0, 50);
    persist();
  }

  // ---------- hộp thoại "AI & dữ liệu" ----------
  function dialog() {
    const d = document.createElement("div"); d.id = "aip"; d.className = "ovl"; d.hidden = true; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true");
    d.innerHTML = `<div class="sheet"><div class="row" style="justify-content:space-between"><h2>AI &amp; dữ liệu</h2><button id="aiclose">Đóng</button></div>
     <div class="tabs" role="tablist"><button role="tab" data-t="0" aria-selected="true">Cài đặt Gemini</button><button role="tab" data-t="1" aria-selected="false">Xuất gói cho AI</button><button role="tab" data-t="2" aria-selected="false">Nhập kết quả</button><button role="tab" data-t="3" aria-selected="false">Dữ liệu đã nạp</button></div>
     <div class="aipane">
      <p class="small">Lấy API key miễn phí tại aistudio.google.com → Get API key. Key chỉ lưu trên thiết bị này và chỉ gửi tới máy chủ Gemini của Google. Không chia sẻ key cho người khác.</p>
      <label for="ai_key">Gemini API key</label><input id="ai_key" type="password" autocomplete="off" style="width:100%">
      <label for="ai_model">Model</label><div class="row"><input id="ai_model" list="ai_models" style="flex:1"><datalist id="ai_models"></datalist><button id="ai_list">Tải danh sách model</button></div>
      <div class="row" style="margin-top:8px"><button class="pri" id="ai_save">Lưu</button><button id="ai_test">Thử kết nối</button><button id="ai_del">Xóa key</button></div><div class="msg" id="ai_msg" role="status"></div></div>
     <div class="aipane" hidden>
      <p class="small">Tạo một đoạn văn bản gồm dữ liệu bài tập + yêu cầu + mẫu JSON. Dán vào Gemini, ChatGPT hoặc Claude; sau đó dán kết quả vào thẻ "Nhập kết quả".</p>
      <div class="row"><select id="ex_scope"><option value="lesson">Lesson đang lọc</option><option value="unit">Unit đang lọc</option><option value="shown">Các mục đang hiện trong danh sách</option></select>
      <select id="ex_goal"><option value="all">Cải tiến tổng hợp</option><option value="keys">Sửa/bổ sung đáp án</option><option value="acts">Hoạt động mới + gợi ý</option><option value="links">Link tài liệu tham khảo</option></select></div>
      <div class="row" style="margin-top:8px"><button class="pri" id="ex_make">Tạo gói</button><button id="ex_copy">Sao chép</button><button id="ex_save">Lưu file .txt</button></div>
      <div class="msg" id="ex_msg"></div><textarea id="ex_out" rows="8" style="width:100%" readonly></textarea></div>
     <div class="aipane" hidden>
      <p class="small">Dán JSON do AI trả về (hoặc chọn file .json), bấm Kiểm tra để xem trước, rồi Nạp.</p>
      <textarea id="im_in" rows="8" style="width:100%" placeholder='{"activities":[], "suggestions":[], "keys":[], "links":[]}'></textarea>
      <div class="row"><input type="file" id="im_file" accept=".json,.txt"><button class="pri" id="im_check">Kiểm tra</button><button id="im_apply" disabled>Nạp vào app</button></div>
      <div id="im_prev"></div></div>
     <div class="aipane" hidden><div id="ov_sum"></div>
      <div class="row" style="margin-top:8px"><button id="bk_save">Sao lưu toàn bộ dữ liệu cá nhân (.json)</button><label class="small">Khôi phục: <input type="file" id="bk_file" accept=".json"></label><button id="ov_clear">Xóa dữ liệu AI đã nạp</button></div><div class="msg" id="bk_msg"></div></div>
    </div>`;
    document.body.append(d);
    const panes = d.querySelectorAll(".aipane"), tabs = d.querySelectorAll("[role=tab]");
    tabs.forEach(t => t.onclick = () => { tabs.forEach(x => x.setAttribute("aria-selected", String(x === t))); panes.forEach((p, i) => p.hidden = String(i) !== t.dataset.t); if (t.dataset.t === "3") summary() });
    $("#aiclose").onclick = () => d.hidden = true; d.addEventListener("click", e => { if (e.target === d) d.hidden = true });
    const c = cfg(); $("#ai_key").value = c.key; $("#ai_model").value = c.model;
    $("#ai_save").onclick = () => { save("gs_ai", { key: $("#ai_key").value.trim(), model: $("#ai_model").value.trim() || "gemini-3.5-flash" }); $("#ai_msg").textContent = "Đã lưu."; onChange() };
    $("#ai_del").onclick = () => { save("gs_ai", { key: "", model: $("#ai_model").value.trim() }); $("#ai_key").value = ""; $("#ai_msg").textContent = "Đã xóa key."; onChange() };
    $("#ai_test").onclick = async () => { $("#ai_save").click(); $("#ai_msg").textContent = "Đang thử…"; try { const t = await gemini("Trả lời đúng một từ: OK"); $("#ai_msg").textContent = "Kết nối được. Gemini trả lời: " + t.trim().slice(0, 40) } catch (e) { $("#ai_msg").textContent = "Lỗi: " + e.message } };
    $("#ai_list").onclick = async () => { $("#ai_save").click(); try { const m = await listModels(); $("#ai_models").innerHTML = m.map(x => `<option value="${esc(x)}">`).join(""); $("#ai_msg").textContent = m.length + " model dùng được. Bấm vào ô Model để chọn." } catch (e) { $("#ai_msg").textContent = "Lỗi: " + e.message } };
    // xuất
    $("#ex_make").onclick = () => {
      const sc = $("#ex_scope").value, g = $("#fg").value, u = $("#fu").value, l = $("#fl").value;
      let rows = sc === "shown" ? window.GSUI.shownRows() : D.rows.filter(r => (!g || r.g === g) && (!u || String(r.u) === u) && (sc === "unit" || !l || String(r.l) === l));
      if (sc !== "shown" && (!g || !u)) { $("#ex_msg").textContent = "Hãy chọn Lớp và Unit (và Lesson) ở bộ lọc trước."; return }
      if (rows.length > 80) { rows = rows.slice(0, 80); $("#ex_msg").textContent = "Gói chỉ lấy 80 mục đầu để AI xử lý tốt." } else $("#ex_msg").textContent = rows.length + " mục.";
      const goal = { all: "Cải tiến tổng hợp: sửa đáp án lỗi OCR, đề xuất hoạt động mới phù hợp hơn, thêm link tài liệu.", keys: "Chỉ sửa/bổ sung đáp án (mục keys). Không bịa nếu không chắc.", acts: "Đề xuất hoạt động mới (activities) và gợi ý dùng hoạt động có sẵn (suggestions) cho từng bài, theo 3 mức G (giỏi), K (khá), T (trung bình).", links: "Tìm link tài liệu tham khảo thật (links) cho các bài." }[$("#ex_goal").value];
      $("#ex_out").value = `Bạn là chuyên gia phương pháp dạy tiếng Anh THPT (TBLT, CLT). Dữ liệu dưới đây là các bài tập trong sách Global Success kèm gợi ý hiện có.\nNhiệm vụ: ${goal}\n\n${SCHEMA}\n\nDANH SÁCH HOẠT ĐỘNG CÓ SẴN (mã: tên):\n${bankBrief()}\n\nDỮ LIỆU BÀI TẬP (JSON):\n${JSON.stringify(rows.map(rowBrief))}`;
    };
    $("#ex_copy").onclick = async () => { const t = $("#ex_out"); if (!t.value) $("#ex_make").click(); try { await navigator.clipboard.writeText(t.value); $("#ex_msg").textContent = "Đã sao chép." } catch (e) { t.focus(); t.select(); $("#ex_msg").textContent = "Hãy nhấn Ctrl+C (hoặc giữ để sao chép) đoạn đã chọn." } };
    $("#ex_save").onclick = () => { if (!$("#ex_out").value) $("#ex_make").click(); dl("goi_du_lieu_cho_AI.txt", $("#ex_out").value, "text/plain") };
    // nhập
    $("#im_file").onchange = e => { const f = e.target.files?.[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { $("#im_in").value = rd.result; $("#im_check").click() }; rd.readAsText(f) };
    $("#im_check").onclick = () => { try { pending = validate(parseJSON($("#im_in").value)); $("#im_prev").innerHTML = previewHTML(pending); $("#im_apply").disabled = !pending.total } catch (e) { pending = null; $("#im_apply").disabled = true; $("#im_prev").innerHTML = `<p class="warn">${esc(e.message)}</p>` } };
    $("#im_apply").onclick = () => { if (!pending) return; commit(pending, "Nhập thủ công"); $("#im_prev").innerHTML = `<p class="small">Đã nạp ${pending.total} mục.</p>`; pending = null; $("#im_apply").disabled = true; $("#im_in").value = "" };
    // sao lưu
    $("#bk_save").onclick = () => { const o = {}; ["gs_overlay", "gs_keys", "gs_mine", "gs_cart", "gs_info"].forEach(k => o[k] = load(k, null)); dl("sao_luu_tra_cuu_TBLT.json", JSON.stringify({ app: "tracuu-tblt", v: 1, data: o }, null, 1), "application/json") };
    $("#bk_file").onchange = e => { const f = e.target.files?.[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { try { const j = JSON.parse(rd.result); if (j.app !== "tracuu-tblt") throw new Error("không phải file sao lưu của app"); Object.entries(j.data || {}).forEach(([k, v]) => { if (/^gs_/.test(k) && v != null) save(k, v) }); $("#bk_msg").textContent = "Đã khôi phục. Trang sẽ tải lại."; setTimeout(() => location.reload(), 800) } catch (er) { $("#bk_msg").textContent = "Lỗi: " + er.message } }; rd.readAsText(f) };
    $("#ov_clear").onclick = () => { if ($("#ov_clear").dataset.sure !== "1") { $("#ov_clear").dataset.sure = "1"; $("#ov_clear").textContent = "Bấm lần nữa để xóa"; return } ov = { acts: {}, sugg: {}, links: {}, log: [] }; save("gs_overlay", ov); location.reload() };
  }
  function summary() {
    const ns = Object.values(ov.sugg).reduce((a, b) => a + b.length, 0), nl = Object.entries(ov.links).filter(([k]) => k !== "fam").reduce((a, [, b]) => a + b.length, 0);
    $("#ov_sum").innerHTML = `<p class="small">${Object.keys(ov.acts).length} hoạt động từ AI · ${ns} gợi ý · ${nl} link · ${Object.keys(load("gs_keys", {})).length} đáp án đã sửa · ${load("gs_mine", []).length} hoạt động của tôi</p>
      <ul class="small">${ov.log.map(l => `<li>${esc(l.at)} – ${esc(l.src)}: ${l.n} mục</li>`).join("") || "<li>Chưa nạp lần nào.</li>"}</ul>`;
  }
  function dl(name, text, type) { const u = URL.createObjectURL(new Blob([text], { type })), a = document.createElement("a"); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 3000) }
  function open() { $("#aip").hidden = false; $("#ai_key").focus() }
  return { apply, dialog, open, tabHTML, bindTab, hasKey: () => !!cfg().key, _validate: validate, _commit: commit, _parse: parseJSON };
})();
