require("dotenv").config();

const mongoDB=require("mongoose");
const connectDB=require("../config/db");

const User=require("../models/User");
const Shift=require("../models/Shift");
const Assignment=require("../models/assignment");
const { default: mongoose } = require("mongoose");

const verifyModels = async () => {
    try{
        await connectDB();

        await User.init();
        await Shift.init();
        await Assignment.init();

        console.log("\nAll models initialized successfully");

        console.log("\nUser indexes:");
        console.log(await User.collection.indexes());

        console.log("\nShift indexes:");
        console.log(await Shift.collection.indexes());

        console.log("\nAssignment indexes:");
        console.log(await Assignment.collection.indexes());

        console.log("\nModel initialization test passed");
    }
    catch(error){
        console.error("verification failed : ",error.message);
        process.exit(1);
    }
    finally{
        await mongoose.disconnect();
        console.log("\nMongoDB disconnected");
    }
}

verifyModels();