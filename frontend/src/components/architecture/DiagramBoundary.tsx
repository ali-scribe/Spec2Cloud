/**
 * Catches a render error in the explorer, so a failed drawing degrades to
 * the "could not be drawn" notice with the connection list still visible
 * (Requirements 5.5, 5.9) instead of breaking the results.
 */
import { Component, type ReactNode } from "react";

interface Props {
  fallback: ReactNode;
  children: ReactNode;
}

export class DiagramBoundary extends Component<Props, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
