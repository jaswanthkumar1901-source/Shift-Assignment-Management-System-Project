const mongoose = require("mongoose");
const { listStaff } = require("../services/userServices");
const HttpError = require("../utils/httpError");

const allowedQuery = new Set(["search", "limit", "after"]);

const getStaff = async (req, res) => {
    const { search, limit = "20", after } = req.query;
    const namePrefix = typeof search === "string" ? search.trim() : "";

    if (Object.keys(req.query).some(key => !allowedQuery.has(key)) ||
        (search !== undefined && (!namePrefix || namePrefix.length > 100)) ||
        typeof limit !== "string" || !/^[1-9]\d?$/.test(limit) || Number(limit) > 50 ||
        (after !== undefined && (typeof after !== "string" ||
            !mongoose.isObjectIdOrHexString(after)))) {
        throw new HttpError(400, "Invalid staff lookup query", "INVALID_STAFF_QUERY");
    }

    const pageSize = Number(limit);
    const staff = await listStaff({ namePrefix, limit: pageSize + 1, after });
    const hasMore = staff.length > pageSize;
    if (hasMore) staff.pop();

    return res.status(200).json({
        success: true,
        count: staff.length,
        staff,
        nextCursor: hasMore ? staff.at(-1)._id : null
    });
};

module.exports = getStaff;
