"use client";

/**
 * Shows everything in the parent portal in the language the parent picked.
 *
 * The dictionaries (`en.ts` / `te.ts` / `hi.ts`) cover the portal's own wording. This covers the rest:
 * text written by people (circulars, posts, events, homework, chat, names) and screens that have no
 * dictionary entries yet. It watches the page, finds text that is not in the chosen language
 * (`autoTranslateRules.ts`), asks `/api/translate` for it in batches, and swaps the text in place.
 *
 * - Only the *content* of existing text nodes and of placeholder/title/aria-label is changed — no
 *   elements are added or moved, so React keeps working on the same nodes. When React writes new
 *   text into a node, the observer sees it and translates the new text.
 * - Typed values are never read or changed (inputs, textareas, passwords), and emails, links, codes
 *   and numbers are left as written. Add `translate="no"` to any element to exclude its subtree.
 * - While a translation is on its way the text is hidden (`[data-tr-pending]` in globals.css) so
 *   the other language does not flash; if translation fails, the original text is shown.
 */

import { useEffect } from "react";
import { needsTranslation, splitWhitespace, type AutoTranslateLang } from "./autoTranslateRules";

type Rec = { src: string; out: string };
type Slot = {
  read: () => string | null;
  write: (value: string) => void;
  /** Element that carries the "pending" marker while this slot waits (text slots only). */
  host: () => Element | null;
  rec?: Rec;
  waitingFor?: string;
  pendingEl?: Element;
};

const ATTRS = ["placeholder", "title", "aria-label"] as const;
const SKIP_SELECTOR =
  'script,style,noscript,textarea,code,pre,[contenteditable=""],[contenteditable="true"],[translate="no"],.notranslate';
const PENDING_ATTR = "data-tr-pending";

const BATCH_DELAY_MS = 40;
const BATCH_MAX_TEXTS = 60;
const BATCH_MAX_CHARS = 15000;
const MAX_TEXT_LENGTH = 5000;
const REQUEST_TIMEOUT_MS = 12000;
const RETRY_AFTER_MS = 60000;
const STORAGE_KEY = "campus360.parentTranslations.v1";
const STORAGE_MAX_ENTRIES = 1500;

// Slots outlive a language switch: `rec.src` is what the app rendered, which is what gets translated
// into the next language (or put back when it needs no translation).
const textSlots = new WeakMap<Text, Slot>();
const attrSlots = new WeakMap<Element, Map<string, Slot>>();

/** `${lang}\n${text}` → translation. Kept for the tab's lifetime so revisiting a screen is instant. */
const memo = new Map<string, string>();
let memoLoaded = false;
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function memoKey(lang: AutoTranslateLang, core: string) {
  return `${lang}\n${core}`;
}

function loadMemo() {
  if (memoLoaded) return;
  memoLoaded = true;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    for (const [k, v] of JSON.parse(raw) as [string, string][]) {
      if (typeof k === "string" && typeof v === "string") memo.set(k, v);
    }
  } catch {
    // storage blocked or corrupt — start empty
  }
}

function saveMemoSoon() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = undefined;
    try {
      const entries = Array.from(memo.entries()).slice(-STORAGE_MAX_ENTRIES);
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // quota or storage blocked — the in-memory copy still works
    }
  }, 1000);
}

/** Test hook: forget every cached translation. */
export function resetAutoTranslateCache() {
  memo.clear();
  memoLoaded = false;
}

function textSlot(node: Text): Slot {
  let slot = textSlots.get(node);
  if (!slot) {
    slot = {
      read: () => node.nodeValue,
      write: (value) => {
        node.nodeValue = value;
      },
      host: () => node.parentElement,
    };
    textSlots.set(node, slot);
  }
  return slot;
}

function attrSlot(el: Element, attr: string): Slot {
  let byAttr = attrSlots.get(el);
  if (!byAttr) {
    byAttr = new Map();
    attrSlots.set(el, byAttr);
  }
  let slot = byAttr.get(attr);
  if (!slot) {
    slot = {
      read: () => el.getAttribute(attr),
      write: (value) => el.setAttribute(attr, value),
      host: () => null,
    };
    byAttr.set(attr, slot);
  }
  return slot;
}

function isSkipped(el: Element | null) {
  return !el || el.closest(SKIP_SELECTOR) !== null;
}

/** Every translatable slot under `root` (text nodes and the watched attributes), skipping opted-out subtrees. */
function collectSlots(root: Node, visit: (slot: Slot) => void) {
  if (root.nodeType === Node.TEXT_NODE) {
    if (!isSkipped(root.parentElement)) visit(textSlot(root as Text));
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  const el = root as Element;
  if (isSkipped(el)) return;

  const visitAttrs = (target: Element) => {
    for (const attr of ATTRS) if (target.hasAttribute(attr)) visit(attrSlot(target, attr));
  };
  visitAttrs(el);
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (node) =>
      node.nodeType === Node.ELEMENT_NODE && (node as Element).matches(SKIP_SELECTOR)
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT,
  });
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.nodeType === Node.TEXT_NODE) visit(textSlot(node as Text));
    else visitAttrs(node as Element);
  }
}

function startEngine(lang: AutoTranslateLang) {
  loadMemo();
  const waiting = new Map<string, Set<Slot>>();
  const inFlight = new Set<string>();
  const failedUntil = new Map<string, number>();
  const pendingCount = new Map<Element, number>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let unavailable = false;
  let stopped = false;

  const markPending = (slot: Slot) => {
    const el = slot.host();
    if (!el) return;
    slot.pendingEl = el;
    pendingCount.set(el, (pendingCount.get(el) ?? 0) + 1);
    el.setAttribute(PENDING_ATTR, "");
  };

  const unmarkPending = (slot: Slot) => {
    const el = slot.pendingEl;
    if (!el) return;
    slot.pendingEl = undefined;
    const left = (pendingCount.get(el) ?? 1) - 1;
    if (left > 0) {
      pendingCount.set(el, left);
    } else {
      pendingCount.delete(el);
      el.removeAttribute(PENDING_ATTR);
    }
  };

  const stopWaiting = (slot: Slot) => {
    if (slot.waitingFor === undefined) return;
    const set = waiting.get(slot.waitingFor);
    set?.delete(slot);
    if (set && set.size === 0 && !inFlight.has(slot.waitingFor)) waiting.delete(slot.waitingFor);
    slot.waitingFor = undefined;
    unmarkPending(slot);
  };

  const showOriginal = (slot: Slot, current: string) => {
    if (slot.rec && current !== slot.rec.src) slot.write(slot.rec.src);
    slot.rec = undefined;
  };

  const process = (slot: Slot) => {
    const current = slot.read();
    if (current == null) {
      stopWaiting(slot);
      return;
    }
    // The app wrote new text over our translation — what is on screen is the new source.
    if (slot.rec && current !== slot.rec.out) slot.rec = undefined;
    const src = slot.rec ? slot.rec.src : current;

    if (!needsTranslation(src, lang)) {
      stopWaiting(slot);
      showOriginal(slot, current);
      return;
    }

    const { lead, core, trail } = splitWhitespace(src);
    const hit = memo.get(memoKey(lang, core));
    if (hit !== undefined) {
      stopWaiting(slot);
      const out = lead + hit + trail;
      slot.rec = { src, out };
      if (current !== out) slot.write(out);
      return;
    }

    if (unavailable || core.length > MAX_TEXT_LENGTH || (failedUntil.get(core) ?? 0) > Date.now()) {
      stopWaiting(slot);
      showOriginal(slot, current);
      return;
    }

    if (slot.waitingFor === core) return;
    stopWaiting(slot);
    slot.waitingFor = core;
    let set = waiting.get(core);
    if (!set) {
      set = new Set();
      waiting.set(core, set);
    }
    set.add(slot);
    markPending(slot);
    if (!timer) timer = setTimeout(flush, BATCH_DELAY_MS);
  };

  const settle = (cores: string[]) => {
    for (const core of cores) {
      inFlight.delete(core);
      const slots = waiting.get(core);
      waiting.delete(core);
      if (!slots) continue;
      for (const slot of slots) {
        slot.waitingFor = undefined;
        unmarkPending(slot);
        if (!stopped) process(slot);
      }
    }
  };

  const send = async (cores: string[]) => {
    try {
      const res = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ target: lang, texts: cores }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (res.status === 503 || res.status === 401) {
        // Not configured / signed out: stop asking and show everything as written.
        unavailable = true;
        return;
      }
      if (!res.ok) throw new Error(`translate responded ${res.status}`);
      const data = (await res.json()) as { translations?: (string | null)[] };
      const retryAt = Date.now() + RETRY_AFTER_MS;
      cores.forEach((core, i) => {
        const out = data.translations?.[i];
        if (typeof out === "string" && out) memo.set(memoKey(lang, core), out);
        else failedUntil.set(core, retryAt);
      });
      saveMemoSoon();
    } catch {
      const retryAt = Date.now() + RETRY_AFTER_MS;
      for (const core of cores) failedUntil.set(core, retryAt);
    } finally {
      settle(cores);
      if (unavailable) settle(Array.from(waiting.keys()));
    }
  };

  function flush() {
    timer = undefined;
    if (stopped) return;
    let batch: string[] = [];
    let chars = 0;
    for (const core of waiting.keys()) {
      if (inFlight.has(core)) continue;
      if (batch.length && (batch.length >= BATCH_MAX_TEXTS || chars + core.length > BATCH_MAX_CHARS)) {
        void send(batch);
        batch = [];
        chars = 0;
      }
      inFlight.add(core);
      batch.push(core);
      chars += core.length;
    }
    if (batch.length) void send(batch);
  }

  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type === "childList") {
        m.addedNodes.forEach((node) => collectSlots(node, process));
      } else if (m.type === "characterData") {
        collectSlots(m.target, process);
      } else if (m.type === "attributes" && m.attributeName && !isSkipped(m.target as Element)) {
        process(attrSlot(m.target as Element, m.attributeName));
      }
    }
  });

  collectSlots(document.body, process);
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: [...ATTRS],
  });

  return () => {
    stopped = true;
    observer.disconnect();
    if (timer) clearTimeout(timer);
    for (const slots of waiting.values()) {
      for (const slot of slots) {
        slot.waitingFor = undefined;
        unmarkPending(slot);
      }
    }
    waiting.clear();
  };
}

/** Put back everything this module translated (used when the parent portal unmounts). */
function restoreAll() {
  collectSlots(document.body, (slot) => {
    if (!slot.rec) return;
    if (slot.read() === slot.rec.out && slot.rec.out !== slot.rec.src) slot.write(slot.rec.src);
    slot.rec = undefined;
  });
}

export function AutoTranslate({ lang }: { lang: AutoTranslateLang }) {
  useEffect(() => startEngine(lang), [lang]);
  useEffect(() => restoreAll, []);
  return null;
}
