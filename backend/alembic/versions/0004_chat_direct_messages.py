"""Add recipient_id for direct chat messages."""
import sqlalchemy as sa
from alembic import op

revision = "0004_chat_direct_messages"
down_revision = "0003_chat_messages"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("chat_messages") as batch_op:
        batch_op.add_column(sa.Column("recipient_id", sa.Uuid(), nullable=True))
        batch_op.create_foreign_key(
            "fk_chat_messages_recipient_id_users",
            "users",
            ["recipient_id"],
            ["id"],
            ondelete="CASCADE",
        )
        batch_op.create_index("ix_chat_messages_recipient_id", ["recipient_id"])
        batch_op.create_index(
            "ix_chat_messages_direct_pair", ["sender_id", "recipient_id", "created_at"]
        )


def downgrade() -> None:
    with op.batch_alter_table("chat_messages") as batch_op:
        batch_op.drop_index("ix_chat_messages_direct_pair")
        batch_op.drop_index("ix_chat_messages_recipient_id")
        batch_op.drop_constraint("fk_chat_messages_recipient_id_users", type_="foreignkey")
        batch_op.drop_column("recipient_id")
