import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "../App.css";
import "../styles/Landing.css";

import logo from "../assets/logo-primary.png";
import mountains from "../assets/mountains.jpg";
import road from "../assets/road.jpg";
import backpacks from "../assets/backpacks.jpg";
import pool from "../assets/pool.jpg";
import trainSunset from "../assets/train-sunset.jpg";
import sunsetPerson from "../assets/sunset-person.jpg";
import travelFlatlay from "../assets/travel-flatlay.jpg";

const MOMENT_CARDS = [
  {
    color: "green",
    image: road,
    alt: "Scenic road",
    title: "Weekend Escapes",
    text: "Turn group chat ideas into real road trips in minutes.",
  },
  {
    color: "orange",
    image: backpacks,
    alt: "Backpacks",
    title: "Travel Together",
    text: "Invite registered friends or add guest travelers without accounts.",
  },
  {
    color: "yellow",
    image: pool,
    alt: "Pool",
    title: "Keep the Memories",
    text: "Save your Scout itinerary, every stay, and every shared expense.",
  },
  {
    color: "green",
    image: trainSunset,
    alt: "Sunset train journey",
    title: "Postcard to Reality",
    text: "Plan routes, food spots, and daily budgets with Scout AI.",
  },
  {
    color: "orange",
    image: sunsetPerson,
    alt: "Traveler at sunset",
    title: "Zero Awkward Math",
    text: "Automatic group settlements show exactly who owes whom.",
  },
];

function LandingPage() {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [cardOffset, setCardOffset] = useState(0);
  const isLoggedIn = Boolean(localStorage.getItem("token"));

  const visibleCards = [0, 1, 2].map(
    (idx) => MOMENT_CARDS[(cardOffset + idx) % MOMENT_CARDS.length]
  );

  const handlePrev = () => {
    setCardOffset(
      (current) => (current - 1 + MOMENT_CARDS.length) % MOMENT_CARDS.length
    );
  };

  const handleNext = () => {
    setCardOffset((current) => (current + 1) % MOMENT_CARDS.length);
  };

  return (
    <main className="site">
      {/* HEADER */}
      <header className="header">
        <div className="header-inner">
          <Link
            to="/"
            className="brand-link"
            aria-label="PACKT home"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          >
            <img src={logo} alt="PACKT" className="brand-logo" />
          </Link>

          <nav className="nav nav-left">
            <a href="#how">How it works</a>
            <a href="#features">Features</a>
            <a href="#about">About</a>
          </nav>

          <nav className="nav nav-right">
            <a href="#community">Postcard to Reality</a>

            {isLoggedIn ? (
              <button
                className="login-btn"
                onClick={() => navigate("/dashboard")}
              >
                Dashboard
              </button>
            ) : (
              <>
                <button
                  className="login-btn"
                  onClick={() => navigate("/login")}
                >
                  Log in
                </button>
                <button
                  className="login-btn"
                  onClick={() => navigate("/signup")}
                >
                  Sign up
                </button>
              </>
            )}
          </nav>

          <button
            className="mobile-menu"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label="Toggle navigation menu"
          >
            {menuOpen ? "✕" : "☰"}
          </button>
        </div>

        {menuOpen && (
          <div className="mobile-drawer">
            <a href="#how" onClick={() => setMenuOpen(false)}>
              How it works
            </a>
            <a href="#features" onClick={() => setMenuOpen(false)}>
              Features
            </a>
            <a href="#about" onClick={() => setMenuOpen(false)}>
              About
            </a>
            <a href="#community" onClick={() => setMenuOpen(false)}>
              Postcard to Reality
            </a>
            <div className="mobile-drawer-actions">
              {isLoggedIn ? (
                <button
                  className="login-btn"
                  onClick={() => navigate("/dashboard")}
                >
                  Go to Dashboard
                </button>
              ) : (
                <>
                  <button
                    className="login-btn"
                    onClick={() => navigate("/login")}
                  >
                    Log in
                  </button>
                  <button
                    className="login-btn"
                    onClick={() => navigate("/signup")}
                  >
                    Sign up
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* HERO */}
      <section className="hero">
        <img
          src={mountains}
          alt="Mountain landscape"
          className="hero-image"
        />

        <div className="hero-dark"></div>

        <div className="hero-content">
          <p className="hero-kicker">Postcard to Reality.</p>

          <h1>
            PLAN
            <br />
            YOUR NEXT
            <br />
            <em>ESCAPE</em>
          </h1>

          <button
            className="hero-button"
            onClick={() => navigate(isLoggedIn ? "/dashboard" : "/signup")}
          >
            {isLoggedIn ? "OPEN DASHBOARD" : "START PLANNING"}
            <span>→</span>
          </button>
        </div>
      </section>

      {/* MOMENTS */}
      <section className="moments">
        <div className="moments-top">
          <h2>Moments &amp; Memories</h2>

          <div className="arrows">
            <button onClick={handlePrev} aria-label="Previous cards">
              ←
            </button>
            <button onClick={handleNext} aria-label="Next cards">
              →
            </button>
          </div>
        </div>

        <div className="memory-grid">
          {visibleCards.map((card, index) => (
            <article key={index} className={`memory-card ${card.color}`}>
              <img src={card.image} alt={card.alt} />

              <div className="card-text">
                <h3>{card.title}</h3>
                <p>{card.text}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="editorial" id="how">
        <div className="editorial-grid">
          <div className="editorial-left">
            <span className="editorial-kicker">BUILT FOR GROUP TRAVEL</span>

            <h2>
              Less planning.
              <br />
              More memories.
            </h2>

            <p>
              Organise destinations, generate day-by-day itineraries with Scout AI,
              split shared expenses, and settle up in one shared travel journal.
            </p>

            <div className="feature-list">
              <div className="feature-item">
                <span>01</span>
                <div>
                  <strong>Create &amp; Collaborate</strong>
                  <p>
                    Build a trip, invite registered PACKT friends via inbox, and
                    add guest travelers who don't even need an account.
                  </p>
                </div>
              </div>

              <div className="feature-item">
                <span>02</span>
                <div>
                  <strong>Plan with Scout AI</strong>
                  <p>
                    Turn your destination, dates, budget, and travel vibe into a
                    realistic schedule with Quick View &amp; Full Itinerary modes.
                  </p>
                </div>
              </div>

              <div className="feature-item">
                <span>03</span>
                <div>
                  <strong>Split &amp; Settle Cleanly</strong>
                  <p>
                    Track every hotel, meal, and cab with unique participant IDs
                    and automatic group &amp; personal settlement summaries.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="editorial-visual" id="features">
            <img
              src={travelFlatlay}
              alt="Travel journal flatlay"
              className="editorial-photo"
            />
            <div className="editorial-badge-card">
              <span className="editorial-kicker">SCOUT AI + EXPENSE LEDGER</span>
              <h3>From first spark to final settlement.</h3>
              <p>
                Every participant gets a stable ID — even when two friends share
                the exact same name — so your group balances stay accurate.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ABOUT / FOOTER CTA */}
      <section className="landing-story" id="about">
        <div className="landing-story-inner" id="community">
          <span className="editorial-kicker">POSTCARD TO REALITY</span>
          <h2>Ready to turn your saved destinations into an actual trip?</h2>
          <p>
            Stop juggling WhatsApp threads, spreadsheets, and split calculators.
            Keep every trip, itinerary, and expense in one warm place.
          </p>
          <button
            className="hero-button landing-cta-dark"
            onClick={() => navigate(isLoggedIn ? "/dashboard" : "/signup")}
          >
            {isLoggedIn ? "GO TO MY TRIPS" : "CREATE FREE ACCOUNT"}
            <span>→</span>
          </button>
        </div>
      </section>
    </main>
  );
}

export default LandingPage;
