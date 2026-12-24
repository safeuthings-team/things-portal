"use strict";

// 주소의 # 뒤 32바이트 키는 요청 URL, 저장소, 로그에 넣지 않는다.
(() => {
  const $ = selector => document.querySelector(selector);
  const main = $("main"), status = $("#download-status");
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const repo = location.pathname.split("/").filter(Boolean)[0];
  const owner = location.hostname.split(".")[0];
  const quick = location.hash.startsWith("#quick.");
  let base;
  const size = n => n < 1048576 ? Math.ceil(n / 1024) + " KB" : (n / 1048576).toFixed(1) + " MB";
  let key, busy = false, saveUrl;
  window.addEventListener("hashchange", () => location.reload());
  $("#reload").onclick = () => location.reload();

  async function unseal(name, signal) {
    const res = await fetch(base + name, {
      credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer", redirect: "error", signal
    });
    if (!res.ok) throw new Error();
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.length < 28) throw new Error();
    return crypto.subtle.decrypt({
      name: "AES-GCM", iv: bytes.subarray(0, 12), tagLength: 128,
      additionalData: new TextEncoder().encode("things-share-v1/" + name)
    }, key, bytes.subarray(12));
  }

  async function openFile(file, signal, update) {
    const chunks = [];
    for (const part of file.parts) {
      if (!/^[a-f0-9]{64}\.bin$/.test(part)) throw new Error();
      chunks.push(await unseal(part, signal));
      if (update) update(chunks.length + "/" + file.parts.length);
    }
    const blob = new Blob(chunks, { type: file.fileType === "PDF" ? "application/pdf" : "application/octet-stream" });
    if (blob.size !== file.size) throw new Error();
    return blob;
  }

  async function download(file, doc) {
    if (busy) return;
    busy = true;
    const buttons = [...main.querySelectorAll("button:not(:disabled)")];
    buttons.forEach(b => b.disabled = true);
    const report = progress => status.textContent = t("receiving") + " " + progress;
    report("…");
    if (saveUrl) URL.revokeObjectURL(saveUrl);
    try {
      const blob = file ? await openFile(file, null, report) :
        await documentZip(doc.files, async f => new Response(await openFile(f)),
          i => report(i + "/" + doc.files.length));
      const link = document.createElement("a");
      link.download = file ? file.fileName : i18n.resourceText(doc).title + " v" + doc.version + ".zip";
      link.href = saveUrl = URL.createObjectURL(blob);
      link.className = "save-link";
      link.textContent = t("saveAgain");
      status.replaceChildren(t("started", link.download) + " ", link);
      link.click();
    } catch {
      status.textContent = t("shareFailed");
    } finally {
      buttons.forEach(b => b.disabled = false);
      busy = false;
    }
  }

  async function preview(file) {
    const dialog = $("#pdf-dialog"), msg = $("#pdf-status"), view = $("#pdf-view"), save = $("#pdf-save");
    const request = new AbortController();
    const signal = request.signal;
    let url;
    dialog.querySelector("button").onclick = () => dialog.close();
    dialog.onclose = () => {
      request.abort();
      view.replaceChildren();
      save.hidden = true;
      save.removeAttribute("href");
      if (url) URL.revokeObjectURL(url);
    };
    dialog.showModal();
    msg.textContent = t("pdfLoading");
    try {
      const blob = await openFile(file, signal);
      const header = await blob.slice(0, 1024).text();
      if (signal.aborted) return;
      if (!header.includes("%PDF-")) throw new Error();
      url = URL.createObjectURL(blob);
      save.download = file.fileName;
      save.href = url;
      save.hidden = false;
      msg.textContent = t("pdfSaveFirst");
      if (navigator.pdfViewerEnabled !== false) {
        const obj = document.createElement("object");
        obj.type = "application/pdf";
        obj.data = url;
        obj.setAttribute("aria-label", file.fileName);
        view.replaceChildren(obj);
        msg.textContent = t("pdfHint");
      }
    } catch {
      if (!signal.aborted) msg.textContent = t("pdfError");
    }
  }

  function show(doc) {
    const apk = doc.files.find(f => f.fileType === "APK");
    const pdf = doc.files.find(f => f.fileType === "PDF");
    const labels = [];
    function action(css, label, fn, pc = false) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = css;
      button.onclick = fn;
      labels.push(() => button.textContent = label());
      if (pc) $(".app-qr").append(button);
      else status.before(button);
      return button;
    }
    main.classList.toggle("apk", !!apk);
    $(".app-guide").hidden = !apk || ios;
    $("#ios").hidden = !apk || !ios;
    $("#inapp").hidden = !/KAKAOTALK|NAVER\(inapp|Line\/|Instagram|FBAN|FBAV|DaumApps/i.test(ua);
    for (const f of doc.files) {
      const secondary = apk && f !== apk;
      const label = !apk ? "file" : f === apk ? (doc.files.length === 1 ? "apk" : "apkFile") :
        f === pdf ? "manualFile" : "attachment";
      const button = action(secondary ? "button secondary app-attachment" : "button download app-download",
        () => t(label, f.fileType) + " (" + size(f.size) + ")", () => download(f, doc));
      if (f === apk && ios) button.hidden = true;
    }
    if (pdf) action("secondary", () => t("preview"), () => preview(pdf)).id = "public-preview";
    if (doc.files.length > 1) action("button secondary", () => t("zip"), () => download(null, doc)).id = "public-zip";
    if (apk && !ios) action("secondary alt-link", () => t("pc") + " (" + size(apk.size) + ")", () => download(apk, doc), true);
    const qr = qrcode(0, "M");
    qr.addData(location.href);
    qr.make();
    const img = document.createElement("img");
    img.src = qr.createDataURL(6, 24);
    img.width = img.height = 216;
    $("#qr").append(img);
    $("h1").removeAttribute("data-i18n");
    $("#meta").textContent = [doc.version && "v" + doc.version, doc.updatedAt].filter(Boolean).join(" · ");
    function render() {
      const text = i18n.resourceText(doc);
      document.title = $("h1").textContent = text.title;
      $(".desc").hidden = !text.description;
      $(".desc").textContent = text.description;
      $(".change").hidden = !doc.note;
      $(".change").textContent = t("changes") + ": " + doc.note;
      labels.forEach(fn => fn());
      img.alt = t("pageQr");
    }
    document.addEventListener("languagechange", render);
    render();
    main.hidden = false;
  }

  async function start() {
    const secret = location.hash.slice(quick ? "#quick.".length : 1);
    if (!/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(secret)) throw new Error();
    const raw = Uint8Array.from(atob(secret.replace(/-/g, "+").replace(/_/g, "/") + "="), c => c.charCodeAt(0));
    const id = [...new Uint8Array(await crypto.subtle.digest("SHA-256", raw))]
      .map(x => x.toString(16).padStart(2, "0")).join("");
    const branch = quick ? "ts-quick-" + id : "ts-share-v1";
    base = location.hostname.endsWith(".github.io")
      ? "https://raw.githubusercontent.com/" + owner + "/" + repo + "/" + branch + "/"
      : "./data/" + (quick ? branch + "/" : "");
    key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
    const data = await unseal(id + ".enc");
    show(JSON.parse(new TextDecoder().decode(data)));
  }
  start().catch(() => {
    $("h1").dataset.i18n = "unavailableShare";
    $("h1").textContent = t("unavailableShare");
    $("#reload").hidden = false;
  });
})();
