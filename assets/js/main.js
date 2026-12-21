/* Shared behaviour for every page. */
(function(){
"use strict";

/* ---------- theme (dark mode) ---------- */
var themeBtn = document.getElementById("themeBtn");
var themePath = document.getElementById("themePath");
var themeMeta = document.querySelector('meta[name="theme-color"]');
var MOON = "M10 2a8 8 0 108 8 6.5 6.5 0 01-8-8z";
var SUN = "M10 4a6 6 0 100 12 6 6 0 000-12zm0-3h1v3h-1zm0 15h1v3h-1zM3.5 3.5l.9.9L3.1 5.7l-.9-.9zM15.6 15.6l.9.9-1.3 1.3-.9-.9zM1 9.5h3v1H1zM16 9.5h3v1h-3zM3.5 16.5l.9-.9 1.3 1.3-.9.9zM15.6 4.4l.9-.9 1.3 1.3-.9.9z";

function isDark(){ return document.documentElement.getAttribute("data-theme") === "dark"; }
function applyTheme(dark){
  document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  if(themePath) themePath.setAttribute("d", dark ? SUN : MOON);
  if(themeBtn) themeBtn.setAttribute("aria-pressed", dark ? "true" : "false");
  if(themeMeta) themeMeta.setAttribute("content", dark ? "#0f0f0e" : "#f7f7f5");
  try{ localStorage.setItem("theme", dark ? "dark" : "light"); }catch(e){}
}
applyTheme(isDark());
if(themeBtn){
  themeBtn.addEventListener("click", function(){ applyTheme(!isDark()); });
}

/* ---------- fixed nav background ---------- */
var navEl = document.getElementById("nav");
function onScroll(){
  if(navEl) navEl.classList.toggle("scrolled", window.scrollY > 24);
}
window.addEventListener("scroll", onScroll, {passive:true});
onScroll();

/* ---------- mobile menu ---------- */
var burger = document.getElementById("burger");
var mmenu = document.getElementById("mmenu");
if(burger && mmenu){
  function closeMenu(){
    mmenu.classList.remove("open");
    burger.classList.remove("open");
    burger.setAttribute("aria-expanded", "false");
  }
  /* The menu is mobile-only: close it if the viewport grows past the breakpoint
     (rotation, desktop resize) so it can never stay stuck without a burger. */
  if(window.matchMedia){
    var desktopMq = window.matchMedia("(min-width: 761px)");
    var onDesktopChange = function(e){ if(e.matches) closeMenu(); };
    if(desktopMq.addEventListener) desktopMq.addEventListener("change", onDesktopChange);
    else if(desktopMq.addListener) desktopMq.addListener(onDesktopChange);
    if(desktopMq.matches) closeMenu();
  }
  burger.addEventListener("click", function(){
    var open = mmenu.classList.toggle("open");
    burger.classList.toggle("open", open);
    burger.setAttribute("aria-expanded", open ? "true" : "false");
  });
  mmenu.querySelectorAll("a").forEach(function(a){
    a.addEventListener("click", closeMenu);
  });
  document.addEventListener("keydown", function(e){
    if(e.key !== "Escape") return;
    var insideMenu = mmenu.contains(document.activeElement);
    var wasOpen = mmenu.classList.contains("open");
    closeMenu();
    if(wasOpen && insideMenu) burger.focus();
  });
  document.addEventListener("click", function(e){
    if(!mmenu.classList.contains("open")) return;
    if(mmenu.contains(e.target) || burger.contains(e.target)) return;
    closeMenu();
  });
}

/* ---------- toast ---------- */
var toastEl = document.getElementById("toast"), toastTimer;
function toast(msg){
  if(!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function(){ toastEl.classList.remove("show"); }, 2600);
}
document.querySelectorAll("[data-toast]").forEach(function(el){
  el.addEventListener("click", function(){ toast(el.getAttribute("data-toast")); });
});

/* ---------- copy email to clipboard ---------- */
document.querySelectorAll("[data-copy]").forEach(function(btn){
  var original = btn.textContent;
  btn.addEventListener("click", function(e){
    e.preventDefault();
    e.stopPropagation();
    var text = btn.getAttribute("data-copy");
    function done(ok){
      btn.textContent = ok ? "Copied" : "Copy failed";
      toast(ok ? "Email copied to clipboard." : "Couldn't copy — select it manually.");
      setTimeout(function(){ btn.textContent = original; }, 1800);
    }
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(text).then(function(){ done(true); }, function(){ done(false); });
      return;
    }
    try{
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;top:-1000px;opacity:0";
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      done(ok);
    }catch(err){ done(false); }
  });
});

/* ---------- contact form: compose an email locally ---------- */
(function contactForm(){
  var form = document.getElementById("contactForm");
  if(!form) return;
  var status = document.getElementById("formStatus");
  form.addEventListener("submit", function(e){
    e.preventDefault();
    if(!form.checkValidity()){ form.reportValidity(); return; }
    var name = (document.getElementById("cf-name") || {}).value || "";
    var email = (document.getElementById("cf-email") || {}).value || "";
    var topic = (document.getElementById("cf-topic") || {}).value || "Portfolio enquiry";
    var message = (document.getElementById("cf-message") || {}).value || "";
    var subject = "Portfolio enquiry — " + topic;
    var body = "Name: " + name + "\nEmail: " + email + "\n\n" + message;
    var href = "mailto:cavaneyrojosephberganio@gmail.com?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
    if(status) status.textContent = "Opening your email app…";
    window.location.href = href;
    setTimeout(function(){
      if(status) status.textContent = "If nothing opened, use the email address above.";
    }, 2200);
  });
})();

/* ---------- resume modal ---------- */
var mback = document.getElementById("mback");
var mclose = document.getElementById("mclose");
var pdfFrame = document.getElementById("pdfFrame");
var lastFocus = null;
var pageRegions = null;

function setPageInert(on){
  if(!pageRegions){
    pageRegions = document.querySelectorAll("body > :not(#mback):not(#cmdk):not(.progress):not(.toast)");
  }
  pageRegions.forEach(function(el){ el.inert = on; });
}
function canFocus(el){
  if(!el || !el.focus || !el.isConnected) return false;
  if(el === document.body || el === document.documentElement) return false;
  if(el.closest && el.closest("[inert]")) return false;
  return !!(el.getClientRects && el.getClientRects().length);
}
function openResume(returnTo){
  if(!mback || document.documentElement.classList.contains("intro-pending")) return;
  var target = returnTo || document.activeElement;
  lastFocus = canFocus(target) ? target : null;
  if(pdfFrame && !pdfFrame.getAttribute("src")){
    pdfFrame.setAttribute("src", pdfFrame.getAttribute("data-src"));
  }
  mback.removeAttribute("inert");
  mback.classList.add("open");
  mback.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  setPageInert(true);
  if(mclose) setTimeout(function(){ mclose.focus(); }, 40);
}
function closeResume(){
  if(!mback || !mback.classList.contains("open")) return;
  mback.classList.remove("open");
  mback.setAttribute("aria-hidden", "true");
  mback.setAttribute("inert", "");
  document.body.classList.remove("modal-open");
  setPageInert(false);
  /* If the original opener vanished (mobile menu closed, palette dismissed),
     fall back to a visible control instead of dropping focus on <body>. */
  var target = canFocus(lastFocus) ? lastFocus : null;
  if(!target){
    document.querySelectorAll("[data-resume]").forEach(function(el){
      if(!target && canFocus(el)) target = el;
    });
  }
  if(!target && canFocus(burger)) target = burger;
  if(!target){
    var cmdkTrigger = document.querySelector(".cmdk-trigger");
    if(canFocus(cmdkTrigger)) target = cmdkTrigger;
  }
  if(!target) target = document.getElementById("main");
  if(target && target.focus){
    try{ target.focus({preventScroll:true}); }catch(e){ target.focus(); }
  }
  lastFocus = null;
}
document.querySelectorAll("[data-resume]").forEach(function(el){
  el.addEventListener("click", function(e){ e.preventDefault(); openResume(el); });
});
if(mclose) mclose.addEventListener("click", closeResume);
if(mback) mback.addEventListener("click", function(e){ if(e.target === mback) closeResume(); });
/* When the PDF document has focus, keydown events stay inside the frame.
   Bind its window when same-origin access is available so Escape still closes. */
if(pdfFrame){
  pdfFrame.addEventListener("load", function(){
    try{
      var frameWin = pdfFrame.contentWindow;
      if(!frameWin || frameWin === window) return;
      frameWin.addEventListener("keydown", function(e){
        if(e.key === "Escape" && mback && mback.classList.contains("open")) closeResume();
      });
    }catch(err){}
  });
}
document.addEventListener("keydown", function(e){
  if(e.key === "Escape"){ closeResume(); return; }
  if(e.key !== "Tab" || !mback || !mback.classList.contains("open")) return;
  /* The PDF iframe is intentionally out of the tab order, so the trap keeps
     keyboard focus on the visible modal controls. */
  var f = mback.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])');
  if(!f.length) return;
  var first = f[0], last = f[f.length-1];
  if(!mback.contains(document.activeElement)){ e.preventDefault(); (e.shiftKey ? last : first).focus(); }
  else if(e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
  else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
});

/* ---------- word-by-word heading reveal ---------- */

(function splitHeadings(){
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.querySelectorAll("section.panel h1.reveal, section.panel h2.reveal").forEach(function(h){
    /* Leave any future inline markup (links, em) untouched. */
    if(h.querySelector("*")) return;
    var words = h.textContent.trim().split(/\s+/);
    h.textContent = "";
    words.forEach(function(word, wi){
      var s = document.createElement("span");
      s.className = "hw";
      s.textContent = word;
      if(!reduce) s.style.transitionDelay = (wi * 55) + "ms";
      h.appendChild(s);
      if(wi < words.length - 1) h.appendChild(document.createTextNode(" "));
    });
  });
})();

/* ---------- scroll progress hairline ---------- */
(function progressBar(){
  var bar = document.getElementById("progress");
  if(!bar) return;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(reduce){ bar.style.display = "none"; return; }
  var ticking = false;
  function update(){
    var max = document.documentElement.scrollHeight - window.innerHeight;
    var p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    bar.style.transform = "scaleX(" + p + ")";
    ticking = false;
  }
  window.addEventListener("scroll", function(){
    if(!ticking){ ticking = true; requestAnimationFrame(update); }
  }, {passive:true});
  window.addEventListener("resize", update);
  update();
})();

/* ---------- project rows: native <details> disclosure ---------- */
(function projectRows(){
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* closed rows show only the first four technologies */
  document.querySelectorAll("details.res-row .stack[data-stack]").forEach(function(stack){
    var items = stack.getAttribute("data-stack").split(" · ").filter(Boolean);
    if(items.length <= 5){ stack.textContent = items.join(" · "); return; }
    stack.textContent = items.slice(0, 4).join(" · ") + " ";
    var more = document.createElement("span");
    more.className = "more";
    more.textContent = "+" + (items.length - 4) + " more";
    stack.appendChild(more);
  });

  document.querySelectorAll("details.res-row").forEach(function(row){
    var label = row.querySelector(".toggle");
    function setLabel(){
      if(label) label.textContent = row.open ? "Close" : "Read";
    }
    row.addEventListener("toggle", setLabel);
    setLabel();

    /* keep the title in view instead of letting the panel push it off-screen */
    row.addEventListener("toggle", function(){
      if(!row.open) return;
      var top = row.getBoundingClientRect().top + window.scrollY - 96;
      window.scrollTo({top:top, behavior: reduce ? "auto" : "smooth"});
    });
  });
})();

/* lead card: open the matching accordion row and scroll to it */
(function leadProjectLinks(){
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.querySelectorAll("[data-open-project]").forEach(function(link){
    link.addEventListener("click", function(e){
      e.preventDefault();
      var row = document.getElementById(link.getAttribute("data-open-project"));
      if(!row) return;
      row.open = true;
      var top = row.getBoundingClientRect().top + window.scrollY - 96;
      window.scrollTo({top:top, behavior: reduce ? "auto" : "smooth"});
    });
  });
})();

/* open a project when linked directly, e.g. projects.html#webalizer */
function openHashedProject(){
  try{
    var el = location.hash ? document.querySelector(location.hash) : null;
    if(el && el.matches && el.matches("details.res-row")) el.open = true;
  }catch(e){}
}
openHashedProject();
window.addEventListener("hashchange", openHashedProject);

/* ---------- project filters ---------- */
(function projectFilters(){
  var buttons = document.querySelectorAll(".filter");
  var rows = document.querySelectorAll("details.res-row");
  var status = document.getElementById("filterStatus");
  if(!buttons.length || !rows.length) return;
  var labels = {all:"all", security:"security", web:"web", mobile:"mobile", desktop:"desktop", ml:"machine learning"};  function apply(filter){
    var shown = 0;
    rows.forEach(function(row){
      var tags = (row.getAttribute("data-tags") || "").split(/\s+/);
      var show = filter === "all" || tags.indexOf(filter) !== -1;
      row.hidden = !show;
      if(!show && row.open) row.open = false;
      if(show) shown++;
    });
    buttons.forEach(function(b){
      var on = b.getAttribute("data-filter") === filter;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    if(status){
      status.textContent = filter === "all"
        ? "Showing all " + shown + " projects."
        : "Showing " + shown + " project" + (shown === 1 ? "" : "s") + " tagged " + labels[filter] + ".";
    }
  }
  buttons.forEach(function(b){
    b.addEventListener("click", function(){ apply(b.getAttribute("data-filter")); });
  });
})();

/* ---------- skill filters ---------- */
/* Legacy: skills.html now uses anchor sections instead of filters. */
(function skillFilters(){
  var buttons = document.querySelectorAll("[data-skill-filter]");
  var tiles = document.querySelectorAll("#skills .tile[data-cat]");
  var status = document.getElementById("skillFilterStatus");
  if(!buttons.length || !tiles.length) return;
  function apply(filter){
    var shown = 0;
    tiles.forEach(function(tile){
      var cat = tile.getAttribute("data-cat") || "";
      var show = filter === "all" || cat === filter;
      tile.hidden = !show;
      if(!show) tile.querySelectorAll("details[open]").forEach(function(d){ d.open = false; });
      if(show){
        tile.classList.add("in");
        shown++;
      }
    });
    buttons.forEach(function(b){
      var on = b.getAttribute("data-skill-filter") === filter;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    if(status){
      status.textContent = filter === "all"
        ? "Showing all " + shown + " skills."
        : "Showing " + shown + " skill" + (shown === 1 ? "" : "s") + " in " + filter + ".";
    }
  }
  buttons.forEach(function(b){
    b.addEventListener("click", function(){ apply(b.getAttribute("data-skill-filter")); });
  });
})();

/* reveal on scroll */
var revealEls = document.querySelectorAll(".reveal");
document.documentElement.classList.add("reveal-ready");
function showAllReveals(){
  revealEls.forEach(function(el){ el.classList.add("in"); });
}
if("IntersectionObserver" in window){
  try{
    var io = new IntersectionObserver(function(entries){
      entries.forEach(function(en){
        if(!en.isIntersecting) return;
        var parent = en.target.parentNode;
        var idx = parent ? Array.prototype.indexOf.call(parent.children, en.target) : 0;
        var delay = Math.min(idx * 55, 220);
        if(delay) en.target.style.transitionDelay = delay + "ms";
        en.target.classList.add("in");
        if(delay){
          setTimeout(function(){ en.target.style.transitionDelay = ""; }, 900 + delay);
        }
        io.unobserve(en.target);
      });
    },{threshold:.15});
    revealEls.forEach(function(el){ io.observe(el); });
  }catch(e){
    showAllReveals();
  }
}else{
  showAllReveals();
}

/* pointer spotlight on cards */
if(window.matchMedia && window.matchMedia("(hover:hover) and (pointer:fine)").matches){
  document.querySelectorAll(".card,.tile,.pcard").forEach(function(el){
    el.addEventListener("pointermove", function(e){
      var r = el.getBoundingClientRect();
      el.style.setProperty("--mx", ((e.clientX - r.left) / r.width * 100) + "%");
      el.style.setProperty("--my", ((e.clientY - r.top) / r.height * 100) + "%");
    });
  });
}

/* skill tile bars draw in when the tile is seen */
(function tileBars(){
  var tiles = document.querySelectorAll(".tile");
  if(!tiles.length) return;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(reduce){ tiles.forEach(function(t){ t.classList.add("in"); }); return; }
  var to = new IntersectionObserver(function(entries){
    entries.forEach(function(en){
      if(!en.isIntersecting) return;
      var idx = Array.prototype.indexOf.call(tiles, en.target);
      setTimeout(function(){ en.target.classList.add("in"); }, idx * 90);
      to.unobserve(en.target);
    });
  }, {threshold:.35});
  tiles.forEach(function(t){ to.observe(t); });
})();

/* ---------- command palette ---------- */
(function commandPalette(){
  var nav = document.getElementById("nav");
  if(!nav) return;

  var isMac = /Mac|iPhone|iPad|iPod/i.test((navigator.platform || "") + " " + (navigator.userAgent || ""));
  var modLabel = isMac ? "⌘K" : "Ctrl K";
  var trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "cmdk-trigger";
  trigger.setAttribute("aria-label", "Open quick navigation (" + (isMac ? "Command" : "Control") + " K)");
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-controls", "cmdk");
  trigger.setAttribute("aria-expanded", "false");
  trigger.innerHTML = isMac ? '<span aria-hidden="true">⌘</span>K' : 'Ctrl K';
  var quick = null;
  var opener = trigger;
  var theme = document.getElementById("themeBtn");
  if(theme && theme.parentNode === nav) nav.insertBefore(trigger, theme);
  else nav.appendChild(trigger);

  var dlg = document.createElement("dialog");
  dlg.className = "cmdk";
  dlg.id = "cmdk";
  dlg.setAttribute("aria-label", "Quick navigation");
  dlg.innerHTML = '<div class="cmdk-box">' +
    '<input class="cmdk-input" id="cmdkInput" type="text" autocomplete="off" spellcheck="false" placeholder="Jump to a page or action…" role="combobox" aria-expanded="false" aria-controls="cmdkList" aria-autocomplete="list">' +
    '<ul class="cmdk-list" id="cmdkList" role="listbox" aria-label="Commands"></ul>' +
    '<div class="cmdk-empty" id="cmdkEmpty" hidden>No matches.</div>' +
    '<div class="cmdk-foot"><span>↑ ↓ move · Enter run · Esc close</span><button type="button" class="cmdk-close" id="cmdkClose" aria-label="Close quick navigation">Close ✕</button></div>' +
    '</div>';
  document.body.appendChild(dlg);

  var input = document.getElementById("cmdkInput");
  var list = document.getElementById("cmdkList");
  var empty = document.getElementById("cmdkEmpty");
  var filtered = [];
  var active = 0;

  function downloadCV(){
    var a = document.createElement("a");
    a.href = "resume.pdf";
    a.download = "Joseph-B-Cavaneyro-Resume.pdf";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  function openExternal(url){
    var a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  function copyEmail(){
    var email = "cavaneyrojosephberganio@gmail.com";
    function done(ok){ toast(ok ? "Email copied to clipboard." : "Couldn't copy — select it manually."); }
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(email).then(function(){ done(true); }, function(){ done(false); });
      return;
    }
    try{
      var ta = document.createElement("textarea");
      ta.value = email;
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;top:-1000px;opacity:0";
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      done(ok);
    }catch(err){ done(false); }
  }

  var commands = [
    {label:"Home", hint:"index.html", run:function(){ dlg.close(); location.href = "index.html"; }},
    {label:"Replay intro", hint:"Homepage entrance", run:function(){ dlg.close(); location.href = "index.html?intro=1"; }},
    {label:"About", hint:"Who I am", run:function(){ dlg.close(); location.href = "about.html"; }},
    {label:"Skills", hint:"Toolkit", run:function(){ dlg.close(); location.href = "skills.html"; }},
    {label:"Certifications", hint:"Credentials & training", run:function(){ dlg.close(); location.href = "certifications.html"; }},
    {label:"Projects", hint:"Selected work", run:function(){ dlg.close(); location.href = "projects.html"; }},
    {label:"Learning", hint:"Study + notes", run:function(){ dlg.close(); location.href = "learning.html"; }},
    {label:"Contact", hint:"Get in touch", run:function(){ dlg.close(); location.href = "contact.html"; }},
    {label:"Open resume", hint:"PDF viewer", run:function(){ dlg.close(); openResume(opener); }},
    {label:"Toggle theme", hint:"Light / dark", run:function(){ dlg.close(); if(themeBtn) themeBtn.click(); }},
    {label:"Copy email", hint:"Clipboard", run:function(){ dlg.close(); copyEmail(); }},
    {label:"Download CV", hint:"PDF", run:function(){ dlg.close(); downloadCV(); }},
    {label:"GitHub", hint:"External", run:function(){ dlg.close(); openExternal("https://github.com/SneakySep"); }},
    {label:"LinkedIn", hint:"External", run:function(){ dlg.close(); openExternal("https://www.linkedin.com/in/joseph-cavaneyro-ab7b13448/"); }}
  ];

  function setActive(idx){
    if(!filtered.length){
      input.removeAttribute("aria-activedescendant");
      return;
    }
    active = (idx + filtered.length) % filtered.length;
    Array.prototype.forEach.call(list.children, function(li, i){
      li.setAttribute("aria-selected", i === active ? "true" : "false");
    });
    input.setAttribute("aria-activedescendant", "cmdk-item-" + active);
    var el = list.children[active];
    if(el && el.scrollIntoView) el.scrollIntoView({block:"nearest"});
  }

  function render(query){
    var q = (query || "").trim().toLowerCase();
    filtered = commands.filter(function(c){
      return (c.label + " " + c.hint).toLowerCase().indexOf(q) !== -1;
    });
    list.innerHTML = "";
    filtered.forEach(function(c, idx){
      var li = document.createElement("li");
      li.className = "cmdk-item";
      li.id = "cmdk-item-" + idx;
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", "false");
      var label = document.createElement("span");
      label.textContent = c.label;
      var hint = document.createElement("span");
      hint.className = "k";
      hint.textContent = c.hint;
      li.appendChild(label);
      li.appendChild(hint);
      li.addEventListener("click", function(){ c.run(); });
      li.addEventListener("pointermove", function(){ setActive(idx); });
      list.appendChild(li);
    });
    empty.hidden = filtered.length > 0;
    setActive(0);
  }

  function setPaletteExpanded(on){
    trigger.setAttribute("aria-expanded", on ? "true" : "false");
    if(quick) quick.setAttribute("aria-expanded", on ? "true" : "false");
  }
  function openPalette(origin){
    if(dlg.open) return;
    if(document.documentElement.classList.contains("intro-pending")) return;
    if(mback && mback.classList.contains("open")) return;
    var active = document.activeElement;
    var candidate = origin || (active && active !== document.body && active !== document.documentElement ? active : null);
    opener = canFocus(candidate) ? candidate : (canFocus(trigger) ? trigger : document.getElementById("main"));
    dlg.showModal();
    input.setAttribute("aria-expanded", "true");
    setPaletteExpanded(true);
    input.value = "";
    render("");
    input.focus();
  }

  trigger.addEventListener("click", function(){ openPalette(trigger); });
  input.addEventListener("input", function(){ render(input.value); });
  input.addEventListener("keydown", function(e){
    if(e.key === "ArrowDown"){ e.preventDefault(); setActive(active + 1); }
    else if(e.key === "ArrowUp"){ e.preventDefault(); setActive(active - 1); }
    else if(e.key === "Enter"){
      e.preventDefault();
      var cmd = filtered[active];
      if(cmd) cmd.run();
    }
  });
  var closeBtn = document.getElementById("cmdkClose");
  if(closeBtn) closeBtn.addEventListener("click", function(){ dlg.close(); });
  dlg.addEventListener("click", function(e){ if(e.target === dlg) dlg.close(); });
  dlg.addEventListener("close", function(){
    input.setAttribute("aria-expanded", "false");
    setPaletteExpanded(false);
    /* If a command opened the resume modal, let that modal own focus. */
    if(mback && mback.classList.contains("open")) return;
    var target = canFocus(opener) ? opener : (canFocus(trigger) ? trigger : document.getElementById("main"));
    if(target && target.focus){
      try{ target.focus({preventScroll:true}); }catch(e){ target.focus(); }
    }
  });
  document.addEventListener("keydown", function(e){
    if((e.metaKey || e.ctrlKey) && (e.key === "k" || e.key === "K")){
      e.preventDefault();
      openPalette();
    }
  });

  var footNote = document.querySelector(".foot-note");
  if(footNote){
    var footTools = document.createElement("span");
    footTools.className = "foot-tools";
    footNote.appendChild(footTools);

    quick = document.createElement("button");
    quick.type = "button";
    quick.className = "cmdk-link";
    quick.setAttribute("aria-haspopup", "dialog");
    quick.setAttribute("aria-controls", "cmdk");
    quick.setAttribute("aria-expanded", "false");
    quick.innerHTML = 'Quick nav <kbd>' + modLabel + '</kbd>';
    quick.addEventListener("click", function(){ openPalette(quick); });
    footTools.appendChild(quick);

    var replay = document.createElement("button");
    replay.type = "button";
    replay.className = "cmdk-link foot-replay";
    replay.textContent = "Replay intro";
    replay.addEventListener("click", function(){ location.href = "index.html?intro=1"; });
    footTools.appendChild(replay);
  }
})();

/* ---------- count-up stats ---------- */
(function countUp(){
  var nums = document.querySelectorAll(".stats strong:not([data-static])");
  if(!nums.length) return;
  if(window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  function animate(el){
    var text = el.textContent.trim();
    var m = text.match(/^(\d+(?:\.\d+)?)(.*)$/);
    if(!m) return;
    var target = parseFloat(m[1]);
    var suffix = m[2];
    var decimals = (m[1].split(".")[1] || "").length;
    var start = null;
    function step(ts){
      if(start === null) start = ts;
      var p = Math.min(1, (ts - start) / 700);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = (target * eased).toFixed(decimals) + suffix;
      if(p < 1) requestAnimationFrame(step);
      else el.textContent = text;
    }
    requestAnimationFrame(step);
  }
  var io = new IntersectionObserver(function(entries){
    entries.forEach(function(en){
      if(!en.isIntersecting) return;
      animate(en.target);
      io.unobserve(en.target);
    });
  }, {threshold:.6});
  nums.forEach(function(el){ io.observe(el); });
})();

/* ---------- magnetic primary CTA ---------- */
(function magneticCta(){
  var cta = document.querySelector(".copy .cta");
  var link = cta ? cta.querySelector("a") : null;
  if(!cta || !link) return;
  if(!window.matchMedia("(hover:hover) and (pointer:fine)").matches) return;
  if(window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  cta.addEventListener("pointermove", function(e){
    var r = link.getBoundingClientRect();
    var dx = (e.clientX - (r.left + r.width / 2)) / r.width;
    var dy = (e.clientY - (r.top + r.height / 2)) / r.height;
    link.style.setProperty("--mag-x", (dx * 5).toFixed(2) + "px");
    link.style.setProperty("--mag-y", (dy * 4).toFixed(2) + "px");
  });
  cta.addEventListener("pointerleave", function(){
    link.style.removeProperty("--mag-x");
    link.style.removeProperty("--mag-y");
  });
})();
})();
