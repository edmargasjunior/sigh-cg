"""SIGH-CG — API oficial (esqueleto). Casa da Glória / IGC-UFMG.

Execução local:  uvicorn app.main:app --reload  (ou via docker compose)
O protótipo em docs/ NÃO depende desta API; ela substituirá o localStorage
por PostgreSQL preservando os mesmos protocolos e fluxos de tela.
"""
from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI(title="SIGH-CG | Casa da Glória — IGC/UFMG", version="0.1.0")


class ProtocoloIn(BaseModel):
    codigo: str  # apenas o protocolo opaco do QR Code (sem dados pessoais — LGPD)


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "servico": "sigh-cg", "ambiente": "servidor-local-igc"}


@app.post("/api/v1/portaria/validar")
def validar_qr(payload: ProtocoloIn) -> dict:
    # TODO: consultar ingressos/vouchers, registrar check-in/out e enxoval/chaves.
    return {"codigo": payload.codigo, "valido": False, "motivo": "esqueleto — implementar consulta"}


# TODO (roadmap): routers de visitações, hospedagens, turmas, eventos, leitos,
# governança e sincronização offline; autenticação institucional UFMG + RBAC.
