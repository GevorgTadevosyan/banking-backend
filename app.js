require("dotenv").config();
const express = require("express");
const bodyParser = require("body-parser");

const customersRouter = require("./routes/customers.js");
const accountsRouter = require("./routes/accounts.js");
const transfersRouter = require("./routes/transfers.js");

const app = express();

app.use(bodyParser.json());

app.use("/api/customers", customersRouter);
app.use("/api/accounts", accountsRouter);
app.use("/api/transfers", transfersRouter);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log("Server started on port " + PORT)
})
