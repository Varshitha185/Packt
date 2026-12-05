import { useEffect, useState } from "react";
import { getProfile, updateProfile } from "../services/api";
import "../styles/Modal.css";

function ProfileModal({ open, onClose, user, tripStats, onProfileUpdated, onLogout }) {
  const [name, setName] = useState(user?.name || "");
  const [bio, setBio] = useState(user?.bio || "");
  const [email, setEmail] = useState(user?.email || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    const load = async () => {
      try {
        const profile = await getProfile();
        if (cancelled) return;
        setError("");
        setSuccess("");
        setName(profile.name || "");
        setBio(profile.bio || "");
        setEmail(profile.email || "");
      } catch {
        if (cancelled) return;
        setError("");
        setSuccess("");
        setName(user?.name || "");
        setBio(user?.bio || "");
        setEmail(user?.email || "");
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [open, user]);

  if (!open) return null;

  const handleSave = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!name.trim()) {
      setError("Name cannot be empty.");
      return;
    }

    try {
      setSaving(true);
      const updated = await updateProfile({
        name: name.trim(),
        bio: bio.trim(),
      });
      localStorage.setItem("user", JSON.stringify(updated));
      onProfileUpdated(updated);
      setSuccess("Profile updated.");
    } catch (err) {
      setError(err.message || "Could not update profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="trip-modal create-trip-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="close-btn"
          onClick={onClose}
          aria-label="Close profile modal"
        >
          ×
        </button>

        <span className="planner-kicker">YOUR ACCOUNT</span>
        <h2>Traveler Profile</h2>
        <p className="planner-subtext">
          {email} · {tripStats.owned} owned · {tripStats.shared} shared
        </p>

        {error && <div className="modal-error">{error}</div>}
        {success && <div className="modal-success">{success}</div>}

        <form onSubmit={handleSave}>
          <div>
            <span className="planner-field-label">DISPLAY NAME</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              required
            />
          </div>

          <div>
            <span className="planner-field-label">TRAVEL BIO / PREFERENCES</span>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Beach lover, coffee hunter, window-seat loyalist..."
              rows="3"
            />
          </div>

          <button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save Profile"}
          </button>

          <button
            type="button"
            onClick={onLogout}
            style={{
              height: "40px",
              borderRadius: "999px",
              border: "1px solid var(--ink)",
              background: "transparent",
              color: "var(--ink)",
              fontSize: "13px",
              cursor: "pointer",
            }}
          >
            Log Out
          </button>
        </form>
      </div>
    </div>
  );
}

export default ProfileModal;
