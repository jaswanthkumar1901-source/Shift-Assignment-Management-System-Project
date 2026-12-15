const { isIP, SocketAddress } = require("node:net");
const { createHmac, randomBytes } = require("node:crypto");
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
    max, windowMs, maxKeys, code, key = clientKey,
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

const LOGIN_WINDOW = 15 * 60 * 1000;
const RESET_AFTER = 24 * 60 * 60 * 1000;

function createAttemptBudget({ max, lockouts, idleMs, maxKeys, now, clearOnSuccess }) {
    const records = new Map();
    let nextSweep = 0;

    return key => {
        const timestamp = now();
        if (timestamp >= nextSweep) {
            for (const [candidate, record] of records) {
                if (!record.pending && timestamp - record.lastFailure >= idleMs) records.delete(candidate);
            }
            nextSweep = timestamp + 60000;
        }

        let record = records.get(key);
        if (record && !record.pending && timestamp - record.lastFailure >= idleMs) {
            records.delete(key);
            record = undefined;
        }
        if (!record) {
            if (records.size >= maxKeys) return { status: 503, seconds: 60, code: "RATE_LIMITER_CAPACITY" };
            record = { failures: [], pending: 0, level: 0, lockedUntil: 0, lastFailure: -Infinity };
            records.set(key, record);
        }

        if (timestamp < record.lockedUntil) {
            return { status: 429, seconds: Math.ceil((record.lockedUntil - timestamp) / 1000) };
        }

        record.failures = record.failures.filter(at => timestamp - at < LOGIN_WINDOW);
        if (record.failures.length + record.pending >= max) {
            return { status: 503, seconds: 1, code: "LOGIN_BUSY" };
        }
        record.pending += 1;

        return {
            complete(outcome) {
                record.pending -= 1;
                if (outcome === "invalid") {
                    const finishedAt = now();
                    if (finishedAt - record.lastFailure >= idleMs) record.level = 0;
                    record.lastFailure = finishedAt;
                    record.failures = record.failures.filter(at => finishedAt - at < LOGIN_WINDOW);
                    record.failures.push(finishedAt);
                    if (record.failures.length >= max) {
                        record.lockedUntil = finishedAt + lockouts[record.level];
                        record.level = Math.min(record.level + 1, lockouts.length - 1);
                        record.failures = [];
                    }
                } else if (outcome === "success" && clearOnSuccess) {
                    record.failures = [];
                }
                if (!record.pending && record.lastFailure === -Infinity) records.delete(key);
            }
        };
    };
}

function createLoginGuard({
    now = () => performance.now(), maxKeys = positiveInteger("RATE_LIMIT_MAX_KEYS", 10000)
} = {}) {
    const secret = randomBytes(32);
    const pairBudget = createAttemptBudget({
        max: 5, lockouts: [180000, 300000, 600000, 900000],
        idleMs: RESET_AFTER, maxKeys, now, clearOnSuccess: true
    });
    const ipBudget = createAttemptBudget({
        max: positiveInteger("LOGIN_IP_FAILURE_MAX", 30), lockouts: [300000],
        idleMs: LOGIN_WINDOW, maxKeys, now, clearOnSuccess: false
    });

    return (req, res, email) => {
        const ip = clientKey(req);
        const identifier = typeof email === "string" ? email.trim().toLowerCase() : "";
        const pairKey = createHmac("sha256", secret).update(JSON.stringify([ip, identifier])).digest("hex");
        const pair = pairBudget(pairKey);
        const ipAttempt = pair.complete && ipBudget(ip);
        const denied = !pair.complete ? pair : !ipAttempt.complete ? ipAttempt : null;
        if (denied) {
            pair.complete?.("other");
            const { status, seconds, code = "LOGIN_RATE_LIMITED" } = denied;
            res.set("Retry-After", String(seconds));
            res.status(status).json({
                success: false,
                message: status === 429 ? "Too many requests. Try again later." : "Login temporarily unavailable.",
                code
            });
            return null;
        }

        return outcome => {
            pair.complete(outcome);
            ipAttempt.complete(outcome);
        };
    };
}

module.exports = {
    createLoginGuard,
    beginLoginAttempt: createLoginGuard(),
    loginRequestLimit: policy("LOGIN_REQUEST", 60, 60000),
    registrationRateLimit: policy("REGISTER", 5, 3600000),
    passwordChangeLimit: policy("PASSWORD_CHANGE", 5, 900000, { key: req => req.verifiedUserId }),
    publicRateLimit: policy("PUBLIC", 60, 60000),
    userRateLimit: policy("USER", 120, 60000, { key: req => req.verifiedUserId })
};
