use std::path::PathBuf;

fn main() {
    let workspace_path = std::env::args()
        .nth(1)
        .map(PathBuf::from);

    localflow_lib::mcp::server::run_stdio_server(workspace_path);
}
