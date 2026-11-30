import React from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import './AboutMe.css';

function AboutMe() {
  const navigate = useNavigate();
  return (
    <>
      <Header />
      <main className="about-me">
        <div className="back-button-wrapper">
          <button className="back-button" onClick={() => navigate('/')}>← Back to Home</button>
        </div>
        <div className="container">
          <h1>About Me</h1>
          <section>
            <h2>Who I Am</h2>
            <p>{/* Add personal description */}</p>
          </section>
          <section>
            <h2>Where I Am</h2>
            <p>{/* Add location information */}</p>
          </section>
          <section>
            <h2>What I Do</h2>
            <p>{/* Add professional activities */}</p>
          </section>
          <section>
            <h2>History</h2>
            <p>{/* Add background/history */}</p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}

export default AboutMe;