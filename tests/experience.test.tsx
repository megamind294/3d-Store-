import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {ExperienceSwitcher} from '../components/experience/ExperienceSwitcher';
import {detectWebGL, prefersReducedMotion} from '../lib/experience';

function setMotionPreference(matches: boolean) {
  vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({
    matches,
    media: '(prefers-reduced-motion: reduce)',
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('experience capability detection', () => {
  it('returns false when WebGL context creation is unavailable', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    expect(detectWebGL()).toBe(false);
  });

  it('returns false instead of crashing when context creation throws', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
      throw new Error('blocked graphics context');
    });
    expect(detectWebGL()).toBe(false);
  });

  it('reads the operating-system reduced-motion preference', () => {
    setMotionPreference(true);
    expect(prefersReducedMotion()).toBe(true);
  });
});

describe('experience switcher', () => {
  it('keeps the catalog available and explains an unavailable 3D mode', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    setMotionPreference(false);
    render(<ExperienceSwitcher scene={<p>3D showroom</p>} fallback={<p>Product catalog</p>}/>);

    expect(await screen.findByText('Product catalog')).toBeInTheDocument();
    expect(screen.getByRole('button', {name: 'Explore in 3D'})).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('3D is unavailable on this device');
  });

  it('lets the user choose 3D while preserving reduced-motion behavior', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as never);
    setMotionPreference(true);
    const user = userEvent.setup();
    render(<ExperienceSwitcher scene={<p>3D showroom</p>} fallback={<p>Product catalog</p>}/>);

    await user.click(await screen.findByRole('button', {name: 'Explore in 3D'}));

    expect(screen.getByText('3D showroom')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Reduced motion is active');
    await user.click(screen.getByRole('button', {name: 'Browse products'}));
    expect(screen.getByText('Product catalog')).toBeInTheDocument();
  });
});
