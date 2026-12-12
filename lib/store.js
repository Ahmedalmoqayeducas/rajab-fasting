'use strict';
// Tiny JSON-file store. Devices (push subscriptions) and anonymous votes.
const fs = require('fs');
const path = require('path');

class Store {
  constructor(dir) {
    this.dir = dir;
    fs.mkdirSync(dir, { recursive: true });
    this.devices = new Map();   // deviceId -> device
    this.votes = {};            // dayId -> { deviceId: 'f' | 'n' | 'e' }
    this.counts = {};           // dayId -> number of 'f'
    this.adhkar = {};           // YYYY-MM-DD -> { deviceId: total adhkar counted that day }
    this.dirty = new Set();
    this.timer = null;
    this.load();
  }

  readJson(name, fallback) {
    try { return JSON.parse(fs.readFileSync(path.join(this.dir, name), 'utf8')); }
    catch { return fallback; }
  }

  writeJson(name, obj) {
    const file = path.join(this.dir, name);
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(obj));
    fs.renameSync(tmp, file);
  }

  load() {
    for (const [k, v] of Object.entries(this.readJson('devices.json', {}))) this.devices.set(k, v);
    this.votes = this.readJson('votes.json', {});
    this.adhkar = this.readJson('adhkar.json', {});
    this.counts = {};
    for (const [day, m] of Object.entries(this.votes)) {
      this.counts[day] = Object.values(m).filter((s) => s === 'f').length;
    }
  }

  touch(name) {
    this.dirty.add(name);
    if (!this.timer) {
      this.timer = setTimeout(() => this.flush(), 3000);
      if (this.timer.unref) this.timer.unref();
    }
  }

  flush() {
    clearTimeout(this.timer);
    this.timer = null;
    try {
      if (this.dirty.has('devices.json')) this.writeJson('devices.json', Object.fromEntries(this.devices));
      if (this.dirty.has('votes.json')) this.writeJson('votes.json', this.votes);
      if (this.dirty.has('adhkar.json')) this.writeJson('adhkar.json', this.adhkar);
      this.dirty.clear();
    } catch (e) {
      console.error('flush failed:', e.message);
    }
  }

  vote(day, deviceId, status) {
    const m = (this.votes[day] ||= {});
    const prev = m[deviceId];
    if (prev === status) return;
    if (prev === 'f') this.counts[day] = (this.counts[day] || 1) - 1;
    if (status === 'f') this.counts[day] = (this.counts[day] || 0) + 1;
    m[deviceId] = status;
    this.touch('votes.json');
  }

  setAdhkar(date, deviceId, total) {
    const m = (this.adhkar[date] ||= {});
    if (total <= 0) delete m[deviceId]; else m[deviceId] = total;
    this.touch('adhkar.json');
  }

  setDevice(id, dev) { this.devices.set(id, dev); this.touch('devices.json'); }
  removeDevice(id) { if (this.devices.delete(id)) this.touch('devices.json'); }
}

module.exports = { Store };
