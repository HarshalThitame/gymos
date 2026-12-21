// Only a project's restricted runtime login may back its web requests.
export function runtimeDatabaseAllowed(
  db: URL,
  staging: boolean,
  ref?: string,
) {
  if (
    !["postgres:", "postgresql:"].includes(db.protocol) ||
    db.search ||
    db.hash ||
    db.pathname !== "/postgres" ||
    !db.password
  )
    return false;
  if (!staging)
    return (
      db.username === "gymos_runtime" &&
      ["127.0.0.1", "localhost"].includes(db.hostname)
    );
  if (!ref || !/^[a-z0-9]{20}$/.test(ref)) return false;
  if (db.hostname === "db." + ref + ".supabase.co") {
    return db.username === "gymos_runtime" && ["", "5432"].includes(db.port);
  }
  return (
    /^[a-z0-9-]+\.pooler\.supabase\.com$/.test(db.hostname) &&
    ["5432", "6543"].includes(db.port) &&
    db.username === "gymos_runtime." + ref
  );
}
