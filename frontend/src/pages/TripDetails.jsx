import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  getTripById,
  updateTrip,
  deleteTrip,
  addTripParticipant,
  removeTripParticipant,
  generateTripItinerary,
  updateTripItinerary,
  getTripExpenses,
  getExpenseSummary,
  getPersonalExpenseSummary,
  createExpense,
  deleteExpense,
  sendTripInvitation,
  getTripInvitations,
} from "../services/api";
import { getDestinationImage } from "../services/imageService";
import "../styles/TripDetails.css";

function TripDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const currentUser = (() => {
    try {
      return JSON.parse(localStorage.getItem("user"));
    } catch {
      return null;
    }
  })();
  const currentUserId = currentUser?.id || currentUser?._id;

  const [trip, setTrip] = useState(null);
  const [image, setImage] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Trip edit state
  const [editingTrip, setEditingTrip] = useState(false);
  const [tripEditForm, setTripEditForm] = useState({
    name: "",
    destination: "",
    startDate: "",
    endDate: "",
    budget: "",
    vibe: "",
  });
  const [savingTripEdit, setSavingTripEdit] = useState(false);

  // Participants & invitations
  const [guestName, setGuestName] = useState("");
  const [addingGuest, setAddingGuest] = useState(false);
  const [participantMessage, setParticipantMessage] = useState("");
  const [participantError, setParticipantError] = useState("");

  const [inviteEmail, setInviteEmail] = useState("");
  const [sendingInvite, setSendingInvite] = useState(false);
  const [inviteSuccess, setInviteSuccess] = useState("");
  const [inviteError, setInviteError] = useState("");
  const [tripInvitations, setTripInvitations] = useState([]);

  // Scout AI itinerary
  const [generating, setGenerating] = useState(false);
  const [showFullItinerary, setShowFullItinerary] = useState(false);
  const [editingItinerary, setEditingItinerary] = useState(false);
  const [itineraryDraft, setItineraryDraft] = useState("");
  const [savingItinerary, setSavingItinerary] = useState(false);

  // Expenses & summaries
  const [expenses, setExpenses] = useState([]);
  const [expenseSummary, setExpenseSummary] = useState(null);
  const [personalSummary, setPersonalSummary] = useState(null);
  const [loadingExpenses, setLoadingExpenses] = useState(true);
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [expenseTitle, setExpenseTitle] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expensePaidBy, setExpensePaidBy] = useState("");
  const [expenseSplitBetween, setExpenseSplitBetween] = useState([]);
  const [expenseError, setExpenseError] = useState("");
  const [savingExpense, setSavingExpense] = useState(false);

  const fetchTripData = useCallback(async () => {
    const [data, invitesData] = await Promise.all([
      getTripById(id),
      getTripInvitations(id).catch(() => []),
    ]);

    const destinationImage = await getDestinationImage(data.destination);
    return { data, invitesData, destinationImage };
  }, [id]);

  const fetchExpensesData = useCallback(async () => {
    const [expenseData, summaryData, personalData] = await Promise.all([
      getTripExpenses(id),
      getExpenseSummary(id),
      getPersonalExpenseSummary(id).catch(() => null),
    ]);
    return { expenseData, summaryData, personalData };
  }, [id]);

  const loadExpenses = useCallback(async () => {
    try {
      setLoadingExpenses(true);
      const { expenseData, summaryData, personalData } =
        await fetchExpensesData();
      setExpenses(expenseData);
      setExpenseSummary(summaryData);
      setPersonalSummary(personalData);
    } catch (err) {
      setExpenseError(err.message || "Failed to load expenses.");
    } finally {
      setLoadingExpenses(false);
    }
  }, [fetchExpensesData]);

  useEffect(() => {
    let active = true;

    fetchTripData()
      .then(({ data, invitesData, destinationImage }) => {
        if (!active) return;
        setTrip(data);
        setTripInvitations(invitesData);
        setTripEditForm({
          name: data.name || "",
          destination: data.destination || "",
          startDate: data.startDate ? data.startDate.slice(0, 10) : "",
          endDate: data.endDate ? data.endDate.slice(0, 10) : "",
          budget: data.budget || "",
          vibe: data.vibe || "",
        });
        setImage(destinationImage);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || "Failed to load trip.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    fetchExpensesData()
      .then(({ expenseData, summaryData, personalData }) => {
        if (!active) return;
        setExpenses(expenseData);
        setExpenseSummary(summaryData);
        setPersonalSummary(personalData);
      })
      .catch((err) => {
        if (!active) return;
        setExpenseError(err.message || "Failed to load expenses.");
      })
      .finally(() => {
        if (active) setLoadingExpenses(false);
      });

    return () => {
      active = false;
    };
  }, [fetchTripData, fetchExpensesData]);

  const participants =
    trip?.participants?.length > 0
      ? trip.participants
      : (trip?.members || []).map((m, idx) => ({
          _id: `legacy-${idx}`,
          name: m.name,
          type: "guest",
          user: null,
        }));

  const isOwner = Boolean(
    trip &&
      currentUserId &&
      String(trip.owner?._id || trip.owner) === String(currentUserId)
  );

  // Detect duplicate names so the UI can show "(Registered)" / "(Guest)" disambiguation
  const nameCounts = participants.reduce((acc, p) => {
    const key = (p.name || "").trim().toLowerCase();
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  const formatParticipantLabel = (participant) => {
    const key = (participant.name || "").trim().toLowerCase();
    if (nameCounts[key] > 1) {
      const role = participant.type === "registered" ? "Registered" : "Guest";
      return `${participant.name} (${role})`;
    }
    return participant.name;
  };

  const handleSaveTripEdit = async (e) => {
    e.preventDefault();
    try {
      setSavingTripEdit(true);
      const updated = await updateTrip(id, tripEditForm);
      setTrip(updated);
      setEditingTrip(false);
      const destinationImage = await getDestinationImage(updated.destination);
      setImage(destinationImage);
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingTripEdit(false);
    }
  };

  const handleDeleteTrip = async () => {
    const confirmed = window.confirm(
      "Delete this trip permanently along with all its expenses and invitations?"
    );
    if (!confirmed) return;

    try {
      await deleteTrip(id);
      navigate("/dashboard");
    } catch (err) {
      alert(err.message);
    }
  };

  const handleAddGuest = async (e) => {
    e.preventDefault();
    setParticipantError("");
    setParticipantMessage("");

    if (!guestName.trim()) {
      setParticipantError("Please enter a guest name.");
      return;
    }

    try {
      setAddingGuest(true);
      const updatedTrip = await addTripParticipant(id, guestName.trim());
      setTrip(updatedTrip);
      setGuestName("");
      setParticipantMessage("Guest traveler added.");
      await loadExpenses();
    } catch (err) {
      setParticipantError(err.message || "Could not add guest.");
    } finally {
      setAddingGuest(false);
    }
  };

  const handleRemoveParticipant = async (participantId, name) => {
    setParticipantError("");
    setParticipantMessage("");

    const confirmed = window.confirm(`Remove ${name} from this trip?`);
    if (!confirmed) return;

    try {
      const updatedTrip = await removeTripParticipant(id, participantId);
      setTrip(updatedTrip);
      setParticipantMessage(`${name} removed.`);
      await loadExpenses();
    } catch (err) {
      setParticipantError(err.message || "Could not remove traveler.");
    }
  };

  const handleSendInvite = async (e) => {
    e.preventDefault();
    setInviteError("");
    setInviteSuccess("");

    if (!inviteEmail.trim()) {
      setInviteError("Please enter an email address.");
      return;
    }

    try {
      setSendingInvite(true);
      const res = await sendTripInvitation(id, inviteEmail.trim());
      setInviteSuccess(res.message || "Invitation sent!");
      setInviteEmail("");
      const updatedInvites = await getTripInvitations(id).catch(() => []);
      setTripInvitations(updatedInvites);
    } catch (err) {
      setInviteError(err.message || "Could not send invitation.");
    } finally {
      setSendingInvite(false);
    }
  };

  const handleGenerateItinerary = async () => {
    try {
      setGenerating(true);

      const data = await generateTripItinerary(id);

      setTrip((currentTrip) => ({
        ...currentTrip,
        aiItinerary: data.itinerary,
      }));
      setEditingItinerary(false);
    } catch (err) {
      alert(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleStartEditItinerary = () => {
    setItineraryDraft(trip?.aiItinerary || "");
    setEditingItinerary(true);
  };

  const handleSaveItinerary = async () => {
    try {
      setSavingItinerary(true);
      const res = await updateTripItinerary(id, itineraryDraft);
      setTrip((current) => ({
        ...current,
        aiItinerary: res.itinerary,
      }));
      setEditingItinerary(false);
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingItinerary(false);
    }
  };

  const handleDeleteExpense = async (expenseId) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this expense?"
    );

    if (!confirmed) {
      return;
    }

    try {
      await deleteExpense(expenseId);
      await loadExpenses();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleSplitChange = (participantId) => {
    const idStr = String(participantId);
    setExpenseSplitBetween((current) => {
      if (current.includes(idStr)) {
        return current.filter((pid) => pid !== idStr);
      }
      return [...current, idStr];
    });
  };

  const handleSelectAllSplit = () => {
    const allIds = participants.map((p) => String(p._id));
    if (expenseSplitBetween.length === allIds.length) {
      setExpenseSplitBetween([]);
    } else {
      setExpenseSplitBetween(allIds);
    }
  };

  const handleAddExpense = async (event) => {
    event.preventDefault();
    setExpenseError("");

    if (!expenseTitle.trim()) {
      setExpenseError("Please enter an expense name.");
      return;
    }

    if (!expenseAmount || Number(expenseAmount) <= 0) {
      setExpenseError("Please enter a valid amount.");
      return;
    }

    if (!expensePaidBy) {
      setExpenseError("Please select who paid.");
      return;
    }

    if (expenseSplitBetween.length === 0) {
      setExpenseError("Select at least one person to split the expense.");
      return;
    }

    const payer = participants.find(
      (participant) => String(participant._id) === String(expensePaidBy)
    );

    const splitParticipants = participants.filter((participant) =>
      expenseSplitBetween.includes(String(participant._id))
    );

    if (!payer || splitParticipants.length === 0) {
      setExpenseError("Please select valid trip participants.");
      return;
    }

    try {
      setSavingExpense(true);

      await createExpense({
        title: expenseTitle.trim(),
        amount: Number(expenseAmount),
        paidBy: payer.name,
        splitBetween: splitParticipants.map((participant) => ({
          name: participant.name,
        })),
        paidByParticipant: payer._id,
        splitParticipantIds: splitParticipants.map(
          (participant) => participant._id
        ),
        tripId: id,
      });

      setExpenseTitle("");
      setExpenseAmount("");
      setExpensePaidBy("");
      setExpenseSplitBetween([]);
      setShowExpenseForm(false);

      await loadExpenses();
    } catch (err) {
      setExpenseError(err.message || "Failed to save expense.");
    } finally {
      setSavingExpense(false);
    }
  };

  const resolveExpensePayerLabel = (expense) => {
    if (expense.paidByParticipant) {
      const match = participants.find(
        (p) => String(p._id) === String(expense.paidByParticipant)
      );
      if (match) return formatParticipantLabel(match);
    }
    return expense.paidBy;
  };

  const resolveExpenseSplitLabels = (expense) => {
    if (
      Array.isArray(expense.splitParticipantIds) &&
      expense.splitParticipantIds.length > 0
    ) {
      return expense.splitParticipantIds
        .map((pid, idx) => {
          const match = participants.find((p) => String(p._id) === String(pid));
          return match
            ? formatParticipantLabel(match)
            : expense.splitBetween?.[idx]?.name || "Traveler";
        })
        .join(" · ");
    }

    return (expense.splitBetween || [])
      .map((person) => person.name)
      .join(" · ");
  };

  if (loading) {
    return (
      <main className="trip-details-page">
        <div className="trip-details-loading">Loading your trip...</div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="trip-details-page">
        <div className="trip-details-error">
          <p>{error}</p>
          <button onClick={() => navigate("/dashboard")}>Back to trips</button>
        </div>
      </main>
    );
  }

  if (!trip) {
    return null;
  }

  const startDate = new Date(trip.startDate);
  const endDate = new Date(trip.endDate);

  const tripDays =
    Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24)) + 1;

  const totalSpent = expenses.reduce(
    (total, expense) => total + expense.amount,
    0
  );

  return (
    <main className="trip-details-page">
      <div className="trip-details-container">
        <div className="trip-top-bar">
          <button
            className="back-to-trips"
            onClick={() => navigate("/dashboard")}
          >
            ← Back to trips
          </button>

          {isOwner && (
            <div className="trip-owner-actions">
              <button
                type="button"
                className="trip-secondary-btn"
                onClick={() => setEditingTrip((val) => !val)}
              >
                {editingTrip ? "Cancel Edit" : "Edit Trip"}
              </button>
              <button
                type="button"
                className="trip-danger-btn"
                onClick={handleDeleteTrip}
              >
                Delete Trip
              </button>
            </div>
          )}
        </div>

        <section className="trip-hero">
          <div className="trip-hero-image">
            {image && <img src={image} alt={trip.destination} />}
          </div>

          <div className="trip-hero-content">
            <div className="trip-hero-badges">
              <span className="trip-location">{trip.destination}</span>
              <span className="trip-access-pill">
                {isOwner
                  ? "Trip Owner"
                  : `Shared by ${trip.owner?.name || "Owner"}`}
              </span>
            </div>

            <h1>{trip.name}</h1>

            <p className="trip-dates">
              {startDate.toLocaleDateString("en-GB", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })}
              {" — "}
              {endDate.toLocaleDateString("en-GB", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })}
            </p>
          </div>
        </section>

        {editingTrip && isOwner && (
          <form className="trip-edit-card" onSubmit={handleSaveTripEdit}>
            <span className="section-label">EDIT TRIP DETAILS</span>
            <div className="trip-edit-grid">
              <input
                type="text"
                value={tripEditForm.name}
                onChange={(e) =>
                  setTripEditForm({ ...tripEditForm, name: e.target.value })
                }
                placeholder="Trip name"
                required
              />
              <input
                type="text"
                value={tripEditForm.destination}
                onChange={(e) =>
                  setTripEditForm({
                    ...tripEditForm,
                    destination: e.target.value,
                  })
                }
                placeholder="Destination"
                required
              />
              <input
                type="date"
                value={tripEditForm.startDate}
                onChange={(e) =>
                  setTripEditForm({
                    ...tripEditForm,
                    startDate: e.target.value,
                  })
                }
                required
              />
              <input
                type="date"
                value={tripEditForm.endDate}
                min={tripEditForm.startDate}
                onChange={(e) =>
                  setTripEditForm({ ...tripEditForm, endDate: e.target.value })
                }
                required
              />
              <input
                type="text"
                value={tripEditForm.budget}
                onChange={(e) =>
                  setTripEditForm({ ...tripEditForm, budget: e.target.value })
                }
                placeholder="Budget (₹)"
              />
              <input
                type="text"
                value={tripEditForm.vibe}
                onChange={(e) =>
                  setTripEditForm({ ...tripEditForm, vibe: e.target.value })
                }
                placeholder="Travel style / vibe"
              />
            </div>
            <div className="trip-edit-actions">
              <button
                type="button"
                className="expense-cancel-button"
                onClick={() => setEditingTrip(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="expense-save-button"
                disabled={savingTripEdit}
              >
                {savingTripEdit ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        )}

        <section className="trip-overview">
          <div className="overview-item">
            <span>TRAVELERS</span>
            <strong>{participants.length}</strong>
          </div>

          <div className="overview-item">
            <span>BUDGET</span>
            <strong>₹{trip.budget || "Flexible"}</strong>
          </div>

          <div className="overview-item">
            <span>DURATION</span>
            <strong>{tripDays} days</strong>
          </div>
        </section>

        <section className="trip-info-grid">
          <div className="trip-info-card">
            <span className="section-label">YOUR TRAVEL STYLE</span>
            <p>{trip.vibe || "No preferences added yet."}</p>

            {isOwner && (
              <div className="invite-box">
                <span className="section-label">INVITE REGISTERED FRIEND</span>
                <p className="invite-hint">
                  Send an invitation to another PACKT user by email so they can
                  collaborate and view their own expense summary.
                </p>

                <form className="inline-action-form" onSubmit={handleSendInvite}>
                  <input
                    type="email"
                    placeholder="friend@example.com"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                  />
                  <button type="submit" disabled={sendingInvite}>
                    {sendingInvite ? "Sending..." : "Invite"}
                  </button>
                </form>

                {inviteError && <p className="inline-error">{inviteError}</p>}
                {inviteSuccess && (
                  <p className="inline-success">{inviteSuccess}</p>
                )}

                {tripInvitations.length > 0 && (
                  <div className="sent-invitations">
                    {tripInvitations.map((inv) => (
                      <span
                        key={inv._id}
                        className={`sent-invite-pill ${inv.status}`}
                      >
                        {inv.invitedUser?.name || inv.invitedUser?.email} ·{" "}
                        {inv.status}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="trip-info-card">
            <span className="section-label">
              TRAVELERS ({participants.length})
            </span>

            <div className="traveler-list">
              {participants.map((participant) => {
                const isTripOwnerParticipant =
                  participant.user &&
                  String(participant.user) ===
                    String(trip.owner?._id || trip.owner);

                return (
                  <div
                    className="traveler"
                    key={String(participant._id)}
                  >
                    <span className="traveler-avatar">
                      {participant.name.charAt(0).toUpperCase()}
                    </span>

                    <span className="traveler-name">{participant.name}</span>

                    <span
                      className={`traveler-type ${
                        isTripOwnerParticipant
                          ? "owner"
                          : participant.type || "guest"
                      }`}
                    >
                      {isTripOwnerParticipant
                        ? "Owner"
                        : participant.type === "registered"
                          ? "Registered"
                          : "Guest"}
                    </span>

                    {isOwner && !isTripOwnerParticipant && (
                      <button
                        type="button"
                        className="traveler-remove"
                        onClick={() =>
                          handleRemoveParticipant(
                            participant._id,
                            participant.name
                          )
                        }
                        title="Remove traveler"
                        aria-label={`Remove ${participant.name}`}
                      >
                        ×
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {isOwner && (
              <div className="add-guest-box">
                <span className="section-label">ADD GUEST TRAVELER</span>
                <form className="inline-action-form" onSubmit={handleAddGuest}>
                  <input
                    type="text"
                    placeholder="Guest name (no account needed)"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                  />
                  <button type="submit" disabled={addingGuest}>
                    {addingGuest ? "Adding..." : "+ Add Guest"}
                  </button>
                </form>

                {participantError && (
                  <p className="inline-error">{participantError}</p>
                )}
                {participantMessage && (
                  <p className="inline-success">{participantMessage}</p>
                )}
              </div>
            )}
          </div>
        </section>

        {/* SCOUT AI ITINERARY */}
        <section className="itinerary-section">
          <div className="itinerary-heading">
            <div>
              <span className="section-label">YOUR ITINERARY</span>

              <h2>Let Scout plan the journey.</h2>

              <p>
                Your trip details are ready. Scout can turn them into a
                day-by-day travel plan.
              </p>
            </div>

            <div className="itinerary-cta-group">
              {trip.aiItinerary && !editingItinerary && (
                <button
                  type="button"
                  className="trip-secondary-btn"
                  onClick={handleStartEditItinerary}
                >
                  Edit Itinerary
                </button>
              )}

              <button
                className="scout-button"
                onClick={handleGenerateItinerary}
                disabled={generating}
              >
                {generating
                  ? "Scout is planning..."
                  : trip.aiItinerary
                    ? "Regenerate with Scout"
                    : "Plan with Scout"}
              </button>
            </div>
          </div>

          {editingItinerary ? (
            <div className="itinerary-editor">
              <textarea
                value={itineraryDraft}
                onChange={(e) => setItineraryDraft(e.target.value)}
                rows={14}
              />
              <div className="trip-edit-actions">
                <button
                  type="button"
                  className="expense-cancel-button"
                  onClick={() => setEditingItinerary(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="expense-save-button"
                  disabled={savingItinerary}
                  onClick={handleSaveItinerary}
                >
                  {savingItinerary ? "Saving..." : "Save Itinerary"}
                </button>
              </div>
            </div>
          ) : trip.aiItinerary ? (
            <div className="itinerary-result">
              <div className="itinerary-view-toggle">
                <button
                  className={!showFullItinerary ? "active" : ""}
                  onClick={() => setShowFullItinerary(false)}
                >
                  Quick View
                </button>

                <button
                  className={showFullItinerary ? "active" : ""}
                  onClick={() => setShowFullItinerary(true)}
                >
                  Full Itinerary
                </button>
              </div>

              {showFullItinerary ? (
                <div className="full-itinerary">
                  {trip.aiItinerary
                    .split("\n")
                    .filter((line) => line.trim() !== "")
                    .map((line, index) => (
                      <p key={index}>{line}</p>
                    ))}
                </div>
              ) : (
                <div className="quick-itinerary">
                  {trip.aiItinerary
                    .split("\n")
                    .filter((line) => {
                      const text = line.trim().toLowerCase();

                      return (
                        text.startsWith("day ") ||
                        /^\d{1,2}(:\d{2})?\s*(am|pm)/i.test(line.trim())
                      );
                    })
                    .map((line, index) => (
                      <p key={index}>{line}</p>
                    ))}

                  <div className="quick-itinerary-note">
                    <p>This is a quick overview of your trip.</p>

                    <button onClick={() => setShowFullItinerary(true)}>
                      View full itinerary →
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="itinerary-empty">
              <span className="empty-number">01</span>

              <div>
                <h3>Your itinerary will appear here.</h3>

                <p>
                  Places to explore, food to try, and things to experience — all
                  organised around your trip.
                </p>
              </div>
            </div>
          )}
        </section>

        {/* SHARED EXPENSE TRACKER */}
        <section className="expenses-section">
          <div className="expenses-heading">
            <div>
              <span className="section-label">TRIP EXPENSES</span>

              <h2>Keep the money part simple.</h2>

              <p>Track shared expenses and see who owes whom.</p>
            </div>

            <button
              className="add-expense-button"
              onClick={() => {
                setExpenseError("");
                setShowExpenseForm(true);
              }}
            >
              + Add expense
            </button>
          </div>

          {showExpenseForm && (
            <form className="expense-form" onSubmit={handleAddExpense}>
              <div className="expense-form-header">
                <div>
                  <span className="section-label">NEW EXPENSE</span>
                  <h3>Add something you shared.</h3>
                </div>

                <button
                  type="button"
                  className="expense-form-close"
                  onClick={() => setShowExpenseForm(false)}
                >
                  ×
                </button>
              </div>

              {expenseError && (
                <div className="expense-form-error">{expenseError}</div>
              )}

              <div className="expense-form-grid">
                <div className="expense-field">
                  <label>WHAT WAS IT?</label>

                  <input
                    type="text"
                    placeholder="Dinner, hotel, cab..."
                    value={expenseTitle}
                    onChange={(event) => setExpenseTitle(event.target.value)}
                  />
                </div>

                <div className="expense-field">
                  <label>AMOUNT</label>

                  <div className="amount-input">
                    <span>₹</span>

                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      placeholder="0"
                      value={expenseAmount}
                      onChange={(event) => setExpenseAmount(event.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="expense-field">
                <label>WHO PAID?</label>

                <select
                  value={expensePaidBy}
                  onChange={(event) => setExpensePaidBy(event.target.value)}
                >
                  <option value="">Select person</option>

                  {participants.map((participant) => (
                    <option
                      key={String(participant._id)}
                      value={String(participant._id)}
                    >
                      {formatParticipantLabel(participant)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="expense-field">
                <div className="split-label-row">
                  <label>SPLIT BETWEEN</label>
                  <button
                    type="button"
                    className="split-select-all"
                    onClick={handleSelectAllSplit}
                  >
                    {expenseSplitBetween.length === participants.length
                      ? "Clear all"
                      : "Select all"}
                  </button>
                </div>

                <div className="split-members">
                  {participants.map((participant) => {
                    const pid = String(participant._id);
                    const selected = expenseSplitBetween.includes(pid);

                    return (
                      <button
                        type="button"
                        key={pid}
                        className={`split-member ${selected ? "selected" : ""}`}
                        onClick={() => handleSplitChange(pid)}
                      >
                        <span>{selected ? "✓" : ""}</span>
                        {formatParticipantLabel(participant)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="expense-form-actions">
                <button
                  type="button"
                  className="expense-cancel-button"
                  onClick={() => setShowExpenseForm(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="expense-save-button"
                  disabled={savingExpense}
                >
                  {savingExpense ? "Adding..." : "Add expense"}
                </button>
              </div>
            </form>
          )}

          {loadingExpenses ? (
            <div className="expenses-loading">Loading expenses...</div>
          ) : (
            <>
              <div className="expense-summary-grid three-cols">
                <div className="expense-summary-card">
                  <span>TOTAL SPENT</span>
                  <strong>₹{totalSpent.toLocaleString("en-IN")}</strong>
                </div>

                <div className="expense-summary-card">
                  <span>EXPENSES</span>
                  <strong>{expenses.length}</strong>
                </div>

                <div className="expense-summary-card">
                  <span>MY NET BALANCE</span>
                  <strong
                    className={
                      personalSummary?.netBalance > 0
                        ? "balance-positive"
                        : personalSummary?.netBalance < 0
                          ? "balance-negative"
                          : ""
                    }
                  >
                    {personalSummary?.participant
                      ? `${personalSummary.netBalance >= 0 ? "+" : "-"}₹${Math.abs(
                          personalSummary.netBalance
                        ).toLocaleString("en-IN", {
                          maximumFractionDigits: 2,
                        })}`
                      : "—"}
                  </strong>
                </div>
              </div>

              {/* PERSONAL EXPENSE SUMMARY */}
              {personalSummary?.participant && (
                <div className="personal-summary-card">
                  <div className="personal-summary-header">
                    <div>
                      <span className="section-label">
                        MY EXPENSE SUMMARY ({personalSummary.participant.name})
                      </span>
                      <p>
                        {personalSummary.netBalance > 0.01
                          ? `You are owed ₹${personalSummary.netBalance.toLocaleString("en-IN", { maximumFractionDigits: 2 })} overall.`
                          : personalSummary.netBalance < -0.01
                            ? `You owe ₹${Math.abs(personalSummary.netBalance).toLocaleString("en-IN", { maximumFractionDigits: 2 })} overall.`
                            : "You are completely settled up in this trip."}
                      </p>
                    </div>

                    <div className="personal-metrics">
                      <div>
                        <span>YOU PAID</span>
                        <strong>
                          ₹{personalSummary.totalPaid.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                        </strong>
                      </div>
                      <div>
                        <span>YOUR SHARE</span>
                        <strong>
                          ₹{personalSummary.totalShare.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                        </strong>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* PARTICIPANT BALANCES */}
              {expenseSummary?.participantBalances?.length > 0 &&
                expenses.length > 0 && (
                  <div className="participant-balances-strip">
                    {expenseSummary.participantBalances.map((pb) => (
                      <div
                        key={pb.participantId}
                        className="participant-balance-pill"
                      >
                        <span className="pb-name">{pb.name}</span>
                        <span className="pb-meta">
                          Paid ₹{pb.totalPaid.toLocaleString("en-IN")} · Share ₹
                          {pb.totalShare.toLocaleString("en-IN")}
                        </span>
                        <strong
                          className={
                            pb.netBalance > 0.01
                              ? "balance-positive"
                              : pb.netBalance < -0.01
                                ? "balance-negative"
                                : ""
                          }
                        >
                          {pb.netBalance > 0.01
                            ? `+₹${pb.netBalance.toLocaleString("en-IN")}`
                            : pb.netBalance < -0.01
                              ? `-₹${Math.abs(pb.netBalance).toLocaleString("en-IN")}`
                              : "Settled"}
                        </strong>
                      </div>
                    ))}
                  </div>
                )}

              {expenses.length === 0 ? (
                <div className="expenses-empty">
                  <span className="empty-number">02</span>

                  <div>
                    <h3>No expenses yet.</h3>

                    <p>
                      Add your first shared expense and PACKT will keep track of
                      the split.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="expense-list">
                  {expenses.map((expense) => (
                    <div className="expense-item" key={expense._id}>
                      <div className="expense-main">
                        <h3>{expense.title}</h3>

                        <p>Paid by {resolveExpensePayerLabel(expense)}</p>

                        <div className="expense-split">
                          Split between {resolveExpenseSplitLabels(expense)}
                        </div>
                      </div>

                      <div className="expense-amount">
                        ₹{expense.amount.toLocaleString("en-IN")}
                      </div>

                      <button
                        className="delete-expense-button"
                        onClick={() => handleDeleteExpense(expense._id)}
                      >
                        Delete
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {expenseSummary?.settlements?.length > 0 && (
                <div className="settlements-section">
                  <div className="settlements-header">
                    <div>
                      <span className="section-label">FINAL SETTLEMENT</span>

                      <h3>Who needs to pay whom.</h3>

                      <p>
                        These amounts are calculated after combining all shared
                        expenses in this trip.
                      </p>
                    </div>
                  </div>

                  <div className="settlement-list">
                    {expenseSummary.settlements.map((settlement, index) => (
                      <div className="settlement-item" key={index}>
                        <div className="settlement-person">
                          <span className="settlement-label">PAYS</span>
                          <strong>{settlement.from}</strong>
                        </div>

                        <span className="settlement-arrow">→</span>

                        <div className="settlement-person">
                          <span className="settlement-label">RECEIVES</span>
                          <strong>{settlement.to}</strong>
                        </div>

                        <strong className="settlement-amount">
                          ₹
                          {settlement.amount.toLocaleString("en-IN", {
                            maximumFractionDigits: 2,
                          })}
                        </strong>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
}

export default TripDetails;
