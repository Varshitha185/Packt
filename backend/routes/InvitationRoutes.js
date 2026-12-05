const express = require("express");
const router = express.Router();

const Trip = require("../models/Trip");
const User = require("../models/User");
const Invitation = require("../models/Invitation");
const authMiddleware = require("../middleware/authMiddleware");
const {
  isValidObjectId,
  isTripOwner,
  hasTripAccess,
  syncMembersFromParticipants,
  ensureLegacyParticipants,
} = require("../utils/tripHelpers");

// Get pending invitations for the logged-in user
router.get("/my/inbox", authMiddleware, async (req, res) => {
  try {
    const invitations = await Invitation.find({
      invitedUser: req.user.id,
      status: "pending",
    })
      .populate("trip", "name destination startDate endDate")
      .populate("invitedBy", "name email")
      .sort({ createdAt: -1 });

    res.status(200).json(invitations);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// List invitations sent for a specific trip
router.get("/trip/:tripId", authMiddleware, async (req, res) => {
  try {
    const { tripId } = req.params;

    if (!isValidObjectId(tripId)) {
      return res.status(400).json({ message: "Invalid trip ID" });
    }

    const trip = await Trip.findById(tripId);
    if (!trip || !hasTripAccess(trip, req.user.id)) {
      return res.status(404).json({ message: "Trip not found" });
    }

    const invitations = await Invitation.find({ trip: trip._id })
      .populate("invitedUser", "name email")
      .populate("invitedBy", "name email")
      .sort({ createdAt: -1 });

    res.status(200).json(invitations);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Send an invitation to a registered PACKT user by email (trip owner only)
router.post("/:tripId", authMiddleware, async (req, res) => {
  try {
    const { tripId } = req.params;
    const email = String(req.body.email || "").trim().toLowerCase();

    if (!isValidObjectId(tripId)) {
      return res.status(400).json({ message: "Invalid trip ID" });
    }

    if (!email) {
      return res.status(400).json({ message: "Please provide an email address" });
    }

    const trip = await Trip.findOne({
      _id: tripId,
      owner: req.user.id,
    });

    if (!trip) {
      return res.status(404).json({
        message: "Trip not found or you do not have permission to invite users",
      });
    }

    const targetUser = await User.findOne({ email }).select("name email");

    if (!targetUser) {
      return res.status(404).json({
        message: "No registered PACKT user found with that email",
      });
    }

    if (String(targetUser._id) === String(req.user.id)) {
      return res.status(400).json({
        message: "You cannot invite yourself to your own trip",
      });
    }

    if (
      (trip.collaborators || []).some(
        (collabId) => String(collabId) === String(targetUser._id)
      )
    ) {
      return res.status(400).json({
        message: "This user is already a collaborator on the trip",
      });
    }

    const existingPending = await Invitation.findOne({
      trip: trip._id,
      invitedUser: targetUser._id,
      status: "pending",
    });

    if (existingPending) {
      return res.status(400).json({
        message: "A pending invitation already exists for this user",
      });
    }

    const invitation = new Invitation({
      trip: trip._id,
      invitedBy: req.user.id,
      invitedUser: targetUser._id,
      status: "pending",
    });

    await invitation.save();

    const populated = await Invitation.findById(invitation._id)
      .populate("trip", "name destination startDate endDate")
      .populate("invitedBy", "name email")
      .populate("invitedUser", "name email");

    res.status(201).json({
      message: `Invitation sent to ${targetUser.name}`,
      invitation: populated,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Accept or decline an invitation
router.patch("/:invitationId/respond", authMiddleware, async (req, res) => {
  try {
    const { invitationId } = req.params;
    const action = String(req.body.action || "").trim().toLowerCase();

    if (!isValidObjectId(invitationId)) {
      return res.status(400).json({ message: "Invalid invitation ID" });
    }

    if (action !== "accept" && action !== "decline") {
      return res.status(400).json({
        message: "Action must be either 'accept' or 'decline'",
      });
    }

    const invitation = await Invitation.findOne({
      _id: invitationId,
      invitedUser: req.user.id,
      status: "pending",
    });

    if (!invitation) {
      return res.status(404).json({
        message: "Pending invitation not found",
      });
    }

    if (action === "accept") {
      const trip = await Trip.findById(invitation.trip);

      if (!trip) {
        return res.status(404).json({ message: "Associated trip no longer exists" });
      }

      await ensureLegacyParticipants(trip, User);

      const alreadyCollaborator = (trip.collaborators || []).some(
        (collabId) => String(collabId) === String(req.user.id)
      );

      if (!alreadyCollaborator && !isTripOwner(trip, req.user.id)) {
        trip.collaborators.push(req.user.id);
      }

      const alreadyParticipant = (trip.participants || []).some(
        (participant) =>
          participant.user && String(participant.user) === String(req.user.id)
      );

      if (!alreadyParticipant) {
        const acceptingUser = await User.findById(req.user.id).select("name");
        if (acceptingUser) {
          trip.participants.push({
            name: acceptingUser.name,
            user: acceptingUser._id,
            type: "registered",
          });
          syncMembersFromParticipants(trip);
        }
      }

      await trip.save();
      invitation.status = "accepted";
      await invitation.save();

      return res.status(200).json({
        message: "Invitation accepted! You now have access to this trip.",
        invitation,
      });
    }

    invitation.status = "declined";
    await invitation.save();

    res.status(200).json({
      message: "Invitation declined",
      invitation,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
