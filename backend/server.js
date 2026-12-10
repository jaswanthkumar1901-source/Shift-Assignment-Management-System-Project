const dotenv = require("dotenv");

dotenv.config();

const app = require("./app.js");
const connectDB = require("./config/db.js");
const validateEnvironment = require("./config/env.js");

const PORT = process.env.PORT || 3000;

const startServer = async () => {
    try {
        validateEnvironment();
        await connectDB();

        return app.listen(PORT, () => {
            console.log(`Server is running on port ${PORT}`);
        });
    } catch (error) {
        console.error(
            "Backend startup failed:",
            error.safeToLog ? error.message : error.name
        );
        process.exitCode = 1;
    }
};

if (require.main === module) {
    startServer();
}

module.exports = startServer;