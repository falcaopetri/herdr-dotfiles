#!/usr/bin/env python3
"""Docks the cards panel (mods/huddle) in the layouts I use: a block in the side panel's stack (`panel-body`) and a
0px "watch" block that opens it. Anchored on those ids: a layout without them is left as it is. Usage: patch.py <app home>"""
import json
import os
import sys

LAYOUTS = ("shepherdr-files", "cockpit")
PANEL = {"id": "cards", "type": "block", "content": {"mod": "huddle", "props": {"quiet": True}}}
WATCH = {"id": "cards-watch", "type": "block", "content": {"mod": "huddle", "props": {"role": "watch"}}, "size": {"px": 0}}


def find(node, key):
    if node.get("id") == key:
        return node
    for child in node.get("children", []):
        found = find(child, key)
        if found:
            return found
    return None


def path_to(node, key):
    """The nodes from `node` down to the one with id `key`, or []."""
    if node.get("id") == key:
        return [node]
    for child in node.get("children", []):
        tail = path_to(child, key)
        if tail:
            return [node, *tail]
    return []


def dock(layout):
    """True when the layout changed."""
    body = find(layout, "panel-body")
    if body is None or body.get("type") != "stack":
        raise ValueError("no panel-body stack")
    if find(layout, "cards"):
        return False
    # In the outermost column over the panel: a part of the layout that always shows (the panel may be hidden, and a
    # stack child that is not the shown one never starts its mod).
    column = next((n for n in path_to(layout, "panel-body") if n.get("type") == "column"), None)
    if column is None:
        raise ValueError("no place for the watch block")
    body["children"].append(dict(PANEL))
    column["children"].append(dict(WATCH))
    return True


def main(app):
    done = []
    for name in LAYOUTS:
        path = os.path.join(app, "layouts", name + ".json")
        if not os.path.isfile(path):
            continue
        with open(path) as f:
            layout = json.load(f)
        try:
            changed = dock(layout)
        except ValueError as error:
            print(f"warn  cards panel: {name} not changed ({error})", file=sys.stderr)
            continue
        if not changed:
            done.append(f"{name}: already patched")
            continue
        with open(path + ".tmp", "w") as f:
            json.dump(layout, f, indent=2)
        os.replace(path + ".tmp", path)
        done.append(f"{name}: panel docked")
    print("cards panel: " + (", ".join(done) or "no layout to change, nothing to do or already patched"))


if __name__ == "__main__":
    main(sys.argv[1])
