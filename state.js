// state.js — Owner status and pending message queue

const fs = require("fs");
const STATE_FILE = "./data/state.json";

const DEFAULT_STATE = {
  busy: false,
  schedule: null,
  pending: [],
};

class StateManager {
  constructor() {
    this._load();
  }

  _load() {
    try {
      if (fs.existsSync(STATE_FILE)) {
        this.state = JSON.parse(fs.readFileSync(STATE_FILE));
      } else {
        this.state = { ...DEFAULT_STATE };
      }
    } catch {
      this.state = { ...DEFAULT_STATE };
    }
  }

  _save() {
    fs.writeFileSync(STATE_FILE, JSON.stringify(this.state, null, 2));
  }

  setBusy(val) {
    this.state.busy = val;
    this._save();
  }

  setSchedule(text) {
    this.state.schedule = text;
    this._save();
  }

  getStatus() {
    return {
      busy: this.state.busy,
      schedule: this.state.schedule,
      pendingCount: this.state.pending.length,
    };
  }

  addPending(msg) {
    this.state.pending.push(msg);
    this._save();
  }

  getPending() {
    return this.state.pending;
  }

  clearPending() {
    this.state.pending = [];
    this._save();
  }
}

module.exports = { StateManager };
