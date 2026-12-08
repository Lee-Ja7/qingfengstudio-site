/* ============================================================
   page-transition.js — 双向转场方向控制器
   forward：旧页向左退出，新页从右进入
   back：旧页向右退出，新页从左进入
   Tab / 分类 / 标签栏：按目标项相对当前项的位置决定方向
   浏览器后退 → back；浏览器前进 → forward

   脚本在 <head> 首屏前运行。跨文档导航会在点击时把方向写入
   sessionStorage，新页在首次绘制前读取并挂到 <html> 上。
   ============================================================ */
(function () {
  "use strict";

  var html = document.documentElement;
  var KEY = "pt-direction";

  function readStored() {
    try {
      var d = sessionStorage.getItem(KEY);
      sessionStorage.removeItem(KEY);
      if (d === "back" || d === "forward") html.dataset.ptDirection = d;
    } catch (err) {}
  }

  function store(direction) {
    html.dataset.ptDirection = direction;
    try { sessionStorage.setItem(KEY, direction); } catch (err) {}
  }

  function isPlainClick(e) {
    return e.button === 0 && !e.defaultPrevented &&
      !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
  }

  function internalUrl(href) {
    var url;
    try { url = new URL(href, location.href); } catch (err) { return null; }
    if (url.protocol !== location.protocol) return null;
    if ((url.protocol === "http:" || url.protocol === "https:") && url.origin !== location.origin) return null;
    return url;
  }

  function activeIn(track, items) {
    return items.filter(function (el) {
      return el.classList.contains("active") || el.getAttribute("aria-current") === "page";
    })[0] || items.filter(function (el) {
      return el.classList.contains("tag") && !el.classList.contains("muted");
    })[0] || null;
  }

  function directionFromTab(link) {
    var track = link.closest ? link.closest(".site-nav, .filter-group, [role='tablist']") : null;
    if (!track) return null;
    var items = Array.prototype.slice.call(track.children).filter(function (el) {
      return el && (el.tagName === "A" || el.tagName === "BUTTON");
    });
    if (!items.length) return null;
    var current = activeIn(track, items);
    if (!current) return null;
    var from = items.indexOf(current);
    var to = items.indexOf(link);
    if (from < 0 || to < 0 || from === to) return null;
    return to < from ? "back" : "forward";
  }

  function directionFromPager(link) {
    var pager = link.closest ? link.closest(".pager") : null;
    if (!pager) return null;
    if (link.classList.contains("next")) return "forward";
    var links = Array.prototype.slice.call(pager.querySelectorAll("a"));
    return links[0] === link ? "back" : "forward";
  }

  /* 点击站内链接时预先写入方向；capture 保证先于 glass-track/app.js 的拦截 */
  document.addEventListener("click", function (e) {
    if (!isPlainClick(e)) return;
    var link = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
    /* 「关于」导航是彩蛋入口，计数与跳转由 app.js 接管，避免留下过期方向 */
    if (link.hasAttribute("data-about-egg")) return;
    var href = link.getAttribute("href") || "";
    if (!href || href.charAt(0) === "#") return;
    var url = internalUrl(href);
    if (!url || url.href === location.href) return;
    var direction = directionFromTab(link) || directionFromPager(link) || "forward";
    store(direction);
  }, true);

  /* 读取上页写入的方向（必须早于首帧） */
  readStored();

  /* 浏览器后退 / 前进：按历史索引精确区分，方向覆盖点击时的旧值 */
  if (typeof window.addEventListener === "function") {
    window.addEventListener("pagereveal", function (e) {
      var nav = window.navigation && window.navigation.activation;
      if (!e.viewTransition || !nav || nav.navigationType !== "traverse" ||
          !nav.from || !nav.entry) return;
      var direction = nav.entry.index < nav.from.index ? "back" : "forward";
      try { sessionStorage.removeItem(KEY); } catch (err) {}
      html.dataset.ptDirection = direction;
      var clean = function () { delete html.dataset.ptDirection; };
      try {
        e.viewTransition.finished.then(clean, clean);
      } catch (err) { clean(); }
    });
  }
})();
