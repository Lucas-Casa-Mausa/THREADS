"""Store user emails in lowercase

The API now lowercases emails before looking them up, so an account stored with
uppercase letters could no longer log in.

Revision ID: b5e81d4c7a90
Revises: a3f09c6d2b17
Create Date: 2026-12-24 15:10:00

"""
from collections import Counter
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = 'b5e81d4c7a90'
down_revision = 'a3f09c6d2b17'
branch_labels = None
depends_on = None

users = sa.table('users', sa.column('id', sa.Uuid), sa.column('email', sa.String))

def upgrade() -> None:
    connection = op.get_bind()
    rows = connection.execute(sa.select(users.c.id, users.c.email)).all()

    # Lowercased here and not in SQL, to match what the API does.
    repeated = [email for email, count in Counter(r.email.lower() for r in rows).items() if count > 1]
    if repeated:
        # Which account to keep is not for a migration to guess.
        raise RuntimeError(
            f"{len(repeated)} email(s) have more than one account, differing only in case. "
            "Merge or rename them, then run the migration again. To list them: "
            "SELECT lower(email), array_agg(id) FROM users GROUP BY 1 HAVING count(*) > 1;"
        )

    for row in rows:
        if row.email != row.email.lower():
            connection.execute(
                users.update().where(users.c.id == row.id).values(email=row.email.lower())
            )

def downgrade() -> None:
    # The original case is not stored anywhere, and lowercase emails work in both versions.
    pass
