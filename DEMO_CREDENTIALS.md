# JanMitra AI — Demo Credentials & Walkthrough Guide

> **Notice:** All accounts, complaints, names, departments, and phone numbers in this demonstration environment are **clearly fictional test data** created solely for hackathon evaluation.

## Password (All Demo Accounts)

```
Demo@123
```

## Role-Based Accounts

| Role | Name | Email | Department | Language |
|------|------|-------|------------|----------|
| **Super Admin** | Ananya Rao | `superadmin@janmitra.demo` | Global | English |
| **Department Admin** | Suresh Reddy | `admin.water@janmitra.demo` | Water Department | Telugu |
| **Department Admin** | Kavitha Nair | `admin.roads@janmitra.demo` | Roads Department | English |
| **Department Admin** | Rajesh Sharma | `admin.sanitation@janmitra.demo` | Sanitation Department | Hindi |
| **Officer** | Vikram Kumar | `officer.water@janmitra.demo` | Water Department | Telugu |
| **Officer** | Arjun Verma | `officer.roads@janmitra.demo` | Roads Department | English |
| **Officer** | Sunita Patel | `officer.sanitation@janmitra.demo` | Sanitation Department | Hindi |
| **Officer** | Karthik Subramanian | `officer.lighting@janmitra.demo` | Electrical Department | Tamil |
| **Officer** | Deepak Joshi | `officer.pwd@janmitra.demo` | Public Works Department | English |
| **Officer** | Dr. Lakshmi Menon | `officer.health@janmitra.demo` | Health Department | Malayalam |
| **Officer** | Ramesh Yadav | `officer.power@janmitra.demo` | Electricity Department | Hindi |
| **Officer** | Farhan Ali | `officer.transport@janmitra.demo` | Transport Department | English |
| **Citizen** | Ravi Teja | `citizen@janmitra.demo` | — | Telugu |
| **Citizen** | Priya Deshmukh | `priya@janmitra.demo` | — | Hindi |
| **Citizen** | Aravind Krishnan | `aravind@janmitra.demo` | — | Tamil |
| **Citizen** | Sneha Kulkarni | `sneha@janmitra.demo` | — | English |

*(One-click demo login buttons for all four roles are also available directly on `/login`.)*

## Sample Tracking IDs (Public Tracker `/track`)

- `JM-2026-R12001` — Telugu damaged road & potholes in Ward 12 (**Critical**, clustered with 3 similar reports)
- `JM-2026-W50001` — Water supply outage in Ward 5 (**High**, clustered with Hindi/Telugu/English reports)
- `JM-2026-RC001` — Tamil streetlight grievance demonstrating an **Admin Routing Correction** (Electricity → Electrical)
- `JM-2026-RS001` — Resolved water pipeline complaint with **5/5 Citizen Feedback**
- `JM-2026-R12004` — Officer **Reassignment Request** awaiting Department Admin action

## Hackathon End-to-End Demo Script

1. **Citizen submits Telugu complaint**: Sign in as `citizen@janmitra.demo` → **Submit Complaint** → click **Try: Telugu: Damaged Road** → click **Preview AI Analysis** to inspect language detection (`Telugu`), normalized English translation, category (`Roads & Infrastructure`), routed department (`Roads Department`), explainable priority, and Ward 12 semantic duplicate matches → click **Submit Complaint**.
2. **Officer handles & resolves**: Sign in as `officer.roads@janmitra.demo` → open the complaint → update status to **In Progress** → add a progress note → upload a PNG/JPG/PDF resolution photo → mark as **Resolved**.
3. **Citizen tracks & rates**: Visit `/track` with the generated tracking ID (notice citizen email is masked publicly!) or open it inside Citizen Portal → submit a 5-star rating & comment.
4. **Routing correction demo**: Sign in as `superadmin@janmitra.demo` → open any complaint → use **Correct Department Routing** with a reason → check **Routing Rules** & **Audit Logs** to confirm original AI prediction and audit trail are preserved.
5. **Executive analytics**: Open **Global Dashboard** → filter by Department/Ward/Priority → inspect live **AI Insights Panel** and Recharts visualizations → click **Export CSV / JSON**.
