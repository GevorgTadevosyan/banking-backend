const express = require("express");
const pool = require("../utils/db.js");
const router = express.Router();

router.post("/", async (req, res) => {
    const { full_name, email, phone } = req.body;
    try {
        const result = await pool.query(
            "INSERT INTO customers (full_name,email,phone) VALUES ($1,$2,$3) RETURNING *",
            [full_name,email,phone]
        )
        res.status(201).json(result.rows[0]);
    } catch (err) {
        res.status(400).send(err.message);
    }
})

router.get("/:id", async (req,res) => {
    const { id } = req.params;
    try {
        const customer = await pool.query("SELECT * FROM customers WHERE id=$1",[id]);
        if (customer.rows.length == 0) return res.status(404).send("Customer not found"); 

        const accounts = await pool.query("SELECT * FROM accounts WHERE customer_id=$1",[id]);
        res.json({ ...customer.rows[0], accounts: accounts.rows });
    } catch(err) {
        res.status(500).send(err.message);
    }
})

module.exports = router;
