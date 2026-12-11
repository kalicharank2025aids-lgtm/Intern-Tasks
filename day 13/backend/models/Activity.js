import mongoose from "mongoose";

const activitySchema = new mongoose.Schema(
  {
    action: { type: String, required: true, maxlength: 160 },
    type: { type: String, enum: ["task", "assignment", "user", "system"], default: "task" },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    task: { type: mongoose.Schema.Types.ObjectId, ref: "Task", default: null },
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    readAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export default mongoose.models.Activity || mongoose.model("Activity", activitySchema);
