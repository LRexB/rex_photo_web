import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useNavigate } from 'react-router-dom';
import { IMAGE_BASE_URL } from '../config/imageConfig';
import './Header.css';

function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const navigate = useNavigate();

  const menuItems = [];

  return (
    <header className="header">
      <div className="header-container">
        {/* Logo section */}
        <div className="header-logo">
          <button onClick={() => navigate('/') } className="logo-button">
            <img
              src={`${IMAGE_BASE_URL}/photos/Rex 2 B&W.jpg`}
              alt="Rex Benning"
              className="logo-thumbnail"
            />
            <div className="logo-text-group">
              <span className="logo-text">REX BENNING</span>
              <span className="logo-subtitle">PHOTOGRAPHY</span>
            </div>
          </button>
        </div>

        {/* Desktop navigation */}
        <nav className="nav-desktop">
          <ul className="nav-menu">
            {menuItems.map((item) => (
              <li key={item}>
                <a href={`#${item.toLowerCase()}`} className="nav-link nav-link-construction" title="Under construction">
                  {item}
                  <span className="construction-badge">🔨</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>

        {/* Help button (right side) */}
        <button className="help-button" onClick={() => setIsHelpOpen(!isHelpOpen)} aria-label="Help">?</button>
        {isHelpOpen && (
          <div className="help-popup">
            <ul>
              <li><Link to="/guide" className="help-link" onClick={() => setIsHelpOpen(false)}>Navigation Guide</Link></li>
              <li><Link to="/about" className="help-link" onClick={() => setIsHelpOpen(false)}>About Me</Link></li>
            </ul>
          </div>
        )}

        {/* Mobile toggle */}
        <button className="nav-toggle" onClick={() => setIsMenuOpen(!isMenuOpen)}>
          <span></span>
          <span></span>
          <span></span>
        </button>
      </div>

      {/* Mobile navigation panel */}
      {isMenuOpen && (
        <nav className="nav-mobile">
          <ul className="nav-menu">
            {menuItems.map((item) => (
              <li key={item}>
                <a href={`#${item.toLowerCase()}`} className="nav-link nav-link-construction" onClick={() => setIsMenuOpen(false)} title="Under construction">
                  {item}
                  <span className="construction-badge">🔨</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}

export default Header;
