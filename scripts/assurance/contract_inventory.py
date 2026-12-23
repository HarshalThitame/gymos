"""Detect removed route methods and literal access actions against Phase I's base."""
from pathlib import Path
import re
import subprocess

base = "78111f4957dbf422989446b9aca17cc39137fc62"


def inventory(revision=None):
    args = ["ls-tree", "-r", "--name-only", revision] if revision else [
        "ls-files", "-co", "--exclude-standard"]
    paths = subprocess.check_output(["git", *args], text=True).splitlines()
    methods, actions = set(), set()
    for path in paths:
        route = path.startswith("app/") and path.endswith("/route.ts")
        if not (route or path in ("server/access.ts", "lib/onboarding.ts")
                or (path.startswith("features/") and path.endswith("/schema.ts"))):
            continue
        source = (subprocess.check_output(["git", "show", f"{revision}:{path}"], text=True)
                  if revision else Path(path).read_text())
        if route:
            for method in re.findall(r"export (?:async )?function (GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\(", source):
                methods.add(f"{method} {path[3:-9]}")
        else:
            actions.update(re.findall(r'action:\s*z\.literal\("([^"]+)"\)', source))
    return methods, actions


if __name__ == "__main__":
    missing = False
    for label, before, after in zip(("methods", "actions"), inventory(base), inventory()):
        print(label, len(before), "->", len(after))
        print("current", sorted(after))
        print("added", sorted(after - before), "removed", sorted(before - after))
        missing |= bool(before - after)
    raise SystemExit(int(missing))
