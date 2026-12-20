/* 全站脚本：主题 / 渲染 / 筛选 / TOC / 进度 / 复制 */
(function () {
  var S = window.SITE;
  var P = window.POSTS || [];

  /* ---------- 动效能力探测 ---------- */
  var mqReduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  function motionOK() { return !mqReduce.matches; }
  /* 跨文档视图过渡需 http(s) 同源；file:// 直开一律走入场/离场兜底 */
  var vtOK = location.protocol !== "file:" && "startViewTransition" in document;
  /* 同文档视图过渡（主题圆形扩散）不依赖网络与同源，file:// 也可用 */
  var vtSameDoc = "startViewTransition" in document;
  if (!vtOK) document.documentElement.classList.add("no-vt");

  /* ---------- 工具 ---------- */
  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function attr(s) {
    return esc(s).replace(/"/g, "&quot;");
  }
  function qs(name) {
    return new URLSearchParams(location.search).get(name);
  }
  function readingTime(md) {
    var n = md.replace(/[`*#>\-|\[\]()~]/g, "").length;
    return Math.max(1, Math.round(n / 350));
  }

  /* ---------- 主题 ---------- */
  function initTheme() {
    var btn = document.getElementById("theme-toggle");
    var order = ["system", "light", "dark"];
    var saved = localStorage.getItem("theme") || S.theme || "dark";
    var idx = Math.max(0, order.indexOf(saved));
    var icon = ["◐", "☀", "☾"];

    function apply() {
      var mode = order[idx];
      var dark = mode === "dark" || (mode === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
      document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
      if (btn) {
        btn.textContent = icon[idx];
        btn.setAttribute("data-mode", mode);
        btn.title = "主题：" + ({ system: "跟随系统", light: "浅色", dark: "深色" })[mode];
      }
      localStorage.setItem("theme", mode);
      document.dispatchEvent(new CustomEvent("fx:theme"));
    }
    apply();
    /* 降级路径：整页遮罩交叉淡化。旧做法（html.theme-anim * 逐元素过渡 5 个属性）
       每帧触发全页样式重算与重绘，明显卡顿；改为只动合成器 opacity 的遮罩，
       遮罩取旧主题页面底色淡入盖住 → 瞬时切主题 → 淡出露出新主题，视觉等效且流畅。 */
    var fadeTimers = [0, 0];
    function applyWithOverlay() {
      if (!motionOK()) { apply(); return; }
      try {
        var html = document.documentElement;
        var bg = getComputedStyle(html).backgroundColor;
        if (!bg || bg === "rgba(0, 0, 0, 0)" || bg === "transparent") {
          bg = getComputedStyle(document.body).backgroundColor;
        }
        if (!bg || bg === "rgba(0, 0, 0, 0)" || bg === "transparent") bg = "#faf9f6";
        var ov = document.createElement("div");
        ov.className = "theme-fade-ov";
        ov.style.background = bg;
        /* 脚本中断兜底：硬性 900ms 后强制移除，页面永不长期被盖住 */
        var removed = false;
        var remove = function () {
          if (removed) return;
          removed = true;
          clearTimeout(fadeTimers[0]); clearTimeout(fadeTimers[1]);
          if (ov.parentNode) ov.parentNode.removeChild(ov);
        };
        window.setTimeout(remove, 900);
        document.body.appendChild(ov);
        void ov.offsetWidth; /* 强制回流，确保淡入过渡生效 */
        ov.classList.add("on");
        fadeTimers[0] = setTimeout(function () {
          apply(); /* 被遮罩盖住时瞬时切换，无逐元素动画 */
          ov.classList.remove("on");
          fadeTimers[1] = setTimeout(remove, 220);
        }, 180);
      } catch (err) {
        apply();
      }
    }
    if (btn) {
      /* 圆形扩散换肤（View Transitions API，参照 theme-circle-reveal 规范）：
         换到深色：旧页截图铺底，新主题快照用 clip-path circle 从按钮圆心长大至最远屏幕角；
         换回浅色：反向，旧主题快照（深色）的圆收回按钮。
         不支持 VT / 减动效 / 转场进行中 → 降级为整页遮罩交叉淡化（流畅版）。 */
      var vtBusy = false;
      btn.addEventListener("click", function () {
        idx = (idx + 1) % order.length;
        if (!vtSameDoc || !motionOK() || vtBusy) { applyWithOverlay(); return; }
        var mode = order[idx];
        var dark = mode === "dark" || (mode === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
        var r = btn.getBoundingClientRect();
        var cx = r.left + r.width / 2;
        var cy = r.top + r.height / 2;
        var rad = Math.round(Math.hypot(Math.max(cx, window.innerWidth - cx), Math.max(cy, window.innerHeight - cy)));
        var html = document.documentElement;
        var prevDir = html.getAttribute("data-tcr-direction");
        html.setAttribute("data-tcr-direction", dark ? "dark" : "light");
        vtBusy = true;
        var restored = false;
        var restore = function () {
          if (restored) return;
          restored = true;
          vtBusy = false;
          if (prevDir === null) html.removeAttribute("data-tcr-direction");
          else html.setAttribute("data-tcr-direction", prevDir);
        };
        try {
          var t = document.startViewTransition(function () { apply(); });
          t.ready.then(function () {
            var small = "circle(0px at " + cx + "px " + cy + "px)";
            var large = "circle(" + rad + "px at " + cx + "px " + cy + "px)";
            var anim = html.animate(
              { clipPath: dark ? [small, large] : [large, small] },
              {
                duration: 600,
                easing: "cubic-bezier(0.4, 0, 0.2, 1)",
                pseudoElement: dark ? "::view-transition-new(root)" : "::view-transition-old(root)"
              }
            );
            return anim.finished.catch(function () {});
          }).catch(function () { /* 浏览器跳过截图：更新仍会完成，不另造动画 */ });
          t.finished.then(restore, restore);
        } catch (err) {
          restore();
          applyWithOverlay();
        }
      });
    }
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () {
      if (order[idx] === "system") applyWithOverlay();
    });
  }

  /* ---------- 页头 / 页脚 ---------- */
  // 详情页（post/search）没有直接对应的 nav 项，按 data-page 映射到所属栏目；
  // 无归属页面（如 404）返回 null，滑块将隐藏，避免小条回退到首页。
  function activeNavHref() {
    var page = document.body.getAttribute("data-page") || "";
    var map = {
      home: "index.html",
      posts: "posts.html",
      post: "posts.html",
      search: "posts.html",
      projects: "projects.html",
      about: "about.html",
      links: "links.html",
      contact: "contact.html"
    };
    if (Object.prototype.hasOwnProperty.call(map, page)) return map[page];
    // 兜底：兼容未标注 data-page 的页面，按文件名精确匹配
    var file = location.pathname.split("/").pop() || "index.html";
    for (var i = 0; i < S.nav.length; i++) {
      if (S.nav[i].href === file) return file;
    }
    return null;
  }
  function renderHeader() {
    var host = document.getElementById("site-header");
    if (!host) return;
    var activeHref = activeNavHref();
    var nav = S.nav.map(function (n) {
      var active = n.href === activeHref ? " active" : "";
      var egg = n.label === "关于" ? " data-about-egg" : "";
      return '<a href="' + n.href + '" class="' + active.trim() + '"' + egg + ">" + n.label + "</a>";
    }).join("");
    host.innerHTML =
      '<div class="header-inner">' +
      '<a class="brand" href="index.html">' +
      '<span class="brand-logo" aria-hidden="true"></span>' +
      '<span class="brand-name">' + esc(S.en.toUpperCase()) + '</span>' +
      '<span class="brand-slash">/</span><span class="brand-sub">' + esc(S.name) + "</span></a>" +
      '<nav class="site-nav">' + nav + "</nav>" +
      '<a class="theme-toggle github-link" href="https://github.com/Lee-Ja7" target="_blank" rel="noopener" title="GitHub 主页 · Lee-Ja7" aria-label="打开 GitHub 主页（新窗口）">' +
      '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.012 8.012 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>' +
      "</a>" +
      '<button class="theme-toggle" id="theme-toggle" type="button" title="切换主题">◐</button>' +
      "</div>";
    initTheme();
  }
  function renderFooter() {
    var host = document.getElementById("site-footer");
    if (!host) return;
    var year = new Date().getFullYear();
    host.innerHTML =
      '<div>© ' + S.since + "–" + year + " " + esc(S.author) + " · " + esc(S.motto) + "</div>" +
      '<div><a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener">' + esc(S.icp) + "</a>" +
      '<span class="sep">|</span><a href="feed.xml">RSS</a>' +
      '<span class="sep">|</span>用 HTML 手写，无构建' + "</div>";
  }

  /* ---------- 彩蛋：连续点击导航「关于」5 次 ---------- */
  function initAboutEgg() {
    var KEY = "egg:about-clicks";
    var TARGET = "https://tyy.qingfengstudio.cn/";
    var LIMIT = 5;

    function getCount() {
      try { return parseInt(sessionStorage.getItem(KEY) || "0", 10) || 0; } catch (err) { return 0; }
    }
    function setCount(n) {
      try { sessionStorage.setItem(KEY, String(n)); } catch (err) {}
    }
    function clearCount() {
      try { sessionStorage.removeItem(KEY); } catch (err) {}
    }

    document.addEventListener("click", function (e) {
      if (e.button !== 0 || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
      if (!a || (a.target && a.target !== "_self")) return;

      if (a.hasAttribute("data-about-egg")) {
        var next = getCount() + 1;
        if (next < LIMIT) {
          setCount(next);
          return;
        }
        clearCount();
        e.preventDefault();
        e.stopPropagation();
        window.location.href = TARGET;
        return;
      }

      /* 点了其他导航项就重新计数；页面外点击不影响 */
      if (a.closest(".site-nav")) clearCount();
    }, true);
  }

  /* ---------- 入场动画 ---------- */
  function initReveal() {
    var els = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) {
      els.forEach(function (e) { e.classList.add("in-view"); });
      return;
    }
    /* 先挂 rv 再开始观察：没有这个类时 .reveal 默认可见，
       就算观察器/巡检全失效，内容也不会停在透明态 */
    document.documentElement.classList.add("rv");
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in-view"); io.unobserve(en.target); }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -8% 0px" });
    els.forEach(function (e, i) {
      /* 错峰交给 CSS 的 calc(--i * --stagger)，JS 只写序号 */
      e.style.setProperty("--i", i % 8);
      io.observe(e);
    });
    /* 兜底：视口内的元素若因时序没被点亮，连续巡检几次后强制显示，避免正文空白 */
    var ticks = 0;
    var guard = setInterval(function () {
      var vh = window.innerHeight;
      els.forEach(function (e) {
        if (e.classList.contains("in-view")) return;
        var r = e.getBoundingClientRect();
        if (r.top < vh && r.bottom > 0) e.classList.add("in-view");
      });
      if (++ticks >= 5) clearInterval(guard);
    }, 700);
  }

  /* ---------- 通用：列表逐条淡入 ---------- */
  function animateList(el) {
    if (!el) return;
    el.classList.remove("list-enter");
    void el.offsetWidth;
    el.classList.add("list-enter");
  }

  /* ---------- 通用：文章卡片（anchor-hover-cards 原版 tile 结构） ---------- */
  /* 原版图标：terminal / film / globe / bars / scale / coin，含悬停微动画钩子 */
  var T_ICONS = [
    '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="2.75" y="4.25" width="18.5" height="15.5" rx="2.5"/><path class="icon__prompt" d="M7 9.5 9.75 12 7 14.5"/><path class="icon__cursor" d="M12.5 14.5h4.5"/></svg>',
    '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><defs><clipPath id="film-clip-' + Math.random().toString(36).slice(2, 8) + '"><rect x="2.75" y="3.5" width="18.5" height="17" rx="2.5"/></clipPath></defs><rect x="2.75" y="3.5" width="18.5" height="17" rx="2.5"/><path d="M7 3.5v17M17 3.5v17"/><g clip-path="url(#film-clip)"><g class="icon__strip"><path d="M4 5.625h1.5M4 9.875h1.5M4 14.125h1.5M4 18.375h1.5M4 22.625h1.5M4 26.875h1.5M4 31.125h1.5M4 35.375h1.5M18.5 5.625H20M18.5 9.875H20M18.5 14.125H20M18.5 18.375H20M18.5 22.625H20M18.5 26.875H20M18.5 31.125H20M18.5 35.375H20"/><path d="M7 20.5h10"/><path d="M10.75 9.75v4.5l3.5-2.25-3.5-2.25ZM10.75 26.75v4.5l3.5-2.25-3.5-2.25Z"/></g></g></svg>',
    '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M4.25 7.5h15.5M4.25 16.5h15.5"/><circle class="icon__meridian icon__meridian--a" cx="12" cy="12" r="9"/><circle class="icon__meridian icon__meridian--b" cx="12" cy="12" r="9"/><circle class="icon__meridian icon__meridian--c" cx="12" cy="12" r="9"/></svg>',
    '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 21h17"/><rect class="icon__bar" x="5.5" y="12.5" width="3" height="6.5" rx="0.75"/><rect class="icon__bar" x="10.5" y="8.5" width="3" height="10.5" rx="0.75"/><rect class="icon__bar" x="15.5" y="4.5" width="3" height="14.5" rx="0.75"/></svg>',
    '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect class="icon__core" x="10.25" y="10.25" width="3.5" height="3.5" rx="0.75"/><path class="icon__arrow icon__arrow--nw" d="M4 8.5V4h4.5M4 4l4.5 4.5"/><path class="icon__arrow icon__arrow--ne" d="M15.5 4H20v4.5M20 4l-4.5 4.5"/><path class="icon__arrow icon__arrow--sw" d="M4 15.5V20h4.5M4 20l4.5-4.5"/><path class="icon__arrow icon__arrow--se" d="M20 15.5V20h-4.5M20 20l-4.5-4.5"/></svg>',
    '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="2.75" y="6" width="18.5" height="12" rx="2"/><path d="M6.25 12h.01M17.75 12h.01"/><circle class="icon__coin" cx="12" cy="12" r="2.75"/></svg>'
  ];
  var T_ARROW = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3"/></svg>';
  var T_INDICATOR = '<div class="indicator" aria-hidden="true"><div class="indicator__base"></div><div class="indicator__tints">' +
    [0, 1, 2, 3, 4, 5].map(function (i) {
      return '<div class="indicator__tint indicator__tint--c' + i + '"></div>';
    }).join("") + "</div></div>";

  /* tile 卡片：area 用于首页网格（lead/a/b），列表页不传 */
  function postCard(p, idx, area) {
    var num = String(idx + 1).padStart(2, "0");
    var ci = idx % 6;
    var cat = S.categories.find(function (c) { return c.slug === p.category; });
    var art = "<b>" + esc(p.date) + "</b> " + esc(cat ? cat.name : "") + "\n" +
      "<i>" + readingTime(p.body) + " min</i>  <u>" +
      p.tags.slice(0, 3).map(function (t) { return "#" + esc(t); }).join(" ") + "</u>";
    var cls = "tile tile--c" + ci + (area ? " tile--" + area : "");
    var search = (p.title + " " + p.summary + " " + p.tags.join(" ") + " " +
      (cat ? cat.name : "") + " " + p.date).toLowerCase();
    return '<li class="' + cls + '"' +
      ' data-slug="' + attr(p.slug) + '"' +
      ' data-search="' + attr(search) + '">' +
      "<article>" +
      '<div class="tile__meta">' + T_ICONS[ci] + " <span>" + num + "</span></div>" +
      '<pre class="tile__art" aria-hidden="true">' + art + "</pre>" +
      '<div class="tile__body"><h2>' + esc(p.title) + "</h2><p>" + esc(p.summary) + "</p>" +
      '<a href="post.html?slug=' + encodeURIComponent(p.slug) + '">阅读全文' + T_ARROW + "</a>" +
      "</div></article></li>";
  }

  /* ---------- 首页 ---------- */
  function renderHome() {
    var sorted = P.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    var featured = document.getElementById("featured");

    if (featured) {
      var lead = sorted[0];
      var side = sorted.slice(1, 3);
      var html = '<ul class="tiles tiles--home">';

      if (lead) html += postCard(lead, 0, "lead");
      side.forEach(function (p, i) {
        html += postCard(p, i + 1, i === 0 ? "a" : "b");
      });

      html += "</ul>" + T_INDICATOR;
      featured.innerHTML = html;
      animateList(featured);
    }

    var year = document.getElementById("hero-year");
    if (year) year.textContent = new Date().getFullYear();

    /* HUD 状态行 */
    var sp = document.getElementById("stat-posts");
    if (sp) sp.textContent = String(P.length).padStart(2, "0");
    var st = document.getElementById("stat-tags");
    if (st) {
      var tagSet = {};
      P.forEach(function (p) { p.tags.forEach(function (t) { tagSet[t] = 1; }); });
      st.textContent = String(Object.keys(tagSet).length).padStart(2, "0");
    }
    var ss = document.getElementById("stat-since");
    if (ss) ss.textContent = S.since;
  }

  /* ---------- 列表页 ---------- */
  function renderList() {
    var tag = qs("tag"), cat = qs("cat"), q = qs("q");
    var input = document.getElementById("search-input");
    var list = document.getElementById("post-list");
    var count = document.getElementById("result-count");
    var tagCloud = document.getElementById("tag-cloud");
    var catBar = document.getElementById("cat-bar");

    if (tagCloud) {
      var counts = {};
      P.forEach(function (p) { p.tags.forEach(function (t) { counts[t] = (counts[t] || 0) + 1; }); });
      tagCloud.innerHTML = S.tags.filter(function (t) { return counts[t]; }).map(function (t) {
        return '<a class="tag' + (t === tag ? "" : " muted") + '" href="posts.html?tag=' + encodeURIComponent(t) + '">' + t + " · " + (counts[t] || 0) + "</a>";
      }).join("");
    }
    if (catBar) {
      catBar.innerHTML = '<a class="tag' + (!cat ? "" : " muted") + '" href="posts.html">全部</a>' +
        S.categories.map(function (c) {
          return '<a class="tag' + (c.slug === cat ? "" : " muted") + '" href="posts.html?cat=' + c.slug + '">' + c.name + "</a>";
        }).join("");
    }
    if (input && q) input.value = q;

    /* 全部卡片只渲染一次，筛选靠 hidden 切换；
       这样 layoutFlip 才能把留下的卡片滑到新位置、筛掉的卡片在原位淡出 */
    var sorted = P.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    var bySlug = {};
    sorted.forEach(function (p) { bySlug[p.slug] = p; });
    /* .indicator 必须紧跟 .tiles：ahc.css 用的是相邻兄弟选择器
       (.tiles:has(...) + .indicator)，中间插入 .empty 会让锚点指示板失效。
       故把 .empty 放到指示板之后，querySelector(".empty") 依然能取到。 */
    list.innerHTML = '<ul class="tiles tiles--list">' +
      sorted.map(function (p, i) { return postCard(p, i); }).join("") +
      '</ul>' + T_INDICATOR + '<div class="empty" hidden>没有匹配的文章</div>';

    var tiles = list.querySelector(".tiles");
    var empty = list.querySelector(".empty");
    var cards = tiles ? Array.prototype.slice.call(tiles.children).filter(function (el) {
      return el.classList.contains("tile");
    }) : [];
    var firstRun = true;

    function toggleCards() {
      var kw = (input ? input.value : q || "").trim().toLowerCase();
      var visible = 0;
      cards.forEach(function (card) {
        var p = bySlug[card.getAttribute("data-slug")];
        var show = !!p;
        if (show && cat && p.category !== cat) show = false;
        if (show && tag && p.tags.indexOf(tag) === -1) show = false;
        if (show && kw) {
          var hay = card.getAttribute("data-search") || "";
          if (hay.indexOf(kw) === -1) show = false;
        }
        card.hidden = !show;
        if (show) {
          visible++;
          var num = card.querySelector(".tile__meta span");
          if (num) num.textContent = String(visible).padStart(2, "0");
        }
      });
      if (empty) empty.hidden = visible > 0;
      if (count) count.textContent = visible;
    }

    function filter() {
      var isInitial = firstRun;
      var canFlip = !isInitial && window.layoutFlip && motionOK();
      if (canFlip) window.layoutFlip(tiles, toggleCards);
      else toggleCards();
      firstRun = false;
      if (isInitial) animateList(list); /* 首次入场保留原有错峰淡入 */
      if (input) {
        var kw = input.value.trim().toLowerCase();
        var u = new URL(location.href);
        if (kw) u.searchParams.set("q", kw); else u.searchParams.delete("q");
        history.replaceState(null, "", u);
      }
    }
    if (input) {
      var t = 0;
      input.addEventListener("input", function () {
        clearTimeout(t);
        t = setTimeout(filter, 90);
      });
    }
    filter();
  }

  /* ---------- 详情页 ---------- */
  function renderPost() {
    var slug = qs("slug");
    var p = P.find(function (x) { return x.slug === slug; }) || P[0];
    if (!p) { document.getElementById("post-body").innerHTML = '<div class="empty">文章不存在</div>'; return; }

    document.title = p.title + " · " + S.name;
    var cat = S.categories.find(function (c) { return c.slug === p.category; });

    var head = document.getElementById("post-head");
    if (head) {
      head.innerHTML =
        '<div class="meta-line">' +
        '<span class="index-chip">' + String(P.indexOf(p) + 1).padStart(2, "0") + "</span>" +
        "<span>" + p.date + "</span>" +
        (cat ? '<a class="tag" href="posts.html?cat=' + cat.slug + '">' + cat.name + "</a>" : "") +
        "<span>" + readingTime(p.body) + " 分钟</span>" +
        "</div>" +
        '<h1 class="hero-title" id="post-title">' + esc(p.title) + "</h1>" +
        '<p class="hero-intro reveal">' + esc(p.summary) + "</p>";
    }
    var tags = document.getElementById("post-tags");
    if (tags) {
      tags.innerHTML = p.tags.map(function (t) {
        return '<a class="tag" href="posts.html?tag=' + encodeURIComponent(t) + '">#' + esc(t) + "</a>";
      }).join("");
    }

    var body = document.getElementById("post-body");
    body.innerHTML = MD.render(p.body);
    body.className = "article-body";

    buildToc();
    initCopy();
    buildPager(p);
    initProgress();
  }

  function buildToc() {
    var toc = document.getElementById("toc");
    var body = document.getElementById("post-body");
    if (!toc || !body) return;
    var hs = body.querySelectorAll("h2, h3");
    if (hs.length < 2) { toc.style.display = "none"; return; }
    var items = [];
    hs.forEach(function (h, i) {
      h.id = h.id || ("s" + i);
      items.push('<a href="#' + h.id + '" class="lvl-' + h.tagName.toLowerCase().replace("h", "") + '" data-target="' + h.id + '">' + esc(h.textContent) + "</a>");
    });
    toc.innerHTML = '<button class="toc-toggle" type="button" aria-expanded="false">目录' +
      '<span class="toc-count">' + hs.length + "</span></button>" +
      '<div class="toc-title">目录</div>' + items.join("");

    var toggle = toc.querySelector(".toc-toggle");
    if (toggle) {
      toggle.addEventListener("click", function () {
        var open = toc.classList.toggle("open");
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
      });
      /* 手机上点完锚点自动收起 */
      toc.addEventListener("click", function (e) {
        if (e.target.tagName === "A" && window.innerWidth <= 900) {
          toc.classList.remove("open");
          toggle.setAttribute("aria-expanded", "false");
        }
      });
    }

    var links = toc.querySelectorAll("a");
    var map = {};
    hs.forEach(function (h, i) { map[h.id] = links[i]; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          links.forEach(function (l) { l.classList.remove("active"); });
          if (map[en.target.id]) map[en.target.id].classList.add("active");
        }
      });
    }, { rootMargin: "-20% 0px -70% 0px" });
    hs.forEach(function (h) { io.observe(h); });
  }

  function initCopy() {
    document.querySelectorAll(".code-block").forEach(function (block) {
      var btn = block.querySelector(".copy-btn");
      var code = block.querySelector("code");
      if (!btn || !code) return;
      btn.addEventListener("click", function () {
        var t = code.textContent;
        var done = function () {
          btn.textContent = "已复制";
          btn.classList.add("copied");
          setTimeout(function () { btn.textContent = "复制"; btn.classList.remove("copied"); }, 1200);
        };
        if (navigator.clipboard && window.isSecureContext) {
          navigator.clipboard.writeText(t).then(done).catch(function () { fallback(); });
        } else { fallback(); }
        function fallback() {
          var ta = document.createElement("textarea");
          ta.value = t; ta.style.position = "fixed"; ta.style.opacity = "0";
          document.body.appendChild(ta); ta.select();
          try { document.execCommand("copy"); done(); } catch (e) {}
          document.body.removeChild(ta);
        }
      });
    });
  }

  function buildPager(p) {
    var host = document.getElementById("pager");
    if (!host) return;
    var sorted = P.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    var i = sorted.findIndex(function (x) { return x.slug === p.slug; });
    var prev = sorted[i + 1], next = sorted[i - 1];
    host.innerHTML =
      (prev ? '<a href="post.html?slug=' + prev.slug + '"><span class="dir">← 上一篇</span>' + esc(prev.title) + "</a>" : "<span></span>") +
      (next ? '<a class="next" href="post.html?slug=' + next.slug + '"><span class="dir">下一篇 →</span>' + esc(next.title) + "</a>" : "<span></span>");
  }

  function initProgress() {
    var bar = document.getElementById("read-progress");
    if (!bar) return;
    var onScroll = function () {
      var h = document.documentElement;
      var max = h.scrollHeight - h.clientHeight;
      var r = max > 0 ? h.scrollTop / max : 0;
      bar.style.width = (r * 100).toFixed(2) + "%";
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* ---------- 关于页 ---------- */
  function renderAbout() {
    var intro = document.getElementById("intro-list");
    if (intro) {
      intro.innerHTML = S.intro.map(function (s) { return "<p>" + esc(s) + "</p>"; }).join("");
    }
    var catHost = document.getElementById("category-list");
    if (catHost) {
      catHost.innerHTML = S.categories.map(function (c) {
        return '<a class="card post-card reveal" href="posts.html?cat=' + c.slug + '">' +
          '<div class="title">' + esc(c.name) + "</div>" +
          '<div class="summary">' + esc(c.desc) + "</div></a>";
      }).join("");
    }
  }

  /* ---------- 友链页 ---------- */
  function renderLinks() {
    var host = document.getElementById("link-list");
    if (!host) return;
    host.innerHTML = S.links.map(function (l, i) {
      var ch = (l.name || "链").charAt(0);
      return '<div class="card link-card reveal"><span class="link-dot">' + esc(ch) + "</span>" +
        '<div><a href="' + l.url + '" target="_blank" rel="noopener">' + esc(l.name) + "</a>" +
        '<div class="summary" style="color:var(--muted);font-size:0.88rem">' + esc(l.desc) + "</div></div></div>";
    }).join("");
  }

  /* ---------- 联系页 ---------- */
  function renderContact() {
    var host = document.getElementById("contact-list");
    if (!host) return;
    host.innerHTML =
      '<div class="contact-item"><span class="k">邮箱</span><span><a href="mailto:' + esc(S.email) + '">' + esc(S.email) + "</a></span></div>" +
      '<div class="contact-item"><span class="k">GitHub</span><span><a href="' + esc(S.github) + '" target="_blank" rel="noopener">' + esc(S.github) + "</a></span></div>" +
      '<div class="contact-item"><span class="k">回复</span><span>通常 1–3 天</span></div>';
  }

  /* ---------- 搜索页 ---------- */
  function renderSearch() {
    var input = document.getElementById("search-input");
    var list = document.getElementById("post-list");
    if (input && list) {
      function run() {
        var kw = input.value.trim().toLowerCase();
        if (!kw) {
          list.innerHTML = '<div class="empty">输入关键词开始搜索</div>';
          animateList(list);
          return;
        }
        var rows = P.filter(function (p) {
          return (p.title + p.summary + p.tags.join(" ") + p.body).toLowerCase().indexOf(kw) > -1;
        });
        list.innerHTML = rows.length
          ? '<ul class="tiles tiles--list">' +
            rows.map(function (p, i) { return postCard(p, i); }).join("") +
            "</ul>" + T_INDICATOR
          : '<div class="empty">没有匹配的文章</div>';
        animateList(list);
      }
      var t = 0;
      input.addEventListener("input", function () {
        clearTimeout(t);
        t = setTimeout(run, 90);
      });
      run();
    }
  }

  /* ---------- 滚动反馈：顶栏阴影 + 回到顶部 ---------- */
  function initScrollUI() {
    var header = document.querySelector(".site-header");
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "to-top";
    btn.textContent = "↑";
    btn.title = "回到顶部";
    btn.setAttribute("aria-label", "回到顶部");
    document.body.appendChild(btn);

    var ticking = false;
    function update() {
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      if (header) header.classList.toggle("scrolled", y > 6);
      btn.classList.toggle("show", y > 520);
      ticking = false;
    }
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();

    btn.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: motionOK() ? "smooth" : "auto" });
    });
  }

  /* ---------- 离场过渡：无视图过渡能力时手动接管站内跳转 ---------- */
  function initPageLeave() {
    if (vtOK || !motionOK()) return;
    var leaving = false;
    document.addEventListener("click", function (e) {
      if (leaving || e.defaultPrevented) return;
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest ? e.target.closest("a[href]") : null;
      if (!a) return;
      if (a.target && a.target !== "_self") return;
      if (a.hasAttribute("download") || a.getAttribute("href").charAt(0) === "#") return;
      var url;
      try { url = new URL(a.href, location.href); } catch (err) { return; }
      if (url.protocol !== location.protocol) return;
      /* http(s) 下再校验同源；file:// 的 origin 恒为 null，比路径即可 */
      if ((url.protocol === "http:" || url.protocol === "https:") && url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      leaving = true;
      document.documentElement.classList.add("page-leave");
      setTimeout(function () { location.href = url.href; }, 110);
    });
    window.addEventListener("pageshow", function (ev) {
      if (ev.persisted) { leaving = false; document.documentElement.classList.remove("page-leave"); }
    });
  }

  /* ---------- 启动 ---------- */
  document.addEventListener("DOMContentLoaded", function () {
    renderHeader();
    initAboutEgg();
    renderFooter();
    var page = document.body.getAttribute("data-page");
    if (page === "home") renderHome();
    else if (page === "posts") renderList();
    else if (page === "post") renderPost();
    else if (page === "about") renderAbout();
    else if (page === "links") renderLinks();
    else if (page === "contact") renderContact();
    else if (page === "search") renderSearch();
    initReveal();
    initScrollUI();
    initPageLeave();
  });
})();
