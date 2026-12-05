import { Link, useLocation } from 'react-router-dom';

export default function Navbar() {
  const location = useLocation();
  const isHome = location.pathname === '/';

  return (
    <nav className="navbar navbar-expand-lg navbar-dark bg-dark shadow-sm sticky-top">
      <div className="container">
        <Link className="navbar-brand fw-bold d-flex align-items-center gap-2" to="/">
          <span className="badge bg-danger">T7</span>
          <span>TekkenWEB Frame Data</span>
        </Link>
        <div className="d-flex align-items-center gap-2">
          {!isHome && (
            <Link className="btn btn-outline-light btn-sm" to="/">
              Ver Personajes
            </Link>
          )}
        </div>
      </div>
    </nav>
  );
}
