import uuid
import json
from sqlalchemy.types import TypeDecorator, CHAR, JSON
from sqlalchemy.dialects.postgresql import UUID as PG_UUID, ARRAY as PG_ARRAY
from sqlalchemy import String

try:
    from pgvector.sqlalchemy import Vector as PG_VECTOR
    HAS_PGVECTOR = True
except ImportError:
    PG_VECTOR = None
    HAS_PGVECTOR = False


if HAS_PGVECTOR:
    class CompatibleVector(PG_VECTOR):
        """Accept both text and decoded vectors from PostgreSQL drivers."""

        def result_processor(self, dialect, coltype):
            process_text = super().result_processor(dialect, coltype)

            def process(value):
                if value is None or not isinstance(value, str):
                    return value
                return process_text(value) if process_text else value

            return process


class GUID(TypeDecorator):
    """Platform-independent GUID/UUID type (PostgreSQL UUID or SQLite CHAR(36))."""

    impl = CHAR(36)
    cache_ok = True

    def load_dialect_impl(self, dialect):
        if dialect.name == "postgresql":
            return dialect.type_descriptor(PG_UUID(as_uuid=True))
        return dialect.type_descriptor(CHAR(36))

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        if dialect.name == "postgresql":
            return value if isinstance(value, uuid.UUID) else uuid.UUID(str(value))
        return str(value) if isinstance(value, uuid.UUID) else str(uuid.UUID(str(value)))

    def process_result_value(self, value, dialect):
        if value is None:
            return None
        if isinstance(value, uuid.UUID):
            return value
        return uuid.UUID(str(value))


class StringArray(TypeDecorator):
    """Stores list[str] as PostgreSQL ARRAY(String) or JSON array on SQLite."""

    impl = JSON
    cache_ok = True

    def load_dialect_impl(self, dialect):
        if dialect.name == "postgresql":
            return dialect.type_descriptor(PG_ARRAY(String))
        return dialect.type_descriptor(JSON())

    def process_bind_param(self, value, dialect):
        if value is None:
            return []
        return list(value)

    def process_result_value(self, value, dialect):
        if value is None:
            return []
        if isinstance(value, str):
            return json.loads(value)
        return list(value)


class EmbeddingVector(TypeDecorator):
    """Stores float embeddings as pgvector Vector(dim) on PostgreSQL (when installed) or JSON on SQLite."""

    impl = JSON
    cache_ok = True

    def __init__(self, dim: int = 384, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.dim = dim

    def load_dialect_impl(self, dialect):
        if dialect.name == "postgresql" and HAS_PGVECTOR and PG_VECTOR is not None:
            return dialect.type_descriptor(CompatibleVector(self.dim))
        return dialect.type_descriptor(JSON())

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        return [float(x) for x in value]

    def process_result_value(self, value, dialect):
        if value is None:
            return None
        if isinstance(value, str):
            return [float(x) for x in json.loads(value)]
        return [float(x) for x in value]
