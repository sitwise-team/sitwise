"""
FatigueReport repository — yorgunluk bildirimleri veri erişim katmanı.
SW-045: /fatigue-reports ve tarih aralığı uçları.
"""

from __future__ import annotations

from datetime import date
import uuid

from sqlalchemy.orm import Session

from models.fatigue_report import FatigueReport
from repositories.base import BaseRepository


class FatigueReportRepository(BaseRepository[FatigueReport]):
    """Kullanıcı yorgunluk bildirimlerini kaydeden ve sorgulayan repository."""

    def __init__(self, db: Session) -> None:
        super().__init__(db, FatigueReport)

    def _parse_uuid(self, val: uuid.UUID | str) -> uuid.UUID:
        if isinstance(val, str):
            return uuid.UUID(val)
        return val

    def create_report(
        self,
        user_id: uuid.UUID | str,
        target_date: date,
        score: int,
    ) -> FatigueReport:
        """Yeni bir yorgunluk raporu kaydı oluşturur."""
        report = FatigueReport(
            user_id=self._parse_uuid(user_id),
            date=target_date,
            score=score,
        )
        return self.add(report)

    def list_by_date_range(
        self,
        user_id: uuid.UUID | str,
        start_date: date,
        end_date: date,
    ) -> list[FatigueReport]:
        """Kullanıcının belirtilen tarih aralığındaki yorgunluk raporlarını döner."""
        u_id = self._parse_uuid(user_id)
        return (
            self.db.query(FatigueReport)
            .filter(
                FatigueReport.user_id == u_id,
                FatigueReport.date >= start_date,
                FatigueReport.date <= end_date,
            )
            .order_by(FatigueReport.date.asc(), FatigueReport.created_at.asc())
            .all()
        )
