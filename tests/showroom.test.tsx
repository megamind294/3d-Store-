import {fireEvent, render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {StorefrontExperience} from '../components/shop/StorefrontExperience';
import {ExperienceSwitcher} from '../components/experience/ExperienceSwitcher';
import {CameraGuide} from '../components/scene/CameraRig';
import {SHOP_ORBIT_CONTROLS} from '../components/scene/ShopScene';
import {ProductFallback} from '../components/shop/ProductFallback';
import {testProducts} from './fixtures/catalog';

vi.mock('next/dynamic', () => ({
  default: () => function TestScene() { return <canvas aria-label="Test 3D scene" tabIndex={0}/>; },
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('semantic showroom fallback', () => {
  it('exposes every showroom product as a real HTML control', () => {
    render(<ProductFallback products={testProducts}/>);

    for (const name of [
      'Arc One Headphones',
      'Lumen Mechanical Keyboard',
      'Vector Mini Console',
      'Flux Smartwatch',
      'Halo Desk Light',
      'NovaPad Pro',
    ]) {
      expect(screen.getByRole('button', {name: `Inspect ${name}`})).toBeInTheDocument();
    }
  });

  it('inspects a product without requiring canvas interaction', async () => {
    const user = userEvent.setup();
    render(<ProductFallback products={testProducts}/>);

    await user.click(screen.getByRole('button', {name: 'Inspect Lumen Mechanical Keyboard'}));

    expect(screen.getByRole('region', {name: 'Selected product'})).toHaveTextContent('Precision input with a compact aluminium frame');
    expect(screen.getByRole('region', {name: 'Selected product'})).toHaveTextContent('649 zł');
  });

  it('documents keyboard camera controls outside the canvas', () => {
    render(<CameraGuide/>);

    expect(screen.getByText('W A S D')).toBeInTheDocument();
    expect(screen.getByText('Arrow keys')).toBeInTheDocument();
    expect(screen.getByText('Esc')).toBeInTheDocument();
  });

  it('prevents orbit gestures from panning the camera target outside the shop', () => {
    expect(SHOP_ORBIT_CONTROLS.enablePan).toBe(false);
  });
});

describe('scene failure recovery', () => {
  it('returns to the catalog on non-bubbling WebGL context loss and preserves product selection', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as never);
    const user = userEvent.setup();
    render(<StorefrontExperience products={testProducts}/>);
    await user.click(screen.getByRole('button', {name: 'Explore in 3D'}));
    await user.click(screen.getByRole('button', {name: 'Inspect Lumen Mechanical Keyboard'}));
    const canvas = screen.getByLabelText('Test 3D scene');
    canvas.focus();
    fireEvent(canvas, new Event('webglcontextlost', {bubbles: false}));

    expect(screen.queryByLabelText('Test 3D scene')).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('lost its graphics connection');
    expect(screen.getByRole('button', {name: 'Browse products'})).toHaveFocus();
    expect(screen.getByRole('button', {name: 'Browse products'})).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('region', {name: 'Selected product'})).toHaveTextContent('Lumen Mechanical Keyboard');

    await user.click(screen.getByRole('button', {name: 'Explore in 3D'}));
    expect(screen.getByLabelText('Test 3D scene')).not.toBe(canvas);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps the conventional catalog when the scene throws during rendering', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as never);
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    const user = userEvent.setup();
    const BrokenScene = () => { throw new Error('scene failed'); };
    render(
      <ExperienceSwitcher
        scene={<BrokenScene/>}
        fallback={<p>Complete conventional catalog</p>}
      />,
    );

    await user.click(screen.getByRole('button', {name: 'Explore in 3D'}));

    expect(screen.getByRole('alert')).toHaveTextContent('The 3D showroom could not load');
    expect(screen.getByText('Complete conventional catalog')).toBeInTheDocument();
    expect(screen.getByRole('button', {name: 'Browse products'})).toBeInTheDocument();
  });
});
