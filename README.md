# Pro Cricket Broadcast & Screen Mirror Studio

A lightweight, zero-dependency HTML/CSS/JS web application built for **GitHub Pages** that lets you mirror a specific phone app window, manually crop the exact screen region you want to broadcast, and overlay a real-time TV-style cricket scoreboard for **Facebook Live, YouTube Live, and TikTok Live**.

## Key Features
1. **Non-Intrusive Window Isolation**: Uses the browser's native Screen Capture API (`getDisplayMedia`) so you capture **only** your phone mirroring window (e.g., *scrcpy*, *Windows Phone Link*, or *AirPlay*). Your other desktop apps, notifications, and private tabs are never captured or disturbed.
2. **Manual Drag-to-Crop Selector**: Click and drag directly on the preview canvas to select only the camera/video portion of your phone screen (hiding phone status bars or app controls).
3. **16:9 & 9:16 Multi-Platform Formats**: Switch between `16:9 Landscape` (YouTube / Facebook) and `9:16 Vertical` (TikTok Live / YouTube Shorts / Reels).
4. **Live Cricket Score Controller**: One-tap scoring buttons (`+1`, `+2`, `+3`, `4`, `6`, `OUT`, `WD/NB`), automatic over calculation, undo history, and animated boundary/wicket banners.
5. **Clean Broadcast Popout Window**: Opens a distraction-free broadcast canvas window that you can feed straight into **OBS Studio**, **TikTok Live Studio**, or browser streaming tools.

## How to Deploy on GitHub Pages
1. Create a new repository on GitHub (e.g., `cricket-live-studio`).
2. Upload `index.html`, `style.css`, and `app.js` to the root of the repository.
3. Go to **Settings → Pages**, select the `main` branch (`/root`), and click **Save**.
4. Open your live `https://<username>.github.io/cricket-live-studio/` URL in Chrome or Edge (HTTPS is required for screen capture).
