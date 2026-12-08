/* ============================================================
   layout-flip.js — 滑动重排（FLIP layout animation）
   参照 donglang.linter.top/effects/layout-flip.md 的原生实现改写：
   改布局前记下每一项的位置（First），改布局（Last），用位移把每项
   挪回原处（Invert），再让位移归零（Play）；只动位移/缩放/透明度。

   本站用法：
   - window.layoutFlip(container, change)   筛选/排序时手动触发
   - window.layoutFlip.watch(selectorList)  断点变化时自动滑动重排
   - window.layoutFlip.snapshot(container)  主动记录一次稳定布局
   脚本失效或浏览器不支持时：布局照常切换，只是没有动画。
   ============================================================ */
(function () {
  "use strict";

  var running = new WeakMap();
  var stableRects = new WeakMap();

  function shown(el) {
    return getComputedStyle(el).display !== "none";
  }

  function snapshot(container) {
    var map = new Map();
    Array.prototype.forEach.call(container.children, function (el) {
      if (shown(el)) map.set(el, el.getBoundingClientRect());
    });
    stableRects.set(container, map);
    return map;
  }

  function restore(el, styleAttr, inert) {
    if (styleAttr === null) el.removeAttribute("style");
    else el.setAttribute("style", styleAttr);
    try { el.inert = inert; } catch (err) {}
  }

  /**
   * @param {Element} container
   * @param {function} change 同步布局修改（toggle hidden / 重排 / 换列）
   * @param {{duration?:number, easing?:boolean|string}} [options]
   * @returns {Promise}
   */
  function layoutFlip(container, change, options) {
    if (!container || typeof change !== "function") return Promise.resolve();
    options = options || {};

    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var canAnimate = typeof Element !== "undefined" &&
      typeof Element.prototype.animate === "function";
    if (reduce || !canAnimate) {
      change();
      snapshot(container);
      return Promise.resolve();
    }

    var duration = options.duration || 500;
    var easing = options.easing || "cubic-bezier(0.2, 0.7, 0.3, 1)";
    var prev = running.get(container);

    /* First：当前画面上的框（含正在滑的位移）和排版尺寸 */
    var first = new Map();
    Array.prototype.forEach.call(container.children, function (el) {
      if (!prev || !prev.leaving.has(el)) {
        if (shown(el)) {
          first.set(el, {
            box: el.getBoundingClientRect(),
            display: getComputedStyle(el).display,
            width: el.offsetWidth,
            height: el.offsetHeight
          });
        }
      }
    });
    if (prev) prev.stop();

    /* Last：同步改布局 */
    change();

    /* 被筛掉的项：临时显示成 absolute、不占位，在原位淡出 */
    var leaving = new Map();
    first.forEach(function (was, el) {
      if (el.parentElement !== container || shown(el)) return;
      leaving.set(el, {
        style: el.getAttribute("style"),
        inert: el.inert
      });
      el.style.setProperty("display", was.display, "important");
      el.style.position = "absolute";
      el.style.margin = "0";
      el.style.boxSizing = "border-box";
      el.style.width = was.width + "px";
      el.style.height = was.height + "px";
      el.style.pointerEvents = "none";
      try { el.inert = true; } catch (err) {}
    });

    /* 新布局里每一项的框 */
    var last = new Map();
    Array.prototype.forEach.call(container.children, function (el) {
      if (!leaving.has(el) && shown(el)) last.set(el, el.getBoundingClientRect());
    });

    var timing = { duration: duration, easing: easing };
    var anims = [];

    function move(el, frames, fill) {
      var opts = Object.assign({}, timing, { composite: "add" });
      if (fill) opts.fill = fill;
      return el.animate(frames, opts);
    }
    function fade(el, from, to, fill) {
      var opts = Object.assign({}, timing);
      if (fill) opts.fill = fill;
      return el.animate([{ opacity: from }, { opacity: to }], opts);
    }

    last.forEach(function (now, el) {
      var was = first.has(el) ? first.get(el).box : null;
      if (!was) {
        anims.push(move(el, [{ scale: 0.9 }, { scale: 1 }]), fade(el, 0, 1));
        return;
      }
      var dx = was.left - now.left;
      var dy = was.top - now.top;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
      anims.push(move(el, [
        { translate: dx + "px " + dy + "px" },
        { translate: "0px 0px" }
      ]));
    });

    leaving.forEach(function (_meta, el) {
      var was = first.get(el) && first.get(el).box;
      if (!was) return;
      var now = el.getBoundingClientRect();
      var at = (was.left - now.left) + "px " + (was.top - now.top) + "px";
      anims.push(
        move(el, [
          { translate: at, scale: 1 },
          { translate: at, scale: 0.9 }
        ], "forwards"),
        fade(el, 1, 0, "forwards")
      );
    });

    var run = {
      leaving: leaving,
      stop: function () {
        anims.forEach(function (a) { try { a.cancel(); } catch (err) {} });
        leaving.forEach(function (meta, el) { restore(el, meta.style, meta.inert); });
        leaving.clear();
        if (running.get(container) === run) running.delete(container);
        snapshot(container);
      }
    };
    running.set(container, run);

    return Promise.all(anims.map(function (a) {
      return a.finished.catch(function () {});
    })).then(function () {
      if (running.get(container) === run) run.stop();
    });
  }

  /* 给断点变化用的简化 FLIP：直接从上一次稳定布局滑到当前布局 */
  function flipFromRects(container, prevRects, options) {
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var canAnimate = typeof Element !== "undefined" &&
      typeof Element.prototype.animate === "function";
    if (reduce || !canAnimate) { snapshot(container); return; }
    options = options || {};
    var duration = options.duration || 420;
    var easing = options.easing || "cubic-bezier(0.2, 0.7, 0.3, 1)";
    var anims = [];

    Array.prototype.forEach.call(container.children, function (el) {
      if (!shown(el)) return;
      var now = el.getBoundingClientRect();
      var was = prevRects.get(el);
      if (!was) {
        anims.push(el.animate(
          [{ opacity: 0, scale: 0.98 }, { opacity: 1, scale: 1 }],
          { duration: duration, easing: easing, composite: "add" }
        ));
        return;
      }
      var dx = was.left - now.left;
      var dy = was.top - now.top;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
      anims.push(el.animate(
        [{ translate: dx + "px " + dy + "px" }, { translate: "0px 0px" }],
        { duration: duration, easing: easing, composite: "add" }
      ));
    });

    return Promise.all(anims.map(function (a) {
      return a.finished.catch(function () {});
    })).then(function () { snapshot(container); });
  }

  /* 自动观察：断点跨越（4→3→2→1）时用上一份稳定布局滑动重排 */
  var BREAKPOINTS = [
    "(max-width: 1199px)",
    "(max-width: 899px)",
    "(max-width: 640px)"
  ];

  function watch(selector) {
    Array.prototype.forEach.call(document.querySelectorAll(selector), function (grid) {
      if (grid.__layoutFlipWatched) return;
      grid.__layoutFlipWatched = true;
      snapshot(grid); /* 先记录一份稳定布局，断点变化才有“从哪里滑过去”的起点 */

      BREAKPOINTS.forEach(function (query) {
        var mql = window.matchMedia(query);
        var handler = function () {
          setTimeout(function () {
            var prev = stableRects.get(grid) || snapshot(grid);
            flipFromRects(grid, prev);
          }, 30);
        };
        if (typeof mql.addEventListener === "function") mql.addEventListener("change", handler);
        else if (typeof mql.addListener === "function") mql.addListener(handler);
      });
    });
  }

  /* app.js 的 DOMContentLoaded 先注册，本文件后注册，因此此时列表已渲染 */
  function boot() {
    watch(".tiles--list, .proj-grid");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      setTimeout(boot, 0);
    });
  } else {
    setTimeout(boot, 0);
  }

  window.layoutFlip = layoutFlip;
  window.layoutFlip.snapshot = snapshot;
  window.layoutFlip.watch = watch;
})();
