
// WAR OF SAMURAI - GAME.JS
// Movement, jump, camera, background repeat, mobile controls
// Required files: bg.png and sheet.png

(() => {
"use strict";

const canvas = document.getElementById("c");
const ctx = canvas.getContext("2d");

const bg = new Image();
bg.src = "bg.png";

const sheet = new Image();
sheet.src = "sheet.png";

let W, H, DPR, cameraX = 0;
let lastTime = 0;
let floorY = 0;

const player = {
  x: 220,
  y: 0,
  vy: 0,
  speed: 280,
  facing: 1,
  onGround: true,
  state: "idle",
  frame: 0,
  timer: 0
};

const keys = { left:false, right:false };

const GRAVITY = 1900;
const JUMP_POWER = 720;
const CHARACTER_HEIGHT = 180;

// Actual source rectangles from the new 1536x1024 sheet.
const FRAMES = {
  idle: [
    [27,10,141,183],
    [186,10,131,183],
    [332,10,139,183],
    [488,11,132,182],
    [637,11,124,182]
  ],

  run: [
    [16,235,128,152],
    [162,235,131,153],
    [315,235,141,155],
    [469,238,135,145],
    [613,241,139,149],
    [795,249,129,141],
    [938,237,111,147],
    [1076,232,97,131],
    [1195,231,131,159],
    [1365,229,117,160]
  ],

  jump: [
    [938,237,111,147],
    [1076,232,97,131],
    [1195,231,131,159],
    [1365,229,117,160]
  ],

  fall: [
    [1195,231,131,159],
    [1365,229,117,160]
  ]
};

const prepared = {};

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);

  W = window.innerWidth;
  H = window.innerHeight;

  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);

  canvas.style.width = W + "px";
  canvas.style.height = H + "px";

  ctx.setTransform(DPR,0,0,DPR,0,0);

  floorY = H * 0.80;
}

window.addEventListener("resize", resize);
resize();

// Prepare transparent individual character frames.
sheet.onload = () => {
  for (const state in FRAMES) {
    prepared[state] = FRAMES[state].map(rect => {
      const [x,y,w,h] = rect;

      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;

      const g = c.getContext("2d");
      g.drawImage(sheet,x,y,w,h,0,0,w,h);

      return { image:c, width:w, height:h };
    });
  }
};

function bindHold(id,key) {
  const el = document.getElementById(id);
  if (!el) return;

  el.addEventListener("pointerdown",e => {
    e.preventDefault();
    keys[key] = true;
    el.setPointerCapture?.(e.pointerId);
  });

  const release = e => {
    e.preventDefault();
    keys[key] = false;
  };

  el.addEventListener("pointerup",release);
  el.addEventListener("pointercancel",release);
  el.addEventListener("lostpointercapture",() => {
    keys[key] = false;
  });
}

bindHold("leftBtn","left");
bindHold("rightBtn","right");

function jump() {
  if (!player.onGround) return;

  player.vy = -JUMP_POWER;
  player.onGround = false;
  player.state = "jump";
  player.frame = 0;
}

const jumpBtn = document.getElementById("jumpBtn");

if (jumpBtn) {
  jumpBtn.addEventListener("pointerdown",e => {
    e.preventDefault();
    jump();
  });
}

window.addEventListener("keydown",e => {
  if (e.key === "ArrowLeft" || e.key === "a")
    keys.left = true;

  if (e.key === "ArrowRight" || e.key === "d")
    keys.right = true;

  if (e.key === "ArrowUp" || e.key === " ")
    jump();
});

window.addEventListener("keyup",e => {
  if (e.key === "ArrowLeft" || e.key === "a")
    keys.left = false;

  if (e.key === "ArrowRight" || e.key === "d")
    keys.right = false;
});

window.addEventListener("blur",() => {
  keys.left = false;
  keys.right = false;
});

function update(dt) {

  let moving = false;

  if (keys.left) {
    player.x -= player.speed * dt;
    player.facing = -1;
    moving = true;
  }

  if (keys.right) {
    player.x += player.speed * dt;
    player.facing = 1;
    moving = true;
  }

  player.x = Math.max(50,player.x);

  if (!player.onGround) {
    player.vy += GRAVITY * dt;
    player.y += player.vy * dt;

    if (player.y <= 0) {
      player.y = 0;
      player.vy = 0;
      player.onGround = true;
      player.state = moving ? "run" : "idle";
    } else {
      player.state = player.vy < 0 ? "jump" : "fall";
    }
  } else {
    player.state = moving ? "run" : "idle";
  }

  // Smooth camera follows the player.
  const target = Math.max(0,player.x - W * 0.36);

  cameraX += (target-cameraX) * Math.min(1,dt*7);

  // Animation speed.
  player.timer += dt;

  const delay = player.state === "idle" ? 0.16 : 0.105;

  if (player.timer >= delay) {
    player.timer = 0;
    player.frame++;
  }
}

function drawBackground() {

  if (!bg.complete || !bg.naturalWidth) {
    ctx.fillStyle = "#080d20";
    ctx.fillRect(0,0,W,H);
    return;
  }

  const tileW = H * bg.naturalWidth / bg.naturalHeight;

  // Parallax scrolling and horizontal repeat.
  const offset = -((cameraX * 0.65) % tileW);

  for (let x = offset-tileW; x < W+tileW; x += tileW) {
    ctx.drawImage(bg,x,0,tileW,H);
  }
}

function drawPlayer() {

  const list = prepared[player.state] || prepared.idle;

  if (!list || !list.length) return;

  const frame = list[player.frame % list.length];

  const scale = CHARACTER_HEIGHT / frame.height;
  const dw = frame.width * scale;
  const dh = CHARACTER_HEIGHT;

  const screenX = player.x-cameraX;
  const screenY = floorY-player.y;

  ctx.save();

  ctx.translate(screenX,screenY);

  if (player.facing === -1)
    ctx.scale(-1,1);

  // Ground shadow.
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath();
  ctx.ellipse(0,3,30,7,0,0,Math.PI*2);
  ctx.fill();

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  ctx.drawImage(
    frame.image,
    -dw/2,
    -dh,
    dw,
    dh
  );

  ctx.restore();
}

function drawHealth() {
  const x = 18;
  const y = 20;
  const w = 170;
  const h = 17;

  ctx.fillStyle = "#101010";
  ctx.fillRect(x-3,y-3,w+6,h+6);

  ctx.fillStyle = "#00e5ff";
  ctx.fillRect(x,y,w,h);
}

function gameLoop(time) {

  const dt = Math.min((time-lastTime)/1000 || 0,0.033);
  lastTime = time;

  update(dt);

  ctx.clearRect(0,0,W,H);

  drawBackground();
  drawPlayer();
  drawHealth();

  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);

})();
