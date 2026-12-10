// Giỏ hoạt động + soạn giáo án mẫu + xuất .docx (tự đóng gói zip, không dùng thư viện ngoài)
window.Plan = (() => {
  let D = null, cart = [], single = null, dl = null, keyO = {}, mineL = [];
  const $ = s => document.querySelector(s);
  const LVN = { G: "strong", K: "average-to-good", T: "mixed / weaker" };
  const FIELDS = ["sch", "grp", "tea", "cls", "date", "per", "tpl"];
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch (e) { return d } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) {} };

  function init(data) {
    D = data; keyO = load("gs_keys", {}); mineL = load("gs_mine", []); mineL.forEach(addMine);
    cart = load("gs_cart", []).filter(x => D.rows[x.i] && D.en[x.c]);
    mineDialog();
    const info = load("gs_info", {});
    FIELDS.forEach(f => { const el = $("#i_" + f); if (el && info[f]) el.value = info[f]; el && el.addEventListener("change", () => { const o = {}; FIELDS.forEach(g => o[g] = $("#i_" + g).value); save("gs_info", o) }) });
    $("#cart").onclick = () => { single = null; open() };
    $("#pclose").onclick = close; $("#panel").addEventListener("click", e => { if (e.target.id === "panel") close() });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("#panel").hidden) close() });
    $("#pback").onclick = () => { single = null; open() };
    $("#pclear").onclick = () => { if (single) return; cart = []; persist(); open(); syncButtons() };
    $("#pprev").onclick = () => { const v = $("#prev"); v.hidden = false; v.innerHTML = toHTML(build()) };
    $("#pdl").onclick = download;
    $("#i_tpl").addEventListener("change", () => { if (!$("#prev").hidden) $("#prev").innerHTML = toHTML(build()) });
    if (window.claude?.use) claude.use("downloads").then(x => { dl = x; if (!x) $("#pdl").title = "Trình xem này không hỗ trợ tải file" });
    badge();
  }
  const persist = () => { save("gs_cart", cart); badge() };
  function reload(data) { D = data; mineL.forEach(addMine); cart = cart.filter(x => D.rows[x.i] && D.en[x.c]); persist() }
  // ---- đáp án đã sửa & hoạt động của tôi ----
  const keyOv = i => keyO[i] ?? null;
  function setKeyOv(i, t) { if (t == null) delete keyO[i]; else keyO[i] = t; save("gs_keys", keyO) }
  function addMine(a) { D.en[a.code] = { n: a.n, h: a.h, g: a.g, t: a.t }; D.bank[a.code] = { name: a.n, group: "Hoạt động của tôi", how: a.h, G: a.g, K: "", T: a.t, pro: "", con: "", src: "Tự soạn", page: "–", time: a.time || "" } }
  const mine = () => mineL.map(a => ({ code: a.code, n: a.n }));
  function mineDialog() {
    const d = document.createElement("div"); d.id = "minep"; d.hidden = true; d.className = "ovl"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true");
    d.innerHTML = `<div class="sheet"><div class="row" style="justify-content:space-between"><h2>Hoạt động của tôi</h2><button id="mclose">Đóng</button></div>
      <p class="small">Lưu trên trình duyệt này. Nội dung nên viết bằng tiếng Anh vì sẽ được đưa thẳng vào giáo án.</p>
      <div id="mlist"></div>
      <label for="m_n">Tên hoạt động</label><input id="m_n" style="width:100%" placeholder="Heritage fund challenge">
      <label for="m_h">Cách tiến hành</label><textarea id="m_h" rows="3" style="width:100%" placeholder="Groups choose one heritage form and plan how to spend a fixed budget…"></textarea>
      <label for="m_t">Hỗ trợ HS yếu</label><input id="m_t" style="width:100%">
      <label for="m_g">Mở rộng cho HS giỏi</label><input id="m_g" style="width:100%">
      <label for="m_m">Thời gian (phút)</label><input id="m_m" type="number" min="1" max="45" value="8" style="width:90px">
      <div class="row" style="margin-top:10px"><button class="pri" id="madd">Lưu hoạt động</button></div><div class="msg" id="mmsg" role="status"></div></div>`;
    document.body.append(d);
    $("#mclose").onclick = () => { d.hidden = true }; d.addEventListener("click", e => { if (e.target === d) d.hidden = true });
    $("#madd").onclick = () => {
      const n = $("#m_n").value.trim(), h = $("#m_h").value.trim();
      if (!n || !h) { $("#mmsg").textContent = "Cần nhập tên và cách tiến hành."; return }
      const a = { code: "MY" + Date.now().toString(36), n, h, t: $("#m_t").value.trim() || "Give sentence frames and a model.", g: $("#m_g").value.trim() || "Add a follow-up question or an extra constraint.", m: +$("#m_m").value || 8 };
      mineL.push(a); addMine(a); save("gs_mine", mineL); ["#m_n", "#m_h", "#m_t", "#m_g"].forEach(x => $(x).value = ""); $("#mmsg").textContent = "Đã lưu. Mở lại một bài để chọn hoạt động này."; listMine(); document.dispatchEvent(new Event("gs-mine"));
    };
  }
  function listMine() {
    $("#mlist").innerHTML = mineL.length ? mineL.map((a, k) => `<div class="item"><div><b>${esc(a.n)}</b><br><span class="small">${esc(a.h)}</span></div><span></span><button data-mdel="${k}">Xóa</button></div>`).join("") : '<p class="small">Chưa có hoạt động nào.</p>';
    $("#mlist").querySelectorAll("[data-mdel]").forEach(b => b.onclick = () => { const a = mineL.splice(+b.dataset.mdel, 1)[0]; save("gs_mine", mineL); cart = cart.filter(x => x.c !== a.code); persist(); listMine(); document.dispatchEvent(new Event("gs-mine")) });
  }
  function openMine() { listMine(); $("#minep").hidden = false; $("#m_n").focus() }
  function badge() { const b = $("#cart"); b.hidden = !cart.length; b.textContent = `Giáo án: ${cart.length} hoạt động · Xem và tải` }
  const has = (i, c) => cart.some(x => x.i === i && x.c === c);
  function toggle(i, c, L) {
    const k = cart.findIndex(x => x.i === i && x.c === c);
    if (k >= 0) cart.splice(k, 1); else { cart = cart.filter(x => x.i !== i); cart.push({ i, c, L, m: 0 }) }
    persist(); return k < 0;
  }
  function syncButtons() { document.querySelectorAll("button.pick[data-i]").forEach(x => { const o = has(+x.dataset.i, x.dataset.c); x.classList.toggle("on", o); x.textContent = o ? "✓ Đã chọn" : (x.closest(".small") ? "＋ chọn" : "＋ Chọn hoạt động này") }) }
  function single1(i, c, L) { single = [{ i, c, L, m: 0 }]; open() }
  const list = () => (single || cart).slice().sort((a, b) => a.i - b.i);
  function open(keep) {
    const L = list(), p = $("#panel");
    $("#pmode").textContent = single ? "Giáo án cho riêng một bài tập (không thêm vào giỏ)." : "Các hoạt động trong giỏ được xếp theo thứ tự trong sách; mỗi lesson thành một giáo án riêng trong cùng file.";
    $("#pback").hidden = !single || !cart.length; $("#pclear").hidden = !!single;
    $("#i_auto").checked = !single && L.length > 1 ? $("#i_auto").checked : false;
    $("#items").innerHTML = L.length ? L.map((x, k) => { const r = D.rows[x.i]; return `<div class="item"><div><b>Lớp ${r.g} · U${r.u} · L${r.l} ${esc(r.ln)}</b> – ${esc(r.ins || r.aim)}<br><span class="small">${esc(D.en[x.c].n)}${x.ov ? " · <b>đã sửa</b>" : ""}</span></div><label>phút <input type="number" min="1" max="45" data-k="${k}" value="${x.m || mins(x)}"></label><span class="row"><button data-ed="${k}">Sửa</button>${single ? "" : `<button data-rm="${k}">Bỏ</button>`}</span></div><div class="editor" data-box="${k}" hidden></div>` }).join("") : '<p class="small">Giỏ đang trống. Mở một bài, ở thẻ "Gợi ý 3 mức" bấm "＋ Chọn hoạt động này".</p>';
    $("#items").querySelectorAll("button[data-ed]").forEach(el => el.onclick = () => editItem(+el.dataset.ed));
    $("#items").querySelectorAll("input[data-k]").forEach(el => el.onchange = () => { const x = list()[+el.dataset.k]; const t = (single || cart).find(y => y.i === x.i && y.c === x.c); t.m = Math.max(1, Math.min(45, +el.value || 1)); if (!single) persist() });
    $("#items").querySelectorAll("button[data-rm]").forEach(el => el.onclick = () => { const x = list()[+el.dataset.rm]; cart = cart.filter(y => !(y.i === x.i && y.c === x.c)); persist(); open(); syncButtons() });
    $("#prev").hidden = true; $("#pmsg").textContent = "";
    p.hidden = false; if (!keep) $("#pclose").focus();
  }
  function target(x) { return (single || cart).find(y => y.i === x.i && y.c === x.c) }
  function editItem(k) {
    const x = list()[k], box = $(`#items [data-box="${k}"]`);
    if (!box.hidden) { box.hidden = true; return }
    const base = taskStep(x, x.m || mins(x), true), cur = Object.assign({}, base, x.ov || {});
    const F = [["aims", "Stage aim(s) – mỗi dòng một ý"], ["content", "Content – dòng đầu in đậm"], ["keys", "Đáp án – cách nhau bởi một dòng trống"], ["acts", "Activities – mỗi dòng một bước (T: …, Ss: …, ICQ – T: …)"]];
    box.innerHTML = F.map(([f, lab]) => `<label>${lab}<textarea data-f="${f}" rows="${f === "acts" ? 12 : 4}" style="width:100%">${esc((cur[f] || []).join(f === "keys" ? "\n\n" : "\n"))}</textarea></label>`).join("") +
      `<div class="row" style="margin:6px 0 10px"><button class="pri" data-sv>Lưu thay đổi</button><button data-rs>Khôi phục bản gợi ý</button></div>`;
    box.hidden = false;
    box.querySelector("[data-sv]").onclick = () => {
      const ov = {}; box.querySelectorAll("textarea").forEach(t => { const f = t.dataset.f, v = t.value.replace(/\r/g, ""); ov[f] = f === "keys" ? v.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean) : v.split("\n").map(s => s.trim()).filter(Boolean) });
      target(x).ov = ov; if (!single) persist(); open(1); $("#pmsg").textContent = "Đã lưu thay đổi cho hoạt động này.";
    };
    box.querySelector("[data-rs]").onclick = () => { delete target(x).ov; if (!single) persist(); open(1) };
  }
  function close() { $("#panel").hidden = true; $("#cart").focus() }
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const mins = x => (mineL.find(a => a.code === x.c)?.m) || (D.plan.tt[D.rows[x.i].tt] || D.plan.tt.DISC).mins;
  const fill = (s, v) => String(s).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? "");
  const aimText = a => { let t = String(a).replace(/^To (help|enable|get|let|allow) (Ss|students) (to )?/i, "").replace(/^To /i, "").trim(); return t.charAt(0).toLowerCase() + t.slice(1).replace(/\.$/, "") };
  const info = () => { const o = {}; FIELDS.forEach(f => o[f] = ($("#i_" + f).value || "").trim()); o.auto = $("#i_auto").checked; o.app = $("#i_app").checked; return o };

  // ---------- build an abstract plan: [{lesson, items}] ----------
  function build() {
    const I = info(), L = list(), groups = [];
    for (const x of L) { const r = D.rows[x.i], key = `${r.g}-${r.u}-${r.l}`; let g = groups.find(z => z.key === key); if (!g) groups.push(g = { key, r, items: [] }); g.items.push(x) }
    return { I, plans: groups.map(g => lessonPlan(g, I)) };
  }
  function lessonPlan(g, I) {
    const r0 = g.r, topic = r0.ut, steps = [];
    let pool = 45 - (I.auto ? 8 : 0);
    const auto = I.auto && !g.items.some(x => D.rows[x.i].obj === "WU");
    const ms = g.items.map(x => x.m || mins(x)); const sum = ms.reduce((a, b) => a + b, 0);
    const scale = (I.auto && !g.items.some(x => x.m) && sum > (auto ? pool : 45 - 3)) ? ((auto ? pool : 45 - 3) / sum) : 1;
    if (auto) steps.push(gameStep("warm", "WARM-UP", 5, [`To activate Ss' background knowledge of the topic "${topic}"`, "To lead in to the lesson"], topic, 1));
    g.items.forEach((x, k) => steps.push(taskStep(x, Math.max(2, Math.round(ms[k] * scale)))));
    if (I.auto) steps.push(gameStep("cons", "CONSOLIDATION", 3, ["To review the main points of the lesson", "To assign homework"], topic, 4));
    const know = [...new Set(g.items.map(x => aimText(D.rows[x.i].aim)))];
    const langObj = new Set(["VOC", "PRO", "GRF", "GRP", "VPR", "EVE"]);
    const lang = [...new Set(g.items.filter(x => langObj.has(D.rows[x.i].obj)).map(x => aimText(D.rows[x.i].aim)))];
    const probs = []; g.items.forEach(x => (D.plan.tt[D.rows[x.i].tt] || D.plan.tt.DISC).prob.forEach(p => { if (!probs.some(q => q[0] === p[0])) probs.push(p) }));
    probs.push(["Some Ss finish much earlier than others.", "Give early finishers the challenge task written in the plan; let them help weaker partners."]);
    const res = [`Grade ${r0.g} textbook – Global Success, Unit ${r0.u}: ${topic}, ${r0.ln} (pp. ${r0.shs})`, `Teacher's Book (pp. ${r0.sgv}); audio tracks; projector/TV, speakers, board and markers`];
    const extra = [...new Set(g.items.map(x => D.en[x.c].n))]; res.push("Materials for: " + extra.join("; "));
    return { app: I.app, r0, topic, steps, know, lang, comp: D.plan.comp[r0.ln] || [], qual: D.plan.qual.map(q => fill(q, { t: topic })), probs, res };
  }
  function gameStep(kind, stage, m, aims, topic, a5) {
    const gm = D.plan.games[kind][Math.floor(Math.random() * 1e3) % D.plan.games[kind].length];
    const g = fill(gm, { t: topic });
    const lines = kind === "warm"
      ? [`T introduces the game: ${g}`, 'ICQs – T: "What do you do when the time is up?" Ss: "Stop and sit down."', 'T: "Ready? Start!"', "T praises the winners and leads in: \"Today we are going to learn about " + topic + ".\""]
      : [`T asks: "What have we learnt today?" Ss answer.`, `T runs a quick review game: ${g}`, "T summarises the lesson and assigns homework: review the new words and prepare for the next lesson."];
    const five = kind === "warm" ? [lines.slice(0, 2), [lines[2], "Ss play the game; T keeps time and the score."], [lines[3]]] : [[lines[0]], [lines[1]], [lines[2]]];
    return { stage, m, aims, content: [kind === "warm" ? "Game: " + g.split(":")[0] : "Lesson review and homework"], acts: lines, a5, five, name: kind === "warm" ? g.split(":")[0] : "Review and homework" };
  }
  function taskStep(x, m, raw) {
    const r = D.rows[x.i], T = D.plan.tt[r.tt] || D.plan.tt.DISC, A = D.en[x.c];
    const v = { p: r.tp || r.shs, n: r.tn || r.an || "", ins: r.ins || "", m };
    const where = r.tp ? `Task ${r.tn || ""} (p. ${r.tp})` : `Activity ${r.an || ""} (Teacher's Book p. ${r.sp || r.sgv})`;
    const content = [where + (r.ins ? ": " + r.ins : ""), "Activity: " + A.n, A.h];
    const ko = keyOv(x.i);
    const keys = ko != null ? (ko.trim() ? ["Answer key:\n" + ko.trim()] : []) : (r.key || []).map(k => (k.k === "key" ? "Answer key" : "Suggested answer") + ` (TB p. ${k.p})${k.c ? " [check]" : ""}:\n` + k.t);
    if (!keys.length) keys.push(`Answer key: see Teacher's Book p. ${r.sp || r.sgv}.`);
    const ins = r.ins && !/…$/.test(r.ins) ? r.ins : "";
    const mode = /groups?\b/i.test(r.ins || "") ? "in groups" : /pairs?\b/i.test(r.ins || "") ? "in pairs" : T.mode;
    const modeA = /group/.test(mode) ? "In groups." : /^pairs|in pairs/.test(mode) ? "In pairs." : /individ/.test(mode) ? "Alone first." : "In pairs / groups.";
    const acts = [r.tp ? `T: "Open your books to page ${r.tp}. Look at task ${r.tn || ""}.${ins ? " " + ins : ""}"` : `T introduces the activity (Teacher's Book p. ${r.sp || r.sgv}).`,
      ...T.intro.map(s => fill(s, v)), `T sets up the activity "${A.n}": ${A.h}`];
    acts.push(`ICQ – T: "Do you work alone, in pairs or in groups?"  Ss: "${modeA}"`);
    T.icq.forEach(([q, a]) => acts.push(`ICQ – T: ${fill(q, v)}  Ss: ${fill(a, v)}`));
    acts.push(`T: "You have ${m} minutes. Start!"`, `Ss work ${mode}; T monitors, helps and notes good language and common mistakes.`, T.check,
      `Support (weaker Ss): ${A.t}`, `Challenge (stronger Ss): ${A.g}`);
    if (x.L) acts.push(`(Version chosen for a ${LVN[x.L]} class.)`);
    const st = { stage: D.plan.stage[r.obj] || "PRACTICE", m, aims: [r.aim], content, keys, acts, a5: D.plan.a5512[r.obj] || 3, name: A.n, code: x.c, tt: r.tt, r };
    if (x.ov && !raw) for (const f of ["aims", "content", "keys", "acts"]) if (x.ov[f]) st[f] = x.ov[f];
    return st;
  }

  // ---------- preview (HTML) ----------
  function toHTML(B) {
    const tpl = B.I.tpl || "4col"; return B.plans.map(P => {
      const h = [head(P, B.I, tpl, "html")];
      return h.concat(body(P, tpl)).map(n => n.html).join("")
    }).join('<hr style="margin:24px 0">');
  }
  // node helpers produce both html and docx xml
  const N = { p: (t, o = {}) => ({ html: `<p style="margin:2px 0;${o.c ? "text-align:center;" : ""}${o.ind ? "padding-left:14px;" : ""}">${o.b ? "<b>" : ""}${esc(t).replace(/\n/g, "<br>")}${o.b ? "</b>" : ""}</p>`, xml: X.p(t, o) }),
    tbl: (w, rows, hdr) => ({ html: `<table>${rows.map((row, k) => `<tr>${row.map(c => `<${k === 0 && hdr ? "th" : "td"}>${c.map(x => x.html).join("")}</${k === 0 && hdr ? "th" : "td"}>`).join("")}</tr>`).join("")}</table>`, xml: X.tbl(w, rows, hdr) }) };
  const bl = (arr, o) => arr.map(t => N.p("- " + t, Object.assign({ ind: 1 }, o)));
  function head(P, I, tpl) {
    const r = P.r0, out = [];
    if (tpl === "5512") out.push(N.tbl([4819, 4819], [[[N.p("School: " + (I.sch || "…………")), N.p("Group: " + (I.grp || "…………"))], [N.p("Teacher: " + (I.tea || "…………"))]]], false));
    out.push(N.p("LESSON PLAN", { b: 1, c: 1, sz: 30 }), N.p(`UNIT ${r.u}: ${r.ut.toUpperCase()}`, { b: 1, c: 1, sz: 26 }), N.p(`Lesson ${r.l} – ${r.ln}`, { b: 1, c: 1 }));
    if (tpl !== "5512") out.push(N.p(`School: ${I.sch || "…………"}    Teacher: ${I.tea || "…………"}`));
    out.push(N.p(`Subject: English    Class: ${I.cls || "……"}    Date: ${I.date || "……"}    Period: ${I.per || "……"}    Duration: 45 minutes`));
    return { html: out.map(n => n.html).join(""), xml: out.map(n => n.xml).join("") };
  }
  function body(P, tpl) {
    const o = [];
    o.push(N.p("I. OBJECTIVES", { b: 1, sz: 26 }), N.p("By the end of the lesson, Ss will be able to:"),
      N.p("1. Knowledge", { b: 1 }), ...bl(P.know), N.p("2. Competences", { b: 1 }), ...bl(P.comp), N.p("3. Personal qualities", { b: 1 }), ...bl(P.qual));
    let sec = 2;
    if (tpl !== "5512") { o.push(N.p("II. LANGUAGE FOCUS", { b: 1, sz: 26 }), ...bl(P.lang.length ? P.lang : [`Vocabulary and structures related to the topic "${P.topic}"`])); sec = 3 }
    o.push(N.p(`${["", "I", "II", "III"][sec]}. ${tpl === "5512" ? "TEACHING AIDS AND MATERIALS" : "INSTRUCTIONAL RESOURCES"}`, { b: 1, sz: 26 }), ...bl(P.res));
    const roman = n => ["", "I", "II", "III", "IV", "V", "VI"][n];
    let s = sec + 1;
    o.push(N.p(`${roman(s)}. PROCEDURES`, { b: 1, sz: 26 }));
    if (tpl === "5512") o.push(...procs5512(P)); else o.push(procs4(P));
    o.push(N.p(`${roman(s + 1)}. ANTICIPATED PROBLEMS AND SOLUTIONS`, { b: 1, sz: 26 }),
      N.tbl([4819, 4819], [[[N.p("Anticipated problems", { b: 1 })], [N.p("Solutions", { b: 1 })]], ...P.probs.map(p => [[N.p(p[0])], [N.p(p[1])]])], true));
    if (P.app) o.push(...appendix(P));
    o.push(N.p("Note: answer keys marked [check] were read from a scanned Teacher's Book – please verify them before teaching.", { i: 1, sz: 20 }));
    return o;
  }
  // ---------- phụ lục: handout & rubric ----------
  const blankRows = (n, c) => Array.from({ length: n }, () => Array.from({ length: c }, () => [N.p(" ")]));
  const H = (cols) => [cols.map(c => [N.p(c, { b: 1, c: 1 })])];
  const W = n => Array(n).fill(Math.floor(9638 / n));
  const HANDOUT = {
    S07: (r) => [N.p("INFORMATION-GAP CARDS – Student A", { b: 1 }), N.tbl([4819, 4819], [...H(["Item", "Information"]), [[N.p("1. ……………")], [N.p("(given) ……………")]], [[N.p("2. ……………")], [N.p("Ask your partner: ……………")]], [[N.p("3. ……………")], [N.p("(given) ……………")]], [[N.p("4. ……………")], [N.p("Ask your partner: ……………")]]], true),
      N.p("INFORMATION-GAP CARDS – Student B", { b: 1 }), N.tbl([4819, 4819], [...H(["Item", "Information"]), [[N.p("1. ……………")], [N.p("Ask your partner: ……………")]], [[N.p("2. ……………")], [N.p("(given) ……………")]], [[N.p("3. ……………")], [N.p("Ask your partner: ……………")]], [[N.p("4. ……………")], [N.p("(given) ……………")]]], true)],
    K05: (r) => [N.p(`FIND SOMEONE WHO… (${r.ut})`, { b: 1 }), N.tbl([4000, 2400, 3238], [...H(["Find someone who…", "Name", "Extra detail"]), ...blankRows(6, 3)], true)],
    K06: () => [N.p("KWL CHART", { b: 1 }), N.tbl(W(3), [...H(["K – What I know", "W – What I want to know", "L – What I learnt"]), ...blankRows(5, 3)], true)],
    L05: () => [N.p("NOTE-TAKING GRID", { b: 1 }), N.tbl([2400, 7238], [...H(["Question", "Notes (key words only)"]), ...["Who?", "What?", "Where / When?", "Why?", "How?"].map(q => [[N.p(q)], [N.p(" ")]])], true)],
    W04: () => [N.p("PREPARATION TABLE", { b: 1 }), N.tbl([3200, 6438], [...H(["Question", "Your decision"]), ...["What is the purpose?", "Who is the reader?", "Main ideas (2–3)", "Useful words / structures", "Layout / length"].map(q => [[N.p(q)], [N.p(" ")]])], true)],
    W06: () => [N.p("PEER REVIEW CHECKLIST", { b: 1 }), N.tbl([4000, 1600, 4038], [...H(["Criterion", "Yes / No", "Comment"]), ...["The content answers the task.", "The text has a clear opening, body and closing.", "The vocabulary suits the topic.", "Grammar and spelling are mostly correct."].map(q => [[N.p(q)], [N.p(" ")], [N.p(" ")]])], true)],
    RV2: (r, P) => [N.p("CAN-DO SELF-ASSESSMENT", { b: 1 }), N.tbl([5638, 1333, 1333, 1334], [...H(["I can…", "Very well", "OK", "Not yet"]), ...P.know.map(k => [[N.p(k)], [N.p(" ")], [N.p(" ")], [N.p(" ")]])], true)],
    R13: () => [N.p("ANTICIPATION GUIDE", { b: 1 }), N.tbl([4200, 1500, 1500, 2438], [...H(["Statement", "Before (A/D)", "After (A/D)", "Evidence (line)"]), ...blankRows(5, 4)], true)],
    S08: () => [N.p("RANKING SHEET", { b: 1 }), N.tbl([4200, 1200, 4238], [...H(["Option", "Rank", "Reason"]), ...blankRows(5, 3)], true)],
    S03: () => [N.p("PHRASE CARDS (cut out)", { b: 1 }), N.tbl(W(3), [["I see your point, but…", "In my opinion, …", "That's a good idea because…"], ["What do you think about…?", "I'm not sure about that.", "Let me think…"], ["I agree with you.", "Could you explain that?", "Well, …"]].map(r => r.map(t => [N.p(t, { c: 1 })])), false)],
    C01: () => [N.p("CULTURE COMPARISON CHART", { b: 1 }), N.tbl([2600, 3519, 3519], [...H(["Aspect", "Viet Nam", "Other country"]), ...blankRows(5, 3)], true)],
  };
  HANDOUT.G04 = HANDOUT.S07; HANDOUT.L04 = HANDOUT.S07; HANDOUT.S10 = HANDOUT.S03; HANDOUT.R08 = HANDOUT.K06;
  const RUB = {
    speak: ["SPEAKING RUBRIC", [["Task completion", "Completes the task and reaches a clear outcome (list, decision, plan)."], ["Ideas", "Ideas are relevant, practical and supported with reasons."], ["Fluency and organisation", "Speaks with few long pauses; ideas follow a logical order; uses fillers/linkers."], ["Language use", "Uses the target vocabulary and structures; errors do not block meaning."], ["Pronunciation and delivery", "Speech is clear and loud enough for classmates to understand."]]],
    write: ["WRITING RUBRIC", [["Task achievement", "Covers all parts of the task with the right purpose and reader."], ["Organisation", "Clear opening, body and closing; paragraphs and linkers are used well."], ["Vocabulary", "Uses topic vocabulary accurately and with some variety."], ["Grammar", "Uses the target structures; errors are few and minor."], ["Spelling and punctuation", "Mostly correct; layout follows the genre."]]],
    proj: ["PROJECT PRESENTATION RUBRIC", [["Content", "Information is accurate, relevant and well researched."], ["Product", "The poster/slides/video is clear, attractive and well organised."], ["Delivery", "Presenters speak clearly, keep eye contact and keep to time."], ["Teamwork", "All members take part and share the work."], ["Language use", "Uses unit vocabulary and structures appropriately."]]],
  };
  const RUBT = { DISC: "speak", LOOK: "speak", WRITE: "write", PROJ: "proj" };
  function appendix(P) {
    const out = [], seenH = new Set(), seenR = new Set();
    P.steps.forEach(st => {
      if (st.code && HANDOUT[st.code] && !seenH.has(HANDOUT[st.code])) { seenH.add(HANDOUT[st.code]); out.push(...HANDOUT[st.code](st.r, P), N.p(" ")) }
      const rk = RUBT[st.tt]; if (rk && !seenR.has(rk)) { seenR.add(rk); const [t, rows] = RUB[rk]; out.push(N.p(t, { b: 1 }), N.tbl([2600, 5638, 1400], [...H(["Criterion", "Indicators", "Score"]), ...rows.map(([c, d]) => [[N.p(c, { b: 1 })], [N.p(d)], [N.p("…/2")]])], true)) }
    });
    return out.length ? [N.p("APPENDIX: HANDOUTS AND RUBRICS", { b: 1, sz: 26 }), ...out] : [];
  }
  function procs4(P) {
    const rows = [[[N.p("Stage (Time)", { b: 1, c: 1 })], [N.p("Stage aim(s)", { b: 1, c: 1 })], [N.p("Content", { b: 1, c: 1 })], [N.p("Activities", { b: 1, c: 1 })]]];
    P.steps.forEach(st => rows.push([[N.p(st.stage, { b: 1 }), N.p(`(${st.m} mins)`)], bl(st.aims), [N.p(st.content[0], { b: 1 }), ...st.content.slice(1, 2).map(t => N.p(t)), ...(st.keys || []).map(k => N.p(k, { i: 1 }))], st.acts.map(t => N.p("- " + t))]));
    return N.tbl([1560, 1760, 2600, 3718], rows, true);
  }
  function procs5512(P) {
    const names = { 1: "Activity 1: Warm-up / Opening", 2: "Activity 2: Presentation (new knowledge)", 3: "Activity 3: Practice", 4: "Activity 4: Application" };
    const out = []; let cur = 0, sub = 0;
    P.steps.slice().sort((a, b) => a.a5 - b.a5).forEach(st => {
      if (st.a5 !== cur) { cur = st.a5; sub = 0; out.push(N.p(names[cur], { b: 1 })) }
      sub++;
      out.push(N.p(`${cur}.${sub}. ${st.name} – ${st.stage} (${st.m} mins)`, { b: 1, i: 1 }),
        N.p("a) Objectives:", { b: 1 }), ...bl(st.aims),
        N.p("b) Content:", { b: 1 }), ...st.content.map(t => N.p(t, { ind: 1 })),
        N.p("c) Products:", { b: 1 }), ...(st.keys || ["Ss' answers / oral or written products of the activity."]).map(t => N.p(t, { ind: 1, i: 1 })),
        N.p("d) Organisation:", { b: 1 }));
      const a = st.acts, icqEnd = a.findIndex(t => t.startsWith('T: "You have'));
      let s1 = a.slice(0, icqEnd < 0 ? Math.ceil(a.length / 2) : icqEnd + 1), rest = a.slice(s1.length);
      let s3 = rest.filter((t, k) => k === 1), s2 = rest.filter((t, k) => k !== 1);
      if (st.five) { s1.length = 0; s1.push(...st.five[0]); s2 = st.five[1]; s3 = st.five[2] }
      out.push(N.tbl([4819, 4819], [[[N.p("Teacher's and Ss' activities", { b: 1, c: 1 })], [N.p("Contents / Products", { b: 1, c: 1 })]],
        [[N.p("Step 1 – Task delivery", { b: 1 }), ...s1.map(t => N.p("- " + t)), N.p("Step 2 – Task performance", { b: 1 }), ...s2.map(t => N.p("- " + t)),
          N.p("Step 3 – Report and discussion", { b: 1 }), ...(s3.length ? s3 : ["Ss present their answers/products; others comment."]).map(t => N.p("- " + t)),
          N.p("Step 4 – Conclusion and assessment", { b: 1 }), N.p("- T gives feedback, confirms the answers and praises good work.")],
         [...st.content.slice(0, 2).map(t => N.p(t)), ...(st.keys || []).map(k => N.p(k, { i: 1 }))]]], true));
    });
    return out;
  }

  // ---------- DOCX XML ----------
  const xe = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
  const X = {
    run(t, o) { const rp = `<w:rPr>${o.b ? "<w:b/>" : ""}${o.i ? "<w:i/>" : ""}${o.sz ? `<w:sz w:val="${o.sz}"/><w:szCs w:val="${o.sz}"/>` : ""}</w:rPr>`; return String(t).split("\n").map((l, k) => `<w:r>${rp}${k ? "<w:br/>" : ""}<w:t xml:space="preserve">${xe(l)}</w:t></w:r>`).join("") },
    p(t, o = {}) {
      const pp = `<w:pPr><w:spacing w:before="0" w:after="60" w:line="264" w:lineRule="auto"/>${o.c ? '<w:jc w:val="center"/>' : ""}${o.ind ? '<w:ind w:left="284" w:hanging="200"/>' : ""}</w:pPr>`;
      const m = !o.b && String(t).match(/^(- )?(T|Ss|ICQ – T|T \(Student [AB]\))(:)(.*)$/s);
      if (m) return `<w:p>${pp}${X.run((m[1] || "") + m[2] + ":", { b: 1 })}${X.run(m[4], o)}</w:p>`;
      return `<w:p>${pp}${X.run(t, o)}</w:p>`;
    },
    tbl(w, rows, hdr) {
      const tw = w.reduce((a, b) => a + b, 0), bd = ["top", "left", "bottom", "right", "insideH", "insideV"].map(s => `<w:${s} w:val="single" w:sz="4" w:space="0" w:color="808080"/>`).join("");
      return `<w:tbl><w:tblPr><w:tblW w:w="${tw}" w:type="dxa"/><w:tblBorders>${bd}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${w.map(x => `<w:gridCol w:w="${x}"/>`).join("")}</w:tblGrid>` +
        rows.map((row, k) => `<w:tr>${k === 0 && hdr ? "<w:trPr><w:tblHeader/></w:trPr>" : ""}${row.map((c, j) => `<w:tc><w:tcPr><w:tcW w:w="${w[j]}" w:type="dxa"/>${k === 0 && hdr ? '<w:shd w:val="clear" w:color="auto" w:fill="E2EFD9"/>' : ""}</w:tcPr>${c.length ? c.map(n => n.xml).join("") : "<w:p/>"}</w:tc>`).join("")}</w:tr>`).join("") + "</w:tbl><w:p/>";
    }
  };
  function docx(B) {
    const tpl = B.I.tpl || "4col";
    const parts = B.plans.map((P, k) => (k ? '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' : "") + head(P, B.I, tpl).xml + body(P, tpl).map(n => n.xml).join(""));
    const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${parts.join("")}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="709" w:footer="709" w:gutter="0"/></w:sectPr></w:body></w:document>`;
    const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="en-GB"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="60"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`;
    const files = {
      "[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`,
      "_rels/.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
      "word/_rels/document.xml.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
      "word/document.xml": doc, "word/styles.xml": styles };
    return zip(files);
  }
  // store-only zip
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } return t })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0 };
  function zip(files) {
    const enc = new TextEncoder(), chunks = [], cen = []; let off = 0;
    for (const [name, txt] of Object.entries(files)) {
      const nb = enc.encode(name), db = enc.encode(txt), c = crc32(db);
      const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint16(10, 0, true); h.setUint16(12, 0x21, true); h.setUint32(14, c, true); h.setUint32(18, db.length, true); h.setUint32(22, db.length, true); h.setUint16(26, nb.length, true); h.setUint16(28, 0, true);
      chunks.push(new Uint8Array(h.buffer), nb, db);
      const e = new DataView(new ArrayBuffer(46)); e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); e.setUint16(6, 20, true); e.setUint16(8, 0x0800, true); e.setUint16(10, 0, true); e.setUint16(12, 0, true); e.setUint16(14, 0x21, true); e.setUint32(16, c, true); e.setUint32(20, db.length, true); e.setUint32(24, db.length, true); e.setUint16(28, nb.length, true); e.setUint32(42, off, true);
      cen.push(new Uint8Array(e.buffer), nb); off += 30 + nb.length + db.length;
    }
    const cs = cen.reduce((a, b) => a + b.length, 0), end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, cen.length / 2, true); end.setUint16(10, cen.length / 2, true); end.setUint32(12, cs, true); end.setUint32(16, off, true);
    return new Blob([...chunks, ...cen, new Uint8Array(end.buffer)]);
  }
  async function download() {
    const msg = $("#pmsg"); if (!list().length) { msg.textContent = "Chưa có hoạt động nào để soạn."; return }
    const B = build(), r = B.plans[0].r0;
    const name = `Lesson plan G${r.g} U${r.u} L${r.l}${B.plans.length > 1 ? " +" + (B.plans.length - 1) : ""} ${B.I.tpl === "5512" ? "5512" : "4col"}.docx`;
    if (!window.claude) { const u = URL.createObjectURL(docx(B)), a = document.createElement("a"); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); msg.textContent = "Đã tải " + name + "."; return }
    if (!dl) { msg.textContent = "Trình xem này không cho tải file. Hãy mở trang trên claude.ai bằng trình duyệt máy tính rồi thử lại."; return }
    try { await dl.save({ filename: name, data: docx(B) }); msg.textContent = "Đã gửi file " + name + "." }
    catch (e) { msg.textContent = e?.code === "declined" ? "Bạn đã hủy tải file." : e?.code === "rate_limited" ? "Đang có một hộp thoại tải khác, thử lại sau giây lát." : "Không tải được file ở trình xem này." }
  }
  return { init, reload, has, toggle, single: single1, keyOv, setKeyOv, mine, openMine, _build: build, _docx: docx };
})();
