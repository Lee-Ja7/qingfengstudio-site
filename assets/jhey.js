/* ============================================================
   jhey.js — jhey.dev 原型迁移脚本（blog-motion-inspiration 配方）
   1. 卡片指针追踪光边（--mx/--my，rAF 节流）
   2. 正文滚动遮罩（只挂开关类，动画全在 CSS scroll-driven timeline）
   3. 联系页精灵蒙版按钮挂类
   ============================================================ */
(function () {
  "use strict";
  var page = document.body.getAttribute("data-page") || "";

  /* ---------------- 1. 卡片指针追踪光边 ---------------- */
  function initCursorGlow() {
    if (window.matchMedia("(pointer: coarse)").matches) return; /* 触屏无悬停 */
    document.documentElement.classList.add("cg");
    var pending = null;
    var scheduled = false;
    document.addEventListener("pointermove", function (e) {
      var el = e.target && e.target.closest ? e.target.closest(".card") : null;
      if (!el) return;
      pending = { el: el, e: e };
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(function () {
        scheduled = false;
        var cur = pending;
        if (!cur) return;
        var r = cur.el.getBoundingClientRect();
        cur.el.style.setProperty("--mx", (cur.e.clientX - r.left) + "px");
        cur.el.style.setProperty("--my", (cur.e.clientY - r.top) + "px");
      });
    }, { passive: true });
  }

  /* ---------------- 2. 正文滚动遮罩开关 ---------------- */
  function initScrollReveal() {
    if (page !== "post") return;
    var body = document.getElementById("post-body");
    if (body && body.children.length) document.documentElement.classList.add("sr-ready");
  }

  /* ---------------- 3. 联系页精灵蒙版按钮 ---------------- */
  function initSpriteButtons() {
    if (page !== "contact") return;
    var mail = document.getElementById("mailto-btn");
    if (mail) mail.classList.add("sprite-btn");
    var items = document.querySelectorAll(".contact-item");
    for (var i = 0; i < items.length; i++) items[i].classList.add("sprite-btn");
  }

  /* ---------------- 启动 ---------------- */
  initCursorGlow();
  initScrollReveal();
  initSpriteButtons();
})();
