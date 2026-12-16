import Dexie from "dexie";
import {
  createClient,
  type SupabaseClient,
  type Session,
} from "@supabase/supabase-js";
import {
  blank,
  credit,
  merge,
  type Progress,
} from "../../lib/glowtail/progress";
import { defaults, type Settings } from "./sound";
import type { Result } from "../../lib/glowtail/core";
declare const GLOWTAIL_PUBLIC_TEST: boolean;
export const guestTest =
  typeof GLOWTAIL_PUBLIC_TEST !== "undefined" && GLOWTAIL_PUBLIC_TEST;
const db = new Dexie("oeeco-glowtail-v1");
db.version(1).stores({ vault: "id" });
let unavailable = false;
const sessionValues = new Map<string, unknown>();
const store = db.table<{ id: string; value: unknown }, string>("vault");
async function read<T>(id: string, def: T): Promise<T> {
  if (unavailable && sessionValues.has(id)) return sessionValues.get(id) as T;
  try {
    return ((await store.get(id))?.value as T) ?? def;
  } catch {
    unavailable = true;
    return def;
  }
}
async function write(id: string, value: unknown) {
  sessionValues.set(id, structuredClone(value));
  try {
    await store.put({ id, value });
  } catch {
    unavailable = true;
  }
}
async function loadProgress(key: string) {
  const raw = await read<Partial<Progress>>(key, {});
  const p = merge(blank(), raw);
  // Ranked milestones are cached for the same account only. The server
  // supplies the authoritative values again on every successful sync.
  if (key !== "guest")
    for (const k of ["wins", "podium"] as const) {
      const n = raw[k];
      if (typeof n === "number" && Number.isSafeInteger(n) && n >= 0) p[k] = n;
    }
  return p;
}
export class Account {
  settings: Settings = { ...defaults };
  guest: string = crypto.randomUUID();
  progress = blank();
  session: Session | null = null;
  auth?: SupabaseClient;
  name = "Guest";
  api = "";
  server = "";
  current = "guest";
  revision = 0;
  ready = false;
  cloudUnavailable = false;
  private pending?: Promise<void>;
  private selecting?: Promise<void>;
  private selectedToken?: string;
  private alias = "Wisp";
  get playerName() {
    return this.token ? this.name : this.alias;
  }
  changed = () => {};
  get storage() {
    return !unavailable;
  }
  get token() {
    return this.session?.access_token;
  }
  get local() {
    return (
      location.hostname === "127.0.0.1" &&
      this.server === "http://127.0.0.1:3178"
    );
  }
  async init() {
    const id = await read("id", this.guest);
    if (
      typeof id === "string" &&
      /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id)
    )
      this.guest = id;
    await write("id", this.guest);
    const hash = new Uint8Array(
      await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(this.guest),
      ),
    );
    this.alias +=
      " " +
      [hash[0], hash[1]]
        .map((n) => n.toString(16).padStart(2, "0"))
        .join("")
        .toUpperCase();
    this.progress = await loadProgress("guest");
    const saved = await read("settings", defaults);
    for (const k of [
      "music",
      "effects",
      "ambient",
      "skin",
      "quality",
    ] as const) {
      const v = saved[k];
      const max = k === "quality" ? 2 : k === "skin" ? 7 : 100;
      if (Number.isInteger(v) && v >= 0 && v <= max) this.settings[k] = v;
    }
    this.settings.mute = saved.mute === true;
    this.changed();
  }
  connect() {
    if (this.ready) return Promise.resolve();
    return (this.pending ??= this.configure().finally(() => {
      this.pending = undefined;
    }));
  }
  private async configure() {
    if (guestTest) {
      this.server = location.origin;
      this.ready = true;
      this.changed();
      return;
    }
    const cfg = await fetch("/api/glowtail/config", {
      signal: AbortSignal.timeout(5000),
    }).then((r) => r.json());
    this.server = cfg.server;
    this.api = cfg.api;
    if (!cfg.supabase || !cfg.anon) {
      this.ready = true;
      this.changed();
      return;
    }
    this.auth = createClient(cfg.supabase, cfg.anon, {
      auth: { detectSessionInUrl: false },
    });
    this.auth.auth.onAuthStateChange((event, session) => {
      if (event !== "INITIAL_SESSION")
        setTimeout(() => void this.select(session), 0);
    });
    await this.select((await this.auth.auth.getSession()).data.session);
    this.ready = true;
    this.changed();
  }
  select(s: Session | null) {
    if (this.selecting && s?.access_token === this.selectedToken)
      return this.selecting;
    this.selectedToken = s?.access_token;
    return (this.selecting = this.load(s));
  }
  private async load(s: Session | null) {
    this.session = s;
    const key = s?.user.id || "guest";
    const request = ++this.revision;
    if (key !== this.current) {
      this.current = key;
      this.name = s ? "Player" : "Guest";
      this.progress = blank();
      const saved = await loadProgress(key);
      if (this.revision !== request) return;
      this.progress = saved;
    }
    if (s) await this.retry();
    if (request === this.revision) this.changed();
  }
  async retry() {
    const key = this.current;
    const pending = await read("dirty:" + key, false);
    if (this.token && key === this.current) await this.sync(pending);
  }
  async sync(push = false) {
    const key = this.current,
      request = this.revision;
    if (!this.token || !this.api) return false;
    try {
      const r = await fetch(this.api + "/profile", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + this.token,
          "content-type": "application/json",
        },
        body: JSON.stringify(push ? { progress: this.progress } : {}),
        signal: AbortSignal.timeout(7000),
      });
      if (!r.ok) throw Error("Cloud unavailable");
      const profile = await r.json();
      if (key !== this.current || request !== this.revision) return false;
      this.name = profile.name;
      this.cloudUnavailable = false;
      const next = merge(profile.progress, this.progress);
      this.progress = next;
      await write(key, next);
      if (push && this.progress === next) await write("dirty:" + key, false);
      this.changed();
      return true;
    } catch {
      if (key === this.current && request === this.revision) {
        this.cloudUnavailable = true;
        this.changed();
      }
      return false;
    }
  }
  async migrate() {
    if (!this.token) return false;
    const key = this.current,
      guest = await loadProgress("guest");
    if (key !== this.current) return false;
    this.progress = merge(this.progress, guest);
    await write(key, this.progress);
    await write("dirty:" + key, true);
    return this.sync(true);
  }
  finish(r: Result, solo: boolean) {
    const p = this.progress;
    this.progress = credit(p, r, solo);
    void write(this.current, this.progress);
    if (solo && this.token) {
      void write("dirty:" + this.current, true);
      void this.sync(true);
    }
    this.changed();
    return this.progress.xp - p.xp;
  }
  prefs() {
    void write("settings", this.settings);
  }
}
