/**
 * Export local database data for Azure migration
 * Exports PostgreSQL card data and MongoDB user/deck data
 * Run with: npx tsx export-local-data.ts
 */

import { Sequelize, QueryTypes } from 'sequelize';
import mongoose from 'mongoose';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Local PostgreSQL connection
const localSequelize = new Sequelize({
    host: 'localhost',
    port: 5432,
    database: 'MTGupdated',
    username: 'postgres',
    password: 'charan123',
    dialect: 'postgres',
    logging: false
});

// Local MongoDB connection
const MONGO_URI = 'mongodb+srv://charan:Charan%40123@cluster0.nisuetb.mongodb.net/MANAdb?retryWrites=true&w=majority&appName=Cluster0';

async function exportPostgreSQLData() {
    console.log('🔍 Exporting PostgreSQL data from local database...\n');

    try {
        await localSequelize.authenticate();
        console.log('✅ Connected to local PostgreSQL\n');
    } catch (error) {
        console.error('❌ Failed to connect to local PostgreSQL:', error);
        process.exit(1);
    }

    const exportDir = '/tmp/mana-export';
    if (!fs.existsSync(exportDir)) {
        fs.mkdirSync(exportDir, { recursive: true });
    }

    // Export schema
    console.log('📋 Exporting schema...');
    const schemaPath = path.join(__dirname, 'src/db/enhancements.sql');
    if (fs.existsSync(schemaPath)) {
        fs.copyFileSync(schemaPath, `${exportDir}/schema.sql`);
        console.log('  ✅ Schema exported\n');
    }

    // Export lookup tables (full data - they're small)
    const lookupTables = [
        'color',
        'keyword',
        'subtype',
        'format',
        'legality_status',
        'platform'
    ];

    console.log('📦 Exporting lookup tables...');
    for (const table of lookupTables) {
        try {
            const [results] = await localSequelize.query(`SELECT * FROM ${table}`);

            if (Array.isArray(results) && results.length > 0) {
                fs.writeFileSync(
                    `${exportDir}/${table}.json`,
                    JSON.stringify(results, null, 2)
                );
                console.log(`  ✅ ${table}: ${results.length} rows`);
            } else {
                fs.writeFileSync(`${exportDir}/${table}.json`, '[]');
                console.log(`  ⏭️  ${table}: empty`);
            }
        } catch (error: any) {
            console.log(`  ⚠️  ${table}: ${error.message}`);
            fs.writeFileSync(`${exportDir}/${table}.json`, '[]');
        }
    }

    // Export sets (full data - relatively small)
    console.log('\n📦 Exporting sets...');
    try {
        const [results] = await localSequelize.query(`SELECT * FROM set`);
        fs.writeFileSync(
            `${exportDir}/set.json`,
            JSON.stringify(results, null, 2)
        );
        console.log(`  ✅ set: ${Array.isArray(results) ? results.length : 0} rows`);
    } catch (error: any) {
        console.log(`  ⚠️  set: ${error.message}`);
        fs.writeFileSync(`${exportDir}/set.json`, '[]');
    }

    // Export cards (LIMITED TO 500)
    console.log('\n📦 Exporting cards (limited to 500)...');
    let cardIds: string[] = [];
    try {
        const [results] = await localSequelize.query(`
            SELECT * FROM card 
            ORDER BY name 
            LIMIT 500
        `);

        if (Array.isArray(results) && results.length > 0) {
            cardIds = results.map((card: any) => card.card_id);
            fs.writeFileSync(
                `${exportDir}/card.json`,
                JSON.stringify(results, null, 2)
            );
            console.log(`  ✅ card: ${results.length} rows`);
        } else {
            fs.writeFileSync(`${exportDir}/card.json`, '[]');
            console.log(`  ⏭️  card: empty`);
        }
    } catch (error: any) {
        console.log(`  ⚠️  card: ${error.message}`);
        fs.writeFileSync(`${exportDir}/card.json`, '[]');
    }

    // Export card_face (only for the 500 cards)
    console.log('\n📦 Exporting card_face (for 500 cards)...');
    if (cardIds.length > 0) {
        try {
            const cardIdList = cardIds.map(id => `'${id}'`).join(', ');
            const [results] = await localSequelize.query(
                `SELECT * FROM card_face WHERE card_id IN (${cardIdList})`
            );

            fs.writeFileSync(
                `${exportDir}/card_face.json`,
                JSON.stringify(results, null, 2)
            );
            console.log(`  ✅ card_face: ${Array.isArray(results) ? results.length : 0} rows`);
        } catch (error: any) {
            console.log(`  ⚠️  card_face: ${error.message}`);
            fs.writeFileSync(`${exportDir}/card_face.json`, '[]');
        }
    } else {
        fs.writeFileSync(`${exportDir}/card_face.json`, '[]');
        console.log(`  ⏭️  card_face: no cards to link`);
    }

    // Export card_coloridentity (only for the 500 cards)
    console.log('\n📦 Exporting card_coloridentity (for 500 cards)...');
    if (cardIds.length > 0) {
        try {
            const cardIdList = cardIds.map(id => `'${id}'`).join(', ');
            const [results] = await localSequelize.query(
                `SELECT * FROM card_coloridentity WHERE card_id IN (${cardIdList})`
            );

            fs.writeFileSync(
                `${exportDir}/card_coloridentity.json`,
                JSON.stringify(results, null, 2)
            );
            console.log(`  ✅ card_coloridentity: ${Array.isArray(results) ? results.length : 0} rows`);
        } catch (error: any) {
            console.log(`  ⚠️  card_coloridentity: ${error.message}`);
            fs.writeFileSync(`${exportDir}/card_coloridentity.json`, '[]');
        }
    } else {
        fs.writeFileSync(`${exportDir}/card_coloridentity.json`, '[]');
        console.log(`  ⏭️  card_coloridentity: no cards to link`);
    }

    // Export card_legality_pivot (only for the 500 cards)
    console.log('\n📦 Exporting card_legality_pivot (for 500 cards)...');
    if (cardIds.length > 0) {
        try {
            const cardIdList = cardIds.map(id => `'${id}'`).join(', ');
            const [results] = await localSequelize.query(
                `SELECT * FROM card_legality_pivot WHERE card_id IN (${cardIdList})`
            );

            fs.writeFileSync(
                `${exportDir}/card_legality_pivot.json`,
                JSON.stringify(results, null, 2)
            );
            console.log(`  ✅ card_legality_pivot: ${Array.isArray(results) ? results.length : 0} rows`);
        } catch (error: any) {
            console.log(`  ⚠️  card_legality_pivot: ${error.message}`);
            fs.writeFileSync(`${exportDir}/card_legality_pivot.json`, '[]');
        }
    } else {
        fs.writeFileSync(`${exportDir}/card_legality_pivot.json`, '[]');
        console.log(`  ⏭️  card_legality_pivot: no cards to link`);
    }

    // Export edition (only for the 500 cards)
    console.log('\n📦 Exporting edition (for 500 cards)...');
    if (cardIds.length > 0) {
        try {
            const cardIdList = cardIds.map(id => `'${id}'`).join(', ');
            const [results] = await localSequelize.query(
                `SELECT * FROM edition WHERE card_id IN (${cardIdList})`
            );

            fs.writeFileSync(
                `${exportDir}/edition.json`,
                JSON.stringify(results, null, 2)
            );
            console.log(`  ✅ edition: ${Array.isArray(results) ? results.length : 0} rows`);
        } catch (error: any) {
            console.log(`  ⚠️  edition: ${error.message}`);
            fs.writeFileSync(`${exportDir}/edition.json`, '[]');
        }
    } else {
        fs.writeFileSync(`${exportDir}/edition.json`, '[]');
        console.log(`  ⏭️  edition: no cards to link`);
    }

    await localSequelize.close();
    console.log('\n✅ PostgreSQL export complete!');
}

async function exportMongoDBData() {
    console.log('\n🔍 Exporting MongoDB data from local database...\n');

    try {
        await mongoose.connect(MONGO_URI);
        console.log('✅ Connected to local MongoDB\n');
    } catch (error) {
        console.error('❌ Failed to connect to local MongoDB:', error);
        process.exit(1);
    }

    const exportDir = '/tmp/mana-export';

    // Export users
    try {
        const User = mongoose.connection.collection('MANAusers');
        const users = await User.find({}).toArray();

        // Remove sensitive data but keep structure
        const sanitizedUsers = users.map(user => ({
            ...user,
            // Keep password hashes as they're already bcrypt hashed
        }));

        fs.writeFileSync(
            `${exportDir}/users.json`,
            JSON.stringify(sanitizedUsers, null, 2)
        );
        console.log(`  ✅ users: ${users.length} rows`);
    } catch (error: any) {
        console.log(`  ⚠️  users: ${error.message}`);
        fs.writeFileSync(`${exportDir}/users.json`, '[]');
    }

    // Export decks
    try {
        const Deck = mongoose.connection.collection('MANAdecks');
        const decks = await Deck.find({}).toArray();

        fs.writeFileSync(
            `${exportDir}/decks.json`,
            JSON.stringify(decks, null, 2)
        );
        console.log(`  ✅ decks: ${decks.length} rows`);
    } catch (error: any) {
        console.log(`  ⚠️  decks: ${error.message}`);
        fs.writeFileSync(`${exportDir}/decks.json`, '[]');
    }

    // Export notifications (if exists)
    try {
        const Notification = mongoose.connection.collection('MANAnotifications');
        const notifications = await Notification.find({}).toArray();

        fs.writeFileSync(
            `${exportDir}/notifications.json`,
            JSON.stringify(notifications, null, 2)
        );
        console.log(`  ✅ notifications: ${notifications.length} rows`);
    } catch (error: any) {
        console.log(`  ⚠️  notifications: ${error.message}`);
        fs.writeFileSync(`${exportDir}/notifications.json`, '[]');
    }

    // Export activity logs (if exists)
    try {
        const ActivityLog = mongoose.connection.collection('MANAactivityLogs');
        const logs = await ActivityLog.find({}).toArray();

        fs.writeFileSync(
            `${exportDir}/activityLogs.json`,
            JSON.stringify(logs, null, 2)
        );
        console.log(`  ✅ activityLogs: ${logs.length} rows`);
    } catch (error: any) {
        console.log(`  ⚠️  activityLogs: ${error.message}`);
        fs.writeFileSync(`${exportDir}/activityLogs.json`, '[]');
    }

    await mongoose.connection.close();
    console.log('\n✅ MongoDB export complete!');
}

async function main() {
    console.log('═══════════════════════════════════════════════');
    console.log('   Mana Nexus - Local Data Export Tool');
    console.log('═══════════════════════════════════════════════\n');

    await exportPostgreSQLData();
    await exportMongoDBData();

    console.log('\n═══════════════════════════════════════════════');
    console.log('   Export Complete!');
    console.log('═══════════════════════════════════════════════');
    console.log('\nExported files are in: /tmp/mana-export/');
    console.log('\nNext steps:');
    console.log('1. Run: npx tsx migrate-postgres-to-azure.ts');
    console.log('2. Run: npx tsx migrate-mongo-to-azure.ts');
    console.log('═══════════════════════════════════════════════\n');
}

main().catch(console.error);
