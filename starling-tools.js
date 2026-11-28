'use strict';

// Extra Starling actions. Command names and argument order follow the Starling
// horizon-ctl reference. Unsupported commands are reported by Starling itself.
function run(control, name, args) {
  args = args || {};
  const num = (v, label) => {
    const n = Number(v);
    if (!Number.isFinite(n)) throw new Error('قيمة غير صحيحة: ' + label);
    return n;
  };
  const int = (v, label) => {
    const n = num(v, label);
    if (!Number.isInteger(n)) throw new Error('يجب أن تكون قيمة صحيحة: ' + label);
    return n;
  };
  const id = (v, label) => {
    const s = String(v || '').trim().replace(/^minecraft:/i, '');
    if (!/^[a-z0-9_.-]+$/i.test(s)) throw new Error('معرّف غير صالح: ' + label);
    return s;
  };
  const pos = (a, prefix) => [
    int(a[prefix + 'x'] !== undefined ? a[prefix + 'x'] : a.x, prefix + 'x'),
    int(a[prefix + 'y'] !== undefined ? a[prefix + 'y'] : a.y, prefix + 'y'),
    int(a[prefix + 'z'] !== undefined ? a[prefix + 'z'] : a.z, prefix + 'z')
  ];
  switch (name) {
    // World inspection and area scanning (read-only).
    case 'looking-at': return control.request('looking-at');
    case 'screen': return control.request('screen');
    case 'ui': return control.request('ui');
    case 'messages': {
      const n = args.count === undefined ? 20 : int(args.count, 'count');
      if (n < 1 || n > 100) throw new Error('عدد الرسائل يجب أن يكون بين 1 و100');
      return control.request('messages ' + n);
    }
    case 'events': {
      const since = args.since === undefined ? null : int(args.since, 'since');
      const limit = args.limit === undefined ? 100 : int(args.limit, 'limit');
      if (limit < 1 || limit > 256 || (since !== null && since < 0)) throw new Error('قيم events غير صالحة');
      return control.request('events' + (since === null ? '' : ' --since ' + since) + ' --limit ' + limit);
    }
    case 'blocks':
    case 'area-scan': {
      const a = [int(args.x1, 'x1'), int(args.y1, 'y1'), int(args.z1, 'z1')];
      const b = [int(args.x2, 'x2'), int(args.y2, 'y2'), int(args.z2, 'z2')];
      const volume = (Math.abs(a[0]-b[0])+1) * (Math.abs(a[1]-b[1])+1) * (Math.abs(a[2]-b[2])+1);
      if (volume > 10000) throw new Error('المنطقة كبيرة جدًا؛ الحد الأقصى 10000 خانة');
      return control.request('blocks ' + a.join(' ') + ' ' + b.join(' '), 30000);
    }
    case 'light': {
      const a = [int(args.x1, 'x1'), int(args.y1, 'y1'), int(args.z1, 'z1')];
      const b = [int(args.x2, 'x2'), int(args.y2, 'y2'), int(args.z2, 'z2')];
      const volume = (Math.abs(a[0]-b[0])+1) * (Math.abs(a[1]-b[1])+1) * (Math.abs(a[2]-b[2])+1);
      if (volume > 10000) throw new Error('المنطقة كبيرة جدًا؛ الحد الأقصى 10000 خانة');
      return control.request('light ' + a.join(' ') + ' ' + b.join(' '), 30000);
    }
    case 'find-block': {
      const block = id(args.block, 'block');
      const radius = args.radius === undefined ? 32 : int(args.radius, 'radius');
      if (radius < 1 || radius > 64) throw new Error('نطاق البحث يجب أن يكون بين 1 و64 حسب حدود Starling');
      return control.request('find-block ' + block + ' ' + radius, 20000);
    }

    // Inventory, containers and screen interaction.
    case 'open-inventory': return control.request('open-inventory');
    case 'close': return control.request('close');
    case 'container': {
      const p = [int(args.x, 'x'), int(args.y, 'y'), int(args.z, 'z')];
      if (args.item === undefined || args.item === '') return control.request('container ' + p.join(' '));
      const item = id(args.item, 'item');
      const count = args.count === undefined ? 1 : int(args.count, 'count');
      if (count < 1 || count > 64) throw new Error('الكمية يجب أن تكون بين 1 و64');
      return control.request('container ' + p.join(' ') + ' ' + item + ' ' + count);
    }
    case 'click-slot': {
      const slot = int(args.slot, 'slot');
      if (slot < 0 || slot > 1000) throw new Error('رقم الخانة غير صالح');
      return control.request('click-slot ' + slot + (args.right ? ' right' : '') + (args.shift ? ' shift' : ''));
    }
    case 'interact-entity': {
      const entity = int(args.id, 'id');
      return control.request('interact-entity ' + entity);
    }
    case 'mount-menu': return control.request('mount-menu');
    case 'click': {
      const widget = String(args.id || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
      if (!widget || widget.length > 80) throw new Error('معرّف الزر غير صالح؛ استخدم id من ui');
      return control.request('click ' + widget + (args.right ? ' right' : args.middle ? ' middle' : '') + (args.shift ? ' shift' : ''));
    }
    case 'set': {
      const widget = String(args.id || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
      const value = num(args.value, 'value');
      if (!widget || value < 0 || value > 1) throw new Error('المعرّف أو قيمة المنزلق غير صالحة (0 إلى 1)');
      return control.request('set ' + widget + ' ' + value);
    }
    case 'type': {
      const text = String(args.text || '');
      if (!text || text.length > 500 || /[\r\n]/.test(text)) throw new Error('النص غير صالح أو أطول من 500 حرف');
      return control.request('type' + (args.replace ? ' --replace' : '') + ' ' + text);
    }

    // Movement and aim.
    case 'jump': return control.request('jump');
    case 'turn': {
      const yaw = num(args.dyaw, 'dyaw'), pitch = num(args.dpitch, 'dpitch');
      const over = args.over === undefined ? '' : ' --over ' + num(args.over, 'over');
      if (Math.abs(yaw) > 3600 || Math.abs(pitch) > 3600) throw new Error('زاوية الدوران كبيرة جدًا');
      if (args.over !== undefined && (Number(args.over) < 0 || Number(args.over) > 30)) throw new Error('مدة الدوران يجب أن تكون بين 0 و30 ثانية');
      return control.request('turn ' + yaw + ' ' + pitch + over);
    }
    case 'look-at': {
      const x = num(args.x, 'x'), y = num(args.y, 'y'), z = num(args.z, 'z');
      return control.request('look-at ' + x + ' ' + y + ' ' + z);
    }
    case 'look-at-block': {
      const p = [int(args.x, 'x'), int(args.y, 'y'), int(args.z, 'z')];
      const face = args.face ? String(args.face) : '';
      if (face && !['down','up','north','south','west','east'].includes(face)) throw new Error('وجه البلوك غير صالح');
      return control.request('look-at-block ' + p.join(' ') + (face ? ' ' + face : ''));
    }
    case 'look-at-entity': return control.request('look-at-entity ' + int(args.id, 'id'));

    // Creative / cheats: Starling decides whether the current world permits them.
    case 'xp': {
      const levels = int(args.levels, 'levels');
      if (levels < -100000 || levels > 100000) throw new Error('قيمة XP خارج النطاق');
      return control.request('xp ' + levels);
    }
    case 'enchant': {
      const enchantment = id(args.id, 'enchantment');
      const level = int(args.level, 'level');
      if (level < 1 || level > 255) throw new Error('مستوى التطوير يجب أن يكون بين 1 و255');
      return control.request('enchant ' + enchantment + ' ' + level);
    }
    case 'enchant-item': {
      const item = id(args.item, 'item');
      const enchants = args.enchants;
      if (!Array.isArray(enchants) || enchants.length < 1 || enchants.length > 20) throw new Error('حدد من 1 إلى 20 تطويرًا');
      return (async () => {
        await control.request('select ' + item);
        const results = [];
        for (const e of enchants) {
          const enchantment = id(e.id, 'enchantment');
          const level = int(e.level, 'level');
          if (level < 1 || level > 255) throw new Error('مستوى التطوير يجب أن يكون بين 1 و255');
          results.push(await control.request('enchant ' + enchantment + ' ' + level));
        }
        return { ok: true, item, results };
      })();
    }
    case 'effects': return control.request('effects');
    case 'effect': {
      const effect = String(args.id || '').trim().toLowerCase();
      if (effect === 'clear') return control.request('effect clear');
      const effectId = id(effect, 'effect');
      const seconds = num(args.seconds, 'seconds');
      const amplifier = args.amplifier === undefined ? 0 : int(args.amplifier, 'amplifier');
      if (seconds <= 0 || seconds > 86400 || amplifier < 0 || amplifier > 255) throw new Error('مدة أو مستوى التأثير غير صالح');
      return control.request('effect ' + effectId + ' ' + seconds + ' ' + amplifier);
    }
    case 'potion': {
      const item = String(args.item || '').trim().toLowerCase();
      if (!['potion','splash_potion','lingering_potion','tipped_arrow'].includes(item)) throw new Error('نوع جرعة غير صالح');
      const potion = id(args.potion, 'potion');
      return control.request('potion ' + item + ' ' + potion);
    }
    case 'summon': {
      const kind = id(args.kind, 'kind');
      const coords = ['x','y','z'].map(k => args[k] === undefined || args[k] === '' ? null : num(args[k], k));
      const supplied = coords.filter(v => v !== null).length;
      if (supplied !== 0 && supplied !== 3) throw new Error('اكتب الإحداثيات الثلاثة أو اتركها كلها فارغة');
      return control.request('summon ' + kind + (supplied ? ' ' + coords.join(' ') : '') + (args.baby ? ' baby' : ''));
    }
    case 'give': {
      const item = id(args.item, 'item');
      const count = args.count === undefined ? 1 : int(args.count, 'count');
      if (count < 1 || count > 6400) throw new Error('الكمية يجب أن تكون بين 1 و6400');
      return control.request('give ' + item + ' ' + count);
    }
    case 'time': {
      const ticks = int(args.ticks, 'ticks');
      if (ticks < 0 || ticks > 24000) throw new Error('الوقت يجب أن يكون بين 0 و24000');
      return control.request('time ' + ticks);
    }
    case 'wait': {
      const ticks = int(args.ticks, 'ticks');
      if (ticks < 0 || ticks > 12000) throw new Error('الانتظار يجب ألا يتجاوز 10 دقائق');
      return control.request('wait ' + ticks, Math.max(8000, ticks * 60));
    }
    case 'emote': {
      const emote = String(args.id || '').trim();
      if (emote && emote !== 'stop' && !/^[a-z0-9_.-]{1,80}$/i.test(emote)) throw new Error('معرّف الحركة غير صالح');
      return control.request('emote' + (emote ? ' ' + emote : ''));
    }
    case 'perf': return control.request('perf');
    case 'memory': return control.request('memory');
    case 'stats': return control.request('stats' + (args.reset ? ' reset' : '') + (args.raw ? ' raw' : ''));
    case 'bench': {
      const seconds = num(args.seconds, 'seconds');
      if (seconds < 1 || seconds > 60) throw new Error('مدة القياس يجب أن تكون بين 1 و60 ثانية');
      return control.request('bench ' + seconds, (seconds + 10) * 1000);
    }
    default: throw new Error('إجراء Starling غير مدعوم: ' + name);
  }
}

module.exports = { run };
