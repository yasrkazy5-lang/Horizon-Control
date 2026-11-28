'use strict';

// Horizon Control — clean Starling connection core.
// Studio interface is embedded in this single main file.

const fs = require('fs');
const net = require('net');
const express = require('express');
const http = require('http');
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
      .brand {
        grid-column:1 / -1; min-height:48px; height:48px;
        justify-content:flex-start; padding:0 8px; font-size:17px;
        margin:0 0 4px;
      }
      .brand:after { content:none; }
      .nav {
        min-height:54px; padding:8px 5px; text-align:center;
        font-size:13px; border-radius:12px; line-height:1.35;
      }
      .nav:after { content:none; }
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
  </style>
</head>
<body>
  <div class="app">
    <aside class="sidebar" aria-label="القائمة الرئيسية">
      <div class="brand">Horizon Studio</div>
      <button class="nav active" data-short="رئيسية" type="button">الرئيسية</button>
      <button class="nav" data-short="مشروع" type="button">المشروع</button>
      <button class="nav" data-short="ملفات" type="button">الملفات</button>
      <button class="nav" data-short="خصائص" type="button">الخصائص</button>
      <button class="nav" data-short="سجل" type="button">سجل النشاط</button>
      <button class="nav" data-short="إعدادات" type="button">الإعدادات</button>
    </aside>
    <main class="main">
      <header class="topline">
        <div class="page-title">مساحة العمل</div>
        <div class="connection"><span class="dot"></span><span>Starling — غير متصل</span></div>
      </header>
      <section class="layout" aria-label="مساحة الاستوديو">
        <section class="panel work"><div class="panel-heading">المحرر</div><div class="empty">مساحة العمل فارغة</div></section>
        <section class="panel properties"><div class="panel-heading">الخصائص</div><div class="empty">لا يوجد عنصر محدد</div></section>
        <div class="bottom">
          <section class="panel"><div class="panel-heading">المستكشف</div></section>
          <section class="panel"><div class="panel-heading">المخرجات</div></section>
          <section class="panel"><div class="panel-heading">الأصول</div></section>
        </div>
      </section>
      <div class="footer">Horizon Control Studio</div>
    </main>
  </div>
  <script>
    document.querySelectorAll('.nav').forEach(button => {
      button.addEventListener('click', () => {
        document.querySelectorAll('.nav').forEach(item => item.classList.remove('active'));
        button.classList.add('active');
      });
    });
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

    return new Promise((resolve, reject) => {
      const socket = net.createConnection({ host: config.host, port: config.port });
      let buffer = '';
      let phase = 0;
      let settled = false;

      const finish = (error, value) => {
        if (settled) return;
        settled = true;
        socket.setTimeout(0);
        socket.destroy();
        if (error) reject(error);
        else resolve(value);
      };

      socket.setTimeout(Math.max(1000, Number(timeoutMs) || this.timeout), () => {
        finish(new Error('انتهت مهلة انتظار Starling'));
      });
      socket.once('error', error => {
        finish(new Error('تعذر الاتصال بـ Starling: ' + error.message));
      });
      socket.once('connect', () => {
        socket.write('auth ' + config.token + '\n' + command.trim() + '\n');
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
            finish(new Error('رد غير مفهوم من Starling'));
            return;
          }

          if (phase++ === 0) {
            if (!data || data.ok !== true) {
              finish(new Error('Starling رفض المصادقة'));
              return;
            }
            continue;
          }

          if (data && data.ok === false) {
            finish(new Error(data.error || data.message || 'فشل طلب Starling'));
            return;
          }
          finish(null, data);
          return;
        }
      });
    });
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
});
