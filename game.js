const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const titleScreen = document.getElementById("title-screen");
const startBtn = document.getElementById("start-btn");
const hud = document.getElementById("hud");
const hudCircuit = document.getElementById("hud-circuit");
const contaminationFill = document.getElementById("contamination-fill");
const contaminationPct = document.getElementById("contamination-pct");
const sporeWarning = document.getElementById("spore-warning");
const successBanner = document.getElementById("success-banner");
const successText = document.getElementById("success-text");
const levelCompleteScreen = document.getElementById("level-complete");
const replayBtn = document.getElementById("replay-btn");
const restartBtn = document.getElementById("restart-btn");

const WIDTH = canvas.width;
const HEIGHT = canvas.height;
const GRAVITY = 0.58;
const FLOOR_Y = HEIGHT - 56;

let gameStarted = false;
let levelCompleted = false;
let animTime = 0;
let contamination = 0;
let sporeWarningTimer = 0;
let powerCharge = 0;
let powerRestored = false;

// Checkpoint & respawn state
const checkpoint = {
  x: 800,
  y: 380,
  activated: false,
};
let respawnPoint = { x: 72, y: FLOOR_Y - 46 };

// Conservatory Exit Portal (unlocks when rotor is synchronized)
const exitPortal = {
  x: 875,
  y: 380,
  w: 36,
  h: 56,
};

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

// Safe Areas (purified air zones) & Contaminated Zones (spore-heavy mist)
const safeAreas = [
  { x: 20, y: FLOOR_Y - 120, w: 120, h: 120, label: "Safe Zone" },
  { x: 760, y: 290, w: 160, h: 90, label: "Purified" },
];

const contaminatedZones = [
  { x: 455, y: 315, w: 270, h: 170, label: "Contaminated Zone" },
];

// Moving spore-drift contamination particles
const spores = Array.from({ length: 16 }, () => ({
  x: Math.random() * WIDTH,
  y: 90 + Math.random() * (FLOOR_Y - 130),
  r: 3.5 + Math.random() * 3.5,
  vx: (Math.random() < 0.5 ? -1 : 1) * (0.45 + Math.random() * 0.55),
  phase: Math.random() * Math.PI * 2,
}));

// Basic & moving platforms in the Botanical Training Room
const platforms = [
  // Main conservatory floor (split around a conservatory pit beneath the unstable tiles)
  { x: 0, y: FLOOR_Y, w: 535, h: 56, type: "floor", dx: 0, dy: 0 },
  { x: 725, y: FLOOR_Y, w: WIDTH - 725, h: 56, type: "floor", dx: 0, dy: 0 },
  // Elevated wrought-iron & glasshouse platforms
  { x: 110, y: 390, w: 170, h: 16, type: "iron", dx: 0, dy: 0 },
  { x: 350, y: 325, w: 190, h: 16, type: "iron", dx: 0, dy: 0 },
  { x: 615, y: 265, w: 180, h: 16, type: "iron", dx: 0, dy: 0 },
  { x: 420, y: 205, w: 150, h: 14, type: "iron", dx: 0, dy: 0 },
  { x: 740, y: 380, w: 150, h: 16, type: "iron", dx: 0, dy: 0 },
  // Moving botanical lift platforms
  {
    x: 260,
    y: 230,
    w: 115,
    h: 16,
    type: "moving",
    baseX: 260,
    baseY: 230,
    rangeX: 95,
    rangeY: 0,
    speed: 1.4,
    phase: 0,
    dx: 0,
    dy: 0,
  },
  {
    x: 825,
    y: 300,
    w: 100,
    h: 16,
    type: "moving",
    baseX: 825,
    baseY: 300,
    rangeX: 0,
    rangeY: 65,
    speed: 1.3,
    phase: 1.2,
    dx: 0,
    dy: 0,
  },
  // Unstable floor tiles (2-second countdown jumping challenge)
  {
    x: 465,
    y: 415,
    w: 75,
    h: 16,
    type: "unstable",
    state: "idle", // "idle" | "counting" | "fallen"
    timer: 2.0,
    respawnTimer: 0,
    dx: 0,
    dy: 0,
  },
  {
    x: 555,
    y: 375,
    w: 75,
    h: 16,
    type: "unstable",
    state: "idle",
    timer: 2.0,
    respawnTimer: 0,
    dx: 0,
    dy: 0,
  },
  {
    x: 645,
    y: 335,
    w: 75,
    h: 16,
    type: "unstable",
    state: "idle",
    timer: 2.0,
    respawnTimer: 0,
    dx: 0,
    dy: 0,
  },
];

// Pressed Flora Commutator Switches & their electrical conduit paths
const commutators = [
  {
    id: "fern-commutator",
    label: "Fern Press",
    x: 195,
    y: 390,
    active: false,
    // Conduit path from switch to conservatory grow-lamp node
    wire: [
      { x: 195, y: 390 },
      { x: 195, y: 425 },
      { x: 310, y: 425 },
      { x: 310, y: 215 },
      { x: 445, y: 215 },
    ],
    node: { x: 445, y: 215, label: "Canopy Lamp A" },
  },
  {
    id: "lily-commutator",
    label: "Lily Press",
    x: 445,
    y: 325,
    active: false,
    wire: [
      { x: 445, y: 325 },
      { x: 445, y: 265 },
      { x: 502, y: 265 },
      { x: 502, y: 191 },
    ],
    node: { x: 502, y: 265, label: "Canopy Relay" },
  },
  {
    id: "moss-commutator",
    label: "Moss Press",
    x: 705,
    y: 265,
    active: false,
    wire: [
      { x: 705, y: 265 },
      { x: 705, y: 215 },
      { x: 560, y: 215 },
    ],
    node: { x: 560, y: 215, label: "Canopy Lamp B" },
  },
];

// Multiple rotating mechanical rotors/motors for rotor-based electrical connections
const rotors = [
  {
    x: 502,
    y: 165,
    radius: 26,
    angle: 0,
    speed: 0.025,
    connected: false,
    synchronized: false,
  },
  {
    x: 705,
    y: 165,
    radius: 22,
    angle: Math.PI / 2,
    speed: -0.032,
    connected: false,
    synchronized: false,
  },
];

// Crumbling debris particles
const debris = [];

function spawnCrumbleDebris(x, y, w, count = 8) {
  for (let i = 0; i < count; i++) {
    debris.push({
      x: x + Math.random() * w,
      y: y + Math.random() * 10,
      vx: (Math.random() - 0.5) * 2.2,
      vy: 0.8 + Math.random() * 2.2,
      size: 3 + Math.random() * 4,
      alpha: 1,
    });
  }
}

function updateContaminationUI() {
  const pct = Math.min(100, Math.round(contamination));
  contaminationFill.style.width = `${pct}%`;
  contaminationPct.textContent = `${pct}%`;
  sporeWarning.classList.toggle("hidden", sporeWarningTimer <= 0);
}

function respawnPlayer() {
  player.x = respawnPoint.x;
  player.y = respawnPoint.y;
  player.vx = 0;
  player.vy = 0;
  player.onGround = false;
  contamination = 0;
  sporeWarningTimer = 0;
  updateContaminationUI();
}

function resetLevel() {
  levelCompleted = false;
  levelCompleteScreen.classList.add("hidden");
  checkpoint.activated = false;
  respawnPoint = { x: 72, y: FLOOR_Y - player.h };
  for (const c of commutators) c.active = false;
  for (const r of rotors) {
    r.synchronized = false;
    r.connected = false;
  }
  powerCharge = 0;
  powerRestored = false;
  hudCircuit.textContent = `0/${commutators.length} Active`;
  successBanner.classList.add("hidden");
  respawnPlayer();
}

replayBtn.addEventListener("click", resetLevel);
restartBtn.addEventListener("click", () => {
  resetLevel();
  gameStarted = false;
  hud.classList.add("hidden");
  titleScreen.classList.remove("hidden");
});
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
  if ((e.code === "KeyE" || e.code === "Enter") && gameStarted) {
    toggleNearbyCommutator();
  }
});

window.addEventListener("keyup", (e) => {
  if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = false;
  if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = false;
  if (e.code === "ArrowUp" || e.code === "KeyW" || e.code === "Space") {
    keys.jump = false;
  }
});

function getNearbyCommutator() {
  const px = player.x + player.w / 2;
  const py = player.y + player.h / 2;
  for (const c of commutators) {
    const dist = Math.hypot(px - c.x, py - (c.y - 18));
    if (dist < 46) return c;
  }
  return null;
}

function toggleNearbyCommutator() {
  const target = getNearbyCommutator();
  if (!target) return;
  target.active = !target.active;
  const activeCount = commutators.filter((c) => c.active).length;
  hudCircuit.textContent = `${activeCount}/${commutators.length} Active`;

  const allAligned = activeCount === commutators.length;
  successBanner.classList.toggle("hidden", !allAligned);
}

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

  // Update multiple rotating mechanical rotors/motors
  const allCommutatorsActive = commutators.every((c) => c.active);
  for (const r of rotors) {
    if (!r.synchronized) {
      r.angle = (r.angle + r.speed) % (Math.PI * 2);
    }
    const modAngle = Math.abs(r.angle) % Math.PI;
    const isRotorAligned = modAngle < 0.42 || modAngle > Math.PI - 0.42;
    r.connected = allCommutatorsActive && isRotorAligned;

    if (r.connected && !r.synchronized) {
      r.synchronized = true;
      r.angle = 0;
    } else if (!allCommutatorsActive && r.synchronized) {
      r.synchronized = false;
    }
  }

  const allRotorsSynced = rotors.every((r) => r.synchronized);
  if (allRotorsSynced && !powerRestored) {
    powerCharge = Math.min(100, powerCharge + 0.55);
    if (powerCharge >= 100) {
      powerRestored = true;
    }
  } else if (!allRotorsSynced && !powerRestored) {
    powerCharge = Math.max(0, powerCharge - 0.35);
  }

  if (powerRestored) {
    hudCircuit.textContent = "Power Restored";
    successText.textContent = "Power Restored (100%)! Enter the Conservatory Exit Portal.";
    successBanner.classList.remove("hidden");
  } else if (allRotorsSynced) {
    hudCircuit.textContent = `Restoring ${Math.round(powerCharge)}%`;
    successText.textContent = `Maintaining Direct Current... ${Math.round(powerCharge)}%`;
    successBanner.classList.remove("hidden");
  } else {
    if (!allCommutatorsActive) {
      const activeCount = commutators.filter((c) => c.active).length;
      hudCircuit.textContent = `${activeCount}/${commutators.length} Active`;
    }
    successBanner.classList.add("hidden");
  }

  // Update moving spore-drift contamination
  for (const s of spores) {
    s.x += s.vx;
    s.y += Math.sin(animTime * 2.2 + s.phase) * 0.45;
    if (s.x < -12) s.x = WIDTH + 12;
    if (s.x > WIDTH + 12) s.x = -12;
  }

  // Update moving platforms & unstable floor tiles
  const dt = 1 / 60;
  for (const p of platforms) {
    if (p.type === "moving") {
      const prevX = p.x;
      const prevY = p.y;
      p.x = p.baseX + Math.sin(animTime * p.speed + p.phase) * p.rangeX;
      p.y = p.baseY + Math.sin(animTime * p.speed + p.phase) * p.rangeY;
      p.dx = p.x - prevX;
      p.dy = p.y - prevY;
    } else if (p.type === "unstable") {
      if (p.state === "counting") {
        p.timer -= dt;
        if (Math.random() < 0.25) {
          spawnCrumbleDebris(p.x, p.y + p.h, p.w, 1);
        }
        if (p.timer <= 0) {
          p.state = "fallen";
          p.timer = 0;
          p.respawnTimer = 3.5;
          spawnCrumbleDebris(p.x, p.y, p.w, 12);
        }
      } else if (p.state === "fallen") {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          p.state = "idle";
          p.timer = 2.0;
        }
      }
    }
  }

  // Update crumbling debris particles
  for (let i = debris.length - 1; i >= 0; i--) {
    const d = debris[i];
    d.x += d.vx;
    d.y += d.vy;
    d.vy += 0.18;
    d.alpha -= 0.025;
    if (d.alpha <= 0 || d.y > HEIGHT) {
      debris.splice(i, 1);
    }
  }

  if (!gameStarted || levelCompleted) return;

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
    if (p.type === "unstable" && p.state === "fallen") continue;
    const withinX = player.x + player.w > p.x + 4 && player.x < p.x + p.w - 4;
    if (!withinX) continue;

    if (player.vy >= 0 && prevBottom <= p.y + 8 + Math.max(0, p.dy) && player.y + player.h >= p.y) {
      player.y = p.y - player.h;
      player.vy = 0;
      player.onGround = true;
      // Carry player with moving platform
      player.x += p.dx;
      // Start 2-second countdown when stepping onto an unstable floor tile
      if (p.type === "unstable" && p.state === "idle") {
        p.state = "counting";
        p.timer = 2.0;
      }
    }
  }

  if (Math.abs(player.vx) > 0.4 && player.onGround) {
    player.walkCycle += 0.22;
  } else {
    player.walkCycle = 0;
  }

  // Checkpoint activation
  const px = player.x + player.w / 2;
  const py = player.y + player.h / 2;
  if (!checkpoint.activated && Math.hypot(px - checkpoint.x, py - (checkpoint.y - 20)) < 36) {
    checkpoint.activated = true;
    respawnPoint = { x: checkpoint.x - player.w / 2, y: checkpoint.y - player.h };
  }

  // Spore collision detection & zone-based contamination meter
  let hittingSpore = false;
  for (const s of spores) {
    if (Math.hypot(px - s.x, py - s.y) < s.r + 14) {
      hittingSpore = true;
      break;
    }
  }
  const inSafeArea = safeAreas.some(
    (z) => px > z.x && px < z.x + z.w && py > z.y && py < z.y + z.h
  );
  const inContaminatedZone = contaminatedZones.some(
    (z) => px > z.x && px < z.x + z.w && py > z.y && py < z.y + z.h
  );

  if (hittingSpore || (inContaminatedZone && !inSafeArea)) {
    const rate = hittingSpore ? 0.85 : 0.25;
    contamination = Math.min(100, contamination + rate);
    sporeWarningTimer = 1.2;
    if (contamination >= 100) {
      respawnPlayer();
    }
  } else {
    const clearRate = inSafeArea ? 0.45 : 0.12;
    contamination = Math.max(0, contamination - clearRate);
    if (sporeWarningTimer > 0) sporeWarningTimer = Math.max(0, sporeWarningTimer - dt);
  }
  updateContaminationUI();

  // Level completion check (requires power restored + stepping into exit portal)
  if (
    powerRestored &&
    px > exitPortal.x - exitPortal.w / 2 &&
    px < exitPortal.x + exitPortal.w / 2 &&
    py > exitPortal.y - exitPortal.h &&
    py < exitPortal.y
  ) {
    levelCompleted = true;
    levelCompleteScreen.classList.remove("hidden");
  }

  // Respawn player if they fall into the conservatory pit
  if (player.y > HEIGHT + 20) {
    respawnPlayer();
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
    } else if (p.type === "moving") {
      // Moving botanical lift platform
      ctx.fillStyle = "#2b4d3e";
      ctx.fillRect(p.x, p.y, p.w, p.h);

      ctx.fillStyle = "#a8f0b8";
      ctx.fillRect(p.x, p.y, p.w, 4);

      ctx.strokeStyle = "rgba(195, 245, 205, 0.5)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(p.x, p.y, p.w, p.h);
    } else if (p.type === "unstable") {
      if (p.state === "fallen") {
        // Faint outline while collapsed
        ctx.strokeStyle = "rgba(235, 130, 110, 0.25)";
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(p.x, p.y, p.w, p.h);
        ctx.setLineDash([]);
        continue;
      }

      const shakeX = p.state === "counting" ? Math.sin(animTime * 45) * (1.5 + (2.0 - p.timer) * 1.6) : 0;
      ctx.fillStyle = p.state === "counting" ? "#6b3830" : "#4a3f35";
      ctx.fillRect(p.x + shakeX, p.y, p.w, p.h);

      ctx.fillStyle = p.state === "counting" ? "#f28b66" : "#d8a86e";
      ctx.fillRect(p.x + shakeX, p.y, p.w, 4);

      // Warning cracks when counting down
      if (p.state === "counting") {
        ctx.strokeStyle = "#ffd1ba";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(p.x + shakeX + p.w * 0.3, p.y);
        ctx.lineTo(p.x + shakeX + p.w * 0.42, p.y + p.h);
        ctx.moveTo(p.x + shakeX + p.w * 0.7, p.y);
        ctx.lineTo(p.x + shakeX + p.w * 0.62, p.y + p.h);
        ctx.stroke();

        ctx.fillStyle = "#ffe6d6";
        ctx.font = "700 11px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`${p.timer.toFixed(1)}s`, p.x + p.w / 2 + shakeX, p.y - 6);
      }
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

  // Draw crumbling debris particles
  for (const d of debris) {
    ctx.fillStyle = `rgba(216, 168, 110, ${d.alpha})`;
    ctx.fillRect(d.x, d.y, d.size, d.size);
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

function drawElectricalFlow() {
  for (const c of commutators) {
    // Draw conduit wire
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 5;
    ctx.strokeStyle = c.active ? "rgba(116, 232, 160, 0.38)" : "rgba(70, 96, 82, 0.55)";
    ctx.beginPath();
    c.wire.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();

    // Inner copper/emerald filament
    ctx.lineWidth = 2;
    ctx.strokeStyle = c.active ? "#9ef5b8" : "#3a5446";
    ctx.stroke();

    // Animated electrical pulses when commutator is ON
    if (c.active) {
      ctx.setLineDash([8, 16]);
      ctx.lineDashOffset = -animTime * 90;
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#f4f7a1";
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();

    // Draw connected conservatory canopy lamp node
    const n = c.node;
    ctx.save();
    if (c.active) {
      const glow = ctx.createRadialGradient(n.x, n.y, 4, n.x, n.y, 52);
      glow.addColorStop(0, "rgba(210, 255, 165, 0.55)");
      glow.addColorStop(1, "rgba(110, 220, 150, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(n.x, n.y, 52, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = c.active ? "#d9ff9e" : "#2d4539";
    ctx.strokeStyle = c.active ? "#9ef5b8" : "#517060";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(n.x, n.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawCommutators() {
  const nearby = gameStarted ? getNearbyCommutator() : null;

  for (const c of commutators) {
    ctx.save();
    ctx.translate(c.x, c.y);

    // Brass/iron pedestal base
    ctx.fillStyle = "#3a4f44";
    ctx.fillRect(-16, -8, 32, 8);

    // Glass specimen housing
    ctx.fillStyle = c.active ? "rgba(155, 245, 185, 0.28)" : "rgba(140, 185, 160, 0.14)";
    ctx.strokeStyle = c.active ? "#9ef5b8" : "#709682";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-12, -32, 24, 24, 5);
    ctx.fill();
    ctx.stroke();

    // Pressed flora leaf inside the commutator
    ctx.fillStyle = c.active ? "#c8ff94" : "#5b8a6c";
    ctx.beginPath();
    ctx.ellipse(0, -20, 5, 9, c.active ? 0.25 : -0.25, 0, Math.PI * 2);
    ctx.fill();

    // Contact lever arm
    ctx.strokeStyle = "#d8b26e";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(c.active ? 10 : -10, -26);
    ctx.stroke();

    // Interaction prompt when player is nearby
    if (nearby === c) {
      ctx.fillStyle = "rgba(12, 24, 18, 0.85)";
      ctx.strokeStyle = "rgba(158, 245, 184, 0.55)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(-48, -62, 96, 22, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#eefaf0";
      ctx.font = "600 11px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`[E] ${c.active ? "Turn OFF" : "Turn ON"}`, 0, -47);
    }

    ctx.restore();
  }
}

function drawRotor() {
  // Wire from Canopy Lamp A & B to Rotors
  ctx.save();
  ctx.lineWidth = 3;
  ctx.strokeStyle = commutators[0].active ? "#9ef5b8" : "#3a5446";
  ctx.beginPath();
  ctx.moveTo(445, 215);
  ctx.lineTo(rotors[0].x - rotors[0].radius - 10, rotors[0].y);
  ctx.stroke();

  ctx.strokeStyle = commutators[2].active ? "#9ef5b8" : "#3a5446";
  ctx.beginPath();
  ctx.moveTo(560, 215);
  ctx.lineTo(rotors[0].x + rotors[0].radius + 10, rotors[0].y);
  ctx.moveTo(560, 215);
  ctx.lineTo(rotors[1].x - rotors[1].radius - 10, rotors[1].y);
  ctx.stroke();
  ctx.restore();

  for (const r of rotors) {
    const { x, y, radius, angle, connected } = r;
    ctx.save();

    // Terminal contacts on left and right of rotor
    for (const dir of [-1, 1]) {
      ctx.fillStyle = connected ? "#d9ff9e" : "#517060";
      ctx.beginPath();
      ctx.arc(x + dir * (radius + 6), y, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rotor housing ring
    ctx.strokeStyle = connected ? "#a8ff9e" : "#6c8c7a";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Rotating conductive arm
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.strokeStyle = connected ? "#f4f7a1" : "#d8b26e";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-radius + 4, 0);
    ctx.lineTo(radius - 4, 0);
    ctx.stroke();

    // Center brass hub
    ctx.fillStyle = connected ? "#d9ff9e" : "#8c7448";
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawCheckpointAndPortal() {
  // Checkpoint lantern
  ctx.save();
  ctx.translate(checkpoint.x, checkpoint.y);
  ctx.strokeStyle = "#6c8c7a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -34);
  ctx.stroke();

  if (checkpoint.activated) {
    const glow = ctx.createRadialGradient(0, -38, 2, 0, -38, 24);
    glow.addColorStop(0, "rgba(168, 255, 180, 0.65)");
    glow.addColorStop(1, "rgba(168, 255, 180, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -38, 24, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = checkpoint.activated ? "#a8ff9e" : "#3a5446";
  ctx.beginPath();
  ctx.arc(0, -38, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Conservatory Exit Portal
  ctx.save();
  ctx.translate(exitPortal.x, exitPortal.y);
  const open = powerRestored;
  ctx.strokeStyle = open ? "#a8ff9e" : "#4b6959";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-exitPortal.w / 2, -exitPortal.h, exitPortal.w, exitPortal.h, [18, 18, 0, 0]);
  ctx.stroke();

  if (open) {
    const portalGrad = ctx.createLinearGradient(0, -exitPortal.h, 0, 0);
    portalGrad.addColorStop(0, "rgba(168, 255, 180, 0.55)");
    portalGrad.addColorStop(1, "rgba(111, 214, 144, 0.2)");
    ctx.fillStyle = portalGrad;
    ctx.fill();
  } else {
    ctx.fillStyle = "rgba(25, 45, 36, 0.6)";
    ctx.fill();
  }
  ctx.restore();
}

function drawZones() {
  for (const z of safeAreas) {
    ctx.save();
    ctx.fillStyle = "rgba(120, 235, 165, 0.09)";
    ctx.strokeStyle = "rgba(158, 245, 184, 0.28)";
    ctx.setLineDash([5, 5]);
    ctx.fillRect(z.x, z.y, z.w, z.h);
    ctx.strokeRect(z.x, z.y, z.w, z.h);
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(175, 245, 195, 0.7)";
    ctx.font = "600 10px Segoe UI, sans-serif";
    ctx.fillText(z.label.toUpperCase(), z.x + 8, z.y + 14);
    ctx.restore();
  }

  for (const z of contaminatedZones) {
    ctx.save();
    ctx.fillStyle = "rgba(210, 75, 155, 0.11)";
    ctx.strokeStyle = "rgba(245, 130, 195, 0.3)";
    ctx.setLineDash([6, 4]);
    ctx.fillRect(z.x, z.y, z.w, z.h);
    ctx.strokeRect(z.x, z.y, z.w, z.h);
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(247, 178, 217, 0.75)";
    ctx.font = "600 10px Segoe UI, sans-serif";
    ctx.fillText(z.label.toUpperCase(), z.x + 8, z.y + 14);
    ctx.restore();
  }
}

function drawSpores() {
  for (const s of spores) {
    const pulse = 0.75 + Math.sin(animTime * 4 + s.phase) * 0.25;
    ctx.save();
    const glow = ctx.createRadialGradient(s.x, s.y, 1, s.x, s.y, s.r * 3.2);
    glow.addColorStop(0, `rgba(245, 130, 195, ${0.55 * pulse})`);
    glow.addColorStop(1, "rgba(180, 70, 150, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r * 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f7b2d9";
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r * 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function loop() {
  update();
  drawConservatoryBackground();
  drawZones();
  drawElectricalFlow();
  drawRotor();
  drawPlatforms();
  drawCheckpointAndPortal();
  drawCommutators();
  drawPlayer();
  drawSpores();
  requestAnimationFrame(loop);
}

loop();
