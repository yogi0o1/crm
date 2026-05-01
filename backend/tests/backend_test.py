"""NexCRM backend API tests - Auth, Users, Customers, Leads, Deals, Tasks, Dashboard."""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://deal-forge-9.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

ADMIN = {"email": "admin@nexcrm.com", "password": "admin123"}
SALES = {"email": "sales@nexcrm.com", "password": "sales123"}
SUPPORT = {"email": "support@nexcrm.com", "password": "support123"}


def _login(email, password):
    r = requests.post(f"{API}/auth/login", json={"email": email, "password": password}, timeout=20)
    return r


@pytest.fixture(scope="session")
def admin_token():
    r = _login(**ADMIN)
    assert r.status_code == 200, f"admin login failed: {r.status_code} {r.text}"
    return r.json()["access_token"]


@pytest.fixture(scope="session")
def sales_token():
    r = _login(**SALES)
    assert r.status_code == 200, f"sales login failed: {r.status_code} {r.text}"
    return r.json()["access_token"]


@pytest.fixture(scope="session")
def support_token():
    r = _login(**SUPPORT)
    assert r.status_code == 200, f"support login failed: {r.status_code} {r.text}"
    return r.json()["access_token"]


def H(token):
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


# -------- Health --------
class TestHealth:
    def test_root(self):
        r = requests.get(f"{API}/", timeout=10)
        assert r.status_code == 200
        assert r.json().get("status") == "ok"


# -------- Auth --------
class TestAuth:
    def test_login_admin_success(self):
        r = _login(**ADMIN)
        assert r.status_code == 200
        data = r.json()
        assert "access_token" in data and isinstance(data["access_token"], str)
        assert data["user"]["email"] == ADMIN["email"]
        assert data["user"]["role"] == "admin"

    def test_login_invalid(self):
        r = _login("admin@nexcrm.com", "wrongpass-xx")
        assert r.status_code in (401, 429)

    def test_register_user(self):
        email = f"test_reg_{uuid.uuid4().hex[:8]}@test.com"
        r = requests.post(f"{API}/auth/register", json={
            "email": email, "password": "secret123", "name": "Reg Test", "role": "sales"
        }, timeout=15)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["user"]["email"].lower() == email.lower()
        assert "access_token" in d

    def test_me(self, admin_token):
        r = requests.get(f"{API}/auth/me", headers=H(admin_token), timeout=10)
        assert r.status_code == 200
        assert r.json()["email"] == ADMIN["email"]

    def test_me_unauthorized(self):
        r = requests.get(f"{API}/auth/me", timeout=10)
        assert r.status_code == 401


# -------- Dashboard --------
class TestDashboard:
    def test_metrics(self, admin_token):
        r = requests.get(f"{API}/dashboard/metrics", headers=H(admin_token), timeout=15)
        assert r.status_code == 200
        d = r.json()
        for k in ("total_customers", "active_leads", "deals_won", "revenue",
                  "pipeline_value", "leads_pipeline", "deals_pipeline", "revenue_by_month"):
            assert k in d, f"missing key {k}"
        assert isinstance(d["leads_pipeline"], list) and len(d["leads_pipeline"]) == 5
        assert isinstance(d["deals_pipeline"], list) and len(d["deals_pipeline"]) == 4
        assert isinstance(d["revenue_by_month"], list) and len(d["revenue_by_month"]) == 6


# -------- Customers --------
class TestCustomers:
    def test_list_customers_seeded(self, admin_token):
        r = requests.get(f"{API}/customers", headers=H(admin_token), timeout=15)
        assert r.status_code == 200
        d = r.json()
        assert "items" in d and "total" in d
        assert d["total"] >= 8

    def test_search_filter(self, admin_token):
        r = requests.get(f"{API}/customers?q=Acme", headers=H(admin_token), timeout=10)
        assert r.status_code == 200
        items = r.json()["items"]
        assert any("Acme" in (it.get("company") or "") for it in items)

    def test_status_filter(self, admin_token):
        r = requests.get(f"{API}/customers?status=Customer", headers=H(admin_token), timeout=10)
        assert r.status_code == 200
        for it in r.json()["items"]:
            assert it["status"] == "Customer"

    def test_customer_crud_and_persist(self, admin_token):
        payload = {"name": "TEST_Cust", "email": "test_cust@test.com", "company": "TestCo", "status": "Lead"}
        r = requests.post(f"{API}/customers", headers=H(admin_token), json=payload, timeout=10)
        assert r.status_code == 200
        cid = r.json()["id"]

        g = requests.get(f"{API}/customers/{cid}", headers=H(admin_token), timeout=10)
        assert g.status_code == 200
        body = g.json()
        assert body["customer"]["name"] == "TEST_Cust"
        assert "activities" in body and len(body["activities"]) >= 1

        u = requests.put(f"{API}/customers/{cid}", headers=H(admin_token),
                         json={"status": "Customer"}, timeout=10)
        assert u.status_code == 200
        assert u.json()["status"] == "Customer"

        d = requests.delete(f"{API}/customers/{cid}", headers=H(admin_token), timeout=10)
        assert d.status_code == 200
        g2 = requests.get(f"{API}/customers/{cid}", headers=H(admin_token), timeout=10)
        assert g2.status_code == 404

    def test_support_cannot_delete(self, admin_token, support_token):
        # create a customer as admin
        r = requests.post(f"{API}/customers", headers=H(admin_token),
                          json={"name": "TEST_NoDel", "status": "Lead"}, timeout=10)
        cid = r.json()["id"]
        d = requests.delete(f"{API}/customers/{cid}", headers=H(support_token), timeout=10)
        assert d.status_code == 403
        # cleanup
        requests.delete(f"{API}/customers/{cid}", headers=H(admin_token), timeout=10)


# -------- Leads --------
class TestLeads:
    def test_list_seeded(self, admin_token):
        r = requests.get(f"{API}/leads", headers=H(admin_token), timeout=10)
        assert r.status_code == 200
        assert len(r.json()["items"]) >= 5

    def test_lead_crud_stage(self, admin_token):
        r = requests.post(f"{API}/leads", headers=H(admin_token),
                          json={"name": "TEST_Lead", "company": "X", "stage": "New"}, timeout=10)
        assert r.status_code == 200
        lid = r.json()["id"]
        u = requests.put(f"{API}/leads/{lid}", headers=H(admin_token),
                         json={"stage": "Qualified"}, timeout=10)
        assert u.status_code == 200 and u.json()["stage"] == "Qualified"
        d = requests.delete(f"{API}/leads/{lid}", headers=H(admin_token), timeout=10)
        assert d.status_code == 200

    def test_support_cannot_delete_lead(self, admin_token, support_token):
        r = requests.post(f"{API}/leads", headers=H(admin_token),
                          json={"name": "TEST_LeadNoDel", "stage": "New"}, timeout=10)
        lid = r.json()["id"]
        d = requests.delete(f"{API}/leads/{lid}", headers=H(support_token), timeout=10)
        assert d.status_code == 403
        requests.delete(f"{API}/leads/{lid}", headers=H(admin_token), timeout=10)


# -------- Deals --------
class TestDeals:
    def test_list_seeded(self, admin_token):
        r = requests.get(f"{API}/deals", headers=H(admin_token), timeout=10)
        assert r.status_code == 200
        assert len(r.json()["items"]) >= 4

    def test_deal_crud(self, admin_token):
        r = requests.post(f"{API}/deals", headers=H(admin_token),
                          json={"title": "TEST_Deal", "value": 1000, "stage": "Initiated"}, timeout=10)
        assert r.status_code == 200
        did = r.json()["id"]
        u = requests.put(f"{API}/deals/{did}", headers=H(admin_token),
                         json={"stage": "Won", "value": 1500}, timeout=10)
        assert u.status_code == 200
        assert u.json()["stage"] == "Won" and u.json()["value"] == 1500
        d = requests.delete(f"{API}/deals/{did}", headers=H(admin_token), timeout=10)
        assert d.status_code == 200


# -------- Tasks --------
class TestTasks:
    def test_list(self, admin_token):
        r = requests.get(f"{API}/tasks", headers=H(admin_token), timeout=10)
        assert r.status_code == 200

    def test_task_crud_and_mine(self, sales_token):
        r = requests.post(f"{API}/tasks", headers=H(sales_token),
                          json={"title": "TEST_Task", "status": "pending"}, timeout=10)
        assert r.status_code == 200
        tid = r.json()["id"]

        # toggle
        u = requests.put(f"{API}/tasks/{tid}", headers=H(sales_token),
                         json={"status": "completed"}, timeout=10)
        assert u.status_code == 200 and u.json()["status"] == "completed"

        # mine filter
        m = requests.get(f"{API}/tasks?mine=true", headers=H(sales_token), timeout=10)
        assert m.status_code == 200

        d = requests.delete(f"{API}/tasks/{tid}", headers=H(sales_token), timeout=10)
        assert d.status_code == 200

    def test_status_filter(self, admin_token):
        r = requests.get(f"{API}/tasks?status=pending", headers=H(admin_token), timeout=10)
        assert r.status_code == 200
        for t in r.json()["items"]:
            assert t["status"] == "pending"


# -------- Users (admin only) --------
class TestUsers:
    def test_list_users_requires_auth(self):
        r = requests.get(f"{API}/users", timeout=10)
        assert r.status_code == 401

    def test_list_users_admin(self, admin_token):
        r = requests.get(f"{API}/users", headers=H(admin_token), timeout=10)
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_create_user_non_admin_forbidden(self, sales_token):
        r = requests.post(f"{API}/users", headers=H(sales_token),
                          json={"email": f"TEST_{uuid.uuid4().hex[:6]}@x.com",
                                "password": "secret123", "name": "X", "role": "sales"}, timeout=10)
        assert r.status_code == 403

    def test_admin_create_and_delete(self, admin_token):
        email = f"TEST_admin_{uuid.uuid4().hex[:8]}@test.com"
        r = requests.post(f"{API}/users", headers=H(admin_token),
                          json={"email": email, "password": "secret123", "name": "X", "role": "support"}, timeout=10)
        assert r.status_code == 200
        uid = r.json()["id"]
        d = requests.delete(f"{API}/users/{uid}", headers=H(admin_token), timeout=10)
        assert d.status_code == 200

    def test_delete_non_admin_forbidden(self, sales_token, admin_token):
        # use the admin user id (will not actually delete since non-admin gets 403 first)
        r = requests.get(f"{API}/users", headers=H(admin_token), timeout=10)
        any_id = next((u["id"] for u in r.json() if u["role"] != "admin"), None)
        if any_id:
            d = requests.delete(f"{API}/users/{any_id}", headers=H(sales_token), timeout=10)
            assert d.status_code == 403
