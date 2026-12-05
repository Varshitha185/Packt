const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const { generateTripPlan } = require("../services/GeminiService");

router.post("/plan-trip", authMiddleware, async (req, res) => {
  try {
    const { destination, days, people, budget, vibe, interests } = req.body;

    if (!destination || !days) {
      return res.status(400).json({
        success: false,
        message: "Destination and number of days are required",
      });
    }

    const itinerary = await generateTripPlan({
      destination,
      days: Number(days),
      people: Number(people) || 1,
      budget: budget || "Flexible",
      interests: interests || vibe || "",
    });

    res.json({
      success: true,
      itinerary,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

module.exports = router;
