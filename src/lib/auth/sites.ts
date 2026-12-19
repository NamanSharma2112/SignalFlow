import "server-only";
import { isTemplateId } from "../templates";
import { normaliseDomain } from "./core";

/** Sites the collector accepts without registration. */
export const LAB_SITE = "signalflow-lab";
export const SELF_SITE = "signalflow-app";
export const BUILTIN_SITES = new Set([LAB_SITE, SELF_SITE]);

/** IDs the deployment owner may claim for events sent before accounts existed. */
export const CLAIMABLE_ID = /^[a-z0-9][a-z0-9_-]{2,63}$/;

export function siteFields(body: Record<string, unknown>, partial: boolean) {
  const out: { name?: string; domain?: string; template?: string } = {};
  if (body.name !== undefined || !partial) {
    const name = String(body.name ?? "").trim();
    if (!name) return { error: "Give the site a name." };
    out.name = name.slice(0, 80);
  }
  if (body.domain !== undefined || !partial) {
    const domain = normaliseDomain(body.domain);
    if (domain === null) return { error: "That doesn't look like a domain. Use something like shop.example.com." };
    out.domain = domain;
  }
  if (body.template !== undefined || !partial) {
    out.template = isTemplateId(body.template) ? body.template : "ecommerce";
  }
  return { fields: out };
}
