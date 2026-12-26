import { Component, type ErrorInfo, type ReactNode } from "react";
import { RotateCcw } from "lucide-react";

type Props = {
  title: string;
  onRetry: () => void;
  children: ReactNode;
};

type State = { hasError: boolean };

export class GameErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Handled gracefully by retry UI
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <section className="station" aria-label={`${this.props.title} failed to load`}>
        <div className="station-fallback">
          <h2>Could not load {this.props.title}</h2>
          <p>Check your connection and try loading this game again.</p>
          <button
            type="button"
            className="arcade-button primary"
            onClick={() => {
              this.setState({ hasError: false });
              this.props.onRetry();
            }}
          >
            <RotateCcw size={16} aria-hidden="true" /> Retry
          </button>
        </div>
      </section>
    );
  }
}
