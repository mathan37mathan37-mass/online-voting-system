const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const app = express();
app.use(express.json());
app.use(cors());

// ----------------------------------------------------
// Connect MongoDB
// ----------------------------------------------------
mongoose.connect("mongodb://127.0.0.1:27017/votingDB")
.then(() => console.log("MongoDB Connected"))
.catch(err => console.log(err));

// ----------------------------------------------------
// MODELS
// ----------------------------------------------------
const SettingsSchema = new mongoose.Schema({
    _id: String,
    enabled: Boolean
});
const Settings = mongoose.model("Settings", SettingsSchema);

const UserSchema = new mongoose.Schema({
    name: String,
    email: String,
    password: String,
    role: { type: String, default: "user" },
    hasVoted: { type: Boolean, default: false }
});
const CandidateSchema = new mongoose.Schema({
    name: String,
    party: String,
    votes: { type: Number, default: 0 }
});

const User = mongoose.model("User", UserSchema);
const Candidate = mongoose.model("Candidate", CandidateSchema);

// Create default admin
async function createAdmin() {
    const admin = await User.findOne({ email: "admin@gmail.com" });
    if (!admin) {
        const hashed = await bcrypt.hash("admin123", 10);
        await User.create({
            name: "Admin",
            email: "admin@gmail.com",
            password: hashed,
            role: "admin"
        });
        console.log("Default admin created");
    }
}
setTimeout(createAdmin, 500);

// ----------------------------------------------------
// JWT SECRET
// ----------------------------------------------------
const JWT_SECRET = "supersecret123";

// ----------------------------------------------------
// REGISTER USER
// ----------------------------------------------------
app.post("/register", async (req, res) => {
    const { name, email, password } = req.body;

    const exists = await User.findOne({ email });
    if (exists) return res.json({ status: "error", msg: "User already exists" });

    const hashed = await bcrypt.hash(password, 10);
    await User.create({ name, email, password: hashed });

    res.json({ status: "ok" });
});

// ----------------------------------------------------
// LOGIN
// ----------------------------------------------------
app.post("/login", async (req, res) => {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user) return res.json({ status: "error", msg: "User not found" });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.json({ status: "error", msg: "Incorrect password" });

    const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET);

    res.json({ status: "ok", token, role: user.role });
});

// ----------------------------------------------------
// GET CANDIDATES
// ----------------------------------------------------
app.get("/candidates", async (req, res) => {
    const list = await Candidate.find();
    res.json(list);
});

// ----------------------------------------------------
// ADD CANDIDATE
// ----------------------------------------------------
app.post("/addCandidate", async (req, res) => {
    const { name, party } = req.body;
    await Candidate.create({ name, party });
    res.json({ status: "ok" });
});

// ----------------------------------------------------
// DELETE CANDIDATE
// ----------------------------------------------------
app.delete("/candidate/:id", async (req, res) => {
    await Candidate.findByIdAndDelete(req.params.id);
    res.json({ status: "ok" });
});

// ----------------------------------------------------
// VOTE
// ----------------------------------------------------
app.post("/vote", async (req, res) => {
    const { token, candidateId } = req.body;

    try {
        const data = jwt.verify(token, JWT_SECRET);
        const user = await User.findById(data.id);

        if (user.hasVoted)
            return res.json({ status: "error", msg: "Already voted" });

        await Candidate.findByIdAndUpdate(candidateId, { $inc: { votes: 1 } });
        await User.findByIdAndUpdate(user._id, { hasVoted: true });

        res.json({ status: "ok", msg: "Vote submitted!" });

    } catch {
        res.json({ status: "error", msg: "Invalid token" });
    }
});

// ----------------------------------------------------
// RESULTS STATUS
// ----------------------------------------------------
app.get("/api/results/status", async (req, res) => {
    let setting = await Settings.findById("resultStatus");

    if (!setting)
        setting = await Settings.create({ _id: "resultStatus", enabled: false });

    res.json({ enabled: setting.enabled });
});

// ----------------------------------------------------
// ENABLE RESULTS
// ----------------------------------------------------
app.post("/api/results/enable", async (req, res) => {
    await Settings.updateOne(
        { _id: "resultStatus" },
        { $set: { enabled: true } },
        { upsert: true }
    );
    res.json({ success: true, message: "Results enabled" });
});

// ----------------------------------------------------
// DISABLE RESULTS
// ----------------------------------------------------
app.post("/api/results/disable", async (req, res) => {
    await Settings.updateOne(
        { _id: "resultStatus" },
        { $set: { enabled: false } },
        { upsert: true }
    );
    res.json({ success: true, message: "Results disabled" });
});

// ----------------------------------------------------
// GET RESULTS
// ----------------------------------------------------
app.get("/results", async (req, res) => {
    const list = await Candidate.find();
    res.json(list);
});

// ----------------------------------------------------
// START SERVER
// ----------------------------------------------------
app.listen(5000, () => console.log("Server running on port 5000"));
