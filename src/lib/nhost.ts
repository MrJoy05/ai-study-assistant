"use client";

import { createClient } from "@nhost/nhost-js";

const subdomain = process.env.NEXT_PUBLIC_NHOST_SUBDOMAIN;
const region = process.env.NEXT_PUBLIC_NHOST_REGION;

export const isNhostConfigured = Boolean(subdomain && region);

export const nhost = createClient({
  subdomain: subdomain || "local",
  region: region || "local"
});
