const express = require("express");
const dotenv = require("dotenv");
const mongoose=require("mongoose");

const connectdb=require("./config/db.js");
dotenv.config();

const app = express();

app.use(express.json());

app.get("/health", (req, res) => {
    res.status(200).send("Server is up and running healthy");
});

const PORT = process.env.PORT || 3000;
const startserver = async () =>{
    await connectdb();
    app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
    console.log(`http://localhost:${PORT}`);
});
}

startserver();