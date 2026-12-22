"""
Fatigue reports router — öznel yorgunluk skoru kayıt ve tarih aralığı uçları.
SW-045: /fatigue-reports ve tarih aralığı uçları.
"""

from __future__ import annotations

from datetime import date as DateType, datetime

from fastapi import APIRouter, Depends, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from api.deps import get_current_user
from db.session import get_db
from models.fatigue_report import FatigueReport
from models.user import User
from repositories.fatigue_report_repository import FatigueReportRepository
from services.fatigue_report_service import FatigueReportService

router = APIRouter(prefix="/fatigue-reports", tags=["Fatigue Reports"])


class FatigueReportCreateRequest(BaseModel):
    """Yorgunluk raporu kayıt isteği."""

    date: DateType = Field(..., description="Rapor tarihi (YYYY-MM-DD)")
    score: int = Field(
        ...,
        ge=1,
        le=100,
        description="Yorgunluk skoru (1-5 anket veya 1-100 ölçeği)",
    )


class FatigueReportResponse(BaseModel):
    """Tekil yorgunluk raporu yanıtı."""

    id: str
    user_id: str
    date: DateType
    score: int
    created_at: datetime


class FatigueReportRangeResponse(BaseModel):
    """Tarih aralığı yorgunluk raporları yanıtı."""

    reports: list[FatigueReportResponse]
    total: int


def _to_response(report: FatigueReport) -> FatigueReportResponse:
    return FatigueReportResponse(
        id=str(report.id),
        user_id=str(report.user_id),
        date=report.date,
        score=report.score,
        created_at=report.created_at,
    )


@router.post(
    "/",
    response_model=FatigueReportResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Yorgunluk raporu kaydet",
    description="Kullanıcının gün sonu yorgunluk skorunu kaydeder.",
)
@router.post(
    "",
    response_model=FatigueReportResponse,
    status_code=status.HTTP_201_CREATED,
    include_in_schema=False,
)
def create_fatigue_report(
    body: FatigueReportCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FatigueReportResponse:
    """Yeni bir yorgunluk raporu oluşturur."""
    service = FatigueReportService(FatigueReportRepository(db))
    report = service.submit(
        user_id=current_user.id,
        target_date=body.date,
        score=body.score,
    )
    return _to_response(report)


@router.get(
    "/range",
    response_model=FatigueReportRangeResponse,
    summary="Tarih aralığı yorgunluk raporları",
    description="Belirtilen tarih aralığındaki yorgunluk raporlarını listeler.",
)
def range_fatigue_reports(
    start: DateType = Query(..., description="Başlangıç tarihi (YYYY-MM-DD)"),
    end: DateType = Query(..., description="Bitiş tarihi (YYYY-MM-DD)"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FatigueReportRangeResponse:
    """Belirtilen tarih aralığındaki yorgunluk raporlarını döner."""
    service = FatigueReportService(FatigueReportRepository(db))
    reports, total = service.range(
        user_id=current_user.id,
        start_date=start,
        end_date=end,
    )
    return FatigueReportRangeResponse(
        reports=[_to_response(r) for r in reports],
        total=total,
    )
