const crypto = require("crypto");

const KEY = Buffer.from(
    process.env.KYC_ENCRYPTION_KEY,
    "hex"
);

function encrypt(buffer) {
    const iv = crypto.randomBytes(12);

    const cipher = crypto.createCipheriv(
        "aes-256-gcm",
        KEY,
        iv
    );

    const encrypted = Buffer.concat([
        cipher.update(buffer),
        cipher.final()
    ]);

    const authTag = cipher.getAuthTag();

    return Buffer.concat([
        iv,
        authTag,
        encrypted
    ]);
}

function decrypt(buffer) {
    const iv = buffer.subarray(0, 12);
    const authTag = buffer.subarray(12, 28);
    const encrypted = buffer.subarray(28);

    const decipher = crypto.createDecipheriv(
        "aes-256-gcm",
        KEY,
        iv
    );

    decipher.setAuthTag(authTag);

    return Buffer.concat([
        decipher.update(encrypted),
        decipher.final()
    ]);
}

module.exports = {
    encrypt,
    decrypt
};