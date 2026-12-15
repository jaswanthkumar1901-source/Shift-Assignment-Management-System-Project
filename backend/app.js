const express = require("express");
const { isIP } = require("node:net");
const { loginRequestLimit, registrationRateLimit, publicRateLimit } = require("./middleware/loginRateLimit");
const cors = require("cors");
const userRoutes = require("./routes/userRoutes");
const shiftRoutes = require("./routes/shiftRoutes");
const assignmentRoutes = require("./routes/assignmentRoutes");
const errorMiddleware = require("./middleware/errorMiddleware");
const HttpError = require("./utils/httpError");

const app = express();
const trustedProxies = (process.env.TRUST_PROXY_CIDRS || "")
    .split(",")
    .map(value => value.trim())
    .filter(Boolean);

for (const proxy of trustedProxies) {
    const [address, prefix, extra] = proxy.split("/");
    const family = isIP(address);
    if (!family || extra !== undefined ||
        (prefix !== undefined && (!/^[1-9]\d*$/.test(prefix) ||
            Number(prefix) > (family === 4 ? 32 : 128)))) {
        throw new Error("TRUST_PROXY_CIDRS must contain explicit trusted IP addresses or CIDRs");
    }
}
app.set("trust proxy", trustedProxies.length ? trustedProxies : false);
const configuredOrigins = process.env.FRONTEND_ORIGIN?.trim() ||
    process.env.FRONTEND_URL?.trim();

const allowedOrigins = (configuredOrigins || "http://localhost:5173")
    .split(",")
    .map(origin => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);

app.use(cors({
    origin: allowedOrigins,
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    exposedHeaders: ["Retry-After"]
}));
app.post("/api/auth/login", loginRequestLimit);
app.post("/api/auth/register", registrationRateLimit);
app.use(express.json({ limit: "100kb" }));
app.use("/api/shifts", shiftRoutes);
app.use("/api/assignments", assignmentRoutes);

app.get("/health", (req, res) => {
    res.status(200).send("Server is up and running healthy");
});
app.use("/api/auth", userRoutes);

app.use("/api", publicRateLimit);

app.use((req, res, next) => {
    next(new HttpError(404, "Route not found", "ROUTE_NOT_FOUND"));
});

app.use(errorMiddleware);

module.exports = app;
