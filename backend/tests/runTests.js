const assert = require("assert");
const { EventEmitter } = require("events");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

process.env.JWT_SECRET = process.env.JWT_SECRET || "test_jwt_secret_key";

const app = require("../server");
const authMiddleware = require("../middleware/authMiddleware");
const expenseRoutes = require("../routes/ExpenseRoutes");
const {
  isTripOwner,
  hasTripAccess,
  syncMembersFromParticipants,
} = require("../utils/tripHelpers");

function runMiddleware(req) {
  return new Promise((resolve) => {
    const res = {
      statusCode: 200,
      body: null,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(payload) {
        this.body = payload;
        resolve({ nextCalled: false, statusCode: this.statusCode, body: payload });
      },
    };
    authMiddleware(req, res, () => resolve({ nextCalled: true, req }));
  });
}

function invokeApp(method, url, headers = {}) {
  return new Promise((resolve) => {
    const req = new EventEmitter();
    req.method = method;
    req.url = url;
    req.originalUrl = url;
    req.headers = headers;
    req.connection = {};

    const res = new EventEmitter();
    res.statusCode = 200;
    res.headers = {};
    res._chunks = [];
    res.setHeader = (k, v) => {
      res.headers[k.toLowerCase()] = v;
    };
    res.getHeader = (k) => res.headers[k.toLowerCase()];
    res.removeHeader = (k) => {
      delete res.headers[k.toLowerCase()];
    };
    res.writeHead = (code) => {
      res.statusCode = code;
    };
    res.write = (chunk) => {
      res._chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
    };
    res.end = (chunk) => {
      if (chunk) res.write(chunk);
      const raw = Buffer.concat(res._chunks).toString("utf8");
      let parsed = raw;
      try {
        parsed = JSON.parse(raw);
      } catch {
        // non-JSON response
      }
      resolve({ status: res.statusCode, body: parsed });
    };

    app.handle(req, res);
  });
}

async function run() {
  console.log("Running PACKT backend verification tests...");

  // 1. Trip access helpers
  const ownerId = new mongoose.Types.ObjectId();
  const collabId = new mongoose.Types.ObjectId();
  const strangerId = new mongoose.Types.ObjectId();

  const pMeowRegId = new mongoose.Types.ObjectId();
  const pMeowGuestId = new mongoose.Types.ObjectId();
  const pAshrithaId = new mongoose.Types.ObjectId();

  const mockTrip = {
    owner: ownerId,
    collaborators: [collabId],
    participants: [
      { _id: pMeowRegId, name: "Meow", user: ownerId, type: "registered" },
      { _id: pMeowGuestId, name: "Meow", user: null, type: "guest" },
      { _id: pAshrithaId, name: "Ashritha", user: null, type: "guest" },
    ],
    members: [],
  };

  assert.strictEqual(isTripOwner(mockTrip, ownerId), true);
  assert.strictEqual(isTripOwner(mockTrip, collabId), false);
  assert.strictEqual(hasTripAccess(mockTrip, ownerId), true);
  assert.strictEqual(hasTripAccess(mockTrip, collabId), true);
  assert.strictEqual(hasTripAccess(mockTrip, strangerId), false);

  syncMembersFromParticipants(mockTrip);
  assert.strictEqual(mockTrip.members.length, 3);
  assert.deepStrictEqual(
    mockTrip.members.map((m) => m.name),
    ["Meow", "Meow", "Ashritha"]
  );

  // 2. Auth middleware
  const missingRes = await runMiddleware({ headers: {} });
  assert.strictEqual(missingRes.nextCalled, false);
  assert.strictEqual(missingRes.statusCode, 401);

  const badRes = await runMiddleware({
    headers: { authorization: "Bearer invalid.token" },
  });
  assert.strictEqual(badRes.nextCalled, false);
  assert.strictEqual(badRes.statusCode, 401);

  const validToken = jwt.sign(
    { id: String(ownerId), email: "meow@example.com", name: "Meow" },
    process.env.JWT_SECRET
  );
  const okRes = await runMiddleware({
    headers: { authorization: `Bearer ${validToken}` },
  });
  assert.strictEqual(okRes.nextCalled, true);
  assert.strictEqual(okRes.req.user.id, String(ownerId));

  // 3. Expense ledger & settlement math (including duplicate participant names)
  const expenses = [
    {
      title: "Hotel",
      amount: 1500,
      paidBy: "Meow",
      paidByParticipant: pMeowRegId,
      splitBetween: [{ name: "Meow" }, { name: "Meow" }, { name: "Ashritha" }],
      splitParticipantIds: [pMeowRegId, pMeowGuestId, pAshrithaId],
    },
    {
      title: "Snacks",
      amount: 300,
      paidBy: "Meow",
      paidByParticipant: pMeowGuestId,
      splitBetween: [{ name: "Meow" }, { name: "Ashritha" }],
      splitParticipantIds: [pMeowGuestId, pAshrithaId],
    },
  ];

  const summary = expenseRoutes.computeTripLedger(mockTrip, expenses);
  assert.strictEqual(summary.totalSpent, 1800);
  assert.strictEqual(summary.expenseCount, 2);

  const regMeowBal = summary.participantBalances.find(
    (b) => b.participantId === String(pMeowRegId)
  );
  const guestMeowBal = summary.participantBalances.find(
    (b) => b.participantId === String(pMeowGuestId)
  );
  const ashrithaBal = summary.participantBalances.find(
    (b) => b.participantId === String(pAshrithaId)
  );

  // Registered Meow paid 1500, share 500 -> +1000
  assert.strictEqual(regMeowBal.totalPaid, 1500);
  assert.strictEqual(regMeowBal.totalShare, 500);
  assert.strictEqual(regMeowBal.netBalance, 1000);

  // Guest Meow paid 300, share 500 + 150 = 650 -> -350
  assert.strictEqual(guestMeowBal.totalPaid, 300);
  assert.strictEqual(guestMeowBal.totalShare, 650);
  assert.strictEqual(guestMeowBal.netBalance, -350);

  // Ashritha paid 0, share 500 + 150 = 650 -> -650
  assert.strictEqual(ashrithaBal.totalPaid, 0);
  assert.strictEqual(ashrithaBal.totalShare, 650);
  assert.strictEqual(ashrithaBal.netBalance, -650);

  // Total net balance must equal 0
  const sumBalances = summary.participantBalances.reduce(
    (acc, b) => acc + b.netBalance,
    0
  );
  assert.strictEqual(Math.round(sumBalances * 100) / 100, 0);
  assert.strictEqual(summary.settlements.length, 2);

  // 4. Route mounting & auth guard checks (in-process)
  const rootRes = await invokeApp("GET", "/");
  assert.strictEqual(rootRes.status, 200);

  const testRes = await invokeApp("GET", "/api/test");
  assert.strictEqual(testRes.status, 200);
  assert.strictEqual(testRes.body.status, "success");

  const unauthTrips = await invokeApp("GET", "/api/trips");
  assert.strictEqual(unauthTrips.status, 401);

  const unauthInvites = await invokeApp("GET", "/api/invitations/my/inbox");
  assert.strictEqual(unauthInvites.status, 401);

  const unauthExpenses = await invokeApp(
    "GET",
    `/api/expenses/trip/${new mongoose.Types.ObjectId()}`
  );
  assert.strictEqual(unauthExpenses.status, 401);

  const unauthPersonal = await invokeApp(
    "GET",
    `/api/expenses/personal/${new mongoose.Types.ObjectId()}`
  );
  assert.strictEqual(unauthPersonal.status, 401);

  console.log("All PACKT backend tests passed!");
}

run().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
