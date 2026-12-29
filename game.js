const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const titleScreen = document.getElementById("title-screen");
const startBtn = document.getElementById("start-btn");
const hud = document.getElementById("hud");

const WIDTH = canvas.width;
const HEIGHT = canvas.height;
const GRAVITY = 0.58;
const FLOOR_Y = HEIGHT - 56;

let gameStarted = false;
let animTime = 0;

// Input state
const keys = {
  left: false,
  right: false,
  jump: false,
};

// Floating botanical pollen motes in the conservatory
const motes = Array.from({ length: 34 }, () => ({
  x: Math.random() * WIDTH,
  y: Math.random() * (FLOOR_Y - 30),
  r: 1.2 + Math.random() * 2.2,
  vx: (Math.random() - 0.5) * 0.25,
  vy: -0.12 - Math.random() * 0.22,
  alpha: 0.25 + Math.random() * 0.45,
}));

// Basic platforms in the Botanical Training Room
const platforms = [
  // Main conservatory floor
  { x: 0, y: FLOOR_Y, w: WIDTH, h: 56, type: "floor" },
  // Elevated wrought-iron & glasshouse platforms
  { x: 110, y: 390, w: 170, h: 16, type: "iron" },
  { x: 350, y: 325, w: 190, h: 16, type: "iron" },
  { x: 615, y: 265, w: 180, h: 16, type: "iron" },
  { x: 740, y: 380, w: 150, h: 16, type: "iron" },
];

// Player character
const player = {
  x: 72,
  y: FLOOR_Y - 46,
  w: 28,
  h: 46,
  vx: 0,
  vy: 0,
  speed: 4.3,
  accel: 0.65,
  friction: 0.78,
  jumpForce: -12.2,
  coyoteFrames: 0,
  jumpBufferFrames: 0,
  onGround: false,
  facing: 1,
  walkCycle: 0,
};

function startGame() {
  if (gameStarted) return;
  gameStarted = true;
  titleScreen.classList.add("hidden");
  hud.classList.remove("hidden");
}

startBtn.addEventListener("click", startGame);

window.addEventListener("keydown", (e) => {
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(e.code)) {
    e.preventDefault();
  }
  if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = true;
  if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = true;
  if (e.code === "ArrowUp" || e.code === "KeyW" || e.code === "Space") {
    if (!keys.jump) player.jumpBufferFrames = 7;
    keys.jump = true;
    if (!gameStarted && e.code === "Space") startGame();
  }
});

window.addEventListener("keyup", (e) => {
  if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = false;
  if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = false;
  if (e.code === "ArrowUp" || e.code === "KeyW" || e.code === "Space") {
    keys.jump = false;
  }
});

function update() {
  animTime += 0.016;

  // Update floating pollen motes
  for (const m of motes) {
    m.x += m.vx + Math.sin(animTime + m.y * 0.02) * 0.12;
    m.y += m.vy;
    if (m.y < 10) {
      m.y = FLOOR_Y - 12;
      m.x = Math.random() * WIDTH;
    }
    if (m.x < 0) m.x = WIDTH;
    if (m.x > WIDTH) m.x = 0;
  }

  if (!gameStarted) return;

  // Horizontal movement (left & right)
  if (keys.left && !keys.right) {
    player.vx = Math.max(player.vx - player.accel, -player.speed);
    player.facing = -1;
  } else if (keys.right && !keys.left) {
    player.vx = Math.min(player.vx + player.accel, player.speed);
    player.facing = 1;
  } else {
    player.vx *= player.friction;
    if (Math.abs(player.vx) < 0.1) player.vx = 0;
  }

  // Coyote time & jump buffering
  if (player.onGround) {
    player.coyoteFrames = 6;
  } else if (player.coyoteFrames > 0) {
    player.coyoteFrames--;
  }

  if (player.jumpBufferFrames > 0) {
    player.jumpBufferFrames--;
  }

  // Jump
  if (player.jumpBufferFrames > 0 && player.coyoteFrames > 0) {
    player.vy = player.jumpForce;
    player.onGround = false;
    player.coyoteFrames = 0;
    player.jumpBufferFrames = 0;
  }

  // Variable jump height when key is released early
  if (!keys.jump && player.vy < -4) {
    player.vy *= 0.65;
  }

  // Gravity
  player.vy += GRAVITY;
  if (player.vy > 14) player.vy = 14;

  // Move X & clamp to conservatory walls
  player.x += player.vx;
  if (player.x < 12) player.x = 12;
  if (player.x + player.w > WIDTH - 12) player.x = WIDTH - 12 - player.w;

  // Move Y & resolve platform collisions
  const prevBottom = player.y + player.h;
  player.y += player.vy;
  player.onGround = false;

  for (const p of platforms) {
    const withinX = player.x + player.w > p.x + 4 && player.x < p.x + p.w - 4;
    if (!withinX) continue;

    if (player.vy >= 0 && prevBottom <= p.y + 6 && player.y + player.h >= p.y) {
      player.y = p.y - player.h;
      player.vy = 0;
      player.onGround = true;
    }
  }

  if (Math.abs(player.vx) > 0.4 && player.onGround) {
    player.walkCycle += 0.22;
  } else {
    player.walkCycle = 0;
  }
}

function drawConservatoryBackground() {
  // Sky / glasshouse exterior gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  skyGrad.addColorStop(0, "#1c3b2e");
  skyGrad.addColorStop(0.55, "#264e3d");
  skyGrad.addColorStop(1, "#173025");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Soft sunlit rays streaming through the glass roof
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < 3; i++) {
    const rx = 140 + i * 280;
    const rayGrad = ctx.createLinearGradient(rx, 0, rx + 120, FLOOR_Y);
    rayGrad.addColorStop(0, "rgba(195, 245, 205, 0.14)");
    rayGrad.addColorStop(1, "rgba(195, 245, 205, 0.0)");
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(rx, 0);
    ctx.lineTo(rx + 120, 0);
    ctx.lineTo(rx + 260, FLOOR_Y);
    ctx.lineTo(rx + 70, FLOOR_Y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Arched Victorian conservatory glass panes
  ctx.strokeStyle = "rgba(176, 224, 190, 0.22)";
  ctx.lineWidth = 3;
  const bayWidth = 160;
  for (let x = 0; x <= WIDTH; x += bayWidth) {
    // Vertical iron mullions
    ctx.beginPath();
    ctx.moveTo(x, 70);
    ctx.lineTo(x, FLOOR_Y);
    ctx.stroke();

    // Arched top
    if (x < WIDTH) {
      ctx.beginPath();
      ctx.arc(x + bayWidth / 2, 70, bayWidth / 2, Math.PI, 0);
      ctx.stroke();
    }
  }

  // Horizontal glass transom bars
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(176, 224, 190, 0.14)";
  for (const y of [150, 260, 370]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(WIDTH, y);
    ctx.stroke();
  }

  // Background silhouettes of conservatory palms & ferns
  ctx.fillStyle = "rgba(18, 42, 31, 0.55)";
  drawFoliageSilhouette(90, FLOOR_Y, 1.1);
  drawFoliageSilhouette(480, FLOOR_Y, 1.3);
  drawFoliageSilhouette(850, FLOOR_Y, 1.0);

  // Floating pollen motes
  for (const m of motes) {
    ctx.fillStyle = `rgba(220, 250, 215, ${m.alpha})`;
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFoliageSilhouette(cx, baseY, scale) {
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(scale, scale);
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.ellipse(i * 16, -48 - Math.abs(i) * 4, 10, 48, i * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPlatforms() {
  for (const p of platforms) {
    if (p.type === "floor") {
      // Conservatory stone floor
      const floorGrad = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
      floorGrad.addColorStop(0, "#2f4f3f");
      floorGrad.addColorStop(1, "#1a2d24");
      ctx.fillStyle = floorGrad;
      ctx.fillRect(p.x, p.y, p.w, p.h);

      // Mossy top trim
      ctx.fillStyle = "#5aa874";
      ctx.fillRect(p.x, p.y, p.w, 4);
    } else {
      // Wrought-iron botanical platform
      ctx.fillStyle = "#223b30";
      ctx.fillRect(p.x, p.y, p.w, p.h);

      ctx.fillStyle = "#76c893";
      ctx.fillRect(p.x, p.y, p.w, 4);

      ctx.strokeStyle = "rgba(170, 226, 188, 0.35)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(p.x, p.y, p.w, p.h);
    }
  }
}

function drawPlayer() {
  const cx = player.x + player.w / 2;
  const bob = player.onGround ? Math.abs(Math.sin(player.walkCycle)) * 2.5 : 0;

  ctx.save();
  ctx.translate(cx, player.y + player.h);
  ctx.scale(player.facing, 1);

  // Shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
  ctx.beginPath();
  ctx.ellipse(0, 0, 14, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  const stride = player.onGround ? Math.sin(player.walkCycle) * 5 : 3;
  ctx.strokeStyle = "#1d2d25";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-4, -14);
  ctx.lineTo(-4 - stride, -2);
  ctx.moveTo(4, -14);
  ctx.lineTo(4 + stride, -2);
  ctx.stroke();

  // Botanical coat / tunic
  ctx.fillStyle = "#4ca870";
  ctx.beginPath();
  ctx.roundRect(-11, -33 - bob, 22, 21, 5);
  ctx.fill();

  // Satchel strap
  ctx.strokeStyle = "#d8b26e";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-8, -32 - bob);
  ctx.lineTo(8, -16 - bob);
  ctx.stroke();

  // Head
  ctx.fillStyle = "#f2dcc4";
  ctx.beginPath();
  ctx.arc(0, -39 - bob, 9, 0, Math.PI * 2);
  ctx.fill();

  // Botanist cap & leaf crest
  ctx.fillStyle = "#2b5940";
  ctx.beginPath();
  ctx.arc(0, -42 - bob, 9, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(-10, -43 - bob, 22, 3);

  // Eye
  ctx.fillStyle = "#19261f";
  ctx.beginPath();
  ctx.arc(4, -39 - bob, 1.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function loop() {
  update();
  drawConservatoryBackground();
  drawPlatforms();
  drawPlayer();
  requestAnimationFrame(loop);
}

loop();
