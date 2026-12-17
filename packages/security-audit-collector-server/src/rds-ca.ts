// Bundled AWS RDS global certificate authority bundle (design D5).
//
// Downloaded from https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem
// and shipped inside `certs/rds-global-bundle.pem` so IAM database connections
// verify the server certificate against the RDS roots rather than relying on
// host trust stores or unverified TLS.

import { readFileSync } from "node:fs";
import { URL } from "node:url";

const BUNDLED_CA_URL = new URL("../certs/rds-global-bundle.pem", import.meta.url);
const PEM_BEGIN = "-----BEGIN CERTIFICATE-----";
const PEM_END = "-----END CERTIFICATE-----";

let cachedCaPem: string | undefined;

export function isValidCaPem(pem: unknown): pem is string {
  return typeof pem === "string" && pem.includes(PEM_BEGIN) && pem.includes(PEM_END);
}

export function loadBundledRdsCaPem(): string {
  if (cachedCaPem !== undefined) return cachedCaPem;
  const pem = readFileSync(BUNDLED_CA_URL, "utf8");
  if (!isValidCaPem(pem)) {
    throw new Error("bundled RDS certificate authority file is empty or malformed");
  }
  cachedCaPem = pem;
  return pem;
}
