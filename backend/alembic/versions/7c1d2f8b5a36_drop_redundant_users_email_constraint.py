"""Drop redundant unique constraint on users.email

ix_users_email is already a unique index on the same column.

Revision ID: 7c1d2f8b5a36
Revises: e974b69da89a
Create Date: 2026-12-24 13:05:00

"""
from alembic import op

# revision identifiers, used by Alembic.
revision = '7c1d2f8b5a36'
down_revision = 'e974b69da89a'
branch_labels = None
depends_on = None

def upgrade() -> None:
    op.drop_constraint('uq_users_email', 'users', type_='unique')

def downgrade() -> None:
    op.create_unique_constraint('uq_users_email', 'users', ['email'])
