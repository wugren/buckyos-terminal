use sfo_http::{
    errors::HttpResult,
    http::StatusCode,
    http_server::{HttpMethod, HttpServer, Request, Response},
    hyper_server::{HyperHttpServer, HyperRequest, HyperResponse},
};
use std::path::PathBuf;
use tokio::fs::{self, File};

pub fn register(server: &mut HyperHttpServer, root: PathBuf) {
    // Vite emits ES modules. Browsers require the JavaScript MIME type.
    for route in ["/", "/index.html", "/assets/*"] {
        let root = root.clone();
        server.serve(route, HttpMethod::GET, move |request: HyperRequest| {
            serve(root.clone(), request)
        });
    }
}

async fn serve(root: PathBuf, request: HyperRequest) -> HttpResult<HyperResponse> {
    let relative = match request.path() {
        "/" => "index.html",
        path => path.trim_start_matches('/'),
    };
    let missing = || HyperResponse::new(StatusCode::NOT_FOUND);
    if relative.contains(['\\', ':']) || relative.split('/').any(|part| part == "..") {
        return Ok(missing());
    }

    let Ok(path) = fs::canonicalize(root.join(relative)).await else {
        return Ok(missing());
    };
    if !path.starts_with(&root) || !fs::metadata(&path).await.is_ok_and(|m| m.is_file()) {
        return Ok(missing());
    }

    let Ok(file) = File::open(&path).await else {
        return Ok(missing());
    };
    let mut response = HyperResponse::new(StatusCode::OK);
    response.set_content_type(mime_guess::from_path(path).first_or_octet_stream().as_ref())?;
    response.set_body_read(file);
    Ok(response)
}
