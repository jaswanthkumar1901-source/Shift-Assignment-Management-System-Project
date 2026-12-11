const { isIP, SocketAddress } = require("node:net");
const { performance } = require("node:perf_hooks");

const positiveInteger = (name, fallback) => {
    const value = process.env[name] ?? String(fallback);
    if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 2147483647) {
        throw new Error(`${name} must be a positive integer up to 2147483647`);
    }
    return Number(value);
};

const clientKey = (req) => {
    const address = req.ip || req.socket.remoteAddress;
    if (isIP(address) === 4) return address;
    if (isIP(address) !== 6) return "unknown";

    const canonical = new SocketAddress({ address, family: "ipv6" }).address;
    if (canonical.startsWith("::ffff:") && isIP(canonical.slice(7)) === 4) {
        return canonical.slice(7);
    }
    const [left, right] = canonical.split("::");
    const prefix = left ? left.split(":") : [];
    if (right !== undefined) {
        const suffix = right ? right.split(":") : [];
        prefix.push(...Array(8 - prefix.length - suffix.length).fill("0"), ...suffix);
    }
    return prefix.slice(0, 4).join(":");
};

const createLimiter = ({
    max, windowMs, maxKeys, code, key = clientKey, failedOnly = false,
    now = () => performance.now()
}) => {
    const clients = new Map();

    return (req, res, next) => {
        const timestamp = now();
        // Entries are ordered by creation time and share one window duration.
        for (const [expiredKey, entry] of clients) {
            if (entry.resetAt > timestamp) break;
            clients.delete(expiredKey);
        }

        const bucket = key(req);
        let record = clients.get(bucket);
        if (!record && clients.size < maxKeys) {
            record = { count: 0, resetAt: timestamp + windowMs };
            clients.set(bucket, record);
        }

        if (!record || record.count >= max) {
            const retryAt = record?.resetAt ?? clients.values().next().value.resetAt;
            res.set("Retry-After", String(Math.max(1, Math.ceil((retryAt - timestamp) / 1000))));
            return res.status(record ? 429 : 503).json({
                success: false,
                message: record ? "Too many requests. Try again later." : "Rate limiter temporarily unavailable",
                code: record ? code : "RATE_LIMITER_CAPACITY"
            });
        }

        record.count += 1;
        if (failedOnly) {
            res.once("finish", () => {
                if ((res.statusCode < 400 || res.statusCode >= 500) &&
                    clients.get(bucket) === record) {
                    record.count -= 1;
                    if (record.count === 0) clients.delete(bucket);
                }
            });
        }
        return next();
    };
};

const policy = (name, max, windowMs, options = {}) => createLimiter({
    max: positiveInteger(`${name}_RATE_LIMIT_MAX`, max),
    windowMs: positiveInteger(`${name}_RATE_LIMIT_WINDOW_MS`, windowMs),
    maxKeys: positiveInteger("RATE_LIMIT_MAX_KEYS", 10000),
    code: `${name}_RATE_LIMITED`,
    ...options
});

module.exports = {
    createLimiter,
    loginRateLimit: policy("LOGIN", 5, 900000, { failedOnly: true }),
    registrationRateLimit: policy("REGISTER", 5, 3600000),
    publicRateLimit: policy("PUBLIC", 60, 60000),
    userRateLimit: policy("USER", 120, 60000, { key: req => req.verifiedUserId })
};
