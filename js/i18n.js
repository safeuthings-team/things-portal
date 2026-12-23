"use strict";

// Keep all five translations together so static pages need no extra fetch or build step.
const i18n = (() => {
  const languages = [
    ["ko", "한국어"], ["en", "English"], ["ja", "日本語"], ["zh-CN", "简体中文"], ["vi", "Tiếng Việt"]
  ];
  const messages = {
    openingShare: ["공유 자료를 여는 중…","Opening shared files…","共有資料を開いています…","正在打开共享资料…","Đang mở tài liệu được chia sẻ…"],
    unavailableShare: ["공유 자료를 열 수 없습니다. 전체 링크와 인터넷 연결을 확인하거나 보낸 사람에게 새 링크를 요청하세요.","Cannot open this share. Check the full link and connection or ask the sender for a new link.","共有資料を開けません。リンク全体と通信状態を確認するか、送信者に新しいリンクを依頼してください。","无法打开共享资料。请检查完整链接和网络连接，或向发送者索取新链接。","Không mở được tài liệu. Hãy kiểm tra liên kết đầy đủ và kết nối hoặc yêu cầu liên kết mới."],
    shareFailed: ["파일을 받거나 확인하지 못했습니다. 다시 시도하세요.","Could not download or verify the file. Please retry.","ファイルの取得または検証に失敗しました。再試行してください。","文件下载或验证失败，请重试。","Không tải hoặc xác minh được tệp. Hãy thử lại."],
    listError: ["자료 목록을 읽을 수 없습니다. 관리자에게 문의하세요.","Cannot read the resource list. Contact the administrator.","資料一覧を読み取れません。管理者にお問い合わせください。","无法读取资料列表。请联系管理员。","Không đọc được danh sách tài liệu. Hãy liên hệ quản trị viên."],
    language: ["언어","Language","言語","语言","Ngôn ngữ"],
    pageTitle: ["띵스팀 자료실","THINGS Library","THINGS 資料室","THINGS 资料库","Thư viện THINGS"],
    library: ["자료실","Library","資料室","资料库","Thư viện"],
    password: ["자료실 비밀번호","Library password","資料室のパスワード","资料库密码","Mật khẩu thư viện"],
    hint: ["비밀번호는 팀 관리자에게 받으세요.","Ask your team administrator for the password.","パスワードはチーム管理者にお問い合わせください。","请向团队管理员索取密码。","Hãy liên hệ quản trị viên nhóm để lấy mật khẩu."],
    open: ["열기","Open","開く","打开","Mở"],
    skip: ["자료 목록으로 바로 가기","Skip to resources","資料一覧へ移動","跳至资料列表","Đến danh sách tài liệu"],
    placeholder: ["자료명·현장·태그 검색","Search by name, site or tag","資料名・現場・タグで検索","搜索资料名、现场或标签","Tìm theo tên, địa điểm hoặc thẻ"],
    search: ["자료 검색 (자료명·현장·태그·파일 이름)","Search by name, site, tag or filename","資料名・現場・タグ・ファイル名で検索","按资料名、现场、标签或文件名搜索","Tìm theo tên tài liệu, địa điểm, thẻ hoặc tên tệp"],
    site: ["현장","Site","現場","现场","Địa điểm"],
    allSites: ["모든 현장","All sites","すべての現場","所有现场","Mọi địa điểm"],
    format: ["파일 형식","File format","ファイル形式","文件格式","Định dạng tệp"],
    allFormats: ["모든 형식","All formats","すべての形式","所有格式","Mọi định dạng"],
    category: ["자료 종류","Resource type","資料の種類","资料类型","Loại tài liệu"],
    allKinds: ["모든 종류","All types","すべての種類","所有类型","Mọi loại"],
    app: ["앱","App","アプリ","应用","Ứng dụng"],
    manual: ["매뉴얼","Manual","マニュアル","手册","Sổ tay"],
    guide: ["퀵 가이드","Quick guide","クイックガイド","快速指南","Hướng dẫn nhanh"],
    other: ["기타","Other","その他","其他","Khác"],
    filters: ["자료 거르기","Filter resources","資料を絞り込む","筛选资料","Lọc tài liệu"],
    sort: ["정렬","Sort","並べ替え","排序","Sắp xếp"],
    latest: ["최신순","Newest first","新しい順","最新优先","Mới nhất"],
    bySite: ["현장순","By site","現場順","按现场","Theo địa điểm"],
    byName: ["이름순","By name","名前順","按名称","Theo tên"],
    kind: ["종류","Type","種類","类型","Loại"],
    resource: ["자료","Resource","資料","资料","Tài liệu"],
    meta: ["형식 · 버전 · 날짜","Format · Version · Date","形式・バージョン・日付","格式 · 版本 · 日期","Định dạng · Phiên bản · Ngày"],
    get: ["받기","Download","ダウンロード","下载","Tải về"],
    list: ["자료 목록","Resources","資料一覧","资料列表","Danh sách tài liệu"],
    savePdf: ["PDF 저장","Save PDF","PDFを保存","保存 PDF","Lưu PDF"],
    close: ["닫기","Close","閉じる","关闭","Đóng"],
    qrHint: ["휴대폰 카메라로 찍으면 받는 페이지가 열립니다.","Scan with your phone to open the download page.","スマートフォンで読み取るとダウンロードページが開きます。","用手机扫码打开下载页面。","Quét bằng điện thoại để mở trang tải xuống."],
    saveQr: ["QR 이미지 저장","Save QR code","QRコードを保存","保存二维码","Lưu mã QR"],
    timeout: ["접속한 지 2시간이 지나 비밀번호를 다시 확인합니다.","Your two-hour session ended. Enter the password again.","2時間経過しました。パスワードを再入力してください。","已满两小时，请重新输入密码。","Phiên 2 giờ đã hết. Vui lòng nhập lại mật khẩu."],
    retained: ["보던 검색 조건은 그대로 남아 있습니다.","Your filters are saved.","検索条件は保持されています。","已保留搜索条件。","Bộ lọc của bạn đã được lưu."],
    network: ["네트워크에 연결할 수 없습니다. 인터넷 연결을 확인하세요.","Unable to connect. Check your internet connection.","接続できません。インターネット接続を確認してください。","无法连接，请检查网络。","Không thể kết nối. Hãy kiểm tra mạng."],
    expired: ["자료실 인증이 만료되었습니다. 비밀번호를 다시 입력해도 같으면 관리자에게 문의하세요.","Library access expired. Re-enter the password. If this continues, contact the administrator.","認証の有効期限が切れました。パスワードを再入力しても解決しない場合は管理者にお問い合わせください。","认证已过期。请重新输入密码，若仍有问题请联系管理员。","Quyền truy cập đã hết hạn. Hãy nhập lại mật khẩu. Nếu lỗi vẫn xảy ra, hãy liên hệ quản trị viên."],
    rate: ["요청이 많습니다. 잠시 후 다시 시도하세요.","Too many requests. Try again later.","リクエストが多すぎます。しばらくしてから再試行してください。","请求过多，请稍后重试。","Quá nhiều yêu cầu. Vui lòng thử lại sau."],
    fetchError: ["자료를 가져오지 못했습니다. 잠시 후 다시 시도하고, 계속되면 자료실 관리자에게 알려 주세요. (오류 {0})","Could not retrieve the resource. Try again later or contact the administrator. (Error {0})","資料を取得できません。再試行しても解決しない場合は管理者にお問い合わせください。（エラー {0}）","无法获取资料。请稍后重试，若仍有问题请联系管理员。（错误 {0}）","Không tải được tài liệu. Hãy thử lại sau hoặc liên hệ quản trị viên. (Lỗi {0})"],
    more: ["다른 형식 {0}개","More formats ({0})","ほかの形式（{0}）","其他格式（{0}）","Định dạng khác ({0})"],
    download: ["다운로드","Download","ダウンロード","下载","Tải xuống"],
    installer: ["앱 설치 파일","App installer","アプリのインストーラー","应用安装包","Bộ cài ứng dụng"],
    userManual: ["사용설명서","User manual","取扱説明書","使用说明书","Hướng dẫn sử dụng"],
    preview: ["PDF 미리보기","Preview PDF","PDFプレビュー","预览 PDF","Xem trước PDF"],
    zip: ["전체 ZIP 받기","Download all as ZIP","一括ダウンロード（ZIP）","下载全部 ZIP","Tải tất cả (ZIP)"],
    files: ["{0}개 파일","{0} files","{0} ファイル","{0} 个文件","{0} tệp"],
    zipLabel: ["전체 형식 ZIP 받기","Download all formats as ZIP","全形式をZIPでダウンロード","下载所有格式的 ZIP 包","Tải mọi định dạng dưới dạng ZIP"],
    retry: ["다시 시도","Retry","再試行","重试","Thử lại"],
    common: ["공통","Shared","共通","通用","Dùng chung"],
    empty: ["조건에 맞는 자료가 없습니다.","No matching resources.","該当する資料がありません。","没有符合条件的资料。","Không có tài liệu phù hợp."],
    reset: ["필터 초기화","Clear filters","絞り込みを解除","清除筛选","Xóa bộ lọc"],
    filtered: ["전체 {0}건 중 {1}건","Showing {1} of {0}","全{0}件中{1}件","共 {0} 条，显示 {1} 条","Hiển thị {1}/{0} tài liệu"],
    total: ["자료 {0}건","Resources: {0}","資料 {0}件","共 {0} 条资料","Số tài liệu: {0}"],
    count: ["{0} {1}건","{0}: {1}","{0} {1}件","{0} {1} 条","{0}: {1}"],
    public: ["공개","Public","公開","公开","Công khai"],
    publicHint: ["공개 링크가 있는 자료입니다. 그 링크로는 비밀번호 없이 누구나 받을 수 있습니다.","Anyone with the public link can download without a password.","公開リンクがあれば誰でもパスワードなしでダウンロードできます。","任何人都可通过公开链接免密下载。","Ai có liên kết công khai cũng có thể tải xuống mà không cần mật khẩu."],
    formats: ["{0}개 형식","{0} formats","{0}形式","{0} 种格式","{0} định dạng"],
    changes: ["변경 내용","Changes","変更内容","更新内容","Thay đổi"],
    history: ["이전 버전 {0}개","Previous versions ({0})","以前のバージョン（{0}）","历史版本（{0}）","Phiên bản trước ({0})"],
    share: ["공유","Share","共有","分享","Chia sẻ"],
    shareLink: ["{0} 공개 링크 공유","Share public link for {0}","{0}の公開リンクを共有","分享 {0} 的公开链接","Chia sẻ liên kết công khai của {0}"],
    link: ["공개 링크","Public link","公開リンク","公开链接","Liên kết công khai"],
    anyone: ["비밀번호 없이 누구나 받을 수 있습니다","Anyone can download without a password","誰でもパスワードなしでダウンロードできます","任何人都可免密下载","Ai cũng có thể tải xuống mà không cần mật khẩu"],
    copy: ["링크 복사","Copy link","リンクをコピー","复制链接","Sao chép liên kết"],
    copied: ["복사됨","Copied","コピーしました","已复制","Đã sao chép"],
    copyHint: ["아래 링크를 복사하세요","Copy the link below","以下のリンクをコピーしてください","请复制以下链接","Sao chép liên kết bên dưới"],
    showQr: ["QR 보기","Show QR code","QRコードを表示","显示二维码","Xem mã QR"],
    qrAlt: ["{0} 공개 링크 QR 코드","Public link QR code for {0}","{0}の公開リンクのQRコード","{0} 公开链接二维码","Mã QR liên kết công khai của {0}"],
    receiving: ["받는 중","Downloading","ダウンロード中","下载中","Đang tải"],
    pdfLoading: ["PDF를 불러오는 중…","Loading PDF…","PDFを読み込み中…","正在加载 PDF…","Đang tải PDF…"],
    pdfInvalid: ["PDF 형식을 확인할 수 없습니다.","Unable to verify the PDF format.","PDF形式を確認できません。","无法确认 PDF 格式。","Không thể xác minh định dạng PDF."],
    pdfHint: ["미리보기가 보이지 않으면 PDF 저장을 눌러 주세요.","If the preview is blank, select Save PDF.","プレビューが表示されない場合は「PDFを保存」を押してください。","如果未显示预览，请点击“保存 PDF”。","Nếu không thấy bản xem trước, hãy chọn Lưu PDF."],
    pdfSaveFirst: ["이 브라우저에서는 PDF를 저장한 뒤 열어 주세요.","In this browser, save the PDF before opening it.","このブラウザではPDFを保存してから開いてください。","使用此浏览器时，请先保存 PDF 再打开。","Với trình duyệt này, hãy lưu PDF trước khi mở."],
    pdfError: ["PDF를 불러오지 못했습니다. 저장한 뒤 열거나 다시 시도해 주세요.","Could not load the PDF. Save it to open it or try again.","PDFを読み込めません。保存して開くか、再試行してください。","无法加载 PDF。请保存后打开或重试。","Không tải được PDF. Hãy lưu rồi mở hoặc thử lại."],
    login: ["다시 로그인","Sign in again","再ログイン","重新登录","Đăng nhập lại"],
    saveAgain: ["다시 저장","Save again","再保存","重新保存","Lưu lại"],
    dismiss: ["{0} 다운로드 안내 닫기","Dismiss download notice for {0}","{0}のダウンロード通知を閉じる","关闭 {0} 的下载提示","Đóng thông báo tải {0}"],
    started: ["다운로드 시작됨 · {0}","Download started · {0}","ダウンロード開始 · {0}","已开始下载 · {0}","Đã bắt đầu tải · {0}"],
    reenter: ["비밀번호 다시 입력","Re-enter password","パスワードを再入力","重新输入密码","Nhập lại mật khẩu"],
    loading: ["자료 목록을 불러오는 중…","Loading resources…","資料一覧を読み込み中…","正在加载资料列表…","Đang tải danh sách tài liệu…"],
    checking: ["확인 중…","Checking…","確認中…","正在验证…","Đang kiểm tra…"],
    wrong: ["비밀번호가 틀렸습니다. 다시 입력하세요.","Incorrect password. Try again.","パスワードが違います。再入力してください。","密码错误，请重新输入。","Mật khẩu không đúng. Vui lòng nhập lại."],
    config: ["자료실 설정(config.json)을 불러오지 못했습니다. 관리자에게 문의하세요.","Could not load library settings (config.json). Contact the administrator.","資料室の設定（config.json）を読み込めません。管理者にお問い合わせください。","无法加载资料库设置 (config.json)。请联系管理员。","Không tải được cấu hình thư viện (config.json). Hãy liên hệ quản trị viên."],
    zipLimit: ["ZIP 용량 한도를 초과했습니다. 형식별로 받아 주세요.","ZIP size limit exceeded. Download each format separately.","ZIPの容量制限を超えました。形式ごとにダウンロードしてください。","超出 ZIP 大小限制，请按格式分别下载。","Vượt giới hạn dung lượng ZIP. Hãy tải riêng từng định dạng."],
    sizeChanged: ["파일 크기가 변경되었습니다. 목록을 새로 고쳐 주세요.","File size changed. Refresh the list.","ファイルサイズが変わりました。一覧を更新してください。","文件大小已改变，请刷新列表。","Kích thước tệp đã thay đổi. Hãy tải lại danh sách."],
    pageQr: ["이 페이지 QR 코드","QR code for this page","このページのQRコード","本页二维码","Mã QR của trang này"],
    mobile: ["휴대폰으로 받기","Download on your phone","スマートフォンでダウンロード","用手机下载","Tải về điện thoại"],
    scan: ["휴대폰 카메라로 찍으면 이 페이지가 열립니다.","Scan with your phone to open this page.","スマートフォンで読み取るとこのページが開きます。","用手机扫码打开本页。","Quét bằng điện thoại để mở trang này."],
    pc: ["이 PC 로 받기","Download to this PC","このPCにダウンロード","下载到这台电脑","Tải về máy tính này"],
    file: ["{0} 받기","Download {0}","{0}をダウンロード","下载 {0}","Tải {0}"],
    apk: ["설치 파일 받기","Download installer","インストーラーをダウンロード","下载安装包","Tải bộ cài"],
    apkFile: ["설치 파일 (APK) 받기","Download installer (APK)","インストーラー（APK）をダウンロード","下载安装包 (APK)","Tải bộ cài (APK)"],
    manualFile: ["사용설명서 (PDF) 받기","Download manual (PDF)","取扱説明書（PDF）をダウンロード","下载使用说明书 (PDF)","Tải hướng dẫn sử dụng (PDF)"],
    attachment: ["첨부 파일 ({0}) 받기","Download attachment ({0})","添付ファイル（{0}）をダウンロード","下载附件 ({0})","Tải tệp đính kèm ({0})"],
    inapp: ["메신저 앱 안에서는 다운로드가 안 될 수 있습니다. 화면 위 ⋮ 또는 ··· → 다른 브라우저로 열기를 누르세요.","Downloads may fail in messaging apps. Tap ⋮ or ··· at the top and choose Open in browser.","メッセージアプリ内ではダウンロードできない場合があります。上部の ⋮ または ··· から「ブラウザで開く」を選択してください。","聊天应用内可能无法下载。请点击顶部的 ⋮ 或 ···，选择“在浏览器中打开”。","Ứng dụng nhắn tin có thể chặn tải xuống. Nhấn ⋮ hoặc ··· ở trên rồi chọn Mở trong trình duyệt."],
    ios: ["Android 휴대폰 전용 앱입니다. iPhone·iPad 에는 설치할 수 없습니다.","This app is for Android phones only. It cannot be installed on iPhone or iPad.","Androidスマートフォン専用です。iPhoneやiPadにはインストールできません。","此应用仅适用于安卓手机，无法在 iPhone 或 iPad 上安装。","Ứng dụng chỉ dành cho điện thoại Android. Không thể cài trên iPhone hoặc iPad."],
    install: ["설치 방법 (Android)","How to install (Android)","インストール方法（Android）","安装方法 (Android)","Cách cài đặt (Android)"],
    step1: ["위 버튼으로 받은 파일을 엽니다. (알림창 또는 내 파일 → 다운로드)","Open the downloaded file from notifications or My Files → Downloads.","通知または「マイファイル → ダウンロード」からダウンロードしたファイルを開きます。","从通知栏或“我的文件 → 下载”打开下载的文件。","Mở tệp vừa tải từ thông báo hoặc Tệp của bạn → Tải xuống."],
    step2: ["'출처를 알 수 없는 앱' 안내가 나오면 설정에서 허용을 켜고 돌아옵니다.","If prompted about unknown apps, allow installation in Settings and return.","「不明なアプリ」の案内が表示されたら、設定でインストールを許可して戻ります。","如果提示未知来源的应用，请在设置中允许安装后返回。","Nếu thấy thông báo về ứng dụng không rõ nguồn gốc, hãy cho phép cài đặt trong Cài đặt rồi quay lại."],
    step3: ["Play 프로텍트 경고가 나오면 세부정보 더보기 → 무시하고 설치를 누릅니다.","If Play Protect shows a warning, tap More details → Install anyway.","Play プロテクトの警告が表示されたら「詳細 → インストールを続行」をタップします。","若出现 Play 保护机制警告，请点按“更多详情 → 仍要安装”。","Nếu Play Protect cảnh báo, nhấn Xem thêm chi tiết → Vẫn cài đặt."],
    origin: ["유플리트가 직접 배포하는 앱입니다. Play 스토어를 거치지 않아 위와 같은 확인 창이 나옵니다.","유플리트 distributes this app directly. You may see these prompts because it is installed outside the Play Store.","このアプリは유플리트が直接配布しています。Play ストアを経由しないため確認画面が表示されます。","此应用由 유플리트 直接分发。由于未通过 Play 商店安装，可能会出现上述提示。","Ứng dụng do 유플리트 phân phối trực tiếp. Bạn có thể thấy thông báo trên vì ứng dụng được cài ngoài Play Store."],
    stopped: ["제공 중단","Unavailable","配布終了","停止提供","Đã ngừng cung cấp"],
    stoppedHeading: ["더 이상 제공하지 않는 링크입니다","This link is no longer available","このリンクは無効です","此链接已失效","Liên kết này không còn khả dụng"],
    stoppedBy: ["이 링크는 {0}가 배포를 멈췄습니다.","{0} has disabled this link.","{0}はこのリンクでの配布を終了しました。","{0} 已停用此链接。","{0} đã ngừng chia sẻ qua liên kết này."],
    stoppedNamed: ["'{1}' 링크는 {0}가 배포를 멈췄습니다.","{0} has disabled the link for “{1}”.","{0}は「{1}」のリンクでの配布を終了しました。","{0} 已停用“{1}”的链接。","{0} đã ngừng chia sẻ “{1}” qua liên kết này."],
    requestLink: ["이 링크를 보내 준 담당자에게 새 링크를 요청하세요. 이미 설치한 앱은 그대로 쓸 수 있습니다.","Ask the sender for a new link. Apps already installed will still work.","送信者に新しいリンクを依頼してください。インストール済みのアプリはそのまま使えます。","请向发送者索取新链接。已安装的应用仍可使用。","Hãy yêu cầu người gửi cung cấp liên kết mới. Ứng dụng đã cài vẫn dùng được."],
  };
  const key = "things-share-language";
  const picker = document.createElement("select");
  picker.id = "language";
  for (const [code, label] of languages) {
    const option = new Option(label, code);
    option.lang = code;
    picker.add(option);
  }
  document.querySelector(".brand-inner").append(picker);
  let saved;
  try { saved = localStorage.getItem(key); } catch {}
  const preferred = (navigator.languages?.length ? navigator.languages : [navigator.language])
    .map(tag => tag.split("-")[0].toLowerCase())
    .map(base => languages.find(([code]) => code.split("-")[0] === base))
    .find(Boolean);
  picker.value = languages.some(([code]) => code === saved) ? saved : preferred?.[0] || "en";

  function translate(id, ...args) {
    return messages[id][picker.selectedIndex].replace(/\{(\d+)\}/g, (_, n) => args[n]);
  }

  function apply() {
    document.documentElement.lang = picker.value;
    picker.setAttribute("aria-label", translate("language"));
    for (const node of document.querySelectorAll("[data-i18n]")) {
      node.textContent = translate(node.dataset.i18n, node.dataset.arg);
    }
    for (const node of document.querySelectorAll("[data-label]")) {
      node.setAttribute("aria-label", translate(node.dataset.label));
    }
    for (const node of document.querySelectorAll("[data-placeholder]")) {
      node.placeholder = translate(node.dataset.placeholder);
    }
    const stopped = document.querySelector("[data-stopped]");
    if (stopped) {
      const name = stopped.dataset.stopped;
      document.title = translate("stopped") + (name ? " · " + name : "");
      stopped.textContent = translate(name ? "stoppedNamed" : "stoppedBy", stopped.dataset.publisher, name);
    }
  }
  picker.onchange = () => {
    try { localStorage.setItem(key, picker.value); } catch {}
    apply();
    document.dispatchEvent(new Event("languagechange"));
  };
  apply();
  // 제목과 설명은 각각 번역이 비어 있을 때만 원문을 사용한다.
  function resourceText(resource) {
    const entry = resource.translations?.[picker.value];
    const field = key => (typeof entry?.[key] === "string" && entry[key].trim()) || resource[key] || "";
    return { title: field("title"), description: field("description") };
  }
  return { translate, resourceText };
})();
const t = i18n.translate;
