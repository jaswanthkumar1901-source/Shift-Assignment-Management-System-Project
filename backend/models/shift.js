const { Schema, model } = require("mongoose");

const shiftSchema = new Schema({
    shiftName: {
        type: String,
        required: true,
        trim: true,
        minlength: 2,
        maxlength: 100
    },
    startTime: { type: Date, required: true },
    endTime: {
        type: Date,
        required: true,
        validate: {
            validator: function (value) {
                return value > this.startTime;
            },
            message: "End time must be greater than start time"
        }
    },
    createdBy: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    assignmentVersion: {
        type: Number,
        min: 0,
        default: 0,
        validate: {
            validator: Number.isInteger,
            message: "Assignment version must be an integer"
        }
    }
}, {
    collection: "shifts",
    timestamps: true,
    versionKey: false
});

shiftSchema.index({ startTime: 1, endTime: 1 });
shiftSchema.index({ createdBy: 1 });

module.exports = model("Shift", shiftSchema);