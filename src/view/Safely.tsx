import React from 'react';

/** Keeps one broken demo or theme part from taking the slide down. */
export class Safely extends React.Component<{ children: React.ReactNode; instead?: React.ReactNode }, { failed: boolean }> {
  declare props: { children: React.ReactNode; instead?: React.ReactNode };
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.instead ?? null : this.props.children;
  }
}
