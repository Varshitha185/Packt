const mongoose = require("mongoose");

const expenseSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },

    amount: {
      type: Number,
      required: true,
      min: 0.01,
    },

    paidBy: {
      type: String,
      required: true,
    },

    paidByParticipant: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },

    splitBetween: [
      {
        name: String,
      },
    ],

    splitParticipantIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
      },
    ],

    tripId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Trip",
      required: true,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

const Expense = mongoose.model("Expense", expenseSchema);

module.exports = Expense;
