import React from "react";
export function Landing() {
    return (
        <>
            <header className="public-header">
                <div className="container header-inner">
                    <a className="brand" href="/">
                        <img
                            src="/assets/illustrations/logo.svg"
                            alt=""
                            width="34"
                            height="34"
                        />
                        <span>
                            journey together
                            <span className="accent">.</span>
                        </span>
                    </a>

                    <nav aria-label="Main navigation">
                        <a href="/">Home</a>
                        <a href="#features">Features</a>
                        <a href="#how">How it works</a>
                        <a href="/login">Sign in</a>
                        <a className="btn primary" href="/register">
                            Get started
                        </a>
                    </nav>
                </div>
            </header>

            <main id="main">
                <section className="landing-hero">
                    <div className="container hero-layout">
                        <div className="hero-copy">
                            <p className="hero-kicker">
                                YOUR NEXT ADVENTURE
                            </p>

                            <h1>
                                Great journeys
                                <br />
                                begin <span className="accent">together.</span>
                            </h1>

                            <p className="lead">
                                Plan trips with your favorite people,
                                make decisions together and create
                                unforgettable memories.
                            </p>

                            <div className="actions">
                                <a className="btn primary" href="/register">
                                    Start planning
                                </a>

                                <a className="btn secondary" href="#features">
                                    Explore features
                                </a>
                            </div>
                        </div>

                        <div className="hero-visual">
                            <svg
                                className="journey-line"
                                viewBox="0 0 170 200"
                                aria-hidden="true"
                            >
                                <path
                                    d="M160 190 C-35 90 5 30 120 15"
                                    fill="none"
                                    stroke="#624993"
                                    strokeWidth="2"
                                    strokeDasharray="6 5"
                                />
                                <path
                                    d="M120 15l-12 -4 3 12z"
                                    fill="#624993"
                                />
                            </svg>

                            <img
                                className="collage"
                                src="/assets/collage.png"
                                alt="Photographs of Prague and Tokyo"
                            />

                            <div className="adventure-card">
                                <small>Our next adventure</small>

                                <div className="mini-avatars">
                                    <span>P</span>
                                    <span>M</span>
                                    <span>K</span>
                                    <span>A</span>
                                </div>

                                <small>
                                    4 friends <span>1 adventure</span>
                                </small>
                            </div>
                        </div>
                    </div>
                </section>

                <section id="features" className="landing-section">
                    <div className="container">
                        <header className="section-head">
                            <p className="eyebrow">
                                DESIGNED FOR SHARED ADVENTURES
                            </p>

                            <h2>Everything you need, in one place.</h2>

                            <p>Less organizing. More exploring.</p>
                        </header>

                        <div className="landing-features">
                            <article className="card">
                                <span className="feature-symbol purple">
                                    <img
                                        src="/assets/icons/calendar.svg"
                                        alt=""
                                        aria-hidden="true"
                                    />
                                </span>

                                <h3>Plan together</h3>

                                <p>
                                    Create shared itineraries and organize
                                    your adventures with friends.
                                </p>
                            </article>

                            <article className="card">
                                <span className="feature-symbol rose">
                                    <img
                                        src="/assets/icons/vote.svg"
                                        alt=""
                                        aria-hidden="true"
                                    />
                                </span>

                                <h3>Decide together</h3>

                                <p>
                                    Vote on destinations, activities and
                                    places everyone wants to visit.
                                </p>
                            </article>

                            <article className="card">
                                <span className="feature-symbol yellow">
                                    <img
                                        src="/assets/icons/credit-card.svg"
                                        alt=""
                                        aria-hidden="true"
                                    />
                                </span>

                                <h3>Split expenses</h3>

                                <p>
                                    Track shared costs and easily see
                                    who owes whom.
                                </p>
                            </article>

                            <article className="card">
                                <span className="feature-symbol green">
                                    <img
                                        src="/assets/icons/map.svg"
                                        alt=""
                                        aria-hidden="true"
                                    />
                                </span>

                                <h3>Explore together</h3>

                                <p>
                                    Discover new destinations and save
                                    your favorite places on a shared map.
                                </p>
                            </article>
                        </div>
                    </div>
                </section>

                <section id="how" className="landing-how">
                    <div className="container">
                        <header className="section-head">
                            <p className="eyebrow">HOW IT WORKS</p>

                            <h2>
                                From an idea to an{" "}
                                <span className="accent">adventure.</span>
                            </h2>

                            <p>
                                Four simple steps to your next shared journey.
                            </p>
                        </header>

                        <ol className="landing-steps">
                            <li>
                                <span>01</span>
                                <h3>Create a journey</h3>
                                <p>
                                    Start with an idea or a destination.
                                </p>
                            </li>

                            <li>
                                <span>02</span>
                                <h3>Invite your friends</h3>
                                <p>
                                    Bring everyone into one shared space.
                                </p>
                            </li>

                            <li>
                                <span>03</span>
                                <h3>Plan together</h3>
                                <p>
                                    Suggest places, vote and organize
                                    your itinerary.
                                </p>
                            </li>

                            <li>
                                <span>04</span>
                                <h3>Enjoy your trip</h3>
                                <p>
                                    Explore new places, share expenses
                                    and make memories.
                                </p>
                            </li>
                        </ol>
                    </div>
                </section>

                <section className="landing-cta">
                    <svg
                        viewBox="0 0 900 150"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                    >
                        <path
                            d="M130 5 C-30 140 460 150 900 130"
                            fill="none"
                            stroke="#7960ad"
                            strokeDasharray="6 6"
                        />

                        <path
                            d="M130 5l-10 2 6 8z"
                            fill="#7960ad"
                        />
                    </svg>

                    <h2>Ready for your next adventure?</h2>

                    <p>The best memories are made together.</p>

                    <a className="btn primary" href="/register">
                        Create your first journey
                    </a>
                </section>
            </main>

            <footer className="landing-footer">
                <div className="container">
                    <strong>journey together.</strong>
                    <span>© 2026 Journey Together</span>
                </div>
            </footer>
        </>
    );
}