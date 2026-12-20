/* Homepage entrance cover: one deliberate entry, once per browser session. */
(function(){
"use strict";

var root = document.documentElement;
if(!root.classList.contains("intro-pending")) return;

var gate = document.getElementById("introGate");
var enterBtn = document.getElementById("introEnter");
if(!gate || !enterBtn){
  root.classList.remove("intro-pending");
  return;
}

/* Drop ?intro=1 so a later refresh does not force the cover again. */
try{
  var url = new URL(location.href);
  if(url.searchParams.get("intro") === "1"){
    url.searchParams.delete("intro");
    history.replaceState(null, "", url.pathname + url.search + url.hash);
  }
}catch(e){}

var reduce = false;
try{ reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches; }catch(e){}

/* The circular iris needs registered custom properties + CSS masks. Older
   engines keep the plain opacity fade instead. */
var iris = false;
try{
  var supportsMask = !!(window.CSS && window.CSS.supports &&
    (window.CSS.supports("mask-image", "radial-gradient(#000,#000)") ||
     window.CSS.supports("-webkit-mask-image", "radial-gradient(#000,#000)")));
  iris = !reduce && supportsMask && !!(window.CSS && window.CSS.registerProperty);
}catch(e){}
if(iris) root.classList.add("intro-iris");

var inerted = [];
Array.prototype.forEach.call(document.body.children, function(el){
  if(el === gate || el.tagName === "SCRIPT" || el.hasAttribute("inert")) return;
  el.inert = true;
  inerted.push(el);
});

function restorePage(){
  inerted.forEach(function(el){ el.inert = false; });
  inerted = [];
}
function announceDone(){
  try{
    window.dispatchEvent(new Event("intro:done"));
  }catch(e){
    var ev = document.createEvent("Event");
    ev.initEvent("intro:done", true, true);
    window.dispatchEvent(ev);
  }
}

var leaving = false;
var restored = false;
var IRIS_WAKE = 240;
var IRIS_FINISH = 800;
var FADE_FINISH = 560;

function restoreOnce(){
  if(restored) return;
  restored = true;
  restorePage();
}
function finish(){
  restoreOnce();
  root.classList.remove("intro-leaving");
  gate.classList.remove("is-leaving");
  gate.setAttribute("aria-hidden", "true");
  var main = document.getElementById("main");
  if(main && main.focus){
    try{ main.focus({preventScroll:true}); }catch(e){ main.focus(); }
  }
}
function enter(){
  if(leaving) return;
  leaving = true;
  try{ sessionStorage.setItem("introSeen", "1"); }catch(e){}

  if(iris){
    var rect = enterBtn.getBoundingClientRect();
    gate.style.setProperty("--iris-x", (rect.left + rect.width / 2).toFixed(1) + "px");
    gate.style.setProperty("--iris-y", (rect.top + rect.height / 2).toFixed(1) + "px");
  }

  root.classList.remove("intro-pending");
  root.classList.add("intro-leaving");
  gate.classList.add("is-leaving");

  if(reduce){
    announceDone();
    finish();
    return;
  }
  if(!iris){
    restoreOnce();
    announceDone();
    setTimeout(finish, FADE_FINISH);
    return;
  }
  /* Wake the hero while the iris is opening; keep the page inert until it clears. */
  setTimeout(announceDone, IRIS_WAKE);
  setTimeout(finish, IRIS_FINISH);
}

enterBtn.addEventListener("click", enter);
document.addEventListener("keydown", function(e){
  if(leaving) return;
  if(e.key === "Tab"){
    e.preventDefault();
    enterBtn.focus();
    return;
  }
  if((e.key === "Enter" || e.key === " " || e.key === "Spacebar") && document.activeElement !== enterBtn){
    e.preventDefault();
    enter();
  }
});

try{ enterBtn.focus({preventScroll:true}); }catch(e){ enterBtn.focus(); }
root.classList.add("intro-ready");
})();
