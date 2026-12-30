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
        <div className="min-h-screen flex items-center justify-center p-6">
          <div className="panel max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-6 h-6 text-[var(--red-fg)] shrink-0" />
              <h1 className="text-lg font-semibold">GCC-OS Workbench Boundary Triggered</h1>
            </div>
            <p className="text-sm text-[var(--text-secondary)]">
              The client Error Boundary caught an unhandled rendering exception while preserving
              backend deterministic state.
            </p>
            <pre className="panel-elevated p-3 text-xs font-mono overflow-x-auto text-[var(--red-fg)]">
              {this.state.errorMessage}
            </pre>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: "" });
                window.location.reload();
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium bg-[var(--accent-strong)] text-white hover:opacity-90 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Command Center
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
