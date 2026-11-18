import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config({ path: '.env.local' });

async function validateServices() {
  console.log('--- Checking Connected Services ---');

  // 1. Database
  console.log('1. Database URL:', process.env.DATABASE_URL ? 'Configured ✅' : 'Missing ❌');

  // 2. Supabase Storage & Client
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (supabaseUrl && supabaseKey) {
    try {
      const supabase = createClient(supabaseUrl, supabaseKey);
      const { data: buckets, error } = await supabase.storage.listBuckets();
      if (error) {
        console.log('2. Supabase Storage: Connection failed -', error.message);
      } else {
        const bucketNames = buckets.map(b => b.name).join(', ');
        console.log(`2. Supabase Storage: Connected ✅ (Buckets: ${bucketNames || 'none'})`);
      }
    } catch (e) {
      console.log('2. Supabase Storage: Error -', e.message);
    }
  } else {
    console.log('2. Supabase Storage: Missing URL or Key');
  }

  // 3. Clerk Authentication
  const clerkSecret = process.env.CLERK_SECRET_KEY;
  const clerkPublishable = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  if (clerkSecret && !clerkSecret.includes('your_clerk')) {
    try {
      const res = await fetch('https://api.clerk.com/v1/users?limit=1', {
        headers: { Authorization: `Bearer ${clerkSecret}` }
      });
      if (res.ok) {
        console.log('3. Clerk Auth: Validated Secret Key ✅');
      } else {
        console.log('3. Clerk Auth: API responded with status', res.status);
      }
    } catch (e) {
      console.log('3. Clerk Auth: Network error -', e.message);
    }
  } else {
    console.log('3. Clerk Auth: Key is placeholder or not configured');
  }

  // 4. OpenRouter / AI Providers
  const openRouterKey = process.env.OPENROUTER_API_KEY;
  if (openRouterKey && !openRouterKey.includes('your-openrouter')) {
    try {
      const res = await fetch('https://openrouter.ai/api/v1/auth/key', {
        headers: { Authorization: `Bearer ${openRouterKey}` }
      });
      if (res.ok) {
        const data = await res.json();
        console.log(`4. OpenRouter AI: Validated Key ✅ (Label: ${data.data?.label || 'Active'})`);
      } else {
        console.log('4. OpenRouter AI: API responded with status', res.status);
      }
    } catch (e) {
      console.log('4. OpenRouter AI: Network error -', e.message);
    }
  } else {
    console.log('4. OpenRouter AI: Placeholder or not configured');
  }

  // 5. OpenAI
  const openaiKey = process.env.OPENAI_API_KEY;
  if (openaiKey && !openaiKey.includes('sk-your-openai')) {
    try {
      const res = await fetch('https://api.openai.com/v1/models', {
        headers: { Authorization: `Bearer ${openaiKey}` }
      });
      if (res.ok) {
        console.log('5. OpenAI: Validated Key ✅');
      } else {
        console.log('5. OpenAI: API responded with status', res.status);
      }
    } catch (e) {
      console.log('5. OpenAI: Network error -', e.message);
    }
  } else {
    console.log('5. OpenAI: Placeholder or not configured');
  }

  // 6. Google Generative AI
  const googleKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (googleKey && !googleKey.includes('your-google')) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1/models?key=${googleKey}`);
      if (res.ok) {
        console.log('6. Google Gemini AI: Validated Key ✅');
      } else {
        console.log('6. Google Gemini AI: API responded with status', res.status);
      }
    } catch (e) {
      console.log('6. Google Gemini AI: Network error -', e.message);
    }
  } else {
    console.log('6. Google Gemini AI: Placeholder or not configured');
  }
}

validateServices();
