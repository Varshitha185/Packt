import { useState } from "react";
import { createTrip } from "../services/api";
import "../styles/Modal.css";

function CreateTripModal({ open, onClose, onTripCreated }) {
  const [form, setForm] = useState({
    name: "",
    destination: "",
    startDate: "",
    endDate: "",
    guests: "",
    budget: "",
    vibe: "",
    includeOwner: true,
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  const resetForm = () => {
    setForm({
      name: "",
      destination: "",
      startDate: "",
      endDate: "",
      guests: "",
      budget: "",
      vibe: "",
      includeOwner: true,
    });
    setError("");
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (new Date(form.endDate) < new Date(form.startDate)) {
      setError("End date cannot be earlier than start date.");
      return;
    }

    try {
      setSubmitting(true);

      const guestNames = form.guests
        .split(",")
        .map((name) => name.trim())
        .filter(Boolean);

      const tripData = {
        name: form.name.trim(),
        destination: form.destination.trim(),
        startDate: form.startDate,
        endDate: form.endDate,
        budget: form.budget.trim(),
        vibe: form.vibe.trim(),
        includeOwner: form.includeOwner,
        guests: guestNames.map((name) => ({ name })),
      };

      const created = await createTrip(tripData);

      await onTripCreated(created);
      handleClose();
    } catch (err) {
      setError(err.message || "Could not create trip.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={handleClose}>
      <div
        className="trip-modal create-trip-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="close-btn"
          onClick={handleClose}
          aria-label="Close modal"
        >
          ×
        </button>

        <span className="planner-kicker">NEW TRIP</span>

        <h2>Create your postcard.</h2>

        <p className="planner-subtext">
          Start a shared trip. Invite registered friends later, or add guest travelers right now.
        </p>

        {error && <div className="modal-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <input
            name="name"
            placeholder="Trip name (e.g. Goa Escape)"
            value={form.name}
            onChange={handleChange}
            required
          />

          <input
            name="destination"
            placeholder="Destination (e.g. Goa)"
            value={form.destination}
            onChange={handleChange}
            required
          />

          <div className="planner-row">
            <div>
              <span className="planner-field-label">START DATE</span>
              <input
                type="date"
                name="startDate"
                value={form.startDate}
                onChange={handleChange}
                required
              />
            </div>

            <div>
              <span className="planner-field-label">END DATE</span>
              <input
                type="date"
                name="endDate"
                value={form.endDate}
                min={form.startDate || undefined}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          <input
            name="budget"
            placeholder="Total Budget (₹)"
            value={form.budget}
            onChange={handleChange}
            required
          />

          <textarea
            name="vibe"
            placeholder="Your vibe (cafés, beaches, adventure...)"
            value={form.vibe}
            onChange={handleChange}
            rows="3"
          />

          <div>
            <span className="planner-field-label">
              GUEST TRAVELERS (NO ACCOUNT NEEDED)
            </span>
            <input
              name="guests"
              placeholder="e.g. Varshitha, Ashritha, Rahul"
              value={form.guests}
              onChange={handleChange}
            />
          </div>

          <label className="planner-checkbox">
            <input
              type="checkbox"
              name="includeOwner"
              checked={form.includeOwner}
              onChange={handleChange}
            />
            <span>Include me as a traveler on this trip</span>
          </label>

          <button type="submit" disabled={submitting}>
            {submitting ? "Creating Trip..." : "Create Trip"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default CreateTripModal;
