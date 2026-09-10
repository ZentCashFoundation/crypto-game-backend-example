const express = require("express");
const router = express.Router();
const auth = require("../../middleware/auth");
const pool = require("../../db");
const axios = require("axios");
const crypto = require("crypto");

router.post("/asset/add", auth, async (req, res) => {
    const {
        ticker,
        name,
        type,
        network_default,
        rpc_url,
        decimals,
        facial_decimals,
        contract_address,
        requires_memo,
        confirmations_required,
        explorer_tx_url,
        explorer_address_url,
        deposit_enabled,
        withdraw_enabled,
        trade_enabled,
        maintenance_mode,
        min_deposit,
        min_withdraw,
        withdraw_fee,
        network_fee,
        usd_value,
        icon_url,
        website,
        coinmarketcap,
        coingecko
    } = req.body;

    const userId = req.user.id;

    const [userCheck] = await pool.query(
        "SELECT role FROM users WHERE id = ?",
        [userId]
    );
        
    const user = userCheck[0];
        
    if (!user || user.role !== "admin") {
        return res.status(403).json({ error: "Forbidden" });
    }

    if (ticker.length === 0) { 
        return res.status(403).json({ error: "Mandatory" });
    }

    try {
        const [rows] = await pool.query(
            `INSERT INTO exchange_assets (
                ticker,
                name,
                type,
                network_default,
                rpc_url,
                decimals,
                facial_decimals,
                contract_address,
                requires_memo,
                confirmations_required,
                explorer_tx_url,
                explorer_address_url,
                deposit_enabled,
                withdraw_enabled,
                trade_enabled,
                maintenance_mode,
                min_deposit,
                min_withdraw,
                withdraw_fee,
                network_fee,
                usd_value,
                icon_url,
                website,
                coinmarketcap,
                coingecko
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                ticker,
                name,
                type,
                network_default,
                rpc_url,
                decimals,
                facial_decimals,
                contract_address,
                requires_memo,
                confirmations_required,
                explorer_tx_url,
                explorer_address_url,
                deposit_enabled,
                withdraw_enabled,
                trade_enabled,
                maintenance_mode,
                min_deposit,
                min_withdraw,
                withdraw_fee,
                network_fee,
                usd_value,
                icon_url,
                website,
                coinmarketcap,
                coingecko
            ]
        );

        res.json({ result: rows });

    } catch (err) {
        console.error("ERROR INSERT:", err);

        res.status(500).json({
            error: err.message
        });
    }
});

router.post("/asset/modify", auth, async (req, res) => {
    const {
        field,
        value,
        ticker
    } = req.body;

    const userId = req.user.id;

    const [userCheck] = await pool.query(
        "SELECT role FROM users WHERE id = ?",
        [userId]
    );
        
    const user = userCheck[0];
        
    if (!user || user.role !== "admin") {
        return res.status(403).json({ error: "Forbidden" });
    }

    if (ticker.length === 0 || value.length === 0 || field.length === 0) { 
        return res.status(403).json({ error: "Mandatory Field, Value and Ticker" });
    }

    try {
        const [rows] = await pool.query(
            `UPDATE exchange_assets SET \`${field}\` = ? WHERE ticker = ?`,
            [value, ticker]
        );

        res.json({ success: true,
                   ticker,
                   field,
                   value 
         });

    } catch (err) {
        console.error("ERROR INSERT:", err);

        res.status(500).json({
            error: err.message
        });
    }
});

router.get("/asset/getlist", auth, async (req, res) => {
    const userId = req.user.id;

    const [userCheck] = await pool.query(
        "SELECT role FROM users WHERE id = ?",
        [userId]
    );
        
    const user = userCheck[0];
        
    if (!user || user.role !== "admin") {
        return res.status(403).json({ error: "Forbidden" });
    }

    try {
        const [assets] = await pool.query(
            `SELECT * FROM exchange_assets`
        );

        return res.json({
            success: true,
            assets
        });

    } catch (err) {
        console.error("ERROR INSERT:", err);

        res.status(500).json({
            error: err.message
        });
    }
});

router.post("/market/add", auth, async (req, res) => {
    const {
        pair,
        base_asset,
        quote_asset,
        is_active,
        maker_fee,
        taker_fee,
        min_order_size,
        min_order_price,
        price_precision,
        amount_precision
    } = req.body;

    const userId = req.user.id;

    const [userCheck] = await pool.query(
        "SELECT role FROM users WHERE id = ?",
        [userId]
    );
        
    const user = userCheck[0];
        
    if (!user || user.role !== "admin") {
        return res.status(403).json({ error: "Forbidden" });
    }

    if (pair.length === 0) { 
        return res.status(403).json({ error: "Mandatory" });
    }

    try {
        const [rows] = await pool.query(
            `INSERT INTO exchange_markets (
                pair,
                base_asset,
                quote_asset,
                is_active,
                maker_fee,
                taker_fee,
                min_order_size,
                min_order_price,
                price_precision,
                amount_precision
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                pair,
                base_asset,
                quote_asset,
                is_active,
                maker_fee,
                taker_fee,
                min_order_size,
                min_order_price,
                price_precision,
                amount_precision
            ]
        );

        res.json({ result: rows });

    } catch (err) {
        console.error("ERROR INSERT:", err);

        res.status(500).json({
            error: err.message
        });
    }
});

router.post("/market/modify", auth, async (req, res) => {
    const {
        field,
        value,
        pair
    } = req.body;

    const userId = req.user.id;

    const [userCheck] = await pool.query(
        "SELECT role FROM users WHERE id = ?",
        [userId]
    );
        
    const user = userCheck[0];
        
    if (!user || user.role !== "admin") {
        return res.status(403).json({ error: "Forbidden" });
    }

    if (pair.length === 0 || value.length === 0 || field.length === 0) { 
        return res.status(403).json({ error: "Mandatory Field, Value and Pair" });
    }

    try {
        const [rows] = await pool.query(
            `UPDATE exchange_markets SET \`${field}\` = ? WHERE pair = ?`,
            [value, pair]
        );

        res.json({ success: true,
                   pair,
                   field,
                   value 
         });

    } catch (err) {
        console.error("ERROR INSERT:", err);

        res.status(500).json({
            error: err.message
        });
    }
});

router.get("/market/getlist", auth, async (req, res) => {
    const userId = req.user.id;

    const [userCheck] = await pool.query(
        "SELECT role FROM users WHERE id = ?",
        [userId]
    );
        
    const user = userCheck[0];
        
    if (!user || user.role !== "admin") {
        return res.status(403).json({ error: "Forbidden" });
    }

    try {
        const [markets] = await pool.query(
            `SELECT * FROM exchange_markets`
        );

        return res.json({
            success: true,
            markets
        });

    } catch (err) {
        console.error("ERROR INSERT:", err);

        res.status(500).json({
            error: err.message
        });
    }
});

module.exports = router;