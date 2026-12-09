const dotenv = require("dotenv");

dotenv.config();

const app = require("./app.js");
const connectDB = require("./config/db.js");

const PORT = process.env.PORT || 3000;

const startServer = async () => {
    try {

        await connectDB();

        app.listen(PORT, () => {
            console.log(`Server is running on port ${PORT}`);
            console.log(`http://localhost:${PORT}`);
        });

    } catch (error) {

        console.error(`Error: ${error.message}`);
        process.exit(1);
    }
};

startServer();