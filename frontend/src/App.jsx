import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Check,
  ChevronRight,
  Compass,
  Eye,
  EyeOff,
  Footprints,
  Gift,
  House,
  KeyRound,
  MapPin,
  ShieldCheck,
  Sparkles,
  Ticket,
  UserRound,
  UsersRound,
} from "lucide-react";
import shophouseScene from "./assets/jalan-besar-shophouse.svg";
import myopicsLogo from "./assets/myopics-logo.png";

const TOKEN_KEY = "jbmp_access_token";
const HANDLE_PATTERN = /^[a-z0-9_]{3,20}$/;

function cleanHandle(value) {
  return value.replace(/[@\s]/g, "").toLowerCase().slice(0, 20);
}

function AuthForm({ onAuthenticated }) {
  const [mode, setMode] = useState("login");
  const [handle, setHandle] = useState("");
  const [password, setPassword] = useState("");
  const [explorerMode, setExplorerMode] = useState("solo");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const isSignup = mode === "signup";
  const handleValid = HANDLE_PATTERN.test(handle);
  const passwordValid = password.length >= 8;

  useEffect(() => {
    setError("");
  }, [mode]);

  async function submit(event) {
    event.preventDefault();
    setError("");

    if (!handleValid) {
      setError("Use 3–20 letters, numbers, or underscores for your handle.");
      return;
    }
    if (isSignup && !passwordValid) {
      setError("Your password needs at least 8 characters.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`/api/auth/${isSignup ? "signup" : "login"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: `@${handle}`,
          password,
          ...(isSignup ? { mode: explorerMode } : {}),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        const detail = typeof data.detail === "string" ? data.detail : "Something went wrong. Please try again.";
        throw new Error(detail);
      }
      localStorage.setItem(TOKEN_KEY, data.access_token);
      onAuthenticated(data.user, data.access_token);
    } catch (requestError) {
      setError(requestError instanceof TypeError ? "Unable to reach the passport desk. Check that the server is running." : requestError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="paper-card auth-card" aria-labelledby="form-title">
      <div className="perforation" aria-hidden="true" />
      <div className="mode-switch" role="tablist" aria-label="Account action">
        <button
          className={`mode-option ${!isSignup ? "active" : ""}`}
          onClick={() => setMode("login")}
          role="tab"
          aria-selected={!isSignup}
          type="button"
        >
          Log in
        </button>
        <button
          className={`mode-option ${isSignup ? "active" : ""}`}
          onClick={() => setMode("signup")}
          role="tab"
          aria-selected={isSignup}
          type="button"
        >
          Sign up
        </button>
      </div>

      <div className="form-heading">
        <div className="heading-stamp"><img src={myopicsLogo} alt="Jalan Besar Singapore" /></div>
        <p className="eyebrow">{isSignup ? "A new case begins" : "Good to have you back"}</p>
        <h1 id="form-title">{isSignup ? "Claim your passport." : "Pick up the trail."}</h1>
        <p className="heading-copy">
          {isSignup
            ? "Create your detective identity and start uncovering Jalan Besar."
            : "Your next Jalan Besar story is just around the corner."}
        </p>
      </div>

      {error && (
        <div className="error-banner" role="alert">
          <span className="error-mark">!</span>
          <span>{error}</span>
        </div>
      )}

      <form className="auth-form" onSubmit={submit} noValidate>
        <label className="field-label" htmlFor="handle">Detective handle</label>
        <div className={`input-shell ${handle && !handleValid ? "invalid" : ""}`}>
          <span className="input-prefix" aria-hidden="true">@</span>
          <input
            id="handle"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck="false"
            value={handle}
            onChange={(event) => setHandle(cleanHandle(event.target.value))}
            placeholder="yourname"
            aria-describedby="handle-hint"
            aria-invalid={Boolean(handle) && !handleValid}
            required
          />
          {handleValid && <Check className="valid-icon" size={17} aria-label="Valid handle" />}
        </div>
        <p id="handle-hint" className="field-hint">3–20 characters · letters, numbers, underscores</p>

        <label className="field-label password-label" htmlFor="password">Password</label>
        <div className="input-shell">
          <KeyRound className="input-icon" size={17} strokeWidth={1.8} aria-hidden="true" />
          <input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete={isSignup ? "new-password" : "current-password"}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Enter your password"
            aria-describedby={isSignup ? "password-hint" : undefined}
            required
          />
          <button
            className="visibility-button"
            type="button"
            onClick={() => setShowPassword((visible) => !visible)}
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </div>
        {isSignup && (
          <p id="password-hint" className={`field-hint password-hint ${passwordValid ? "requirement-met" : ""}`}>
            <span className="requirement-dot">{passwordValid ? <Check size={10} /> : null}</span>
            At least 8 characters
          </p>
        )}

        {isSignup && (
          <fieldset className="mode-fieldset">
            <legend className="field-label">Choose your trail style</legend>
            <button
              className={`trail-choice ${explorerMode === "solo" ? "selected" : ""}`}
              type="button"
              onClick={() => setExplorerMode("solo")}
              aria-pressed={explorerMode === "solo"}
            >
              <span className="choice-icon"><UserRound size={17} /></span>
              <span className="choice-text"><strong>Solo Detective</strong><small>Follow clues at your own pace</small></span>
              <span className="radio-dot" />
            </button>
            <button
              className={`trail-choice ${explorerMode === "meet_and_match" ? "selected" : ""}`}
              type="button"
              onClick={() => setExplorerMode("meet_and_match")}
              aria-pressed={explorerMode === "meet_and_match"}
            >
              <span className="choice-icon"><Sparkles size={17} /></span>
              <span className="choice-text"><strong>Quarterly Meet-and-Match</strong><small>Meet fellow curious minds</small></span>
              <span className="radio-dot" />
            </button>
          </fieldset>
        )}

        <button className="submit-button" type="submit" disabled={loading}>
          {loading ? (
            <><span className="spinner" aria-hidden="true" /> Checking your papers…</>
          ) : (
            <>{isSignup ? "Create my passport" : "Continue the mystery"} <ArrowUpRight size={17} /></>
          )}
        </button>
      </form>

      <p className="form-footnote"><ShieldCheck size={14} /> Your clues and details stay yours.</p>
      <div className="ticket-number"><span>JBMP</span><span>NO. 0184—26</span></div>
      <div className="perforation bottom" aria-hidden="true" />
    </section>
  );
}

function PassportCover({ closing = false, onClosed }) {
  return (
    <div
      className={`passport-cover ${closing ? "is-closing" : ""}`}
      aria-hidden="true"
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget && event.animationName === "passport-close") {
          onClosed?.();
        }
      }}
    >
      <div className="passport-cover-front">
        <span className="cover-kicker">HERITAGE EXPLORER · SG</span>
        <div className="cover-scene" style={{ backgroundImage: `linear-gradient(rgba(248, 245, 235, .08), rgba(30, 58, 47, .12)), url("${shophouseScene}")` }}>
          <span className="cover-scene-mark"><Compass size={16} strokeWidth={1.5} /></span>
        </div>
        <span className="cover-title">JALAN BESAR</span>
        <span className="cover-subtitle">MYSTERY PASSPORT</span>
        <span className="cover-rule" />
        <span className="cover-footer">SINGAPORE&nbsp; · &nbsp;EST. 2026</span>
      </div>
      <div
        className="passport-cover-back"
        style={{
          backgroundImage: `linear-gradient(rgba(248, 245, 235, .18), rgba(232, 226, 211, .28)), url("${shophouseScene}")`,
        }}
      />
    </div>
  );
}

function PassportBackdrop() {
  return <img className="passport-backdrop" src={shophouseScene} alt="" aria-hidden="true" />;
}

function Welcome({ user, onLogout, isClosing }) {
  return (
    <section className="paper-card welcome-card" aria-labelledby="welcome-title">
      <div className="perforation" aria-hidden="true" />
      <div className="welcome-stamp"><img src={myopicsLogo} alt="Jalan Besar Singapore" /></div>
      <p className="eyebrow">Passport verified · Jalan Besar</p>
      <h1 id="welcome-title">The trail is yours.</h1>
      <p className="welcome-copy">Welcome back, <strong>{user.username}</strong>. The neighbourhood is full of stories waiting to be found.</p>
      <div className="passport-details">
        <div className="passport-row">
          <span><Ticket size={15} /> Passport holder</span>
          <strong>{user.username}</strong>
        </div>
        <div className="passport-row">
          <span><Sparkles size={15} /> Starting balance</span>
          <strong>{user.points} PTS</strong>
        </div>
        <div className="passport-row">
          <span><MapPin size={15} /> Trail style</span>
          <strong>{user.mode === "meet_and_match" ? "Meet-and-Match" : "Solo Detective"}</strong>
        </div>
      </div>
      <button className="submit-button logout-button" type="button" onClick={onLogout} disabled={isClosing}>
        {isClosing ? "Closing passport…" : "Log out"} {!isClosing && <ChevronRight size={17} />}
      </button>
      <p className="form-footnote"><ShieldCheck size={14} /> Your next clue is closer than you think.</p>
      <div className="ticket-number"><span>JALAN BESAR</span><span>ADMIT ONE · EST. 2026</span></div>
      <div className="perforation bottom" aria-hidden="true" />
    </section>
  );
}

function SectionCard({ eyebrow, title, description, icon: Icon, children }) {
  return (
    <section className="paper-card section-card" aria-labelledby="section-title">
      <div className="perforation" aria-hidden="true" />
      <div className="section-icon"><Icon size={20} strokeWidth={1.7} /></div>
      <p className="eyebrow">{eyebrow}</p>
      <h1 id="section-title">{title}</h1>
      <p className="section-copy">{description}</p>
      {children}
      <div className="perforation bottom" aria-hidden="true" />
    </section>
  );
}

function Journey() {
  return (
    <SectionCard
      eyebrow="Your neighbourhood story"
      title="Your journey."
      description="Explore Jalan Besar one story at a time. Your checkpoints and progress will appear here."
      icon={Footprints}
    >
      <div className="empty-state">
        <Compass size={18} strokeWidth={1.7} />
        <strong>Your first checkpoint is waiting.</strong>
        <span>There are no checkpoints in your passport yet.</span>
      </div>
    </SectionCard>
  );
}

async function pairingRequest(path, options = {}) {
  const token = localStorage.getItem(TOKEN_KEY);
  const response = await fetch(path, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(typeof data.detail === "string" ? data.detail : "The pairing request failed.");
  }
  return data;
}

function Pairing({ onTrailStyleChanged }) {
  const [pairingState, setPairingState] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [busyAction, setBusyAction] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function refreshPairingState() {
    setLoading(true);
    try {
      setPairingState(await pairingRequest("/api/pairing"));
      setError("");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load pairing.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refreshPairingState();
  }, []);

  async function searchUsers(event) {
    event.preventDefault();
    const query = searchTerm.trim();
    if (query.length < 2) {
      setError("Enter at least two characters of an explorer's @handle.");
      return;
    }

    setSearching(true);
    setError("");
    setNotice("");
    try {
      const results = await pairingRequest(`/api/pairing/users?q=${encodeURIComponent(query)}`);
      setCandidates(results);
      if (results.length === 0) setNotice("No available explorers matched that handle.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to search explorers.");
    } finally {
      setSearching(false);
    }
  }

  async function sendPairRequest(candidate) {
    setBusyAction(`send-${candidate.id}`);
    setError("");
    setNotice("");
    try {
      await pairingRequest("/api/pairing/requests", {
        method: "POST",
        body: JSON.stringify({ target_user_id: candidate.id }),
      });
      setNotice(`Pairing request sent to ${candidate.username}.`);
      setCandidates([]);
      await refreshPairingState();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to send pairing request.");
    } finally {
      setBusyAction("");
    }
  }

  async function updatePairRequest(pairId, action) {
    setBusyAction(`${action}-${pairId}`);
    setError("");
    setNotice("");
    try {
      await pairingRequest(
        action === "accept" ? `/api/pairing/requests/${pairId}/accept` : `/api/pairing/requests/${pairId}`,
        { method: action === "accept" ? "POST" : "DELETE" },
      );
      setNotice(
        action === "accept"
          ? "Pair accepted. Your shared passport is ready."
          : action === "decline"
            ? "Pairing request declined."
            : "Pairing request cancelled.",
      );
      if (action === "accept") onTrailStyleChanged?.();
      await refreshPairingState();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to update pairing request.");
    } finally {
      setBusyAction("");
    }
  }

  async function unpairPartner(pairId) {
    if (!window.confirm("Unpair from this partner? You can send a new pairing request afterwards.")) {
      return;
    }

    setBusyAction(`unpair-${pairId}`);
    setError("");
    setNotice("");
    try {
      await pairingRequest(`/api/pairing/pairs/${pairId}`, { method: "DELETE" });
      setNotice("You are no longer paired.");
      onTrailStyleChanged?.();
      await refreshPairingState();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to unpair.");
    } finally {
      setBusyAction("");
    }
  }

  const activePair = pairingState?.active_pair;
  const hasPendingRequests = Boolean(
    pairingState?.incoming_requests.length || pairingState?.outgoing_requests.length,
  );
  const title = activePair ? "Your partner." : "Find your next partner.";
  const description = activePair
    ? `Your pairing with ${activePair.partner_username} is active for ${activePair.quarter_tag}.`
    : "Search by an explorer's @handle and send a request. They need to accept before you are paired.";

  return (
    <SectionCard
      eyebrow="Meet curious minds"
      title={title}
      description={description}
      icon={UsersRound}
    >
      {error && <div className="error-banner pairing-feedback" role="alert">{error}</div>}
      {notice && <div className="success-banner pairing-feedback" role="status">{notice}</div>}

      {loading && !pairingState ? (
        <div className="pairing-loading" role="status"><span className="spinner" /> Loading your passport…</div>
      ) : (
        <>
          {activePair ? (
            <div className="paired-profile-card">
              <div className="paired-profile-avatar"><UsersRound size={22} strokeWidth={1.7} /></div>
              <p className="eyebrow">YOUR PARTNER</p>
              <h2>{activePair.partner_username}</h2>
              <div className="pair-status"><Check size={14} /> PAIR ACTIVE</div>
              <div className="pair-quarter">
                <span>Meet-and-Match quarter</span>
                <strong>{activePair.quarter_tag}</strong>
              </div>
              <button
                className="unpair-button"
                type="button"
                disabled={busyAction !== ""}
                onClick={() => unpairPartner(activePair.id)}
              >
                {busyAction === `unpair-${activePair.id}` ? "Unpairing…" : "Unpair"}
              </button>
            </div>
          ) : (
            <>
              {pairingState?.incoming_requests.length > 0 && (
                <div className="pair-section">
                  <h2>Requests for you</h2>
                  <div className="pair-request-list">
                    {pairingState.incoming_requests.map((request) => (
                      <div className="pair-request" key={request.id}>
                        <div>
                          <strong>{request.username}</strong>
                          <span>{request.quarter_tag} · wants to pair with you</span>
                        </div>
                        <div className="pair-request-actions">
                          <button
                            className="small-action-button"
                            type="button"
                            disabled={busyAction !== ""}
                            onClick={() => updatePairRequest(request.id, "accept")}
                          >
                            {busyAction === `accept-${request.id}` ? "Accepting…" : "Accept"}
                          </button>
                          <button
                            className="text-action-button"
                            type="button"
                            disabled={busyAction !== ""}
                            onClick={() => updatePairRequest(request.id, "decline")}
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {pairingState?.outgoing_requests.length > 0 && (
                <div className="pair-section">
                  <h2>Requests sent</h2>
                  <div className="pair-request-list">
                    {pairingState.outgoing_requests.map((request) => (
                      <div className="pair-request" key={request.id}>
                        <div>
                          <strong>{request.username}</strong>
                          <span>Waiting for acceptance · {request.quarter_tag}</span>
                        </div>
                        <button
                          className="text-action-button"
                          type="button"
                          disabled={busyAction !== ""}
                          onClick={() => updatePairRequest(request.id, "cancel")}
                        >
                          Cancel
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="pair-section">
                <h2>Search explorers</h2>
                <p className="pairing-hint">Search using a full or partial @handle. Pairing starts only after they accept.</p>
                <form className="pair-search-form" onSubmit={searchUsers}>
                  <input
                    aria-label="Explorer username or handle"
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                    autoComplete="off"
                    maxLength={32}
                    placeholder="@username"
                  />
                  <button className="small-action-button" type="submit" disabled={searching}>
                    {searching ? "Searching…" : "Search"}
                  </button>
                </form>
                {candidates.length > 0 && (
                  <div className="pair-candidate-list">
                    {candidates.map((candidate) => (
                      <div className="pair-candidate" key={candidate.id}>
                        <div className="candidate-avatar"><UserRound size={17} /></div>
                        <div className="candidate-details">
                          <strong>{candidate.username}</strong>
                          <span>{candidate.mode === "meet_and_match" ? "Meet-and-Match explorer" : "Solo explorer"}</span>
                        </div>
                        <button
                          className="small-action-button"
                          type="button"
                          disabled={busyAction !== "" || hasPendingRequests}
                          onClick={() => sendPairRequest(candidate)}
                        >
                          {busyAction === `send-${candidate.id}` ? "Sending…" : "Pair"}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {hasPendingRequests && (
                  <p className="pairing-hint">Respond to your pending request before starting another pairing.</p>
                )}
              </div>
            </>
          )}
        </>
      )}
    </SectionCard>
  );
}

function Prizes({ points }) {
  return (
    <SectionCard
      eyebrow="Good finds, well earned"
      title="Redeemable prizes."
      description="Use your passport points to discover rewards from Jalan Besar partners."
      icon={Gift}
    >
      <div className="points-summary">
        <span><Sparkles size={15} /> Your points</span>
        <strong>{points} PTS</strong>
      </div>
      <div className="empty-state">
        <Gift size={18} strokeWidth={1.7} />
        <strong>No prizes available yet.</strong>
        <span>Check back when new neighbourhood rewards are added.</span>
      </div>
    </SectionCard>
  );
}

const navigationItems = [
  { id: "home", label: "Home", icon: House },
  { id: "journey", label: "Journey", icon: Footprints },
  { id: "pairing", label: "Pairing", icon: UsersRound },
  { id: "prizes", label: "Prizes", icon: Gift },
];

export default function App() {
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState("home");
  const [checkingSession, setCheckingSession] = useState(true);
  const [closingPassport, setClosingPassport] = useState(false);
  const [skipLandingAnimation, setSkipLandingAnimation] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setCheckingSession(false);
      return;
    }
    fetch("/api/auth/me", { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        if (!response.ok) throw new Error("Session expired");
        setUser(await response.json());
      })
      .catch(() => localStorage.removeItem(TOKEN_KEY))
      .finally(() => setCheckingSession(false));
  }, []);

  function logout() {
    localStorage.removeItem(TOKEN_KEY);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setSkipLandingAnimation(true);
      setUser(null);
      return;
    }
    setClosingPassport(true);
  }

  function finishLogout() {
    setClosingPassport(false);
    setSkipLandingAnimation(true);
    setUser(null);
    setActiveTab("home");
  }

  async function refreshTrailStyle() {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return;
    const response = await fetch("/api/auth/me", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (response.ok) setUser(await response.json());
  }

  function renderActivePage() {
    switch (activeTab) {
      case "journey":
        return <Journey />;
      case "pairing":
        return <Pairing onTrailStyleChanged={refreshTrailStyle} />;
      case "prizes":
        return <Prizes points={user.points} />;
      default:
        return <Welcome user={user} onLogout={logout} isClosing={closingPassport} />;
    }
  }

  return (
    <main className={`app-shell ${user ? "authenticated-shell" : ""}`}>
      <div className="page-glow" aria-hidden="true" />
      <div className="mobile-container">
        <header className="brand-header">
          <div className="brand-mark"><img src={myopicsLogo} alt="Jalan Besar Singapore" /></div>
          <div>
            <p className="brand-name">Jalan Besar</p>
            <p className="brand-subtitle">Mystery Passport</p>
          </div>
          <span className="est-badge">EST. 2026</span>
        </header>

        <div className="chapter-label"><span>CHAPTER 01</span><span className="chapter-line" /><span>THE FIRST CLUE</span></div>

        {checkingSession ? (
          <div className="session-loading" role="status"><span className="spinner" /> Opening your passport…</div>
        ) : user ? (
          <>
            <div className="passport-stage">
              <PassportBackdrop />
              {renderActivePage()}
              <PassportCover key="welcome" closing={closingPassport} onClosed={finishLogout} />
            </div>
            <nav className="bottom-nav" aria-label="Main navigation">
              {navigationItems.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  className={`bottom-nav-item ${activeTab === id ? "active" : ""}`}
                  type="button"
                  aria-current={activeTab === id ? "page" : undefined}
                  onClick={() => setActiveTab(id)}
                >
                  <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </nav>
          </>
        ) : (
          <div className="passport-stage">
            <PassportBackdrop />
            <AuthForm onAuthenticated={(profile) => setUser(profile)} />
            {!skipLandingAnimation && <PassportCover key="landing" />}
          </div>
        )}

        <footer className="page-footer">
          <p>MADE BY MYOPICS</p>
          <span>01°18′N&nbsp; 103°51′E</span>
        </footer>
      </div>
    </main>
  );
}
