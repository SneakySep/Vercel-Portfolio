/* Hero-only behaviour: dot canvas, headline typing, logo stagger. */
(function(){
"use strict";

document.documentElement.classList.add("anim");
/* safety net: never leave the hero copy hidden if the typing loop stalls */
setTimeout(function(){
  var p = document.querySelector(".copy p");
  var c = document.querySelector(".copy .cta");
  if(p) p.classList.add("in");
  if(c) c.classList.add("in");
}, 3500);

var SHEET_URL = "data:image/webp;base64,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";
var reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

var LA=[0,.06,.47,.40], RA=[.53,.06,.47,.40], LB=[0,.55,.47,.40], RB=[.53,.55,.47,.40];
var LOOP = 20;
var LEVELS = [0,.26,.52,.78,1];

var canvas = document.getElementById("dots");
var ctx = canvas.getContext("2d");
var dotColor = "#0d0d0d";
var heroVisible = true;
function refreshDotColor(){
  dotColor = getComputedStyle(document.documentElement).getPropertyValue("--dot").trim() || "#0d0d0d";
}

var W=0, H=0, DPR=1, step=0, rowStep=0, cols=0, rows=0, R=0;
var portrait = false;
var tiles = {};
var fA, fB, fActx, fBctx, fAdata=null, fBdata=null;
var sheetLoaded = false;

/* pointer interaction state */
var px=-9999, py=-9999, pActive=false;
var ripples=[]; // {x,y,t0}
var CLICK_RIPPLE=1;

function fract(x){ return x - Math.floor(x); }
function hash(a,b){ return fract(Math.sin(a*127.1 + b*311.7)*43758.5453); }
function clamp(x,a,b){ return x<a?a:(x>b?b:x); }
function smooth(a,b,x){ x=clamp((x-a)/(b-a),0,1); return x*x*(3-2*x); }
function mixAt(t,on,off,dur){ return smooth(on,on+dur,t)*(1-smooth(off,off+dur,t)); }

function makeTile(rect, sheetW, sheetH){
  var sx=rect[0]*sheetW, sy=rect[1]*sheetH, sw=rect[2]*sheetW, sh=rect[3]*sheetH;
  var tw=420, th=Math.round(tw*sh/sw);
  var c=document.createElement("canvas");
  c.width=tw; c.height=th;
  var g=c.getContext("2d");
  g.imageSmoothingEnabled=true;
  g.imageSmoothingQuality="high";
  g.drawImage(sheet, sx, sy, sw, sh, 0, 0, tw, th);
  return {canvas:c, w:tw, h:th};
}

var sheet = new Image();
sheet.decoding = "async";
sheet.onload = function(){
  tiles.LA = makeTile(LA, sheet.width, sheet.height);
  tiles.RA = makeTile(RA, sheet.width, sheet.height);
  tiles.LB = makeTile(LB, sheet.width, sheet.height);
  tiles.RB = makeTile(RB, sheet.width, sheet.height);
  sheetLoaded = true;
  if(reduceMotion) render(0);
};
sheet.onerror = function(){
  // Fallback: synthesise rough blobs if the local hero sheet fails to load.
  var c = document.createElement("canvas"); c.width=800; c.height=452;
  var g = c.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0,0,800,452);
  g.fillStyle = "#666";
  [[0,.06,.47,.40],[.53,.06,.47,.40],[0,.55,.47,.40],[.53,.55,.47,.40]].forEach(function(r){
    var cx=(r[0]+r[2]/2)*800, cy=(r[1]+r[3]/2)*452;
    g.beginPath(); g.ellipse(cx,cy, r[2]*800*.42, r[3]*452*.42, 0, 0, 6.2832); g.fill();
  });
  tiles.LA = tiles.RA = tiles.LB = tiles.RB = {canvas:c, w:800, h:452};
  sheetLoaded = true;
  if(reduceMotion) render(0);
};
sheet.src = SHEET_URL;

function resize(){
  W = canvas.clientWidth || window.innerWidth;
  H = canvas.clientHeight || window.innerHeight;
  DPR = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(W*DPR);
  canvas.height = Math.round(H*DPR);
  ctx.setTransform(DPR,0,0,DPR,0,0);
  portrait = H > W;
  step = Math.max(5, W/205);
  rowStep = step*2.05;
  cols = Math.ceil(W/step);
  rows = Math.ceil(H/rowStep);
  R = step*0.46;
  fA = document.createElement("canvas"); fA.width=cols; fA.height=rows;
  fB = document.createElement("canvas"); fB.width=cols; fB.height=rows;
  fActx = fA.getContext("2d",{willReadFrequently:true});
  fBctx = fB.getContext("2d",{willReadFrequently:true});
}

function drawHand(g, tile, t, isLeft){
  var a = 2*Math.PI*t/LOOP;
  var ph = isLeft ? 0 : Math.PI;
  var hw = portrait ? W*0.66 : W*0.53;
  var hh = hw * (0.40*1520)/(0.47*2688);
  var cy = portrait ? H*0.66 : H*0.54;
  var reach = (0.035*Math.sin(a+ph) + 0.012*Math.sin(2*a+1.3+ph))*W;
  var scale = 1 + 0.07*Math.sin(a+0.9+ph);
  var rot = (isLeft?1:-1)*0.045*Math.sin(a+2.1+ph);
  var x = isLeft ? (reach - W*0.045) : (W - hw + W*0.045 - reach);
  var pivotX = isLeft ? 0 : W;
  g.save();
  g.scale(cols/W, rows/H);
  g.translate(pivotX, cy);
  g.rotate(rot);
  g.scale(scale, scale);
  g.translate(-pivotX, -cy);
  g.drawImage(tile.canvas, x, cy-hh/2, hw, hh);
  g.restore();
}

function render(rawT){
  if(document.hidden || !heroVisible){
    if(!reduceMotion) requestAnimationFrame(loop);
    return;
  }
  var t = rawT % LOOP;
  ctx.clearRect(0,0,W,H);
  if(!sheetLoaded || cols<1 || rows<1){ if(!reduceMotion) requestAnimationFrame(loop); return; }

  fActx.fillStyle="#fff"; fActx.fillRect(0,0,cols,rows);
  fBctx.fillStyle="#fff"; fBctx.fillRect(0,0,cols,rows);
  drawHand(fActx, tiles.LA, t, true);
  drawHand(fActx, tiles.RA, t, false);
  drawHand(fBctx, tiles.LB, t, true);
  drawHand(fBctx, tiles.RB, t, false);
  fAdata = fActx.getImageData(0,0,cols,rows).data;
  fBdata = fBctx.getImageData(0,0,cols,rows).data;

  var mL = mixAt(t, 6.2, 14.6, 1.6);
  var mR = mixAt(t, 2.4, 10.4, 1.6);
  var switchingL = mL>0.001 && mL<0.999;
  var switchingR = mR>0.001 && mR<0.999;
  var tick = Math.floor(t*7);

  var half = cols/2;
  var paths = [null, new Path2D(), new Path2D(), new Path2D(), new Path2D()];
  var counts = [0, 0, 0, 0, 0];

  var shifts = new Array(rows);
  for(var j=0;j<rows;j++){
    shifts[j] = hash(j,tick) > 0.965 ? Math.round((hash(tick,j)-0.5)*8) : 0;
  }

  // active ripples: age in seconds
  var nowS = rawT;
  var rip = [];
  for(var r0=ripples.length-1;r0>=0;r0--){
    var age = nowS - ripples[r0].t0;
    if(age > 1.4) ripples.splice(r0,1);
    else rip.push({x:ripples[r0].x, y:ripples[r0].y, age:age});
  }

  for(var j2=0;j2<rows;j2++){
    var shift = shifts[j2];
    var y = (j2+0.5)*rowStep;
    for(var i=0;i<cols;i++){
      var seed = 0.55*hash(i,j2) + 0.45*hash(j2*3.1, 7.7);
      var si = clamp(i - shift, 0, cols-1);
      var m = si < half ? mL : mR;
      var useB = seed < m;
      var data = useB ? fBdata : fAdata;
      var lum = data[(j2*cols+si)*4]/255;
      var v = clamp((1 - lum - 0.16)/0.42, 0, 1);

      if((si<half?switchingL:switchingR) && Math.abs(seed-m)<0.12){
        v *= Math.abs(seed-m)/0.12;
        if(hash(si+tick, j2) <= 0.4) v *= 0.3;
      }

      v *= 0.86 + 0.14*Math.sin(t*3.2 + seed*40);

      var cx = Math.abs((i+0.5)/cols - 0.5);
      v *= smooth(0.035, 0.11, cx);

      var qzc = portrait ? 0.33 : 0.385;
      var qzw = portrait ? 0.44 : 0.2;
      var ex = cx/qzw;
      var ey = (y/H - qzc)/0.085;
      v *= smooth(0.85, 1.25, Math.hypot(ex,ey));

      /* --- pointer repel: dots near cursor shrink away --- */
      if(pActive){
        var dxp = (i+0.5)*step - px, dyp = y - py;
        var d2 = dxp*dxp + dyp*dyp;
        var RAD = 90;
        if(d2 < RAD*RAD){
          var f = Math.sqrt(d2)/RAD;
          v *= 0.15 + 0.85*f*f;
        } else {
          /* halo: a warm ring of dots around the cursor hole */
          var dcur = Math.sqrt(d2);
          var ringF = 1 - Math.min(1, Math.abs(dcur - 132)/74);
          if(ringF > 0){
            v = Math.min(1, v + ringF*0.42*(0.72 + 0.28*Math.sin(rawT*4.2)));
          }
        }
      }

      /* --- click ripples: expanding ring that excites dots --- */
      for(var rr=0; rr<rip.length; rr++){
        var dxr=(i+0.5)*step-rip[rr].x, dyr=y-rip[rr].y;
        var dist=Math.hypot(dxr,dyr);
        var ring=Math.abs(dist - rip[rr].age*W*0.55);
        if(ring < step*2.2){
          v = Math.min(1, v + (1 - ring/(step*2.2)) * (1 - rip[rr].age/1.4) * 0.9);
        }
      }

      var li = 0;
      for(var L=LEVELS.length-1; L>=1; L--){
        if(v >= LEVELS[L]-0.13){ li = L; break; }
      }
      if(li===0) continue;
      var rad = (li===1) ? R*0.38 : R*LEVELS[li];
      var cxDot = (i+0.5)*step;
      paths[li].moveTo(cxDot + rad, y);
      paths[li].arc(cxDot, y, rad, 0, 6.2832);
      counts[li]++;
    }
  }

  ctx.fillStyle = dotColor;
  for(var li2=1; li2<paths.length; li2++){
    if(counts[li2]) ctx.fill(paths[li2]);
  }

  if(!reduceMotion) requestAnimationFrame(loop);
}

var t0 = performance.now();
var lastFrame = 0;
var FRAME_MS = 1000/30;
refreshDotColor();
function loop(now){
  if(now - lastFrame < FRAME_MS){
    requestAnimationFrame(loop);
    return;
  }
  lastFrame = now;
  render((now - t0)/1000);
}
if(reduceMotion) render(0); else requestAnimationFrame(loop);

var rto;
window.addEventListener("resize", function(){
  clearTimeout(rto);
  rto = setTimeout(function(){ resize(); if(reduceMotion) render(0); }, 100);
});
resize();
if(reduceMotion) render(0);

/* only animate while the hero is on screen, and follow theme changes */
if(window.MutationObserver){
  new MutationObserver(refreshDotColor).observe(document.documentElement, {attributes:true, attributeFilter:["data-theme"]});
}
if("IntersectionObserver" in window){
  new IntersectionObserver(function(entries){
    heroVisible = entries[0].isIntersecting;
  }, {threshold:0.01}).observe(canvas);
}

/* pointer events on the canvas */
canvas.addEventListener("pointermove", function(e){
  var b = canvas.getBoundingClientRect();
  px = e.clientX - b.left; py = e.clientY - b.top; pActive = true;
});
canvas.addEventListener("pointerleave", function(){ pActive = false; px = py = -9999; });
canvas.addEventListener("pointerdown", function(e){
  var b = canvas.getBoundingClientRect();
  ripples.push({x:e.clientX-b.left, y:e.clientY-b.top, t0:performance.now()/1000 - (performance.now()-t0)/1000 + (performance.now()-t0)/1000});
  // simpler: store in render-time base
  ripples[ripples.length-1].t0 = (performance.now() - t0)/1000;
});

/* ---------- hero typing ---------- */
(function typeHero(){
  var h1 = document.querySelector(".copy h1");
  if(!h1) return;
  var lines = h1.querySelectorAll(".l1,.l2");
  if(!lines.length) return;

  if(reduceMotion){
    var stillP = document.querySelector(".copy p");
    var stillCta = document.querySelector(".copy .cta");
    if(stillP) stillP.classList.add("in");
    if(stillCta) stillCta.classList.add("in");
    return;
  }

  h1.classList.add("typing");
  var chars = [];

  Array.prototype.forEach.call(lines, function(line){
    var words = line.textContent.trim().split(/\s+/);
    line.textContent = "";
    words.forEach(function(word, wi){
      var w = document.createElement("span");
      w.className = "w";
      for(var i = 0; i < word.length; i++){
        var c = document.createElement("span");
        c.className = "ch";
        c.textContent = word.charAt(i);
        w.appendChild(c);
        chars.push(c);
      }
      line.appendChild(w);
      if(wi < words.length - 1) line.appendChild(document.createTextNode(" "));
    });
  });

  /* cascade the subline + CTA once the headline settles */
  var copyP = document.querySelector(".copy p");
  var copyCta = document.querySelector(".copy .cta");
  var cascaded = false;
  function cascade(){
    if(cascaded) return;
    cascaded = true;
    if(copyP) setTimeout(function(){ copyP.classList.add("in"); }, 120);
    if(copyCta) setTimeout(function(){ copyCta.classList.add("in"); }, 260);
  }

  /* no reduced-motion bail-out: the typing loop always runs */
  if(!chars.length){
    cascade();
    return;
  }

  var caret = document.createElement("span");
  caret.className = "type-caret live";
  h1.appendChild(caret);

  var current = null;
  function placeCaret(el){
    if(!el) return;
    current = el;
    var hr = h1.getBoundingClientRect(), cr = el.getBoundingClientRect();
    caret.style.left = (cr.right - hr.left) + "px";
    caret.style.top = (cr.top - hr.top) + "px";
    caret.style.height = cr.height + "px";
  }

  function placeCaretAtStart(){
    var el = chars[0];
    if(!el) return;
    current = el;
    var hr = h1.getBoundingClientRect(), cr = el.getBoundingClientRect();
    caret.style.left = (cr.left - hr.left) + "px";
    caret.style.top = (cr.top - hr.top) + "px";
    caret.style.height = cr.height + "px";
  }

  var i = 0;
  var HOLD = 2600;   /* ms the finished line sits before the caret fades */

  function typeNext(){
    if(i >= chars.length){
      caret.classList.add("blink");
      setTimeout(function(){ caret.classList.add("gone"); }, HOLD);
      return;
    }
    caret.classList.remove("blink");
    var c = chars[i];
    c.classList.add("on");
    placeCaret(c);
    i++;
    if(i === chars.length) cascade();

    var delay = 48 + Math.random() * 42;
    var next = chars[i];
    if(next){
      if(next.parentNode.parentNode !== c.parentNode.parentNode) delay = 320;
      else if(next.parentNode !== c.parentNode) delay += 70;
    }
    setTimeout(typeNext, delay);
  }

  window.addEventListener("resize", function(){
    if(current) placeCaret(current);
    else placeCaretAtStart();
  });
  setTimeout(typeNext, 420);
})();

/* ---------- logo row stagger ---------- */
(function staggerLogos(){
  var logos = document.querySelectorAll(".logos .logo");
  if(!logos.length) return;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(reduce){
    logos.forEach(function(l){ l.classList.add("in"); });
    return;
  }
  var lo = new IntersectionObserver(function(entries){
    entries.forEach(function(en){
      if(!en.isIntersecting) return;
      var idx = Array.prototype.indexOf.call(logos, en.target);
      setTimeout(function(){ en.target.classList.add("in"); }, idx * 70);
      lo.unobserve(en.target);
    });
  }, {threshold:.2});
  logos.forEach(function(l){ lo.observe(l); });
})();
})();
