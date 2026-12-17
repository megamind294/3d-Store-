'use client';

import {Component, useState, useSyncExternalStore, type ErrorInfo, type ReactNode} from 'react';
import {detectWebGL, prefersReducedMotion, subscribeToReducedMotion} from '../../lib/experience';

type ExperienceSwitcherProps = {
  scene: ReactNode;
  fallback: ReactNode;
};

class SceneErrorBoundary extends Component<{children: ReactNode; fallback: ReactNode}, {failed: boolean}> {
  state = {failed: false};

  static getDerivedStateFromError() {
    return {failed: true};
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('3D showroom failed', error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return <div><p role="alert">The 3D showroom could not load. The conventional catalog is still available.</p>{this.props.fallback}</div>;
  }
}

export function ExperienceSwitcher({scene, fallback}: ExperienceSwitcherProps) {
  const [mode, setMode] = useState<'list' | '3d'>('list');
  const webGLAvailable = useSyncExternalStore(
    () => () => undefined,
    detectWebGL,
    () => false,
  );
  const reducedMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    prefersReducedMotion,
    () => false,
  );

  const status = !webGLAvailable
      ? '3D is unavailable on this device. The complete product catalog remains available.'
      : reducedMotion
        ? 'Reduced motion is active. Automatic camera movement is disabled.'
        : 'Choose the shopping experience that works best for you.';

  return (
    <section className="experience" aria-labelledby="experience-title">
      <div className="experience-heading">
        <div>
          <p className="eyebrow">CHOOSE YOUR EXPERIENCE</p>
          <h2 id="experience-title">Enter the showroom your way</h2>
        </div>
        <div className="mode-switch" aria-label="Shopping experience">
          <button
            type="button"
            aria-pressed={mode === '3d'}
            disabled={!webGLAvailable}
            onClick={() => setMode('3d')}
          >
            Explore in 3D
          </button>
          <button
            type="button"
            aria-pressed={mode === 'list'}
            onClick={() => setMode('list')}
          >
            Browse products
          </button>
        </div>
      </div>
      <p className="experience-status" role="status">{status}</p>
      <div className="experience-content">
        {mode === '3d' && webGLAvailable
          ? <SceneErrorBoundary key={mode} fallback={fallback}>{scene}</SceneErrorBoundary>
          : fallback}
      </div>
    </section>
  );
}
