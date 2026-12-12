/**
 * Pro Cricket Broadcast & Screen Mirror Studio
 * Built with pure HTML5 Canvas + Screen Capture API (getDisplayMedia)
 * Zero external dependencies — ready for GitHub Pages.
 */

const sourceVideo = document.getElementById('sourceVideo');
const cropSelectorCanvas = document.getElementById('cropSelectorCanvas');
const cropCtx = cropSelectorCanvas.getContext('2d');

const broadcastCanvas = document.getElementById('broadcastCanvas');
const outCtx = broadcastCanvas.getContext('2d');

const placeholderOverlay = document.getElementById('placeholderOverlay');
const liveIndicator = document.getElementById('liveIndicator');
const streamStatusTag = document.getElementById('streamStatusTag');
const cropCoordsInfo = document.getElementById('cropCoordsInfo');
const aspectRatioSelect = document.getElementById('aspectRatioSelect');

// BroadcastChannel syncs score updates to any opened Clean Broadcast Popout window
const syncChannel = new BroadcastChannel('cricket_broadcast_sync');
let popoutWindow = null;

// Capture & Crop State (normalized 0.0 to 1.0 coordinates)
let mediaStream = null;
let cropRect = { x: 0, y: 0, w: 1, h: 1 };
let isDragging = false;
let dragStart = { x: 0, y: 0 };

// Scoreboard State
let matchState = {
  batTeam: 'SRI LANKA',
  bowlTeam: 'INDIA',
  runs: 0,
  wickets: 0,
  balls: 0,
  striker: 'P. Nissanka* 24 (18)',
  nonStriker: 'K. Mendis 15 (12)',
  bowler: 'J. Bumrah 1-14 (2.0)',
  ticker: '1st Innings • Live from Colombo',
  showScorebug: true,
  lastEventBanner: '',
  bannerTimer: 0
};

let historyStack = [];

// Format balls into Cricket Overs (e.g., 14 balls -> "2.2")
function formatOvers(totalBalls) {
  const completedOvers = Math.floor(totalBalls / 6);
  const remBalls = totalBalls % 6;
  return `${completedOvers}.${remBalls}`;
}

function parseOversToBalls(oversStr) {
  const parts = oversStr.trim().split('.');
  const overs = parseInt(parts[0], 10) || 0;
  const balls = parseInt(parts[1], 10) || 0;
  return overs * 6 + Math.min(balls, 5);
}

// Save undo snapshot
function pushHistory() {
  historyStack.push(JSON.stringify(matchState));
  if (historyStack.length > 30) historyStack.shift();
}

// Sync inputs with state
function syncInputsFromState() {
  document.getElementById('batTeam').value = matchState.batTeam;
  document.getElementById('bowlTeam').value = matchState.bowlTeam;
  document.getElementById('runsInput').value = matchState.runs;
  document.getElementById('wicketsInput').value = matchState.wickets;
  document.getElementById('oversInput').value = formatOvers(matchState.balls);
  document.getElementById('strikerInput').value = matchState.striker;
  document.getElementById('nonStrikerInput').value = matchState.nonStriker;
  document.getElementById('bowlerInput').value = matchState.bowler;
  document.getElementById('tickerInput').value = matchState.ticker;
  document.getElementById('toggleScorebug').checked = matchState.showScorebug;
  broadcastState();
}

function broadcastState() {
  syncChannel.postMessage({ type: 'STATE_UPDATE', state: matchState });
}

// 1. Capture Specific Window (Non-intrusive to other apps)
document.getElementById('btnCaptureScreen').addEventListener('click', async () => {
  try {
    // Request display media — user picks ONLY their phone mirror window
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: {
        displaySurface: 'window',
        cursor: 'never'
      },
      audio: false
    });

    if (mediaStream) {
      mediaStream.getTracks().forEach(t => t.stop());
    }

    mediaStream = stream;
    sourceVideo.srcObject = stream;
    await sourceVideo.play();

    placeholderOverlay.style.display = 'none';
    liveIndicator.classList.add('active');
    streamStatusTag.textContent = 'LIVE MIRROR ACTIVE';
    streamStatusTag.style.background = 'rgba(16, 185, 129, 0.2)';
    streamStatusTag.style.color = '#34d399';

    // Reset crop to full window on new stream
    resetCrop();

    // Handle user stopping share via browser bar
    stream.getVideoTracks()[0].addEventListener('ended', () => {
      placeholderOverlay.style.display = 'flex';
      liveIndicator.classList.remove('active');
      streamStatusTag.textContent = 'DISCONNECTED';
      streamStatusTag.style.color = '#f87171';
      mediaStream = null;
    });
  } catch (err) {
    console.warn('Screen selection cancelled or blocked:', err);
  }
});

// 2. Manual Crop Selection on the Captured Window Canvas
function resetCrop() {
  cropRect = { x: 0, y: 0, w: 1, h: 1 };
  updateCropLabel();
}

function updateCropLabel() {
  const pctW = Math.round(cropRect.w * 100);
  const pctH = Math.round(cropRect.h * 100);
  cropCoordsInfo.textContent = `Selected Stream Region: ${pctW}% × ${pctH}% (X:${Math.round(cropRect.x * 100)}%, Y:${Math.round(cropRect.y * 100)}%)`;
}

document.getElementById('btnResetCropBar').addEventListener('click', resetCrop);

cropSelectorCanvas.addEventListener('mousedown', (e) => {
  if (!mediaStream) return;
  const rect = cropSelectorCanvas.getBoundingClientRect();
  isDragging = true;
  dragStart = {
    x: (e.clientX - rect.left) / rect.width,
    y: (e.clientY - rect.top) / rect.height
  };
});

cropSelectorCanvas.addEventListener('mousemove', (e) => {
  if (!isDragging || !mediaStream) return;
  const rect = cropSelectorCanvas.getBoundingClientRect();
  const currX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  const currY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

  const x = Math.min(dragStart.x, currX);
  const y = Math.min(dragStart.y, currY);
  const w = Math.max(0.05, Math.abs(currX - dragStart.x));
  const h = Math.max(0.05, Math.abs(currY - dragStart.y));

  cropRect = { x, y, w, h };
  updateCropLabel();
});

window.addEventListener('mouseup', () => {
  isDragging = false;
});

// Aspect Ratio Switch (16:9 Landscape vs 9:16 Vertical TikTok/Reels)
aspectRatioSelect.addEventListener('change', (e) => {
  if (e.target.value === '9:16') {
    broadcastCanvas.width = 720;
    broadcastCanvas.height = 1280;
  } else {
    broadcastCanvas.width = 1280;
    broadcastCanvas.height = 720;
  }
});

// 3. Clean Broadcast Window Popout (for OBS Window Capture / FB / YouTube / TikTok Live)
document.getElementById('btnPopoutBroadcast').addEventListener('click', () => {
  const isVertical = aspectRatioSelect.value === '9:16';
  const w = isVertical ? 450 : 960;
  const h = isVertical ? 800 : 540;

  popoutWindow = window.open('', 'CricketCleanBroadcast', `width=${w},height=${h},menubar=no,toolbar=no,location=no,status=no`);
  if (!popoutWindow) {
    alert('Please allow popups for this site to open the Clean Broadcast Window.');
    return;
  }

  popoutWindow.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>LIVE STREAM FEED - Capture This Window in OBS / Live Studio</title>
      <style>
        body { margin: 0; background: #000; display: flex; align-items: center; justify-content: center; height: 100vh; overflow: hidden; }
        canvas { width: 100%; height: 100%; object-fit: contain; }
      </style>
    </head>
    <body>
      <canvas id="popoutCanvas" width="${broadcastCanvas.width}" height="${broadcastCanvas.height}"></canvas>
    </body>
    </html>
  `);
  popoutWindow.document.close();
});

// 4. Scoreboard Event Listeners
document.querySelectorAll('.btn-score').forEach(btn => {
  btn.addEventListener('click', () => {
    pushHistory();
    const runs = parseInt(btn.dataset.runs || '0', 10);
    const wicket = parseInt(btn.dataset.wicket || '0', 10);
    const ball = parseInt(btn.dataset.ball || '0', 10);

    matchState.runs += runs;
    matchState.wickets = Math.min(10, matchState.wickets + wicket);
    matchState.balls += ball;

    if (runs === 4) triggerBanner('FOUR! BOUNDARY');
    else if (runs === 6) triggerBanner('MASSIVE SIX!');
    else if (wicket === 1) triggerBanner('WICKET! OUT');

    syncInputsFromState();
  });
});

function triggerBanner(text) {
  matchState.lastEventBanner = text;
  matchState.bannerTimer = 180; // ~3 seconds at 60fps
}

// Manual input bindings
['batTeam', 'bowlTeam', 'strikerInput', 'nonStrikerInput', 'bowlerInput', 'tickerInput'].forEach(id => {
  document.getElementById(id).addEventListener('input', (e) => {
    const keyMap = {
      batTeam: 'batTeam',
      bowlTeam: 'bowlTeam',
      strikerInput: 'striker',
      nonStrikerInput: 'nonStriker',
      bowlerInput: 'bowler',
      tickerInput: 'ticker'
    };
    matchState[keyMap[id]] = e.target.value;
    broadcastState();
  });
});

document.getElementById('runsInput').addEventListener('input', (e) => {
  matchState.runs = parseInt(e.target.value, 10) || 0;
  broadcastState();
});

document.getElementById('wicketsInput').addEventListener('input', (e) => {
  matchState.wickets = Math.min(10, Math.max(0, parseInt(e.target.value, 10) || 0));
  broadcastState();
});

document.getElementById('oversInput').addEventListener('change', (e) => {
  matchState.balls = parseOversToBalls(e.target.value);
  e.target.value = formatOvers(matchState.balls);
  broadcastState();
});

document.getElementById('toggleScorebug').addEventListener('change', (e) => {
  matchState.showScorebug = e.target.checked;
  broadcastState();
});

document.getElementById('btnUndo').addEventListener('click', () => {
  if (historyStack.length > 0) {
    matchState = JSON.parse(historyStack.pop());
    syncInputsFromState();
  }
});

document.getElementById('btnResetScore').addEventListener('click', () => {
  if (confirm('Reset match score to 0/0 (0.0 overs)?')) {
    pushHistory();
    matchState.runs = 0;
    matchState.wickets = 0;
    matchState.balls = 0;
    matchState.lastEventBanner = '';
    syncInputsFromState();
  }
});

// 5. Render Loop (60 FPS)
function renderLoop() {
  // A. Draw Crop Selector Canvas (Left Panel)
  if (mediaStream && sourceVideo.readyState >= 2) {
    const vw = sourceVideo.videoWidth;
    const vh = sourceVideo.videoHeight;

    if (cropSelectorCanvas.width !== vw || cropSelectorCanvas.height !== vh) {
      cropSelectorCanvas.width = vw;
      cropSelectorCanvas.height = vh;
    }

    cropCtx.clearRect(0, 0, vw, vh);
    cropCtx.drawImage(sourceVideo, 0, 0, vw, vh);

    // Darken non-selected regions
    const sx = cropRect.x * vw;
    const sy = cropRect.y * vh;
    const sw = cropRect.w * vw;
    const sh = cropRect.h * vh;

    cropCtx.fillStyle = 'rgba(0, 0, 0, 0.58)';
    cropCtx.fillRect(0, 0, vw, sy); // Top
    cropCtx.fillRect(0, sy + sh, vw, vh - (sy + sh)); // Bottom
    cropCtx.fillRect(0, sy, sx, sh); // Left
    cropCtx.fillRect(sx + sw, sy, vw - (sx + sw), sh); // Right

    // Draw crisp crop border
    cropCtx.strokeStyle = '#10b981';
    cropCtx.lineWidth = Math.max(3, vw * 0.004);
    cropCtx.strokeRect(sx, sy, sw, sh);
  }

  // B. Draw Final Broadcast Composite Canvas (Right Panel)
  const cw = broadcastCanvas.width;
  const ch = broadcastCanvas.height;

  outCtx.fillStyle = '#050811';
  outCtx.fillRect(0, 0, cw, ch);

  if (mediaStream && sourceVideo.readyState >= 2) {
    const vw = sourceVideo.videoWidth;
    const vh = sourceVideo.videoHeight;
    const sx = cropRect.x * vw;
    const sy = cropRect.y * vh;
    const sw = cropRect.w * vw;
    const sh = cropRect.h * vh;

    // Fit cropped phone screen cleanly inside broadcast canvas (letterbox/pillarbox preserving aspect ratio)
    const scale = Math.min(cw / sw, ch / sh);
    const drawW = sw * scale;
    const drawH = sh * scale;
    const offsetX = (cw - drawW) / 2;
    const offsetY = (ch - drawH) / 2;

    outCtx.drawImage(sourceVideo, sx, sy, sw, sh, offsetX, offsetY, drawW, drawH);
  } else {
    // Standby slate when no phone window is mirrored yet
    outCtx.fillStyle = '#0f172a';
    outCtx.fillRect(0, 0, cw, ch);
    outCtx.fillStyle = '#94a3b8';
    outCtx.font = 'bold 28px Inter, sans-serif';
    outCtx.textAlign = 'center';
    outCtx.fillText('WAITING FOR PHONE MIRROR WINDOW...', cw / 2, ch / 2);
  }

  // C. Draw Pro Broadcast Cricket Scoreboard Overlay
  if (matchState.showScorebug) {
    drawCricketScorebug(outCtx, cw, ch);
  }

  // D. Mirror frame directly to Popout Broadcast Window if open
  if (popoutWindow && !popoutWindow.closed) {
    const popCanvas = popoutWindow.document.getElementById('popoutCanvas');
    if (popCanvas) {
      if (popCanvas.width !== cw || popCanvas.height !== ch) {
        popCanvas.width = cw;
        popCanvas.height = ch;
      }
      const popCtx = popCanvas.getContext('2d');
      popCtx.drawImage(broadcastCanvas, 0, 0);
    }
  }

  requestAnimationFrame(renderLoop);
}

function drawCricketScorebug(ctx, cw, ch) {
  const isVertical = ch > cw;
  const barHeight = isVertical ? 110 : 78;
  const marginX = isVertical ? 20 : 40;
  const barY = ch - barHeight - (isVertical ? 30 : 28);
  const barW = cw - marginX * 2;

  // Event Banner (FOUR / SIX / WICKET)
  if (matchState.bannerTimer > 0) {
    matchState.bannerTimer--;
    const bannerW = 300;
    const bannerH = 42;
    const bannerX = (cw - bannerW) / 2;
    const bannerY = barY - bannerH - 10;

    ctx.fillStyle = matchState.lastEventBanner.includes('WICKET') ? '#dc2626' : '#059669';
    roundRect(ctx, bannerX, bannerY, bannerW, bannerH, 8, true);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 22px Oswald, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(matchState.lastEventBanner, cw / 2, bannerY + 29);
  }

  // Main Scorebug Background
  ctx.fillStyle = 'rgba(11, 15, 25, 0.92)';
  roundRect(ctx, marginX, barY, barW, barHeight, 10, true);

  // Accent Left Pill (Batting Team vs Bowling Team)
  const teamBoxW = isVertical ? 160 : 210;
  const grad = ctx.createLinearGradient(marginX, barY, marginX + teamBoxW, barY + barHeight);
  grad.addColorStop(0, '#1d4ed8');
  grad.addColorStop(1, '#0284c7');
  ctx.fillStyle = grad;
  roundRect(ctx, marginX, barY, teamBoxW, barHeight, 10, true);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.font = `700 ${isVertical ? 20 : 24}px Oswald, sans-serif`;
  ctx.fillText(matchState.batTeam.toUpperCase(), marginX + 16, barY + (isVertical ? 36 : 34));

  ctx.fillStyle = '#bae6fd';
  ctx.font = `600 ${isVertical ? 13 : 14}px Inter, sans-serif`;
  ctx.fillText(`vs ${matchState.bowlTeam.toUpperCase()}`, marginX + 16, barY + (isVertical ? 58 : 56));

  // Score Box (Runs/Wickets & Overs)
  const scoreX = marginX + teamBoxW + 18;
  ctx.fillStyle = '#facc15';
  ctx.font = `700 ${isVertical ? 28 : 34}px Oswald, sans-serif`;
  ctx.fillText(`${matchState.runs}/${matchState.wickets}`, scoreX, barY + (isVertical ? 40 : 42));

  ctx.fillStyle = '#e2e8f0';
  ctx.font = `600 ${isVertical ? 14 : 16}px Inter, sans-serif`;
  ctx.fillText(`OVERS: ${formatOvers(matchState.balls)}`, scoreX, barY + (isVertical ? 64 : 64));

  // Batsmen & Bowler Info (Landscape vs Vertical layout)
  if (!isVertical) {
    const infoX = scoreX + 175;
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 16px Inter, sans-serif';
    ctx.fillText(matchState.striker, infoX, barY + 30);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 15px Inter, sans-serif';
    ctx.fillText(matchState.nonStriker, infoX, barY + 56);

    // Bowler & Ticker on the right
    ctx.textAlign = 'right';
    ctx.fillStyle = '#38bdf8';
    ctx.font = '600 16px Inter, sans-serif';
    ctx.fillText(`BOWL: ${matchState.bowler}`, marginX + barW - 20, barY + 30);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 14px Inter, sans-serif';
    ctx.fillText(matchState.ticker, marginX + barW - 20, barY + 56);
  } else {
    // Compact bottom ticker for 9:16 vertical TikTok/Shorts
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 13px Inter, sans-serif';
    ctx.fillText(`${matchState.striker}  |  ${matchState.bowler}`, marginX + 16, barY + 92);
  }
}

function roundRect(ctx, x, y, width, height, radius, fill) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
  if (fill) ctx.fill();
}

// Start render engine
requestAnimationFrame(renderLoop);
