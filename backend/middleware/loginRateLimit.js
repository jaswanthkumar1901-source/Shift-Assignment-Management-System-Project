const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;
const MAX_CLIENTS = 10000;
const clients = new Map();

const loginRateLimit = (req, res, next) => {
    const key = req.ip || req.socket.remoteAddress || "unknown";
    const now = Date.now();
    let record = clients.get(key);

    if (!record && clients.size >= MAX_CLIENTS) {
        for (const [client, entry] of clients) {
            if (entry.resetAt <= now) {
                clients.delete(client);
            }
        }

        if (clients.size >= MAX_CLIENTS) {
            return res.status(503).json({
                success: false,
                message: "Login rate limiter is temporarily at capacity",
                code: "RATE_LIMITER_CAPACITY"
            });
        }
    }

    if (!record || record.resetAt <= now) {
        record = { count: 0, resetAt: now + WINDOW_MS };
        clients.set(key, record);
    }

    if (record.count >= MAX_ATTEMPTS) {
        const retryAfter = Math.max(1, Math.ceil((record.resetAt - now) / 1000));
        res.set("Retry-After", String(retryAfter));
        return res.status(429).json({
            success: false,
            message: "Too many login attempts; try again later",
            code: "LOGIN_RATE_LIMITED"
        });
    }

    record.count += 1;
    return next();
};

module.exports = loginRateLimit;
