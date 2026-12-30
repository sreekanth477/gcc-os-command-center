"""SQLite persistence: entity store, controls, phase gates, hash-chained append-only audit ledger."""
from __future__ import annotations

import hashlib
import json
import sqlite3
import threading
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterator, Optional

ENTITY_KINDS = ("program", "squad", "feature", "dependency", "objective", "risk")
STATE_KEYS = {"program": "program", "squad": "squads", "feature": "features", "dependency": "dependencies",
              "objective": "objectives", "risk": "risks"}
GENESIS_HASH = "0" * 64

SCHEMA = """
CREATE TABLE IF NOT EXISTS entities (
    kind TEXT NOT NULL, id TEXT NOT NULL, ord INTEGER NOT NULL DEFAULT 0, data TEXT NOT NULL,
    PRIMARY KEY (kind, id)
);
CREATE TABLE IF NOT EXISTS controls (
    key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT, updated_by TEXT
);
CREATE TABLE IF NOT EXISTS phase_gates (
    id TEXT PRIMARY KEY, squad_id TEXT NOT NULL, from_stage TEXT, to_stage TEXT, status TEXT NOT NULL,
    maker_id TEXT, maker_role TEXT, checker_id TEXT, checker_role TEXT, rationale TEXT, comment TEXT,
    evaluation TEXT, created_at TEXT, decided_at TEXT
);
CREATE TABLE IF NOT EXISTS audit_events (
    seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE NOT NULL, ts TEXT NOT NULL,
    actor_id TEXT, actor_role TEXT, action TEXT NOT NULL, entity_type TEXT, entity_id TEXT,
    payload TEXT, prev_hash TEXT NOT NULL, hash TEXT NOT NULL
);
CREATE TRIGGER IF NOT EXISTS audit_no_update BEFORE UPDATE ON audit_events
BEGIN SELECT RAISE(ABORT, 'audit_events is append-only'); END;
CREATE TRIGGER IF NOT EXISTS audit_no_delete BEFORE DELETE ON audit_events
BEGIN SELECT RAISE(ABORT, 'audit_events is append-only'); END;
CREATE TABLE IF NOT EXISTS runs (
    id TEXT PRIMARY KEY, created_at TEXT, actor_id TEXT, mode TEXT, shadow INTEGER, data TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS briefs (
    id TEXT PRIMARY KEY, run_id TEXT, created_at TEXT, data TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS kt_artifacts (
    id TEXT PRIMARY KEY, squad_id TEXT NOT NULL, created_at TEXT, data TEXT NOT NULL
);
"""
TABLES = ("entities", "controls", "phase_gates", "audit_events", "runs", "briefs", "kt_artifacts")


def utcnow() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def new_id(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:10].upper()}"


def _hash_event(prev_hash: str, ts: str, actor_id: str, action: str, entity_id: str, payload: str) -> str:
    raw = f"{prev_hash}|{ts}|{actor_id}|{action}|{entity_id}|{payload}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


class Store:
    def __init__(self, db_path: str) -> None:
        self.db_path = db_path
        Path(db_path).parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.RLock()
        with self._conn() as c:
            c.executescript(SCHEMA)

    @contextmanager
    def _conn(self) -> Iterator[sqlite3.Connection]:
        conn = sqlite3.connect(self.db_path, timeout=15)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=WAL")
        conn.execute("PRAGMA foreign_keys=ON")
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    # ------------------------------------------------------------------ lifecycle
    def is_empty(self) -> bool:
        with self._conn() as c:
            row = c.execute("SELECT COUNT(*) AS n FROM entities WHERE kind='squad'").fetchone()
        return row["n"] == 0

    def reset(self, seed: dict[str, Any]) -> None:
        """Drop and recreate every table (demo reset), then load the seed."""
        with self._lock, self._conn() as c:
            for t in TABLES:
                c.execute(f"DROP TABLE IF EXISTS {t}")
            c.executescript(SCHEMA)
            c.execute("INSERT INTO entities(kind,id,ord,data) VALUES (?,?,?,?)",
                      ("program", "PROGRAM", 0, json.dumps(seed["program"])))
            for kind in ENTITY_KINDS[1:]:
                for i, obj in enumerate(seed[STATE_KEYS[kind]]):
                    c.execute("INSERT INTO entities(kind,id,ord,data) VALUES (?,?,?,?)",
                              (kind, obj["id"], i, json.dumps(obj)))
            now = utcnow()
            for key in ("kill_switch", "shadow_mode"):
                c.execute("INSERT INTO controls(key,value,updated_at,updated_by) VALUES (?,?,?,?)",
                          (key, "false", now, "SYSTEM"))

    # ------------------------------------------------------------------ entities
    def get_state(self) -> dict[str, Any]:
        state: dict[str, Any] = {v: [] for v in STATE_KEYS.values()}
        with self._conn() as c:
            rows = c.execute("SELECT kind, data FROM entities ORDER BY kind, ord, id").fetchall()
        for r in rows:
            obj = json.loads(r["data"])
            if r["kind"] == "program":
                state["program"] = obj
            else:
                state[STATE_KEYS[r["kind"]]].append(obj)
        return state

    def get_entity(self, kind: str, entity_id: str) -> Optional[dict[str, Any]]:
        with self._conn() as c:
            row = c.execute("SELECT data FROM entities WHERE kind=? AND id=?", (kind, entity_id)).fetchone()
        return json.loads(row["data"]) if row else None

    def save_entity(self, kind: str, obj: dict[str, Any]) -> None:
        with self._lock, self._conn() as c:
            existing = c.execute("SELECT ord FROM entities WHERE kind=? AND id=?", (kind, obj["id"])).fetchone()
            if existing:
                c.execute("UPDATE entities SET data=? WHERE kind=? AND id=?", (json.dumps(obj), kind, obj["id"]))
            else:
                nxt = c.execute("SELECT COALESCE(MAX(ord),-1)+1 AS n FROM entities WHERE kind=?", (kind,)).fetchone()["n"]
                c.execute("INSERT INTO entities(kind,id,ord,data) VALUES (?,?,?,?)", (kind, obj["id"], nxt, json.dumps(obj)))

    # ------------------------------------------------------------------ controls
    def get_controls(self) -> dict[str, Any]:
        with self._conn() as c:
            rows = c.execute("SELECT key, value, updated_at, updated_by FROM controls").fetchall()
        out: dict[str, Any] = {"kill_switch": False, "shadow_mode": False, "meta": {}}
        for r in rows:
            out[r["key"]] = r["value"] == "true"
            out["meta"][r["key"]] = {"updated_at": r["updated_at"], "updated_by": r["updated_by"]}
        return out

    def set_control(self, key: str, value: bool, actor_id: str) -> None:
        with self._lock, self._conn() as c:
            c.execute("INSERT INTO controls(key,value,updated_at,updated_by) VALUES (?,?,?,?) "
                      "ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at, "
                      "updated_by=excluded.updated_by", (key, "true" if value else "false", utcnow(), actor_id))

    # ------------------------------------------------------------------ phase gates
    def create_gate(self, gate: dict[str, Any]) -> dict[str, Any]:
        with self._lock, self._conn() as c:
            c.execute("INSERT INTO phase_gates(id,squad_id,from_stage,to_stage,status,maker_id,maker_role,rationale,"
                      "evaluation,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
                      (gate["id"], gate["squad_id"], gate["from_stage"], gate["to_stage"], gate["status"],
                       gate["maker_id"], gate["maker_role"], gate.get("rationale", ""),
                       json.dumps(gate["evaluation"]), gate["created_at"]))
        return gate

    def update_gate(self, gate_id: str, **fields: Any) -> None:
        if "evaluation" in fields:
            fields["evaluation"] = json.dumps(fields["evaluation"])
        cols = ", ".join(f"{k}=?" for k in fields)
        with self._lock, self._conn() as c:
            c.execute(f"UPDATE phase_gates SET {cols} WHERE id=?", (*fields.values(), gate_id))

    @staticmethod
    def _gate_row(r: sqlite3.Row) -> dict[str, Any]:
        d = dict(r)
        d["evaluation"] = json.loads(d["evaluation"]) if d.get("evaluation") else None
        return d

    def get_gate(self, gate_id: str) -> Optional[dict[str, Any]]:
        with self._conn() as c:
            r = c.execute("SELECT * FROM phase_gates WHERE id=?", (gate_id,)).fetchone()
        return self._gate_row(r) if r else None

    def list_gates(self, squad_id: Optional[str] = None) -> list[dict[str, Any]]:
        q, args = "SELECT * FROM phase_gates", ()
        if squad_id:
            q, args = q + " WHERE squad_id=?", (squad_id,)
        with self._conn() as c:
            rows = c.execute(q + " ORDER BY created_at DESC", args).fetchall()
        return [self._gate_row(r) for r in rows]

    # ------------------------------------------------------------------ audit ledger
    def append_audit(self, actor_id: str, actor_role: str, action: str, entity_type: str = "",
                     entity_id: str = "", payload: Optional[dict[str, Any]] = None) -> dict[str, Any]:
        payload_json = json.dumps(payload or {}, sort_keys=True, default=str)
        with self._lock, self._conn() as c:
            last = c.execute("SELECT hash FROM audit_events ORDER BY seq DESC LIMIT 1").fetchone()
            prev = last["hash"] if last else GENESIS_HASH
            ts = utcnow()
            eid = new_id("AUD")
            h = _hash_event(prev, ts, actor_id, action, entity_id, payload_json)
            c.execute("INSERT INTO audit_events(id,ts,actor_id,actor_role,action,entity_type,entity_id,payload,"
                      "prev_hash,hash) VALUES (?,?,?,?,?,?,?,?,?,?)",
                      (eid, ts, actor_id, actor_role, action, entity_type, entity_id, payload_json, prev, h))
        return {"id": eid, "ts": ts, "action": action, "hash": h}

    def list_audit(self, action: Optional[str] = None, actor_id: Optional[str] = None,
                   entity_id: Optional[str] = None, limit: int = 500) -> list[dict[str, Any]]:
        clauses, args = [], []
        for col, val in (("action", action), ("actor_id", actor_id), ("entity_id", entity_id)):
            if val:
                clauses.append(f"{col}=?")
                args.append(val)
        where = f" WHERE {' AND '.join(clauses)}" if clauses else ""
        with self._conn() as c:
            rows = c.execute(f"SELECT * FROM audit_events{where} ORDER BY seq DESC LIMIT ?", (*args, limit)).fetchall()
        out = []
        for r in rows:
            d = dict(r)
            d["payload"] = json.loads(d["payload"] or "{}")
            out.append(d)
        return out

    def verify_chain(self) -> dict[str, Any]:
        with self._conn() as c:
            rows = c.execute("SELECT * FROM audit_events ORDER BY seq ASC").fetchall()
        prev = GENESIS_HASH
        for r in rows:
            expected = _hash_event(prev, r["ts"], r["actor_id"], r["action"], r["entity_id"], r["payload"])
            if r["prev_hash"] != prev or r["hash"] != expected:
                return {"valid": False, "broken_at": r["id"], "length": len(rows), "head": prev}
            prev = r["hash"]
        return {"valid": True, "broken_at": None, "length": len(rows), "head": prev}

    # ------------------------------------------------------------------ runs / briefs / KT artifacts
    def save_run(self, run: dict[str, Any]) -> None:
        with self._lock, self._conn() as c:
            c.execute("INSERT INTO runs(id,created_at,actor_id,mode,shadow,data) VALUES (?,?,?,?,?,?)",
                      (run["run_id"], run["created_at"], run["actor_id"], run["mode"], int(run["shadow_mode"]),
                       json.dumps(run, default=str)))

    def latest_run(self) -> Optional[dict[str, Any]]:
        with self._conn() as c:
            r = c.execute("SELECT data FROM runs ORDER BY created_at DESC, rowid DESC LIMIT 1").fetchone()
        return json.loads(r["data"]) if r else None

    def save_brief(self, brief: dict[str, Any]) -> None:
        with self._lock, self._conn() as c:
            c.execute("INSERT INTO briefs(id,run_id,created_at,data) VALUES (?,?,?,?)",
                      (brief["brief_id"], brief.get("run_id"), brief["generated_at"], json.dumps(brief, default=str)))

    def latest_brief(self) -> Optional[dict[str, Any]]:
        with self._conn() as c:
            r = c.execute("SELECT data FROM briefs ORDER BY created_at DESC, rowid DESC LIMIT 1").fetchone()
        return json.loads(r["data"]) if r else None

    def save_kt_artifact(self, artifact: dict[str, Any]) -> None:
        with self._lock, self._conn() as c:
            c.execute("INSERT INTO kt_artifacts(id,squad_id,created_at,data) VALUES (?,?,?,?)",
                      (artifact["artifact_id"], artifact["squad_id"], artifact["created_at"], json.dumps(artifact)))

    def latest_kt_artifacts(self) -> dict[str, dict[str, Any]]:
        with self._conn() as c:
            rows = c.execute("SELECT squad_id, data FROM kt_artifacts ORDER BY created_at ASC, rowid ASC").fetchall()
        out: dict[str, dict[str, Any]] = {}
        for r in rows:
            out[r["squad_id"]] = json.loads(r["data"])
        return out
