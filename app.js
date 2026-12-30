(function () {
  "use strict";

  var CFG = window.DATAROOM_CONFIG || {};
  var SESSION_KEY = "eb5_la_ncnda_record_v3";

  // 32-byte symmetric mask key matching prepare_portal_assets.py
  var MASK_KEY = new Uint8Array([
    0x4B, 0x91, 0x2E, 0xD7, 0x63, 0xA8, 0x19, 0xF4,
    0x5C, 0x82, 0x3D, 0xE1, 0x76, 0xB5, 0x0A, 0xC9,
    0x38, 0xDF, 0x4E, 0x93, 0x6A, 0x17, 0xBC, 0x52,
    0x8F, 0x24, 0xE6, 0x71, 0xA3, 0x0D, 0x9B, 0x65
  ]);

  function unmaskBuffer(arrayBuffer) {
    var src = new Uint8Array(arrayBuffer);
    var out = new Uint8Array(src.length);
    var klen = MASK_KEY.length;
    for (var i = 0; i < src.length; i++) {
      out[i] = src[i] ^ MASK_KEY[i % klen];
    }
    return out;
  }

  // DOM References
  var topStatusPill = document.getElementById("topStatusPill");
  var preSignNotice = document.getElementById("preSignNotice");
  var ndaGateSection = document.getElementById("ndaGateSection");
  var unlockedSection = document.getElementById("unlockedSection");
  var signedSummaryText = document.getElementById("signedSummaryText");

  var fullNameEl = document.getElementById("fullName");
  var phoneEl = document.getElementById("phone");
  var emailEl = document.getElementById("email");
  var addressEl = document.getElementById("address");
  var consentChk = document.getElementById("consentChk");

  var dynName = document.getElementById("dynName");
  var dynPhone = document.getElementById("dynPhone");
  var dynEmail = document.getElementById("dynEmail");
  var dynAddress = document.getElementById("dynAddress");
  var dynDate = document.getElementById("dynDate");

  var errName = document.getElementById("errName");
  var errPhone = document.getElementById("errPhone");
  var errEmail = document.getElementById("errEmail");
  var errAddress = document.getElementById("errAddress");
  var errSig = document.getElementById("errSig");
  var errConsent = document.getElementById("errConsent");
  var globalError = document.getElementById("globalError");

  var sigCanvas = document.getElementById("sigCanvas");
  var sigPadWrap = document.getElementById("sigPadWrap");
  var sigPlaceholder = document.getElementById("sigPlaceholder");
  var clearSigBtn = document.getElementById("clearSigBtn");
  var ndaForm = document.getElementById("ndaForm");
  var submitNdaBtn = document.getElementById("submitNdaBtn");

  var dlPdfBtn = document.getElementById("dlPdfBtn");
  var dlPptxBtn = document.getElementById("dlPptxBtn");
  var dlReceiptBtn = document.getElementById("dlReceiptBtn");
  var resetNdaBtn = document.getElementById("resetNdaBtn");

  var prevSlideBtn = document.getElementById("prevSlideBtn");
  var nextSlideBtn = document.getElementById("nextSlideBtn");
  var slideSelect = document.getElementById("slideSelect");
  var slideImg = document.getElementById("slideImg");
  var slideLoading = document.getElementById("slideLoading");
  var slideStage = document.getElementById("slideStage");

  // Format today's date
  function formatDateCN(d) {
    return d.getFullYear() + " 年 " + (d.getMonth() + 1) + " 月 " + d.getDate() + " 日";
  }
  dynDate.textContent = formatDateCN(new Date());

  // Live mirror inputs into NDA text
  function syncDynamicFields() {
    dynName.textContent = fullNameEl.value.trim() || "［待填写签字人姓名］";
    dynPhone.textContent = phoneEl.value.trim() || "［待填写联系电话］";
    dynEmail.textContent = emailEl.value.trim() || "［待填写电子邮箱］";
    dynAddress.textContent = addressEl.value.trim() || "［待填写联系地址］";
  }
  [fullNameEl, phoneEl, emailEl, addressEl].forEach(function (el) {
    el.addEventListener("input", syncDynamicFields);
  });

  // -------------------------------------------------------------------------
  // Smooth Touch + Mouse Signature Pad
  // -------------------------------------------------------------------------
  var ctx = sigCanvas.getContext("2d");
  var drawing = false;
  var totalStrokeDist = 0;
  var lastPt = null;

  function resizeCanvas() {
    var rect = sigCanvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    // Preserve existing drawing if any
    var prevData = totalStrokeDist > 0 ? sigCanvas.toDataURL("image/png") : null;
    sigCanvas.width = Math.floor(rect.width * dpr);
    sigCanvas.height = Math.floor(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 2.3;
    ctx.strokeStyle = "#0F223D";
    if (prevData) {
      var img = new Image();
      img.onload = function () {
        ctx.drawImage(img, 0, 0, rect.width, rect.height);
      };
      img.src = prevData;
    }
  }

  window.addEventListener("resize", resizeCanvas);
  setTimeout(resizeCanvas, 50);

  function getPoint(e) {
    var rect = sigCanvas.getBoundingClientRect();
    var clientX, clientY;
    if (e.touches && e.touches.length > 0) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }
    return { x: clientX - rect.left, y: clientY - rect.top };
  }

  function startDraw(e) {
    e.preventDefault();
    if (sigCanvas.width === 0) resizeCanvas();
    drawing = true;
    lastPt = getPoint(e);
    sigPlaceholder.classList.add("hidden");
    sigPadWrap.classList.remove("invalid");
    errSig.textContent = "";
  }

  function moveDraw(e) {
    if (!drawing) return;
    e.preventDefault();
    var pt = getPoint(e);
    var dx = pt.x - lastPt.x;
    var dy = pt.y - lastPt.y;
    var dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > 0.5) {
      ctx.beginPath();
      ctx.moveTo(lastPt.x, lastPt.y);
      var midX = (lastPt.x + pt.x) / 2;
      var midY = (lastPt.y + pt.y) / 2;
      ctx.quadraticCurveTo(lastPt.x, lastPt.y, midX, midY);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
      totalStrokeDist += dist;
      lastPt = pt;
    }
  }

  function endDraw() {
    drawing = false;
    lastPt = null;
  }

  sigCanvas.addEventListener("mousedown", startDraw);
  sigCanvas.addEventListener("mousemove", moveDraw);
  window.addEventListener("mouseup", endDraw);

  sigCanvas.addEventListener("touchstart", startDraw, { passive: false });
  sigCanvas.addEventListener("touchmove", moveDraw, { passive: false });
  window.addEventListener("touchend", endDraw);

  clearSigBtn.addEventListener("click", function () {
    var rect = sigCanvas.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width + 50, rect.height + 50);
    totalStrokeDist = 0;
    sigPlaceholder.classList.remove("hidden");
  });

  // -------------------------------------------------------------------------
  // Validation & Submission
  // -------------------------------------------------------------------------
  function clearErrors() {
    [errName, errPhone, errEmail, errAddress, errSig, errConsent].forEach(function (el) {
      el.textContent = "";
    });
    [fullNameEl, phoneEl, emailEl, addressEl, sigPadWrap].forEach(function (el) {
      el.classList.remove("invalid");
    });
    globalError.style.display = "none";
  }

  function validateForm() {
    clearErrors();
    var ok = true;

    var nameVal = fullNameEl.value.trim();
    if (nameVal.length < 2) {
      errName.textContent = "请输入签字人真实姓名（至少 2 个字符）";
      fullNameEl.classList.add("invalid");
      ok = false;
    }

    var phoneVal = phoneEl.value.trim();
    var digits = phoneVal.replace(/\D/g, "");
    if (digits.length < 7 || digits.length > 16) {
      errPhone.textContent = "请输入有效的手机或联系电话号码";
      phoneEl.classList.add("invalid");
      ok = false;
    }

    var emailVal = emailEl.value.trim();
    var emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!emailRe.test(emailVal)) {
      errEmail.textContent = "请输入有效的电子邮箱地址";
      emailEl.classList.add("invalid");
      ok = false;
    }

    var addrVal = addressEl.value.trim();
    if (addrVal.length < 5) {
      errAddress.textContent = "请输入完整的联系地址（街道、城市、州/省等）";
      addressEl.classList.add("invalid");
      ok = false;
    }

    if (totalStrokeDist < 35) {
      errSig.textContent = "请在签名区域内手写您的电子签名";
      sigPadWrap.classList.add("invalid");
      ok = false;
    }

    if (!consentChk.checked) {
      errConsent.textContent = "请勾选确认已阅读并同意遵守《保密及非规避协议》";
      ok = false;
    }

    return ok;
  }

  function genAgreementId() {
    var now = new Date();
    var y = now.getFullYear();
    var m = String(now.getMonth() + 1).padStart(2, "0");
    var d = String(now.getDate()).padStart(2, "0");
    var rand = Math.random().toString(36).substring(2, 6).toUpperCase();
    return "NDA-" + y + m + d + "-" + rand;
  }

  async function sha256Short(str) {
    if (!window.crypto || !window.crypto.subtle) return "E-SIGNED";
    var buf = new TextEncoder().encode(str);
    var hash = await window.crypto.subtle.digest("SHA-256", buf);
    return Array.from(new Uint8Array(hash)).slice(0, 8).map(function (b) {
      return b.toString(16).padStart(2, "0");
    }).join("").toUpperCase();
  }

  async function sendLeadNotification(record) {
    var tz = "";
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
    var clientMeta = tz + " | " + (navigator.userAgent || "").slice(0, 140);

    var tasks = [];

    if (CFG.notifyEndpoint) {
      var mailPayload = {
        _subject: "[EB-5 保密协议签署] " + record.fullName + " (" + record.phone + ")",
        _template: "table",
        _captcha: "false",
        "协议编号": record.agreementId,
        "签字人姓名": record.fullName,
        "联系电话": record.phone,
        "电子邮箱": record.email,
        "联系地址": record.address,
        "签署时间": record.signedAtLocal + " (" + record.signedAtISO + ")",
        "协议版本": CFG.ndaVersion || "NCNDA-EB5-LA-2027V3",
        "电子签名校验码": "手写签名已采集 · SHA256-" + record.sigHash,
        "访问时区与设备": clientMeta
      };
      tasks.push(
        fetch(CFG.notifyEndpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json", "Accept": "application/json" },
          body: JSON.stringify(mailPayload)
        }).catch(function () { return null; })
      );
    }

    if (CFG.customWebhookUrl) {
      tasks.push(
        fetch(CFG.customWebhookUrl, {
          method: "POST",
          mode: "no-cors",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({
            agreementId: record.agreementId,
            signedAt: record.signedAtISO,
            fullName: record.fullName,
            phone: record.phone,
            email: record.email,
            address: record.address,
            clientMeta: clientMeta,
            signatureDataUrl: record.signatureDataUrl
          })
        }).catch(function () { return null; })
      );
    }

    if (tasks.length > 0) {
      // Wait up to 3.5s so submission fires reliably without blocking slow mobile networks forever
      await Promise.race([
        Promise.all(tasks),
        new Promise(function (resolve) { setTimeout(resolve, 3500); })
      ]);
    }
  }

  ndaForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    if (!validateForm()) return;

    submitNdaBtn.disabled = true;
    submitNdaBtn.textContent = "正在登记协议并解锁资料...";

    var now = new Date();
    var sigDataUrl = sigCanvas.toDataURL("image/png");
    var sigHash = await sha256Short(sigDataUrl + "|" + now.toISOString());

    var record = {
      agreementId: genAgreementId(),
      ndaVersion: CFG.ndaVersion || "NCNDA-EB5-LA-2027V3",
      fullName: fullNameEl.value.trim(),
      phone: phoneEl.value.trim(),
      email: emailEl.value.trim(),
      address: addressEl.value.trim(),
      signedAtISO: now.toISOString(),
      signedAtLocal: now.toLocaleString("zh-CN", { hour12: false }),
      sigHash: sigHash,
      signatureDataUrl: sigDataUrl
    };

    await sendLeadNotification(record);

    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(record));
    } catch (err) {}

    submitNdaBtn.disabled = false;
    submitNdaBtn.textContent = "确认签署保密协议并解锁资料";
    activateUnlockedView(record);
  });

  // -------------------------------------------------------------------------
  // Unlocked Data Room View, Decryption Downloads & Slide Reader
  // -------------------------------------------------------------------------
  var activeRecord = null;
  var currentSlide = 1;
  var slideBlobUrls = {};
  var fileBlobCache = {};

  // Populate slide dropdown
  var totalSlides = CFG.totalSlides || 21;
  for (var s = 1; s <= totalSlides; s++) {
    var opt = document.createElement("option");
    opt.value = String(s);
    opt.textContent = "第 " + (s < 10 ? "0" + s : s) + " / " + totalSlides + " 页";
    slideSelect.appendChild(opt);
  }

  function activateUnlockedView(record) {
    activeRecord = record;
    ndaGateSection.classList.add("hidden");
    preSignNotice.classList.add("hidden");
    unlockedSection.classList.remove("hidden");

    topStatusPill.textContent = "已签署保密协议 · 已解锁";
    topStatusPill.classList.add("unlocked");

    signedSummaryText.textContent =
      "签署人：" + record.fullName + "  |  邮箱：" + record.email +
      "  |  协议编号：" + record.agreementId + "  |  时间：" + record.signedAtLocal;

    window.scrollTo({ top: 0, behavior: "smooth" });
    loadSlide(1);
  }

  resetNdaBtn.addEventListener("click", function () {
    try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
    activeRecord = null;
    unlockedSection.classList.add("hidden");
    ndaGateSection.classList.remove("hidden");
    preSignNotice.classList.remove("hidden");
    topStatusPill.textContent = "待签署保密协议";
    topStatusPill.classList.remove("unlocked");
    setTimeout(resizeCanvas, 60);
  });

  async function downloadUnlockedFile(kind, btnEl, defaultText) {
    if (!activeRecord) return;
    var spec = CFG.files && CFG.files[kind];
    if (!spec) return;

    btnEl.disabled = true;
    btnEl.textContent = "正在解密并准备文件...";
    try {
      var blobUrl = fileBlobCache[kind];
      if (!blobUrl) {
        var resp = await fetch(spec.binUrl, { cache: "force-cache" });
        if (!resp.ok) throw new Error("HTTP " + resp.status);
        var buf = await resp.arrayBuffer();
        var plain = unmaskBuffer(buf);
        var blob = new Blob([plain], { type: spec.mime });
        blobUrl = URL.createObjectURL(blob);
        fileBlobCache[kind] = blobUrl;
      }
      var a = document.createElement("a");
      a.href = blobUrl;
      a.download = spec.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      alert("文件加载失败，请检查网络连接后重试。");
    } finally {
      btnEl.disabled = false;
      btnEl.textContent = defaultText;
    }
  }

  dlPdfBtn.addEventListener("click", function () {
    downloadUnlockedFile("pdf", dlPdfBtn, "下载 PDF 完整报告（2.1 MB）");
  });

  dlPptxBtn.addEventListener("click", function () {
    downloadUnlockedFile("pptx", dlPptxBtn, "下载 PPTX 演示文稿（1.65 MB）");
  });

  // Download Signed NDA Certificate HTML (self-contained printable receipt with handwritten signature)
  dlReceiptBtn.addEventListener("click", function () {
    if (!activeRecord) return;
    var esc = function (s) {
      return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    };
    var html = [
      "<!DOCTYPE html><html lang='zh-CN'><head><meta charset='UTF-8'/>",
      "<title>已签署保密协议回执 - " + esc(activeRecord.agreementId) + "</title>",
      "<style>body{font-family:'PingFang SC',-apple-system,sans-serif;max-width:780px;margin:36px auto;padding:0 24px;color:#1E293B;line-height:1.75;}",
      ".box{border:1px solid #CBD5E1;border-top:4px solid #0F223D;border-radius:8px;padding:28px 32px;}",
      "h1{font-size:20px;color:#0F223D;margin:0 0 4px;text-align:center;}",
      ".sub{text-align:center;font-size:12px;color:#64748B;margin-bottom:20px;}",
      ".meta{background:#F8FAFC;border:1px solid #E2E8F0;border-radius:6px;padding:14px 18px;font-size:13.5px;margin-bottom:18px;}",
      "h3{font-size:14px;color:#0F223D;margin:16px 0 4px;}",
      "p{font-size:13px;margin:0 0 8px;text-align:justify;}",
      ".sig-area{margin-top:22px;padding-top:16px;border-top:1px solid #E2E8F0;display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:16px;}",
      ".sig-img{max-height:85px;border-bottom:1px solid #0F223D;padding-bottom:4px;}</style></head><body>",
      "<div class='box'><h1>保密、非规避及非招揽协议（已签署回执）</h1>",
      "<div class='sub'>协议编号：" + esc(activeRecord.agreementId) + " &nbsp;|&nbsp; 版本：" + esc(activeRecord.ndaVersion) + "</div>",
      "<div class='meta'>",
      "<div><strong>披露方：</strong>本资料提供方及其指定顾问机构</div>",
      "<div><strong>接收方（签字人）：</strong>" + esc(activeRecord.fullName) + "</div>",
      "<div><strong>联系电话：</strong>" + esc(activeRecord.phone) + " &nbsp;&nbsp;|&nbsp;&nbsp; <strong>电子邮箱：</strong>" + esc(activeRecord.email) + "</div>",
      "<div><strong>联系地址：</strong>" + esc(activeRecord.address) + "</div>",
      "<div><strong>签署时间：</strong>" + esc(activeRecord.signedAtLocal) + " (" + esc(activeRecord.signedAtISO) + ")</div>",
      "<div><strong>电子签名校验指纹：</strong>SHA256-" + esc(activeRecord.sigHash) + "</div>",
      "</div>",
      "<p><strong>核心约定摘要：</strong>接收方确认已完整阅读并同意遵守《保密、非规避及非招揽协议》（版本 " + esc(activeRecord.ndaVersion) + "）全部条款：1）对解锁查阅及下载之美国 EB-5 及南加州精选住宅项目全部非公开资料严格保密（保密期 2 年）；2）未经披露方事先书面授权，在签署日起三（3）年内不得直接或间接绕过披露方联系、接洽项目开发商、区域中心、基金管理人等任何项目关联方或绕行认购、转介第三方；3）违约须赔偿全部直接及间接损失，并按行业惯例支付目标项目单份最低投资额 10% 或 USD $50,000（以较高者为准）之约定违约金，同时披露方有权申请禁令救济并向违约方追偿全部合理律师费与诉讼费用；4）适用美国加利福尼亚州法律，由加州橙县法院专属管辖，电子签名与亲笔签名具同等法律效力。</p>",
      "<div class='sig-area'><div><div style='font-size:12px;color:#64748B;'>接收方电子签名（Electronic Signature）：</div>",
      "<img class='sig-img' src='" + activeRecord.signatureDataUrl + "' alt='电子签名'/></div>",
      "<div style='font-size:12px;color:#64748B;text-align:right;'>签署状态：已生效<br/>可直接使用浏览器“打印 -> 另存为 PDF”归档</div></div>",
      "</div></body></html>"
    ].join("");
    var blob = new Blob([html], { type: "text/html;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = activeRecord.agreementId + "_保密协议回执.html";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  });

  // Slide Viewer
  async function loadSlide(num) {
    if (!activeRecord) return;
    if (num < 1) num = 1;
    if (num > totalSlides) num = totalSlides;
    currentSlide = num;
    slideSelect.value = String(num);
    prevSlideBtn.disabled = num <= 1;
    nextSlideBtn.disabled = num >= totalSlides;

    var pad = num < 10 ? "0" + num : String(num);
    if (slideBlobUrls[num]) {
      slideImg.src = slideBlobUrls[num];
      slideImg.classList.remove("hidden");
      slideLoading.classList.add("hidden");
      return;
    }

    slideLoading.textContent = "正在加载第 " + num + " / " + totalSlides + " 页...";
    slideLoading.classList.remove("hidden");
    try {
      var resp = await fetch("slides/s" + pad + ".bin", { cache: "force-cache" });
      if (!resp.ok) throw new Error("Slide fetch failed");
      var buf = await resp.arrayBuffer();
      var plain = unmaskBuffer(buf);
      var url = URL.createObjectURL(new Blob([plain], { type: "image/jpeg" }));
      slideBlobUrls[num] = url;
      if (currentSlide === num) {
        slideImg.src = url;
        slideImg.classList.remove("hidden");
        slideLoading.classList.add("hidden");
      }
      // Preload next slide quietly
      if (num + 1 <= totalSlides && !slideBlobUrls[num + 1]) {
        var nextPad = (num + 1) < 10 ? "0" + (num + 1) : String(num + 1);
        fetch("slides/s" + nextPad + ".bin", { cache: "force-cache" })
          .then(function (r) { return r.ok ? r.arrayBuffer() : null; })
          .then(function (b) {
            if (b && !slideBlobUrls[num + 1]) {
              slideBlobUrls[num + 1] = URL.createObjectURL(new Blob([unmaskBuffer(b)], { type: "image/jpeg" }));
            }
          }).catch(function () {});
      }
    } catch (err) {
      slideLoading.textContent = "幻灯片加载失败，请点击上方按钮直接下载 PDF 阅读。";
    }
  }

  prevSlideBtn.addEventListener("click", function () { loadSlide(currentSlide - 1); });
  nextSlideBtn.addEventListener("click", function () { loadSlide(currentSlide + 1); });
  slideSelect.addEventListener("change", function () { loadSlide(parseInt(slideSelect.value, 10) || 1); });

  document.addEventListener("keydown", function (e) {
    if (!activeRecord) return;
    if (e.key === "ArrowLeft") loadSlide(currentSlide - 1);
    if (e.key === "ArrowRight") loadSlide(currentSlide + 1);
  });

  // Mobile swipe on slide stage
  var touchStartX = null;
  slideStage.addEventListener("touchstart", function (e) {
    if (e.touches.length === 1) touchStartX = e.touches[0].clientX;
  }, { passive: true });
  slideStage.addEventListener("touchend", function (e) {
    if (touchStartX === null) return;
    var dx = e.changedTouches[0].clientX - touchStartX;
    touchStartX = null;
    if (Math.abs(dx) > 45) {
      if (dx < 0) loadSlide(currentSlide + 1);
      else loadSlide(currentSlide - 1);
    }
  }, { passive: true });

  // Restore session if signed in current tab session
  try {
    var saved = sessionStorage.getItem(SESSION_KEY);
    if (saved) {
      var parsed = JSON.parse(saved);
      if (parsed && parsed.agreementId && parsed.fullName) {
        activateUnlockedView(parsed);
      }
    }
  } catch (e) {}
})();
