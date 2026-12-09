const mongoose=require("mongoose");

const connectDB=async ()=>{
    if(!process.env.MONGO_URI){
        throw new Error("MONGO_URI is not defined");
    }
    const con=await mongoose.connect(process.env.MONGO_URI,{
        serverSelectionTimeoutMS: 5000
    });

    console.log(`MongoDB connected : ${con.connection.host}`);
    console.log(`Database name: ${con.connection.name}`);
}

module.exports =connectDB;