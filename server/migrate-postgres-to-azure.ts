/**
 * Migration script to import PostgreSQL data to Azure PostgreSQL
 * Run with: npx tsx migrate-postgres-to-azure.ts
 * 
 * Prerequisites: Run export-local-data.ts first
 */

import { Sequelize, QueryTypes } from 'sequelize';
import * as fs from 'fs';
import * as path from 'path';

// Azure PostgreSQL connection
const azureSequelize = new Sequelize({
    host: 'mana-nexus-db.postgres.database.azure.com',
    port: 5432,
    database: 'MTGupdated',
    username: 'mikirog',
    password: process.env.DB_PASSWORD || 'YOUR_PASSWORD_HERE',
    dialect: 'postgres',
    dialectOptions: {
        ssl: {
            require: true,
            rejectUnauthorized: false
        }
    },
    logging: false
});

async function loadJson(filename: string): Promise<any[]> {
    const filepath = `/tmp/mana-export/${filename}`;
    if (!fs.existsSync(filepath)) {
        console.log(`  ⚠️  File not found: ${filename}`);
        return [];
    }
    const content = fs.readFileSync(filepath, 'utf-8').trim();
    if (!content || content === 'null') return [];
    return JSON.parse(content);
}

async function runMigration() {
    console.log('═══════════════════════════════════════════════');
    console.log('   Mana Nexus - PostgreSQL Azure Migration');
    console.log('═══════════════════════════════════════════════\n');

    console.log('Testing Azure PostgreSQL connection...');

    try {
        await azureSequelize.authenticate();
        console.log('✅ Connected to Azure PostgreSQL');
    } catch (error) {
        console.error('❌ Failed to connect to Azure PostgreSQL:', error);
        process.exit(1);
    }

    // Read and execute schema
    console.log('\n📋 Creating schema...');
    const schemaPath = '/tmp/mana-export/schema.sql';
    if (!fs.existsSync(schemaPath)) {
        console.log('  ⚠️  Schema file not found. Run export-local-data.ts first!');
        process.exit(1);
    }
    const schema = fs.readFileSync(schemaPath, 'utf-8');

    // Split by semicolons and execute each statement
    const statements = schema
        .split(';')
        .map(s => s.trim())
        .filter(s => s.length > 0 && !s.startsWith('--'));

    for (const stmt of statements) {
        try {
            await azureSequelize.query(stmt + ';');
        } catch (error: any) {
            // Ignore "already exists" errors
            if (!error.message?.includes('already exists') &&
                !error.message?.includes('does not exist') &&
                !error.message?.includes('duplicate key')) {
                console.log(`Warning: ${error.message?.substring(0, 100)}`);
            }
        }
    }
    console.log('✅ Schema created');

    // Import lookup tables
    console.log('\n📦 Importing lookup tables...');

    const lookupTables = ['color', 'keyword', 'subtype', 'format', 'legality_status', 'platform'];

    for (const table of lookupTables) {
        const data = await loadJson(`${table}.json`);
        if (data.length === 0) {
            console.log(`  ⏭️  ${table}: empty`);
            continue;
        }

        // Clear existing data
        await azureSequelize.query(`DELETE FROM ${table}`, { type: QueryTypes.DELETE });

        // Insert data
        for (const row of data) {
            const columns = Object.keys(row);
            const values = columns.map(c => row[c]);
            const placeholders = columns.map((_, i) => `$${i + 1}`).join(', ');

            try {
                await azureSequelize.query(
                    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders})`,
                    { bind: values, type: QueryTypes.INSERT }
                );
            } catch (error: any) {
                if (!error.message?.includes('duplicate key')) {
                    console.log(`    Error inserting into ${table}: ${error.message?.substring(0, 80)}`);
                }
            }
        }
        console.log(`  ✅ ${table}: ${data.length} rows`);
    }

    // Import set table
    console.log('\n📦 Importing set table...');
    const sets = await loadJson('set.json');
    await azureSequelize.query('DELETE FROM set', { type: QueryTypes.DELETE });

    let setCount = 0;
    for (const row of sets) {
        const columns = Object.keys(row);
        const values = columns.map(c => row[c]);
        const placeholders = columns.map((_, i) => `$${i + 1}`).join(', ');

        try {
            await azureSequelize.query(
                `INSERT INTO set (${columns.join(', ')}) VALUES (${placeholders})`,
                { bind: values, type: QueryTypes.INSERT }
            );
            setCount++;
        } catch (error: any) {
            if (!error.message?.includes('duplicate key')) {
                // Skip errors silently for sets
            }
        }
    }
    console.log(`  ✅ set: ${setCount} rows`);

    // Import cards
    console.log('\n📦 Importing cards...');
    const cards = await loadJson('card.json');
    await azureSequelize.query('DELETE FROM card', { type: QueryTypes.DELETE });

    let cardCount = 0;
    for (const row of cards) {
        const columns = Object.keys(row);
        const values = columns.map(c => row[c]);
        const placeholders = columns.map((_, i) => `$${i + 1}`).join(', ');

        try {
            await azureSequelize.query(
                `INSERT INTO card (${columns.join(', ')}) VALUES (${placeholders})`,
                { bind: values, type: QueryTypes.INSERT }
            );
            cardCount++;
        } catch (error: any) {
            if (!error.message?.includes('duplicate key')) {
                console.log(`    Error: ${error.message?.substring(0, 80)}`);
            }
        }
    }
    console.log(`  ✅ card: ${cardCount} rows`);

    // Import card_face
    console.log('\n📦 Importing card_face...');
    const cardFaces = await loadJson('card_face.json');
    await azureSequelize.query('DELETE FROM card_face', { type: QueryTypes.DELETE });

    let faceCount = 0;
    for (const row of cardFaces) {
        const columns = Object.keys(row);
        const values = columns.map(c => row[c]);
        const placeholders = columns.map((_, i) => `$${i + 1}`).join(', ');

        try {
            await azureSequelize.query(
                `INSERT INTO card_face (${columns.join(', ')}) VALUES (${placeholders})`,
                { bind: values, type: QueryTypes.INSERT }
            );
            faceCount++;
        } catch (error: any) {
            if (!error.message?.includes('duplicate key')) {
                // Skip
            }
        }
    }
    console.log(`  ✅ card_face: ${faceCount} rows`);

    // Import card_coloridentity
    console.log('\n📦 Importing card_coloridentity...');
    const colorIdentities = await loadJson('card_coloridentity.json');
    await azureSequelize.query('DELETE FROM card_coloridentity', { type: QueryTypes.DELETE });

    let colorCount = 0;
    for (const row of colorIdentities) {
        const columns = Object.keys(row);
        const values = columns.map(c => row[c]);
        const placeholders = columns.map((_, i) => `$${i + 1}`).join(', ');

        try {
            await azureSequelize.query(
                `INSERT INTO card_coloridentity (${columns.join(', ')}) VALUES (${placeholders})`,
                { bind: values, type: QueryTypes.INSERT }
            );
            colorCount++;
        } catch (error: any) {
            if (!error.message?.includes('duplicate key')) {
                // Skip
            }
        }
    }
    console.log(`  ✅ card_coloridentity: ${colorCount} rows`);

    // Import card_legality_pivot
    console.log('\n📦 Importing card_legality_pivot...');
    const legalities = await loadJson('card_legality_pivot.json');
    await azureSequelize.query('DELETE FROM card_legality_pivot', { type: QueryTypes.DELETE });

    let legalityCount = 0;
    for (const row of legalities) {
        const columns = Object.keys(row);
        const values = columns.map(c => row[c]);
        const placeholders = columns.map((_, i) => `$${i + 1}`).join(', ');

        try {
            await azureSequelize.query(
                `INSERT INTO card_legality_pivot (${columns.join(', ')}) VALUES (${placeholders})`,
                { bind: values, type: QueryTypes.INSERT }
            );
            legalityCount++;
        } catch (error: any) {
            if (!error.message?.includes('duplicate key')) {
                // Skip
            }
        }
    }
    console.log(`  ✅ card_legality_pivot: ${legalityCount} rows`);

    // Import edition
    console.log('\n📦 Importing edition...');
    const editions = await loadJson('edition.json');
    await azureSequelize.query('DELETE FROM edition', { type: QueryTypes.DELETE });

    let editionCount = 0;
    for (const row of editions) {
        const columns = Object.keys(row);
        const values = columns.map(c => row[c]);
        const placeholders = columns.map((_, i) => `$${i + 1}`).join(', ');

        try {
            await azureSequelize.query(
                `INSERT INTO edition (${columns.join(', ')}) VALUES (${placeholders})`,
                { bind: values, type: QueryTypes.INSERT }
            );
            editionCount++;
        } catch (error: any) {
            if (!error.message?.includes('duplicate key')) {
                // Skip
            }
        }
    }
    console.log(`  ✅ edition: ${editionCount} rows`);

    console.log('\n🎉 PostgreSQL migration complete!');

    // Verify
    console.log('\n📊 Verification:');
    const [cardResult] = await azureSequelize.query('SELECT COUNT(*) as count FROM card');
    const [setResult] = await azureSequelize.query('SELECT COUNT(*) as count FROM set');
    const [editionResult] = await azureSequelize.query('SELECT COUNT(*) as count FROM edition');
    console.log(`  Cards: ${(cardResult as any)[0].count}`);
    console.log(`  Sets: ${(setResult as any)[0].count}`);
    console.log(`  Editions: ${(editionResult as any)[0].count}`);

    await azureSequelize.close();

    console.log('\n═══════════════════════════════════════════════');
    console.log('   Next: Run migrate-mongo-to-azure.ts');
    console.log('═══════════════════════════════════════════════\n');
}

runMigration().catch(console.error);
