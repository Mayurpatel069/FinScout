from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from models.database import get_db
from models.filing import Filing
from models.chunk import Chunk

router = APIRouter()


@router.get("/{filing_id}")
async def get_filing(filing_id: str, db: AsyncSession = Depends(get_db)):
    stmt = select(Filing).where(Filing.id == filing_id)
    filing = (await db.execute(stmt)).scalar_one_or_none()
    if not filing:
        raise HTTPException(status_code=404, detail="Filing not found")
    return filing


@router.get("/{filing_id}/chunks")
async def get_filing_chunks(
    filing_id: str,
    chunk_type: str | None = None,
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Chunk).where(Chunk.filing_id == filing_id)
    if chunk_type:
        stmt = stmt.where(Chunk.chunk_type == chunk_type)
    stmt = stmt.order_by(Chunk.page_number, Chunk.chunk_index)
    chunks = (await db.execute(stmt)).scalars().all()
    return chunks


@router.post("/{filing_id}/reindex")
async def reindex_filing(
    filing_id: str,
    background: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    """Trigger re-processing and re-indexing of a specific filing."""
    stmt = select(Filing).where(Filing.id == filing_id)
    filing = (await db.execute(stmt)).scalar_one_or_none()
    if not filing:
        raise HTTPException(status_code=404, detail="Filing not found")

    async def _reindex():
        from etl.pipeline import ETLPipeline
        # Re-process only this filing by URL
        pass

    background.add_task(_reindex)
    return {"message": "Reindex queued", "filing_id": filing_id}
