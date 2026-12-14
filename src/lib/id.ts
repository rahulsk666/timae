import * as Crypto from "expo-crypto";

/** A UUID generated on-device; IDs stay stable through cloud merges. */
export function createId() {
  return Crypto.randomUUID();
}
