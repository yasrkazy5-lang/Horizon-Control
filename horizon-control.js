'use strict';

// Horizon Control — clean Starling connection core.
// No game tools and no embedded HTML. The interface will be added separately later.

const fs = require('fs');
const net = require('net');
const path = require('path');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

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
  res.json({
    app: 'Horizon Control',
    engine: 'Starling',
    interface: 'not-installed',
    message: 'واجهة التحكم ستُضاف في مرحلة منفصلة'
  });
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
    interface: 'not-installed'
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
  console.log('Starling connection core is ready; no tools or HTML are loaded.');
});
