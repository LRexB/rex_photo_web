import React from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import './NavigationGuide.css';

function NavigationGuide() {
  const navigate = useNavigate();
  return (
    <>
      <Header />
      <main className="navigation-guide">
        <div className="container">
          <button className="back-button" onClick={() => navigate('/')}>← Back to Home</button>
          <h1>Navigation Guide</h1>
          <p>Welcome to the Rex Photo Web site! Use the header buttons to explore galleries, view detailed photos, and access additional information.</p>
          <ul>
            <li><strong>Home</strong> – Returns to the landing page.</li>
            <li><strong>Gallery</strong> – Browse the latest, recommended, or popular galleries.</li>
            <li><strong>Explore</strong> – Dive into a gallery and scroll through its images.</li>
            <li><strong>Help (question‑mark)</strong> – Opens this guide or the About Me page.</li>
          </ul>
          <p>Use the navigation toggle (three bars) on mobile to open the menu.</p>
        </div>
      </main>
      <Footer />
    </>
  );
}

export default NavigationGuide;
