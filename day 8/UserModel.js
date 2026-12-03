import mongoose from "mongoose";
import { hashPassword, verifyPassword } from "../bcrypt.js";

const userSchema = new mongoose.Schema({
    fullname: {
        type: String,
        required: true,
        minlength: 3
    },
    age: {
        type: Number,
        min: 0
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },
    passwordHash: {
        type: String,
        required: true,
        select: false
    },
    imageUrl: {
        type: String
    },
    roles: {
        type: String,
        required: true,
        enum: ["student", "faculty"],
        default: "student"
    }
});

userSchema.pre("save", async function () {
    if (this.isModified("passwordHash")) {
        this.passwordHash = await hashPassword(this.passwordHash);
    }
});

userSchema.methods.comparePassword = function (password) {
    return verifyPassword(password, this.passwordHash);
};

userSchema.set("toJSON", {
    transform(_document, result) {
        delete result.passwordHash;
        return result;
    }
});

const User = mongoose.model("User", userSchema);

export default User;