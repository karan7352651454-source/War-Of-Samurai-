
(() => {
"use strict";

const canvas = document.getElementById("c");
const ctx = canvas.getContext("2d", {alpha:false});
const hud = document.getElementById("hud");

const bg = new Image();
bg.src = "bg.png";

const sheet = new Image();
sheet.src = "sheet.png";

let W=0,H=0,DPR=1,floorY=0,camera=0;
let last=0,score=0,gameOver=false;

const keys={left:false,right:false};

const player={
 x:220,y:0,vy:0,facing:1,
 onGround:true,state:"idle",
 frame:0,timer:0,hp:100,
 dash:0,invincible:0
};

const obstacle={
 x:850,
 direction:-1,
 speed:110,
 radius:23
};

const WORLD=5000;
const GRAVITY=1750;
const JUMP=680;
const SPEED=260;

function resize(){
 DPR=Math.min(devicePixelRatio||1,1.5);
 W=innerWidth;H=innerHeight;
 canvas.width=Math.round(W*DPR);
 canvas.height=Math.round(H*DPR);
 ctx.setTransform(DPR,0,0,DPR,0,0);
 floorY=H*.81;
}
addEventListener("resize",resize);
resize();

// Cache background after loading to avoid repeated scaling.
let bgCache=null;

function prepareBackground(){
 if(!bg.complete||!bg.naturalWidth)return;

 const h=Math.round(H);
 const w=Math.round(h*bg.naturalWidth/bg.naturalHeight);

 bgCache=document.createElement("canvas");
 bgCache.width=w;
 bgCache.height=h;

 const bctx=bgCache.getContext("2d");
 bctx.drawImage(bg,0,0,w,h);
}
bg.onload=prepareBackground;

// Sprite sheet: 10 columns, 5 rows.
// First row = idle, second row = run.
const COLS=10;
const CELL_W=153.6;
const CELL_H=204.8;

const frameCanvas=document.createElement("canvas");
const frameCtx=frameCanvas.getContext("2d",{willReadFrequently:true});

const animation={
 idle:{row:0,count:10,delay:.13},
 run:{row:1,count:10,delay:.085},
 jump:{row:2,count:3,delay:.12},
 fall:{row:2,count:3,delay:.12}
};

const frames={};

sheet.onload=()=>{
 frameCanvas.width=Math.ceil(CELL_W);
 frameCanvas.height=Math.ceil(CELL_H);

 for(const state in animation){
  const a=animation[state];
  frames[state]=[];

  for(let i=0;i<a.count;i++){
   const sx=i*CELL_W;
   const sy=a.row*CELL_H;

   frameCtx.clearRect(0,0,frameCanvas.width,frameCanvas.height);
   frameCtx.drawImage(sheet,sx,sy,CELL_W,CELL_H,
     0,0,frameCanvas.width,frameCanvas.height);

   const pixels=frameCtx.getImageData(
     0,0,frameCanvas.width,frameCanvas.height
   ).data;

   let minX=frameCanvas.width,minY=frameCanvas.height;
   let maxX=-1,maxY=-1;

   for(let y=0;y<frameCanvas.height;y++){
    for(let x=0;x<frameCanvas.width;x++){
     if(pixels[(y*frameCanvas.width+x)*4+3]>25){
      minX=Math.min(minX,x);
      minY=Math.min(minY,y);
      maxX=Math.max(maxX,x);
      maxY=Math.max(maxY,y);
     }
    }
   }

   if(maxX<minX){
    frames[state].push(null);
    continue;
   }

   const crop=document.createElement("canvas");
   crop.width=maxX-minX+1;
   crop.height=maxY-minY+1;

   crop.getContext("2d").drawImage(
    frameCanvas,minX,minY,crop.width,crop.height,
    0,0,crop.width,crop.height
   );

   frames[state].push(crop);
  }
 }
};

function bindHold(id,key){
 const el=document.getElementById(id);
 if(!el)return;

 el.addEventListener("pointerdown",e=>{
  e.preventDefault();
  keys[key]=true;
  el.setPointerCapture(e.pointerId);
 });

 const release=e=>{
  e.preventDefault();
  keys[key]=false;
 };

 el.addEventListener("pointerup",release);
 el.addEventListener("pointercancel",release);
 el.addEventListener("lostpointercapture",()=>{
  keys[key]=false;
 });
}

bindHold("leftBtn","left");
bindHold("rightBtn","right");

function jump(){
 if(player.onGround&&!gameOver){
  player.vy=-JUMP;
  player.onGround=false;
 }
}

function dash(){
 if(!gameOver&&player.dash<=0){
  player.x+=player.facing*125;
  player.dash=.45;
  player.invincible=.45;
 }
}

document.getElementById("jumpBtn")
.addEventListener("pointerdown",e=>{
 e.preventDefault();jump();
});

document.getElementById("dashBtn")
.addEventListener("pointerdown",e=>{
 e.preventDefault();dash();
});

addEventListener("keydown",e=>{
 if(e.key==="ArrowLeft"||e.key==="a")keys.left=true;
 if(e.key==="ArrowRight"||e.key==="d")keys.right=true;
 if(e.key==="ArrowUp"||e.key===" ")jump();
 if(e.key==="Shift")dash();
});

addEventListener("keyup",e=>{
 if(e.key==="ArrowLeft"||e.key==="a")keys.left=false;
 if(e.key==="ArrowRight"||e.key==="d")keys.right=false;
});

addEventListener("blur",()=>{
 keys.left=false;keys.right=false;
});

function update(dt){

 if(gameOver)return;

 const moving=keys.left||keys.right;

 if(keys.left){
  player.x-=SPEED*dt;
  player.facing=-1;
 }
 if(keys.right){
  player.x+=SPEED*dt;
  player.facing=1;
 }

 player.x=Math.max(60,Math.min(WORLD-60,player.x));

 if(!player.onGround){
  player.vy+=GRAVITY*dt;
  player.y-=player.vy*dt;

  if(player.y<=0){
   player.y=0;
   player.vy=0;
   player.onGround=true;
  }
 }

 player.state=!player.onGround
  ?(player.vy>0?"fall":"jump")
  :(moving?"run":"idle");

 player.timer+=dt;
 const anim=animation[player.state];

 if(player.timer>=anim.delay){
  player.timer=0;
  player.frame++;
 }

 player.dash=Math.max(0,player.dash-dt);
 player.invincible=Math.max(0,player.invincible-dt);

 // Moving obstacle: avoid it using jump or dash.
 obstacle.x+=obstacle.direction*obstacle.speed*dt;

 if(obstacle.x<camera+100)obstacle.direction=1;
 if(obstacle.x>camera+W+150)obstacle.direction=-1;

 const playerScreen=player.x-camera;
 const obstacleScreen=obstacle.x-camera;

 const close=Math.abs(playerScreen-obstacleScreen)<48;
 const grounded=player.y<35;

 if(close&&grounded&&player.invincible<=0){
  player.hp=Math.max(0,player.hp-10);
  player.invincible=.8;
 }

 // Score for travelling forward.
 score=Math.max(score,Math.floor(player.x/10));

 const target=Math.max(0,player.x-W*.35);
 camera+=(target-camera)*Math.min(1,dt*6);

 if(player.hp<=0)gameOver=true;

 hud.textContent="HP: "+player.hp+" | SCORE: "+score;
}

function drawBackground(){
 if(!bgCache){
  ctx.fillStyle="#080b18";
  ctx.fillRect(0,0,W,H);
  return;
 }

 const bw=bgCache.width;
 const offset=-((camera*.55)%bw);

 for(let x=offset-bw;x<W+bw;x+=bw){
  ctx.drawImage(bgCache,x,0);
 }
}

function drawPlayer(){
 const list=frames[player.state]||frames.idle;
 if(!list||!list.length)return;

 const frame=list[player.frame%list.length];
 if(!frame)return;

 const height=Math.min(180,H*.32);
 const width=height*frame.width/frame.height;

 const x=player.x-camera;
 const y=floorY-player.y;

 ctx.save();
 ctx.translate(x,y);

 if(player.facing<0)ctx.scale(-1,1);

 if(player.invincible>0&&Math.floor(performance.now()/90)%2===0){
  ctx.globalAlpha=.5;
 }

 ctx.imageSmoothingEnabled=true;
 ctx.imageSmoothingQuality="high";

 ctx.drawImage(frame,-width/2,-height,width,height);
 ctx.restore();
}

function drawObstacle(){
 const x=obstacle.x-camera;
 const y=floorY-25;

 ctx.save();
 ctx.fillStyle="#ff5b4d";
 ctx.shadowColor="#ff3b30";
 ctx.shadowBlur=14;

 ctx.beginPath();
 ctx.arc(x,y,obstacle.radius,0,Math.PI*2);
 ctx.fill();

 ctx.shadowBlur=0;
 ctx.fillStyle="#fff";
 ctx.beginPath();
 ctx.arc(x,y,7,0,Math.PI*2);
 ctx.fill();

 ctx.restore();
}

function drawGameOver(){
 if(!gameOver)return;

 ctx.fillStyle="rgba(0,0,0,.75)";
 ctx.fillRect(0,0,W,H);

 ctx.fillStyle="white";
 ctx.textAlign="center";
 ctx.font="bold 30px Arial";
 ctx.fillText("GAME OVER",W/2,H/2);
 ctx.font="18px Arial";
 ctx.fillText("Refresh to restart",W/2,H/2+38);
}

function loop(time){
 const dt=Math.min((time-last)/1000||0,.025);
 last=time;

 update(dt);

 drawBackground();
 drawObstacle();
 drawPlayer();
 drawGameOver();

 requestAnimationFrame(loop);
}

requestAnimationFrame(loop);

})();
