#!/usr/bin/env python3
"""
Bidirectional real-time MongoDB sync daemon between Local MongoDB and MongoDB Atlas.

Keeps all collections in database `smarthealthcare` synchronized both ways:
  - Local MongoDB (mongodb://localhost:27017)  -->  MongoDB Atlas
  - MongoDB Atlas                              -->  Local MongoDB

Features:
  - Works on standalone local mongod (no replica set required) via fast 3-way polling.
  - Persistent SHA-256 ledger (`scripts/.sync_ledger.json`) detects inserts, updates,
    and post-baseline deletions accurately without overwrite loops.
  - Natural-key alignment for `conversations` (patientId + medecinId -> alias remap
    for `messages.conversationId`), `utilisateurs` (email), and `dossiers_medicaux`
    (patientId) so Web and Mobile never create duplicate entities or orphaned messages.
  - Timestamp-based conflict resolution when both sides modify the same document.

Usage:
  python scripts/sync_local_atlas.py              # Continuous daemon (every 2s)
  python scripts/sync_local_atlas.py --once       # Single bidirectional sync pass
  python scripts/sync_local_atlas.py --interval 3 # Custom poll interval in seconds
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import signal
import sys
import time
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Tuple

from bson import json_util
from pymongo import MongoClient
from pymongo.collection import Collection
from pymongo.errors import DuplicateKeyError, PyMongoError

DEFAULT_LOCAL_URI = "mongodb://localhost:27017"
DEFAULT_ATLAS_URI = (
    "mongodb+srv://mohamedazizhammami0_db_user:b56rbImYsPGYAmAA"
    "@cluster0.8x1z64w.mongodb.net/smarthealthcare?retryWrites=true&w=majority"
)
DEFAULT_DB_NAME = "smarthealthcare"
SCRIPT_DIR = Path(__file__).resolve().parent
LEDGER_PATH = SCRIPT_DIR / ".sync_ledger.json"

TIMESTAMP_FIELDS = (
    "updatedAt",
    "dateMiseAJour",
    "lastMessageAt",
    "respondedAt",
    "verifiedAt",
    "sentAt",
    "takenAt",
    "createdAt",
    "dateCreation",
)

# Priority order so users/conversations exist before messages/prescriptions/etc.
PRIORITY_COLLECTIONS = [
    "system_config",
    "specialties",
    "utilisateurs",
    "dossiers_medicaux",
    "medical_scan_files",
    "delivered_dossiers",
    "health_passports",
    "doctor_requests",
    "diploma_files",
    "disponibilites",
    "rendezvous",
    "prescriptions",
    "prescription_renewals",
    "medication_dose_logs",
    "conversations",
    "chat_attachments",
    "messages",
    "conversation_reports",
    "notifications",
    "email_alerts",
    "ratings",
]

RUNNING = True


def _stop_handler(signum: int, frame: Any) -> None:
    global RUNNING
    RUNNING = False


signal.signal(signal.SIGINT, _stop_handler)
signal.signal(signal.SIGTERM, _stop_handler)


def log(msg: str) -> None:
    ts = datetime.now().strftime("%H:%M:%S")
    print(f"[{ts}] {msg}", flush=True)


def key_str(doc_id: Any) -> str:
    return json_util.dumps(doc_id)


def canonical_hash(doc: Dict[str, Any], exclude_id: bool = True, col_name: str = "", ledger: Optional[Dict[str, Any]] = None) -> str:
    payload = {k: v for k, v in doc.items() if not (exclude_id and k == "_id")}
    if col_name == "messages" and ledger and payload.get("conversationId") is not None:
        cid = str(payload["conversationId"])
        payload["conversationId"] = ledger.get("conv_l2a", {}).get(cid, cid)
    encoded = json_util.dumps(payload, sort_keys=True)
    return hashlib.sha256(encoded.encode("utf-8")).hexdigest()


def extract_ts(doc: Dict[str, Any]) -> str:
    for field in TIMESTAMP_FIELDS:
        val = doc.get(field)
        if val is not None:
            if isinstance(val, datetime):
                return val.isoformat()
            return str(val)
    return ""


def natural_key(col_name: str, doc: Dict[str, Any]) -> Optional[Tuple[Any, ...]]:
    if col_name == "utilisateurs":
        email = (doc.get("email") or "").strip().lower()
        return ("email", email) if email else None
    if col_name == "conversations":
        p_id = str(doc.get("patientId") or "")
        m_id = str(doc.get("medecinId") or "")
        return ("conv", p_id, m_id) if (p_id and m_id) else None
    if col_name == "dossiers_medicaux":
        p_id = str(doc.get("patientId") or "")
        return ("dossier", p_id) if p_id else None
    return None


def load_ledger(path: Path) -> Dict[str, Any]:
    if path.exists():
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                data.setdefault("collections", {})
                data.setdefault("conv_l2a", {})
                data.setdefault("conv_a2l", {})
                return data
        except Exception as exc:
            log(f"WARN ledger read failed ({exc}), starting fresh ledger.")
    return {"collections": {}, "conv_l2a": {}, "conv_a2l": {}}


def save_ledger(path: Path, ledger: Dict[str, Any]) -> None:
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(ledger, separators=(",", ":")), encoding="utf-8")
    os.replace(tmp, path)


def map_doc_for_target(
    col_name: str,
    doc: Dict[str, Any],
    direction: str,
    ledger: Dict[str, Any],
    target_id_override: Any = None,
) -> Dict[str, Any]:
    out = dict(doc)
    if target_id_override is not None:
        out["_id"] = target_id_override
    if col_name == "messages" and out.get("conversationId") is not None:
        cid = str(out["conversationId"])
        alias_map = ledger["conv_l2a"] if direction == "L->A" else ledger["conv_a2l"]
        if cid in alias_map:
            out["conversationId"] = alias_map[cid]
    return out


def ordered_collections(ldb: Any, adb: Any) -> List[str]:
    found = set(ldb.list_collection_names()) | set(adb.list_collection_names())
    found = {c for c in found if not c.startswith("system.")}
    ordered = [c for c in PRIORITY_COLLECTIONS if c in found]
    for c in sorted(found):
        if c not in ordered:
            ordered.append(c)
    return ordered


def sync_collection(
    col_name: str,
    lcol: Collection,
    acol: Collection,
    ledger: Dict[str, Any],
    allow_delete: bool = True,
) -> Tuple[int, int, int, int]:
    """
    Synchronize a single collection between Local (`lcol`) and Atlas (`acol`).
    Returns counts: (to_atlas, to_local, deleted_atlas, deleted_local).
    """
    col_ledger: Dict[str, str] = ledger["collections"].setdefault(col_name, {})

    l_docs = {key_str(d["_id"]): d for d in lcol.find({})}
    a_docs = {key_str(d["_id"]): d for d in acol.find({})}

    # Build natural key lookups to avoid duplicate logical records with different _ids
    l_by_nk: Dict[Tuple[Any, ...], Dict[str, Any]] = {}
    a_by_nk: Dict[Tuple[Any, ...], Dict[str, Any]] = {}
    for d in l_docs.values():
        nk = natural_key(col_name, d)
        if nk:
            l_by_nk[nk] = d
    for d in a_docs.values():
        nk = natural_key(col_name, d)
        if nk:
            a_by_nk[nk] = d

    to_atlas = 0
    to_local = 0
    del_atlas = 0
    del_local = 0

    all_keys = set(l_docs.keys()) | set(a_docs.keys()) | set(col_ledger.keys())

    for k in all_keys:
        ld = l_docs.get(k)
        ad = a_docs.get(k)
        base_hash = col_ledger.get(k)

        lh = canonical_hash(ld, col_name=col_name, ledger=ledger) if ld is not None else None
        ah = canonical_hash(ad, col_name=col_name, ledger=ledger) if ad is not None else None

        if ld is not None and ad is not None:
            if lh == ah:
                col_ledger[k] = lh
                continue

            if base_hash is None:
                # First-time baseline collision: pick newest timestamp (Atlas tie-breaker)
                if extract_ts(ld) > extract_ts(ad):
                    target_doc = map_doc_for_target(col_name, ld, "L->A", ledger, ad["_id"])
                    acol.replace_one({"_id": ad["_id"]}, target_doc, upsert=True)
                    col_ledger[k] = canonical_hash(target_doc, col_name=col_name, ledger=ledger)
                    to_atlas += 1
                else:
                    target_doc = map_doc_for_target(col_name, ad, "A->L", ledger, ld["_id"])
                    lcol.replace_one({"_id": ld["_id"]}, target_doc, upsert=True)
                    col_ledger[k] = canonical_hash(target_doc, col_name=col_name, ledger=ledger)
                    to_local += 1
            elif lh != base_hash and ah == base_hash:
                target_doc = map_doc_for_target(col_name, ld, "L->A", ledger, ad["_id"])
                acol.replace_one({"_id": ad["_id"]}, target_doc, upsert=True)
                col_ledger[k] = canonical_hash(target_doc, col_name=col_name, ledger=ledger)
                to_atlas += 1
            elif ah != base_hash and lh == base_hash:
                target_doc = map_doc_for_target(col_name, ad, "A->L", ledger, ld["_id"])
                lcol.replace_one({"_id": ld["_id"]}, target_doc, upsert=True)
                col_ledger[k] = canonical_hash(target_doc, col_name=col_name, ledger=ledger)
                to_local += 1
            else:
                if extract_ts(ld) > extract_ts(ad):
                    target_doc = map_doc_for_target(col_name, ld, "L->A", ledger, ad["_id"])
                    acol.replace_one({"_id": ad["_id"]}, target_doc, upsert=True)
                    col_ledger[k] = canonical_hash(target_doc, col_name=col_name, ledger=ledger)
                    to_atlas += 1
                else:
                    target_doc = map_doc_for_target(col_name, ad, "A->L", ledger, ld["_id"])
                    lcol.replace_one({"_id": ld["_id"]}, target_doc, upsert=True)
                    col_ledger[k] = canonical_hash(target_doc, col_name=col_name, ledger=ledger)
                    to_local += 1

        elif ld is not None and ad is None:
            if base_hash is not None and allow_delete and lh == base_hash:
                # Existed before and was deleted on Atlas -> propagate deletion to Local
                lcol.delete_one({"_id": ld["_id"]})
                col_ledger.pop(k, None)
                del_local += 1
                continue

            # New on Local (or modified locally while deleted remotely) -> sync to Atlas
            nk = natural_key(col_name, ld)
            existing_target = a_by_nk.get(nk) if nk else None
            if existing_target is not None:
                if col_name == "conversations":
                    ledger["conv_l2a"][str(ld["_id"])] = str(existing_target["_id"])
                    ledger["conv_a2l"][str(existing_target["_id"])] = str(ld["_id"])
                # Reconcile newer state onto existing natural-key partner without creating a duplicate
                if extract_ts(ld) > extract_ts(existing_target):
                    target_doc = map_doc_for_target(col_name, ld, "L->A", ledger, existing_target["_id"])
                    acol.replace_one({"_id": existing_target["_id"]}, target_doc, upsert=True)
                    to_atlas += 1
                col_ledger[k] = lh
            else:
                target_doc = map_doc_for_target(col_name, ld, "L->A", ledger)
                try:
                    acol.replace_one({"_id": target_doc["_id"]}, target_doc, upsert=True)
                    to_atlas += 1
                except DuplicateKeyError:
                    pass
                col_ledger[k] = lh

        elif ad is not None and ld is None:
            if base_hash is not None and allow_delete and ah == base_hash:
                # Existed before and was deleted on Local -> propagate deletion to Atlas
                acol.delete_one({"_id": ad["_id"]})
                col_ledger.pop(k, None)
                del_atlas += 1
                continue

            # New on Atlas (or modified remotely while deleted locally) -> sync to Local
            nk = natural_key(col_name, ad)
            existing_target = l_by_nk.get(nk) if nk else None
            if existing_target is not None:
                if col_name == "conversations":
                    ledger["conv_l2a"][str(existing_target["_id"])] = str(ad["_id"])
                    ledger["conv_a2l"][str(ad["_id"])] = str(existing_target["_id"])
                if extract_ts(ad) > extract_ts(existing_target):
                    target_doc = map_doc_for_target(col_name, ad, "A->L", ledger, existing_target["_id"])
                    lcol.replace_one({"_id": existing_target["_id"]}, target_doc, upsert=True)
                    to_local += 1
                col_ledger[k] = ah
            else:
                target_doc = map_doc_for_target(col_name, ad, "A->L", ledger)
                try:
                    lcol.replace_one({"_id": target_doc["_id"]}, target_doc, upsert=True)
                    to_local += 1
                except DuplicateKeyError:
                    pass
                col_ledger[k] = ah

        else:
            # Removed on both sides
            col_ledger.pop(k, None)

    return to_atlas, to_local, del_atlas, del_local


def run_sync_pass(
    ldb: Any,
    adb: Any,
    ledger: Dict[str, Any],
    allow_delete: bool = True,
    verbose_idle: bool = False,
) -> Dict[str, int]:
    totals = {"to_atlas": 0, "to_local": 0, "del_atlas": 0, "del_local": 0}
    details: List[str] = []

    for col in ordered_collections(ldb, adb):
        ta, tl, da, dl = sync_collection(col, ldb[col], adb[col], ledger, allow_delete=allow_delete)
        if ta or tl or da or dl:
            totals["to_atlas"] += ta
            totals["to_local"] += tl
            totals["del_atlas"] += da
            totals["del_local"] += dl
            details.append(f"{col}(+A:{ta},+L:{tl},-A:{da},-L:{dl})")

    save_ledger(LEDGER_PATH, ledger)
    if details:
        log("SYNC " + ", ".join(details))
    elif verbose_idle:
        log("SYNC up-to-date (no diffs)")
    return totals


def main() -> int:
    parser = argparse.ArgumentParser(description="Bidirectional Local <-> Atlas MongoDB Sync")
    parser.add_argument("--local-uri", default=os.environ.get("LOCAL_MONGO_URI", DEFAULT_LOCAL_URI))
    parser.add_argument("--atlas-uri", default=os.environ.get("MONGODB_URI", DEFAULT_ATLAS_URI))
    parser.add_argument("--db", default=os.environ.get("MONGO_DB_NAME", DEFAULT_DB_NAME))
    parser.add_argument("--interval", type=float, default=2.0, help="Poll interval in seconds (default: 2.0)")
    parser.add_argument("--once", action="store_true", help="Run a single sync pass and exit")
    parser.add_argument("--no-delete", action="store_true", help="Never propagate deletions")
    args = parser.parse_args()

    local_client = MongoClient(args.local_uri, serverSelectionTimeoutMS=6000)
    atlas_client = MongoClient(args.atlas_uri, serverSelectionTimeoutMS=10000)

    local_client.admin.command("ping")
    atlas_client.admin.command("ping")

    ldb = local_client[args.db]
    adb = atlas_client[args.db]
    ledger = load_ledger(LEDGER_PATH)

    log(f"Connected to Local ({args.local_uri}) <-> Atlas (db={args.db}), interval={args.interval}s")

    # Initial pass never deletes legacy records that existed before ledger tracking
    is_initial = not bool(ledger.get("collections"))
    run_sync_pass(ldb, adb, ledger, allow_delete=False if is_initial else not args.no_delete, verbose_idle=True)

    if args.once:
        local_client.close()
        atlas_client.close()
        return 0

    while RUNNING:
        time.sleep(max(0.5, args.interval))
        if not RUNNING:
            break
        try:
            run_sync_pass(ldb, adb, ledger, allow_delete=not args.no_delete, verbose_idle=False)
        except PyMongoError as exc:
            log(f"WARN transient Mongo error: {exc}; retrying...")
            time.sleep(3.0)
        except Exception as exc:
            log(f"ERROR in sync pass: {exc}")
            time.sleep(3.0)

    local_client.close()
    atlas_client.close()
    log("Sync daemon stopped cleanly.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
