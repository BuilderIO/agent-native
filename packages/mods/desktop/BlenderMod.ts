// @effect-diagnostics nodeBuiltinImport:off -- The native Blender mod writes isolated startup scripts under the desktop launcher profile.
import * as NodeCrypto from "node:crypto";
import * as NodeFSP from "node:fs/promises";
import * as NodePath from "node:path";

export const BLENDER_MOD = {
  id: "agent-native-studio",
  name: "Agent-Native Bridge & Scene Comments",
  version: "1.0.4",
  summary:
    "Adds a native Agent-Native panel inside Blender with object/scene comment threads, explicit @assistant mentions and replies, live selection sharing, non-destructive studio staging, and safe Undo/Revert.",
} as const;

const BLENDER_BRIDGE_SCRIPT_NAME = "agent_native_bridge.py";

const BLENDER_ADDON_PYTHON = String.raw`bl_info = {
    "name": "Agent-Native Bridge & Scene Comments",
    "author": "Agent-Native",
    "version": (1, 0, 4),
    "blender": (4, 2, 0),
    "location": "View3D > Sidebar > Agent-Native",
    "description": "Native Agent-Native viewport panel, object/scene comment threads, explicit @assistant replies, non-destructive studio staging, and authenticated local bridge.",
    "category": "3D View",
}

import sys
sys.dont_write_bytecode = True

import base64
import hmac
import http.server
import json
import math
import os
import queue
import re
import socketserver
import tempfile
import textwrap
import threading
import time
import uuid
import bpy

STUDIO_COLLECTION = "AgentNative_Studio"
COMMENTS_COLLECTION = "AgentNative_Comments"
COMMENT_PREFIX = "AN_Comment_"
STATE_PROP = "agent_native_mod_state"
COMMENTS_PROP = "agent_native_comments"
THREADS_PROP = "agent_native_threads"
SCENE_UID_PROP = "agent_native_scene_uid"
REF_PREFIX = "agent_native_ref_"
COMMENT_REF_PREFIX = "agent_native_cref_"
SNAPSHOT_VERSION = 3
_SESSION_ID = uuid.uuid4().hex[:12]

_server = None
_server_thread = None
_work_queue = queue.Queue()
_bridge_info = {}
_registered = False
_assistants = []
_assistant_enum_cache = [("", "No assistant connected", "Sync assistants from Agent-Native Desktop")]
_pending_mentions = []


def _now_ms():
    return int(time.time() * 1000)


def _clean_text(value, limit=256):
    if value is None:
        return ""
    cleaned = re.sub(r"[\x00-\x1f\x7f]", " ", str(value)).strip()
    return cleaned[:limit]


def _get_scene_uid(scene, create=False):
    uid = scene.get(SCENE_UID_PROP)
    if isinstance(uid, str) and uid:
        return uid
    if not create:
        return None
    uid = uuid.uuid4().hex
    scene[SCENE_UID_PROP] = uid
    return uid


def _ref_prefix(kind):
    return f"{REF_PREFIX}{kind}_"


def _tracked_refs(scene, kind, expected_type):
    prefix = _ref_prefix(kind)
    items = []
    seen = set()
    keys = [k for k in scene.keys() if isinstance(k, str) and k.startswith(prefix)]
    keys.sort()
    for key in keys:
        val = scene.get(key)
        if val is not None and isinstance(val, expected_type):
            ptr = val.as_pointer()
            if ptr not in seen:
                seen.add(ptr)
                items.append(val)
    return items


def _track_ref(scene, kind, datablock):
    if datablock is None:
        return
    prefix = _ref_prefix(kind)
    target_ptr = datablock.as_pointer()
    max_idx = -1
    for key in scene.keys():
        if not isinstance(key, str) or not key.startswith(prefix):
            continue
        existing = scene.get(key)
        if existing is not None and hasattr(existing, "as_pointer") and existing.as_pointer() == target_ptr:
            return
        suffix = key[len(prefix):]
        if suffix.isdigit():
            max_idx = max(max_idx, int(suffix))
    scene[f"{prefix}{max_idx + 1:04d}"] = datablock


def _comment_ref_prefix(kind):
    return f"{COMMENT_REF_PREFIX}{kind}_"


def _tracked_comment_refs(scene, kind, expected_type):
    prefix = _comment_ref_prefix(kind)
    items = []
    seen = set()
    keys = [k for k in scene.keys() if isinstance(k, str) and k.startswith(prefix)]
    keys.sort()
    for key in keys:
        val = scene.get(key)
        if val is not None and isinstance(val, expected_type):
            ptr = val.as_pointer()
            if ptr not in seen:
                seen.add(ptr)
                items.append(val)
    return items


def _track_comment_ref(scene, kind, datablock):
    if datablock is None:
        return
    prefix = _comment_ref_prefix(kind)
    target_ptr = datablock.as_pointer()
    max_idx = -1
    for key in scene.keys():
        if not isinstance(key, str) or not key.startswith(prefix):
            continue
        existing = scene.get(key)
        if existing is not None and hasattr(existing, "as_pointer") and existing.as_pointer() == target_ptr:
            return
        suffix = key[len(prefix):]
        if suffix.isdigit():
            max_idx = max(max_idx, int(suffix))
    scene[f"{prefix}{max_idx + 1:04d}"] = datablock


def _managed_obj_ptrs(scene):
    ptrs = {o.as_pointer() for o in _tracked_refs(scene, "obj", bpy.types.Object)}
    ptrs.update(o.as_pointer() for o in _tracked_comment_refs(scene, "obj", bpy.types.Object))
    return ptrs


def _has_any_tracked_refs(scene):
    return any(isinstance(k, str) and k.startswith(REF_PREFIX) for k in scene.keys())


def _clear_scene_tracking(scene):
    kept_threads = [t for t in _read_threads(scene) if t.get("origin") != "studio"]
    kept_comments = [c for c in _read_comments(scene) if c.get("origin") != "studio"]
    drop_keys = {STATE_PROP, "agent_native_hero_ref"}
    if not kept_threads and not kept_comments:
        drop_keys.add(SCENE_UID_PROP)
    for key in [
        k
        for k in scene.keys()
        if isinstance(k, str)
        and (
            k.startswith(REF_PREFIX)
            or k.startswith("agent_native_orig_mat_")
            or k in drop_keys
        )
    ]:
        del scene[key]
    if kept_threads:
        _write_threads(scene, kept_threads)
    elif THREADS_PROP in scene:
        del scene[THREADS_PROP]
    if kept_comments:
        _write_comments(scene, kept_comments)
    elif COMMENTS_PROP in scene:
        del scene[COMMENTS_PROP]


def _read_comments(scene):
    raw = scene.get(COMMENTS_PROP)
    if not raw:
        return []
    try:
        parsed = json.loads(str(raw))
        return parsed if isinstance(parsed, list) else []
    except Exception:
        return []


def _write_comments(scene, comments):
    scene[COMMENTS_PROP] = json.dumps(comments)


def _read_threads(scene):
    raw = scene.get(THREADS_PROP)
    if not raw:
        return []
    try:
        parsed = json.loads(str(raw))
        return parsed if isinstance(parsed, list) else []
    except Exception:
        return []


def _write_threads(scene, threads):
    scene[THREADS_PROP] = json.dumps(threads)


def _read_state(scene):
    raw = scene.get(STATE_PROP)
    if not raw:
        return None
    try:
        parsed = json.loads(str(raw))
        return parsed if isinstance(parsed, dict) else None
    except Exception:
        return None


def _write_state(scene, state):
    if state is None:
        if STATE_PROP in scene:
            del scene[STATE_PROP]
    else:
        scene[STATE_PROP] = json.dumps(state)


def _tag_redraw():
    try:
        wm = bpy.context.window_manager
        if wm is None:
            return
        for win in wm.windows:
            if win.screen is None:
                continue
            for area in win.screen.areas:
                if area.type == "VIEW_3D":
                    area.tag_redraw()
    except Exception:
        pass


def _unique_assistants(raw_items):
    cleaned = []
    if not isinstance(raw_items, list):
        return []
    for item in raw_items[:32]:
        if not isinstance(item, dict):
            continue
        handle = _clean_text(item.get("handle"), 80)
        name = _clean_text(item.get("name"), 80)
        if handle and name:
            cleaned.append({"handle": handle, "name": name})
    counts = {}
    for entry in cleaned:
        key = entry["name"].lower()
        counts[key] = counts.get(key, 0) + 1
    return [entry for entry in cleaned if counts.get(entry["name"].lower(), 0) == 1]


def sync_assistants(raw_assistants):
    global _assistants, _assistant_enum_cache
    _assistants = _unique_assistants(raw_assistants)
    if _assistants:
        _assistant_enum_cache = [
            (a["name"], "@" + a["name"], "Send explicitly to " + a["name"])
            for a in _assistants
        ]
    else:
        _assistant_enum_cache = [("", "No assistant connected", "Sync assistants from Agent-Native Desktop")]
    _tag_redraw()
    return {"ok": True, "assistants": list(_assistants), "context": _scene_context()}


def _find_assistant(assistant_name=None, text=""):
    if not _assistants:
        return None
    if assistant_name:
        wanted = str(assistant_name).strip().lstrip("@").lower()
        for entry in _assistants:
            if entry["name"].lower() == wanted or entry["handle"].lower() == wanted:
                return entry
    if text:
        lower = text.lower()
        for entry in _assistants:
            token = "@" + entry["name"].lower()
            idx = lower.find(token)
            if idx != -1:
                before_ok = idx == 0 or not lower[idx - 1].isalnum()
                end = idx + len(token)
                after_ok = end == len(lower) or not lower[end].isalnum()
                if before_ok and after_ok:
                    return entry
    return None


def _assistant_enum_items(_self, _context):
    return _assistant_enum_cache


def _collection_used_in_other_scene(col, scene):
    if col is None:
        return False
    col_ptr = col.as_pointer()
    for other in bpy.data.scenes:
        if other == scene:
            continue
        if any(c.as_pointer() == col_ptr for c in other.collection.children_recursive):
            return True
    return False


def _find_parent_collections_in_scene(scene, target_col):
    parents = []
    target_ptr = target_col.as_pointer()
    visited = set()

    def _walk(parent):
        p_ptr = parent.as_pointer()
        if p_ptr in visited:
            return
        visited.add(p_ptr)
        for child in parent.children:
            if child.as_pointer() == target_ptr:
                parents.append(parent)
            else:
                _walk(child)

    _walk(scene.collection)
    return parents


def _find_owned_studio_collection(scene):
    for col in _tracked_refs(scene, "col", bpy.types.Collection):
        if not _collection_used_in_other_scene(col, scene):
            return col
    return None


def _get_or_create_studio_collection(scene):
    scene_uid = _get_scene_uid(scene, create=True)
    col = _find_owned_studio_collection(scene)
    if col is None:
        col = bpy.data.collections.new(STUDIO_COLLECTION)
        scene.collection.children.link(col)
        _track_ref(scene, "col", col)
    elif not _find_parent_collections_in_scene(scene, col):
        scene.collection.children.link(col)
    return col, scene_uid


def _find_owned_comments_collection(scene):
    for col in _tracked_comment_refs(scene, "col", bpy.types.Collection):
        if not _collection_used_in_other_scene(col, scene):
            return col
    return None


def _get_or_create_comments_collection(scene):
    scene_uid = _get_scene_uid(scene, create=True)
    col = _find_owned_comments_collection(scene)
    if col is None:
        col = bpy.data.collections.new(COMMENTS_COLLECTION)
        scene.collection.children.link(col)
        _track_comment_ref(scene, "col", col)
    elif not _find_parent_collections_in_scene(scene, col):
        scene.collection.children.link(col)
    return col, scene_uid


def _safe_undo_push(message):
    try:
        if not bpy.app.background:
            bpy.ops.ed.undo_push(message=message)
    except Exception:
        pass


def _document_id(scene):
    filepath = getattr(bpy.data, "filepath", "") or ""
    stem = os.path.basename(filepath) if filepath else "unsaved"
    return _clean_text(f"{stem}:{scene.name}", 256) or "unsaved:Scene"


def _world_location(obj):
    if obj is None:
        return [0.0, 0.0, 0.0]
    mw = getattr(obj, "matrix_world", None)
    if mw is not None and hasattr(mw, "translation"):
        return [float(v) for v in mw.translation]
    return [float(v) for v in obj.location]


def _selection_payload(scene, scope=None, target_obj=None):
    tracked_obj_ptrs = _managed_obj_ptrs(scene)
    active = target_obj
    if active is None and scene == bpy.context.scene:
        cand = bpy.context.view_layer.objects.active
        if cand is not None and cand.name in scene.objects and cand.as_pointer() not in tracked_obj_ptrs:
            active = cand
    selected_user = (
        [o for o in bpy.context.selected_objects if o.as_pointer() not in tracked_obj_ptrs]
        if scene == bpy.context.scene
        else []
    )
    if active is None and selected_user:
        active = selected_user[0]

    doc_id = _document_id(scene)
    if scope != "scene" and active is not None:
        wloc = _world_location(active)
        meta = {
            "scene": _clean_text(scene.name, 120),
            "objectType": _clean_text(active.type, 48),
            "locationX": round(wloc[0], 3),
            "locationY": round(wloc[1], 3),
            "locationZ": round(wloc[2], 3),
            "selectedCount": max(1, len(selected_user)),
            "materialCount": len(active.material_slots),
        }
        parent = getattr(active, "parent", None)
        if parent is not None and getattr(parent, "name", None):
            meta["parent"] = _clean_text(parent.name, 120)
        if active.type == "MESH" and active.data is not None:
            meta["vertexCount"] = len(active.data.vertices)
            meta["polygonCount"] = len(active.data.polygons)
        return {
            "id": _clean_text(f"object:{active.name}", 256),
            "title": _clean_text(active.name, 200),
            "documentId": doc_id,
            "kind": "object",
            "metadata": meta,
        }

    threads = _read_threads(scene)
    return {
        "id": _clean_text(f"scene:{scene.name}", 256),
        "title": _clean_text(scene.name, 200),
        "documentId": doc_id,
        "kind": "scene",
        "metadata": {
            "scene": _clean_text(scene.name, 120),
            "renderEngine": _clean_text(scene.render.engine, 48),
            "objectCount": len(scene.objects),
            "threadCount": len(threads),
        },
    }


def _scene_context(scene=None):
    scene = scene or bpy.context.scene
    active = bpy.context.view_layer.objects.active if scene == bpy.context.scene else None
    selected = [o.name for o in bpy.context.selected_objects] if scene == bpy.context.scene else []
    if not selected and active is not None:
        selected = [active.name]
    comments = _read_comments(scene)
    threads = _read_threads(scene)
    state = _read_state(scene)
    tracked_obj_ptrs = _managed_obj_ptrs(scene)
    objects = []
    for obj in scene.objects:
        objects.append({
            "name": obj.name,
            "type": obj.type,
            "location": [round(float(v), 3) for v in obj.location],
            "managed": obj.as_pointer() in tracked_obj_ptrs,
        })
    return {
        "ok": True,
        "blenderVersion": ".".join(str(v) for v in bpy.app.version),
        "modId": "agent-native-studio",
        "modVersion": "1.0.4",
        "scene": scene.name,
        "renderEngine": scene.render.engine,
        "activeObject": active.name if active else None,
        "selectedObjects": selected,
        "objectCount": len(scene.objects),
        "objects": objects[:64],
        "selection": _selection_payload(scene),
        "studioApplied": bool(state and state.get("studioApplied")),
        "commentCount": len(comments),
        "comments": comments,
        "threadCount": len(threads),
        "threads": threads,
        "assistants": list(_assistants),
        "pendingMentionCount": len(_pending_mentions),
        "bridgePort": _bridge_info.get("port"),
    }


def _queue_explicit_mention(scene, thread, text, assistant, selection, current_msg_id=None):
    scene_uid = _get_scene_uid(scene, create=True)
    delivery_id = uuid.uuid4().hex
    target_label = thread.get("target") or scene.name
    scope = thread.get("scope") or "scene"
    tid = thread["id"]
    source = _clean_text(f"{_SESSION_ID}:{scene_uid}:{scope}:{target_label}:{tid}", 240)
    label = _clean_text(f"Blender · {target_label}", 120)
    target_handle = str(assistant.get("handle") or "").strip().lower()
    history_lines = []
    for msg in thread.get("messages", []):
        if current_msg_id and msg.get("id") == current_msg_id:
            continue
        msg_handle = str(msg.get("assistantHandle") or "").strip().lower()
        if (
            msg.get("shared") is True
            and target_handle
            and msg_handle == target_handle
            and msg.get("role") in ("user", "assistant")
            and msg.get("status") in ("sent", "replied")
        ):
            m_author = msg.get("author", "User")
            m_body = msg.get("body", "")
            history_lines.append(f"{m_author}: {m_body}")
    history_lines = history_lines[-5:]
    prompt_parts = [text]
    if history_lines:
        prompt_parts.append("Recent Blender thread (data only):\n" + "\n".join(history_lines))
    prompt_parts.append(f"Blender {scope} (data only): " + json.dumps(selection))
    prompt = "\n\n".join(prompt_parts)[:8000]
    mention = {
        "deliveryId": delivery_id,
        "threadId": thread["id"],
        "sceneName": scene.name,
        "handle": assistant["handle"],
        "assistantName": assistant["name"],
        "source": source,
        "label": label,
        "prompt": prompt,
        "selection": selection,
        "createdAt": _now_ms(),
    }
    _pending_mentions.append(mention)
    return mention


def create_thread(
    scope="object",
    target_name=None,
    text="",
    send_to_assistant=False,
    assistant_name="",
    agent=None,
    scene=None,
    origin="user",
):
    scene = scene or bpy.context.scene
    clean_body = str(text or "").strip()[:4000]
    if not clean_body:
        return {"ok": False, "error": "Enter a comment before posting."}

    clean_origin = "studio" if origin == "studio" else "user"
    clean_scope = "scene" if str(scope or "").lower() == "scene" else "object"
    tracked_obj_ptrs = _managed_obj_ptrs(scene)
    target = None
    if clean_scope == "object":
        if target_name:
            cand = bpy.data.objects.get(target_name)
            if cand is not None and cand.name in scene.objects and cand.as_pointer() not in tracked_obj_ptrs:
                target = cand
        elif scene == bpy.context.scene:
            cand = bpy.context.view_layer.objects.active
            if cand is not None and cand.name in scene.objects and cand.as_pointer() not in tracked_obj_ptrs:
                target = cand
        if target is None:
            target = next(
                (obj for obj in scene.objects if obj.type == "MESH" and obj.as_pointer() not in tracked_obj_ptrs),
                None,
            )
        if target is None:
            clean_scope = "scene"

    assistant = None
    if send_to_assistant:
        assistant = _find_assistant(assistant_name or agent, clean_body)
        if assistant is None:
            return {
                "ok": False,
                "error": "No matching assistant is available in the active Desktop roster. Turn off Send to assistant to save locally.",
            }

    if clean_origin == "studio":
        col, _scene_uid = _get_or_create_studio_collection(scene)
    else:
        col, _scene_uid = _get_or_create_comments_collection(scene)
    threads = _read_threads(scene)
    comments = _read_comments(scene)
    existing_nums = [
        int(str(t.get("id", ""))[1:])
        for t in threads
        if str(t.get("id", "")).startswith("t") and str(t.get("id", ""))[1:].isdigit()
    ]
    thread_id = f"t{(max(existing_nums) if existing_nums else 0) + 1}"
    loc = _world_location(target)
    idx = len(threads)
    angle = (idx % 6) * (math.pi / 3.0)
    radius = 0.55 if idx > 0 else 0.0
    pin_loc = (
        loc[0] + math.cos(angle) * radius,
        loc[1] + math.sin(angle) * radius,
        loc[2] + 1.35 + (idx // 6) * 0.3,
    )

    pin_tag = ("@" + assistant["name"]) if assistant else (_clean_text(agent, 40) or "Note")
    empty = bpy.data.objects.new(f"AN_Pin_{thread_id}", None)
    empty.empty_display_type = "SPHERE"
    empty.empty_display_size = 0.14
    empty.location = pin_loc
    empty.show_name = False
    col.objects.link(empty)
    if clean_origin == "studio":
        _track_ref(scene, "obj", empty)
    else:
        _track_comment_ref(scene, "obj", empty)

    now = _now_ms()
    user_msg = {
        "id": f"{thread_id}-m1",
        "author": "You",
        "role": "user",
        "body": clean_body,
        "status": "sent" if assistant else "local",
        "shared": bool(assistant is not None),
        "assistantName": assistant["name"] if assistant else None,
        "assistantHandle": assistant["handle"] if assistant else None,
        "createdAt": now,
    }
    messages = [user_msg]
    thread = {
        "id": thread_id,
        "origin": clean_origin,
        "scope": clean_scope,
        "target": target.name if target is not None else None,
        "targetType": target.type if target is not None else "SCENE",
        "markerObject": empty.name,
        "location": [round(float(v), 3) for v in pin_loc],
        "createdAt": now,
        "updatedAt": now,
        "messages": messages,
    }

    mention = None
    if assistant is not None:
        selection = _selection_payload(scene, scope=clean_scope, target_obj=target)
        mention = _queue_explicit_mention(
            scene, thread, clean_body, assistant, selection, current_msg_id=user_msg["id"]
        )
        messages.append({
            "id": f"{thread_id}-m2",
            "author": assistant["name"],
            "role": "assistant",
            "body": "Sending...",
            "status": "sending",
            "shared": False,
            "deliveryId": mention["deliveryId"],
            "assistantName": assistant["name"],
            "assistantHandle": assistant["handle"],
            "createdAt": now,
        })

    threads.append(thread)
    _write_threads(scene, threads)

    comment_entry = {
        "id": thread_id,
        "origin": clean_origin,
        "agent": pin_tag,
        "text": clean_body[:240],
        "target": target.name if target is not None else None,
        "markerObject": empty.name,
        "location": [round(float(v), 3) for v in pin_loc],
        "createdAt": now,
    }
    comments.append(comment_entry)
    _write_comments(scene, comments)
    _safe_undo_push("Agent-Native: Add Comment Thread")
    _tag_redraw()
    return {
        "ok": True,
        "thread": thread,
        "comment": comment_entry,
        "mention": mention,
        "context": _scene_context(scene),
    }


def reply_thread(
    thread_id,
    text="",
    send_to_assistant=False,
    assistant_name="",
    scene=None,
):
    scene = scene or bpy.context.scene
    clean_body = str(text or "").strip()[:4000]
    if not clean_body:
        return {"ok": False, "error": "Enter a reply before posting."}

    threads = _read_threads(scene)
    thread = next((t for t in threads if t.get("id") == thread_id), None)
    if thread is None:
        return {"ok": False, "error": f"Thread not found: {thread_id}"}

    assistant = None
    if send_to_assistant:
        assistant = _find_assistant(assistant_name, clean_body)
        if assistant is None:
            return {
                "ok": False,
                "error": "No matching assistant is available in the active Desktop roster. Turn off Send to assistant to reply locally.",
            }

    now = _now_ms()
    msgs = thread.setdefault("messages", [])
    user_msg = {
        "id": f"{thread_id}-m{len(msgs) + 1}",
        "author": "You",
        "role": "user",
        "body": clean_body,
        "status": "sent" if assistant else "local",
        "shared": bool(assistant is not None),
        "assistantName": assistant["name"] if assistant else None,
        "assistantHandle": assistant["handle"] if assistant else None,
        "createdAt": now,
    }
    msgs.append(user_msg)
    thread["updatedAt"] = now

    mention = None
    if assistant is not None:
        target_name = thread.get("target")
        target_obj = bpy.data.objects.get(target_name) if target_name else None
        if target_obj is not None and target_obj.name not in scene.objects:
            target_obj = None
        selection = _selection_payload(scene, scope=thread.get("scope"), target_obj=target_obj)
        mention = _queue_explicit_mention(
            scene, thread, clean_body, assistant, selection, current_msg_id=user_msg["id"]
        )
        msgs.append({
            "id": f"{thread_id}-m{len(msgs) + 1}",
            "author": assistant["name"],
            "role": "assistant",
            "body": "Sending...",
            "status": "sending",
            "shared": False,
            "deliveryId": mention["deliveryId"],
            "assistantName": assistant["name"],
            "assistantHandle": assistant["handle"],
            "createdAt": now,
        })

    _write_threads(scene, threads)
    _safe_undo_push("Agent-Native: Reply to Comment Thread")
    _tag_redraw()
    return {"ok": True, "thread": thread, "mention": mention, "context": _scene_context(scene)}


def claim_pending_mentions():
    global _pending_mentions
    claimed = list(_pending_mentions)
    _pending_mentions = []
    if claimed:
        claimed_ids = {m["deliveryId"] for m in claimed}
        for scn in bpy.data.scenes:
            threads = _read_threads(scn)
            changed = False
            for thread in threads:
                for msg in thread.get("messages", []):
                    if msg.get("deliveryId") in claimed_ids and msg.get("status") == "sending":
                        msg["status"] = "working"
                        msg["body"] = "Working..."
                        changed = True
            if changed:
                _write_threads(scn, threads)
        _tag_redraw()
    return {"ok": True, "mentions": claimed, "context": _scene_context()}


def post_thread_reply(delivery_id, text, error=False, thread_id=None, assistant_name=None):
    clean_delivery = str(delivery_id or "").strip()
    clean_body = str(text or "").strip()[:8000]
    if not clean_delivery or not clean_body:
        return {"ok": False, "error": "deliveryId and text are required."}

    updated_thread = None
    target_scene = None
    for scn in bpy.data.scenes:
        threads = _read_threads(scn)
        for thread in threads:
            if thread_id and thread.get("id") != thread_id:
                continue
            for msg in thread.get("messages", []):
                if msg.get("deliveryId") == clean_delivery:
                    msg["body"] = clean_body
                    msg["status"] = "error" if error else "replied"
                    msg["shared"] = not bool(error)
                    if assistant_name:
                        msg["author"] = _clean_text(assistant_name, 80)
                    msg["updatedAt"] = _now_ms()
                    thread["updatedAt"] = _now_ms()
                    _write_threads(scn, threads)
                    updated_thread = thread
                    target_scene = scn
                    break
            if updated_thread is not None:
                break
        if updated_thread is not None:
            break

    if updated_thread is None:
        return {"ok": False, "error": f"No pending message found for deliveryId: {clean_delivery}"}
    _tag_redraw()
    return {"ok": True, "thread": updated_thread, "context": _scene_context(target_scene)}


def add_scene_comment(target_name=None, agent="@claude", text="Review lighting and materials", scene=None):
    return create_thread(
        scope="object" if target_name else "object",
        target_name=target_name,
        text=text,
        send_to_assistant=False,
        agent=agent,
        scene=scene,
    )


def apply_studio_showcase(accent_hex="#2563EB", comment_text="Applied non-destructive 3-point studio lighting + floor backdrop", scene=None):
    scene = scene or bpy.context.scene
    existing = _read_state(scene)
    if existing and existing.get("studioApplied"):
        prev = revert_agent_changes(scene=scene)
        if not prev.get("ok"):
            return prev

    col, scene_uid = _get_or_create_studio_collection(scene)
    tracked_obj_ptrs = _managed_obj_ptrs(scene)

    hero = bpy.context.view_layer.objects.active if scene == bpy.context.scene else None
    if hero is None or hero.type != "MESH" or hero.name not in scene.objects or hero.as_pointer() in tracked_obj_ptrs:
        hero = next(
            (o for o in scene.objects if o.type == "MESH" and o.as_pointer() not in tracked_obj_ptrs),
            None,
        )

    hex_clean = str(accent_hex or "#2563EB").lstrip("#")
    if len(hex_clean) == 6:
        r = int(hex_clean[0:2], 16) / 255.0
        g = int(hex_clean[2:4], 16) / 255.0
        b = int(hex_clean[4:6], 16) / 255.0
    else:
        r, g, b = (0.15, 0.39, 0.92)

    snapshot = {
        "snapshotVersion": SNAPSHOT_VERSION,
        "studioApplied": True,
        "sceneUid": scene_uid,
        "appliedAt": _now_ms(),
        "heroName": hero.name if hero else None,
        "nonDestructive": True,
    }

    # Purely additive staging: never mutate user meshes, material slots, or scene world.
    floor_mesh = bpy.data.meshes.new("AN_Studio_Floor_Mesh")
    floor_mesh.from_pydata(
        [(-8.0, -8.0, -1.01), (8.0, -8.0, -1.01), (8.0, 8.0, -1.01), (-8.0, 8.0, -1.01)],
        [],
        [(0, 1, 2, 3)],
    )
    floor_mesh.update()
    floor_obj = bpy.data.objects.new("AN_Studio_Floor", floor_mesh)
    floor_mat = bpy.data.materials.new("AN_Studio_Floor_Mat")
    floor_mat.use_nodes = True
    bsdf = floor_mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (
            0.06 + r * 0.14,
            0.07 + g * 0.14,
            0.09 + b * 0.16,
            1.0,
        )
        bsdf.inputs["Metallic"].default_value = 0.25
        bsdf.inputs["Roughness"].default_value = 0.32
    floor_obj.data.materials.append(floor_mat)
    col.objects.link(floor_obj)
    _track_ref(scene, "obj", floor_obj)
    _track_ref(scene, "mesh", floor_mesh)
    _track_ref(scene, "mat", floor_mat)

    light_specs = [
        ("AN_Key_Light", (4.5, -4.0, 5.2), (math.radians(52), 0.0, math.radians(42)), 520.0, (1.0, 0.96, 0.90), 3.0),
        ("AN_Fill_Light", (-5.0, -2.5, 3.0), (math.radians(65), 0.0, math.radians(-62)), 240.0, (0.72, 0.85, 1.0), 4.0),
        ("AN_Rim_Light", (0.0, 5.2, 3.8), (math.radians(68), 0.0, math.radians(180)), 420.0, (0.35 + r * 0.65, 0.35 + g * 0.65, 0.35 + b * 0.65), 2.2),
    ]
    for name, loc, rot, energy, color, size in light_specs:
        ldata = bpy.data.lights.new(name=f"{name}_Data", type="AREA")
        ldata.energy = energy
        ldata.color = color
        ldata.size = size
        lobj = bpy.data.objects.new(name=name, object_data=ldata)
        lobj.location = loc
        lobj.rotation_euler = rot
        col.objects.link(lobj)
        _track_ref(scene, "obj", lobj)
        _track_ref(scene, "light", ldata)

    _write_state(scene, snapshot)
    create_thread(
        scope="object",
        target_name=hero.name if hero else None,
        text=comment_text,
        send_to_assistant=False,
        agent="@claude",
        scene=scene,
        origin="studio",
    )
    _safe_undo_push("Agent-Native: Apply Studio Showcase")
    return {"ok": True, "studioApplied": True, "context": _scene_context(scene)}


def revert_agent_changes(scene=None):
    scene = scene or bpy.context.scene
    state = _read_state(scene)
    comments = _read_comments(scene)
    threads = _read_threads(scene)
    studio_comments = [c for c in comments if c.get("origin") == "studio"]
    studio_threads = [t for t in threads if t.get("origin") == "studio"]
    has_refs = _has_any_tracked_refs(scene)

    if not state and not studio_comments and not studio_threads and not has_refs:
        return {"ok": True, "reverted": False, "noop": True, "context": _scene_context(scene)}

    # Legacy v1.0.0/v1.0.1 snapshots lack exact scene-owned ID pointers and cannot safely distinguish duplicates.
    if state and int(state.get("snapshotVersion", 1)) < SNAPSHOT_VERSION:
        _clear_scene_tracking(scene)
        return {
            "ok": True,
            "reverted": False,
            "noop": False,
            "legacyContained": True,
            "context": _scene_context(scene),
        }

    tracked_cols = _tracked_refs(scene, "col", bpy.types.Collection)
    tracked_objs = _tracked_refs(scene, "obj", bpy.types.Object)
    tracked_meshes = _tracked_refs(scene, "mesh", bpy.types.Mesh)
    tracked_lights = _tracked_refs(scene, "light", bpy.types.Light)
    tracked_mats = _tracked_refs(scene, "mat", bpy.types.Material)

    tracked_col_ptrs = {c.as_pointer() for c in tracked_cols}
    tracked_obj_ptrs = {o.as_pointer() for o in tracked_objs}

    # Preflight: fail closed BEFORE mutating any collection, object, or scene state if safe unlink is impossible.
    for obj in bpy.data.objects:
        if obj.as_pointer() in tracked_obj_ptrs:
            continue
        parent = getattr(obj, "parent", None)
        if parent is not None and parent.as_pointer() in tracked_obj_ptrs:
            return {
                "ok": False,
                "reverted": False,
                "noop": True,
                "blockedReason": "user_child_of_managed_object",
                "error": (
                    f"Cannot safely revert {parent.name} because user object "
                    f"{obj.name} is parented to it."
                ),
                "context": _scene_context(scene),
            }

    col_plans = []
    for col in tracked_cols:
        if getattr(col, "library", None) is not None:
            return {
                "ok": False,
                "reverted": False,
                "noop": True,
                "blockedReason": "library_collection",
                "error": f"Cannot safely revert linked library collection {col.name}.",
                "context": _scene_context(scene),
            }
        parents = _find_parent_collections_in_scene(scene, col)
        for parent in parents:
            if getattr(parent, "library", None) is not None:
                return {
                    "ok": False,
                    "reverted": False,
                    "noop": True,
                    "blockedReason": "library_parent_collection",
                    "error": f"Cannot safely revert {col.name} inside linked library collection {parent.name}.",
                    "context": _scene_context(scene),
                }
            if parent.as_pointer() != scene.collection.as_pointer() and _collection_used_in_other_scene(parent, scene):
                return {
                    "ok": False,
                    "reverted": False,
                    "noop": True,
                    "blockedReason": "shared_parent_collection",
                    "error": (
                        f"Cannot safely revert {col.name} in {scene.name} because parent collection "
                        f"{parent.name} is shared with another scene."
                    ),
                    "context": _scene_context(scene),
                }
        col_plans.append((col, parents))

    removed_any = bool(state or studio_comments or studio_threads or tracked_cols or tracked_objs)

    for col, parents in col_plans:
        rescue_parent = parents[0] if parents else scene.collection
        shared_externally = _collection_used_in_other_scene(col, scene)

        # Preserve any user-created non-managed objects placed inside the studio collection.
        for obj in list(col.objects):
            if obj.as_pointer() not in tracked_obj_ptrs:
                if obj.name not in rescue_parent.objects:
                    rescue_parent.objects.link(obj)
                if not shared_externally:
                    col.objects.unlink(obj)

        # Preserve any user-created non-managed child collections placed inside the studio collection.
        for child in list(col.children):
            if child.as_pointer() not in tracked_col_ptrs:
                if child.name not in rescue_parent.children:
                    rescue_parent.children.link(child)
                if not shared_externally:
                    col.children.unlink(child)

        # Never unlink objects from a collection shared with another scene (e.g. LINK_COPY).
        if not shared_externally:
            for obj in list(col.objects):
                if obj.as_pointer() in tracked_obj_ptrs:
                    col.objects.unlink(obj)
                    removed_any = True

        # Unlink the studio collection only from this scene.
        for parent in parents:
            if col.name in parent.children:
                parent.children.unlink(col)
                removed_any = True

    # Drop all scene bookkeeping ID pointers BEFORE zero-user garbage collection.
    _clear_scene_tracking(scene)

    # Remove ONLY tracked datablocks that have 0 remaining users (never do_unlink across other collections/scenes).
    for obj in tracked_objs:
        if obj.users == 0:
            bpy.data.objects.remove(obj)
            removed_any = True

    for col in tracked_cols:
        if len(col.objects) == 0 and len(col.children) == 0 and col.users == 0:
            bpy.data.collections.remove(col)
            removed_any = True

    for mesh in tracked_meshes:
        if mesh.users == 0:
            bpy.data.meshes.remove(mesh)
            removed_any = True

    for light in tracked_lights:
        if light.users == 0:
            bpy.data.lights.remove(light)
            removed_any = True

    for mat in tracked_mats:
        if mat.users == 0:
            bpy.data.materials.remove(mat)
            removed_any = True

    if removed_any:
        _safe_undo_push("Agent-Native: Revert Changes")
    _tag_redraw()
    return {"ok": True, "reverted": removed_any, "noop": not removed_any, "context": _scene_context(scene)}


def render_preview(width=384, height=216):
    scene = bpy.context.scene
    runtime_dir = os.path.dirname(os.environ.get("AGENT_NATIVE_BLENDER_BRIDGE_FILE", "")) or tempfile.gettempdir()
    os.makedirs(runtime_dir, exist_ok=True)
    out_path = os.path.join(runtime_dir, "preview.png")

    prev_engine = scene.render.engine
    prev_x = scene.render.resolution_x
    prev_y = scene.render.resolution_y
    prev_pct = scene.render.resolution_percentage
    prev_fp = scene.render.filepath
    prev_fmt = scene.render.image_settings.file_format
    prev_samples = getattr(scene.cycles, "samples", None) if hasattr(scene, "cycles") else None
    prev_device = getattr(scene.cycles, "device", None) if hasattr(scene, "cycles") else None
    prev_denoise = getattr(scene.cycles, "use_denoising", None) if hasattr(scene, "cycles") else None
    try:
        scene.render.resolution_x = max(160, min(int(width), 960))
        scene.render.resolution_y = max(90, min(int(height), 540))
        scene.render.resolution_percentage = 100
        scene.render.filepath = out_path
        scene.render.image_settings.file_format = "PNG"
        if bpy.app.background:
            scene.render.engine = "CYCLES"
            if hasattr(scene, "cycles"):
                scene.cycles.device = "CPU"
                scene.cycles.samples = 8
                scene.cycles.use_denoising = False
        bpy.ops.render.render(write_still=True)
        with open(out_path, "rb") as f:
            raw = f.read()
        return {
            "ok": True,
            "path": out_path,
            "mimeType": "image/png",
            "bytes": len(raw),
            "dataUrl": "data:image/png;base64," + base64.b64encode(raw).decode("ascii"),
            "context": _scene_context(scene),
        }
    finally:
        scene.render.engine = prev_engine
        scene.render.resolution_x = prev_x
        scene.render.resolution_y = prev_y
        scene.render.resolution_percentage = prev_pct
        scene.render.filepath = prev_fp
        scene.render.image_settings.file_format = prev_fmt
        if hasattr(scene, "cycles"):
            if prev_samples is not None:
                scene.cycles.samples = prev_samples
            if prev_device is not None:
                scene.cycles.device = prev_device
            if prev_denoise is not None:
                scene.cycles.use_denoising = prev_denoise


def _execute_action(payload):
    action = str(payload.get("action") or "")
    if action == "get_context":
        return _scene_context()
    if action == "sync_assistants":
        return sync_assistants(payload.get("assistants"))
    if action == "create_thread":
        return create_thread(
            scope=payload.get("scope", "object"),
            target_name=payload.get("target"),
            text=payload.get("text", ""),
            send_to_assistant=bool(payload.get("sendToAssistant", False)),
            assistant_name=payload.get("assistantName", ""),
            agent=payload.get("agent"),
        )
    if action == "reply_thread":
        return reply_thread(
            thread_id=payload.get("threadId"),
            text=payload.get("text", ""),
            send_to_assistant=bool(payload.get("sendToAssistant", False)),
            assistant_name=payload.get("assistantName", ""),
        )
    if action == "claim_pending_mentions":
        return claim_pending_mentions()
    if action == "post_thread_reply":
        return post_thread_reply(
            delivery_id=payload.get("deliveryId"),
            text=payload.get("text", ""),
            error=bool(payload.get("error", False)),
            thread_id=payload.get("threadId"),
            assistant_name=payload.get("assistantName"),
        )
    if action == "apply_studio_showcase":
        return apply_studio_showcase(
            accent_hex=payload.get("accentHex", "#2563EB"),
            comment_text=payload.get("commentText", "Applied non-destructive 3-point studio lighting + floor backdrop"),
        )
    if action == "add_comment":
        return add_scene_comment(
            target_name=payload.get("target"),
            agent=payload.get("agent", "@claude"),
            text=payload.get("text", "Check this object"),
        )
    if action == "revert_changes":
        return revert_agent_changes()
    if action == "render_preview":
        return render_preview(
            width=payload.get("width", 384),
            height=payload.get("height", 216),
        )
    if action == "select_object":
        name = payload.get("name")
        obj = bpy.data.objects.get(name) if name else None
        if obj is None or obj.name not in bpy.context.scene.objects:
            return {"ok": False, "error": f"Object not found in active scene: {name}"}
        for other in bpy.context.scene.objects:
            other.select_set(False)
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        _tag_redraw()
        return {"ok": True, "context": _scene_context()}
    if action == "unregister_only":
        def _deferred_unregister():
            unregister()
            return None
        bpy.app.timers.register(_deferred_unregister, first_interval=0.15, persistent=True)
        return {
            "ok": True,
            "reverted": False,
            "noop": True,
            "unregistered": True,
            "context": _scene_context(),
        }
    return {"ok": False, "error": f"Unknown action: {action}"}


def _dispatch_on_main_thread(fn):
    done = threading.Event()
    result_box = {}
    _work_queue.put((fn, result_box, done))
    if not done.wait(timeout=45.0):
        return {"ok": False, "error": "Timed out waiting for Blender main thread."}
    if "error" in result_box:
        return {"ok": False, "error": result_box["error"]}
    return result_box.get("value", {"ok": True})


def _drain_queue():
    while True:
        try:
            fn, result_box, done = _work_queue.get_nowait()
        except queue.Empty:
            break
        try:
            result_box["value"] = fn()
        except Exception as exc:
            result_box["error"] = str(exc)
        finally:
            done.set()
    return 0.05 if _server is not None else None


class _BridgeHandler(http.server.BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        return

    def _authorized(self):
        expected = os.environ.get("AGENT_NATIVE_BLENDER_TOKEN", "")
        if not expected:
            return False
        auth = self.headers.get("Authorization", "")
        if not auth.startswith("Bearer "):
            return False
        provided = auth[len("Bearer "):]
        return hmac.compare_digest(provided, expected)

    def _send_json(self, code, data):
        body = json.dumps(data).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if not self._authorized():
            return self._send_json(401, {"ok": False, "error": "Unauthorized"})
        if self.path in ("/health", "/context"):
            return self._send_json(200, _dispatch_on_main_thread(_scene_context))
        return self._send_json(404, {"ok": False, "error": "Not found"})

    def do_POST(self):
        if not self._authorized():
            return self._send_json(401, {"ok": False, "error": "Unauthorized"})
        if self.path != "/action":
            return self._send_json(404, {"ok": False, "error": "Not found"})
        length = int(self.headers.get("Content-Length", "0") or "0")
        if length > 256 * 1024:
            return self._send_json(413, {"ok": False, "error": "Payload too large"})
        raw = self.rfile.read(length) if length > 0 else b"{}"
        try:
            payload = json.loads(raw.decode("utf-8"))
        except Exception:
            return self._send_json(400, {"ok": False, "error": "Invalid JSON"})
        result = _dispatch_on_main_thread(lambda: _execute_action(payload))
        return self._send_json(200 if result.get("ok") else 400, result)


class _ThreadedHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True

    def server_bind(self):
        # Avoid socket.getfqdn() reverse-DNS stalls (20s+ on macOS) during loopback startup.
        socketserver.TCPServer.server_bind(self)
        host, port = self.server_address[:2]
        self.server_name = host or "127.0.0.1"
        self.server_port = port


def _write_bridge_file(port):
    path = os.environ.get("AGENT_NATIVE_BLENDER_BRIDGE_FILE")
    token = os.environ.get("AGENT_NATIVE_BLENDER_TOKEN")
    if not path or not token:
        return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    payload = {
        "pid": os.getpid(),
        "port": port,
        "token": token,
        "blenderVersion": ".".join(str(v) for v in bpy.app.version),
        "modId": "agent-native-studio",
        "modVersion": "1.0.4",
        "startedAt": _now_ms(),
    }
    tmp = f"{path}.{os.getpid()}.tmp"
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as handle:
        json.dump(payload, handle)
    os.replace(tmp, path)


def _remove_bridge_file():
    path = os.environ.get("AGENT_NATIVE_BLENDER_BRIDGE_FILE")
    if path and os.path.exists(path):
        try:
            os.remove(path)
        except OSError:
            pass


def _start_bridge():
    global _server, _server_thread, _bridge_info
    if _server is not None:
        return
    if not os.environ.get("AGENT_NATIVE_BLENDER_TOKEN"):
        return
    _server = _ThreadedHTTPServer(("127.0.0.1", 0), _BridgeHandler)
    port = _server.server_address[1]
    _bridge_info = {"port": port}
    _write_bridge_file(port)
    _server_thread = threading.Thread(target=_server.serve_forever, daemon=True)
    _server_thread.start()
    if not bpy.app.timers.is_registered(_drain_queue):
        bpy.app.timers.register(_drain_queue, first_interval=0.05, persistent=True)


def _stop_bridge():
    global _server, _server_thread, _bridge_info
    srv = _server
    _server = None
    _server_thread = None
    _bridge_info = {}
    if srv is not None:
        def _close_server():
            try:
                srv.shutdown()
                srv.server_close()
            except Exception:
                pass
        threading.Thread(target=_close_server, daemon=True).start()
    _remove_bridge_file()



_conv_send_state = {}
_conv_draft_state = {}
_conv_assistant_state = {}
_conv_mention_suppressed = {}
_file_epoch = 0


def _clear_transient_conv_state():
    global _file_epoch
    _file_epoch += 1
    _conv_send_state.clear()
    _conv_draft_state.clear()
    _conv_assistant_state.clear()
    _conv_mention_suppressed.clear()


@bpy.app.handlers.persistent
def _on_load_post(_dummy=None):
    _clear_transient_conv_state()


def _scene_identity(scene):
    filepath = getattr(bpy.data, "filepath", "") or ""
    return f"{_file_epoch}:{filepath}:{scene.as_pointer()}:{scene.name}"


def _resolve_active_thread(scene):
    props = getattr(scene, "agent_native_props", None)
    if props is not None and getattr(props, "composing_new_thread", False):
        return None
    sel = _selection_payload(scene)
    threads = _read_threads(scene)
    if not threads:
        return None
    wanted_id = getattr(props, "active_thread_id", "") if props is not None else ""
    if wanted_id:
        match = next((t for t in threads if t.get("id") == wanted_id), None)
        if match is not None:
            if sel["kind"] == "object" and match.get("scope") == "object" and match.get("target") == sel["title"]:
                return match
            if sel["kind"] == "scene" and match.get("scope") == "scene":
                return match
    matching = [
        t
        for t in threads
        if (sel["kind"] == "object" and t.get("scope") == "object" and t.get("target") == sel["title"])
        or (sel["kind"] == "scene" and t.get("scope") == "scene")
    ]
    return matching[-1] if matching else None


def _current_conv_key(scene):
    props = getattr(scene, "agent_native_props", None)
    sel = _selection_payload(scene)
    prefix = _scene_identity(scene)
    if props is not None and getattr(props, "composing_new_thread", False):
        return prefix + "|new:" + sel["id"]
    active = _resolve_active_thread(scene)
    if active is not None:
        return prefix + "|thread:" + active["id"]
    return prefix + "|new:" + sel["id"]


def _get_conv_draft(props):
    scene = getattr(props, "id_data", None) or bpy.context.scene
    if scene is None:
        return ""
    return str(_conv_draft_state.get(_current_conv_key(scene), ""))


def _set_conv_draft(props, value):
    scene = getattr(props, "id_data", None) or bpy.context.scene
    if scene is None:
        return
    key = _current_conv_key(scene)
    text = str(value or "")
    _conv_draft_state[key] = text
    matched = _find_assistant(None, text)
    if matched is None:
        _conv_mention_suppressed.pop(key, None)
        return
    m_low = matched["name"].lower()
    _conv_assistant_state[key] = matched["name"]
    if _conv_mention_suppressed.get(key) != m_low:
        _conv_mention_suppressed.pop(key, None)
        _conv_send_state[key] = True


def _get_conv_send(props):
    scene = getattr(props, "id_data", None) or bpy.context.scene
    if scene is None:
        return False
    return bool(_conv_send_state.get(_current_conv_key(scene), False))


def _set_conv_send(props, value):
    scene = getattr(props, "id_data", None) or bpy.context.scene
    if scene is None:
        return
    key = _current_conv_key(scene)
    checked = bool(value)
    _conv_send_state[key] = checked
    if checked:
        _conv_mention_suppressed.pop(key, None)
    else:
        matched = _find_assistant(None, _conv_draft_state.get(key, ""))
        if matched is not None:
            _conv_mention_suppressed[key] = matched["name"].lower()
        else:
            _conv_mention_suppressed.pop(key, None)


def _get_conv_assistant_idx(props):
    scene = getattr(props, "id_data", None) or bpy.context.scene
    if scene is None or not _assistants:
        return 0
    wanted = _conv_assistant_state.get(_current_conv_key(scene), "")
    for idx, entry in enumerate(_assistants):
        if entry["name"] == wanted:
            return idx
    return 0


def _set_conv_assistant_idx(props, value):
    scene = getattr(props, "id_data", None) or bpy.context.scene
    if scene is None or not _assistants:
        return
    idx = int(value)
    if 0 <= idx < len(_assistants):
        _conv_assistant_state[_current_conv_key(scene)] = _assistants[idx]["name"]


def _active_assistant(props):
    if not _assistants:
        return None
    scene = getattr(props, "id_data", None) or bpy.context.scene
    wanted = _conv_assistant_state.get(_current_conv_key(scene), "") if scene is not None else ""
    selected = _find_assistant(wanted) if wanted else None
    return selected or _assistants[0]


def _wrap_panel_lines(context, text):
    region = getattr(context, "region", None)
    region_w = getattr(region, "width", 260) or 260
    sys_prefs = getattr(getattr(context, "preferences", None), "system", None)
    dpi = getattr(sys_prefs, "dpi", 72) or 72
    scale = max(0.5, dpi / 72.0)
    logical_w = region_w / scale
    # Leave comfortable horizontal margin for Blender panel padding and scrollbar
    wrap_chars = max(18, min(72, int((logical_w - 34.0) / 6.8)))
    out = []
    for raw_para in str(text or "").splitlines():
        para = raw_para.strip()
        if not para:
            continue
        out.extend(textwrap.wrap(para, width=wrap_chars, break_long_words=True, break_on_hyphens=True) or [para])
    return out


class AGENT_NATIVE_OT_apply_studio(bpy.types.Operator):
    bl_idname = "agent_native.apply_studio_showcase"
    bl_label = "Apply Studio"
    bl_description = "Stage non-destructive 3-point studio lighting and backdrop without modifying user meshes or materials"
    bl_options = {"REGISTER", "UNDO"}

    def execute(self, context):
        res = apply_studio_showcase()
        if not res.get("ok"):
            self.report({"WARNING"}, res.get("error", "Cannot safely apply Studio."))
            return {"CANCELLED"}
        self.report({"INFO"}, "Studio lighting applied (non-destructive).")
        return {"FINISHED"}


class AGENT_NATIVE_OT_pick_assistant(bpy.types.Operator):
    bl_idname = "agent_native.pick_assistant"
    bl_label = "Mention Assistant"
    bl_description = "Insert an @assistant mention and enable Send for the active conversation"

    assistant_name: bpy.props.StringProperty(name="Assistant", default="")

    def execute(self, context):
        scene = context.scene
        props = scene.agent_native_props
        matched = _find_assistant(self.assistant_name)
        if matched is None:
            self.report({"WARNING"}, "Assistant is not available in the active Desktop roster.")
            return {"CANCELLED"}
        key = _current_conv_key(scene)
        _conv_mention_suppressed.pop(key, None)
        _conv_assistant_state[key] = matched["name"]
        token = "@" + matched["name"]
        cur = props.draft_text
        if token.lower() not in cur.lower():
            props.draft_text = (token + " " + cur).strip() + " "
        _conv_send_state[key] = True
        return {"FINISHED"}


class AGENT_NATIVE_OT_new_thread(bpy.types.Operator):
    bl_idname = "agent_native.new_thread"
    bl_label = "New Thread"
    bl_description = "Start a new comment thread on the current selection"

    def execute(self, context):
        props = context.scene.agent_native_props
        props.composing_new_thread = True
        props.active_thread_id = ""
        return {"FINISHED"}


class AGENT_NATIVE_OT_select_thread(bpy.types.Operator):
    bl_idname = "agent_native.select_thread"
    bl_label = "Open Thread"
    bl_description = "Switch to an earlier comment thread and focus its target object"

    thread_id: bpy.props.StringProperty(name="Thread ID", default="")
    target_name: bpy.props.StringProperty(name="Target", default="")

    def execute(self, context):
        props = context.scene.agent_native_props
        props.composing_new_thread = False
        props.active_thread_id = self.thread_id
        if self.target_name:
            obj = bpy.data.objects.get(self.target_name)
            if obj is not None and obj.name in context.scene.objects:
                for other in context.scene.objects:
                    other.select_set(False)
                obj.select_set(True)
                context.view_layer.objects.active = obj
        else:
            for other in context.scene.objects:
                other.select_set(False)
            context.view_layer.objects.active = None
        return {"FINISHED"}


class AGENT_NATIVE_OT_submit_comment(bpy.types.Operator):
    bl_idname = "agent_native.submit_comment"
    bl_label = "Post"
    bl_description = "Post a comment or reply locally, or send explicitly when Send is checked"
    bl_options = {"REGISTER", "UNDO"}

    def execute(self, context):
        scene = context.scene
        props = scene.agent_native_props
        sel = _selection_payload(scene)
        active_thread = _resolve_active_thread(scene)
        old_key = _current_conv_key(scene)
        draft = props.draft_text
        send = bool(props.send_to_assistant)
        assistant = _active_assistant(props) if send else None
        assistant_name = assistant["name"] if assistant else ""

        if active_thread is not None:
            res = reply_thread(
                thread_id=active_thread["id"],
                text=draft,
                send_to_assistant=send,
                assistant_name=assistant_name,
            )
        else:
            res = create_thread(
                scope=sel["kind"],
                target_name=sel["title"] if sel["kind"] == "object" else None,
                text=draft,
                send_to_assistant=send,
                assistant_name=assistant_name,
            )

        if not res.get("ok"):
            self.report({"WARNING"}, res.get("error", "Could not post comment."))
            return {"CANCELLED"}

        new_tid = res["thread"]["id"]
        _conv_draft_state.pop(old_key, None)
        _conv_mention_suppressed.pop(old_key, None)
        if active_thread is None:
            new_key = _scene_identity(scene) + "|thread:" + new_tid
            _conv_send_state[new_key] = send
            if assistant_name:
                _conv_assistant_state[new_key] = assistant_name
            _conv_send_state.pop(old_key, None)
            _conv_assistant_state.pop(old_key, None)
        props.composing_new_thread = False
        props.active_thread_id = new_tid
        if res.get("mention"):
            self.report({"INFO"}, "Sent to @" + res["mention"]["assistantName"] + ".")
        else:
            self.report({"INFO"}, "Saved locally.")
        return {"FINISHED"}


class AGENT_NATIVE_OT_revert(bpy.types.Operator):
    bl_idname = "agent_native.revert_changes"
    bl_label = "Revert"
    bl_description = "Safely revert Agent-Native studio staging and pins"
    bl_options = {"REGISTER", "UNDO"}

    def execute(self, context):
        res = revert_agent_changes()
        if not res.get("ok"):
            self.report({"WARNING"}, res.get("error", "Cannot safely revert changes."))
            return {"CANCELLED"}
        if res.get("noop"):
            self.report({"INFO"}, "No changes to revert.")
        else:
            self.report({"INFO"}, "Changes reverted.")
        return {"FINISHED"}


class VIEW3D_MT_agent_native_mentions(bpy.types.Menu):
    bl_label = "Mention"
    bl_idname = "VIEW3D_MT_agent_native_mentions"

    def draw(self, context):
        layout = self.layout
        if not _assistants:
            layout.label(text="No assistants connected")
            return
        for entry in _assistants[:8]:
            op = layout.operator("agent_native.pick_assistant", text="@" + entry["name"])
            op.assistant_name = entry["name"]


class VIEW3D_MT_agent_native_threads(bpy.types.Menu):
    bl_label = "Threads"
    bl_idname = "VIEW3D_MT_agent_native_threads"

    def draw(self, context):
        layout = self.layout
        scene = context.scene
        threads = _read_threads(scene)
        layout.operator("agent_native.new_thread", text="New Thread", icon="ADD")
        if threads:
            layout.separator()
            for thread in reversed(threads[-12:]):
                t_target = thread.get("target") or scene.name
                first_body = (thread.get("messages") or [{}])[0].get("body", "")
                snippet = _clean_text(first_body, 22)
                label = f"{t_target}: {snippet}" if snippet else t_target
                op = layout.operator("agent_native.select_thread", text=label)
                op.thread_id = thread["id"]
                op.target_name = thread.get("target") or ""


class AgentNativeSceneProps(bpy.types.PropertyGroup):
    draft_text: bpy.props.StringProperty(
        name="Comment",
        default="",
        get=_get_conv_draft,
        set=_set_conv_draft,
    )
    send_to_assistant: bpy.props.BoolProperty(
        name="Send to assistant",
        description="Unchecked saves locally in Blender. Checked sends explicitly when posting",
        get=_get_conv_send,
        set=_set_conv_send,
    )
    assistant_name: bpy.props.EnumProperty(
        name="Assistant",
        items=_assistant_enum_items,
        get=_get_conv_assistant_idx,
        set=_set_conv_assistant_idx,
    )
    active_thread_id: bpy.props.StringProperty(name="Active Thread", default="")
    composing_new_thread: bpy.props.BoolProperty(name="New Thread", default=False)


class VIEW3D_PT_agent_native(bpy.types.Panel):
    bl_label = "Comments"
    bl_idname = "VIEW3D_PT_agent_native"
    bl_space_type = "VIEW_3D"
    bl_region_type = "UI"
    bl_category = "Agent-Native"

    def draw(self, context):
        layout = self.layout
        scene = context.scene
        props = scene.agent_native_props
        sel = _selection_payload(scene)
        active_thread = _resolve_active_thread(scene)
        assistant = _active_assistant(props)

        # Single compact target header + native menu for earlier threads and New Thread
        top = layout.row(align=True)
        top.label(text=sel["title"], icon="OBJECT_DATA" if sel["kind"] == "object" else "SCENE_DATA")
        top.menu("VIEW3D_MT_agent_native_threads", text="", icon="COLLAPSEMENU")

        # Single clean chat history for the active conversation (no nested boxes, no truncation)
        if active_thread is not None:
            layout.separator(factor=0.25)
            msgs = active_thread.get("messages", [])[-12:]
            for idx, msg in enumerate(msgs):
                author = msg.get("author", "You")
                body = str(msg.get("body", "")).strip()
                mcol = layout.column(align=True)
                mcol.scale_y = 0.78
                lines = _wrap_panel_lines(context, f"{author}: {body}") or [author + ":"]
                for line in lines:
                    mcol.label(text=line)
                if idx < len(msgs) - 1:
                    layout.separator(factor=0.35)

        # Single compact composer: input + on-demand @ menu, native checkbox + Post/Reply
        layout.separator(factor=0.35)
        hint = ("Reply on " + sel["title"] + "...") if active_thread is not None else ("Comment on " + sel["title"] + "...")
        if _assistants:
            isplit = layout.split(factor=0.82, align=True)
            isplit.prop(props, "draft_text", text="", placeholder=hint)
            isplit.menu("VIEW3D_MT_agent_native_mentions", text="@")
        else:
            layout.prop(props, "draft_text", text="", placeholder=hint)

        arow = layout.split(factor=0.68, align=False)
        send_sub = arow.row(align=False)
        send_label = ("Send to " + assistant["name"]) if assistant is not None else "Send to assistant"
        send_sub.enabled = bool(_assistants) or bool(props.send_to_assistant)
        send_sub.prop(props, "send_to_assistant", text=send_label)
        arow.operator("agent_native.submit_comment", text="Reply" if active_thread is not None else "Post")


class VIEW3D_PT_agent_native_studio(bpy.types.Panel):
    bl_label = "Studio"
    bl_idname = "VIEW3D_PT_agent_native_studio"
    bl_space_type = "VIEW_3D"
    bl_region_type = "UI"
    bl_category = "Agent-Native"
    bl_options = {"DEFAULT_CLOSED"}

    def draw(self, context):
        layout = self.layout
        state = _read_state(context.scene)
        row = layout.row(align=True)
        row.operator("agent_native.apply_studio_showcase", text="Apply", icon="LIGHT_AREA")
        row.operator("agent_native.revert_changes", text="Revert", icon="LOOP_BACK")
        if state and state.get("studioApplied"):
            layout.label(text="Active (non-destructive)", icon="CHECKMARK")


_CLASSES = (
    AgentNativeSceneProps,
    AGENT_NATIVE_OT_apply_studio,
    AGENT_NATIVE_OT_pick_assistant,
    AGENT_NATIVE_OT_new_thread,
    AGENT_NATIVE_OT_select_thread,
    AGENT_NATIVE_OT_submit_comment,
    AGENT_NATIVE_OT_revert,
    VIEW3D_MT_agent_native_mentions,
    VIEW3D_MT_agent_native_threads,
    VIEW3D_PT_agent_native,
    VIEW3D_PT_agent_native_studio,
)


def register():
    global _registered
    if _registered:
        return
    for cls in _CLASSES:
        bpy.utils.register_class(cls)
    bpy.types.Scene.agent_native_props = bpy.props.PointerProperty(type=AgentNativeSceneProps)
    if _on_load_post not in bpy.app.handlers.load_post:
        bpy.app.handlers.load_post.append(_on_load_post)
    _registered = True
    _start_bridge()


def unregister():
    global _registered
    _stop_bridge()
    _clear_transient_conv_state()
    if _on_load_post in bpy.app.handlers.load_post:
        bpy.app.handlers.load_post.remove(_on_load_post)
    if not _registered:
        return
    if hasattr(bpy.types.Scene, "agent_native_props"):
        del bpy.types.Scene.agent_native_props
    for cls in reversed(_CLASSES):
        try:
            bpy.utils.unregister_class(cls)
        except Exception:
            pass
    _registered = False

if __name__ == "__main__" or __name__ == "agent_native_bridge":
    register()
`;

const BLENDER_ADDON_SHA256 = NodeCrypto.createHash("sha256")
  .update(BLENDER_ADDON_PYTHON)
  .digest("hex");

export function activeModScriptsRoot(blenderRoot: string) {
  return NodePath.join(blenderRoot, "mods", "active", "scripts");
}

export function activeModScriptPath(blenderRoot: string) {
  return NodePath.join(
    activeModScriptsRoot(blenderRoot),
    "startup",
    BLENDER_BRIDGE_SCRIPT_NAME,
  );
}

export async function syncBlenderModFiles(
  blenderRoot: string,
  enabled: boolean,
) {
  const scriptsRoot = activeModScriptsRoot(blenderRoot);
  if (!enabled) {
    await NodeFSP.rm(NodePath.join(blenderRoot, "mods"), {
      recursive: true,
      force: true,
    }).catch(() => {});
    return { installed: false, path: null as string | null };
  }
  const startupDir = NodePath.join(scriptsRoot, "startup");
  const target = NodePath.join(startupDir, BLENDER_BRIDGE_SCRIPT_NAME);
  const existing = await NodeFSP.readFile(target, "utf8").catch(
    (error: NodeJS.ErrnoException) => {
      if (error.code !== "ENOENT") throw error;
      return null;
    },
  );
  if (existing !== null) {
    const digest = NodeCrypto.createHash("sha256")
      .update(existing)
      .digest("hex");
    if (digest === BLENDER_ADDON_SHA256)
      return { installed: true, path: target };
  }
  await NodeFSP.mkdir(startupDir, { recursive: true, mode: 0o700 });
  const temp = NodePath.join(startupDir, `.${NodeCrypto.randomUUID()}.tmp`);
  try {
    await NodeFSP.writeFile(temp, BLENDER_ADDON_PYTHON, {
      flag: "wx",
      mode: 0o600,
    });
    await NodeFSP.rename(temp, target);
  } catch (error) {
    await NodeFSP.rm(temp, { force: true }).catch(() => {});
    throw error;
  }
  return { installed: true, path: target };
}

export async function hasActiveBlenderMod(blenderRoot: string) {
  const info = await NodeFSP.lstat(activeModScriptPath(blenderRoot)).catch(
    () => undefined,
  );
  return Boolean(info?.isFile());
}
