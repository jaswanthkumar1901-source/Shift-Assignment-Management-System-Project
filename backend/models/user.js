const {Schema,model}=require("mongoose");

const userSchema=new Schema({
    name:{type:String,required:true,trim:true,minlength:2,maxlength:100},

    passwordHash:{type:String,required:true,select:false},
    
    email:{type:String,required:true,trim:true,lowercase:true,unique:true,
        match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        "Invalid email address"
    ]
    },

    role:{type:String,required:true,trim:true,enum:["MANAGER","STAFF"],default:"STAFF"},

    assignmentVersion:{type:Number,min:0,default:0,
        validate: {
        validator: Number.isInteger,
        message: "Assignment version must be an integer"
    }
    }

},{
    collection:"users",
    timestamps:true,
    versionKey:false,
    toJSON:{
        transform:function(doc,ret){
            delete ret.passwordHash;
            return ret;
        }
    },
    toObject:{
        transform:function(doc,ret){
            delete ret.passwordHash;
            return ret;
        }
    }
});

userSchema.index({role: 1});

module.exports=model("User",userSchema)