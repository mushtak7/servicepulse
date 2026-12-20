import net from "node:net";
import { z } from "zod";

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata.google.internal",
  "metadata.goog",
  "metadata",
  "instance-data",
]);

const BLOCKED_SUFFIXES = [".localhost", ".local", ".internal", ".home.arpa"];

function parseIpv4Octets(ip) {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;

  const octets = parts.map((part) => {
    if (!/^\d{1,3}$/.test(part)) return -1;
    return Number(part);
  });

  if (octets.some((octet) => octet < 0 || octet > 255)) return null;
  return octets;
}

function isBlockedIpv4(ip) {
  const octets = parseIpv4Octets(ip);
  if (!octets) return false;

  const [a, b] = octets;

  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 0 && octets[2] === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15
  if (a >= 224) return true; // multicast & reserved (224.0.0.0/3)

  return false;
}

function expandIpv6(address) {
  let normalized = address.toLowerCase();
  const zoneIndex = normalized.indexOf("%");
  if (zoneIndex !== -1) {
    normalized = normalized.slice(0, zoneIndex);
  }

  // Handle trailing dotted IPv4 segment (e.g., ::ffff:127.0.0.1)
  const lastColon = normalized.lastIndexOf(":");
  if (lastColon !== -1 && normalized.includes(".")) {
    const ipv4Part = normalized.slice(lastColon + 1);
    const octets = parseIpv4Octets(ipv4Part);
    if (!octets) return null;
    const high = ((octets[0] << 8) | octets[1]).toString(16);
    const low = ((octets[2] << 8) | octets[3]).toString(16);
    normalized = `${normalized.slice(0, lastColon)}:${high}:${low}`;
  }

  const halves = normalized.split("::");
  if (halves.length > 2) return null;

  const left = halves[0] ? halves[0].split(":").filter(Boolean) : [];
  const right = halves[1] ? halves[1].split(":").filter(Boolean) : [];

  if (halves.length === 2) {
    const missing = 8 - (left.length + right.length);
    if (missing < 0) return null;
    return [...left, ...Array(missing).fill("0"), ...right].map((g) =>
      parseInt(g, 16)
    );
  }

  if (left.length !== 8) return null;
  return left.map((g) => parseInt(g, 16));
}

function isBlockedIpv6(rawIp) {
  const groups = expandIpv6(rawIp);
  if (!groups || groups.some((g) => Number.isNaN(g) || g < 0 || g > 0xffff)) {
    return true;
  }

  const allZeroPrefix = groups.slice(0, 5).every((g) => g === 0);

  // :: (unspecified) and ::1 (loopback)
  if (allZeroPrefix && groups[5] === 0 && groups[6] === 0 && groups[7] <= 1) {
    return true;
  }

  // IPv4-mapped (::ffff:0:0/96) or IPv4-compatible (::/96)
  if (allZeroPrefix && (groups[5] === 0xffff || groups[5] === 0)) {
    const mappedIpv4 = [
      (groups[6] >> 8) & 0xff,
      groups[6] & 0xff,
      (groups[7] >> 8) & 0xff,
      groups[7] & 0xff,
    ].join(".");
    return isBlockedIpv4(mappedIpv4);
  }

  // NAT64 well-known prefix (64:ff9b::/96)
  if (
    groups[0] === 0x0064 &&
    groups[1] === 0xff9b &&
    groups[2] === 0 &&
    groups[3] === 0 &&
    groups[4] === 0 &&
    groups[5] === 0
  ) {
    const nat64Ipv4 = [
      (groups[6] >> 8) & 0xff,
      groups[6] & 0xff,
      (groups[7] >> 8) & 0xff,
      groups[7] & 0xff,
    ].join(".");
    return isBlockedIpv4(nat64Ipv4);
  }

  // fc00::/7 unique local addresses
  if ((groups[0] & 0xfe00) === 0xfc00) return true;
  // fe80::/10 link-local addresses
  if ((groups[0] & 0xffc0) === 0xfe80) return true;
  // ff00::/8 multicast addresses
  if ((groups[0] & 0xff00) === 0xff00) return true;

  return false;
}

export function isBlockedIp(ip) {
  const cleaned = ip.replace(/^\[|\]$/g, "");
  const version = net.isIP(cleaned);
  if (version === 4) return isBlockedIpv4(cleaned);
  if (version === 6) return isBlockedIpv6(cleaned);
  return false;
}

export function validateTargetUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { safe: false, reason: "Invalid URL format" };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return {
      safe: false,
      reason: "Only http:// and https:// URLs are allowed",
    };
  }

  if (parsed.username || parsed.password) {
    return {
      safe: false,
      reason: "Embedded URL credentials are not allowed",
    };
  }

  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (!hostname) {
    return { safe: false, reason: "URL must include a valid hostname" };
  }

  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    BLOCKED_SUFFIXES.some((suffix) => hostname.endsWith(suffix))
  ) {
    return {
      safe: false,
      reason: `Host "${hostname}" is blocked by SSRF policy`,
    };
  }

  const unbracketed = hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(unbracketed) && isBlockedIp(unbracketed)) {
    return {
      safe: false,
      reason: `IP address "${unbracketed}" is blocked by SSRF policy`,
    };
  }

  return { safe: true, url: parsed.toString(), hostname: unbracketed };
}

export function assertSafeUrl(rawUrl) {
  const result = validateTargetUrl(rawUrl);
  if (!result.safe) {
    const error = new Error(result.reason);
    error.code = "SSRF_BLOCKED";
    throw error;
  }
  return result;
}

const tagsSchema = z
  .array(
    z
      .string()
      .trim()
      .min(1, "Tag cannot be empty")
      .max(30, "Tag must be 30 characters or fewer")
  )
  .max(10, "A maximum of 10 tags is allowed")
  .transform((tags) => [...new Set(tags.map((tag) => tag.toLowerCase()))]);

export const ssrfSafeUrlSchema = z
  .string()
  .trim()
  .min(1, "URL is required")
  .max(2048, "URL must be 2048 characters or fewer")
  .superRefine((value, ctx) => {
    const result = validateTargetUrl(value);
    if (!result.safe) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: result.reason,
      });
    }
  });

export const createServiceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(80, "Name must be 80 characters or fewer"),
  url: ssrfSafeUrlSchema,
  method: z.enum(["GET", "HEAD"]).default("GET"),
  expectedStatus: z.coerce
    .number()
    .int("Expected status must be an integer")
    .min(100, "Expected status must be between 100 and 599")
    .max(599, "Expected status must be between 100 and 599")
    .default(200),
  intervalSec: z.coerce
    .number()
    .int("Interval must be an integer")
    .min(30, "Interval must be at least 30 seconds")
    .max(3600, "Interval must be 3600 seconds or fewer")
    .default(60),
  timeoutMs: z.coerce
    .number()
    .int("Timeout must be an integer")
    .min(1000, "Timeout must be at least 1000 ms")
    .max(15000, "Timeout must be 15000 ms or fewer")
    .default(5000),
  failureThreshold: z.coerce
    .number()
    .int("Failure threshold must be an integer")
    .min(1, "Failure threshold must be between 1 and 5")
    .max(5, "Failure threshold must be between 1 and 5")
    .default(2),
  isActive: z.boolean().default(true),
  tags: tagsSchema.default([]),
});

export const updateServiceSchema = createServiceSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export const listServicesQuerySchema = z.object({
  status: z.enum(["up", "degraded", "down", "pending"]).optional(),
  search: z.string().trim().max(100).optional(),
  tag: z.string().trim().max(30).optional(),
});

export const getServiceChecksQuerySchema = z.object({
  range: z.enum(["1h", "24h", "7d"]).default("24h"),
  limit: z.coerce.number().int().min(1).max(500).default(100),
});
