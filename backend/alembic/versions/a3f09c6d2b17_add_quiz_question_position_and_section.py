"""Add position and section to quiz_questions

Rows that already exist get their real values from the seed, which runs when the
API starts.

Revision ID: a3f09c6d2b17
Revises: 7c1d2f8b5a36
Create Date: 2026-12-24 15:40:00

"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = 'a3f09c6d2b17'
down_revision = '7c1d2f8b5a36'
branch_labels = None
depends_on = None

def upgrade() -> None:
    op.add_column('quiz_questions', sa.Column('position', sa.Integer(), server_default='0', nullable=False))
    op.add_column('quiz_questions', sa.Column('section', sa.String(), server_default='hero', nullable=False))
    op.alter_column('quiz_questions', 'position', server_default=None)
    op.alter_column('quiz_questions', 'section', server_default=None)

def downgrade() -> None:
    op.drop_column('quiz_questions', 'section')
    op.drop_column('quiz_questions', 'position')
