"""Full text index of the chunks, for the keyword half of the hybrid search.

``chunks.search_vector`` is computed by PostgreSQL from the heading path and
the content, unaccented then stemmed in French: existing rows are indexed by
the migration itself, new rows on insert.

Revision ID: 0003
Revises: 0002
Create Date: 2026-11-29
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0003"
down_revision: str | None = "0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS unaccent")
    # unaccent() is only STABLE; a generated column needs an IMMUTABLE
    # function, which pinning the dictionary makes safe.
    op.execute(
        """
        CREATE OR REPLACE FUNCTION f_unaccent(text) RETURNS text
        LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
        AS $$ SELECT public.unaccent('public.unaccent'::regdictionary, $1) $$
        """
    )
    op.execute(
        """
        ALTER TABLE chunks ADD COLUMN search_vector tsvector
        GENERATED ALWAYS AS (
            to_tsvector(
                'french'::regconfig,
                f_unaccent(coalesce(heading_path, '') || ' ' || content)
            )
        ) STORED
        """
    )
    op.create_index(
        "ix_chunks_search_vector",
        "chunks",
        ["search_vector"],
        postgresql_using="gin",
    )


def downgrade() -> None:
    op.drop_index("ix_chunks_search_vector", table_name="chunks")
    op.execute("ALTER TABLE chunks DROP COLUMN search_vector")
    op.execute("DROP FUNCTION IF EXISTS f_unaccent(text)")
