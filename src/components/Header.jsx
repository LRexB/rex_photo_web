import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useNavigate } from 'react-router-dom';
import { IMAGE_BASE_URL } from '../config/imageConfig';
import './Header.css';

function Header({ centerContent = null, overlay = false, progressPercent = null }) {
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const navigate = useNavigate();

  const menuItems = [];

  return (
    <header className={`header${overlay ? ' header-overlay' : ''}`}>
      {typeof progressPercent === 'number' && (
        <div
          className="header-progress-bar"
          style={{ width: `${progressPercent}%` }}
          aria-hidden="true"
        />
      )}
      <div className={`header-container${centerContent ? ' has-center-content' : ''}`}>
        {/* Logo section */}
        <div className="header-logo">
          <button onClick={() => navigate('/')} className="logo-button">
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

        {/* Optional center content (e.g. gallery title & photo counter) or desktop navigation */}
        {centerContent ? (
          <div className="header-center-content">{centerContent}</div>
        ) : (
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
        )}

        {/* Help button (right side) */}
        <div className="header-right-actions">
          <button className="help-button" onClick={() => setIsHelpOpen(!isHelpOpen)} aria-label="Help">?</button>
        </div>
        {isHelpOpen && (
          <div className="help-popup">
            <ul>
              <li><Link to="/" className="help-link" onClick={() => setIsHelpOpen(false)}>Home</Link></li>
              <li><Link to="/guide" className="help-link" onClick={() => setIsHelpOpen(false)}>Navigation Guide</Link></li>
              <li><Link to="/about" className="help-link" onClick={() => setIsHelpOpen(false)}>About Me</Link></li>
            </ul>
          </div>
        )}
      </div>
    </header>
  );
}

export default Header;
