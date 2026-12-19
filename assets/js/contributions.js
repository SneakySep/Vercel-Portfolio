/* GitHub contribution activity: builds the calendar on about.html. */
(function(){
"use strict";

var card = document.querySelector("[data-gh]");
if(!card) return;

var summaryEl = card.querySelector("[data-gh-summary]");
var summaryTextEl = card.querySelector("[data-gh-summary-text]");
var totalEl = card.querySelector("[data-gh-total]");
var loadingEl = card.querySelector("[data-gh-loading]");
var figureEl = card.querySelector("[data-gh-figure]");
var fallbackEl = card.querySelector("[data-gh-fallback]");
var monthsEl = card.querySelector("[data-gh-months]");
var gridEl = card.querySelector("[data-gh-grid]");
var scrollEl = card.querySelector(".gh-scroll");
var syncEl = card.querySelector("[data-gh-sync]");
var tipEl = card.querySelector("[data-gh-tip]");
var liveEl = card.querySelector("[data-gh-live]");

var DAY_MS = 86400000;
var WEEKS = 53;
var MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

if(!summaryEl || !summaryTextEl || !totalEl || !loadingEl || !figureEl || !fallbackEl ||
   !monthsEl || !gridEl || !scrollEl || !syncEl || !tipEl || !liveEl) return;

card.setAttribute("aria-busy", "true");

function pad2(n){ return n < 10 ? "0" + n : String(n); }
function dateKey(date){
  return date.getUTCFullYear() + "-" + pad2(date.getUTCMonth() + 1) + "-" + pad2(date.getUTCDate());
}
function parseDate(key){
  var parts = key.split("-");
  return new Date(Date.UTC(+parts[0], +parts[1] - 1, +parts[2]));
}
function addDays(date, amount){
  return new Date(date.getTime() + amount * DAY_MS);
}
function formatDate(date){
  return date.toLocaleDateString("en-GB", {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC"
  });
}
function localTodayKey(){
  var now = new Date();
  return now.getFullYear() + "-" + pad2(now.getMonth() + 1) + "-" + pad2(now.getDate());
}
function levelThresholds(days){
  var max = 0;
  days.forEach(function(day){ if(day.c > max) max = day.c; });
  if(!max) return [0, 0, 0];

  var thresholds = [Math.ceil(max * .25), Math.ceil(max * .5), Math.ceil(max * .75)];
  for(var i = 1; i < thresholds.length; i++){
    if(thresholds[i] <= thresholds[i - 1]) thresholds[i] = thresholds[i - 1] + 1;
  }
  return thresholds;
}

function levelFor(count, thresholds){
  if(!count) return 0;
  if(count <= thresholds[0]) return 1;
  if(count <= thresholds[1]) return 2;
  if(count <= thresholds[2]) return 3;
  return 4;
}

function normalise(payload){
  if(!payload || !Array.isArray(payload.days)) throw new Error("Missing days array.");

  var seen = Object.create(null);
  var days = [];
  payload.days.forEach(function(item){
    var key = item && item.d;
    var count = Number(item && item.c);
    if(typeof key !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return;
    if(!isFinite(count) || count < 0) return;
    if(seen[key]) return;
    seen[key] = true;
    days.push({ d: key, c: Math.round(count) });
  });

  if(!days.length) throw new Error("No valid contribution days.");

  days.sort(function(a, b){ return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });

  var total = Number(payload.total);
  if(!isFinite(total) || total < 0){
    total = days.reduce(function(sum, day){ return sum + day.c; }, 0);
  }

  return {
    days: days,
    total: total,
    scope: payload.scope === "all" ? "all" : "public",
    updated: payload.updated || ""
  };
}

function describeCell(cell){
  var key = cell && cell.getAttribute("data-date");
  var count = Number(cell && cell.getAttribute("data-count"));
  if(!key || !isFinite(count)) return "";
  return (count === 1 ? "1 contribution" : count + " contributions") +
    " · " + formatDate(parseDate(key));
}

function hideTip(){
  tipEl.classList.remove("on", "below");
  tipEl.style.left = "";
  tipEl.style.top = "";
  tipEl.textContent = "";
}

function showTip(cell){
  var text = describeCell(cell);
  if(!text){ hideTip(); return; }

  var plot = tipEl.parentNode;
  var cellRect = cell.getBoundingClientRect();
  var plotRect = plot.getBoundingClientRect();

  tipEl.classList.remove("on");
  tipEl.textContent = text;

  var width = tipEl.offsetWidth;
  var left = cellRect.left - plotRect.left + cellRect.width / 2;
  left = Math.max(width / 2 + 2, Math.min(left, plotRect.width - width / 2 - 2));

  var top = cellRect.top - plotRect.top - 7;
  var below = top - tipEl.offsetHeight < 0;
  if(below) top = cellRect.bottom - plotRect.top + 7;

  tipEl.style.left = left + "px";
  tipEl.style.top = top + "px";
  tipEl.classList.toggle("below", below);
  tipEl.classList.add("on");
}

var dayCells = [];
var activeCell = null;
var suppressHideUntil = 0;

function ensureCellVisible(cell){
  var cellRect = cell.getBoundingClientRect();
  var scrollRect = scrollEl.getBoundingClientRect();
  var margin = 20;
  if(cellRect.left < scrollRect.left + margin){
    suppressHideUntil = Date.now() + 180;
    scrollEl.scrollLeft -= (scrollRect.left + margin - cellRect.left);
  } else if(cellRect.right > scrollRect.right - margin){
    suppressHideUntil = Date.now() + 180;
    scrollEl.scrollLeft += (cellRect.right - scrollRect.right + margin);
  }
}

function announce(text){
  if(liveEl.textContent === text){
    liveEl.textContent = "";
    setTimeout(function(){ liveEl.textContent = text; }, 30);
  } else {
    liveEl.textContent = text;
  }
}

function selectDay(cell, announceIt){
  if(!cell) return;
  if(activeCell && activeCell !== cell) activeCell.classList.remove("is-active");
  activeCell = cell;
  cell.classList.add("is-active");
  ensureCellVisible(cell);
  showTip(cell);
  if(announceIt) announce(describeCell(cell));
}

function clearSelection(){
  if(activeCell) activeCell.classList.remove("is-active");
  activeCell = null;
  hideTip();
}

function render(data){
  var first = parseDate(data.days[0].d);
  var last = parseDate(data.days[data.days.length - 1].d);
  var end = addDays(last, 6 - last.getUTCDay());
  var start = addDays(end, -(WEEKS * 7 - 1));
  var today = localTodayKey();

  var lookup = Object.create(null);
  data.days.forEach(function(day){ lookup[day.d] = day.c; });
  var thresholds = levelThresholds(data.days);

  dayCells = [];
  activeCell = null;
  hideTip();
  liveEl.textContent = "";

  var cells = document.createDocumentFragment();
  var monthLabels = new Array(WEEKS);
  monthLabels[0] = MONTHS[start.getUTCMonth()];

  for(var week = 0; week < WEEKS; week++){
    for(var row = 0; row < 7; row++){
      var date = addDays(start, week * 7 + row);
      var key = dateKey(date);
      var future = date.getTime() > last.getTime();
      var cell = document.createElement("span");

      cell.className = "gh-day";
      cell.setAttribute("aria-hidden", "true");

      if(future){
        cell.setAttribute("data-level", "0");
        cell.setAttribute("data-future", "true");
      } else {
        var count = Object.prototype.hasOwnProperty.call(lookup, key) ? lookup[key] : 0;
        cell.setAttribute("data-level", String(levelFor(count, thresholds)));
        cell.setAttribute("data-date", key);
        cell.setAttribute("data-count", String(count));
        if(key === today) cell.className += " is-today";
        dayCells.push(cell);
      }

      cells.appendChild(cell);

      if(!future && date.getUTCDate() === 1){
        monthLabels[week] = MONTHS[date.getUTCMonth()];
      }
    }
  }

  /* A month label in the final column would spill past the card edge. */
  monthLabels[WEEKS - 1] = "";

  monthsEl.textContent = "";
  for(var labelWeek = 0; labelWeek < WEEKS; labelWeek++){
    var label = document.createElement("span");
    label.className = "gh-month";
    if(monthLabels[labelWeek]) label.textContent = monthLabels[labelWeek];
    monthsEl.appendChild(label);
  }

  gridEl.textContent = "";
  gridEl.appendChild(cells);

  var allScope = data.scope === "all";
  totalEl.textContent = String(data.total);
  summaryTextEl.textContent = (allScope ? "public and private " : "public ") +
    "contributions in the last 12 months.";

  var overview =
    "GitHub contribution heatmap for the last 12 months: " + data.total + " " +
    (allScope ? "public and private " : "public ") + "contributions from " +
    formatDate(first) + " to " + formatDate(last) + ".";
  gridEl.setAttribute("aria-label", overview);
  scrollEl.setAttribute(
    "aria-label",
    overview + " Use the left and right arrow keys to move by week, up and down by day; Home and End jump to the oldest and newest days."
  );

  var updated = data.updated ? new Date(data.updated) : null;
  if(updated && !isNaN(updated.getTime())){
    syncEl.textContent = "Updated " + updated.toLocaleDateString("en-GB", {
      day: "numeric", month: "short", year: "numeric", timeZone: "UTC"
    });
  } else {
    syncEl.textContent = "Synced from GitHub";
  }
  syncEl.parentNode.setAttribute(
    "title",
    "Contribution data from " + formatDate(first) + " to " + formatDate(last)
  );

  summaryEl.hidden = false;
  loadingEl.hidden = true;
  figureEl.hidden = false;
  card.setAttribute("aria-busy", "false");
  card.setAttribute("data-state", "ready");

  requestAnimationFrame(function(){
    if(scrollEl.scrollWidth > scrollEl.clientWidth + 1){
      scrollEl.scrollLeft = scrollEl.scrollWidth;
    }
    updateEdges();
  });
}

function fail(error){
  if(window.console && console.warn){
    console.warn("Contribution activity could not load:", error);
  }
  loadingEl.hidden = true;
  summaryEl.hidden = true;
  figureEl.hidden = true;
  fallbackEl.hidden = false;
  card.setAttribute("aria-busy", "false");
  card.setAttribute("data-state", "error");
}

/* Tooltip + scroll behaviour */
gridEl.addEventListener("pointerover", function(event){
  var cell = event.target;
  if(!cell || !cell.classList || !cell.classList.contains("gh-day")) return;
  if(cell.getAttribute("data-future") === "true"){ hideTip(); return; }
  showTip(cell);
});
gridEl.addEventListener("pointerleave", hideTip);

var stickToEnd = true;
function updateEdges(){
  var max = scrollEl.scrollWidth - scrollEl.clientWidth;
  scrollEl.classList.toggle("can-left", scrollEl.scrollLeft > 2);
  scrollEl.classList.toggle("can-right", scrollEl.scrollLeft < max - 2);
}
scrollEl.addEventListener("scroll", function(){
  stickToEnd = scrollEl.scrollLeft + scrollEl.clientWidth >= scrollEl.scrollWidth - 2;
  updateEdges();
  if(Date.now() > suppressHideUntil) hideTip();
}, { passive: true });
scrollEl.addEventListener("keydown", function(event){
  if(event.altKey || event.ctrlKey || event.metaKey) return;
  var key = event.key;
  if(key === "Escape"){
    if(activeCell) clearSelection();
    return;
  }
  if(!dayCells.length) return;
  var idx = activeCell ? dayCells.indexOf(activeCell) : dayCells.length - 1;
  if(idx < 0) idx = dayCells.length - 1;
  var next = idx;
  if(key === "ArrowLeft") next = idx - 7;
  else if(key === "ArrowRight") next = idx + 7;
  else if(key === "ArrowUp") next = idx - 1;
  else if(key === "ArrowDown") next = idx + 1;
  else if(key === "Home") next = 0;
  else if(key === "End") next = dayCells.length - 1;
  else if(key === "PageUp") next = idx - 28;
  else if(key === "PageDown") next = idx + 28;
  else return;
  event.preventDefault();
  if(next < 0) next = 0;
  if(next >= dayCells.length) next = dayCells.length - 1;
  selectDay(dayCells[next], true);
});
scrollEl.addEventListener("blur", function(){
  if(activeCell) clearSelection();
  else hideTip();
});
window.addEventListener("resize", function(){
  if(stickToEnd) scrollEl.scrollLeft = scrollEl.scrollWidth;
  updateEdges();
  hideTip();
});

/* Fetch the same-origin JSON written by the daily GitHub Action. */
if(!window.fetch || !window.Promise){
  fail(new Error("Fetch API unavailable."));
  return;
}

var controller = null;
try{ controller = new AbortController(); }catch(error){ controller = null; }
var timer = controller ? setTimeout(function(){ controller.abort(); }, 12000) : null;

fetch("assets/data/contributions.json", {
  cache: "no-cache",
  signal: controller ? controller.signal : undefined
})
  .then(function(response){
    if(!response.ok) throw new Error("HTTP " + response.status);
    return response.json();
  })
  .then(function(payload){ render(normalise(payload)); })
  .catch(fail)
  .finally(function(){ if(timer) clearTimeout(timer); });
})();
