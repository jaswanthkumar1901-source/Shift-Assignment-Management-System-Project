const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const User = require("../../models/user");
process.env.REGISTER_RATE_LIMIT_MAX = "2";
process.env.PUBLIC_RATE_LIMIT_MAX = "2";
process.env.USER_RATE_LIMIT_MAX = "2";
process.env.TRUST_PROXY_CIDRS = "";
const { createLimiter } = require("../../middleware/loginRateLimit");

const listen = async (t, app) => {
    const server = app.listen(0, "127.0.0.1");
    await new Promise((resolve, reject) => {
        server.once("listening", resolve);
        server.once("error", reject);
    });
    t.after(() => new Promise(resolve => server.close(resolve)));
    return `http://127.0.0.1:${server.address().port}`;
};

test("login reserves concurrent attempts, releases success and recovers after expiry", async (t) => {
    let time = 0;
    const app = express();
    app.post("/login", createLimiter({
        max: 2, windowMs: 1000, maxKeys: 4, code: "LOGIN_RATE_LIMITED",
        failedOnly: true, now: () => time
    }), (req, res) => {
        const status = req.query.valid ? 200 : 401;
        res.sendStatus(status);
    });
    const base = await listen(t, app);
    const post = (suffix = "") => fetch(base + "/login" + suffix, { method: "POST" });

    assert.equal((await post("?valid=1")).status, 200);
    const responses = await Promise.all(Array.from({ length: 5 }, () => post()));
    assert.deepEqual(responses.map(response => response.status).sort(), [401, 401, 429, 429, 429]);
    const blocked = await post("?valid=1");
    assert.equal(blocked.headers.get("retry-after"), "1");
    assert.equal((await blocked.json()).code, "LOGIN_RATE_LIMITED");
    time = 1000;
    assert.equal((await post("?valid=1")).status, 200);
});

test("IPv6 prefixes share a budget, IPv4 mappings normalize and capacity expires", async (t) => {
    let time = 0;
    const app = express();
    app.set("trust proxy", "loopback");
    app.get("/", createLimiter({
        max: 1, windowMs: 1000, maxKeys: 2, code: "PUBLIC_RATE_LIMITED", now: () => time
    }), (req, res) => res.sendStatus(200));
    const base = await listen(t, app);
    const request = address => fetch(base, { headers: { "X-Forwarded-For": address } });

    assert.equal((await request("2001:0db8:0:1::abcd")).status, 200);
    assert.equal((await request("2001:db8:0:1::1234")).status, 429);
    assert.equal((await request("192.0.2.4")).status, 200);
    assert.equal((await request("::ffff:c000:204")).status, 429);
    assert.equal((await request("2001:db8:0:2::1")).status, 503);
    time = 1000;
    assert.equal((await request("2001:db8:0:2::1")).status, 200);
});

test("registration, public and verified-user quotas are independent in the API", async (t) => {



    process.env.JWT_SECRET = "local-test-secret-only-0123456789";
    const users = {
        "000000000000000000000001": "STAFF",
        "000000000000000000000002": "MANAGER"
    };
    let lookups = 0;
    t.mock.method(User, "findById", id => ({
        select: async () => {
            lookups += 1;
            if (!users[id]) throw new Error("Private database error");
            return { _id: id, name: "Test User", email: "user@example.test", role: users[id] };
        }
    }));

    const base = await listen(t, require("../../app"));
    const request = (path, { method = "GET", token, ip = "192.0.2.1" } = {}) =>
        fetch(base + path, {
            method,
            headers: {
                "X-Forwarded-For": ip,
                ...(token ? { Authorization: `Bearer ${token}` } : {})
            }
        });
    const sign = userId => jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "1h" });

    for (const ip of ["192.0.2.1", "192.0.2.2"]) {
        assert.equal((await request("/api/auth/register", { method: "POST", ip })).status, 400);
    }
    const registration = await request("/api/auth/register", { method: "POST", ip: "192.0.2.3" });
    assert.equal(registration.status, 429);
    assert.ok(Number(registration.headers.get("retry-after")) > 0);
    assert.equal((await registration.json()).code, "REGISTER_RATE_LIMITED");

    for (const token of ["invalid-jwt", "another-invalid-jwt"]) {
        assert.equal((await request("/api/auth/me", { token })).status, 401);
    }
    assert.equal((await request("/api/auth/me", { ip: "192.0.2.9" })).status, 429);
    assert.equal(lookups, 0);

    const staff = sign(Object.keys(users)[0]);
    assert.equal((await request("/api/shifts", { method: "POST", token: staff })).status, 403);
    assert.equal((await request("/api/auth/me", { token: staff })).status, 200);
    assert.equal((await request("/api/auth/me", { token: staff })).status, 429);
    assert.equal(lookups, 2);

    const manager = sign(Object.keys(users)[1]);
    assert.equal((await request("/api/auth/me", { token: manager })).status, 200);
    const databaseError = await request("/api/auth/me", { token: sign("000000000000000000000003") });
    assert.equal(databaseError.status, 500);
    assert.equal((await databaseError.json()).message, "Internal server error");
});
