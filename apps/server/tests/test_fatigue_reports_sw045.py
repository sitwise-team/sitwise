"""
SW-045 Test Paketi: /fatigue-reports ve tarih aralığı uçları.
Kabul Kriteri: Aylık sorgu 300 ms altında.
"""

from __future__ import annotations

from datetime import date, timedelta
import time
import unittest

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from core.security import create_access_token, hash_password
from db.base import Base
from db.session import get_db
from main import app
import models  # noqa: F401
from models.fatigue_report import FatigueReport
from models.user import User


class TestFatigueReportsSW045(unittest.TestCase):
    """SW-045 /fatigue-reports kayıt ve tarih aralığı performans testleri."""

    @classmethod
    def setUpClass(cls):
        cls.engine = create_engine(
            "sqlite:///:memory:",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(cls.engine)
        cls.SessionLocal = sessionmaker(
            autocommit=False,
            autoflush=False,
            bind=cls.engine,
        )

        def override_get_db():
            db = cls.SessionLocal()
            try:
                yield db
            finally:
                db.close()

        app.dependency_overrides[get_db] = override_get_db
        cls.client = TestClient(app)

    @classmethod
    def tearDownClass(cls):
        app.dependency_overrides.clear()
        Base.metadata.drop_all(cls.engine)

    def setUp(self):
        self.db = self.SessionLocal()
        self.user = User(
            name="Fatigue User",
            email="fatigue@sitwise.app",
            password_hash=hash_password("Password123!"),
            is_active=True,
        )
        self.other_user = User(
            name="Other User",
            email="other-fatigue@sitwise.app",
            password_hash=hash_password("Password123!"),
            is_active=True,
        )
        self.db.add_all([self.user, self.other_user])
        self.db.commit()
        self.db.refresh(self.user)
        self.db.refresh(self.other_user)
        token = create_access_token(
            {"sub": str(self.user.id), "email": self.user.email}
        )
        self.headers = {"Authorization": f"Bearer {token}"}

    def tearDown(self):
        self.db.query(FatigueReport).delete()
        self.db.query(User).delete()
        self.db.commit()
        self.db.close()

    def test_create_and_query_range_filters_by_user_and_dates(self):
        res1 = self.client.post(
            "/api/v1/fatigue-reports",
            json={"date": "2026-12-01", "score": 4},
            headers=self.headers,
        )
        self.assertEqual(res1.status_code, 201)
        body1 = res1.json()
        self.assertEqual(body1["score"], 4)
        self.assertEqual(body1["date"], "2026-12-01")

        # Başka bir kullanıcıya ait kayıt sorguya karışmamalı
        self.db.add(
            FatigueReport(
                user_id=self.other_user.id,
                date=date(2026, 12, 2),
                score=2,
            )
        )
        self.db.add(
            FatigueReport(
                user_id=self.user.id,
                date=date(2026, 12, 10),
                score=5,
            )
        )
        self.db.commit()

        res_range = self.client.get(
            "/api/v1/fatigue-reports/range?start=2026-12-01&end=2026-12-31",
            headers=self.headers,
        )
        self.assertEqual(res_range.status_code, 200)
        data = res_range.json()
        self.assertEqual(data["total"], 2)
        self.assertEqual([r["score"] for r in data["reports"]], [4, 5])

    def test_invalid_range_returns_422(self):
        res = self.client.get(
            "/api/v1/fatigue-reports/range?start=2026-12-10&end=2026-12-01",
            headers=self.headers,
        )
        self.assertEqual(res.status_code, 422)

    def test_unauthenticated_returns_401(self):
        res = self.client.get(
            "/api/v1/fatigue-reports/range?start=2026-12-01&end=2026-12-31"
        )
        self.assertEqual(res.status_code, 401)

    def test_monthly_range_query_under_300ms(self):
        start = date(2026, 11, 1)
        for day_offset in range(30):
            self.db.add(
                FatigueReport(
                    user_id=self.user.id,
                    date=start + timedelta(days=day_offset),
                    score=(day_offset % 5) + 1,
                )
            )
        self.db.commit()

        t0 = time.perf_counter()
        res = self.client.get(
            "/api/v1/fatigue-reports/range?start=2026-11-01&end=2026-11-30",
            headers=self.headers,
        )
        elapsed_ms = (time.perf_counter() - t0) * 1000.0

        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["total"], 30)
        self.assertLess(elapsed_ms, 300.0, f"Monthly query took {elapsed_ms:.1f} ms")
