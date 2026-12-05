const express = require("express");
const router = express.Router();

const Trip = require("../models/Trip");
const User = require("../models/User");
const Expense = require("../models/Expense");
const Invitation = require("../models/Invitation");
const authMiddleware = require("../middleware/authMiddleware");
const { generateTripPlan } = require("../services/GeminiService");
const {
  isValidObjectId,
  isTripOwner,
  hasTripAccess,
  syncMembersFromParticipants,
  ensureLegacyParticipants,
} = require("../utils/tripHelpers");

// Create a new trip
router.post("/", authMiddleware, async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const destination = String(req.body.destination || "").trim();
    const { startDate, endDate, budget, vibe, includeOwner = true } = req.body;

    if (!name || !destination || !startDate || !endDate) {
      return res.status(400).json({
        message: "Trip name, destination, start date, and end date are required",
      });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return res.status(400).json({
        message: "Please provide valid travel dates",
      });
    }

    if (end < start) {
      return res.status(400).json({
        message: "End date cannot be earlier than start date",
      });
    }

    const ownerUser = await User.findById(req.user.id).select("name email");

    if (!ownerUser) {
      return res.status(404).json({
        message: "Authenticated user not found",
      });
    }

    const participants = [];
    const seenInitialNames = new Set();

    if (includeOwner !== false) {
      participants.push({
        name: ownerUser.name,
        user: ownerUser._id,
        type: "registered",
      });
      seenInitialNames.add(ownerUser.name.trim().toLowerCase());
    }

    // Accept explicit guest entries from `guests` or legacy `members`
    const rawGuests = Array.isArray(req.body.guests)
      ? req.body.guests
      : Array.isArray(req.body.members)
        ? req.body.members
        : [];

    for (const entry of rawGuests) {
      const guestName = String(
        typeof entry === "string" ? entry : entry?.name || ""
      ).trim();

      if (!guestName) continue;

      const normalized = guestName.toLowerCase();
      if (seenInitialNames.has(normalized)) {
        continue;
      }

      seenInitialNames.add(normalized);
      participants.push({
        name: guestName,
        user: null,
        type: "guest",
      });
    }

    const trip = new Trip({
      owner: ownerUser._id,
      collaborators: [],
      name,
      destination,
      startDate: start,
      endDate: end,
      participants,
      members: participants.map((participant) => ({ name: participant.name })),
      budget: budget !== undefined ? String(budget).trim() : "",
      vibe: vibe !== undefined ? String(vibe).trim() : "",
      aiItinerary: "",
    });

    await trip.save();

    const populatedTrip = await Trip.findById(trip._id)
      .populate("owner", "name email")
      .populate("collaborators", "name email");

    res.status(201).json(populatedTrip);
  } catch (error) {
    res.status(400).json({
      message: error.message,
    });
  }
});

// Get all trips owned by or shared with the logged-in user
router.get("/", authMiddleware, async (req, res) => {
  try {
    const trips = await Trip.find({
      $or: [{ owner: req.user.id }, { collaborators: req.user.id }],
    })
      .populate("owner", "name email")
      .populate("collaborators", "name email")
      .sort({ startDate: 1, createdAt: -1 });

    for (const trip of trips) {
      await ensureLegacyParticipants(trip, User);
    }

    res.status(200).json(trips);
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
});

// Get one trip by ID (owner or accepted collaborator)
router.get("/:id", authMiddleware, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid trip ID",
      });
    }

    const trip = await Trip.findById(req.params.id)
      .populate("owner", "name email")
      .populate("collaborators", "name email");

    if (!trip || !hasTripAccess(trip, req.user.id)) {
      return res.status(404).json({
        message: "Trip not found",
      });
    }

    await ensureLegacyParticipants(trip, User);

    res.status(200).json(trip);
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
});

// Update trip details (owner only)
router.patch("/:id", authMiddleware, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid trip ID" });
    }

    const trip = await Trip.findById(req.params.id);

    if (!trip || !hasTripAccess(trip, req.user.id)) {
      return res.status(404).json({ message: "Trip not found" });
    }

    if (!isTripOwner(trip, req.user.id)) {
      return res.status(403).json({
        message: "Only the trip owner can edit trip details",
      });
    }

    if (req.body.name !== undefined) {
      const nextName = String(req.body.name).trim();
      if (!nextName) {
        return res.status(400).json({ message: "Trip name cannot be empty" });
      }
      trip.name = nextName;
    }

    if (req.body.destination !== undefined) {
      const nextDest = String(req.body.destination).trim();
      if (!nextDest) {
        return res.status(400).json({ message: "Destination cannot be empty" });
      }
      trip.destination = nextDest;
    }

    if (req.body.startDate !== undefined) {
      trip.startDate = new Date(req.body.startDate);
    }

    if (req.body.endDate !== undefined) {
      trip.endDate = new Date(req.body.endDate);
    }

    if (trip.endDate < trip.startDate) {
      return res.status(400).json({
        message: "End date cannot be earlier than start date",
      });
    }

    if (req.body.budget !== undefined) {
      trip.budget = String(req.body.budget).trim();
    }

    if (req.body.vibe !== undefined) {
      trip.vibe = String(req.body.vibe).trim();
    }

    await trip.save();

    const populated = await Trip.findById(trip._id)
      .populate("owner", "name email")
      .populate("collaborators", "name email");

    res.status(200).json(populated);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Delete a trip and its associated expenses and invitations (owner only)
router.delete("/:id", authMiddleware, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid trip ID" });
    }

    const trip = await Trip.findById(req.params.id);

    if (!trip || !hasTripAccess(trip, req.user.id)) {
      return res.status(404).json({ message: "Trip not found" });
    }

    if (!isTripOwner(trip, req.user.id)) {
      return res.status(403).json({
        message: "Only the trip owner can delete this trip",
      });
    }

    await Promise.all([
      Expense.deleteMany({ tripId: trip._id }),
      Invitation.deleteMany({ trip: trip._id }),
      Trip.findByIdAndDelete(trip._id),
    ]);

    res.status(200).json({ message: "Trip deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Explicitly add a guest participant to a trip (owner only)
router.post("/:id/participants", authMiddleware, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid trip ID" });
    }

    const guestName = String(req.body.name || "").trim();
    if (!guestName) {
      return res.status(400).json({ message: "Participant name is required" });
    }

    const trip = await Trip.findById(req.params.id);
    if (!trip || !hasTripAccess(trip, req.user.id)) {
      return res.status(404).json({ message: "Trip not found" });
    }

    if (!isTripOwner(trip, req.user.id)) {
      return res.status(403).json({
        message: "Only the trip owner can add travelers",
      });
    }

    await ensureLegacyParticipants(trip, User);

    trip.participants.push({
      name: guestName,
      user: null,
      type: "guest",
    });

    syncMembersFromParticipants(trip);
    await trip.save();

    const populated = await Trip.findById(trip._id)
      .populate("owner", "name email")
      .populate("collaborators", "name email");

    res.status(201).json(populated);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Remove a participant from a trip (owner only; blocked if linked expenses exist)
router.delete(
  "/:id/participants/:participantId",
  authMiddleware,
  async (req, res) => {
    try {
      const { id, participantId } = req.params;

      if (!isValidObjectId(id) || !isValidObjectId(participantId)) {
        return res.status(400).json({ message: "Invalid ID" });
      }

      const trip = await Trip.findById(id);
      if (!trip || !hasTripAccess(trip, req.user.id)) {
        return res.status(404).json({ message: "Trip not found" });
      }

      if (!isTripOwner(trip, req.user.id)) {
        return res.status(403).json({
          message: "Only the trip owner can remove travelers",
        });
      }

      const target = trip.participants.id(participantId);
      if (!target) {
        return res.status(404).json({ message: "Participant not found" });
      }

      if (target.user && String(target.user) === String(trip.owner)) {
        return res.status(400).json({
          message: "The trip owner cannot be removed from participants",
        });
      }

      const linkedExpense = await Expense.findOne({
        tripId: trip._id,
        $or: [
          { paidByParticipant: target._id },
          { splitParticipantIds: target._id },
        ],
      });

      if (linkedExpense) {
        return res.status(400).json({
          message:
            "Cannot remove this traveler because they are linked to existing expenses. Delete those expenses first.",
        });
      }

      trip.participants.pull(target._id);
      syncMembersFromParticipants(trip);
      await trip.save();

      const populated = await Trip.findById(trip._id)
        .populate("owner", "name email")
        .populate("collaborators", "name email");

      res.status(200).json(populated);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

// Generate itinerary for a specific trip (owner or collaborator)
router.post("/:id/generate-itinerary", authMiddleware, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid trip ID",
      });
    }

    const trip = await Trip.findById(req.params.id);

    if (!trip || !hasTripAccess(trip, req.user.id)) {
      return res.status(404).json({
        message: "Trip not found",
      });
    }

    const days =
      Math.ceil(
        (new Date(trip.endDate) - new Date(trip.startDate)) /
          (1000 * 60 * 60 * 24)
      ) + 1;

    const people =
      (trip.participants && trip.participants.length) ||
      (trip.members && trip.members.length) ||
      1;

    const itinerary = await generateTripPlan({
      destination: trip.destination,
      days,
      people,
      budget: trip.budget,
      interests: trip.vibe,
    });

    trip.aiItinerary = itinerary;
    await trip.save();

    res.status(200).json({
      message: "Itinerary generated successfully",
      itinerary: trip.aiItinerary,
    });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
});

// Save manual edits to a trip's itinerary (owner or collaborator)
router.patch("/:id/itinerary", authMiddleware, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid trip ID" });
    }

    const trip = await Trip.findById(req.params.id);

    if (!trip || !hasTripAccess(trip, req.user.id)) {
      return res.status(404).json({ message: "Trip not found" });
    }

    trip.aiItinerary = String(req.body.itinerary || "");
    await trip.save();

    res.status(200).json({
      message: "Itinerary updated successfully",
      itinerary: trip.aiItinerary,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
