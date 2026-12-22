import { NextResponse } from 'next/server';
import { get } from '@vercel/blob';

export const runtime = 'nodejs';

const SAFE_FILENAME = /^[a-f0-9-]+\.(jpg|jpeg|png|webp|avif)$/i;

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ filename: string }> },
) {
  const { filename } = await params;
  if (!SAFE_FILENAME.test(filename)) {
    return NextResponse.json({ error: 'Imagem inválida.' }, { status: 400 });
  }

  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) {
    return NextResponse.json({ error: 'Armazenamento não configurado.' }, { status: 503 });
  }

  try {
    const result = await get(`products/${filename}`, {
      access: 'private',
      token,
    });

    if (!result || result.statusCode !== 200 || !result.stream) {
      return NextResponse.json({ error: 'Imagem não encontrada.' }, { status: 404 });
    }

    return new NextResponse(result.stream, {
      status: 200,
      headers: {
        'Content-Type': result.blob.contentType || 'application/octet-stream',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Imagem não encontrada.' }, { status: 404 });
  }
}
