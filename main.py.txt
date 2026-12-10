import os
from fastapi import FastAPI, HTTPException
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
    sede: str
    tipo_paciente: str = "Particular"
    servicio: str = "General"
    mensaje: str
    origen: str = "web_directa"

@app.get("/health")
def health_check():
    return {"status": "ok", "servicio": "IPS Activa API"}

@app.post("/api/contactos")
def registrar_contacto(data: ContactoInput):
    try:
        res = supabase.table("contactos_ips").insert(data.model_dump()).execute()
        return {"ok": True, "mensaje": "Contacto guardado en base de datos", "data": res.data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error al guardar contacto: {str(e)}")

@app.get("/api/contactos")
def listar_contactos():
    try:
        res = supabase.table("contactos_ips").select("*").order("created_at", desc=True).execute()
        return {"total": len(res.data), "contactos": res.data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error al consultar contactos: {str(e)}")