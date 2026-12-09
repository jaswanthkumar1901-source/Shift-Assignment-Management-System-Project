const express = require("express");
const userRoutes = require("./routes/userRoutes");
const shiftRoutes = require("./routes/shiftRoutes");

const app = express();

app.use(express.json());
app.use("/api/shifts", shiftRoutes);

app.get("/health",(req,res)=>{
    res.status(200).send("Server is up and running healthy")
});
app.use("/api/auth",userRoutes);
module.exports = app;