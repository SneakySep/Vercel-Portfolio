/* Hero-only behaviour: dot canvas, headline typing, logo stagger. */
(function(){
"use strict";

document.documentElement.classList.add("anim");
function revealCopy(){
  var stalled = false;
  var chs = document.querySelectorAll(".copy h1 .ch");
  Array.prototype.forEach.call(chs, function(ch){
    if(!ch.classList.contains("on")) stalled = true;
    ch.classList.add("on");
  });
  if(stalled){
    var caret = document.querySelector(".copy .type-caret");
    if(caret) caret.classList.add("gone");
  }
  var p = document.querySelector(".copy p");
  var c = document.querySelector(".copy .cta");
  if(p) p.classList.add("in");
  if(c) c.classList.add("in");
}
var SHEET_URL = "assets/img/hero-hands.webp";
var reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

/* The homepage cover owns the first paint. Hold the hero until it lifts,
   then start the canvas, typing and logo stagger together. */
var introPending = document.documentElement.classList.contains("intro-pending");
var typingStarted = false;
var logosStarted = false;
function onIntroDone(){
  if(!introPending) return;
  introPending = false;
  if(reduceMotion) paintStatic(); else startLoop();
  startTyping();
  startLogos();
}
window.addEventListener("intro:done", onIntroDone, {once:true});
if(introPending){
  /* Fail open if the intro script never dispatched its event. */
  setTimeout(function(){
    if(introPending && !document.documentElement.classList.contains("intro-pending")) onIntroDone();
  }, 3000);
}

var LA=[0,.06,.47,.40], RA=[.53,.06,.47,.40], LB=[0,.55,.47,.40], RB=[.53,.55,.47,.40];
var LOOP = 20;
var LEVELS = [0,.26,.52,.78,1];

var canvas = document.getElementById("dots");
var ctx = canvas.getContext("2d");
var dotColor = "#0d0d0d";
var accentColor = "#b45309";
var heroVisible = true;
function refreshColors(){
  var cs = getComputedStyle(document.documentElement);
  dotColor = cs.getPropertyValue("--dot").trim() || "#0d0d0d";
  accentColor = cs.getPropertyValue("--accent").trim() || "#b45309";
  if(sheetLoaded){
    for(var key in tiles){
      if(tiles[key] && tiles[key].mask) tintTile(tiles[key]);
    }
  }
}

var W=0, H=0, DPR=1, step=0, rowStep=0, cols=0, rows=0, R=0;
var portrait = false;
var tiles = {};
var mask, maskCtx, maskData = null;
var seedArr, fadeArr, bSinArr, bCosArr;
var sheetLoaded = false;

/* Per-frame scratch, allocated once and reused so the render loop does not
   churn the garbage collector. Circles are batched into flat coordinate
   arrays: every dot shares one fill colour, and opaque same-colour fills
   composite identically regardless of draw order, so a single bucket per
   colour is exact. */
var dotX = null, dotY = null, dotR = null, dotN = 0;
var accX = null, accY = null, accR = null, accN = 0;
/* Per-level buckets: the original painted one level at a time, so overlapping
   antialiased edges composited in that order. Keeping the split reproduces it. */
var lvlN = new Uint32Array(5);
var lvlStart = new Uint32Array(6);
var accLvlN = new Uint32Array(5);
var lvlOf = null, accLvlOf = null;
var cxArr = null;          /* Float64Array(cols): (i+0.5)*step        */
var shiftArr = null;       /* Int8Array(rows): per-row jitter          */
var rip = [];              /* reused ripple descriptors                */

function ensureDots(need){
  if(dotX && dotX.length >= need) return;
  var cap = 1024;
  while(cap < need) cap *= 2;
  dotX = new Float64Array(cap);
  dotY = new Float64Array(cap);
  dotR = new Float64Array(cap);
  lvlOf = new Uint8Array(cap);
}
function ensureAcc(need){
  if(accX && accX.length >= need) return;
  var cap = 1024;
  while(cap < need) cap *= 2;
  accX = new Float64Array(cap);
  accY = new Float64Array(cap);
  accR = new Float64Array(cap);
  accLvlOf = new Uint8Array(cap);
}

/* The original issued one fill() per size level, in ascending order. Emitting
   the same four paths keeps overlapping antialiased edges identical. */
function fillByLevel(g, xs, ys, rs, lvls, n, color){
  if(!n) return;
  var k;
  var counts = lvlN, starts = lvlStart;
  counts[0] = counts[1] = counts[2] = counts[3] = counts[4] = 0;
  for(k = 0; k < n; k++) counts[lvls[k]]++;
  var acc = 0;
  for(k = 1; k < 5; k++){ starts[k] = acc; acc += counts[k]; }
  g.fillStyle = color;
  for(k = 1; k < 5; k++){
    if(!counts[k]) continue;
    g.beginPath();
    var from = starts[k], to = from + counts[k];
    for(var q = from; q < to; q++){
      g.moveTo(xs[q] + rs[q], ys[q]);
      g.arc(xs[q], ys[q], rs[q], 0, 6.2832);
    }
    g.fill();
  }
}

/* pointer interaction state */
var px=-9999, py=-9999, pActive=false;
var ripples=[]; // {x,y,t0}
var sparks=[];  // {x,y,vx,vy,t0,life,size}
var leanX=0, leanY=0;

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

/* Pre-render a soft accent halo from each tile's hand silhouette so the main
   render loop only needs a few cheap drawImage calls. Re-tinted on theme change. */
function buildGlow(tile){
  var gw = Math.max(16, Math.round(tile.w/3));
  var gh = Math.max(8, Math.round(tile.h/3));
  var sample = document.createElement("canvas");
  sample.width = gw; sample.height = gh;
  var sg = sample.getContext("2d", {willReadFrequently:true});
  sg.imageSmoothingEnabled = true; sg.imageSmoothingQuality = "high";
  sg.drawImage(tile.canvas, 0, 0, gw, gh);
  var img;
  try{ img = sg.getImageData(0, 0, gw, gh); }catch(e){ tile.glow = null; return; }
  var d = img.data;
  for(var i = 0; i < d.length; i += 4){
    var lum = (d[i]*0.299 + d[i+1]*0.587 + d[i+2]*0.114) / 255;
    var a = (0.9 - lum) / 0.55;
    if(a < 0) a = 0; else if(a > 1) a = 1;
    a = a*a*(3 - 2*a);
    d[i] = 255; d[i+1] = 255; d[i+2] = 255;
    d[i+3] = Math.round(a * (d[i+3]/255) * 255);
  }
  sg.putImageData(img, 0, 0);
  var mask = document.createElement("canvas");
  mask.width = gw; mask.height = gh;
  var mg = mask.getContext("2d");
  mg.imageSmoothingEnabled = true; mg.imageSmoothingQuality = "high";
  if(typeof mg.filter === "string"){
    mg.filter = "blur(5px)";
    mg.drawImage(sample, 0, 0);
    mg.filter = "none";
  } else {
    var tiny = document.createElement("canvas");
    tiny.width = Math.max(2, Math.round(gw/4)); tiny.height = Math.max(2, Math.round(gh/4));
    var tg = tiny.getContext("2d");
    tg.imageSmoothingEnabled = true;
    tg.drawImage(sample, 0, 0, tiny.width, tiny.height);
    mg.drawImage(tiny, 0, 0, gw, gh);
  }
  tile.mask = mask;
  tile.glow = document.createElement("canvas");
  tile.glow.width = gw; tile.glow.height = gh;
  tintTile(tile);
}
function tintTile(tile){
  if(!tile.mask || !tile.glow) return;
  var g = tile.glow.getContext("2d");
  g.globalCompositeOperation = "source-over";
  g.clearRect(0, 0, tile.glow.width, tile.glow.height);
  g.fillStyle = accentColor;
  g.fillRect(0, 0, tile.glow.width, tile.glow.height);
  g.globalCompositeOperation = "destination-in";
  g.drawImage(tile.mask, 0, 0);
  g.globalCompositeOperation = "source-over";
}

function useFallbackTiles(){
  // Fallback: synthesise rough blobs if the hero sheet cannot be read.
  var c = document.createElement("canvas"); c.width=800; c.height=452;
  var g = c.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0,0,800,452);
  g.fillStyle = "#666";
  [[0,.06,.47,.40],[.53,.06,.47,.40],[0,.55,.47,.40],[.53,.55,.47,.40]].forEach(function(r){
    var cx=(r[0]+r[2]/2)*800, cy=(r[1]+r[3]/2)*452;
    g.beginPath(); g.ellipse(cx,cy, r[2]*800*.42, r[3]*452*.42, 0, 0, 6.2832); g.fill();
  });
  var tile = {canvas:c, w:800, h:452};
  buildGlow(tile);
  tiles.LA = tiles.RA = tiles.LB = tiles.RB = tile;
  sheetLoaded = true;
  if(reduceMotion || introPending) paintStatic();
}

var sheet = new Image();
sheet.decoding = "async";
sheet.onload = function(){
  tiles.LA = makeTile(LA, sheet.width, sheet.height);
  tiles.RA = makeTile(RA, sheet.width, sheet.height);
  tiles.LB = makeTile(LB, sheet.width, sheet.height);
  tiles.RB = makeTile(RB, sheet.width, sheet.height);
  buildGlow(tiles.LA);
  buildGlow(tiles.RA);
  buildGlow(tiles.LB);
  buildGlow(tiles.RB);
  sheetLoaded = true;
  if(reduceMotion || introPending) paintStatic();
};
sheet.onerror = useFallbackTiles;

/* Over http(s) the WebP is a normal cached image. Browsers treat local
   file:// images as cross-origin for canvas reads, which would make
   getImageData fail, so file:// previews load a data-URL copy instead. */
if(location.protocol === "file:"){
  var sheetScript = document.createElement("script");
  sheetScript.src = "assets/js/hero-hands-data.js";
  sheetScript.onload = function(){
    var data = window.__HERO_HANDS_SHEET;
    sheet.src = (typeof data === "string" && data.indexOf("data:image/") === 0) ? data : SHEET_URL;
  };
  sheetScript.onerror = function(){ sheet.src = SHEET_URL; };
  document.head.appendChild(sheetScript);
} else {
  sheet.src = SHEET_URL;
}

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

  /* One mask canvas holds both poses side by side: pose A in the left half,
     pose B in the right half, so each frame needs only one getImageData. */
  mask = document.createElement("canvas");
  mask.width = cols*2;
  mask.height = rows;
  maskCtx = mask.getContext("2d",{willReadFrequently:true});

  /* Static per-cell values are computed once per resize, not per frame. */
  var n = cols*rows;
  seedArr = new Float32Array(n);
  fadeArr = new Float32Array(n);
  bSinArr = new Float32Array(n);
  bCosArr = new Float32Array(n);
  cxArr = new Float64Array(cols);
  for(var ci=0; ci<cols; ci++) cxArr[ci] = (ci+0.5)*step;
  shiftArr = new Int8Array(rows);
  dotN = 0;
  accN = 0;
  var qzc = portrait ? 0.33 : 0.385;
  var qzw = portrait ? 0.44 : 0.2;
  for(var j=0;j<rows;j++){
    var y = (j+0.5)*rowStep;
    var rowSeed = hash(j*3.1, 7.7);
    for(var i=0;i<cols;i++){
      var idx = j*cols + i;
      var seed = 0.55*hash(i,j) + 0.45*rowSeed;
      seedArr[idx] = seed;
      var cx = Math.abs((i+0.5)/cols - 0.5);
      var edge = smooth(0.035, 0.11, cx);
      var ex = cx/qzw;
      var ey = (y/H - qzc)/0.085;
      var quiet = smooth(0.85, 1.25, Math.hypot(ex,ey));
      fadeArr[idx] = edge*quiet;
      bSinArr[idx] = Math.sin(seed*40);
      bCosArr[idx] = Math.cos(seed*40);
    }
  }
}

function drawHand(g, image, t, isLeft, offsetX, maskSpace){
  var a = 2*Math.PI*t/LOOP;
  var ph = isLeft ? 0 : Math.PI;
  var hw = portrait ? W*0.66 : W*0.53;
  var hh = hw * (0.40*1520)/(0.47*2688);
  var cy = (portrait ? H*0.66 : H*0.54) + leanY;
  var reach = (0.035*Math.sin(a+ph) + 0.012*Math.sin(2*a+1.3+ph))*W;
  var scale = 1 + 0.07*Math.sin(a+0.9+ph);
  var rot = (isLeft?1:-1)*0.045*Math.sin(a+2.1+ph);
  var x = (isLeft ? (reach - W*0.045) : (W - hw + W*0.045 - reach)) + leanX;
  var pivotX = isLeft ? 0 : W;
  g.save();
  if(maskSpace){
    g.translate(offsetX, 0);
    g.scale(cols/W, rows/H);
  }
  g.translate(pivotX, cy);
  g.rotate(rot);
  g.scale(scale, scale);
  g.translate(-pivotX, -cy);
  g.drawImage(image, x, cy-hh/2, hw, hh);
  g.restore();
}

var RIPPLE_LIFE = 1.5;
var POINTER_RAD = 90;
var HALO_OUTER = 206;
var HALO_RING = 132;
var HALO_WIDTH = 74;
var GLOW_ALPHA = 0.16;

function render(rawT){
  if(!sheetLoaded || cols<1 || rows<1) return;
  var t = rawT % LOOP;
  ctx.clearRect(0,0,W,H);

  /* gentle pointer lean toward the cursor, smoothed and clamped */
  if(reduceMotion){
    leanX = 0; leanY = 0;
  } else if(pActive){
    var tx = clamp((px - W/2)/W, -0.5, 0.5) * 16;
    var ty = clamp((py - H*0.54)/H, -0.5, 0.5) * 10;
    leanX += (tx - leanX)*0.07;
    leanY += (ty - leanY)*0.07;
  } else {
    leanX += (0 - leanX)*0.07;
    leanY += (0 - leanY)*0.07;
  }

  var mL = mixAt(t, 6.2, 14.6, 1.6);
  var mR = mixAt(t, 2.4, 10.4, 1.6);

  /* pre-rendered depth glow behind the dots, cross-faded between both poses */
  if(tiles.LA.glow){
    ctx.save();
    ctx.globalAlpha = GLOW_ALPHA * (1 - mL);
    drawHand(ctx, tiles.LA.glow, t, true, 0, false);
    ctx.globalAlpha = GLOW_ALPHA * (1 - mR);
    drawHand(ctx, tiles.RA.glow, t, false, 0, false);
    if(mL > 0.001){
      ctx.globalAlpha = GLOW_ALPHA * mL;
      drawHand(ctx, tiles.LB.glow, t, true, 0, false);
    }
    if(mR > 0.001){
      ctx.globalAlpha = GLOW_ALPHA * mR;
      drawHand(ctx, tiles.RB.glow, t, false, 0, false);
    }
    ctx.restore();
  }

  var tw = cols*2;
  maskCtx.fillStyle="#fff";
  maskCtx.fillRect(0,0,tw,rows);
  drawHand(maskCtx, tiles.LA.canvas, t, true, 0, true);
  drawHand(maskCtx, tiles.RA.canvas, t, false, 0, true);
  drawHand(maskCtx, tiles.LB.canvas, t, true, cols, true);
  drawHand(maskCtx, tiles.RB.canvas, t, false, cols, true);
  try{
    maskData = maskCtx.getImageData(0,0,tw,rows).data;
  }catch(err){
    /* A tainted canvas must never leave the hero blank: swap to the
       synthetic blob sheet and repaint once. */
    if(tiles.LA.canvas.width !== 800){
      useFallbackTiles();
      if(!reduceMotion) render(rawT);
    }
    return;
  }

  var switchingL = mL>0.001 && mL<0.999;
  var switchingR = mR>0.001 && mR<0.999;
  var tick = Math.floor(t*7);

  var half = cols/2;
  /* Reset the reused coordinate buckets rather than allocating per frame. */
  var cap = rows*cols;
  ensureDots(cap);
  dotN = 0;
  accN = 0;

  for(var j=0;j<rows;j++){
    shiftArr[j] = hash(j,tick) > 0.965 ? Math.round((hash(tick,j)-0.5)*8) : 0;
  }

  /* active ripples: age in seconds, with bounding boxes for fast rejection */
  rip.length = 0;
  for(var r0=ripples.length-1;r0>=0;r0--){
    var age = rawT - ripples[r0].t0;
    if(age > RIPPLE_LIFE) ripples.splice(r0,1);
    else {
      var rrad = age*W*0.55;
      var rbw = step*2.6;
      rip.push({
        x:ripples[r0].x, y:ripples[r0].y, rad:rrad, bw:rbw,
        fade:1 - age/RIPPLE_LIFE,
        minX:ripples[r0].x - rrad - rbw, maxX:ripples[r0].x + rrad + rbw,
        minY:ripples[r0].y - rrad - rbw, maxY:ripples[r0].y + rrad + rbw
      });
    }
  }

  var sinT = Math.sin(t*3.2), cosT = Math.cos(t*3.2);
  var haloPulse = 0.72 + 0.28*Math.sin(rawT*4.2);
  var pActiveNow = pActive && !reduceMotion;
  var pX = px, pY = py;
  var hasRip = rip.length > 0;

  for(var j2=0;j2<rows;j2++){
    var shift = shiftArr[j2];
    var y = (j2+0.5)*rowStep;
    var rowBase = j2*tw*4;
    var bOffset = rowBase + cols*4;
    var anyRipRow = false;
    if(hasRip){
      for(var rb=0;rb<rip.length;rb++){
        if(y >= rip[rb].minY && y <= rip[rb].maxY){ anyRipRow = true; break; }
      }
    }
    for(var i=0;i<cols;i++){
      var idx = j2*cols + i;
      var seed = seedArr[idx];
      var si = i - shift;
      if(si < 0) si = 0; else if(si >= cols) si = cols - 1;
      var m = si < half ? mL : mR;
      var useB = seed < m;
      var lum = (useB ? maskData[bOffset + si*4] : maskData[rowBase + si*4]) / 255;
      var v = (1 - lum - 0.16) / 0.42;
      if(v > 1) v = 1; else if(v < 0) v = 0;

      if(v > 0){
        if((si<half?switchingL:switchingR) && Math.abs(seed-m)<0.12){
          v *= Math.abs(seed-m)/0.12;
          if(hash(si+tick, j2) <= 0.4) v *= 0.3;
        }
        v *= 0.86 + 0.14*(sinT*bCosArr[idx] + cosT*bSinArr[idx]);
        v *= fadeArr[idx];
      }
      if(v <= 0 && !pActiveNow && !anyRipRow) continue;

      var cxDot = 0;
      var warm = 0;

      /* --- pointer repel: dots near cursor shrink away --- */
      if(pActiveNow){
        cxDot = cxArr[i];
        var dxp = cxDot - pX, dyp = y - pY;
        var d2 = dxp*dxp + dyp*dyp;
        if(d2 < HALO_OUTER*HALO_OUTER){
          if(d2 < POINTER_RAD*POINTER_RAD){
            var f = Math.sqrt(d2)/POINTER_RAD;
            v *= 0.15 + 0.85*f*f;
          } else {
            /* halo: a warm ring of dots around the cursor hole */
            var dcur = Math.sqrt(d2);
            var ringF = 1 - Math.min(1, Math.abs(dcur - HALO_RING)/HALO_WIDTH);
            if(ringF > 0){
              v = Math.min(1, v + ringF*0.42*haloPulse);
              warm = ringF;
            }
          }
        }
      }

      /* --- click ripples: expanding ring that excites dots --- */
      if(anyRipRow){
        if(!cxDot) cxDot = cxArr[i];
        for(var rr=0; rr<rip.length; rr++){
          var rp = rip[rr];
          if(y < rp.minY || y > rp.maxY || cxDot < rp.minX || cxDot > rp.maxX) continue;
          var dxr = cxDot - rp.x, dyr = y - rp.y;
          var ring = Math.abs(Math.sqrt(dxr*dxr + dyr*dyr) - rp.rad);
          if(ring < rp.bw){
            var rel = 1 - ring/rp.bw;
            v = Math.min(1, v + rel*rp.fade);
            var rw = rel*rp.fade;
            if(rw > warm) warm = rw;
          }
        }
      }

      var li = v >= 0.87 ? 4 : v >= 0.65 ? 3 : v >= 0.39 ? 2 : v >= 0.13 ? 1 : 0;
      if(!li) continue;
      if(!cxDot) cxDot = cxArr[i];
      var rad = (li===1) ? R*0.38 : R*LEVELS[li];
      dotX[dotN] = cxDot; dotY[dotN] = y; dotR[dotN] = rad; lvlOf[dotN] = li; dotN++;
      if(warm > 0.18){
        ensureAcc(cap);
        accX[accN] = cxDot; accY[accN] = y; accR[accN] = rad; accLvlOf[accN] = li; accN++;
      }
    }
  }

  /* Fill level by level, in the same order the original loop did, so
     overlapping antialiased edges composite identically. */
  fillByLevel(ctx, dotX, dotY, dotR, lvlOf, dotN, dotColor);
  if(accN) fillByLevel(ctx, accX, accY, accR, accLvlOf, accN, accentColor);

  /* ripple sparks: a short-lived accent dust on click */
  if(sparks.length){
    for(var s0=sparks.length-1;s0>=0;s0--){
      if(rawT - sparks[s0].t0 > sparks[s0].life) sparks.splice(s0,1);
    }
    if(sparks.length){
      ctx.fillStyle = accentColor;
      ctx.strokeStyle = accentColor;
      ctx.lineCap = "round";
      for(var s1=0;s1<sparks.length;s1++){
        var sp = sparks[s1];
        var sa = rawT - sp.t0;
        var lifeK = 1 - sa/sp.life;
        if(lifeK <= 0) continue;
        var sx1 = sp.x + sp.vx*sa, sy1 = sp.y + sp.vy*sa + 30*sa*sa;
        if(s1 % 2 === 0){
          var sa0 = Math.max(0, sa - 0.05);
          ctx.globalAlpha = lifeK*0.42;
          ctx.lineWidth = Math.max(0.8, sp.size*0.65);
          ctx.beginPath();
          ctx.moveTo(sp.x + sp.vx*sa0, sp.y + sp.vy*sa0 + 30*sa0*sa0);
          ctx.lineTo(sx1, sy1);
          ctx.stroke();
        }
        ctx.globalAlpha = lifeK*0.9;
        ctx.beginPath();
        ctx.arc(sx1, sy1, sp.size*(0.5 + 0.5*lifeK), 0, 6.2832);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }
}

/* ---------- animation loop: only run while the hero is visible ---------- */
var t0 = performance.now();
var FRAME_MS = 1000/30;
var lastPaint = 0;
var rafId = 0;
var running = false;

function paintStatic(){
  leanX = 0; leanY = 0;
  ripples.length = 0; sparks.length = 0;
  pActive = false; px = py = -9999;
  render(0);
}
function startLoop(){
  if(reduceMotion || introPending || running || document.hidden || !heroVisible) return;
  running = true;
  lastPaint = 0;
  rafId = requestAnimationFrame(loop);
}
function stopLoop(){
  running = false;
  if(rafId) cancelAnimationFrame(rafId);
  rafId = 0;
}
function loop(now){
  if(!running) return;
  if(document.hidden || !heroVisible){ stopLoop(); return; }
  /* Paint at ~30fps on any refresh rate; the 2ms tolerance stops 60Hz
     displays from slipping to every third frame (20fps). */
  if(lastPaint && now - lastPaint < FRAME_MS - 2){
    rafId = requestAnimationFrame(loop);
    return;
  }
  lastPaint = now;
  render((now - t0)/1000);
  rafId = requestAnimationFrame(loop);
}

refreshColors();
function resizeAndPaint(){
  resize();
  if(reduceMotion || introPending) paintStatic();
}
var rto;
window.addEventListener("resize", function(){
  clearTimeout(rto);
  rto = setTimeout(resizeAndPaint, 100);
});
resize();
if(reduceMotion || introPending) paintStatic();
if(!introPending){
  startLoop();
  startTyping();
  startLogos();
}

/* only animate while the hero is on screen, and follow theme changes */
if(window.MutationObserver){
  new MutationObserver(function(){
    refreshColors();
    if(reduceMotion && heroVisible) paintStatic();
  }).observe(document.documentElement, {attributes:true, attributeFilter:["data-theme"]});
}
if("IntersectionObserver" in window){
  new IntersectionObserver(function(entries){
    heroVisible = entries[0].isIntersecting;
    if(heroVisible){
      if(reduceMotion) paintStatic(); else startLoop();
    } else {
      stopLoop();
    }
  }, {threshold:0.01}).observe(canvas);
}
document.addEventListener("visibilitychange", function(){
  if(document.hidden){ stopLoop(); return; }
  if(reduceMotion){ if(heroVisible) paintStatic(); }
  else startLoop();
});
if(window.matchMedia){
  var reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  var onReduceChange = function(e){
    reduceMotion = e.matches;
    if(reduceMotion){ stopLoop(); paintStatic(); revealCopy(); }
    else startLoop();
  };
  if(reduceMq.addEventListener) reduceMq.addEventListener("change", onReduceChange);
  else if(reduceMq.addListener) reduceMq.addListener(onReduceChange);
}

/* pointer events on the canvas */
canvas.addEventListener("pointermove", function(e){
  if(reduceMotion) return;
  var b = canvas.getBoundingClientRect();
  px = e.clientX - b.left; py = e.clientY - b.top; pActive = true;
});
canvas.addEventListener("pointerleave", function(){ pActive = false; px = py = -9999; });
function releaseTouch(e){
  if(e.pointerType && e.pointerType !== "mouse"){ pActive = false; px = py = -9999; }
}
canvas.addEventListener("pointerup", releaseTouch);
canvas.addEventListener("pointercancel", releaseTouch);
canvas.addEventListener("pointerdown", function(e){
  if(reduceMotion) return;
  var b = canvas.getBoundingClientRect();
  var sx = e.clientX - b.left, sy = e.clientY - b.top;
  var nowS = (performance.now() - t0)/1000;
  ripples.push({x:sx, y:sy, t0:nowS});
  if(ripples.length > 6) ripples.shift();
  for(var k=0;k<10;k++){
    var ang = Math.random()*Math.PI*2;
    var spd = 55 + Math.random()*115;
    sparks.push({
      x:sx, y:sy,
      vx:Math.cos(ang)*spd, vy:Math.sin(ang)*spd - 34,
      t0:nowS, life:0.5 + Math.random()*0.28, size:1.3 + Math.random()*1.5
    });
  }
  if(sparks.length > 36) sparks.splice(0, sparks.length - 36);
});

/* ---------- hero typing ---------- */
function startTyping(){
  if(typingStarted) return;
  typingStarted = true;
  /* safety net: never leave the hero copy hidden if the typing loop stalls */
  setTimeout(revealCopy, 3500);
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
  var cascadeAt = 0;

  Array.prototype.forEach.call(lines, function(line, lineIndex){
    if(lineIndex === 1 && chars.length) cascadeAt = chars.length;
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
  if(!cascadeAt) cascadeAt = Math.max(1, Math.floor(chars.length*0.45));

  /* cascade the subline + CTA once the first headline line lands */
  var copyP = document.querySelector(".copy p");
  var copyCta = document.querySelector(".copy .cta");
  var cascaded = false;
  function cascade(){
    if(cascaded) return;
    cascaded = true;
    if(copyP) setTimeout(function(){ copyP.classList.add("in"); }, 90);
    if(copyCta) setTimeout(function(){ copyCta.classList.add("in"); }, 190);
  }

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
    if(i >= cascadeAt || i === chars.length) cascade();

    var delay = 36 + Math.random() * 32;
    var next = chars[i];
    if(next){
      if(next.parentNode.parentNode !== c.parentNode.parentNode) delay = 230;
      else if(next.parentNode !== c.parentNode) delay += 50;
    }
    setTimeout(typeNext, delay);
  }

  window.addEventListener("resize", function(){
    if(current) placeCaret(current);
    else placeCaretAtStart();
  });
  setTimeout(typeNext, 260);
}

/* ---------- logo row stagger ---------- */
function startLogos(){
  if(logosStarted) return;
  logosStarted = true;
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
}
})();
