document.documentElement.classList.add("js");
(function(){
  try{
    var saved = localStorage.getItem("theme");
    var dark = saved ? saved === "dark" : (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  }catch(e){}
})();
/* Decide whether the homepage entrance cover is needed before the first paint.
   Hash deep links and repeat visits in the same tab go straight to the page. */
(function(){
  var root = document.documentElement;
  if(root.getAttribute("data-page") !== "home") return;
  var replay = /(?:^|[?&])intro=1(?:&|$)/.test(location.search);
  var seen = false;
  try{ seen = sessionStorage.getItem("introSeen") === "1"; }catch(e){}
  if(!replay && (seen || (location.hash && location.hash !== "#"))) return;
  root.classList.add("intro-pending");
  /* Fail open if the intro script never initialises. */
  setTimeout(function(){
    if(!root.classList.contains("intro-ready")) root.classList.remove("intro-pending");
  }, 2500);
})();
/* Fail open: if the shared script never reaches the reveal setup, make sure
   content is not left permanently hidden by the .js .reveal rules. */
setTimeout(function(){
  if(!document.documentElement.classList.contains("reveal-ready")){
    document.documentElement.classList.add("reveal-fallback");
  }
}, 2500);
