import * as fs from 'fs';
import * as path from 'path';

const exportDir = '/tmp/mana-export';
const outputFile = '/home/charan/Repos/mana base/server/migration_data.sql';

async function generate() {
    let sql = '-- MANA NEXUS AZURE MIGRATION DATA\n\n';

    // 1. Schema
    const schemaPath = '/tmp/mana-export/full_schema.sql';
    if (fs.existsSync(schemaPath)) {
        sql += '-- FULL SCHEMA (Physical Database Metadata)\n';
        sql += fs.readFileSync(schemaPath, 'utf-8') + '\n\n';
    }

    // 2. Enhancements (Triggers, Procs)
    const enhancementsPath = path.join(exportDir, 'schema.sql');
    if (fs.existsSync(enhancementsPath)) {
        sql += '-- ENHANCEMENTS (Triggers, Procedures)\n';
        sql += fs.readFileSync(enhancementsPath, 'utf-8') + '\n\n';
    }

    // Function to generate inserts
    const addInserts = (table: string, filename: string) => {
        const filePath = path.join(exportDir, filename);
        if (!fs.existsSync(filePath)) return;
        const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
        if (data.length === 0) return;

        sql += `-- DATA: ${table} (${data.length} rows)\n`;
        sql += `DELETE FROM "${table}";\n`; // Clear old data

        for (const row of data) {
            const columns = Object.keys(row).map(c => `"${c}"`).join(', ');
            const values = Object.values(row).map(v => {
                if (v === null) return 'NULL';
                if (typeof v === 'string') return `'${v.replace(/'/g, "''")}'`;
                if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
                if (Array.isArray(v)) return `'${JSON.stringify(v).replace(/'/g, "''")}'`;
                return v;
            }).join(', ');
            sql += `INSERT INTO "${table}" (${columns}) VALUES (${values});\n`;
        }
        sql += '\n';
    };

    // Lookup tables
    ['color', 'keyword', 'subtype', 'format', 'legality_status', 'platform'].forEach(t =>
        addInserts(t, `${t}.json`)
    );

    // Main tables
    addInserts('set', 'set.json');
    addInserts('card', 'card.json');
    addInserts('card_face', 'card_face.json');
    addInserts('card_coloridentity', 'card_coloridentity.json');
    addInserts('card_legality_pivot', 'card_legality_pivot.json');
    addInserts('edition', 'edition.json');

    fs.writeFileSync(outputFile, sql);
    console.log(`✅ Generated ${outputFile}`);
}

generate();
