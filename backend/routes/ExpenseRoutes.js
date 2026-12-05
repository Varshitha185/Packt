const express = require("express");
const router = express.Router();

const Expense = require("../models/Expense");
const Trip = require("../models/Trip");
const User = require("../models/User");
const authMiddleware = require("../middleware/authMiddleware");
const {
  isValidObjectId,
  isTripOwner,
  hasTripAccess,
  ensureLegacyParticipants,
} = require("../utils/tripHelpers");

const round2 = (value) => Math.round((value + Number.EPSILON) * 100) / 100;

/**
 * Resolves participant identity from stable ID first, with safe legacy fallback by name.
 */
const resolveParticipantKey = (trip, participantId, fallbackName) => {
  const participants = trip.participants || [];

  if (participantId) {
    const match = participants.find(
      (p) => String(p._id) === String(participantId)
    );
    if (match) {
      return {
        key: String(match._id),
        name: match.name,
        type: match.type,
        user: match.user || null,
      };
    }
  }

  if (fallbackName) {
    const nameMatches = participants.filter(
      (p) => p.name.trim().toLowerCase() === fallbackName.trim().toLowerCase()
    );
    if (nameMatches.length === 1) {
      const match = nameMatches[0];
      return {
        key: String(match._id),
        name: match.name,
        type: match.type,
        user: match.user || null,
      };
    }

    return {
      key: `legacy:${fallbackName.trim()}`,
      name: fallbackName.trim(),
      type: "guest",
      user: null,
    };
  }

  return null;
};

const computeTripLedger = (trip, expenses) => {
  const ledger = new Map();

  // Seed ledger with all current trip participants so even $0 contributors appear cleanly
  (trip.participants || []).forEach((participant) => {
    const key = String(participant._id);
    ledger.set(key, {
      participantId: key,
      name: participant.name,
      type: participant.type,
      user: participant.user ? String(participant.user) : null,
      totalPaid: 0,
      totalShare: 0,
      netBalance: 0,
    });
  });

  const ensureEntry = (resolved) => {
    if (!ledger.has(resolved.key)) {
      ledger.set(resolved.key, {
        participantId: resolved.key,
        name: resolved.name,
        type: resolved.type,
        user: resolved.user ? String(resolved.user) : null,
        totalPaid: 0,
        totalShare: 0,
        netBalance: 0,
      });
    }
    return ledger.get(resolved.key);
  };

  let totalSpent = 0;

  expenses.forEach((expense) => {
    const amount = Number(expense.amount) || 0;
    totalSpent += amount;

    const payerResolved = resolveParticipantKey(
      trip,
      expense.paidByParticipant,
      expense.paidBy
    );
    if (payerResolved) {
      const payerEntry = ensureEntry(payerResolved);
      payerEntry.totalPaid += amount;
    }

    const splitEntries = [];
    if (
      Array.isArray(expense.splitParticipantIds) &&
      expense.splitParticipantIds.length > 0
    ) {
      expense.splitParticipantIds.forEach((pid, idx) => {
        const fallbackName = expense.splitBetween?.[idx]?.name;
        const resolved = resolveParticipantKey(trip, pid, fallbackName);
        if (resolved) splitEntries.push(resolved);
      });
    } else if (
      Array.isArray(expense.splitBetween) &&
      expense.splitBetween.length > 0
    ) {
      expense.splitBetween.forEach((person) => {
        const resolved = resolveParticipantKey(trip, null, person?.name);
        if (resolved) splitEntries.push(resolved);
      });
    }

    if (splitEntries.length > 0) {
      const share = amount / splitEntries.length;
      splitEntries.forEach((resolved) => {
        const entry = ensureEntry(resolved);
        entry.totalShare += share;
      });
    }
  });

  const participantBalances = [];
  const balances = {};
  const debtors = [];
  const creditors = [];

  for (const entry of ledger.values()) {
    entry.totalPaid = round2(entry.totalPaid);
    entry.totalShare = round2(entry.totalShare);
    entry.netBalance = round2(entry.totalPaid - entry.totalShare);

    participantBalances.push(entry);
    balances[entry.name] = entry.netBalance;

    if (entry.netBalance < -0.01) {
      debtors.push({
        participantId: entry.participantId,
        name: entry.name,
        amount: Math.abs(entry.netBalance),
      });
    } else if (entry.netBalance > 0.01) {
      creditors.push({
        participantId: entry.participantId,
        name: entry.name,
        amount: entry.netBalance,
      });
    }
  }

  // Sort largest balances first for cleaner minimal settlements
  debtors.sort((a, b) => b.amount - a.amount);
  creditors.sort((a, b) => b.amount - a.amount);

  const settlements = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const payment = round2(Math.min(debtors[i].amount, creditors[j].amount));

    if (payment >= 0.01) {
      settlements.push({
        from: debtors[i].name,
        fromParticipantId: debtors[i].participantId,
        to: creditors[j].name,
        toParticipantId: creditors[j].participantId,
        amount: payment,
      });
    }

    debtors[i].amount = round2(debtors[i].amount - payment);
    creditors[j].amount = round2(creditors[j].amount - payment);

    if (debtors[i].amount < 0.01) i++;
    if (creditors[j].amount < 0.01) j++;
  }

  return {
    totalSpent: round2(totalSpent),
    expenseCount: expenses.length,
    participantBalances,
    balances,
    settlements,
  };
};

// Create a new expense
router.post("/", authMiddleware, async (req, res) => {
  try {
    const {
      title,
      amount,
      paidBy,
      paidByParticipant,
      splitBetween,
      splitParticipantIds,
      tripId,
    } = req.body;

    if (!isValidObjectId(tripId)) {
      return res.status(400).json({ message: "Invalid trip ID" });
    }

    const trimmedTitle = String(title || "").trim();
    const numericAmount = Number(amount);

    if (!trimmedTitle) {
      return res.status(400).json({ message: "Expense title is required" });
    }

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({ message: "Please enter a valid amount" });
    }

    const trip = await Trip.findById(tripId);
    if (!trip || !hasTripAccess(trip, req.user.id)) {
      return res.status(404).json({ message: "Trip not found" });
    }

    await ensureLegacyParticipants(trip, User);

    const participants = trip.participants || [];
    let payer = null;

    if (paidByParticipant) {
      payer = participants.find(
        (p) => String(p._id) === String(paidByParticipant)
      );
    } else if (paidBy) {
      const nameMatches = participants.filter(
        (p) => p.name.trim().toLowerCase() === String(paidBy).trim().toLowerCase()
      );
      if (nameMatches.length === 1) {
        payer = nameMatches[0];
      }
    }

    if (!payer) {
      return res.status(400).json({
        message: "Please select valid trip participants.",
      });
    }

    let resolvedSplitParticipants = [];

    if (Array.isArray(splitParticipantIds) && splitParticipantIds.length > 0) {
      const uniqueIds = [...new Set(splitParticipantIds.map((id) => String(id)))];

      for (const pid of uniqueIds) {
        const match = participants.find((p) => String(p._id) === pid);
        if (!match) {
          return res.status(400).json({
            message: "Please select valid trip participants.",
          });
        }
        resolvedSplitParticipants.push(match);
      }
    } else if (Array.isArray(splitBetween) && splitBetween.length > 0) {
      const seenIds = new Set();
      for (const person of splitBetween) {
        const name = String(person?.name || "").trim().toLowerCase();
        const matches = participants.filter(
          (p) => p.name.trim().toLowerCase() === name
        );
        if (matches.length !== 1) {
          return res.status(400).json({
            message: "Please select valid trip participants.",
          });
        }
        if (!seenIds.has(String(matches[0]._id))) {
          seenIds.add(String(matches[0]._id));
          resolvedSplitParticipants.push(matches[0]);
        }
      }
    }

    if (resolvedSplitParticipants.length === 0) {
      return res.status(400).json({
        message: "Select at least one valid participant to split the expense.",
      });
    }

    const expense = new Expense({
      title: trimmedTitle,
      amount: round2(numericAmount),
      paidBy: payer.name,
      paidByParticipant: payer._id,
      splitBetween: resolvedSplitParticipants.map((p) => ({ name: p.name })),
      splitParticipantIds: resolvedSplitParticipants.map((p) => p._id),
      tripId: trip._id,
      createdBy: req.user.id,
    });

    await expense.save();

    res.status(201).json(expense);
  } catch (error) {
    res.status(400).json({
      message: error.message,
    });
  }
});

// Get smart group settlement summary for one trip
router.get("/summary/:tripId", authMiddleware, async (req, res) => {
  try {
    const { tripId } = req.params;

    if (!isValidObjectId(tripId)) {
      return res.status(400).json({ message: "Invalid trip ID" });
    }

    const trip = await Trip.findById(tripId);
    if (!trip || !hasTripAccess(trip, req.user.id)) {
      return res.status(404).json({ message: "Trip not found" });
    }

    await ensureLegacyParticipants(trip, User);

    const expenses = await Expense.find({ tripId: trip._id });
    const summary = computeTripLedger(trip, expenses);

    res.json(summary);
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
});

// Get personal expense summary for the logged-in user in one trip
router.get("/personal/:tripId", authMiddleware, async (req, res) => {
  try {
    const { tripId } = req.params;

    if (!isValidObjectId(tripId)) {
      return res.status(400).json({ message: "Invalid trip ID" });
    }

    const trip = await Trip.findById(tripId);
    if (!trip || !hasTripAccess(trip, req.user.id)) {
      return res.status(404).json({ message: "Trip not found" });
    }

    await ensureLegacyParticipants(trip, User);

    const myParticipant = (trip.participants || []).find(
      (p) => p.user && String(p.user) === String(req.user.id)
    );

    if (!myParticipant) {
      return res.json({
        participant: null,
        totalPaid: 0,
        totalShare: 0,
        netBalance: 0,
        personalExpenses: [],
      });
    }

    const myId = String(myParticipant._id);
    const expenses = await Expense.find({ tripId: trip._id }).sort({
      createdAt: -1,
    });

    let totalPaid = 0;
    let totalShare = 0;
    const personalExpenses = [];

    expenses.forEach((expense) => {
      const amount = Number(expense.amount) || 0;

      const payerResolved = resolveParticipantKey(
        trip,
        expense.paidByParticipant,
        expense.paidBy
      );
      const paidByMe = payerResolved && payerResolved.key === myId;

      let splitCount = 0;
      let inMySplit = false;

      if (
        Array.isArray(expense.splitParticipantIds) &&
        expense.splitParticipantIds.length > 0
      ) {
        splitCount = expense.splitParticipantIds.length;
        inMySplit = expense.splitParticipantIds.some(
          (pid) => String(pid) === myId
        );
      } else if (
        Array.isArray(expense.splitBetween) &&
        expense.splitBetween.length > 0
      ) {
        splitCount = expense.splitBetween.length;
        inMySplit = expense.splitBetween.some((person) => {
          const resolved = resolveParticipantKey(trip, null, person?.name);
          return resolved && resolved.key === myId;
        });
      }

      if (paidByMe || inMySplit) {
        const myPaidAmount = paidByMe ? amount : 0;
        const myShareAmount =
          inMySplit && splitCount > 0 ? round2(amount / splitCount) : 0;
        const myNetImpact = round2(myPaidAmount - myShareAmount);

        totalPaid += myPaidAmount;
        totalShare += myShareAmount;

        personalExpenses.push({
          _id: expense._id,
          title: expense.title,
          amount: round2(amount),
          paidBy: expense.paidBy,
          paidByMe,
          inMySplit,
          myPaidAmount: round2(myPaidAmount),
          myShareAmount,
          myNetImpact,
          createdAt: expense.createdAt,
        });
      }
    });

    totalPaid = round2(totalPaid);
    totalShare = round2(totalShare);

    res.json({
      participant: {
        _id: myParticipant._id,
        name: myParticipant.name,
        type: myParticipant.type,
      },
      totalPaid,
      totalShare,
      netBalance: round2(totalPaid - totalShare),
      personalExpenses,
    });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
});

// Get all expenses for one trip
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

    const expenses = await Expense.find({ tripId: trip._id }).sort({
      createdAt: -1,
    });

    res.json(expenses);
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
});

// Delete an expense (trip owner or expense creator)
router.delete("/:expenseId", authMiddleware, async (req, res) => {
  try {
    const { expenseId } = req.params;

    if (!isValidObjectId(expenseId)) {
      return res.status(400).json({ message: "Invalid expense ID" });
    }

    const expense = await Expense.findById(expenseId);

    if (!expense) {
      return res.status(404).json({
        message: "Expense not found",
      });
    }

    const trip = await Trip.findById(expense.tripId);
    if (!trip || !hasTripAccess(trip, req.user.id)) {
      return res.status(404).json({
        message: "Trip not found",
      });
    }

    const canDelete =
      isTripOwner(trip, req.user.id) ||
      !expense.createdBy ||
      String(expense.createdBy) === String(req.user.id);

    if (!canDelete) {
      return res.status(403).json({
        message:
          "Only the trip owner or the person who added this expense can delete it",
      });
    }

    await Expense.findByIdAndDelete(expense._id);

    res.json({
      message: "Expense deleted successfully",
    });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
});

router.computeTripLedger = computeTripLedger;

module.exports = router;
