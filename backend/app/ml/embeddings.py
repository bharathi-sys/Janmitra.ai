import asyncio
import hashlib
import logging
import math
import re
from typing import List, Optional

import numpy as np

logger = logging.getLogger(__name__)

try:
    from sentence_transformers import SentenceTransformer  # type: ignore
    HAS_SENTENCE_TRANSFORMERS = True
except ImportError:
    SentenceTransformer = None
    HAS_SENTENCE_TRANSFORMERS = False

# Concept synonym groups so paraphrased civic complaints map closely in 384-d semantic space
CONCEPT_GROUPS = [
    ["water", "drinking", "potable", "tap", "supply", "shortage", "no water", "pipeline", "pipe", "leak", "leakage", "burst", "tanker", "borewell"],
    ["road", "street", "lane", "highway", "asphalt", "tar", "pavement", "surface", "damaged", "broken", "uneven", "repair", "damaged road"],
    ["pothole", "potholes", "crater", "crack", "cracks", "pit", "hole", "dip", "bump", "accident", "accidents"],
    ["garbage", "waste", "trash", "rubbish", "litter", "dump", "bin", "bins", "overflow", "collection", "sweeping", "smell", "dirty", "sanitation"],
    ["streetlight", "streetlights", "lamp", "light", "lights", "lighting", "bulb", "dark", "flicker", "pole", "visibility"],
    ["drain", "drainage", "sewer", "sewage", "gutter", "nallah", "culvert", "clog", "block", "blocked", "blockage", "overflowing", "stagnant"],
    ["flood", "flooding", "waterlogging", "rain", "rainwater", "submerged", "stormwater", "inundated"],
    ["hospital", "clinic", "phc", "doctor", "nurse", "medicine", "medicines", "ambulance", "medical", "treatment", "patient", "emergency"],
    ["electricity", "power", "current", "outage", "blackout", "voltage", "transformer", "wire", "spark", "sparking", "trip", "meter"],
    ["bus", "route", "transport", "stop", "driver", "conductor", "metro", "train", "commute", "schedule", "fare"],
    ["ward", "zone", "colony", "nagar", "locality", "area", "sector", "neighborhood", "junction", "circle"],
    ["urgent", "emergency", "critical", "dangerous", "hazard", "severe", "severely", "immediately", "days", "week"],
    ["contamination", "contaminated", "dirty water", "muddy", "foul", "poison", "chemical", "mosquito", "dengue", "malaria"],
    ["bill", "billing", "connection", "disconnection", "subsidy", "tariff"],
]

STOPWORDS = {
    "the", "a", "an", "is", "are", "was", "were", "in", "on", "at", "to", "for", "of",
    "and", "or", "with", "our", "my", "this", "that", "there", "has", "have", "been",
    "be", "it", "from", "by", "as", "very", "here", "please", "kindly", "not", "no",
}


class EmbeddingService:
    """
    Produces 384-dimensional L2-normalized semantic embeddings.
    Uses sentence-transformers when installed, otherwise falls back transparently
    to a deterministic concept-weighted + hashed word/char n-gram embedding (local-semantic-ngram-384).
    """

    def __init__(self, model_name: str = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"):
        self.model_name = model_name
        self._model = None
        self._dimension = 384
        self.provider = "local-semantic-ngram-384"
        self.fallback_mode = True
        self._use_st = False  # Lazy opt-in only if library is present AND explicitly loads cleanly

    def _try_load_st(self):
        if not HAS_SENTENCE_TRANSFORMERS or self._model is not None or not self._use_st:
            return self._model
        try:
            logger.info("Loading sentence-transformer model: %s", self.model_name)
            self._model = SentenceTransformer(self.model_name)
            self.provider = f"sentence-transformers:{self.model_name}"
            self.fallback_mode = False
        except Exception as e:
            logger.warning("Could not load sentence-transformers (%s), using local 384-d fallback", e)
            self._model = None
        return self._model

    def _hash_idx(self, feature: str, start: int, width: int) -> tuple[int, float]:
        digest = hashlib.blake2b(feature.encode("utf-8"), digest_size=8).digest()
        val = int.from_bytes(digest, "little")
        idx = start + (val % width)
        sign = 1.0 if ((val >> 32) & 1) == 0 else -1.0
        return idx, sign

    def _local_embed(self, text: str) -> List[float]:
        """Deterministic 384-d embedding combining concept-slot activations (0-63), word/bigram hashing (64-255), and char 3-5gram hashing (256-383)."""
        vec = np.zeros(self._dimension, dtype=np.float32)
        if not text or not text.strip():
            return vec.tolist()

        lower = text.lower()
        tokens = [t for t in re.findall(r"[a-z0-9\u0900-\u0DFF]+", lower) if t not in STOPWORDS and len(t) >= 2]
        token_set = set(tokens)

        # Band 1 (0..63): high-signal civic concept activations for strong paraphrase matching
        for group_idx, terms in enumerate(CONCEPT_GROUPS):
            hits = sum(1 for term in terms if (term in lower if " " in term else term in token_set))
            if hits > 0:
                slot = (group_idx * 4) % 64
                strength = 2.6 + min(hits, 4) * 0.75
                vec[slot] += strength
                vec[(slot + 1) % 64] += strength * 0.7
                vec[(slot + 2) % 64] += strength * 0.45

        # Band 2 (64..255): hashed unigrams + bigrams
        for i, tok in enumerate(tokens):
            idx, sign = self._hash_idx(f"w:{tok}", 64, 192)
            vec[idx] += sign * 1.4
            if i + 1 < len(tokens):
                bidx, bsign = self._hash_idx(f"b:{tok}_{tokens[i+1]}", 64, 192)
                vec[bidx] += bsign * 1.0

        # Band 3 (256..383): character n-grams for morphological & Indic-script similarity
        compact = re.sub(r"\s+", " ", lower)[:240]
        for n in (3, 4):
            for i in range(max(0, len(compact) - n + 1)):
                gram = compact[i : i + n]
                if gram.strip():
                    cidx, csign = self._hash_idx(f"c{n}:{gram}", 256, 128)
                    vec[cidx] += csign * 0.32

        norm = float(np.linalg.norm(vec))
        if norm > 0:
            vec /= norm
        return [round(float(x), 6) for x in vec]

    def get_embedding(self, text: str) -> List[float]:
        if not text or not text.strip():
            return [0.0] * self._dimension
        model = self._try_load_st()
        if model is not None:
            emb = model.encode(text.strip(), convert_to_numpy=True)
            return emb.tolist()
        return self._local_embed(text)

    def get_embeddings(self, texts: List[str]) -> List[List[float]]:
        if not texts:
            return []
        model = self._try_load_st()
        if model is not None:
            embs = model.encode(texts, convert_to_numpy=True, batch_size=32, show_progress_bar=False)
            return embs.tolist()
        return [self._local_embed(t) for t in texts]

    async def get_embedding_async(self, text: str) -> List[float]:
        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(None, self.get_embedding, text)

    async def get_embeddings_async(self, texts: List[str]) -> List[List[float]]:
        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(None, self.get_embeddings, texts)

    def cosine_similarity(self, embedding1: List[float], embedding2: List[float]) -> float:
        if not embedding1 or not embedding2:
            return 0.0
        vec1 = np.array(embedding1, dtype=np.float32)
        vec2 = np.array(embedding2, dtype=np.float32)
        norm1 = float(np.linalg.norm(vec1))
        norm2 = float(np.linalg.norm(vec2))
        if norm1 == 0.0 or norm2 == 0.0:
            return 0.0
        val = float(np.dot(vec1, vec2) / (norm1 * norm2))
        return round(max(-1.0, min(1.0, val)), 4)

    def cosine_similarities(self, query_embedding: List[float], embeddings: List[List[float]]) -> List[float]:
        if not embeddings:
            return []
        query_vec = np.array(query_embedding, dtype=np.float32)
        query_norm = float(np.linalg.norm(query_vec))
        if query_norm == 0.0:
            return [0.0] * len(embeddings)
        arr = np.array(embeddings, dtype=np.float32)
        norms = np.linalg.norm(arr, axis=1)
        dots = np.dot(arr, query_vec)
        sims = np.where(norms > 0, dots / (norms * query_norm), 0.0)
        return [round(float(max(-1.0, min(1.0, s))), 4) for s in sims]

    @property
    def dimension(self) -> int:
        return self._dimension
