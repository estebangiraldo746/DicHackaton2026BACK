import base64
import hashlib
import hmac
import json
import os
import time
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from supabase import create_client, Client
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(title="API MVP - IPS Activa Atención Integral")

# Permitir peticiones desde tu frontend en Vercel
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Conexión a Supabase
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")
supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

class ContactoInput(BaseModel):
    nombre: str
    telefono: str | None = None
    sede: str
    tipo_paciente: str = "Particular"
    servicio: str = "General"
    mensaje: str
    origen: str = "web_directa"

class AdminLogin(BaseModel):
    username: str
    password: str

TOKEN_TTL_SECONDS = 1800

def _admin_config():
    username = os.getenv("ADMIN_USERNAME")
    password = os.getenv("ADMIN_PASSWORD")
    secret = os.getenv("ADMIN_TOKEN_SECRET")
    if not username or not password or not secret or len(secret) < 32:
        raise HTTPException(status_code=503, detail="Autenticación de administrador no configurada")
    return username, password, secret.encode("utf-8")

def _encode_token(payload, secret):
    encoded = base64.urlsafe_b64encode(json.dumps(payload, separators=(",", ":")).encode()).rstrip(b"=")
    signature = hmac.new(secret, encoded, hashlib.sha256).digest()
    return (encoded + b"." + base64.urlsafe_b64encode(signature).rstrip(b"=")).decode()

def _decode_token(token, secret):
    try:
        encoded, signature = token.encode("ascii").split(b".", 1)
        expected = hmac.new(secret, encoded, hashlib.sha256).digest()
        supplied = base64.urlsafe_b64decode(signature + b"=" * (-len(signature) % 4))
        if not hmac.compare_digest(expected, supplied):
            return False
        payload = json.loads(base64.urlsafe_b64decode(encoded + b"=" * (-len(encoded) % 4)))
        if not isinstance(payload, dict):
            return False
        expires_at = payload.get("exp")
        return isinstance(payload.get("sub"), str) and isinstance(expires_at, (int, float)) and expires_at > time.time()
    except (ValueError, UnicodeError, json.JSONDecodeError):
        return False

def require_admin(authorization: str | None = Header(default=None)):
    _, _, secret = _admin_config()
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Autenticación requerida", headers={"WWW-Authenticate": "Bearer"})
    if not _decode_token(authorization[7:], secret):
        raise HTTPException(status_code=401, detail="Sesión inválida o vencida", headers={"WWW-Authenticate": "Bearer"})

@app.get("/health")
def health_check():
    return {"status": "ok", "servicio": "IPS Activa API"}

@app.post("/api/admin/login")
def admin_login(data: AdminLogin):
    username, password, secret = _admin_config()
    username_matches = hmac.compare_digest(data.username.encode("utf-8"), username.encode("utf-8"))
    password_matches = hmac.compare_digest(data.password.encode("utf-8"), password.encode("utf-8"))
    if not username_matches or not password_matches:
        raise HTTPException(status_code=401, detail="Usuario o contraseña incorrectos")
    token = _encode_token({"sub": username, "exp": int(time.time()) + TOKEN_TTL_SECONDS}, secret)
    return {"access_token": token, "token_type": "bearer", "expires_in": TOKEN_TTL_SECONDS}

@app.post("/api/contactos")
def registrar_contacto(data: ContactoInput):
    try:
        res = supabase.table("contactos_ips").insert(data.model_dump()).execute()
        return {"ok": True, "mensaje": "Contacto guardado en base de datos", "data": res.data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error al guardar contacto: {str(e)}")

@app.get("/api/contactos")
def listar_contactos(_admin=Depends(require_admin)):
    try:
        res = supabase.table("contactos_ips").select("*").order("created_at", desc=True).execute()
        return {"total": len(res.data), "contactos": res.data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error al consultar contactos: {str(e)}")