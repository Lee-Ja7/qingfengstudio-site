/* ============================================================
   glass-track.js — 通用并列按钮滑动切换
   自动发现 .site-nav / .hero-actions / .filter-group，注入弹性玻璃滑块。
   - hover 时滑块滑到目标项
   - 点击时滑块先飞到目标（弹性），再执行原跳转（延迟约 240ms）
   - 首屏滑块停在 active 项（导航）或选中项（筛选）
   - 不改动任何链接 href / 点击事件语义，仅视觉增强
   ============================================================ */
(function () {
  "use strict";

  var SELECTORS = [
    { sel: ".site-nav", cls: "nav-track" },
    { sel: ".hero-actions", cls: "btn-track" },
    { sel: ".filter-group", cls: "chip-track" }
  ];

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var CLICK_DELAY = reduced ? 0 : 360;

  function isButton(el) {
    return el && (el.tagName === "A" || el.tagName === "BUTTON") && el.parentElement;
  }

  function activeItem(track) {
    var items = Array.prototype.slice.call(track.children).filter(isButton);
    // 导航：.active；筛选：非 .muted 的 .tag
    var a = items.filter(function (el) { return el.classList.contains("active"); })[0];
    if (!a) {
      a = items.filter(function (el) {
        return el.classList.contains("tag") && !el.classList.contains("muted");
      })[0];
    }
    if (a) return a;
    // 导航轨道没有 active 项时不要回退到第一项，否则小条会错误地回到「首页」
    if (track.classList.contains("nav-track")) return null;
    return items[0] || null;
  }

  function moveSlider(track, slider, item) {
    if (!slider) return;
    if (!item) {
      // 无匹配项：隐藏滑块，避免停留在错误的 tab 下
      slider.classList.remove("ready");
      return;
    }
    var tr = track.getBoundingClientRect();
    var ir = item.getBoundingClientRect();
    var x = ir.left - tr.left;
    var w = ir.width;
    slider.style.width = w + "px";
    slider.style.transform = "translateX(" + x + "px) scaleX(1)";
    slider.classList.add("ready");
  }

  function setup(track, cls) {
    if (track.querySelector(":scope > .glass-slider")) return; // 已初始化
    track.classList.add("glass-track", cls);
    var slider = document.createElement("span");
    slider.className = "glass-slider";
    slider.setAttribute("aria-hidden", "true");
    track.appendChild(slider);

    // 首屏定位到 active（下一帧，等布局稳定）
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        moveSlider(track, slider, activeItem(track));
      });
    });

    function btnFromEvent(e) {
      var t = e.target;
      if (!t || t.nodeType !== 1) return null;
      return t.closest ? t.closest("a,button") : null;
    }

    // hover / focus：滑块跟随
    track.addEventListener("pointerover", function (e) {
      var btn = btnFromEvent(e);
      if (btn && track.contains(btn)) moveSlider(track, slider, btn);
    });
    track.addEventListener("focusin", function (e) {
      var btn = btnFromEvent(e);
      if (btn && track.contains(btn)) moveSlider(track, slider, btn);
    });

    // 点击：滑块先飞到目标，再跳转（仅站内普通左键点击）
    track.addEventListener("click", function (e) {
      var btn = btnFromEvent(e);
      if (!btn || !track.contains(btn)) return;
      if (btn.tagName === "BUTTON") return; // 按钮交由自身逻辑，滑块已随 hover 到位
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      var href = btn.getAttribute("href") || "";
      if (!href || href.charAt(0) === "#") return;
      moveSlider(track, slider, btn);
      var target = btn.getAttribute("target");
      if (target && target !== "_self") return; // 新窗口不拦截
      e.preventDefault();
      window.setTimeout(function () { window.location.href = href; }, CLICK_DELAY);
    });

    // 离开轨道：回到 active
    track.addEventListener("pointerleave", function () {
      moveSlider(track, slider, activeItem(track));
    });

    // 尺寸变化：重定位
    if ("ResizeObserver" in window) {
      new ResizeObserver(function () {
        moveSlider(track, slider, activeItem(track));
      }).observe(track);
    } else {
      window.addEventListener("resize", function () {
        moveSlider(track, slider, activeItem(track));
      }, { passive: true });
    }
  }

  function init() {
    SELECTORS.forEach(function (cfg) {
      Array.prototype.slice.call(document.querySelectorAll(cfg.sel)).forEach(function (track) {
        setup(track, cfg.cls);
      });
    });
  }

  // 首屏 + 动态渲染兜底：app.js 异步渲染 header/filter，用观察与延迟重试
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      init();
      window.setTimeout(init, 120);
      window.setTimeout(init, 400);
    });
  } else {
    init();
    window.setTimeout(init, 120);
    window.setTimeout(init, 400);
  }

  // 监听 DOM 变化，捕获后插入的按钮组
  var mo = new MutationObserver(function () { init(); });
  mo.observe(document.body, { childList: true, subtree: true });
  // 观察一段时间覆盖渲染高峰后断开，避免常驻开销
  window.setTimeout(function () { mo.disconnect(); }, 3000);
})();
