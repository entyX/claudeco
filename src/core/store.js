import fs from 'node:fs';
import path from 'node:path';

const DEFAULTS = { names: {}, looks: {}, plans: {}, settings: { layer: 'float', sound: false, view: 'room', room: null, bounds: null, seenIntro: false, trash: true, trashSee: 0.2, linger: 2, show: true, cat: true, auto: false, defaults: {} }, records: {}, casts: {}, guests: {}, pals: {} };
export class Store {
  constructor(file) {
    this.file = file; let d = {};
    try { d = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') { try { fs.renameSync(file, `${file}.broken`); } catch { /* keep going */ } } }
    this.data = { names: { ...d.names }, looks: { ...d.looks }, plans: { ...d.plans }, records: { ...d.records }, casts: { ...d.casts }, guests: { ...d.guests }, pals: { ...d.pals }, settings: { ...DEFAULTS.settings, ...d.settings } };
  }
  save() { fs.mkdirSync(path.dirname(this.file), { recursive: true }); fs.writeFileSync(`${this.file}.tmp`, JSON.stringify(this.data, null, 2)); fs.renameSync(`${this.file}.tmp`, this.file); }
  set(section, key, value) { if (!Object.hasOwn(DEFAULTS, section) || ['__proto__', 'constructor', 'prototype'].includes(key)) return; if (value == null) delete this.data[section][key]; else this.data[section][key] = value; this.save(); }
}
