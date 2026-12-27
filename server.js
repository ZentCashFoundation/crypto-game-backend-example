const express = require("express");
const cors = require("cors");
const chalk = require("chalk");
const http = require("http");
const https = require("https");
const fs = require("fs");

require("dotenv").config();
const pool = require("./db");

// ---- Flags ----
const args = process.argv.slice(2);
const ENABLE_ALL = args.includes("--all");
const ENABLE_GAME_API = ENABLE_ALL || args.includes("--game");
const ENABLE_EXCHANGE = ENABLE_ALL || args.includes("--exchange");

if (!ENABLE_GAME_API && !ENABLE_EXCHANGE) {
  console.error("Use at least one of: --all, --game, --exchange");
  process.exit(1);
}

const app = express();
app.set("trust proxy", 1);
app.use(cors());
app.use(express.json());

// ---- Common ----
app.use("/api/auth", require("./routes/auth"));

app.get("/", (req, res) => {
  res.json({ message: "Crypto Backend Running" });
});

// ---- Game ----
if (ENABLE_GAME_API) {
  app.use("/api/games/wallet", require("./routes/games/wallet"));
  app.use("/api/games/game", require("./routes/games/game"));
  console.log(chalk.cyan("Game API enabled"));
}

// ---- Exchange ----
if (ENABLE_EXCHANGE) {
  app.use("/api/exchange/asset", require("./routes/exchange/asset"));
  app.use("/api/exchange/market", require("./routes/exchange/market"));
  app.use("/api/exchange/wallet", require("./routes/exchange/wallet"));
  app.use("/api/exchange/order", require("./routes/exchange/order"));
  app.use("/api/exchange/trade", require("./routes/exchange/trade"));
  app.use("/api/exchange/audit", require("./routes/exchange/audit"));
  app.use("/api/exchange/listing", require("./routes/exchange/listing"));
  app.use("/api/exchange/admin", require("./routes/exchange/admin"));

  app.get("/api/exchange", (req, res) => {
    res.json({ message: "Crypto Exchange Backend" });
  });

 // Services and periodic tasks of the exchange
  const balanceService = require("./services/balanceService")(pool);
  const depositWatcher = require("./services/depositWatcher")(pool, balanceService);
  const withdrawalProcessor = require("./services/withdrawalProcessor")(pool, balanceService);
  const withdrawalWatcher = require("./services/withdrawalWatcher")(pool);
  const candleFillerService = require("./services/candleFillerService")();
  const marketStatsService = require("./services/marketStatsService")(pool);
  const marketUpdater = require("./services/marketUpdater")(pool, marketStatsService);
  const listingWatcher = require("./services/listingWatcher")(pool);
  const { deleteUnverifiedUsers } = require("./services/emailService");

  const every = (ms, label, fn) =>
    setInterval(async () => {
      try {
        await fn();
      } catch (err) {
        console.error(`[${label}]`, err);
      }
    }, ms);

  every(150000, "DEPOSIT WATCHER", () => depositWatcher.scanDeposits());
  every(150000, "WITHDRAWAL PROCESSOR", () => withdrawalProcessor.processWithdrawals());
  every(300000, "WITHDRAWAL WATCHER", () => withdrawalWatcher.scanWithdrawalConfirmations());
  every(900000, "CANDLE FILLER", () => candleFillerService.fillCandles(pool));
  every(10000, "MARKET UPDATER", () => marketUpdater.updateMarketTable());
  every(600000, "LISTING WATCHER", () => listingWatcher.scanListingPayments());
  every(3600000, "UNVERIFIED USERS CLEANUP", () => deleteUnverifiedUsers(pool));

  console.log(chalk.cyan("Exchange enabled"));
}

// ---- Server ----
const PORT_SSL = process.env.PORT_SSL || 3000;
const PORT = process.env.PORT || 3001;

http.createServer(app).listen(PORT, () => {
  console.log(chalk.green.bold(`🚀 HTTP Server running on port ${PORT}`));
});

if (process.env.SSL_PRIVATEKEY && process.env.SSL_FULLCHAIN) {
  const sslOptions = {
    key: fs.readFileSync(process.env.SSL_PRIVATEKEY),
    cert: fs.readFileSync(process.env.SSL_FULLCHAIN),
  };
  https.createServer(sslOptions, app).listen(PORT_SSL, () => {
    console.log(chalk.green.bold(`🔒 HTTPS Server running on port ${PORT_SSL}`));
  });
}