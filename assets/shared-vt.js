/* ============================================================
   shared-vt.js — 无缝跨页过渡的生命周期管理（路线 A）
   依赖：page-transition.css 的 @view-transition{navigation:auto}

   三件事：
   ① 出站：点击文章卡片时，捕获阶段给目标卡片的标题打临时名
      post-hero，并把 slug 写入 sessionStorage（跨文档传递）。
   ② 入站：首帧前读取标记，给 html 挂 data-shared-vt（让 CSS 生效），
      并等 app.js 渲染出 #post-title 后给它打同名 post-hero，
      浏览器据此在两页快照间做几何形变。
   ③ 入站：写 suppress 标记，donglang-fx.js 读取后跳过入场动画重播，
      避免快照拍到 opacity:0 → 过渡结束后突然冒出。

   健壮性：
   - 任何标记用完即删，避免影响下一次导航 / 主题换肤。
   - 无 View Transitions / reduced-motion 时只打标记不动画，退化为普通换页。
   - 脚本不执行时，CSS 默认不挂 data-shared-vt，页面一切照旧。
   ============================================================ */
(function () {
  "use strict";

  var html = document.documentElement;
  var K_HERO = "svt-hero";      // 出站写：被点卡片的 slug
  var K_ARRIVE = "svt-arrive";  // 出站写：本次是站内 hero 导航
  var HERO_NAME = "post-hero";

  var canVT = typeof document.startViewTransition === "function";
  var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  /* 暴露给 donglang-fx.js 读取：到达页是否抑制入场动画 */
  window.__SHARED_VT__ = {
    suppressEntrance: false,
    heroSlug: null,
    didActivate: false   // 诊断：入站逻辑是否执行过（cleanup 不清除）
  };

  function get(k) {
    try { return sessionStorage.getItem(k); } catch (err) { return null; }
  }
  function set(k, v) {
    try { sessionStorage.setItem(k, v); } catch (err) {}
  }
  function remove(k) {
    try { sessionStorage.removeItem(k); } catch (err) {}
  }

  function plainClick(e) {
    return e.button === 0 && !e.defaultPrevented &&
      !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
  }

  function articleSlugFromHref(href) {
    var m = /post\.html\?slug=([^&?#]+)/.exec(href || "");
    if (!m) return null;
    try { return decodeURIComponent(m[1]); } catch (err) { return m[1]; }
  }

  function sameOriginPage(href) {
    if (!href || href.charAt(0) === "#") return false;
    var url;
    try { url = new URL(href, location.href); } catch (err) { return false; }
    if (url.origin !== location.origin) return false;
    if (/\.(xml|pdf|png|jpe?g|svg|zip)$/i.test(url.pathname)) return false;
    return url.pathname !== location.pathname || url.search !== location.search;
  }

  /* ① 出站：捕获阶段，早于导航发生。
     所有同源站内链接 → 固定层配对 + 到达标记（每个页面无缝切换）；
     文章卡片额外 → hero 接续名 + slug。 */
  document.addEventListener("click", function (e) {
    if (!plainClick(e)) return;
    var link = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!link) return;
    if (link.target && link.target !== "_self") return;
    if (link.hasAttribute("download") || link.hasAttribute("data-about-egg")) return;
    var href = link.getAttribute("href") || "";
    if (!sameOriginPage(href)) return;

    /* 固定层：出站页打 app-header / app-footer 名，
       与入站页 CSS 同名配对，跨 VT 时 morph 保持原地不动。
       主题换肤点的是按钮（非链接），不经过本监听，常驻层仍参与 root 圆形扩散。 */
    var header = document.querySelector(".site-header");
    var footer = document.querySelector(".site-footer");
    if (header) header.style.viewTransitionName = "app-header";
    if (footer) footer.style.viewTransitionName = "app-footer";

    set(K_ARRIVE, "1");

    /* hero 接续：仅文章卡片，打唯一名并传 slug */
    var slug = articleSlugFromHref(href);
    if (!slug) return;
    var tile = link.closest(".tile, .post-card");
    var titleEl = tile ? (tile.querySelector("h2") || tile.querySelector(".post-title") || tile.querySelector("h3")) : null;
    if (titleEl) titleEl.style.viewTransitionName = HERO_NAME;
    set(K_HERO, slug);
  }, true);

  /* 主题换肤隔离：即使到达页的兜底 cleanup 尚未执行，
     用户点主题按钮时也先移除共享元素命名，确保圆形扩散仍作用于整页 root。 */
  document.addEventListener("click", function (e) {
    var btn = e.target && e.target.closest ? e.target.closest("#theme-toggle") : null;
    if (!btn) return;
    html.removeAttribute("data-shared-vt");
    var header = document.querySelector(".site-header");
    var footer = document.querySelector(".site-footer");
    var title = document.getElementById("post-title");
    if (header) header.style.viewTransitionName = "";
    if (footer) footer.style.viewTransitionName = "";
    if (title) title.style.viewTransitionName = "";
  }, true);

  /* ② ③ 入站：首帧前同步执行（脚本放 head） */
  var arrive = get(K_ARRIVE) === "1";
  var heroSlug = get(K_HERO);

  remove(K_ARRIVE);
  remove(K_HERO);

  if (arrive) {
    window.__SHARED_VT__.suppressEntrance = true;
    window.__SHARED_VT__.didActivate = true;
    if (heroSlug) window.__SHARED_VT__.heroSlug = heroSlug;

    if (canVT && !reduce) html.setAttribute("data-shared-vt", "");

    /* hero 接续：等 app.js 渲染出标题后打同名（仅文章卡片导航 + VT 可用） */
    if (heroSlug && canVT && !reduce) {
      var tries = 0;
      function bindHero() {
        var title = document.getElementById("post-title") ||
          document.querySelector("#post-head h1");
        if (title) {
          title.style.viewTransitionName = HERO_NAME;
          return;
        }
        if (++tries < 60) requestAnimationFrame(bindHero);
      }
      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", bindHero, { once: true });
      } else {
        bindHero();
      }
    }

    /* 过渡结束后清理标记与临时名，避免影响主题换肤 / 后续导航 */
    function cleanup() {
      html.removeAttribute("data-shared-vt");
      var title = document.getElementById("post-title");
      if (title) title.style.viewTransitionName = "";
      var header = document.querySelector(".site-header");
      var footer = document.querySelector(".site-footer");
      if (header) header.style.viewTransitionName = "";
      if (footer) footer.style.viewTransitionName = "";
      window.__SHARED_VT__.heroSlug = null;
      /* 过渡结束后恢复入场动画：交互后的筛选/重渲染仍要错峰淡入 */
      window.__SHARED_VT__.suppressEntrance = false;
    }
    if (canVT && !reduce) {
      window.addEventListener("pagereveal", function (e) {
        if (!e.viewTransition) return;
        try { e.viewTransition.finished.then(cleanup, cleanup); }
        catch (err) { cleanup(); }
      }, { once: true });
      /* 兜底：pagereveal 未触发（如直接刷新带残留标记）时延时清理。
         最长 morph 为 380ms，留一倍余量后及时恢复主题换肤。 */
      setTimeout(cleanup, 800);
    } else {
      setTimeout(cleanup, 0);
    }
  }
})();
