'use client';

import {Component, useCallback, useRef, useState, useSyncExternalStore, type ErrorInfo, type ReactNode} from 'react';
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
  const [contextLost, setContextLost] = useState(false);
  const browseButton = useRef<HTMLButtonElement>(null);

  const watchScene = useCallback((container: HTMLDivElement | null) => {
    if (!container) return;
    // WebGL context loss does not bubble. Capture it on the scene wrapper.
    function onContextLost(event: Event) {
      if (!(event.target instanceof HTMLCanvasElement)) return;
      if (container?.contains(document.activeElement)) browseButton.current?.focus();
      setMode('list');
      setContextLost(true);
    }
    container.addEventListener('webglcontextlost', onContextLost, true);
    return () => container.removeEventListener('webglcontextlost', onContextLost, true);
  }, []);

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
            onClick={() => { setContextLost(false); setMode('3d'); }}
          >
            Explore in 3D
          </button>
          <button
            type="button"
            ref={browseButton}
            aria-pressed={mode === 'list'}
            onClick={() => setMode('list')}
          >
            Browse products
          </button>
        </div>
      </div>
      <p className="experience-status" role="status">{status}</p>
      {contextLost && <p role="alert">The 3D showroom lost its graphics connection. You can browse the catalog or try 3D again.</p>}
      <div className="experience-content">
        {mode === '3d' && webGLAvailable
          ? <div ref={watchScene}><SceneErrorBoundary key={mode} fallback={fallback}>{scene}</SceneErrorBoundary></div>
          : fallback}
      </div>
    </section>
  );
}
