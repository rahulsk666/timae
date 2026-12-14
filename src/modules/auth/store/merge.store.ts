import { create } from "zustand";

import type { WorkspaceCounts } from "../services/workspace-counts.service";

export type MergeChoice = "merge" | "cloud" | "cancel";

type MergeRequest = {
  userId: string;
  email: string | null;
  /** Guest rows waiting on this device. */
  local: WorkspaceCounts;
  /** Account rows already in the cloud, or `null` when offline. */
  cloud: WorkspaceCounts | null;
  resolve: (choice: MergeChoice) => void;
};

type MergeState = {
  request: MergeRequest | null;
  decide: (choice: MergeChoice) => void;
};

/**
 * A guest sign-in is paused until the person chooses what happens to the
 * rows they wrote before signing in. The auth action awaits the promise,
 * so the button stays busy and the decision cannot be skipped by
 * navigating away.
 */
export const useMergeStore = create<MergeState>((set, get) => ({
  request: null,

  decide: (choice) => {
    const request = get().request;

    set({ request: null });
    request?.resolve(choice);
  },
}));

export function requestMergeDecision(
  input: Omit<MergeRequest, "resolve">,
): Promise<MergeChoice> {
  return new Promise((resolve) => {
    useMergeStore.setState({
      request: {
        ...input,
        resolve,
      },
    });
  });
}
