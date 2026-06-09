"""
Embedding service – wraps OpenAI text-embedding-3-large with caching and batching
"""
from __future__ import annotations
import hashlib
import asyncio
from functools import lru_cache
from typing import Sequence
import openai

from config import get_settings

settings = get_settings()

# Simple in-memory LRU cache for repeated queries during a session
_cache: dict[str, list[float]] = {}
_CACHE_MAX = 5000


class EmbeddingService:
    def __init__(self):
        self.client     = openai.AsyncOpenAI(api_key=settings.openai_api_key)
        self.model      = settings.embedding_model
        self.dimensions = settings.embedding_dimensions

    async def embed(self, text: str) -> list[float]:
        """Embed a single text string."""
        key = hashlib.sha256(text.encode()).hexdigest()[:16]
        if key in _cache:
            return _cache[key]
        response = await self.client.embeddings.create(
            model=self.model,
            input=text,
            dimensions=self.dimensions,
        )
        vec = response.data[0].embedding
        if len(_cache) < _CACHE_MAX:
            _cache[key] = vec
        return vec

    async def embed_batch(self, texts: Sequence[str], batch_size: int = 100) -> list[list[float]]:
        """Embed a list of texts in batches, respecting OpenAI rate limits."""
        results: list[list[float]] = []
        for i in range(0, len(texts), batch_size):
            batch = list(texts[i : i + batch_size])
            response = await self.client.embeddings.create(
                model=self.model,
                input=batch,
                dimensions=self.dimensions,
            )
            results.extend([d.embedding for d in response.data])
            if i + batch_size < len(texts):
                await asyncio.sleep(0.5)   # respect rate limits
        return results
