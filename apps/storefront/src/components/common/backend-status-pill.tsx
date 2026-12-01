"use client";

import React, { useState, useEffect, useCallback } from "react";

interface HealthState {
  status: "checking" | "online" | "offline";
  latencyMs: number | null;
  lastChecked: Date | null;
  error?: string;
}

export function BackendStatusPill() {
  const [health, setHealth] = useState<HealthState>({
    status: "checking",
    latencyMs: null,
    lastChecked: null,
  });
  const [isExpanded, setIsExpanded] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  const apiUrl =
    process.env.NEXT_PUBLIC_API_URL ||
    process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ||
    "https://talaro-production.up.railway.app";

  const checkHealth = useCallback(async () => {
    setHealth((prev) => ({ ...prev, status: "checking" }));
    const startTime = performance.now();

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const res = await fetch(`${apiUrl}/health`, {
        method: "GET",
        mode: "cors",
        signal: controller.signal,
        cache: "no-store",
      });
      clearTimeout(timeoutId);

      const endTime = performance.now();
      const latency = Math.round(endTime - startTime);

      if (res.ok) {
        setHealth({
          status: "online",
          latencyMs: latency,
          lastChecked: new Date(),
        });
      } else {
        setHealth({
          status: "offline",
          latencyMs: latency,
          lastChecked: new Date(),
          error: `HTTP ${res.status}`,
        });
      }
    } catch (err: any) {
      setHealth({
        status: "offline",
        latencyMs: null,
        lastChecked: new Date(),
        error: err.name === "AbortError" ? "Timeout (6s)" : "Network Error",
      });
    }
  }, [apiUrl]);

  useEffect(() => {
    checkHealth();
    // Re-check every 60 seconds
    const interval = setInterval(checkHealth, 60000);
    return () => clearInterval(interval);
  }, [checkHealth]);

  if (isDismissed) {
    return (
      <button
        onClick={() => setIsDismissed(false)}
        aria-label="Show backend connection status"
        className="fixed bottom-3 right-3 z-40 w-7 h-7 rounded-full bg-component-secondary border border-primary shadow-md flex items-center justify-center hover:scale-105 transition-transform"
        title="Show backend status"
      >
        <span
          className={`w-2.5 h-2.5 rounded-full ${
            health.status === "online"
              ? "bg-emerald-500 animate-pulse"
              : health.status === "checking"
              ? "bg-slate-400"
              : "bg-amber-500"
          }`}
        />
      </button>
    );
  }

  const hostname = apiUrl.replace(/^https?:\/\//, "");

  return (
    <aside
      aria-label="Backend connection status"
      className="fixed bottom-3 right-3 z-40 select-none font-sans"
    >
      {!isExpanded ? (
        // Compact Pill
        <div
          onClick={() => setIsExpanded(true)}
          className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-component-secondary/95 backdrop-blur-sm border border-primary shadow-md hover:bg-component-primary transition-all cursor-pointer text-xs"
        >
          <span className="relative flex h-2 w-2">
            {health.status === "online" && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            )}
            <span
              className={`relative inline-flex rounded-full h-2 w-2 ${
                health.status === "online"
                  ? "bg-emerald-500"
                  : health.status === "checking"
                  ? "bg-slate-400"
                  : "bg-amber-500 animate-pulse"
              }`}
            />
          </span>

          <span className="font-medium text-primary">
            {health.status === "online"
              ? "Live Catalog"
              : health.status === "checking"
              ? "Connecting..."
              : "Reconnecting..."}
          </span>

          {health.status === "online" && health.latencyMs !== null && (
            <span className="text-[10px] text-secondary border-l border-primary pl-1.5">
              {health.latencyMs}ms
            </span>
          )}
        </div>
      ) : (
        // Expanded Details Card
        <div className="w-72 bg-component-secondary rounded-md border border-primary shadow-xl p-3.5 text-xs text-secondary space-y-2.5 animate-in fade-in zoom-in-95 duration-150">
          <div className="flex items-center justify-between border-b border-primary pb-2">
            <div className="flex items-center gap-1.5 font-semibold text-primary">
              <span
                className={`w-2 h-2 rounded-full ${
                  health.status === "online"
                    ? "bg-emerald-500"
                    : health.status === "checking"
                    ? "bg-slate-400"
                    : "bg-amber-500"
                }`}
              />
              <span>Railway API Status</span>
            </div>
            <div className="flex items-center gap-1 text-secondary">
              <button
                onClick={() => setIsDismissed(true)}
                className="hover:text-primary p-0.5 rounded text-[11px]"
                title="Minimize completely"
              >
                Hide
              </button>
              <button
                onClick={() => setIsExpanded(false)}
                className="hover:text-primary p-0.5 rounded text-sm leading-none"
                title="Collapse"
              >
                ✕
              </button>
            </div>
          </div>

          <div className="space-y-1.5 text-[11px]">
            <div className="flex justify-between">
              <span className="text-secondary">Target Endpoint</span>
              <span
                className="font-mono text-primary truncate max-w-[150px]"
                title={apiUrl}
              >
                {hostname}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-secondary">Connection</span>
              <span
                className={`font-semibold ${
                  health.status === "online"
                    ? "text-emerald-600"
                    : health.status === "checking"
                    ? "text-secondary"
                    : "text-amber-600"
                }`}
              >
                {health.status === "online"
                  ? "Operational (200 OK)"
                  : health.status === "checking"
                  ? "Checking..."
                  : `Offline (${health.error || "Unreachable"})`}
              </span>
            </div>
            {health.latencyMs !== null && (
              <div className="flex justify-between">
                <span className="text-secondary">Latency</span>
                <span className="font-mono text-primary">
                  {health.latencyMs} ms
                </span>
              </div>
            )}
            {health.lastChecked && (
              <div className="flex justify-between text-[10px] text-secondary pt-0.5">
                <span>Last Verified</span>
                <span>{health.lastChecked.toLocaleTimeString()}</span>
              </div>
            )}
          </div>

          <div className="pt-1 flex gap-2">
            <button
              onClick={checkHealth}
              disabled={health.status === "checking"}
              className="flex-1 py-1.5 px-2 bg-component-primary hover:bg-component-hover text-primary rounded-md font-medium text-[11px] transition-colors disabled:opacity-50"
            >
              {health.status === "checking" ? "Verifying..." : "Ping Railway"}
            </button>
            <a
              href={`${apiUrl}/health`}
              target="_blank"
              rel="noreferrer"
              className="py-1.5 px-2.5 border border-primary hover:bg-component-primary text-primary rounded-md font-medium text-[11px] transition-colors"
            >
              Open API ↗
            </a>
          </div>
        </div>
      )}
    </aside>
  );
}
