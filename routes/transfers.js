const pool = require("../utils/db.js");
const express = require("express");
const router = express.Router();

router.post("/", async (req,res) => {
    const { fromAccountId, toAccountId, amount, reference, note } = req.body;
    if (fromAccountId == toAccountId) return res.status(400).send("cant transfer to yourself"); 
    
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const fromAccRes = await client.query("SELECT * FROM accounts WHERE id=$1 FOR UPDATE",[fromAccountId]);
       
        const toAccRes = await client.query("SELECT * FROM accounts WHERE id=$1 FOR UPDATE",[toAccountId]);
       
        const fromAcc = fromAccRes.rows[0];
        const toAcc = toAccRes.rows[0]
        if (!fromAcc || !toAcc) return res.status(404).send("not found");
        if (fromAcc.status != "active" || toAcc.status != "active") return res.status(400).send("account not active")
        
         if (fromAcc.balance < amount) return res.status(400).send("broke");

        await client.query("UPDATE accounts SET balance=balance-$1 WHERE id=$2",[amount,fromAccountId]);
        await client.query("UPDATE accounts SET balance=balance+$1 WHERE id=$2",[amount,toAccountId]);
        
        await client.query("INSERT INTO transactions (type,from_account_id,to_account_id,amount,reference,note) VALUES ('transfer',$1,$2,$3,$4,$5)",
            [fromAccountId,toAccountId,amount,reference,note])

        await client.query("INSERT INTO audit_logs (action,meta) VALUES ('transfer',$1)",
            [JSON.stringify({fromAccountId,toAccountId,amount,reference,note})]);

        await client.query("COMMIT");
        res.json({ success:true })
    } catch(err) {
        await client.query("ROLLBACK");
        res.status(400).send(err.message);
    } finally {
        client.release();
    }
})

module.exports = router;
