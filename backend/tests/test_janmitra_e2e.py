import io
import os
import sys
from pathlib import Path

import pytest
from httpx import AsyncClient, ASGITransport

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from main import app
from scripts.seed_data import seed, DEMO_PASSWORD


@pytest.fixture(scope="module")
def anyio_backend():
    return "asyncio"


@pytest.mark.asyncio
async def test_health_and_ai_metadata():
    await seed(reset=False)
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        r = await ac.get("/api/health")
        assert r.status_code == 200
        body = r.json()
        assert body["status"] == "healthy"
        assert "embedding" in body["ai_providers"]


@pytest.mark.asyncio
async def test_public_register_enforces_citizen_and_rbac():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        # Attempt privilege escalation on public register
        reg = await ac.post(
            "/api/auth/register",
            json={
                "email": "rbac_test@janmitra.demo",
                "password": "Password123!",
                "full_name": "RBAC Citizen",
                "role": "super_admin",
            },
        )
        assert reg.status_code in (200, 201, 400)
        if reg.status_code in (200, 201):
            data = reg.json()
            assert data["user"]["role"] == "citizen"
            token = data["access_token"]
        else:
            login = await ac.post(
                "/api/auth/login",
                json={"email": "rbac_test@janmitra.demo", "password": "Password123!"},
            )
            assert login.status_code == 200
            token = login.json()["access_token"]

        headers = {"Authorization": f"Bearer {token}"}
        # Citizen MUST be forbidden from admin analytics, users list, audit logs
        assert (await ac.get("/api/analytics/dashboard", headers=headers)).status_code == 403
        assert (await ac.get("/api/users", headers=headers)).status_code == 403
        assert (await ac.get("/api/analytics/audit-logs", headers=headers)).status_code == 403


@pytest.mark.asyncio
async def test_full_hackathon_telugu_workflow_and_routing_correction():
    await seed(reset=False)
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        # 1. Citizen logs in
        cit_login = await ac.post(
            "/api/auth/login",
            json={"email": "citizen@janmitra.demo", "password": DEMO_PASSWORD},
        )
        assert cit_login.status_code == 200
        cit_headers = {"Authorization": f"Bearer {cit_login.json()['access_token']}"}

        # 2. Submit Telugu damaged road complaint in Ward 12
        telugu_text = "మా కాలనీలో రోడ్డు చాలా దెబ్బతిన్నది మరియు పెద్ద గుంతలు ఉన్నాయి. ప్రమాదాలు జరుగుతున్నాయి."
        sub = await ac.post(
            "/api/complaints",
            headers=cit_headers,
            json={
                "title": "వార్డు 12 లో దెబ్బతిన్న రోడ్డు మరియు పెద్ద గుంతలు",
                "description": telugu_text,
                "original_description": telugu_text,
                "language": "te",
                "ward": "Ward 12",
                "zone": "Central Zone",
                "location_address": "Kukatpally Cross, Ward 12",
                "latitude": 17.4850,
                "longitude": 78.4140,
            },
        )
        assert sub.status_code == 201, sub.text
        comp = sub.json()
        comp_id = comp["id"]
        tracking_id = comp["tracking_id"]

        # Verify Steps 1-5: Language detected, translated, original preserved, Roads Dept routed, duplicates found!
        assert comp["language"] == "te"
        assert comp["original_description"] == telugu_text
        assert comp["translated_description"] and "road" in comp["translated_description"].lower()
        assert comp["department"]["code"] == "ROADS"
        assert comp["category"]["code"] == "ROADS_INFRA"
        assert comp["priority"] in ("high", "critical")
        assert len(comp["duplicate_matches"]) >= 1, "Expected semantic duplicate matches in Ward 12!"
        assert comp["ai_classification"]["fallback_mode"] is True

        # 3. Officer logs in & handles complaint
        off_login = await ac.post(
            "/api/auth/login",
            json={"email": "officer.roads@janmitra.demo", "password": DEMO_PASSWORD},
        )
        assert off_login.status_code == 200
        off_headers = {"Authorization": f"Bearer {off_login.json()['access_token']}"}

        st1 = await ac.patch(
            f"/api/complaints/{comp_id}/status",
            headers=off_headers,
            json={"status": "in_progress", "notes": "Asphalt repair crew dispatched."},
        )
        assert st1.status_code == 200
        assert st1.json()["status"] == "in_progress"

        # Upload real PNG magic header bytes as resolution evidence
        png_bytes = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64
        ev = await ac.post(
            f"/api/complaints/{comp_id}/evidence",
            headers=off_headers,
            files={"file": ("repair.png", io.BytesIO(png_bytes), "image/png")},
            data={"description": "Pothole filled and compacted"},
        )
        assert ev.status_code == 200, ev.text

        # Reject spoofed file upload
        spoof = await ac.post(
            "/api/upload/image",
            headers=off_headers,
            files={"file": ("evil.png", io.BytesIO(b"not really a png"), "image/png")},
        )
        assert spoof.status_code == 400

        st2 = await ac.patch(
            f"/api/complaints/{comp_id}/status",
            headers=off_headers,
            json={"status": "resolved", "notes": "Road patched completely."},
        )
        assert st2.status_code == 200
        assert st2.json()["status"] == "resolved"

        # 4. Public tracking masks citizen PII
        track = await ac.get(f"/api/complaints/track/{tracking_id}")
        assert track.status_code == 200
        assert track.json()["citizen"]["email"] == "hidden"
        assert track.json()["status"] == "resolved"

        # 5. Citizen submits feedback
        fb = await ac.post(
            f"/api/complaints/{comp_id}/feedback",
            headers=cit_headers,
            json={"rating": 5, "comments": "Resolved quickly!"},
        )
        assert fb.status_code == 200
        assert fb.json()["rating"] == 5

        # 6. Super Admin logs in, corrects routing on a complaint, checks analytics + AI insights + CSV export + audit logs
        sa_login = await ac.post(
            "/api/auth/login",
            json={"email": "superadmin@janmitra.demo", "password": DEMO_PASSWORD},
        )
        assert sa_login.status_code == 200
        sa_headers = {"Authorization": f"Bearer {sa_login.json()['access_token']}"}

        depts = (await ac.get("/api/departments")).json()
        pwd_dept = next(d for d in depts if d["code"] == "PWD")
        corr = await ac.post(
            f"/api/routing/correct/{comp_id}",
            headers=sa_headers,
            json={
                "correct_department_id": pwd_dept["id"],
                "reason": "Demo verification: drainage culvert beneath road needs PWD review.",
            },
        )
        assert corr.status_code == 200
        corr_body = corr.json()
        assert corr_body["department"]["code"] == "PWD"
        assert corr_body["original_predicted_department"]["code"] == "ROADS"

        dash = await ac.get("/api/analytics/dashboard", headers=sa_headers)
        assert dash.status_code == 200
        assert dash.json()["total_complaints"] >= 37
        assert dash.json()["routing_stats"]["corrected_routings"] >= 3

        insights = await ac.get("/api/analytics/insights", headers=sa_headers)
        assert insights.status_code == 200
        assert len(insights.json()) >= 3

        csv_res = await ac.get("/api/analytics/export/csv", headers=sa_headers)
        assert csv_res.status_code == 200
        assert "Tracking ID" in csv_res.text

        audit = await ac.get("/api/analytics/audit-logs", headers=sa_headers)
        assert audit.status_code == 200
        assert audit.json()["total"] >= 1
    from app.db.base import engine
    await engine.dispose()
