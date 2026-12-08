import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

dotenv.config({ path: '.env.local' });

const prisma = new PrismaClient();

async function testConnection() {
  try {
    console.log('Attempting connection to database...');
    const result = await prisma.$queryRaw`SELECT 1 as connected`;
    console.log('✅ Database connection SUCCESSFUL:', result);

    const tables = await prisma.$queryRaw`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'`;
    console.log(`📊 Found ${tables.length} tables in public schema:`, tables.map(t => t.table_name).join(', ') || '(no tables yet)');

    await prisma.$disconnect();
    process.exit(0);
  } catch (err) {
    console.error('❌ Database connection FAILED:', err.message);
    await prisma.$disconnect();
    process.exit(1);
  }
}

testConnection();
