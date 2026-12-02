document.documentElement.classList.add("js");
(function(){
  try{
    var saved = localStorage.getItem("theme");
    var dark = saved ? saved === "dark" : (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  }catch(e){}
})();
