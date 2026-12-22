import { Component, type ReactNode } from 'react'

type Props = { children: ReactNode; onError: () => void }

/**
 * Keeps a 3D failure (lost GPU, blocked WebGL, a broken model) from taking the
 * whole page down: the scene is dropped and the written content stays.
 */
export class SceneBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    console.warn('3D scene disabled:', error)
    this.props.onError()
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}
