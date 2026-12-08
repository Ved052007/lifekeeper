import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

const GitHubCommitSchema = z.object({
  id: z.string().min(1).max(64),
  message: z.string().max(2000),
  author: z.object({
    name: z.string().max(200).optional(),
    username: z.string().max(200).optional(),
  }).optional(),
  url: z.string().url().max(500),
  added: z.array(z.string()).default([]),
  modified: z.array(z.string()).default([]),
  removed: z.array(z.string()).default([]),
});

const GitHubPushEventSchema = z.object({
  ref: z.string().min(1).max(300),
  repository: z.object({
    name: z.string().max(200),
    full_name: z.string().max(300),
    html_url: z.string().url().max(500).optional(),
  }),
  pusher: z.object({
    name: z.string().min(1).max(200),
  }),
  commits: z.array(GitHubCommitSchema).max(100),
  compare: z.string().url().max(500),
});

function verifyGitHubSignature(rawBody: string, signatureHeader: string | null, secret: string): boolean {
  if (!signatureHeader || !signatureHeader.startsWith('sha256=')) {
    return false;
  }
  const providedHex = signatureHeader.slice('sha256='.length);
  if (!/^[a-f0-9]{64}$/i.test(providedHex)) {
    return false;
  }
  const expectedHex = crypto
    .createHmac('sha256', secret)
    .update(rawBody, 'utf8')
    .digest('hex');

  const providedBuf = Buffer.from(providedHex, 'hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

/**
 * GitHub to Discord Webhook Translator
 *
 * Verifies GitHub HMAC-SHA256 webhook signatures before forwarding push events to Discord.
 */
export async function POST(request: NextRequest) {
  try {
    const discordWebhookUrl = process.env.DISCORD_GITHUB_WEBHOOK_URL;
    const webhookSecret = process.env.GITHUB_WEBHOOK_SECRET;

    if (!discordWebhookUrl || !webhookSecret) {
      return NextResponse.json({ error: 'Webhook not configured' }, { status: 503 });
    }

    const rawBody = await request.text();
    const signature = request.headers.get('x-hub-signature-256');
    if (!verifyGitHubSignature(rawBody, signature, webhookSecret)) {
      return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
    }

    const githubEvent = request.headers.get('x-github-event');

    // Only handle push events
    if (githubEvent !== 'push') {
      return NextResponse.json({ message: 'Event type not supported' }, { status: 200 });
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }

    const parsed = GitHubPushEventSchema.safeParse(parsedJson);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid GitHub push payload' }, { status: 400 });
    }

    const payload = parsed.data;

    // Extract branch name from ref (refs/heads/main -> main)
    const branch = payload.ref.split('/').pop() || 'unknown';

    // Format commits for Discord
    const commitMessages = payload.commits.slice(0, 5).map((commit) => {
      const shortId = commit.id.substring(0, 7);
      const message = commit.message.split('\n')[0]; // First line only
      const filesChanged = commit.added.length + commit.modified.length + commit.removed.length;
      return `[\`${shortId}\`](${commit.url}) ${message} - *${filesChanged} file${filesChanged !== 1 ? 's' : ''}*`;
    }).join('\n');

    const totalCommits = payload.commits.length;
    const moreCommits = totalCommits > 5 ? `\n*...and ${totalCommits - 5} more commit${totalCommits - 5 !== 1 ? 's' : ''}*` : '';

    const safePusher = payload.pusher.name.replace(/[^a-zA-Z0-9-]/g, '');

    // Build Discord message
    const discordPayload = {
      embeds: [{
        title: `📝 New ${totalCommits} commit${totalCommits !== 1 ? 's' : ''} to \`${branch}\``,
        description: `${commitMessages}${moreCommits}`,
        color: 0x7289DA,
        author: {
          name: payload.pusher.name,
          icon_url: safePusher ? `https://github.com/${safePusher}.png` : undefined,
        },
        footer: {
          text: payload.repository.full_name,
        },
        timestamp: new Date().toISOString(),
        url: payload.compare,
      }],
    };

    // Forward to Discord
    const discordResponse = await fetch(discordWebhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(discordPayload),
      signal: AbortSignal.timeout(10000),
    });

    if (!discordResponse.ok) {
      console.error('Discord webhook failed with status:', discordResponse.status);
      return NextResponse.json(
        { error: 'Failed to forward webhook' },
        { status: 502 }
      );
    }

    return NextResponse.json({ success: true, commits: totalCommits });

  } catch (error) {
    console.error('GitHub-Discord webhook error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// Health check endpoint
export async function GET() {
  return NextResponse.json({
    status: 'ok',
    configured: Boolean(process.env.DISCORD_GITHUB_WEBHOOK_URL && process.env.GITHUB_WEBHOOK_SECRET),
    message: 'GitHub to Discord webhook translator'
  });
}
