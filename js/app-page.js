"use strict";

// 공개 링크 안내 페이지 (ts-admin 이 apps/<이름>/index.html 로 만든다)
const ua = navigator.userAgent;
const here = location.href.split("#")[0];
const show = (id) => { const e = document.getElementById(id); if (e) e.hidden = false; return e; };

const publicPage = document.querySelector(".app-page[data-translations]");
if (publicPage && typeof i18n !== "undefined" && i18n.resourceText) {
  const heading = document.querySelector(".top h1");
  const desc = publicPage.querySelector(".desc");
  const original = {
    title: heading.textContent, description: desc?.textContent,
    translations: JSON.parse(publicPage.dataset.translations)
  };
  function localizePage() {
    const text = i18n.resourceText(original);
    document.title = heading.textContent = text.title;
    if (desc) {
      desc.textContent = text.description;
      desc.hidden = !text.description;
    }
  }
  localizePage();
  document.addEventListener("languagechange", localizePage);
}

// 메신저 앱 안 브라우저는 APK 다운로드를 막는 경우가 많다.
// 카카오톡은 기본 브라우저로 다시 열 수 있고, 나머지는 안내만 보여 준다.
if (/KAKAOTALK/i.test(ua)) location.href = "kakaotalk://web/openExternal?url=" + encodeURIComponent(here);
if (/KAKAOTALK|NAVER\(inapp|Line\/|Instagram|FBAN|FBAV|DaumApps|everytimeApp/i.test(ua)) show("inapp");

// iPhone·iPad 에는 APK 를 설치할 수 없다 (iPadOS 는 Mac 처럼 보이므로 터치 여부로 구분)
const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
if (ios && show("ios")) document.querySelector(".app-page").classList.add("ios");

// PC 에서 열었을 때 휴대폰으로 찍을 QR (터치 기기에서는 CSS 로 숨김)
const box = document.getElementById("qr");
// 화면만 먼저 배포되고 안내 HTML이 갱신되기 전에는 기존 한국어 안내를 유지한다.
const pageText = (key, fallback) => typeof i18n === "undefined" ? fallback : i18n.translate(key);
function renderQr() {
  if (!box || typeof qrcode !== "function") return;
  const qr = qrcode(0, "M");
  qr.addData(here);
  qr.make();
  box.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 2, alt: pageText("pageQr", "이 페이지 QR 코드") });
}

renderQr();
document.addEventListener("languagechange", renderQr);

// 공개 미리보기는 인증 정보 없이 현재 문서의 공개 PDF만 읽는다.
const preview = document.getElementById("public-preview");
if (preview) {
  const dialog = document.createElement("dialog");
  dialog.id = "pdf-dialog";
  dialog.setAttribute("aria-labelledby", "pdf-title");
  dialog.innerHTML = `<header>
    <h2 id="pdf-title" data-i18n="preview">${pageText("preview", "PDF 미리보기")}</h2>
    <a class="button secondary" id="pdf-save" data-i18n="savePdf">${pageText("savePdf", "PDF 저장")}</a>
    <button type="button" class="primary" autofocus data-i18n="close">${pageText("close", "닫기")}</button>
  </header>
  <p id="pdf-status" role="status"></p><div id="pdf-view"></div>`;
  document.body.append(dialog);
  const status = dialog.querySelector("#pdf-status");
  const view = dialog.querySelector("#pdf-view");
  dialog.querySelector("#pdf-save").href = preview.dataset.save;
  dialog.querySelector("button").onclick = () => dialog.close();
  let request, url;
  dialog.onclose = () => {
    request?.abort();
    view.replaceChildren();
    if (url) URL.revokeObjectURL(url);
    url = null;
  };
  async function loadPdf() {
    if (navigator.pdfViewerEnabled === false) {
      status.textContent = pageText("pdfSaveFirst", "이 브라우저에서는 PDF를 저장한 뒤 열어 주세요.");
      return;
    }
    request = new AbortController();
    const { signal } = request;
    status.textContent = pageText("pdfLoading", "PDF를 불러오는 중…");
    try {
      const res = await fetch(preview.dataset.src, { signal, credentials: "omit", referrerPolicy: "no-referrer" });
      if (!res.ok) throw new Error();
      const data = await res.blob();
      const header = await data.slice(0, 1024).text();
      if (signal.aborted) return;
      if (!header.includes("%PDF-")) throw new Error();
      url = URL.createObjectURL(new Blob([data], { type: "application/pdf" }));
      const viewer = document.createElement("object");
      viewer.type = "application/pdf";
      viewer.data = url;
      viewer.setAttribute("aria-label", document.querySelector("h1").textContent + " PDF");
      view.replaceChildren(viewer);
      status.textContent = pageText("pdfHint", "미리보기가 보이지 않으면 PDF 저장을 눌러 주세요.");
    } catch {
      if (signal.aborted) return;
      status.textContent = pageText("pdfError", "PDF를 불러오지 못했습니다. 저장한 뒤 열거나 다시 시도해 주세요.") + " ";
      const retry = document.createElement("button");
      retry.className = "note-retry";
      retry.textContent = pageText("retry", "다시 시도");
      retry.onclick = loadPdf;
      status.append(retry);
    }
  }
  preview.onclick = () => {
    dialog.showModal();
    loadPdf();
  };
}
