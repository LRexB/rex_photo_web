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
            <p>I bought my first real 35mm back in around 1969, and learned how to shoot, develop and print black and white film. In high school, I was an editor and photographer for
              our high school yearbook. I continued shooting for the university newspaper, but after graduation and starting work in high tech, photography became mainly a hobby to document my travels,
              friends and family, although I did do a few portrait and wedding commissions along the way. Now that I've retired from full time work, I have the time to pursue photography as more than
              just a hobby.  I've learned a lot by taking classes at the School of the Photographic Arts: Ottawa and building up my portfolio.</p>
          </section>
          <section>
            <h2>Where I Am</h2>
            <p>I'm located in Kanata, Ontario, Canada, a suburb of Ottawa, but I also enjoy traveling with my camera as much as possible</p>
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