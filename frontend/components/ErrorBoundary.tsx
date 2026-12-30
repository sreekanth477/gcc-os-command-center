"use client";

import React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error?.message ?? "Unexpected UI failure" };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh flex items-center justify-center p-6">
          <div className="surface-panel max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-[var(--rose-fg)] shrink-0" />
              <h1 className="text-base font-semibold">GCC-OS Workbench Boundary Triggered</h1>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              The client Error Boundary caught a rendering exception while preserving backend
              deterministic SQLite state.
            </p>
            <pre className="surface-elevated p-3 text-xs font-mono overflow-x-auto text-[var(--rose-fg)]">
              {this.state.errorMessage}
            </pre>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: "" });
                window.location.reload();
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold bg-[var(--indigo-solid)] text-white hover:bg-[var(--indigo-hover)] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reload Command Center
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
