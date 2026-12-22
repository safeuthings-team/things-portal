"use strict";

// config.json (ts-admin [자료실 설정]가 생성): { repo, ref, token: 자료실 비밀번호로 암호화한 읽기 전용 토큰 }
const SESSION_KEY = "things-share-token";
const SESSION_MS = 2 * 60 * 60 * 1000; // 비밀번호를 넣은 뒤 2시간이 지나면 다시 묻는다 (탭을 닫아도 다시 묻는다)
const LOCK_KEY = "things-share-lock"; // 2시간이 지나 다시 묻는 이유를 새로고침 뒤에 보여 주려고 남긴다
const FILTER_KEY = "things-share-filters"; // 이 탭의 검색·필터 (다시 열어도 그대로)
const SITE_KEY = "things-share-site"; // 마지막으로 고른 현장 (다음 방문에도)
const KINDS = { app: "앱", manual: "매뉴얼", guide: "퀵 가이드", other: "기타" };
const MANY_SITES = 10; // PC: 현장이 이보다 많으면 가로 단추 대신 드롭다운
const $ = (id) => document.getElementById(id);
let site = null; // config.json
let token = null; // 비밀번호로 푼 토큰
let unlockedAt = 0; // 비밀번호를 넣은 시각 (ms)
let manifest = null;

const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

// ts-admin Protect-Token 과 같은 방식: PBKDF2-SHA256 → 마스터키 → HMAC("enc"/"mac") 로 키 분리,
// AES-256-CBC 복호화 전에 HMAC-SHA256(iv||ct) 검증. 비밀번호가 틀리면 null.
async function decryptToken(enc, password) {
  const subtle = crypto.subtle;
  const base = await subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const master = await subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: fromB64(enc.salt), iterations: enc.iter }, base, 256);
  const kdf = await subtle.importKey("raw", master, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sub = async (label) => subtle.sign("HMAC", kdf, new TextEncoder().encode(label));
  const encKey = await subtle.importKey("raw", await sub("enc"), "AES-CBC", false, ["decrypt"]);
  const macKey = await subtle.importKey("raw", await sub("mac"), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const iv = fromB64(enc.iv);
  const ct = fromB64(enc.ct);
  const signed = new Uint8Array(iv.length + ct.length);
  signed.set(iv);
  signed.set(ct, iv.length);
  if (!(await subtle.verify("HMAC", macKey, fromB64(enc.mac), signed))) return null;
  return new TextDecoder().decode(await subtle.decrypt({ name: "AES-CBC", iv }, encKey, ct));
}

function forgetToken() {
  token = null;
  try { sessionStorage.removeItem(SESSION_KEY); } catch {}
}

const sessionExpired = () => token && Date.now() - unlockedAt >= SESSION_MS;

// 2시간이 지났으면 비밀번호 화면으로. 받는 중인 파일은 끊지 않도록 새 요청 때와 화면으로 돌아올 때만 확인한다
function lockIfExpired() {
  if (!sessionExpired()) return false;
  forgetToken();
  try { sessionStorage.setItem(LOCK_KEY, "expired"); } catch {}
  location.reload();
  return true;
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) lockIfExpired(); });

async function gh(path, signal) {
  if (lockIfExpired()) throw new Error("접속한 지 2시간이 지나 비밀번호를 다시 확인합니다.");
  const url = `https://api.github.com/repos/${site.repo}/contents/` +
    path.split("/").map(encodeURIComponent).join("/") + `?ref=${site.ref}`;
  let res;
  try {
    res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github.raw+json" },
      cache: "no-store", signal,
    });
  } catch {
    throw new Error("네트워크에 연결할 수 없습니다. 인터넷 연결을 확인하세요.");
  }
  if (res.status === 401) {
    // 토큰을 지웠으니 같은 요청을 다시 해도 소용없다 → 부르는 쪽은 '다시 시도' 대신 비밀번호 화면으로 보낸다 (relock)
    forgetToken();
    throw Object.assign(new Error("자료실 인증이 만료되었습니다. 비밀번호를 다시 입력해도 같으면 관리자에게 문의하세요."), { relock: true });
  }
  if (res.status === 403 || res.status === 429) throw new Error("요청이 많습니다. 잠시 후 다시 시도하세요.");
  if (!res.ok) throw new Error(`자료를 가져오지 못했습니다. 잠시 후 다시 시도하고, 계속되면 자료실 관리자에게 알려 주세요. (오류 ${res.status})`);
  return res;
}

// 검색 대상: 자료명·설명·태그 + 현장 이름·파일 이름·형식·버전·변경 내용. 띄어 쓴 낱말은 모두 들어 있어야 한다
const formats = r => r.files?.length ? r.files : [r];
const formatOf = f => (f.fileType || f.path.split(".").pop()).toUpperCase();
const fileSize = n => !Number.isFinite(n) || n < 0 ? "" :
  n < 1024 ? n + " B" : n < 1048576 ? Math.ceil(n / 1024) + " KB" : (n / 1048576).toFixed(1) + " MB";

function fileButtons(parent, version, title, history = false, docTitle = title) {
  const chosen = $("format").value;
  const files = [...formats(version)];
  const app = files.some(file => formatOf(file) === "APK");
  const priority = type => type === chosen ? 3 : app && type === "APK" ? 2 : app && type === "PDF" ? 1 : 0;
  files.sort((a, b) => priority(formatOf(b)) - priority(formatOf(a)));
  const pdf = files.find(file => formatOf(file) === "PDF");
  const grouped = files.length > 1 || !!pdf;
  const group = el("div", "formats");
  const more = el("details");
  const extra = el("div", "extra-formats");
  more.append(el("summary", "", "다른 형식 " + (files.length - 2) + "개"), extra);
  if (grouped) parent.append(group);
  files.forEach((file, index) => {
    const type = formatOf(file);
    const label = files.length === 1 ? "다운로드" : app && type === "APK" ? "앱 설치 파일" :
      app && type === "PDF" ? "사용설명서" : type;
    const btn = el("button", history ? "history-download" : "download");
    if (!history) btn.append(icon("down"));
    btn.append(el("span", "", label));
    if (files.length > 1 && fileSize(file.size)) btn.append(el("small", "", fileSize(file.size)));
    btn.title = file.fileName || file.path.split("/").pop();
    btn.setAttribute("aria-label", [title, app && grouped ? label : "", type, fileSize(file.size), "다운로드"].filter(Boolean).join(" "));
    const note = el("p", "card-note");
    note.setAttribute("aria-live", "polite");
    btn.onclick = () => download(file, btn, note);
    if (!grouped) parent.append(btn);
    else (files.length > 3 && index >= 2 ? extra : group).append(btn);
    parent.append(note);
  });
  if (files.length > 3) group.append(more);
  if (pdf) {
    const preview = el("button", "file-action", "PDF 미리보기");
    preview.prepend(icon("preview"));
    preview.setAttribute("aria-label", title + " PDF 미리보기");
    preview.onclick = () => previewPdf(pdf);
    group.append(preview);
  }
  if (files.length > 1) {
    const zip = el("button", "file-action zip", "전체 ZIP 받기");
    const total = files.every(f => Number.isFinite(f.size) && f.size >= 0) ? fileSize(files.reduce((n, f) => n + f.size, 0)) : "";
    zip.prepend(icon("archive"));
    zip.title = files.length + "개 파일 " + total;
    zip.setAttribute("aria-label", title + " 전체 형식 ZIP 받기 " + zip.title);
    const note = el("p", "card-note");
    note.setAttribute("aria-live", "polite");
    zip.onclick = () => download({ files, fileName: (docTitle.slice(0, 55) + " v" + version.version.slice(0, 20)).replace(/[\\/:*?"<>|]/g, "_") + ".zip" }, zip, note);
    group.append(zip);
    parent.append(note);
  }
}

const haystack = (r) => (r.hay ??= [r.title, r.description, siteLabel(r), ...formats(r).flatMap(f => [f.fileName, f.fileType]), r.version, r.note, ...(r.tags || [])].join(" ").toLowerCase());
const matches = (r, site, category, q) =>
  (!site || r.siteIds.length === 0 || r.siteIds.includes(site)) &&
  (!$("format").value || formats(r).some(f => formatOf(f) === $("format").value)) &&
  (!category || r.category === category) &&
  (!q || q.split(/\s+/).every((word) => haystack(r).includes(word)));

function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

// 글(#status, 화면 낭독기가 읽는 곳)과 단추(#status-action)를 따로 둔다: 함께 두면 글자를 칠 때마다 단추 이름까지 다시 읽힌다
function showStatus(message, action, label = "다시 시도") {
  $("status").textContent = message;
  const btn = action ? el("button", "retry", label) : null;
  if (btn) btn.onclick = action;
  $("status-action").replaceChildren(...(btn ? [btn] : []));
}

function icon(name) {
  const i = el("span", `icon i-${name}`);
  i.setAttribute("aria-hidden", "true");
  return i;
}

// 주소에도 남긴다 (?site=…&category=…&q=…): 그 주소를 보내면 받은 사람도 같은 조건으로 열린다
function saveFilters() {
  const f = { q: $("q").value.trim(), site: $("site").value, category: $("category").value, format: $("format").value, sort: $("sort").value };
  try { sessionStorage.setItem(FILTER_KEY, JSON.stringify(f)); localStorage.setItem(SITE_KEY, f.site); } catch {}
  if (f.sort === "new") delete f.sort;
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
  history.replaceState(null, "", qs ? `?${qs}` : location.pathname);
}

// 순서: 주소에 조건이 있으면 그것, 없으면 이 탭에서 보던 조건, 그것도 없으면 지난번에 고른 현장
function restoreFilters() {
  let f = {};
  const url = Object.fromEntries(new URLSearchParams(location.search));
  try { f = JSON.parse(sessionStorage.getItem(FILTER_KEY)) || { site: localStorage.getItem(SITE_KEY) || "" }; } catch {}
  if (["q", "site", "category", "format", "sort"].some((k) => k in url)) f = url;
  const pick = (id, v) => { if (v && [...$(id).options].some((o) => o.value === v)) $(id).value = v; };
  pick("site", f.site);
  pick("category", f.category);
  pick("format", f.format);
  pick("sort", f.sort);
  if (f.q) $("q").value = f.q;
}

function resetFilters() {
  $("q").value = "";
  $("site").value = "";
  $("category").value = "";
  $("format").value = "";
  saveFilters();
  render();
}

function siteLabel(r) {
  if (r.siteIds.length === 0) return "공통";
  const names = Object.fromEntries(manifest.sites.map((s) => [s.id, s.name]));
  return r.siteIds.map((id) => names[id] || id).join(", ");
}

function render() {
  const site = $("site").value;
  const category = $("category").value;
  const q = $("q").value.trim().toLowerCase();
  const items = manifest.resources.filter((r) => matches(r, site, category, q));

  // 날짜가 같은 자료는 관리자가 넣은 순서 그대로 (sort 는 순서를 유지한다)
  const sort = $("sort").value;
  if (sort === "name") items.sort((a, b) => a.title.localeCompare(b.title, "ko"));
  // 현장순: 공통 자료 먼저, 그다음 현장 이름순. 같은 제목의 자료가 현장별로 모인다
  else if (sort === "site") items.sort((a, b) => (a.siteIds.length ? 1 : 0) - (b.siteIds.length ? 1 : 0) || siteLabel(a).localeCompare(siteLabel(b), "ko") || a.title.localeCompare(b.title, "ko"));
  else items.sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));

  $("list").replaceChildren(...items.map(card));
  // 조건을 걸었으면 몇 건 중 몇 건인지 알려 주고, 언제든 한 번에 풀 수 있게 한다
  const filtered = site || category || q || $("format").value;
  if (!items.length) showStatus("조건에 맞는 자료가 없습니다.", filtered ? resetFilters : null, "필터 초기화");
  else if (filtered) showStatus(`전체 ${manifest.resources.length}건 중 ${items.length}건`, resetFilters, "필터 초기화");
  else showStatus(`자료 ${items.length}건`);
  renderFacets(site, category, q);
}

// PC 필터: 현장·종류를 가로로 늘어놓은 단추(개수 포함). 누르면 드롭다운 값을 바꾼 것과 같다 (휴대폰은 드롭다운만 보임)
function renderFacets(site, category, q) {
  const group = (title, selectId, options, current) => {
    const box = el("div", "facet-group");
    const list = el("div", "facet-list");
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", title);
    box.append(el("h2", "facet-title", title), list);
    for (const [value, label, count] of options) {
      const b = el("button", "facet");
      b.type = "button";
      b.dataset.key = `${selectId}:${value}`;
      b.setAttribute("aria-pressed", String(value === current));
      b.setAttribute("aria-label", `${label} ${count}건`);   // 글자와 개수가 "모든 현장19" 로 붙어 읽히지 않게
      if (!value) b.dataset.all = "";   // '모든 …' 은 걸러 낸 것이 아니므로 강조색을 쓰지 않는다
      if (!count && value !== current) b.dataset.empty = "";
      b.append(el("span", "", label), el("span", "facet-count", String(count)));
      b.onclick = () => { $(selectId).value = value; onFilter(); };
      list.append(b);
    }
    return box;
  };
  const n = (s, c) => manifest.resources.filter((r) => matches(r, s, c, q)).length;
  // 자료가 하나도 없는 종류는 고를 일이 없으니 내놓지 않는다 (지금 골라 둔 것은 남긴다)
  const kinds = [["", "모든 종류", n(site, "")], ...Object.entries(KINDS).filter(([v]) => v === category || manifest.resources.some((r) => r.category === v)).map(([v, l]) => [v, l, n(site, v)])];
  const sites = [["", "모든 현장", n("", category)], ...manifest.sites.map((s) => [s.id, s.name, n(s.id, category)])];
  // 현장이 먼저: 자료 대부분이 한 현장 것이라 사용자는 자기 현장부터 고른다.
  // 현장이 많으면 단추가 여러 줄을 차지해 목록을 밀어내므로 드롭다운을 쓴다 (CSS .many-sites)
  const many = manifest.sites.length > MANY_SITES;
  $("app").classList.toggle("many-sites", many);
  // 단추를 새로 만들어도 키보드 위치(포커스)는 누른 단추에 그대로 둔다
  const focused = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.key : null;
  $("facets").replaceChildren(...(manifest.sites.length && !many ? [group("현장", "site", sites, site)] : []), group("종류", "category", kinds, category));
  if (focused) [...$("facets").querySelectorAll(".facet")].find((b) => b.dataset.key === focused)?.focus();
}

// 목록은 바로 바꾸고, 저장은 입력이 멈춘 뒤에
let typing = 0;
function onFilter() {
  render();
  clearTimeout(typing);
  typing = setTimeout(saveFilters, 300);
}

function card(r) {
  const li = el("li", "card");
  const body = el("div", "card-body");
  const head = el("div", "card-title");
  const title = el("div", "title-wrap");
  title.append(el("h2", "", r.title));
  if (r.publicSlug) {
    const pub = el("span", "pub", "공개");
    pub.title = "공개 링크가 있는 자료입니다. 그 링크로는 비밀번호 없이 누구나 받을 수 있습니다.";
    title.append(pub);
  }
  const category = Object.hasOwn(KINDS, r.category) ? r.category : "other";
  const badge = el("span", "kind", KINDS[category]);
  badge.dataset.kind = category;
  head.append(badge, title);
  body.append(head);
  if (r.description) body.append(el("p", "desc", r.description));
  // 휴대폰은 한 줄("현장 · APK · v1.4.2 · 날짜"), PC 는 표의 칸으로 나뉜다 (구분점은 CSS 가 그림).
  // 현장이 먼저: 제목이 같은 자료를 가르는 것이 현장이다. 형식·버전·날짜는 한 칸에 모은다
  const meta = el("p", "meta");
  const when = el("span", "m-when");
  [["m-type", formats(r).length > 1 ? formats(r).length + "개 형식" : [r.fileType, fileSize(formats(r)[0].size)].filter(Boolean).join(" ")], ["m-ver", `v${r.version}`], ["m-date", r.updatedAt]].forEach(([cls, text]) => {
    if (text) when.append(el("span", cls, text));
  });
  meta.append(el("span", "m-site", siteLabel(r)), when);
  body.append(meta);

  if (r.note) body.append(el("p", "change", `변경 내용: ${r.note}`));

  // 화면 낭독기·단추 목록에서 어느 자료의 단추인지 알 수 있게 이름에 자료명과 현장을 넣는다
  const what = `${r.title} (${siteLabel(r)})`;
  li.append(body);
  fileButtons(li, r, what, false, r.title);
  if (r.publicSlug) li.append(...shareRow(r, what));

  // 이전 버전: 펼쳐서 받기 (관리자가 보관한 버전만)
  const history = r.history || [];
  if (history.length) {
    const toggle = el("button", "history-toggle");
    toggle.append(el("span", "", `이전 버전 ${history.length}개`), icon("chev"));
    toggle.setAttribute("aria-expanded", "false");
    const list = el("ul", "history");
    list.hidden = true;
    for (const h of history) {
      const item = el("li");
      const info = el("div", "history-info");
      info.append(el("span", "history-version", `v${h.version}`), el("span", "history-date", h.updatedAt || ""));
      if (h.note) info.append(el("span", "history-note", h.note));
      item.append(info);
      fileButtons(item, h, what + " v" + h.version, true, r.title);
      list.append(item);
    }
    toggle.onclick = () => {
      list.hidden = !list.hidden;
      toggle.setAttribute("aria-expanded", String(!list.hidden));
    };
    li.append(toggle, list);
  }
  return li;
}

// 공개 링크 자료: 비밀번호 없이 받는 안내 페이지(apps/<이름>/) 주소를 보내거나 QR 로 보여 준다.
// 줄마다 설명과 단추 셋을 늘어놓으면 목록이 그것으로 덮이므로 [공유] 하나로 접어 두고, 눌렀을 때만 펼친다
function shareRow(r, what) {
  const url = new URL(`apps/${r.publicSlug}/`, location.href).href;
  const toggle = el("button", "share-toggle");
  toggle.append(el("span", "", "공유"), icon("chev"));
  toggle.setAttribute("aria-label", `${what} 공개 링크 공유`);
  toggle.setAttribute("aria-expanded", "false");
  const row = el("div", "share");
  row.hidden = true;
  toggle.onclick = () => {
    row.hidden = !row.hidden;
    toggle.setAttribute("aria-expanded", String(!row.hidden));
  };
  const label = el("span", "share-label");
  label.append(el("b", "", "공개 링크"), " · 비밀번호 없이 누구나 받을 수 있습니다");
  row.append(label);
  // 기기의 공유 창은 휴대폰에서만 (PC 에서는 [링크 복사]와 같은 일을 한다)
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    const b = el("button", "share-btn", "공유");
    b.onclick = () => navigator.share({ title: r.title, text: `${r.title} 설치 파일`, url }).catch(() => {});
    row.append(b);
  }
  const copy = el("button", "share-btn", "링크 복사");
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(url);
      copy.textContent = "복사됨";
      setTimeout(() => (copy.textContent = "링크 복사"), 2000);
    } catch {
      prompt("아래 링크를 복사하세요", url);
    }
  };
  const qr = el("button", "share-btn", "QR 보기");
  qr.onclick = () => showQr(r.title, url);
  row.append(copy, qr);
  return [toggle, row];
}

function showQr(title, url) {
  const qr = qrcode(0, "M");
  qr.addData(url);
  qr.make();
  const src = qr.createDataURL(8, 4);
  $("qr-title").textContent = title;
  $("qr-img").src = src;
  $("qr-img").alt = `${title} 공개 링크 QR 코드`;
  $("qr-url").textContent = url;
  $("qr-save").href = src;
  $("qr-save").download = `${title} QR.gif`;
  $("qr-dialog").showModal();
  $("qr-close").focus();
}

async function readFile(file, progress, signal) {
  const res = await gh(file.path, signal);
  const total = Number(res.headers.get("Content-Length")) || file.size;
  const reader = res.body.getReader();
  const chunks = [];
  let received = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    progress("받는 중 " + (total > 0 ? Math.round(received / total * 100) + "%" : fileSize(received)));
  }
  return new Blob(chunks);
}

async function previewPdf(file) {
  const dialog = $("pdf-dialog"), status = $("pdf-status"), save = $("pdf-save");
  const request = new AbortController();
  const name = file.fileName || file.path.split("/").pop();
  let url;
  $("pdf-title").textContent = name;
  status.textContent = "PDF를 불러오는 중…";
  dialog.onclose = () => {
    request.abort();
    $("pdf-view").replaceChildren();
    save.hidden = true;
    save.removeAttribute("href");
    if (url) URL.revokeObjectURL(url);
  };
  dialog.showModal();
  try {
    const data = await readFile(file, text => status.textContent = text, request.signal);
    const header = await data.slice(0, 1024).text();
    if (request.signal.aborted) return;
    if (!header.includes("%PDF-")) throw new Error("PDF 형식을 확인할 수 없습니다.");
    url = URL.createObjectURL(new Blob([data], { type: "application/pdf" }));
    save.href = url;
    save.download = name;
    save.hidden = false;
    status.textContent = "미리보기가 보이지 않으면 PDF 저장을 눌러 주세요.";
    if (navigator.pdfViewerEnabled !== false) {
      const viewer = document.createElement("object");
      viewer.type = "application/pdf";
      viewer.data = url;
      viewer.setAttribute("aria-label", name);
      $("pdf-view").replaceChildren(viewer);
    } else status.textContent = "이 브라우저에서는 PDF를 저장한 뒤 열어 주세요.";
  } catch (error) {
    if (request.signal.aborted) return;
    status.textContent = error.message + " ";
    const retry = el("button", "note-retry", error.relock ? "다시 로그인" : "다시 시도");
    retry.onclick = () => {
      if (error.relock) return location.reload();
      dialog.addEventListener("close", () => previewPdf(file), { once: true });
      dialog.close();
    };
    status.append(retry);
  }
}
$("pdf-close").onclick = () => $("pdf-dialog").close();

async function download(r, btn, note) {
  const original = [...btn.childNodes];
  const name0 = btn.getAttribute("aria-label");
  // 단추 글자와 함께 이름(aria-label)도 바꿔야 화면 낭독기가 진행 상황을 읽는다
  const progress = (text) => { btn.textContent = text; if (name0) btn.setAttribute("aria-label", `${name0} ${text}`); };
  btn.disabled = true;
  btn.setAttribute("aria-busy", "true");
  progress("받는 중…");
  note.replaceChildren();
  note.classList.remove("error", "done");
  try {
    const blob = r.files
      ? await documentZip(r.files, f => gh(f.path), (i, f, bytes) =>
          progress(i + "/" + r.files.length + " · " + formatOf(f) + " " + (f.size ? Math.round(bytes / f.size * 100) + "%" : fileSize(bytes))))
      : await readFile(r, progress);
    // 받는 데 시간이 걸리면 브라우저가 자동 다운로드로 보고 막을 수 있다
    // (Chrome '여러 파일 다운로드' 차단 등). 그래서 직접 눌러 저장할 링크도 함께 보여 준다.
    const name = r.fileName || r.path.split("/").pop();
    const a = el("a", "save-link", "다시 저장");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    const dismiss = el("button", "dismiss", "×");
    dismiss.setAttribute("aria-label", name + " 다운로드 안내 닫기");
    const clear = () => {
      URL.revokeObjectURL(a.href);
      if (note.contains(a)) { note.replaceChildren(); note.classList.remove("done"); }
    };
    dismiss.onclick = () => { clear(); btn.focus(); };
    note.replaceChildren(icon("check"), el("span", "", `다운로드 시작됨 · ${name}`), a, dismiss);
    note.classList.add("done");
    a.click();
    setTimeout(clear, 10 * 60000);
  } catch (e) {
    // 무엇이 안 됐는지와 함께 바로 해 볼 단추를 그 자리에 둔다. 인증이 만료됐으면 다시 받아도 소용없으니 비밀번호 화면으로
    const retry = el("button", "note-retry", e.relock ? "비밀번호 다시 입력" : "다시 시도");
    retry.onclick = e.relock ? () => location.reload() : () => download(r, btn, note);
    note.replaceChildren(icon("alert"), el("span", "", e.message), retry);
    note.classList.add("error");
  } finally {
    btn.disabled = false;
    btn.removeAttribute("aria-busy");
    if (name0) btn.setAttribute("aria-label", name0);
    btn.replaceChildren(...original);
  }
}

async function load() {
  showStatus("자료 목록을 불러오는 중…");
  try {
    manifest = await (await gh("manifest.json")).json();
  } catch (e) {
    if (e.relock) showStatus(e.message, () => location.reload(), "비밀번호 다시 입력");
    else showStatus(e.message, load);
    return;
  }
  const types = [...new Set(manifest.resources.flatMap(r => formats(r).map(formatOf)))].sort();
  $("format").replaceChildren(new Option("모든 형식", ""), ...types.map(type => new Option(type, type)));
  const siteSelect = $("site");
  siteSelect.replaceChildren(new Option("모든 현장", ""), ...manifest.sites.map((s) => new Option(s.name, s.id)));
  for (const o of $("category").options) o.hidden = !!o.value && !manifest.resources.some((r) => r.category === o.value);   // 자료가 없는 종류는 숨김
  $("sort").hidden = false;
  restoreFilters();
  render();
}

function openApp() {
  $("unlock").hidden = true;
  $("app").hidden = false;
  load();
}

async function unlock(e) {
  e.preventDefault();
  const btn = $("unlock-btn");
  const msg = $("unlock-msg");
  btn.disabled = true;
  msg.className = "unlock-msg";
  msg.textContent = "확인 중…";
  try {
    token = await decryptToken(site.token, $("pw").value);
  } catch {
    token = null;
  }
  btn.disabled = false;
  if (!token) {
    msg.className = "unlock-msg error";
    msg.textContent = "비밀번호가 틀렸습니다. 다시 입력하세요.";
    $("pw").select();
    return;
  }
  msg.textContent = "";
  unlockedAt = Date.now();
  try { sessionStorage.setItem(SESSION_KEY, JSON.stringify({ token, at: unlockedAt })); } catch {}
  openApp();
}

async function start() {
  try {
    const res = await fetch(`config.json?v=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) throw new Error();
    site = await res.json();
  } catch {
    showStatus("자료실 설정(config.json)을 불러오지 못했습니다. 관리자에게 문의하세요.", start);
    return;
  }
  showStatus("");
  try {
    const saved = JSON.parse(sessionStorage.getItem(SESSION_KEY));
    if (saved && saved.token && Date.now() - saved.at < SESSION_MS) { token = saved.token; unlockedAt = saved.at; }
  } catch {}
  if (token) return openApp();
  forgetToken(); // 예전 형식이나 만료된 값 지우기
  try {
    if (sessionStorage.getItem(LOCK_KEY)) $("unlock-msg").textContent = "접속한 지 2시간이 지나 비밀번호를 다시 확인합니다. 보던 검색 조건은 그대로 남아 있습니다.";
    sessionStorage.removeItem(LOCK_KEY);
  } catch {}
  $("unlock").hidden = false;
  if (matchMedia("(pointer: fine)").matches) $("pw").focus(); // 휴대폰에서는 키보드가 바로 올라오지 않게
}

["q", "site", "category", "format", "sort"].forEach((id) => $(id).addEventListener("input", onFilter));
// 키보드: / 로 검색 칸, 검색 칸에서 Enter 로 첫 자료, Esc 로 검색어 지우기
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target === $("q") && !e.isComposing) { e.preventDefault(); $("list").querySelector(".download")?.focus(); }
  else if (e.key === "/" && !$("app").hidden && !document.querySelector("dialog[open]") && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName)) { e.preventDefault(); $("q").focus(); $("q").select(); }
  else if (e.key === "Escape" && e.target === $("q") && $("q").value) { e.preventDefault(); $("q").value = ""; onFilter(); }
});
$("unlock").addEventListener("submit", unlock);
$("qr-close").addEventListener("click", () => $("qr-dialog").close());
$("qr-dialog").addEventListener("click", (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }); // 바깥 누르면 닫기
start();
