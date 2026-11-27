const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const dbPath = path.join(__dirname, 'supermarket.db');
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Failed to open database:', err.message);
    } else {
        console.log('Connected to SQLite database at:', dbPath);
    }
});

// Configure SQLite for high performance and integrity
db.serialize(() => {
    db.run('PRAGMA foreign_keys = ON');
    db.run('PRAGMA journal_mode = WAL');
    db.run('PRAGMA synchronous = NORMAL');
});

// Initialize Schema
function initSchema() {
    return new Promise((resolve, reject) => {
        const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf-8');
        db.exec(schemaSql, (err) => {
            if (err) {
                console.error('Error initializing schema:', err);
                reject(err);
            } else {
                // Ensure optional columns exist on existing DBs safely
                db.run("ALTER TABLE purchases ADD COLUMN status TEXT DEFAULT 'completed'", () => {});
                console.log('Database schema initialized successfully');
                resolve();
            }
        });
    });
}

// Async database helpers
function get(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.get(sql, params, (err, row) => {
            if (err) reject(err);
            else resolve(row);
        });
    });
}

function all(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.all(sql, params, (err, rows) => {
            if (err) reject(err);
            else resolve(rows || []);
        });
    });
}

function run(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.run(sql, params, function(err) {
            if (err) reject(err);
            else resolve({ lastID: this.lastID, changes: this.changes });
        });
    });
}

// Transaction execution wrapper
async function transaction(callback) {
    await run('BEGIN IMMEDIATE TRANSACTION');
    try {
        const result = await callback({ get, all, run });
        await run('COMMIT');
        return result;
    } catch (error) {
        await run('ROLLBACK');
        throw error;
    }
}

// Audit Logger Helper
async function logAudit({ userId, action, entity, entityId, details, ip = null }) {
    try {
        const detailsStr = typeof details === 'object' ? JSON.stringify(details) : details;
        await run(
            `INSERT INTO audit_logs (user_id, action, entity, entity_id, details, ip_address)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [userId || null, action, entity, entityId || null, detailsStr || null, ip || null]
        );
    } catch (err) {
        console.error('Failed to write audit log:', err.message);
    }
}

// Cash Drawer / Vault Helper
async function recordCashMovement({ type, source, amount, referenceId = null, notes = null, userId = null }, runner = { get, run }) {
    const lastCashTx = await runner.get('SELECT balance_after FROM cash_transactions ORDER BY id DESC LIMIT 1');
    const currentBalance = lastCashTx ? lastCashTx.balance_after : 0.0;
    
    let newBalance = currentBalance;
    if (type === 'IN') {
        newBalance += Number(amount);
    } else if (type === 'OUT') {
        newBalance -= Number(amount);
    }

    const res = await runner.run(
        `INSERT INTO cash_transactions (transaction_type, source, amount, balance_after, reference_id, notes, user_id)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [type, source, Number(amount), newBalance, referenceId, notes, userId]
    );

    return { transactionId: res.lastID, balanceAfter: newBalance };
}

module.exports = {
    db,
    initSchema,
    get,
    all,
    run,
    transaction,
    logAudit,
    recordCashMovement
};
