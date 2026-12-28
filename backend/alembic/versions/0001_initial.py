"""Create AttendTrack core tables."""
import sqlalchemy as sa
from alembic import op

revision = "0001_initial"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Uuid(), primary_key=True, nullable=False),
        sa.Column("name", sa.String(160), nullable=False),
        sa.Column("email", sa.String(320), nullable=False),
        sa.Column("password_hash", sa.String(512), nullable=False),
        sa.Column("role", sa.String(8), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("role IN ('employee', 'hr')", name="ck_users_role"),
    )
    op.create_index("ix_users_email", "users", ["email"], unique=True)
    op.create_table(
        "attendance_sessions",
        sa.Column("id", sa.Uuid(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("check_in_time", sa.DateTime(timezone=True), nullable=False),
        sa.Column("check_out_time", sa.DateTime(timezone=True)),
        sa.Column("status", sa.String(12), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("check_out_time IS NULL OR check_out_time >= check_in_time", name="ck_session_checkout_after_checkin"),
        sa.CheckConstraint("status IN ('checked_in', 'checked_out')", name="ck_attendance_status"),
        sa.CheckConstraint(
            "(status = 'checked_in' AND check_out_time IS NULL) OR "
            "(status = 'checked_out' AND check_out_time IS NOT NULL)",
            name="ck_attendance_status_checkout_consistent",
        ),
    )
    op.create_index("uq_attendance_active_user", "attendance_sessions", ["user_id"], unique=True,
                    postgresql_where=sa.text("status = 'checked_in'"),
                    sqlite_where=sa.text("status = 'checked_in'"))
    op.create_index("ix_attendance_user_checkin", "attendance_sessions", ["user_id", "check_in_time"])
    op.create_table(
        "location_logs",
        sa.Column("id", sa.Uuid(), primary_key=True, nullable=False),
        sa.Column("session_id", sa.Uuid(), sa.ForeignKey("attendance_sessions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("latitude", sa.Float(), nullable=False),
        sa.Column("longitude", sa.Float(), nullable=False),
        sa.Column("timestamp", sa.DateTime(timezone=True), nullable=False),
        sa.Column("received_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("is_mocked", sa.Boolean(), nullable=False),
        sa.Column("accuracy", sa.Float()),
        sa.Column("altitude", sa.Float()),
        sa.Column("speed", sa.Float()),
        sa.Column("bearing", sa.Float()),
        sa.Column("provider", sa.String(80)),
        sa.Column("event_type", sa.String(16), nullable=False),
        sa.Column("client_event_id", sa.Uuid(), nullable=False),
        sa.Column("suspicious", sa.Boolean(), nullable=False),
        sa.Column("integrity_note", sa.Text()),
        sa.CheckConstraint("latitude >= -90 AND latitude <= 90", name="ck_location_latitude"),
        sa.CheckConstraint("longitude >= -180 AND longitude <= 180", name="ck_location_longitude"),
        sa.CheckConstraint("accuracy IS NULL OR accuracy >= 0", name="ck_location_accuracy"),
        sa.CheckConstraint("event_type IN ('check_in', 'movement', 'periodic_ping', 'check_out')", name="ck_location_event_type"),
        sa.UniqueConstraint("client_event_id", name="uq_location_client_event"),
    )
    op.create_index("ix_location_user_timestamp", "location_logs", ["user_id", "timestamp"])
    op.create_index("ix_location_session_timestamp", "location_logs", ["session_id", "timestamp"])
    op.create_table(
        "refresh_tokens",
        sa.Column("id", sa.Uuid(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("token_hash", sa.String(64), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("device_id", sa.String(160)),
        sa.UniqueConstraint("token_hash", name="uq_refresh_tokens_token_hash"),
    )
    op.create_index("ix_refresh_tokens_user_id", "refresh_tokens", ["user_id"])


def downgrade() -> None:
    op.drop_index("ix_refresh_tokens_user_id", table_name="refresh_tokens")
    op.drop_table("refresh_tokens")
    op.drop_index("ix_location_session_timestamp", table_name="location_logs")
    op.drop_index("ix_location_user_timestamp", table_name="location_logs")
    op.drop_table("location_logs")
    op.drop_index("ix_attendance_user_checkin", table_name="attendance_sessions")
    op.drop_index("uq_attendance_active_user", table_name="attendance_sessions")
    op.drop_table("attendance_sessions")
    op.drop_index("ix_users_email", table_name="users")
    op.drop_table("users")
