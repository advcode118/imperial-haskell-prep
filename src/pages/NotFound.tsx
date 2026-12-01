import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="reading-page">
      <div className="prose">
        <h1>Page not found</h1>
        <p className="lead">
          That route does not exist in this revision workbench.
        </p>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <Link to="/" className="btn btn-primary">
            Back to Home
          </Link>
          <Link to="/drills" className="btn">
            Browse Drills
          </Link>
          <Link to="/ghci" className="btn">
            Open GHCi
          </Link>
        </div>
      </div>
    </div>
  );
}
