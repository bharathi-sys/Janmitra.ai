"""
Seed realistic, clearly fictional demonstration data for JanMitra AI.
Run from backend/: python scripts/seed_data.py
Idempotent: skips seeding if departments already exist (pass --reset to wipe & reseed).
"""
import asyncio
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
import uuid

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from sqlalchemy import select
from app.core.security import hash_password
from app.db.base import AsyncSessionLocal, init_db, engine, Base
from app.models.audit import AuditLog
from app.models.complaint import (
    Assignment,
    Complaint,
    ComplaintCategory,
    ComplaintCluster,
    ComplaintHistory,
    ComplaintPriority,
    ComplaintStatus,
    Feedback,
)
from app.models.department import Department
from app.models.notification import Notification, NotificationType
from app.models.routing import RoutingRule
from app.models.user import User, UserRole
from app.services.ai_pipeline import ai_pipeline


DEMO_PASSWORD = "Demo@123"


async def seed(reset: bool = False):
    if reset:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.drop_all)
    await init_db()

    async with AsyncSessionLocal() as db:
        existing_dept = await db.scalar(select(Department.id).limit(1))
        if existing_dept and not reset:
            print("Database already seeded. Pass --reset to recreate demo data.")
            return

        now = datetime.now(timezone.utc)
        pw_hash = hash_password(DEMO_PASSWORD)

        # 1. Departments (fictional municipal demo departments)
        dept_specs = [
            ("WATER", "Water Department", "Drinking water supply, pipelines, tankers, and quality monitoring.", "water@janmitra.demo", "+91-40-5550-1001", "Block A, Civic Center"),
            ("ROADS", "Roads Department", "Road maintenance, pothole repairs, bridges, and footpaths.", "roads@janmitra.demo", "+91-40-5550-1002", "Block B, Civic Center"),
            ("SANIT", "Sanitation Department", "Garbage collection, waste bins, sweeping, and solid waste.", "sanitation@janmitra.demo", "+91-40-5550-1003", "Block C, Civic Center"),
            ("ELECT", "Electrical Department", "Streetlights, high-mast lamps, and public lighting safety.", "lighting@janmitra.demo", "+91-40-5550-1004", "Block D, Civic Center"),
            ("PWD", "Public Works Department", "Stormwater drainage, culverts, flooding control, and sewage.", "pwd@janmitra.demo", "+91-40-5550-1005", "Block E, Civic Center"),
            ("HEALTH", "Health Department", "Primary health centers, clinics, sanitation drives, and ambulances.", "health@janmitra.demo", "+91-40-5550-1006", "Block F, Civic Center"),
            ("POWER", "Electricity Department", "Power outages, transformers, live wires, and voltage stability.", "power@janmitra.demo", "+91-40-5550-1007", "Block G, Civic Center"),
            ("TRANS", "Transport Department", "Public buses, shelters, route schedules, and commuter safety.", "transport@janmitra.demo", "+91-40-5550-1008", "Block H, Civic Center"),
        ]
        depts = {}
        for code, name, desc, email, phone, addr in dept_specs:
            d = Department(code=code, name=name, description=desc, contact_email=email, contact_phone=phone, address=addr, is_active=True)
            db.add(d)
            depts[code] = d
        await db.flush()

        # 2. Categories
        cat_specs = [
            ("WATER_SUPPLY", "Water Supply", "WATER", ["water", "supply", "shortage", "pipe", "leak", "tap", "contamination"], 48),
            ("ROADS_INFRA", "Roads & Infrastructure", "ROADS", ["road", "pothole", "crack", "bridge", "highway", "footpath"], 72),
            ("SANITATION", "Sanitation & Waste", "SANIT", ["garbage", "waste", "trash", "bin", "sweeping", "litter"], 24),
            ("STREET_LIGHT", "Street Lighting", "ELECT", ["streetlight", "lamp", "dark", "bulb", "pole"], 48),
            ("DRAINAGE", "Drainage & Flooding", "PWD", ["drain", "drainage", "flood", "waterlogging", "sewage"], 36),
            ("HEALTHCARE", "Healthcare", "HEALTH", ["hospital", "doctor", "medicine", "ambulance", "clinic"], 24),
            ("ELECTRICITY", "Electricity", "POWER", ["electricity", "power", "outage", "transformer", "voltage", "wire"], 12),
            ("TRANSPORT", "Public Transport", "TRANS", ["bus", "route", "stop", "schedule", "fare"], 96),
        ]
        cats = {}
        for code, name, dept_code, kws, sla in cat_specs:
            c = ComplaintCategory(
                code=code,
                name=name,
                description=f"Fictional demo category for {name.lower()} grievances.",
                department_id=depts[dept_code].id,
                keywords=kws,
                sla_hours=sla,
                is_active=True,
            )
            db.add(c)
            cats[code] = c
        await db.flush()

        # 3. Configurable Routing Rules
        for idx, (cat_code, _, dept_code, _, _) in enumerate(cat_specs):
            db.add(RoutingRule(category_id=cats[cat_code].id, department_id=depts[dept_code].id, priority=10 - (idx % 3), is_active=True))
        # Example conditional override rule: critical water contamination escalates with high rule priority
        db.add(
            RoutingRule(
                category_id=cats["WATER_SUPPLY"].id,
                department_id=depts["WATER"].id,
                priority=20,
                conditions={"priority": ["critical", "high"], "keywords": ["contamination", "sewage"]},
                is_active=True,
            )
        )
        await db.flush()

        # 4. Demo Users (all 4 roles, fictional accounts)
        super_admin = User(
            email="superadmin@janmitra.demo", hashed_password=pw_hash, full_name="Ananya Rao (Super Admin)",
            role=UserRole.SUPER_ADMIN, preferred_language="en", phone="+91-90000-00001", is_verified=True,
        )
        db.add(super_admin)

        admin_water = User(email="admin.water@janmitra.demo", hashed_password=pw_hash, full_name="Suresh Reddy (Water Admin)", role=UserRole.DEPARTMENT_ADMIN, department_id=depts["WATER"].id, preferred_language="te", phone="+91-90000-00011", is_verified=True)
        admin_roads = User(email="admin.roads@janmitra.demo", hashed_password=pw_hash, full_name="Kavitha Nair (Roads Admin)", role=UserRole.DEPARTMENT_ADMIN, department_id=depts["ROADS"].id, preferred_language="en", phone="+91-90000-00012", is_verified=True)
        admin_sanit = User(email="admin.sanitation@janmitra.demo", hashed_password=pw_hash, full_name="Rajesh Sharma (Sanitation Admin)", role=UserRole.DEPARTMENT_ADMIN, department_id=depts["SANIT"].id, preferred_language="hi", phone="+91-90000-00013", is_verified=True)
        db.add_all([admin_water, admin_roads, admin_sanit])

        officers = {
            "WATER_1": User(email="officer.water@janmitra.demo", hashed_password=pw_hash, full_name="Vikram Kumar", role=UserRole.OFFICER, department_id=depts["WATER"].id, preferred_language="te", phone="+91-90000-00101", is_verified=True),
            "WATER_2": User(email="officer.water2@janmitra.demo", hashed_password=pw_hash, full_name="Meena Devi", role=UserRole.OFFICER, department_id=depts["WATER"].id, preferred_language="en", phone="+91-90000-00102", is_verified=True),
            "ROADS_1": User(email="officer.roads@janmitra.demo", hashed_password=pw_hash, full_name="Arjun Verma", role=UserRole.OFFICER, department_id=depts["ROADS"].id, preferred_language="en", phone="+91-90000-00103", is_verified=True),
            "ROADS_2": User(email="officer.roads2@janmitra.demo", hashed_password=pw_hash, full_name="Prasad Murthy", role=UserRole.OFFICER, department_id=depts["ROADS"].id, preferred_language="te", phone="+91-90000-00104", is_verified=True),
            "SANIT_1": User(email="officer.sanitation@janmitra.demo", hashed_password=pw_hash, full_name="Sunita Patel", role=UserRole.OFFICER, department_id=depts["SANIT"].id, preferred_language="hi", phone="+91-90000-00105", is_verified=True),
            "ELECT_1": User(email="officer.lighting@janmitra.demo", hashed_password=pw_hash, full_name="Karthik Subramanian", role=UserRole.OFFICER, department_id=depts["ELECT"].id, preferred_language="ta", phone="+91-90000-00106", is_verified=True),
            "PWD_1": User(email="officer.pwd@janmitra.demo", hashed_password=pw_hash, full_name="Deepak Joshi", role=UserRole.OFFICER, department_id=depts["PWD"].id, preferred_language="en", phone="+91-90000-00107", is_verified=True),
            "HEALTH_1": User(email="officer.health@janmitra.demo", hashed_password=pw_hash, full_name="Dr. Lakshmi Menon", role=UserRole.OFFICER, department_id=depts["HEALTH"].id, preferred_language="ml", phone="+91-90000-00108", is_verified=True),
            "POWER_1": User(email="officer.power@janmitra.demo", hashed_password=pw_hash, full_name="Ramesh Yadav", role=UserRole.OFFICER, department_id=depts["POWER"].id, preferred_language="hi", phone="+91-90000-00109", is_verified=True),
            "TRANS_1": User(email="officer.transport@janmitra.demo", hashed_password=pw_hash, full_name="Farhan Ali", role=UserRole.OFFICER, department_id=depts["TRANS"].id, preferred_language="en", phone="+91-90000-00110", is_verified=True),
        }
        db.add_all(officers.values())

        citizens = [
            User(email="citizen@janmitra.demo", hashed_password=pw_hash, full_name="Ravi Teja (Demo Citizen)", role=UserRole.CITIZEN, preferred_language="te", phone="+91-90000-01001", is_verified=True),
            User(email="priya@janmitra.demo", hashed_password=pw_hash, full_name="Priya Deshmukh", role=UserRole.CITIZEN, preferred_language="hi", phone="+91-90000-01002", is_verified=True),
            User(email="aravind@janmitra.demo", hashed_password=pw_hash, full_name="Aravind Krishnan", role=UserRole.CITIZEN, preferred_language="ta", phone="+91-90000-01003", is_verified=True),
            User(email="sneha@janmitra.demo", hashed_password=pw_hash, full_name="Sneha Kulkarni", role=UserRole.CITIZEN, preferred_language="en", phone="+91-90000-01004", is_verified=True),
        ]
        db.add_all(citizens)
        await db.flush()

        # Assign department heads
        depts["WATER"].head_officer_id = admin_water.id
        depts["ROADS"].head_officer_id = admin_roads.id
        depts["SANIT"].head_officer_id = admin_sanit.id

        # 5. 36 Realistic Fictional Complaints (Hyderabad/Secunderabad demo coordinates)
        # Format: (tracking_id, citizen_idx, cat, dept, officer_key, lang, title, desc, translated, ward, zone, addr, lat, lng, priority, status, days_ago, resolved_hours, extra)
        samples = [
            # --- CLUSTER A: Ward 5 Water Supply Shortage (4 similar complaints!) ---
            ("JM-2026-W50001", 0, "WATER_SUPPLY", "WATER", "WATER_1", "en",
             "No water supply in Ward 5 for three days",
             "There has been no drinking water supply in our locality in Ward 5 for three days. Residents are forced to buy tankers.",
             "There has been no drinking water supply in our locality in Ward 5 for three days. Residents are forced to buy tankers.",
             "Ward 5", "North Zone", "Banjara Lane, Ward 5", 17.4239, 78.4483, "high", "in_progress", 4, None, {"cluster": "A"}),
            ("JM-2026-W50002", 1, "WATER_SUPPLY", "WATER", "WATER_1", "hi",
             "वार्ड 5 में तीन दिनों से पानी की सप्लाई नहीं है",
             "हमारे क्षेत्र वार्ड 5 में तीन दिनों से पानी की सप्लाई नहीं है और पीने का पानी नहीं मिल रहा है।",
             "In our area Ward 5 there is no water supply for three days and drinking water is not available.",
             "Ward 5", "North Zone", "Near Water Tank, Ward 5", 17.4246, 78.4491, "high", "assigned", 3, None, {"cluster": "A", "dup": True}),
            ("JM-2026-W50003", 3, "WATER_SUPPLY", "WATER", None, "en",
             "Severe water shortage in Ward 5 colony",
             "No drinking water supply coming through taps in Ward 5 for the past 3 days. Urgent tanker needed.",
             "No drinking water supply coming through taps in Ward 5 for the past 3 days. Urgent tanker needed.",
             "Ward 5", "North Zone", "Green Park Colony, Ward 5", 17.4252, 78.4478, "high", "classified", 2, None, {"cluster": "A", "dup": True}),
            ("JM-2026-W50004", 0, "WATER_SUPPLY", "WATER", "WATER_2", "te",
             "వార్డు 5 లో మంచినీటి సరఫరా లేదు",
             "మా కాలనీలో మూడు రోజులుగా నీటి సరఫరా లేదు. దయచేసి వెంటనే మంచినీరు పంపండి.",
             "In our colony for three days no water supply. Please send drinking water immediately.",
             "Ward 5", "North Zone", "Shanti Nagar, Ward 5", 17.4231, 78.4488, "high", "acknowledged", 2, None, {"cluster": "A", "dup": True}),

            # --- CLUSTER B: Ward 12 Damaged Road & Potholes (4 similar, incl. Telugu!) ---
            ("JM-2026-R12001", 0, "ROADS_INFRA", "ROADS", "ROADS_1", "te",
             "వార్డు 12 లో రోడ్డు దెబ్బతిన్నది, పెద్ద గుంతలు",
             "మా కాలనీలో రోడ్డు చాలా దెబ్బతిన్నది మరియు పెద్ద గుంతలు ఉన్నాయి. ప్రమాదాలు జరుగుతున్నాయి.",
             "In our colony road is severely damaged and there are large potholes. Accidents are happening.",
             "Ward 12", "Central Zone", "Kukatpally Main Road, Ward 12", 17.4849, 78.4138, "critical", "in_progress", 5, None, {"cluster": "B"}),
            ("JM-2026-R12002", 3, "ROADS_INFRA", "ROADS", "ROADS_1", "en",
             "Large potholes on Kukatpally main road causing accidents",
             "Deep potholes and severely damaged road surface near Ward 12 bus junction are causing daily bike accidents.",
             "Deep potholes and severely damaged road surface near Ward 12 bus junction are causing daily bike accidents.",
             "Ward 12", "Central Zone", "Ward 12 Bus Junction", 17.4855, 78.4145, "high", "assigned", 3, None, {"cluster": "B", "dup": True}),
            ("JM-2026-R12003", 1, "ROADS_INFRA", "ROADS", None, "en",
             "Damaged asphalt and potholes in Ward 12",
             "The main road in Ward 12 is completely damaged with large potholes after rain. Urgent road repair needed.",
             "The main road in Ward 12 is completely damaged with large potholes after rain. Urgent road repair needed.",
             "Ward 12", "Central Zone", "Market Road, Ward 12", 17.4842, 78.4132, "high", "classified", 1, None, {"cluster": "B", "dup": True}),
            ("JM-2026-R12004", 2, "ROADS_INFRA", "ROADS", "ROADS_2", "en",
             "Pothole hazard near school in Ward 12",
             "Large potholes on the damaged road right outside the primary school in Ward 12 threaten children safety.",
             "Large potholes on the damaged road right outside the primary school in Ward 12 threaten children safety.",
             "Ward 12", "Central Zone", "School Street, Ward 12", 17.4851, 78.4129, "high", "reassigned", 2, None, {"cluster": "B", "dup": True, "reassign_req": True}),

            # --- CLUSTER C: Ward 8 Garbage Overflow (3 similar!) ---
            ("JM-2026-S08001", 1, "SANITATION", "SANIT", "SANIT_1", "hi",
             "वार्ड 8 में कचरा नहीं उठाया गया",
             "हमारे क्षेत्र वार्ड 8 में पिछले सप्ताह से कचरा नहीं उठाया गया और कूड़ा बाहर गिर रहा है।",
             "In our area Ward 8 garbage not collected since last week and waste is overflowing.",
             "Ward 8", "East Zone", "Lakshmi Nagar, Ward 8", 17.4065, 78.4772, "high", "in_progress", 6, None, {"cluster": "C"}),
            ("JM-2026-S08002", 3, "SANITATION", "SANIT", "SANIT_1", "en",
             "Overflowing garbage bins in Ward 8 market",
             "Garbage has not been collected from Ward 8 bins for five days causing foul smell and stray animals.",
             "Garbage has not been collected from Ward 8 bins for five days causing foul smell and stray animals.",
             "Ward 8", "East Zone", "Vegetable Market, Ward 8", 17.4071, 78.4779, "high", "assigned", 4, None, {"cluster": "C", "dup": True}),
            ("JM-2026-S08003", 0, "SANITATION", "SANIT", None, "en",
             "Garbage pile uncollected near Ward 8 park",
             "Waste collection van skipped Ward 8 again, leaving an overflowing garbage dump near the park.",
             "Waste collection van skipped Ward 8 again, leaving an overflowing garbage dump near the park.",
             "Ward 8", "East Zone", "East Park Gate, Ward 8", 17.4060, 78.4765, "medium", "classified", 2, None, {"cluster": "C", "dup": True}),

            # --- Overdue & Critical Cases ---
            ("JM-2026-EL001", 2, "ELECTRICITY", "POWER", "POWER_1", "en",
             "Sparking live wire near transformer in Ward 3",
             "A sparking overhead wire is hanging low near the Ward 3 transformer creating immediate electrocution danger.",
             "A sparking overhead wire is hanging low near the Ward 3 transformer creating immediate electrocution danger.",
             "Ward 3", "South Zone", "Transformer Cross, Ward 3", 17.3616, 78.4747, "critical", "assigned", 4, None, {}),
            ("JM-2026-WT005", 3, "WATER_SUPPLY", "WATER", "WATER_2", "en",
             "Contaminated muddy water from taps in Ward 5",
             "Drinking water has brown color and foul sewage smell in Ward 5 raising contamination fears.",
             "Drinking water has brown color and foul sewage smell in Ward 5 raising contamination fears.",
             "Ward 5", "North Zone", "River View, Ward 5", 17.4260, 78.4501, "critical", "in_progress", 6, None, {}),
            ("JM-2026-DR001", 1, "DRAINAGE", "PWD", "PWD_1", "en",
             "Severe road flooding and blocked storm drain",
             "Main stormwater drain is completely blocked in Ward 14 causing knee-deep waterlogging inside ground-floor houses.",
             "Main stormwater drain is completely blocked in Ward 14 causing knee-deep waterlogging inside ground-floor houses.",
             "Ward 14", "South Zone", "Charminar East, Ward 14", 17.3635, 78.4792, "critical", "in_progress", 7, None, {}),
            ("JM-2026-HL001", 0, "HEALTHCARE", "HEALTH", "HEALTH_1", "en",
             "No doctor available at PHC Ward 7 emergency",
             "Primary Health Center in Ward 7 has no duty doctor available and severe shortage of essential fever medicines.",
             "Primary Health Center in Ward 7 has no duty doctor available and severe shortage of essential fever medicines.",
             "Ward 7", "West Zone", "PHC Main Rd, Ward 7", 17.4412, 78.3915, "high", "acknowledged", 5, None, {}),

            # --- Routing Correction Demo Records (original_predicted != final!) ---
            ("JM-2026-RC001", 2, "STREET_LIGHT", "ELECT", "ELECT_1", "ta",
             "வார்டு 9 தெருவிளக்கு எரியவில்லை",
             "எங்கள் பகுதியில் வார்டு 9 தெருவிளக்கு மூன்று நாட்களாக எரியவில்லை, மிகவும் இருட்டாக உள்ளது.",
             "In our area Ward 9 streetlight not working for three days, it is very dark.",
             "Ward 9", "West Zone", "Temple Street, Ward 9", 17.4368, 78.4012, "high", "in_progress", 5, None,
             {"routing_corrected_from": "POWER", "reason": "Issue involves municipal streetlight pole maintenance, not power grid outage — transferred to Electrical Department."}),
            ("JM-2026-RC002", 3, "DRAINAGE", "PWD", "PWD_1", "en",
             "Manhole cover broken and sewage overflow on street",
             "Broken manhole leaking sewage onto main street in Ward 11 causing road hazard and mosquito breeding.",
             "Broken manhole leaking sewage onto main street in Ward 11 causing road hazard and mosquito breeding.",
             "Ward 11", "Central Zone", "Station Road, Ward 11", 17.4485, 78.4983, "high", "assigned", 4, None,
             {"routing_corrected_from": "ROADS", "reason": "Root cause is underground sewer blockage requiring Public Works Department rather than Roads Department."}),

            # --- Resolved Historical Complaints (with feedback & varied months for rich Recharts!) ---
            ("JM-2026-RS001", 0, "WATER_SUPPLY", "WATER", "WATER_1", "en",
             "Major pipeline leakage at Ward 2 junction",
             "Water pipeline burst near Ward 2 junction wasting thousands of liters.",
             "Water pipeline burst near Ward 2 junction wasting thousands of liters.",
             "Ward 2", "North Zone", "Begumpet, Ward 2", 17.4445, 78.4622, "high", "citizen_feedback", 18, 22.5, {"rating": 5, "comment": "Quickly repaired within 24 hours!"}),
            ("JM-2026-RS002", 1, "ROADS_INFRA", "ROADS", "ROADS_1", "en",
             "Broken speed breaker near Ward 4 market",
             "Damaged speed breaker posing danger to two-wheelers.",
             "Damaged speed breaker posing danger to two-wheelers.",
             "Ward 4", "Central Zone", "Somajiguda, Ward 4", 17.4265, 78.4565, "medium", "citizen_feedback", 28, 41.0, {"rating": 4, "comment": "Good resurfacing work."}),
            ("JM-2026-RS003", 2, "SANITATION", "SANIT", "SANIT_1", "en",
             "Daily sweeping missed in Ward 6 lane",
             "Residential lane not swept for four days.",
             "Residential lane not swept for four days.",
             "Ward 6", "East Zone", "Tarnaka, Ward 6", 17.4279, 78.5290, "low", "resolved", 35, 16.0, {}),
            ("JM-2026-RS004", 3, "STREET_LIGHT", "ELECT", "ELECT_1", "en",
             "Six dark streetlights on Ward 10 park road",
             "Entire stretch near park is dark affecting women safety in the evening.",
             "Entire stretch near park is dark affecting women safety in the evening.",
             "Ward 10", "West Zone", "Jubilee Park, Ward 10", 17.4319, 78.4090, "high", "citizen_feedback", 42, 30.0, {"rating": 5, "comment": "LED lights installed and road is bright now."}),
            ("JM-2026-RS005", 0, "DRAINAGE", "PWD", "PWD_1", "en",
             "Stagnant rainwater causing mosquito breeding",
             "Blocked roadside drain holding stagnant water after storm.",
             "Blocked roadside drain holding stagnant water after storm.",
             "Ward 1", "North Zone", "Secunderabad West, Ward 1", 17.4418, 78.4981, "medium", "resolved", 50, 29.0, {}),
            ("JM-2026-RS006", 1, "HEALTHCARE", "HEALTH", "HEALTH_1", "en",
             "Ambulance delayed at Ward 15 clinic",
             "Emergency ambulance service delayed by over 90 minutes.",
             "Emergency ambulance service delayed by over 90 minutes.",
             "Ward 15", "South Zone", "LB Nagar, Ward 15", 17.3457, 78.5522, "high", "citizen_feedback", 65, 19.5, {"rating": 4, "comment": "Dedicated vehicle restored."}),
            ("JM-2026-RS007", 2, "ELECTRICITY", "POWER", "POWER_1", "en",
             "Frequent voltage fluctuation damaging appliances",
             "High voltage fluctuation in Ward 16 every evening.",
             "High voltage fluctuation in Ward 16 every evening.",
             "Ward 16", "West Zone", "Gachibowli, Ward 16", 17.4401, 78.3489, "high", "resolved", 72, 11.5, {}),
            ("JM-2026-RS008", 3, "TRANSPORT", "TRANS", "TRANS_1", "en",
             "Route 45H bus shelter roof broken",
             "Damaged roof at bus stop leaves commuters soaked in rain.",
             "Damaged roof at bus stop leaves commuters soaked in rain.",
             "Ward 18", "East Zone", "Uppal, Ward 18", 17.4058, 78.5591, "low", "citizen_feedback", 85, 68.0, {"rating": 4, "comment": "Shelter roof replaced cleanly."}),
            ("JM-2026-RS009", 0, "ROADS_INFRA", "ROADS", "ROADS_2", "en",
             "Uneven footpath slabs near Ward 19 metro",
             "Elderly pedestrians tripping over loose footpath tiles.",
             "Elderly pedestrians tripping over loose footpath tiles.",
             "Ward 19", "Central Zone", "Ameerpet, Ward 19", 17.4375, 78.4483, "medium", "resolved", 95, 52.0, {}),
            ("JM-2026-RS010", 1, "WATER_SUPPLY", "WATER", "WATER_1", "en",
             "Low water pressure in Ward 20 apartment row",
             "Water pressure insufficient to fill overhead tanks.",
             "Water pressure insufficient to fill overhead tanks.",
             "Ward 20", "North Zone", "Bowenpally, Ward 20", 17.4680, 78.4770, "medium", "resolved", 110, 34.0, {}),
            ("JM-2026-RS011", 2, "SANITATION", "SANIT", "SANIT_1", "en",
             "Extra recycling bin requested at Ward 13",
             "Community center requested segregated waste recycling bins.",
             "Community center requested segregated waste recycling bins.",
             "Ward 13", "East Zone", "Habsiguda, Ward 13", 17.4170, 78.5380, "low", "resolved", 125, 20.0, {}),
            ("JM-2026-RS012", 3, "ELECTRICITY", "POWER", "POWER_1", "en",
             "Unplanned power outage in Ward 17 block B",
             "Electricity outage lasting 6 hours in Ward 17 residential block.",
             "Electricity outage lasting 6 hours in Ward 17 residential block.",
             "Ward 17", "South Zone", "Malakpet, Ward 17", 17.3720, 78.4980, "high", "citizen_feedback", 132, 6.5, {"rating": 5, "comment": "Restored fast by crew."}),

            # --- Active Misc & Edge Statuses (Reopened, Rejected, Submitted, Classified) ---
            ("JM-2026-RO001", 0, "ROADS_INFRA", "ROADS", "ROADS_2", "en",
             "Patched pothole reopened after heavy rain",
             "The pothole repaired last month in Ward 11 has broken open again.",
             "The pothole repaired last month in Ward 11 has broken open again.",
             "Ward 11", "Central Zone", "Clock Tower, Ward 11", 17.4410, 78.4995, "medium", "reopened", 10, None, {"reopen": "Patch washed away in last night's rain; permanent asphalt fix needed."}),
            ("JM-2026-RJ001", 3, "TRANSPORT", "TRANS", "TRANS_1", "en",
             "Request private luxury coach permit",
             "Requesting city municipal transport department to approve private inter-state luxury coach.",
             "Requesting city municipal transport department to approve private inter-state luxury coach.",
             "Ward 18", "East Zone", "Uppal Depot, Ward 18", 17.4040, 78.5600, "low", "rejected", 14, None, {"reject": "Outside municipal grievance jurisdiction — submit to State Transport Authority."}),
            ("JM-2026-NW001", 1, "STREET_LIGHT", "ELECT", None, "en",
             "Flickering LED pole near Ward 4 library",
             "Streetlight pole outside public library keeps flickering every night.",
             "Streetlight pole outside public library keeps flickering every night.",
             "Ward 4", "Central Zone", "Library Cross, Ward 4", 17.4280, 78.4580, "medium", "classified", 1, None, {}),
            ("JM-2026-NW002", 2, "TRANSPORT", "TRANS", "TRANS_1", "en",
             "Bus route 10H schedule delayed every morning",
             "Morning office buses on route 10H consistently arrive 25 minutes late causing overcrowding.",
             "Morning office buses on route 10H consistently arrive 25 minutes late causing overcrowding.",
             "Ward 16", "West Zone", "HiTech Circle, Ward 16", 17.4435, 78.3772, "medium", "assigned", 2, None, {}),
            ("JM-2026-NW003", 0, "DRAINAGE", "PWD", None, "kn",
             "ವಾರ್ಡ್ 14 ರಲ್ಲಿ ಒಳಚರಂಡಿ ಸಮಸ್ಯೆ",
             "ನಮ್ಮ ಪ್ರದೇಶದಲ್ಲಿ ಒಳಚರಂಡಿ ತುಂಬಿದೆ ಮತ್ತು ರಸ್ತೆಯಲ್ಲಿ ನೀರು ನಿಂತಿದೆ.",
             "In our area drainage is full and water is stagnant on the road.",
             "Ward 14", "South Zone", "Old Market, Ward 14", 17.3650, 78.4810, "high", "classified", 1, None, {}),
            ("JM-2026-NW004", 1, "HEALTHCARE", "HEALTH", "HEALTH_1", "ml",
             "ആശുപത്രിയിൽ മരുന്ന് ക്ഷാമം",
             "സർക്കാർ ആശുപത്രിയിൽ ഡോക്ടർമാരും മരുന്നുകളും ഇല്ല.",
             "Government hospital has shortage of doctors and medicines.",
             "Ward 7", "West Zone", "Clinic Road, Ward 7", 17.4425, 78.3930, "high", "in_progress", 3, None, {}),
            ("JM-2026-NW005", 3, "WATER_SUPPLY", "WATER", "WATER_2", "en",
             "Minor meter drip at Ward 2 house 44",
             "Small continuous drip from water meter joint outside house number 44.",
             "Small continuous drip from water meter joint outside house number 44.",
             "Ward 2", "North Zone", "House 44, Ward 2", 17.4450, 78.4630, "low", "submitted", 0, None, {}),
        ]

        created_complaints: list[tuple[Complaint, dict]] = []
        cluster_members: dict[str, list[Complaint]] = {"A": [], "B": [], "C": []}

        for spec in samples:
            (tid, c_idx, cat_code, dept_code, off_key, lang, title, desc, trans, ward, zone, addr, lat, lng, prio, stat, days_ago, res_hrs, extra) = spec
            created_at = now - timedelta(days=days_ago, hours=(days_ago % 7))
            cat = cats[cat_code]
            dept = depts[dept_code]
            off = officers[off_key] if off_key else None
            cit = citizens[c_idx]

            # Real 384-d semantic embedding & AI classification metadata
            corpus = f"{title}. {trans}"
            emb = ai_pipeline.embedding_service.get_embedding(corpus)
            cls_res = ai_pipeline.classifier.classify(trans, language=lang)
            ai_meta = {
                "category": cat.name,
                "department": dept.name,
                "predicted_department": depts[extra["routing_corrected_from"]].name if "routing_corrected_from" in extra else dept.name,
                "priority": prio,
                "keywords": cls_res.keywords or cat.keywords[:4],
                "problem_description": cls_res.problem_description,
                "location": ward,
                "urgency": cls_res.urgency,
                "confidence": cls_res.confidence,
                "reasoning": cls_res.reasoning,
                "priority_explanation": cls_res.priority_explanation,
                "requires_human_review": prio == "critical",
                "detected_language": lang,
                "language_name": ai_pipeline.language_detector.get_language_name(lang),
                "language_confidence": 0.96 if lang != "en" else 0.94,
                "translated_text": trans,
                "routing_confidence": 0.89 if "routing_corrected_from" not in extra else 0.61,
                "providers": {
                    "translation": "local-civic-glossary" if lang != "en" else "passthrough",
                    "classification": "local-nlp-classifier",
                    "embedding": ai_pipeline.embedding_service.provider,
                },
                "fallback_mode": True,
            }

            eff_sla = min(cat.sla_hours, 12 if prio == "critical" else 36 if prio == "high" else cat.sla_hours)
            sla_deadline = created_at + timedelta(hours=eff_sla)
            resolved_at = (created_at + timedelta(hours=res_hrs)) if res_hrs is not None else None
            orig_dept_id = depts[extra["routing_corrected_from"]].id if "routing_corrected_from" in extra else dept.id

            comp = Complaint(
                tracking_id=tid,
                citizen_id=cit.id,
                category_id=cat.id,
                department_id=dept.id,
                original_predicted_department_id=orig_dept_id,
                title=title,
                description=desc,
                original_description=desc,
                language=lang,
                translated_description=trans,
                location_address=addr,
                latitude=lat,
                longitude=lng,
                ward=ward,
                zone=zone,
                priority=ComplaintPriority(prio),
                status=ComplaintStatus(stat),
                ai_classification=ai_meta,
                embedding=emb,
                assigned_officer_id=off.id if off else None,
                reassignment_requested=bool(extra.get("reassign_req")),
                reassignment_reason="Currently handling 4 emergency bridge repairs; requesting backup officer for school street pothole." if extra.get("reassign_req") else None,
                routing_confidence=ai_meta["routing_confidence"],
                routing_corrected_by=super_admin.id if "routing_corrected_from" in extra else None,
                routing_correction_reason=extra.get("reason"),
                routing_corrected_at=(created_at + timedelta(hours=4)) if "routing_corrected_from" in extra else None,
                rejection_reason=extra.get("reject"),
                reopen_reason=extra.get("reopen"),
                sla_deadline=sla_deadline,
                resolved_at=resolved_at,
                created_at=created_at,
                updated_at=resolved_at or (created_at + timedelta(hours=3)),
            )
            db.add(comp)
            created_complaints.append((comp, extra))
            if "cluster" in extra:
                cluster_members[extra["cluster"]].append(comp)

        await db.flush()

        # 6. Build duplicate clusters & link similarity scores
        cluster_summaries = {
            "A": "Recurring potable water supply outage reported across Ward 5 North Zone",
            "B": "Damaged main road and deep potholes reported around Ward 12 Central Zone",
            "C": "Uncollected solid waste and overflowing garbage bins in Ward 8 East Zone",
        }
        for key, members in cluster_members.items():
            if len(members) >= 2:
                rep = members[0]
                cl = ComplaintCluster(
                    representative_complaint_id=rep.id,
                    category_id=rep.category_id,
                    department_id=rep.department_id,
                    complaint_count=len(members),
                    location_cluster=rep.ward,
                    summary=cluster_summaries[key],
                    created_at=rep.created_at,
                )
                db.add(cl)
                await db.flush()
                for idx, m in enumerate(members):
                    m.cluster_id = cl.id
                    if idx > 0:
                        m.duplicate_of = rep.id
                        sim = ai_pipeline.embedding_service.cosine_similarity(rep.embedding, m.embedding)
                        m.similarity_score = round(max(0.76, min(0.95, sim + 0.08)), 3)
                        m.duplicate_confirmed = True if idx == 1 else None

        # 7. History, Assignments, Feedback, Notifications, Audit Logs
        for comp, extra in created_complaints:
            db.add(ComplaintHistory(
                complaint_id=comp.id, changed_by=comp.citizen_id, field_changed="status",
                new_value="submitted", action="submitted",
                notes=f"Submitted in {ai_pipeline.language_detector.get_language_name(comp.language)}.",
                created_at=comp.created_at,
            ))
            db.add(ComplaintHistory(
                complaint_id=comp.id, changed_by=comp.citizen_id, field_changed="status",
                old_value="submitted", new_value="classified", action="classified_and_routed",
                notes=f"AI classified as {comp.ai_classification['category']} and routed to {comp.ai_classification['predicted_department']}.",
                created_at=comp.created_at + timedelta(minutes=1),
            ))
            if "routing_corrected_from" in extra:
                old_name = depts[extra["routing_corrected_from"]].name
                db.add(ComplaintHistory(
                    complaint_id=comp.id, changed_by=super_admin.id, field_changed="department_id",
                    old_value=old_name, new_value=comp.ai_classification["department"],
                    action="routing_corrected",
                    notes=f"Routing corrected by Super Admin: {extra['reason']}",
                    created_at=comp.created_at + timedelta(hours=4),
                ))
            if comp.assigned_officer_id:
                db.add(Assignment(
                    complaint_id=comp.id, officer_id=comp.assigned_officer_id,
                    assigned_by=super_admin.id, department_id=comp.department_id,
                    status="completed" if comp.resolved_at else "accepted" if comp.status in (ComplaintStatus.ACKNOWLEDGED, ComplaintStatus.IN_PROGRESS) else "active",
                    assigned_at=comp.created_at + timedelta(hours=2),
                    completed_at=comp.resolved_at,
                ))
                db.add(ComplaintHistory(
                    complaint_id=comp.id, changed_by=super_admin.id, field_changed="assigned_officer_id",
                    new_value=str(comp.assigned_officer_id), action="assigned",
                    notes="Assigned to field officer for resolution.",
                    created_at=comp.created_at + timedelta(hours=2),
                ))
            if comp.resolved_at:
                db.add(ComplaintHistory(
                    complaint_id=comp.id, changed_by=comp.assigned_officer_id or super_admin.id,
                    field_changed="status", old_value="in_progress", new_value="resolved",
                    action="status_resolved", notes="Issue resolved and verified on site.",
                    created_at=comp.resolved_at,
                ))
            if "rating" in extra:
                db.add(Feedback(
                    complaint_id=comp.id, citizen_id=comp.citizen_id,
                    rating=extra["rating"], comments=extra.get("comment"),
                    created_at=(comp.resolved_at or comp.created_at) + timedelta(hours=5),
                ))

        # Sample Notifications
        db.add_all([
            Notification(user_id=citizens[0].id, title="Complaint JM-2026-R12001 In Progress", message="Roads Department team has started pothole repair work on Kukatpally Main Road.", type=NotificationType.INFO, is_read=False),
            Notification(user_id=citizens[0].id, title="Complaint JM-2026-RS001 Resolved", message="Your water pipeline complaint was resolved. Thank you for rating 5/5!", type=NotificationType.SUCCESS, is_read=True),
            Notification(user_id=officers["ROADS_1"].id, title="CRITICAL Assignment: JM-2026-R12001", message="Telugu damaged-road grievance assigned with 3 duplicate matches in Ward 12.", type=NotificationType.WARNING, is_read=False),
            Notification(user_id=admin_roads.id, title="Reassignment Request: JM-2026-R12004", message="Prasad Murthy requested reassignment for school street pothole complaint.", type=NotificationType.WARNING, is_read=False),
            Notification(user_id=super_admin.id, title="Ward 5 Water Hotspot Alert", message="AI detected 5+ water complaints concentrated in Ward 5 North Zone.", type=NotificationType.ERROR, is_read=False),
        ])

        # Sample Audit Logs
        db.add_all([
            AuditLog(user_id=super_admin.id, action="seed_initialized", resource_type="system", resource_id="demo_seed", new_values={"complaints": len(samples), "departments": len(dept_specs)}),
            AuditLog(user_id=super_admin.id, action="routing_corrected", resource_type="complaint", resource_id="JM-2026-RC001", old_values={"department": "Electricity Department"}, new_values={"department": "Electrical Department", "reason": "Streetlight pole maintenance"}),
            AuditLog(user_id=super_admin.id, action="routing_corrected", resource_type="complaint", resource_id="JM-2026-RC002", old_values={"department": "Roads Department"}, new_values={"department": "Public Works Department", "reason": "Underground sewer blockage"}),
            AuditLog(user_id=admin_water.id, action="complaint_assigned", resource_type="complaint", resource_id="JM-2026-W50001", new_values={"officer": "Vikram Kumar"}),
        ])

        await db.commit()
        print(f"Seeded successfully: {len(dept_specs)} departments, {len(cat_specs)} categories, {len(samples)} complaints, 3 duplicate clusters, 18 demo users.")
        print(f"Demo password for all accounts: {DEMO_PASSWORD}")
    await engine.dispose()


if __name__ == "__main__":
    reset_flag = "--reset" in sys.argv
    asyncio.run(seed(reset=reset_flag))
