# Azure Database Migration Guide

This directory contains scripts to migrate your local Mana Nexus data to Azure PostgreSQL and Azure Cosmos DB (MongoDB API).

## Overview

Three migration scripts work together to populate your Azure databases:

1. **export-local-data.ts** - Exports data from local PostgreSQL and MongoDB
2. **migrate-postgres-to-azure.ts** - Imports card data to Azure PostgreSQL (renamed from migrate-to-azure.ts)
3. **migrate-mongo-to-azure.ts** - Imports user/deck data to Azure Cosmos DB

## Prerequisites

### 1. Azure Resources Created

Ensure you have created these Azure resources (see `../AZURE_SETUP.md`):

- ✅ Azure PostgreSQL Flexible Server
  - Server: `mana-nexus-db.postgres.database.azure.com`
  - Database: `MTGupdated`
  - Username: `mikirog`
  - Password: `YOUR_PASSWORD_HERE`

- ✅ Azure Cosmos DB (MongoDB API)
  - Account: `mana-nexus-cosmos`
  - Connection string: Get from Azure Portal → Cosmos DB → Connection String

### 2. Update Connection Strings

**For PostgreSQL** (already configured):
- The script uses credentials in `migrate-postgres-to-azure.ts`

**For MongoDB** (REQUIRED):
1. Open `migrate-mongo-to-azure.ts`
2. Find line 12: `const AZURE_MONGO_URI = ...`
3. Replace with YOUR connection string from Azure Portal:
   - Go to Azure Portal → Cosmos DB → Connection String
   - Copy PRIMARY CONNECTION STRING
   - Paste it in the script

### 3. Local Databases Running

- PostgreSQL: localhost:5432 with your card data
- MongoDB: Your Atlas cluster with user/deck data

## Quick Start

### Option A: Run All Steps Automatically (Recommended)

```bash
cd server
./migrate-all-to-azure.sh
```

This script will:
1. Export all local data
2. Import to Azure PostgreSQL
3. Import to Azure Cosmos DB
4. Show verification stats

### Option B: Run Steps Manually

```bash
cd server

# Step 1: Export local data
npx tsx export-local-data.ts

# Step 2: Migrate PostgreSQL data to Azure
npx tsx migrate-postgres-to-azure.ts

# Step 3: Migrate MongoDB data to Azure (after updating connection string!)
npx tsx migrate-mongo-to-azure.ts
```

## What Gets Migrated

### PostgreSQL → Azure PostgreSQL
- ✅ Schema (tables, indexes, constraints)
- ✅ Lookup tables (colors, keywords, subtypes, formats, etc.) - FULL
- ✅ Card data (**500 cards** - for testing/demo)
- ✅ Sets (full list)
- ✅ Editions (for the 500 cards)
- ✅ Card faces (for multi-faced cards in the 500)
- ✅ Color identities (for the 500 cards)
- ✅ Legalities (for the 500 cards)

### MongoDB → Azure Cosmos DB
- ✅ Users (with hashed passwords)
- ✅ Decks (all user decks)
- ✅ Notifications
- ✅ Activity logs

## File Structure

```
server/
├── export-local-data.ts           # Export from local DBs
├── migrate-postgres-to-azure.ts   # Import to Azure PostgreSQL
├── migrate-mongo-to-azure.ts      # Import to Azure Cosmos DB
├── migrate-all-to-azure.sh        # Run all three scripts
└── MIGRATION_README.md            # This file
```

## Exported Files Location

Data is exported to: `/tmp/mana-export/`

Files created:
```
/tmp/mana-export/
├── schema.sql                 # PostgreSQL schema
├── color.json
├── keyword.json
├── subtype.json
├── format.json
├── legality_status.json
├── platform.json
├── set.json
├── card.json                  # ~90,000 cards
├── card_face.json
├── card_coloridentity.json
├── card_legality_pivot.json
├── edition.json
├── users.json                 # User accounts
├── decks.json                 # User decks
├── notifications.json
└── activityLogs.json
```

## Troubleshooting

### PostgreSQL Connection Issues

```bash
# Test connection
npx tsx -e "
import { Sequelize } from 'sequelize';
const seq = new Sequelize({
  host: 'mana-nexus-db.postgres.database.azure.com',
  port: 5432,
  database: 'MTGupdated',
  username: 'mikirog',
  password: process.env.DB_PASSWORD || 'YOUR_PASSWORD_HERE',
  dialect: 'postgres',
  dialectOptions: { ssl: { require: true, rejectUnauthorized: false } }
});
seq.authenticate().then(() => console.log('✅ Connected')).catch(console.error);
"
```

**Common fixes:**
- Enable "Allow access to Azure services" in Azure Portal → PostgreSQL → Networking
- Add your IP address to firewall rules
- Check credentials are correct

### MongoDB Connection Issues

```bash
# Test connection (after updating AZURE_MONGO_URI in the command)
npx tsx -e "
import mongoose from 'mongoose';
const uri = 'YOUR_CONNECTION_STRING_HERE';
mongoose.connect(uri).then(() => console.log('✅ Connected')).catch(console.error);
"
```

**Common fixes:**
- Update `AZURE_MONGO_URI` in `migrate-mongo-to-azure.ts`
- Enable "All networks" in Azure Portal → Cosmos DB → Networking
- Check connection string includes `ssl=true`

### Export Issues

If export fails:
1. Check local PostgreSQL is running: `pg_isready -h localhost -p 5432`
2. Check MongoDB connection: Test with MongoDB Compass
3. Verify credentials in export script match your local setup

## Verification

After migration, verify data was imported:

### PostgreSQL
```bash
# Connect to Azure PostgreSQL
psql "host=mana-nexus-db.postgres.database.azure.com port=5432 dbname=MTGupdated user=mikirog password=YOUR_PASSWORD_HERE sslmode=require"

# Check counts
SELECT COUNT(*) FROM card;
SELECT COUNT(*) FROM set;
SELECT COUNT(*) FROM edition;
```

### MongoDB
```bash
# Use MongoDB Compass or CLI
# Connection string from Azure Portal

# In mongo shell:
use MANAdb
db.MANAusers.countDocuments()
db.MANAdecks.countDocuments()
```

## Security Notes

⚠️ **IMPORTANT**: 
- Never commit files with production credentials
- The scripts include your database passwords - keep them secure
- Consider using environment variables for production
- User passwords are already bcrypt hashed - safe to migrate

## Next Steps

After successful migration:

1. ✅ Update Azure App Service environment variables:
   ```
   DB_HOST=mana-nexus-db.postgres.database.azure.com
   DB_PORT=5432
   DB_NAME=MTGupdated
   DB_USER=mikirog
   DB_PASSWORD=YOUR_PASSWORD_HERE
   MONGO_URI=<your-cosmos-connection-string>
   ```

2. ✅ Deploy application to Azure App Service

3. ✅ Test the deployed app

## Support

If you encounter issues:
1. Check the troubleshooting section above
2. Review Azure Portal logs (App Service → Log Stream)
3. Check `/tmp/mana-export/` files were created correctly
4. Verify both Azure databases are running

---

**Created**: March 2026  
**For**: Mana Nexus Azure Deployment
