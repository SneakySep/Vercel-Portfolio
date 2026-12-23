/* Certificate viewer for certifications.html.
   Progressive enhancement: every thumbnail stays a real link to the full
   image, so no-JS visitors and modifier-clicks keep the raw-image fallback. */
(function(){
"use strict";

var triggers = document.querySelectorAll(".course-thumb, .cred-thumb, .course-links a[href$='.webp'], .cred-verify");
if(!triggers.length) return;

/* Build the gallery from the page: each certificate thumbnail defines one
   entry, using its alt text and the surrounding title as the caption. */
var items = [];
var indexByHref = {};

document.querySelectorAll(".course-thumb, .cred-thumb").forEach(function(link){
  var img = link.querySelector("img");
  if(!img) return;
  var href = link.getAttribute("href");
  if(!href) return;

  var scope = link.closest(".course-card, .cred-row") || document;
  var titleEl = scope.querySelector(".course-title, .cred-title");
  var issuerEl = scope.querySelector(".course-eyebrow, .cred-issuer");
  var dateEl = scope.querySelector(".course-meta, .cred-date");

  var title = titleEl ? titleEl.textContent.trim() : (img.getAttribute("alt") || "Certificate");
  var issuer = issuerEl ? issuerEl.textContent.replace(/\s+/g, " ").trim() : "";
  var date = dateEl ? dateEl.textContent.replace(/\s+/g, " ").trim() : "";

  indexByHref[href] = items.length;
  items.push({
    src: href,
    alt: img.getAttribute("alt") || title,
    title: title,
    meta: [issuer, date].filter(Boolean).join(" · ")
  });
});

if(!items.length) return;

/* ---------- dialog shell ---------- */
var dlg = document.createElement("dialog");
dlg.className = "cert-viewer";
dlg.id = "certViewer";
dlg.setAttribute("aria-labelledby", "cvTitle");
dlg.innerHTML =
  '<div class="cv-box">' +
    '<header class="cv-head">' +
      '<div class="cv-id">' +
        '<span class="cv-idx" aria-hidden="true"></span>' +
        '<h2 class="cv-title" id="cvTitle"></h2>' +
      '</div>' +
      '<div class="cv-actions">' +
        '<a class="cv-open" target="_blank" rel="noopener noreferrer">Open original<span aria-hidden="true"> ↗</span></a>' +
        '<button type="button" class="cv-close" aria-label="Close certificate viewer">✕</button>' +
      '</div>' +
    '</header>' +
    '<div class="cv-stage">' +
      '<button type="button" class="cv-nav cv-prev" aria-label="Previous certificate"><span aria-hidden="true">‹</span></button>' +
      '<figure class="cv-frame">' +
        '<img class="cv-img" alt="" decoding="async">' +
      '</figure>' +
      '<button type="button" class="cv-nav cv-next" aria-label="Next certificate"><span aria-hidden="true">›</span></button>' +
    '</div>' +
    '<div class="cv-foot">' +
      '<span class="cv-meta"></span>' +
      '<span class="cv-count" aria-live="polite"></span>' +
      '<span class="cv-keys" aria-hidden="true">← → switch · Esc close</span>' +
    '</div>' +
  '</div>';
document.body.appendChild(dlg);

var idxEl = dlg.querySelector(".cv-idx");
var titleEl = dlg.querySelector(".cv-title");
var openLink = dlg.querySelector(".cv-open");
var closeBtn = dlg.querySelector(".cv-close");
var prevBtn = dlg.querySelector(".cv-prev");
var nextBtn = dlg.querySelector(".cv-next");
var stageEl = dlg.querySelector(".cv-stage");
var imgEl = dlg.querySelector(".cv-img");
var metaEl = dlg.querySelector(".cv-meta");
var countEl = dlg.querySelector(".cv-count");

var current = { index: 0, trigger: null };
var preloaded = {};

function preload(i){
  [i - 1, i + 1].forEach(function(k){
    var item = items[(k + items.length) % items.length];
    if(item && !preloaded[item.src]){
      preloaded[item.src] = true;
      var im = new Image();
      im.src = item.src;
    }
  });
}

function render(){
  var item = items[current.index];
  if(!item) return;
  imgEl.src = item.src;
  imgEl.alt = item.alt;
  titleEl.textContent = item.title;
  metaEl.textContent = item.meta;
  idxEl.textContent = "CERT " + (current.index + 1 < 10 ? "0" : "") + (current.index + 1);
  countEl.textContent = (current.index + 1) + " / " + items.length;
  openLink.href = item.src;
  openLink.setAttribute("aria-label", "Open the " + item.title + " certificate in a new tab");
  var multi = items.length > 1;
  prevBtn.hidden = !multi;
  nextBtn.hidden = !multi;
  preload(current.index);
}

function step(delta){
  if(items.length < 2) return;
  current.index = (current.index + delta + items.length) % items.length;
  render();
}

function openViewer(index, trigger){
  current.index = Math.max(0, Math.min(index, items.length - 1));
  current.trigger = trigger || null;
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

/* Wire every trigger, including the "View certificate" text links that point
   at the same image as a thumbnail. */
triggers.forEach(function(el){
  var href = el.getAttribute("href");
  var index = indexByHref[href];
  if(index === undefined) return;
  el.setAttribute("aria-haspopup", "dialog");
  el.addEventListener("click", function(e){
    if(e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    openViewer(index, el);
  });
});

closeBtn.addEventListener("click", closeViewer);
dlg.addEventListener("click", function(e){ if(e.target === dlg) closeViewer(); });
prevBtn.addEventListener("click", function(){ step(-1); });
nextBtn.addEventListener("click", function(){ step(1); });

dlg.addEventListener("keydown", function(e){
  if(e.altKey || e.ctrlKey || e.metaKey) return;
  if(e.key === "ArrowLeft"){ e.preventDefault(); step(-1); }
  else if(e.key === "ArrowRight"){ e.preventDefault(); step(1); }
  else if(e.key === "Home"){ e.preventDefault(); current.index = 0; render(); }
  else if(e.key === "End"){ e.preventDefault(); current.index = items.length - 1; render(); }
});

dlg.addEventListener("close", function(){
  document.body.classList.remove("modal-open");
  var trigger = current.trigger;
  current.trigger = null;
  imgEl.removeAttribute("src");
  imgEl.alt = "";
  if(trigger && document.contains(trigger)){
    try{ trigger.focus({preventScroll:true}); }catch(err){ trigger.focus(); }
  }
});

/* ---------- swipe on touch ---------- */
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
