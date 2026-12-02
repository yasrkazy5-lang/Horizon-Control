'use strict';

// Horizon Control — clean Starling connection core.
// Studio interface is embedded in this single main file.

const fs = require('fs');
const net = require('net');
const express = require('express');
const http = require('http');
const https = require('https');
const { Server } = require('socket.io');

const STUDIO_HTML = String.raw`<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="theme-color" content="#24343d">
  <title>Horizon Control Studio</title>
  <style>
    :root {
      color-scheme: light;
      --sidebar: #24343d;
      --sidebar-button: #3b4b54;
      --sidebar-active: #edf3f5;
      --workspace: #dce6ea;
      --panel: rgba(247, 250, 251, .46);
      --panel-border: rgba(255,255,255,.9);
      --ink: #263740;
      --muted: #71818a;
    }
    * { box-sizing: border-box; }
    html, body { width:100%; min-height:100%; margin:0; }
    body {
      min-height:100vh;
      overflow:hidden;
      background:var(--workspace);
      color:var(--ink);
      font-family:system-ui,-apple-system,"Segoe UI",Tahoma,Arial,sans-serif;
    }
    .app { display:grid; grid-template-columns:280px minmax(0,1fr); min-height:100vh; }
    .sidebar {
      min-height:100vh; padding:30px 22px; background:var(--sidebar);
      display:flex; flex-direction:column; gap:16px;
    }
    .brand {
      min-height:64px; display:flex; align-items:center; padding:0 16px;
      color:#edf3f5; font-size:18px; font-weight:650; letter-spacing:.2px;
      margin-bottom:24px;
    }
    .nav {
      width:100%; min-height:68px; border:1px solid rgba(231,241,245,.72);
      border-radius:14px; background:var(--sidebar-button); color:#e9f0f2;
      text-align:right; padding:0 20px; font:500 16px system-ui,-apple-system,'Segoe UI',Tahoma,Arial,sans-serif; cursor:pointer;
      transition:background .15s,border-color .15s,color .15s;
    }
    .nav:hover { background:#4b5d66; }
    .nav.active { background:var(--sidebar-active); color:#273841; border-color:#fff; }
    /* Minecraft-inspired menu buttons: pixel edges, item icons and stone-like surfaces. */
    .brand-row { display:flex; align-items:center; justify-content:space-between; gap:10px; min-height:64px; margin-bottom:18px; }
    .brand-row .brand { margin:0; flex:1; }
    .menu-toggle { display:grid; place-items:center; width:44px; height:44px; flex:0 0 44px; border:2px solid #89979c; border-radius:7px; color:#f0f5f6; background:#34464f; font-size:23px; cursor:pointer; box-shadow:inset 2px 2px rgba(255,255,255,.16),inset -2px -2px rgba(0,0,0,.25); }
    .sidebar.menu-hidden .nav { display:none; }
    .nav { display:flex; align-items:center; gap:12px; position:relative; border-radius:7px; border:2px solid #71818a; box-shadow:inset 2px 2px rgba(255,255,255,.12),inset -3px -3px rgba(0,0,0,.18),0 3px 0 rgba(0,0,0,.16); }
    .nav-icon { width:34px; height:34px; flex:0 0 34px; display:grid; place-items:center; border:2px solid rgba(255,255,255,.22); background:#263740; box-shadow:inset 2px 2px rgba(255,255,255,.12); }
    .nav-icon img { width:27px; height:27px; object-fit:contain; image-rendering:pixelated; }
    .nav-label { flex:1; }
    .nav-status { margin-right:auto; padding:3px 6px; border:1px solid rgba(255,255,255,.18); background:#263740; color:#b9c7cc; font-size:10px; border-radius:3px; white-space:nowrap; }
    .nav.active .nav-icon { background:#d5e0e4; border-color:#9cabb0; }
    .nav:disabled { opacity:.72; cursor:not-allowed; }
    .nav:disabled:hover { background:var(--sidebar-button); }
    .main { min-width:0; min-height:100vh; padding:34px clamp(28px,4vw,64px); display:flex; flex-direction:column; gap:26px; }
    .topline { height:48px; display:flex; align-items:center; justify-content:space-between; gap:16px; }
    .page-title { font-size:19px; font-weight:650; }
    .connection { display:flex; align-items:center; gap:9px; color:var(--muted); font-size:13px; }
    .dot { width:9px; height:9px; border-radius:50%; background:#9aa9af; display:inline-block; }
    .layout {
      flex:1; min-height:0; display:grid;
      grid-template-columns:minmax(0,2.25fr) minmax(220px,.9fr);
      grid-template-rows:minmax(210px,1.05fr) minmax(175px,.8fr);
      gap:22px;
    }
    .panel {
      min-width:0; min-height:0; border:2px solid var(--panel-border);
      border-radius:13px; background:var(--panel);
      box-shadow:0 2px 10px rgba(55,76,86,.035);
      padding:22px 24px;
    }
    .work { grid-column:1; grid-row:1; }
    .properties { grid-column:2; grid-row:1; }
    .bottom { grid-column:1 / -1; grid-row:2; display:grid; grid-template-columns:1fr 1.12fr .9fr; gap:26px; }
    .panel-heading { color:#62747d; font-size:13px; font-weight:600; }
    .empty { height:100%; display:flex; align-items:center; justify-content:center; color:#a0afb5; font-size:13px; }
    .footer { color:#87969d; font-size:11px; padding:0 3px; }
    /* Medium screens keep comfortable controls and usable workspace width. */
    @media (max-width:1100px) and (min-width:701px) {
      .app { grid-template-columns:230px minmax(0,1fr); }
      .sidebar { padding:24px 16px; gap:13px; }
      .nav { min-height:60px; }
      .main { padding:26px 24px; }
      .layout { grid-template-columns:minmax(0,1.8fr) minmax(220px,1fr); gap:18px; }
      .bottom { gap:18px; }
    }

    /* Mobile: full-width workspace and a roomy 3-by-2 navigation grid. */
    @media (max-width:700px) {
      body { overflow:auto; }
      .app { display:flex; flex-direction:column; min-height:100dvh; }
      .sidebar {
        position:relative; top:auto; width:100%; height:auto; min-height:0;
        padding:14px 14px 16px; gap:10px; display:grid;
        grid-template-columns:repeat(3,minmax(0,1fr));
      }
      .brand-row { grid-column:1 / -1; min-height:48px; height:48px; margin:0 0 4px; }
      .brand { min-height:48px; height:48px; justify-content:flex-start; padding:0 8px; font-size:17px; }
      .menu-toggle { display:block; flex:0 0 44px; }
      .sidebar .nav { display:none; min-height:54px; padding:8px 7px; text-align:right; font-size:12px; border-radius:7px; line-height:1.3; }
      .sidebar.menu-open { grid-template-columns:repeat(2,minmax(0,1fr)); }
      .sidebar.menu-open .brand-row { grid-column:1 / -1; }
      .sidebar.menu-open .nav { display:flex; }
      .nav-icon { width:30px; height:30px; flex-basis:30px; }
      .nav-icon img { width:24px; height:24px; }
      .nav-status { font-size:9px; padding:2px 4px; }
      .main { width:100%; min-height:0; padding:20px 16px 28px; gap:18px; }
      .topline { height:auto; min-height:48px; align-items:center; flex-direction:row; gap:12px; }
      .page-title { font-size:18px; }
      .connection { font-size:12px; }
      .layout {
        flex:none; min-height:0; display:grid;
        grid-template-columns:minmax(0,1fr);
        grid-template-rows:minmax(300px,44vh) minmax(170px,auto) auto;
        gap:16px;
      }
      .panel { padding:18px; border-width:1.5px; border-radius:13px; }
      .work { grid-column:1; grid-row:1; }
      .properties { grid-column:1; grid-row:2; }
      .bottom {
        grid-column:1; grid-row:3;
        display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:16px;
      }
      .bottom .panel { min-height:140px; }
      .bottom .panel:last-child { grid-column:1 / -1; }
      .footer { padding:4px 2px 12px; }
    }

    @media (max-width:390px) {
      .sidebar { padding-inline:10px; }
      .sidebar.menu-open { grid-template-columns:minmax(0,1fr); }
      .nav { min-height:52px; font-size:12px; }
      .main { padding-inline:12px; }
      .bottom { grid-template-columns:minmax(0,1fr); }
      .bottom .panel:last-child { grid-column:auto; }
      .topline { align-items:flex-start; flex-direction:column; }
    }

    /* Desktop height handling and reduced-motion accessibility. */
    @media (min-width:701px) and (min-height:650px) {
      .main { min-height:100vh; }
      .layout { min-height:520px; }
    }
    @media (prefers-reduced-motion:reduce) {
      *, *:before, *:after { scroll-behavior:auto !important; transition:none !important; }
    }


    /* Smooth edge-pinned slide-out drawer for every screen size. */
    .app { display:block !important; min-height:100vh; }
    .main { width:100%; min-height:100vh; padding-top:76px; transition:transform .38s cubic-bezier(.22,.8,.25,1), filter .3s ease; }
    .sidebar {
      position:fixed !important; z-index:80; top:0; right:0; bottom:0;
      width:min(290px,82vw); height:100dvh; min-height:100dvh;
      overflow-y:auto; padding:76px 18px 24px !important;
      display:flex !important; flex-direction:column; gap:13px;
      transform:translateX(105%); visibility:hidden;
      transition:transform .42s cubic-bezier(.22,.8,.25,1), visibility .42s;
      box-shadow:-18px 0 42px rgba(0,0,0,.22);
      will-change:transform;
    }
    .sidebar.menu-open {
      transform:translateX(0); visibility:visible;
    }
    .sidebar .nav, .sidebar.menu-hidden .nav {
      display:flex !important; flex:0 0 auto; min-height:62px;
      opacity:0; transform:translateX(18px);
      transition:opacity .24s ease, transform .32s cubic-bezier(.22,.8,.25,1);
    }
    .sidebar.menu-open .nav { opacity:1; transform:translateX(0); }
    .sidebar.menu-open .nav:nth-of-type(2) { transition-delay:.04s; }
    .sidebar.menu-open .nav:nth-of-type(3) { transition-delay:.08s; }
    .sidebar.menu-open .nav:nth-of-type(4) { transition-delay:.12s; }
    .sidebar.menu-open .nav:nth-of-type(5) { transition-delay:.16s; }
    .sidebar.menu-open .nav:nth-of-type(6) { transition-delay:.20s; }
    .brand-row { position:absolute; top:10px; right:66px; left:12px; min-height:48px; margin:0 !important; }
    .brand-row .brand { justify-content:flex-start; }
    .menu-toggle {
      position:fixed !important; top:12px; right:12px; z-index:100;
      width:46px; height:46px; border-radius:8px;
      transition:transform .25s ease, background .25s ease, border-radius .25s ease;
    }
    .menu-toggle:active { transform:scale(.9); }
    .menu-toggle[aria-expanded="true"] { background:#536a73; border-color:#c5d2d6; }
    .menu-backdrop {
      position:fixed; inset:0; z-index:70; background:rgba(13,24,29,.42);
      opacity:0; visibility:hidden; transition:opacity .35s ease, visibility .35s;
      backdrop-filter:blur(2px);
    }
    .menu-backdrop.visible { opacity:1; visibility:visible; }
    @media (max-width:700px) {
      .app { display:block !important; }
      .sidebar { display:flex !important; grid-template-columns:none !important; }
      .sidebar .nav { display:flex !important; min-height:58px; padding:8px 12px; font-size:14px; }
      .sidebar.menu-open { grid-template-columns:none !important; }
      .main { padding:76px 16px 28px; }
      .topline { padding-inline-end:48px; }
    }
    @media (max-width:390px) {
      .sidebar { width:min(280px,86vw); }
      .main { padding-inline:12px; }
    }


    /* Keep hidden sections hidden even when their component has a display rule. */
    [hidden]{display:none!important}
    /* Small Minecraft item decorations at the workspace edges. */
    .main{position:relative;isolation:isolate}
    .main:before,.main:after{content:"";position:fixed;z-index:-1;width:58px;height:58px;opacity:.32;pointer-events:none;background:url('/assets/minecraft/rendered/grass_block.webp') center/contain no-repeat;image-rendering:pixelated;filter:drop-shadow(2px 3px 0 rgba(37,54,62,.18))}
    .main:before{top:18px;right:18px}
    .main:after{bottom:18px;left:18px;background-image:url('/assets/minecraft/rendered/diamond_pickaxe.webp')}
    .control-panel:before{content:"⛏️";position:absolute;top:14px;left:18px;font-size:23px;opacity:.28;pointer-events:none}
    .control-panel{position:relative}
    @media(max-width:700px){.main:before,.main:after{width:38px;height:38px;opacity:.22}.main:before{top:8px;right:8px}.main:after{bottom:8px;left:8px}}
    .control-panel{padding:22px;border:2px solid rgba(255,255,255,.9);border-radius:13px;background:rgba(247,250,251,.55);max-width:900px}
    .control-intro{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:20px}
    .control-intro strong{font-size:17px}.control-intro span,.control-hint{font-size:12px;color:var(--muted)}
    .control-layout{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}
    .control-card{padding:18px;border:1px solid #c5d1d5;border-radius:12px;background:rgba(255,255,255,.5);min-width:0}
    .control-heading{font-size:14px;font-weight:700;margin-bottom:16px}
    .move-pad,.look-pad{display:grid;grid-template-columns:repeat(3, minmax(0,1fr));gap:9px;max-width:290px;margin:0 auto}
    .joystick-wrap{display:flex;flex-direction:column;align-items:center;gap:14px;padding:8px 0 2px}
    .joystick-base{position:relative;width:148px;height:148px;border-radius:50%;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;background:radial-gradient(circle at 50% 45%,#dce5e8 0 35%,#aebdc3 36% 62%,#71858d 63% 100%);border:4px solid #71858d;box-shadow:inset 0 5px 12px #fff9,inset 0 -8px 14px #263b4438,0 7px 0 #52666e,0 12px 18px #172b352b;overflow:hidden}
    .joystick-base:before{content:"";position:absolute;inset:18%;border:2px dashed #71858d66;border-radius:50%;pointer-events:none}
    .joystick-direction{position:absolute;color:#52656d;font-size:18px;font-weight:900;pointer-events:none;text-shadow:0 1px #fff}
    .joystick-direction.north{top:8px;left:calc(50% - 8px)}.joystick-direction.east{right:8px;top:calc(50% - 11px)}.joystick-direction.south{bottom:8px;left:calc(50% - 8px)}.joystick-direction.west{left:8px;top:calc(50% - 11px)}
     .joystick-knob{position:absolute;left:50%;top:50%;width:58px;height:58px;transform:translate(-50%,-50%);display:grid;place-items:center;border-radius:50%;background:radial-gradient(circle at 35% 25%,#fff,#c7d5da 60%,#82979f);border:3px solid #6e838b;box-shadow:inset 0 4px 6px #fff,0 5px 0 #647981,0 8px 13px #152a3544;color:#40545c;font-size:29px;pointer-events:none;transition:box-shadow .08s}
    .joystick-base.is-active .joystick-knob{box-shadow:inset 0 3px 6px #ffffff99,0 2px 0 #647981,0 4px 8px #152a3544}
    .camera-joystick-base{width:136px;height:136px}
    .camera-joystick-base .joystick-knob{width:54px;height:54px}
    .camera-joystick-wrap{gap:10px}
    .camera-reset{width:54px;height:42px;min-height:42px}
    .control-btn[data-action="use"].is-active{transform:translateY(2px);filter:brightness(.88);box-shadow:inset 0 3px 7px #0003}
    .control-btn[data-action="use"]{touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}

    .joystick-stop{width:58px;height:46px;min-height:46px}
    .control-btn{min-height:68px;border:2px solid #819198;border-radius:14px;background:linear-gradient(145deg,#f5f8f9,#bdcbd0);color:#263740;font:800 22px system-ui;box-shadow:inset 2px 2px #fff,inset -2px -2px rgba(0,0,0,.14),0 4px 0 #87979d;cursor:pointer;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;overscroll-behavior:contain}
    .control-btn small{display:block;font-size:11px;font-weight:700;margin-top:3px;pointer-events:none}
    .control-btn:active,.control-btn.is-pressed{transform:translateY(2px) scale(.97);box-shadow:inset 2px 2px rgba(0,0,0,.16),0 1px 0 #87979d;background:#b8c8ce}
    .control-btn:disabled{opacity:.5;cursor:wait}
    .control-panel,.control-panel *{ -webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
    .control-btn,.hotbar-select{ -webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
    .move-btn{touch-action:none;pointer-events:auto}
    .move-pad .move-btn{width:76px;height:76px;min-height:76px;justify-self:center;align-self:center;border-radius:50%;font-size:25px;background:radial-gradient(circle at 35% 28%,#fff,#d2dce0 62%,#9eafb6);box-shadow:inset 0 3px 5px rgba(255,255,255,.9),inset 0 -4px 7px rgba(0,0,0,.15),0 5px 0 #84969d}
    .move-pad [data-action="stop"]{width:62px;height:62px;min-height:62px;border-radius:50%;font-size:18px}
    .look-pad .look-btn{border-radius:50%;min-height:64px;width:64px;justify-self:center}
    .tool-btn{border-radius:18px;min-height:68px}
    .tool-btn[data-action="attack"]{border-radius:50%;width:82px;height:82px;justify-self:center;background:radial-gradient(circle at 35% 25%,#fff0ec,#e6a69c 65%,#b66b62);border-color:#a85d54;color:#54231f;font-size:25px;box-shadow:inset 0 3px 5px rgba(255,255,255,.8),0 5px 0 #98554d}
    .tool-btn[data-action="jump"]{border-radius:50%}
    .toggle-btn.is-active,.hotbar-select.is-active{background:linear-gradient(#d9f0df,#a9d2b4);border-color:#4d9861;color:#173d24}
    .hotbar-select{touch-action:manipulation;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
    .move-pad [data-action="forward"]{grid-column:2;grid-row:1}
    .move-pad [data-action="left"]{grid-column:1;grid-row:2}
    .move-pad [data-action="stop"]{grid-column:2;grid-row:2;background:linear-gradient(#f6e7e4,#d9b9b2)}
    .move-pad [data-action="right"]{grid-column:3;grid-row:2}
    .move-pad [data-action="back"]{grid-column:2;grid-row:3}
    .jump-btn{display:block;width:100%;max-width:290px;margin:16px auto 0;min-height:52px;font-size:17px}
    .look-pad{align-items:stretch}
    .look-pad [data-action="look-up"]{grid-column:2;grid-row:1}
    .look-pad [data-action="look-left"]{grid-column:1;grid-row:2}
    .look-center{grid-column:2;grid-row:2;display:grid;place-items:center;color:var(--muted);font-size:12px}
    .look-pad [data-action="look-right"]{grid-column:3;grid-row:2}
    .look-pad [data-action="look-down"]{grid-column:2;grid-row:3}
    .control-hint{text-align:center;margin-top:14px}
    .control-feedback{margin-top:18px;padding:12px;border:1px solid #c5d1d5;border-radius:8px;background:#edf3f5;font-size:13px}
    .control-tools{margin-top:18px}.control-tool-row{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px}.tool-btn{min-height:58px;font-size:20px}.toggle-btn.is-active,.hotbar-select.is-active{background:linear-gradient(#d9f0df,#a9d2b4);border-color:#4d9861;color:#173d24}.hotbar-control-heading{margin-top:18px}.control-hotbar{display:grid;grid-template-columns:repeat(9,minmax(0,1fr));gap:7px}.hotbar-select{min-width:0;min-height:42px;border:2px solid #819198;border-radius:7px;background:linear-gradient(#f5f8f9,#cbd7db);color:#263740;font:800 16px system-ui;box-shadow:inset 2px 2px #fff,0 2px 0 #87979d;cursor:pointer}.move-btn{touch-action:none}
    @media(max-width:700px){.control-panel{padding:15px}.control-layout{grid-template-columns:1fr}.control-card{padding:14px}.control-btn{min-height:62px}.joystick-base{width:140px;height:140px}.joystick-knob{width:54px;height:54px}.control-tool-row{grid-template-columns:repeat(2,minmax(0,1fr))}.control-hotbar{gap:5px}.hotbar-select{min-height:38px}}
    .player-showcase{display:flex;align-items:center;justify-content:space-between;gap:14px;margin:12px 0 16px;padding:12px 16px;border:1.5px solid rgba(255,255,255,.88);border-radius:12px;background:rgba(247,250,251,.45);min-height:112px}.player-showcase-info{display:flex;align-items:center;gap:12px;min-width:0}.player-showcase-face{width:64px;height:64px;object-fit:cover;image-rendering:pixelated;border:1px solid #aab9be;border-radius:8px;background:#d2dfe3}.player-showcase-name{font-size:15px;font-weight:750;overflow-wrap:anywhere}.player-showcase-caption{margin-top:4px;color:var(--muted);font-size:11px}.player-showcase-body{width:76px;height:104px;object-fit:contain;object-position:center bottom;flex:0 0 auto}.player-showcase-fallback{color:var(--muted);font-size:11px;max-width:92px;text-align:center}.player-row-avatar-wrap{width:42px;height:42px;flex:0 0 42px}@media(max-width:390px){.player-showcase{padding:10px 12px}.player-showcase-face{width:54px;height:54px}.player-showcase-body{width:66px;height:92px}}
    .extra-info { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:14px; }
    .extra-card { min-width:0; padding:16px 18px; border:1.5px solid rgba(255,255,255,.88); border-radius:12px; background:rgba(247,250,251,.42); }
    .extra-label { color:var(--muted); font-size:12px; margin-bottom:8px; }
    .extra-value { font-size:15px; font-weight:650; overflow-wrap:anywhere; }
    .players-open { margin-top:10px; padding:7px 12px; border:1px solid #a9bac0; border-radius:7px; background:#e9f0f2; color:#31434b; font:600 12px system-ui; cursor:pointer; }
    .players-open:active { transform:scale(.97); }
    .players-modal { position:fixed; inset:0; z-index:130; display:flex; align-items:center; justify-content:center; padding:18px; background:rgba(12,22,27,.58); opacity:0; visibility:hidden; transition:opacity .22s ease,visibility .22s; }
    .players-modal.open { opacity:1; visibility:visible; }
    .players-dialog { width:min(430px,100%); max-height:min(78dvh,620px); display:flex; flex-direction:column; overflow:hidden; border:2px solid #dce7ea; border-radius:13px; background:#e5eef1; box-shadow:0 18px 50px rgba(0,0,0,.3); transform:translateY(16px) scale(.98); transition:transform .24s ease; }
    .players-modal.open .players-dialog { transform:translateY(0) scale(1); }
    .players-head { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:15px 17px; border-bottom:1px solid rgba(80,105,115,.2); }
    .players-head strong { font-size:15px; }
    .players-close { width:34px; height:34px; border:1px solid #9aabb1; border-radius:6px; background:#d2dfe3; color:#263740; font-size:20px; cursor:pointer; }
    .players-list { overflow-y:auto; overscroll-behavior:contain; padding:10px; }
    .player-row { display:flex; align-items:center; gap:12px; min-height:62px; padding:8px 10px; border-bottom:1px solid rgba(80,105,115,.14); }
    .player-avatar { width:42px; height:42px; flex:0 0 42px; border:1px solid #aab9be; border-radius:5px; background:#d2dfe3; object-fit:cover; image-rendering:pixelated; }
    .player-avatar-fallback { width:42px; height:42px; flex:0 0 42px; display:grid; place-items:center; border:1px solid #aab9be; border-radius:5px; background:#c6d4d9; color:#344750; font-weight:800; }
    .player-row-name { font-size:14px; font-weight:650; overflow-wrap:anywhere; }
    .players-empty { padding:28px 16px; text-align:center; color:#73858d; font-size:13px; }
    @media (max-width:700px) { .extra-info { grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; } .extra-card { padding:13px; } }
    @media (max-width:390px) { .extra-info { grid-template-columns:minmax(0,1fr); } }

    .info-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:18px; }
    .info-card { min-width:0; min-height:138px; padding:18px 20px; border:2px solid var(--panel-border); border-radius:14px; background:var(--panel); }
    .info-label { color:var(--muted); font-size:13px; margin-bottom:12px; }
    .info-value { font-size:17px; font-weight:650; overflow-wrap:anywhere; }
    .info-sub { color:#8a999f; font-size:12px; margin-top:8px; }
    .inventory-panel { padding:22px; }
    .inventory-title { display:flex; align-items:center; gap:10px; margin-bottom:18px; color:#52656e; font-size:16px; font-weight:700; }
    .inventory-title img { width:28px; height:28px; object-fit:contain; image-rendering:pixelated; }
    .inventory-content { display:grid; grid-template-columns:minmax(180px,.72fr) minmax(0,2fr); gap:22px; align-items:start; }
    .equipment { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; }
    .equipment-slot { display:flex; flex-direction:column; align-items:center; gap:7px; color:#75858c; font-size:12px; }
    .mc-slot { width:54px; height:54px; display:flex; align-items:center; justify-content:center; position:relative; background:#8b8b8b; border:2px solid #373737; box-shadow:inset 2px 2px #c6c6c6,inset -2px -2px #555; }
    .mc-slot img { width:34px; height:34px; object-fit:contain; image-rendering:pixelated; }
    .mc-slot.empty-slot:after { content:""; width:22px; height:22px; border:2px solid rgba(255,255,255,.12); border-radius:3px; }
    .slot-grid { display:grid; direction:ltr; grid-template-columns:repeat(9,minmax(0,1fr)); gap:5px; }
    .equipment { direction:ltr; }
    .slot-grid .mc-slot { width:100%; height:auto; aspect-ratio:1; min-width:0; }
    .slot-grid .mc-slot img { width:70%; height:70%; }
    .inventory-caption { color:#77878e; font-size:12px; margin:0 0 9px; }
    .inventory-section + .inventory-section { margin-top:18px; }
    .ender-section { margin-top:20px; padding-top:18px; border-top:1px solid rgba(100,120,130,.2); }
    .ender-heading { display:flex; align-items:center; gap:9px; color:#63757d; font-size:13px; font-weight:650; margin-bottom:12px; }
    .ender-heading img { width:25px; height:25px; object-fit:contain; image-rendering:pixelated; }
    /* Small vanilla-textured 3D chest previews for the inventory headings. */
    .mc-chest-preview { width:42px; height:38px; display:inline-block; position:relative; perspective:130px; flex:0 0 42px; }
    .mc-chest-cube { position:absolute; width:28px; height:23px; left:7px; top:9px; transform-style:preserve-3d; transform:rotateX(-22deg) rotateY(-32deg); }
    .mc-chest-face { position:absolute; image-rendering:pixelated; background-size:100% 100%; background-repeat:no-repeat; backface-visibility:hidden; }
    .mc-chest-front { width:28px; height:23px; left:0; top:0; transform:translateZ(9px); }
    .mc-chest-side { width:18px; height:23px; left:28px; top:0; transform:rotateY(90deg) translateZ(9px); transform-origin:left center; }
    .mc-chest-top { width:28px; height:18px; left:0; top:-18px; transform:rotateX(90deg) translateZ(0); transform-origin:bottom center; }
    .mc-chest-preview.ender { filter:hue-rotate(28deg) saturate(1.2); }
    .inventory-note { margin-top:14px; color:#89979d; font-size:11px; }
    .slot-grid .mc-slot, .equipment .mc-slot { border-radius:2px; }
    @media (max-width:900px) { .info-grid { grid-template-columns:repeat(2,minmax(0,1fr)); } .inventory-content { grid-template-columns:minmax(0,1fr); } .equipment { grid-template-columns:repeat(4,minmax(0,1fr)); } }
    @media (max-width:700px) {
      .info-grid { grid-template-columns:minmax(0,1fr); gap:12px; }
      .info-card { min-height:105px; padding:16px; }
      .inventory-panel { padding:16px 12px; }
      .inventory-content { gap:18px; }
      .equipment { grid-template-columns:repeat(4,minmax(0,1fr)); gap:8px 4px; }
      .mc-slot { width:48px; height:48px; }
      .slot-grid { gap:4px; }
      .slot-grid .mc-slot { width:100%; height:auto; }
      .inventory-title { font-size:15px; }
    }
    @media (max-width:360px) {
      .equipment { grid-template-columns:repeat(2,minmax(0,1fr)); }
      .slot-grid { gap:3px; }
    }

  
    .automation-panel,.settings-panel{max-width:1100px;padding:20px;border:2px solid rgba(255,255,255,.9);border-radius:13px;background:rgba(247,250,251,.58)}
    .guardian-card{margin:0 0 16px;padding:12px;border:1px solid #8fa5a9;border-radius:10px;background:rgba(230,241,238,.82)}
    .guardian-top{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:6px;flex-wrap:wrap}
    .guardian-controls{display:flex;align-items:center;gap:9px;flex-wrap:wrap}
    #guardian-state{font-size:12px;font-weight:800;color:#9b3a28}
    .guardian-toggle{min-height:38px;padding:0 13px;border:1px solid #647b82;border-radius:8px;background:linear-gradient(#f5f8f9,#cbd7db);color:#263740;font:750 12px system-ui}
    .guardian-toggle[aria-pressed="true"]{background:linear-gradient(#d8eee0,#a4cfb0);border-color:#39794e}
    .guardian-toggle:disabled{opacity:.6}
    .guardian-log{margin-top:8px;padding:8px;border-radius:7px;background:#26363a;color:#e5f0ec;font-size:11px;line-height:1.55;white-space:pre-wrap;max-height:100px;overflow:auto;direction:ltr;text-align:left}

    .automation-intro{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:16px}
    .automation-note{font-size:12px;color:var(--muted);line-height:1.7}
    .ore-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;max-height:52vh;overflow:auto;padding:2px}
    .ore-option{display:flex;align-items:center;gap:9px;min-width:0;padding:10px;border:1px solid #bdcbd0;border-radius:9px;background:#ffffff80}
    .ore-option img{width:42px;height:42px;object-fit:contain;image-rendering:pixelated;flex:0 0 42px}
    .ore-option label{font-size:12px;font-weight:650;flex:1;min-width:0}
    .ore-option input[type=number]{width:58px;min-width:0;padding:6px;border:1px solid #aab9be;border-radius:6px;background:#f7fafb;color:#263740}
    .automation-actions{display:flex;gap:9px;flex-wrap:wrap;margin-top:16px}
    .automation-action{min-height:44px;padding:0 16px;border:2px solid #819198;border-radius:8px;background:linear-gradient(#f5f8f9,#cbd7db);color:#263740;font:700 13px system-ui}
    .automation-action:disabled{opacity:.55}
    .automation-log{margin-top:14px;padding:12px;border:1px solid #c5d1d5;border-radius:8px;background:#edf3f5;font-size:12px;white-space:pre-wrap;overflow-wrap:anywhere;max-height:260px;overflow:auto;direction:ltr;text-align:left}
    .automation-progress{height:9px;margin-top:12px;border-radius:8px;background:#cbd7db;overflow:hidden}
    .automation-progress>span{display:block;height:100%;width:0;background:#57936b;transition:width .2s}
    @media(max-width:700px){.ore-grid{grid-template-columns:repeat(2,minmax(0,1fr));max-height:58vh}.automation-panel{padding:14px}.ore-option{padding:8px;gap:6px}.ore-option img{width:34px;height:34px;flex-basis:34px}.ore-option label{font-size:11px}}
    .diagnostic-box{margin-bottom:18px;padding:14px;border:1px solid #aebfc5;border-radius:10px;background:#e9f0f2}
    .diagnostic-title{font-weight:750;font-size:15px;margin-bottom:6px}
    .diagnostic-actions{display:flex;gap:9px;flex-wrap:wrap;margin-top:12px}
    .diagnostic-report{margin-top:12px;padding:12px;border:1px solid #b9c8cd;border-radius:8px;background:#f7fafb;white-space:pre-wrap;overflow-wrap:anywhere;direction:ltr;text-align:left;font:12px/1.6 ui-monospace,monospace;max-height:300px;overflow:auto}
    .diagnostic-copy[hidden]{display:none!important}


  </style>
</head>
<body>
  <div class="app">
    <aside class="sidebar" id="main-sidebar" aria-label="القائمة الرئيسية">
      <div class="brand-row">
        <div class="brand">Horizon Studio</div>
      </div>
      <button class="nav active" data-view="info" data-title="معلومات Starling" type="button"><span class="nav-icon"><img src="/assets/minecraft/rendered/compass.webp" alt="" onerror="this.hidden=true"></span><span class="nav-label">معلومات Starling</span></button>
      <button class="nav" data-view="control" data-title="التحكم" type="button"><span class="nav-icon"><img src="/assets/minecraft/rendered/redstone.webp" alt="" onerror="this.hidden=true"></span><span class="nav-label">التحكم</span></button>
      <button class="nav" data-view="automation" data-title="الأوتوماتيكيات" type="button"><span class="nav-icon"><img src="/assets/minecraft/rendered/repeater.webp" alt="" onerror="this.hidden=true"></span><span class="nav-label">الأوتوماتيكيات</span></button>
      <button class="nav" type="button" disabled><span class="nav-icon"><img src="/assets/minecraft/rendered/crafting_table.webp" alt="" onerror="this.hidden=true"></span><span class="nav-label">البناء</span><span class="nav-status">قادمون</span></button>
      <button class="nav" type="button" disabled><span class="nav-icon"><img src="/assets/minecraft/rendered/iron_sword.webp" alt="" onerror="this.hidden=true"></span><span class="nav-label">القتال</span><span class="nav-status">قادمون</span></button>
      <button class="nav" data-view="settings" data-title="الإعدادات" type="button"><span class="nav-icon"><img src="/assets/minecraft/rendered/redstone_torch.webp" alt="" onerror="this.hidden=true"></span><span class="nav-label">الإعدادات</span></button>
    </aside>
    <button class="menu-toggle" id="menu-toggle" type="button" aria-label="فتح القائمة" aria-expanded="false">☰</button>
    <div class="menu-backdrop" id="menu-backdrop" aria-hidden="true"></div>
    <section class="players-modal" id="players-modal" aria-hidden="true">
      <div class="players-dialog" role="dialog" aria-modal="true" aria-labelledby="players-title">
        <div class="players-head"><strong id="players-title">اللاعبون المتصلون</strong><button class="players-close" id="players-close" type="button" aria-label="إغلاق">×</button></div>
        <div class="players-list" id="players-list"><div class="players-empty">بانتظار بيانات اللاعبين من Starling.</div></div>
      </div>
    </section>
    <main class="main">
      <header class="topline">
        <div class="page-title">معلومات Starling</div>
        <div class="connection"><span class="dot" id="connection-dot"></span><span id="connection-label">جارٍ الاتصال بـ Starling...</span></div>
      </header>
      <section class="control-panel" id="control-panel" hidden aria-label="التحكم في اللاعب">
        <div class="control-intro"><strong>التحكم في اللاعب</strong><span>كل ضغطة تحرّك اللاعب حركة قصيرة</span></div>
        <div class="control-layout">
          <div class="control-card">
            <div class="control-heading">الحركة</div>
            <div class="joystick-wrap" aria-label="عصا تحكم الحركة">
              <div class="joystick-base" id="move-joystick" role="application" aria-label="حرّك إصبعك داخل الدائرة للتحرك في الاتجاه المطلوب">
                <span class="joystick-direction north">▲</span><span class="joystick-direction east">▶</span>
                <span class="joystick-direction south">▼</span><span class="joystick-direction west">◀</span>
                <div class="joystick-knob" id="move-joystick-knob"><span>✥</span></div>
              </div>
              <button class="control-btn stop-btn joystick-stop" data-action="stop" type="button">■<small>إيقاف</small></button>
            </div>
            <button class="control-btn jump-btn" data-action="jump" type="button">⤒ قفز</button>
          </div>
          <div class="control-card">
            <div class="control-heading">Joystick الكاميرا</div>
            <div class="joystick-wrap camera-joystick-wrap" aria-label="عصا تدوير الكاميرا">
              <div class="joystick-base camera-joystick-base" id="camera-joystick" role="application" aria-label="اسحب العصا لتدوير الكاميرا يمين ويسار وفوق وتحت">
                <span class="joystick-direction north">▲</span><span class="joystick-direction east">▶</span>
                <span class="joystick-direction south">▼</span><span class="joystick-direction west">◀</span>
                <div class="joystick-knob" id="camera-joystick-knob"><span>✥</span></div>
              </div>
              <button class="control-btn stop-btn camera-reset" id="camera-reset" type="button">◎<small>تثبيت</small></button>
            </div>
            <div class="control-hint">حرّك العصا لتدوير زاوية الرؤية فقط، من غير تحريك اللاعب</div>
          </div>
        </div>
        <div class="control-card control-tools">
          <div class="control-heading">أدوات اللاعب</div>
          <div class="control-tool-row">
            <button class="control-btn tool-btn" data-action="attack" type="button">⚔️<small>هجوم</small></button>
            <button class="control-btn tool-btn" data-action="use" type="button">✋<small>استخدام</small></button>
            <button class="control-btn tool-btn toggle-btn" data-toggle="sprint" data-action="sprint-on" type="button">🏃<small>جري: متوقف</small></button>
            <button class="control-btn tool-btn toggle-btn" data-toggle="sneak" data-action="sneak-on" type="button"> crouch <small>تخفي: متوقف</small></button>
          </div>
          <div class="control-heading hotbar-control-heading">اختيار خانة الشريط السريع</div>
          <div class="control-hotbar" role="group" aria-label="اختيار خانة من الشريط السريع">
            <button class="hotbar-select" data-action="slot-1" type="button">1</button><button class="hotbar-select" data-action="slot-2" type="button">2</button><button class="hotbar-select" data-action="slot-3" type="button">3</button><button class="hotbar-select" data-action="slot-4" type="button">4</button><button class="hotbar-select" data-action="slot-5" type="button">5</button><button class="hotbar-select" data-action="slot-6" type="button">6</button><button class="hotbar-select" data-action="slot-7" type="button">7</button><button class="hotbar-select" data-action="slot-8" type="button">8</button><button class="hotbar-select" data-action="slot-9" type="button">9</button>
          </div>
        </div>
        <div class="control-feedback" id="control-feedback" role="status" aria-live="polite">جاهز للتحكم — اضغط مطولًا على اتجاه للحركة المستمرة</div>
      </section>
      <section class="automation-panel" id="automation-panel" hidden aria-label="الأوتوماتيكيات">
        <div class="automation-intro"><strong>جامع الخامات التلقائي</strong><span class="automation-note">حدد عدة خامات والكمية المطلوبة من كل خام، ثم ابدأ التعدين المتتابع.</span></div>
        <div class="automation-note">يختار الخام الأقرب، ويجرب نقاط وقوف متعددة. يمكنه إزالة عدة بلوكات طبيعية عادية للوصول إليه بعد فحص السقف والجوار؛ يتجنب اللافا والماء والرمال والحصى والبلوكات الخطرة، ولا يكسر حاويات أو بلوكات مجهولة.</div>
        <div class="automation-note" style="margin:12px 0 8px">الخامات المتاحة</div>
        <div class="ore-grid" id="ore-grid">
          <div class="ore-option"><input type="checkbox" id="ore-coal_ore" value="coal_ore"><img src="/assets/minecraft/rendered/coal_ore.webp" alt="" loading="lazy" onerror="this.hidden=true"><label for="ore-coal_ore">خام الفحم</label><input type="number" min="1" max="999" value="16" aria-label="الكمية المطلوبة"></div>
          <div class="ore-option"><input type="checkbox" id="ore-deepslate_coal_ore" value="deepslate_coal_ore"><img src="/assets/minecraft/rendered/deepslate_coal_ore.webp" alt="" loading="lazy" onerror="this.hidden=true"><label for="ore-deepslate_coal_ore">فحم الأردواز</label><input type="number" min="1" max="999" value="16" aria-label="الكمية المطلوبة"></div>
          <div class="ore-option"><input type="checkbox" id="ore-iron_ore" value="iron_ore"><img src="/assets/minecraft/rendered/iron_ore.webp" alt="" loading="lazy" onerror="this.hidden=true"><label for="ore-iron_ore">خام الحديد</label><input type="number" min="1" max="999" value="16" aria-label="الكمية المطلوبة"></div>
          <div class="ore-option"><input type="checkbox" id="ore-deepslate_iron_ore" value="deepslate_iron_ore"><img src="/assets/minecraft/rendered/deepslate_iron_ore.webp" alt="" loading="lazy" onerror="this.hidden=true"><label for="ore-deepslate_iron_ore">حديد الأردواز</label><input type="number" min="1" max="999" value="16" aria-label="الكمية المطلوبة"></div>
          <div class="ore-option"><input type="checkbox" id="ore-copper_ore" value="copper_ore"><img src="/assets/minecraft/rendered/copper_ore.webp" alt="" loading="lazy" onerror="this.hidden=true"><label for="ore-copper_ore">خام النحاس</label><input type="number" min="1" max="999" value="16" aria-label="الكمية المطلوبة"></div>
          <div class="ore-option"><input type="checkbox" id="ore-deepslate_copper_ore" value="deepslate_copper_ore"><img src="/assets/minecraft/rendered/deepslate_copper_ore.webp" alt="" loading="lazy" onerror="this.hidden=true"><label for="ore-deepslate_copper_ore">نحاس الأردواز</label><input type="number" min="1" max="999" value="16" aria-label="الكمية المطلوبة"></div>
          <div class="ore-option"><input type="checkbox" id="ore-gold_ore" value="gold_ore"><img src="/assets/minecraft/rendered/gold_ore.webp" alt="" loading="lazy" onerror="this.hidden=true"><label for="ore-gold_ore">خام الذهب</label><input type="number" min="1" max="999" value="16" aria-label="الكمية المطلوبة"></div>
          <div class="ore-option"><input type="checkbox" id="ore-deepslate_gold_ore" value="deepslate_gold_ore"><img src="/assets/minecraft/rendered/deepslate_gold_ore.webp" alt="" loading="lazy" onerror="this.hidden=true"><label for="ore-deepslate_gold_ore">ذهب الأردواز</label><input type="number" min="1" max="999" value="16" aria-label="الكمية المطلوبة"></div>
          <div class="ore-option"><input type="checkbox" id="ore-redstone_ore" value="redstone_ore"><img src="/assets/minecraft/rendered/redstone_ore.webp" alt="" loading="lazy" onerror="this.hidden=true"><label for="ore-redstone_ore">خام الريدستون</label><input type="number" min="1" max="999" value="16" aria-label="الكمية المطلوبة"></div>
          <div class="ore-option"><input type="checkbox" id="ore-deepslate_redstone_ore" value="deepslate_redstone_ore"><img src="/assets/minecraft/rendered/deepslate_redstone_ore.webp" alt="" loading="lazy" onerror="this.hidden=true"><label for="ore-deepslate_redstone_ore">ريدستون الأردواز</label><input type="number" min="1" max="999" value="16" aria-label="الكمية المطلوبة"></div>
          <div class="ore-option"><input type="checkbox" id="ore-lapis_ore" value="lapis_ore"><img src="/assets/minecraft/rendered/lapis_ore.webp" alt="" loading="lazy" onerror="this.hidden=true"><label for="ore-lapis_ore">خام اللازورد</label><input type="number" min="1" max="999" value="16" aria-label="الكمية المطلوبة"></div>
          <div class="ore-option"><input type="checkbox" id="ore-deepslate_lapis_ore" value="deepslate_lapis_ore"><img src="/assets/minecraft/rendered/deepslate_lapis_ore.webp" alt="" loading="lazy" onerror="this.hidden=true"><label for="ore-deepslate_lapis_ore">لازورد الأردواز</label><input type="number" min="1" max="999" value="16" aria-label="الكمية المطلوبة"></div>
          <div class="ore-option"><input type="checkbox" id="ore-diamond_ore" value="diamond_ore"><img src="/assets/minecraft/rendered/diamond_ore.webp" alt="" loading="lazy" onerror="this.hidden=true"><label for="ore-diamond_ore">خام الألماس</label><input type="number" min="1" max="999" value="16" aria-label="الكمية المطلوبة"></div>
          <div class="ore-option"><input type="checkbox" id="ore-deepslate_diamond_ore" value="deepslate_diamond_ore"><img src="/assets/minecraft/rendered/deepslate_diamond_ore.webp" alt="" loading="lazy" onerror="this.hidden=true"><label for="ore-deepslate_diamond_ore">ألماس الأردواز</label><input type="number" min="1" max="999" value="16" aria-label="الكمية المطلوبة"></div>
          <div class="ore-option"><input type="checkbox" id="ore-emerald_ore" value="emerald_ore"><img src="/assets/minecraft/rendered/emerald_ore.webp" alt="" loading="lazy" onerror="this.hidden=true"><label for="ore-emerald_ore">خام الزمرد</label><input type="number" min="1" max="999" value="16" aria-label="الكمية المطلوبة"></div>
          <div class="ore-option"><input type="checkbox" id="ore-deepslate_emerald_ore" value="deepslate_emerald_ore"><img src="/assets/minecraft/rendered/deepslate_emerald_ore.webp" alt="" loading="lazy" onerror="this.hidden=true"><label for="ore-deepslate_emerald_ore">زمرد الأردواز</label><input type="number" min="1" max="999" value="16" aria-label="الكمية المطلوبة"></div>
          <div class="ore-option"><input type="checkbox" id="ore-nether_quartz_ore" value="nether_quartz_ore"><img src="/assets/minecraft/rendered/nether_quartz_ore.webp" alt="" loading="lazy" onerror="this.hidden=true"><label for="ore-nether_quartz_ore">خام الكوارتز</label><input type="number" min="1" max="999" value="16" aria-label="الكمية المطلوبة"></div>
          <div class="ore-option"><input type="checkbox" id="ore-nether_gold_ore" value="nether_gold_ore"><img src="/assets/minecraft/rendered/nether_gold_ore.webp" alt="" loading="lazy" onerror="this.hidden=true"><label for="ore-nether_gold_ore">خام ذهب النذر</label><input type="number" min="1" max="999" value="16" aria-label="الكمية المطلوبة"></div>
          <div class="ore-option"><input type="checkbox" id="ore-ancient_debris" value="ancient_debris"><img src="/assets/minecraft/rendered/ancient_debris.webp" alt="" loading="lazy" onerror="this.hidden=true"><label for="ore-ancient_debris">الحطام القديم</label><input type="number" min="1" max="999" value="16" aria-label="الكمية المطلوبة"></div>
        </div>
        <div class="automation-actions"><button class="automation-action" id="ore-auto-start" type="button">بدء التعدين التلقائي</button><button class="automation-action" id="ore-auto-stop" type="button" disabled>إيقاف التعدين</button><button class="automation-action" id="ore-clear" type="button">إلغاء التحديد</button><button class="automation-action" id="guardian-mining-test" type="button">اختبار التعدين + الحماية</button></div>
        <div class="diagnostic-report" id="guardian-mining-report" hidden aria-live="polite">لم يتم تشغيل الاختبار بعد.</div>
        <div class="automation-progress"><span id="ore-progress"></span></div>
        <div class="automation-log" id="ore-log" role="status" aria-live="polite">جاهز. حدد الخامات والكميات ثم ابدأ التعدين.</div>
      </section>
      <section class="settings-panel" id="settings-panel" hidden aria-label="الإعدادات">
        <div class="automation-intro"><strong>الإعدادات</strong><span class="automation-note">إعدادات Horizon Control الأساسية.</span></div>
        <section class="guardian-card" aria-label="مجموعة الحماية">
          <div class="guardian-top"><strong>نظام الحماية</strong><div class="guardian-controls"><span id="guardian-state">متوقفة</span><button type="button" class="guardian-toggle" id="guardian-toggle" data-enabled="0">تشغيل الحماية</button></div></div>
          <div class="automation-note" id="guardian-detail">متوقفة افتراضيًا. شغّلها يدويًا لمراقبة الصحة والجوع واللافا والمخلوقات حتى عند توقف التعدين.</div>
          <div class="guardian-log" id="guardian-log" aria-live="polite">بانتظار اتصال Starling...</div>
        </section>
      </section>
      <section class="player-showcase" aria-label="هوية اللاعب">
        <div class="player-showcase-info"><img class="player-showcase-face" id="my-player-face" alt="وجه سكن اللاعب" loading="lazy" decoding="async"><div><div class="player-showcase-name" id="my-player-name">بانتظار اسم اللاعب</div><div class="player-showcase-caption">سكن اللاعب المتصل</div></div></div>
        <img class="player-showcase-body" id="my-player-body" alt="شكل اللاعب ثلاثي الأبعاد" loading="lazy" decoding="async">
        <div class="player-showcase-fallback" id="my-player-skin-note" hidden>بيانات السكن غير متاحة من Starling</div>
      </section>
      <section class="info-grid" aria-label="معلومات اللاعب والعالم">
        <article class="info-card"><div class="info-label">اللاعب</div><div class="info-value" id="player-name">بانتظار بيانات اللعبة</div><div class="info-sub" id="player-state">الحالة غير متاحة</div></article>
        <article class="info-card"><div class="info-label">العالم والإحداثيات</div><div class="info-value" id="world-name">غير متصل بعالم</div><div class="info-sub" id="world-position">X: — | Y: — | Z: —</div></article>
        <article class="info-card"><div class="info-label">الصحة والجوع</div><div class="info-value" id="player-vitals">— / — ♥</div><div class="info-sub" id="player-food">الجوع: —</div></article>
        <article class="info-card"><div class="info-label">السيرفر</div><div class="info-value" id="server-name">غير متصل</div><div class="info-sub" id="server-address">—</div><button class="players-open" id="players-open" type="button">اللاعبون المتصلون —</button></article>
        <article class="info-card"><div class="info-label">أداء اللعبة</div><div class="info-value" id="game-fps">— FPS</div><div class="info-sub" id="game-screen">الشاشة: —</div></article>
        <article class="info-card"><div class="info-label">العالم الحالي</div><div class="info-value" id="world-dimension">—</div><div class="info-sub" id="world-time">وقت العالم: —</div></article>
      </section>
      <section class="extra-info" aria-label="تفاصيل إضافية">
        <article class="extra-card"><div class="extra-label">مستوى الخبرة XP</div><div class="extra-value" id="extra-xp">غير متاح</div></article>
        <article class="extra-card"><div class="extra-label">Biome</div><div class="extra-value" id="extra-biome">غير متاح</div></article>
        <article class="extra-card"><div class="extra-label">اتجاه اللاعب</div><div class="extra-value" id="extra-facing">غير متاح</div></article>
        <article class="extra-card"><div class="extra-label">الطقس</div><div class="extra-value" id="extra-weather">غير متاح</div></article>
        <article class="extra-card"><div class="extra-label">طور اللعب</div><div class="extra-value" id="extra-gamemode">غير متاح</div></article>
        <article class="extra-card"><div class="extra-label">تأثيرات الجرعات</div><div class="extra-value" id="extra-effects">لا توجد بيانات</div></article>
        <article class="extra-card"><div class="extra-label">Absorption</div><div class="extra-value" id="extra-absorption">غير متاح</div></article>
        <article class="extra-card"><div class="extra-label">متانة الأدوات والدروع</div><div class="extra-value" id="extra-durability">غير متاح</div></article>
        <article class="extra-card"><div class="extra-label">Ping / Latency</div><div class="extra-value" id="extra-ping">غير متاح</div></article>
      </section>
      <section class="panel inventory-panel" aria-label="إنفنتوري اللاعب">
        <div class="inventory-title"><span class="mc-chest-preview" aria-label="صندوق ثلاثي الأبعاد"><span class="mc-chest-cube"><span class="mc-chest-face mc-chest-front" style="background-image:url('/assets/minecraft/texture/chest_front.png')"></span><span class="mc-chest-face mc-chest-side" style="background-image:url('/assets/minecraft/texture/chest_side.png')"></span><span class="mc-chest-face mc-chest-top" style="background-image:url('/assets/minecraft/texture/chest_top.png')"></span></span></span> إنفنتوري اللاعب</div>
        <div class="inventory-content">
          <div>
            <div class="inventory-caption">العتاد واليدين</div>
            <div class="equipment">
              <div class="equipment-slot"><div class="mc-slot empty-slot" data-slot="helmet"></div><span>الخوذة</span></div>
              <div class="equipment-slot"><div class="mc-slot empty-slot" data-slot="chestplate"></div><span>الصدر</span></div>
              <div class="equipment-slot"><div class="mc-slot empty-slot" data-slot="leggings"></div><span>السروال</span></div>
              <div class="equipment-slot"><div class="mc-slot empty-slot" data-slot="boots"></div><span>الحذاء</span></div>
              <div class="equipment-slot"><div class="mc-slot empty-slot" data-slot="mainhand"></div><span>اليد الأساسية</span></div>
              <div class="equipment-slot"><div class="mc-slot empty-slot" data-slot="offhand"></div><span>اليد الثانية</span></div>
            </div>
          </div>
          <div>
            <div class="inventory-section">
              <div class="inventory-caption">الحقيبة — 27 خانة</div>
              <div class="slot-grid" id="player-inventory" aria-label="خانات الحقيبة"></div>
            </div>
            <div class="inventory-section">
              <div class="inventory-caption">الشريط السريع — 9 خانات</div>
              <div class="slot-grid" id="player-hotbar" aria-label="الشريط السريع"></div>
            </div>
          </div>
        </div>
        <div class="ender-section">
          <div class="ender-heading"><span class="mc-chest-preview ender" aria-label="صندوق إندر ثلاثي الأبعاد"><span class="mc-chest-cube"><span class="mc-chest-face mc-chest-front" style="background-image:url('/assets/minecraft/texture/ender_chest_front.png')"></span><span class="mc-chest-face mc-chest-side" style="background-image:url('/assets/minecraft/texture/ender_chest_side.png')"></span><span class="mc-chest-face mc-chest-top" style="background-image:url('/assets/minecraft/texture/ender_chest_top.png')"></span></span></span> صندوق الإندر</div>
          <div class="inventory-note">محتويات صندوق الإندر لا تظهر في أمر inventory العادي؛ سنربطها لاحقًا عند فتح الصندوق داخل العالم.</div>
        </div>
        <div class="inventory-note" id="inventory-state">بانتظار بيانات الإنفنتوري الحقيقية من Starling.</div>
      </section>
      <div class="footer">Horizon Control — Starling</div>
    </main>
  </div>
  <script>
    const sidebar = document.getElementById('main-sidebar');
    const menuToggle = document.getElementById('menu-toggle');
    const menuBackdrop = document.getElementById('menu-backdrop');
    const setMenuOpen = opened => {
      if (!sidebar || !menuToggle) return;
      sidebar.classList.toggle('menu-open', opened);
      sidebar.classList.remove('menu-hidden');
      if (menuBackdrop) menuBackdrop.classList.toggle('visible', opened);
      menuToggle.setAttribute('aria-expanded', String(opened));
      menuToggle.setAttribute('aria-label', opened ? 'إغلاق القائمة' : 'فتح القائمة');
      menuToggle.textContent = opened ? '×' : '☰';
    };
    if (menuToggle && sidebar) menuToggle.addEventListener('click', () => {
      setMenuOpen(!sidebar.classList.contains('menu-open'));
    });
    if (menuBackdrop) menuBackdrop.addEventListener('click', () => setMenuOpen(false));
    document.querySelectorAll('.nav:not(:disabled)').forEach(button => {
      button.addEventListener('click', () => {
        document.querySelectorAll('.nav').forEach(item => item.classList.remove('active'));
        button.classList.add('active');
        const title = button.dataset.title || 'معلومات Starling';
        const titleNode = document.querySelector('.page-title');
        if (titleNode) titleNode.textContent = title;
        const controlView = button.dataset.view === 'control';
        const automationView = button.dataset.view === 'automation';
        const settingsView = button.dataset.view === 'settings';
        document.querySelectorAll('.player-showcase,.info-grid,.extra-info,.inventory-panel,.main > .footer').forEach(node => { node.hidden = controlView || automationView || settingsView; });
        const controlPanel = document.getElementById('control-panel');
        const automationPanel = document.getElementById('automation-panel');
        const settingsPanel = document.getElementById('settings-panel');
        if (controlPanel) controlPanel.hidden = !controlView;
        if (automationPanel) automationPanel.hidden = !automationView;
        if (settingsPanel) settingsPanel.hidden = !settingsView;
        setMenuOpen(false);
      });
    });
    const $ = id => document.getElementById(id);
    const show = (id, value) => { if ($(id)) $(id).textContent = value == null || value === '' ? '—' : String(value); };
    const playersModal = $('players-modal');
    const openPlayers = () => { if(playersModal){ playersModal.classList.add('open'); playersModal.setAttribute('aria-hidden','false'); } };
    const closePlayers = () => { if(playersModal){ playersModal.classList.remove('open'); playersModal.setAttribute('aria-hidden','true'); } };
    $('players-open')?.addEventListener('click',openPlayers);
    $('players-close')?.addEventListener('click',closePlayers);
    playersModal?.addEventListener('click',event => { if(event.target===playersModal) closePlayers(); });
    document.addEventListener('keydown',event => { if(event.key==='Escape') closePlayers(); });
    const skinData = entry => {
      if(!entry || typeof entry!=='object') return {};
      const nested=first(entry,['skin','textures','profile','properties']) || {};
      const raw=first(entry,['skin_texture','skinTexture','texture','texture_url','textureUrl','skin_url','skinUrl']) || first(nested,['url','value','texture','skinUrl']);
      let hash=null;
      if(typeof raw==='string') {
        const marker='textures.minecraft.net/texture/';
        const at=raw.indexOf(marker);
        if(at>=0) hash=raw.slice(at+marker.length).split(/[?&#]/)[0];
        else if(raw.length===64 && !raw.includes('/') && !raw.includes(':')) hash=raw;
      }
      const uuid=first(entry,['uuid','id','player_uuid','profile_id']) || first(nested,['uuid','id']);
      return {hash,uuid};
    };
    const skinIdFor = (entry,name) => {
      const data=skinData(entry);
      if(data.hash) return 'texture:'+data.hash;
      if(data.uuid && /^[0-9a-f-]{32,36}$/i.test(String(data.uuid))) return String(data.uuid);
      return String(name||'').trim();
    };
    const skinImage = (entry,name,type,size) => {
      const id=skinIdFor(entry,name);
      return id ? 'https://skinrender.dev/render/'+encodeURIComponent(id)+'/'+type+'?size='+size+'&default=none' : '';
    };
    const setSkinImage = (img,entry,name,type,size,onMissing) => {
      if(!img) return;
      const url=skinImage(entry,name,type,size);
      if(!url){img.hidden=true;if(onMissing)onMissing();return;}
      img.hidden=false;
      img.onerror=()=>{img.hidden=true;if(onMissing)onMissing();};
      img.src=url;
    };
    const renderPlayers = raw => {
      const root=$('players-list'); if(!root) return;
      root.replaceChildren();
      const players=Array.isArray(raw)?raw:[];
      show('players-open','اللاعبون المتصلون — '+players.length);
      if(!players.length){const empty=document.createElement('div');empty.className='players-empty';empty.textContent='قائمة اللاعبين غير متاحة من Starling حاليًا.';root.appendChild(empty);return;}
      players.forEach(entry=>{
        const name=typeof entry==='string'?entry:first(entry,['name','username','player','profile_name']);
        if(!name)return;
        const row=document.createElement('div');row.className='player-row';
        const wrap=document.createElement('div');wrap.className='player-row-avatar-wrap';
        const avatar=document.createElement('img');avatar.className='player-avatar';avatar.alt='صورة '+name;avatar.loading='lazy';avatar.decoding='async';
        const fallback=document.createElement('div');fallback.className='player-avatar-fallback';fallback.textContent=String(name).slice(0,1).toUpperCase();fallback.hidden=true;
        wrap.appendChild(avatar);wrap.appendChild(fallback);
        setSkinImage(avatar,entry,name,'face',64,()=>{fallback.hidden=false;});
        row.appendChild(wrap);
        const label=document.createElement('div');label.className='player-row-name';label.textContent=String(name);row.appendChild(label);
        root.appendChild(row);
      });
    };
    const valueFrom = (sources,keys) => {
      for(const source of sources){ const value=first(source,keys); if(value!=null && value!=='') return value; }
      return null;
    };
    const renderExtraInfo = (status,state,player,server,world,inv) => {
      const sources=[player,state,status,server,world];
      const xp=valueFrom(sources,['experience_level','xp_level','experienceLevel','level']);
      const xpProgress=valueFrom(sources,['experience_progress','xp_progress','experienceProgress']);
      show('extra-xp',xp==null?'غير متاح':String(xp)+(xpProgress==null?'':' — '+Math.round(Number(xpProgress)*100)+'%'));
      show('extra-biome',valueFrom([world,player,state,status],['biome','biome_name','biomeName'])||'غير متاح');
      const yaw=valueFrom([player,state,status],['yaw','rotation_yaw','heading']);
      const facing=valueFrom([player,state,status],['facing','direction','cardinal_direction']);
      show('extra-facing',facing|| (yaw==null?'غير متاح':String(yaw)+'°'));
      show('extra-weather',valueFrom([world,state,status],['weather','weather_state','is_raining'])??'غير متاح');
      show('extra-gamemode',valueFrom(sources,['game_mode','gamemode','gameMode'])||'غير متاح');
      const effects=valueFrom([player,state,status],['effects','status_effects','potion_effects']);
      show('extra-effects',Array.isArray(effects)?(effects.length?effects.map(e=>typeof e==='string'?e:first(e,['name','id','effect'])||'تأثير').join('، '):'لا توجد تأثيرات'):effects&&typeof effects==='object'?Object.keys(effects).join('، '):effects||'لا توجد بيانات');
      show('extra-absorption',valueFrom(sources,['absorption','absorption_amount','absorptionAmount'])??'غير متاح');
      const durability=[];
      const collectDurability=(obj,label)=>{ if(!obj||typeof obj!=='object')return; const max=first(obj,['max_damage','maxDamage','max_durability']); const damage=first(obj,['damage','damage_value']); const remaining=first(obj,['durability','remaining_durability']); if(remaining!=null)durability.push(label+': '+remaining); else if(max!=null&&damage!=null)durability.push(label+': '+Math.max(0,Number(max)-Number(damage))+'/'+max); };
      const armor=first(inv,['armor','equipment','worn'])||{};
      for(const [key,label] of [['helmet','خوذة'],['chestplate','صدر'],['leggings','سروال'],['boots','حذاء']]) collectDurability(first(armor,[key])||first(inv,[key]),label);
      collectDurability(first(inv,['mainhand','main_hand','held']),'اليد');
      show('extra-durability',durability.length?durability.join(' | '):'غير متاح');
      show('extra-ping',valueFrom([server,status,state],['ping','latency','ping_ms','latency_ms'])??'غير متاح');
    };
    const unwrap = value => {
      let current = value;
      for (let i=0;i<4;i++) {
        if (!current || typeof current !== 'object' || !current.data || typeof current.data !== 'object') break;
        current = current.data;
      }
      return current;
    };
    const first = (obj, keys) => {
      for (const key of keys) if (obj && obj[key] != null) return obj[key];
      return null;
    };
    const fmtPos = p => {
      if (Array.isArray(p)) return p.slice(0,3).join(' / ');
      if (p && typeof p === 'object') return [p.x,p.y,p.z].map(v => v == null ? '—' : v).join(' / ');
      return '—';
    };
    const createSlot = (stack, label) => {
      const slot = document.createElement('div');
      slot.className = 'mc-slot' + (stack ? '' : ' empty-slot');
      if (stack) {
        const rawItem = first(stack, ['item','id','name','item_id','identifier','type']);
        const item = String(rawItem && typeof rawItem === 'object'
          ? first(rawItem,['id','name','key','identifier']) || ''
          : rawItem || '');
        const count = Number(first(stack, ['count','amount','size','quantity']) || 1);
        const img = document.createElement('img');
        const clean = item.replace(/^minecraft:/,'').replace(/[^a-z0-9_./-]/gi,'');
        if (clean) {
          img.alt = item;
          img.loading = 'lazy';
          img.decoding = 'async';
          img.onerror = () => {
            img.remove();
            const fallback = document.createElement('span');
            fallback.textContent = clean.replaceAll('_',' ').slice(0,3).toUpperCase();
            fallback.style.cssText = 'font-size:9px;font-weight:800;color:#fff;text-shadow:1px 1px #333;text-align:center;line-height:1.1;max-width:90%;overflow-wrap:anywhere';
            slot.appendChild(fallback);
          };
          /* Never substitute block-face textures for inventory item sprites. */
          img.src = '/assets/minecraft/rendered/' + clean + '.webp';
          slot.appendChild(img);
        }
        if (count > 1) {
          const badge = document.createElement('span');
          badge.textContent = String(count);
          badge.style.cssText = 'position:absolute;right:2px;bottom:0;color:white;text-shadow:1px 1px #222;font-size:12px;font-weight:700';
          slot.appendChild(badge);
        }
        slot.title = item + (count > 1 ? ' × ' + count : '');
      }
      slot.setAttribute('aria-label', label || (stack ? 'عنصر' : 'خانة فارغة'));
      return slot;
    };
    const asEntries = value => {
      if (Array.isArray(value)) return value;
      if (value && typeof value === 'object') return Object.entries(value).map(([slot,stack]) =>
        stack && typeof stack === 'object' ? { ...stack, slot: stack.slot ?? Number(slot) } : stack
      );
      return [];
    };
    const renderGrid = (id, list, count, label, slotOffset = 0) => {
      const root = $(id);
      if (!root) return;
      root.replaceChildren();
      const entries = asEntries(list);
      const hasSlotIds = entries.some(value => value && first(value,['slot','index','inventory_slot']) != null);
      const bySlot = new Map();
      entries.forEach((value,index) => {
        if (!value) return;
        const rawSlot = first(value,['slot','index','inventory_slot']);
        const key = rawSlot == null ? index : Number(rawSlot);
        bySlot.set(key, value);
      });
      const absoluteMainSlots = slotOffset === 0 && hasSlotIds &&
        [...bySlot.keys()].some(key => key >= 9 && key <= 35) &&
        ![...bySlot.keys()].some(key => key >= 0 && key <= 8);
      const offset = slotOffset || (absoluteMainSlots ? 9 : 0);
      for (let i=0;i<count;i++) {
        const key = i + offset;
        const value = hasSlotIds ? (bySlot.get(key) || null) : (entries[i] || null);
        root.appendChild(createSlot(value, label + ' ' + (i+1)));
      }
    };
    const renderEquipment = (inv, status) => {
      const armor = first(inv,['armor','equipment','worn']) || {};
      const fields = {
        helmet: first(armor,['helmet','head']) || first(inv,['helmet']),
        chestplate: first(armor,['chestplate','chest','body']) || first(inv,['chestplate']),
        leggings: first(armor,['leggings','legs']) || first(inv,['leggings']),
        boots: first(armor,['boots','feet']) || first(inv,['boots']),
        mainhand: first(inv,['mainhand','main_hand','held']) || first(status,['held']),
        offhand: first(inv,['offhand','off_hand']) || first(status,['offhand'])
      };
      for (const [key,value] of Object.entries(fields)) {
        const root = document.querySelector('[data-slot="' + key + '"]');
        if (root) {
          const replacement = createSlot(value, key);
          replacement.dataset.slot = key;
          root.replaceWith(replacement);
        }
      }
    };
    const renderOverview = payload => {
      const status = unwrap(payload.status || {});
      const state = unwrap(payload.state || {});
      const inv = unwrap(payload.inventory || {});
      const statePlayer = first(state,['player']) || {};
      const player = Object.keys(statePlayer).length ? statePlayer : (first(status,['player']) || {});
      const world = first(state,['world']) || {};
      const server = first(status,['server']) || first(state,['server']) || {};
      const pos = first(player,['position','pos']) || first(state,['position','pos']);
      show('player-name', first(player,['name','username','profile_name']) || first(state,['player_name','username']) || first(server,['name']) && first(server,['name']) !== 'local' ? (first(player,['name','username','profile_name']) || first(state,['player_name','username']) || first(server,['name'])) : (Array.isArray(server.players) && server.players[0] ? server.players[0] : 'اسم اللاعب غير متاح في رد Starling'));
      const ownEntry=Object.keys(player).length?player:(Array.isArray(server.players)?server.players.find(p=>typeof p==='object')||{}:{});
      const ownName=first(player,['name','username','profile_name']) || first(state,['player_name','username']) || (Array.isArray(server.players)&&server.players[0]?(typeof server.players[0]==='string'?server.players[0]:first(server.players[0],['name','username'])):null) || 'اسم اللاعب غير متاح';
      show('my-player-name',ownName);
      const ownNote=$('my-player-skin-note');
      setSkinImage($('my-player-face'),ownEntry,ownName,'face',128,()=>{if(ownNote){ownNote.hidden=false;ownNote.textContent='لم تصل بيانات سكن قابلة للعرض';}});
      setSkinImage($('my-player-body'),ownEntry,ownName,'body',256,()=>{if(ownNote){ownNote.hidden=false;ownNote.textContent='سكن الكراك يحتاج texture يرسله Starling';}});

      show('player-state', first(state,['screen']) || first(status,['screen']) || 'حالة اللعبة متاحة');
      show('world-name', first(world,['name','world_name']) || first(state,['world_name','level_name']) || (first(server,['address']) === 'local' ? 'العالم المحلي' : first(server,['name'])) || 'اسم العالم غير متاح');
      const px = pos ? (pos.x ?? pos[0] ?? '—') : '—';
      const py = pos ? (pos.y ?? pos[1] ?? '—') : '—';
      const pz = pos ? (pos.z ?? pos[2] ?? '—') : '—';
      show('world-position', 'X: ' + px + ' | Y: ' + py + ' | Z: ' + pz);
      const statusPlayer = first(status,['player']) || {};
      const health = first(player,['health']) ?? first(statusPlayer,['health']);
      const maxHealth = first(player,['max_health','maxHealth']) ?? first(statusPlayer,['max_health','maxHealth']);
      const food = first(player,['food','food_level']) ?? first(statusPlayer,['food','food_level']);
      show('player-vitals', health == null ? 'غير متاح' : health + ' / ' + (maxHealth ?? 'غير معروف') + ' ♥');
      show('player-food', 'الجوع: ' + (food ?? 'غير متاح'));
      show('server-name', first(server,['name','motd']) || (server && server.address ? 'متصل' : 'غير متصل'));
      show('server-address', first(server,['address','host']) || 'لا يوجد عنوان سيرفر');
      renderPlayers(first(server,['players','online_players','player_list']) || first(status,['players','online_players']) || []);
      renderExtraInfo(status,state,player,server,world,inv);
      show('game-fps', (first(status,['fps']) ?? '—') + ' FPS');
      show('game-screen', 'الشاشة: ' + (first(status,['screen']) || first(state,['screen']) || '—'));
      show('world-dimension', first(status,['dimension']) || first(state,['dimension']) || '—');
      show('world-time', 'وقت العالم: ' + (first(status,['day_time']) ?? first(state,['day_time']) ?? '—'));
      let hotbar = first(inv,['hotbar','quickbar','hot_bar']);
      let main = first(inv,['main','main_inventory','storage','items','slots','contents','inventory']);
      if (!hotbar && Array.isArray(main) && main.length >= 36) {
        const all = main;
        const slotOf = (entry,index) => Number(first(entry,['slot','index','inventory_slot']) ?? index);
        hotbar = all.map((entry,index) => entry && slotOf(entry,index) >= 0 && slotOf(entry,index) <= 8
          ? ({...entry, slot:slotOf(entry,index)}) : null).filter(Boolean);
        main = all.map((entry,index) => entry && slotOf(entry,index) >= 9 && slotOf(entry,index) <= 35
          ? ({...entry, slot:slotOf(entry,index)}) : null).filter(Boolean);
      } else if (!hotbar && main && !Array.isArray(main) && typeof main === 'object') {
        const entries = asEntries(main);
        if (entries.some((entry,index) => Number(first(entry,['slot','index','inventory_slot']) ?? index) >= 9)) {
          hotbar = entries.filter((entry,index) => Number(first(entry,['slot','index','inventory_slot']) ?? index) <= 8);
          main = entries.filter((entry,index) => {
            const n=Number(first(entry,['slot','index','inventory_slot']) ?? index);
            return n>=9 && n<=35;
          }).map(entry => ({...entry,slot:Number(first(entry,['slot','index','inventory_slot']))-9}));
        }
      }
      renderGrid('player-hotbar', hotbar || [], 9, 'Hotbar');
      renderGrid('player-inventory', main || [], 27, 'Inventory');
      renderEquipment(inv,status);
      const hasInventory = payload.inventory != null && typeof inv === 'object';
      show('inventory-state', hasInventory
        ? 'وصل رد inventory من Starling؛ الخانات المعروضة مبنية على العناصر الموجودة في الرد.'
        : 'تعذر جلب inventory من Starling؛ الخانات غير مؤكدة.');
    };
    const controlFeedback = $('control-feedback');
    const controlLabels = {
      'look-left':'لف الكاميرا لليسار','look-right':'لف الكاميرا لليمين',
      'look-up':'النظر لأعلى','look-down':'النظر لأسفل',jump:'قفز',stop:'إيقاف الحركة',
      attack:'هجوم على الهدف أمامك',use:'استخدام العنصر المحدد',
      'sprint-on':'تشغيل الجري','sprint-off':'إيقاف الجري',
      'sneak-on':'تشغيل التخفي','sneak-off':'إيقاف التخفي'
    };
    async function sendControl(action, quiet=false, extra={}) {
      const response = await fetch('/api/control/action', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action,...extra})
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || 'تعذر تنفيذ الأمر');
      if (!quiet && controlFeedback) controlFeedback.textContent = 'تم إرسال: ' + (controlLabels[action] || action.replace('slot-','اختيار الخانة '));
      return result;
    }
    const joystick = $('move-joystick');
    const joystickKnob = $('move-joystick-knob');
    if (joystick && joystickKnob) {
      let joystickPointer = null;
      let activeDirections = [];
      let movementQueue = Promise.resolve();
      const queueMovement = task => {
        movementQueue = movementQueue.then(task, task).catch(error => {
          if (controlFeedback) controlFeedback.textContent = 'تعذر تغيير اتجاه الحركة: ' + error.message;
        });
        return movementQueue;
      };
      const directionForPoint = (clientX, clientY) => {
        const rect = joystick.getBoundingClientRect();
        const dx = clientX - (rect.left + rect.width / 2);
        const dy = clientY - (rect.top + rect.height / 2);
        const radius = rect.width * .34;
        const distance = Math.hypot(dx,dy);
        const scale = distance > radius ? radius / distance : 1;
        const x = dx * scale, y = dy * scale;
        const deadZone = rect.width * .12;
        const directions = [];
        if (distance > deadZone) {
          if (Math.abs(y) > deadZone * .7) directions.push(y < 0 ? 'forward' : 'back');
          if (Math.abs(x) > deadZone * .7) directions.push(x < 0 ? 'left' : 'right');
        }
        return {x,y,directions};
      };
      const updateJoystick = (clientX,clientY) => {
        const pos = directionForPoint(clientX,clientY);
        joystickKnob.style.left = 'calc(50% + ' + pos.x + 'px)';
        joystickKnob.style.top = 'calc(50% + ' + pos.y + 'px)';
        if (pos.directions.join(',') !== activeDirections.join(',')) {
          const previous = activeDirections.slice();
          activeDirections = pos.directions;
          queueMovement(async () => {
            for (const direction of previous) await sendControl('release-' + direction, true);
            for (const direction of pos.directions) await sendControl('hold-' + direction, true);
          });
        }
        joystick.classList.toggle('is-active', pos.directions.length > 0);
      };
      const releaseJoystick = () => {
        if (joystickPointer === null) return;
        joystickPointer = null;
        const previous = activeDirections.slice();
        activeDirections = [];
        joystick.classList.remove('is-active');
        joystickKnob.style.left = '50%';
        joystickKnob.style.top = '50%';
        queueMovement(async () => {
          for (const direction of previous) await sendControl('release-' + direction, true);
        });
      };
      joystick.addEventListener('contextmenu', event => event.preventDefault());
      joystick.addEventListener('selectstart', event => event.preventDefault());
      joystick.addEventListener('pointerdown', event => {
        event.preventDefault();
        if (joystickPointer !== null) return;
        joystickPointer = event.pointerId;
        try { joystick.setPointerCapture(event.pointerId); } catch (_) {}
        updateJoystick(event.clientX,event.clientY);
      });
      joystick.addEventListener('pointermove', event => {
        if (event.pointerId !== joystickPointer) return;
        event.preventDefault();
        updateJoystick(event.clientX,event.clientY);
      });
      joystick.addEventListener('pointerup', event => {
        if (event.pointerId === joystickPointer) { event.preventDefault(); releaseJoystick(); }
      });
      joystick.addEventListener('pointercancel', releaseJoystick);
      joystick.addEventListener('lostpointercapture', releaseJoystick);
    }
    const useButton = document.querySelector('.control-btn[data-action="use"]');
    if (useButton) {
      let usePointer = null;
      const releaseUse = async () => {
        if (usePointer === null) return;
        usePointer = null;
        useButton.classList.remove('is-active');
        try { await sendControl('use-release', true); }
        catch(error) { if (controlFeedback) controlFeedback.textContent = 'فشل إيقاف الاستخدام: ' + error.message; }
      };
      useButton.addEventListener('contextmenu', event => event.preventDefault());
      useButton.addEventListener('selectstart', event => event.preventDefault());
      useButton.addEventListener('pointerdown', async event => {
        event.preventDefault();
        if (usePointer !== null) return;
        usePointer = event.pointerId;
        try { useButton.setPointerCapture(event.pointerId); } catch (_) {}
        useButton.classList.add('is-active');
        try { await sendControl('use-hold', true); }
        catch(error) {
          if (controlFeedback) controlFeedback.textContent = 'فشل بدء الاستخدام المستمر: ' + error.message;
          await releaseUse();
        }
      });
      useButton.addEventListener('pointerup', event => {
        if (event.pointerId === usePointer) { event.preventDefault(); releaseUse(); }
      });
      useButton.addEventListener('pointercancel', releaseUse);
      useButton.addEventListener('lostpointercapture', releaseUse);
    }

    const cameraJoystick = $('camera-joystick');
    const cameraKnob = $('camera-joystick-knob');
    if (cameraJoystick && cameraKnob) {
      let cameraPointer = null;
      let lastX = 0, lastY = 0, pendingYaw = 0, pendingPitch = 0;
      let cameraFlush = null, cameraBusy = false;
      const flushCamera = () => {
        if (cameraBusy || (!pendingYaw && !pendingPitch)) return;
        const yaw = Math.max(-24,Math.min(24,pendingYaw));
        const pitch = Math.max(-24,Math.min(24,pendingPitch));
        pendingYaw -= yaw; pendingPitch -= pitch;
        cameraBusy = true;
        sendControl('look-delta', true, {yaw:Math.round(yaw*100)/100,pitch:Math.round(pitch*100)/100})
          .catch(error => { if (controlFeedback) controlFeedback.textContent = 'تعذر تدوير الكاميرا: ' + error.message; })
          .finally(() => {
            cameraBusy = false;
            if (Math.abs(pendingYaw) >= 0.5 || Math.abs(pendingPitch) >= 0.5) flushCamera();
          });
      };
      const stopCameraFlush = () => {
        if (cameraFlush !== null) { clearInterval(cameraFlush); cameraFlush = null; }
        flushCamera();
      };
      const moveCameraKnob = (x,y) => {
        const rect = cameraJoystick.getBoundingClientRect();
        const dx = x-(rect.left+rect.width/2), dy = y-(rect.top+rect.height/2);
        const radius = rect.width*.31, distance = Math.hypot(dx,dy);
        const scale = distance>radius ? radius/distance : 1;
        cameraKnob.style.left = (50+(dx*scale/rect.width)*100)+'%';
        cameraKnob.style.top = (50+(dy*scale/rect.height)*100)+'%';
      };
      const releaseCamera = () => {
        if (cameraPointer === null) return;
        cameraPointer = null;
        cameraJoystick.classList.remove('is-active');
        cameraKnob.style.left='50%'; cameraKnob.style.top='50%';
        stopCameraFlush();
      };
      cameraJoystick.addEventListener('contextmenu',event=>event.preventDefault());
      cameraJoystick.addEventListener('selectstart',event=>event.preventDefault());
      cameraJoystick.addEventListener('pointerdown',event=>{
        event.preventDefault();
        if(cameraPointer!==null)return;
        cameraPointer=event.pointerId; lastX=event.clientX; lastY=event.clientY;
        try{cameraJoystick.setPointerCapture(event.pointerId);}catch(_){}
        cameraJoystick.classList.add('is-active'); moveCameraKnob(lastX,lastY);
        cameraFlush=setInterval(flushCamera,35);
      });
      cameraJoystick.addEventListener('pointermove',event=>{
        if(event.pointerId!==cameraPointer)return;
        event.preventDefault();
        const dx=event.clientX-lastX,dy=event.clientY-lastY;
        lastX=event.clientX;lastY=event.clientY;
        pendingYaw+=dx*.48; pendingPitch+=dy*.48;
        moveCameraKnob(event.clientX,event.clientY);
      });
      cameraJoystick.addEventListener('pointerup',event=>{if(event.pointerId===cameraPointer){event.preventDefault();releaseCamera();}});
      cameraJoystick.addEventListener('pointercancel',releaseCamera);
      cameraJoystick.addEventListener('lostpointercapture',releaseCamera);
    }
    const cameraReset = $('camera-reset');
    if (cameraReset) cameraReset.addEventListener('click', () => {
      if (cameraKnob) { cameraKnob.style.left='50%'; cameraKnob.style.top='50%'; }
    });

    document.querySelectorAll('.control-btn[data-action]:not(.move-btn):not([data-action="use"]),.hotbar-select[data-action]').forEach(button => {
      button.addEventListener('click', async () => {
        const action = button.dataset.action;
        if (action === 'stop') {
          try { await sendControl('stop'); }
          catch(error) { if (controlFeedback) controlFeedback.textContent = 'فشل الإيقاف: ' + error.message; }
          if (joystick) { joystick.classList.remove('is-active'); if (joystickKnob) { joystickKnob.style.left='50%'; joystickKnob.style.top='50%'; } }
          return;
        }
        const toggle = button.dataset.toggle;
        if (toggle) {
          const active = button.classList.contains('is-active');
          const nextAction = toggle + (active ? '-off' : '-on');
          try {
            await sendControl(nextAction);
            button.classList.toggle('is-active', !active);
            const label = toggle === 'sprint' ? 'جري' : 'تخفي';
            button.querySelector('small').textContent = label + ': ' + (!active ? 'يعمل' : 'متوقف');
            button.dataset.action = nextAction;
          } catch(error) { if (controlFeedback) controlFeedback.textContent = 'فشل التبديل: ' + error.message; }
          return;
        }
        try { await sendControl(action); }
        catch(error) { if (controlFeedback) controlFeedback.textContent = 'فشل التحكم: ' + error.message; }
      });
    });
    const autoStart=$('ore-auto-start'), autoStop=$('ore-auto-stop');
    let autoPoll=null;const autoLog=$('ore-log');
    const refreshOreJob=async()=>{try{const r=await fetch('/api/automation/ores/job',{cache:'no-store'});const j=await r.json();if(j.lines&&autoLog)autoLog.textContent=j.lines.join('\n');if(j.total>0){const bar=$('ore-progress');if(bar)bar.style.width=Math.min(100,Math.round(j.completed/j.total*100))+'%';}if(!j.running){if(autoPoll){clearInterval(autoPoll);autoPoll=null;}if(autoStart)autoStart.disabled=false;if(autoStop)autoStop.disabled=true;}}catch(_){}};
    autoStart?.addEventListener('click',async()=>{const selected=[...document.querySelectorAll('#ore-grid .ore-option')].filter(row=>row.querySelector('input[type="checkbox"]')?.checked).map(row=>({ore:row.querySelector('input[type="checkbox"]').value,quantity:Math.max(1,Math.min(999,Number(row.querySelector('input[type="number"]')?.value)||1))}));if(!selected.length){if(autoLog)autoLog.textContent='حدد خامًا واحدًا على الأقل.';return;}autoStart.disabled=true;autoStop.disabled=false;if(autoLog)autoLog.textContent='جارٍ بدء التعدين...';try{const r=await fetch('/api/automation/ores/start',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ores:selected})});const j=await r.json();if(!r.ok)throw new Error(j.error||'تعذر بدء التعدين');if(!autoPoll)autoPoll=setInterval(refreshOreJob,1000);await refreshOreJob();}catch(e){if(autoLog)autoLog.textContent='تعذر البدء: '+e.message;autoStart.disabled=false;autoStop.disabled=true;}});
    autoStop?.addEventListener('click',async()=>{autoStop.disabled=true;if(autoLog)autoLog.textContent+='\nطلب إيقاف التعدين...';try{await fetch('/api/automation/ores/stop',{method:'POST'});}catch(_){}await refreshOreJob();});
        const oreLog = $('ore-log');
    $('ore-clear')?.addEventListener('click',()=>{
      document.querySelectorAll('#ore-grid input[type="checkbox"]').forEach(input=>input.checked=false);
      if(oreLog)oreLog.textContent='تم إلغاء تحديد الخامات.';
    });
    const guardianMiningTest=$('guardian-mining-test'),guardianMiningReport=$('guardian-mining-report');
    guardianMiningTest?.addEventListener('click',async()=>{
      guardianMiningTest.disabled=true;
      if(guardianMiningReport){guardianMiningReport.hidden=false;guardianMiningReport.textContent='جارٍ فحص اتصال Starling والتعدين والحماية...';}
      try{
        const response=await fetch('/api/automation/ores/guardian-test',{method:'POST',cache:'no-store'});
        const result=await response.json();
        if(guardianMiningReport)guardianMiningReport.textContent=result.report||result.error||'انتهى الاختبار دون تقرير.';
      }catch(error){
        if(guardianMiningReport)guardianMiningReport.textContent='تعذر تشغيل الاختبار: '+error.message;
      }finally{guardianMiningTest.disabled=false;}
    });
    let polling = false;
    async function refreshStarling() {
      if (polling) return;
      polling = true;
      try {
        const response = await fetch('/api/starling/overview', {cache:'no-store'});
        const payload = await response.json();
        if (!response.ok || !payload.ok) throw new Error(payload.error || 'تعذر قراءة بيانات Starling');
        const partial = Array.isArray(payload.warnings) && payload.warnings.length > 0;
        $('connection-dot').style.background = partial ? '#d49a32' : '#2eaa69';
        show('connection-label', partial
          ? 'Starling متصل جزئيًا — ' + payload.warnings.join(' | ')
          : 'Starling متصل — تحديث مباشر');
        renderOverview(payload);
      } catch (error) {
        $('connection-dot').style.background = '#d05a55';
        show('connection-label','Starling غير متاح: ' + error.message);
        show('inventory-state','لم تصل بيانات الإنفنتوري. تأكد أن Starling يعمل وأن Agent Control مفعّل.');
      } finally { polling = false; }
    }
    async function refreshGuardian(){
      try{
        const response=await fetch('/api/security/status',{cache:'no-store'});
        const status=await response.json();
        const node=$('guardian-state'),detail=$('guardian-detail'),log=$('guardian-log'),toggle=$('guardian-toggle');
        if(node){
          node.textContent=!status.enabled?'متوقفة':status.phase==='defending'?'تتعامل مع خطر':status.connected?'نشطة — مراقبة مستمرة':'تنتظر Starling';
          node.style.color=!status.enabled?'#9b3a28':status.danger?'#9b3a28':'#17623c';
        }
        if(toggle){
          toggle.dataset.enabled=status.enabled?'1':'0';
          toggle.textContent=status.enabled?'إيقاف الحماية':'تشغيل الحماية';
          toggle.setAttribute('aria-pressed',status.enabled?'true':'false');
        }
        if(detail)detail.textContent=status.detail||'الحماية متوقفة.';
        if(log)log.textContent=(status.lines||[]).slice(-5).join('\\n')||'لا توجد رسائل حماية بعد.';
      }catch(_){}
    }
    const guardianToggle=$('guardian-toggle');
    if(guardianToggle)guardianToggle.addEventListener('click',async()=>{
      if(guardianToggle.disabled)return;
      guardianToggle.disabled=true;
      const enabling=guardianToggle.dataset.enabled!=='1';
      try{
        const response=await fetch(enabling?'/api/security/enable':'/api/security/disable',{method:'POST'});
        const result=await response.json();
        if(!response.ok||!result.ok)throw new Error(result.error||'تعذر تغيير حالة الحماية');
      }catch(error){
        const node=$('guardian-detail');if(node)node.textContent='خطأ في تغيير الحماية: '+error.message;
      }finally{
        guardianToggle.disabled=false;refreshGuardian();
      }
    });
    refreshStarling();
    refreshGuardian();
    setInterval(refreshStarling, 2500);
    setInterval(refreshGuardian, 2200);
  </script>
</body>
</html>
`;

const WEB = {
  host: process.env.WEB_HOST || '127.0.0.1',
  port: Number.parseInt(process.env.WEB_PORT || '3000', 10)
};

class HorizonControl {
  constructor(options = {}) {
    this.configPath = options.configPath ||
      process.env.HORIZON_CONFIG ||
      '/storage/emulated/0/Starling/horizon-control.json';
    this.timeout = Math.max(1000, Number(options.timeout) || 8000);
    this.socket = null;
    this.connecting = null;
    this.connectReject = null;
    this.authenticated = false;
    this.connectionConfig = null;
    this.pending = [];
  }

  readConfig() {
    const config = JSON.parse(fs.readFileSync(this.configPath, 'utf8'));
    const port = Number(config.port);
    const token = String(config.token || '');
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error('منفذ Starling غير صحيح');
    }
    if (!token) throw new Error('رمز مصادقة Starling غير موجود');
    return { host: config.host || '127.0.0.1', port, token };
  }

  _dropConnection(socket, error) {
    if (this.socket !== socket) return;
    this.socket = null;
    this.authenticated = false;
    this.connectionConfig = null;
    const pending = this.pending.splice(0);
    for (const item of pending) {
      clearTimeout(item.timer);
      item.reject(error);
    }
    if (this.connecting) {
      const reject = this.connectReject;
      this.connecting = null;
      this.connectReject = null;
      if (reject) reject(error);
    }
    socket.destroy();
  }

  _ensureConnection(config, timeoutMs) {
    if (this.socket && this.authenticated &&
        this.connectionConfig &&
        this.connectionConfig.host === config.host &&
        this.connectionConfig.port === config.port &&
        this.connectionConfig.token === config.token) {
      return Promise.resolve();
    }
    if (this.connecting) return this.connecting;
    if (this.socket) this._dropConnection(this.socket, new Error('إعدادات اتصال Starling تغيرت'));

    this.connectionConfig = config;
    this.connecting = new Promise((resolve, reject) => {
      const socket = net.createConnection({ host: config.host, port: config.port });
      this.socket = socket;
      let buffer = '';
      let phase = 0;
      let settled = false;
      socket.setNoDelay(true);

      const fail = error => {
        if (settled && this.socket !== socket) return;
        settled = true;
        this._dropConnection(socket, error);
        if (this.connecting) {
          this.connecting = null;
          this.connectReject = null;
          reject(error);
        }
      };

      this.connectReject = reject;
      socket.setTimeout(Math.max(1000, Number(timeoutMs) || this.timeout),
        () => fail(new Error('انتهت مهلة الاتصال بـ Starling')));

      socket.once('connect', () => {
        socket.write('auth ' + config.token + '\n');
      });
      socket.once('error', error => {
        fail(new Error('تعذر الاتصال بـ Starling: ' + error.message));
      });
      socket.once('close', () => {
        if (this.socket === socket) {
          fail(new Error('انقطع اتصال Starling'));
        }
      });
      socket.on('data', chunk => {
        buffer += chunk.toString('utf8');
        let newline;
        while ((newline = buffer.indexOf('\n')) >= 0) {
          const line = buffer.slice(0, newline).trim();
          buffer = buffer.slice(newline + 1);
          if (!line) continue;
          let data;
          try {
            data = JSON.parse(line);
          } catch (_) {
            fail(new Error('رد غير مفهوم من Starling'));
            return;
          }

          if (phase++ === 0) {
            if (!data || data.ok !== true) {
              fail(new Error('Starling رفض المصادقة'));
              return;
            }
            settled = true;
            this.authenticated = true;
            socket.setTimeout(0);
            this.connecting = null;
            this.connectReject = null;
            resolve();
            continue;
          }

          const item = this.pending.shift();
          if (!item) continue;
          clearTimeout(item.timer);
          if (data && (data.ok === false || data.error)) {
            item.reject(new Error(data.error || data.message || 'فشل طلب Starling'));
          } else {
            item.resolve(data);
          }
        }
      });
    });
    return this.connecting;
  }

  request(command, timeoutMs = this.timeout) {
    if (typeof command !== 'string' || !command.trim() || /[\r\n]/.test(command)) {
      return Promise.reject(new Error('أمر Starling غير صالح'));
    }

    let config;
    try {
      config = this.readConfig();
    } catch (error) {
      return Promise.reject(error);
    }

    return this._ensureConnection(config, timeoutMs).then(() => new Promise((resolve, reject) => {
      const socket = this.socket;
      if (!socket || !this.authenticated) {
        reject(new Error('اتصال Starling غير جاهز، أعد المحاولة'));
        return;
      }
      const item = {
        resolve,
        reject,
        timer: setTimeout(() => {
          this._dropConnection(socket, new Error('انتهت مهلة انتظار Starling'));
        }, Math.max(1000, Number(timeoutMs) || this.timeout))
      };
      this.pending.push(item);
      socket.write(command.trim() + '\n', error => {
        if (error) this._dropConnection(socket, new Error('فشل إرسال الأمر إلى Starling: ' + error.message));
      });
    }));
  }

  status() {
    return this.request('status');
  }

  connect(address, username = '') {
    address = String(address || '').trim();
    username = String(username || '').trim();

    if (!/^(?:[a-z0-9.-]+|\[[0-9a-f:]+\])(?::\d{1,5})?$/i.test(address)) {
      throw new Error('عنوان السيرفر غير صالح');
    }

    const portMatch = address.match(/:(\d{1,5})$/);
    if (portMatch && (Number(portMatch[1]) < 1 || Number(portMatch[1]) > 65535)) {
      throw new Error('منفذ السيرفر يجب أن يكون بين 1 و65535');
    }
    if (username && !/^[a-z0-9_]{1,16}$/i.test(username)) {
      throw new Error('اسم اللاعب غير صالح');
    }

    return this.request('connect ' + address + (username ? ' ' + username : ''));
  }

  disconnect() {
    return this.request('disconnect');
  }
}

const horizon = new HorizonControl();
const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: false },
  serveClient: true
});

app.disable('x-powered-by');
app.use(express.json({ limit: '16kb' }));
const minecraftAssetCache = new Map();

/* Pre-rendered 3D inventory icons from rendermite's Minecraft 26.3 CDN.
   The CDN images are static files; this server only proxies and browser-caches them. */
app.get('/assets/minecraft/rendered/:name.webp', (req, res) => {
  const name = req.params.name;
  if (!/^[a-z0-9_]+$/.test(name)) return res.status(400).end();
  const remoteUrl = 'https://assets.rendermite.dev/icons/26.3/items/minecraft/' + name + '.webp';
  https.get(remoteUrl, {
    headers: { 'User-Agent': 'Horizon-Control/1.0', 'Accept': 'image/webp' }
  }, response => {
    const contentType = String(response.headers['content-type'] || '').toLowerCase();
    if (response.statusCode !== 200 || !contentType.includes('image/webp')) {
      response.resume();
      return res.status(502).json({
        error: 'Rendered Minecraft icon unavailable',
        sourceStatus: response.statusCode || null,
        sourceType: contentType || null,
        item: name
      });
    }
    const chunks = [];
    let total = 0;
    response.on('data', chunk => {
      total += chunk.length;
      if (total > 512 * 1024) {
        response.destroy(new Error('Rendered icon too large'));
        return;
      }
      chunks.push(chunk);
    });
    response.on('end', () => {
      const image = Buffer.concat(chunks);
      if (image.length < 12 || image.toString('ascii', 0, 4) !== 'RIFF' ||
          image.toString('ascii', 8, 12) !== 'WEBP') {
        return res.status(502).json({error:'Rendered icon returned invalid WebP bytes',item:name});
      }
      res.set('Content-Type', 'image/webp');
      res.set('Cache-Control', 'public, max-age=31536000, immutable');
      res.end(image);
    });
    response.on('error', () => { if (!res.headersSent) res.status(502).end(); });
  }).setTimeout(15000, function(){ this.destroy(new Error('Rendered icon request timed out')); })
    .on('error', () => { if (!res.headersSent) res.status(502).json({error:'Rendered icon CDN connection failed',item:name}); });
});
app.get('/assets/minecraft/:kind/:name.png', (req, res) => {
  const kind = req.params.kind;
  const name = req.params.name;
  if (!['item','block','texture'].includes(kind) || !/^[a-z0-9_]+$/.test(name)) {
    return res.status(400).end();
  }
  const cacheKey = kind + '/' + name;
  const cached = minecraftAssetCache.get(cacheKey);
  if (cached) {
    res.set('Content-Type', 'image/png');
    res.set('Cache-Control', 'no-store, max-age=0');
    return res.end(cached);
  }

  // Project-crafting publishes the vanilla 26.3 sprites as raw static PNGs.
  const assetPath = kind === 'item'
    ? '/minecraft-auto-updated-textures-api/items/' + name + '.png'
    : kind === 'texture'
      ? '/minecraft-auto-updated-textures-api/textures/block/' + name + '.png'
      : '/minecraft-auto-updated-textures-api/textures/block/' + name + '.png';
  const remoteUrl = 'https://project-crafting.github.io' + assetPath;

  https.get(remoteUrl, {
    headers: { 'User-Agent': 'Horizon-Control/1.0', 'Accept': 'image/png' }
  }, response => {
    const contentType = String(response.headers['content-type'] || '').toLowerCase();
    if (response.statusCode !== 200 || !contentType.includes('image/png')) {
      response.resume();
      return res.status(502).json({
        error: 'Texture source did not return a PNG',
        sourceStatus: response.statusCode || null,
        sourceType: contentType || null,
        asset: cacheKey
      });
    }
    const chunks = [];
    let total = 0;
    response.on('data', chunk => {
      total += chunk.length;
      if (total > 1024 * 1024) {
        response.destroy(new Error('Minecraft texture too large'));
        return;
      }
      chunks.push(chunk);
    });
    response.on('end', () => {
      const image = Buffer.concat(chunks);
      if (image.length < 8 || image.subarray(0,8).toString('hex') !== '89504e470d0a1a0a') {
        return res.status(502).json({error:'Texture source returned invalid PNG bytes',asset:cacheKey});
      }
      minecraftAssetCache.set(cacheKey, image);
      res.set('Content-Type', 'image/png');
      res.set('Cache-Control', 'public, max-age=86400');
      res.end(image);
    });
    response.on('error', () => { if (!res.headersSent) res.status(502).end(); });
  }).setTimeout(12000, function(){ this.destroy(new Error('Texture request timed out')); })
    .on('error', () => { if (!res.headersSent) res.status(502).json({error:'Texture source connection failed',asset:cacheKey}); });
});

const CONTROL_KEYS = Object.freeze({forward:'w',back:'s',left:'a',right:'d'});
const CONTROL_COMMANDS = Object.freeze({
  'look-left':'turn -15 0 --over 0.2','look-right':'turn 15 0 --over 0.2',
  'look-up':'turn 0 -15 --over 0.2','look-down':'turn 0 15 --over 0.2',
  jump:'jump',attack:'attack',use:'use-item',
  'sprint-on':'key ctrl down','sprint-off':'key ctrl up',
  'sneak-on':'key shift down','sneak-off':'key shift up',
  ...Object.fromEntries(Array.from({length:9},(_,i)=>['slot-'+(i+1),'select '+(i+1)]))
});
let controlQueue = Promise.resolve();
const runControl = task => {
  const next = controlQueue.then(task,task);
  controlQueue = next.catch(()=>{});
  return next;
};
app.post('/api/control/action', async (req, res) => {
  const action = req.body && req.body.action;
  const holdMatch = /^(hold|release)-(forward|back|left|right)$/.exec(action || '');
  const yaw = Number(req.body && req.body.yaw);
  const pitch = Number(req.body && req.body.pitch);
  try {
    const data = await runControl(async () => {
      if (holdMatch) {
        const key = CONTROL_KEYS[holdMatch[2]];
        return horizon.request('key ' + key + (holdMatch[1] === 'hold' ? ' down' : ' up'), 7000);
      }
      if (action === 'use-hold' || action === 'use-release') {
        return horizon.request('mouse right ' + (action === 'use-hold' ? 'down' : 'up'), 7000);
      }
      if (action === 'look-delta') {
        if (!Number.isFinite(yaw) || !Number.isFinite(pitch)) throw new Error('زاوية الكاميرا غير صالحة');
        const safeYaw = Math.max(-18, Math.min(18, yaw));
        const safePitch = Math.max(-18, Math.min(18, pitch));
        if (Math.abs(safeYaw) < 0.01 && Math.abs(safePitch) < 0.01) return 'لا يوجد تغيير';
        return horizon.request('turn ' + safeYaw + ' ' + safePitch + ' --over 0.04', 7000);
      }
      if (action === 'stop') {
        return horizon.request('release', 4000);
      }
      const command = CONTROL_COMMANDS[action];
      if (!command) throw new Error('أمر تحكم غير معروف');
      return horizon.request(command, 7000);
    });
    res.json({ok:true,action,data});
  } catch(error) {
    res.status(503).json({ok:false,error:error.message});
  }
});

app.post('/api/automation/diagnostics', async (_req,res) => {
  const checks=[];
  const runCheck=async(name,task)=>{
    const started=Date.now();
    try{
      const data=await task();
      checks.push({name,ok:true,duration_ms:Date.now()-started,data});
    }catch(error){
      checks.push({name,ok:false,duration_ms:Date.now()-started,error:error.message});
    }
  };
  try{
    await runCheck('Web server',async()=>({running:true,port:WEB.port}));
    await runCheck('Starling config file',async()=>{
      const config=horizon.readConfig();
      return {host:config.host,port:config.port,token_present:Boolean(config.token)};
    });
    await runControl(async()=>{
      await runCheck('Starling authentication / status',()=>horizon.request('status',9000));
      await runCheck('Game state',()=>horizon.request('state',9000));
      await runCheck('Player inventory',()=>horizon.request('inventory',9000));
      await runCheck('Read-only ore search (coal_ore)',()=>horizon.request('find-block minecraft:coal_ore 32',12000));
    });
    const passed=checks.filter(item=>item.ok).length;
    const failed=checks.length-passed;
    const report={
      generated_at:new Date().toISOString(),
      summary:{total:checks.length,passed,failed,overall:failed===0?'PASS':'ISSUES_FOUND'},
      checks
    };
    const textReport=[
      'HORIZON CONTROL — DIAGNOSTIC REPORT',
      'Generated: '+report.generated_at,
      'Overall: '+report.summary.overall,
      'Passed: '+passed+'/'+checks.length,
      'Failed: '+failed+'/'+checks.length,
      '',
      ...checks.flatMap((item,index)=>[
        (index+1)+'. '+item.name+' — '+(item.ok?'PASS':'FAIL')+' ('+item.duration_ms+' ms)',
        item.ok?'Response: '+JSON.stringify(item.data):'Error: '+item.error,
        ''
      ]),
      'Safety: diagnostics used read-only commands only; no movement, block breaking, or inventory changes.'
    ].join('\n');
    res.json({ok:true,report:{...report,text:textReport}});
  }catch(error){
    res.status(500).json({ok:false,error:error.message});
  }
});

const INSPECTABLE_ORES = new Set(["coal_ore","deepslate_coal_ore","iron_ore","deepslate_iron_ore","copper_ore","deepslate_copper_ore","gold_ore","deepslate_gold_ore","redstone_ore","deepslate_redstone_ore","lapis_ore","deepslate_lapis_ore","diamond_ore","deepslate_diamond_ore","emerald_ore","deepslate_emerald_ore","nether_quartz_ore","nether_gold_ore","ancient_debris"]);
app.post('/api/automation/ores/path-inspect', async (req,res) => {
  const ore=String(req.body && req.body.ore || '');
  if(!INSPECTABLE_ORES.has(ore)) return res.status(400).json({ok:false,error:'نوع الخام غير مسموح'});
  try {
    const result=await runControl(async()=>{
      const state=await horizon.request('state',9000);
      const player=state.player && state.player.position;
      if(!Array.isArray(player)||player.length!==3||!player.every(v=>Number.isFinite(Number(v)))) throw new Error('موقع اللاعب غير متاح.');
      const found=await horizon.request('find-block minecraft:'+ore+' 32',12000);
      const target=found && Array.isArray(found.nearest) ? found.nearest[0] : null;
      if(!target||!Array.isArray(target.pos)||target.pos.length!==3) throw new Error('لم يتم العثور على خام محمّل.');
      const pos=target.pos.map(Number);
      if(!pos.every(Number.isFinite)) throw new Error('إحداثيات الخام غير صالحة.');
      const distance=Math.hypot(player[0]-pos[0],player[1]-pos[1],player[2]-pos[2]);
      if(distance>16) return {player,target, distance, scanned:false, reason:'الخام أبعد من 16 بلوطة؛ لم يتم فحص مسار طويل.'};
      const samples=[];
      const seen=new Set();
      for(const height of [0.35,1.25]){
        const start=[Number(player[0]),Number(player[1])+height,Number(player[2])];
        const end=[pos[0]+0.5,pos[1]+0.5,pos[2]+0.5];
        const steps=Math.max(2,Math.ceil(distance*2));
        for(let i=1;i<steps;i++){
          const t=i/steps;
          const p=[0,1,2].map(k=>Math.floor(start[k]+(end[k]-start[k])*t));
          const key=p.join(',');
          if(seen.has(key)) continue;
          seen.add(key);
          if(p[0]===pos[0]&&p[1]===pos[1]&&p[2]===pos[2]) continue;
          let raw;
          try{raw=await horizon.request('block '+p[0]+' '+p[1]+' '+p[2],7000);}
          catch(error){raw={inspection_error:error.message};}
          samples.push({pos:p,height_ray:height,raw});
          if(samples.length>=64) break;
        }
        if(samples.length>=64) break;
      }
      return {player,target,distance,scanned:true,samples};
    });
    const report=['HORIZON CONTROL — ORE PATH INSPECTION','Ore: minecraft:'+ore,'Generated: '+new Date().toISOString(),'Mining: DISABLED','Result:',JSON.stringify(result,null,2),'Safety: read-only block inspection; no movement, placement, or breaking.'].join('\\n');
    res.json({ok:true,report,...result});
  }catch(error){
    res.status(503).json({ok:false,error:error.message,report:'PATH INSPECTION FAILED\\n'+error.message+'\\nNo block was broken.'});
  }
});

app.post('/api/automation/ores/inspect', async (req,res) => {
  const ore=String(req.body && req.body.ore || '');
  if(!INSPECTABLE_ORES.has(ore)) return res.status(400).json({ok:false,error:'نوع الخام غير مسموح'});
  try {
    const result=await runControl(async()=>{
      const inventory=await horizon.request('inventory',9000);
      const findBlock=await horizon.request('find-block minecraft:'+ore+' 32',12000);
      return {inventory,findBlock};
    });
    res.json({ok:true,ore,...result,checked_at:new Date().toISOString(),mining:false});
  } catch(error) {
    res.status(503).json({ok:false,error:error.message,mining:false});
  }
});

const ORE_OUTPUT_ITEMS={coal_ore:'coal',deepslate_coal_ore:'coal',iron_ore:'raw_iron',deepslate_iron_ore:'raw_iron',copper_ore:'raw_copper',deepslate_copper_ore:'raw_copper',gold_ore:'raw_gold',deepslate_gold_ore:'raw_gold',redstone_ore:'redstone',deepslate_redstone_ore:'redstone',lapis_ore:'lapis_lazuli',deepslate_lapis_ore:'lapis_lazuli',diamond_ore:'diamond',deepslate_diamond_ore:'diamond',emerald_ore:'emerald',deepslate_emerald_ore:'emerald',nether_quartz_ore:'quartz',nether_gold_ore:'gold_nugget',ancient_debris:'ancient_debris'};
const oreJob={running:false,cancel:false,lines:[],completed:0,total:0,started_at:null,finished_at:null};
const oreJobLog=line=>{oreJob.lines.push(new Date().toLocaleTimeString('en-GB')+'  '+line);if(oreJob.lines.length>160)oreJob.lines.shift();};

const safetyGuardian={
  enabled:false,running:false,intervening:false,dangerActive:false,connected:false,nextAttemptAt:0,simulationSupported:null,timer:null,
  phase:'disabled',detail:'الحماية متوقفة — اضغط تشغيل الحماية لبدء المراقبة',lastCheckAt:null,lastActionAt:null,
  lastError:null,lastHealth:null,lastHurt:0,lastMessage:'',lastMessageAt:0,interventionSeq:0,
  lines:[],lastThreat:null,lastAttackAt:0,lastWeapon:null,keepShieldUp:false,nextGearCheckAt:0,loadoutReady:false
};
const guardLog=message=>{
  const now=Date.now(),text=String(message||'');
  if(text===safetyGuardian.lastMessage&&now-safetyGuardian.lastMessageAt<5000)return;
  safetyGuardian.lastMessage=text;safetyGuardian.lastMessageAt=now;
  const line=new Date().toLocaleTimeString('en-GB')+'  '+text;
  safetyGuardian.lines.push(line);if(safetyGuardian.lines.length>80)safetyGuardian.lines.shift();
  if(oreJob.running)oreJobLog('[الحماية] '+text);
};
const guardDelay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const guardUnwrap=value=>{
  if(value&&typeof value==='object'&&value.result&&typeof value.result==='object')return value.result;
  if(value&&typeof value==='object'&&value.data&&typeof value.data==='object'&&!Array.isArray(value.data))return value.data;
  return value||{};
};
const guardState=async()=>guardUnwrap(await horizon.request('state',8000));
const guardInventory=async()=>guardUnwrap(await horizon.request('inventory',9000));
const guardItemId=value=>{
  if(typeof value==='string')return value.toLowerCase().replace(/^minecraft:/,'').split('[')[0];
  if(!value||typeof value!=='object')return '';
  let raw=value.item??value.id??value.name??value.item_id??value.identifier??value.type??'';
  if(raw&&typeof raw==='object')raw=raw.id??raw.name??raw.identifier??'';
  return String(raw??'').toLowerCase().replace(/^minecraft:/,'').split('[')[0];
};
const guardCount=value=>Math.max(0,Number(value&&(value.count??value.amount??value.size??value.quantity))||0);
const guardVitals=state=>{
  const p=state&&(state.player||state)||{};
  const raw=p.position||p.pos||(state&&(state.position||state.pos));
  const pos=Array.isArray(raw)?raw.slice(0,3).map(Number):
    raw&&typeof raw==='object'?[Number(raw.x),Number(raw.y),Number(raw.z)]:null;
  const velocity=p.velocity;
  const vel=Array.isArray(velocity)?velocity.slice(0,3).map(Number):null;
  const hp=Number(p.health??p.hp),food=Number(p.food??p.food_level),air=Number(p.air),hurt=Number(p.hurt_time??p.hurtTime);
  const shieldCooldown=Number(p.shield_cooldown??p.shieldCooldown??0);
  return {player:p,pos:pos&&pos.length===3&&pos.every(Number.isFinite)?pos:null,
    velocity:vel&&vel.length===3&&vel.every(Number.isFinite)?vel:null,
    hp:Number.isFinite(hp)?hp:null,food:Number.isFinite(food)?food:null,
    air:Number.isFinite(air)?air:null,hurt:Number.isFinite(hurt)?hurt:0,
    shieldCooldown:Number.isFinite(shieldCooldown)?shieldCooldown:0};
};
const guardEntityRows=raw=>{
  const value=guardUnwrap(raw);
  const rows=Array.isArray(value)?value:Array.isArray(value.entities)?value.entities:
    Array.isArray(value.mobs)?value.mobs:Array.isArray(value.nearest)?value.nearest:[];
  return rows.filter(e=>e&&typeof e==='object').map(e=>{
    const obj=e.entity||e.mob||e;
    const type=String(obj.type??obj.entity_type??obj.kind??obj.name??e.type??'')
      .toLowerCase().replace(/^minecraft:/,'').split('[')[0];
    const rawPos=obj.position??obj.pos??obj.location??e.position??e.pos;
    const pos=Array.isArray(rawPos)?rawPos.slice(0,3).map(Number):
      rawPos&&typeof rawPos==='object'?[Number(rawPos.x??rawPos[0]),Number(rawPos.y??rawPos[1]),Number(rawPos.z??rawPos[2])]:null;
    const id=obj.id??obj.entity_id??obj.entityId??e.id??e.entity_id;
    const health=Number(obj.health??e.health),hurt=Number(obj.hurt_time??obj.hurtTime??e.hurt_time);
    return {type,id:id==null?'':String(id),pos:pos&&pos.length===3&&pos.every(Number.isFinite)?pos:null,
      health:Number.isFinite(health)?health:null,hurt:Number.isFinite(hurt)?hurt:0};
  }).filter(e=>e.type);
};
const guardDistance=(a,b)=>a&&b?Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]):Infinity;
const guardEntities=async()=>guardEntityRows(await horizon.request('entities 12',9000));
const guardInventoryLists=inv=>{
  const rows=(value)=>Array.isArray(value)?value:value&&typeof value==='object'?Object.entries(value).map(([slot,item])=>({...(item||{}),slot:Number((item&&(item.slot??item.index))??slot)})):[];
  return {hot:rows(inv&&(inv.hotbar||inv.quickbar||inv.hot_bar)),main:rows(inv&&(inv.main||inv.main_inventory||inv.storage))};
};
const guardItemCount=(inv,name)=>{
  const counts=inv&&(inv.counts||inv.item_counts||inv.items_count)||{};
  const n=Number(counts['minecraft:'+name]??counts[name]);
  if(Number.isFinite(n)&&n>0)return n;
  const lists=guardInventoryLists(inv);
  let total=0;
  for(const stack of [...lists.hot,...lists.main])if(guardItemId(stack)===name)total+=guardCount(stack)||1;
  if(guardItemId(inv&&(inv.offhand||inv.off_hand))===name)total+=1;
  return total;
};
const guardSlotOf=(inv,name)=>{
  const lists=guardInventoryLists(inv);
  for(const stack of lists.hot)if(guardItemId(stack)===name&&Number.isInteger(Number(stack.slot)))return {slot:Number(stack.slot),kind:'hot'};
  for(const stack of lists.main)if(guardItemId(stack)===name&&Number.isInteger(Number(stack.slot)))return {slot:Number(stack.slot),kind:'main'};
  return null;
};
const guardEnsureHotbar=async name=>{
  let inv=await guardInventory(),lists=guardInventoryLists(inv);
  let entry=guardSlotOf(inv,name);
  if(!entry)return false;
  if(entry.kind==='hot'){await horizon.request('select '+(entry.slot+1),7000);return true;}
  const empty=lists.hot.find(stack=>!guardItemId(stack));
  const selected=Number(inv.selected||1),destination=empty?Number(empty.slot):Math.max(0,Math.min(8,(selected>=1&&selected<=9?selected:1)-1));
  const occupied=lists.hot.some(stack=>Number(stack.slot)===destination&&guardItemId(stack));
  let opened=false,picked=false;
  try{
    await horizon.request('open-inventory',7000);opened=true;
    await horizon.request('click-slot '+entry.slot,7000);picked=true;
    await horizon.request('click-slot '+destination,7000);
    if(occupied)await horizon.request('click-slot '+entry.slot,7000);
    await horizon.request('key e tap',5000);opened=false;
  }catch(error){
    if(opened){
      if(picked){try{await horizon.request('click-slot '+entry.slot,5000);}catch(_){}}
      try{await horizon.request('key e tap',4000);}catch(_){}
    }
    guardLog('تعذر تجهيز '+name+' في الشريط السريع: '+error.message);
    return false;
  }
  inv=await guardInventory();entry=guardSlotOf(inv,name);
  if(!entry||entry.kind!=='hot')return false;
  await horizon.request('select '+(entry.slot+1),7000);
  return true;
};
const guardEnsureShield=async()=>{
  let inv=await guardInventory(),off=guardItemId(inv&&(inv.offhand||inv.off_hand));
  if(off==='shield')return true;
  const entry=guardSlotOf(inv,'shield');
  if(!entry)return false;
  let opened=false,picked=false,swapped=false;
  try{
    await horizon.request('open-inventory',7000);opened=true;
    await horizon.request('click-slot '+entry.slot,7000);picked=true;
    await horizon.request('click-slot 504',7000);swapped=true;
    if(off)await horizon.request('click-slot '+entry.slot,7000);
    await horizon.request('key e tap',5000);opened=false;
  }catch(error){
    if(opened){
      if(picked&&!swapped){try{await horizon.request('click-slot '+entry.slot,5000);}catch(_){}}
      try{await horizon.request('key e tap',4000);}catch(_){}
    }
    guardLog('تعذر تجهيز الشيلد في اليد الثانية: '+error.message);
    return false;
  }
  inv=await guardInventory();
  const equipped=guardItemId(inv&&(inv.offhand||inv.off_hand))==='shield';
  if(!equipped)guardLog('لم يؤكد Starling وجود الشيلد في خانة اليد الثانية.');
  return equipped;
};
const guardBestSword=async()=>{
  const inv=await guardInventory();
  for(const name of ['netherite_sword','diamond_sword','iron_sword','stone_sword','golden_sword','wooden_sword']){
    if(guardItemCount(inv,name)>0&&await guardEnsureHotbar(name))return name;
  }
  return '';
};
const guardPrepareLoadout=async()=>{
  if(safetyGuardian.dangerActive||safetyGuardian.intervening||Date.now()<safetyGuardian.nextGearCheckAt)return;
  safetyGuardian.nextGearCheckAt=Date.now()+12000;
  let state,rows;
  try{[state,rows]=await Promise.all([guardState(),guardEntities()]);}catch(_){return;}
  if(!state||state.screen!=='playing')return;
  const p=guardVitals(state).pos;
  const hostile=['creeper','zombie','husk','drowned','skeleton','stray','bogged','spider','cave_spider','silverfish','endermite','phantom','pillager','vindicator','evoker','vex','witch','blaze','guardian','elder_guardian','magma_cube','slime','ravager','hoglin','zoglin','piglin_brute','zombified_piglin','wither_skeleton','wither','warden','enderman','ender_dragon','ghast','breeze'];
  if(rows.some(e=>hostile.some(name=>e.type.includes(name))&&guardDistance(p,e.pos)<=12)){
    safetyGuardian.nextGearCheckAt=Date.now()+1800;return;
  }
  try{
    const shield=await guardEnsureShield();
    if(oreJob.running){
      safetyGuardian.loadoutReady=Boolean(shield);
      guardLog(shield
        ?'التعدين نشط: الشيلد جاهز، وتم منع تجهيز السيف حتى لا تتغير البيكاكس.'
        :'التعدين نشط: لم يتم تغيير الأداة المختارة؛ لا يوجد شيلد مجهز.');
      return;
    }
    const sword=await guardBestSword();
    if(sword&&sword!==safetyGuardian.lastWeapon){
      safetyGuardian.lastWeapon=sword;safetyGuardian.lastAttackAt=Date.now();
    }
    safetyGuardian.loadoutReady=Boolean(shield&&sword);
    guardLog(shield&&sword?'تم تجهيز السيف '+sword+' والشيلد مسبقًا قبل ظهور الخطر.':
      'فحص التجهيز: '+(shield?'الشيلد جاهز':'لا يوجد شيلد')+'، '+(sword?'السيف '+sword:'لا يوجد سيف')+'.');
  }catch(error){guardLog('تعذر تجهيز العدة أثناء الهدوء: '+error.message);}
};
const guardBestBlock=async()=>{
  const inv=await guardInventory();
  for(const name of ['cobblestone','dirt','netherrack','cobbled_deepslate','stone','andesite','granite','tuff']){
    if(guardItemCount(inv,name)>0&&await guardEnsureHotbar(name))return name;
  }
  return '';
};
const guardBestFood=async(health,food)=>{
  const inv=await guardInventory();
  if(food!=null&&food>=20){for(const name of ['enchanted_golden_apple','golden_apple'])if(guardItemCount(inv,name)>0&&await guardEnsureHotbar(name))return name;return '';}
  const order=health!=null&&health<=8
    ?['enchanted_golden_apple','golden_apple','cooked_beef','golden_carrot','cooked_porkchop','cooked_mutton','cooked_chicken','cooked_salmon','bread','baked_potato','pumpkin_pie','apple','carrot','potato','melon_slice','dried_kelp','rotten_flesh']
    :['cooked_beef','golden_carrot','cooked_porkchop','cooked_mutton','cooked_chicken','cooked_salmon','bread','baked_potato','pumpkin_pie','apple','carrot','potato','melon_slice','dried_kelp','rotten_flesh'];
  for(const name of order)if(guardItemCount(inv,name)>0&&await guardEnsureHotbar(name))return name;
  return '';
};
const guardBlockAt=async(pos)=>{
  const value=await horizon.request('block '+pos.join(' '),7000);
  let id=value&&(value.block||value.state);
  if(id&&typeof id==='object')id=id.id||id.name||'';
  return {id:String(id||'').toLowerCase().split('[')[0],loaded:value&&value.loaded===true};
};
const guardReadHazards=async(pos)=>{
  const x=Math.floor(pos[0]),y=Math.floor(pos[1]),z=Math.floor(pos[2]);
  const value=await horizon.request('blocks '+(x-1)+' '+(y-1)+' '+(z-1)+' '+(x+1)+' '+(y+2)+' '+(z+1),8000);
  const rows=Array.isArray(value&&value.blocks)?value.blocks:[];
  return rows.map(row=>Array.isArray(row)&&row.length>=4?({pos:[Number(row[0]),Number(row[1]),Number(row[2])],id:String(row[3]||'').toLowerCase().split('[')[0]}):null)
    .filter(row=>row&&row.pos.every(Number.isFinite)&&row.id);
};
const guardShieldUse=state=>{
  const using=state&&state.using;
  return using&&Number(using.slot)===40?Math.max(0,Number(using.ticks)||0):0;
};
const guardLowerShieldForStrike=async()=>{
  try{await horizon.request('mouse right up',2500);}catch(_){return false;}
  safetyGuardian.keepShieldUp=false;
  for(let i=0;i<8;i++){
    if(!safetyGuardian.enabled)return false;
    await guardDelay(35);
    let state;try{state=await guardState();}catch(_){continue;}
    if(!state.using||Number(state.using.slot)!==40)return true;
  }
  guardLog('تعذر تحرير الشيلد قبل الضربة؛ تم إلغاء الضربة لتجنب تعارض الأزرار.');
  return false;
};
const guardReleaseShield=async()=>{
  try{await horizon.request('mouse right up',3000);}catch(_){}
  safetyGuardian.keepShieldUp=false;
};
const guardRaiseShield=async()=>{
  if(!safetyGuardian.enabled)return false;
  let state;
  try{state=await guardState();}catch(_){return false;}
  let vitals=guardVitals(state),ticks=guardShieldUse(state);
  if(vitals.shieldCooldown<=0&&state.using&&Number(state.using.slot)===40&&ticks>=5){safetyGuardian.keepShieldUp=true;return true;}
  if(vitals.shieldCooldown>0){
    try{await horizon.request('mouse right up',2500);}catch(_){}
    await guardDelay(Math.min(850,vitals.shieldCooldown*50+70));
  }
  try{
    state=await guardState();vitals=guardVitals(state);ticks=guardShieldUse(state);
    if(vitals.shieldCooldown<=0&&state.using&&Number(state.using.slot)===40&&ticks>=5){safetyGuardian.keepShieldUp=true;return true;}
    if(!state.using||Number(state.using.slot)!==40){
      await horizon.request('mouse right up',2500);
      await horizon.request('mouse right down',2500);
    }
  }catch(_){return false;}
  const deadline=Date.now()+900;
  let cooldownRetried=false;
  while(Date.now()<deadline){
    await guardDelay(45);
    try{state=await guardState();}catch(_){continue;}
    vitals=guardVitals(state);ticks=guardShieldUse(state);
    if(vitals.shieldCooldown<=0&&state.using&&Number(state.using.slot)===40&&ticks>=5){safetyGuardian.keepShieldUp=true;return true;}
    if(vitals.shieldCooldown>0&&!cooldownRetried){
      cooldownRetried=true;
      try{await horizon.request('mouse right up',2500);}catch(_){}
      await guardDelay(Math.min(650,vitals.shieldCooldown*50+60));
      try{await horizon.request('mouse right down',2500);}catch(_){}
    }
  }
  guardLog('الشيلد لم يصل لحالة الصد الفعلية: تحقق من اليد الثانية أو مهلة تعطيل الشيلد.');
  return false;
};
const guardStopCurrent=async(state)=>{
  if(state&&state.busy){
    try{await horizon.request('stop',5000);guardLog('أوقف الحارس حركة '+state.busy+' مؤقتًا لحماية اللاعب.');return true;}catch(error){guardLog('تعذر إيقاف الأمر الجاري: '+error.message);return false;}
  }
  return true;
};
const guardLookAt=async(entity)=>{
  if(!entity||!entity.id)return false;
  try{await horizon.request('look-at entity '+entity.id+' --over 0.18',6500);return true;}catch(_){return false;}
};
const guardPlaceBlock=async(pos,item)=>{
  const before=await guardBlockAt(pos);
  if(!before.loaded||!(before.id==='minecraft:air'||before.id==='air'))return false;
  try{await horizon.request('place '+pos.join(' ')+' --item minecraft:'+item,8500);await guardDelay(180);}
  catch(_){return false;}
  const after=await guardBlockAt(pos);
  return after.loaded&&(after.id==='minecraft:'+item||after.id===item);
};
const guardTrySealLava=async(pos,item)=>{
  const before=await guardBlockAt(pos);
  if(!before.loaded||!before.id.includes('lava'))return false;
  try{await horizon.request('place '+pos.join(' ')+' --item minecraft:'+item,8500);await guardDelay(220);}catch(_){return false;}
  const after=await guardBlockAt(pos);
  return after.loaded&&(after.id==='minecraft:'+item||after.id===item);
};
const guardBuildShelter=async(state,threat)=>{
  const vitals=guardVitals(state),p=vitals.pos;
  if(!p)return false;
  const block=await guardBestBlock();if(!block)return false;
  let dx=0,dz=1;
  if(threat&&threat.pos){
    const vx=threat.pos[0]-p[0],vz=threat.pos[2]-p[2];
    if(Math.abs(vx)>=Math.abs(vz))dx=vx>=0?1:-1;else dz=vz>=0?1:-1;
  }else{
    const yaw=Number(vitals.player.yaw??state.yaw??0),rad=yaw*Math.PI/180;
    dx=Math.round(-Math.sin(rad));dz=Math.round(Math.cos(rad));
    if(Math.abs(dx)+Math.abs(dz)!==1){dx=0;dz=1;}
  }
  const sx=-dz,sz=dx,x=Math.floor(p[0]),y=Math.floor(p[1]),z=Math.floor(p[2]);
  let built=0;
  for(const [wx,wz] of [[x+dx,z+dz],[x+sx,z+sz],[x-sx,z-sz]]){
    const low=[wx,y,wz],high=[wx,y+1,wz],floor=[wx,y-1,wz];
    let a,b,f;try{[a,b,f]=await Promise.all([guardBlockAt(low),guardBlockAt(high),guardBlockAt(floor)]);}catch(_){continue;}
    const solidFloor=f.loaded&&f.id&&!/air|lava|water|fire|magma|cactus|powder_snow|void/i.test(f.id);
    const space=a.loaded&&b.loaded&&(a.id==='minecraft:air'||a.id==='air')&&(b.id==='minecraft:air'||b.id==='air');
    if(!solidFloor||!space)continue;
    if(await guardPlaceBlock(low,block)){built++;if(await guardPlaceBlock(high,block))built++;}
  }
  if(built)guardLog('بنى الحارس ساترًا دفاعيًا من '+built+' بلوكات مع ترك الخلف مفتوحًا للهروب.');
  return built>0;
};
const guardFindEscape=async(state,hazards,threat)=>{
  const vitals=guardVitals(state),p=vitals.pos;if(!p)return false;
  const baseY=Math.floor(p[1]),x=Math.floor(p[0]),z=Math.floor(p[2]);
  const candidates=[];
  for(const dy of [0,1]){
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1],[2,0],[-2,0],[0,2],[0,-2]]){
      const feet=[x+dx,baseY+dy,z+dz],head=[feet[0],feet[1]+1,feet[2]],floor=[feet[0],feet[1]-1,feet[2]];
      try{
        const [a,b,f]=await Promise.all([guardBlockAt(feet),guardBlockAt(head),guardBlockAt(floor)]);
        const pass=id=>id==='minecraft:air'||id==='air'||id==='minecraft:cave_air'||id==='minecraft:void_air';
        const ground=f.id&&!/air|lava|water|fire|magma|cactus|powder_snow|void|sand|gravel|pointed_dripstone/i.test(f.id);
        if(!a.loaded||!b.loaded||!f.loaded||!pass(a.id)||!pass(b.id)||!ground)continue;
        const at=[feet[0]+0.5,feet[1],feet[2]+0.5];
        const minHazard=hazards&&hazards.length?Math.min(...hazards.map(h=>guardDistance(at,[h.pos[0]+0.5,h.pos[1]+0.5,h.pos[2]+0.5]))):8;
        const threatDistance=threat&&threat.pos?guardDistance(at,threat.pos):0;
        const travel=guardDistance(p,at);
        candidates.push({feet,score:minHazard*3+threatDistance*2-travel*0.25-dy*0.2});
      }catch(_){}
    }
  }
  candidates.sort((a,b)=>b.score-a.score);
  for(const candidate of candidates.slice(0,6)){
    try{
      await horizon.request('goto '+(candidate.feet[0]+0.5)+' '+candidate.feet[1]+' '+(candidate.feet[2]+0.5)+' --near 0.35 --sprint --timeout 8',10500);
      const after=guardVitals(await guardState()).pos;
      if(after&&guardDistance(after,[candidate.feet[0]+0.5,candidate.feet[1],candidate.feet[2]+0.5])<1.2)return true;
    }catch(_){}
  }
  return false;
};
const guardEscapeLava=async(state,hazards)=>{
  const vitals=guardVitals(state),p=vitals.pos;if(!p)return false;
  const x=Math.floor(p[0]),y=Math.floor(p[1]),z=Math.floor(p[2]);
  const direct=hazards.some(h=>h.id.includes('lava')&&h.pos[0]===x&&h.pos[2]===z&&h.pos[1]>=y-1&&h.pos[1]<=y+1);
  if(!direct){
    const near=hazards.filter(h=>h.id.includes('lava')&&guardDistance(p,[h.pos[0]+0.5,h.pos[1]+0.5,h.pos[2]+0.5])<=2.5)
      .sort((a,b)=>guardDistance(p,a.pos)-guardDistance(p,b.pos));
    if(near.length){
      const block=await guardBestBlock();
      if(block){
        for(const lava of near){
          if(lava.pos[0]===x&&lava.pos[2]===z)continue;
          if(await guardTrySealLava(lava.pos,block)){
            guardLog('سد الحارس مجرى لافا قريبًا ببلوك '+block+' بعد التأكد من تغيّر البلوك.');
            break;
          }
        }
      }
    }
  }
  guardLog('خطر لافا قريب من اللاعب؛ البحث عن خانة قدم ورأس جافتين فوق أرض صلبة.');
  if(await guardFindEscape(state,hazards)){guardLog('انتقل اللاعب إلى أرض آمنة بعيدًا عن اللافا.');return true;}
  const nearest=hazards.slice().sort((a,b)=>guardDistance(p,a.pos)-guardDistance(p,b.pos))[0];
  if(nearest){
    const vx=p[0]-(nearest.pos[0]+0.5),vz=p[2]-(nearest.pos[2]+0.5);
    const yaw=Math.atan2(-vx,vz)*180/Math.PI;
    try{
      const current=Number(vitals.player.yaw??state.yaw??0),delta=((yaw-current+540)%360)-180;
      await horizon.request('turn '+delta.toFixed(1)+' 0 --over 0.18',5000);
      await horizon.request('move forward 0.75 --sprint --jump',5500);
      const after=await guardState(),p2=guardVitals(after).pos;
      if(p2&&guardDistance(p2,p)>0.35){guardLog('نفّذ الحارس حركة هروب من اللافا بعد فشل المسار المخطط.');return true;}
    }catch(_){}
  }
  guardLog('لم يجد الحارس موطئ قدم آمنًا حول اللافا؛ أوقف التعدين ولم ينفذ عبورًا أعمى.');
  return false;
};
const guardHandleDrowning=async(state)=>{
  const vitals=guardVitals(state);
  if(vitals.air==null||vitals.air>100)return true;
  guardLog('الأكسجين منخفض؛ محاولة الصعود إلى سطح الماء.');
  try{
    const yaw=Number(vitals.player.yaw??state.yaw??0);
    const pitch=Number(vitals.player.pitch??state.pitch??0);
    await horizon.request('look '+yaw+' -55',5000);
    await horizon.request('move forward 1.1 --sprint --jump',6500);
    await guardDelay(300);
    const after=guardVitals(await guardState());
    if(after.air!=null&&after.air>vitals.air+10){guardLog('تحسن الأكسجين بعد الصعود؛ تم الخروج من الماء.');return true;}
    await horizon.request('look '+yaw+' '+pitch,4000);
  }catch(_){}
  return false;
};
const guardRawKey=async(key,action)=>{
  await horizon.request('key '+key+' '+action,2500);
};
const guardSprintBurst=async(milliseconds,jump)=>{
  let sprint=false,forward=false,space=false;
  try{
    await guardRawKey('ctrl','down');sprint=true;
    await guardRawKey('w','down');forward=true;
    if(jump){await guardRawKey('space','down');space=true;}
    await guardDelay(milliseconds);
  }finally{
    if(space)try{await guardRawKey('space','up');}catch(_){}
    if(forward)try{await guardRawKey('w','up');}catch(_){}
    if(sprint)try{await guardRawKey('ctrl','up');}catch(_){}
  }
};
const guardFaceYaw=async(yaw,pitch)=>{
  if(!Number.isFinite(yaw))return false;
  try{await horizon.request('look '+yaw.toFixed(2)+' '+Math.max(-20,Math.min(20,Number(pitch)||0)).toFixed(2),2500);return true;}
  catch(_){return false;}
};
const guardClosestCreeper=(rows,p)=>rows.filter(e=>e.type.includes('creeper'))
  .sort((a,b)=>guardDistance(p,a.pos)-guardDistance(p,b.pos))[0]||null;
const guardBuildCreeperBarrier=async(state,creeper,hotbarOnly)=>{
  const p=guardVitals(state).pos;if(!p||!creeper||!creeper.pos)return false;
  const vx=creeper.pos[0]-p[0],vz=creeper.pos[2]-p[2];
  let dx=0,dz=0;
  if(Math.abs(vx)>=Math.abs(vz))dx=vx>=0?1:-1;else dz=vz>=0?1:-1;
  const inv=await guardInventory();
  let block='';
  const choices=['cobblestone','dirt','netherrack','cobbled_deepslate','stone','andesite','granite','tuff'];
  for(const name of choices){
    const entry=guardSlotOf(inv,name);
    if(entry&&(!hotbarOnly||entry.kind==='hot')){block=name;if(entry.kind==='hot')await horizon.request('select '+(entry.slot+1),2500);else if(!hotbarOnly&&await guardEnsureHotbar(name))block=name;else block='';break;}
  }
  if(!block)return false;
  const x=Math.floor(p[0]),y=Math.floor(p[1]),z=Math.floor(p[2]);
  const low=[x+dx,y,z+dz],high=[x+dx,y+1,z+dz],floor=[x+dx,y-1,z+dz];
  try{
    const [a,b,f]=await Promise.all([guardBlockAt(low),guardBlockAt(high),guardBlockAt(floor)]);
    const air=id=>id==='air'||id==='minecraft:air';
    const hazardous=id=>/lava|water|fire|magma|cactus|powder_snow|void|sand|gravel|tnt/i.test(id);
    if(!a.loaded||!b.loaded||!f.loaded||hazardous(f.id)||!f.id||air(f.id))return false;
    if(!air(a.id)&&!hazardous(a.id)&&!air(b.id)&&!hazardous(b.id))return true;
    if(air(a.id)&&!await guardPlaceBlock(low,block))return false;
    const top=await guardBlockAt(low);
    if(!top.loaded||top.id!=='minecraft:'+block&&top.id!==block)return false;
    if(air(b.id)&&!await guardPlaceBlock(high,block))return false;
    const verified=await guardBlockAt(high);
    return verified.loaded&&(verified.id==='minecraft:'+block||verified.id===block);
  }catch(_){return false;}
};
const guardHandleCreeper=async(creeper,state)=>{
  const p=guardVitals(state).pos;
  if(!creeper||!creeper.pos||!p||!safetyGuardian.enabled)return false;
  const shieldReady=await guardEnsureShield();
  if(shieldReady){
    guardLog('كريبر أمام اللاعب: توجيه الوجه نحوه ورفع الشيلد حتى ينفجر أو يختفي.');
    await guardLookAt(creeper);
    if(!await guardRaiseShield())return false;
    safetyGuardian.keepShieldUp=true;
    let lastHp=guardVitals(await guardState()).hp;
    const deadline=Date.now()+5200;
    let gone=false,explosionObserved=false;
    while(Date.now()<deadline&&safetyGuardian.enabled&&!oreJob.cancel){
      await guardDelay(100);
      let currentState,rows;
      try{[currentState,rows]=await Promise.all([guardState(),guardEntities()]);}catch(_){continue;}
      const currentPos=guardVitals(currentState).pos,current=guardClosestCreeper(rows,currentPos),hp=guardVitals(currentState).hp;
      if(lastHp!=null&&hp!=null&&hp<lastHp-0.1)explosionObserved=true;
      if(hp!=null)lastHp=hp;
      if(!current){
        gone=true;await guardDelay(350);
        const verifyRows=await guardEntities().catch(()=>[]);
        const verifyPos=guardVitals(await guardState()).pos;
        if(!guardClosestCreeper(verifyRows,verifyPos))break;
        gone=false;
      }else{
        if(guardDistance(currentPos,current.pos)>12&&Date.now()>deadline-800){gone=true;break;}
        await guardLookAt(current);
        if(!await guardRaiseShield())break;
      }
    }
    if(!safetyGuardian.enabled){await guardReleaseShield();return false;}
    if(gone){
      await guardReleaseShield();
      const after=guardVitals(await guardState());
      guardLog(explosionObserved?'صدّ الشيلد الانفجار؛ اختفى الكريبر. الصحة '+(after.hp??'؟')+'.':'اختفى الكريبر بعد استمرار الصد.');
      return true;
    }
    safetyGuardian.keepShieldUp=true;
    try{const latest=guardClosestCreeper(await guardEntities(),guardVitals(await guardState()).pos);if(latest)await guardLookAt(latest);}catch(_){}
    await guardRaiseShield();
    guardLog('الكريبر ما زال قريبًا؛ الشيلد يظل مرفوعًا واللاعب ثابت.');
    return false;
  }
  guardLog('لا يوجد شيلد متاح؛ استخدام الهروب الاحتياطي.');
  let current=creeper,currentState=state,escaped=false;
  for(let attempt=0;attempt<4&&safetyGuardian.enabled;attempt++){
    const pos=guardVitals(currentState).pos;
    if(!pos||!current||!current.pos)break;
    const distance=guardDistance(pos,current.pos);if(distance>10.5){escaped=true;break;}
    const awayX=pos[0]-current.pos[0],awayZ=pos[2]-current.pos[2],yaw=Math.atan2(-awayX,awayZ)*180/Math.PI,rad=yaw*Math.PI/180;
    const next=[Math.floor(pos[0]-Math.sin(rad)*0.85),Math.floor(pos[1]),Math.floor(pos[2]+Math.cos(rad)*0.85)];
    try{
      const [feet,head,floor]=await Promise.all([guardBlockAt(next),guardBlockAt([next[0],next[1]+1,next[2]]),guardBlockAt([next[0],next[1]-1,next[2]])]);
      const air=id=>id==='air'||id==='minecraft:air'||id==='minecraft:cave_air'||id==='minecraft:void_air';
      if(!feet.loaded||!head.loaded||!floor.loaded||!air(feet.id)||!air(head.id)||!floor.id||air(floor.id)||/lava|water|fire|magma|void|sand|gravel/i.test(floor.id))break;
      await guardFaceYaw(yaw,0);await guardSprintBurst(distance<=5?850:650,true);
      const [nextState,rows]=await Promise.all([guardState(),guardEntities()]);
      currentState=nextState;current=guardClosestCreeper(rows,guardVitals(nextState).pos);
      if(!current||guardDistance(guardVitals(nextState).pos,current.pos)>10.5){escaped=true;break;}
    }catch(_){break;}
  }
  if(!safetyGuardian.enabled)return false;
  if(escaped){guardLog('ابتعد اللاعب عن الكريبر لعدم توفر شيلد.');return true;}
  guardLog('لم يتوفر شيلد ولم ينجح الهروب؛ لا يمكن ضمان الحماية من الانفجار.');
  return false;
};

const guardAirBlock=id=>['air','minecraft:air','minecraft:cave_air','minecraft:void_air'].includes(String(id||'').toLowerCase());
const guardUnsafeFooting=id=>/lava|water|fire|campfire|magma|cactus|powder_snow|void|portal|berry_bush|pointed_dripstone|tnt|sand|gravel|suspicious_sand|suspicious_gravel/i.test(String(id||''));
const guardCombatPositions=async(mob,state)=>{
  const current=guardVitals(state).pos;
  if(!current||!mob||!mob.pos)return [];
  const ys=[...new Set([Math.floor(current[1]),Math.floor(mob.pos[1])])];
  const offsets=[[1.65,0],[-1.65,0],[0,1.65],[0,-1.65],[1.35,1.35],[1.35,-1.35],[-1.35,1.35],[-1.35,-1.35]];
  const out=[];
  for(const y of ys){
    for(const [dx,dz] of offsets){
      const target=[mob.pos[0]+dx,y,mob.pos[2]+dz];
      const feet=[Math.floor(target[0]),y,Math.floor(target[2])];
      const head=[feet[0],y+1,feet[2]],floor=[feet[0],y-1,feet[2]];
      try{
        const [a,b,f,roof]=await Promise.all([
          guardBlockAt(feet),guardBlockAt(head),guardBlockAt(floor),guardBlockAt([feet[0],y+2,feet[2]])
        ]);
        if(!a.loaded||!b.loaded||!f.loaded||!roof.loaded)continue;
        if(!guardAirBlock(a.id)||!guardAirBlock(b.id)||guardUnsafeFooting(f.id)||guardAirBlock(f.id))continue;
        if(guardUnsafeFooting(roof.id))continue;
        const distance=guardDistance(target,mob.pos);
        if(distance<1.1||distance>2.5)continue;
        const hazardPenalty=await hazardsNearCombatPosition(feet);
        if(hazardPenalty>=100)continue;
        out.push({target,feet,distance,travel:guardDistance(current,target),hazardPenalty});
      }catch(_){}
    }
  }
  return out.sort((a,b)=>(a.travel+a.hazardPenalty)-(b.travel+b.hazardPenalty));
};
const hazardsNearCombatPosition=async feet=>{
  const offsets=[[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0],[0,-1,0]];
  const blocks=await Promise.all(offsets.map(([dx,dy,dz])=>guardBlockAt([feet[0]+dx,feet[1]+dy,feet[2]+dz]).catch(()=>({loaded:false,id:''}))));
  return blocks.some(block=>!block.loaded||/lava|water|fire|campfire|magma|powder_snow|cactus|void|portal|pointed_dripstone|sand|gravel/.test(block.id))?100:0;
};
const guardApproachMob=async(mob,shield,force=false)=>{
  if(!safetyGuardian.enabled)return false;
  let state=await guardState(),v=guardVitals(state);
  if(!v.pos||!mob||!mob.pos)return false;
  let rows=await guardEntities(),target=rows.find(e=>e.id===mob.id)||mob;
  let distance=guardDistance(v.pos,target.pos);
  if(distance<=2.75&&!force)return true;
  if(force&&distance<=3.1){
    await guardLookAt(target);
    if(shield&&!await guardRaiseShield())return false;
    const yaw=Number(v.player.yaw??state.yaw??0),rad=yaw*Math.PI/180;
    const right=[Math.cos(rad),Math.sin(rad)];
    for(const [side,sign] of [['d',1],['a',-1]]){
      const next=[Math.floor(v.pos[0]+right[0]*sign*0.8),Math.floor(v.pos[1]),Math.floor(v.pos[2]+right[1]*sign*0.8)];
      try{
        const [feet,head,floor]=await Promise.all([
          guardBlockAt(next),guardBlockAt([next[0],next[1]+1,next[2]]),guardBlockAt([next[0],next[1]-1,next[2]])
        ]);
        const air=id=>id==='air'||id==='minecraft:air'||id==='minecraft:cave_air'||id==='minecraft:void_air';
        if(!feet.loaded||!head.loaded||!floor.loaded||!air(feet.id)||!air(head.id)||!floor.id||air(floor.id)||
           /lava|water|fire|magma|cactus|powder_snow|void|sand|gravel|tnt|portal/i.test(floor.id))continue;
        await guardRawKey(side,'down');await guardDelay(140);await guardRawKey(side,'up');
        const nextPos=guardVitals(await guardState()).pos;
        if(nextPos&&guardDistance(nextPos,target.pos)<=3.1)return true;
      }catch(_){try{await guardRawKey(side,'up');}catch(__){}}
      if(shield)await guardRaiseShield();
    }
    return false;
  }
  for(let attempt=0;attempt<12;attempt++){
    state=await guardState();v=guardVitals(state);
    rows=await guardEntities();target=rows.find(e=>e.id===mob.id);
    if(!target)return true;
    distance=guardDistance(v.pos,target.pos);
    if(distance<=2.75){
      await guardLookAt(target);
      if(shield)await guardRaiseShield();
      return true;
    }
    const dx=target.pos[0]-v.pos[0],dz=target.pos[2]-v.pos[2],length=Math.hypot(dx,dz);
    if(length<0.01)return distance<=3.0;
    const ux=dx/length,uz=dz/length,yaw=Math.atan2(-ux,uz)*180/Math.PI;
    await guardFaceYaw(yaw,0);
    const next=[Math.floor(v.pos[0]+ux*0.78),Math.floor(v.pos[1]),Math.floor(v.pos[2]+uz*0.78)];
    const [feet,head,floor]=await Promise.all([
      guardBlockAt(next),guardBlockAt([next[0],next[1]+1,next[2]]),guardBlockAt([next[0],next[1]-1,next[2]])
    ]);
    const air=id=>id==='air'||id==='minecraft:air'||id==='minecraft:cave_air'||id==='minecraft:void_air';
    const unsafe=id=>/lava|water|fire|magma|cactus|powder_snow|void|sand|gravel|tnt|portal/i.test(id);
    if(!feet.loaded||!head.loaded||!floor.loaded||!air(feet.id)||!air(head.id)||!floor.id||air(floor.id)||unsafe(floor.id)){
      guardLog('المسار المباشر إلى '+mob.type+' محجوب أو أرضه غير آمنة؛ لن يندفع الحارس داخل البلوك.');
      return false;
    }
    if(shield&&!await guardRaiseShield())return false;
    const before=distance;
    try{await guardSprintBurst(145,false);}catch(error){guardLog('تعذر الاقتراب بخطوة قصيرة: '+error.message);return false;}
    state=await guardState();v=guardVitals(state);
    rows=await guardEntities();target=rows.find(e=>e.id===mob.id);
    if(!target)return true;
    distance=guardDistance(v.pos,target.pos);
    if(distance<=2.75){await guardLookAt(target);if(shield)await guardRaiseShield();return true;}
    if(distance>=before-0.08){
      if(shield)await guardRaiseShield();
      guardLog('لم تتحسن المسافة بعد خطوة قصيرة؛ سيتراجع الحارس بدل تكرار الاندفاع.');
      return false;
    }
    if(shield)await guardRaiseShield();
    await guardDelay(50);
  }
  return false;
};
const guardPushSkeleton=async(mob,shield)=>{
  for(let step=0;step<7&&safetyGuardian.enabled;step++){
    let state=await guardState(),v=guardVitals(state);
    let target=(await guardEntities()).find(e=>e.id===mob.id);
    if(!target){await guardReleaseShield();return true;}
    let distance=guardDistance(v.pos,target.pos);
    if(distance<=2.75){await guardLookAt(target);if(shield)await guardRaiseShield();return true;}
    const projectiles=await guardReadProjectiles(),incoming=guardIncomingArrow(projectiles,v.pos);
    if(incoming){
      const defended=await guardDefendIncomingArrow(state,incoming.projectile,[]);
      if(!defended)return false;
      if(shield&&!await guardRaiseShield())return false;
      continue;
    }
    const dx=target.pos[0]-v.pos[0],dz=target.pos[2]-v.pos[2],length=Math.hypot(dx,dz);
    if(length<0.01)return false;
    const ux=dx/length,uz=dz/length,yaw=Math.atan2(-ux,uz)*180/Math.PI;
    const next=[Math.floor(v.pos[0]+ux*0.82),Math.floor(v.pos[1]),Math.floor(v.pos[2]+uz*0.82)];
    let valid=false;
    try{
      const [feet,head,floor]=await Promise.all([
        guardBlockAt(next),guardBlockAt([next[0],next[1]+1,next[2]]),guardBlockAt([next[0],next[1]-1,next[2]])
      ]);
      const air=id=>id==='air'||id==='minecraft:air'||id==='minecraft:cave_air'||id==='minecraft:void_air';
      const bad=id=>/lava|water|fire|magma|cactus|powder_snow|void|sand|gravel|tnt|portal|pointed_dripstone/i.test(id);
      valid=feet.loaded&&head.loaded&&floor.loaded&&air(feet.id)&&air(head.id)&&floor.id&&!air(floor.id)&&!bad(floor.id);
    }catch(_){}
    if(!valid){guardLog('قفزة الاقتراب غير آمنة؛ إبقاء الشيلد وعدم الاندفاع.');if(shield)await guardRaiseShield();return false;}
    await guardFaceYaw(yaw,0);
    if(shield)await guardReleaseShield();
    const before=distance;
    try{await guardSprintBurst(190,true);}
    catch(error){guardLog('تعذر تنفيذ قفزة الاقتراب: '+error.message);if(shield)await guardRaiseShield();return false;}
    if(shield&&!await guardRaiseShield())return false;
    await guardDelay(110);
    state=await guardState();v=guardVitals(state);
    target=(await guardEntities()).find(e=>e.id===mob.id);
    if(!target){await guardReleaseShield();return true;}
    distance=guardDistance(v.pos,target.pos);
    if(distance<=2.75){await guardLookAt(target);if(shield)await guardRaiseShield();return true;}
    if(distance>=before-0.08){guardLog('القفزة لم تقرّب اللاعب؛ يوقف الحارس الاندفاع ويعيد تقييم السهم.');return false;}
  }
  return false;
};
const guardAttackVerified=async(mob,shield)=>{
  if(!safetyGuardian.enabled)return {hit:false,error:'الحماية متوقفة'};
  let state=await guardState(),v=guardVitals(state);
  let rows=await guardEntities(),target=rows.find(e=>e.id===mob.id);
  if(!target)return {hit:false,dead:true,entity:null};
  if(guardDistance(v.pos,target.pos)>3.0)return {hit:false,error:'العدو خارج مدى الضربة',entity:target};
  if(safetyGuardian.lastWeapon&&state.held){
    const held=guardItemId(state.held);
    if(held&&held!==safetyGuardian.lastWeapon){safetyGuardian.lastWeapon=held;safetyGuardian.lastAttackAt=Date.now();}
  }
  let remaining=650-(Date.now()-safetyGuardian.lastAttackAt),nextThreatProbe=0;
  while(remaining>0){
    if(!safetyGuardian.enabled)return {hit:false,error:'الحماية متوقفة',entity:target};
    if(shield&&!await guardRaiseShield())return {hit:false,error:'تعذر إبقاء الشيلد مرفوعًا أثناء شحن السيف',entity:target};
    const wait=Math.min(150,remaining);await guardDelay(wait);remaining-=wait;
    if(Date.now()>=nextThreatProbe){
      nextThreatProbe=Date.now()+220;
      const [nearby,currentState]=await Promise.all([guardEntities(),guardState()]);
      const p=guardVitals(currentState).pos,urgent=guardClosestCreeper(nearby,p);
      if(urgent&&guardDistance(p,urgent.pos)<=9)return {hit:false,interrupt:'creeper',creeper:urgent,entity:target};
    }
  }
  await guardLookAt(target);
  if(shield&&!await guardRaiseShield())return {hit:false,error:'الشيلد لم يدخل حالة الصد قبل الضربة',entity:target};
  let aim;
  try{aim=guardUnwrap(await horizon.request('looking-at',2500));}
  catch(error){return {hit:false,error:'تعذر التحقق من التصويب: '+error.message,entity:target};}
  const aimed=aim&&aim.kind==='entity'&&aim.entity&&String(aim.entity.id)===String(target.id);
  if(!aimed)return {hit:false,error:'Starling لا يؤكد التصويب على '+target.type,entity:target};
  const before=target.health;
  if(shield&&!await guardLowerShieldForStrike())return {hit:false,error:'تعذر تحرير الشيلد لفتح نافذة الضربة',entity:target};
  try{await horizon.request('mouse left click',2500);safetyGuardian.lastAttackAt=Date.now();}
  catch(error){if(shield)await guardRaiseShield();return {hit:false,error:error.message,entity:target};}
  await guardDelay(65);
  let shieldRestored=true;
  if(shield)shieldRestored=await guardRaiseShield();
  await guardDelay(140);
  let after=null;
  for(let poll=0;poll<3;poll++){
    rows=await guardEntities();after=rows.find(e=>e.id===target.id);
    if(!after)break;
    if(before!=null&&after.health!=null&&after.health<before-0.01)break;
    await guardDelay(65);
  }
  if(!after)return {hit:true,dead:true,entity:null,shieldRestored};
  if(after.health!=null&&after.health<=0)return {hit:true,dead:true,entity:null,healthAfter:after.health,shieldRestored};
  const damage=before!=null&&after.health!=null&&after.health<before-0.01;
  return {hit:damage,damage,healthBefore:before,healthAfter:after.health,entity:after,shieldRestored,
    error:!shieldRestored?'الضربة تمت لكن تعذر إعادة تفعيل الشيلد':damage?null:'لم يرصد Starling ضررًا بعد النقرة'};
};
const guardFightTarget=async(mob,state,mode)=>{
  if(!safetyGuardian.enabled)return false;
  let inv=await guardInventory();
  let shield=guardItemId(inv&&(inv.offhand||inv.off_hand))==='shield';
  let distance=guardDistance(guardVitals(state).pos,mob.pos);
  if(!shield&&distance<=8){
    await guardLookAt(mob);
    try{await guardRawKey('s','down');await guardDelay(500);await guardRawKey('s','up');}
    catch(_){try{await guardRawKey('s','up');}catch(__){}}
    state=await guardState();distance=guardDistance(guardVitals(state).pos,mob.pos);
    if(distance<=7.5){guardLog('لا يوجد شيلد مجهز؛ تراجع أولًا ولم يفتح الحارس الحقيبة قرب العدو.');return false;}
  }
  if(!shield)shield=await guardEnsureShield();
  const sword=await guardBestSword();
  if(!sword){
    const now=await guardState(),p=guardVitals(now).pos;
    if(shield){
      await guardLookAt(mob);await guardRaiseShield();
      try{await guardRawKey('s','down');await guardDelay(400);await guardRawKey('s','up');}
      catch(_){try{await guardRawKey('s','up');}catch(__){}}
    }else{
      await guardFaceYaw(Math.atan2(p[0]-mob.pos[0],mob.pos[2]-p[2])*180/Math.PI,0);
      try{await guardSprintBurst(650,true);}catch(_){}
    }
    const after=await guardState(),d=guardDistance(guardVitals(after).pos,mob.pos);
    if(d>6)try{await guardBuildShelter(after,mob);}catch(_){}
    guardLog('لا يوجد سيف مناسب؛ حماية وتراجع بدل قتال باليد.');
    return false;
  }
  if(safetyGuardian.lastWeapon!==sword){
    safetyGuardian.lastWeapon=sword;safetyGuardian.lastAttackAt=Date.now();
    guardLog('اختير '+sword+'؛ شحن ضربة السيف مع استمرار الصد.');
  }
  if(mode==='ranged'&&!shield){guardLog('السكيلتون قريب ولا يوجد شيلد؛ لن يتقدم اللاعب تحت السهام.');return false;}
  if(shield){await guardLookAt(mob);if(!await guardRaiseShield())return false;}
  let progress=0,stalls=0;
  const maxStrikes=mode==='ranged'?4:6;
  for(let attempt=0;attempt<maxStrikes&&safetyGuardian.enabled;attempt++){
    let stateNow=await guardState(),v=guardVitals(stateNow);
    let target=(await guardEntities()).find(e=>e.id===mob.id);
    if(!target){await guardReleaseShield();guardLog('اختفى '+mob.type+' من الرصد بعد القتال.');return true;}
    if(v.hp!=null&&v.hp<=6.5){
      guardLog('الصحة حرجة أثناء القتال؛ إيقاف الضرب والانتقال للنجاة.');
      if(shield)await guardRaiseShield();
      return await guardHandleLowHealth(stateNow,target,[]);
    }
    if(mode==='ranged'){
      if(!await guardWaitForSkeletonShot(target)){
        if(shield)safetyGuardian.keepShieldUp=true;
        return false;
      }
      if(!await guardPushSkeleton(target,shield)){
        if(shield){await guardLookAt(target);await guardRaiseShield();safetyGuardian.keepShieldUp=true;}
        guardLog('لم يصل الحارس إلى مدى الضربة بعد دفعات القفز؛ سيبقى في وضع الصد.');
        return false;
      }
      stateNow=await guardState();v=guardVitals(stateNow);
      target=(await guardEntities()).find(e=>e.id===mob.id);
      if(!target){await guardReleaseShield();return true;}
    }else{
      if(guardDistance(v.pos,target.pos)>2.8){
        if(!await guardApproachMob(target,shield)){
          if(shield){await guardLookAt(target);await guardRaiseShield();safetyGuardian.keepShieldUp=true;}
          guardLog('تعذر الاقتراب بخطوات آمنة؛ إيقاف المطاردة واستمرار الصد.');
          return false;
        }
        stateNow=await guardState();v=guardVitals(stateNow);
        target=(await guardEntities()).find(e=>e.id===mob.id);
        if(!target){await guardReleaseShield();return true;}
      }
      if(shield){await guardLookAt(target);if(!await guardRaiseShield())return false;await guardDelay(220);}
    }
    const strike=await guardAttackVerified(target,shield);
    if(!safetyGuardian.enabled){await guardReleaseShield();return false;}
    if(strike.interrupt==='creeper'){
      guardLog('تم قطع القتال بسبب اقتراب كريبر؛ دفاعه له الأولوية.');
      return await guardHandleCreeper(strike.creeper,await guardState());
    }
    if(strike.dead||!strike.entity){await guardReleaseShield();guardLog('أكد Starling انتهاء '+mob.type+' بعد الهجوم.');return true;}
    if(strike.damage){progress++;stalls=0;guardLog('ضربة مؤكدة على '+mob.type+'؛ صحته '+strike.healthAfter.toFixed(1)+' بعد '+strike.healthBefore.toFixed(1)+'.');}
    else{stalls++;guardLog('لم يتأكد الضرر على '+mob.type+'؛ أُعيد الشيلد فورًا. '+(strike.error||''));}
    if(shield&&!await guardRaiseShield())return false;
    if(stalls>=2&&mode!=='ranged'){
      const repositioned=await guardApproachMob(strike.entity,shield,true);
      if(!repositioned){
        if(shield){await guardLookAt(strike.entity);await guardRaiseShield();safetyGuardian.keepShieldUp=true;}
        guardLog('فشلت زاويتان للهجوم؛ إيقاف الاشتباك مع استمرار الصد.');return false;
      }
      stalls=0;
    }
  }
  if(!safetyGuardian.enabled){await guardReleaseShield();return false;}
  if(!safetyGuardian.enabled){await guardReleaseShield();return false;}
  const still=(await guardEntities()).find(e=>e.id===mob.id);
  if(!still){await guardReleaseShield();return true;}
  if(shield){await guardLookAt(still);await guardRaiseShield();safetyGuardian.keepShieldUp=true;}
  guardLog('العدو ما زال حيًا بعد '+progress+' ضربات مؤكدة؛ الشيلد مرفوع وسيعيد الحارس التقييم.');
  return false;
};


const guardReadProjectiles=async()=>{
  if(safetyGuardian.simulationSupported===false)return null;
  try{
    const raw=guardUnwrap(await horizon.request('simulation',7500));
    if(raw&&raw.error)throw new Error(raw.error);
    if(!raw||!Array.isArray(raw.projectiles))throw new Error('Starling simulation did not return a projectiles array');
    safetyGuardian.simulationSupported=true;
    return raw.projectiles.map(p=>{
      const pos=Array.isArray(p.position)?p.position.slice(0,3).map(Number):null;
      const velocity=Array.isArray(p.velocity)?p.velocity.slice(0,3).map(Number):null;
      return {id:p.id==null?'':String(p.id),kind:String(p.kind||p.type||'').toLowerCase(),
        pos:pos&&pos.every(Number.isFinite)?pos:null,velocity:velocity&&velocity.every(Number.isFinite)?velocity:null,
        playerOwned:p.player_owned===true};
    }).filter(p=>p.kind&&p.pos);
  }catch(error){
    const message=String(error&&error.message||error);
    if(/unknown command|unknown command group|not supported|unrecognized|invalid command|no such command|simulation.*not/i.test(message)){
      if(safetyGuardian.simulationSupported!==false){
        safetyGuardian.simulationSupported=false;
        guardLog('إصدار Starling لا يعرض أمر simulation؛ سيستخدم الحارس توقيت صد احتياطيًا بدل رصد السهم.');
      }
      return null;
    }
    throw error;
  }
};
const guardArrowTrajectory=(projectile,playerPos)=>{
  if(!projectile||!projectile.kind.includes('arrow')||projectile.playerOwned||!projectile.pos||!projectile.velocity||!playerPos)return null;
  const target=[playerPos[0],playerPos[1]+0.9,playerPos[2]];
  const rel=[target[0]-projectile.pos[0],target[1]-projectile.pos[1],target[2]-projectile.pos[2]];
  const v=projectile.velocity,speedSq=v[0]*v[0]+v[1]*v[1]+v[2]*v[2];
  if(speedSq<0.0004)return null;
  const dot=rel[0]*v[0]+rel[1]*v[1]+rel[2]*v[2];
  const eta=dot/speedSq;
  if(eta<=0||eta>60)return null;
  const closest=[rel[0]-v[0]*eta,rel[1]-v[1]*eta,rel[2]-v[2]*eta];
  const miss=Math.hypot(closest[0],closest[1],closest[2]);
  const distance=Math.hypot(rel[0],rel[1],rel[2]);
  if(distance>28||miss>1.45)return null;
  return {projectile,eta,miss,distance};
};
const guardIncomingArrow=(projectiles,playerPos)=>{
  if(!Array.isArray(projectiles)||!playerPos)return null;
  return projectiles.map(p=>guardArrowTrajectory(p,playerPos)).filter(Boolean)
    .sort((a,b)=>a.eta-b.eta)[0]||null;
};
const guardFaceProjectile=async(projectile,state)=>{
  const p=guardVitals(state).pos;
  if(!p||!projectile||!projectile.pos)return false;
  const dx=projectile.pos[0]-p[0],dy=projectile.pos[1]-(p[1]+1.0),dz=projectile.pos[2]-p[2];
  const yaw=Math.atan2(-dx,dz)*180/Math.PI;
  const pitch=-Math.atan2(dy,Math.hypot(dx,dz))*180/Math.PI;
  if(!Number.isFinite(yaw)||!Number.isFinite(pitch))return false;
  try{await horizon.request('look '+yaw.toFixed(1)+' '+Math.max(-80,Math.min(80,pitch)).toFixed(1),4500);return true;}catch(_){return false;}
};
const guardWaitForSkeletonShot=async(mob)=>{
  if(!safetyGuardian.enabled)return false;
  let state=await guardState(),v=guardVitals(state);
  const shield=await guardEnsureShield();
  if(!shield){guardLog('لا يوجد شيلد لتوقيت هجوم السكيلتون؛ لن يندفع اللاعب تحت السهام.');return false;}
  await guardLookAt(mob);
  if(!await guardRaiseShield())return false;
  const first=await guardReadProjectiles();
  if(first===null){
    guardLog('رصد السهم غير مدعوم؛ إبقاء الشيلد مرفوعًا 1.4 ثانية قبل محاولة واحدة.');
    await guardDelay(1400);
    if(!safetyGuardian.enabled){await guardReleaseShield();return false;}
    const after=guardVitals(await guardState());
    if(v.hp!=null&&after.hp!=null&&after.hp<v.hp-0.1){
      safetyGuardian.keepShieldUp=true;
      guardLog('وصل ضرر أثناء الصد؛ إلغاء الاندفاع مع إبقاء الشيلد.');
      return false;
    }
    return true;
  }
  const initialHp=v.hp,deadline=Date.now()+4200;
  let incoming=null,nextThreatProbe=0;
  while(Date.now()<deadline&&safetyGuardian.enabled&&!oreJob.cancel){
    state=await guardState();v=guardVitals(state);
    if(initialHp!=null&&v.hp!=null&&v.hp<initialHp-0.1){
      safetyGuardian.keepShieldUp=true;
      guardLog('وصل ضرر أثناء انتظار سهم السكيلتون؛ إبقاء الشيلد وإلغاء الهجوم.');
      return false;
    }
    if(Date.now()>=nextThreatProbe){
      nextThreatProbe=Date.now()+350;
      const nearby=await guardEntities(),creeper=guardClosestCreeper(nearby,v.pos);
      if(creeper&&guardDistance(v.pos,creeper.pos)<=9){
        guardLog('ظهر كريبر أثناء مواجهة السكيلتون؛ إيقاف القتال وتسليم الأولوية للهروب.');
        return false;
      }
    }
    const projectiles=await guardReadProjectiles();
    if(projectiles===null){
      guardLog('تعذر استمرار رصد الأسهم؛ إبقاء الشيلد مع توقيت صد احتياطي.');
      await guardDelay(900);return true;
    }
    incoming=guardIncomingArrow(projectiles,v.pos);
    if(incoming)break;
    await guardDelay(100);
  }
  if(!safetyGuardian.enabled){await guardReleaseShield();return false;}
  if(!incoming){
    safetyGuardian.keepShieldUp=true;
    guardLog('لم يرصد سهمًا متجهًا للاعب خلال 4.2 ثانية؛ لن يندفع وسيبقي الشيلد مرفوعًا.');
    return false;
  }
  guardLog('رصد الحارس سهمًا متجهًا للاعب؛ يوجه الشيلد نحو مسار السهم ويبقيه مرفوعًا حتى يمر أو يتوقف.');
  await guardFaceProjectile(incoming.projectile,state);
  if(!await guardRaiseShield())return false;
  const arrowId=incoming.projectile.id;
  let resolved=false;
  for(let i=0;i<28&&!oreJob.cancel;i++){
    await guardDelay(90);
    state=await guardState();v=guardVitals(state);
    if(initialHp!=null&&v.hp!=null&&v.hp<initialHp-0.1){
      safetyGuardian.keepShieldUp=true;
      guardLog('انخفضت الصحة أثناء صد السهم؛ إبقاء الشيلد وإلغاء الهجوم.');
      return false;
    }
    const nearby=await guardEntities(),creeper=guardClosestCreeper(nearby,v.pos);
    if(creeper&&guardDistance(v.pos,creeper.pos)<=9)return false;
    const projectiles=await guardReadProjectiles();
    if(projectiles===null){resolved=true;break;}
    const arrow=projectiles.find(p=>p.id===arrowId)||projectiles.find(p=>guardArrowTrajectory(p,v.pos));
    if(!arrow){resolved=true;break;}
    const trajectory=guardArrowTrajectory(arrow,v.pos);
    if(!trajectory){resolved=true;break;}
    if(trajectory.eta<=0.12||trajectory.miss<0.35&&trajectory.distance<1.8){
      await guardDelay(120);resolved=true;break;
    }
  }
  if(!resolved){
    safetyGuardian.keepShieldUp=true;
    guardLog('السهم ظل في مسار خطر؛ لن يهاجم الحارس وسيواصل الصد.');
    return false;
  }
  guardLog('انتهى مسار السهم المرصود؛ أصبح توقيت الاقتراب والهجوم آمنًا نسبيًا.');
  return true;
};
const guardDefendIncomingArrow=async(state,projectile,hazards)=>{
  const shield=await guardEnsureShield();
  if(shield){
    await guardFaceProjectile(projectile,state);
    await guardRaiseShield();
    const initial=guardVitals(state);
    const id=projectile.id;
    for(let i=0;i<40&&!oreJob.cancel;i++){
      await guardDelay(90);
      const current=await guardState(),v=guardVitals(current);
      if(initial.hp!=null&&v.hp!=null&&v.hp<initial.hp-0.1){
        await guardReleaseShield();
        guardLog('السهم سبب انخفاض صحة؛ الحارس سيحوّل الأولوية إلى النجاة.');
        return false;
      }
      const rows=await guardReadProjectiles();
      if(rows===null){await guardDelay(400);await guardReleaseShield();return true;}
      const currentArrow=rows.find(p=>p.id===id)||rows.find(p=>guardArrowTrajectory(p,v.pos));
      if(!currentArrow||!guardArrowTrajectory(currentArrow,v.pos)){
        await guardReleaseShield();
        guardLog('تم صد/تجاوز السهم؛ استمرت المراقبة دون اندفاع.');
        return true;
      }
    }
    await guardReleaseShield();
    guardLog('السهم لم يخرج من مسار الخطر بعد؛ استمرار تعليق العمل.');
    return false;
  }
  const threat={id:'',type:'projectile',pos:projectile.pos};
  const escaped=await guardFindEscape(state,hazards,threat);
  guardLog(escaped?'لا يوجد شيلد؛ تفادى الحارس مسار السهم إلى موضع آمن.':'لا يوجد شيلد ولم يوجد مسار تفادي مؤكد؛ تم تعليق الحركة.');
  return escaped;
};

const guardHandleSkeleton=async(mob,state)=>{
  guardLog('سكيلتون: رصد اتجاه السهم من simulation إن كان متاحًا، ورفع الشيلد حتى يمر، ثم اقتراب محسوب وضربة مؤكدة.');
  return await guardFightTarget(mob,state,'ranged');
};
const guardHandleMelee=async(mob,state)=>{
  return await guardFightTarget(mob,state,'melee');
};
const guardHandleLowHealth=async(state,threat,hazards)=>{
  if(threat&&String(threat.type||'').includes('creeper')){
    guardLog('الصحة انخفضت والكريبر قريب؛ أولوية الهروب من الانفجار قبل الطعام أو البناء.');
    return await guardHandleCreeper(threat,state);
  }
  const vitals=guardVitals(state),p=vitals.pos;
  const inv=await guardInventory();
  let shield=guardItemId(inv&&(inv.offhand||inv.off_hand))==='shield';
  let updated=state,escaped=!threat;
  if(threat&&p){
    await guardLookAt(threat);
    if(!shield){
      // Do not open inventory beside a live zombie; create distance first.
      try{await guardRawKey('s','down');await guardDelay(650);await guardRawKey('s','up');}
      catch(_){try{await guardRawKey('s','up');}catch(__){}}
      updated=await guardState();
      const d=guardDistance(guardVitals(updated).pos,threat.pos);
      if(d<=7.5){
        guardLog('الصحة منخفضة لكن العدو ما زال قريبًا ولا يوجد شيلد مجهز؛ استمرار التراجع دون فتح الحقيبة.');
        return false;
      }
    }
    if(!shield)shield=await guardEnsureShield();
    if(shield){await guardLookAt(threat);if(!await guardRaiseShield())return false;}
    try{await guardRawKey('s','down');await guardDelay(420);await guardRawKey('s','up');}
    catch(_){try{await guardRawKey('s','up');}catch(__){}}
    updated=await guardState();
    const afterPos=guardVitals(updated).pos;
    escaped=guardDistance(afterPos,threat.pos)>6;
    if(escaped)guardLog('تراجع اللاعب وهو يواجه العدو؛ الشيلد ظل في اتجاه الضربة.');
  }else if(shield){
    await guardRaiseShield();
  }
  if(!escaped){
    if(shield){await guardLookAt(threat);await guardRaiseShield();safetyGuardian.keepShieldUp=true;}
    guardLog('لم تتوفر مسافة آمنة للطعام أو البناء؛ الحارس يواصل الصد ولا يفتح الحقيبة.');
    return false;
  }
  if(threat){
    const built=await guardBuildShelter(updated,threat);
    updated=await guardState();
    if(built)guardLog('بنى ساترًا بعد الابتعاد عن مدى ضرب العدو.');
  }
  if(shield)await guardReleaseShield();
  const current=guardVitals(await guardState());
  const food=await guardBestFood(current.hp,current.food);
  if(food){
    try{
      await horizon.request('use-item --hold 1.8',3500);
      await guardDelay(500);
      const after=guardVitals(await guardState());
      guardLog('أكل '+food+' بعد تأمين المسافة؛ الصحة '+(after.hp??'؟')+' والجوع '+(after.food??'؟')+'.');
    }catch(error){guardLog('تعذر إكمال الأكل: '+error.message);}
  }else guardLog('لم يجد الحارس طعامًا في الإنفنتوري.');
  const after=guardVitals(await guardState());
  return after.hp!=null&&after.hp>10;
};
const guardHandleAmbush=async(state,decision)=>{
  const shield=await guardEnsureShield();
  await guardBestSword();
  if(decision.threat)await guardLookAt(decision.threat);
  if(shield)await guardRaiseShield();
  const built=await guardBuildShelter(state,decision.threat);
  await guardReleaseShield();
  const rows=await guardEntities(),p=guardVitals(await guardState()).pos;
  const remaining=rows.filter(e=>decision.mobs.some(m=>m.id===e.id)&&guardDistance(p,e.pos)<=8);
  guardLog(built?'تجمع أكثر من عدو حول اللاعب؛ بنى الحارس ساترًا ثلاثي الجهات.':'تجمع أعداء قريب؛ لم يجد الحارس مواضع بناء آمنة، وسيواصل الابتعاد.');
  return remaining.length===0;
};
const guardEvaluate=async(state,entities,hazards,projectiles)=>{
  const v=guardVitals(state),p=v.pos;
  const hostileNames=['zombie','husk','drowned','zombie_villager','skeleton','stray','bogged','spider','cave_spider','silverfish','endermite','phantom','pillager','vindicator','evoker','vex','witch','blaze','guardian','elder_guardian','magma_cube','slime','ravager','hoglin','zoglin','piglin_brute','zombified_piglin','wither_skeleton','wither','warden','enderman','ender_dragon','ghast','breeze','creeper'];
  const mobs=entities.filter(e=>hostileNames.some(name=>e.type.includes(name))).sort((a,b)=>guardDistance(p,a.pos)-guardDistance(p,b.pos));
  const creeper=entities.filter(e=>e.type.includes('creeper')).sort((a,b)=>guardDistance(p,a.pos)-guardDistance(p,b.pos))[0]||null;
  const nearest=mobs[0]||null;
  const x=Math.floor(p[0]),y=Math.floor(p[1]),z=Math.floor(p[2]);
  const directLava=hazards.filter(h=>h.id.includes('lava')&&h.pos[0]===x&&h.pos[2]===z&&h.pos[1]>=y-1&&h.pos[1]<=y+1);
  const directFire=hazards.filter(h=>/fire|campfire|magma/.test(h.id)&&Math.abs(h.pos[0]-x)<=0&&Math.abs(h.pos[2]-z)<=0&&h.pos[1]>=y-1&&h.pos[1]<=y+1);
  const changedHealth=safetyGuardian.lastHealth!=null&&v.hp!=null&&safetyGuardian.lastHealth-v.hp>=1.5;
  const hurtPulse=v.hurt>0&&v.hurt>safetyGuardian.lastHurt+1;
  if(v.hp!=null)safetyGuardian.lastHealth=v.hp;
  safetyGuardian.lastHurt=v.hurt;
  if(directLava.length||directFire.length)return {kind:'environment',threat:directLava[0]||directFire[0],mobs,creeper,nearest,v};
  // A live creeper fuse outranks ordinary low-health recovery: never open inventory or build beside it.
  if(creeper&&guardDistance(p,creeper.pos)<=9)return {kind:'creeper',threat:creeper,mobs,creeper,nearest,v};
  if(v.hp!=null&&(v.hp<=8||changedHealth||hurtPulse))return {kind:'health',threat:nearest,mobs,creeper,nearest,v};
  if(v.air!=null&&v.air<=100)return {kind:'air',threat:null,mobs,creeper,nearest,v};
  const incomingArrow=guardIncomingArrow(projectiles,p);
  if(incomingArrow)return {kind:'projectile',threat:{id:incomingArrow.projectile.id,type:'arrow',pos:incomingArrow.projectile.pos},projectile:incomingArrow.projectile,mobs,creeper,nearest,v};
  const ranged=mobs.find(e=>['skeleton','stray','bogged','pillager'].some(n=>e.type.includes(n)));
  if(ranged&&guardDistance(p,ranged.pos)<=8)return {kind:'ranged',threat:ranged,mobs,creeper,nearest,v};
  const avoid=mobs.find(e=>['warden','enderman','wither','ender_dragon','ghast'].some(n=>e.type.includes(n)));
  if(avoid&&guardDistance(p,avoid.pos)<=7)return {kind:'avoid',threat:avoid,mobs,creeper,nearest,v};
  const melee=mobs.find(e=>!['skeleton','stray','bogged','pillager','warden','enderman','wither','ender_dragon','ghast'].some(n=>e.type.includes(n)));
  if(melee&&guardDistance(p,melee.pos)<=5.5)return {kind:'melee',threat:melee,mobs,creeper,nearest,v};
  const cluster=mobs.filter(e=>guardDistance(p,e.pos)<=8);
  if(cluster.length>=2)return {kind:'ambush',threat:cluster[0],mobs:cluster,creeper,nearest,v};
  if(v.food!=null&&v.food<=5)return {kind:'food',threat:null,mobs,creeper,nearest,v};
  if(hazards.some(h=>h.id.includes('lava')&&guardDistance([x+0.5,y,z+0.5],[h.pos[0]+0.5,h.pos[1]+0.5,h.pos[2]+0.5])<=1.8))
    return {kind:'near-lava',threat:null,mobs,creeper,nearest,v};
  return {kind:'safe',threat:null,mobs,creeper,nearest,v};
};
const guardRunAction=async(state,decision,hazards)=>{
  if(!safetyGuardian.enabled)return false;
  safetyGuardian.keepShieldUp=false;safetyGuardian.intervening=true;
  if(state&&state.busy)await guardStopCurrent(state);
  if(!safetyGuardian.enabled){safetyGuardian.intervening=false;await guardReleaseShield();return false;}
  safetyGuardian.interventionSeq++;safetyGuardian.lastActionAt=new Date().toISOString();
  let safe=false;
  try{
    if(decision.kind==='environment'||decision.kind==='near-lava')safe=await guardEscapeLava(state,hazards);
    else if(decision.kind==='air')safe=await guardHandleDrowning(state);
    else if(decision.kind==='projectile')safe=await guardDefendIncomingArrow(state,decision.projectile,hazards);
    else if(decision.kind==='health')safe=await guardHandleLowHealth(state,decision.threat,hazards);
    else if(decision.kind==='creeper')safe=await guardHandleCreeper(decision.threat,state);
    else if(decision.kind==='ranged')safe=await guardHandleSkeleton(decision.threat,state);
    else if(decision.kind==='avoid'){
      if(decision.threat.type.includes('enderman'))await guardReleaseShield();
      else if(await guardEnsureShield())await guardRaiseShield();
      try{await horizon.request('move back 0.8 --sprint',5000);}catch(_){}
      await guardReleaseShield();safe=false;
      guardLog('مخلوق عالي الخطورة ('+decision.threat.type+')؛ تجنّب الاشتباك والابتعاد عنه.');
    }else if(decision.kind==='melee')safe=await guardHandleMelee(decision.threat,state);
    else if(decision.kind==='ambush')safe=await guardHandleAmbush(state,decision);
    else if(decision.kind==='food'){
      const food=await guardBestFood(decision.v.hp,decision.v.food);
      if(food){
        await horizon.request('use-item --hold 1.8',3500);
        const after=guardVitals(await guardState());safe=after.food!=null&&after.food>5;
        guardLog('أكل تلقائيًا '+food+' لأن الجوع وصل إلى '+decision.v.food+'.');
      }else{guardLog('الجوع منخفض ولا يوجد طعام؛ الحارس يواصل مراقبة الصحة.');safe=true;}
    }
  }catch(error){guardLog('خطأ أثناء استجابة الحماية: '+error.message);safe=false;}
  finally{
    if(!safetyGuardian.enabled){
      await guardReleaseShield();
    }else if(safetyGuardian.keepShieldUp){
      try{
        const latest=await guardState();
        if(latest.screen!=='playing'||guardShieldUse(latest)<5){await guardReleaseShield();safetyGuardian.keepShieldUp=false;}
      }catch(_){await guardReleaseShield();}
    }else await guardReleaseShield();
    safetyGuardian.intervening=false;
  }
  return safe;
};
const guardTick=async()=>{
  if(!safetyGuardian.enabled)return {safe:true,disabled:true};
  if(safetyGuardian.running)return {safe:!safetyGuardian.dangerActive,busy:true};
  safetyGuardian.running=true;
  safetyGuardian.lastCheckAt=new Date().toISOString();
  try{
    let state,entities,projectiles;
    try{
      [state,entities,projectiles]=await Promise.all([
        guardState(),guardEntities(),guardReadProjectiles().catch(error=>{safetyGuardian.lastError=error.message;return null;})
      ]);
      if(!safetyGuardian.enabled)return {safe:true,disabled:true};
    }catch(error){
      safetyGuardian.connected=false;safetyGuardian.phase='waiting';
      safetyGuardian.detail='تعذر الوصول إلى Starling؛ ستُعاد المحاولة تلقائيًا.';
      safetyGuardian.lastError=error.message;return {safe:false,error:error.message};
    }
    safetyGuardian.connected=true;safetyGuardian.lastError=null;
    let v=guardVitals(state);
    if(!v.pos){
      safetyGuardian.phase='monitoring';safetyGuardian.detail='في انتظار ظهور اللاعب داخل العالم.';
      safetyGuardian.dangerActive=false;return {safe:true,screen:state.screen};
    }
    if(state.screen!=='playing'){
      const closeThreat=entities.some(e=>(e.type.includes('creeper')&&guardDistance(v.pos,e.pos)<=6)||
        (['zombie','skeleton','spider','husk','drowned','pillager','witch'].some(n=>e.type.includes(n))&&guardDistance(v.pos,e.pos)<=3.5));
      const urgent=(v.hp!=null&&v.hp<=8)||closeThreat;
      if(urgent&&['inventory','container','station'].includes(String(state.screen||''))){
        try{await horizon.request('close',5000);state=await guardState();v=guardVitals(state);}catch(_){}
      }
      if(state.screen!=='playing'){
        safetyGuardian.phase='monitoring';safetyGuardian.detail='مراقبة فقط — الشاشة الحالية '+String(state.screen||'غير معروفة');
        safetyGuardian.dangerActive=false;return {safe:true,screen:state.screen};
      }
    }
    let hazards=[];try{hazards=await guardReadHazards(v.pos);}catch(_){}
    const decision=await guardEvaluate(state,entities,hazards,projectiles);
    if(decision.kind==='safe'){
      safetyGuardian.nextAttemptAt=0;
      if(safetyGuardian.keepShieldUp)await guardReleaseShield();
      safetyGuardian.keepShieldUp=false;
      safetyGuardian.dangerActive=false;safetyGuardian.phase='active';
      safetyGuardian.detail='الحارس يراقب اللاعب حتى أثناء التوقف — لا يوجد خطر قريب.';
      await guardPrepareLoadout();
      return {safe:true,decision:'safe'};
    }
    safetyGuardian.dangerActive=true;safetyGuardian.phase='defending';
    safetyGuardian.detail='استجابة تلقائية: '+decision.kind;
    safetyGuardian.lastThreat=decision.kind+':'+(decision.threat&&decision.threat.id||'local');
    if(Date.now()<safetyGuardian.nextAttemptAt){
      if(safetyGuardian.keepShieldUp&&decision.threat&&decision.threat.pos){
        await guardLookAt(decision.threat);await guardRaiseShield();
      }
      safetyGuardian.detail='الخطر ما زال تحت المراقبة؛ الشيلد يبقى مرفوعًا حتى إعادة المحاولة.';
      return {safe:false,decision:decision.kind,cooldown:true};
    }
    const done=await guardRunAction(state,decision,hazards);
    safetyGuardian.nextAttemptAt=done?0:Date.now()+420;
    if(done){
      safetyGuardian.dangerActive=false;safetyGuardian.phase='active';
      safetyGuardian.detail='تم التعامل مع الخطر؛ المراقبة مستمرة.';
    }else{
      safetyGuardian.dangerActive=true;safetyGuardian.phase='defending';
      safetyGuardian.detail='الخطر لم يختفِ بعد؛ العمل متوقف مؤقتًا والحارس يعيد المحاولة.';
    }
    return {safe:!safetyGuardian.dangerActive,decision:decision.kind};
  }finally{safetyGuardian.running=false;}
};
const startSafetyGuardian=()=>{
  if(!safetyGuardian.enabled||safetyGuardian.timer)return false;
  const loop=async()=>{
    if(!safetyGuardian.enabled){safetyGuardian.timer=null;return;}
    try{await guardTick();}catch(error){safetyGuardian.lastError=error.message;}
    if(!safetyGuardian.enabled){safetyGuardian.timer=null;return;}
    safetyGuardian.timer=setTimeout(()=>{
      safetyGuardian.timer=null;loop();
    },safetyGuardian.connected?(safetyGuardian.dangerActive?400:700):3500);
  };
  safetyGuardian.phase='starting';
  safetyGuardian.detail='الحماية بدأت يدويًا؛ تنتظر اتصال Starling.';
  guardLog('تم تشغيل الحماية يدويًا.');
  loop();
  return true;
};
const stopSafetyGuardian=async()=>{
  safetyGuardian.enabled=false;
  if(safetyGuardian.timer){clearTimeout(safetyGuardian.timer);safetyGuardian.timer=null;}
  safetyGuardian.keepShieldUp=false;safetyGuardian.dangerActive=false;
  safetyGuardian.phase='disabled';
  safetyGuardian.detail='الحماية متوقفة يدويًا؛ التعدين لا يتوقف بسبب هذا الاختيار.';
  try{await horizon.request('mouse right up',2500);}catch(_){}
  for(const key of ['w','a','s','d','space','ctrl']){
    try{await horizon.request('key '+key+' up',1800);}catch(_){}
  }
  guardLog('تم إيقاف الحماية وتحرير أزرارها.');
};
app.get('/api/security/status',(_req,res)=>{
  res.json({ok:true,enabled:safetyGuardian.enabled,connected:safetyGuardian.connected,
    phase:safetyGuardian.phase,detail:safetyGuardian.detail,danger:safetyGuardian.dangerActive,
    last_check_at:safetyGuardian.lastCheckAt,last_action_at:safetyGuardian.lastActionAt,
    error:safetyGuardian.lastError,lines:safetyGuardian.lines.slice(-12)});
});
app.post('/api/security/enable',(_req,res)=>{
  if(safetyGuardian.enabled)return res.json({ok:true,enabled:true,already:true});
  safetyGuardian.enabled=true;safetyGuardian.nextAttemptAt=0;safetyGuardian.lastHealth=null;
  startSafetyGuardian();res.json({ok:true,enabled:true});
});
app.post('/api/security/disable',async(_req,res)=>{
  if(!safetyGuardian.enabled)return res.json({ok:true,enabled:false,already:true});
  await stopSafetyGuardian();res.json({ok:true,enabled:false});
});

app.get('/api/automation/ores/job',(_req,res)=>res.json({running:oreJob.running,lines:oreJob.lines,completed:oreJob.completed,total:oreJob.total,started_at:oreJob.started_at,finished_at:oreJob.finished_at}));
app.post('/api/automation/ores/guardian-test',async(_req,res)=>{
  const checks=[],started=Date.now();
  const add=(name,ok,detail)=>checks.push({name,ok,detail});
  try{
    const state=guardUnwrap(await horizon.request('state',9000));
    const player=state&&(state.player||state);
    const pos=player&&(player.position||player.pos);
    const connected=Boolean(player&&Array.isArray(pos)&&pos.length===3&&pos.every(v=>Number.isFinite(Number(v))));
    add('اتصال Starling وقراءة اللاعب',connected,{screen:state&&state.screen,position:pos||null});
    if(!connected)throw new Error('Starling لم يرجع موقع اللاعب بشكل صالح.');
    add('التعدين يعمل',Boolean(oreJob.running),{running:oreJob.running,completed:oreJob.completed,total:oreJob.total});
    add('الحماية مفعّلة',Boolean(safetyGuardian.enabled),{enabled:safetyGuardian.enabled,phase:safetyGuardian.phase,danger:safetyGuardian.dangerActive});
    const inv=guardUnwrap(await horizon.request('inventory',9000));
    const counts=inv&&(inv.counts||inv.item_counts||inv.items_count)||{};
    const names=['netherite_pickaxe','diamond_pickaxe','iron_pickaxe','copper_pickaxe','stone_pickaxe','wooden_pickaxe'];
    const available=names.filter(name=>Number(counts['minecraft:'+name]??counts[name]??0)>0);
    const rows=guardInventoryLists(inv||{});
    const selected=Number(inv&&(inv.selected??inv.selected_slot??inv.selectedSlot));
    let active=null;
    if(Number.isFinite(selected)){
      const slot=selected>=1&&selected<=9?selected-1:selected;
      const stack=rows.hot.find(x=>Number(x.slot)===slot);
      if(stack)active=guardItemId(stack);
    }
    add('وجود بيكاكس في الإنفنتوري',available.length>0,{available,selected_slot:Number.isFinite(selected)?selected:null,selected_item:active});
    if(!available.length)throw new Error('لا توجد بيكاكس في الإنفنتوري.');
    const passed=checks.filter(x=>x.ok).length;
    const all=checks.every(x=>x.ok);
    const report=['HORIZON CONTROL — MINING + GUARDIAN CHECK','Generated: '+new Date().toISOString(),'Overall: '+(all?'PASS':'CHECK REQUIRED'),'Checks: '+passed+'/'+checks.length,'',
      ...checks.map((x,i)=>(i+1)+'. '+x.name+' — '+(x.ok?'PASS':'FAIL')+'\n'+JSON.stringify(x.detail)),
      '','Safety: فحص قراءة فقط؛ لم يتم تحريك اللاعب أو كسر أو وضع أي بلوك.'];
    res.status(all?200:409).json({ok:all,report:report.join('\n'),checks,elapsed_ms:Date.now()-started});
  }catch(error){
    add('سبب التوقف',false,error.message);
    const report=['HORIZON CONTROL — MINING + GUARDIAN CHECK','Generated: '+new Date().toISOString(),'Overall: FAILED','',
      ...checks.map((x,i)=>(i+1)+'. '+x.name+' — '+(x.ok?'PASS':'FAIL')+'\n'+JSON.stringify(x.detail)),
      '','Safety: فحص قراءة فقط؛ لم يتم تحريك اللاعب أو كسر أو وضع أي بلوك.'].join('\n');
    res.status(503).json({ok:false,error:error.message,report,checks,elapsed_ms:Date.now()-started});
  }
});
app.post('/api/automation/ores/stop',async(_req,res)=>{if(!oreJob.running)return res.json({ok:true,running:false});oreJob.cancel=true;try{await horizon.request('stop',5000);}catch(_){}try{await horizon.request('release',5000);}catch(_){}oreJobLog('تم طلب الإيقاف وتحرير أزرار التحكم.');res.json({ok:true,stopping:true});});
app.post('/api/automation/ores/start',async(req,res)=>{
if(oreJob.running)return res.status(409).json({ok:false,error:'التعدين يعمل بالفعل.'});
const input=Array.isArray(req.body&&req.body.ores)?req.body.ores:[];const ores=input.map(v=>({ore:String(v&&v.ore||''),quantity:Math.max(1,Math.min(999,Math.floor(Number(v&&v.quantity)||1)))})).filter(v=>INSPECTABLE_ORES.has(v.ore));
if(!ores.length)return res.status(400).json({ok:false,error:'حدد خامًا صالحًا واحدًا على الأقل.'});if(ores.length!==input.length)return res.status(400).json({ok:false,error:'يوجد نوع خام غير صالح.'});
oreJob.running=true;oreJob.cancel=false;oreJob.lines=[];oreJob.completed=0;oreJob.total=ores.reduce((n,v)=>n+v.quantity,0);oreJob.started_at=new Date().toISOString();oreJob.finished_at=null;oreJobLog('بدأ التعدين المتتابع. الخامات: '+ores.length+'؛ إجمالي المطلوب: '+oreJob.total+'.');res.json({ok:true,running:true,selected:ores});
runControl(async()=>{
const dist=(a,b)=>Math.hypot(Number(a[0])-Number(b[0]),Number(a[1])-Number(b[1]),Number(a[2])-Number(b[2]));
const safePathBlocks=new Set(['grass_block','dirt','coarse_dirt','rooted_dirt','podzol','mycelium','dirt_path','mud','packed_mud','clay','moss_block','stone','cobblestone','mossy_cobblestone','granite','diorite','andesite','deepslate','cobbled_deepslate','tuff','calcite','netherrack','end_stone','basalt','smooth_basalt','blackstone','polished_blackstone','sandstone','red_sandstone','terracotta','white_terracotta','orange_terracotta','yellow_terracotta','brown_terracotta','red_terracotta']);
const tunnelVisited=new Set();
const tunnelSolidBlocks=new Set(['stone','deepslate','cobbled_deepslate','tuff','granite','diorite','andesite','calcite','netherrack','end_stone','grass_block','dirt','coarse_dirt','rooted_dirt','podzol','mycelium']);
const supportBlocks=new Set([...tunnelSolidBlocks,'dirt','coarse_dirt','rooted_dirt','podzol','mycelium','grass_block','cobblestone','mossy_cobblestone']);
const dangerousBlock=id=>/lava|water|fire|campfire|magma|powder_snow|cactus|bedrock|spawner|chest|barrel|shulker|portal|void|sand|gravel|pointed_dripstone|suspicious_sand|suspicious_gravel|tnt/i.test(String(id||''));
const readTunnelBlock=async(p)=>{
  const v=await horizon.request('block '+p[0]+' '+p[1]+' '+p[2],7000);
  const id=String(v&&(v.block||v.state)||'').toLowerCase();
  if(!v||v.loaded!==true||!id)throw new Error('فشل فحص بلوك النفق عند '+p.join(',')+'؛ الحماية أوقفت الحفر.');
  return id;
};

const safetyWait=ms=>new Promise(r=>setTimeout(r,ms));
const safetyItem=v=>{
  if(typeof v==='string')return v.toLowerCase().replace(/^minecraft:/,'').split('[')[0];
  if(!v||typeof v!=='object')return '';
  let x=v.item||v.id||v.name||v.item_id||v.identifier||v.type||'';
  if(x&&typeof x==='object')x=x.id||x.name||'';
  return String(x).toLowerCase().replace(/^minecraft:/,'').split('[')[0];
};
const safetyRows=v=>{
  if(Array.isArray(v))return v;
  if(v&&typeof v==='object'){
    for(const k of ['entities','mobs','nearest','results','items','entries'])if(Array.isArray(v[k]))return v[k];
    return Object.values(v).filter(x=>x&&typeof x==='object'&&(x.id!=null||x.type!=null||x.pos!=null||x.position!=null));
  }
  return [];
};
const safetyInv=async()=>{const v=await horizon.request('inventory',9000);return v&&v.result&&typeof v.result==='object'?v.result:v;};
const safetyState=async()=>{const v=await horizon.request('state',8000);return v&&v.result&&typeof v.result==='object'?v.result:v;};
const safetyVitals=s=>{
  const p=(s&&s.player)||s||{},raw=p.position||p.pos||(s&&(s.position||s.pos));
  const pos=Array.isArray(raw)?raw.slice(0,3).map(Number):raw&&typeof raw==='object'?[Number(raw.x),Number(raw.y),Number(raw.z)]:null;
  const hp=Number(p.health??p.hp),food=Number(p.food??p.food_level),hurt=Number(p.hurt_time??p.hurtTime??0);
  return {p,pos:pos&&pos.length===3&&pos.every(Number.isFinite)?pos:null,hp:Number.isFinite(hp)?hp:null,food:Number.isFinite(food)?food:null,hurt:Number.isFinite(hurt)?hurt:0};
};
const safetyLists=inv=>{
  const h=inv&&(inv.hotbar||inv.quickbar||inv.hot_bar);
  let m=inv&&(inv.main||inv.main_inventory||inv.storage||inv.items||inv.slots||inv.contents||inv.inventory);
  let hot=Array.isArray(h)?h.map((v,i)=>({v,i,slot:Number((v&&(v.slot??v.index??v.inventory_slot))??i)})):
    h&&typeof h==='object'?Object.entries(h).map(([k,v],i)=>({v,i,slot:Number((v&&(v.slot??v.index??v.inventory_slot))??k)})):[];
  let main=Array.isArray(m)?m.map((v,i)=>({v,i,slot:Number((v&&(v.slot??v.index??v.inventory_slot))??i)})):
    m&&typeof m==='object'?Object.entries(m).map(([k,v],i)=>({v,i,slot:Number((v&&(v.slot??v.index??v.inventory_slot))??k)})):[];
  const main27=Array.isArray(m)&&m.length===27;
  if(!hot.length&&main.length>=36){hot=main.filter(x=>x.slot>=0&&x.slot<=8);main=main.filter(x=>x.slot>=9&&x.slot<=35);}
  return {hot,main,main27};
};
const safetyCount=(inv,name)=>{
  const c=inv&&(inv.counts||inv.item_counts||inv.items_count)||{},n=Number(c['minecraft:'+name]??c[name]);
  if(Number.isFinite(n)&&n>0)return n;
  const d=safetyLists(inv);let total=0;
  for(const r of [...d.hot,...d.main])if(safetyItem(r.v)===name)total+=Number(r.v.count||r.v.amount||1);
  if(safetyItem(inv&&(inv.offhand||inv.off_hand))===name)total+=1;
  return total;
};
const safetySelect=async name=>{
  let inv=await safetyInv(),d=safetyLists(inv),h=d.hot.find(x=>safetyItem(x.v)===name);
  if(h){const slot=h.slot>=0&&h.slot<=8?h.slot+1:h.slot;await horizon.request('select '+Math.max(1,Math.min(9,slot)),7000);return true;}
  const m=d.main.find(x=>safetyItem(x.v)===name);
  if(m){
    let from=m.slot;
    if(d.main27&&from>=0&&from<=26)from+=9;
    if(from<9||from>35)from=m.i+9;
    if(from>=9&&from<=35){
      const selected=Number(inv.selected||1),preferred=selected>=1&&selected<=9?Math.floor(selected)-1:0;
      const empty=d.hot.find(x=>!safetyItem(x.v));
      const dest=empty?empty.slot:preferred;
      const destItem=d.hot.find(x=>x.slot===dest),occupied=Boolean(destItem&&safetyItem(destItem.v));
      let opened=false,picked=false;
      try{
        await horizon.request('open-inventory',7000);opened=true;
        await horizon.request('click-slot '+from,7000);picked=true;
        await horizon.request('click-slot '+dest,7000);
        if(occupied)await horizon.request('click-slot '+from,7000);
        await horizon.request('key e tap',5000);opened=false;
      }catch(_){
        if(opened){if(picked){try{await horizon.request('click-slot '+from,5000);}catch(_){}}try{await horizon.request('key e tap',4000);}catch(_){}}
        return false;
      }
      inv=await safetyInv();d=safetyLists(inv);h=d.hot.find(x=>safetyItem(x.v)===name);
      if(h){const slot=h.slot>=0&&h.slot<=8?h.slot+1:h.slot;await horizon.request('select '+slot,7000);return true;}
    }
  }
  try{await horizon.request('select minecraft:'+name,7000);return true;}catch(_){return false;}
};
const safetyShield=async()=>{
  let inv=await safetyInv(),off=safetyItem(inv&&(inv.offhand||inv.off_hand));
  if(off!=='shield'){try{off=safetyItem((await safetyState()).offhand);}catch(_){}}
  if(off==='shield')return true;
  if(safetyCount(inv,'shield')<1||!await safetySelect('shield'))return false;
  try{await horizon.request('key f tap',5000);await safetyWait(180);}catch(_){return false;}
  inv=await safetyInv();off=safetyItem(inv&&(inv.offhand||inv.off_hand));
  if(off!=='shield'){try{off=safetyItem((await safetyState()).offhand);}catch(_){}}
  return off==='shield';
};
const safetySword=async()=>{
  const inv=await safetyInv();
  for(const x of ['netherite_sword','diamond_sword','iron_sword','stone_sword','golden_sword','wooden_sword'])
    if(safetyCount(inv,x)>0&&await safetySelect(x))return x;
  return '';
};
const safetyPick=async()=>{
  const inv=await safetyInv();
  for(const x of ['netherite_pickaxe','diamond_pickaxe','iron_pickaxe','copper_pickaxe','stone_pickaxe','wooden_pickaxe'])
    if(safetyCount(inv,x)>0&&await safetySelect(x))return x;
  return '';
};
const safetyBlock=async()=>{
  const inv=await safetyInv();
  for(const x of ['dirt','cobblestone','netherrack','cobbled_deepslate','stone','andesite','granite','tuff'])
    if(safetyCount(inv,x)>0&&await safetySelect(x))return x;
  return '';
};
const safetyFood=async(hp,food)=>{
  const inv=await safetyInv();
  if(food!=null&&food>=20){for(const x of ['enchanted_golden_apple','golden_apple'])if(safetyCount(inv,x)>0&&await safetySelect(x))return x;return '';}
  const list=hp!=null&&hp<=8?['enchanted_golden_apple','golden_apple','cooked_beef','golden_carrot','cooked_porkchop','cooked_mutton','cooked_chicken','cooked_salmon','bread','baked_potato','pumpkin_pie','apple','carrot','potato','melon_slice','dried_kelp','rotten_flesh']:['cooked_beef','golden_carrot','cooked_porkchop','cooked_mutton','cooked_chicken','cooked_salmon','bread','baked_potato','pumpkin_pie','apple','carrot','potato','melon_slice','dried_kelp','rotten_flesh','golden_apple'];
  for(const x of list)if(safetyCount(inv,x)>0&&await safetySelect(x))return x;
  return '';
};
const safetyEntities=async()=>{
  const response=await horizon.request('entities 12',9000),raw=response&&(response.result||response.data||response);
  return safetyRows(raw).map(e=>{
    const o=e.entity||e;let t=o.type||o.entity_type||o.kind||o.name||e.type||'';
    if(typeof t==='object')t=t.id||t.name||'';
    const r=o.position||o.pos||o.location||e.position||e.pos;
    const pos=Array.isArray(r)?r.slice(0,3).map(Number):r&&typeof r==='object'?[Number(r.x??r[0]),Number(r.y??r[1]),Number(r.z??r[2])]:null;
    const id=o.id??o.entity_id??o.entityId??e.id;
    return {type:String(t).toLowerCase().replace(/^minecraft:/,'').split('[')[0],id:id==null?'':String(id),pos:pos&&pos.every(Number.isFinite)?pos:null};
  }).filter(e=>e.type);
};
const safetyDist=(a,b)=>a&&b?dist(a,b):Infinity;
const safetyRelease=async()=>{try{await horizon.request('mouse right up',4000);}catch(_){}};
const safetyRaise=async()=>{try{await horizon.request('mouse right down',4000);}catch(_){}};
const safetyPlace=async(pos,item)=>{
  const before=await readTunnelBlock(pos);if(before!=='minecraft:air'&&before!=='air')return false;
  try{await horizon.request('place '+pos.join(' ')+' --item minecraft:'+item,9000);}catch(_){return false;}
  await safetyWait(160);const after=await readTunnelBlock(pos);return after==='minecraft:'+item||after===item;
};
const safetyTrySealLava=async(pos,item)=>{
  const before=await readTunnelBlock(pos);
  if(!before.includes('lava'))return false;
  try{await horizon.request('place '+pos.join(' ')+' --item minecraft:'+item,9000);}catch(_){return false;}
  await safetyWait(220);
  const after=await readTunnelBlock(pos);
  return after==='minecraft:'+item||after===item;
};
const safetyBarrier=async(state,threat)=>{
  const v=safetyVitals(state),p=v.pos;if(!p)return false;
  let dx=0,dz=1;
  if(threat&&threat.pos){const vx=threat.pos[0]-p[0],vz=threat.pos[2]-p[2];if(Math.abs(vx)>=Math.abs(vz))dx=vx>=0?1:-1;else dz=vz>=0?1:-1;}
  else{const yaw=Number(v.p.yaw??v.p.rotation_yaw??state.yaw??state.rotation_yaw);if(Number.isFinite(yaw)){dx=Math.round(-Math.sin(yaw*Math.PI/180));dz=Math.round(Math.cos(yaw*Math.PI/180));}}
  const x=Math.floor(p[0]),y=Math.floor(p[1]),z=Math.floor(p[2]),block=await safetyBlock();
  if(!block)return false;
  const sideX=-dz,sideZ=dx;
  const walls=[[x+dx,z+dz],[x+sideX,z+sideZ],[x-sideX,z-sideZ]];
  let built=0;
  for(const [wx,wz] of walls){
    const low=[wx,y,wz],high=[wx,y+1,wz],floor=[wx,y-1,wz];
    let a,b,f;try{a=await readTunnelBlock(low);b=await readTunnelBlock(high);f=await readTunnelBlock(floor);}catch(_){continue;}
    if(dangerousBlock(a)||dangerousBlock(b)||!supportBlocks.has(f.replace(/^minecraft:/,'')))continue;
    if((a!=='minecraft:air'&&a!=='air')||(b!=='minecraft:air'&&b!=='air'))continue;
    if(await safetyPlace(low,block)){built++;if(await safetyPlace(high,block))built++;}
  }
  oreJobLog(built>=5?'تم بناء ساتر دفاعي ثلاثي الجوانب، مع ترك جهة خلفية مفتوحة للهروب.':built>0?'تم بناء ساتر دفاعي جزئي؛ بقيت جهة هروب مفتوحة.':'تعذر وضع ساتر في الخانات المتاحة دون مخاطرة.');
  return built>0;
};
const safetyCreeper=async(c,state)=>{
  const shield=await safetyShield(),sword=await safetySword();
  try{if(c.id)await horizon.request('look-at entity '+c.id+' --over 0.2',7000);}catch(_){}
  if(shield&&sword)await safetyRaise();
  oreJobLog(shield?'كريبر قريب: تجهيز الشيلد والتراجع أثناء الصد.':'كريبر قريب: لا يوجد شيلد؛ الابتعاد والحاجز أولًا.');
  let last=safetyDist(safetyVitals(state).pos,c.pos);
  for(let i=0;i<7&&!oreJob.cancel;i++){
    if(shield)await safetyRaise();
    try{await horizon.request('move back 0.85 --sprint',5500);}catch(_){}
    await safetyWait(180);
    let st,rows;try{st=await safetyState();rows=await safetyEntities();}catch(_){continue;}
    const p=safetyVitals(st).pos,near=rows.filter(e=>e.type.includes('creeper')).sort((a,b)=>safetyDist(p,a.pos)-safetyDist(p,b.pos))[0];
    if(!near){await safetyRelease();oreJobLog('الكريبر اختفى من الرصد؛ استئناف التعدين.');return true;}
    if(!near.pos){await safetyRelease();oreJobLog('رُصد كريبر لكن موقعه غير متاح؛ لن يستأنف التعدين حتى يصبح الفحص واضحًا.');return false;}
    const d=safetyDist(p,near.pos);
    if(d>9){await safetyRelease();oreJobLog('الكريبر ابتعد أكثر من 9 بلوكات؛ استئناف التعدين.');return true;}
    if(d<=4||d<=last+0.15){await safetyRelease();try{await safetyBarrier(st,near);}catch(_){}if(shield)await safetyRaise();try{await horizon.request(i%2?'move right 0.45 --sprint':'move left 0.45 --sprint',4500);}catch(_){}}
    last=d;
  }
  await safetyRelease();
  let st,rows;try{st=await safetyState();rows=await safetyEntities();}catch(_){return false;}
  const p=safetyVitals(st).pos,near=rows.filter(e=>e.type.includes('creeper')).sort((a,b)=>safetyDist(p,a.pos)-safetyDist(p,b.pos))[0];
  if(!near||(near.pos&&safetyDist(p,near.pos)>9)){oreJobLog('تم إبعاد الكريبر؛ استئناف التعدين.');return true;}
  oreJobLog('الكريبر ما زال قريبًا؛ تعليق التعدين مؤقتًا وإعادة الفحص تلقائيًا.');return false;
};
const safetySkeleton=async(mob)=>{
  if(!mob.id)return false;
  const shield=await safetyShield();await safetySword();
  if(!shield){oreJobLog('سكيلتون قريب ولا يوجد شيلد؛ لن يندفع اللاعب نحوه.');return false;}
  try{await horizon.request('look-at entity '+mob.id+' --over 0.2',7000);}catch(_){}
  let old=[];try{old=(await safetyEntities()).filter(e=>e.type.includes('arrow')).map(e=>e.id||JSON.stringify(e.pos));}catch(_){}
  await safetyRaise();oreJobLog('سكيلتون: الشيلد مرفوع؛ انتظار السهم قبل الهجوم.');
  let fired=false;
  for(let i=0;i<12&&!oreJob.cancel;i++){await safetyWait(250);let rows=[];try{rows=await safetyEntities();}catch(_){continue;}if(rows.some(e=>e.type.includes('arrow')&&!old.includes(e.id||JSON.stringify(e.pos)))){fired=true;break;}}
  if(!fired){await safetyRelease();return false;}
  await safetyWait(450);
  for(let i=0;i<4&&!oreJob.cancel;i++){
    await safetyRaise();
    try{await horizon.request('move forward 0.4 --sprint --jump',4000);}catch(_){}
    await safetyRelease();
    try{await horizon.request('attack '+mob.id,6500);}catch(_){}
    await safetyWait(180);let rows=[];try{rows=await safetyEntities();}catch(_){}
    if(!rows.some(e=>e.id===mob.id&&e.type.includes('skeleton'))){oreJobLog('اختفى السكيلتون بعد الهجوم.');return true;}
    await safetyRaise();await safetyWait(260);await safetyRelease();
  }
  oreJobLog('السكيلتون ما زال قريبًا؛ يستمر الصد ويُعلّق التعدين.');return false;
};
const safetyMelee=async(mob)=>{
  if(!mob.id)return false;
  const shield=await safetyShield(),sword=await safetySword();
  if(!sword){oreJobLog('مخلوق عدائي قريب ولا يوجد سيف؛ تعليق التعدين.');return false;}
  try{await horizon.request('look-at entity '+mob.id+' --over 0.2',6000);}catch(_){}
  if(shield)await safetyRaise();
  try{await horizon.request('move forward 0.35',4000);}catch(_){}
  for(let i=0;i<6&&!oreJob.cancel;i++){
    if(shield)await safetyRaise();
    try{await horizon.request('jump',3000);}catch(_){}
    try{await horizon.request('attack '+mob.id,6500);}catch(_){}
    await safetyWait(170);let rows=[];try{rows=await safetyEntities();}catch(_){}
    if(!rows.some(e=>e.id===mob.id)){await safetyRelease();oreJobLog('تم إسقاط '+mob.type+'؛ اختفى من الرصد.');return true;}
    const st=await safetyState(),hp=safetyVitals(st).hp;
    if(hp!=null&&hp<=8){await safetyRelease();return false;}
    if(shield){await safetyRaise();await safetyWait(250);}
  }
  await safetyRelease();
  oreJobLog('المخلوق لا يزال قريبًا؛ تأجيل التعدين وإعادة الدفاع.');return false;
};
const safetyLowHealth=async(state,threat)=>{
  const v=safetyVitals(state),shield=await safetyShield();
  oreJobLog('الصحة منخفضة ('+(v.hp==null?'؟':v.hp)+')؛ انسحاب وحاجز وطعام.');
  if(threat&&threat.id){try{await horizon.request('look-at entity '+threat.id+' --over 0.2',6000);}catch(_){}
  }
  if(shield)await safetyRaise();try{await horizon.request('move back 0.75 --sprint',5000);}catch(_){}
  await safetyRelease();try{const current=await safetyState();await safetyBarrier(current,threat);}catch(_){}
  const food=await safetyFood(v.hp,v.food);
  if(food){try{await horizon.request('use-item --hold 1.8',3500);await safetyWait(450);const after=safetyVitals(await safetyState());oreJobLog('أكل '+food+'؛ الصحة '+(after.hp??'؟')+' والجوع '+(after.food??'؟')+'.');}catch(error){oreJobLog('تعذر استخدام الطعام '+food+': '+error.message);}}
  else oreJobLog('لا يوجد طعام ظاهر؛ التعدين يظل معلّقًا حتى تتحسن الصحة.');
  const after=safetyVitals(await safetyState());return after.hp!=null&&after.hp>10;
};
let safetyLastHp=null,safetyLastError='';
const autoSafetyCheck=async()=>{
  if(oreJob.cancel)return false;
  if(!safetyGuardian.enabled)return true;
  if(safetyGuardian.intervening||safetyGuardian.dangerActive)return false;
  const result=await guardTick();
  return Boolean(result&&result.safe&&!safetyGuardian.intervening&&!safetyGuardian.dangerActive);
};const safetyOpenSide=async(x,z,y,dx,dz)=>{
  const sx=-dz,sz=dx;
  for(const side of [1,-1]){
    const low=[x+sx*side,y,z+sz*side],high=[low[0],y+1,low[2]],floor=[low[0],y-1,low[2]];
    let a,b,f;try{a=await readTunnelBlock(low);b=await readTunnelBlock(high);f=await readTunnelBlock(floor);}catch(_){continue;}
    if(dangerousBlock(a)||dangerousBlock(b)||!supportBlocks.has(f.replace(/^minecraft:/,'')))continue;
    if(a!=='minecraft:air'&&a!=='air'&&!tunnelSolidBlocks.has(a.replace(/^minecraft:/,'')))continue;
    if(b!=='minecraft:air'&&b!=='air'&&!tunnelSolidBlocks.has(b.replace(/^minecraft:/,'')))continue;
    if(!await safetyPick())continue;
    let ok=true;for(const pair of [[low,a],[high,b]]){if(pair[1]==='minecraft:air'||pair[1]==='air')continue;try{if(!await safetyPick())throw new Error('لا توجد بيكاكس جاهزة قبل فتح الممر الجانبي.');await horizon.request('look-at block '+pair[0].join(' '),6000);await horizon.request('break '+pair[0].join(' ')+' --timeout 8',10000);const t=await readTunnelBlock(pair[0]);if(t!=='minecraft:air'&&t!=='air'){ok=false;break;}}catch(_){ok=false;break;}}
    if(!ok)continue;
    try{await horizon.request('goto '+(low[0]+0.5)+' '+y+' '+(low[2]+0.5)+' --near 0.35 --timeout 10',13000);}catch(_){continue;}
    const p=safetyVitals(await safetyState()).pos;if(!p||dist(p,[x+0.5,y,z+0.5])<0.45)continue;
    try{await horizon.request('turn '+(side*90)+' 0 --over 0.2',5000);}catch(_){continue;}
    const turned=await safetyState(),yaw=Number((turned.player&&turned.player.yaw)??turned.yaw);
    if(!Number.isFinite(yaw))continue;
    tunnelVisited.add(low.join(','));oreJobLog('تم فتح ممر جانبي حول اللافا وتوجيه النفق إليه؛ متابعة التعدين بمحاذاتها.');return true;
  }
  return false;
};
const safetyHandleLava=async(next,upper,y,dx,dz)=>{
  const sx=-dz,sz=dx,points=[next,upper,[next[0],y+2,next[2]],[next[0]+dx,y,next[2]+dz],[next[0]+2*dx,y,next[2]+2*dz],[next[0]+sx,y,next[2]+sz],[next[0]-sx,y,next[2]-sz]];
  const ids=[];for(const pos of points){try{ids.push(await readTunnelBlock(pos));}catch(_){ids.push(null);}}
  const lava=ids.filter(id=>id&&id.includes('lava'));if(!lava.length)return false;
  oreJobLog('لافا أمام الطريق؛ فحص حجم المجرى قبل المرور.');
  if(lava.length>2&&await safetyOpenSide(next[0]-dx,next[2]-dz,y,dx,dz))return true;
  const lower=ids[0]&&ids[0].includes('lava'),upperLava=ids[1]&&ids[1].includes('lava');
  if(lower&&!upperLava){
    const block=await safetyBlock();
    if(block&&await safetyTrySealLava(next,block).catch(()=>false)){
      const head=await readTunnelBlock(upper),roof=await readTunnelBlock([upper[0],y+2,upper[2]]),floor=await readTunnelBlock([next[0],y-1,next[2]]);
      if((head==='minecraft:air'||head==='air')&&(roof==='minecraft:air'||roof==='air')&&supportBlocks.has(floor.replace(/^minecraft:/,''))){
        try{await horizon.request('goto '+(next[0]+0.5)+' '+(y+1)+' '+(next[2]+0.5)+' --near 0.35 --timeout 9',12000);const p=safetyVitals(await safetyState()).pos;if(p&&p[1]>=y+0.65){oreJobLog('تم استبدال كتلة اللافا ببلوك '+block+' والتحقق من السقف والأرضية قبل العبور.');return true;}}catch(_){}
      }
    }
  }
  const st=await safetyState(),dimension=String(st.dimension||(st.world&&st.world.dimension)||'').toLowerCase();
  if(dimension&&!dimension.includes('nether')){
    const inv=await safetyInv();
    if(safetyCount(inv,'water_bucket')>0&&await safetySelect('water_bucket')){
      try{
        await horizon.request('look-at block '+(lower?next:upper).join(' '),6000);
        await horizon.request('use-item --hold 0.35',3500);await safetyWait(650);
        const check=[];for(const pos of points){try{check.push(await readTunnelBlock(pos));}catch(_){check.push(null);}}
        if(!check.some(id=>id&&id.includes('lava'))){
          let lo=await readTunnelBlock(next),hi=await readTunnelBlock(upper);
          if(lo.includes('obsidian')||lo.includes('cobblestone')){
            const pick=await safetyPick();
            if(pick&&(!lo.includes('obsidian')||pick.includes('diamond')||pick.includes('netherite'))){try{await horizon.request('look-at block '+next.join(' '),6000);await horizon.request('break '+next.join(' ')+' --timeout 12',14000);}catch(_){}}
          }
          lo=await readTunnelBlock(next);hi=await readTunnelBlock(upper);
          if((lo==='minecraft:air'||lo==='air')&&(hi==='minecraft:air'||hi==='air')){oreJobLog('الماء أزال اللافا وأصبحت خانتا القدم والرأس فارغتين؛ تم التحقق قبل استكمال النفق.');return true;}
          if(lo.includes('water')||hi.includes('water'))oreJobLog('اللافا اختفت لكن الماء ما زال يشغل ممر الحركة؛ لن يدخل اللاعب الماء وسيحاول المسار الجانبي.');
        }
      }catch(error){oreJobLog('الماء لم ينتج طريقًا مؤكدًا: '+error.message);}
    }
  }
  if(await safetyOpenSide(next[0]-dx,next[2]-dz,y,dx,dz))return true;
  oreJobLog('لا يوجد عبور آمن مؤكد حول اللافا؛ تعليق الحفر عندها وإعادة المحاولة لاحقًا.');return false;
};
const exploreTunnel=async()=>{
  if(!await autoSafetyCheck())return false;
  const st=await safetyState(),v=safetyVitals(st),p=v.pos,pl=v.p,yaw=Number(pl.yaw??pl.rotation_yaw??st.yaw??st.rotation_yaw);
  if(!p||!Number.isFinite(yaw))throw new Error('لا يمكن تحديد موقع اللاعب واتجاهه.');
  const rad=yaw*Math.PI/180,dx=Math.round(-Math.sin(rad)),dz=Math.round(Math.cos(rad));
  if(Math.abs(dx)+Math.abs(dz)!==1)throw new Error('اتجاه النفق غير صالح.');
  const y=Math.floor(p[1]),x=Math.floor(p[0]),z=Math.floor(p[2]),next=[x+dx,y,z+dz],upper=[x+dx,y+1,z+dz],roof=[x+dx,y+2,z+dz],key=next.join(',');
  if(tunnelVisited.has(key))return await safetyOpenSide(x,z,y,dx,dz);
  const low=await readTunnelBlock(next),high=await readTunnelBlock(upper),top=await readTunnelBlock(roof);
  if(low.includes('lava')||high.includes('lava'))return await safetyHandleLava(next,upper,y,dx,dz);
  if(dangerousBlock(low)||dangerousBlock(high)||dangerousBlock(top))throw new Error('تم رصد ماء أو بلوك خطر أمام النفق؛ الحماية منعت التقدم.');
  if(low!=='minecraft:air'&&low!=='air'&&!tunnelSolidBlocks.has(low.replace(/^minecraft:/,'')))throw new Error('بلوك غير معروف أمام النفق؛ لن يتم كسره.');
  if(high!=='minecraft:air'&&high!=='air'&&!tunnelSolidBlocks.has(high.replace(/^minecraft:/,'')))throw new Error('بلوك غير معروف في مساحة الرأس؛ لن يتم كسره.');
  if(dangerousBlock(top))throw new Error('تم رصد خطر فوق النفق؛ الحماية منعت التقدم.');
  if(!await safetyPick())throw new Error('لا توجد بيكاكس لفتح النفق.');
  for(const pair of [[next,low],[upper,high]]){
    if(pair[1]==='minecraft:air'||pair[1]==='air')continue;
    if(!await safetyPick())throw new Error('لا توجد بيكاكس جاهزة قبل حفر النفق.');
    await horizon.request('look-at block '+pair[0].join(' '),7000);
    const b=await horizon.request('break '+pair[0].join(' ')+' --timeout 8',10000);
    if(!b||b.ok!==true)throw new Error('Starling لم يؤكد إزالة بلوك النفق.');
    const after=await readTunnelBlock(pair[0]);if(after!=='minecraft:air'&&after!=='air')throw new Error('لم يتم تفريغ ممر النفق بالكامل.');
  }
  if(!await autoSafetyCheck())return false;
  await horizon.request('goto '+(next[0]+0.5)+' '+y+' '+(next[2]+0.5)+' --near 0.25 --timeout 10',13000);
  const afterState=await safetyState(),after=safetyVitals(afterState).pos;if(!after||dist(after,p)<0.35)throw new Error('لم يتقدم اللاعب داخل النفق؛ لن يكرر نفس المقطع.');
  if(!await autoSafetyCheck())return false;
  tunnelVisited.add(key);oreJobLog('استكشاف تلقائي: تم فتح مقطع نفق جديد، وسيعاد البحث عن الخامات.');return true;
};

const safePathOreBlocks=new Set(['coal_ore','deepslate_coal_ore','iron_ore','deepslate_iron_ore','copper_ore','deepslate_copper_ore','gold_ore','deepslate_gold_ore','redstone_ore','deepslate_redstone_ore','lapis_ore','deepslate_lapis_ore','diamond_ore','deepslate_diamond_ore','emerald_ore','deepslate_emerald_ore','nether_quartz_ore','nether_gold_ore','ancient_debris']);

const oreHazardousId=id=>/(?:^|:)(?:lava|water|fire|soul_fire|campfire|soul_campfire|magma_block|powder_snow|sand|red_sand|gravel|suspicious_sand|suspicious_gravel|pointed_dripstone|tnt|spawner|cactus|sweet_berry_bush|end_portal|nether_portal)(?:$|\[)/i.test(String(id||''));
const oreInspectSafeColumn=async(pos)=>{
  for(let dy=1;dy<=8;dy++){
    let check;
    try{check=await horizon.request('block '+pos[0]+' '+(pos[1]+dy)+' '+pos[2],7000);}catch(error){return {ok:false,reason:'تعذر فحص السقف: '+error.message};}
    const id=String(check&&(check.block||check.state)||'').toLowerCase();
    if(!check||check.loaded!==true||!id)return {ok:false,reason:'السقف غير محمّل أو غير معروف.'};
    if(oreHazardousId(id))return {ok:false,reason:'يوجد بلوك خطر فوق الخام عند '+pos[0]+','+(pos[1]+dy)+','+pos[2]+': '+id};
  }
  return {ok:true};
};
const oreInspectSafeBlocker=async(pos)=>{
  for(const [dx,dy,dz] of [[0,1,0],[0,2,0],[0,3,0],[0,4,0],[0,5,0],[0,6,0],[0,7,0],[0,8,0],[0,-1,0],[1,0,0],[-1,0,0],[0,0,1],[0,0,-1]]){
    let check;
    try{check=await horizon.request('block '+(pos[0]+dx)+' '+(pos[1]+dy)+' '+(pos[2]+dz),7000);}
    catch(error){return {ok:false,reason:'فشل فحص جوار الحاجب: '+error.message};}
    const id=String(check&&(check.block||check.state)||'').toLowerCase();
    if(!check||check.loaded!==true||!id)return {ok:false,reason:'جوار الحاجب غير محمّل أو مجهول.'};
    if(oreHazardousId(id))return {ok:false,reason:'حاجب ملاصق لخطر '+id+'؛ لن يتم كسره.'};
    if(dx===0&&dy===-1&&dz===0&&guardAirBlock(id))return {ok:false,reason:'لا يوجد دعم صلب أسفل الحاجب؛ لن أفتح حفرة غير مؤكدة.'};
  }
  return {ok:true};
};
const easeLookAtBlock=async(blockPos,knownPlayerPos,overSeconds)=>{
  let state;
  try{state=await horizon.request('state',9000);}catch(_){state=null;}
  const player=state&&state.player||{};
  const currentPos=player.position||knownPlayerPos;
  const yawRaw=player.yaw??(state&&state.yaw)??(state&&state.rotation_yaw)??player.rotation_yaw;
  const pitchRaw=player.pitch??(state&&state.pitch)??(state&&state.rotation_pitch)??player.rotation_pitch;
  const yaw=Number(yawRaw),pitch=Number(pitchRaw);
  if(Array.isArray(currentPos)&&currentPos.length===3&&Number.isFinite(yaw)&&Number.isFinite(pitch)){
    const dx=Number(blockPos[0])+0.5-Number(currentPos[0]);
    const dy=Number(blockPos[1])+0.5-(Number(currentPos[1])+1.62);
    const dz=Number(blockPos[2])+0.5-Number(currentPos[2]);
    const targetYaw=Math.atan2(-dx,dz)*180/Math.PI;
    const targetPitch=Math.max(-89,Math.min(89,-Math.atan2(dy,Math.hypot(dx,dz))*180/Math.PI));
    const deltaYaw=((targetYaw-yaw+540)%360)-180;
    const deltaPitch=targetPitch-pitch;
    if(Number.isFinite(deltaYaw)&&Number.isFinite(deltaPitch)&&
       (Math.abs(deltaYaw)>0.25||Math.abs(deltaPitch)>0.25)){
      await horizon.request('turn '+deltaYaw.toFixed(2)+' '+deltaPitch.toFixed(2)+' --over '+overSeconds,9000);
    }
  }
  return horizon.request('look-at block '+blockPos[0]+' '+blockPos[1]+' '+blockPos[2],9000);
};
const aimAtVisibleOre=async(targetPos,initialPlayerPos,targetPick,inventory)=>{
  let playerPos=initialPlayerPos;
  const targetSafety=await oreInspectSafeColumn(targetPos);
  if(!targetSafety.ok){oreJobLog('تخطي الخام '+targetPos.join(',')+' لأن '+targetSafety.reason);return false;}
  for(let attempt=0;attempt<=9;attempt++){
    if(oreJob.cancel)return false;
    try{
      await easeLookAtBlock(targetPos,playerPos,0.45);
      return true;
    }catch(error){
      const message=String(error&&error.message||error);
      const match=/no face of block \[(-?\d+),\s*(-?\d+),\s*(-?\d+)\] is visible from here:\s*(minecraft:[a-z0-9_]+) at \[(-?\d+),\s*(-?\d+),\s*(-?\d+)\] is in the way/i.exec(message);
      if(!match){
        oreJobLog('رفض الخام: Starling لم يحدد حاجبًا مباشرًا يمكن فحصه؛ '+message);
        return false;
      }
      const reportedTarget=[Number(match[1]),Number(match[2]),Number(match[3])];
      const blocker=[Number(match[5]),Number(match[6]),Number(match[7])];
      const blockerId=match[4].toLowerCase();
      if(reportedTarget.some((value,index)=>value!==targetPos[index])){
        oreJobLog('رفض الخام: رسالة الحجب لا تطابق إحداثيات الهدف.');
        return false;
      }
      if(attempt===9){
        oreJobLog('رفض الخام: توجد أكثر من 9 عوائق مباشرة؛ سيتم تغيير المسار بدل الحفر الطويل الأعمى.');
        return false;
      }
      const playerCell=playerPos.map(value=>Math.floor(Number(value)));
      const blockerDistance=dist(playerPos,[blocker[0]+0.5,blocker[1]+0.5,blocker[2]+0.5]);
      const blockerName=blockerId.slice('minecraft:'.length);
      if(!safePathBlocks.has(blockerName)||
         blocker.every((value,index)=>value===playerCell[index])||
         blocker[1]<playerCell[1]-1||
         (blocker[1]===playerCell[1]-1&&blocker[0]===playerCell[0]&&blocker[2]===playerCell[2])||
         !Number.isFinite(blockerDistance)||blockerDistance>4.5){
        oreJobLog('رفض تكسير الحاجب '+blockerId+' عند '+blocker.join(',')+'؛ ليس بلوكًا طبيعيًا آمنًا أو قريبًا بما يكفي.');
        return false;
      }
      let inspection;
      try{inspection=await horizon.request('block '+blocker.join(' '),7000);}
      catch(checkError){
        oreJobLog('لم أتمكن من فحص الحاجب '+blocker.join(',')+'؛ لن أكسره: '+checkError.message);
        return false;
      }
      const actualBlock=String(inspection&&(inspection.block||inspection.state)||'').toLowerCase();
      if(!inspection||inspection.loaded!==true||actualBlock!==blockerId){
        oreJobLog('رفض تكسير الحاجب: نتيجة الفحص لا تطابق ما أبلغ به Starling عند '+blocker.join(',')+'.');
        return false;
      }
      const blockerSafety=await oreInspectSafeBlocker(blocker);
      if(!blockerSafety.ok){oreJobLog('لن أكسر الحاجب '+blockerId+' عند '+blocker.join(',')+': '+blockerSafety.reason);return false;}
      const targetSafetyNow=await oreInspectSafeColumn(targetPos);
      if(!targetSafetyNow.ok){oreJobLog('توقف الوصول إلى الخام: '+targetSafetyNow.reason);return false;}
      if(!await autoSafetyCheck()){oreJobLog('الحماية أوقفت إزالة الحاجب بسبب خطر قريب.');return false;}
      const blockerTier=minTier(blockerName),blockerRank=ranks[blockerTier]||1;
      const dirtLike=/dirt|grass|podzol|mycelium|clay|mud|moss_block|rooted_dirt/.test(blockerName);
      const shovel=dirtLike?['netherite','diamond','iron','stone','golden','wooden'].find(tool=>Number((inventory.counts||{})['minecraft:'+tool+'_shovel']||0)>0):'';
      const blockerTool=shovel?shovel:['netherite','diamond','iron','copper','stone','wooden'].find(tool=>(ranks[tool]||0)>=blockerRank&&Number((inventory.counts||{})['minecraft:'+tool+'_pickaxe']||0)>0);
      const blockerItem=blockerTool?blockerTool+(shovel?'_shovel':'_pickaxe'):'';
      if(!blockerTool){
        oreJobLog('لا توجد أداة مناسبة لكسر الحاجب '+blockerId+'؛ لن أكسره باليد.');
        return false;
      }
      const targetPickItem=targetPick+'_pickaxe';
      if(blockerItem!==targetPickItem){
        if(!await safetySelect(blockerItem)){
          oreJobLog('تعذر تجهيز أداة مناسبة للحاجب '+blockerId+' من الشريط أو الحقيبة؛ لن يتم تكسيره باليد.');
          return false;
        }
      }
      try{
        await easeLookAtBlock(blocker,playerPos,0.30);
      }catch(aimError){
        oreJobLog('تعذر توجيه النظر إلى الحاجب '+blockerId+' بسلاسة؛ لن أكسره: '+aimError.message);
        return false;
      }
      try{
        await horizon.request('break '+blocker.join(' ')+' --timeout 8',11000);
      }catch(breakError){
        oreJobLog('فشل إزالة الحاجب المؤكد '+blockerId+' عند '+blocker.join(',')+': '+breakError.message);
        return false;
      }finally{
        if(blockerItem!==targetPickItem){
          if(!await safetySelect(targetPickItem))oreJobLog('تحذير: تعذر إعادة تجهيز بيكاكس الخام الهدف من الحقيبة.');
        }
      }
      let verification;
      try{verification=await horizon.request('block '+blocker.join(' '),7000);}
      catch(verifyError){
        oreJobLog('تعذر التأكد من إزالة الحاجب عند '+blocker.join(',')+'؛ إيقاف محاولة الخام.');
        return false;
      }
      const afterBlock=String(verification&&(verification.block||verification.state)||'').toLowerCase();
      if(!verification||verification.loaded!==true||afterBlock!=='minecraft:air'){
        oreJobLog('لم يتأكد تحول الحاجب إلى هواء عند '+blocker.join(',')+'؛ لن أحاول كسر الخام.');
        return false;
      }
      oreJobLog('أزيل حاجب مباشر محدد من Starling بعد فحصه: '+blockerId+' عند '+blocker.join(',')+'.');
      try{
        const refreshed=await horizon.request('state',9000);
        const updated=refreshed&&refreshed.player&&refreshed.player.position;
        if(Array.isArray(updated)&&updated.length===3&&updated.every(value=>Number.isFinite(Number(value))))playerPos=updated.map(Number);
      }catch(_){}
    }
  }
  return false;
};
const minTier=o=>o==='ancient_debris'?'diamond':(['iron_ore','deepslate_iron_ore','gold_ore','deepslate_gold_ore','redstone_ore','deepslate_redstone_ore','lapis_ore','deepslate_lapis_ore','diamond_ore','deepslate_diamond_ore','emerald_ore','deepslate_emerald_ore'].includes(o)?'iron':(['copper_ore','deepslate_copper_ore'].includes(o)?'stone':'wooden'));
const ranks={wooden:1,stone:2,copper:2,iron:3,diamond:4,netherite:5};
try{const initial=await horizon.request('state',9000);if(String(initial.gamemode||initial.game_mode||'').toLowerCase()!=='survival')throw new Error('حوّل العالم إلى Survival قبل التعدين.');
for(const task of ores){if(oreJob.cancel)break;const ore=task.ore,out='minecraft:'+ORE_OUTPUT_ITEMS[ore],wanted=task.quantity;let inv=await horizon.request('inventory',9000);const baseline=Number((inv.counts||{})[out]||0);oreJobLog('بدء '+ore+'؛ المطلوب '+wanted+' من '+out+'؛ الموجود '+baseline+'.');
const tier=minTier(ore),pick=['netherite','diamond','iron','copper','stone','wooden'].find(t=>ranks[t]>=ranks[tier]&&Number((inv.counts||{})['minecraft:'+t+'_pickaxe']||0)>0);if(!pick){oreJobLog('تخطي '+ore+': لا توجد بيكاكس مناسبة '+tier+'.');continue;}if(!await safetySelect(pick+'_pickaxe')){oreJobLog('تعذر تجهيز بيكاكس '+pick+' من الحقيبة أو الشريط السريع؛ تخطي هذا النوع.');continue;}let failures=0,blocks=0;const rejectedTargets=new Set();
while(!oreJob.cancel&&Number((inv.counts||{})[out]||0)-baseline<wanted&&blocks<1500){if(safetyGuardian.intervening||safetyGuardian.dangerActive){await safetyWait(500);continue;}if(!await autoSafetyCheck()){await safetyWait(850);continue;}inv=await horizon.request('inventory',9000);const current=Number((inv.counts||{})[out]||0);if(current-baseline>=wanted)break;let found;try{found=await horizon.request('find-block minecraft:'+ore+' 32',12000);}catch(e){oreJobLog('تعذر البحث عن '+ore+': '+e.message);break;}const beforeState=await horizon.request('state',9000),from=beforeState.player&&beforeState.player.position;
if(!Array.isArray(from)||from.length!==3){oreJobLog('تعذر قراءة موقع اللاعب؛ إيقاف اختيار الطريق.');break;}
const candidates=(Array.isArray(found.nearest)?found.nearest:[])
  .filter(v=>v&&Array.isArray(v.pos)&&v.pos.length===3)
  .map(v=>({pos:v.pos.map(Number)}))
  .filter(v=>v.pos.every(Number.isFinite))
  .map(v=>({...v,distance:dist(from,v.pos)}))
  .filter(v=>Number.isFinite(v.distance)&&v.distance<=32&&!rejectedTargets.has(v.pos.join(',')))
  .sort((a,b)=>a.distance-b.distance);
if(!candidates.length){oreJobLog('لا توجد خامات قابلة للوصول في النطاق المحمّل؛ بدء الاستكشاف بدل إيقاف المهمة.');await exploreTunnel();continue;}
let pos=null,to=from,d0=Infinity,d1=Infinity;
for(const candidate of candidates.slice(0,12)){
  if(oreJob.cancel)break;
  const candidateStart=await horizon.request('state',9000);
  const candidateFrom=candidateStart.player&&candidateStart.player.position;
  if(!Array.isArray(candidateFrom)||candidateFrom.length!==3){oreJobLog('تعذر تحديث موقع اللاعب أثناء تقييم الطريق.');break;}
  const startDistance=dist(candidateFrom,candidate.pos);
  let endPosition=candidateFrom,endDistance=startDistance;
  if(startDistance>4.5){
    oreJobLog('تقييم أقرب خام عند '+candidate.pos.join(',')+'؛ المسافة '+startDistance.toFixed(1)+' بلوك.');
    const refreshOreDistance=async()=>{
      const fresh=await horizon.request('state',9000);
      const p=fresh&&fresh.player&&fresh.player.position;
      if(!Array.isArray(p)||p.length!==3||!p.every(value=>Number.isFinite(Number(value))))throw new Error('تعذر قراءة موقع اللاعب بعد محاولة المسار.');
      endPosition=p.map(Number);
      endDistance=dist(endPosition,candidate.pos);
    };
    try{
      if(!await autoSafetyCheck()){rejectedTargets.add(candidate.pos.join(','));continue;}
      await horizon.request('goto '+candidate.pos[0]+' '+candidate.pos[1]+' '+candidate.pos[2]+' --near 1.0 --timeout 35',40000);
      if(!await autoSafetyCheck()){rejectedTargets.add(candidate.pos.join(','));continue;}
      await refreshOreDistance();
    }catch(e){
      if(safetyGuardian.intervening||safetyGuardian.dangerActive){await safetyWait(500);continue;}
      oreJobLog('المسار المباشر لم يصل للخام: '+e.message+'؛ فحص الحاجب المباشر وتجربة مداخل قريبة.');
      try{await refreshOreDistance();}catch(stateError){oreJobLog(stateError.message);break;}
      if(oreJob.cancel)break;
      let clearedDirectBlockers=false;
      try{clearedDirectBlockers=await aimAtVisibleOre(candidate.pos,endPosition,pick,inv);}
      catch(aimError){oreJobLog('تعذر فحص الحاجب المباشر: '+aimError.message);}
      if(oreJob.cancel)break;
      try{await refreshOreDistance();}catch(_){}
      if(clearedDirectBlockers&&endDistance>4.5){
        try{
          if(!await autoSafetyCheck())continue;
          oreJobLog('تمت إزالة الحواجب المباشرة المؤكدة؛ إعادة تجربة المسار.');
          await horizon.request('goto '+candidate.pos[0]+' '+candidate.pos[1]+' '+candidate.pos[2]+' --near 1.0 --timeout 35',40000);
          if(safetyGuardian.intervening||safetyGuardian.dangerActive)continue;
          await refreshOreDistance();
        }catch(retryError){
          oreJobLog('ما زال المسار المباشر غير متاح: '+retryError.message);
          try{await refreshOreDistance();}catch(_){}
        }
      }
    }
    if(oreJob.cancel)break;
    if(endDistance>4.5){
      const approaches=[
        [candidate.pos[0]+1,candidate.pos[1],candidate.pos[2]],
        [candidate.pos[0]-1,candidate.pos[1],candidate.pos[2]],
        [candidate.pos[0],candidate.pos[1],candidate.pos[2]+1],
        [candidate.pos[0],candidate.pos[1],candidate.pos[2]-1],
        [candidate.pos[0]+1,candidate.pos[1]+1,candidate.pos[2]],
        [candidate.pos[0]-1,candidate.pos[1]+1,candidate.pos[2]],
        [candidate.pos[0],candidate.pos[1]+1,candidate.pos[2]+1],
        [candidate.pos[0],candidate.pos[1]+1,candidate.pos[2]-1]
      ].sort((a,b)=>dist(endPosition,a)-dist(endPosition,b));
      for(const approach of approaches){
        if(oreJob.cancel||endDistance<=4.5||safetyGuardian.intervening||safetyGuardian.dangerActive)break;
        if(!await autoSafetyCheck())break;
        try{
          oreJobLog('تجربة نقطة وقوف بجانب الخام عند '+approach.join(',')+'.');
          await horizon.request('goto '+approach[0]+' '+approach[1]+' '+approach[2]+' --near 0.8 --timeout 24',29000);
          if(safetyGuardian.intervening||safetyGuardian.dangerActive)break;
          await refreshOreDistance();
        }catch(approachError){
          if(safetyGuardian.intervening||safetyGuardian.dangerActive)break;
          oreJobLog('نقطة الوقوف '+approach.join(',')+' غير قابلة للوصول: '+approachError.message);
          try{await refreshOreDistance();}catch(_){}
        }
      }
    }
    if(endDistance>=startDistance-0.2&&endDistance>4.5){
      oreJobLog('لم يتحقق تقدم آمن نحو الخام بعد تجربة المسار المباشر ونقاط الوقوف الأربع؛ تخطي الهدف دون تكسير عشوائي.');
      rejectedTargets.add(candidate.pos.join(','));
      continue;
    }
  }
  if(endDistance>4.5){
    oreJobLog('الخام ما زال خارج مدى التكسير ('+endDistance.toFixed(1)+' بلوك)؛ لن نكسر أي بلوك للوصول إليه.');
    rejectedTargets.add(candidate.pos.join(','));
    continue;
  }
  let aimOk=await aimAtVisibleOre(candidate.pos,endPosition,pick,inv);
  if(!aimOk&&!oreJob.cancel&&!safetyGuardian.intervening&&!safetyGuardian.dangerActive){
    const stanceYs=endPosition[1]>candidate.pos[1]+0.35
      ?[candidate.pos[1]+1,candidate.pos[1]]
      :[candidate.pos[1],candidate.pos[1]+1];
    const alternate=[];
    for(const standY of stanceYs){
      alternate.push(
        [candidate.pos[0]+1,standY,candidate.pos[2]],
        [candidate.pos[0]-1,standY,candidate.pos[2]],
        [candidate.pos[0],standY,candidate.pos[2]+1],
        [candidate.pos[0],standY,candidate.pos[2]-1]
      );
    }
    alternate.sort((a,b)=>dist(endPosition,a)-dist(endPosition,b));
    for(const stand of alternate.slice(0,4)){
      if(oreJob.cancel||safetyGuardian.intervening||safetyGuardian.dangerActive)break;
      try{
        if(!await autoSafetyCheck())break;
        oreJobLog('تغيير زاوية الوصول إلى الخام عبر موضع قدم '+stand.join(',')+'.');
        await horizon.request('goto '+(stand[0]+0.5)+' '+stand[1]+' '+(stand[2]+0.5)+' --near 0.35 --sprint --timeout 14',17000);
        await refreshOreDistance();
        if(endDistance<=4.5)aimOk=await aimAtVisibleOre(candidate.pos,endPosition,pick,inv);
        if(aimOk)break;
      }catch(standError){
        oreJobLog('زاوية الوصول البديلة لم تنجح: '+standError.message);
      }
    }
  }
  if(!aimOk){
    oreJobLog('تم رفض الهدف '+candidate.pos.join(',')+' بعد تجربة زوايا الوقوف العادية والعلوية؛ تجربة هدف آخر.');
    rejectedTargets.add(candidate.pos.join(','));
    continue;
  }
  pos=candidate.pos;to=endPosition;d0=startDistance;d1=endDistance;
  oreJobLog('تم التحقق من مسار الخام وظهور وجهه؛ المسافة الآن '+d1.toFixed(2)+' بلوك.');
  break;
}
if(oreJob.cancel)break;
if(!pos){
  failures++;
  oreJobLog('لم تنجح مسارات أقرب الأهداف؛ سأفتح مقطع استكشاف جديد بدل إنهاء التعدين.');
  await exploreTunnel();
  continue;
}
if(oreJob.cancel)break;if(!await autoSafetyCheck()){await safetyWait(850);continue;}if(!await safetySelect(pick+'_pickaxe')){oreJobLog('تعذر إعادة تجهيز البيكاكس قبل تكسير الخام؛ تم تخطي الهدف بدل استخدام أداة خاطئة.');rejectedTargets.add(pos.join(','));continue;}let broken;try{broken=await horizon.request('break '+pos[0]+' '+pos[1]+' '+pos[2]+' --timeout 10',13000);}catch(e){oreJobLog('فشل التكسير: '+e.message);rejectedTargets.add(pos.join(','));failures++;continue;}if(!broken||broken.ok!==true||broken.block!=='minecraft:air'){oreJobLog('Starling لم يؤكد كسر الخام؛ تخطيه.');rejectedTargets.add(pos.join(','));failures++;continue;}blocks++;
const normalizeItem=value=>{
  if(typeof value==='string')return value.toLowerCase();
  if(!value||typeof value!=='object')return '';
  return String(value.id||value.item||value.name||value.identifier||value.key||'').toLowerCase();
};
const itemOfDrop=drop=>{
  if(!drop||typeof drop!=='object')return '';
  const nested=[
    drop.item,drop.stack,drop.item_stack,drop.itemStack,drop.stack_data,
    drop.data&&drop.data.item,drop.data&&drop.data.stack,
    drop.entity&&drop.entity.item,drop.item_id,drop.itemId
  ];
  for(const value of nested){const id=normalizeItem(value);if(id&&id!=='minecraft:item')return id;}
  const direct=normalizeItem(drop.type);
  return direct==='minecraft:item'?'':direct;
};
const positionOfDrop=drop=>{
  if(!drop||typeof drop!=='object')return null;
  const value=drop.pos||drop.position||drop.block_pos||drop.blockPos||drop.location||
    (drop.data&&drop.data.position)||(drop.entity&&drop.entity.position);
  let p=Array.isArray(value)?value.slice(0,3):
    value&&typeof value==='object'?[value.x??value[0],value.y??value[1],value.z??value[2]]:
    [drop.x,drop.y,drop.z];
  p=p.map(Number);
  return p.length===3&&p.every(Number.isFinite)?p:null;
};
const matchesExpectedItem=drop=>{
  const id=itemOfDrop(drop).replace(/^minecraft:/,'');
  return id===out.replace(/^minecraft:/,'');
};
const rowsFrom=value=>Array.isArray(value)?value:
  value&&typeof value==='object'?Object.values(value).filter(v=>v&&typeof v==='object'):[];
await new Promise(resolve=>setTimeout(resolve,650));
let after=await horizon.request('inventory',9000),gained=Number((after.counts||{})[out]||0)-current;
if(gained<=0){
  let drops=[
    ...rowsFrom(broken.on_ground),...rowsFrom(broken.drops),
    ...rowsFrom(broken.dropped_items),...rowsFrom(broken.items)
  ];
  let matching=drops.filter(drop=>matchesExpectedItem(drop)&&positionOfDrop(drop));
  if(!matching.length){
    try{
      const nearby=await horizon.request('entities 10 minecraft:item',10000);
      const entities=Array.isArray(nearby)?nearby:
        rowsFrom(nearby&&nearby.entities).length?rowsFrom(nearby.entities):
        rowsFrom(nearby&&nearby.nearest).length?rowsFrom(nearby.nearest):
        rowsFrom(nearby&&nearby.items);
      matching=entities.filter(drop=>matchesExpectedItem(drop)&&positionOfDrop(drop));
    }catch(entityError){
      oreJobLog('تعذر فحص العناصر الساقطة بعد التكسير: '+entityError.message);
    }
  }
  if(matching.length){
    let stateAfterBreak;
    try{stateAfterBreak=await horizon.request('state',9000);}catch(_){stateAfterBreak=null;}
    const playerRaw=stateAfterBreak&&(stateAfterBreak.player&&stateAfterBreak.player.position||stateAfterBreak.position);
    const playerPos=Array.isArray(playerRaw)?playerRaw:
      playerRaw&&typeof playerRaw==='object'?[playerRaw.x,playerRaw.y,playerRaw.z]:null;
    for(const drop of matching.slice(0,5)){
      if(oreJob.cancel)break;
      const p=positionOfDrop(drop);
      if(!p)continue;
      if(playerPos&&playerPos.length===3&&playerPos.every(v=>Number.isFinite(Number(v)))&&dist(playerPos,p)>10){
        oreJobLog('تجاهل عنصر '+out+' لأنه أبعد من 10 بلوكات؛ لن أبدأ مسار جمع طويل.');
        continue;
      }
      try{
        oreJobLog('محاولة جمع '+out+' من موقع العنصر الساقط عند '+p.map(v=>v.toFixed(1)).join(',')+'.');
        await horizon.request('goto '+p[0]+' '+p[1]+' '+p[2]+' --near 0.8 --timeout 10',12000);
        await new Promise(resolve=>setTimeout(resolve,450));
        after=await horizon.request('inventory',9000);
        gained=Number((after.counts||{})[out]||0)-current;
        if(gained>0)break;
      }catch(pickupError){
        oreJobLog('تعذر الوصول إلى عنصر '+out+' دون تكسير عوائق: '+pickupError.message);
      }
    }
  }else{
    oreJobLog('Starling لم يرجع موقع عنصر '+out+' الساقط ضمن البيانات القريبة؛ تم فحص العناصر القريبة دون تحرك عشوائي.');
  }
}
if(gained<=0){oreJobLog('كُسر الخام لكن لم تُجمع '+out+'؛ سيتم استبعاد الهدف وإعادة البحث دون تكرار تكسيره.');rejectedTargets.add(pos.join(','));failures++;continue;}failures=0;oreJob.completed=Math.min(oreJob.total,oreJob.completed+gained);oreJobLog('كسر '+ore+' وجمع '+gained+' من '+out+'؛ التقدم '+Math.min(wanted,Number((after.counts||{})[out]||0)-baseline)+'/'+wanted+'.');inv=after;
}if(oreJob.cancel)break;const endInv=await horizon.request('inventory',9000),amount=Number((endInv.counts||{})[out]||0)-baseline;oreJobLog(amount>=wanted?'اكتملت كمية '+ore+'.':'تم إنهاء المهمة قبل الكمية المطلوبة بسبب حد الحفر أو إيقاف المستخدم؛ المجموع '+Math.max(0,amount)+'/'+wanted+'.');}
}catch(e){oreJobLog('توقف التعدين بسبب خطأ: '+e.message);}finally{try{await horizon.request('release',5000);}catch(_){}oreJob.running=false;oreJob.finished_at=new Date().toISOString();oreJobLog(oreJob.cancel?'انتهى التعدين بطلب الإيقاف.':'انتهت دورة التعدين.');}
}).catch(e=>{oreJobLog('تعذر تشغيل مهمة التعدين: '+e.message);oreJob.running=false;oreJob.finished_at=new Date().toISOString();});
});
app.post('/api/automation/ores/practical-test', async (req,res) => {
  const ore=String(req.body && req.body.ore || '');
  if(!INSPECTABLE_ORES.has(ore)) return res.status(400).json({ok:false,error:'نوع الخام غير مسموح'});
  const checks=[];
  const log=(name,ok,data)=>checks.push({name,ok,data});
  const started=Date.now();
  try {
    const result=await runControl(async()=>{
      const state=await horizon.request('state',9000);
      const mode=String(state.gamemode || state.game_mode || '').toLowerCase();
      log('قراءة حالة اللعبة',true,{gamemode:mode,position:state.player && state.player.position});
      if(mode!=='survival') throw new Error('حوّل العالم إلى Survival أولًا. الوضع الحالي: '+(mode||'غير معروف'));
      const before=await horizon.request('inventory',9000);
      const counts=before.counts || {};
      const tierRank={wooden:1,stone:2,copper:2,iron:3,diamond:4,netherite:5};
      const minimum=ore==='ancient_debris'?'diamond':
        (['iron_ore','deepslate_iron_ore','gold_ore','deepslate_gold_ore','redstone_ore','deepslate_redstone_ore','lapis_ore','deepslate_lapis_ore','diamond_ore','deepslate_diamond_ore','emerald_ore','deepslate_emerald_ore'].includes(ore)?'iron':
        (['copper_ore','deepslate_copper_ore'].includes(ore)?'stone':'wooden'));
      const candidates=['netherite','diamond','iron','copper','stone','wooden'];
      const pickaxe=candidates.find(t=>tierRank[t]>=tierRank[minimum] && Number(counts['minecraft:'+t+'_pickaxe']||0)>0);
      if(!pickaxe) throw new Error('لا توجد بيكاكس مناسبة. المطلوب على الأقل: '+minimum);
      await horizon.request('select minecraft:'+pickaxe+'_pickaxe',9000);
      log('اختيار البيكاكس',true,{item:'minecraft:'+pickaxe+'_pickaxe',minimum});
      const found=await horizon.request('find-block minecraft:'+ore+' 32',12000);
      if(!found || !Array.isArray(found.nearest) || !found.nearest.length || !Array.isArray(found.nearest[0].pos) || found.nearest[0].pos.length!==3) throw new Error('لم يرجع Starling إحداثيات خام صالحة؛ لم يبدأ التحرك أو التكسير.');
      const target=found.nearest[0], coords=target.pos.map(Number);
      if(!coords.every(Number.isFinite)) throw new Error('إحداثيات الخام غير صالحة.');
      const [x,y,z]=coords;
      log('العثور على الخام',true,{ore:'minecraft:'+ore,pos:coords,distance:target.distance});
      const MAX_ORE_TRAVEL_DISTANCE=32;
      if(!Number.isFinite(Number(target.distance)) || Number(target.distance)>MAX_ORE_TRAVEL_DISTANCE) throw new Error('الخام خارج مدى البحث الآمن ('+MAX_ORE_TRAVEL_DISTANCE+' بلوك). لم يتم التحرك أو التكسير.');
      const distance3=(a,b)=>Math.hypot(Number(a[0])-Number(b[0]),Number(a[1])-Number(b[1]),Number(a[2])-Number(b[2]));
      const startPosition=state.player && state.player.position;
      if(!Array.isArray(startPosition)||startPosition.length!==3) throw new Error('تعذر قراءة موقع اللاعب قبل الحركة.');
      const startDistance=distance3(startPosition,coords);
      let endPosition=startPosition,endDistance=startDistance,actuallyMoved=false;
      if(startDistance>4.5){
        await horizon.request('goto '+x+' '+y+' '+z+' --near 1.0 --timeout 45',50000);
        const moved=await horizon.request('state',9000);
        endPosition=moved.player && moved.player.position;
        if(!Array.isArray(endPosition)||endPosition.length!==3) throw new Error('Starling لم يرجع موقع اللاعب بعد محاولة الحركة.');
        endDistance=distance3(endPosition,coords);
        actuallyMoved=distance3(startPosition,endPosition)>0.15;
        if(endDistance>=startDistance-0.2) throw new Error('الحركة لم تُقرّب اللاعب من الخام. قبل: '+startDistance.toFixed(2)+'، بعد: '+endDistance.toFixed(2));
      }else{
        log('اللاعب قريب من الخام؛ تخطي الحركة',true,{distance:startDistance,threshold:4.5});
      }
      if(endDistance>4.5) throw new Error('اللاعب ما زال بعيدًا عن مدى تكسير الخام. المسافة الحالية: '+endDistance.toFixed(2)+' بلوك؛ أوقفت التعدين بدل محاولة كسر من بعيد.');
      log('حركة اللاعب نحو الخام',true,{from:startPosition,to:endPosition,target:coords,distance_before:Number(startDistance.toFixed(3)),distance_after:Number(endDistance.toFixed(3)),actually_moved:actuallyMoved});
      await horizon.request('look-at block '+x+' '+y+' '+z,9000);
      log('توجيه الكاميرا',true,{target:coords});
      const broken=await horizon.request('break '+x+' '+y+' '+z+' --timeout 8',11000);
      if(!broken || broken.ok!==true || broken.block!=='minecraft:air') throw new Error('Starling لم يؤكد كسر الخام فعليًا.');
      log('تكسير خام واحد',true,broken);
      let after=await horizon.request('inventory',9000);
      const getDelta=(inv)=>{const all=new Set([...Object.keys(before.counts||{}),...Object.keys(inv.counts||{})]),out={};for(const item of all){const change=Number((inv.counts||{})[item]||0)-Number((before.counts||{})[item]||0);if(change)out[item]=change;}return out;};
      let delta=getDelta(after);
      if(!Object.values(delta).some(change=>change>0)){
        const drops=Array.isArray(broken.on_ground)?broken.on_ground:[];
        const matching=drops.filter(drop=>Array.isArray(drop.pos)&&drop.pos.length===3&&drop.item&&Object.keys(broken.drops||{}).includes(drop.item));
        if(!matching.length) throw new Error('تم كسر الخام لكن Starling لم يرجع موقع العنصر الساقط؛ لا يمكن تنفيذ الجمع بأمان.');
        for(const drop of matching.slice(0,3)){
          const p=drop.pos.map(Number);
          if(!p.every(Number.isFinite)) throw new Error('إحداثيات العنصر الساقط غير صالحة.');
          await horizon.request('goto '+p[0]+' '+p[1]+' '+p[2]+' --near 0.8 --timeout 12',14000);
        }
        after=await horizon.request('inventory',9000);
        delta=getDelta(after);
      }
      if(!Object.values(delta).some(change=>change>0)) throw new Error('اللاعب لم يلتقط العنصر بعد السير إلى موقعه؛ راجع المسافة والعوائق.');
      log('جمع العناصر والتحقق من الإنفنتوري',true,{item_deltas:delta,dropped_items:broken.on_ground||[]});
      return {delta};
    });
    const passed=checks.filter(c=>c.ok).length;
    const report=['HORIZON CONTROL — PRACTICAL ORE TEST','Generated: '+new Date().toISOString(),'Ore: minecraft:'+ore,'Overall: PASS','Steps: '+passed+'/'+checks.length,'',
      ...checks.flatMap((c,i)=>[(i+1)+'. '+c.name+' — PASS','Response: '+JSON.stringify(c.data),'']),
      'Inventory changes: '+JSON.stringify(result.delta),
      'Safety: خام واحد فقط؛ أقصى مسافة انتقال 32 بلوك ضمن الكتل المحمّلة؛ مهلة الحركة 45 ثانية؛ لا توجد حلقة تعدين متكررة.'
    ].join('\\n');
    res.json({ok:true,report,checks,elapsed_ms:Date.now()-started});
  } catch(error) {
    log('إيقاف الاختبار بسبب خطأ',false,error.message);
    try { await horizon.request('release',4000); } catch (_) {}
    const report=['HORIZON CONTROL — PRACTICAL ORE TEST','Generated: '+new Date().toISOString(),'Ore: minecraft:'+ore,'Overall: FAILED','Error: '+error.message,'',
      ...checks.flatMap((c,i)=>[(i+1)+'. '+c.name+' — '+(c.ok?'PASS':'FAIL'),'Response: '+JSON.stringify(c.data),'']),
      'Safety: توقف الاختبار عند أول خطأ وتم طلب تحرير أزرار التحكم.'
    ].join('\\n');
    res.status(503).json({ok:false,error:error.message,report,checks,elapsed_ms:Date.now()-started});
  }
});

app.get('/', (_req, res) => {
  res.type('html').send(STUDIO_HTML);
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, app: 'Horizon Control', engine: 'Starling' });
});

app.get('/api/starling/status', async (_req, res) => {
  try {
    res.json({ ok: true, data: await horizon.status() });
  } catch (error) {
    res.status(503).json({ ok: false, error: error.message });
  }
});

app.get('/api/starling/overview', async (_req, res) => {
  const results = await Promise.allSettled([
    horizon.request('status'),
    horizon.request('state'),
    horizon.request('inventory')
  ]);
  const names = ['status','state','inventory'];
  const output = {};
  const errors = [];
  results.forEach((result,index) => {
    if (result.status === 'fulfilled') output[names[index]] = result.value;
    else errors.push(names[index] + ': ' + result.reason.message);
  });
  if (!output.status && !output.state && !output.inventory) {
    return res.status(503).json({ ok:false, error:errors.join(' | ') || 'Starling غير متاح' });
  }
  res.json({
    ok:true,
    ...output,
    partial: errors.length > 0,
    available: {
      status: output.status != null,
      state: output.state != null,
      inventory: output.inventory != null
    },
    warnings:errors,
    updated_at: new Date().toISOString()
  });
});

io.on('connection', socket => {
  socket.emit('horizon:ready', {
    ok: true,
    engine: 'Starling',
    interface: 'studio'
  });

  socket.on('horizon:status', async () => {
    try {
      socket.emit('horizon:result', { ok: true, data: await horizon.status() });
    } catch (error) {
      socket.emit('horizon:result', { ok: false, error: error.message });
    }
  });

  socket.on('horizon:connect', async payload => {
    try {
      const data = await horizon.connect(
        payload && payload.address,
        payload && payload.username
      );
      socket.emit('horizon:result', { ok: true, data });
    } catch (error) {
      socket.emit('horizon:result', { ok: false, error: error.message });
    }
  });

  socket.on('horizon:disconnect', async () => {
    try {
      const data = await horizon.disconnect();
      socket.emit('horizon:result', { ok: true, data });
    } catch (error) {
      socket.emit('horizon:result', { ok: false, error: error.message });
    }
  });
});

process.on('SIGINT', () => server.close(() => process.exit(0)));
process.on('SIGTERM', () => server.close(() => process.exit(0)));

server.on('error', error => {
  console.error('تعذر تشغيل Horizon Control:', error.message);
  process.exitCode = 1;
});

server.listen(WEB.port, WEB.host, () => {
  console.log('Horizon Control API: http://' + WEB.host + ':' + WEB.port);
  console.log('Starling core and embedded Studio interface are ready.');
  console.log('Automatic safety is OFF until enabled from the UI.');
});
