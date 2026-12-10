"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type PreviewVersion = "v2" | "v3";

/**
 * Single feature flag to hide the temporary V2 | V3 local comparison switcher
 * before final production cutover once V3 is approved.
 */
export const ENABLE_VERSION_SWITCHER = false;

const DEFAULT_VERSION: PreviewVersion = "v3";
const STORAGE_KEY = "verdant-preview-engine-version";

interface PreviewVersionContextValue {
  version: PreviewVersion;
  setVersion: (next: PreviewVersion) => void;
}

const PreviewVersionContext = createContext<PreviewVersionContextValue>({
  version: DEFAULT_VERSION,
  setVersion: () => {},
});

function parseQueryVersion(search: string): PreviewVersion | null {
  try {
    const params = new URLSearchParams(search);
    const raw = params.get("v");
    if (raw === "2" || raw === "v2") return "v2";
    if (raw === "3" || raw === "v3") return "v3";
  } catch {
    // Ignore malformed query string
  }
  return null;
}

function readStoredVersion(): PreviewVersion | null {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "v2" || stored === "v3") return stored;
  } catch {
    // Ignore restricted storage environments
  }
  return null;
}

export function PreviewVersionProvider({ children }: { children: ReactNode }) {
  const [version, setVersionState] = useState<PreviewVersion>(DEFAULT_VERSION);

  useEffect(() => {
    if (!ENABLE_VERSION_SWITCHER || typeof window === "undefined") return;
    const fromQuery = parseQueryVersion(window.location.search);
    if (fromQuery) {
      setVersionState(fromQuery);
      try {
        window.localStorage.setItem(STORAGE_KEY, fromQuery);
      } catch {
        // Ignore storage write errors
      }
      return;
    }
    const stored = readStoredVersion();
    if (stored) {
      setVersionState(stored);
    }
  }, []);

  const setVersion = useCallback((next: PreviewVersion) => {
    setVersionState(next);
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors
    }
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("v", next === "v3" ? "3" : "2");
      window.history.replaceState(null, "", url.toString());
    } catch {
      // Ignore history API errors in restricted contexts
    }
  }, []);

  const value = useMemo(
    () => ({ version, setVersion }),
    [version, setVersion]
  );

  return (
    <PreviewVersionContext.Provider value={value}>
      {children}
    </PreviewVersionContext.Provider>
  );
}

export function usePreviewVersion(): PreviewVersionContextValue {
  return useContext(PreviewVersionContext);
}

interface PreviewVersionSwitcherProps {
  compact?: boolean;
}

export function PreviewVersionSwitcher({
  compact = false,
}: PreviewVersionSwitcherProps) {
  const { version, setVersion } = usePreviewVersion();

  if (!ENABLE_VERSION_SWITCHER) {
    return null;
  }

  return (
    <div
      role="group"
      aria-label="Переключатель версии фонового движка"
      className="inline-flex shrink-0 items-center rounded-[3px] border border-[var(--line-strong)] bg-[rgba(9,13,19,0.72)] p-0.5 backdrop-blur-md"
    >
      <button
        type="button"
        onClick={() => setVersion("v2")}
        aria-pressed={version === "v2"}
        className={`cursor-pointer rounded-[2px] font-medium whitespace-nowrap transition-colors ${
          compact ? "px-2 py-1 text-[11px]" : "px-2.5 py-1 text-[11px] normal-case tracking-[0.04em]"
        } ${
          version === "v2"
            ? "bg-[var(--gold)] text-[#05070A]"
            : "text-[var(--ink-soft)] hover:text-[var(--ink)]"
        }`}
      >
        {compact ? "V2" : "V2 · Кино"}
      </button>
      <button
        type="button"
        onClick={() => setVersion("v3")}
        aria-pressed={version === "v3"}
        className={`cursor-pointer rounded-[2px] font-medium whitespace-nowrap transition-colors ${
          compact ? "px-2 py-1 text-[11px]" : "px-2.5 py-1 text-[11px] normal-case tracking-[0.04em]"
        } ${
          version === "v3"
            ? "bg-[var(--gold)] text-[#05070A]"
            : "text-[var(--ink-soft)] hover:text-[var(--ink)]"
        }`}
      >
        {compact ? "V3" : "V3 · 2.5D"}
      </button>
    </div>
  );
}
