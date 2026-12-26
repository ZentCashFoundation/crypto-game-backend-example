const express = require("express");
const router = express.Router();
const auth = require("../../middleware/auth");
const pool = require("../../db");
const axios = require("axios");
const crypto = require("crypto");
require("dotenv").config();
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const { encrypt, decrypt } = require("../../utils/kycCrypto");
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 10 * 1024 * 1024
    }
});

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

router.get("/user/kyc", auth, async (req, res) => {

    const userId = req.user.id;

    try {

        // Comprobar que es admin
        const [userCheck] = await pool.query(
            "SELECT role FROM users WHERE id = ?",
            [userId]
        );

        const user = userCheck[0];

        if (!user || user.role !== "admin") {
            return res.status(403).json({
                error: "Forbidden"
            });
        }


        // Obtener todos los KYC
        const [kycs] = await pool.query(
            `SELECT users.id, users.username, users.email, users.active, users.role, kyc_verifications.id AS kyc_id, kyc_verifications.country, kyc_verifications.city, kyc_verifications.postal_code, kyc_verifications.address_line1, kyc_verifications.status, kyc_verifications.first_name, kyc_verifications.last_name, kyc_verifications.date_of_birth, kyc_verifications.nationality, kyc_verifications.document_type, kyc_verifications.document_country, kyc_verifications.document_expire, kyc_verifications.document_path, kyc_verifications.created_at, kyc_verifications.updated_at, kyc_verifications.verified_at, kyc_verifications.rejected_at, kyc_verifications.rejection_reason FROM users LEFT JOIN kyc_verifications ON kyc_verifications.user_id = users.id ORDER BY kyc_verifications.created_at DESC`
        );


        return res.json({
            success: true,
            users: kycs
        });

    } catch (error) {

        console.error("ERROR GET KYC:", error);

        return res.status(500).json({
            success: false,
            error: "Internal server error"
        });
    }
});

router.get("/user/kyc/:userId/document", auth, async (req, res) => {

    const adminId = req.user.id;
    const userId = req.params.userId;

    try {

        // Comprobar admin
        const [adminCheck] = await pool.query(
            "SELECT role FROM users WHERE id = ?",
            [adminId]
        );

        const admin = adminCheck[0];

        if (!admin || admin.role !== "admin") {
            return res.status(403).json({
                error: "Forbidden"
            });
        }

        // Buscar KYC del usuario
        const [kycCheck] = await pool.query(
            `SELECT document_path
             FROM kyc_verifications
             WHERE user_id = ?`,
            [userId]
        );

        const kyc = kycCheck[0];

        if (!kyc) {
            return res.status(404).json({
                error: "KYC not found"
            });
        }

        if (!kyc.document_path) {
            return res.status(404).json({
                error: "Document not found"
            });
        }

        // Construir ruta
        const filePath = path.join(
            __dirname,
            "../../private/documents/kyc",
            kyc.document_path
        );

        // Leer cifrado
        const encryptedDocument = fs.readFileSync(filePath);

        // Descifrar
        const document = decrypt(encryptedDocument);

        // Enviar
        res.send(document);

    } catch (error) {

        console.error("ERROR GET KYC DOCUMENT:", error);

        res.status(500).json({
            error: "Internal server error"
        });
    }
});

router.delete("/user/kyc/delete", auth, async (req, res) => {

    const userId = req.user.id;
    const { targetUserId } = req.body;

    try {

        // Comprobar que es admin
        const [userCheck] = await pool.query(
            "SELECT role FROM users WHERE id = ?",
            [userId]
        );

        const user = userCheck[0];

        if (!user || user.role !== "admin") {
            return res.status(403).json({
                error: "Forbidden"
            });
        }


        // Obtener todos los KYC
        const [kycs] = await pool.query(
            `DELETE FROM kyc_verifications WHERE user_id = ?`,
            [targetUserId]
        );


        return res.json({
            success: true
        });

    } catch (error) {

        console.error("ERROR DELETE KYC:", error);

        return res.status(500).json({
            success: false
        });
    }
});

router.post("/user/kyc/modify", auth, async (req, res) => {
    const {
        field,
        value,
        user_id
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

    if (user_id.length === 0 || value.length === 0 || field.length === 0) { 
        return res.status(403).json({ error: "Mandatory Field, Value and User ID" });
    }

    try {

        if (field === "username" || field === "email" || field === "active" || field === "role") {
            const [rows] = await pool.query(
                `UPDATE users SET \`${field}\` = ? WHERE id = ?`,
                [value, user_id]
            );
        } else {
            const [rows] = await pool.query(
                `UPDATE kyc_verifications SET \`${field}\` = ? WHERE user_id = ?`,
                [value, user_id]
            );
        }

        res.json({ success: true,
                   user_id,
                   field,
                   value 
         });

    } catch (err) {
        console.error("ERROR UPDATE:", err);

        res.status(500).json({
            error: err.message
        });
    }
});

module.exports = router;