const mongoose = require("mongoose");

const isValidObjectId = (value) => mongoose.Types.ObjectId.isValid(value);

const isTripOwner = (trip, userId) => {
  if (!trip || !userId) return false;
  const ownerId = trip.owner?._id || trip.owner;
  return String(ownerId) === String(userId);
};

const hasTripAccess = (trip, userId) => {
  if (!trip || !userId) return false;
  if (isTripOwner(trip, userId)) return true;

  return (trip.collaborators || []).some((collab) => {
    const collabId = collab?._id || collab;
    return String(collabId) === String(userId);
  });
};

/**
 * Keeps legacy `members` array synced with structured `participants` array
 * without creating duplicate guest records.
 */
const syncMembersFromParticipants = (trip) => {
  trip.members = (trip.participants || []).map((participant) => ({
    name: participant.name,
  }));
};

/**
 * One-time safe migration for legacy trip documents that only have `members`
 * and have no `participants` yet.
 */
const ensureLegacyParticipants = async (trip, UserModel) => {
  if (
    Array.isArray(trip.participants) &&
    trip.participants.length > 0
  ) {
    return trip;
  }

  const nextParticipants = [];

  if (trip.owner && UserModel) {
    const ownerUser = await UserModel.findById(trip.owner).select("name");
    if (ownerUser) {
      nextParticipants.push({
        name: ownerUser.name,
        user: ownerUser._id,
        type: "registered",
      });
    }
  }

  const ownerNameLower = nextParticipants[0]?.name?.trim().toLowerCase() || "";

  (trip.members || []).forEach((member) => {
    const trimmed = (member?.name || "").trim();
    if (!trimmed) return;
    if (ownerNameLower && trimmed.toLowerCase() === ownerNameLower) return;

    nextParticipants.push({
      name: trimmed,
      user: null,
      type: "guest",
    });
  });

  if (nextParticipants.length > 0) {
    trip.participants = nextParticipants;
    syncMembersFromParticipants(trip);
    await trip.save();
  }

  return trip;
};

module.exports = {
  isValidObjectId,
  isTripOwner,
  hasTripAccess,
  syncMembersFromParticipants,
  ensureLegacyParticipants,
};
