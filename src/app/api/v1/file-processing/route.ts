import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { fileProcessor } from '@/lib/file-processing';
import { fileUpload } from '@/lib/config/env';
import { validateFile, getEffectiveMimeType } from '@/lib/file-validation';
import { checkRateLimit, rateLimitConfigs } from '@/lib/rate-limit';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const rateLimit = await checkRateLimit(request, rateLimitConfigs.upload, 'file-processing');
    if (!rateLimit.success) {
      return NextResponse.json(
        { error: 'Too many file processing requests. Please try again later.' },
        { status: 429 }
      );
    }

    const formData = await request.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'No file provided' },
        { status: 400 }
      );
    }

    const validation = validateFile(file, fileUpload.maxSize);
    if (!validation.isValid) {
      return NextResponse.json(
        { error: validation.error || `Unsupported file: ${file.name}` },
        { status: 400 }
      );
    }

    const effectiveMimeType = getEffectiveMimeType(validation);

    // Convert file to buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Process with server-side file processor
    const result = await fileProcessor.processFileWithFallback(
      buffer,
      effectiveMimeType,
      {
        maxTextLength: 2000000, // 2M chars max - enough for large PDFs
        extractMetadata: true,
        timeout: 60000 // Increase timeout for large files
      }
    );

    return NextResponse.json({
      success: result.success,
      text: result.text,
      metadata: result.metadata,
      processing: result.processing,
      error: result.error
    });

  } catch (error) {
    console.error('File processing API error:', error);
    return NextResponse.json(
      {
        error: 'File processing failed',
      },
      { status: 500 }
    );
  }
}