const ISO_DATE_TIME_WITH_TIMEZONE =
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:\d{2})$/;

const isValidShiftName = (value) => {
    if (typeof value !== "string") {
        return null;
    }

    const name = value.trim();
    return name.length >= 2 && name.length <= 100 ? name : null;
};

const parseIsoDateTime = (value) => {
    if (typeof value !== "string") {
        return null;
    }

    const parts = ISO_DATE_TIME_WITH_TIMEZONE.exec(value);
    if (!parts) {
        return null;
    }

    const [, yearText, monthText, dayText, hourText, minuteText, secondText, , zone] = parts;
    const year = Number(yearText);
    const month = Number(monthText);
    const day = Number(dayText);
    const hour = Number(hourText);
    const minute = Number(minuteText);
    const second = Number(secondText || 0);

    if (year === 0 || month < 1 || month > 12 || hour > 23 ||
        minute > 59 || second > 59) {
        return null;
    }

    const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const daysInMonth = [
        31,
        leapYear ? 29 : 28,
        31,
        30,
        31,
        30,
        31,
        31,
        30,
        31,
        30,
        31
    ][month - 1];

    if (day < 1 || day > daysInMonth) {
        return null;
    }

    if (zone !== "Z") {
        const offset = /^([+-])(\d{2}):(\d{2})$/.exec(zone);
        if (!offset || Number(offset[2]) > 23 || Number(offset[3]) > 59) {
            return null;
        }
    }

    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const intervalsOverlap = (existingStart, existingEnd, proposedStart, proposedEnd) =>
    existingStart < proposedEnd && existingEnd > proposedStart;

module.exports = {
    isValidShiftName,
    parseIsoDateTime,
    intervalsOverlap
};
