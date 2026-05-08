pub const WORKSPACE_SCHEMA_VERSION: i32 = 1;
pub const PROFILE_SCHEMA_VERSION: i32 = 1;

pub fn workspace_schema_summary() -> &'static str {
    "Workspace bundle SQLite store for LocalFlow MVP."
}

pub fn profile_schema_summary() -> &'static str {
    "Machine-local profile SQLite store for LocalFlow MVP."
}
