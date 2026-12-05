import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import CreateTripModal from "../components/CreateTripModal";
import AIPlannerModal from "../components/AIPlannerModal";
import ProfileModal from "../components/ProfileModal";
import {
  getTrips,
  getMyInvitations,
  respondToInvitation,
} from "../services/api";
import { getDestinationImage } from "../services/imageService";
import logo from "../assets/logo-primary.png";
import "../styles/Dashboard.css";

function Dashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user"));
    } catch {
      return null;
    }
  });

  const [trips, setTrips] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [images, setImages] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [respondingId, setRespondingId] = useState("");

  const [showModal, setShowModal] = useState(false);
  const [showAI, setShowAI] = useState(false);
  const [showProfile, setShowProfile] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState("all");

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login", { replace: true });
  };

  const fetchDashboardData = useCallback(async () => {
    const [tripsData, invitationsData] = await Promise.all([
      getTrips(),
      getMyInvitations().catch(() => []),
    ]);

    const uniqueDestinations = [
      ...new Set(tripsData.map((trip) => trip.destination).filter(Boolean)),
    ];

    const entries = await Promise.all(
      uniqueDestinations.map(async (dest) => [
        dest,
        await getDestinationImage(dest),
      ])
    );

    return {
      tripsData,
      invitationsData,
      imagesMap: Object.fromEntries(entries),
    };
  }, []);

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const { tripsData, invitationsData, imagesMap } =
        await fetchDashboardData();
      setTrips(tripsData);
      setInvitations(invitationsData);
      setImages(imagesMap);
    } catch (err) {
      setError(err.message || "Failed to load your trips.");
    } finally {
      setLoading(false);
    }
  }, [fetchDashboardData]);

  useEffect(() => {
    let active = true;

    fetchDashboardData()
      .then(({ tripsData, invitationsData, imagesMap }) => {
        if (!active) return;
        setTrips(tripsData);
        setInvitations(invitationsData);
        setImages(imagesMap);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || "Failed to load your trips.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [fetchDashboardData]);

  const handleRespondInvitation = async (invitationId, action) => {
    try {
      setRespondingId(invitationId);
      await respondToInvitation(invitationId, action);
      await loadDashboard();
    } catch (err) {
      alert(err.message || "Could not respond to invitation.");
    } finally {
      setRespondingId("");
    }
  };

  const userId = user?.id || user?._id;

  const isOwnedTrip = useCallback(
    (trip) => {
      const ownerId = trip.owner?._id || trip.owner;
      return String(ownerId) === String(userId);
    },
    [userId]
  );

  const tripStats = useMemo(() => {
    const owned = trips.filter((t) => isOwnedTrip(t)).length;
    return {
      owned,
      shared: trips.length - owned,
    };
  }, [trips, isOwnedTrip]);

  const filteredTrips = useMemo(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    return trips.filter((trip) => {
      const owned = isOwnedTrip(trip);
      const endDate = new Date(trip.endDate);

      if (filterMode === "owned" && !owned) return false;
      if (filterMode === "shared" && owned) return false;
      if (filterMode === "upcoming" && endDate < now) return false;
      if (filterMode === "past" && endDate >= now) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchesName = (trip.name || "").toLowerCase().includes(q);
        const matchesDest = (trip.destination || "").toLowerCase().includes(q);
        if (!matchesName && !matchesDest) return false;
      }

      return true;
    });
  }, [trips, filterMode, searchQuery, isOwnedTrip]);

  return (
    <main className="dashboard">
      <div className="dashboard-top">
        <div>
          <Link to="/" className="dashboard-brand" aria-label="PACKT home">
            <img src={logo} alt="PACKT" />
          </Link>

          <span className="dashboard-kicker">POSTCARD TO REALITY</span>
          <h1>Welcome, {user?.name || "Traveler"}</h1>
          <p>Your next adventure starts here.</p>
        </div>

        <div className="dashboard-actions">
          <button className="logout-btn" onClick={() => navigate("/")}>
            Home
          </button>

          <button
            className="logout-btn"
            onClick={() => setShowProfile(true)}
          >
            Profile
          </button>

          <button className="logout-btn" onClick={logout}>
            Log Out
          </button>

          <button className="ai-btn" onClick={() => setShowAI(true)}>
            Ask Scout
          </button>

          <button className="new-trip-btn" onClick={() => setShowModal(true)}>
            + New Trip
          </button>
        </div>
      </div>

      {/* INVITATION INBOX */}
      {invitations.length > 0 && (
        <section className="invitations-inbox">
          <div className="inbox-header">
            <span className="inbox-kicker">
              TRIP INVITATIONS ({invitations.length})
            </span>
            <h2>You've been invited to travel together.</h2>
          </div>

          <div className="invitation-list">
            {invitations.map((inv) => (
              <div className="invitation-card" key={inv._id}>
                <div className="invitation-info">
                  <strong>{inv.trip?.name || "Shared Trip"}</strong>
                  <p>
                    {inv.invitedBy?.name || "A friend"} invited you to join{" "}
                    <span>{inv.trip?.destination}</span>
                    {inv.trip?.startDate && (
                      <>
                        {" · "}
                        {new Date(inv.trip.startDate).toLocaleDateString()}
                      </>
                    )}
                  </p>
                </div>

                <div className="invitation-actions">
                  <button
                    className="invite-decline-btn"
                    disabled={respondingId === inv._id}
                    onClick={() => handleRespondInvitation(inv._id, "decline")}
                  >
                    Decline
                  </button>
                  <button
                    className="invite-accept-btn"
                    disabled={respondingId === inv._id}
                    onClick={() => handleRespondInvitation(inv._id, "accept")}
                  >
                    {respondingId === inv._id ? "Joining..." : "Accept"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* SEARCH & FILTER */}
      {trips.length > 0 && (
        <section className="dashboard-controls">
          <input
            type="text"
            className="dashboard-search"
            placeholder="Search by trip name or destination..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />

          <div className="dashboard-filters">
            {[
              { id: "all", label: `All (${trips.length})` },
              { id: "owned", label: `Owned (${tripStats.owned})` },
              { id: "shared", label: `Shared (${tripStats.shared})` },
              { id: "upcoming", label: "Upcoming" },
              { id: "past", label: "Past" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={filterMode === tab.id ? "active" : ""}
                onClick={() => setFilterMode(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </section>
      )}

      {error && (
        <div className="dashboard-error">
          <p>{error}</p>
        </div>
      )}

      <div className="trip-grid">
        {loading ? (
          <div className="empty-state">
            <h3>Loading your postcards...</h3>
            <p>Fetching your trips and invitations.</p>
          </div>
        ) : trips.length === 0 ? (
          <div className="empty-state">
            <h3>No trips yet</h3>
            <p>Create your first trip or accept an invitation to begin.</p>
          </div>
        ) : filteredTrips.length === 0 ? (
          <div className="empty-state">
            <h3>No matching trips</h3>
            <p>Try clearing your search or switching filters.</p>
          </div>
        ) : (
          filteredTrips.map((trip) => {
            const travelers =
              trip.participants?.length > 0
                ? trip.participants
                : trip.members || [];
            const owned = isOwnedTrip(trip);

            return (
              <article
                key={trip._id}
                className="trip-card"
                onClick={() => navigate(`/trips/${trip._id}`)}
              >
                <img
                  src={images[trip.destination]}
                  alt={trip.destination}
                  className="trip-image"
                />

                <div className="trip-content">
                  <div className="trip-badges-row">
                    <span className="location-badge">
                      📍 {trip.destination}
                    </span>

                    <span className={`role-badge ${owned ? "owner" : "shared"}`}>
                      {owned ? "Owner" : "Shared"}
                    </span>
                  </div>

                  <h3>{trip.name}</h3>

                  <small>
                    {new Date(trip.startDate).toLocaleDateString()}
                    {" — "}
                    {new Date(trip.endDate).toLocaleDateString()}
                  </small>

                  <div className="trip-card-footer">
                    <div className="member-bubbles">
                      {travelers.slice(0, 3).map((person, index) => (
                        <span key={person._id || index} title={person.name}>
                          {person.name.charAt(0).toUpperCase()}
                        </span>
                      ))}

                      {travelers.length > 3 && (
                        <span>+{travelers.length - 3}</span>
                      )}
                    </div>

                    {trip.budget && (
                      <span className="trip-budget-pill">₹{trip.budget}</span>
                    )}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      <CreateTripModal
        open={showModal}
        onClose={() => setShowModal(false)}
        onTripCreated={loadDashboard}
      />

      <AIPlannerModal open={showAI} onClose={() => setShowAI(false)} />

      <ProfileModal
        open={showProfile}
        onClose={() => setShowProfile(false)}
        user={user}
        tripStats={tripStats}
        onProfileUpdated={(updated) => setUser(updated)}
        onLogout={logout}
      />
    </main>
  );
}

export default Dashboard;
