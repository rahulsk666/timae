import { useEffect, useState } from "react";

import { getDatabase } from "@/db";

type DatabaseState = {
  ready: boolean;
  error: Error | null;
};

/**
 * Opens and migrates SQLite once per launch. The root layout keeps the
 * splash screen up until this resolves, so screens never race the schema.
 */
export function useLocalDatabase(): DatabaseState {
  const [state, setState] = useState<DatabaseState>({
    ready: false,
    error: null,
  });

  useEffect(() => {
    let active = true;

    getDatabase()
      .then(() => {
        if (active) {
          setState({ ready: true, error: null });
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setState({
            ready: false,
            error:
              error instanceof Error
                ? error
                : new Error("Could not open the local database"),
          });
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return state;
}
