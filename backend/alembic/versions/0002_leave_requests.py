"""Create leave_requests table."""
import sqlalchemy as sa
from alembic import op

revision = "0002_leave_requests"
down_revision = "0001_initial"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "leave_requests",
        sa.Column("id", sa.Uuid(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("end_date", sa.Date(), nullable=False),
        sa.Column("type", sa.String(16), nullable=False),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("status", sa.String(12), nullable=False),
        sa.Column("review_note", sa.Text(), nullable=True),
        sa.Column("reviewed_by", sa.Uuid(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("end_date >= start_date", name="ck_leave_end_after_start"),
        sa.CheckConstraint("status IN ('pending', 'approved', 'rejected')", name="ck_leave_status"),
        sa.CheckConstraint("type IN ('annual', 'sick', 'unpaid', 'other')", name="ck_leave_type"),
    )
    op.create_index("ix_leave_user_status", "leave_requests", ["user_id", "status"])


def downgrade() -> None:
    op.drop_index("ix_leave_user_status", table_name="leave_requests")
    op.drop_table("leave_requests")
