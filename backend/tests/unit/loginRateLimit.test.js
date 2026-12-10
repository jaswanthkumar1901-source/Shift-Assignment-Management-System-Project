const test = require("node:test");
const assert = require("node:assert/strict");
const loginRateLimit = require("../../middleware/loginRateLimit");

test("login rate limiter returns 429 after ten requests from one address", () => {
    const ip = `rate-limit-test-${Date.now()}-${Math.random()}`;
    const req = { ip, socket: { remoteAddress: ip } };
    let response;
    const res = {
        set() {
            return this;
        },
        status(statusCode) {
            response = { statusCode };
            return this;
        },
        json(body) {
            response.body = body;
            return this;
        }
    };

    for (let attempt = 0; attempt < 10; attempt += 1) {
        let nextCalled = false;
        loginRateLimit(req, res, () => {
            nextCalled = true;
        });
        assert.equal(nextCalled, true);
    }

    let nextCalled = false;
    loginRateLimit(req, res, () => {
        nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(response.statusCode, 429);
    assert.equal(response.body.code, "LOGIN_RATE_LIMITED");
});
