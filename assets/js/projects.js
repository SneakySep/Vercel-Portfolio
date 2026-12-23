/* Project screenshot viewer for projects.html.
   Progressive enhancement: every thumbnail stays a real link to the image,
   so modifier-clicks and no-JS visitors keep the raw-image fallback. */
(function(){
"use strict";

var rows = document.querySelectorAll("details.res-row");
if(!rows.length) return;

var projects = [];
var projectById = {};

rows.forEach(function(row){
  var shotsWrap = row.querySelector(".shots");
  if(!shotsWrap) return;
  var links = shotsWrap.querySelectorAll(".shot a[href]");
  if(!links.length) return;

  var idxEl = row.querySelector(".idx");
  var titleEl = row.querySelector(".res-head .t");
  var project = {
    id: row.id,
    idx: idxEl ? idxEl.textContent.trim() : "",
    title: titleEl ? titleEl.textContent.trim() : "Project",
    wide: shotsWrap.classList.contains("wide"),
    shots: []
  };

  links.forEach(function(a){
    var img = a.querySelector("img");
    var cap = a.querySelector("span");
    project.shots.push({
      href: a.getAttribute("href"),
      alt: img ? (img.getAttribute("alt") || "") : "",
      caption: cap ? cap.textContent.replace(/[\u2197\u2192]/g, "").trim() : (img ? img.alt : "Screenshot")
    });
  });

  var pIndex = projects.length;
  projects.push(project);
  if(project.id) projectById[project.id] = pIndex;
  shotsWrap.classList.add("sv-ready");

  links.forEach(function(a, i){
    var label = a.getAttribute("aria-label");
    if(label){
      a.setAttribute("aria-label",
        label.replace(/^Open /, "View ").replace(/ in a new tab$/i, "") + " in the project viewer");
    }
    a.setAttribute("aria-haspopup", "dialog");
    a.addEventListener("click", function(e){
      if(e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      openViewer(pIndex, i, a);
    });
  });
});

if(!projects.length) return;

/* Extra screenshot triggers elsewhere on the page, such as the lead card image. */
document.querySelectorAll("[data-viewer-target]").forEach(function(trigger){
  var target = (trigger.getAttribute("data-viewer-target") || "").replace(/^#/, "");
  var pIndex = projectById[target];
  if(pIndex === undefined) return;

  var project = projects[pIndex];
  var href = trigger.getAttribute("href");
  var shotIndex = 0;
  if(href){
    for(var i = 0; i < project.shots.length; i++){
      if(project.shots[i].href === href){ shotIndex = i; break; }
    }
  }

  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.addEventListener("click", function(e){
    if(e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    openViewer(pIndex, shotIndex, trigger);
  });
});

/* ---------- dialog shell ---------- */
var dlg = document.createElement("dialog");
dlg.className = "shot-viewer";
dlg.id = "shotViewer";
dlg.setAttribute("aria-labelledby", "svTitle");
dlg.innerHTML =
  '<div class="sv-box">' +
    '<header class="sv-head">' +
      '<div class="sv-id">' +
        '<span class="sv-idx" aria-hidden="true"></span>' +
        '<h2 class="sv-title" id="svTitle"></h2>' +
      '</div>' +
      '<div class="sv-actions">' +
        '<a class="sv-open" target="_blank" rel="noopener noreferrer">Open original<span aria-hidden="true"> ↗</span></a>' +
        '<button type="button" class="sv-close" aria-label="Close screenshot viewer">✕</button>' +
      '</div>' +
    '</header>' +
    '<div class="sv-tabs" role="group" aria-label="Choose screenshot"></div>' +
    '<div class="sv-stage">' +
      '<button type="button" class="sv-nav sv-prev" aria-label="Previous screenshot"><span aria-hidden="true">‹</span></button>' +
      '<figure class="sv-frame">' +
        '<div class="sv-frame-bar" aria-hidden="true"><span class="sv-dot"></span><span class="sv-frame-label"></span></div>' +
        '<img class="sv-img" alt="" decoding="async">' +
      '</figure>' +
      '<button type="button" class="sv-nav sv-next" aria-label="Next screenshot"><span aria-hidden="true">›</span></button>' +
    '</div>' +
    '<div class="sv-foot">' +
      '<span class="sv-caption"></span>' +
      '<span class="sv-count" aria-live="polite"></span>' +
      '<span class="sv-keys" aria-hidden="true">← → switch · Esc close</span>' +
    '</div>' +
  '</div>';
document.body.appendChild(dlg);

var idxEl = dlg.querySelector(".sv-idx");
var titleEl = dlg.querySelector(".sv-title");
var openLink = dlg.querySelector(".sv-open");
var closeBtn = dlg.querySelector(".sv-close");
var tabsEl = dlg.querySelector(".sv-tabs");
var prevBtn = dlg.querySelector(".sv-prev");
var nextBtn = dlg.querySelector(".sv-next");
var stageEl = dlg.querySelector(".sv-stage");
var frameEl = dlg.querySelector(".sv-frame");
var barEl = dlg.querySelector(".sv-frame-bar");
var frameLabel = dlg.querySelector(".sv-frame-label");
var imgEl = dlg.querySelector(".sv-img");
var captionEl = dlg.querySelector(".sv-caption");
var countEl = dlg.querySelector(".sv-count");

var current = {project:null, index:0, trigger:null};
var preloaded = {};

/* ---------- render ---------- */
function preload(shots, i){
  var n = shots.length;
  if(n < 2) return;
  [i - 1, i + 1].forEach(function(k){
    var shot = shots[(k + n) % n];
    if(shot && !preloaded[shot.href]){
      preloaded[shot.href] = true;
      var im = new Image();
      im.src = shot.href;
    }
  });
}

function render(){
  var p = current.project;
  if(!p) return;
  var shots = p.shots;
  var n = shots.length;
  var i = Math.min(Math.max(current.index, 0), n - 1);
  current.index = i;
  var shot = shots[i];

  imgEl.src = shot.href;
  imgEl.alt = shot.alt;
  frameLabel.textContent = shot.caption;
  captionEl.textContent = shot.caption;
  countEl.textContent = (i + 1) + " / " + n;
  openLink.href = shot.href;
  openLink.setAttribute("aria-label", "Open " + shot.caption + " screenshot in a new tab");

  for(var t = 0; t < tabsEl.children.length; t++){
    tabsEl.children[t].setAttribute("aria-pressed", t === i ? "true" : "false");
  }
  preload(shots, i);
}

function step(delta){
  var p = current.project;
  if(!p || p.shots.length < 2) return;
  current.index = (current.index + delta + p.shots.length) % p.shots.length;
  render();
}

function goTo(index){
  var p = current.project;
  if(!p) return;
  current.index = Math.min(Math.max(index, 0), p.shots.length - 1);
  render();
}

function buildTabs(p){
  tabsEl.innerHTML = "";
  p.shots.forEach(function(shot, i){
    var b = document.createElement("button");
    b.type = "button";
    b.className = "sv-tab";
    b.textContent = shot.caption;
    b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", function(){ goTo(i); });
    tabsEl.appendChild(b);
  });
  tabsEl.hidden = p.shots.length < 2;
}

/* ---------- open / close ---------- */
function openViewer(pIndex, shotIndex, trigger){
  var p = projects[pIndex];
  if(!p) return;
  current.project = p;
  current.index = shotIndex;
  current.trigger = trigger || null;

  idxEl.textContent = p.idx;
  titleEl.textContent = p.title;

  frameEl.classList.toggle("is-wide", !!p.wide);
  frameEl.classList.toggle("is-phone", !p.wide);
  dlg.classList.toggle("is-phone-view", !p.wide);
  barEl.hidden = !p.wide;

  var multi = p.shots.length > 1;
  prevBtn.hidden = !multi;
  nextBtn.hidden = !multi;

  buildTabs(p);
  render();

  if(!dlg.open){
    dlg.showModal();
    document.body.classList.add("modal-open");
    closeBtn.focus();
  }
}

function closeViewer(){
  if(dlg.open) dlg.close();
}

closeBtn.addEventListener("click", closeViewer);
dlg.addEventListener("click", function(e){ if(e.target === dlg) closeViewer(); });
prevBtn.addEventListener("click", function(){ step(-1); });
nextBtn.addEventListener("click", function(){ step(1); });

dlg.addEventListener("keydown", function(e){
  if(e.altKey || e.ctrlKey || e.metaKey) return;
  if(e.key === "ArrowLeft"){ e.preventDefault(); step(-1); }
  else if(e.key === "ArrowRight"){ e.preventDefault(); step(1); }
  else if(e.key === "Home"){ e.preventDefault(); goTo(0); }
  else if(e.key === "End" && current.project){ e.preventDefault(); goTo(current.project.shots.length - 1); }
});

dlg.addEventListener("close", function(){
  document.body.classList.remove("modal-open");
  var trigger = current.trigger;
  current.trigger = null;
  current.project = null;
  imgEl.removeAttribute("src");
  imgEl.alt = "";
  if(trigger && document.contains(trigger)){
    try{ trigger.focus({preventScroll:true}); }catch(err){ trigger.focus(); }
  }
});

/* ---------- touch swipe on the stage ---------- */
(function swipe(){
  var x0 = 0, y0 = 0, tracking = false;
  stageEl.addEventListener("touchstart", function(e){
    if(e.touches.length !== 1){ tracking = false; return; }
    tracking = true;
    x0 = e.touches[0].clientX;
    y0 = e.touches[0].clientY;
  }, {passive:true});
  stageEl.addEventListener("touchend", function(e){
    if(!tracking) return;
    tracking = false;
    var t = e.changedTouches && e.changedTouches[0];
    if(!t) return;
    var dx = t.clientX - x0, dy = t.clientY - y0;
    if(Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4) step(dx < 0 ? 1 : -1);
  }, {passive:true});
})();
})();
