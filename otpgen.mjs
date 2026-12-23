#!/usr/bin/env node
// zuzal: generate one-time login codes (TOTP and HOTP) from a shared secret.
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

export function base32Decode(text) {
  const clean = text.replace(/[\s-]/g, "").replace(/=+$/, "").toUpperCase();
  if (!/^[A-Z2-7]+$/.test(clean)) throw new Error("secret is not valid base32");
  let bits = 0, value = 0;
  const out = [];
  for (const ch of clean) {
    value = ((value << 5) | "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(ch)) & 0xfff;
    bits += 5;
    if (bits >= 8) { bits -= 8; out.push((value >>> bits) & 0xff); }
  }
  if (!out.length) throw new Error("secret is too short");
  return Buffer.from(out);
}

export function hotp(key, counter, digits = 6, algorithm = "sha1") {
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const mac = createHmac(algorithm, key).update(message).digest();
  const offset = mac[mac.length - 1] & 0x0f;
  const number = mac.readUInt32BE(offset) & 0x7fffffff;
  return String(number % 10 ** digits).padStart(digits, "0");
}

export function parseSecret(input) {
  const text = input.trim();
  if (!text.startsWith("otpauth://")) return { secret: text };
  const url = new URL(text);
  const q = url.searchParams;
  if (!q.get("secret")) throw new Error("URI has no secret parameter");
  return {
    secret: q.get("secret"), type: url.host, label: decodeURIComponent(url.pathname.slice(1)),
    digits: q.get("digits"), period: q.get("period"), counter: q.get("counter"),
    algorithm: q.get("algorithm")?.toLowerCase(),
  };
}

function main() {
  const { values } = parseArgs({
    options: {
      file: { type: "string", short: "f" }, digits: { type: "string" }, period: { type: "string" },
      algorithm: { type: "string" }, counter: { type: "string" }, time: { type: "string" },
    },
  });
  const raw = values.file ? readFileSync(values.file, "utf8") : process.env.OTP_SECRET ?? (process.stdin.isTTY ? "" : readFileSync(0, "utf8"));
  if (!raw.trim()) throw new Error("no secret: use --file, OTP_SECRET or stdin");
  const entries = raw.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
  for (const entry of entries) {
    const p = parseSecret(entry);
    const digits = Number(values.digits ?? p.digits ?? 6);
    const period = Number(values.period ?? p.period ?? 30);
    const algorithm = values.algorithm ?? p.algorithm ?? "sha1";
    if (![6, 7, 8].includes(digits)) throw new Error("digits must be 6, 7 or 8");
    if (!["sha1", "sha256", "sha512"].includes(algorithm)) throw new Error("algorithm must be sha1, sha256 or sha512");
    if (!Number.isInteger(period) || period < 1) throw new Error("period must be a positive integer");
    const counter = values.counter ?? (p.type === "hotp" ? p.counter : null);
    if (p.type === "hotp" && counter === null) throw new Error("HOTP needs a counter");
    const label = p.label ? `  ${p.label}` : "";
    const key = base32Decode(p.secret);
    if (counter !== null) console.log(`${hotp(key, counter, digits, algorithm)}  counter ${counter}${label}`);
    else {
      const now = Number(values.time ?? Math.floor(Date.now() / 1000));
      if (!Number.isInteger(now) || now < 0) throw new Error("--time wants unix seconds");
      console.log(`${hotp(key, Math.floor(now / period), digits, algorithm)}  ${period - (now % period)}s left${label}`);
    }
  }
}

try { main(); } catch (err) { console.error(`otpgen: ${err.message}`); process.exitCode = 1; }
