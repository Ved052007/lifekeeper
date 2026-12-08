import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { ABTestManager } from '@/lib/ai/ab-testing/ab-test-manager';
import { assertPlatformAdmin, PlatformAccessError } from '@/lib/security/platform-admin';

const headers = { 'Cache-Control': 'private, no-store' };

/**
 * @swagger
 * /api/ai/ab-testing/metrics:
 *   get:
 *     summary: Get A/B test metrics
 *     description: Retrieves performance metrics for all variants in an A/B test
 *     tags: [AI Services]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: query
 *         name: testId
 *         required: true
 *         schema:
 *           type: string
 *         description: The A/B test ID
 *     responses:
 *       200:
 *         description: Metrics retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 metrics:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       variantId:
 *                         type: string
 *                       totalRequests:
 *                         type: number
 *                       successfulRequests:
 *                         type: number
 *                       failedRequests:
 *                         type: number
 *                       averageLatency:
 *                         type: number
 *                         description: Average latency in milliseconds
 *                       averageCost:
 *                         type: number
 *                         description: Average cost per request
 *                       totalCost:
 *                         type: number
 *                         description: Total cost across all requests
 *                       averageTokensPerSecond:
 *                         type: number
 *                         description: Average tokens generated per second
 *                       userSatisfaction:
 *                         type: number
 *                         nullable: true
 *                         description: Percentage of satisfied users
 *       401:
 *         description: Unauthorized
 *       400:
 *         description: Missing testId parameter
 *       500:
 *         description: Internal server error
 */
export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth();
    assertPlatformAdmin(userId);

    const { searchParams } = new URL(request.url);
    const testId = searchParams.get('testId');

    if (!testId || testId.length > 128) {
      return NextResponse.json(
        { error: 'Missing testId parameter' },
        { status: 400, headers }
      );
    }

    const abTestManager = ABTestManager.getInstance();
    const metrics = await abTestManager.getTestMetrics(testId, userId);

    return NextResponse.json({ metrics }, { headers });
  } catch (error) {
    if (error instanceof PlatformAccessError) {
      return NextResponse.json({ error: error.message }, { status: error.status, headers });
    }
    console.error('Failed to fetch A/B test metrics');
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500, headers }
    );
  }
}
