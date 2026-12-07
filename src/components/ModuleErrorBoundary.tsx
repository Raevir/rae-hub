import { Component, ErrorInfo, ReactNode } from "react";
import { navigate } from "../router";

interface Props {
  name: string;
  children: ReactNode;
}

/**
 * Catches a module's errors (including failing to load its code), so the hub and the other
 * modules keep working; shows what happened and a way back.
 */
export class ModuleErrorBoundary extends Component<Props, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`Module "${this.props.name}" failed`, error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-xl font-semibold text-white">{this.props.name} ran into a problem</h1>
        <p className="mt-2 break-words text-sm text-gray-400">{this.state.error.message}</p>
        <div className="mt-6 flex justify-center gap-2">
          <button
            onClick={() => this.setState({ error: null })}
            className="h-11 rounded-xl bg-sky-600 px-4 font-semibold text-white hover:bg-sky-500"
          >
            Try again
          </button>
          <button
            onClick={() => navigate("/")}
            className="h-11 rounded-xl border border-white/15 px-4 text-white hover:bg-white/5"
          >
            Back to the hub
          </button>
        </div>
      </main>
    );
  }
}
