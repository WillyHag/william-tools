"use client";
import { isAnalyticsEvent, safePage, safeReferrer, type AnalyticsEvent } from "./analytics-core";
import { analyticsRoutes } from "./analytics-routes";

type Tag = (...args: unknown[]) => void;
declare global {
  interface Window { dataLayer?: unknown[]; gtag?: Tag }
}
const preference = "william-analytics-consent-v1";
export const consentChanged = "william-analytics-consent-changed";
export const settingsEvent = "william-analytics-settings";
let active = false;
let lastPage = "";
let frame: HTMLIFrameElement | null = null;
let frameTag: Tag | undefined;
let pending: unknown[][] = [];
const id = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? "";

export function available() {
  return typeof window !== "undefined" && process.env.NEXT_PUBLIC_ANALYTICS_ENABLED === "true"
    && ["www.williamhagen.no", "tools.williamhagen.no"].includes(window.location.hostname)
    && /^G-[A-Z0-9]+$/.test(id);
}
export function consent(): "yes" | "no" | null {
  try { const value = localStorage.getItem(preference); return value === "yes" || value === "no" ? value : null; }
  catch { return null; }
}
export function setConsent(value: "yes" | "no") {
  try { localStorage.setItem(preference, value); } catch { return false; }
  if (value === "no") stop();
  window.dispatchEvent(new Event(consentChanged));
  return true;
}
function send(...args: unknown[]) {
  if (frameTag) frameTag(...args);
  else if (active) pending.push(args);
}
function blockConnections(doc: Document) {
  const policy = doc.createElement("meta");
  policy.httpEquiv = "Content-Security-Policy";
  policy.content = "connect-src 'self'; img-src 'self' data: blob:";
  doc.head.appendChild(policy);
}
export function stop() {
  if (!active) return;
  // Block queued beacons in the tag's own document before removing it.
  const child = frame?.contentWindow;
  if (child) {
    (child as unknown as Record<string, unknown>)["ga-disable-" + id] = true;
    if (child.document.head) blockConnections(child.document);
  }
  blockConnections(document);
  active = false;
  frameTag = undefined;
  pending = [];
  lastPage = "";
  frame?.remove();
  frame = null;
  window.removeEventListener("storage", onStorage);
  for (const cookie of document.cookie.split(";")) {
    const name = cookie.split("=")[0].trim();
    if (name === "_ga" || name.startsWith("_ga_"))
      document.cookie = name + "=; Max-Age=0; Path=/; Secure; SameSite=Strict";
  }
  window.location.reload();
}
function onStorage(event: StorageEvent) {
  if ((event.key === preference || event.key === null) && consent() !== "yes") stop();
}
export function activate() {
  if (!available() || consent() !== "yes" || active) return;
  const page = safePage(location.origin, location.pathname, analyticsRoutes);
  if (!page) return;
  // Google can observe History API changes independently of send_page_view.
  // Keep the tag in a stable document so only our router dispatches pageviews.
  const element = document.createElement("iframe");
  element.hidden = true;
  element.title = "Besøksanalyse";
  element.setAttribute("aria-hidden", "true");
  element.tabIndex = -1;
  element.referrerPolicy = "no-referrer";
  element.src = "/analytics-frame.html";
  element.onload = () => {
    if (!active || frame !== element || consent() !== "yes") return;
    const child = element.contentWindow;
    if (!child || !child.document.head) return;
    const flags = child as unknown as Record<string, unknown>;
    // Keep collection disabled until Google has processed the configuration.
    flags["ga-disable-" + id] = true;
    child.dataLayer = [];
    child.gtag = function () {
      // Google expects the arguments object in the data layer.
      // eslint-disable-next-line prefer-rest-params
      child.dataLayer!.push(arguments);
    };
    const tag = child.gtag;
    tag("set", { page_location: page, page_referrer: safeReferrer(document.referrer, location.origin),
      page_title: new URL(page).pathname });
    tag("js", new Date());
    tag("config", id, {
      send_page_view: false, page_location: page, page_referrer: safeReferrer(document.referrer, location.origin),
      page_title: new URL(page).pathname, cookie_domain: "none", cookie_expires: 0,
      cookie_update: false, cookie_flags: "SameSite=Strict;Secure",
      allow_google_signals: false, allow_ad_personalization_signals: false,
      url_passthrough: false, ads_data_redaction: true, linker: { accept_incoming: false },
    });
    tag("config", id, {
      send_page_view: false, page_location: page, page_referrer: safeReferrer(document.referrer, location.origin),
      page_title: new URL(page).pathname, cookie_domain: "none", cookie_expires: 0,
      cookie_update: false, cookie_flags: "SameSite=Strict;Secure",
      allow_google_signals: false, allow_ad_personalization_signals: false,
      url_passthrough: false, ads_data_redaction: true, linker: { accept_incoming: false },
    });
    // The callback runs after the Google tag has processed the preceding commands.
    tag("get", id, "client_id", () => {
      if (!active || frame !== element || consent() !== "yes") return;
      flags["ga-disable-" + id] = false;
      frameTag = tag;
      const queued = pending;
      pending = [];
      for (const args of queued) tag(...args);
    });
    const script = child.document.createElement("script");
    script.async = true;
    script.referrerPolicy = "no-referrer";
    script.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
    script.onerror = () => {
      if (frame !== element) return;
      active = false;
      frameTag = undefined;
      pending = [];
      lastPage = "";
      element.remove();
      frame = null;
      window.removeEventListener("storage", onStorage);
    };
    child.document.head.appendChild(script);
  };
  frame = element;
  active = true;
  window.addEventListener("storage", onStorage);
  document.body.appendChild(element);
}
export function pageView(path: string) {
  if (!active || consent() !== "yes") return;
  const page = safePage(location.origin, path, analyticsRoutes);
  if (!page || page === lastPage) return;
  const referrer = lastPage || safeReferrer(document.referrer, location.origin);
  lastPage = page;
  const fields = { page_location: page, page_referrer: referrer, page_title: path };
  send("set", fields);
  send("event", "page_view", fields);
}
export function track(event: AnalyticsEvent) {
  if (!active || consent() !== "yes" || !isAnalyticsEvent(event)) return;
  const page = safePage(location.origin, location.pathname, analyticsRoutes);
  if (!page) return;
  try { send("event", event, { page_location: page, page_title: location.pathname }); }
  catch { /* Measurement must never interrupt the product. */ }
}  send("set", fields);
  send("event", "page_view", fields);
}
const preference = "william-analytics-consent-v1";
export const consentChanged = "william-analytics-consent-changed";
export const settingsEvent = "william-analytics-settings";
let active = false;
let lastPage = "";
let frame: HTMLIFrameElement | null = null;
let frameTag: Tag | undefined;
let pending: unknown[][] = [];
const id = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? "";

export function available() {
  return typeof window !== "undefined" && process.env.NEXT_PUBLIC_ANALYTICS_ENABLED === "true"
    && ["www.williamhagen.no", "tools.williamhagen.no"].includes(window.location.hostname)
    && /^G-[A-Z0-9]+$/.test(id);
}
export function consent(): "yes" | "no" | null {
  try { const value = localStorage.getItem(preference); return value === "yes" || value === "no" ? value : null; }
  catch { return null; }
}
export function setConsent(value: "yes" | "no") {
  try { localStorage.setItem(preference, value); } catch { return false; }
  if (value === "no") stop();
  window.dispatchEvent(new Event(consentChanged));
  return true;
}
function send(...args: unknown[]) {
  if (frameTag) frameTag(...args);
  else if (active) pending.push(args);
}
function blockConnections(doc: Document) {
  const policy = doc.createElement("meta");
  policy.httpEquiv = "Content-Security-Policy";
  policy.content = "connect-src 'self'; img-src 'self' data: blob:";
  doc.head.appendChild(policy);
}
export function stop() {
  if (!active) return;
  // Block queued beacons in the tag's own document before removing it.
  const child = frame?.contentWindow;
  if (child) {
    (child as unknown as Record<string, unknown>)["ga-disable-" + id] = true;
    if (child.document.head) blockConnections(child.document);
  }
  blockConnections(document);
  active = false;
  frameTag = undefined;
  pending = [];
  lastPage = "";
  frame?.remove();
  frame = null;
  window.removeEventListener("storage", onStorage);
  for (const cookie of document.cookie.split(";")) {
    const name = cookie.split("=")[0].trim();
    if (name === "_ga" || name.startsWith("_ga_"))
      document.cookie = name + "=; Max-Age=0; Path=/; Secure; SameSite=Strict";
  }
  window.location.reload();
}
function onStorage(event: StorageEvent) {
  if ((event.key === preference || event.key === null) && consent() !== "yes") stop();
}
export function activate() {
  if (!available() || consent() !== "yes" || active) return;
  const page = safePage(location.origin, location.pathname, analyticsRoutes);
  if (!page) return;
  // Google can observe History API changes independently of send_page_view.
  // Keep the tag in a stable document so only our router dispatches pageviews.
  const element = document.createElement("iframe");
  element.hidden = true;
  element.title = "Besøksanalyse";
  element.setAttribute("aria-hidden", "true");
  element.tabIndex = -1;
  element.referrerPolicy = "no-referrer";
  element.src = "/analytics-frame.html";
  element.onload = () => {
    if (!active || frame !== element || consent() !== "yes") return;
    const child = element.contentWindow;
    if (!child || !child.document.head) return;
    const flags = child as unknown as Record<string, unknown>;
    // Keep collection disabled until Google has processed the configuration.
    flags["ga-disable-" + id] = true;
    child.dataLayer = [];
    child.gtag = function () {
      // Google expects the arguments object in the data layer.
      // eslint-disable-next-line prefer-rest-params
      child.dataLayer!.push(arguments);
    };
    const tag = child.gtag;
    tag("set", { page_location: page, page_referrer: safeReferrer(document.referrer, location.origin),
      page_title: new URL(page).pathname });
    tag("js", new Date());
    tag("config", id, {
      send_page_view: false, page_location: page, page_referrer: safeReferrer(document.referrer, location.origin),
      page_title: new URL(page).pathname, cookie_domain: "none", cookie_expires: 0,
      cookie_update: false, cookie_flags: "SameSite=Strict;Secure",
      allow_google_signals: false, allow_ad_personalization_signals: false,
      url_passthrough: false, ads_data_redaction: true, linker: { accept_incoming: false },
    });
    tag("config", id, {
      send_page_view: false, page_location: page, page_referrer: safeReferrer(document.referrer, location.origin),
      page_title: new URL(page).pathname, cookie_domain: "none", cookie_expires: 0,
      cookie_update: false, cookie_flags: "SameSite=Strict;Secure",
      allow_google_signals: false, allow_ad_personalization_signals: false,
      url_passthrough: false, ads_data_redaction: true, linker: { accept_incoming: false },
    });
    // The callback runs after the Google tag has processed the preceding commands.
    tag("get", id, "client_id", () => {
      if (!active || frame !== element || consent() !== "yes") return;
      flags["ga-disable-" + id] = false;
      frameTag = tag;
      const queued = pending;
      pending = [];
      for (const args of queued) tag(...args);
    });
    const script = child.document.createElement("script");
    script.async = true;
    script.referrerPolicy = "no-referrer";
    script.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
    script.onerror = () => {
      if (frame !== element) return;
      active = false;
      frameTag = undefined;
      pending = [];
      lastPage = "";
      element.remove();
      frame = null;
      window.removeEventListener("storage", onStorage);
    };
    child.document.head.appendChild(script);
  };
  frame = element;
  active = true;
  window.addEventListener("storage", onStorage);
  document.body.appendChild(element);
}
export function pageView(path: string) {
  if (!active || consent() !== "yes") return;
  const page = safePage(location.origin, path, analyticsRoutes);
  if (!page || page === lastPage) return;
  const referrer = lastPage || safeReferrer(document.referrer, location.origin);
  lastPage = page;
  const fields = { page_location: page, page_referrer: referrer, page_title: path };
  send("set", fields);
  send("event", "page_view", fields);
}
export function track(event: AnalyticsEvent) {
  if (!active || consent() !== "yes" || !isAnalyticsEvent(event)) return;
  const page = safePage(location.origin, location.pathname, analyticsRoutes);
  if (!page) return;
  try { send("event", event, { page_location: page, page_title: location.pathname }); }
  catch { /* Measurement must never interrupt the product. */ }
}
