require("dotenv").config();

const express = require("express");
const documentRoutes = require("./routes/documentRoutes");

const app = express();
const port = Number(process.env.PORT) || 5000;

app.use(express.json());
app.use("/api/documents", documentRoutes);

app.use((error, req, res, next) => {
    console.error(error);
    const status = error.status || (error.code === "LIMIT_FILE_SIZE" ? 413 : error.name === "MulterError" ? 400 : 500);
    const message = status < 500 ? error.message : "An unexpected server error occurred.";
    res.status(status).json({ error: message });
});

if (require.main === module) {
    app.listen(port, () => {
        console.log(`Server is running on port ${port}`);
    });
}

module.exports = app;
