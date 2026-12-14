import Constants, { ExecutionEnvironment } from "expo-constants";
import { useEffect, useState } from "react";
import { Platform } from "react-native";

import { getDatabase } from "@/db";

import {
  fetchRelease,
  releasePlatform,
  type AppRelease,
} from "../api/releases.api";
import {
  dismissRelease,
  isDismissed,
  readCachedRelease,
  readDismissedRelease,
  writeCachedRelease,
} from "../services/release.service";

export type UpdateStatus = "none" | "optional" | "required";

type VersionInfo = {
  version: string;
  build: number;
};

const CHECK_TIMEOUT = 3000;

function parseVersion(value: string): number[] {
  return value
    .split(/[.+-]/)
    .map((part) => Number.parseInt(part, 10))
    .map((part) => (Number.isFinite(part) ? part : 0));
}

/** Returns < 0 when `a` is older than `b`. */
export function compareVersions(a: string, b: string): number {
  const left = parseVersion(a);
  const right = parseVersion(b);
  const length = Math.max(left.length, right.length);

  for (let index = 0; index < length; index += 1) {
    const diff = (left[index] ?? 0) - (right[index] ?? 0);

    if (diff !== 0) {
      return diff < 0 ? -1 : 1;
    }
  }

  return 0;
}

function currentVersion(): VersionInfo {
  const version = Constants.expoConfig?.version ?? "1.0.0";

  if (Platform.OS === "ios") {
    const buildNumber = Constants.platform?.ios?.buildNumber;

    return { version, build: Number.parseInt(buildNumber ?? "0", 10) || 0 };
  }

  if (Platform.OS === "android") {
    const versionCode = Constants.platform?.android?.versionCode;

    return { version, build: Number(versionCode ?? 0) || 0 };
  }

  return { version, build: 0 };
}

export function evaluateRelease(
  release: AppRelease,
  current: VersionInfo,
  dismissed: string | null,
): UpdateStatus {
  // An unknown native build (dev client, Expo Go, web) never forces an
  // update; the store build is the only thing that can be behind.
  const tooOldToRun =
    compareVersions(current.version, release.min_supported_version) < 0 ||
    (current.build > 0 && current.build < release.min_supported_build);

  if (tooOldToRun) {
    return "required";
  }

  const behind =
    compareVersions(current.version, release.latest_version) < 0 ||
    (current.build > 0 && current.build < release.latest_build);

  if (behind && !isDismissed(release, dismissed)) {
    return "optional";
  }

  return "none";
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/**
 * Explain whether this build should prompt for a new version.
 *
 * The check runs once per launch, times out quickly, falls back to the
 * cached policy when offline, and is skipped entirely in development
 * and Expo Go where the native build number does not describe a store
 * binary.
 */
export function useAppUpdateCheck() {
  const [release, setRelease] = useState<AppRelease | null>(null);
  const [status, setStatus] = useState<UpdateStatus>("none");

  useEffect(() => {
    const platform = releasePlatform();

    if (
      __DEV__ ||
      !platform ||
      Constants.executionEnvironment === ExecutionEnvironment.StoreClient
    ) {
      return;
    }

    let active = true;

    const run = async () => {
      const db = await getDatabase();
      let fresh: AppRelease | null = null;

      try {
        fresh = await withTimeout(fetchRelease(platform), CHECK_TIMEOUT);
      } catch {
        // Offline or slow: the cached policy below is just as valid.
      }

      if (fresh) {
        try {
          await writeCachedRelease(db, platform, fresh);
        } catch {
          // A cache write failure must not block the gate.
        }
      }

      const policy = fresh ?? (await readCachedRelease(db, platform));

      if (!policy || !active) {
        return;
      }

      const dismissed = await readDismissedRelease(db);

      if (!active) {
        return;
      }

      const next = evaluateRelease(policy, currentVersion(), dismissed);

      setRelease(policy);
      setStatus(next);
    };

    void run().catch(() => {
      // No policy is a supported state: the app opens normally.
    });

    return () => {
      active = false;
    };
  }, []);

  const dismiss = () => {
    if (!release) {
      setStatus("none");
      return;
    }

    setStatus("none");

    void getDatabase()
      .then((db) => dismissRelease(db, release))
      .catch(() => {
        // Worst case the prompt returns next launch.
      });
  };

  return { status, release, dismiss };
}
