const cors = require("cors");
const express = require("express");
const mongoose = require("mongoose");
require("dotenv").config();

const tripRoutes = require("./routes/TripRoutes");
const expenseRoutes = require("./routes/ExpenseRoutes");
const aiRoutes = require("./routes/AIRoutes");
const authRoutes = require("./routes/AuthRoutes");
const invitationRoutes = require("./routes/InvitationRoutes");

const app = express();

const allowedOrigins = process.env.CLIENT_URL
  ? process.env.CLIENT_URL.split(",").map((origin) => origin.trim())
  : "*";

app.use(
  cors({
    origin: allowedOrigins,
    credentials: allowedOrigins !== "*",
  })
);
app.use(express.json());

app.use("/api/trips", tripRoutes);
app.use("/api/expenses", expenseRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/invitations", invitationRoutes);

app.get("/", (req, res) => {
  res.send("PACKT backend is alive 🚀");
});

app.get("/api/test", (req, res) => {
  res.json({
    message: "PACKT API is working!",
    status: "success",
  });
});

const PORT = process.env.PORT || 5000;

if (require.main === module) {
  if (!process.env.MONGO_URI) {
    console.warn("Warning: MONGO_URI is not set in .env");
  } else {
    mongoose
      .connect(process.env.MONGO_URI)
      .then(() => {
        console.log("MongoDB connected successfully!");
      })
      .catch((error) => {
        console.log("MongoDB connection failed:", error.message);
      });
  }

  app.listen(PORT, () => {
    console.log(`PACKT server running on port ${PORT}`);
  });
}

module.exports = app;
