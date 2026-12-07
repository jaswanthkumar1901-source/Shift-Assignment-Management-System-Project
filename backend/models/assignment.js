const{Schema,model}=require("mongoose");

const assignmentSchema=new Schema({
    staffId:{type:Schema.Types.ObjectId,ref:"User",required:true},

    shiftId:{type:Schema.Types.ObjectId,ref:"Shift",required:true},

    assignedBy:{type:Schema.Types.ObjectId,ref:"User",required:true}
},
{
    collection:"assignments",
    timestamps:true,
    versionKey:false
})

assignmentSchema.index(
    {staffId: 1, shiftId: 1},
    {unique: true}
);

assignmentSchema.index({shiftId: 1});

assignmentSchema.index({assignedBy: 1});

module.exports = model("Assignment", assignmentSchema);