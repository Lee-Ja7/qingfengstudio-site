/* ============================================================
   realtime-contrib.js — 热力图实时化
   每次打开页面从 GitHub 拉取真实贡献数据（经 CORS 友好的
   github-contributions-api.jogruber.de，数据与 github.com 端点一致）。
   成功 → 用真实数据重建热力图（总次数 / 月份轴 / updated 同步刷新）；
   失败或超时 → 不做任何改动，保留页面内静态热力图。
   ============================================================ */
(function () {
  "use strict";

  var USER = "Lee-Ja7";
  var API = "https://github-contributions-api.jogruber.de/v4/" + USER + "?y=last";
  var TIMEOUT_MS = 6000;
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function $(sel) { return document.querySelector(sel); }

  function render(data) {
    var section = $(".contributions");
    if (!section || !data || !data.contributions || !data.contributions.length) return;

    var days = data.contributions;
    var first = new Date(days[0].date + "T00:00:00Z");
    // 对齐到周日（周日=0）
    var start = new Date(first);
    start.setUTCDate(start.getUTCDate() - start.getUTCDay());
    var last = new Date(days[days.length - 1].date + "T00:00:00Z");
    var end = new Date(last);
    end.setUTCDate(end.getUTCDate() + (6 - end.getUTCDay()));
    var cols = Math.round((end - start) / 86400000 / 7) + 1;

    var byDate = {};
    days.forEach(function (d) { byDate[d.date] = d; });

    var cells = [];
    var months = [];
    var seenMonth = null;
    var total = 0;
    var cur = new Date(start);
    var col = 0;
    while (cur <= end) {
      for (var row = 0; row < 7; row++) {
        var iso = cur.toISOString().slice(0, 10);
        var rec = byDate[iso];
        if (rec) {
          total += rec.count;
          cells.push(
            '<span class="contribution-cell level-' + rec.level + '" style="grid-column:' + (col + 1) +
            ';grid-row:' + (row + 1) + '" title="' + iso + ": " + rec.count + ' contributions"></span>'
          );
        }
        cur.setUTCDate(cur.getUTCDate() + 1);
      }
      // 月份轴：该列首格跨入新月份时打标
      var colStart = new Date(start);
      colStart.setUTCDate(start.getUTCDate() + col * 7);
      var m = colStart.getUTCMonth();
      if (m !== seenMonth) {
        months.push('<span style="grid-column:' + (col + 1) + '">' + MON[m] + "</span>");
        seenMonth = m;
      }
      col++;
    }
    if (col > 54) return; // 异常数据防御

    var updated = days[days.length - 1].date;

    var chart = section.querySelector(".contribution-chart");
    var monthsEl = section.querySelector(".contribution-months");
    if (!chart || !monthsEl) return;
    chart.innerHTML = cells.join("");
    chart.setAttribute("aria-label", "过去一年共 " + total + " 次 GitHub contribution");
    monthsEl.innerHTML = months.join("");

    var heading = section.querySelector(".contributions-heading strong");
    if (heading) heading.textContent = String(total);

    var foot = section.querySelector(".contribution-footer span");
    if (foot) foot.textContent = "updated " + updated;

    section.setAttribute("data-realtime", "ok");
  }

  function load() {
    var ctrl = ("AbortController" in window) ? new AbortController() : null;
    var timer = ctrl ? window.setTimeout(function () { ctrl.abort(); }, TIMEOUT_MS) : window.setTimeout(function () {}, TIMEOUT_MS);

    fetch(API, ctrl ? { signal: ctrl.signal } : {})
      .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error(String(r.status))); })
      .then(function (data) {
        window.clearTimeout(timer);
        render(data);
      })
      .catch(function () {
        // 拉取失败：保留静态热力图，不做任何改动
        window.clearTimeout(timer);
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", load);
  } else {
    load();
  }
})();
