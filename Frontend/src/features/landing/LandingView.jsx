import { ArrowDown, BookOpenText, FileText, Lightbulb, LogIn, Route, UserPlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandMark } from '../../components/BrandMark.jsx';

function AnnualPreview() {
  return (
    <div className="landing-preview" aria-label="Illustrative annual pattern preview">
      <div className="preview-heading">
        <span>Annual pulse</span>
        <span className="preview-tag">Illustrative preview</span>
      </div>
      <svg viewBox="0 0 400 190" role="img" aria-label="Example line showing a pattern across the year">
        <defs>
          <linearGradient id="preview-area" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="#c99345" stopOpacity=".38" />
            <stop offset="1" stopColor="#c99345" stopOpacity=".02" />
          </linearGradient>
        </defs>
        {[32, 70, 108, 146].map((y) => (
          <line key={y} x1="8" x2="392" y1={y} y2={y} stroke="#626166" strokeOpacity=".45" />
        ))}
        <path d="M8 116 C27 116 33 103 48 98 S75 109 87 93 S110 54 126 61 S151 85 166 78 S191 45 206 50 S232 89 247 86 S269 70 284 75 S309 102 325 92 S352 39 368 35 S384 42 392 28 L392 146 L8 146 Z" fill="url(#preview-area)" />
        <path d="M8 116 C27 116 33 103 48 98 S75 109 87 93 S110 54 126 61 S151 85 166 78 S191 45 206 50 S232 89 247 86 S269 70 284 75 S309 102 325 92 S352 39 368 35 S384 42 392 28" stroke="#eab76b" strokeWidth="3" strokeLinecap="round" />
        {[[48, 98], [126, 61], [206, 50], [284, 75], [368, 35]].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="4" fill="#f3d097" stroke="#303136" strokeWidth="2" />
        ))}
        <g fill="#c0bcb3" fontSize="11" fontFamily="system-ui, sans-serif">
          <text x="8" y="173">Jan</text>
          <text x="200" y="173" textAnchor="middle">Jun</text>
          <text x="392" y="173" textAnchor="end">Dec</text>
        </g>
      </svg>
      <p>Patterns across the year, grounded in your entries.</p>
    </div>
  );
}

const workflow = [
  { icon: FileText, title: 'Bring your evidence', text: 'Add journal notes, calendars, CSVs, project logs, or retrospectives.' },
  { icon: Lightbulb, title: 'Explore the insights', text: 'Find patterns, turning points, and gaps with links back to your evidence.' },
  { icon: Route, title: 'Shape what comes next', text: 'Ask questions, challenge conclusions, and build a realistic year-ahead plan.' },
  { icon: BookOpenText, title: 'Share your story', text: 'Create a year-in-review story that excludes entries marked private.' },
];

export function LandingView() {
  return (
    <div className="landing-page">
      <header className="landing-header">
        <div className="landing-width landing-header-inner">
          <a className="brand landing-brand" href="/" aria-label="YearLens home">
            <span className="brand-mark"><BrandMark /></span>
            <span className="brand-title">YearLens</span>
          </a>
          <nav className="landing-nav" aria-label="Landing page">
            <a href="#workflow">How it works</a>
            <a href="#outcomes">What you get</a>
            <Link className="landing-nav-btn" to="/register">Get started</Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="landing-hero landing-width" aria-labelledby="landing-title">
          <div className="landing-hero-copy">
            <p className="landing-kicker">Year-in-review analyst</p>
            <h1 id="landing-title">Make sense of your year.</h1>
            <p className="landing-intro">Turn the notes, events, and projects you collected into an honest reflection and a practical plan for the year ahead.</p>
            <div className="landing-actions">
              <Link className="landing-cta landing-cta-secondary" to="/register">
                <UserPlus size={16} aria-hidden="true" />
                <span>Get Started</span>
              </Link>
            </div>
          </div>
          <AnnualPreview />
        </section>

        <section className="landing-width landing-section" id="workflow" aria-labelledby="workflow-title">
          <div className="landing-section-heading">
            <h2 id="workflow-title">From evidence to reflection</h2>
            <p>One connected workflow for understanding the year.</p>
          </div>
          <div className="landing-steps">
            {workflow.map(({ icon: Icon, title, text }) => (
              <article className="landing-step" key={title}>
                <span className="landing-step-icon"><Icon size={21} strokeWidth={1.8} aria-hidden="true" /></span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-width landing-section landing-outcomes" id="outcomes" aria-labelledby="outcomes-title">
          <div>
            <h2 id="outcomes-title">A reflection you can use</h2>
            <p>Keep the evidence close as you look back and decide what to carry forward.</p>
          </div>
          <div className="outcome-list">
            <div><strong>Year-ahead plan</strong><span>Priorities, actions, and boundaries shaped by your insights.</span></div>
            <div><strong>Shareable story</strong><span>A narrative with private entries excluded from the export.</span></div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-width">YearLens · Year-in-review analyst</div>
      </footer>
    </div>
  );
}
