const express = require("express");
const cors = require("cors");
const chalk = require("chalk");
const http = require('http');
const https = require("https");
const fs = require("fs");

require("dotenv").config();
const pool = require("./db");
const balanceService = require("./services/balanceService")(pool);
const depositWatcher = require("./services/depositWatcher")(pool, balanceService);
const withdrawalProcessor = require("./services/withdrawalProcessor")(pool, balanceService);
const withdrawalWatcher =  require("./services/withdrawalWatcher")(pool);
const authRoutes = require("./routes/auth");
const gameswalletRoutes = require("./routes/games/wallet");
const gamesgameRoutes = require("./routes/games/game");
const assetRoutes = require("./routes/exchange/asset")
const exchangemarketRoutes = require("./routes/exchange/market");
const exchangewalletRoutes = require("./routes/exchange/wallet");
const orderRoutes = require("./routes/exchange/order");
const tradeRoutes = require("./routes/exchange/trade");
const auditRoutes = require("./routes/exchange/audit");
const listingRoutes = require("./routes/exchange/listing");
const adminRoutes = require("./routes/exchange/admin");
const candleFillerService = require("./services/candleFillerService")();
const marketStatsService = require("./services/marketStatsService")(pool);
const marketUpdater =  require("./services/marketUpdater")(pool, marketStatsService);

const app = express();
app.set("trust proxy", 1);
app.use(cors());
app.use(express.json());

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/games/wallet", gameswalletRoutes);
app.use("/api/games/game", gamesgameRoutes);
app.use("/api/exchange/asset", assetRoutes);
app.use("/api/exchange/market", exchangemarketRoutes);
app.use("/api/exchange/wallet", exchangewalletRoutes);
app.use("/api/exchange/order", orderRoutes);
app.use("/api/exchange/trade", tradeRoutes);
app.use("/api/exchange/audit", auditRoutes);
app.use("/api/exchange/listing", listingRoutes);
app.use("/api/exchange/admin", adminRoutes);

app.get("/", (req, res) => {
  res.json({ message: "Crypto Game Backend Example API Running" });
});

app.get("/api/exchange", (req, res) => {
  res.json({ message: "Crypto Exchange Backend" });
});

if (process.env.SSL_PRIVATEKEY && process.env.SSL_FULLCHAIN) {
  var sslOptions = {
    key: fs.readFileSync(process.env.SSL_PRIVATEKEY),
    cert: fs.readFileSync(process.env.SSL_FULLCHAIN)
  };
}  

const PORT_SSL = process.env.PORT_SSL || 3000;
const PORT = process.env.PORT || 3001;

http.createServer(app).listen(PORT, () => {
  console.log(chalk.green.bold(`🚀 HTTP Server running on port ${PORT}`));
});

if (process.env.SSL_PRIVATEKEY && process.env.SSL_FULLCHAIN) {
  https.createServer(sslOptions, app).listen(PORT_SSL, () => {
    console.log(chalk.green.bold(`🔒 HTTPS Server running on port ${PORT_SSL}`));
  });
}

setInterval(async () => {

  try {

    await depositWatcher.scanDeposits();

  } catch (err) {

    console.error(err);
  }

}, 150000);

setInterval(async () => {

  try {

    await withdrawalProcessor.processWithdrawals();

  } catch (err) {

    console.error(err);
  }

}, 150000);

setInterval(async () => {

  try {

    await withdrawalWatcher.scanWithdrawalConfirmations();

  } catch (err) {

    console.error(
      "[WITHDRAW WATCHER FATAL ERROR]",
      err
    );
  }

}, 300000);

setInterval(async () => {

  try {
    await candleFillerService.fillCandles(pool);

  } catch (err) {
    console.error("candle filler error:", err);
  }

}, 900 * 1000);
setInterval(() => {

  marketUpdater.updateMarketTable()
    .catch(console.error);

}, 10000);

const listingWatcher = require("./services/listingWatcher")(pool);

setInterval(() => {
  listingWatcher.scanListingPayments();
}, 600000); // ajusta el intervalo según cómo tengas los demás
