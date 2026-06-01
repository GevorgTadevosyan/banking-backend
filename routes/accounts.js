const express = require("express");
const pool = require("../utils/db.js");
const router = express.Router();

router.post("/", async (req,res) => {
    const { customer_id, currency } = req.body;
    
    try {
        const result = await pool.query("INSERT INTO accounts (customer_id,currency,status) VALUES ($1,$2,'active') RETURNING *",
            [customer_id,currency]
        )
        res.status(201).json(result.rows[0]);
    } catch(err) {
        res.status(400).send(err.message);
    }
})

router.get("/:id", async (req,res) => {
    
    const { id } = req.params;
    
    try {
        const account = await pool.query("SELECT * FROM accounts WHERE id=$1",[id])
        
        if (account.rows.length == 0) return res.status(404).send("not found");
        res.json(account.rows[0]);
    } catch(err) {
        res.status(500).send(err.message);
    }
})

router.patch("/:id/status", async (req,res) => {
    const { id } = req.params;
    const { status } = req.body;
  
    try {
        const result = await pool.query("UPDATE accounts SET status=$1 WHERE id=$2 RETURNING *",
            [status,id])

        if (result.rows.length == 0) return res.status(404).send("not found"); 
        res.json(result.rows[0]);
    } catch(err) {
        res.status(400).send(err.message)
    }
})

router.post("/:id/deposit", async (req,res) => {
    const { id } = req.params;
    const { amount, reference, note } = req.body;
    const client = await pool.connect();
   
    try {
        await client.query("BEGIN");
        const accountRes = await client.query("SELECT * FROM accounts WHERE id=$1 FOR UPDATE",[id]);
        const account = accountRes.rows[0];
       
        if (!account) return res.status(404).send("not found"); 
        if (account.status != "active") return res.status(400).send("not active");

        await client.query("UPDATE accounts SET balance=balance+$1 WHERE id=$2",[amount,id]);
        await client.query("INSERT INTO transactions (type,to_account_id,amount,reference,note) VALUES ('deposit',$1,$2,$3,$4)",
            [id,amount,reference,note])

        await client.query("INSERT INTO audit_logs (action,meta) VALUES ('deposit',$1)",
            [JSON.stringify({accountId:id,amount,reference,note})]);

        await client.query("COMMIT");
        res.json({ success:true });
    } catch(err) {
        await client.query("ROLLBACK");
        res.status(400).send(err.message);
    } finally {
        client.release();
    }
})

router.post("/:id/withdraw", async (req,res) => {
    const { id } = req.params;
    const { amount, reference, note } = req.body;
    const client = await pool.connect();
    
    try {
        await client.query("BEGIN");
        const accountRes = await client.query("SELECT * FROM accounts WHERE id=$1 FOR UPDATE",[id]);
        
        const account = accountRes.rows[0];
        if (!account) return res.status(404).send("not found");
        if (account.status != "active") return res.status(400).send("not active");
        if (account.balance < amount) return res.status(400).send("empty balacnce");

        await client.query("UPDATE accounts SET balance=balance-$1 WHERE id=$2",[amount,id]);
        await client.query("INSERT INTO transactions (type,from_account_id,amount,reference,note) VALUES ('withdraw',$1,$2,$3,$4)",
            [id,amount,reference,note])

        await client.query("INSERT INTO audit_logs (action,meta) VALUES ('withdraw',$1)",
            [JSON.stringify({accountId:id,amount,reference,note})])

        await client.query("COMMIT");
        res.json({ success:true });
    } catch(err) {
        await client.query("ROLLBACK");
        res.status(400).send(err.message);
    } finally {
        client.release();
    }
})

module.exports = router;
