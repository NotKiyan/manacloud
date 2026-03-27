/**
 * Migration script to import MongoDB data to Azure Cosmos DB
 * Run with: npx tsx migrate-mongo-to-azure.ts
 * 
 * Prerequisites: Run export-local-data.ts first
 */

import mongoose from 'mongoose';
import * as fs from 'fs';
import * as path from 'path';

// Azure Cosmos DB connection (MongoDB API)
const AZURE_MONGO_URI = process.env.AZURE_MONGO_URI || 'YOUR_AZURE_COSMOS_DB_CONNECTION_STRING';

async function loadJson(filename: string): Promise<any[]> {
    const filepath = `/tmp/mana-export/${filename}`;
    if (!fs.existsSync(filepath)) {
        console.log(`  ⚠️  File not found: ${filename}`);
        return [];
    }
    const content = fs.readFileSync(filepath, 'utf-8').trim();
    if (!content || content === 'null' || content === '[]') return [];
    return JSON.parse(content);
}

async function runMigration() {
    console.log('═══════════════════════════════════════════════');
    console.log('   Mana Nexus - MongoDB Azure Migration');
    console.log('═══════════════════════════════════════════════\n');
    
    console.log('Testing Azure Cosmos DB connection...\n');
    
    try {
        await mongoose.connect(AZURE_MONGO_URI);
        console.log('✅ Connected to Azure Cosmos DB\n');
    } catch (error) {
        console.error('❌ Failed to connect to Azure Cosmos DB:', error);
        console.log('\n⚠️  Make sure to:');
        console.log('   1. Replace AZURE_MONGO_URI with your connection string');
        console.log('   2. Enable "All networks" in Cosmos DB Networking settings');
        console.log('   3. Check your Cosmos DB is running\n');
        process.exit(1);
    }

    // Import users
    console.log('📦 Importing users...');
    const users = await loadJson('users.json');
    
    if (users.length > 0) {
        const UserCollection = mongoose.connection.collection('MANAusers');
        
        // Clear existing data (optional - comment out to preserve existing data)
        // await UserCollection.deleteMany({});
        
        try {
            // Insert users one by one to handle duplicates
            let userCount = 0;
            for (const user of users) {
                try {
                    // Check if user exists by username
                    const existing = await UserCollection.findOne({ username: user.username });
                    if (!existing) {
                        await UserCollection.insertOne(user);
                        userCount++;
                    } else {
                        console.log(`  ⏭️  Skipping existing user: ${user.username}`);
                    }
                } catch (error: any) {
                    if (!error.message?.includes('duplicate key')) {
                        console.log(`  ⚠️  Error inserting user: ${error.message}`);
                    }
                }
            }
            console.log(`  ✅ users: ${userCount} new rows inserted\n`);
        } catch (error: any) {
            console.log(`  ⚠️  Error: ${error.message}\n`);
        }
    } else {
        console.log('  ⏭️  No users to import\n');
    }

    // Import decks
    console.log('📦 Importing decks...');
    const decks = await loadJson('decks.json');
    
    if (decks.length > 0) {
        const DeckCollection = mongoose.connection.collection('MANAdecks');
        
        // Clear existing data (optional)
        // await DeckCollection.deleteMany({});
        
        try {
            let deckCount = 0;
            for (const deck of decks) {
                try {
                    // Check if deck exists by name and userId
                    const existing = await DeckCollection.findOne({ 
                        name: deck.name, 
                        userId: deck.userId 
                    });
                    if (!existing) {
                        await DeckCollection.insertOne(deck);
                        deckCount++;
                    } else {
                        console.log(`  ⏭️  Skipping existing deck: ${deck.name}`);
                    }
                } catch (error: any) {
                    if (!error.message?.includes('duplicate key')) {
                        console.log(`  ⚠️  Error inserting deck: ${error.message}`);
                    }
                }
            }
            console.log(`  ✅ decks: ${deckCount} new rows inserted\n`);
        } catch (error: any) {
            console.log(`  ⚠️  Error: ${error.message}\n`);
        }
    } else {
        console.log('  ⏭️  No decks to import\n');
    }

    // Import notifications
    console.log('📦 Importing notifications...');
    const notifications = await loadJson('notifications.json');
    
    if (notifications.length > 0) {
        const NotificationCollection = mongoose.connection.collection('MANAnotifications');
        
        try {
            let notifCount = 0;
            for (const notif of notifications) {
                try {
                    await NotificationCollection.insertOne(notif);
                    notifCount++;
                } catch (error: any) {
                    if (!error.message?.includes('duplicate key')) {
                        console.log(`  ⚠️  Error inserting notification: ${error.message}`);
                    }
                }
            }
            console.log(`  ✅ notifications: ${notifCount} rows inserted\n`);
        } catch (error: any) {
            console.log(`  ⚠️  Error: ${error.message}\n`);
        }
    } else {
        console.log('  ⏭️  No notifications to import\n');
    }

    // Import activity logs
    console.log('📦 Importing activity logs...');
    const logs = await loadJson('activityLogs.json');
    
    if (logs.length > 0) {
        const LogCollection = mongoose.connection.collection('MANAactivityLogs');
        
        try {
            let logCount = 0;
            for (const log of logs) {
                try {
                    await LogCollection.insertOne(log);
                    logCount++;
                } catch (error: any) {
                    if (!error.message?.includes('duplicate key')) {
                        console.log(`  ⚠️  Error inserting log: ${error.message}`);
                    }
                }
            }
            console.log(`  ✅ activityLogs: ${logCount} rows inserted\n`);
        } catch (error: any) {
            console.log(`  ⚠️  Error: ${error.message}\n`);
        }
    } else {
        console.log('  ⏭️  No activity logs to import\n');
    }

    console.log('🎉 MongoDB migration complete!');
    
    // Verify
    console.log('\n📊 Verification:');
    const userCount = await mongoose.connection.collection('MANAusers').countDocuments();
    const deckCount = await mongoose.connection.collection('MANAdecks').countDocuments();
    console.log(`  Users: ${userCount}`);
    console.log(`  Decks: ${deckCount}`);
    
    await mongoose.connection.close();
    
    console.log('\n═══════════════════════════════════════════════');
    console.log('   All migrations complete! 🎉');
    console.log('═══════════════════════════════════════════════\n');
}

runMigration().catch(console.error);
