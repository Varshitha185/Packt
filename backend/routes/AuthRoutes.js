const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const User = require("../models/User");
const Trip = require("../models/Trip");
const authMiddleware = require("../middleware/authMiddleware");
const { syncMembersFromParticipants } = require("../utils/tripHelpers");

const router = express.Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post("/signup", async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "Name, email, and password are required",
      });
    }

    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({
        message: "Please enter a valid email address",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: "Password must be at least 6 characters long",
      });
    }

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.status(400).json({
        message: "Email already exists",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = new User({
      name,
      email,
      password: hashedPassword,
    });

    await user.save();

    res.status(201).json({
      message: "Account created successfully",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
});

router.post("/login", async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required",
      });
    }

    const user = await User.findOne({ email });

    if (!user) {
      return res.status(400).json({
        message: "Invalid email or password",
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(400).json({
        message: "Invalid email or password",
      });
    }

    const token = jwt.sign(
      {
        id: user._id,
        email: user.email,
        name: user.name,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "7d",
      }
    );

    res.json({
      message: "Login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        bio: user.bio || "",
      },
    });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
});

router.get("/me", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    res.json({
      id: user._id,
      name: user.name,
      email: user.email,
      bio: user.bio || "",
      createdAt: user.createdAt,
    });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
});

router.patch("/me", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const nextName =
      req.body.name !== undefined ? String(req.body.name).trim() : user.name;
    const nextBio =
      req.body.bio !== undefined ? String(req.body.bio).trim() : user.bio;

    if (!nextName) {
      return res.status(400).json({
        message: "Name cannot be empty",
      });
    }

    const nameChanged = nextName !== user.name;
    user.name = nextName;
    user.bio = nextBio;
    await user.save();

    // Keep registered participant display names in sync across trips
    if (nameChanged) {
      const userTrips = await Trip.find({
        "participants.user": user._id,
      });

      for (const trip of userTrips) {
        let updated = false;
        trip.participants.forEach((participant) => {
          if (
            participant.user &&
            String(participant.user) === String(user._id)
          ) {
            participant.name = nextName;
            updated = true;
          }
        });
        if (updated) {
          syncMembersFromParticipants(trip);
          await trip.save();
        }
      }
    }

    res.json({
      id: user._id,
      name: user.name,
      email: user.email,
      bio: user.bio || "",
      createdAt: user.createdAt,
    });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
});

module.exports = router;
