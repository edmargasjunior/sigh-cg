# SIGH-CG | Casa da Glória — IGC/UFMG

Sistema Integrado de Gestão e Hospedagem da **Casa da Glória** (Instituto de Geociências — IGC/UFMG), em Diamantina/MG: visitação diurna, hospedagem, turmas de campo, locação de espaços externos e operação offline (recepção/portaria/governança).

> **Protótipo PWA navegável (GitHub Pages):** pasta [`docs/`](docs/) → publique em *Settings → Pages → branch `main` → `/docs`* e acesse `https://<usuario>.github.io/<repositorio>/`. Caminhos 100% relativos, Service Worker Cache-First, dados em `localStorage`, QR Code real gerado localmente em `<canvas>`. Funciona 100% sem internet após a primeira visita.

## Arquitetura

```mermaid
flowchart LR
  subgraph Cliente["Cliente (Mobile-First / PWA Offline-First)"]
    PUB["Portal Público<br/>Visitação • Hospedagem • Eventos PJ"]
    INST["Acesso Institucional UFMG<br/>Turmas de Campo • Operação"]
  end
  subgraph IGC["Servidor Local IGC (produção futura)"]
    API["backend/ FastAPI (Python)"]
    DB[("database/ PostgreSQL 16")]
  end
  PUB -->|"HTTPS / sincronização quando houver rede"| API
  INST -->|"Rede local / offline com fila"| API
  API --> DB
```

| Camada | Protótipo (hoje) | Sistema oficial (futuro) |
|---|---|---|
| Front-end | `docs/` HTML5+CSS3+Vanilla JS, PWA | Mesmo PWA apontando para a API |
| Dados | `localStorage` + seed fictícia + reset | PostgreSQL (`database/schema.sql`) |
| Back-end | — (simulado no navegador) | `backend/` FastAPI + SQLAlchemy + Alembic |
| Infra | GitHub Pages (só protótipo público) | `docker/docker-compose.yml` no servidor do IGC |
| Offline | Service Worker Cache-First | Cache + fila local de sincronização |

## Estrutura

```
docs/       Protótipo PWA publicável (index.html, styles.css, app.js, sw.js, manifest.json, icons/, qrcode.js)
backend/    Esqueleto FastAPI (app/main.py, modelos, requirements.txt)
database/   schema.sql + seed.sql (PostgreSQL)
docker/     docker-compose.yml + Dockerfile (api + banco, rede local IGC)
.cursorrules  Padrões obrigatórios do projeto
```

## Como rodar

- **Protótipo:** `npx serve docs` (ou abra via GitHub Pages). Não use `file://` — Service Worker exige http(s).
- **Oficial (futuro):** `docker compose -f docker/docker-compose.yml up --build` → API em `http://localhost:8000/docs`.

## Jornadas do protótipo

1. **Visitação Diurna** — data/turno (30 vagas/turno), Inteira R$ 20 / Meia R$ 10 / Isento, PIX simulado → Bilhete Digital com QR + salvar PNG/imprimir.
2. **Hospedagem** — Externo R$ 180/diária, Comunidade UFMG R$ 70/diária, Docente/TAE a trabalho isento (Nº SCDP) → Voucher com QR.
3. **Turmas de Campo (Docente)** — lista de alunos (exemplo com 12), distribuição automática Ala Feminina/Masculina, anti-duplicidade, vouchers em lote isentos.
4. **Espaços Externos (PJ)** — Protocolo de Manifestação de Interesse com timestamp (não bloqueia o patrimônio antes da aprovação da Diretoria).
5. **Operação** — simulador offline, portaria com leitor/validação de QR, mapa de leitos (livre/limpeza/ocupado/manutenção), governança, aprovação de eventos e vistoria.

## Licença / Uso
Projeto institucional IGC/UFMG — uso interno e demonstração. `docs/qrcode.js`: MIT © Kazuhiko Arase.
