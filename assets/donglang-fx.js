/* donglang-fx.js — 三个视觉动效（全站可复用）
 *
 * ① 擦除揭示       clipRevealOnEnter(el, opts)
 *    clip-path: inset(0 100% 0 0) -> inset(0 0% 0 0)，元素本身不动。
 *    默认 duration 900 / easing cubic-bezier(0.76, 0, 0.24, 1)
 *
 * ② 逐行遮罩升起   lineMaskReveal(root, opts)
 *    每行外层 overflow:hidden，内层 translateY(110%) -> none。
 *    默认 duration 900 / stagger 120 / delay 150 / distance 110
 *    easing cubic-bezier(0.22, 1, 0.36, 1)
 *
 * ③ 错峰淡入上移   staggerOnEnter(list, opts)
 *    直接子元素 opacity 0->1 + translateY(16px)->none。
 *    默认 duration 500 / stagger 75 / distance 16
 *    easing cubic-bezier(0.16, 1, 0.3, 1)
 *
 * 共用：IntersectionObserver(root:document, threshold:0, rootMargin:'0px 0px 40px 0px')；
 *       prefers-reduced-motion 直接显示最终态；
 *       WAAPI fill:'backwards' 保证脚本没执行时内容默认可见。
 */
(function () {
  "use strict";

  var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var canAnimate = typeof Element !== "undefined" && !!(Element.prototype && Element.prototype.animate);
  var staggered = typeof WeakSet === "function" ? new WeakSet() : null;

  /* 无缝跨页：VT 到达页在过渡接续期跳过首屏入场动画，
     避免 fill:backwards 的 opacity:0 被快照拍到、过渡结束才冒出。
     shared-vt.js 在过渡结束后把该标记置回 false，交互后的筛选动画照常。 */
  function suppressed() {
    return !!(window.__SHARED_VT__ && window.__SHARED_VT__.suppressEntrance);
  }

  /* 统一视口触发：只触发一次 */
  function onEnter(target, fn) {
    if (!("IntersectionObserver" in window)) { fn(target); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.disconnect();
        fn(en.target);
      });
    }, { root: document, threshold: 0, rootMargin: "0px 0px 40px 0px" });
    io.observe(target);
  }

  /* ---------- ① 擦除揭示 ---------- */
  function clipRevealOnEnter(el, opts) {
    if (suppressed()) return;
    if (!el || reduce || !canAnimate || el.dataset.dlClipDone) return;
    el.dataset.dlClipDone = "1";
    opts = opts || {};
    var duration = opts.duration || 900;
    var easing = opts.easing || "cubic-bezier(0.76, 0, 0.24, 1)";
    onEnter(el, function (t) {
      try {
        t.animate(
          [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)" }],
          { duration: duration, easing: easing, fill: "backwards" }
        );
      } catch (e) { /* 动画失败也不影响可见性 */ }
    });
  }

  /* ---------- ② 逐行遮罩升起 ---------- */
  /* 按元素当前可用宽度把纯文本拆成视觉行；已拆过则直接复用 */
  function splitLines(el) {
    if (el.dataset.dlSplit) return Array.prototype.slice.call(el.querySelectorAll(".lmr-line > span"));
    var text = (el.textContent || "").replace(/\s+/g, " ").trim();
    if (!text) return [];
    var probe = document.createElement("span");
    probe.style.cssText = "position:absolute;left:-9999px;top:0;visibility:hidden;white-space:pre;pointer-events:none;";
    el.appendChild(probe); // 放进元素内部，字体/字距自动继承，测量才准
    var width = el.clientWidth || el.getBoundingClientRect().width || 320;
    var lines = [], cur = "";
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      probe.textContent = cur + ch;
      if (probe.getBoundingClientRect().width > width && cur) {
        lines.push(cur);
        cur = ch;
      } else {
        cur += ch;
      }
    }
    if (cur) lines.push(cur);
    if (el.contains(probe)) el.removeChild(probe);
    el.textContent = "";
    lines.forEach(function (line) {
      var wrap = document.createElement("span");
      wrap.className = "lmr-line";
      var inner = document.createElement("span");
      inner.textContent = line;
      wrap.appendChild(inner);
      el.appendChild(wrap);
    });
    el.dataset.dlSplit = "1";
    return Array.prototype.slice.call(el.querySelectorAll(".lmr-line > span"));
  }

  function lineMaskReveal(root, opts) {
    if (suppressed()) return;
    if (!root || reduce || !canAnimate || root.dataset.dlLineDone) return;
    root.dataset.dlLineDone = "1";
    var lines = splitLines(root);
    if (!lines.length) return;
    opts = opts || {};
    var duration = opts.duration || 900;
    var stagger = opts.stagger == null ? 120 : opts.stagger;
    var delay = opts.delay == null ? 150 : opts.delay;
    var distance = opts.distance == null ? 110 : opts.distance;
    var easing = opts.easing || "cubic-bezier(0.22, 1, 0.36, 1)";
    onEnter(root, function () {
      lines.forEach(function (line, i) {
        try {
          line.animate(
            [{ transform: "translateY(" + distance + "%)" }, { transform: "none" }],
            { duration: duration, delay: delay + i * stagger, easing: easing, fill: "backwards" }
          );
        } catch (e) { /* 动画失败也不影响可见性 */ }
      });
    });
  }

  /* ---------- ③ 错峰淡入上移 ---------- */
  function staggerOnEnter(list, opts) {
    if (!list) return;
    /* 接管站点原有的 .list-enter，避免同一组元素跑两套入场 */
    if (suppressed()) {
      if (list.classList && list.classList.contains("list-enter")) list.classList.remove("list-enter");
      return;
    }
    if (list.classList && list.classList.contains("list-enter")) list.classList.remove("list-enter");
    if (reduce || !canAnimate) return;
    opts = opts || {};
    var duration = opts.duration || 500;
    var stagger = opts.stagger == null ? 75 : opts.stagger;
    var distance = opts.distance == null ? 16 : opts.distance;
    var easing = opts.easing || "cubic-bezier(0.16, 1, 0.3, 1)";

    function apply() {
      var items = Array.prototype.slice.call(list.children);
      items.forEach(function (item, i) {
        if (staggered && staggered.has(item)) return;
        if (staggered) staggered.add(item);
        try {
          item.animate(
            [{ opacity: 0, transform: "translateY(" + distance + "px)" }, { opacity: 1, transform: "none" }],
            { duration: duration, delay: i * stagger, easing: easing, fill: "backwards" }
          );
        } catch (e) { /* 动画失败也不影响可见性 */ }
      });
    }

    /* 网格在视口外就等进入视口；已渲染好的列表首屏直接跑 */
    var r = list.getBoundingClientRect();
    if (r.top < window.innerHeight + 40 && r.bottom > 0) apply();
    else onEnter(list, apply);
  }

  /* ---------- 自动挂载 ---------- */
  function init() {
    /* ① 擦除揭示：显式目标 + 文章正文里的图片 */
    document.querySelectorAll("[data-dl-clip]").forEach(function (el) { clipRevealOnEnter(el); });
    document.querySelectorAll("#post-body img").forEach(function (img) {
      if (!img.hasAttribute("data-dl-clip")) { img.setAttribute("data-dl-clip", ""); clipRevealOnEnter(img); }
    });

    /* ② 逐行遮罩升起：显式目标 + 文章页动态标题 */
    document.querySelectorAll("[data-dl-line]").forEach(function (el) { lineMaskReveal(el); });
    var postHead = document.querySelector("#post-head h1");
    if (postHead && !postHead.hasAttribute("data-dl-line")) {
      postHead.setAttribute("data-dl-line", "");
      lineMaskReveal(postHead);
    }
    /* 文章正文的纯文本段落：逐行升起（含链接/代码/图片的富文本段落跳过，避免拆坏结构） */
    document.querySelectorAll("#post-body p, #post-body li").forEach(function (p) {
      if (p.children.length === 0 && p.textContent.trim()) lineMaskReveal(p);
    });

    /* ③ 错峰淡入上移：卡片网格 / 项目卡 / 时间线 / 分类等 */
    /* 文章卡网格 .tiles 单独处理，避免连带动画 indicator 指示板 */
    document.querySelectorAll(".tiles").forEach(function (el) { staggerOnEnter(el); });
    document.querySelectorAll(
      "[data-dl-stagger], .proj-grid, .timeline, #category-list, #intro-list, #home-projects"
    ).forEach(function (el) { staggerOnEnter(el); });

    /* 文章卡容器自身的 list-enter 类去掉（已由内部 .tiles 接管） */
    ["featured", "post-list"].forEach(function (id) {
      var host = document.getElementById(id);
      if (host && host.classList) host.classList.remove("list-enter");
    });

    /* 搜索/筛选会重渲染列表：监听子节点变化后再补一次错峰 */
    ["featured", "post-list", "category-list", "intro-list", "home-projects"].forEach(function (id) {
      var host = document.getElementById(id);
      if (!host || !("MutationObserver" in window)) return;
      var mo = new MutationObserver(function () {
        var grid = host.querySelector(".tiles");
        if (grid) staggerOnEnter(grid);
        else staggerOnEnter(host);
      });
      mo.observe(host, { childList: true });
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  /* 暴露给需要手动触发的场景 */
  window.DongLangFX = {
    clipRevealOnEnter: clipRevealOnEnter,
    lineMaskReveal: lineMaskReveal,
    staggerOnEnter: staggerOnEnter
  };
})();
