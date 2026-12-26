const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: true,
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
    }
});

async function sendVerificationEmail(email, token) {

    const url = process.env.URL_VERIFICATION_EMAIL + `/auth/verify-email?token=${token}`;

    return transporter.sendMail({
        from: `"Exchange Developer" <${process.env.SMTP_USER}>`,
        to: email,
        subject: "Activate your account",
        html: `
            <h2>Activate your account</h2>

            <p>Click the following link to activate your account:</p>

            <a href="${url}">Activate account</a>

            <p>This link expires in 24 hours.</p>
        `
    });
}

module.exports = {
    sendVerificationEmail
};
