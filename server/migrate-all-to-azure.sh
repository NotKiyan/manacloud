#!/bin/bash

# Master Azure Data Migration Script
# This script runs all three migration steps in sequence

set -e  # Exit on error

echo "════════════════════════════════════════════════"
echo "   Mana Nexus - Complete Azure Data Migration"
echo "════════════════════════════════════════════════"
echo ""

# Check if we're in the server directory
if [ ! -f "package.json" ]; then
    echo "❌ Error: Must run from server directory"
    echo "   cd server && ./migrate-all-to-azure.sh"
    exit 1
fi

echo "Step 1: Exporting local data..."
echo "────────────────────────────────────────────────"
npx tsx export-local-data.ts

if [ $? -ne 0 ]; then
    echo "❌ Export failed!"
    exit 1
fi

echo ""
read -p "Step 1 complete. Press Enter to continue to PostgreSQL migration..."

echo ""
echo "Step 2: Migrating PostgreSQL to Azure..."
echo "────────────────────────────────────────────────"
npx tsx migrate-postgres-to-azure.ts

if [ $? -ne 0 ]; then
    echo "❌ PostgreSQL migration failed!"
    exit 1
fi

echo ""
read -p "Step 2 complete. Press Enter to continue to MongoDB migration..."

echo ""
echo "Step 3: Migrating MongoDB to Azure Cosmos DB..."
echo "────────────────────────────────────────────────"
npx tsx migrate-mongo-to-azure.ts

if [ $? -ne 0 ]; then
    echo "❌ MongoDB migration failed!"
    exit 1
fi

echo ""
echo "════════════════════════════════════════════════"
echo "   ✅ ALL MIGRATIONS COMPLETE!"
echo "════════════════════════════════════════════════"
echo ""
echo "Your Azure databases are now populated with:"
echo "  • PostgreSQL: Card data, sets, editions"
echo "  • Cosmos DB: Users, decks, notifications"
echo ""
echo "Next steps:"
echo "  1. Update your Azure App Service environment variables"
echo "  2. Deploy your application to Azure"
echo "  3. Test the deployment"
echo ""
