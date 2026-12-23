"""Provision an isolated local login once. Never accepts a remote DB URL."""
import os
import pathlib
import secrets
import subprocess


DATABASE_CONTAINER = "supabase_db_gymos"


def settings():
    source = subprocess.check_output(
        ["corepack", "pnpm", "exec", "supabase", "status", "-o", "env"],
        text=True, stderr=subprocess.DEVNULL,
    )
    return {k: v.strip('"') for k, v in (line.split("=", 1) for line in source.splitlines() if "=" in line)}


def sql(command):
    return subprocess.check_output(
        ["docker", "exec", "-i", DATABASE_CONTAINER, "psql", "-U", "postgres", "-XqAt", "-v", "ON_ERROR_STOP=1"],
        input=command, text=True,
    ).strip()


if __name__ == "__main__":
    cfg = settings()
    if cfg["API_URL"] != "http://127.0.0.1:55321" or not cfg["PUBLISHABLE_KEY"].startswith("sb_publishable_"):
        raise SystemExit("Expected the local GYMOS Auth service")
    if sql("select rolpassword is null from pg_authid where rolname='gymos_runtime';") != "t":
        raise SystemExit("Runtime login already provisioned or missing. No changes made.")
    password = secrets.token_hex(32)
    path = pathlib.Path(".env.local")
    with os.fdopen(os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600), "w") as out:
        out.write("APP_ENV=development\nNEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=" + cfg["PUBLISHABLE_KEY"] + "\n")
        out.write("GYMOS_RUNTIME_URL=postgresql://gymos_runtime:" + password + "@127.0.0.1:55322/postgres\n")
    sql("alter role gymos_runtime password '" + password + "';")
    print("Created local restricted login and ignored environment file.")
