import {StorefrontExperience} from '../components/shop/StorefrontExperience';

export default function Home() {
  return (
    <main>
      <header className="site-header">
        <a className="brand" href="#top" aria-label="NOVA home">
          <span className="brand-mark" aria-hidden="true">N</span>
          NOVA
        </a>
        <p className="demo-label">Portfolio demo — no payment is taken.</p>
        <p className="cart-status" aria-label="Cart arrives in milestone 3">Cart <span>0</span></p>
      </header>

      <section className="hero" id="top">
        <div className="hero-copy">
          <p className="eyebrow">A DIGITAL FLAGSHIP STORE</p>
          <h1>Step into the future of shopping</h1>
          <p className="hero-summary">
            Explore original technology concepts in a spatial showroom, or use the fast,
            accessible product catalog. The choice is always yours.
          </p>
          <div className="hero-actions">
            <a className="primary-button" href="#showroom">Enter the showroom</a>
            <a className="secondary-button" href="#showroom">See the catalog</a>
          </div>
          <dl className="trust-row">
            <div><dt>3D</dt><dd>Optional experience</dd></div>
            <div><dt>0</dt><dd>External visual assets</dd></div>
            <div><dt>100%</dt><dd>Simulated checkout</dd></div>
          </dl>
        </div>
        <div className="hero-preview" aria-hidden="true">
          <div className="preview-glow"/>
          <div className="preview-room">
            <div className="preview-shelf shelf-one"/>
            <div className="preview-shelf shelf-two"/>
            <div className="preview-table"><span/></div>
          </div>
          <p>Interactive showroom loads only when requested</p>
        </div>
      </section>

      <section id="showroom" className="showroom-section">
        <StorefrontExperience/>
      </section>
    </main>
  );
}
