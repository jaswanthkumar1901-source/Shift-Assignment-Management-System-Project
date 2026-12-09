require("dotenv").config();

const jwt = require("jsonwebtoken");

let token = process.argv[2];

if (token && process.argv[3] === "--tamper") {
    const parts = token.split(".");

    if (parts.length !== 3 || !parts[2]) {
        console.error("Invalid JWT structure");
        process.exit(1);
    }

    const signature = parts[2];

    const firstChar = signature[0] === "A" ? "B" : "A";

    parts[2] = firstChar + signature.slice(1);

    token = parts.join(".");
}

if (!token) {
    console.error("Please provide a JWT token");
    process.exit(1);
}

try {
    const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET,
        {
            algorithms: ["HS256"]
        }
    );

    console.log("JWT signature verified successfully");

    console.log({
        userId: decoded.userId,
        role: decoded.role,
        issuedAt: new Date(decoded.iat * 1000),
        expiresAt: new Date(decoded.exp * 1000),
        validityHours: (decoded.exp - decoded.iat) / 3600
    });

} catch (error) {
    console.error("JWT verification failed:", error.message);
    process.exitCode = 1;
}