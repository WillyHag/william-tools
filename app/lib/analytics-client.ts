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
let measurementId = "";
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
export function stop() {
  if (!active) return;
  // Prevent queued Google beacons from flushing while the document unloads.
  // This policy lasts only until the immediate reload with consent denied.
  const policy = document.createElement("meta");
  policy.httpEquiv = "Content-Security-Policy";
  policy.content = "connect-src 'self'; img-src 'self' data: blob:";
  document.head.appendChild(policy);
  (window as unknown as Record<string, unknown>)["ga-disable-" + measurementId] = true;
  for (const cookie of document.cookie.split(";")) {
    const name = cookie.split("=")[0].trim();
    if (name === "_ga" || name.startsWith("_ga_"))
      document.cookie = name + "=; Max-Age=0; Path=/; Secure; SameSite=Strict";
  }
  active = false;
  window.location.reload();
}
export function activate() {
  if (!available() || consent() !== "yes" || active) return;
  const page = safePage(location.origin, location.pathname, analyticsRoutes);
  if (!page) return;
  measurementId = id;
  window.dataLayer = window.dataLayer ?? [];
  window.gtag = function () {
    // Google documents the arguments object as the tag queue format.
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  const tag = window.gtag;
  // Set safe defaults before the Google tag can generate its first request.
  tag("set", { page_location: page, page_referrer: safeReferrer(document.referrer, location.origin), page_title: location.pathname });
  tag("js", new Date());
  tag("config", id, {
    send_page_view: false, page_location: page, page_referrer: safeReferrer(document.referrer, location.origin),
    page_title: location.pathname, cookie_domain: "none", cookie_expires: 0,
    cookie_update: false, cookie_flags: "SameSite=Strict;Secure",
    allow_google_signals: false, allow_ad_personalization_signals: false,
    url_passthrough: false, ads_data_redaction: true, linker: { accept_incoming: false },
  });
  const script = document.createElement("script");
  script.async = true;
  script.referrerPolicy = "no-referrer";
  script.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
  script.onerror = () => { active = false; };
  document.head.appendChild(script);
  active = true;
}
export function pageView(path: string) {
  if (!active || consent() !== "yes") return;
  const page = safePage(location.origin, path, analyticsRoutes);
  if (!page || page === lastPage) return;
  const referrer = lastPage || safeReferrer(document.referrer, location.origin);
  lastPage = page;
  window.gtag?.("set", { page_location: page, page_referrer: referrer, page_title: path });
  window.gtag?.("event", "page_view", { page_location: page, page_referrer: referrer, page_title: path });
}
export function track(event: AnalyticsEvent) {
  if (!active || consent() !== "yes" || !isAnalyticsEvent(event)) return;
  const page = safePage(location.origin, location.pathname, analyticsRoutes);
  if (!page) return;
  try { window.gtag?.("event", event, { page_location: page, page_title: location.pathname }); }
  catch { /* Measurement must never interrupt the product. */ }
}
