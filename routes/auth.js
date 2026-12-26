const express = require("express");
const router = express.Router();
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const pool = require("../db");
const dns = require("dns").promises;
const chalk = require("chalk");
const auth = require("../middleware/auth");
require("dotenv").config();
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const { sendVerificationEmail } = require("../services/emailService");
const { encrypt, decrypt } = require("../utils/kycCrypto");
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 10 * 1024 * 1024
    }
});



/** 
 * Feature:
 * - Validate email format and check for MX records before registration
 */

async function validateEmail(email) {

  const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!regex.test(email))
    return false;

  const domain = email.split("@")[1];

  try {
    const mx = await dns.resolveMx(domain);
    return mx.length > 0;
  } catch {
    return false;
  }
}

/** 
 * Feature:
 * - User registration with email and password
 */

router.post("/register", async (req, res) => {
  const { email, password } = req.body;

  if (!(await validateEmail(email))) {
    return res.status(400).json({ error: "Invalid email" });
  }

  if (!email || !password)
    return res.status(400).json({ error: "Data is missing" });

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [existing] = await connection.query(
      "SELECT id, active FROM users WHERE email = ?",
      [email]
    );

    if (existing.length && existing[0].active === 0) {
      await connection.rollback();
      return res.status(400).json({
        error: "Account closed by the client. Contact support."
      });
    }

    if (existing.length) {
      await connection.rollback();
      return res.status(400).json({ error: "User already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const randomSalt = crypto.randomBytes(16).toString("hex");

    const username = `Anonymous-${Date.now()}`;

    const [userResult] = await connection.query(
      "INSERT INTO users (email, username, password, role, active) VALUES (?, ?, ?, 'user', 0)",
      [email, username, hashedPassword]
    );

    const userId = userResult.insertId;

    const token = crypto.randomBytes(32).toString("hex");

    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");

    await connection.query(`INSERT INTO email_verifications (user_id, token, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 24 HOUR))`,
    [userId, tokenHash]
    );

    await sendVerificationEmail(email, token);

    const paymentId = crypto
      .createHash("sha256")
      .update(email + Date.now().toString() + randomSalt)
      .digest("hex");

    await connection.query(
      "INSERT INTO game_wallets (user_id, balance, payment_id) VALUES (?, 0, ?)",
      [userId, paymentId]
    );

    await connection.commit();

    res.json({ message: "User created" });

    console.log(chalk.blue.bold("User created. Email: " + email));

  } catch (err) {
    await connection.rollback();
    console.error(err);
    res.status(500).json({ error: "Internal error" });
  } finally {
    connection.release();
  }
});

/** 
 * Feature:
 * - User login with email and password
 */

router.post("/login", async (req, res) => {
  const { email, password } = req.body;

  const ip = req.ip;
  const userAgent = req.get("User-Agent") || null;

  try {
    const [users] = await pool.query(
      "SELECT id, email, username, password, role, active FROM users WHERE email = ?",
      [email]
    );

    if (!users.length) {
      await pool.query(
        `INSERT INTO login_attempts
          (user_id, identifier, success, failure_reason, ip_address, user_agent)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [null, email, false, "user_not_found", ip, userAgent]
      );

      return res.status(400).json({ error: "Invalid credentials" });
    }

    const user = users[0];

    if (user.active === 0) {
      await pool.query(
        `INSERT INTO login_attempts
          (user_id, identifier, success, failure_reason, ip_address, user_agent)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [user.id, email, false, "account_inactive", ip, userAgent]
      );

      return res.status(403).json({ error: "Account disabled" });
    }

    const valid = await bcrypt.compare(password, user.password);

    if (!valid) {
      await pool.query(
        `INSERT INTO login_attempts
          (user_id, identifier, success, failure_reason, ip_address, user_agent)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [user.id, email, false, "invalid_credentials", ip, userAgent]
      );

      return res.status(400).json({ error: "Invalid credentials" });
    }

    // Login correcto
    await pool.query(
      `INSERT INTO login_attempts
        (user_id, identifier, success, ip_address, user_agent)
       VALUES (?, ?, ?, ?, ?)`,
      [user.id, email, true, ip, userAgent]
    );

    const token = jwt.sign(
      { id: user.id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: "2h" }
    );

    console.log(
      chalk.blue.bold("Login User. Email: " + email)
    );

    res.json({
      id: user.id,
      email: user.email,
      username: user.username,
      role: user.role,
      token
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal error" });
  }
});

/** 
 * Feature:
 * - Change username
 */

router.post("/changenick", auth, async (req, res) => {
  const { username } = req.body;
  const userId = req.user.id;

  if (!username || username.length < 3) {
    return res.status(400).json({ error: "Invalid username" });
  }

  try {

    const [existing] = await pool.query(
      "SELECT id FROM users WHERE username = ?",
      [username]
    );

    if (existing.length > 0) {
      return res.status(400).json({ error: "Username already taken" });
    }

    await pool.query(
      "UPDATE users SET username = ? WHERE id = ?",
      [username, userId]
    );

    res.json({ success: true });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error updating username" });
  }
});

/** 
 * Feature:
 * - Change user email
 */

router.post("/changeemail", auth, async (req, res) => {
  const { email } = req.body;
  const userId = req.user.id;

  if (!email || !await validateEmail(email)) {
    return res.status(400).json({ error: "Invalid email" });
  }

  try {

    const [existing] = await pool.query(
      "SELECT id FROM users WHERE email = ?",
      [email]
    );

    if (existing.length > 0) {
      return res.status(400).json({ error: "Email already taken" });
    }

    await pool.query(
      "UPDATE users SET email = ? WHERE id = ?",
      [email, userId]
    );

    res.json({ success: true });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error updating email" });
  }
});

/** 
 * Feature:
 * - Delete user account
 */

router.post("/deleteaccount", auth, async (req, res) => {
  const userId = req.user.id;

  try {

    const [existing] = await pool.query(
      "SELECT id FROM users WHERE id = ?",
      [userId]
    );

    if (existing.length === 0) {
      return res.status(400).json({ error: "User not found" });
    }

    await pool.query(
      "UPDATE users SET active = 0, deleted_at = NOW() WHERE id = ?",
      [userId]
    );

    res.json({ success: true });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error updating user status" });
  }
});

router.get("/profile", auth, async (req, res) => {
  const userId = req.user.id;
  try {
    const [profile] = await pool.query(
        "SELECT users.id, users.username, users.email, kyc_verifications.id AS kyc_id, kyc_verifications.country, kyc_verifications.city, kyc_verifications.postal_code, kyc_verifications.address_line1, kyc_verifications.status, kyc_verifications.first_name, kyc_verifications.last_name, kyc_verifications.date_of_birth, kyc_verifications.nationality, kyc_verifications.document_type, kyc_verifications.document_country, kyc_verifications.document_expire, kyc_verifications.created_at, kyc_verifications.updated_at, kyc_verifications.verified_at, kyc_verifications.rejected_at, kyc_verifications.rejection_reason FROM users LEFT JOIN kyc_verifications ON kyc_verifications.user_id = users.id WHERE users.id = ? ORDER BY kyc_verifications.created_at DESC",
        [userId]
      );

    res.json({
        success: true,
        profile
    });
  } catch (error) {
    console.error(err);
     res.status(500).json({ error: "Error" });
  }  
});

router.post("/profile/kyc", auth, upload.single("document"), async (req, res) => {
  const userId = req.user.id;

  const {
    country,
    city,
    postal_code,
    address_line1,
    first_name,
    last_name,
    date_of_birth,
    nationality,
    document_type,
    document_country,
    document_expire
  } = req.body;

  const [userCheck] = await pool.query(
        "SELECT * FROM kyc_verifications WHERE user_id = ?",
        [userId]
  );

  if (userCheck.length >= 1) {
    return res.status(403).json({
        error: "It already has a pending verification."
    });
  }

  if (!req.file) {
    return res.status(400).json({ error: "Document Mandatory"});
  }

  try {

    // Cifrar documento
    const encryptedDocument = encrypt(req.file.buffer);

    // Nombre del archivo
    const filename = `${req.user.id}-${Date.now()}.enc`;

    const filePath = path.join(__dirname, "../private/documents/kyc", filename);
    
    // Guardar documento cifrado
    fs.writeFileSync(filePath, encryptedDocument);
    
    const [profile_kyc] = await pool.query(
      `INSERT INTO kyc_verifications (
        user_id,
        status,
        country,
        city,
        postal_code,
        address_line1,
        first_name,
        last_name,
        date_of_birth,
        nationality,
        document_type,
        document_country,
        document_expire,
        document_path
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        "pending",
        country ?? null,
        city ?? null,
        postal_code ?? null,
        address_line1 ?? null,
        first_name ?? null,
        last_name ?? null,
        date_of_birth ?? null,
        nationality ?? null,
        document_type ?? null,
        document_country ?? null,
        document_expire ?? null,
        filename
      ]
    );

    res.json({
      success: true,
      profile_kyc
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      success: false,
      error: "Error"
    });
  }
});

router.get("/verify-email", async (req, res) => {

    const { token } = req.query;

    if (typeof token !== "string" ||
        !/^[a-f0-9]{64}$/.test(token)) {
        return res.status(400).json({
            error: "Invalid token"
        });
    }

    const tokenHash = crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");

    const connection = await pool.getConnection();

    try {

        await connection.beginTransaction();

        const [rows] = await connection.query(
            `SELECT user_id
             FROM email_verifications
             WHERE token = ?
               AND expires_at > NOW()
               AND verified_at IS NULL
             FOR UPDATE`,
            [tokenHash]
        );

        if (!rows.length) {
            await connection.rollback();

            return res.status(400).json({
                error: "Invalid or expired token"
            });
        }

        const userId = rows[0].user_id;

        await connection.query(
            `UPDATE users
             SET active = 1
             WHERE id = ?`,
            [userId]
        );

        await connection.query(
            `UPDATE email_verifications
             SET verified_at = NOW()
             WHERE user_id = ?`,
            [userId]
        );

        await connection.commit();

        return res.json({
            success: true,
            message: "Account activated successfully"
        });

    } catch (err) {

        await connection.rollback();
        console.error(err);

        return res.status(500).json({
            error: "Internal server error"
        });

    } finally {

        connection.release();

    }

});

module.exports = router;
