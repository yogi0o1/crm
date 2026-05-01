from dotenv import load_dotenv
from pathlib import Path
ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import os
import logging
import uuid
import bcrypt
import jwt as pyjwt
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Literal

from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Response, Query
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr


# --- DB ---
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

JWT_ALGORITHM = "HS256"
JWT_SECRET = os.environ["JWT_SECRET"]

ROLES = ("admin", "sales", "support")
CUSTOMER_STATUSES = ("Lead", "Prospect", "Customer")
LEAD_STAGES = ("New", "Contacted", "Qualified", "Converted", "Lost")
DEAL_STAGES = ("Initiated", "Negotiation", "Won", "Lost")
TASK_STATUSES = ("pending", "completed")


# --- Helpers ---
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


def create_access_token(user_id: str, email: str, role: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(hours=12),
        "type": "access",
    }
    return pyjwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def create_refresh_token(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(days=7),
        "type": "refresh",
    }
    return pyjwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def set_auth_cookies(response: Response, access: str, refresh: str):
    response.set_cookie("access_token", access, httponly=True, secure=False, samesite="lax", max_age=43200, path="/")
    response.set_cookie("refresh_token", refresh, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")


def clear_auth_cookies(response: Response):
    response.delete_cookie("access_token", path="/")
    response.delete_cookie("refresh_token", path="/")


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def public_user(user: dict) -> dict:
    return {
        "id": user["id"],
        "email": user["email"],
        "name": user.get("name", ""),
        "role": user["role"],
        "created_at": user.get("created_at"),
    }


# --- Models ---
class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str = Field(min_length=1)
    role: Literal["admin", "sales", "support"] = "sales"


class PublicRegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str = Field(min_length=1)
    role: Literal["sales", "support"] = "sales"


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class CustomerIn(BaseModel):
    name: str
    email: Optional[EmailStr] = None
    phone: Optional[str] = ""
    company: Optional[str] = ""
    status: Literal["Lead", "Prospect", "Customer"] = "Lead"
    notes: Optional[str] = ""


class CustomerUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    company: Optional[str] = None
    status: Optional[Literal["Lead", "Prospect", "Customer"]] = None
    notes: Optional[str] = None


class LeadIn(BaseModel):
    name: str
    email: Optional[EmailStr] = None
    phone: Optional[str] = ""
    company: Optional[str] = ""
    source: Optional[str] = ""
    stage: Literal["New", "Contacted", "Qualified", "Converted", "Lost"] = "New"
    assigned_to: Optional[str] = None
    notes: Optional[str] = ""


class LeadUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    company: Optional[str] = None
    source: Optional[str] = None
    stage: Optional[Literal["New", "Contacted", "Qualified", "Converted", "Lost"]] = None
    assigned_to: Optional[str] = None
    notes: Optional[str] = None


class DealIn(BaseModel):
    title: str
    customer_id: Optional[str] = None
    value: float = 0.0
    stage: Literal["Initiated", "Negotiation", "Won", "Lost"] = "Initiated"
    assigned_to: Optional[str] = None
    notes: Optional[str] = ""


class DealUpdate(BaseModel):
    title: Optional[str] = None
    customer_id: Optional[str] = None
    value: Optional[float] = None
    stage: Optional[Literal["Initiated", "Negotiation", "Won", "Lost"]] = None
    assigned_to: Optional[str] = None
    notes: Optional[str] = None


class TaskIn(BaseModel):
    title: str
    description: Optional[str] = ""
    due_date: Optional[str] = None
    assigned_to: Optional[str] = None
    customer_id: Optional[str] = None
    status: Literal["pending", "completed"] = "pending"


class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    due_date: Optional[str] = None
    assigned_to: Optional[str] = None
    customer_id: Optional[str] = None
    status: Optional[Literal["pending", "completed"]] = None


# --- App ---
app = FastAPI(title="Cvengine CRM API")
api = APIRouter(prefix="/api")


# --- Auth Dependency ---
async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = pyjwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except pyjwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except pyjwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")


def require_role(*allowed_roles):
    async def checker(user: dict = Depends(get_current_user)) -> dict:
        if user["role"] not in allowed_roles:
            raise HTTPException(status_code=403, detail="Insufficient permissions")
        return user
    return checker


# --- Brute force ---
async def check_lockout(identifier: str):
    rec = await db.login_attempts.find_one({"identifier": identifier})
    if rec and rec.get("count", 0) >= 5:
        locked_until = rec.get("locked_until")
        if locked_until and datetime.fromisoformat(locked_until) > datetime.now(timezone.utc):
            raise HTTPException(status_code=429, detail="Too many failed attempts. Try again later.")


async def record_failed(identifier: str):
    rec = await db.login_attempts.find_one({"identifier": identifier})
    count = (rec.get("count", 0) if rec else 0) + 1
    update = {"count": count, "updated_at": now_iso()}
    if count >= 5:
        update["locked_until"] = (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat()
    await db.login_attempts.update_one({"identifier": identifier}, {"$set": update}, upsert=True)


async def clear_failed(identifier: str):
    await db.login_attempts.delete_one({"identifier": identifier})


# --- Activity logger ---
async def log_activity(actor_id: str, actor_name: str, action: str, target_type: str, target_id: str, target_name: str = ""):
    doc = {
        "id": str(uuid.uuid4()),
        "actor_id": actor_id,
        "actor_name": actor_name,
        "action": action,
        "target_type": target_type,
        "target_id": target_id,
        "target_name": target_name,
        "created_at": now_iso(),
    }
    await db.activities.insert_one(doc)


# --- AUTH ROUTES ---
@api.post("/auth/register")
async def register(payload: PublicRegisterIn, response: Response):
    email = payload.email.lower()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user_id = str(uuid.uuid4())
    user_doc = {
        "id": user_id,
        "email": email,
        "name": payload.name,
        "role": payload.role,
        "password_hash": hash_password(payload.password),
        "created_at": now_iso(),
    }
    await db.users.insert_one(user_doc)
    access = create_access_token(user_id, email, payload.role)
    refresh = create_refresh_token(user_id)
    set_auth_cookies(response, access, refresh)
    return {"user": public_user(user_doc), "access_token": access}


@api.post("/auth/login")
async def login(payload: LoginIn, request: Request, response: Response):
    email = payload.email.lower()
    ip = request.client.host if request.client else "unknown"
    identifier = f"{ip}:{email}"
    await check_lockout(identifier)
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(payload.password, user["password_hash"]):
        await record_failed(identifier)
        raise HTTPException(status_code=401, detail="Invalid email or password")
    await clear_failed(identifier)
    access = create_access_token(user["id"], user["email"], user["role"])
    refresh = create_refresh_token(user["id"])
    set_auth_cookies(response, access, refresh)
    return {"user": public_user(user), "access_token": access}


@api.post("/auth/logout")
async def logout(response: Response, user: dict = Depends(get_current_user)):
    clear_auth_cookies(response)
    return {"ok": True}


@api.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return public_user(user)


@api.post("/auth/refresh")
async def refresh_token(request: Request, response: Response):
    token = request.cookies.get("refresh_token")
    if not token:
        raise HTTPException(status_code=401, detail="No refresh token")
    try:
        payload = pyjwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        access = create_access_token(user["id"], user["email"], user["role"])
        response.set_cookie("access_token", access, httponly=True, secure=False, samesite="lax", max_age=43200, path="/")
        return {"ok": True}
    except pyjwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")


# --- USERS ---
@api.get("/users")
async def list_users(user: dict = Depends(get_current_user)):
    users = await db.users.find({}, {"_id": 0, "password_hash": 0}).to_list(1000)
    return users


@api.post("/users")
async def create_user(payload: RegisterIn, user: dict = Depends(require_role("admin"))):
    email = payload.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="Email already registered")
    new_id = str(uuid.uuid4())
    doc = {
        "id": new_id,
        "email": email,
        "name": payload.name,
        "role": payload.role,
        "password_hash": hash_password(payload.password),
        "created_at": now_iso(),
    }
    await db.users.insert_one(doc)
    return public_user(doc)


@api.delete("/users/{user_id}")
async def delete_user(user_id: str, user: dict = Depends(require_role("admin"))):
    if user_id == user["id"]:
        raise HTTPException(status_code=400, detail="Cannot delete yourself")
    res = await db.users.delete_one({"id": user_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    return {"ok": True}


# --- CUSTOMERS ---
@api.get("/customers")
async def list_customers(
    user: dict = Depends(get_current_user),
    q: Optional[str] = None,
    status: Optional[str] = None,
    skip: int = 0,
    limit: int = 50,
):
    filt: dict = {}
    if status and status != "all":
        filt["status"] = status
    if q:
        filt["$or"] = [
            {"name": {"$regex": q, "$options": "i"}},
            {"email": {"$regex": q, "$options": "i"}},
            {"company": {"$regex": q, "$options": "i"}},
        ]
    total = await db.customers.count_documents(filt)
    items = await db.customers.find(filt, {"_id": 0}).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    return {"items": items, "total": total}


@api.post("/customers")
async def create_customer(payload: CustomerIn, user: dict = Depends(get_current_user)):
    doc = payload.model_dump()
    doc["id"] = str(uuid.uuid4())
    doc["created_at"] = now_iso()
    doc["created_by"] = user["id"]
    await db.customers.insert_one(doc)
    doc.pop("_id", None)
    await log_activity(user["id"], user["name"], "created", "customer", doc["id"], doc["name"])
    return doc


@api.get("/customers/{cid}")
async def get_customer(cid: str, user: dict = Depends(get_current_user)):
    item = await db.customers.find_one({"id": cid}, {"_id": 0})
    if not item:
        raise HTTPException(status_code=404, detail="Not found")
    activities = await db.activities.find({"target_type": "customer", "target_id": cid}, {"_id": 0}).sort("created_at", -1).to_list(200)
    return {"customer": item, "activities": activities}


@api.put("/customers/{cid}")
async def update_customer(cid: str, payload: CustomerUpdate, user: dict = Depends(get_current_user)):
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=400, detail="No fields to update")
    updates["updated_at"] = now_iso()
    res = await db.customers.update_one({"id": cid}, {"$set": updates})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Not found")
    item = await db.customers.find_one({"id": cid}, {"_id": 0})
    await log_activity(user["id"], user["name"], "updated", "customer", cid, item.get("name", ""))
    return item


@api.delete("/customers/{cid}")
async def delete_customer(cid: str, user: dict = Depends(require_role("admin", "sales"))):
    item = await db.customers.find_one({"id": cid})
    if not item:
        raise HTTPException(status_code=404, detail="Not found")
    await db.customers.delete_one({"id": cid})
    await log_activity(user["id"], user["name"], "deleted", "customer", cid, item.get("name", ""))
    return {"ok": True}


# --- LEADS ---
@api.get("/leads")
async def list_leads(
    user: dict = Depends(get_current_user),
    q: Optional[str] = None,
    stage: Optional[str] = None,
    assigned_to: Optional[str] = None,
):
    filt: dict = {}
    if stage and stage != "all":
        filt["stage"] = stage
    if assigned_to:
        filt["assigned_to"] = assigned_to
    if q:
        filt["$or"] = [
            {"name": {"$regex": q, "$options": "i"}},
            {"company": {"$regex": q, "$options": "i"}},
        ]
    items = await db.leads.find(filt, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return {"items": items}


@api.post("/leads")
async def create_lead(payload: LeadIn, user: dict = Depends(get_current_user)):
    doc = payload.model_dump()
    doc["id"] = str(uuid.uuid4())
    doc["created_at"] = now_iso()
    doc["created_by"] = user["id"]
    await db.leads.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.put("/leads/{lid}")
async def update_lead(lid: str, payload: LeadUpdate, user: dict = Depends(get_current_user)):
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=400, detail="No fields to update")
    updates["updated_at"] = now_iso()
    res = await db.leads.update_one({"id": lid}, {"$set": updates})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Not found")
    return await db.leads.find_one({"id": lid}, {"_id": 0})


@api.delete("/leads/{lid}")
async def delete_lead(lid: str, user: dict = Depends(require_role("admin", "sales"))):
    res = await db.leads.delete_one({"id": lid})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Not found")
    return {"ok": True}


# --- DEALS ---
@api.get("/deals")
async def list_deals(user: dict = Depends(get_current_user), stage: Optional[str] = None):
    filt: dict = {}
    if stage and stage != "all":
        filt["stage"] = stage
    items = await db.deals.find(filt, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return {"items": items}


@api.post("/deals")
async def create_deal(payload: DealIn, user: dict = Depends(get_current_user)):
    doc = payload.model_dump()
    doc["id"] = str(uuid.uuid4())
    doc["created_at"] = now_iso()
    doc["created_by"] = user["id"]
    await db.deals.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.put("/deals/{did}")
async def update_deal(did: str, payload: DealUpdate, user: dict = Depends(get_current_user)):
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=400, detail="No fields to update")
    updates["updated_at"] = now_iso()
    res = await db.deals.update_one({"id": did}, {"$set": updates})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Not found")
    return await db.deals.find_one({"id": did}, {"_id": 0})


@api.delete("/deals/{did}")
async def delete_deal(did: str, user: dict = Depends(require_role("admin", "sales"))):
    res = await db.deals.delete_one({"id": did})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Not found")
    return {"ok": True}


# --- TASKS ---
@api.get("/tasks")
async def list_tasks(user: dict = Depends(get_current_user), status: Optional[str] = None, mine: bool = False):
    filt: dict = {}
    if status and status != "all":
        filt["status"] = status
    if mine:
        filt["assigned_to"] = user["id"]
    items = await db.tasks.find(filt, {"_id": 0}).sort("due_date", 1).to_list(1000)
    return {"items": items}


@api.post("/tasks")
async def create_task(payload: TaskIn, user: dict = Depends(get_current_user)):
    doc = payload.model_dump()
    doc["id"] = str(uuid.uuid4())
    doc["created_at"] = now_iso()
    doc["created_by"] = user["id"]
    await db.tasks.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.put("/tasks/{tid}")
async def update_task(tid: str, payload: TaskUpdate, user: dict = Depends(get_current_user)):
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=400, detail="No fields to update")
    updates["updated_at"] = now_iso()
    res = await db.tasks.update_one({"id": tid}, {"$set": updates})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Not found")
    return await db.tasks.find_one({"id": tid}, {"_id": 0})


@api.delete("/tasks/{tid}")
async def delete_task(tid: str, user: dict = Depends(get_current_user)):
    res = await db.tasks.delete_one({"id": tid})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Not found")
    return {"ok": True}


# --- DASHBOARD ---
@api.get("/dashboard/metrics")
async def dashboard_metrics(user: dict = Depends(get_current_user)):
    total_customers = await db.customers.count_documents({})
    active_leads = await db.leads.count_documents({"stage": {"$in": ["New", "Contacted", "Qualified"]}})
    deals_won = await db.deals.count_documents({"stage": "Won"})
    pending_tasks = await db.tasks.count_documents({"status": "pending"})

    won_deals = await db.deals.find({"stage": "Won"}, {"_id": 0, "value": 1}).to_list(1000)
    revenue = sum(float(d.get("value", 0) or 0) for d in won_deals)

    pipeline_deals = await db.deals.find({"stage": {"$in": ["Initiated", "Negotiation"]}}, {"_id": 0, "value": 1}).to_list(1000)
    pipeline_value = sum(float(d.get("value", 0) or 0) for d in pipeline_deals)

    # leads by stage
    leads_pipeline = []
    for s in LEAD_STAGES:
        c = await db.leads.count_documents({"stage": s})
        leads_pipeline.append({"stage": s, "count": c})

    deals_pipeline = []
    for s in DEAL_STAGES:
        c = await db.deals.count_documents({"stage": s})
        v_docs = await db.deals.find({"stage": s}, {"_id": 0, "value": 1}).to_list(1000)
        v = sum(float(d.get("value", 0) or 0) for d in v_docs)
        deals_pipeline.append({"stage": s, "count": c, "value": v})

    # revenue by month (last 6 months) from won deals
    months = []
    today = datetime.now(timezone.utc).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    for i in range(5, -1, -1):
        m = (today.month - i - 1) % 12 + 1
        y = today.year + ((today.month - i - 1) // 12)
        months.append({"y": y, "m": m, "label": datetime(y, m, 1).strftime("%b %Y"), "value": 0.0})

    won_all = await db.deals.find({"stage": "Won"}, {"_id": 0, "value": 1, "updated_at": 1, "created_at": 1}).to_list(2000)
    for d in won_all:
        ts = d.get("updated_at") or d.get("created_at")
        if not ts:
            continue
        try:
            dt = datetime.fromisoformat(ts.replace("Z", "+00:00"))
        except Exception:
            continue
        for mb in months:
            if dt.year == mb["y"] and dt.month == mb["m"]:
                mb["value"] += float(d.get("value", 0) or 0)

    return {
        "total_customers": total_customers,
        "active_leads": active_leads,
        "deals_won": deals_won,
        "pending_tasks": pending_tasks,
        "revenue": revenue,
        "pipeline_value": pipeline_value,
        "leads_pipeline": leads_pipeline,
        "deals_pipeline": deals_pipeline,
        "revenue_by_month": [{"label": m["label"], "value": m["value"]} for m in months],
    }


# --- ACTIVITIES (global feed) ---
@api.get("/activities")
async def list_activities(user: dict = Depends(get_current_user), limit: int = 30):
    items = await db.activities.find({}, {"_id": 0}).sort("created_at", -1).limit(limit).to_list(limit)
    return {"items": items}


# --- Health ---
@api.get("/")
async def root():
    return {"status": "ok", "service": "cvengine-crm-api"}


app.include_router(api)


# --- CORS ---
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)
# Note: We use Bearer token in Authorization header from frontend in addition to httpOnly cookies.
# Cross-origin with credentials needs explicit origin; we keep wildcard for simplicity and rely on
# Authorization header as the primary auth carrier in production.


# --- Startup: indexes + seeding ---
async def seed_user(email_env: str, pw_env: str, name: str, role: str):
    email = os.environ.get(email_env, "").lower()
    password = os.environ.get(pw_env, "")
    if not email or not password:
        return None
    existing = await db.users.find_one({"email": email})
    if existing:
        if not verify_password(password, existing["password_hash"]):
            await db.users.update_one({"email": email}, {"$set": {"password_hash": hash_password(password)}})
        return existing
    uid = str(uuid.uuid4())
    doc = {
        "id": uid,
        "email": email,
        "name": name,
        "role": role,
        "password_hash": hash_password(password),
        "created_at": now_iso(),
    }
    await db.users.insert_one(doc)
    return doc


async def seed_demo_data(admin_id: str, sales_id: str):
    if await db.customers.count_documents({}) > 0:
        return
    sample_customers = [
        ("Sarah Chen", "sarah@acmecorp.com", "+1-415-555-0142", "Acme Corp", "Customer", "Long-term customer, expanding contract."),
        ("Marcus Reed", "marcus@northwave.io", "+1-628-555-0177", "Northwave", "Prospect", "Evaluating Pro tier."),
        ("Priya Shah", "priya@solaria.dev", "+1-415-555-0199", "Solaria", "Lead", "Inbound from website form."),
        ("Diego Alvarez", "diego@kineticlabs.com", "+1-310-555-0123", "Kinetic Labs", "Customer", "Renewal in Q2."),
        ("Hana Müller", "hana@beacon-eu.com", "+49-30-555-0166", "Beacon EU", "Prospect", "Requested EU compliance docs."),
        ("Omar Yusuf", "omar@zenithpay.com", "+971-4-555-0188", "Zenith Pay", "Lead", "Met at fintech summit."),
        ("Naomi Park", "naomi@fluxapp.io", "+1-647-555-0144", "Flux App", "Customer", "Power user. Advocate."),
        ("Ethan Brooks", "ethan@harborlogix.com", "+1-206-555-0111", "Harbor Logix", "Prospect", "Logistics platform."),
    ]
    cust_ids = []
    for name, email, phone, company, status, notes in sample_customers:
        cid = str(uuid.uuid4())
        cust_ids.append((cid, name, company))
        await db.customers.insert_one({
            "id": cid, "name": name, "email": email, "phone": phone,
            "company": company, "status": status, "notes": notes,
            "created_at": now_iso(), "created_by": admin_id,
        })
        await db.activities.insert_one({
            "id": str(uuid.uuid4()), "actor_id": admin_id, "actor_name": "Admin",
            "action": "created", "target_type": "customer", "target_id": cid,
            "target_name": name, "created_at": now_iso(),
        })

    # leads
    sample_leads = [
        ("Helena Voss", "helena@vosslab.com", "Voss Lab", "Website", "New"),
        ("Tariq Idris", "tariq@idrisventures.com", "Idris Ventures", "Referral", "Contacted"),
        ("Lin Wei", "lin@weicommerce.com", "Wei Commerce", "Cold Email", "Qualified"),
        ("Rosa Kim", "rosa@kimstudio.io", "Kim Studio", "Conference", "Contacted"),
        ("Aaron Foster", "aaron@fostersys.com", "Foster Systems", "Website", "New"),
        ("Mei Tanaka", "mei@tanakacorp.jp", "Tanaka Corp", "Referral", "Converted"),
        ("Jonas Berg", "jonas@bergnordic.se", "Berg Nordic", "LinkedIn", "Lost"),
    ]
    for name, email, company, source, stage in sample_leads:
        await db.leads.insert_one({
            "id": str(uuid.uuid4()), "name": name, "email": email, "phone": "",
            "company": company, "source": source, "stage": stage,
            "assigned_to": sales_id, "notes": "", "created_at": now_iso(), "created_by": admin_id,
        })

    # deals
    sample_deals = [
        ("Acme Corp - Annual Renewal", cust_ids[0][0], 48000, "Won"),
        ("Northwave - Pro Plan", cust_ids[1][0], 12500, "Negotiation"),
        ("Solaria - Pilot", cust_ids[2][0], 4200, "Initiated"),
        ("Kinetic Labs - Q2 Renewal", cust_ids[3][0], 36000, "Won"),
        ("Beacon EU - Compliance", cust_ids[4][0], 22000, "Negotiation"),
        ("Zenith Pay - Discovery", cust_ids[5][0], 8500, "Initiated"),
        ("Flux App - Expansion", cust_ids[6][0], 15500, "Won"),
        ("Harbor Logix - Eval", cust_ids[7][0], 9800, "Lost"),
    ]
    for title, cid, value, stage in sample_deals:
        await db.deals.insert_one({
            "id": str(uuid.uuid4()), "title": title, "customer_id": cid,
            "value": value, "stage": stage, "assigned_to": sales_id,
            "notes": "", "created_at": now_iso(), "created_by": admin_id,
        })

    # tasks
    today = datetime.now(timezone.utc)
    sample_tasks = [
        ("Follow up with Northwave on Pro plan", "Send updated pricing PDF.", today + timedelta(days=2), sales_id, "pending"),
        ("Schedule discovery call with Zenith Pay", "Targeting next Tuesday.", today + timedelta(days=4), sales_id, "pending"),
        ("Send EU compliance docs to Beacon", "GDPR + DPA package.", today + timedelta(days=1), sales_id, "pending"),
        ("Onboarding kickoff: Acme Corp renewal", "Coordinate with CSM.", today + timedelta(days=7), admin_id, "pending"),
        ("Customer health check: Flux App", "Quarterly review.", today - timedelta(days=2), sales_id, "completed"),
    ]
    for title, desc, due, assignee, status in sample_tasks:
        await db.tasks.insert_one({
            "id": str(uuid.uuid4()), "title": title, "description": desc,
            "due_date": due.isoformat(), "assigned_to": assignee,
            "customer_id": None, "status": status,
            "created_at": now_iso(), "created_by": admin_id,
        })


@app.on_event("startup")
async def on_startup():
    await db.users.create_index("email", unique=True)
    await db.customers.create_index("name")
    await db.leads.create_index("stage")
    await db.deals.create_index("stage")
    await db.tasks.create_index("status")
    await db.activities.create_index([("created_at", -1)])
    await db.login_attempts.create_index("identifier")

    admin = await seed_user("ADMIN_EMAIL", "ADMIN_PASSWORD", "Admin", "admin")
    sales = await seed_user("SALES_EMAIL", "SALES_PASSWORD", "Sara Lin", "sales")
    await seed_user("SUPPORT_EMAIL", "SUPPORT_PASSWORD", "Sam Patel", "support")
    if admin and sales:
        await seed_demo_data(admin["id"], sales["id"])


@app.on_event("shutdown")
async def on_shutdown():
    client.close()


logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("cvengine")
