"""
FatigueReport service — öznel yorgunluk skoru kayıt ve tarih aralığı servisi.
SW-045: /fatigue-reports ve tarih aralığı uçları.
"""

from __future__ import annotations

from datetime import date
import uuid

from fastapi import HTTPException, status

from models.fatigue_report import FatigueReport
from repositories.fatigue_report_repository import FatigueReportRepository


class FatigueReportService:
    """Kullanıcı yorgunluk bildirimlerini yöneten servis."""

    def __init__(self, repo: FatigueReportRepository) -> None:
        self.repo = repo

    def submit(
        self,
        user_id: uuid.UUID | str,
        target_date: date,
        score: int,
    ) -> FatigueReport:
        """Gün sonu yorgunluk skorunu kaydeder."""
        return self.repo.create_report(
            user_id=user_id,
            target_date=target_date,
            score=score,
        )

    def range(
        self,
        user_id: uuid.UUID | str,
        start_date: date,
        end_date: date,
    ) -> tuple[list[FatigueReport], int]:
        """Belirtilen tarih aralığındaki yorgunluk raporlarını döner."""
        if start_date > end_date:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Başlangıç tarihi bitiş tarihinden büyük olamaz.",
            )
        reports = self.repo.list_by_date_range(
            user_id=user_id,
            start_date=start_date,
            end_date=end_date,
        )
        return reports, len(reports)
