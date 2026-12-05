const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const request = async (path, options = {}) => {
  const token = localStorage.getItem("token");

  const headers = {
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...(options.auth !== false && token
      ? { Authorization: `Bearer ${token}` }
      : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.message || "Request failed");
  }

  return data;
};

export const testBackend = async () => {
  const data = await request("/test", { auth: false });
  return data.message;
};

/* ---------- AUTH & PROFILE ---------- */

export const signupUser = (userData) =>
  request("/auth/signup", {
    method: "POST",
    body: JSON.stringify(userData),
    auth: false,
  });

export const loginUser = (userData) =>
  request("/auth/login", {
    method: "POST",
    body: JSON.stringify(userData),
    auth: false,
  });

export const getProfile = () => request("/auth/me");

export const updateProfile = (profileData) =>
  request("/auth/me", {
    method: "PATCH",
    body: JSON.stringify(profileData),
  });

/* ---------- TRIPS ---------- */

export const createTrip = (tripData) =>
  request("/trips", {
    method: "POST",
    body: JSON.stringify(tripData),
  });

export const getTrips = () => request("/trips");

export const getTripById = (tripId) => request(`/trips/${tripId}`);

export const updateTrip = (tripId, tripData) =>
  request(`/trips/${tripId}`, {
    method: "PATCH",
    body: JSON.stringify(tripData),
  });

export const deleteTrip = (tripId) =>
  request(`/trips/${tripId}`, {
    method: "DELETE",
  });

export const addTripParticipant = (tripId, name) =>
  request(`/trips/${tripId}/participants`, {
    method: "POST",
    body: JSON.stringify({ name }),
  });

export const removeTripParticipant = (tripId, participantId) =>
  request(`/trips/${tripId}/participants/${participantId}`, {
    method: "DELETE",
  });

/* ---------- SCOUT AI ---------- */

export const planTripWithAI = (tripDetails) =>
  request("/ai/plan-trip", {
    method: "POST",
    body: JSON.stringify(tripDetails),
  });

export const generateTripItinerary = (tripId) =>
  request(`/trips/${tripId}/generate-itinerary`, {
    method: "POST",
  });

export const updateTripItinerary = (tripId, itinerary) =>
  request(`/trips/${tripId}/itinerary`, {
    method: "PATCH",
    body: JSON.stringify({ itinerary }),
  });

/* ---------- EXPENSES ---------- */

export const createExpense = (expenseData) =>
  request("/expenses", {
    method: "POST",
    body: JSON.stringify(expenseData),
  });

export const getTripExpenses = (tripId) =>
  request(`/expenses/trip/${tripId}`);

export const getExpenseSummary = (tripId) =>
  request(`/expenses/summary/${tripId}`);

export const getPersonalExpenseSummary = (tripId) =>
  request(`/expenses/personal/${tripId}`);

export const deleteExpense = (expenseId) =>
  request(`/expenses/${expenseId}`, {
    method: "DELETE",
  });

/* ---------- INVITATIONS ---------- */

export const sendTripInvitation = (tripId, email) =>
  request(`/invitations/${tripId}`, {
    method: "POST",
    body: JSON.stringify({ email }),
  });

export const getMyInvitations = () => request("/invitations/my/inbox");

export const getTripInvitations = (tripId) =>
  request(`/invitations/trip/${tripId}`);

export const respondToInvitation = (invitationId, action) =>
  request(`/invitations/${invitationId}/respond`, {
    method: "PATCH",
    body: JSON.stringify({ action }),
  });
