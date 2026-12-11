import { SanityClient } from '@/data/server/sanity/client';
import { NextResponse } from 'next/server';

export async function DELETE(req: Request) {
  try {
    const { docIds } = await req.json();

    if (
      !Array.isArray(docIds) ||
      docIds.length === 0 ||
      docIds.length > 100 ||
      !docIds.every((id): id is string => typeof id === 'string' && id.trim().length > 0)
    ) {
      return NextResponse.json(
        { error: 'Provide between 1 and 100 valid document IDs' },
        { status: 400 }
      );
    }

    const ids: string[] = Array.from(new Set<string>(docIds));

    const transaction = SanityClient.transaction();

    ids.forEach((id) => transaction.delete(id));

    const result = await transaction.commit();

    return NextResponse.json({
      success: true,
      message: `${ids.length} documents deleted successfully`,
      deletedIds: result.documentIds,
    });
  } catch (error) {
    console.error('Deletion failed:', error);

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to delete documents',
      },
      { status: 500 }
    );
  }
}
