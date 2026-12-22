from typing import Optional, Dict, Any
import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.notification import Notification, NotificationType
from app.models.user import User, UserRole


class NotificationService:
    @staticmethod
    async def create(
        db: AsyncSession,
        user_id: uuid.UUID,
        title: str,
        message: str,
        type: NotificationType = NotificationType.INFO,
        related_complaint_id: Optional[uuid.UUID] = None,
    ) -> Notification:
        notif = Notification(
            user_id=user_id,
            title=title[:255],
            message=message,
            type=type,
            related_complaint_id=related_complaint_id,
            is_read=False,
        )
        db.add(notif)
        await db.flush()
        return notif

    @staticmethod
    async def notify_department_admins(
        db: AsyncSession,
        department_id: uuid.UUID,
        title: str,
        message: str,
        type: NotificationType = NotificationType.INFO,
        related_complaint_id: Optional[uuid.UUID] = None,
    ) -> None:
        result = await db.execute(
            select(User).where(
                User.department_id == department_id,
                User.role == UserRole.DEPARTMENT_ADMIN,
                User.is_active == True,
            )
        )
        admins = result.scalars().all()
        for admin in admins:
            await NotificationService.create(
                db=db,
                user_id=admin.id,
                title=title,
                message=message,
                type=type,
                related_complaint_id=related_complaint_id,
            )

    @staticmethod
    async def notify_super_admins(
        db: AsyncSession,
        title: str,
        message: str,
        type: NotificationType = NotificationType.INFO,
        related_complaint_id: Optional[uuid.UUID] = None,
    ) -> None:
        result = await db.execute(
            select(User).where(User.role == UserRole.SUPER_ADMIN, User.is_active == True)
        )
        for admin in result.scalars().all():
            await NotificationService.create(
                db=db,
                user_id=admin.id,
                title=title,
                message=message,
                type=type,
                related_complaint_id=related_complaint_id,
            )


class AuditService:
    @staticmethod
    async def log(
        db: AsyncSession,
        user_id: Optional[uuid.UUID],
        action: str,
        resource_type: str,
        resource_id: str,
        old_values: Optional[Dict[str, Any]] = None,
        new_values: Optional[Dict[str, Any]] = None,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> None:
        from app.models.audit import AuditLog

        entry = AuditLog(
            user_id=user_id,
            action=action,
            resource_type=resource_type,
            resource_id=str(resource_id),
            old_values=old_values,
            new_values=new_values,
            ip_address=ip_address,
            user_agent=user_agent,
        )
        db.add(entry)
        await db.flush()
