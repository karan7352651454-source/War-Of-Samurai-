// game.js - War of Samurai (Exact Frame Coordinates)

const c = document.getElementById('c');
const ctx = c.getContext('2d');
function resize() { c.width = window.innerWidth; c.height = window.innerHeight; }
resize(); window.addEventListener('resize', resize);

const keys = {left:false, right:false};
function bind(id, down, up) {
  const el = document.getElementById(id);
  el.addEventListener('touchstart', e=>{e.preventDefault(); down();});
  el.addEventListener('touchend', e=>{e.preventDefault(); up();});
  el.addEventListener('mousedown', e=>{e.preventDefault(); down();});
  el.addEventListener('mouseup', e=>{e.preventDefault(); up();});
}
bind('leftBtn', ()=>keys.left=true, ()=>keys.left=false);
bind('rightBtn', ()=>keys.right=true, ()=>keys.right=false);
document.getElementById('jumpBtn').addEventListener('touchstart', e=>{e.preventDefault(); playerJump();});
document.getElementById('jumpBtn').addEventListener('mousedown', e=>{e.preventDefault(); playerJump();});
document.getElementById('atkBtn').addEventListener('touchstart', e=>{e.preventDefault(); playerAttack();});
document.getElementById('atkBtn').addEventListener('mousedown', e=>{e.preventDefault(); playerAttack();});

const bg = new Image(); bg.src = 'bg.png'; let bgLoaded = false;
bg.onload = () => { bgLoaded = true; };
const sheet = new Image(); sheet.src = 'sheet.png'; let sheetLoaded = false;
sheet.onload = () => { sheetLoaded = true; };

const GROUND_OFFSET = 70;
const WORLD_WIDTH = 3000;
let cameraX = 0;

const player = {
  x: 200, y: 0, vy: 0, onGround: true, facing: 1,
  hp: 100, state: 'idle', atkTimer: 0,
  animTime: 0, frameIndex: 0
};

// Exact frame coords from ChatGPT analysis
const FRAMES = {
  idle: [
    {x: 484, y: 41, w: 105, h: 130},
    {x: 602, y: 43, w: 103, h: 128},
    {x: 719, y: 41, w: 106, h: 130}
  ],
  run: [
    {x: 892, y: 52, w: 117, h: 120},
    {x: 1016, y: 53, w: 127, h: 120},
    {x: 1146, y: 64, w: 114, h: 110},
    {x: 1256, y: 78, w: 128, h: 100}
  ],
  jump: [
    {x: 778, y: 249, w: 145, h: 110},
    {x: 921, y: 249, w: 112, h: 110}
  ],
  fall: [
    {x: 1049, y: 254, w: 110, h: 100},
    {x: 1173, y: 258, w: 100, h: 100}
  ],
  attack: [
    {x: 480, y: 470, w: 150, h: 130},
    {x: 690, y: 470, w: 150, h: 130},
    {x: 900, y: 470, w: 150, h: 130}
  ]
};

function playerJump() {
  if (player.onGround && player.state !== 'attack') {
    player.vy = -16; player.onGround = false; player.state = 'jump';
  }
}
function playerAttack() {
  if (player.atkTimer <= 0) { player.atkTimer = 25; player.state = 'attack'; }
}

function drawPlayer() {
  const gy = c.height - GROUND_OFFSET;
  const screenX = player.x - cameraX;
  const screenY = gy - player.y;
  ctx.save();
  ctx.translate(screenX, screenY);
  if (!player.onGround) {
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(0, player.y, 30, 8, 0, 0, Math.PI*2); ctx.fill();
  }
  if (player.facing < 0) ctx.scale(-1, 1);

  if (sheetLoaded) {
    const frames = FRAMES[player.state] || FRAMES.idle;
    const f = frames[player.frameIndex % frames.length];
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const destH = 200;
    const destW = (f.w / f.h) * destH;
    ctx.drawImage(sheet, f.x, f.y, f.w, f.h, -destW/2, -destH + 10, destW, destH);
  } else {
    ctx.fillStyle = '#0a0a0f';
    ctx.beginPath(); ctx.arc(0, -60, 15, 0, Math.PI*2); ctx.fill();
    ctx.fillRect(-15, -50, 30, 50);
  }

  if (player.state === 'attack') {
    const prog = 1 - (player.atkTimer / 25);
    ctx.strokeStyle = `rgba(255,30,60,${1-prog})`;
    ctx.lineWidth = 10;
    ctx.shadowColor = '#ff1744'; ctx.shadowBlur = 25;
    ctx.beginPath();
    ctx.arc(45, -90, 70, -1.5 + prog*2.5, 0.5 + prog*2.5);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}

function update() {
  if (player.state !== 'attack') {
    if (keys.left) { player.x -= 4.5; player.facing = -1; player.state = 'run'; }
    else if (keys.right) { player.x += 4.5; player.facing = 1; player.state = 'run'; }
    else if (player.onGround) { player.state = 'idle'; }
  }
  player.x = Math.max(60, Math.min(WORLD_WIDTH - 60, player.x));
  const targetCam = player.x - c.width * 0.35;
  cameraX += (targetCam - cameraX) * 0.1;
  cameraX = Math.max(0, Math.min(WORLD_WIDTH - c.width, cameraX));
  if (!player.onGround) {
    player.vy += 0.9; player.y -= player.vy;
    if (player.y <= 0) { player.y = 0; player.vy = 0; player.onGround = true; player.state = 'idle'; }
    else { player.state = player.vy < 0 ? 'jump' : 'fall'; }
  }
  if (player.atkTimer > 0) {
    player.atkTimer--;
    if (player.atkTimer === 0) player.state = 'idle';
  }
  player.animTime++;
  if (player.animTime > 8) { player.frameIndex++; player.animTime = 0; }
}

function loop() {
  update();
  if (bgLoaded) {
    const bgW = c.height * (bg.width / bg.height);
    const offset = -(cameraX % bgW);
    ctx.drawImage(bg, offset, 0, bgW, c.height);
    ctx.drawImage(bg, offset + bgW, 0, bgW, c.height);
  } else {
    ctx.fillStyle = '#0a0407'; ctx.fillRect(0, 0, c.width, c.height);
  }
  drawPlayer();
  ctx.fillStyle = '#000'; ctx.fillRect(20, 20, 160, 16);
  ctx.fillStyle = '#00e5ff'; ctx.fillRect(22, 22, player.hp * 1.56, 12);
  requestAnimationFrame(loop);
}
loop();
