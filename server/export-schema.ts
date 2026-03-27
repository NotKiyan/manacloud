import { Sequelize, QueryTypes } from 'sequelize';
import * as fs from 'fs';

async function exportSchema() {
    const localSequelize = new Sequelize({
        host: 'localhost',
        port: 5432,
        database: 'MTGupdated',
        username: 'postgres',
        password: 'charan123',
        dialect: 'postgres',
        logging: false
    });

    try {
        console.log('🔍 Diagnostic: Checking database connection and schemas...');
        const schemas: any[] = await localSequelize.query("SELECT schema_name FROM information_schema.schemata", { type: QueryTypes.SELECT });
        console.log('  Available schemas:', schemas.map(s => s.schema_name).join(', '));

        const allTables: any[] = await localSequelize.query(
            "SELECT table_schema, table_name FROM information_schema.tables WHERE table_type = 'BASE TABLE' AND table_schema NOT IN ('information_schema', 'pg_catalog')",
            { type: QueryTypes.SELECT }
        );
        console.log(`  Found ${allTables.length} total tables across all schemas.`);

        const tables = allTables.filter(t => t.table_schema === 'public' || t.TABLE_SCHEMA === 'public');
        console.log(`  Processing ${tables.length} tables in 'public' schema.`);

        let schemaSql = '-- MANA NEXUS - PHYSICAL SCHEMA EXPORT\n\n';

        for (const tableObj of tables) {
            const table_name = tableObj.table_name || tableObj.TABLE_NAME;
            const table_schema = tableObj.table_schema || tableObj.TABLE_SCHEMA;

            console.log(`  - Extracting: ${table_schema}.${table_name}`);

            const columns: any[] = await localSequelize.query(
                `SELECT column_name, data_type, character_maximum_length, is_nullable, column_default 
                 FROM information_schema.columns 
                 WHERE table_name = '${table_name}' AND table_schema = '${table_schema}' 
                 ORDER BY ordinal_position`,
                { type: QueryTypes.SELECT }
            );

            schemaSql += `-- Table: ${table_name}\n`;
            schemaSql += `CREATE TABLE IF NOT EXISTS "${table_name}" (\n`;

            const columnDefs = columns.map(col => {
                const name = col.column_name || col.COLUMN_NAME;
                const type = col.data_type || col.DATA_TYPE;
                const len = col.character_maximum_length || col.CHARACTER_MAXIMUM_LENGTH;
                const nullable = col.is_nullable || col.IS_NULLABLE;
                const defVal = col.column_default || col.COLUMN_DEFAULT;

                let line = `    "${name}" ${type}`;
                if (len && (type.includes('char') || type.includes('varchar'))) line += `(${len})`;
                if (nullable === 'NO') line += ' NOT NULL';

                if (defVal) {
                    if (defVal.includes('nextval')) {
                        line = line.replace(type, 'SERIAL');
                    } else if (!defVal.includes('NULL')) {
                        line += ` DEFAULT ${defVal}`;
                    }
                }
                return line;
            });

            // Primary Keys
            const pks: any[] = await localSequelize.query(
                `SELECT kcu.column_name 
                 FROM information_schema.table_constraints tc 
                 JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name 
                 WHERE tc.table_name = '${table_name}' AND tc.table_schema = '${table_schema}' AND tc.constraint_type = 'PRIMARY KEY'`,
                { type: QueryTypes.SELECT }
            );

            if (pks.length > 0) {
                columnDefs.push(`    PRIMARY KEY ("${pks.map(p => p.column_name || (p as any).COLUMN_NAME).join('", "')}")`);
            }

            schemaSql += columnDefs.join(',\n');
            schemaSql += `\n);\n\n`;
        }

        fs.writeFileSync('/tmp/mana-export/full_schema.sql', schemaSql);
        fs.writeFileSync('azure_tables.sql', schemaSql); // Also save locally for easy access
        console.log('✅ Schema successfully exported to azure_tables.sql');

    } catch (error) {
        console.error('❌ Error during schema extraction:', error);
    } finally {
        await localSequelize.close();
    }
}

exportSchema();
