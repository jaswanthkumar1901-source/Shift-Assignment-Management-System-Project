const mongoose=require("mongoose");
const dotenv=require("dotenv");
const connectDB=async ()=>{
    try{
        const con=await mongoose.connect(process.env.MONGO_URI);
        console.log(`MongoDB connected: ${con.connection.host}`)
    }
    catch(error){
        console.log(`Error : ${error.message}`);
    }
}

module.exports =connectDB;