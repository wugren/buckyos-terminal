mod api;
mod static_files;

use sfo_http::{http_server::HttpServerConfig, hyper_server::HyperHttpServer};
use std::{env, io};

#[tokio::main]
async fn main() -> io::Result<()> {
    let root = env::current_exe()?.with_file_name("static");
    if !root.join("index.html").is_file() {
        return Err(io::Error::new(
            io::ErrorKind::NotFound,
            format!(
                "Missing {}. Run build.bat or debug.bat.",
                root.join("index.html").display()
            ),
        ));
    }

    let mut server = HyperHttpServer::new(HttpServerConfig::new("127.0.0.1", 8080));
    api::register(&mut server);
    static_files::register(&mut server, root.canonicalize()?);

    println!("BuckyOS Terminal  http://127.0.0.1:8080/  (Ctrl+C to stop)");
    tokio::select! {
        result = server.run() => {
            result.map_err(|err| io::Error::other(format!("HTTP server: {err:?}")))?;
        }
        signal = tokio::signal::ctrl_c() => {
            signal?;
            println!("Stopping BuckyOS Terminal.");
        }
    }
    Ok(())
}
