document.documentElement.classList.add("js");
(function(){
  try{
    var saved = localStorage.getItem("theme");
    var dark = saved ? saved === "dark" : (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  }catch(e){}
})();
/* Fail open: if the shared script never reaches the reveal setup, make sure
   content is not left permanently hidden by the .js .reveal rules. */
setTimeout(function(){
  if(!document.documentElement.classList.contains("reveal-ready")){
    document.documentElement.classList.add("reveal-fallback");
  }
}, 2500);
