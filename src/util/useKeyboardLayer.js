import { useEffect, useId, useRef, useState } from "react";

export const KEYBOARD_PRIORITY = {
  BATTLE_BASE: 10,
  BOTTOM_SKILL: 20,
  BOTTOM_SWITCH: 22,
  BOTTOM_INFO: 24,
  POST_BATTLE_MODAL: 30,
  OVERLAY_MODAL: 40,
  BAG_MODAL: 50,
  AUGMENT_SELECT_MODAL: 60,
  AUGMENT_STATUS_MODAL: 65,
  SHOP_MODAL: 70,
  SUB_PREVIEW_MODAL: 80,
};

const layers = [];
let listenerAttached = false;
const focusListeners = new Set();
let touchHidden = false;
let pointerListenersAttached = false;

export const isMobileFocusHidden = () => {
  if (typeof window === "undefined") return false;
  const coarsePointer = Boolean(window.matchMedia?.("(hover: none), (pointer: coarse)")?.matches);
  const mobileUa = typeof navigator !== "undefined" && /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent || "");
  return coarsePointer || mobileUa;
};

export const isKeyboardFocusEnabled = () => {
  if (isMobileFocusHidden()) return false;
  return !touchHidden;
};

const notifyFocusListeners = () => {
  const next = isKeyboardFocusEnabled();
  focusListeners.forEach((cb) => cb(next));
};

const ensurePointerListeners = () => {
  if (pointerListenersAttached || typeof window === "undefined") return;
  pointerListenersAttached = true;

  window.addEventListener(
    "touchstart",
    () => {
      if (!touchHidden) {
        touchHidden = true;
        notifyFocusListeners();
      }
    },
    { passive: true },
  );

  window.addEventListener("keydown", (e) => {
    if (e.key?.startsWith("Arrow") || e.key === "Enter" || e.key === "Tab" || e.key === "Escape") {
      if (touchHidden && !isMobileFocusHidden()) {
        touchHidden = false;
        notifyFocusListeners();
      }
    }
  });

  const mq = window.matchMedia?.("(hover: none), (pointer: coarse)");
  if (mq?.addEventListener) {
    mq.addEventListener("change", notifyFocusListeners);
  }
};

/**
 * Returns whether visual keyboard focus highlights (yellow outline/ring)
 * should be displayed. Hidden on mobile / touch-primary devices and after touch input.
 */
export const useKeyboardFocus = () => {
  const [enabled, setEnabled] = useState(() => isKeyboardFocusEnabled());

  useEffect(() => {
    ensurePointerListeners();
    setEnabled(isKeyboardFocusEnabled());
    focusListeners.add(setEnabled);
    return () => {
      focusListeners.delete(setEnabled);
    };
  }, []);

  return enabled;
};

export const isEditableElement = (target) => {
  if (!target || typeof HTMLElement === "undefined" || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (target.isContentEditable) return true;
  return false;
};

const dispatchKeyDown = (e) => {
  if (e.isComposing || e.keyCode === 229) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (isEditableElement(e.target)) {
    if (e.key === "Escape") {
      e.target.blur?.();
    }
    return;
  }

  const activeLayers = layers.filter((layer) => layer.active);
  if (activeLayers.length === 0) return;

  // Pick the highest priority active layer; break ties by most recently registered (top-most modal).
  let topLayer = activeLayers[0];
  for (let i = 1; i < activeLayers.length; i += 1) {
    const candidate = activeLayers[i];
    if (candidate.priority >= topLayer.priority) {
      topLayer = candidate;
    }
  }

  topLayer?.handlerRef?.current?.(e);
};

const ensureListener = () => {
  if (listenerAttached || typeof window === "undefined") return;
  window.addEventListener("keydown", dispatchKeyDown);
  listenerAttached = true;
};

/**
 * Registers a keyboard shortcut handler on a deterministic priority stack.
 * Only the top-most active layer receives keydown events so underlying screens
 * and modals never conflict.
 */
export const useKeyboardLayer = (priority, handler, active = true) => {
  const id = useId();
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    if (!active) return undefined;
    ensureListener();
    const entry = { id, priority, active: true, handlerRef };
    layers.push(entry);
    return () => {
      const idx = layers.indexOf(entry);
      if (idx !== -1) layers.splice(idx, 1);
    };
  }, [id, priority, active]);
};
