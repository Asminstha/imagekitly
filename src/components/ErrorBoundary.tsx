import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State { error: Error | null }

/** Catches render errors so one broken page never white-screens the whole app. */
export class ErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: Error): State { return { error }; }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    // Nothing is sent anywhere: log locally for developers only.
    console.error('ImageKitly UI error', error, info.componentStack);
  }

  override componentDidUpdate(prev: { resetKey?: string }): void {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  override render(): ReactNode {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="container-ik py-24 text-center">
        <h1 className="text-3xl">Something went wrong on this page</h1>
        <p className="mx-auto mt-3 max-w-md text-muted">Your images were not uploaded and nothing was lost on a server. Reloading the page usually fixes this.</p>
        <button type="button" onClick={() => window.location.reload()} className="mt-6 min-h-[44px] rounded-lg bg-accent px-5 font-semibold text-[#15161a]">Reload page</button>
      </div>
    );
  }
}
