const express = require("express");
const cors = require("cors");
const userRoutes = require("./routes/userRoutes");
const shiftRoutes = require("./routes/shiftRoutes");
const assignmentRoutes = require("./routes/assignmentRoutes");
const errorMiddleware = require("./middleware/errorMiddleware");
const HttpError = require("./utils/httpError");

const app = express();
const allowedOrigins = (process.env.FRONTEND_ORIGIN || "http://localhost:5173")
    .split(",")
    .map(origin => origin.trim())
    .filter(Boolean);

app.use(cors({
    origin: allowedOrigins,
    methods: ["GET", "POST", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"]
}));
app.use(express.json({ limit: "100kb" }));
app.use("/api/shifts", shiftRoutes);
app.use("/api/assignments", assignmentRoutes);

app.get("/health", (req, res) => {
    res.status(200).send("Server is up and running healthy");
});
app.use("/api/auth", userRoutes);

app.use((req, res, next) => {
    next(new HttpError(404, "Route not found", "ROUTE_NOT_FOUND"));
});

app.use(errorMiddleware);

module.exports = app;